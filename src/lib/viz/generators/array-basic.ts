/**
 * 线性表基础四件套：动态数组 / 栈 / 双向链表 / 循环队列
 */
import type { Frame, Generator, Tone } from '../types';
import { FrameBuilder, gridView, node, stage, vars } from '../builders';

/* ==================== 动态数组 ==================== */

export const dynamicArray: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const data = numbers.slice(0, 8);
  let cap = 4;
  let slots: (number | null)[] = [null, null, null, null];

  const draw = (tones: Record<number, Tone> = {}, caption?: string) =>
    stage(
      'array',
      gridView({
        rows: 1,
        cols: cap,
        cell: (_r, c) => ({
          text: slots[c] === null ? '·' : String(slots[c]),
          tone: tones[c] ?? (slots[c] === null ? 'dead' : 'default'),
        }),
        colLabels: Array.from({ length: cap }, (_v, c) => String(c)),
        idPrefix: 'arr',
      }),
      [],
      caption,
    );

  fb.push(
    'array',
    draw({}, '空槽用「·」表示，灰色就是还没住人'),
    {
      lines: [1],
      action: 'HIGHLIGHT',
      vars: vars(['容量', String(cap), 'pivot'], ['长度', '0', 'default']),
      say: '动态数组就像一个会自己长大的收纳盒：先只准备 4 格，装不下了再翻倍。',
    },
  );

  data.forEach((v, idx) => {
    const size = slots.filter((s) => s !== null).length;
    if (size >= cap) {
      const full: Record<number, Tone> = {};
      for (let i = 0; i < cap; i += 1) full[i] = 'compare';
      fb.push('array', draw(full, '已经塞满，装不进新元素了'), {
        lines: [3, 4],
        action: 'COMPARE',
        vars: vars(['长度', String(size), 'compare'], ['容量', String(cap), 'pivot']),
        say: `第 ${idx + 1} 个元素 ${v} 想进来，可长度 ${size} 已经等于容量 ${cap} —— 触发扩容。`,
      });

      const old = slots.slice();
      cap *= 2;
      slots = [...old, ...Array.from({ length: cap - old.length }, () => null)];
      fb.push('array', draw({}, `新盒子有 ${cap} 格，旧值原样搬过来`), {
        lines: [4, 5, 6],
        action: 'MOVE',
        vars: vars(['旧容量', String(old.length), 'swap'], ['新容量', String(cap), 'settled']),
        say: `容量翻倍到 ${cap}：开一块新内存，把旧的 ${old.length} 个值逐个复制过去，旧内存随后释放。`,
      });
    }
    const at = slots.findIndex((s) => s === null);
    slots[at] = v;
    fb.push('array', draw({ [at]: 'visited' }, `尾部第 ${at} 格入住`), {
      lines: [7],
      action: 'INSERT',
      vars: vars(['写入下标', String(at), 'visited'], ['长度', String(at + 1), 'settled'], ['容量', String(cap)]),
      say: `把 ${v} 放进下标 ${at}，长度变成 ${at + 1}。尾部追加不用挪别人，所以是 O(1)。`,
    });
  });

  fb.push('array', draw({}, '全部装好啦'), {
    lines: [8],
    action: 'HIGHLIGHT',
    vars: vars(['长度', String(slots.filter((s) => s !== null).length), 'settled'], ['容量', String(cap), 'settled']),
    say: '随机访问依然 O(1)：内存是连排的，按下标一跳就到。代价藏在偶尔的扩容里。',
  });
  return fb.build();
};

/* ==================== 栈 ==================== */

export const stackViz: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const ops = numbers.slice(0, 6);
  const items: { v: number; tone: Tone }[] = [];

  const draw = (caption?: string) => {
    const nodes = items.map((it, i) =>
      node(`s${i}`, String(it.v), 0.5, 0.84 - i * 0.15, 'bubble', { tone: it.tone, sub: i === items.length - 1 ? '栈顶' : undefined }),
    );
    nodes.push(node('bottom', '栈底', 0.5, 0.95, 'label', { tone: 'dead' }));
    nodes.push(node('topline', items.length ? `top = ${items.length - 1}` : 'top = -1', 0.82, 0.84 - (items.length - 0.4) * 0.15, 'label', { tone: 'active' }));
    return stage('list', nodes, [], caption);
  };

  fb.push('list', draw('只有一个开口，就在最上面'), {
    lines: [1],
    vars: vars(['top', '-1', 'dead']),
    say: '栈是一摞软软的泡泡，只有最上面那个能被碰到。先进后出，叫 LIFO。',
  });

  ops.forEach((v, i) => {
    items.push({ v, tone: 'visited' });
    fb.push('list', draw(`压入 ${v}`), {
      lines: [2, 3],
      action: 'INSERT',
      vars: vars(['压入', String(v), 'visited'], ['top', String(i), 'active']),
      say: `压栈：把 ${v} 放到最顶上，栈顶指针从 ${i - 1} 走到 ${i}。只是动一根指针，所以 O(1)。`,
    });
    items[items.length - 1].tone = 'default';
  });

  fb.push('list', draw('摞好了，现在只能拿最上面'), {
    lines: [4],
    action: 'HIGHLIGHT',
    vars: vars(['高度', String(items.length), 'settled'], ['栈顶', String(items[items.length - 1].v), 'pivot']),
    say: '想拿最底下的？不行，必须先把上面的全搬走。这就是「后进去的先出来」。',
  });

  for (let k = 0; k < 2; k += 1) {
    const gone = items.pop();
    if (!gone) break;
    if (items.length) items[items.length - 1].tone = 'compare';
    fb.push('list', draw(`弹出 ${gone.v}`), {
      lines: [5, 6],
      action: 'DELETE',
      vars: vars(['弹出', String(gone.v), 'swap'], ['top', String(items.length - 1), 'active']),
      say: `弹栈：${gone.v} 被拿走，栈顶退回到 ${items.length - 1}${items.length ? `，新的栈顶是 ${items[items.length - 1].v}` : '，栈空了'}。`,
    });
    if (items.length) items[items.length - 1].tone = 'default';
  }

  fb.push('list', draw(items.length ? '还剩几个在底下' : '栈已经空啦'), {
    lines: [7],
    vars: vars(['高度', String(items.length), items.length ? 'compare' : 'settled']),
    say: '括号匹配、函数调用栈、撤销操作，本质都是「记住最近的那件事」。',
  });
  return fb.build();
};

/* ==================== 双向链表 ==================== */

export const doublyList: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const vals = numbers.slice(0, 5);
  const items = vals.map((v, i) => ({ id: `L${i}`, v, tone: 'default' as Tone }));

  const draw = (caption?: string) => {
    const n = items.length + 2;
    const nodes = [
      node('head', 'head', 0.5 / n, 0.4, 'label', { tone: 'active' }),
      ...items.map((it, i) =>
        node(it.id, String(it.v), (i + 1.5) / n, 0.4, 'bubble', { tone: it.tone, sub: String(i) }),
      ),
      node('tail', 'null', (n - 0.5) / n, 0.4, 'label', { tone: 'dead' }),
    ];
    const edges = nodes.slice(0, nodes.length - 1).map((cur, i) => {
      const nxt = nodes[i + 1];
      const tone: Tone = cur.tone === 'default' ? (nxt.tone === 'default' ? 'default' : nxt.tone) : cur.tone;
      return { id: `${cur.id}->${nxt.id}`, from: cur.id, to: nxt.id, tone, dashed: false, weight: 2 };
    });
    return stage('list', nodes, edges, caption);
  };

  fb.push('list', draw('每颗泡泡左右各牵一根线'), {
    lines: [1],
    vars: vars(['长度', String(items.length), 'settled']),
    say: '双向链表的每个节点都揣着两个地址：前一个是谁、后一个是谁。所以能来回走。',
  });

  const tailVal = vals[vals.length - 1] + 100;
  items.push({ id: 'NEW1', v: tailVal, tone: 'visited' });
  fb.push('list', draw('尾部接一颗新泡泡'), {
    lines: [2, 3],
    action: 'INSERT',
    vars: vars(['新值', String(tailVal), 'visited'], ['长度', String(items.length), 'settled']),
    say: `表尾追加：先把新节点的 prev 指向旧尾巴、next 指向 null，再让旧尾巴的 next 指过来。改 4 根线，不用搬任何人。`,
  });
  items[items.length - 1].tone = 'default';

  const mid = Math.floor(items.length / 2);
  items.splice(mid, 0, { id: 'NEW2', v: vals[0] + 50, tone: 'compare' });
  fb.push('list', draw(`在第 ${mid} 位插进去一颗`), {
    lines: [4, 5, 6],
    action: 'INSERT',
    vars: vars(['插入位置', String(mid), 'compare'], ['新值', String(vals[0] + 50), 'visited']),
    say: `中间插入：先让 ${vals[0] + 50} 牵住左右两位邻居，再把左邻居的 next 和右邻居的 prev 改道。指针一改，节点就到位了。`,
  });
  items[mid].tone = 'default';

  const rmIdx = mid + 1;
  const removed = items[rmIdx];
  items[rmIdx] = { id: removed.id, v: removed.v, tone: 'swap' };
  fb.push('list', draw(`准备摘掉第 ${rmIdx} 位`), {
    lines: [7, 8],
    action: 'COMPARE',
    vars: vars(['待删除', String(removed.v), 'swap'], ['位置', String(rmIdx), 'swap']),
    say: `删除前先找到它。链表没有下标直达，只能从头顺着线一个个问过去，这一步是 O(n)。`,
  });
  items.splice(rmIdx, 1);
  fb.push('list', draw(`${removed.v} 已经被摘走`), {
    lines: [9, 10],
    action: 'DELETE',
    vars: vars(['长度', String(items.length), 'settled']),
    say: '把它的左右邻居直接牵上手，被摘走的节点没人牵了，就可以放心释放。',
  });

  fb.push('list', draw('还是整整齐齐一串'), {
    lines: [11],
    vars: vars(['长度', String(items.length), 'settled']),
    say: '代价是：想读第 k 个只能顺线走过去；好处是插入删除永远不搬家。',
  });
  return fb.build();
};

/* ==================== 循环队列 ==================== */

export const circularQueue: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const cap = 8;
  const data = numbers.slice(0, 6);
  const slots: (number | null)[] = Array.from({ length: cap }, () => null);
  let front = 0;
  let rear = 0;

  const draw = (tones: Record<number, Tone> = {}, caption?: string) => {
    const nodes = gridView({
      rows: 1,
      cols: cap,
      cell: (_r, c) => ({
        text: slots[c] === null ? '·' : String(slots[c]),
        tone: tones[c] ?? (slots[c] === null ? 'dead' : 'default'),
      }),
      colLabels: Array.from({ length: cap }, (_v, c) => String(c)),
      idPrefix: 'q',
    });
    nodes.push(node('f', `front=${front}`, (front + 0.5) / cap, 0.86, 'label', { tone: 'visited' }));
    nodes.push(node('r', `rear=${rear}`, (rear + 0.5) / cap, 0.14, 'label', { tone: 'active' }));
    return stage('array', nodes, [], caption);
  };

  fb.push('array', draw({}, '8 个格子排成一条，其实首尾相连'), {
    lines: [1],
    vars: vars(['front', '0', 'visited'], ['rear', '0', 'active'], ['容量', String(cap)]),
    say: '普通队列会「假溢出」：后面满了，前面其实还空着。循环队列把数组当成一个圈，指针走到底就绕回开头。',
  });

  const pushVals = data.slice(0, 5);
  pushVals.forEach((v, i) => {
    slots[rear] = v;
    const at = rear;
    rear = (rear + 1) % cap;
    fb.push('array', draw({ [at]: 'visited' }, `队尾 ${at} 入队 ${v}`), {
      lines: [2, 3],
      action: 'INSERT',
      vars: vars(['入队', String(v), 'visited'], ['下标', String(at), 'visited'], ['rear', String(rear), 'active']),
      say: `${v} 站在下标 ${at}，rear 走到 ${rear}。${at === cap - 1 ? '注意它从最后一格绕回了第 0 格 —— 取模的妙处。' : '入队只动一个指针，O(1)。'}`,
    });
  });

  const pops = 2;
  for (let i = 0; i < pops; i += 1) {
    const v = slots[front];
    slots[front] = null;
    const at = front;
    front = (front + 1) % cap;
    fb.push('array', draw({ [at]: 'swap' }, `队头 ${at} 出队`), {
      lines: [4, 5],
      action: 'DELETE',
      vars: vars(['出队', String(v ?? '?'), 'swap'], ['front', String(front), 'visited']),
      say: `${v} 从队头离开，front 前进到 ${front}。前面腾出的格子还能再被用，这就是「循环」。`,
    });
  }

  const last = data[data.length - 1];
  if (last !== undefined) {
    slots[rear] = last;
    const at = rear;
    rear = (rear + 1) % cap;
    fb.push('array', draw({ [at]: 'visited' }, '新元素填进了先前空出来的格子'), {
      lines: [3],
      action: 'INSERT',
      vars: vars(['入队', String(last), 'visited'], ['rear', String(rear), 'active']),
      say: `看，${last} 落在了靠后但曾经出队过的格子。数组被反复利用，一点不浪费。`,
    });
  }

  fb.push('array', draw({}, '判满口诀：(rear+1) % 容量 == front'), {
    lines: [6, 7],
    action: 'COMPARE',
    vars: vars(['front', String(front), 'visited'], ['rear', String(rear), 'active'], ['元素数', String((rear - front + cap) % cap), 'settled']),
    say: '队满和队空都长得像 front == rear，所以故意留一格不用：(rear+1)%cap == front 就是满。',
  });
  return fb.build();
};
