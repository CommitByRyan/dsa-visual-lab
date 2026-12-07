/**
 * 帧构造共享工具。
 *
 * 所有生成器都通过这里产出 Stage/Frame，保证：
 * 1. 同一元素跨帧使用同一 id（渲染层才能做位置过渡）
 * 2. 每帧都是深拷贝快照（后退/跳跃无损）
 * 3. 坐标统一归一化到 0..1
 */
import type {
  ActionType,
  Frame,
  Shape,
  Stage,
  StageKind,
  Tone,
  VizEdge,
  VizNode,
  WatchVar,
} from './types';

export interface NodeOpt {
  tone?: Tone;
  sub?: string;
  size?: number;
  w?: number;
  h?: number;
}

export function node(
  id: string,
  text: string,
  x: number,
  y: number,
  shape: Shape,
  opt: NodeOpt = {},
): VizNode {
  return {
    id,
    text,
    x,
    y,
    shape,
    tone: opt.tone ?? 'default',
    sub: opt.sub,
    size: opt.size,
    w: opt.w,
    h: opt.h,
  };
}

export function edge(
  from: string,
  to: string,
  opt: { tone?: Tone; label?: string; dashed?: boolean; weight?: number } = {},
): VizEdge {
  return {
    id: `${from}->${to}`,
    from,
    to,
    tone: opt.tone ?? 'default',
    label: opt.label,
    dashed: opt.dashed ?? false,
    weight: opt.weight ?? 2,
  };
}

export function stage(kind: StageKind, nodes: VizNode[], edges: VizEdge[] = [], caption?: string): Stage {
  return { kind, nodes, edges, caption };
}

/** 数组/排序类：把数值序列摆成一横排柱子 */
export function barRow(
  arr: number[],
  tones: Record<number, Tone> = {},
  opts: { max?: number; y?: number; subPrefix?: string } = {},
): VizNode[] {
  const n = arr.length || 1;
  const max = opts.max ?? Math.max(1, ...arr);
  const y = opts.y ?? 0.5;
  return arr.map((v, i) =>
    node(`a${i}`, String(v), (i + 0.5) / n, y, 'bar', {
      tone: tones[i] ?? 'default',
      size: Math.max(0.12, v / max),
      sub: opts.subPrefix === '' ? undefined : String(i),
    }),
  );
}

/** 气泡横排（栈、队列、链表）；reverse=true 时索引 0 画在最右 */
export function bubbleRow(
  items: { id: string; text: string; tone?: Tone; sub?: string }[],
  y = 0.42,
): VizNode[] {
  const n = items.length || 1;
  return items.map((it, i) =>
    node(it.id, it.text, (i + 0.5) / n, y, 'bubble', { tone: it.tone, sub: it.sub }),
  );
}

/** 二维表格（DP、邻接矩阵）：cellId 回调决定每格 tone/text */
export function gridView(params: {
  rows: number;
  cols: number;
  cell: (r: number, c: number) => { text: string; tone?: Tone };
  rowLabels?: string[];
  colLabels?: string[];
  idPrefix?: string;
}): VizNode[] {
  const { rows, cols, cell, rowLabels = [], colLabels = [], idPrefix = 'c' } = params;
  const gx = 0.09;
  const gy = 0.075;
  const cw = (1 - gx * 2) / cols;
  const ch = (1 - gy * 2) / rows;
  const out: VizNode[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const { text, tone } = cell(r, c);
      out.push(
        node(
          `${idPrefix}-${r}-${c}`,
          text,
          gx + cw * (c + 0.5),
          gy + ch * (r + 0.5),
          'cell',
          { tone: tone ?? 'default', w: cw * 0.9, h: ch * 0.86 },
        ),
      );
    }
  }
  colLabels.forEach((label, c) => {
    out.push(
      node(`${idPrefix}-h-${c}`, label, gx + cw * (c + 0.5), gy * 0.34, 'label', {
        tone: 'default',
        w: cw,
      }),
    );
  });
  rowLabels.forEach((label, r) => {
    out.push(
      node(`${idPrefix}-v-${r}`, label, gx * 0.36, gy + ch * (r + 0.5), 'label', {
        tone: 'default',
        h: ch,
      }),
    );
  });
  return out;
}

/* ==================== 树布局 ==================== */

export interface TreeNode {
  id: string;
  value: number;
  left?: TreeNode | null;
  right?: TreeNode | null;
  parent?: string;
}

/** 由插入序列构造 BST，返回根 */
export function buildBST(values: number[]): TreeNode | null {
  let root: TreeNode | null = null;
  const insert = (v: number) => {
    const created: TreeNode = { id: `n${v}#${nextId++}`, value: v };
    if (!root) {
      root = created;
      return;
    }
    let cur = root;
    for (;;) {
      if (v < cur.value) {
        if (!cur.left) {
          cur.left = created;
          created.parent = cur.id;
          return;
        }
        cur = cur.left;
      } else {
        if (!cur.right) {
          cur.right = created;
          created.parent = cur.id;
          return;
        }
        cur = cur.right;
      }
    }
  };
  values.forEach(insert);
  return root;
}

let nextId = 1;

/** 中序定 x、深度定 y 的整齐布局，返回节点坐标表 */
export function layoutTree(root: TreeNode | null): Map<string, { x: number; y: number; depth: number }> {
  const map = new Map<string, { x: number; y: number; depth: number }>();
  if (!root) return map;
  const list: TreeNode[] = [];
  const inorder = (n: TreeNode | null | undefined) => {
    if (!n) return;
    inorder(n.left);
    list.push(n);
    inorder(n.right);
  };
  inorder(root);
  const count = list.length;
  list.forEach((n, idx) => {
    let depth = 0;
    let cur: TreeNode | undefined | null = n;
    const parents = new Set<string>();
    while (cur?.parent && !parents.has(cur.parent)) {
      parents.add(cur.parent);
      depth += 1;
      cur = findNode(root, cur.parent);
    }
    map.set(n.id, { x: (idx + 0.5) / count, y: 0.14 + depth * 0.24, depth });
  });
  return map;
}

export function findNode(root: TreeNode | null, id: string): TreeNode | null {
  if (!root) return null;
  if (root.id === id) return root;
  return findNode(root.left ?? null, id) ?? findNode(root.right ?? null, id);
}

/** 把树（含左右孩子指针）画成 nodes + edges；toneOf 决定每个节点颜色 */
export function treeStage(
  root: TreeNode | null,
  toneOf: (n: TreeNode) => Tone,
  subOf?: (n: TreeNode) => string | undefined,
  caption?: string,
): Stage {
  const pos = layoutTree(root);
  const nodes: VizNode[] = [];
  const edges: VizEdge[] = [];
  const walk = (n: TreeNode | null | undefined) => {
    if (!n) return;
    const p = pos.get(n.id);
    if (p) {
      nodes.push(
        node(n.id, String(n.value), p.x, p.y, 'node', {
          tone: toneOf(n),
          sub: subOf ? subOf(n) : undefined,
        }),
      );
    }
    for (const child of [n.left, n.right]) {
      if (child) {
        edges.push(edge(n.id, child.id, { tone: toneOf(child) === 'default' ? 'default' : toneOf(child) }));
        walk(child);
      }
    }
  };
  walk(root);
  return stage('tree', nodes, edges, caption);
}

/* ==================== 帧收集器 ==================== */

export class FrameBuilder {
  private frames: Frame[] = [];

  /**
   * 追加一帧。stage 会被浅拷贝 + 数组拷贝，确保历史帧不被后续 in-place 修改污染。
   */
  push(kind: StageKind, s: Stage, opt: { lines?: number[]; vars?: WatchVar[]; action?: ActionType; say?: string } = {}): void {
    this.frames.push({
      i: this.frames.length,
      lines: opt.lines ?? [],
      vars: opt.vars ?? [],
      action: opt.action ?? 'HIGHLIGHT',
      say: opt.say ?? s.caption ?? '',
      stage: {
        kind,
        caption: s.caption,
        nodes: s.nodes.map((n) => ({ ...n })),
        edges: s.edges.map((e) => ({ ...e })),
      },
    });
  }

  get length(): number {
    return this.frames.length;
  }

  build(): Frame[] {
    return this.frames.map((f, idx) => ({ ...f, i: idx }));
  }
}

/** 常用：把 tone 映射表转成变量监视条目 */
export function vars(...pairs: (WatchVar | [string, string] | [string, string, Tone])[]): WatchVar[] {
  return pairs.map((p) => {
    if (Array.isArray(p)) {
      return { key: p[0], value: p[1], tone: p[2] };
    }
    return p;
  });
}

/** 数值数组的公共最大值，保证跨帧柱高比例一致 */
export function maxOf(arr: number[]): number {
  return Math.max(1, ...arr);
}
