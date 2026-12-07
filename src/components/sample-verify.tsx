/**
 * 样例自测面板：把本地跑出来的 stdout 粘进来，与题面期望输出逐行对拍。
 *
 * 小程序形态没有 Python / C++ / Java 运行时，所以这里只做「输出比对」这一半，
 * 不做真判题。将来接上判题服务时，只需替换本组件的输入来源，UI 结构可复用。
 */
import { useState } from 'react';
import { Text, Textarea, View } from '@tarojs/components';
import type { CodeSample } from '@/lib/content/code-lab/types';
import { checkAll } from '@/lib/content/code-lab/verify';

interface Props {
  samples: CodeSample[];
  /** 用于区分不同例题的本地草稿，切换语言不影响 */
  nodeId: string;
}

const RUN_HINT: { lang: string; cmd: string }[] = [
  { lang: 'Python', cmd: 'python solution.py' },
  { lang: 'C++', cmd: 'g++ -O2 solution.cpp && ./a.out' },
  { lang: 'Java', cmd: 'javac Solution.java && java Solution' },
];

export default function SampleVerify({ samples, nodeId }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const result = checkAll(samples, samples.map((_, i) => draft[`${nodeId}:${i}`] ?? ''));

  return (
    <View style={{ marginTop: '10px' }}>
      <View
        className="flex items-center justify-between"
        style={{ gap: '8px' }}
        onClick={() => setOpen((v) => !v)}
      >
        <View className="organic-pill flex items-center" style={{ backgroundColor: 'var(--lilac)', padding: '7px 13px', gap: '5px' }}>
          <View className="i-lucide-check" style={{ width: '13px', height: '13px', color: 'var(--lilac-ink)' }} />
          <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--lilac-ink)' }}>样例自测</Text>
          {result.tried > 0 ? (
            <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--lilac-ink)' }}>
              {result.passed}/{samples.length}
            </Text>
          ) : null}
        </View>
        <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', flex: 1 }}>
          {open ? '收起' : '在本地跑完，把输出粘进来对一拍'}
        </Text>
      </View>

      {open ? (
        <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '13px', marginTop: '8px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)' }}>
          <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>第一步：本地运行</Text>
          {RUN_HINT.map((r) => (
            <View key={r.lang} className="flex items-center" style={{ gap: '6px', marginTop: '5px' }}>
              <Text style={{ fontSize: '11px', fontWeight: '600', color: 'var(--muted-foreground)', width: '46px' }}>{r.lang}</Text>
              <Text style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--code-fn)', flex: 1 }}>{r.cmd}</Text>
            </View>
          ))}

          <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginTop: '12px' }}>
            第二步：把每个样例的 stdout 粘进来
          </Text>
          {samples.map((s, i) => {
            const one = result.list[i];
            return (
              <View key={i} style={{ marginTop: '9px' }}>
                <View className="flex items-center justify-between" style={{ gap: '8px' }}>
                  <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', flex: 1 }}>样例 {i + 1} 的输入</Text>
                  <Text style={{ fontSize: '11px', fontWeight: '700', color: one.ok ? 'var(--mint-ink)' : one.tried ? 'var(--destructive)' : 'var(--muted-foreground)' }}>
                    {one.ok ? '通过' : one.tried ? '不一致' : '待粘贴'}
                  </Text>
                </View>
                <Text style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--popover-foreground)', display: 'block', marginTop: '2px' }}>
                  {s.input.replace(/\n/g, ' / ')}
                </Text>
                <View style={{ backgroundColor: 'var(--muted)', borderRadius: '14px', padding: '8px 10px', marginTop: '5px' }}>
                  <Textarea
                    value={draft[`${nodeId}:${i}`] ?? ''}
                    onInput={(e) => setDraft((d) => ({ ...d, [`${nodeId}:${i}`]: e.detail.value }))}
                    placeholder={`期望输出：${s.output.replace(/\n/g, ' / ')}`}
                    style={{ width: '100%', height: '54px', fontSize: '12px', fontFamily: 'monospace', color: 'var(--foreground)', background: 'transparent' }}
                  />
                </View>
                {one.tried && !one.ok ? (
                  <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--destructive)', display: 'block', marginTop: '4px' }}>
                    {one.hint}
                  </Text>
                ) : null}
              </View>
            );
          })}

          {result.tried === samples.length && result.passed === samples.length ? (
            <View style={{ backgroundColor: 'var(--mint)', borderRadius: '14px', padding: '9px 11px', marginTop: '10px' }}>
              <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--mint-ink)' }}>
                样例全过。注意样例只覆盖边界情况，隐藏数据仍可能超时或溢出。
              </Text>
            </View>
          ) : null}

          <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--muted-foreground)', display: 'block', marginTop: '10px' }}>
            这里只比对输出文本，不执行代码：忽略行首尾与行内多余空格，也不看运行时间与内存。
          </Text>
        </View>
      ) : null}
    </View>
  );
}
