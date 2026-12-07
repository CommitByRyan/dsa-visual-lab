/**
 * 代码实验室：
 * - 无 id 参数 → 例题目录（按模块分组，可直接跳去对应动画）
 * - 带 ?id=节点id → 该单元的例题 + Python / C++ / Java 三语言对照源码
 * 小程序形态没有编译执行环境，这里是「对照阅读 + 逐行注释」，不判题。
 */
import { useMemo } from 'react';
import { ScrollView, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import CodeLab from '@/components/code-lab';
import SoftBlob from '@/components/soft-blob';
import { CODE_LAB, CODE_LAB_BY_NODE } from '@/lib/content/code-lab';
import { LANG_LABEL, LANG_ORDER } from '@/lib/content/code-lab/types';
import { MODULE_BY_ID, NODE_BY_ID, MODULES, nodesOfModule } from '@/lib/content/nodes';
import { nodeIcon } from '@/lib/icons';
import { useProgressStore } from '@/store/progress-store';

export default function CodeLabPage() {
  const router = Taro.useRouter();
  const id = String(router.params?.id ?? '');
  const entry = CODE_LAB_BY_NODE[id];
  /** 从动画的伪代码行跳进来时，定位到对应源码行 */
  const fromLine = Number(router.params?.line ?? 0) || 0;
  const pref = useProgressStore((s) => s.pref);

  const groups = useMemo(
    () =>
      MODULES.map((m) => ({
        mod: m,
        items: nodesOfModule(m.id).filter((n) => CODE_LAB_BY_NODE[n.id]),
      })).filter((g) => g.items.length > 0),
    [],
  );

  // ---------- 目录 ----------
  if (!entry) {
    return (
      <ScrollView scrollY style={{ height: '100vh' }} className="py-3">
        <View className="w-full relative overflow-hidden" style={{ padding: '0 16px' }}>
          <View style={{ position: 'absolute', right: '-46px', top: '-16px' }}>
            <SoftBlob tint="peach" size={150} />
          </View>

          <View className="relative">
            <Text style={{ fontSize: '22px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>代码实验室</Text>
            <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)', display: 'block', marginTop: '6px', lineHeight: '19px' }}>
              {CODE_LAB.length} 道例题，每题配 Python / C++ / Java 三份逐行注释实现。看完动画再来对一遍代码，才知道「那一步」在语言里长什么样。
            </Text>

            <View className="flex items-center flex-wrap" style={{ gap: '8px', marginTop: '12px' }}>
              {LANG_ORDER.map((l) => (
                <View key={l} className="organic-pill" style={{ backgroundColor: 'var(--accent)', padding: '5px 11px' }}>
                  <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--accent-foreground)' }}>{LANG_LABEL[l]}</Text>
                </View>
              ))}
            </View>

            {groups.map((g) => (
              <View key={g.mod.id} style={{ marginTop: '18px' }}>
                <View className="flex items-center" style={{ gap: '6px', marginBottom: '8px' }}>
                  <Text style={{ fontSize: '15px', fontWeight: '700', color: 'var(--foreground)' }}>{g.mod.name}</Text>
                  <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)' }}>{g.items.length} 题</Text>
                </View>
                {g.items.map((n) => {
                  const e = CODE_LAB_BY_NODE[n.id];
                  return (
                    <View
                      key={n.id}
                      className="organic-card flex items-center"
                      style={{ backgroundColor: 'var(--card)', padding: '12px 14px', marginTop: '8px', gap: '10px' }}
                      onClick={() => Taro.navigateTo({ url: `/pages/code-lab/index?id=${n.id}` })}
                    >
                      <View className="flex items-center justify-center" style={{ width: '38px', height: '38px', borderRadius: '15px', backgroundColor: 'var(--secondary)', flexShrink: 0 }}>
                        <View className={nodeIcon(n.id)} style={{ width: '19px', height: '19px', color: 'var(--secondary-foreground)' }} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: '14px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>{n.title}</Text>
                        <Text style={{ fontSize: '11px', color: 'var(--muted-foreground)', display: 'block', marginTop: '2px' }}>{e.problem.title}</Text>
                      </View>
                      <View className="i-lucide-chevron-right" style={{ width: '15px', height: '15px', color: 'var(--muted-foreground)', flexShrink: 0 }} />
                    </View>
                  );
                })}
              </View>
            ))}

            <View className="organic-card" style={{ backgroundColor: 'var(--muted)', padding: '14px', marginTop: '20px' }}>
              <Text style={{ fontSize: '12px', lineHeight: '20px', color: 'var(--popover-foreground)' }}>
                说明：微信小程序内不提供编译器与判题机，代码不可在此运行。三份实现用于对照阅读与手抄练习，样例输入输出可以带回本地验证。
              </Text>
            </View>
            <View style={{ height: '24px' }} />
          </View>
        </View>
      </ScrollView>
    );
  }

  // ---------- 单题阅读 ----------
  const node = NODE_BY_ID[entry.nodeId];
  const mod = MODULE_BY_ID[node.module];
  const pos = CODE_LAB.findIndex((e) => e.nodeId === entry.nodeId);
  const prev = pos > 0 ? CODE_LAB[pos - 1] : undefined;
  const next = pos >= 0 && pos < CODE_LAB.length - 1 ? CODE_LAB[pos + 1] : undefined;

  return (
    <ScrollView scrollY style={{ height: '100vh' }} className="py-3">
      <View className="w-full relative overflow-hidden" style={{ padding: '0 16px' }}>
        <View style={{ position: 'absolute', left: '-40px', top: '-10px' }}>
          <SoftBlob tint="mint" size={120} />
        </View>

        <View className="relative">
          <View className="flex items-center" style={{ gap: '10px', marginBottom: '14px' }}>
            <View className="flex items-center justify-center" style={{ width: '46px', height: '46px', borderRadius: '18px', backgroundColor: 'var(--secondary)' }}>
              <View className={nodeIcon(node.id)} style={{ width: '22px', height: '22px', color: 'var(--primary)' }} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: '11px', fontWeight: '700', color: 'var(--primary)', display: 'block' }}>{mod.emoji} {mod.name}</Text>
              <Text style={{ fontSize: '18px', fontWeight: '700', color: 'var(--foreground)', display: 'block' }}>{node.title}</Text>
            </View>
            <View
              className="organic-pill flex items-center justify-center"
              style={{ backgroundColor: 'var(--card)', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)', padding: '8px 12px', gap: '4px' }}
              onClick={() => Taro.navigateTo({ url: `/pages/lab/index?id=${node.id}` })}
            >
              <View className="i-lucide-play" style={{ width: '13px', height: '13px', color: 'var(--primary)' }} />
              <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--primary)' }}>看动画</Text>
            </View>
          </View>

          <CodeLab entry={entry} fontScale={pref.fontScale} pseudoLine={fromLine} />

          <View className="flex items-center" style={{ gap: '10px', marginTop: '16px' }}>
            {prev ? (
              <View className="flex-1 organic-card" style={{ backgroundColor: 'var(--card)', padding: '12px 14px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)' }} onClick={() => Taro.redirectTo({ url: `/pages/code-lab/index?id=${prev.nodeId}` })}>
                <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', display: 'block' }}>← 上一题</Text>
                <Text style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>{NODE_BY_ID[prev.nodeId].title}</Text>
              </View>
            ) : <View className="flex-1" />}
            {next ? (
              <View className="flex-1 organic-card" style={{ backgroundColor: 'var(--card)', padding: '12px 14px', borderWidth: '1px', borderStyle: 'solid', borderColor: 'var(--border)', textAlign: 'right' }} onClick={() => Taro.redirectTo({ url: `/pages/code-lab/index?id=${next.nodeId}` })}>
                <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', display: 'block' }}>下一题 →</Text>
                <Text style={{ fontSize: '13px', fontWeight: '700', color: 'var(--foreground)' }}>{NODE_BY_ID[next.nodeId].title}</Text>
              </View>
            ) : <View className="flex-1" />}
          </View>
          <View style={{ height: '24px' }} />
        </View>
      </View>
    </ScrollView>
  );
}
