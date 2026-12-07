/**
 * 知识图谱页：六大模块 × 25 个可视化单元，支持搜索与状态筛选。
 */
import { useMemo, useState } from 'react';
import { Input, ScrollView, Text, View } from '@tarojs/components';
import NodeCard from '@/components/node-card';
import SoftBlob from '@/components/soft-blob';
import { MODULES, NODES } from '@/lib/content/nodes';
import { moduleIcon } from '@/lib/icons';
import type { ModuleId, NodeStatus } from '@/lib/viz/types';
import { moduleProgress, overallStats, statusOf, useProgressStore } from '@/store/progress-store';

type Filter = 'all' | NodeStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'todo', label: '未开始' },
  { key: 'learning', label: '学习中' },
  { key: 'mastered', label: '已掌握' },
];

export default function MapPage() {
  const nodes = useProgressStore((s) => s.nodes);
  const [kw, setKw] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<ModuleId>('linear');

  const stats = useMemo(() => overallStats(nodes), [nodes]);

  const groups = useMemo(() => {
    const k = kw.trim().toLowerCase();
    return MODULES.map((m) => {
      const list = NODES.filter((n) => n.module === m.id).filter((n) => {
        if (filter !== 'all' && statusOf(n.id, nodes) !== filter) return false;
        if (!k) return true;
        return (
          n.title.toLowerCase().includes(k) ||
          n.tagline.toLowerCase().includes(k) ||
          n.id.includes(k) ||
          n.scenes.some((s) => s.toLowerCase().includes(k))
        );
      });
      return { module: m, list };
    });
  }, [kw, filter, nodes]);

  const shown = groups.reduce((sum, g) => sum + g.list.length, 0);

  return (
    <ScrollView scrollY style={{ height: '100vh' }} className="py-3">
      <View className="w-full relative" style={{ padding: '0 16px' }}>
        <View style={{ position: 'absolute', right: '-40px', top: '-10px' }}>
          <SoftBlob tint="lilac" size={130} />
        </View>

        <View className="relative">
          <Text style={{ fontSize: '21px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>知识图谱</Text>
          <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)', marginTop: '2px', display: 'block' }}>
            已掌握 {stats.mastered} / {NODES.length} 个单元，点开任意一张卡都能一步步看动画
          </Text>

          <View className="organic-card" style={{ backgroundColor: 'var(--card)', padding: '10px 14px', marginTop: '14px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)' }}>
            <View className="flex items-center" style={{ gap: '8px' }}>
              <View className="i-lucide-search" style={{ width: '16px', height: '16px', color: 'var(--muted-foreground)' }} />
              <Input
                className="flex-1"
                style={{ backgroundColor: 'transparent', fontSize: '14px', color: 'var(--foreground)' }}
                placeholder="搜名称、原理或用武之地，比如「稳定」「最短路」"
                placeholderStyle="color:var(--muted-foreground)"
                value={kw}
                onInput={(e) => setKw(e.detail.value)}
              />
              {kw ? (
                <View onClick={() => setKw('')}>
                  <View className="i-lucide-x" style={{ width: '16px', height: '16px', color: 'var(--muted-foreground)' }} />
                </View>
              ) : null}
            </View>
          </View>

          <ScrollView scrollX showScrollbar={false} style={{ marginTop: '12px' }}>
            <View className="flex items-center" style={{ gap: '8px' }}>
              {FILTERS.map((f) => {
                const on = f.key === filter;
                return (
                  <View
                    key={f.key}
                    className="organic-pill flex items-center justify-center"
                    style={{ width: '72px', height: '32px', backgroundColor: on ? 'var(--primary)' : 'var(--muted)' }}
                    onClick={() => setFilter(f.key)}
                  >
                    <Text style={{ fontSize: '12px', fontWeight: '700', color: on ? '#ffffff' : 'var(--muted-foreground)' }}>{f.label}</Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          {shown === 0 ? (
            <View className="organic-card flex flex-col items-center" style={{ backgroundColor: 'var(--card)', padding: '34px 20px', marginTop: '16px' }}>
              <Text style={{ fontSize: '14px', color: 'var(--muted-foreground)', textAlign: 'center' }}>
                没有符合条件的单元，换个关键词或切回「全部」看看
              </Text>
            </View>
          ) : null}

          {groups.map((g) => {
            if (!g.list.length) return null;
            const prog = moduleProgress(g.module.id, nodes, g.list.length);
            const expanded = open === g.module.id;
            return (
              <View key={g.module.id} style={{ marginTop: '18px' }}>
                <View
                  className="organic-card flex items-center"
                  style={{ backgroundColor: `var(--${g.module.tint})`, padding: '14px', gap: '12px' }}
                  onClick={() => setOpen(expanded ? ('' as ModuleId) : g.module.id)}
                >
                  <View className="flex items-center justify-center" style={{ width: '44px', height: '44px', borderRadius: '18px', backgroundColor: 'rgba(255,255,255,.7)' }}>
                    <View className={moduleIcon(g.module.id)} style={{ width: '22px', height: '22px', color: 'var(--primary)' }} />
                  </View>
                  <View className="flex-1">
                    <Text style={{ fontSize: '16px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>{g.module.name}</Text>
                    <Text style={{ fontSize: '11px', color: 'var(--popover-foreground)' }}>{g.module.blurb}</Text>
                    <View style={{ marginTop: '7px', height: '5px', borderRadius: '999px', backgroundColor: 'rgba(255,255,255,.65)' }}>
                      <View style={{ width: `${prog.ratio}%`, height: '5px', borderRadius: '999px', backgroundColor: 'var(--primary)', transition: 'width .4s ease' }} />
                    </View>
                  </View>
                  <View className="flex flex-col items-center" style={{ minWidth: '46px' }}>
                    <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)' }}>{prog.mastered}/{prog.total}</Text>
                    <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)' }}>{expanded ? '收起' : '展开'}</Text>
                  </View>
                </View>

                {expanded ? (
                  <View className="flex flex-col" style={{ gap: '10px', marginTop: '10px' }}>
                    {g.list.map((n) => {
                      const p = nodes[n.id];
                      return <NodeCard key={n.id} node={n} status={statusOf(n.id, nodes)} step={p?.step ?? 0} total={p?.total ?? 0} />;
                    })}
                  </View>
                ) : null}
              </View>
            );
          })}
          <View style={{ height: '24px' }} />
        </View>
      </View>
    </ScrollView>
  );
}
