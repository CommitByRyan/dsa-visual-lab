/**
 * 代码 ↔ 动画 双向跳转的桥。
 *
 * 契约：动画帧已经用 `Frame.lines` 记录了「本步对应伪代码第几行」（1 起）。
 * 所以只要再建立「源码行 → 伪代码行」的映射，就能双向走通：
 *   点源码行 → 查伪代码行 → 找出所有覆盖它的帧 → 跳到动画第一步覆盖帧
 *   点伪代码行 → 查被映射到它的所有源码行 → 跳到代码实验室并滚动定位
 * 没有显式映射时按行号比例估算，保证每个单元都能跳，只是精度略低。
 */
import type { Frame } from '@/lib/viz/types';
import type { CodeLabEntry, Lang } from './types';

/** 源码行号（1 起）→ 伪代码行号（1 起） */
export type LineMap = Record<number, number>;

/**
 * 「驱动代码」的起点特征：读入、main、循环调用 —— 这一段是把答案打印出来，
 * 算法动画里没有对应步骤，所以估算时要把算法区和输出区切开。
 */
const DRIVER = /(^int main|^\s*scanf|^\s*cin|Scanner|System\.in|input\(\)|^\s*print|^\s*cout|^\s*printf|^\s*sys\.|^\s*return 0)/;

/** 算法主体占源码的哪几行（不含 I/O 驱动段），返回 [起, 止]（都 1 起） */
export function algoRangeOf(entry: CodeLabEntry, lang: Lang): [number, number] {
  const lines = entry.codes[lang].lines;
  const start = lines.findIndex((l) => l.trim() !== '' && !/^(#include|import|using|from |package)/.test(l.trim()));
  let end = lines.length;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (DRIVER.test(lines[i].trim())) end = i;
    else break;
  }
  if (start < 0) return [1, Math.max(1, lines.length)];
  return [start + 1, Math.max(start + 1, end)];
}

/** 取某语言实现的显式映射表 */
export function lineMapOf(entry: CodeLabEntry, lang: Lang): LineMap {
  return entry.codes[lang].map ?? {};
}

/** 伪代码总行数 */
export function pseudoCountOf(entry: CodeLabEntry): number {
  return entry.pseudoLines ?? 0;
}

/**
 * 源码行 → 伪代码行。
 * 显式锚点优先；没有锚点时按「算法区内的位置」估算（I/O 驱动段返回 0，表示动画里没有这一步）。
 */
export function pseudoLineOf(entry: CodeLabEntry, lang: Lang, line: number): number {
  const explicit = lineMapOf(entry, lang)[line];
  if (explicit) return explicit;
  const pc = pseudoCountOf(entry);
  if (!pc) return 0;
  const [a, b] = algoRangeOf(entry, lang);
  if (line < a || line > b) return 0;
  const span = Math.max(1, b - a);
  return Math.min(pc, Math.max(1, Math.round(((line - a) / span) * pc)));
}

/** 伪代码行 → 源码行号列表（可能多个语言块都讲到同一件事） */
export function codeLinesOfPseudo(entry: CodeLabEntry, lang: Lang, pseudoLine: number): number[] {
  const map = lineMapOf(entry, lang);
  const hits = Object.keys(map)
    .map(Number)
    .filter((line) => map[line] === pseudoLine)
    .sort((a, b) => a - b);
  if (hits.length) return hits;
  // 回退：在算法区内反推比例位置
  const pc = pseudoCountOf(entry);
  if (!pc) return [];
  const [a, b] = algoRangeOf(entry, lang);
  const span = Math.max(1, b - a);
  const guess = a + Math.round(((pseudoLine - 1) / Math.max(1, pc - 1)) * span);
  return [Math.min(b, Math.max(a, guess))];
}

/** 找出所有覆盖这些伪代码行的帧下标 */
export function framesCovering(frames: Frame[], pseudoLines: number[]): number[] {
  if (!pseudoLines.length) return [];
  const set = new Set(pseudoLines);
  const hits = frames.map((f, i) => (f.lines.some((l) => set.has(l)) ? i : -1)).filter((i) => i >= 0);
  return hits;
}

/** 播放页 URL：带上 step 参数即可直接落到目标帧 */
export function labUrl(nodeId: string, step?: number): string {
  return step === undefined
    ? `/pages/lab/index?id=${nodeId}`
    : `/pages/lab/index?id=${nodeId}&step=${step}`;
}

/** 播放页 URL（按伪代码行跳转）：播放页自己负责把行号解析成帧下标 */
export function labUrlByLine(nodeId: string, pseudoLine: number): string {
  return `/pages/lab/index?id=${nodeId}&line=${pseudoLine}`;
}

/** 代码实验室 URL：带上 line 参数即定位到某条伪代码行对应的源码 */
export function codeLabUrl(nodeId: string, pseudoLine?: number): string {
  return pseudoLine
    ? `/pages/code-lab/index?id=${nodeId}&line=${pseudoLine}`
    : `/pages/code-lab/index?id=${nodeId}`;
}
