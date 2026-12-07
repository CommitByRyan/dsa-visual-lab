/**
 * 动态规划：0-1 背包（二维表填格 + 反向回溯）
 */
import type { Frame, Generator, Stage, Tone, VizNode } from '../types';
import { FrameBuilder, edge, gridView, node, stage, vars } from '../builders';

export const knapsackViz: Generator = ({ dp }) => {
  const fb = new FrameBuilder();
  const weights = dp.weights.slice(0, 5);
  const values = dp.values.slice(0, 5);
  const cap = Math.min(8, Math.max(3, dp.capacity));
  const rows = weights.length + 1;
  const cols = cap + 1;

  const table: number[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0));
  const tones = new Map<string, Tone>();
  const marks = new Map<string, string>();

  const key = (r: number, c: number) => `dp-${r}-${c}`;

  const show = (caption?: string): Stage => {
    const nodes: VizNode[] = gridView({
      rows,
      cols,
      cell: (r, c) => ({
        text: marks.get(key(r, c)) ?? String(table[r][c]),
        tone: tones.get(key(r, c)) ?? (r === 0 || c === 0 ? 'dead' : 'default'),
      }),
      rowLabels: ['0', ...weights.map((w, i) => `w${w}`)],
      colLabels: Array.from({ length: cols }, (_v, c) => String(c)),
      idPrefix: 'dp',
    });
    return stage('table', nodes, [], caption);
  };

  fb.push('table', show('横轴是容量，纵轴是物品'), {
    lines: [1],
    vars: vars(['物品', weights.map((w, i) => `${values[i]}分/${w}重`).join('  '), 'compare'], ['背包容量', String(cap), 'pivot']),
    say: `有 ${weights.length} 件物品（价值/重量：${values.map((v, i) => `${v}/${weights[i]}`).join('，')}），背包最多装 ${cap}。每件只能选或不选，求最大总价值。`,
  });

  fb.push('table', show('第一行第一列全是 0'), {
    lines: [2],
    action: 'FILL',
    vars: vars(['0 件物品', '价值 0', 'settled'], ['容量 0', '价值 0', 'settled']),
    say: '边界：一件都没有、或者一点容量都不给，价值必然是 0。整张表就从这些 0 开始往上推。',
  });

  for (let r = 1; r < rows; r += 1) {
    const w = weights[r - 1] as number;
    const v = values[r - 1] as number;
    tones.clear();
    marks.clear();
    marks.set(key(r, 0), '0');
    fb.push('table', show(`开始第 ${r} 行：考虑「${v}分/${w}重」这件物品`), {
      lines: [3],
      action: 'HIGHLIGHT',
      vars: vars(['当前物品', `${v} 分 / ${w} 重`, 'active'], ['上一行', '只允许前 ' + (r - 1) + ' 件', 'compare']),
      say: `第 ${r} 行的含义是「只允许拿前 ${r} 件物品」。对每个容量 c，我们只有两个选择：不拿这件，或者拿这件。`,
    });

    for (let c = 1; c <= cap; c += 1) {
      const skip = table[r - 1][c] as number;
      const canTake = c >= w;
      const take = canTake ? (table[r - 1][c - w] as number) + v : -1;
      table[r][c] = Math.max(skip, take);
      tones.clear();
      marks.clear();
      tones.set(key(r, c), 'compare');
      tones.set(key(r - 1, c), 'visited');
      if (canTake) tones.set(key(r - 1, c - w), 'pivot');
      fb.push('table', show(`格子 (${r},${c})：装 ${c} 容量`), {
        lines: [4, 5, 6],
        action: 'FILL',
        vars: vars(
          ['不拿', String(skip), 'visited'],
          ['拿', canTake ? String(take) : '装不下', canTake ? 'pivot' : 'dead'],
          ['取较大', String(table[r][c]), 'settled'],
        ),
        say: canTake
          ? `容量 ${c} 装得下这件：不拿 → 沿用上一行同列 ${skip}；拿 → 先给这件留 ${w}，剩下 ${c - w} 的最优是 ${table[r - 1][c - w]}，加上 ${v} 等于 ${take}。两者取大 = ${table[r][c]}。`
          : `容量 ${c} 连这件 ${w} 都装不下，只能沿用上一行的 ${skip}。`,
      });
      tones.clear();
      tones.set(key(r, c), canTake && take > skip ? 'settled' : 'visited');
    }

    tones.clear();
    for (let c = 0; c <= cap; c += 1) tones.set(key(r, c), 'visited');
    fb.push('table', show(`第 ${r} 行推完，右下角升到 ${table[r][cap]}`), {
      lines: [7],
      action: 'HIGHLIGHT',
      vars: vars(['本行最优', String(table[r][cap]), 'settled'], ['剩余物品', String(rows - 1 - r), 'compare']),
      say: `允许前 ${r} 件、容量 ${cap} 时的最大价值是 ${table[r][cap]}。整张表填完，右下角就是最终答案。`,
    });
  }

  const best = table[rows - 1][cap] as number;
  tones.clear();
  marks.clear();
  for (let r = 0; r < rows; r += 1) for (let c = 0; c <= cap; c += 1) tones.set(key(r, c), 'dead');
  tones.set(key(rows - 1, cap), 'settled');
  fb.push('table', show(`答案：${best}`), {
    lines: [8],
    action: 'VISIT',
    vars: vars(['最大价值', String(best), 'settled'], ['表格大小', `${rows}×${cols}`, 'compare']),
    say: `右下角 ${best} 就是答案。但「装了哪些物品」还没知道 —— 得从右下角反向走一遍。`,
  });

  const chosen: number[] = [];
  let cr = rows - 1;
  let cc = cap;
  const pathNodes: VizNode[] = [];
  while (cr > 0 && cc >= 0) {
    const curVal = table[cr][cc] as number;
    const upVal = table[cr - 1][cc] as number;
    tones.clear();
    marks.clear();
    for (let r = 0; r < rows; r += 1) for (let c2 = 0; c2 <= cap; c2 += 1) tones.set(key(r, c2), 'dead');
    pathNodes.forEach((n) => tones.set(n.id, 'visited'));
    const took = curVal !== upVal;
    tones.set(key(cr, cc), took ? 'active' : 'settled');
    tones.set(key(cr - 1, cc), 'compare');
    if (took) {
      chosen.push(cr - 1);
      cc -= weights[cr - 1] as number;
      tones.set(key(cr, cc < 0 ? 0 : cc), 'pivot');
    }
    cr -= 1;
    fb.push('table', stage('table', gridView({
      rows,
      cols,
      cell: (r, c) => ({
        text: String(table[r][c]),
        tone: tones.get(key(r, c)) ?? 'default',
      }),
      rowLabels: ['0', ...weights.map((w) => `w${w}`)],
      colLabels: Array.from({ length: cols }, (_v, c) => String(c)),
      idPrefix: 'dp',
    }), [], took ? '这件拿了，往左跳一格' : '这件没拿，直往上走'), {
      lines: [9, 10],
      action: took ? 'VISIT' : 'MOVE',
      vars: vars(['当前位置', `行${cr + 1}`, 'active'], ['已选物品', chosen.map((i) => `${values[i]}分`).join('、') || '无', 'settled'], ['剩余容量', String(Math.max(0, cc)), 'compare']),
      say: took
        ? `这一格跟它正上方不一样，说明${values[cr] !== undefined ? `「${values[cr]}分」这件被算进来了` : '这件被算进来了'}，容量扣掉 ${weights[cr] ?? 0}，于是横坐标往左跳。`
        : '这一格和正上方一样，说明这件没被选中，直接往上走一格。',
    });
    void upVal;
  }

  fb.push('table', show(`选中 ${chosen.length} 件，总价值 ${best}`), {
    lines: [11],
    action: 'HIGHLIGHT',
    vars: vars(['方案', chosen.map((i) => `${values[i]}分/${weights[i]}重`).join(' + ') || '（本组数据下不选任何件）', 'settled'], ['时间', 'O(n·W)', 'compare'], ['空间', 'O(n·W) 可压到 O(W)', 'visited']),
    say: '反向回溯就还原出了具体方案。表格每一格都是子问题答案，这叫「状态转移」；把二维压成一维滚动，是背包最常见的空间优化。',
  });
  return fb.build();
};
