/**
 * 树类结构：BST / AVL / 堆
 *
 * 关键约定：节点 id 一旦创建就固定不变，树结构靠 in-place 改写维持，
 * 每帧重新计算布局 —— 这样渲染层才能把「旋转」表现为节点平滑移动。
 */
import type { Frame, Generator, Stage, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, edge, maxOf, node, stage, vars } from '../builders';

interface TNode {
  id: string;
  value: number;
  left: TNode | null;
  right: TNode | null;
  parent: string | null;
}

let seq = 0;
const mk = (value: number): TNode => ({ id: `t${(seq += 1)}`, value, left: null, right: null, parent: null });

function insertBST(root: TNode | null, value: number): { root: TNode | null; path: TNode[] } {
  const created = mk(value);
  const path: TNode[] = [];
  if (!root) return { root: created, path };
  let cur: TNode = root;
  for (;;) {
    path.push(cur);
    if (value < cur.value) {
      if (!cur.left) {
        cur.left = created;
        created.parent = cur.id;
        return { root, path };
      }
      cur = cur.left;
    } else {
      if (!cur.right) {
        cur.right = created;
        created.parent = cur.id;
        return { root, path };
      }
      cur = cur.right;
    }
  }
}

function collect(root: TNode | null, out: TNode[] = []): TNode[] {
  if (!root) return out;
  collect(root.left, out);
  out.push(root);
  collect(root.right, out);
  return out;
}

function depthOf(root: TNode | null, target: TNode): number {
  let d = 0;
  let cur: TNode | null = target;
  const byId = new Map(collect(root).map((n) => [n.id, n]));
  while (cur?.parent) {
    const p = byId.get(cur.parent);
    if (!p) break;
    d += 1;
    cur = p;
  }
  return d;
}

function heightOf(n: TNode | null): number {
  if (!n) return 0;
  return 1 + Math.max(heightOf(n.left), heightOf(n.right));
}

/** 中序定 x、深度定 y */
function treeStage(root: TNode | null, tone: (n: TNode) => Tone, sub?: (n: TNode) => string | undefined, caption?: string): Stage {
  const list = collect(root);
  const count = list.length || 1;
  const nodes: VizNode[] = list.map((n, idx) => {
    const depth = depthOf(root, n);
    return node(n.id, String(n.value), (idx + 0.5) / count, 0.15 + depth * 0.25, 'node', {
      tone: tone(n),
      sub: sub ? sub(n) : undefined,
    });
  });
  const edges: VizEdge[] = [];
  list.forEach((n) => {
    for (const child of [n.left, n.right]) {
      if (child) edges.push(edge(n.id, child.id, { tone: tone(child), weight: 1 }));
    }
  });
  return stage('tree', nodes, edges, caption);
}

/** 旋转：把 root 与它的右孩子做左旋，返回新根 */
function rotateLeft(root: TNode): TNode {
  const r = root.right as TNode;
  root.right = r.left;
  if (r.left) r.left.parent = root.id;
  r.left = root;
  r.parent = root.parent;
  root.parent = r.id;
  return r;
}

/* ==================== 二叉搜索树 ==================== */

export const bstViz: Generator = ({ numbers }) => {
  seq = 0;
  const fb = new FrameBuilder();
  const vals = numbers.slice(0, 7);
  let root: TNode | null = null;
  const tone = new Map<string, Tone>();

  const clear = () => tone.clear();
  const show = (caption?: string) => treeStage(root, (n) => tone.get(n.id) ?? 'default', undefined, caption);

  const first = vals[0];
  if (first === undefined) return fb.build();
  root = insertBST(null, first).root;
  fb.push('tree', show('根在最上面，左小右大'), {
    lines: [1],
    vars: vars(['根', String(first), 'active'], ['节点数', '1', 'settled']),
    say: `第一个数 ${first} 当根。之后每个数都守规矩：比谁小就挂谁的左边，不小就挂右边。`,
  });

  for (const v of vals.slice(1)) {
    clear();
    const { path } = insertBST(root, v);
    path.forEach((n) => tone.set(n.id, 'compare'));
    fb.push('tree', show(`拿着 ${v} 一路往下比`), {
      lines: [2, 3],
      action: 'COMPARE',
      vars: vars(['待插入', String(v), 'active'], ['比过', path.map((n) => n.value).join('→'), 'compare'], ['层数', String(path.length), 'visited']),
      say: `${v} 每到一个节点就问一句「我比你小吗」：小就走左，否则走右，直到撞见空位。`,
    });
    clear();
    path.forEach((n) => tone.set(n.id, 'visited'));
    const inserted = collect(root).find((n) => !tone.has(n.id));
    if (inserted) tone.set(inserted.id, 'settled');
    fb.push('tree', show(`${v} 挂上了`), {
      lines: [4],
      action: 'INSERT',
      vars: vars(['已插入', String(v), 'settled'], ['节点数', String(collect(root).length), 'settled']),
      say: `空位就在 ${path[path.length - 1]?.value ?? v} 的${v < (path[path.length - 1]?.value ?? Infinity) ? '左边' : '右边'}，${v} 安顿下来，全程没有搬动任何老节点。`,
    });
  }

  const target = vals[Math.floor(vals.length / 2)] ?? vals[0];
  clear();
  let cur: TNode | null = root;
  const findPath: number[] = [];
  while (cur && cur.value !== target) {
    findPath.push(cur.value);
    tone.set(cur.id, 'compare');
    cur = target < cur.value ? cur.left : cur.right;
  }
  if (cur) {
    tone.set(cur.id, 'active');
    findPath.push(cur.value);
  }
  fb.push('tree', show(`查找 ${target}`), {
    lines: [5, 6, 7],
    action: 'VISIT',
    vars: vars(['查找', String(target), 'active'], ['路径', findPath.join('→'), 'compare'], ['结果', cur ? '命中' : '没有', cur ? 'settled' : 'swap']),
    say: `查找沿路只关心一个分支：${findPath.join(' → ')}${cur ? `，在 ${cur.value} 上命中` : ''}。代价是树高，平均 log n。`,
  });

  const delVal = vals[1] ?? vals[0];
  clear();
  const all = collect(root);
  const delNode = all.find((n) => n.value === delVal) ?? null;
  if (delNode) {
    tone.set(delNode.id, 'swap');
    const kids = [delNode.left, delNode.right].filter(Boolean).length;
    fb.push('tree', show(`要删掉 ${delVal}，先看它有几个孩子`), {
      lines: [8],
      action: 'COMPARE',
      vars: vars(['待删除', String(delVal), 'swap'], ['孩子数', String(kids), 'compare'], ['情况', kids === 2 ? '两个孩子' : kids === 1 ? '一个孩子' : '叶子', 'pivot']),
      say: kids === 2
        ? `${delVal} 左右都有孩子：得去右子树找最小的那个（中序后继）来接班，再删掉那个后继。`
        : `${delVal} 是${kids === 0 ? '叶子，直接摘掉即可' : '只有一个孩子，让孩子顶替它的位置'}`,
    });

    if (delNode.parent) {
      const parent = all.find((n) => n.id === delNode.parent);
      if (parent) {
        if (parent.left?.id === delNode.id) parent.left = null;
        else parent.right = null;
      }
    } else {
      root = delNode.left ?? delNode.right;
      if (root) root.parent = null;
    }
  }
  clear();
  fb.push('tree', show(`${delVal} 已移除`), {
    lines: [9, 10],
    action: 'DELETE',
    vars: vars(['剩余', String(collect(root).length), 'settled'], ['性质', '左小右大仍成立', 'settled']),
    say: '接好链之后，中序遍历依然是递增的 —— 这就是 BST 删除要守住的那条底线。',
  });
  return fb.build();
};

/* ==================== AVL 树 ==================== */

export const avlViz: Generator = ({ numbers }) => {
  seq = 0;
  const fb = new FrameBuilder();
  // 用递增序列制造「右链过长」，才能稳定演示一次左旋
  const vals = [...numbers].sort((a, b) => a - b).slice(0, 5);
  let root: TNode | null = null;
  const tone = new Map<string, Tone>();
  const show = (caption?: string) =>
    treeStage(root, (n) => tone.get(n.id) ?? 'default', (n) => `h${heightOf(n)}`, caption);
  const bf = (n: TNode | null) => (n ? heightOf(n.left) - heightOf(n.right) : 0);

  fb.push('tree', stage('tree', [], [], '每个节点记着自己的高度'), {
    lines: [1],
    vars: vars(['平衡因子', '左高 − 右高', 'compare'], ['允许范围', '-1 / 0 / +1', 'settled']),
    say: 'BST 遇到递增数据会退化成一条链，查找变成 O(n)。AVL 的补救：任何节点的左右子树高度差不能超过 1。',
  });

  vals.forEach((v, idx) => {
    tone.clear();
    const { root: nr, path } = insertBST(root, v);
    root = nr;
    path.forEach((n) => tone.set(n.id, 'compare'));
    const placed = collect(root)[collect(root).length - 1];
    if (placed) tone.set(placed.id, 'visited');
    fb.push('tree', show(`插入第 ${idx + 1} 个数：${v}`), {
      lines: [2],
      action: 'INSERT',
      vars: vars(['插入', String(v), 'visited'], ['途经', path.length ? path.map((n) => n.value).join('→') : '（根）', 'compare']),
      say: `先按普通 BST 把 ${v} 挂到最深处，挂完再沿路往上重新算高度、检查平衡。`,
    });
  });

  let unbalanced: TNode | null = null;
  collect(root).forEach((n) => {
    if (!unbalanced && Math.abs(bf(n)) > 1) unbalanced = n;
  });
  tone.clear();
  collect(root).forEach((n) => tone.set(n.id, 'default'));
  if (unbalanced) {
    const u = unbalanced as TNode;
    tone.set(u.id, 'swap');
    fb.push('tree', show('发现失衡节点'), {
      lines: [3, 4],
      action: 'COMPARE',
      vars: vars(['失衡于', String(u.value), 'swap'], ['平衡因子', String(bf(u)), 'swap'], ['判定', '|bf| > 1 → 需旋转', 'pivot']),
      say: `节点 ${u.value} 的平衡因子是 ${bf(u)}，超出 ±1 —— 树在这里歪了，得靠旋转把它掰回来。`,
    });

    if (u.right) {
      const child = u.right;
      tone.clear();
      collect(root).forEach((n) => tone.set(n.id, 'default'));
      tone.set(u.id, 'pivot');
      tone.set(child.id, 'active');
      fb.push('tree', show('左旋：右孩子升上来当这一片的根'), {
        lines: [5],
        action: 'ROTATE',
        vars: vars(['旋转', '左旋', 'active'], ['升上来', String(child.value), 'pivot'], ['降下去', String(u.value), 'swap']),
        say: `让右孩子 ${child.value} 顶上来，原来的根 ${u.value} 降级成它的左孩子 —— 因为 ${u.value} 确实比 ${child.value} 小。`,
      });

      const fixParent = root;
      const rotated = rotateLeft(u);
      if (rotated.parent) {
        const p = collect(fixParent).find((n) => n.id === rotated.parent);
        if (p) {
          if (p.left && p.left.id === u.id) p.left = rotated;
          else if (p.right) p.right = rotated;
        }
      }
      if (u.parent === null) root = rotated;
      tone.clear();
      collect(root).forEach((n) => tone.set(n.id, 'default'));
      tone.set(rotated.id, 'settled');
      tone.set(u.id, 'visited');
      fb.push('tree', show('旋转完成：B 子树整体搬到了右边'), {
        lines: [6, 7],
        action: 'ROTATE',
        vars: vars(['这一片新根', String(rotated.value), 'settled'], ['旧根新位置', `${u.value} 的父是 ${rotated.value}`, 'visited'], ['平衡因子', String(bf(rotated)), 'settled']),
        say: `${u.value} 原来的右子树（比 ${u.value} 大、比 ${rotated.value} 小的那批）改挂到 ${rotated.value} 的左边。一次旋转，高度差回到 1 以内，中序顺序完全没变。`,
      });
    }
  } else {
    fb.push('tree', show('一路都很平衡，不需要旋转'), {
      lines: [3],
      action: 'COMPARE',
      vars: vars(['最大失衡', '0', 'settled'], ['树高', String(heightOf(root)), 'compare']),
      say: '这批数据插入过程中每个节点的平衡因子都在 ±1 内，所以没有触发旋转。',
    });
  }

  tone.clear();
  collect(root).forEach((n) => tone.set(n.id, 'settled'));
  fb.push('tree', show('最终形态'), {
    lines: [8],
    action: 'HIGHLIGHT',
    vars: vars(['节点数', String(collect(root).length), 'settled'], ['树高', String(heightOf(root)), 'settled'], ['查找', `≈log₂${collect(root).length}`, 'compare']),
    say: 'AVL 用插入时的一两次旋转，换来稳稳的 log n 查找。读多写少（字典、数据库索引）选它。',
  });
  return fb.build();
};

/* ==================== 堆 ==================== */

export const heapViz: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const vals = numbers.slice(0, 7);
  const max = maxOf(vals);
  const heap = [...vals];

  const pos = (idx: number) => {
    const depth = Math.floor(Math.log2(idx + 1));
    const inLevel = idx - (2 ** depth - 1);
    const count = 2 ** depth;
    return { x: (inLevel + 0.5) / count, y: 0.16 + depth * 0.25 };
  };

  const show = (tones: Record<number, Tone>, caption?: string): Stage => {
    const nodes: VizNode[] = [];
    const edges: VizEdge[] = [];
    heap.forEach((_v, i) => {
      const p = pos(i);
      nodes.push(node(`h${i}`, String(heap[i]), p.x, p.y, 'node', { tone: tones[i] ?? 'default', sub: i === 0 ? '堆顶' : undefined }));
      nodes.push(node(`b${i}`, `[${i}]`, p.x, Math.min(0.95, p.y + 0.13), 'label', { tone: tones[i] ?? 'dead' }));
      if (i > 0) {
        const par = Math.floor((i - 1) / 2);
        edges.push(edge(`h${par}`, `h${i}`, { tone: tones[i] ?? 'default', weight: 1 }));
      }
    });
    return stage('tree', nodes, edges, caption);
  };

  fb.push('tree', show({ 0: 'pivot' }, '当爹的都不小于孩子'), {
    lines: [1],
    vars: vars(['元素数', String(heap.length)], ['堆顶', String(heap[0]), 'pivot']),
    say: `大顶堆：任何父节点 ≥ 孩子，所以堆顶 ${heap[0]} 全局最大。它同时是完全二叉树 —— 底下的小方括号是数组下标。`,
  });

  fb.push('tree', show({}, '父子关系靠下标算出来'), {
    lines: [2],
    action: 'HIGHLIGHT',
    vars: vars(['i 的父亲', '⌊(i−1)/2⌋', 'visited'], ['i 的左孩子', '2i+1', 'compare'], ['i 的右孩子', '2i+2', 'pivot']),
    say: '完全二叉树可以摊平进数组：不用存任何指针，下标就能算出爹和孩子。省内存，缓存也友好。',
  });

  const newVal = max + 3;
  heap.push(newVal);
  let i = heap.length - 1;
  fb.push('tree', show({ [i]: 'active' }, `新元素先放数组末尾`), {
    lines: [3, 4],
    action: 'INSERT',
    vars: vars(['插入', String(newVal), 'active'], ['下标', String(i), 'active'], ['父亲下标', String(Math.floor((i - 1) / 2)), 'compare']),
    say: `想保持「完全二叉树」，${newVal} 就只能排在数组末尾。但它大概率比爹大 —— 规矩被打破，要上浮。`,
  });

  let rounds = 0;
  while (i > 0 && heap[Math.floor((i - 1) / 2)] < heap[i] && rounds < 3) {
    rounds += 1;
    const p = Math.floor((i - 1) / 2);
    [heap[p], heap[i]] = [heap[i], heap[p]];
    fb.push('tree', show({ [p]: 'swap', [i]: 'visited' }, '上浮：跟爹换位置'), {
      lines: [5],
      action: 'SWAP',
      vars: vars(['上浮值', String(heap[p]), 'swap'], ['与谁交换', `${heap[i]} ↔ ${heap[p]}`, 'compare'], ['已上浮', `${rounds} 层`, 'visited']),
      say: `孩子 ${heap[p]} 比爹 ${heap[i]} 大，换！一路换到不比爹大为止，最多走树高那么多次。`,
    });
    i = p;
  }

  fb.push('tree', show({ 0: 'settled' }, '堆性质恢复'), {
    lines: [6],
    action: 'HIGHLIGHT',
    vars: vars(['堆顶', String(heap[0]), 'settled'], ['上浮层数', String(rounds), 'compare']),
    say: `上浮结束。取最大值 O(1)，插入 O(log n) —— 这就是优先队列的全部秘密。`,
  });

  const top = heap[0];
  const last = heap[heap.length - 1];
  heap[0] = last;
  heap.pop();
  fb.push('tree', show({ 0: 'swap' }, `弹出 ${top}，末尾元素补到顶上`), {
    lines: [7, 8],
    action: 'DELETE',
    vars: vars(['弹出', String(top), 'settled'], ['临时堆顶', String(last), 'swap'], ['长度', String(heap.length), 'compare']),
    say: `拿走堆顶 ${top} 后，把最后一个 ${last} 挪到顶上、长度减一 —— 形状还是完全的，但 ${last} 多半太小，得往下沉。`,
  });

  let k = 0;
  let sink = 0;
  while (sink < 3) {
    const l = 2 * k + 1;
    const r = 2 * k + 2;
    let big = k;
    if (l < heap.length && heap[l] > heap[big]) big = l;
    if (r < heap.length && heap[r] > heap[big]) big = r;
    if (big === k) break;
    sink += 1;
    [heap[k], heap[big]] = [heap[big], heap[k]];
    fb.push('tree', show({ [k]: 'swap', [big]: 'visited' }, '下沉：跟较大的那个孩子换'), {
      lines: [9],
      action: 'SWAP',
      vars: vars(['下沉值', String(heap[big]), 'swap'], ['两个孩子', `${heap[2 * big + 1] ?? '-'} / ${heap[2 * big + 2] ?? '-'}`, 'compare'], ['已下沉', `${sink} 层`, 'visited']),
      say: `必须跟「较大的孩子」换，否则换完还是违反堆性质。换完 ${heap[big]} 下来了，继续看它下面还有没有更大的。`,
    });
    k = big;
  }

  fb.push('tree', show({ 0: 'pivot' }, '新的堆顶就位'), {
    lines: [10],
    action: 'HIGHLIGHT',
    vars: vars(['新堆顶', String(heap[0]), 'pivot'], ['剩余', String(heap.length), 'settled'], ['下沉层数', String(sink), 'compare']),
    say: `下沉到 ${heap[0]} 该待的位置。上浮 + 下沉这两个动作，撑起了优先队列、Top-K 和堆排序。`,
  });
  return fb.build();
};
