/**
 * 提交与校验面板：外部执行服务已配置时走云端真判题，未配置时自动退回本地样例对拍。
 *
 * 诚实边界：小程序包内不含 Python / C++ / Java 运行时。云端判题的执行发生在外部沙箱，
 * 沙箱地址与密钥没填时这里绝不假装「跑过了」，而是显示本地对拍并说明原因。
 */
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import SampleVerify from '@/components/sample-verify';
import VerdictDetail, { STATUS_LABEL } from '@/components/verdict-detail';
import { fetchCloudProblem, listSubmissions, probeJudgeService, submitJudge } from '@/api/judge';
import type { JudgeCaseInput, JudgeVerdict, SubmissionHistoryItem } from '@/api/judge';
import type { CodeSample, Lang } from '@/lib/content/code-lab/types';
import { LANG_LABEL } from '@/lib/content/code-lab/types';

interface Props {
  nodeId: string;
  lang: Lang;
  /** 当前语言这份实现的完整源码 */
  source: string;
  /** 题面样例，题库没有这道题时用它兜底成用例 */
  samples: CodeSample[];
}

interface ProbeState {
  loading: boolean;
  configured: boolean;
  reason: string;
}

/** 探测结果在模块级缓存，切题不必反复问服务端 */
let probeCache: { configured: boolean; reason: string } | null = null;

/** 配置好执行服务后调用它，让面板重新探测 */
export function resetJudgeProbe(): void {
  probeCache = null;
}

function timeAgo(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso.slice(0, 16).replace('T', ' ');
  const diff = Date.now() - t;
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
  const d = new Date(t);
  const mm = `${d.getMonth() + 1}`.padStart(2, '0');
  const dd = `${d.getDate()}`.padStart(2, '0');
  const hh = `${d.getHours()}`.padStart(2, '0');
  const mi = `${d.getMinutes()}`.padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}

export default function JudgePanel({ nodeId, lang, source, samples }: Props) {
  const [probe, setProbe] = useState<ProbeState>({
    loading: !probeCache,
    configured: probeCache?.configured ?? false,
    reason: probeCache?.reason ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<JudgeVerdict | null>(null);
  const [history, setHistory] = useState<SubmissionHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState('');

  const runProbe = useCallback(async (force = false) => {
    if (probeCache && !force) {
      setProbe({ loading: false, configured: probeCache.configured, reason: probeCache.reason });
      return;
    }
    setProbe((p) => ({ ...p, loading: true }));
    const res = await probeJudgeService();
    probeCache = res;
    setProbe({ loading: false, configured: res.configured, reason: res.reason });
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await listSubmissions(nodeId, 10));
    } catch (e) {
      const message = e instanceof Error ? e.message : '提交历史读取失败';
      setError(message);
    }
  }, [nodeId]);

  useEffect(() => {
    void runProbe();
  }, [runProbe]);

  useEffect(() => {
    setVerdict(null);
    setError('');
  }, [nodeId, lang]);

  useEffect(() => {
    if (probe.configured) void loadHistory();
  }, [probe.configured, loadHistory]);

  const casesFromSamples = (): JudgeCaseInput[] =>
    samples.map((s, i) => ({
      name: `样例 ${i + 1}`,
      stdin: s.input,
      expected_stdout: s.output,
      time_limit_ms: 2000,
      memory_limit_kb: 262144,
    }));

  const doSubmit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      let cases: JudgeCaseInput[] = [];
      try {
        const cloud = await fetchCloudProblem(nodeId);
        cases = cloud?.cases ?? [];
      } catch {
        cases = [];
      }
      if (cases.length === 0) cases = casesFromSamples();
      if (cases.length === 0) {
        setError('这道题还没有可用用例');
        return;
      }
      const res = await submitJudge({ nodeId, lang, source, cases });
      setVerdict(res);
      const firstBad = res.results.findIndex((r) => r.status !== 'AC');
      if (res.status === 'AC') {
        Taro.showToast({ title: `通过 ${res.passed}/${res.total}`, icon: 'success' });
      } else {
        Taro.showToast({ title: STATUS_LABEL[res.status], icon: 'none' });
      }
      if (firstBad >= 0) setShowHistory(showHistory);
      void loadHistory();
    } catch (e) {
      const err = e as Error & { code?: string };
      if (err.code === 'JUDGE_SERVICE_NOT_CONFIGURED') {
        probeCache = { configured: false, reason: err.message };
        setProbe({ loading: false, configured: false, reason: err.message });
        return;
      }
      setError(err.message || '判题失败');
      Taro.showToast({ title: err.message || '判题失败', icon: 'none' });
    } finally {
      setBusy(false);
    }
  };

  const passed = verdict && verdict.status === 'AC';

  return (
    <View style={{ marginTop: '10px' }}>
      {probe.loading ? (
        <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', display: 'block' }}>正在确认判题服务是否就绪…</Text>
      ) : null}

      {!probe.loading && !probe.configured ? (
        <View>
          <View className="flex items-start" style={{ gap: '7px', backgroundColor: 'var(--butter)', borderRadius: '14px', padding: '9px 11px' }}>
            <View className="i-lucide-plug-zap" style={{ width: '13px', height: '13px', color: 'var(--butter-ink)', flexShrink: 0, marginTop: '2px' }} />
            <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--butter-ink)', flex: 1 }}>
              外部执行服务还没配置（{probe.reason || '缺少执行服务地址与密钥'}），所以这里暂时不能真的编译运行。下面先用「本地样例对拍」：你在自己电脑上跑完，把输出粘进来比对。
            </Text>
          </View>
          <View
            className="organic-pill flex items-center"
            style={{ backgroundColor: 'var(--muted)', padding: '6px 11px', gap: '4px', marginTop: '8px' }}
            onClick={() => void runProbe(true)}
          >
            <View className="i-lucide-refresh-cw" style={{ width: '12px', height: '12px', color: 'var(--muted-foreground)' }} />
            <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)' }}>配置好了？重新探测一次</Text>
          </View>
          <SampleVerify samples={samples} nodeId={nodeId} />
        </View>
      ) : null}

      {!probe.loading && probe.configured ? (
        <View>
          <View className="flex items-center" style={{ gap: '8px' }}>
            <View
              className="organic-pill flex items-center justify-center"
              style={{ backgroundColor: busy ? 'var(--muted)' : 'var(--primary)', padding: '9px 16px', gap: '5px' }}
              onClick={() => void doSubmit()}
            >
              <View className={busy ? 'i-lucide-loader' : 'i-lucide-send'} style={{ width: '13px', height: '13px', color: busy ? 'var(--muted-foreground)' : '#ffffff' }} />
              <Text style={{ fontSize: '12px', fontWeight: '700', color: busy ? 'var(--muted-foreground)' : '#ffffff' }}>
                {busy ? '判题中…' : `提交 ${LANG_LABEL[lang]}`}
              </Text>
            </View>
            <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', flex: 1 }}>
              {busy ? '代码已交给外部沙箱编译运行，请稍候' : '源码会送到执行沙箱真实编译运行'}
            </Text>
          </View>

          {error ? (
            <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--destructive)', display: 'block', marginTop: '8px' }}>{error}</Text>
          ) : null}

          {verdict ? (
            <View style={{ marginTop: '10px' }}>
              <View
                className="flex items-center"
                style={{
                  gap: '8px',
                  backgroundColor: passed ? 'var(--mint)' : 'var(--rose)',
                  borderRadius: '14px',
                  padding: '10px 12px',
                }}
              >
                <View className="i-lucide-flag-triangle" style={{ width: '14px', height: '14px', color: passed ? 'var(--mint-ink)' : 'var(--rose-ink)', flexShrink: 0 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: '13px', fontWeight: '700', color: passed ? 'var(--mint-ink)' : 'var(--rose-ink)', display: 'block' }}>
                    {STATUS_LABEL[verdict.status]} · {verdict.passed}/{verdict.total} 用例通过
                  </Text>
                  <Text style={{ fontSize: '11px', lineHeight: '17px', color: passed ? 'var(--mint-ink)' : 'var(--rose-ink)', display: 'block', marginTop: '2px' }}>
                    {verdict.message}
                    {verdict.runtime_ms > 0 ? ` · 最快 ${verdict.runtime_ms} ms` : ''}
                    {verdict.memory_kb > 0 ? ` · ${Math.round(verdict.memory_kb / 1024)} MB` : ''}
                  </Text>
                </View>
              </View>
              <VerdictDetail results={verdict.results} defaultOpenIndex={verdict.results.findIndex((r) => r.status !== 'AC')} />
            </View>
          ) : null}

          {history.length > 0 ? (
            <View style={{ marginTop: '10px' }}>
              <View className="flex items-center" style={{ gap: '6px' }} onClick={() => setShowHistory((v) => !v)}>
                <View className="i-lucide-history" style={{ width: '13px', height: '13px', color: 'var(--muted-foreground)' }} />
                <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', flex: 1 }}>本题提交历史（{history.length}）</Text>
                <View className="i-lucide-chevron-down" style={{ width: '12px', height: '12px', color: 'var(--muted-foreground)', transform: showHistory ? 'rotate(180deg)' : 'none' }} />
              </View>
              {showHistory ? (
                <View style={{ marginTop: '6px' }}>
                  {history.map((h) => (
                    <View
                      key={h.id}
                      style={{ backgroundColor: 'var(--card)', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)', borderRadius: '14px', padding: '9px 11px', marginTop: '6px' }}
                    >
                      <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', display: 'block' }}>{timeAgo(h.createdAt)}</Text>
                      <View className="flex items-center" style={{ gap: '7px', marginTop: '3px' }}>
                        <View className="organic-pill flex items-center justify-center" style={{ backgroundColor: h.status === 'AC' ? 'var(--mint)' : 'var(--rose)', padding: '3px 8px', flexShrink: 0 }}>
                          <Text style={{ fontSize: '10px', fontWeight: '700', color: h.status === 'AC' ? 'var(--mint-ink)' : 'var(--rose-ink)' }}>
                            {STATUS_LABEL[h.status]}
                          </Text>
                        </View>
                        <Text style={{ fontSize: '11px', color: 'var(--popover-foreground)', flex: 1 }}>
                          {LANG_LABEL[h.lang as Lang] ?? h.lang} · {h.passed}/{h.total}
                          {h.runtimeMs > 0 ? ` · ${h.runtimeMs} ms` : ''}
                        </Text>
                      </View>
                      <Text style={{ fontSize: '10px', lineHeight: '16px', fontFamily: 'monospace', color: 'var(--muted-foreground)', display: 'block', marginTop: '4px', whiteSpace: 'pre-line' }}>
                        {h.sourcePreview}
                      </Text>
                      {h.results.length > 0 ? <VerdictDetail results={h.results} defaultOpenIndex={-1} /> : null}
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
