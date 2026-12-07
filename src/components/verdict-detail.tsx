/**
 * 判题结果详情渲染：把「编译报错 / 运行时报错 / 答案不对 / 超时超内存」分开讲清楚。
 * 云端判题的实时结果与提交历史里的历史结果共用这一套渲染。
 */
import { useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import type { JudgeCaseResult, JudgeStatus } from '@/api/judge';
import { lineDiff } from '@/lib/content/code-lab/verify';

interface Props {
  results: JudgeCaseResult[];
  /** 默认展开第几个失败用例，-1 = 全部收起 */
  defaultOpenIndex?: number;
}

export const STATUS_LABEL: Record<JudgeStatus, string> = {
  AC: '通过',
  WA: '答案不对',
  CE: '编译报错',
  RE: '运行时报错',
  TLE: '超出时间',
  MLE: '超出内存',
  JE: '判题异常',
};

/** 状态对应的语义色 token（柔和有机风格，不硬编码色值） */
const STATUS_COLOR: Record<JudgeStatus, { bg: string; ink: string }> = {
  AC: { bg: 'var(--mint)', ink: 'var(--mint-ink)' },
  WA: { bg: 'var(--rose)', ink: 'var(--rose-ink)' },
  CE: { bg: 'var(--rose)', ink: 'var(--rose-ink)' },
  RE: { bg: 'var(--rose)', ink: 'var(--rose-ink)' },
  TLE: { bg: 'var(--butter)', ink: 'var(--butter-ink)' },
  MLE: { bg: 'var(--butter)', ink: 'var(--butter-ink)' },
  JE: { bg: 'var(--lilac)', ink: 'var(--lilac-ink)' },
};

/** 每种状态该从哪里下手，给一句可操作的话 */
const STATUS_ADVICE: Record<JudgeStatus, string> = {
  AC: '这个用例的输出与期望完全一致（空格与换行差异已忽略）。',
  WA: '先看第一个不一致的行，通常是格式多了空格、少了换行，或者边界值算错。',
  CE: '编译器没通过，先对照下面第一行报错定位语法或类名。',
  RE: '程序跑起来了但中途崩了，最常见是数组越界、空指针或除零。',
  TLE: '超出时间限制，检查是否把 O(n log n) 写成了 O(n²)，或递归没有出口。',
  MLE: '超出内存限制，注意别一次性开超大数组，递归过深也会撑爆栈。',
  JE: '判题服务本身异常，不是你代码的问题，稍后重试或减少用例数。',
};

function Block({ text, color }: { text: string; color: string }) {
  return (
    <View style={{ backgroundColor: 'var(--muted)', borderRadius: '12px', padding: '9px 10px', marginTop: '6px' }}>
      <Text style={{ fontSize: '11px', lineHeight: '18px', fontFamily: 'monospace', color, display: 'block', whiteSpace: 'pre-wrap' }}>
        {text}
      </Text>
    </View>
  );
}

export default function VerdictDetail({ results, defaultOpenIndex = 0 }: Props) {
  const [open, setOpen] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    results.forEach((r, i) => {
      init[i] = i === defaultOpenIndex && r.status !== 'AC';
    });
    return init;
  });

  return (
    <View style={{ marginTop: '8px' }}>
      {results.map((r, i) => {
        const c = STATUS_COLOR[r.status];
        const expanded = Boolean(open[i]);
        const diff = r.status === 'WA' ? lineDiff(r.expected, r.actual) : [];
        const badCount = diff.filter((d) => !d.same).length;
        return (
          <View
            key={`${r.name}-${i}`}
            style={{ backgroundColor: 'var(--card)', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)', borderRadius: '14px', padding: '10px 11px', marginTop: '7px' }}
          >
            <View className="flex items-center" style={{ gap: '7px' }} onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))}>
              <View className="organic-pill flex items-center justify-center" style={{ backgroundColor: c.bg, padding: '3px 8px', flexShrink: 0 }}>
                <Text style={{ fontSize: '10px', fontWeight: '700', color: c.ink }}>{STATUS_LABEL[r.status]}</Text>
              </View>
              <Text style={{ fontSize: '12px', fontWeight: '600', color: 'var(--foreground)', flex: 1 }}>{r.name}</Text>
              {r.runtime_ms > 0 ? (
                <Text style={{ fontSize: '10px', fontFamily: 'monospace', color: 'var(--muted-foreground)' }}>{r.runtime_ms} ms</Text>
              ) : null}
              <View className="i-lucide-chevron-down" style={{ width: '12px', height: '12px', color: 'var(--muted-foreground)', flexShrink: 0, transform: expanded ? 'rotate(180deg)' : 'none' }} />
            </View>

            {expanded ? (
              <View style={{ marginTop: '7px' }}>
                <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--popover-foreground)', display: 'block' }}>
                  {STATUS_ADVICE[r.status]}
                </Text>

                {r.status === 'CE' ? <Block text={r.compile_error || '编译器没有给出更多信息'} color="var(--destructive)" /> : null}

                {r.status === 'RE' || r.status === 'JE' ? (
                  <Block text={r.stderr || r.compile_error || '运行时没有输出错误信息'} color="var(--destructive)" />
                ) : null}

                {r.status === 'WA' ? (
                  diff.length > 0 ? (
                    <View style={{ marginTop: '7px' }}>
                      <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>
                        期望与实际逐行对比（{badCount} 行不一致）
                      </Text>
                      <ScrollView scrollX style={{ marginTop: '5px' }}>
                        <View style={{ minWidth: '100%' }}>
                          {diff.slice(0, 20).map((d) => (
                            <View
                              key={d.no}
                              className="flex items-start"
                              style={{
                                gap: '6px',
                                padding: '4px 6px',
                                borderRadius: '8px',
                                backgroundColor: d.same ? 'transparent' : 'var(--rose)',
                              }}
                            >
                              <Text style={{ fontSize: '10px', fontFamily: 'monospace', color: 'var(--muted-foreground)', width: '18px', flexShrink: 0 }}>{d.no}</Text>
                              <Text style={{ fontSize: '11px', fontFamily: 'monospace', color: d.same ? 'var(--muted-foreground)' : 'var(--rose-ink)', width: '46%', flexShrink: 0 }}>
                                {d.expected}
                              </Text>
                              <Text style={{ fontSize: '11px', fontFamily: 'monospace', color: d.same ? 'var(--muted-foreground)' : 'var(--rose-ink)', flex: 1 }}>
                                {d.actual}
                              </Text>
                            </View>
                          ))}
                          {diff.length > 20 ? (
                            <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', display: 'block', marginTop: '4px' }}>
                              其余 {diff.length - 20} 行省略
                            </Text>
                          ) : null}
                        </View>
                      </ScrollView>
                      <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', display: 'block', marginTop: '4px' }}>
                        左列是期望输出，右列是你的程序实际输出
                      </Text>
                    </View>
                  ) : null
                ) : null}

                {r.status === 'TLE' || r.status === 'MLE' ? (
                  <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--muted-foreground)', display: 'block', marginTop: '5px' }}>
                    本次实测 {r.runtime_ms} ms / {r.memory_kb > 0 ? `${Math.round(r.memory_kb / 1024)} MB` : '内存未采集到'}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
