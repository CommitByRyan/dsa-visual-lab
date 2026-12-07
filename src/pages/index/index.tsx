/**
 * 首页：一眼看懂「这是什么、今天学什么」，并把 6 大模块作为入口。
 */
import { useMemo } from 'react';
import { Image, ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import ProgressRing from '@/components/progress-ring';
import SoftBlob from '@/components/soft-blob';
import { IMG_HERO } from '@/lib/assets';
import { MODULES, NODES, NODE_BY_ID, nodesOfModule } from '@/lib/content/nodes';
import { moduleIcon, nodeIcon } from '@/lib/icons';
import { overallStats, streakDays, statusOf, useProgressStore } from '@/store/progress-store';

export default function IndexPage() {
  const nodes = useProgressStore((s) => s.nodes);
  const stats = useMemo(() => overallStats(nodes), [nodes]);
  const streak = streakDays();

  const mastered = stats.mastered;
  const next = useMemo(() => NODES.find((n) => statusOf(n.id, nodes) !== 'mastered'), [nodes]);
  const nextMod = next ? MODULES.find((m) => m.id === next.module) : undefined;

  return (
    <ScrollView scrollY style={{ height: '100vh' }} className="py-3">
      <View className="w-full relative overflow-hidden" style={{ padding: '0 16px' }}>
        <View style={{ position: 'absolute', right: '-50px', top: '-10px' }}>
          <SoftBlob tint="peach" size={170} />
        </View>
        <View style={{ position: 'absolute', left: '-56px', top: '150px' }}>
          <SoftBlob tint="mint" size={130} delay={1.6} />
        </View>

        <View className="relative">
          <View className="flex items-center justify-between">
            <View>
              <Text style={{ fontSize: '24px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>数据结构</Text>
              <Text style={{ fontSize: '24px', fontWeight: '700', color: 'var(--primary)', display: 'block' }}>看得见</Text>
            </View>
            <ProgressRing ratio={(mastered / NODES.length) * 100} size={64} caption="掌握" />
          </View>
          <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)', marginTop: '6px', display: 'block' }}>
            25 个动画单元，每个都配一道例题和 Python / C++ / Java 三份注释实现
          </Text>

          <View className="relative flex items-center justify-center" style={{ height: '190px', marginTop: '6px' }}>
            <Image className="animate-floaty" style={{ width: '210px', height: '190px' }} src={IMG_HERO} mode="aspectFit" />
            <View
              className="organic-pill absolute flex items-center"
              style={{ right: '6px', bottom: '22px', backgroundColor: 'var(--card)', padding: '7px 12px', gap: '6px', boxShadow: '0 12px 26px -14px rgba(180,140,110,.6)' }}
            >
              <View className="i-lucide-flame" style={{ width: '14px', height: '14px', color: 'var(--primary)' }} />
              <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--foreground)' }}>连续 {streak} 天</Text>
            </View>
          </View>

          {next ? (
            <View
              className="organic-card"
              style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '4px', boxShadow: '0 16px 34px -20px rgba(255,127,80,.75)' }}
              onClick={() => Taro.navigateTo({ url: `/pages/node/index?id=${next.id}` })}
            >
              <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--primary)' }}>
                {mastered === 0 ? '建议从这里开始' : '接着学这个'}
              </Text>
              <View className="flex items-center" style={{ gap: '10px', marginTop: '8px' }}>
                <View className="flex items-center justify-center" style={{ width: '46px', height: '46px', borderRadius: '18px', backgroundColor: 'var(--secondary)' }}>
                  <View className={nodeIcon(next.id)} style={{ width: '23px', height: '23px', color: 'var(--secondary-foreground)' }} />
                </View>
                <View className="flex-1">
                  <Text style={{ fontSize: '17px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>{next.title}</Text>
                  <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>
                    {nextMod?.name} · {next.tagline}
                  </Text>
                </View>
                <View className="organic-pill flex items-center justify-center" style={{ width: '38px', height: '38px', background: 'linear-gradient(135deg,var(--primary),var(--ring))' }}>
                  <View className="i-lucide-play" style={{ width: '16px', height: '16px', color: '#ffffff' }} />
                </View>
              </View>
              {nodes[next.id]?.status === 'learning' ? (
                <Text style={{ fontSize: '11px', color: 'var(--butter-ink)', fontWeight: '700', display: 'block', marginTop: '10px' }}>
                  上次停在第 {(nodes[next.id]?.step ?? 0) + 1} 步，进去后可以从头顺一遍
                </Text>
              ) : null}
            </View>
          ) : (
            <View className="organic-card flex items-center" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '4px', gap: '12px' }}>
              <Text style={{ fontSize: '26px' }}>🎉</Text>
              <View>
                <Text style={{ fontSize: '16px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>25 个单元全部走完</Text>
                <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>挑几个反复看，动画倒带是无损的</Text>
              </View>
            </View>
          )}

          <View className="flex items-center justify-between" style={{ marginTop: '20px' }}>
            <Text style={{ fontSize: '16px', fontWeight: '700', color: 'var(--foreground)' }}>六大模块</Text>
            <View className="flex items-center" style={{ gap: '4px' }} onClick={() => Taro.switchTab({ url: '/pages/map/index' })}>
              <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--primary)' }}>全部图谱</Text>
              <View className="i-lucide-chevron-right" style={{ width: '13px', height: '13px', color: 'var(--primary)' }} />
            </View>
          </View>

          <View className="flex items-center flex-wrap" style={{ gap: '10px', marginTop: '12px' }}>
            {MODULES.map((m) => {
              const list = nodesOfModule(m.id);
              const done = list.filter((n) => statusOf(n.id, nodes) === 'mastered').length;
              return (
                <View
                  key={m.id}
                  className="organic-card"
                  style={{ width: 'calc(50% - 5px)', backgroundColor: `var(--${m.tint})`, padding: '14px' }}
                  onClick={() => Taro.switchTab({ url: '/pages/map/index' })}
                >
                  <View className="flex items-center justify-between">
                    <View className={moduleIcon(m.id)} style={{ width: '22px', height: '22px', color: 'var(--foreground)' }} />
                    <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--muted-foreground)' }}>{done}/{list.length}</Text>
                  </View>
                  <Text style={{ fontSize: '14px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginTop: '8px' }}>{m.name}</Text>
                  <Text style={{ fontSize: '11px', color: 'var(--popover-foreground)', marginTop: '2px', display: 'block' }}>
                    {list
                      .slice(0, 2)
                      .map((n) => n.title)
                      .join(' · ')}
                    {list.length > 2 ? ` +${list.length - 2}` : ''}
                  </Text>
                  <View style={{ marginTop: '10px', height: '5px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,.6)' }}>
                    <View
                      style={{
                        width: `${Math.round((done / list.length) * 100)}%`,
                        height: '5px',
                        borderRadius: '999px',
                        backgroundColor: 'var(--primary)',
                        transition: 'width .4s ease',
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </View>

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '18px' }}>
            <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginBottom: '10px' }}>怎么用效果最好</Text>
            {[
              { icon: 'i-lucide-rewind', text: '看不懂就倒回去：后退和拖进度条都是直接取那一帧，不会乱' },
              { icon: 'i-lucide-gauge', text: '一遍不够就 4 倍速刷整体节奏，再 0.5 倍速抠关键步骤' },
              { icon: 'i-lucide-shuffle', text: '换个数据再跑：同样的流程，不同输入会让你看清分支' },
              { icon: 'i-lucide-code', text: '动画看完去代码实验室对一遍，三种语言怎么写这一步' },
            ].map((t) => (
              <View key={t.text} className="flex items-start" style={{ gap: '10px', marginBottom: '10px' }}>
                <View className="flex items-center justify-center" style={{ width: '28px', height: '28px', borderRadius: '12px', backgroundColor: 'var(--accent)', flexShrink: 0 }}>
                  <View className={t.icon} style={{ width: '15px', height: '15px', color: 'var(--accent-foreground)' }} />
                </View>
                <Text style={{ fontSize: '12px', lineHeight: '19px', color: 'var(--popover-foreground)', flex: 1 }}>{t.text}</Text>
              </View>
            ))}
          </View>

          <View
            className="organic-card flex items-center"
            style={{ backgroundColor: 'var(--secondary)', padding: '14px', marginTop: '18px', gap: '10px' }}
            onClick={() => Taro.navigateTo({ url: '/pages/code-lab/index' })}
          >
            <View className="flex items-center justify-center" style={{ width: '40px', height: '40px', borderRadius: '16px', backgroundColor: 'var(--card)', flexShrink: 0 }}>
              <View className="i-lucide-terminal" style={{ width: '20px', height: '20px', color: 'var(--primary)' }} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>代码实验室</Text>
              <Text style={{ fontSize: '11px', color: 'var(--popover-foreground)' }}>25 道例题 · Python / C++ / Java 对照与逐行注释</Text>
            </View>
            <View className="i-lucide-chevron-right" style={{ width: '16px', height: '16px', color: 'var(--primary)', flexShrink: 0 }} />
          </View>

          <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', textAlign: 'center', display: 'block', marginTop: '16px' }}>
            进度保存在本机 · 小程序内不含编译与判题环境
          </Text>
          <View style={{ height: '24px' }} />
        </View>
      </View>
    </ScrollView>
  );
}
