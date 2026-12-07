/**
 * 我的学习：本机进度统计、28 天热力、收藏、播放偏好、清空进度。
 */
import { useMemo } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import NodeCard from '@/components/node-card';
import ProgressRing from '@/components/progress-ring';
import SoftBlob from '@/components/soft-blob';
import { NODES, NODE_BY_ID } from '@/lib/content/nodes';
import { heatSeries, lastStudied, overallStats, statusOf, streakDays, todaySteps, useProgressStore } from '@/store/progress-store';

const HEAT_COLOR = ['var(--muted)', 'var(--secondary)', 'var(--ring)', 'var(--primary)', 'var(--butter-strong)'];

function Stat({ value, label, tint }: { value: string; label: string; tint: string }) {
  return (
    <View className="flex-1 organic-card flex flex-col items-center" style={{ backgroundColor: 'var(--card)', padding: '14px 6px' }}>
      <Text style={{ fontSize: '20px', fontWeight: '700', color: tint }}>{value}</Text>
      <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', marginTop: '2px' }}>{label}</Text>
    </View>
  );
}

export default function MePage() {
  const nodes = useProgressStore((s) => s.nodes);
  const favorites = useProgressStore((s) => s.favorites);
  const pref = useProgressStore((s) => s.pref);
  const setPref = useProgressStore((s) => s.setPref);
  const resetAll = useProgressStore((s) => s.resetAll);

  const stats = useMemo(() => overallStats(nodes), [nodes]);
  const heat = useMemo(() => heatSeries(28), [nodes]);
  const resume = useMemo(() => lastStudied(nodes), [nodes]);
  const mastered = stats.mastered;
  const streak = streakDays();
  const today = todaySteps();

  return (
    <ScrollView scrollY style={{ height: '100vh' }} className="py-3">
      <View className="w-full relative" style={{ padding: '0 16px' }}>
        <View style={{ position: 'absolute', left: '-46px', top: '10px' }}>
          <SoftBlob tint="butter" size={140} />
        </View>

        <View className="relative">
          <View className="organic-card flex items-center" style={{ backgroundColor: 'var(--card)', padding: '18px 16px', gap: '16px' }}>
            <ProgressRing ratio={(mastered / NODES.length) * 100} caption="掌握度" />
            <View className="flex-1">
              <Text style={{ fontSize: '17px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>
                {mastered === 0 ? '还没开始，今天开个头？' : mastered >= NODES.length ? '全部拿下，厉害！' : '继续推进中'}
              </Text>
              <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)', marginTop: '4px', display: 'block' }}>
                进度只存在这台设备上，卸载小程序会清空
              </Text>
              {resume ? (
                <View
                  className="organic-pill flex items-center"
                  style={{ backgroundColor: 'var(--secondary)', padding: '6px 12px', marginTop: '10px', gap: '6px' }}
                  onClick={() => Taro.navigateTo({ url: `/pages/node/index?id=${resume.id}` })}
                >
                  <View className="i-lucide-history" style={{ width: '13px', height: '13px', color: 'var(--secondary-foreground)' }} />
                  <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--secondary-foreground)' }}>
                    上次学到「{NODE_BY_ID[resume.id]?.title}」第 {resume.p.step + 1} 步
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          <View className="flex items-center" style={{ gap: '10px', marginTop: '12px' }}>
            <Stat value={`${mastered}`} label="已掌握单元" tint="var(--primary)" />
            <Stat value={`${stats.steps}`} label="累计播放步数" tint="var(--mint-ink)" />
            <Stat value={`${streak}天`} label="连续学习" tint="var(--lilac-ink)" />
          </View>

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '12px' }}>
            <View className="flex items-center justify-between">
              <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)' }}>近 28 天</Text>
              <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)' }}>今天走了 {today} 步</Text>
            </View>
            <View className="flex items-center flex-wrap" style={{ gap: '4px', marginTop: '10px' }}>
              {heat.map((d) => (
                <View
                  key={d.key}
                  style={{ width: '16px', height: '16px', borderRadius: '6px', backgroundColor: HEAT_COLOR[d.level] }}
                />
              ))}
            </View>
            <View className="flex items-center" style={{ gap: '5px', marginTop: '10px', justifyContent: 'flex-end' }}>
              <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)' }}>少</Text>
              {HEAT_COLOR.map((c) => (
                <View key={c} style={{ width: '10px', height: '10px', borderRadius: '4px', backgroundColor: c }} />
              ))}
              <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)' }}>多</Text>
            </View>
          </View>

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '12px' }}>
            <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginBottom: '12px' }}>播放偏好</Text>

            <View className="flex items-center justify-between">
              <Text style={{ fontSize: '13px', color: 'var(--popover-foreground)' }}>讲解字号</Text>
              <View className="flex items-center" style={{ gap: '6px' }}>
                {([1, 2, 3] as const).map((v) => {
                  const on = pref.fontScale === v;
                  return (
                    <View
                      key={v}
                      className="flex items-center justify-center organic-pill"
                      style={{ width: '40px', height: '28px', backgroundColor: on ? 'var(--primary)' : 'var(--muted)' }}
                      onClick={() => setPref({ fontScale: v })}
                    >
                      <Text style={{ fontSize: '12px', fontWeight: '700', color: on ? '#ffffff' : 'var(--muted-foreground)' }}>
                        {v === 1 ? '小' : v === 2 ? '标准' : '大'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <View className="flex items-center justify-between" style={{ marginTop: '14px' }}>
              <View>
                <Text style={{ fontSize: '13px', color: 'var(--popover-foreground)' }}>默认倍速</Text>
                <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)' }}>进播放器时的起始速度</Text>
              </View>
              <View className="flex items-center" style={{ gap: '6px' }}>
                {[0.5, 1, 2, 4].map((v) => {
                  const on = pref.speed === v;
                  return (
                    <View
                      key={v}
                      className="flex items-center justify-center organic-pill"
                      style={{ width: '40px', height: '28px', backgroundColor: on ? 'var(--primary)' : 'var(--muted)' }}
                      onClick={() => setPref({ speed: v })}
                    >
                      <Text style={{ fontSize: '11px', fontWeight: '700', color: on ? '#ffffff' : 'var(--muted-foreground)' }}>{v}x</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '16px', marginTop: '12px' }}>
            <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)', display: 'block', marginBottom: '12px' }}>
              我的收藏 {favorites.length > 0 ? `(${favorites.length})` : ''}
            </Text>
            {favorites.length === 0 ? (
              <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>
                在节点详情页点星星，就能把常忘的单元收在这里。
              </Text>
            ) : (
              <View className="flex flex-col" style={{ gap: '10px' }}>
                {favorites.filter((f) => Boolean(NODE_BY_ID[f])).map((f) => (
                  <NodeCard key={f} node={NODE_BY_ID[f]} status={statusOf(f, nodes)} step={nodes[f]?.step ?? 0} total={nodes[f]?.total ?? 0} />
                ))}
              </View>
            )}
          </View>

          <View
            className="organic-pill flex items-center justify-center"
            style={{ height: '44px', backgroundColor: 'var(--muted)', marginTop: '14px', gap: '6px' }}
            onClick={() => {
              Taro.showModal({
                title: '清空学习进度',
                content: '会删除本机所有掌握记录、收藏和学习热力，且无法恢复。确定吗？',
                confirmText: '清空',
                confirmColor: '#e2725b',
                success: (r) => {
                  if (r.confirm) {
                    resetAll();
                    Taro.showToast({ title: '已清空', icon: 'none' });
                  }
                },
              });
            }}
          >
            <View className="i-lucide-trash-2" style={{ width: '15px', height: '15px', color: 'var(--destructive)' }} />
            <Text style={{ fontSize: '13px', fontWeight: '700', color: 'var(--destructive)' }}>清空本机学习记录</Text>
          </View>

          <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', textAlign: 'center', display: 'block', marginTop: '16px' }}>
            数据结构可视化学习 · 25 个动画单元 · 三语言例题对照阅读
          </Text>
          <View style={{ height: '24px' }} />
        </View>
      </View>
    </ScrollView>
  );
}
