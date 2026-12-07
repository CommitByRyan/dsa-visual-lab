/**
 * 最小生成树：Prim（从点往外长）与 Kruskal（从边往里挑）
 */
import type { Generator, GraphSpec, Stage, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, node, stage, vars } from '../builders';

interface WEdge {
  from: string;
  to: string;
  w: number;
  key: string;
}

const ekey = (a: string, b: string) => [a, b].sort().join('|');

function toWeighted(spec: GraphSpec): WEdge[] {
  return spec.edges.map((e) => ({ from: e.from, to: e.to, w: e.weight ?? 1, key: ekey(e.from, e.to) }));
}

function adjOf(spec: GraphSpec): Map<string, { to: string; w: number }[]> {
  const adj = new Map<string, { to: string; w: number }[]>();
  spec.nodes.forEach((n) => adj.set(n.id, []));
  toWeighted(spec).forEach((e) => {
    adj.get(e.from)?.push({ to: e.to, w: e.w });
    adj.get(e.to)?.push({ to: e.from, w: e.w });
  });
  return adj;
}

/**
 * @param styles 边 key → { tone, picked }；picked 的边加粗
 * @param subOf  节点副标签
 */
function gStage(
  spec: GraphSpec,
  tones: Map<string, Tone>,
  styles: Map<string, { tone: Tone; picked?: boolean; dim?: boolean }>,
  caption?: string,
  subOf?: (id: string) => string | undefined,
): Stage {
  const nodes: VizNode[] = spec.nodes.map((n) =>
    node(n.id, n.label, n.x, n.y, 'node', {
      tone: tones.get(n.id) ?? 'default',
      sub: subOf ? subOf(n.id) : undefined,
    }),
  );
  const edges: VizEdge[] = spec.edges.map((e) => {
    const k = ekey(e.from, e.to);
    const st = styles.get(k);
    return {
      id: k,
      from: e.from,
      to: e.to,
      tone: st?.tone ?? 'default',
      label: String(e.weight ?? 1),
      dashed: Boolean(st?.dim),
      weight: st?.picked ? 3 : 1,
    };
  });
  return stage('graph', nodes, edges, caption);
}

const lab = (spec: GraphSpec) => (id: string) => spec.nodes.find((n) => n.id === id)?.label ?? id;

/* ==================== Prim ==================== */

export const primViz: Generator = ({ graph }) => {
  const fb = new FrameBuilder();
  const spec = graph;
  const label = lab(spec);
  const start = spec.start ?? spec.nodes[0]?.id ?? '';
  const adj = adjOf(spec);
  const edges = toWeighted(spec);

  const inTree = new Set<string>();
  const best = new Map<string, { w: number; via: string }>();
  const tones = new Map<string, Tone>();
  const styles = new Map<string, { tone: Tone; picked?: boolean; dim?: boolean }>();
  const picked = new Set<string>();
  let total = 0;

  spec.nodes.forEach((n) => {
    if (n.id !== start) best.set(n.id, { w: Infinity, via: '' });
  });

  fb.push('graph', gStage(spec, tones, styles, '把已选点当成一整块，往外找最短的那条边'), {
    lines: [1],
    vars: vars(
      ['目标', `n 个点、恰好 n−1 条边、不连通成环`, 'compare'],
      ['起点', label(start), 'active'],
      ['视角', 'Prim：从「点集合」出发', 'settled'],
    ),
    say: '最小生成树要回答：用最少的总代价把所有点连起来。Prim 的思路很朴素 —— 先占住一个点，之后每一步只问一句「从已选这一大块出发，哪条边最便宜」。',
  });

  inTree.add(start);
  tones.set(start, 'settled');
  fb.push('graph', gStage(spec, tones, styles, `先占住 ${label(start)}`), {
    lines: [2],
    action: 'VISIT',
    vars: vars(['树内', label(start), 'settled'], ['候选边', '0', 'dead'], ['总权', '0', 'settled']),
    say: `随便从哪个点开始都行 —— 生成树不指定根。${label(start)} 先进树，其余点的「进树最便宜边」暂时都是无穷大。`,
  });

  let round = 0;
  while (inTree.size < spec.nodes.length && round < 8) {
    round += 1;
    const frontier: { id: string; w: number; via: string }[] = [];
    inTree.forEach((u) => {
      (adj.get(u) ?? []).forEach(({ to, w }) => {
        if (inTree.has(to)) return;
        const cur = best.get(to);
        if (!cur || w < cur.w) best.set(to, { w, via: u });
      });
    });
    spec.nodes.forEach((n) => {
      if (inTree.has(n.id)) return;
      const b = best.get(n.id);
      if (b && Number.isFinite(b.w)) frontier.push({ id: n.id, w: b.w, via: b.via });
    });
    if (!frontier.length) break;
    frontier.sort((a, b) => a.w - b.w || a.id.localeCompare(b.id));

    styles.clear();
    frontier.forEach((f) => styles.set(ekey(f.via, f.id), { tone: 'compare' }));
    const curTones = new Map(tones);
    frontier.forEach((f) => curTones.set(f.id, 'compare'));
    fb.push('graph', gStage(spec, curTones, styles, `割边候选：跨「树内 / 树外」的边`), {
      lines: [3, 4],
      action: 'COMPARE',
      vars: vars(
        ['候选', frontier.map((f) => `${label(f.via)}-${label(f.id)}:${f.w}`).join('  '), 'compare'],
        ['树内点数', String(inTree.size), 'settled'],
        ['最小候选', `${frontier[0].w}`, 'active'],
      ),
      say: `只看一头在树里、一头在树外的边（这叫一个「割」）。每个树外的点都记着「被拉进树最便宜的入口」，其中最便宜的是 ${label(frontier[0].via)} → ${label(frontier[0].id)}，权 ${frontier[0].w}。`,
    });

    const hit = frontier[0];
    const k = ekey(hit.via, hit.id);
    picked.add(k);
    total += hit.w;
    inTree.add(hit.id);
    tones.set(hit.id, 'settled');
    styles.clear();
    picked.forEach((pk) => styles.set(pk, { tone: 'settled', picked: true }));
    styles.set(k, { tone: 'active', picked: true });
    fb.push('graph', gStage(spec, tones, styles, `收下 ${label(hit.via)} — ${label(hit.id)}，权 ${hit.w}`), {
      lines: [5],
      action: 'LINK',
      vars: vars(
        ['新加入', label(hit.id), 'active'],
        ['经由', label(hit.via), 'settled'],
        ['边数', `${picked.size} / ${spec.nodes.length - 1}`, 'compare'],
        ['累计总权', String(total), 'settled'],
      ),
      say: `贪心在这里是安全的：${label(hit.id)} 迟早要进树，而 ${hit.w} 已经是它所有入口里最小的，不选它只会更贵。收边，${label(hit.id)} 并入树内。`,
    });
  }

  const finalTones = new Map<string, Tone>();
  spec.nodes.forEach((n) => finalTones.set(n.id, inTree.has(n.id) ? 'settled' : 'dead'));
  const st = new Map<string, { tone: Tone; picked?: boolean; dim?: boolean }>();
  picked.forEach((pk) => st.set(pk, { tone: 'settled', picked: true }));
  edges.forEach((e) => {
    if (!picked.has(e.key)) st.set(e.key, { tone: 'default', dim: true });
  });
  fb.push('graph', gStage(spec, finalTones, st, '加粗的就是生成树'), {
    lines: [6],
    action: 'HIGHLIGHT',
    vars: vars(
      ['覆盖点', String(inTree.size), 'settled'],
      ['树边数', String(picked.size), 'compare'],
      ['最小总权', String(total), 'settled'],
      ['复杂度', 'O(E log V)（配堆）', 'visited'],
    ),
    say: `${inTree.size} 个点、${picked.size} 条边，恰好比点数少一，且没有环 —— 这就是一棵树。总权 ${total} 已经是所有连通方案里的最小值。Prim 盯着「点」，所以适合稠密图。`,
  });
  return fb.build();
};

/* ==================== Kruskal ==================== */

export const kruskalViz: Generator = ({ graph }) => {
  const fb = new FrameBuilder();
  const spec = graph;
  const label = lab(spec);
  const edges = toWeighted(spec).slice().sort((a, b) => a.w - b.w || `${a.from}${a.to}`.localeCompare(`${b.from}${b.to}`));

  const parent = new Map<string, string>();
  spec.nodes.forEach((n) => parent.set(n.id, n.id));
  const find = (x: string): string => {
    let cur = x;
    let guard = 0;
    while (parent.get(cur) !== cur && guard < 20) {
      cur = parent.get(cur) as string;
      guard += 1;
    }
    return cur;
  };

  const tones = new Map<string, Tone>();
  const styles = new Map<string, { tone: Tone; picked?: boolean; dim?: boolean }>();
  const picked = new Set<string>();
  let total = 0;
  let rejected = 0;

  const groupOf = (id: string) => `属${label(find(id))}`;

  fb.push('graph', gStage(spec, tones, styles, '换个视角：不管点，先把所有边按权排好'), {
    lines: [1],
    vars: vars(
      ['边数', String(edges.length), 'compare'],
      ['排序后', edges.map((e) => `${e.from}${e.to}:${e.w}`).join('  '), 'visited'],
      ['视角', 'Kruskal：从「边」出发', 'settled'],
    ),
    say: 'Kruskal 完全不关心从哪个点开始。它把所有边排个序，然后从小到大挨个试：这条边如果不会造成环，就要了。',
  });

  fb.push('graph', gStage(spec, tones, styles, '每个点各自是一个连通块'), {
    lines: [2],
    action: 'HIGHLIGHT',
    vars: vars(
      ['连通块数', String(spec.nodes.length), 'compare'],
      ['判环工具', '并查集 find(u) == find(v) 即同块', 'visited'],
    ),
    say: `开局 ${spec.nodes.length} 个点互不相干，就是 ${spec.nodes.length} 个块。要判断「加上这条边会不会成环」，只需看它的两个端点是不是已经在同一个块里 —— 这正是并查集的活。`,
  });

  let idx = 0;
  let guard = 0;
  while (idx < edges.length && picked.size < spec.nodes.length - 1 && guard < 12) {
    guard += 1;
    const e = edges[idx];
    idx += 1;
    const ra = find(e.from);
    const rb = find(e.to);
    const same = ra === rb;

    const t = new Map(tones);
    t.set(e.from, 'compare');
    t.set(e.to, 'compare');
    const s = new Map(styles);
    picked.forEach((pk) => s.set(pk, { tone: 'settled', picked: true }));
    s.set(e.key, { tone: same ? 'swap' : 'active', picked: true });
    fb.push('graph', gStage(spec, t, s, `试第 ${idx} 条边：${label(e.from)}—${label(e.to)}（权 ${e.w}）`), {
      lines: [3, 4],
      action: 'COMPARE',
      vars: vars(
        ['当前边', `${label(e.from)}-${label(e.to)} = ${e.w}`, 'active'],
        ['两端归属', `${label(e.from)}∈${label(ra)}，${label(e.to)}∈${label(rb)}`, 'compare'],
        ['判定', same ? '同块 → 加了就成环，丢掉' : '不同块 → 收下并合并', same ? 'swap' : 'settled'],
      ),
      say: same
        ? `${label(e.from)} 和 ${label(e.to)} 早就通过别的路连上了（同属 ${label(ra)} 这一块）。再拉一条边进去只会绕出一个圈，而圈里最贵的边通常就是现在这条 —— 直接跳过。`
        : `${label(e.from)} 在 ${label(ra)} 块、${label(e.to)} 在 ${label(rb)} 块，两个块之间第一次被接通，不可能成环。这条边要了。`,
    });

    if (same) {
      rejected += 1;
      const s2 = new Map(styles);
      picked.forEach((pk) => s2.set(pk, { tone: 'settled', picked: true }));
      s2.set(e.key, { tone: 'dead', dim: true });
      styles.clear();
      edges.forEach((x) => styles.set(x.key, { tone: 'default', dim: true }));
      picked.forEach((pk) => styles.set(pk, { tone: 'settled', picked: true }));
      styles.set(e.key, { tone: 'dead', dim: true });
      continue;
    }

    parent.set(ra, rb);
    picked.add(e.key);
    total += e.w;
    tones.set(e.from, 'settled');
    tones.set(e.to, 'settled');
    styles.clear();
    edges.forEach((x) => styles.set(x.key, { tone: 'default', dim: true }));
    picked.forEach((pk) => styles.set(pk, { tone: 'settled', picked: true }));
    const blocks = new Set(spec.nodes.map((n) => find(n.id))).size;
    fb.push('graph', gStage(spec, tones, styles, `收下 ${label(e.from)}—${label(e.to)}，两块合一`), {
      lines: [5],
      action: 'LINK',
      vars: vars(
        ['新增边', `${label(e.from)}-${label(e.to)} = ${e.w}`, 'settled'],
        ['树边数', `${picked.size} / ${spec.nodes.length - 1}`, 'compare'],
        ['剩余连通块', String(blocks), 'visited'],
        ['累计总权', String(total), 'settled'],
      ),
      say: `合并后只剩 ${blocks} 个块。还差 ${spec.nodes.length - 1 - picked.size} 条边就凑够生成树；一旦边数达到 n−1，剩下更长的边根本不用再看了。`,
    });
  }

  const finalTones = new Map<string, Tone>();
  spec.nodes.forEach((n) => finalTones.set(n.id, 'settled'));
  const fs = new Map<string, { tone: Tone; picked?: boolean; dim?: boolean }>();
  edges.forEach((x) => fs.set(x.key, { tone: 'default', dim: true }));
  picked.forEach((pk) => fs.set(pk, { tone: 'settled', picked: true }));
  fb.push('graph', gStage(spec, finalTones, fs, '实线就是最小生成树'), {
    lines: [6],
    action: 'HIGHLIGHT',
    vars: vars(
      ['树边数', String(picked.size), 'settled'],
      ['丢弃边数', String(rejected), 'dead'],
      ['最小总权', String(total), 'settled'],
      ['复杂度', 'O(E log E)（排序为主）', 'visited'],
    ),
    say: `试了 ${picked.size + rejected} 条边，收下 ${picked.size} 条、丢掉 ${rejected} 条成环的，总权 ${total} —— 和 Prim 的结果一模一样，只是走的顺序不同。Kruskal 只看边，稀疏图（边少点多的路网、电路）里它更划算。`,
  });
  return fb.build();
};
