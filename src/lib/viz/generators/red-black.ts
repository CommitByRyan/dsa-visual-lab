/**
 * 红黑树：BST 定位 → 染红插入 → 三种情况自平衡（变色 / 旋转）
 *
 * 节点颜色始终如实渲染为 red/black 两档，「当前正在处理的节点」靠 sub 文案标注，
 * 不用改色来强调 —— 否则就丢掉了这棵树最重要的信息。
 */
import type { Generator, Stage, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, edge, node, stage, vars } from '../builders';

interface RB {
  id: string;
  value: number;
  left: RB | null;
  right: RB | null;
  parent: RB | null;
  red: boolean;
}

let seq = 0;
const mk = (value: number): RB => ({
  id: `r${(seq += 1)}`,
  value,
  left: null,
  right: null,
  parent: null,
  red: true,
});

/** 从本节点往下到 NIL 的黑节点数（含自己，NIL 记 1） */
function bhToNil(n: RB | null): number {
  if (!n) return 1;
  return (n.red ? 0 : 1) + Math.min(bhToNil(n.left), bhToNil(n.right));
}

function inorder(n: RB | null, out: RB[] = []): RB[] {
  if (!n) return out;
  inorder(n.left, out);
  out.push(n);
  inorder(n.right, out);
  return out;
}

function depthOf(n: RB): number {
  let d = 0;
  let cur = n.parent;
  while (cur) {
    d += 1;
    cur = cur.parent;
  }
  return d;
}

/** marks: 节点 id → 附加说明；hot: 这些节点的「来自父亲的边」要描红示警 */
function draw(root: RB | null, marks: Record<string, string> = {}, hot: string[] = [], caption?: string): Stage {
  const list = inorder(root);
  const count = list.length || 1;
  const hotSet = new Set(hot);
  const nodes: VizNode[] = list.map((n, idx) => {
    const extra = marks[n.id];
    return node(n.id, String(n.value), (idx + 0.5) / count, 0.16 + depthOf(n) * 0.26, 'node', {
      tone: (n.red ? 'red' : 'black') as Tone,
      sub: extra ? `${n.red ? '红' : '黑'} · ${extra}` : (n.red ? '红' : '黑'),
    });
  });
  const edges: VizEdge[] = [];
  list.forEach((n) => {
    for (const c of [n.left, n.right]) {
      if (!c) continue;
      const alarm = hotSet.has(c.id);
      edges.push(edge(n.id, c.id, { tone: alarm ? 'active' : (c.red ? 'red' : 'black'), weight: alarm ? 3 : 1 }));
    }
  });
  return stage('tree', nodes, edges, caption);
}

function rotateLeft(root: RB | null, x: RB): RB | null {
  const y = x.right;
  if (!y) return root;
  x.right = y.left;
  if (y.left) y.left.parent = x;
  y.parent = x.parent;
  if (!x.parent) root = y;
  else if (x.parent.left === x) x.parent.left = y;
  else x.parent.right = y;
  y.left = x;
  x.parent = y;
  return root;
}

function rotateRight(root: RB | null, x: RB): RB | null {
  const y = x.left;
  if (!y) return root;
  x.left = y.right;
  if (y.right) y.right.parent = x;
  y.parent = x.parent;
  if (!x.parent) root = y;
  else if (x.parent.right === x) x.parent.right = y;
  else x.parent.left = y;
  y.right = x;
  x.parent = y;
  return root;
}

function insertAsBST(root: RB | null, z: RB): { root: RB | null; path: RB[] } {
  const path: RB[] = [];
  if (!root) return { root: z, path };
  let cur = root;
  for (;;) {
    path.push(cur);
    if (z.value < cur.value) {
      if (!cur.left) {
        cur.left = z;
        z.parent = cur;
        return { root, path };
      }
      cur = cur.left;
    } else {
      if (!cur.right) {
        cur.right = z;
        z.parent = cur;
        return { root, path };
      }
      cur = cur.right;
    }
  }
}

export const redBlackViz: Generator = ({ numbers }) => {
  seq = 0;
  const fb = new FrameBuilder();
  const vals = Array.from(new Set(numbers)).slice(0, 6);
  let root: RB | null = null;
  let rotations = 0;
  let recolors = 0;

  fb.push('tree', stage('tree', [], [], '五条规矩'), {
    lines: [1],
    vars: vars(
      ['规矩 1', '节点非红即黑', 'default'],
      ['规矩 2', '根节点是黑', 'black'],
      ['规矩 3', 'NIL 哨兵是黑', 'black'],
      ['规矩 4', '红节点的父必须黑', 'red'],
      ['规矩 5', '任一节点到各 NIL 的黑数相同', 'settled'],
    ),
    say: '红黑树不追求「绝对平衡」，只用五条规矩换一件事：最长链不超过最短链的两倍，于是树高 ≤ 2·log₂(n+1)。规矩 4 管「不能连续红」，规矩 5 管「黑节点要摊匀」。',
  });

  for (const v of vals) {
    const z = mk(v);
    const placed = insertAsBST(root, z);
    root = placed.root;
    const path = placed.path;

    const marks: Record<string, string> = {};
    path.forEach((n) => {
      marks[n.id] = '比过';
    });
    marks[z.id] = '空位在此';
    fb.push('tree', draw(root, marks, [], `${v} 先按普通 BST 找位置`), {
      lines: [2, 3],
      action: 'COMPARE',
      vars: vars(
        ['待插入', String(v), 'active'],
        ['途经', path.length ? path.map((n) => n.value).join(' → ') : '（树是空的）', 'compare'],
        ['比较次数', String(path.length), 'visited'],
      ),
      say: `红黑树首先是一棵二叉搜索树：${v} 一路「小往左、不小往右」，走到 ${path.length ? `${path[path.length - 1].value} 的${v < path[path.length - 1].value ? '左' : '右'}空位` : '根的位置'}。平衡只是找完之后的事。`,
    });

    fb.push('tree', draw(root, { [z.id]: '新节点·染红' }, [], `${v} 一律先染成红`), {
      lines: [4],
      action: 'RECOLOR',
      vars: vars(
        ['新节点', String(v), 'red'],
        ['颜色', '红', 'red'],
        ['为何不染黑', '染黑会给每条经过的路径都 +1 黑，规矩 5 全线崩', 'compare'],
      ),
      say: `新节点固定染红：染红最坏只跟父亲撞色（破规矩 4），修一处即可；染黑则会同时影响所有向下的路径，几乎必然要连环旋转。${path.length === 0 ? '这次它落在根上，根必须是黑，待会儿直接改色。' : ''}`,
    });

    let cur = z;
    let guard = 0;
    while (cur.parent && cur.parent.red && guard < 8) {
      guard += 1;
      const p = cur.parent as RB;
      const g = p.parent;
      if (!g) break;
      const pIsLeft = g.left === p;
      const u = pIsLeft ? g.right : g.left;
      const uncleRed = Boolean(u && u.red);
      const bent = pIsLeft ? cur === p.right : cur === p.left;

      fb.push('tree', draw(root, {
        [cur.id]: '我·红',
        [p.id]: '父·红 ← 违规',
        [g.id]: '爷爷',
        ...(u ? { [u.id]: uncleRed ? '叔·红' : '叔·黑' } : {}),
      }, [p.id], `父与子都是红，规矩 4 被顶破了`), {
        lines: [5, 6],
        action: 'HIGHLIGHT',
        vars: vars(
          ['违规对', `${cur.value}红 ↔ ${p.value}红`, 'red'],
          ['爷爷', `${g.value} 黑`, 'black'],
          ['叔叔', u ? `${u.value} ${u.red ? '红' : '黑'}` : 'NIL 黑', uncleRed ? 'red' : 'black'],
          ['走哪条', uncleRed ? '情况一：叔红 → 变色' : bent ? '情况二：折线 → 先掰直' : '情况三：直线 → 一次旋转', 'compare'],
        ),
        say: `修的时候永远看「爷爷 + 叔叔」这一家三口。${u ? `叔叔 ${u.value} 是${u.red ? '红' : '黑'}` : '这一侧没有叔叔，等于 NIL 黑'}，${bent ? '而且我和父亲一左一右，是个折线' : '我和父亲在同侧，是一条直线'} —— 形状决定用哪种修法。`,
      });

      if (uncleRed && u) {
        u.red = false;
        p.red = false;
        g.red = true;
        recolors += 1;
        fb.push('tree', draw(root, {
          [p.id]: '改黑',
          [u.id]: '改黑',
          [g.id]: '升红·继续往上查',
        }, [], '情况一：叔父一起变黑，爷爷变红'), {
          lines: [7],
          action: 'RECOLOR',
          vars: vars(
            ['变色', `${p.value} 红→黑，${u.value} 红→黑，${g.value} 黑→红`, 'compare'],
            ['规矩 5', '这一片的黑数没变（黑+1、红-1 抵消）', 'settled'],
            ['代价', '一次赋值，不上旋转', 'settled'],
          ),
          say: `父亲和叔叔同时变黑，爷爷变红 —— 这样 ${g.value} 往下每条路径的黑节点数完全没变，只是把「红红冲突」推给了爷爷那一层。所以循环里 cur 直接跳到爷爷，继续往上查。`,
        });
        cur = g;
        continue;
      }

      if (bent) {
        const before = p.value;
        root = pIsLeft ? rotateLeft(root, p) : rotateRight(root, p);
        rotations += 1;
        cur = p;
        fb.push('tree', draw(root, {
          [cur.id]: '被转下去了',
          ...(cur.parent ? { [cur.parent.id]: '升上来' } : {}),
        }, [], `情况二：先把「${before} 折线」掰成直线`), {
          lines: [8],
          action: 'ROTATE',
          vars: vars(
            ['旋转', pIsLeft ? '对父亲左旋' : '对父亲右旋', 'active'],
            ['目的', '把折线变成直线，好套情况三', 'compare'],
            ['累计旋转', String(rotations), 'visited'],
          ),
          say: `折线没法一次旋转解决 —— 先绕父亲转一下，让我升上来、父亲降下去，变成「同侧三连」的直线形态。注意这一步只改形状、不改颜色，中序顺序也没变，所以仍然是合法的 BST。`,
        });
      }

      const p3 = cur.parent;
      const g3 = p3?.parent;
      if (!p3 || !g3) break;
      const leftCase = g3.left === p3;
      p3.red = false;
      g3.red = true;
      root = leftCase ? rotateRight(root, g3) : rotateLeft(root, g3);
      rotations += 1;
      recolors += 1;
      fb.push('tree', draw(root, {
        [p3.id]: '新子树根·黑',
        [g3.id]: '降下去·红',
      }, [], '情况三：父亲变黑、爷爷变红，绕爷爷转'), {
        lines: [9],
        action: 'ROTATE',
        vars: vars(
          ['旋转', leftCase ? '对爷爷右旋' : '对爷爷左旋', 'active'],
          ['换色', `${p3.value} 红→黑，${g3.value} 黑→红`, 'compare'],
          ['结果', '这一片的黑数 +1 且根变黑，冲突清零', 'settled'],
        ),
        say: `${p3.value} 顶上来当这一片的根并染黑，${g3.value} 降级染红挂到下面。黑高度恰好补回 1，红红冲突消失，而且新根是黑 —— 再往上层看，黑数与旋转前完全一致，所以整棵树一次修完就收工。`,
      });
    }

    if (root && root.red) {
      root.red = false;
      fb.push('tree', draw(root, { [root.id]: '根·强制黑' }, [], '收尾：根永远涂黑'), {
        lines: [10],
        action: 'RECOLOR',
        vars: vars(['根', String(root.value), 'black'], ['原因', '根若是红，等价于多出一个红父，直接涂黑最省事', 'compare']),
        say: `规矩 2 要求根是黑色。若一路变色把红传到了根，这里直接涂黑即可 —— 根变黑只会让所有路径的黑数同时 +1，规矩 5 依然成立。`,
      });
    }

    fb.push('tree', draw(root, {}, [], `插入 ${v} 完成`), {
      lines: [11],
      action: 'HIGHLIGHT',
      vars: vars(
        ['节点数', String(inorder(root).length), 'settled'],
        ['黑高度', String(bhToNil(root)), 'black'],
        ['累计旋转 / 变色', `${rotations} / ${recolors}`, 'compare'],
      ),
      say: `${v} 安顿好了。整棵树的红节点互不相邻，每条从根到 NIL 的路径都穿过 ${bhToNil(root)} 个黑节点 —— 五条规矩全部守住。`,
    });
  }

  const list = inorder(root);
  const heights = list.map((n) => depthOf(n) + 1);
  const maxH = Math.max(0, ...heights);
  fb.push('tree', draw(root, {}, [], '最终形态：黑高度处处相等'), {
    lines: [12],
    action: 'HIGHLIGHT',
    vars: vars(
      ['节点数', String(list.length), 'settled'],
      ['树高', String(maxH), 'compare'],
      ['理论上限', `2·log₂(${list.length}+1) ≈ ${(2 * Math.log2(list.length + 1)).toFixed(2)}`, 'visited'],
      ['查找', `最多比 ${maxH} 次`, 'settled'],
    ),
    say: `数一数任意一个节点往下到 NIL 的黑节点个数，全都相等；红节点从不连续。于是最粗的路径最多是最细路径的两倍长 —— ${list.length} 个节点最多比 ${maxH} 次。Java 的 TreeMap、C++ 的 std::map、Linux 内核的调度队列，底下都是它。`,
  });
  return fb.build();
};
