import { NODE_BY_ID } from '../nodes';
import { ADV_DP } from './adv-dp';
import { GRAPH } from './graph';
import { LFU } from './lfu';
import { LINEAR_A } from './linear-a';
import { LINEAR_B } from './linear-b';
import { SORT } from './sort';
import { TREE } from './tree';
import type { CodeLabEntry } from './types';

/** 全部例题：按「线性 → 树 → 图 → 排序 → 进阶/DP」的模块顺序排列 */
export const CODE_LAB: CodeLabEntry[] = [
  ...LINEAR_A,
  ...LINEAR_B,
  ...LFU,
  ...TREE,
  ...GRAPH,
  ...SORT,
  ...ADV_DP,
];

/** 注入该单元伪代码行数，供「源码行 ↔ 伪代码行」映射按比例回退使用 */
CODE_LAB.forEach((entry) => {
  entry.pseudoLines = NODE_BY_ID[entry.nodeId]?.pseudocode.length ?? 0;
});

/** nodeId → 例题，详情页按 id 直接取 */
export const CODE_LAB_BY_NODE: Record<string, CodeLabEntry> = {};
CODE_LAB.forEach((entry) => {
  CODE_LAB_BY_NODE[entry.nodeId] = entry;
});

/** 取某个知识节点的例题与三语言实现；没有则返回 undefined */
export function codeLabOf(nodeId: string): CodeLabEntry | undefined {
  return CODE_LAB_BY_NODE[nodeId];
}

/** 已有例题的节点数，用于首页统计 */
export const CODE_LAB_COUNT = CODE_LAB.length;

export type { CodeLabEntry, Lang, LangCode, Problem } from './types';
export { LANG_ORDER, LANG_LABEL, LANG_FILE, isBlankLine, isCommentLine } from './types';
