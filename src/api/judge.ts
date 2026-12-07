/**
 * 判题数据访问层：题库/用例/提交历史走 Supabase Client，判题转发走 Edge Function。
 *
 * 诚实边界：小程序包内没有 Python / C++ / Java 运行时，真正的编译与执行发生在
 * 外部执行沙箱（由 judge-submit 转发）。沙箱地址与密钥没配置时，本层会返回
 * 「未配置」，调用方必须退回本地样例对拍，不能宣称代码被执行过。
 */
import Taro from '@tarojs/taro';
import { projectUrlId, supabase, supabaseAnonKey, supabaseUrl } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type JudgeProblemRow = Database['public']['Tables']['judge_problems']['Row'];
export type JudgeTestCaseRow = Database['public']['Tables']['judge_test_cases']['Row'];
export type JudgeSubmissionRow = Database['public']['Tables']['judge_submissions']['Row'];

/** 与 functions/judge-submit 保持一致的状态枚举 */
export type JudgeStatus = 'AC' | 'WA' | 'CE' | 'RE' | 'TLE' | 'MLE' | 'JE';

export interface JudgeCaseResult {
  name: string;
  status: JudgeStatus;
  expected: string;
  actual: string;
  stderr: string;
  compile_error: string;
  runtime_ms: number;
  memory_kb: number;
}

export interface JudgeVerdict {
  submissionId: string | null;
  status: JudgeStatus;
  passed: number;
  total: number;
  runtime_ms: number;
  memory_kb: number;
  message: string;
  results: JudgeCaseResult[];
}

export interface JudgeCaseInput {
  name: string;
  stdin: string;
  expected_stdout: string;
  time_limit_ms: number;
  memory_limit_kb: number;
}

export interface SubmissionHistoryItem {
  id: string;
  createdAt: string;
  lang: string;
  status: JudgeStatus;
  passed: number;
  total: number;
  runtimeMs: number;
  memoryKb: number;
  message: string;
  sourcePreview: string;
  results: JudgeCaseResult[];
}

const FUNCTION_URL = `${supabaseUrl}/functions/v1/judge-submit`;
const DEVICE_KEY = 'judge_device_id';
/** 一次判题最多带几个用例，与 Edge Function 侧保持一致 */
export const MAX_JUDGE_CASES = 8;

/** 本机匿名标识：进度只存本机、无登录，提交历史按这个维度归属 */
export function judgeDeviceId(): string {
  try {
    const cached = Taro.getStorageSync(DEVICE_KEY);
    if (typeof cached === 'string' && cached) return cached;
  } catch {
    /* 存储不可用时现造一个，仅本次会话有效 */
  }
  const generated = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    Taro.setStorageSync(DEVICE_KEY, generated);
  } catch {
    /* 忽略写入失败 */
  }
  return generated;
}

interface RawError {
  code?: string;
  error?: string;
  configured?: boolean;
  reason?: string;
}

/** 取 Authorization：有登录态用 access_token，匿名退回 anon key */
async function authHeader(): Promise<string> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || supabaseAnonKey;
  } catch {
    return supabaseAnonKey;
  }
}

async function callJudge(body: Record<string, unknown>): Promise<{ status: number; data: unknown }> {
  const res = await Taro.request({
    url: FUNCTION_URL,
    method: 'POST',
    timeout: 120000,
    header: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await authHeader()}`,
      apikey: supabaseAnonKey,
      'OneDay-App-Id': projectUrlId,
    },
    data: body,
  });
  return { status: res.statusCode, data: res.data };
}

/**
 * 探测执行服务是否已配置。
 * 返回 false 时前端必须退回「本地样例对拍」，不展示提交按钮。
 */
export async function probeJudgeService(): Promise<{ configured: boolean; reason: string }> {
  try {
    const { status, data } = await callJudge({ action: 'status' });
    const body = (data ?? {}) as RawError & { configured?: boolean };
    if (status >= 200 && status < 300) {
      return { configured: Boolean(body.configured), reason: body.reason ?? '' };
    }
    return { configured: false, reason: body.error ?? `判题服务探测失败（HTTP ${status}）` };
  } catch (error) {
    const message = error instanceof Error ? error.message : '网络异常';
    return { configured: false, reason: `判题服务不可达：${message}` };
  }
}

/** 题库里有没有这道题；有则取回公开用例（隐藏用例受 RLS 保护，前端拿不到） */
export async function fetchCloudProblem(nodeId: string): Promise<{
  problem: JudgeProblemRow;
  cases: JudgeCaseInput[];
} | null> {
  const { data: problem, error } = await supabase
    .from('judge_problems')
    .select('*')
    .eq('node_id', nodeId)
    .maybeSingle();
  if (error) throw new Error(`读取题库失败: ${error.message}`);
  if (!problem) return null;

  const { data: rows, error: caseErr } = await supabase
    .from('judge_test_cases')
    .select('*')
    .eq('problem_id', problem.id)
    .eq('is_sample', true)
    .order('sort', { ascending: true })
    .limit(MAX_JUDGE_CASES);
  if (caseErr) throw new Error(`读取用例失败: ${caseErr.message}`);

  const cases = (rows ?? []).map((r: JudgeTestCaseRow) => ({
    name: r.name || `用例 ${r.sort + 1}`,
    stdin: r.stdin,
    expected_stdout: r.expected_stdout,
    time_limit_ms: r.time_limit_ms,
    memory_limit_kb: r.memory_limit_kb,
  }));
  return { problem, cases };
}

export interface SubmitArgs {
  nodeId: string;
  lang: string;
  source: string;
  cases: JudgeCaseInput[];
}

/** 提交判题：未配置执行服务时抛 JUDGE_SERVICE_NOT_CONFIGURED，调用方据此退回本地对拍 */
export async function submitJudge({ nodeId, lang, source, cases }: SubmitArgs): Promise<JudgeVerdict> {
  const { status, data } = await callJudge({
    action: 'submit',
    nodeId,
    lang,
    source,
    cases: cases.slice(0, MAX_JUDGE_CASES),
    deviceId: judgeDeviceId(),
  });

  const body = (data ?? {}) as RawError & Partial<JudgeVerdict>;
  if (status < 200 || status >= 300) {
    const err = new Error(body.error || `判题请求失败（HTTP ${status}）`);
    (err as Error & { code?: string }).code = body.code;
    throw err;
  }
  if (!body.status) throw new Error('判题服务没有返回结果');

  return {
    submissionId: body.submissionId ?? null,
    status: body.status,
    passed: body.passed ?? 0,
    total: body.total ?? cases.length,
    runtime_ms: body.runtime_ms ?? 0,
    memory_kb: body.memory_kb ?? 0,
    message: body.message ?? '',
    results: Array.isArray(body.results) ? (body.results as JudgeCaseResult[]) : [],
  };
}

/** 本机在这道题上的历次提交 */
export async function listSubmissions(nodeId: string, limit = 10): Promise<SubmissionHistoryItem[]> {
  const { data, error } = await supabase
    .from('judge_submissions')
    .select('*')
    .eq('node_id', nodeId)
    .eq('device_id', judgeDeviceId())
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`读取提交历史失败: ${error.message}`);

  return (data ?? []).map((row: JudgeSubmissionRow) => ({
    id: row.id,
    createdAt: row.created_at,
    lang: row.lang,
    status: row.status as JudgeStatus,
    passed: row.passed,
    total: row.total,
    runtimeMs: row.runtime_ms,
    memoryKb: row.memory_kb,
    message: row.message,
    sourcePreview: row.source.split('\n').slice(0, 3).join(' / '),
    results: Array.isArray(row.detail) ? (row.detail as unknown as JudgeCaseResult[]) : [],
  }));
}
