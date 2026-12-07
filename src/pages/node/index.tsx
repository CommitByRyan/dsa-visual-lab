/**
 * 知识节点详情页：讲清「它是什么、什么时候用、复杂度假如何」，
 * 动画本体在实验室页，这里只做静态讲解与入口。
 */
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import CodeLab from '@/components/code-lab';
import SoftBlob from '@/components/soft-blob';
import { CODE_LAB_BY_NODE } from '@/lib/content/code-lab';
import { DIFFICULTY_LABEL, MODULE_BY_ID, NODE_BY_ID, siblings } from '@/lib/content/nodes';
import { nodeIcon } from '@/lib/icons';
import { GENERATORS } from '@/lib/viz/generators';
import { useProgressStore, statusOf } from '@/store/progress-store';

export default function NodePage() {
  const router = Taro.useRouter();
  const id = String(router.params?.id ?? '');
  const node = NODE_BY_ID[id];

  const nodes = useProgressStore((s) => s.nodes);
  const favorites = useProgressStore((s) => s.favorites);
  const toggleFavorite = useProgressStore((s) => s.toggleFavorite);
  const pref = useProgressStore((s) => s.pref);
  const [showCode, setShowCode] = useState(false);

  const nav = useMemo(() => (node ? siblings(node.id) : { prev: null, next: null }), [node]);

  useEffect(() => {
    if (node) Taro.setNavigationBarTitle({ title: node.title });
  }, [node]);

  if (!node) {
    return (
      <View className="flex items-center justify-center" style={{ minHeight: '60vh', backgroundColor: 'var(--background)' }}>
        <Text style={{ fontSize: '14px', color: 'var(--muted-foreground)' }}>节点不存在</Text>
      </View>
    );
  }

  const mod = MODULE_BY_ID[node.module];
  const status = statusOf(node.id, nodes);
  const fav = favorites.includes(node.id);
  const hasAnim = Boolean(GENERATORS[node.id]);
  const lab = CODE_LAB_BY_NODE[node.id];

  return (
    <ScrollView scrollY style={{ height: '100vh' }} className="py-4">
      <View className="w-full relative overflow-hidden" style={{ padding: '0 16px' }}>
        <View style={{ position: 'absolute', left: '-40px', top: '-20px' }}>
          <SoftBlob tint="peach" size={150} />
        </View>
        <View style={{ position: 'absolute', right: '-30px', top: '30px' }}>
          <SoftBlob tint="mint" size={110} delay={1.4} />
        </View>

        <View className="relative" style={{ paddingTop: '18px' }}>
          <View className="flex items-center" style={{ gap: '6px' }}>
            <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--primary)' }}>{mod.emoji} {mod.name}</Text>
            <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)' }}>· {DIFFICULTY_LABEL[node.difficulty]}</Text>
            {status === 'mastered' ? (
              <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--mint-ink)' }}>· 已掌握</Text>
            ) : status === 'learning' ? (
              <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--butter-ink)' }}>· 学习中</Text>
            ) : null}
          </View>

          <View className="flex items-center" style={{ gap: '10px', marginTop: '8px' }}>
            <View className="flex items-center justify-center organic-blob animate-floaty" style={{ width: '58px', height: '58px', backgroundColor: 'var(--secondary)' }}>
              <View className={nodeIcon(node.id)} style={{ width: '27px', height: '27px', color: 'var(--primary)' }} />
            </View>
            <View className="flex-1">
              <Text style={{ fontSize: '22px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>{node.title}</Text>
              <Text style={{ fontSize: '13px', color: 'var(--muted-foreground)' }}>{node.tagline}</Text>
            </View>
          </View>

          <View className="flex items-center" style={{ gap: '10px', marginTop: '16px' }}>
            <View
              className="flex-1 flex items-center justify-center organic-pill"
              style={{
                height: '48px',
                background: hasAnim ? 'linear-gradient(135deg, var(--primary), var(--ring))' : 'var(--muted)',
                boxShadow: '0 12px 26px -12px rgba(255,127,80,.8)',
              }}
              onClick={() => {
                if (!hasAnim) return;
                Taro.navigateTo({ url: `/pages/lab/index?id=${node.id}` });
              }}
            >
              <View className="i-lucide-play" style={{ width: '16px', height: '16px', color: hasAnim ? '#ffffff' : 'var(--muted-foreground)' }} />
              <Text style={{ fontSize: '15px', fontWeight: '700', color: hasAnim ? '#ffffff' : 'var(--muted-foreground)', marginLeft: '6px' }}>
                打开动画，一步步看
              </Text>
            </View>
            <View
              className="flex items-center justify-center organic-pill"
              style={{ width: '48px', height: '48px', backgroundColor: fav ? 'var(--butter)' : 'var(--card)', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)' }}
              onClick={() => toggleFavorite(node.id)}
            >
              <View className={fav ? 'i-lucide-star' : 'i-lucide-star-off'} style={{ width: '20px', height: '20px', color: fav ? 'var(--butter-ink)' : 'var(--muted-foreground)' }} />
            </View>
          </View>

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '18px' }}>
            <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginBottom: '6px' }}>它是怎么想的</Text>
            {node.concepts.map((p, i) => (
              <Text key={i} style={{ fontSize: '13px', lineHeight: '22px', color: 'var(--popover-foreground)', display: 'block', marginBottom: '10px' }}>
                {p}
              </Text>
            ))}
          </View>

          {node.complexity.length > 0 ? (
            <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '12px' }}>
              <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginBottom: '10px' }}>代价如何</Text>
              <View className="flex items-center" style={{ paddingBottom: '6px', borderBottomWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)' }}>
                <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)', width: '72px' }}>场景</Text>
                <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)', flex: 1 }}>平均</Text>
                <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)', flex: 1 }}>最坏</Text>
                <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)', flex: 1 }}>空间</Text>
              </View>
              {node.complexity.map((r, i) => (
                <View key={i} className="flex items-center" style={{ paddingTop: '8px' }}>
                  <Text style={{ fontSize: '12px', color: 'var(--foreground)', fontWeight: '600', width: '72px' }}>{r.name}</Text>
                  <Text style={{ fontSize: '12px', color: 'var(--popover-foreground)', flex: 1 }}>{r.avg}</Text>
                  <Text style={{ fontSize: '12px', color: 'var(--popover-foreground)', flex: 1 }}>{r.worst}</Text>
                  <Text style={{ fontSize: '12px', color: 'var(--popover-foreground)', flex: 1 }}>{r.space}</Text>
                </View>
              ))}
              {node.complexity.some((r) => r.stable) ? (
                <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', display: 'block', marginTop: '8px' }}>
                  稳定性：{node.complexity.map((r) => r.stable).filter(Boolean).join(' / ')}
                </Text>
              ) : null}
            </View>
          ) : null}

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '12px' }}>
            <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginBottom: '10px' }}>用在哪里</Text>
            <View className="flex items-center flex-wrap" style={{ gap: '8px' }}>
              {node.scenes.map((s) => (
                <View key={s} className="organic-pill" style={{ backgroundColor: 'var(--accent)', padding: '6px 12px' }}>
                  <Text style={{ fontSize: '12px', color: 'var(--accent-foreground)', fontWeight: '600' }}>{s}</Text>
                </View>
              ))}
            </View>
          </View>

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '12px' }}>
            <View className="flex items-center justify-between">
              <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)' }}>伪代码（只读）</Text>
              <View className="organic-pill flex items-center" style={{ backgroundColor: 'var(--muted)', padding: '4px 10px', gap: '4px' }} onClick={() => setShowCode((v) => !v)}>
                <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)' }}>{showCode ? '收起' : '展开'}</Text>
              </View>
            </View>
            {showCode ? (
              <View style={{ backgroundColor: 'var(--muted)', borderRadius: '18px', padding: '12px', marginTop: '10px' }}>
                {node.pseudocode.map((line, i) => (
                  <View key={i} className="flex items-start" style={{ gap: '8px' }}>
                    <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', width: '14px', textAlign: 'right', lineHeight: '18px' }}>{i + 1}</Text>
                    <Text style={{ fontSize: '12px', lineHeight: '18px', fontFamily: 'monospace', color: 'var(--popover-foreground)', flex: 1 }}>{line || ' '}</Text>
                  </View>
                ))}
                <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', display: 'block', marginTop: '8px' }}>
                  动画播放时，当前执行到的行会在播放器上方自动高亮。
                </Text>
              </View>
            ) : null}
          </View>

          {lab ? (
            <View style={{ marginTop: '16px' }}>
              <View className="flex items-center justify-between" style={{ marginBottom: '10px' }}>
                <Text style={{ fontSize: '16px', fontWeight: '700', color: 'var(--foreground)' }}>代码实验室 · 例题与三语言实现</Text>
                <View className="flex items-center" style={{ gap: '4px' }} onClick={() => Taro.navigateTo({ url: `/pages/code-lab/index?id=${node.id}` })}>
                  <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--primary)' }}>放大阅读</Text>
                  <View className="i-lucide-chevron-right" style={{ width: '13px', height: '13px', color: 'var(--primary)' }} />
                </View>
              </View>
              <CodeLab entry={lab} fontScale={pref.fontScale} compact />
            </View>
          ) : null}

          <View className="flex items-center" style={{ gap: '10px', marginTop: '14px' }}>
            {nav.prev ? (
              <View className="flex-1 organic-card" style={{ backgroundColor: 'var(--card)', padding: '12px 14px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)' }} onClick={() => Taro.redirectTo({ url: `/pages/node/index?id=${nav.prev?.id}` })}>
                <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', display: 'block' }}>← 上一个</Text>
                <Text style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>{nav.prev.title}</Text>
              </View>
            ) : <View className="flex-1" />}
            {nav.next ? (
              <View className="flex-1 organic-card" style={{ backgroundColor: 'var(--card)', padding: '12px 14px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)', textAlign: 'right' }} onClick={() => Taro.redirectTo({ url: `/pages/node/index?id=${nav.next?.id}` })}>
                <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', display: 'block' }}>下一个 →</Text>
                <Text style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>{nav.next.title}</Text>
              </View>
            ) : <View className="flex-1" />}
          </View>
          <View style={{ height: '28px' }} />
        </View>
      </View>
    </ScrollView>
  );
}
