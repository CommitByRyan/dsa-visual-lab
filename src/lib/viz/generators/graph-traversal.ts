/**
 * 图论算法：BFS / DFS / Dijkstra
 */
import type { Frame, Generator, GraphSpec, Stage, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, edge, node, stage, vars } from '../builders';

type Adj = Map<string, { to: string; w: number }[]>;

function buildAdj(spec: GraphSpec, weighted = false): Adj {
  const adj: Adj = new Map();
  spec.nodes.forEach((n) => adj.set(n.id, []));
  spec.edges.forEach((e) => {
    const w = e.weight ?? 1;
    adj.get(e.from)?.push({ to: e.to, w: weighted ? w : 1 });
    adj.get(e.to)?.push({ to: e.from, w: weighted ? w : 1 });
  });
  return adj;
}

function graphStage(
  spec: GraphSpec,
  tones: Map<string, Tone>,
  edgeTones: Map<string, Tone>,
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
    const key = `${e.from}|${e.to}`;
    const t = edgeTones.get(key) ?? 'default';
    return {
      id: key,
      from: e.from,
      to: e.to,
      tone: t,
      label: e.weight === undefined ? undefined : String(e.weight),
      dashed: false,
      weight: t === 'active' ? 3 : 1,
    };
  });
  return stage('graph', nodes, edges, caption);
}

const labelOf = (spec: GraphSpec) => (id: string) => spec.nodes.find((n) => n.id === id)?.label ?? id;

/* ==================== 广度优先 ==================== */

export const bfsViz: Generator = ({ graph }) => {
  const fb = new FrameBuilder();
  const spec = graph;
  const start = spec.start ?? spec.nodes[0]?.id ?? '';
  const adj = buildAdj(spec);
  const label = labelOf(spec);

  const tones = new Map<string, Tone>();
  const edgeTones = new Map<string, Tone>();
  const visited = new Set<string>();
  const queue: string[] = [];

  fb.push('graph', graphStage(spec, tones, edgeTones, '从起点向四周同时扩散'), {
    lines: [1],
    vars: vars(['起点', label(start), 'active'], ['队列', '空', 'dead']),
    say: '广度优先是一圈一圈地扩散：先把起点的所有邻居看完，才允许看邻居的邻居。所以它天生能算「最少几步」。',
  });

  visited.add(start);
  queue.push(start);
  tones.set(start, 'active');
  fb.push('graph', graphStage(spec, tones, edgeTones, `第 0 层：${label(start)}`), {
    lines: [2, 3],
    action: 'VISIT',
    vars: vars(['入队', label(start), 'active'], ['队列', label(start), 'visited'], ['已访问', '1', 'settled']),
    say: `起点 ${label(start)} 进队并立刻标记已访问 —— 标记必须在入队时做，否则同一个节点会被重复塞进队列。`,
  });

  let layer = 0;
  let guard = 0;
  while (queue.length && guard < 10) {
    guard += 1;
    layer += 1;
    const cur = queue.shift() as string;
    const pending = (adj.get(cur) ?? []).map((e) => e.to).filter((v) => !visited.has(v));
    tones.set(cur, 'settled');
    pending.forEach((v) => {
      tones.set(v, 'compare');
      edgeTones.set(`${cur}|${v}`, 'active');
      edgeTones.set(`${v}|${cur}`, 'active');
    });
    fb.push('graph', graphStage(spec, tones, edgeTones, `展开 ${label(cur)}，看它未访问的邻居`), {
      lines: [4, 5],
      action: 'COMPARE',
      vars: vars(['出队', label(cur), 'settled'], ['第几层', String(layer), 'compare'], ['待入队', pending.map(label).join('、') || '无', 'visited']),
      say: `${label(cur)} 还没访问过的邻居是 ${pending.map(label).join('、') || '没有了'}。它们跟 ${label(cur)} 只差一条边，所以全属同一层。`,
    });
    pending.forEach((v) => {
      visited.add(v);
      queue.push(v);
      tones.set(v, 'visited');
    });
    if (pending.length) {
      fb.push('graph', graphStage(spec, tones, edgeTones, `第 ${layer} 层登记完毕`), {
        lines: [6],
        action: 'LINK',
        vars: vars(['队列', queue.map(label).join(' → ') || '空', 'active'], ['已访问', String(visited.size), 'settled'], ['本层新增', pending.map(label).join('、'), 'visited']),
        say: `新访问的 ${pending.map(label).join('、')} 排在队尾。队列保证「先发现的先展开」，这正是广度优先的精髓。`,
      });
    }
  }

  const finalTones = new Map<string, Tone>();
  spec.nodes.forEach((n) => finalTones.set(n.id, visited.has(n.id) ? 'settled' : 'dead'));
  fb.push('graph', graphStage(spec, finalTones, edgeTones, '可达的都染上了颜色'), {
    lines: [7],
    action: 'HIGHLIGHT',
    vars: vars(['访问节点', String(visited.size), 'settled'], ['扩散层数', String(layer), 'compare'], ['复杂度', 'O(V+E)', 'settled']),
    say: `一共访问 ${visited.size} 个节点、扩散 ${layer} 层；没染色的说明从起点走不到。每个节点进队一次、每条边看两次，所以 O(V+E)。`,
  });
  return fb.build();
};

/* ==================== 深度优先 ==================== */

export const dfsViz: Generator = ({ graph }) => {
  const fb = new FrameBuilder();
  const spec = graph;
  const start = spec.start ?? spec.nodes[0]?.id ?? '';
  const adj = buildAdj(spec);
  const label = labelOf(spec);

  const tones = new Map<string, Tone>();
  const edgeTones = new Map<string, Tone>();
  const visited = new Set<string>();
  const stack: string[] = [];

  fb.push('graph', graphStage(spec, tones, edgeTones, '一条路走到黑，走不动才回头'), {
    lines: [1],
    vars: vars(['起点', label(start), 'active'], ['递归栈', '空', 'dead']),
    say: '深度优先不是一圈圈扩散，而是抓住一条路一直往下钻，钻到底再退回来换方向。',
  });

  let steps = 0;
  const walk = (id: string): void => {
    visited.add(id);
    stack.push(id);
    tones.clear();
    stack.forEach((s, i) => tones.set(s, i === stack.length - 1 ? 'active' : 'visited'));
    fb.push('graph', graphStage(spec, new Map(tones), edgeTones, `深入 ${label(id)}`), {
      lines: [2, 3],
      action: 'VISIT',
      vars: vars(['当前', label(id), 'active'], ['来路栈', stack.map(label).join(' → '), 'compare'], ['已访问', String(visited.size), 'settled']),
      say: `进入 ${label(id)} 并标记。栈里这条链就是「来路」，回头时按原路反着退。`,
    });
    const next = (adj.get(id) ?? []).map((e) => e.to).find((v) => !visited.has(v));
    if (!next) {
      tones.set(id, 'swap');
      fb.push('graph', graphStage(spec, new Map(tones), edgeTones, `${label(id)} 走不动了`), {
        lines: [4],
        action: 'HIGHLIGHT',
        vars: vars(['死路', label(id), 'swap'], ['栈深', String(stack.length), 'compare']),
        say: `${label(id)} 的邻居全都访问过了 —— 这条路到头，该回溯了。`,
      });
      tones.set(id, 'settled');
      stack.pop();
      if (stack.length) {
        const back = stack[stack.length - 1];
        tones.clear();
        stack.forEach((s, i) => tones.set(s, i === stack.length - 1 ? 'active' : 'visited'));
        fb.push('graph', graphStage(spec, new Map(tones), edgeTones, `回溯到 ${label(back)}`), {
          lines: [5],
          action: 'MOVE',
          vars: vars(['退回', label(back), 'visited'], ['来路栈', stack.map(label).join(' → '), 'compare']),
          say: `从 ${label(id)} 退回 ${label(back)}，在它身上换一条没走过的岔路继续钻。`,
        });
      }
      return;
    }
    edgeTones.set(`${id}|${next}`, 'active');
    edgeTones.set(`${next}|${id}`, 'active');
    steps += 1;
    if (steps < 12) walk(next);
  };
  walk(start);

  const unreached = spec.nodes.filter((n) => !visited.has(n.id));
  if (unreached.length) {
    const t = new Map<string, Tone>();
    spec.nodes.forEach((n) => t.set(n.id, visited.has(n.id) ? 'visited' : 'compare'));
    fb.push('graph', graphStage(spec, t, edgeTones, '还有够不着的孤岛'), {
      lines: [6],
      action: 'COMPARE',
      vars: vars(['未访问', unreached.map((n) => n.label).join('、'), 'swap'], ['已访问', String(visited.size), 'settled']),
      say: `从 ${label(start)} 到不了 ${unreached.map((n) => n.label).join('、')} —— 它们属于另一个连通块，得再开一次 DFS 才能访问到。`,
    });
  }

  const all = new Map<string, Tone>();
  spec.nodes.forEach((n) => all.set(n.id, 'settled'));
  fb.push('graph', graphStage(spec, all, edgeTones, '访问顺序就是这条链'), {
    lines: [7],
    action: 'HIGHLIGHT',
    vars: vars(['节点数', String(visited.size), 'settled'], ['最大栈深', String(spec.nodes.length), 'compare'], ['复杂度', 'O(V+E)', 'settled']),
    say: 'DFS 的栈深最坏到 V，空间比 BFS 大；但拓扑排序、判环、连通块、回溯剪枝全都长在它上面。',
  });
  return fb.build();
};

/* ==================== Dijkstra ==================== */

export const dijkstraViz: Generator = ({ graph }) => {
  const fb = new FrameBuilder();
  const spec = graph;
  const start = spec.start ?? spec.nodes[0]?.id ?? '';
  const adj = buildAdj(spec, true);
  const label = labelOf(spec);
  const fmt = (d: number | undefined) => (d === undefined ? '-' : d === Infinity ? '∞' : String(d));

  const dist = new Map<string, number>();
  spec.nodes.forEach((n) => dist.set(n.id, n.id === start ? 0 : Infinity));
  const done = new Set<string>();
  const tones = new Map<string, Tone>();
  const edgeTones = new Map<string, Tone>();
  tones.set(start, 'active');

  const snap = (caption?: string) =>
    graphStage(spec, tones, edgeTones, caption, (id) => fmt(dist.get(id)));

  fb.push('graph', snap('每个节点先记一个「暂定最短距离」'), {
    lines: [1],
    vars: vars(['起点', label(start), 'active'], ['起点距离', '0', 'settled'], ['其余', '∞', 'dead']),
    say: '带权图不能再用「层数」当距离。Dijkstra 给每个节点维护一个当前已知最短距离，起点是 0，其他先当作无穷大。',
  });

  let iter = 0;
  while (done.size < spec.nodes.length && iter < 8) {
    iter += 1;
    let cur = '';
    let best = Infinity;
    spec.nodes.forEach((n) => {
      const d = dist.get(n.id) ?? Infinity;
      if (!done.has(n.id) && d < best) {
        best = d;
        cur = n.id;
      }
    });
    if (!cur) break;
    tones.clear();
    tones.set(cur, 'active');
    done.forEach((id) => tones.set(id, 'settled'));
    fb.push('graph', snap(`挑出未确定里距离最小的 ${label(cur)}`), {
      lines: [2, 3],
      action: 'VISIT',
      vars: vars(['选中', label(cur), 'active'], ['它的距离', fmt(best), 'active'], ['已确定', String(done.size), 'settled']),
      say: `在所有还没确定的节点里，${label(cur)} 的距离 ${fmt(best)} 最小 —— 边权都是正数，所以后面不可能有更短的路绕过来，它可以盖章了。`,
    });
    tones.set(cur, 'settled');

    const links = adj.get(cur) ?? [];
    for (const { to, w } of links) {
      if (done.has(to)) continue;
      const through = (dist.get(cur) ?? Infinity) + w;
      const before = dist.get(to) ?? Infinity;
      edgeTones.set(`${cur}|${to}`, 'compare');
      edgeTones.set(`${to}|${cur}`, 'compare');
      tones.set(to, 'compare');
      const improved = through < before;
      if (improved) dist.set(to, through);
      fb.push('graph', snap(improved ? `松弛成功：${label(to)} 缩短到 ${fmt(through)}` : `试过了，${label(to)} 没变短`), {
        lines: [4, 5, 6],
        action: improved ? 'RELAX' : 'COMPARE',
        vars: vars(
          ['经过', `${label(cur)} + 边权 ${w}`, 'compare'],
          ['新值', fmt(through), improved ? 'settled' : 'dead'],
          ['旧值', fmt(before), improved ? 'swap' : 'default'],
        ),
        say: improved
          ? `绕到 ${label(cur)} 再走这条权为 ${w} 的边，总共 ${fmt(through)}，比原来的 ${fmt(before)} 更短 —— 更新它。`
          : `同样绕过来要 ${fmt(through)}，不比原来的 ${fmt(before)} 短，保持不动。`,
      });
      tones.set(to, improved ? 'visited' : 'default');
    }
  }

  fb.push('graph', snap('所有节点都盖了章'), {
    lines: [7],
    action: 'HIGHLIGHT',
    vars: vars(['确定节点', String(done.size), 'settled'], ['复杂度', 'O(E log V)', 'settled']),
    say: `节点下方的数字就是从 ${label(start)} 到它的最短距离。绿色的边构成最短路树：每个节点是被哪条边「松弛成功」带进来的。`,
  });
  return fb.build();
};
