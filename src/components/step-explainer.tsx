/**
 * 讲解区：当前步骤的人类可读说明 + 变量监视窗口 + 伪代码（折叠切换，行号联动高亮）。
 * 与画布争空间，所以伪代码用折叠面板而不是并列展示。
 */
import { useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import type { Frame } from '@/lib/viz/types';
import { ACTION_LABEL, TONE } from '@/lib/viz/tone';

const FONT_SIZE = { 1: 13, 2: 15, 3: 17 } as const;

interface Props {
  frame: Frame;
  pseudocode: string[];
  fontScale: 1 | 2 | 3;
  /** 点某一伪代码行 → 跳到代码实验室看对应的三语言实现；不传则不可点 */
  onPseudoLineTap?: (line: number) => void;
}

export default function StepExplainer({ frame, pseudocode, fontScale, onPseudoLineTap }: Props) {
  const [showCode, setShowCode] = useState(false);
  const size = FONT_SIZE[fontScale];
  const tone = TONE[frame.action === 'SWAP' ? 'swap' : frame.action === 'COMPARE' ? 'compare' : 'active'];

  return (
    <View className="organic-card w-full" style={{ backgroundColor: 'var(--card)' }}>
      <View className="flex items-center justify-between px-4 pt-3">
        <View
          className="flex items-center organic-pill px-3"
          style={{ backgroundColor: tone.fill, height: '24px', gap: '4px' }}
        >
          <Text style={{ fontSize: '11px', fontWeight: '700', color: tone.ink }}>
            {ACTION_LABEL[frame.action] ?? '观察'}
          </Text>
        </View>
        <View
          className="flex items-center organic-pill px-3"
          style={{ backgroundColor: 'var(--muted)', height: '24px', gap: '4px' }}
          onClick={() => setShowCode((v) => !v)}
        >
          <View
            className={showCode ? 'i-lucide-chevron-up' : 'i-lucide-code-xml'}
            style={{ width: '12px', height: '12px', color: 'var(--muted-foreground)' }}
          />
          <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)' }}>
            {showCode ? '收起代码' : '看伪代码'}
          </Text>
        </View>
      </View>

      <ScrollView scrollY style={{ maxHeight: showCode ? '96px' : '132px' }}>
        <View style={{ padding: '0 16px' }}>
          <Text style={{ fontSize: `${size}px`, lineHeight: `${size + 8}px`, color: 'var(--foreground)', fontWeight: '500' }}>
            {frame.say}
          </Text>
          <View style={{ height: '10px' }} />
        </View>
      </ScrollView>

      {frame.vars.length > 0 ? (
        <View className="flex flex-wrap px-4 pb-3" style={{ gap: '6px' }}>
          {frame.vars.map((v, i) => {
            const t = TONE[v.tone ?? 'default'];
            return (
              <View
                key={`${v.key}-${i}`}
                className="flex items-center organic-pill px-3"
                style={{ backgroundColor: t.fill, height: '26px', gap: '4px' }}
              >
                <Text style={{ fontSize: '10px', fontWeight: '600', color: t.ink, opacity: 0.75 }}>{v.key}</Text>
                <Text style={{ fontSize: '12px', fontWeight: '700', color: t.ink }}>{v.value}</Text>
              </View>
            );
          })}
        </View>
      ) : <View style={{ height: '10px' }} />}

      {showCode ? (
        <View
          className="w-full organic-card"
          style={{ backgroundColor: 'var(--muted)', borderTopLeftRadius: '0', borderTopRightRadius: '0', padding: '10px 12px' }}
        >
          <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', display: 'block', marginBottom: '4px' }}>
            {onPseudoLineTap ? '点任意一行 → 看它在代码实验室里怎么写' : ''}
          </Text>
          {pseudocode.map((line, i) => {
            const no = i + 1;
            const on = frame.lines.includes(no);
            return (
              <View
                key={no}
                className="flex items-start"
                style={{ gap: '8px', borderRadius: '6px', backgroundColor: on ? 'var(--secondary)' : 'transparent', padding: '1px 4px' }}
                onClick={onPseudoLineTap ? () => onPseudoLineTap(no) : undefined}
              >
                <Text style={{ fontSize: '10px', color: on ? 'var(--primary)' : 'var(--muted-foreground)', width: '16px', textAlign: 'right', lineHeight: '18px' }}>
                  {no}
                </Text>
                <Text
                  style={{
                    fontSize: '12px',
                    lineHeight: '18px',
                    flex: 1,
                    fontFamily: 'monospace',
                    fontWeight: on ? '700' : '500',
                    color: on ? 'var(--primary)' : 'var(--muted-foreground)',
                  }}
                >
                  {line || ' '}
                </Text>
                {on && onPseudoLineTap ? (
                  <View className="i-lucide-arrow-up-right" style={{ width: '11px', height: '11px', color: 'var(--primary)', marginTop: '3px', flexShrink: 0 }} />
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
