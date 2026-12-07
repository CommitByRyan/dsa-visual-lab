/**
 * 归并排序（分治 + 双路合并）与 哈希表（拉链法解决冲突）
 */
import type { Generator, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, barRow, edge, maxOf, node, stage, vars } from '../builders';

/* ==================== 归并排序 ==================== */

export const mergeSortViz: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const arr = numbers.slice(0, 8);
  const max = maxOf(arr);
  let compares = 0;
  let writes = 0;

  const draw = (tones: Record<number, Tone>, marks: { i?: number; j?: number; k?: number }, caption?: string) => {
    const nodes: VizNode[] = barRow(arr, tones, { max, y: 0.56 });
    if (marks.i !== undefined) nodes.push(node('ib', `左${marks.i}`, (marks.i + 0.5) / arr.length, 0.16, 'label', { tone: 'visited' }));
    if (marks.j !== undefined) nodes.push(node('jb', `右${marks.j}`, (marks.j + 0.5) / arr.length, 0.16, 'label', { tone: 'pivot' }));
    if (marks.k !== undefined) nodes.push(node('kb', `写入${marks.k}`, (marks.k + 0.5) / arr.length, 0.9, 'label', { tone: 'active' }));
    return stage('array', nodes, [], caption);
  };

  const toneRange = (lo: number, hi: number, extra: Record<number, Tone> = {}) => {
    const t: Record<number, Tone> = {};
    for (let i = 0; i < arr.length; i += 1) t[i] = 'dead';
    for (let i = lo; i <= hi; i += 1) t[i] = 'compare';
    return { ...t, ...extra };
  };

  fb.push('array', draw({}, {}, '先把问题劈成两半'), {
    lines: [1],
    action: 'HIGHLIGHT',
    vars: vars(['区间', `0..${arr.length - 1}`, 'compare'], ['数据', arr.join(' '), 'default']),
    say: `归并排序的思路：${arr.join(' ')} —— 我不直接排一整堆，我先把它劈成两半，各自排好，再把两条已排好的队伍合成一条。合并两条有序序列极其简单，这才是它能稳定 n log n 的根因。`,
  });

  const merge = (lo: number, mid: number, hi: number) => {
    const left = arr.slice(lo, mid + 1);
    const right = arr.slice(mid + 1, hi + 1);
    fb.push('array', draw(toneRange(lo, hi), {}, `[${lo}..${mid}] 与 [${mid + 1}..${hi}] 各自已有序`), {
      lines: [2, 3],
      action: 'HIGHLIGHT',
      vars: vars(['左半', left.join(' '), 'visited'], ['右半', right.join(' '), 'pivot'], ['合并区间', `${lo}..${hi}`, 'compare']),
      say: `递归回来了：左半 ${left.join(' ')}、右半 ${right.join(' ')} 都已经是排好的。现在只做一件事 —— 两条队伍头对头比，小的先出列。`,
    });

    let i = 0;
    let j = 0;
    let k = lo;
    let guard = 0;
    while ((i < left.length || j < right.length) && guard < 20) {
      guard += 1;
      const lv = i < left.length ? left[i] : Infinity;
      const rv = j < right.length ? right[j] : Infinity;
      const extra: Record<number, Tone> = {};
      if (i < left.length) extra[lo + i] = 'visited';
      if (j < right.length) extra[mid + 1 + j] = 'pivot';
      fb.push('array', draw(toneRange(lo, hi, extra), { i: lo + i, j: mid + 1 + j, k }, `比 ${lv === Infinity ? '（左空）' : lv} 与 ${rv === Infinity ? '（右空）' : rv}`), {
        lines: [4, 5],
        action: 'COMPARE',
        vars: vars(['左队头', lv === Infinity ? '空' : String(lv), 'visited'], ['右队头', rv === Infinity ? '空' : String(rv), 'pivot'], ['写入位置', String(k), 'active'], ['累计比较', String(compares), 'compare']),
        say:
          i >= left.length
            ? `左边走完了，右边剩下的 ${right.slice(j).join(' ')} 直接按顺序接上即可。`
            : j >= right.length
              ? `右边走完了，左边剩下的 ${left.slice(i).join(' ')} 直接接上。`
              : `两个队头比一次：${lv} 和 ${rv}，${lv <= rv ? `${lv} 更小（相等时先取左边 —— 这一步让归并排序是「稳定」的）` : `${rv} 更小`}。`,
      });
      if (i >= left.length) {
        arr[k] = right[j];
        j += 1;
      } else if (j >= right.length || lv <= rv) {
        arr[k] = left[i];
        i += 1;
        compares += 1;
      } else {
        arr[k] = right[j];
        j += 1;
        compares += 1;
      }
      writes += 1;
      const after: Record<number, Tone> = {};
      after[k] = 'settled';
      for (let x = lo; x < k; x += 1) after[x] = 'settled';
      fb.push('array', draw(toneRange(lo, hi, after), { k }, `写入 ${arr[k]} 到下标 ${k}`), {
        lines: [6],
        action: 'SWAP',
        vars: vars(['写入', `${arr[k]} → a[${k}]`, 'settled'], ['累计写入', String(writes), 'compare'], ['临时数组', 'O(n) 额外空间', 'swap']),
        say: `${arr[k]} 落到下标 ${k}。注意归并的写入要走一块和原数组等大的临时缓冲区，这就是它「稳定但费空间」的来源。`,
      });
      k += 1;
    }
  };

  const split = (lo: number, hi: number, depth: number) => {
    if (lo >= hi) return;
    const mid = Math.floor((lo + hi) / 2);
    const t = toneRange(lo, hi);
    for (let x = lo; x <= mid; x += 1) t[x] = 'visited';
    for (let x = mid + 1; x <= hi; x += 1) t[x] = 'pivot';
    fb.push('array', draw(t, {}, `劈开 [${lo}..${hi}] → [${lo}..${mid}] + [${mid + 1}..${hi}]`), {
      lines: [7],
      action: 'HIGHLIGHT',
      vars: vars(['区间', `${lo}..${hi}`, 'compare'], ['中点', String(mid), 'visited'], ['递归深度', String(depth + 1), 'pivot']),
      say: `取中点 ${mid}，把 ${hi - lo + 1} 个元素分成两堆。每分一次规模减半，一共分 log n 层 —— 归并的 n log n 里那个 log n 就是层数。`,
    });
    if (depth < 2) {
      split(lo, mid, depth + 1);
      split(mid + 1, hi, depth + 1);
    }
    merge(lo, mid, hi);
  };

  split(0, arr.length - 1, 0);

  const done: Record<number, Tone> = {};
  arr.forEach((_v, i) => { done[i] = 'settled'; });
  fb.push('array', draw(done, {}, '全部有序'), {
    lines: [8],
    action: 'HIGHLIGHT',
    vars: vars(['结果', arr.join(' '), 'settled'], ['比较', String(compares), 'compare'], ['写入', String(writes), 'swap'], ['复杂度', '稳定 O(n log n)', 'settled']),
    say: `最终 ${arr.join(' ')}。不管数据原本多乱，它都是 n log n —— 最坏情况不会退化，这是它比快排可靠的地方；代价是 O(n) 的临时空间，以及相等元素跨区间搬运带来的缓存不友好。`,
  });

  fb.push('array', draw(done, {}, '归并的另一个身份：外部排序'), {
    lines: [8],
    action: 'HIGHLIGHT',
    vars: vars(['内存放不下', '分块排好再两两归并', 'visited'], ['链表排序', '归并是最优解（不需随机访问）', 'settled'], ['逆序对计数', '合并时顺手统计', 'compare']),
    say: '归并的「两条有序序列合成一条」这个动作可以脱离内存限制：文件分块排序后外部归并、链表排序（Java 的 Collections.sort 早期版本）、求逆序对个数，都是它的变体。',
  });
  return fb.build();
};

/* ==================== 哈希表（拉链法） ==================== */

export const hashTableViz: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const cap = 7;
  const vals = Array.from(new Set(numbers)).slice(0, 6);
  const buckets: { id: string; k: number }[][] = Array.from({ length: cap }, () => []);
  let seq = 0;
  let collisions = 0;

  const draw = (highlight: Record<string, Tone> = {}, caption?: string) => {
    const nodes: VizNode[] = [];
    const edges: VizEdge[] = [];
    for (let b = 0; b < cap; b += 1) {
      nodes.push(node(`b${b}`, `${b}`, 0.08, 0.1 + b * 0.12, 'label', { tone: highlight[`b${b}`] ?? 'default' }));
      const chain = buckets[b];
      for (let d = 0; d < 3; d += 1) {
        const it = chain[d];
        const id = it ? it.id : `e${b}${d}`;
        nodes.push(
          node(id, it ? String(it.k) : '∅', 0.3 + d * 0.24, 0.1 + b * 0.12, 'bubble', {
            tone: it ? (highlight[it.id] ?? 'settled') : 'dead',
            sub: it && d === chain.length - 1 && chain.length > 1 ? '链尾' : undefined,
          }),
        );
      }
      for (let d = 0; d < chain.length - 1; d += 1) {
        edges.push(edge(chain[d].id, chain[d + 1].id, { tone: 'default', weight: 1 }));
      }
      if (chain.length) edges.push(edge(`b${b}`, chain[0].id, { tone: highlight[`b${b}`] === 'active' ? 'active' : 'default', weight: 1 }));
    }
    return stage('table', nodes, edges, caption);
  };

  fb.push('table', draw({}, '7 个桶，每个桶挂一条链表'), {
    lines: [1],
    action: 'HIGHLIGHT',
    vars: vars(['桶数', String(cap), 'pivot'], ['哈希函数', 'h(k) = k % 7', 'visited'], ['元素', '0', 'dead']),
    say: `哈希表的本体就是一个桶数组。${vals.join(' ')} 要住进来，谁住哪个桶由 h(k) = k % ${cap} 说了算 —— 一次取模就把「找位置」从 O(n) 变成 O(1)。`,
  });

  vals.forEach((k) => {
    const b = ((k % cap) + cap) % cap;
    const occupied = buckets[b].length > 0;
    fb.push('table', draw({ [`b${b}`]: 'active' }, `${k} % ${cap} = ${b} → 第 ${b} 号桶`), {
      lines: [2, 3],
      action: 'COMPARE',
      vars: vars(['key', String(k), 'active'], ['h(k)', String(b), 'pivot'], ['桶内现状', occupied ? `已有 ${buckets[b].map((x) => x.k).join('→')}` : '空的', occupied ? 'swap' : 'settled']),
      say: occupied
        ? `不巧，${b} 号桶里已经住着 ${buckets[b].map((x) => x.k).join('、')} —— 这叫**冲突（collision）**。取模本来就会把不同数字撞到同余类里，冲突不是 bug，是必然，所以必须准备好应对策略。`
        : `${k} 落到 ${b} 号桶，桶是空的，直接放：一次哈希、一次写入，没有比较。`,
    });

    const nodeRef = { id: `h${(seq += 1)}`, k };
    if (occupied) {
      collisions += 1;
      const marks: Record<string, Tone> = { [`b${b}`]: 'active' };
      buckets[b].forEach((x) => { marks[x.id] = 'compare'; });
      fb.push('table', draw(marks, `拉链法：顺着链表比过去`), {
        lines: [4, 5],
        action: 'VISIT',
        vars: vars(['要比较', buckets[b].map((x) => x.k).join(' → '), 'compare'], ['比较次数', String(buckets[b].length), 'swap'], ['累计冲突', String(collisions), 'swap']),
        say: `冲突了就挂成链表：从桶头往下逐个比 key。${buckets[b].map((x) => x.k).join('、')} 都不是 ${k}，说明它确实是新面孔。链表长度就是这次查找的成本。`,
      });
    }
    buckets[b].push(nodeRef);
    fb.push('table', draw({ [nodeRef.id]: 'visited', [`b${b}`]: 'active' }, `${k} 挂到第 ${b} 号桶`), {
      lines: [6],
      action: 'INSERT',
      vars: vars(['插入', String(k), 'visited'], ['桶内长度', String(buckets[b].length), buckets[b].length > 1 ? 'swap' : 'settled'], ['元素数', String(buckets.flat().length), 'settled']),
      say: `${k} 挂上第 ${b} 号桶，这条链现在有 ${buckets[b].length} 节。装填因子 α = ${buckets.flat().length}/${cap} ≈ ${(buckets.flat().length / cap).toFixed(2)}。`,
    });
  });

  const probe = vals[vals.length - 1];
  const pb = ((probe % cap) + cap) % cap;
  const marks: Record<string, Tone> = { [`b${pb}`]: 'active' };
  buckets[pb].forEach((x, idx) => { marks[x.id] = idx === buckets[pb].length - 1 ? 'settled' : 'compare'; });
  fb.push('table', draw(marks, `查 ${probe}：一次哈希 + ${buckets[pb].length} 次比较`), {
    lines: [7],
    action: 'COMPARE',
    vars: vars(['查找', String(probe), 'active'], ['落点', `h(${probe}) = ${pb}`, 'pivot'], ['链上走', `${buckets[pb].length} 步`, 'compare']),
    say: `查 ${probe}：先算 h(${probe}) = ${pb} 直达这个桶，再沿链表走 ${buckets[pb].length} 步命中。全程没有碰过其他 ${cap - 1} 个桶 —— 这就是哈希表「不按顺序、直接定位」的威力。`,
  });

  const flat = buckets.flat().length;
  const longest = Math.max(0, ...buckets.map((b) => b.length));
  fb.push('table', draw({}, '平均 O(1)，最坏 O(n)'), {
    lines: [8],
    action: 'HIGHLIGHT',
    vars: vars(
      ['元素', String(flat), 'settled'],
      ['最长链', String(longest), longest > 2 ? 'swap' : 'visited'],
      ['装填因子 α', (flat / cap).toFixed(2), 'compare'],
      ['冲突', String(collisions), 'swap'],
    ),
    say: `共 ${flat} 个元素、最长链 ${longest}、装填因子 α ≈ ${(flat / cap).toFixed(2)}。α 越接近 1，链越长、性能越差，所以真实实现会在 α 超过 0.7~0.75 时**扩容**（桶数翻倍、所有元素重新哈希，叫 rehash）。Python 的 dict、Java 的 HashMap（链表长度 ≥8 且容量 ≥64 时转红黑树）、C++ 的 unordered_map，骨架全是这套。`,
  });
  return fb.build();
};
