/**
 * 可视化实验室：核心播放页。
 * 进入时同步生成全部状态帧，之后所有操作都只是「切换当前帧下标」，
 * 因此后退、拖进度条跳跃都是无损的。
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import DatasetSheet from '@/components/dataset-sheet';
import { CODE_LAB_BY_NODE } from '@/lib/content/code-lab';
import FramePlayer from '@/components/frame-player';
import StageCanvas from '@/components/stage-canvas';
import StepExplainer from '@/components/step-explainer';
import { codeLabUrl, framesCovering } from '@/lib/content/code-lab/anim-link';
import { MODULE_BY_ID, NODE_BY_ID, resolveInput } from '@/lib/content/nodes';
import { nodeIcon } from '@/lib/icons';
import { GENERATORS } from '@/lib/viz/generators';
import { LEGEND, TONE } from '@/lib/viz/tone';
import type { NodeInput } from '@/lib/viz/types';
import { useProgressStore } from '@/store/progress-store';

export default function LabPage() {
  const router = Taro.useRouter();
  const id = String(router.params?.id ?? '');
  const node = NODE_BY_ID[id];
  /** 从代码实验室带过来的伪代码行号，用于落到对应那一步 */
  const fromLine = Number(router.params?.line ?? 0) || 0;

  const pref = useProgressStore((s) => s.pref);
  const favorites = useProgressStore((s) => s.favorites);
  const record = useProgressStore((s) => s.record);
  const master = useProgressStore((s) => s.master);
  const touch = useProgressStore((s) => s.touch);
  const toggleFavorite = useProgressStore((s) => s.toggleFavorite);

  const [patch, setPatch] = useState<Partial<NodeInput>>({});
  const [idx, setIdx] = useState(0);
  const [sheet, setSheet] = useState(false);

  const gen = node ? GENERATORS[node.id] : undefined;
  const input = useMemo(() => (node ? resolveInput(node, patch) : undefined), [node, patch]);
  const frames = useMemo(() => {
    if (!node || !gen || !input) return [];
    try {
      return gen(input);
    } catch {
      return [];
    }
  }, [node, gen, input]);

  const total = frames.length;
  const atEnd = idx >= total - 1;

  useEffect(() => {
    if (node && total > 0) touch(node.id, total, 0);
    if (fromLine > 0 && total > 0) {
      const hits = framesCovering(frames, [fromLine]);
      setIdx(hits.length ? hits[0] : 0);
      if (hits.length) Taro.showToast({ title: `已跳到讲第 ${fromLine} 行的那一步`, icon: 'none' });
    } else {
      setIdx(0);
    }
  }, [node, total, touch, fromLine, frames]);

  useEffect(() => {
    if (node && total > 0) record(node.id, idx, total);
  }, [node, idx, total, record]);

  const go = useCallback((i: number) => setIdx(i), []);

  useEffect(() => {
    if (node) Taro.setNavigationBarTitle({ title: node.title });
  }, [node]);

  if (!node) {
    return (
      <View className="flex flex-col items-center justify-center" style={{ minHeight: '100vh', backgroundColor: 'var(--background)', padding: '32px' }}>
        <Text style={{ fontSize: '15px', color: 'var(--muted-foreground)' }}>没找到这个知识节点，请从图谱页重新进入</Text>
      </View>
    );
  }

  const frame = frames[Math.min(idx, Math.max(0, total - 1))];
  const fav = favorites.includes(node.id);
  const mod = MODULE_BY_ID[node.module];

  return (
    <View className="w-full" style={{ minHeight: '100vh', backgroundColor: 'var(--background)' }}>
      <ScrollView scrollY style={{ height: '100vh' }} className="py-3">
        <View className="w-full" style={{ padding: '0 16px' }}>
          <View className="flex items-center justify-between" style={{ marginBottom: '10px' }}>
            <View className="flex items-center" style={{ gap: '8px' }}>
              <View className="flex items-center justify-center organic-pill" style={{ width: '34px', height: '34px', backgroundColor: 'var(--secondary)' }}>
                <View className={nodeIcon(node.id)} style={{ width: '17px', height: '17px', color: 'var(--secondary-foreground)' }} />
              </View>
              <View>
                <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>{node.title}</Text>
                <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)' }}>
                  {mod.name} · 共 {total} 步
                </Text>
              </View>
            </View>
            <View className="flex items-center" style={{ gap: '8px' }}>
              <View
                className="flex items-center justify-center organic-pill"
                style={{ width: '38px', height: '38px', backgroundColor: fav ? 'var(--butter)' : 'var(--muted)' }}
                onClick={() => toggleFavorite(node.id)}
              >
                <View
                  className={fav ? 'i-lucide-star' : 'i-lucide-star-off'}
                  style={{ width: '18px', height: '18px', color: fav ? 'var(--butter-ink)' : 'var(--muted-foreground)' }}
                />
              </View>
              <View
                className="flex items-center organic-pill"
                style={{ height: '38px', padding: '0 14px', backgroundColor: 'var(--muted)', gap: '4px' }}
                onClick={() => setSheet(true)}
              >
                <View className="i-lucide-sliders-horizontal" style={{ width: '15px', height: '15px', color: 'var(--muted-foreground)' }} />
                <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--muted-foreground)' }}>数据</Text>
              </View>
            </View>
          </View>

          {total > 0 && frame ? (
            <>
              <StageCanvas stage={frame.stage} />

              <View className="flex items-center flex-wrap organic-card" style={{ gap: '10px', padding: '10px 14px', marginTop: '10px', backgroundColor: 'var(--card)' }}>
                {LEGEND.map((l) => (
                  <View key={l.tone} className="flex items-center" style={{ gap: '5px' }}>
                    <View style={{ width: '12px', height: '12px', borderRadius: '999px', backgroundColor: TONE[l.tone].fill }} />
                    <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', fontWeight: '600' }}>{l.text}</Text>
                  </View>
                ))}
              </View>

              <View style={{ marginTop: '10px' }}>
                <StepExplainer
                  frame={frame}
                  pseudocode={node.pseudocode}
                  fontScale={pref.fontScale}
                  onPseudoLineTap={
                    CODE_LAB_BY_NODE[node.id]
                      ? (line) => Taro.navigateTo({ url: codeLabUrl(node.id, line) })
                      : undefined
                  }
                />
              </View>

              <View style={{ height: '250px' }} />
            </>
          ) : (
            <View className="organic-card flex flex-col items-center" style={{ backgroundColor: 'var(--card)', padding: '36px 20px' }}>
              <Text style={{ fontSize: '14px', color: 'var(--muted-foreground)', textAlign: 'center' }}>
                这个节点还没有可用的动画，换一组数据或稍后再试
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {total > 0 ? (
        <View
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 40,
            display: 'flex',
            flexDirection: 'column',
            padding: '8px 12px 14px',
            backgroundColor: 'rgba(255,250,240,.92)',
          }}
        >
          {atEnd ? (
            <View className="flex items-center justify-between" style={{ marginBottom: '6px', gap: '8px' }}>
              <Text style={{ fontSize: '12px', color: 'var(--mint-ink)', fontWeight: '700' }}>
                走完最后一步了，这个单元已经算你掌握啦
              </Text>
              <View
                className="flex items-center organic-pill"
                style={{ height: '28px', padding: '0 12px', backgroundColor: 'var(--mint)' }}
                onClick={() => {
                  master(node.id, total);
                  setIdx(0);
                }}
              >
                <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--mint-ink)' }}>重播一遍</Text>
              </View>
            </View>
          ) : null}
          <FramePlayer index={idx} total={total} defaultSpeed={pref.speed} autoplay={false} onChange={go} />
        </View>
      ) : null}

      <DatasetSheet
        node={node}
        input={input as NodeInput}
        open={sheet}
        onClose={() => setSheet(false)}
        onApply={(p) => {
          setPatch((prev) => ({ ...prev, ...p }));
          Taro.showToast({ title: '已重新生成步骤', icon: 'none' });
        }}
      />
    </View>
  );
}
