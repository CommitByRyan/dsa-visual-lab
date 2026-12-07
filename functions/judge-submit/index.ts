/**
 * 代码实验室「提交判题」转发函数
 *
 * 职责：
 * 1. 小程序包内没有 Python / C++ / Java 编译器，本函数把「语言 + 源码 + 用例输入」
 *    转发给外部执行沙箱（judge0 或自建容器池），轮询结果后归一化成统一状态码回传。
 * 2. 密钥只存在服务端环境变量里，前端永远拿不到。
 * 3. 每次判题都落一条 judge_submissions，供「提交历史」与「失败详情」使用。
 * 4. 按 device_id 做频率限制，避免把外部判题额度刷爆。
 *
 * 外部执行服务「待填」的两个空位（缺任意一个即视为未配置，前端会自动退回本地样例对拍）：
 * - JUDGE_API_BASE   执行服务根地址，例如 https://judge0-ce.p.rapidapi.com 或自建沙箱域名
 * - JUDGE_API_KEY    执行服务密钥（judge0 走 X-Auth-Token，自建一般走 Bearer，两者都会带上）
 *
 * 可选空位（有默认值，不填也能用；仅当你的服务语言 id 与 judge0 CE 默认不同才需要改）：
 * - JUDGE_LANG_PYTHON / JUDGE_LANG_CPP / JUDGE_LANG_JAVA
 *
 * 部署：meoo-cli cloud deploy-function -n judge-submit -j false
 *      （-j false 必须的：本项目定位免登录，匿名用户也要能提交）
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const functionName = 'judge-submit';

/** 统一状态码，前端按这个枚举渲染失败详情 */
type JudgeStatus = 'AC' | 'WA' | 'CE' | 'RE' | 'TLE' | 'MLE' | 'JE';

interface CaseInput {
  name?: unknown
  stdin?: unknown
  expected_stdout?: unknown
  time_limit_ms?: unknown
  memory_limit_kb?: unknown
}

interface CaseResult {
  name: string
  status: JudgeStatus
  expected: string
  actual: string
  stderr: string
  compile_error: string
  runtime_ms: number
  memory_kb: number
}

const jsonHeaders = { 'Content-Type': 'application/json' };

const MAX_CASES = 8;
const MAX_SOURCE_CHARS = 20000;
/** 同一 device_id 在窗口内最多允许的提交次数 */
const RATE_LIMIT_PER_MIN = 8;

const DEFAULT_LANG_IDS: Record<string, string> = {
  python: '71',
  cpp: '54',
  java: '62',
};

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: jsonHeaders });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** judge0 的数字状态 → 本项目状态码 */
function mapJudge0Status(id: number): JudgeStatus {
  if (id === 3) return 'AC';
  if (id === 4) return 'WA';
  if (id === 5 || id === 12) return 'TLE';
  if (id === 6) return 'CE';
  if (id === 10) return 'MLE';
  if (id === 7 || id === 8 || id === 11) return 'RE';
  return 'JE';
}

function langIdOf(lang: string): string | null {
  const key = lang.toLowerCase();
  const envName = key === 'python' ? 'JUDGE_LANG_PYTHON' : key === 'cpp' ? 'JUDGE_LANG_CPP' : key === 'java' ? 'JUDGE_LANG_JAVA' : '';
  if (!envName) return null;
  return Deno.env.get(envName) || DEFAULT_LANG_IDS[key] || null;
}

interface UpstreamSubmission {
  token?: unknown
  status?: { id?: unknown; description?: unknown }
  stdout?: unknown
  stderr?: unknown
  compile_output?: unknown
  message?: unknown
  time?: unknown
  memory?: unknown
}

/**
 * 提交单个用例并轮询到终态。
 * 返回 null 表示上游没有按预期返回 token。
 */
async function runOneCase(
  baseUrl: string,
  apiKey: string,
  languageId: string,
  source: string,
  stdin: string,
  timeLimitMs: number,
  memoryLimitKb: number,
  requestId: string,
): Promise<UpstreamSubmission | null> {
  const startTime = Date.now();
  const upstreamHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Auth-Token': apiKey,
    Authorization: `Bearer ${apiKey}`,
  };

  const createRes = await fetch(`${baseUrl.replace(/\/$/, '')}/submissions?base64_encoded=false`, {
    method: 'POST',
    headers: upstreamHeaders,
    body: JSON.stringify({
      language_id: Number(languageId) || languageId,
      source_code: source,
      stdin,
      number_of_runs: 1,
      cpu_time_limit_ms: Math.max(250, timeLimitMs),
      memory_limit_kb: Math.max(8192, memoryLimitKb),
    }),
  });

  if (!createRes.ok) {
    const body = (await createRes.text()).slice(0, 300);
    console.error(`[${functionName}] upstream create failed ${requestId} status=${createRes.status}: ${body}`);
    throw new Error(`执行服务返回 ${createRes.status}，请检查 JUDGE_API_BASE 与 JUDGE_API_KEY 是否匹配`);
  }

  const created = (await createRes.json()) as UpstreamSubmission;
  const token = asString(created.token);
  if (!token) return null;
  console.info(`[${functionName}] upstream queued ${requestId} token=${token.slice(0, 8)} lang=${languageId}`);

  // 轮询：最长 = 用例时限 + 12s 排队余量，每 400ms 一次
  const deadline = startTime + timeLimitMs + 12000;
  let latest: UpstreamSubmission = created;
  while (Date.now() < deadline) {
    await sleep(400);
    const pollRes = await fetch(
      `${baseUrl.replace(/\/$/, '')}/submissions/${encodeURIComponent(token)}?base64_encoded=false`,
      { headers: upstreamHeaders },
    );
    if (!pollRes.ok) {
      const body = (await pollRes.text()).slice(0, 300);
      console.error(`[${functionName}] upstream poll failed ${requestId} status=${pollRes.status}: ${body}`);
      throw new Error(`执行服务查询失败，返回 ${pollRes.status}`);
    }
    latest = (await pollRes.json()) as UpstreamSubmission;
    const statusId = asNumber(latest.status?.id, 0);
    if (statusId >= 3) {
      console.info(`[${functionName}] upstream done ${requestId} statusId=${statusId} durationMs=${Date.now() - startTime}`);
      return latest;
    }
  }

  console.warn(`[${functionName}] upstream timeout ${requestId} token=${token.slice(0, 8)}`);
  return { ...latest, status: { id: 12, description: 'Time Limit Exceeded' } };
}

function toCaseResult(name: string, sub: UpstreamSubmission | null, expected: string): CaseResult {
  const statusId = asNumber(sub?.status?.id, 0);
  const status: JudgeStatus = sub ? mapJudge0Status(statusId) : 'JE';
  // 上游偶发返回 null stdout（CE/RE 时），统一成空串供前端逐行 diff
  const time = asNumber(sub?.time, 0);
  const memory = asNumber(sub?.memory, 0);

  return {
    name,
    status,
    expected,
    actual: asString(sub?.stdout),
    stderr: asString(sub?.stderr),
    compile_error: asString(sub?.compile_output) || (status === 'CE' ? asString(sub?.message) : ''),
    runtime_ms: Math.round(time * 1000),
    memory_kb: Math.round(memory),
  };
}

/** 归一化输出：\r\n → \n、逐行去首尾空格并压缩行内空格、去掉尾部空行。返回可直接比较的字符串 */
function normalizeLines(text: string): string {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim().replace(/\s+/g, ' '));
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.join('\n');
}

Deno.serve(async (req) => {
  const requestId = crypto.randomUUID().slice(0, 8);
  const startTime = Date.now();

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = asString(body.action, 'submit');

    const apiBase = Deno.env.get('JUDGE_API_BASE');
    const apiKey = Deno.env.get('JUDGE_API_KEY');
    const configured = Boolean(apiBase && apiKey);

    // 探测模式：前端据此决定展示「云端判题」还是退回「本地对拍」
    if (action === 'status') {
      console.info(`[${functionName}] status ${requestId} configured=${configured}`);
      return json({ configured, reason: configured ? '' : 'JUDGE_API_BASE / JUDGE_API_KEY 尚未配置' });
    }

    if (!configured) {
      console.warn(`[${functionName}] not configured ${requestId}`);
      return json(
        {
          code: 'JUDGE_SERVICE_NOT_CONFIGURED',
          error: '判题服务尚未配置：补齐执行服务地址与密钥后即可真判题，当前请先用本地样例对拍',
          configured: false,
        },
        503,
      );
    }

    const nodeId = asString(body.nodeId).slice(0, 64);
    const lang = asString(body.lang).toLowerCase();
    const source = asString(body.source);
    const deviceId = asString(body.deviceId).slice(0, 64);
    const rawCases = Array.isArray(body.cases) ? body.cases.slice(0, MAX_CASES) : [];

    if (!nodeId || !source) {
      return json({ code: 'INVALID_REQUEST', error: '缺少题目或源码' }, 400);
    }
    if (source.length > MAX_SOURCE_CHARS) {
      return json({ code: 'SOURCE_TOO_LONG', error: `源码超过 ${MAX_SOURCE_CHARS} 字符，无法提交` }, 400);
    }
    const languageId = langIdOf(lang);
    if (!languageId) {
      return json({ code: 'LANG_UNSUPPORTED', error: '只支持 Python / C++ / Java 三种语言' }, 400);
    }
    if (rawCases.length === 0) {
      return json({ code: 'NO_CASES', error: '本题没有可用用例' }, 400);
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    // 频率限制：查最近 60s 该设备的提交条数
    if (deviceId) {
      const since = new Date(Date.now() - 60000).toISOString();
      const { count } = await supabaseAdmin
        .from('judge_submissions')
        .select('id', { count: 'exact', head: true })
        .eq('device_id', deviceId)
        .gte('created_at', since);
      if ((count ?? 0) >= RATE_LIMIT_PER_MIN) {
        console.warn(`[${functionName}] rate limited ${requestId} device=${deviceId.slice(0, 8)}`);
        return json({ code: 'RATE_LIMITED', error: '提交太频繁了，请 1 分钟后再试' }, 429);
      }
    }

    const cases: CaseInput[] = rawCases as CaseInput[];
    const results: CaseResult[] = [];
    let aborted = false;
    let abortMessage = '';

    for (let i = 0; i < cases.length; i += 1) {
      const c = cases[i];
      const name = asString(c.name, `用例 ${i + 1}`);
      const stdin = asString(c.stdin);
      const expected = asString(c.expected_stdout);
      const timeLimitMs = Math.min(5000, Math.max(250, asNumber(c.time_limit_ms, 2000)));
      const memoryLimitKb = Math.min(1048576, Math.max(8192, asNumber(c.memory_limit_kb, 262144)));

      if (aborted) {
        results.push({ name, status: 'JE', expected, actual: '', stderr: '', compile_error: '', runtime_ms: 0, memory_kb: 0 });
        continue;
      }

      try {
        const sub = await runOneCase(
          apiBase!,
          apiKey!,
          languageId,
          source,
          stdin,
          timeLimitMs,
          memoryLimitKb,
          `${requestId}-${i}`,
        );
        const one = toCaseResult(name, sub, expected);
        // AC 还要自己再核一遍输出，避免上游把「期望」也当成通过依据
        if (one.status === 'AC') {
          const a = normalizeLines(one.actual);
          const b = normalizeLines(one.expected);
          if (a !== b) one.status = 'WA';
        }
        results.push(one);
        // 编译错误只需判一次，后续用例直接跳过，省额度
        if (one.status === 'CE') {
          aborted = true;
          abortMessage = one.compile_error || '编译失败';
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        aborted = true;
        abortMessage = message;
        results.push({ name, status: 'JE', expected, actual: '', stderr: message, compile_error: '', runtime_ms: 0, memory_kb: 0 });
      }
    }

    const passed = results.filter((r) => r.status === 'AC').length;
    const total = results.length;
    const worst = results.find((r) => r.status !== 'AC');
    const status: JudgeStatus = aborted && !worst ? 'JE' : passed === total ? 'AC' : worst ? worst.status : 'AC';
    const message = status === 'AC'
      ? `全部 ${total} 个用例通过`
      : aborted
        ? abortMessage
        : status === 'WA'
          ? '输出与期望不一致'
          : status === 'CE'
            ? '编译不通过'
            : status === 'TLE'
              ? '超出时间限制'
              : status === 'MLE'
                ? '超出内存限制'
                : status === 'RE'
                  ? '运行时出错'
                  : '判题服务异常';

    const runtimeMs = results.reduce((m, r) => Math.max(m, r.runtime_ms), 0);
    const memoryKb = results.reduce((m, r) => Math.max(m, r.memory_kb), 0);

    // 落库：提交历史 + 失败详情都靠这一行
    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from('judge_submissions')
      .insert({
        node_id: nodeId,
        lang,
        source,
        status,
        passed,
        total,
        runtime_ms: runtimeMs,
        memory_kb: memoryKb,
        detail: results as unknown as Record<string, unknown>[],
        message,
        device_id: deviceId,
      })
      .select('id');

    if (insertErr) {
      console.error(`[${functionName}] history insert failed ${requestId}: ${insertErr.message}`);
    }

    console.info(
      `[${functionName}] judged ${requestId} node=${nodeId} lang=${lang} status=${status} passed=${passed}/${total} durationMs=${Date.now() - startTime}`,
    );

    return json({
      configured: true,
      submissionId: inserted?.[0]?.id ?? null,
      status,
      passed,
      total,
      runtime_ms: runtimeMs,
      memory_kb: memoryKb,
      message,
      results,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[${functionName}] failed ${requestId}: ${message}`);
    return json({ code: 'JUDGE_FAILED', error: message, configured: true }, 500);
  }
});
