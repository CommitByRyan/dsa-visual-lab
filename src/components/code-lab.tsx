/**
 * 代码实验室组件：例题 + Python / C++ / Java 三语言对照源码（逐行注释、行号、可复制）。
 * 小程序形态没有代码执行环境，本组件只做「阅读与对照」，不编译不判题。
 */
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import JudgePanel from '@/components/judge-panel';
import type { CodeLabEntry, Lang } from '@/lib/content/code-lab/types';
import { LANG_FILE, LANG_LABEL, LANG_ORDER } from '@/lib/content/code-lab/types';
import { TOKEN_COLOR, tokenize } from '@/lib/content/code-lab/highlight';
import { labUrlByLine, lineMapOf, pseudoLineOf } from '@/lib/content/code-lab/anim-link';
import { JUDGE_GAP } from '@/lib/content/code-lab/verify';

interface Props {
  entry: CodeLabEntry;
  /** 讲解字号档位，与播放页共用同一偏好 */
  fontScale?: 1 | 2 | 3;
  /** 传入则组件自带卡片外边距，用于嵌在详情页里 */
  compact?: boolean;
  /** 从动画那边带过来的伪代码行号：用于定位并高亮对应源码 */
  pseudoLine?: number;
}

const CODE_SIZE: Record<1 | 2 | 3, number> = { 1: 11, 2: 12, 3: 13 };

export default function CodeLab({ entry, fontScale = 2, compact = false, pseudoLine }: Props) {
  const [lang, setLang] = useState<Lang>('python');
  const [showHints, setShowHints] = useState(false);
  const [scrollTo, setScrollTo] = useState('');
  /** 被点中的源码行号，0 = 未选中 */
  const [picked, setPicked] = useState(0);
  const code = entry.codes[lang];
  const size = CODE_SIZE[fontScale] ?? 12;
  const anchors = useMemo(() => lineMapOf(entry, lang), [entry, lang]);

  // 从动画跳进来时，滚到对应源码行并标一下
  useEffect(() => {
    if (!pseudoLine) return;
    let hit = 0;
    for (let i = 1; i <= code.lines.length; i += 1) {
      if (pseudoLineOf(entry, lang, i) === pseudoLine) {
        hit = i;
        break;
      }
    }
    if (hit) setScrollTo(`cl-${hit}`);
  }, [pseudoLine, lang, entry, code.lines]);

  const jumpToAnim = (lineNo: number) => {
    const pl = pseudoLineOf(entry, lang, lineNo);
    if (!pl) {
      Taro.showToast({ title: '这一行是输入输出，动画里没有对应步骤', icon: 'none' });
      return;
    }
    Taro.navigateTo({ url: labUrlByLine(entry.nodeId, pl) }).catch(() => {
      Taro.showToast({ title: '这个单元还没有动画', icon: 'none' });
    });
  };

  const copy = () => {
    Taro.setClipboardData({ data: code.lines.join('\n') })
      .then(() => Taro.showToast({ title: '已复制这份代码', icon: 'none' }))
      .catch(() => Taro.showToast({ title: '复制失败，请长按选中', icon: 'none' }));
  };

  /** 本语言实现里有多少行带精确锚点 */
  const anchorCount = Object.keys(anchors).length;
  const pickedPseudo = picked ? pseudoLineOf(entry, lang, picked) : 0;

  return (
    <View style={{ paddingTop: compact ? 0 : '4px' }}>
      {/* ---------- 例题 ---------- */}
      <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px' }}>
        <View className="flex items-center" style={{ gap: '8px' }}>
          <View className="i-lucide-clipboard-list" style={{ width: '16px', height: '16px', color: 'var(--primary)' }} />
          <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', flex: 1 }}>{entry.problem.title}</Text>
        </View>
        {entry.problem.statement.split('\n').map((p, i) => (
          <Text key={i} style={{ fontSize: '13px', lineHeight: '22px', color: 'var(--popover-foreground)', display: 'block', marginTop: '8px' }}>
            {p}
          </Text>
        ))}

        <View style={{ backgroundColor: 'var(--muted)', borderRadius: '18px', padding: '12px', marginTop: '12px' }}>
          <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>输入</Text>
          <Text style={{ fontSize: '12px', lineHeight: '20px', color: 'var(--popover-foreground)', display: 'block', marginTop: '2px' }}>
            {entry.problem.inputDesc}
          </Text>
          <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginTop: '10px' }}>输出</Text>
          <Text style={{ fontSize: '12px', lineHeight: '20px', color: 'var(--popover-foreground)', display: 'block', marginTop: '2px' }}>
            {entry.problem.outputDesc}
          </Text>
          <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginTop: '10px' }}>数据范围</Text>
          <Text style={{ fontSize: '12px', lineHeight: '20px', color: 'var(--popover-foreground)', display: 'block', marginTop: '2px' }}>
            {entry.problem.constraints}
          </Text>
        </View>

        {entry.problem.samples.map((s, i) => (
          <View key={i} className="flex" style={{ gap: '8px', marginTop: '10px' }}>
            <View style={{ flex: 1, backgroundColor: 'var(--secondary)', borderRadius: '16px', padding: '10px 12px' }}>
              <Text style={{ fontSize: '10px', fontWeight: '700', color: 'var(--muted-foreground)', display: 'block' }}>样例 {i + 1} 输入</Text>
              <Text style={{ fontSize: '12px', lineHeight: '19px', fontFamily: 'monospace', color: 'var(--foreground)', display: 'block', marginTop: '4px', whiteSpace: 'pre-line' }}>
                {s.input}
              </Text>
            </View>
            <View style={{ flex: 1, backgroundColor: 'var(--mint)', borderRadius: '16px', padding: '10px 12px' }}>
              <Text style={{ fontSize: '10px', fontWeight: '700', color: 'var(--mint-ink)', display: 'block' }}>样例 {i + 1} 输出</Text>
              <Text style={{ fontSize: '12px', lineHeight: '19px', fontFamily: 'monospace', color: 'var(--mint-ink)', display: 'block', marginTop: '4px', whiteSpace: 'pre-line' }}>
                {s.output}
              </Text>
            </View>
          </View>
        ))}

        <View
          className="flex items-center"
          style={{ gap: '6px', marginTop: '12px' }}
          onClick={() => setShowHints((v) => !v)}
        >
          <View className="organic-pill flex items-center" style={{ backgroundColor: 'var(--butter)', padding: '6px 12px', gap: '4px' }}>
            <View className="i-lucide-lightbulb" style={{ width: '13px', height: '13px', color: 'var(--butter-ink)' }} />
            <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--butter-ink)' }}>思路提示</Text>
          </View>
          <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)' }}>{showHints ? '收起' : '展开（先自己想一想）'}</Text>
        </View>
        {showHints ? (
          <View style={{ marginTop: '8px' }}>
            {entry.problem.hints.map((h, i) => (
              <View key={i} className="flex items-start" style={{ gap: '8px', marginTop: '6px' }}>
                <View className="flex items-center justify-center" style={{ width: '18px', height: '18px', borderRadius: '9px', backgroundColor: 'var(--primary)', marginTop: '2px' }}>
                  <Text style={{ fontSize: '11px', fontWeight: '700', color: '#ffffff' }}>{i + 1}</Text>
                </View>
                <Text style={{ fontSize: '12px', lineHeight: '20px', color: 'var(--popover-foreground)', flex: 1 }}>{h}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* ---------- 三语言切换 ---------- */}
      <View className="flex items-center" style={{ gap: '8px', marginTop: '14px' }}>
        {LANG_ORDER.map((l) => {
          const on = l === lang;
          return (
            <View
              key={l}
              className="flex-1 flex items-center justify-center organic-pill"
              style={{
                height: '40px',
                backgroundColor: on ? 'var(--primary)' : 'var(--card)',
                borderWidth: '1px',
                borderStyle: 'solid',
                borderColor: on ? 'var(--primary)' : 'var(--border)',
              }}
              onClick={() => setLang(l)}
            >
              <Text style={{ fontSize: '13px', fontWeight: '700', color: on ? '#ffffff' : 'var(--muted-foreground)' }}>{LANG_LABEL[l]}</Text>
            </View>
          );
        })}
      </View>

      {/* ---------- 源码面板 ---------- */}
      <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '14px', marginTop: '10px' }}>
        <View className="flex items-center justify-between">
          <View className="flex items-center" style={{ gap: '6px' }}>
            <View className="i-lucide-file-code" style={{ width: '14px', height: '14px', color: 'var(--muted-foreground)' }} />
            <Text style={{ fontSize: '11px', fontFamily: 'monospace', color: 'var(--muted-foreground)' }}>{LANG_FILE[lang]}</Text>
          </View>
          <View className="organic-pill flex items-center" style={{ backgroundColor: 'var(--muted)', padding: '5px 11px', gap: '4px' }} onClick={copy}>
            <View className="i-lucide-copy" style={{ width: '12px', height: '12px', color: 'var(--muted-foreground)' }} />
            <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)' }}>复制</Text>
          </View>
        </View>

        <View className="flex items-center" style={{ gap: '5px', marginTop: '10px' }}>
          <View className="i-lucide-pointer" style={{ width: '12px', height: '12px', color: 'var(--muted-foreground)' }} />
          <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', flex: 1 }}>
            点任意一行 → 看它对应动画的哪一步（{anchorCount > 0 ? `${anchorCount} 行有精确锚点` : '按行号位置估算'}）
          </Text>
        </View>

        <ScrollView scrollY scrollIntoView={scrollTo} scrollWithAnimation style={{ maxHeight: '440px' }} className="mt-2">
          <View style={{ backgroundColor: 'var(--muted)', borderRadius: '16px', padding: '10px 8px' }}>
            {code.lines.map((line, i) => {
              const no = i + 1;
              const on = no === picked;
              const blank = line.trim() === '';
              return (
                <View
                  key={no}
                  id={`cl-${no}`}
                  className="flex items-start"
                  style={{
                    borderRadius: '8px',
                    backgroundColor: on ? 'var(--secondary)' : 'transparent',
                  }}
                  onClick={() => setPicked(no)}
                >
                  <Text
                    style={{
                      fontSize: `${size - 2}px`,
                      lineHeight: `${size + 6}px`,
                      color: on ? 'var(--primary)' : 'var(--muted-foreground)',
                      width: '22px',
                      textAlign: 'right',
                      marginRight: '8px',
                      fontFamily: 'monospace',
                      fontWeight: on ? '700' : '400',
                    }}
                  >
                    {no}
                  </Text>
                  <Text
                    style={{
                      fontSize: `${size}px`,
                      lineHeight: `${size + 6}px`,
                      fontFamily: 'monospace',
                      flex: 1,
                      whiteSpace: 'pre',
                      fontWeight: on ? '600' : '400',
                    }}
                  >
                    {blank ? ' ' : tokenize(line, lang).map((tk, j) => (
                      <Text key={j} style={{ color: TOKEN_COLOR[tk.k] }}>
                        {tk.t}
                      </Text>
                    ))}
                  </Text>
                  {anchors[no] ? (
                    <View className="i-lucide-anchor" style={{ width: '11px', height: '11px', color: 'var(--primary)', marginTop: '4px', flexShrink: 0 }} />
                  ) : (
                    <View style={{ width: '11px', flexShrink: 0 }} />
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>

        {picked ? (
          <View
            className="flex items-center justify-between"
            style={{ gap: '8px', marginTop: '8px', backgroundColor: 'var(--secondary)', borderRadius: '16px', padding: '9px 12px' }}
          >
            <Text style={{ fontSize: '11px', lineHeight: '17px', color: 'var(--popover-foreground)', flex: 1 }}>
              {pickedPseudo > 0 ? (
                <>
                  第 {picked} 行讲的就是
                  <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--primary)' }}>伪代码第 {pickedPseudo} 行</Text>
                  {anchors[picked] ? '（精确锚点）' : '（按位置估算，仅供参考）'}
                </>
              ) : (
                <>第 {picked} 行是输入输出部分，动画里没有对应步骤</>
              )}
            </Text>
            {pickedPseudo > 0 ? (
              <View
                className="organic-pill flex items-center justify-center"
                style={{ backgroundColor: 'var(--primary)', padding: '7px 12px', gap: '4px', flexShrink: 0 }}
                onClick={() => jumpToAnim(picked)}
              >
                <View className="i-lucide-play" style={{ width: '11px', height: '11px', color: '#ffffff' }} />
                <Text style={{ fontSize: '11px', fontWeight: '700', color: '#ffffff' }}>跳到动画</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={{ backgroundColor: 'var(--accent)', borderRadius: '16px', padding: '11px 12px', marginTop: '10px' }}>
          <View className="flex items-center" style={{ gap: '5px' }}>
            <View className="i-lucide-sparkles" style={{ width: '13px', height: '13px', color: 'var(--accent-foreground)' }} />
            <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--accent-foreground)' }}>{LANG_LABEL[lang]} 写法要点</Text>
          </View>
          <Text style={{ fontSize: '12px', lineHeight: '20px', color: 'var(--popover-foreground)', display: 'block', marginTop: '4px' }}>
            {code.note}
          </Text>
        </View>
      </View>

      <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '14px', marginTop: '10px' }}>
        <View className="flex items-center" style={{ gap: '6px' }}>
          <View className="i-lucide-flask-conical" style={{ width: '14px', height: '14px', color: 'var(--lilac-ink)' }} />
          <Text style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)', flex: 1 }}>提交与校验</Text>
        </View>
        <JudgePanel
          nodeId={entry.nodeId}
          lang={lang}
          source={code.lines.join('\n')}
          samples={entry.problem.samples}
        />
      </View>

      <View className="organic-card" style={{ backgroundColor: 'var(--muted)', padding: '13px', marginTop: '10px' }}>
        <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>
          为什么这里不能真的跑代码
        </Text>
        <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--popover-foreground)', display: 'block', marginTop: '4px' }}>
          微信小程序的代码包只允许 JS/WASM，不含 Python、C++、Java 的编译器与运行时，也不允许在客户端起隔离进程。
          所以上面的「样例自测」比对的是你从本地粘回来的输出，验证的是「你有没有读懂这段逻辑」，不代表代码在这里被执行过。
        </Text>
        <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginTop: '10px' }}>
          真判题链路现在到哪一步了
        </Text>
        {JUDGE_GAP.map((g, i) => (
          <View key={g.title} className="flex items-start" style={{ gap: '7px', marginTop: '6px' }}>
            <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--primary)', width: '14px', flexShrink: 0 }}>{i + 1}</Text>
            <Text style={{ fontSize: '11px', lineHeight: '18px', color: 'var(--popover-foreground)', flex: 1 }}>
              <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--foreground)' }}>{g.title}：</Text>
              {g.detail}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
