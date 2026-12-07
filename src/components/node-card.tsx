/**
 * 知识节点卡片：图谱页与首页共用。点击进详情页，右侧角标显示学习状态。
 */
import { Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { DIFFICULTY_LABEL } from '@/lib/content/nodes';
import { nodeIcon } from '@/lib/icons';
import type { KnowledgeNode, NodeStatus } from '@/lib/viz/types';

const STATUS_STYLE: Record<NodeStatus, { bg: string; ink: string; text: string }> = {
  todo: { bg: 'var(--muted)', ink: 'var(--muted-foreground)', text: '未开始' },
  learning: { bg: 'var(--butter)', ink: 'var(--butter-ink)', text: '学习中' },
  mastered: { bg: 'var(--mint)', ink: 'var(--mint-ink)', text: '已掌握' },
};

const DIFF_STYLE: Record<1 | 2 | 3, { bg: string; ink: string }> = {
  1: { bg: 'var(--secondary)', ink: 'var(--secondary-foreground)' },
  2: { bg: 'var(--lilac)', ink: 'var(--lilac-ink)' },
  3: { bg: 'var(--blush)', ink: 'var(--destructive)' },
};

interface Props {
  node: KnowledgeNode;
  status: NodeStatus;
  step?: number;
  total?: number;
}

export default function NodeCard({ node, status, step = 0, total = 0 }: Props) {
  const s = STATUS_STYLE[status];
  const d = DIFF_STYLE[node.difficulty];
  const pct = status === 'mastered' ? 100 : total > 0 ? Math.round((step / total) * 100) : 0;

  return (
    <View
      className="organic-card animate-pop"
      style={{ backgroundColor: 'var(--card)', padding: '14px 16px', boxShadow: '0 12px 28px -18px rgba(180,140,110,.5)' }}
      onClick={() => Taro.navigateTo({ url: `/pages/node/index?id=${node.id}` })}
    >
      <View className="flex items-start" style={{ gap: '10px' }}>
        <View
          className="flex items-center justify-center"
          style={{ width: '44px', height: '44px', borderRadius: '18px', backgroundColor: 'var(--muted)' }}
        >
          <View className={nodeIcon(node.id)} style={{ width: '22px', height: '22px', color: 'var(--primary)' }} />
        </View>
        <View className="flex-1">
          <View className="flex items-center justify-between">
            <Text style={{ fontSize: '16px', fontWeight: '700', color: 'var(--foreground)' }}>{node.title}</Text>
            <View
              className="organic-pill flex items-center justify-center"
              style={{ backgroundColor: s.bg, padding: '2px 9px', height: '20px' }}
            >
              <Text style={{ fontSize: '10px', fontWeight: '700', color: s.ink }}>{s.text}</Text>
            </View>
          </View>
          <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)', marginTop: '3px', display: 'block' }}>
            {node.tagline}
          </Text>

          <View className="flex items-center" style={{ gap: '6px', marginTop: '9px' }}>
            <View
              className="organic-pill flex items-center justify-center"
              style={{ backgroundColor: d.bg, padding: '2px 8px', height: '18px' }}
            >
              <Text style={{ fontSize: '10px', fontWeight: '700', color: d.ink }}>{DIFFICULTY_LABEL[node.difficulty]}</Text>
            </View>
            <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)' }}>
              {node.inputKind === 'graph' ? '图数据' : node.inputKind === 'dp' ? '表格数据' : '可换数据集'}
            </Text>
          </View>

          {status !== 'todo' ? (
            <View style={{ marginTop: '9px', height: '6px', borderRadius: '999px', backgroundColor: 'var(--muted)' }}>
              <View
                style={{
                  width: `${pct}%`,
                  height: '6px',
                  borderRadius: '999px',
                  backgroundColor: status === 'mastered' ? 'var(--mint-strong)' : 'var(--primary)',
                  transition: 'width .4s ease',
                }}
              />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
