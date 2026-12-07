/**
 * 搜索与排序：二分搜索 / 跳表 / 冒泡 / 插入 / 快速
 */
import type { Frame, Generator, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, barRow, edge, maxOf, node, stage, vars } from '../builders';

/* ==================== 二分搜索 ==================== */

export const binarySearch: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const arr = [...numbers].sort((a, b) => a - b).slice(0, 9);
  const max = maxOf(arr);
  const target = arr[Math.floor(arr.length / 2)] ?? arr[0];

  const draw = (tones: Record<number, Tone>, active: number[], caption?: string) => {
    const nodes: VizNode[] = barRow(arr, tones, { max, y: 0.56 });
    const [l, r] = active;
    if (l !== undefined) nodes.push(node('lb', `L=${l}`, (l + 0.5) / arr.length, 0.9, 'label', { tone: 'visited' }));
    if (r !== undefined) nodes.push(node('rb', `R=${r}`, (r + 0.5) / arr.length, 0.9, 'label', { tone: 'pivot' }));
    if (active.length > 2) {
      const m = active[2];
      nodes.push(node('mb', `M=${m}`, (m + 0.5) / arr.length, 0.16, 'label', { tone: 'active' }));
    }
    return stage('array', nodes, [], caption);
  };

  let lo = 0;
  let hi = arr.length - 1;
  fb.push('array', draw({}, [lo, hi], '整段区间都可能藏着答案'), {
    lines: [1],
    vars: vars(['目标', String(target), 'active'], ['L', '0', 'visited'], [`R`, String(hi), 'pivot']),
    say: `前提：数组必须有序。在 ${arr.join(' ')} 里找 ${target}，先把左右边界架起来。`,
  });

  let found = -1;
  let guard = 0;
  while (lo <= hi && guard < 6) {
    guard += 1;
    const mid = Math.floor((lo + hi) / 2);
    const tones: Record<number, Tone> = {};
    for (let i = lo; i <= hi; i += 1) tones[i] = 'compare';
    tones[mid] = 'active';
    fb.push('array', draw(tones, [lo, hi, mid], `中点 M=${mid}`), {
      lines: [2, 3],
      action: 'COMPARE',
      vars: vars(['L', String(lo), 'visited'], ['R', String(hi), 'pivot'], ['M', String(mid), 'active'], ['a[M]', String(arr[mid]), 'active']),
      say: `取中点 M = ⌊(${lo}+${hi})/2⌋ = ${mid}，它的值是 ${arr[mid]}。跟目标 ${target} 比一比。`,
    });

    if (arr[mid] === target) {
      const hit: Record<number, Tone> = { [mid]: 'settled' };
      fb.push('array', draw(hit, [mid, mid, mid], '命中！'), {
        lines: [4],
        action: 'VISIT',
        vars: vars(['返回下标', String(mid), 'settled'], ['比较次数', String(guard), 'compare']),
        say: `a[${mid}] 正好等于 ${target}，返回 ${mid}。每比一次就砍掉一半，所以只要 log n 次。`,
      });
      found = mid;
      break;
    }
    if (arr[mid] < target) {
      lo = mid + 1;
      const tones2: Record<number, Tone> = {};
      for (let i = lo; i <= hi; i += 1) tones2[i] = 'compare';
      tones2[mid] = 'dead';
      fb.push('array', draw(tones2, [lo, hi], '左半边整段丢掉'), {
        lines: [5],
        action: 'MOVE',
        vars: vars(['L', String(lo), 'visited'], ['R', String(hi), 'pivot'], ['剩余区间', `${hi - lo + 1} 个`, 'swap']),
        say: `${arr[mid]} 比 ${target} 小，说明答案在右边。L 跳到 ${mid}+1 = ${lo}，左边 ${mid} 个元素一次全部排除。`,
      });
    } else {
      hi = mid - 1;
      const tones2: Record<number, Tone> = {};
      for (let i = lo; i <= hi; i += 1) tones2[i] = 'compare';
      tones2[mid] = 'dead';
      fb.push('array', draw(tones2, [lo, hi], '右半边整段丢掉'), {
        lines: [6],
        action: 'MOVE',
        vars: vars(['L', String(lo), 'visited'], ['R', String(hi), 'pivot'], ['剩余区间', `${Math.max(0, hi - lo + 1)} 个`, 'swap']),
        say: `${arr[mid]} 比 ${target} 大，答案只可能在左边。R 退到 ${mid}-1 = ${hi}。`,
      });
    }
  }

  if (found === -1) {
    fb.push('array', draw({}, [lo, hi], `区间空了，没有 ${target}`), {
      lines: [7],
      action: 'HIGHLIGHT',
      vars: vars(['L', String(lo), 'dead'], ['R', String(hi), 'dead'], ['结果', '-1', 'swap']),
      say: 'L 越过了 R，说明区间里一个都不剩 —— 目标不存在，返回 -1。',
    });
  }
  fb.push('array', draw({ [found >= 0 ? found : 0]: 'settled' }, [0, arr.length - 1], '时间 O(log n)'), {
    lines: [8],
    vars: vars(['n', String(arr.length)], ['比较次数', String(guard), 'settled'], ['log₂n', Math.ceil(Math.log2(arr.length || 1)) + '', 'settled']),
    say: `只有 ${arr.length} 个数，最多也才比 ${Math.ceil(Math.log2(arr.length || 1))} 次。数组大了差距才惊人：一百万个元素约 20 次。`,
  });
  return fb.build();
};

/* ==================== 跳表 ==================== */

export const skipList: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const vals = [...numbers].sort((a, b) => a - b).slice(0, 6);
  const target = vals[vals.length - 1] ?? vals[0];
  const n = vals.length + 1;
  const levels = [0, 1, 2];
  const levelY = [0.62, 0.4, 0.18];

  const draw = (marks: Record<string, Tone>, path: string[] = [], caption?: string) => {
    const nodes: VizNode[] = [];
    const edges: VizEdge[] = [];
    levels.forEach((lv, li) => {
      nodes.push(node(`h${lv}`, 'head', 0.5 / n, levelY[li], 'label', { tone: marks[`h${lv}`] ?? 'active' }));
      vals.forEach((v, ci) => {
        nodes.push(node(`n${lv}${ci}`, String(v), (ci + 1.5) / n, levelY[li], 'bubble', { tone: marks[`n${lv}${ci}`] ?? (li === 0 ? 'default' : 'dead') }));
      });
      nodes.push(node(`t${lv}`, 'null', (n - 0.5) / n, levelY[li], 'label', { tone: 'dead' }));
      for (let i = 0; i < n; i += 1) {
        const from = i === 0 ? `h${lv}` : i === vals.length ? `t${lv}` : `n${lv}${i - 1}`;
        const to = i + 1 === 0 ? `h${lv}` : i + 1 === vals.length ? `t${lv}` : `n${lv}${i}`;
        if (i < n - 1) edges.push(edge(from, to, { tone: marks[from] === 'compare' ? 'compare' : 'default', weight: 1 }));
      }
    });
    vals.forEach((_v, ci) => {
      for (let li = 0; li < levels.length - 1; li += 1) {
        edges.push(edge(`n${li}${ci}`, `n${li + 1}${ci}`, { tone: 'default', weight: 1, dashed: true }));
      }
    });
    path.forEach((id, idx) => {
      const next = path[idx + 1];
      if (next) edges.push(edge(id, next, { tone: 'active', weight: 3 }));
    });
    return stage('list', nodes, edges, caption);
  };

  fb.push('list', draw({}, [], '上面几层是快速通道'), {
    lines: [1],
    vars: vars(['目标', String(target), 'active'], ['层数', '3', 'settled']),
    say: '跳表 = 有序链表 + 多层高速路。上层稀疏、下层密集，每个节点被「提拔」到哪层是随机决定的。',
  });

  let path: string[] = ['h2'];
  const marks: Record<string, Tone> = { h2: 'compare' };
  fb.push('list', draw(marks, path, '从最上层的 head 出发'), {
    lines: [2],
    action: 'VISIT',
    vars: vars(['当前层', 'L2', 'active'], ['目标', String(target)]),
    say: '查找从最高层的头结点开始，能跳多远就跳多远。',
  });

  for (let li = 2; li >= 0; li -= 1) {
    let ci = -1;
    for (;;) {
      const nextVal = vals[ci + 1];
      if (nextVal === undefined || nextVal >= target) break;
      ci += 1;
      const id = `n${li}${ci}`;
      marks[id] = 'compare';
      path = [...path.filter((p) => !p.startsWith('skip')), id];
      fb.push('list', draw(marks, path, `第 ${li} 层向右跳到 ${vals[ci]}`), {
        lines: [3, 4],
        action: 'MOVE',
        vars: vars(['当前层', `L${li}`, 'active'], ['当前值', String(vals[ci]), 'compare'], ['目标', String(target)]),
        say: `右边的 ${vals[ci]} 还是比 ${target} 小，那就顺着这条线跳过去，省掉逐个遍历。`,
      });
    }
    const landId = ci === -1 ? `h${li}` : `n${li}${ci}`;
    if (li > 0) {
      marks[landId] = 'visited';
      path = [...path, `n${li - 1}${ci}`];
      fb.push('list', draw(marks, path, `这一层跳不动了，往下掉一层`), {
        lines: [5],
        action: 'MOVE',
        vars: vars(['下降', `L${li} → L${li - 1}`, 'visited'], ['当前值', ci === -1 ? 'head' : String(vals[ci])]),
        say: `再往右就超过 ${target} 了，说明答案就在附近。垂直掉到下一层，继续小步找。`,
      });
    }
  }

  const hitIdx = vals.indexOf(target);
  const finalMarks: Record<string, Tone> = { ...marks, [`n0${hitIdx}`]: 'settled' };
  fb.push('list', draw(finalMarks, [...path, `n0${hitIdx}`], `在最底层找到 ${target}`), {
    lines: [6],
    action: 'VISIT',
    vars: vars(['命中下标', String(hitIdx), 'settled'], ['跳跃次数', String(path.length), 'compare']),
    say: `最后一定落到第 0 层的 ${target} 上。平均只走了 √n 步左右，实现却比平衡树简单得多。`,
  });
  return fb.build();
};

/* ==================== 冒泡排序 ==================== */

export const bubbleSort: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const arr = numbers.slice(0, 7);
  const max = maxOf(arr);
  const settled = new Set<number>();

  const draw = (tones: Record<number, Tone>, caption?: string) =>
    stage('array', barRow(arr, tones, { max, y: 0.56 }), [], caption);

  fb.push('array', draw({}, '相邻两个比一比，大的往后挪'), {
    lines: [1],
    vars: vars(['长度', String(arr.length)], ['已就位', '0', 'dead']),
    say: `原始数据：${arr.join(' ')}。冒泡的思想很朴素：反复扫描，每次让相邻的两个「不服气」的元素交换位置。`,
  });

  let swaps = 0;
  for (let pass = 0; pass < arr.length - 1; pass += 1) {
    let swappedThisPass = false;
    for (let j = 0; j < arr.length - 1 - pass; j += 1) {
      const tones: Record<number, Tone> = { [j]: 'compare', [j + 1]: 'compare' };
      settled.forEach((s) => { tones[s] = 'settled'; });
      fb.push('array', draw(tones, `第 ${pass + 1} 轮：比较 a[${j}] 与 a[${j + 1}]`), {
        lines: [2, 3],
        action: 'COMPARE',
        vars: vars(['j', String(j), 'compare'], ['a[j]', String(arr[j]), 'compare'], ['a[j+1]', String(arr[j + 1]), 'pivot']),
        say: `${arr[j]} 和 ${arr[j + 1]} 挨着，先看看谁大。`,
      });
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swappedThisPass = true;
        swaps += 1;
        const t2: Record<number, Tone> = { [j]: 'swap', [j + 1]: 'swap' };
        settled.forEach((s) => { t2[s] = 'settled'; });
        fb.push('array', draw(t2, '前面更大，交换它俩'), {
          lines: [4],
          action: 'SWAP',
          vars: vars(['交换', `${j} ↔ ${j + 1}`, 'swap'], ['累计交换', String(swaps), 'compare']),
          say: `${arr[j + 1]} 比 ${arr[j]} 大，让它冒到右边去。一轮结束，本轮最大的那个一定沉到最右。`,
        });
      }
    }
    settled.add(arr.length - 1 - pass);
    const t3: Record<number, Tone> = {};
    settled.forEach((s) => { t3[s] = 'settled'; });
    fb.push('array', draw(t3, `第 ${pass + 1} 轮结束，末尾又锁定一个`), {
      lines: [5],
      action: 'HIGHLIGHT',
      vars: vars(['已就位', String(settled.size), 'settled'], ['本轮交换', swappedThisPass ? '有' : '没有', swappedThisPass ? 'compare' : 'settled']),
      say: swappedThisPass
        ? `位置 ${arr.length - 1 - pass} 上的 ${arr[arr.length - 1 - pass]} 已经是最剩下的最大值，不用再动了。`
        : '这一轮一次都没交换 —— 说明已经有序，可以提前收工，这是冒泡的小优化。',
    });
    if (!swappedThisPass) break;
  }

  const all: Record<number, Tone> = {};
  arr.forEach((_v, i) => { all[i] = 'settled'; });
  fb.push('array', draw(all, '排好啦'), {
    lines: [6],
    action: 'HIGHLIGHT',
    vars: vars(['结果', arr.join(','), 'settled'], ['总交换', String(swaps), 'compare']),
    say: `最终 ${arr.join(' ')}。冒泡最坏要比 n² / 2 次，教学好看，实战慢，面试常考「稳定 + 原地」。`,
  });
  return fb.build();
};

/* ==================== 插入排序 ==================== */

export const insertionSort: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const arr = numbers.slice(0, 7);
  const max = maxOf(arr);

  const draw = (tones: Record<number, Tone>, caption?: string) =>
    stage('array', barRow(arr, tones, { max, y: 0.56 }), [], caption);

  fb.push('array', draw({ 0: 'visited' }, '左手边是已排好的小区'), {
    lines: [1],
    vars: vars(['有序区', '1 个', 'visited'], ['未排序', String(arr.length - 1), 'compare']),
    say: `像抓扑克牌：手里已经理好 ${arr[0]}，剩下的从桌上依次摸一张插进去。`,
  });

  for (let i = 1; i < arr.length; i += 1) {
    const key = arr[i];
    const tones: Record<number, Tone> = { [i]: 'active' };
    for (let k = 0; k < i; k += 1) tones[k] = 'visited';
    fb.push('array', draw(tones, `摸到第 ${i} 张：${key}`), {
      lines: [2, 3],
      action: 'HIGHLIGHT',
      vars: vars(['key', String(key), 'active'], ['插入位置', '待定', 'compare']),
      say: `把 ${key} 攥在手里，从有序区最右边开始往回看，找它该站的位置。`,
    });

    let j = i - 1;
    while (j >= 0 && arr[j] > key) {
      arr[j + 1] = arr[j];
      const t2: Record<number, Tone> = { [j]: 'swap', [j + 1]: 'swap' };
      for (let k = 0; k < j; k += 1) t2[k] = 'visited';
      fb.push('array', draw(t2, `${arr[j]} 太大，往后挪一格`), {
        lines: [4, 5],
        action: 'MOVE',
        vars: vars(['key', String(key), 'active'], ['j', String(j), 'swap'], ['后移', String(arr[j]), 'swap']),
        say: `${arr[j]} 比 ${key} 大，它没有资格挡在前面 —— 整体右移一格，给 ${key} 腾位置。`,
      });
      j -= 1;
    }
    arr[j + 1] = key;
    const t3: Record<number, Tone> = { [j + 1]: 'settled' };
    for (let k = 0; k <= i; k += 1) if (k !== j + 1) t3[k] = 'visited';
    fb.push('array', draw(t3, `${key} 插进下标 ${j + 1}`), {
      lines: [6],
      action: 'INSERT',
      vars: vars(['插入下标', String(j + 1), 'settled'], ['有序区', `${i + 1} 个`, 'visited']),
      say: `遇到不比它大的（或走到头了），${key} 就落在 ${j + 1}。现在左边 ${i + 1} 个是排好的。`,
    });
  }

  const done: Record<number, Tone> = {};
  arr.forEach((_v, i) => { done[i] = 'settled'; });
  fb.push('array', draw(done, '全部就位'), {
    lines: [7],
    vars: vars(['结果', arr.join(','), 'settled']),
    say: '数据本来就接近有序时，几乎每张牌都不用往后找，直接退化成 O(n)；反过来说最坏是 O(n²)。',
  });
  return fb.build();
};

/* ==================== 快速排序 ==================== */

export const quickSort: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const arr = numbers.slice(0, 8);
  const max = maxOf(arr);

  const draw = (tones: Record<number, Tone>, marks: { i?: number; j?: number; p?: number }, caption?: string) => {
    const nodes = barRow(arr, tones, { max, y: 0.56 });
    if (marks.p !== undefined) nodes.push(node('pb', `枢${marks.p}`, (marks.p + 0.5) / arr.length, 0.14, 'label', { tone: 'pivot' }));
    if (marks.i !== undefined) nodes.push(node('ib', `i=${marks.i}`, (marks.i + 0.5) / arr.length, 0.9, 'label', { tone: 'visited' }));
    if (marks.j !== undefined) nodes.push(node('jb', `j=${marks.j}`, (marks.j + 0.5) / arr.length, 0.9, 'label', { tone: 'compare' }));
    return stage('array', nodes, [], caption);
  };

  fb.push('array', draw({}, {}, '挑一个数当「枢轴」，小的去左边、大的去右边'), {
    lines: [1],
    vars: vars(['区间', `0..${arr.length - 1}`, 'compare'], ['枢轴', '未选', 'pivot']),
    say: `数据：${arr.join(' ')}。快排是分治：选一个枢轴，把区间劈成两半，然后对两半各来一遍。`,
  });

  const settled = new Set<number>();
  const toneOf = (lo: number, hi: number, extra: Record<number, Tone>) => {
    const t: Record<number, Tone> = {};
    for (let k = lo; k <= hi; k += 1) t[k] = 'compare';
    settled.forEach((s) => { t[s] = 'settled'; });
    Object.assign(t, extra);
    return t;
  };

  const partition = (lo: number, hi: number) => {
    const pivot = arr[hi];
    fb.push('array', draw(toneOf(lo, hi, { [hi]: 'pivot' }), { p: hi }, `区间 [${lo},${hi}] 选 ${pivot} 当枢轴`), {
      lines: [2],
      action: 'HIGHLIGHT',
      vars: vars(['lo', String(lo), 'visited'], ['hi', String(hi), 'pivot'], ['pivot', String(pivot), 'pivot']),
      say: `拿区间最右边的 ${pivot} 当枢轴，i 停在 lo-1，表示「已确认比枢轴小的区域」的右边界。`,
    });
    let i = lo - 1;
    for (let j = lo; j < hi; j += 1) {
      const cmpTone: Record<number, Tone> = { [j]: 'active', [hi]: 'pivot' };
      fb.push('array', draw(toneOf(lo, hi, cmpTone), { i, j, p: hi }, `a[${j}]=${arr[j]} 和 ${pivot} 比`), {
        lines: [3, 4],
        action: 'COMPARE',
        vars: vars(['i', String(i), 'visited'], ['j', String(j), 'compare'], ['a[j]', String(arr[j]), 'active'], ['pivot', String(pivot), 'pivot']),
        say: `看 ${arr[j]}：${arr[j] < pivot ? `比 ${pivot} 小，应该归到左边去。` : `不比 ${pivot} 小，留在原地等后面处理。`}`,
      });
      if (arr[j] < pivot) {
        i += 1;
        if (i !== j) {
          [arr[i], arr[j]] = [arr[j], arr[i]];
          fb.push('array', draw(toneOf(lo, hi, { [i]: 'swap', [j]: 'swap', [hi]: 'pivot' }), { i, j, p: hi }, '小值换到左边'), {
            lines: [5],
            action: 'SWAP',
            vars: vars(['i', String(i), 'swap'], ['j', String(j), 'swap'], ['交换', `${arr[j]}↔${arr[i]}`, 'swap']),
            say: `i 先前进到 ${i}，把 ${arr[i]} 和 ${arr[j]} 对调 —— 小的进左区，大的被甩到 j 那里。`,
          });
        }
      }
    }
    [arr[i + 1], arr[hi]] = [arr[hi], arr[i + 1]];
    settled.add(i + 1);
    fb.push('array', draw(toneOf(lo, hi, { [i + 1]: 'settled' }), { p: i + 1 }, `枢轴归位到 ${i + 1}`), {
      lines: [6],
      action: 'MOVE',
      vars: vars(['枢轴最终位置', String(i + 1), 'settled'], ['左区', `${lo}..${i}`, 'visited'], ['右区', `${i + 2}..${hi}`, 'compare']),
      say: `把枢轴换到 ${i + 1}：它左边全不比它大，右边全不比它小。这个位置从此不用再动，叫「归位」。`,
    });
    return i + 1;
  };

  const recurse = (lo: number, hi: number, depth: number) => {
    if (lo >= hi) {
      if (lo === hi) settled.add(lo);
      return;
    }
    const p = partition(lo, hi);
    if (depth < 2) {
      if (lo < p - 1) {
        fb.push('array', draw(toneOf(lo, p - 1, { [p]: 'settled' }), { p }, `递归处理左半 [${lo},${p - 1}]`), {
          lines: [7],
          action: 'HIGHLIGHT',
          vars: vars(['左半区间', `${lo}..${p - 1}`, 'visited'], ['深度', String(depth + 1), 'compare']),
          say: `枢轴锁定了，左半 ${p - lo} 个元素内部还是乱的 —— 同样的招数再来一次。`,
        });
        recurse(lo, p - 1, depth + 1);
      }
      if (p + 1 < hi) {
        fb.push('array', draw(toneOf(p + 1, hi, { [p]: 'settled' }), { p }, `递归处理右半 [${p + 1},${hi}]`), {
          lines: [8],
          action: 'HIGHLIGHT',
          vars: vars(['右半区间', `${p + 1}..${hi}`, 'compare'], ['深度', String(depth + 1), 'compare']),
          say: `再收拾右半 ${hi - p} 个。区间小到 1 个元素时就不用再分了。`,
        });
        recurse(p + 1, hi, depth + 1);
      }
    } else {
      for (let k = lo; k <= hi; k += 1) settled.add(k);
      fb.push('array', draw({}, { p }, `小区间 [${lo},${hi}] 直接收好`), {
        lines: [9],
        action: 'HIGHLIGHT',
        vars: vars(['小区间', `${lo}..${hi}`, 'settled']),
        say: `只剩 ${hi - lo + 1} 个元素，递归到底了，直接锁定。`,
      });
    }
  };

  recurse(0, arr.length - 1, 0);
  const finalTones: Record<number, Tone> = {};
  arr.forEach((_v, i) => { finalTones[i] = 'settled'; });
  fb.push('array', draw(finalTones, {}, '整个数组排好了'), {
    lines: [10],
    action: 'HIGHLIGHT',
    vars: vars(['结果', arr.join(','), 'settled'], ['平均', 'O(n log n)', 'settled']),
    say: `最终 ${arr.join(' ')}。平均 n log n、原地交换、缓存友好；最坏（已有序 + 总取末尾）会退化到 n²。`,
  });
  return fb.build();
};
