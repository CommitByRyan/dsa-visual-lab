/**
 * 高级查找结构：并查集 / 字典树 Trie
 */
import type { Frame, Generator, Stage, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, edge, node, stage, vars } from '../builders';

/* ==================== 并查集 ==================== */

export const unionFind: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const n = Math.min(8, Math.max(6, numbers.length));
  const items = Array.from({ length: n }, (_v, i) => i + 1);
  const parent = new Map<number, number>(items.map((v) => [v, v]));
  const rank = new Map<number, number>(items.map((v) => [v, 0]));
  const cols = Math.ceil(n / 2);

  const xy = (v: number, depth: number) => {
    const idx = v - 1;
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    return {
      x: (col + 0.5) / cols,
      y: 0.72 - row * 0.3 - depth * 0.16,
    };
  };

  const findRoot = (v: number): number => {
    let cur = v;
    let guard = 0;
    while ((parent.get(cur) ?? cur) !== cur && guard < 20) {
      cur = parent.get(cur) ?? cur;
      guard += 1;
    }
    return cur;
  };
  const depthOf = (v: number): number => {
    let d = 0;
    let cur = v;
    let guard = 0;
    while ((parent.get(cur) ?? cur) !== cur && guard < 20) {
      cur = parent.get(cur) ?? cur;
      d += 1;
      guard += 1;
    }
    return d;
  };

  const show = (tones: Record<number, Tone>, caption?: string): Stage => {
    const nodes: VizNode[] = items.map((v) => {
      const p = xy(v, depthOf(v));
      const isRoot = findRoot(v) === v;
      return node(`u${v}`, String(v), p.x, p.y, 'node', {
        tone: tones[v] ?? (isRoot ? 'visited' : 'default'),
        sub: isRoot ? '代表' : undefined,
      });
    });
    const edges: VizEdge[] = [];
    items.forEach((v) => {
      const p = parent.get(v) ?? v;
      if (p !== v) edges.push(edge(`u${v}`, `u${p}`, { tone: tones[v] ?? 'compare', weight: 2 }));
    });
    return stage('graph', nodes, edges, caption);
  };

  fb.push('graph', show({}, '每个人自己就是一个小团体'), {
    lines: [1],
    vars: vars(['元素', String(n), 'settled'], ['团体数', String(n), 'compare']),
    say: '并查集管的是「谁和谁是一伙的」。一开始每人只认自己当代表，n 个人就是 n 个团体。',
  });

  const all: [number, number][] = [
    [1, 2],
    [3, 4],
    [1, 3],
    [5, 6],
  ];
  const pairs = all.filter((p) => p[0] <= n && p[1] <= n);

  for (let idx = 0; idx < pairs.length; idx += 1) {
    const pair = pairs[idx];
    if (!pair) continue;
    const a = pair[0];
    const b = pair[1];
    const ra = findRoot(a);
    const rb = findRoot(b);
    fb.push('graph', show({ [a]: 'compare', [b]: 'compare' }, `把 ${a} 和 ${b} 牵到一起`), {
      lines: [2, 3],
      action: 'COMPARE',
      vars: vars(['查', `${a} 的代表 = ${ra}`, 'compare'], ['查', `${b} 的代表 = ${rb}`, 'pivot'], ['合并', idx === pairs.length - 1 ? '最后一次' : `第 ${idx + 1} 次`, 'default']),
      say: `先各找各的代表：${a} 属于 ${ra}，${b} 属于 ${rb}。代表不同，说明这原本是两拨人，可以合并。`,
    });
    if (ra === rb) {
      fb.push('graph', show({ [a]: 'settled', [b]: 'settled' }, '本来就是一伙，啥也不用做'), {
        lines: [4],
        action: 'HIGHLIGHT',
        vars: vars(['代表', `${ra} == ${rb}`, 'settled']),
        say: '两个代表相同，已经在同一团体里 —— 直接返回，树不会变高。',
      });
      continue;
    }
    const byRank = (rank.get(ra) ?? 0) >= (rank.get(rb) ?? 0);
    const keep = byRank ? ra : rb;
    const drop = byRank ? rb : ra;
    parent.set(drop, keep);
    if (byRank && ra === rb) rank.set(keep, (rank.get(keep) ?? 0) + 1);
    fb.push('graph', show({ [drop]: 'swap', [keep]: 'settled' }, `${drop} 认 ${keep} 当爹`), {
      lines: [5, 6],
      action: 'LINK',
      vars: vars(['新代表', String(keep), 'settled'], ['被挂上去', String(drop), 'swap'], ['团体数', String(items.filter((v) => findRoot(v) === v).length), 'compare']),
      say: `按「秩」合并：矮的那棵树挂到高的下面（${drop} → ${keep}），这样树就不会长太高。找代表的路径短，查询才快。`,
    });
  }

  const deep = items.find((v) => depthOf(v) >= 2) ?? items[items.length - 1];
  if (deep !== undefined) {
    const before = `${deep} → ${parent.get(deep)} → ${findRoot(deep)}`;
    fb.push('graph', show({ [deep]: 'active' }, `查 ${deep} 的代表，要爬好几层`), {
      lines: [7],
      action: 'VISIT',
      vars: vars(['查询', String(deep), 'active'], ['路径', before, 'compare'], ['层数', String(depthOf(deep)), 'swap']),
      say: `${deep} 的代表是 ${findRoot(deep)}，但中间隔了好几层。下次再查还得重爬 —— 太浪费，于是有了路径压缩。`,
    });
    let cur = deep;
    let guard = 0;
    const root = findRoot(deep);
    while ((parent.get(cur) ?? cur) !== cur && guard < 6) {
      const next = parent.get(cur) ?? cur;
      parent.set(cur, root);
      cur = next;
      guard += 1;
    }
    fb.push('graph', show({ [deep]: 'settled', [root]: 'pivot' }, '压缩：一路上全改成直连代表'), {
      lines: [8, 9],
      action: 'MOVE',
      vars: vars(['压缩起点', String(deep), 'visited'], ['直连到', String(root), 'pivot'], ['层数', '1', 'settled']),
      say: '查的时候顺手把路上每个节点都改挂到代表下面。树被拍扁，下次同样的查询一步到位。',
    });
  }

  fb.push('graph', show({}, '并查集 = 合并 + 找代表'), {
    lines: [10],
    action: 'HIGHLIGHT',
    vars: vars(['团体数', String(items.filter((v) => findRoot(v) === v).length), 'settled'], ['均摊代价', '≈O(1)', 'settled']),
    say: '路径压缩 + 按秩合并，两次操作合起来几乎是常数。朋友圈推荐、Kruskal 判环、网格连通块都靠它。',
  });
  return fb.build();
};

/* ==================== 字典树 ==================== */

interface TrieNode {
  id: string;
  ch: string;
  children: Map<string, TrieNode>;
  end: boolean;
}
let tid = 0;
const mkTrie = (ch: string): TrieNode => ({ id: `r${(tid += 1)}`, ch, children: new Map(), end: false });

export const trieViz: Generator = ({ words }) => {
  tid = 0;
  const fb = new FrameBuilder();
  const list = words.slice(0, 4).filter((w) => w.length > 0);
  const root = mkTrie('·');
  const tone = new Map<string, Tone>();

  const layout = () => {
    const out: { node: TrieNode; x: number; y: number; parent: TrieNode | null }[] = [];
    const leaves: TrieNode[] = [];
    const walkLeaf = (n: TrieNode) => {
      if (n.children.size === 0) {
        leaves.push(n);
        return;
      }
      n.children.forEach(walkLeaf);
    };
    walkLeaf(root);
    const total = Math.max(1, leaves.length);
    const place = (n: TrieNode, depth: number, parent: TrieNode | null): number => {
      if (n.children.size === 0) {
        const idx = leaves.indexOf(n);
        return (idx + 0.5) / total;
      }
      const xs: number[] = [];
      n.children.forEach((c) => xs.push(place(c, depth + 1, n)));
      return (Math.min(...xs) + Math.max(...xs)) / 2;
    };
    const record = (n: TrieNode, depth: number, parent: TrieNode | null) => {
      const x = n === root ? 0.5 : out.find((o) => o.node.id === n.id)?.x ?? 0.5;
      out.push({ node: n, x, y: 0.14 + depth * 0.24, parent });
      n.children.forEach((c) => record(c, depth + 1, n));
    };
    const computed = new Map<string, number>();
    const fill = (n: TrieNode, depth: number) => {
      if (n.children.size === 0) {
        computed.set(n.id, (leaves.indexOf(n) + 0.5) / total);
        return;
      }
      n.children.forEach((c) => fill(c, depth + 1));
      const xs = Array.from(n.children.keys()).map((k) => computed.get(n.children.get(k as string)!.id) ?? 0.5);
      computed.set(n.id, (Math.min(...xs) + Math.max(...xs)) / 2);
    };
    void place;
    fill(root, 0);
    const rec = (n: TrieNode, depth: number, parent: TrieNode | null) => {
      out.push({ node: n, x: computed.get(n.id) ?? 0.5, y: 0.14 + depth * 0.24, parent });
      n.children.forEach((c) => rec(c, depth + 1, n));
    };
    rec(root, 0, null);
    return out;
  };

  const show = (caption?: string): Stage => {
    const laid = layout();
    const nodes: VizNode[] = laid.map((l) =>
      node(l.node.id, l.node === root ? '根' : l.node.ch, l.x, l.y, 'node', {
        tone: tone.get(l.node.id) ?? (l.node.end ? 'settled' : 'default'),
        sub: l.node.end ? '词尾' : undefined,
      }),
    );
    const edges: VizEdge[] = laid
      .filter((l) => l.parent)
      .map((l) => edge(l.parent!.id, l.node.id, { tone: tone.get(l.node.id) ?? 'default', weight: 1 }));
    return stage('tree', nodes, edges, caption);
  };

  fb.push('tree', show('空树，只有一个不存字符的根'), {
    lines: [1],
    vars: vars(['已存单词', '0', 'dead'], ['字符表', 'a-z', 'compare']),
    say: '字典树把单词按字符逐层拆开：根不存字母，第一层存首字母，往下一个字符一层。',
  });

  list.forEach((w) => {
    let cur = root;
    for (const ch of w) {
      tone.clear();
      const existed = cur.children.get(ch);
      if (existed) {
        tone.set(existed.id, 'visited');
        cur = existed;
        fb.push('tree', show(`字符 ${ch} 的路已经修好了`), {
          lines: [2, 3],
          action: 'MOVE',
          vars: vars(['单词', w, 'active'], ['当前字符', ch, 'visited'], ['复用节点', '是', 'settled']),
          say: `${w} 走到字符 ${ch}：这个位置已经有别人住着了（说明有单词共用前缀），直接借用，不新建。`,
        });
      } else {
        const created = mkTrie(ch);
        cur.children.set(ch, created);
        tone.set(created.id, 'active');
        cur = created;
        fb.push('tree', show(`为 ${ch} 长出一个新分支`), {
          lines: [4],
          action: 'GROW',
          vars: vars(['单词', w, 'active'], ['当前字符', ch, 'active'], ['节点总数', String(layout().length), 'settled']),
          say: `${ch} 还没人走过，就在这里挂一个新节点。树就这样一层层长出来。`,
        });
      }
    }
    cur.end = true;
    tone.clear();
    tone.set(cur.id, 'settled');
    fb.push('tree', show(`${w} 存好了（末尾打点）`), {
      lines: [5],
      action: 'HIGHLIGHT',
      vars: vars(['完成', w, 'settled'], ['长度', String(w.length), 'compare'], ['节点数', String(layout().length), 'settled']),
      say: `在最后一个字符的节点上标记「单词结束」。否则「he」存在时会被误判成包含于「her」。`,
    });
  });

  const shared = Array.from(root.children.values()).find((c) => c.children.size > 1);
  tone.clear();
  if (shared) {
    tone.set(shared.id, 'pivot');
    shared.children.forEach((c) => tone.set(c.id, 'compare'));
    fb.push('tree', show('公共前缀只存一份'), {
      lines: [6],
      action: 'COMPARE',
      vars: vars(['共享前缀', shared.ch, 'pivot'], ['分叉数', String(shared.children.size), 'compare']),
      say: `看字符 ${shared.ch} 下面分了 ${shared.children.size} 支 —— 前缀相同的一批单词共用上面这段路径，这是字典树省空间的根本原因。`,
    });
  }
  tone.clear();
  fb.push('tree', show('查一个词只需走它的长度'), {
    lines: [7],
    action: 'VISIT',
    vars: vars(['查询代价', 'O(词长)', 'settled'], ['与单词总数', '无关', 'settled'], ['前缀匹配', '天然支持', 'compare']),
    say: `查找 ${list[0] ?? 'word'} 只要顺着字符走 ${ (list[0] ?? 'word').length } 步。而且「以 xx 开头的词有哪些」这种前缀查询，就是去那棵子树下收集。`,
  });
  return fb.build();
};
