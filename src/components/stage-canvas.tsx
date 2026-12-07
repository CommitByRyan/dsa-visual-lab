/**
 * 状态帧画布：把归一化坐标渲染成绝对定位的泡泡 / 柱子 / 格子 / 圆节点，
 * 连线用旋转的细长条实现（小程序没有 SVG，Canvas 组件跨端不稳）。
 *
 * 元素跨帧保持同一 id + CSS transition，因此「交换 / 旋转 / 移动」表现为平滑位移而非瞬移。
 */
import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import { getRectById } from '@/lib/measure';
import type { Stage, VizNode } from '@/lib/viz/types';
import { STAGE_HEIGHT, TONE } from '@/lib/viz/tone';

const CANVAS_ID = 'viz-canvas';

/**
 * 同一排里相邻元素的最小归一化间距。
 * 元素尺寸一律以此为上限，保证任何数据量下都不会互相压叠。
 */
function minRowGap(nodes: VizNode[]): number {
  const rows = new Map<string, VizNode[]>();
  nodes.forEach((n) => {
    const k = n.y.toFixed(2);
    const list = rows.get(k);
    if (list) list.push(n);
    else rows.set(k, [n]);
  });
  let gap = 1;
  rows.forEach((list) => {
    if (list.length < 2) return;
    const xs = list.map((n) => n.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i += 1) {
      const d = xs[i] - xs[i - 1];
      if (d > 0.001 && d < gap) gap = d;
    }
  });
  return gap;
}

export default function StageCanvas({ stage }: { stage: Stage }) {
  const height = STAGE_HEIGHT[stage.kind] ?? 220;
  const [width, setWidth] = useState(340);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      getRectById(CANVAS_ID).then((r) => {
        if (alive && r && r.width > 40) setWidth(r.width);
      });
    }, 80);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const byId = new Map(stage.nodes.map((n) => [n.id, n]));
  // 单格可用像素宽度：取同排最小间距，最多占满整行
  const slot = Math.min(width, minRowGap(stage.nodes) * width);
  const move = 'left .38s cubic-bezier(.34,1.4,.64,1), top .38s cubic-bezier(.34,1.4,.64,1), width .3s, height .3s, background-color .3s';

  const renderNode = (n: VizNode) => {
    const t = TONE[n.tone];
    const cx = n.x * width;
    const cy = n.y * height;

    if (n.shape === 'bar') {
      const maxH = height * 0.58;
      const h = Math.max(22, (n.size ?? 0.4) * maxH);
      const w = Math.max(16, Math.min(46, slot * 0.72));
      return (
        <View key={n.id}>
          <View
            style={{
              position: 'absolute',
              transition: move,
              left: `${cx - w / 2}px`,
              top: `${cy + maxH / 2 - h}px`,
              width: `${w}px`,
              height: `${h}px`,
              backgroundColor: t.fill,
              borderRadius: '10px 10px 4px 4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              paddingTop: '3px',
            }}
          >
            <Text style={{ color: t.ink, fontSize: '12px', fontWeight: '700' }}>{n.text}</Text>
          </View>
          {n.sub !== undefined ? (
            <View
              style={{
                position: 'absolute',
                left: `${cx - w}px`,
                top: `${cy + maxH / 2 + 4}px`,
                width: `${w * 2}px`,
                textAlign: 'center',
              }}
            >
              <Text style={{ color: 'var(--muted-foreground)', fontSize: '9px', fontWeight: '600' }}>{n.sub}</Text>
            </View>
          ) : null}
        </View>
      );
    }

    if (n.shape === 'cell') {
      const w = Math.max(24, (n.w ?? 0.1) * width * 0.94);
      const h = Math.max(22, (n.h ?? 0.1) * height * 0.88);
      return (
        <View key={n.id}>
          <View
            style={{
              position: 'absolute',
              transition: move,
              left: `${cx - w / 2}px`,
              top: `${cy - h / 2}px`,
              width: `${w}px`,
              height: `${h}px`,
              backgroundColor: t.fill,
              borderRadius: '9px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: t.ink, fontSize: '11px', fontWeight: '600' }}>{n.text}</Text>
          </View>
        </View>
      );
    }

    if (n.shape === 'label') {
      const w = Math.max(34, (n.w ?? 0.14) * width);
      return (
        <View
          key={n.id}
          style={{
            position: 'absolute',
            transition: move,
            left: `${cx - w / 2}px`,
            top: `${cy - 8}px`,
            width: `${w}px`,
            textAlign: 'center',
          }}
        >
          <Text style={{ color: t.ink, fontSize: '10px', fontWeight: '700' }}>{n.text}</Text>
        </View>
      );
    }

    const d = n.shape === 'bubble' ? Math.min(52, Math.max(26, slot * 0.78)) : Math.min(46, Math.max(28, slot * 0.7));
    return (
      <View key={n.id}>
        <View
          style={{
            position: 'absolute',
            transition: move,
            left: `${cx - d / 2}px`,
            top: `${cy - d / 2}px`,
            width: `${d}px`,
            height: `${d}px`,
            backgroundColor: t.fill,
            borderRadius: '999px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow:
              n.tone === 'active'
                ? '0 8px 18px -8px rgba(255,127,80,.8)'
                : '0 3px 10px -4px rgba(180,140,110,.45)',
          }}
        >
          <Text style={{ color: t.ink, fontSize: '13px', fontWeight: '700' }}>{n.text}</Text>
        </View>
        {n.sub ? (
          <View
            style={{
              position: 'absolute',
              left: `${cx - d}px`,
              top: `${cy + d / 2 + 2}px`,
              width: `${d * 2}px`,
              textAlign: 'center',
            }}
          >
            <Text style={{ color: t.ink, fontSize: '9px', fontWeight: '700' }}>{n.sub}</Text>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View
      id={CANVAS_ID}
      className="w-full relative overflow-hidden"
      style={{ height: `${height}px`, backgroundColor: 'var(--card)', borderRadius: '24px' }}
    >
      {stage.edges.map((e) => {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        if (!a || !b) return null;
        const x1 = a.x * width;
        const y1 = a.y * height;
        const x2 = b.x * width;
        const y2 = b.y * height;
        const len = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
        const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        const t = TONE[e.tone];
        const thick = e.weight === 3 ? 5 : e.weight === 1 ? 2 : 3;
        return (
          <View key={e.id}>
            <View
              style={{
                position: 'absolute',
                left: `${x1}px`,
                top: `${y1 - thick / 2}px`,
                width: `${len}px`,
                height: `${thick}px`,
                backgroundColor: e.tone === 'default' ? 'var(--border)' : t.fill,
                borderRadius: '999px',
                transformOrigin: '0 50%',
                transform: `rotate(${angle}deg)`,
                transition: 'left .38s ease, top .38s ease, width .38s ease, transform .38s ease',
              }}
            />
            {e.label ? (
              <View
                style={{
                  position: 'absolute',
                  left: `${(x1 + x2) / 2 - 13}px`,
                  top: `${(y1 + y2) / 2 - 9}px`,
                  width: '26px',
                  height: '18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'var(--card)',
                  borderRadius: '999px',
                }}
              >
                <Text style={{ color: 'var(--foreground)', fontSize: '10px', fontWeight: '700' }}>{e.label}</Text>
              </View>
            ) : null}
          </View>
        );
      })}
      {stage.nodes.map(renderNode)}
      {stage.caption ? (
        <View className="absolute left-0 right-0 top-1" style={{ display: 'flex', justifyContent: 'center' }}>
          <View style={{ backgroundColor: 'var(--muted)', borderRadius: '999px', padding: '3px 12px' }}>
            <Text style={{ color: 'var(--muted-foreground)', fontSize: '11px', fontWeight: '600' }}>{stage.caption}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
