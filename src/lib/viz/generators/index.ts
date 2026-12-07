/**
 * 生成器注册表：知识节点 id → 状态帧生成器。
 * 进入实验室时一次性同步生成全部帧（数据量小，瞬时完成）。
 */
import type { Generator } from '../types';
import { circularQueue, doublyList, dynamicArray, stackViz } from './array-basic';
import { binarySearch, bubbleSort, insertionSort, quickSort, skipList } from './search-sort';
import { avlViz, bstViz, heapViz } from './tree-graph';
import { trieViz, unionFind } from './advanced';
import { bfsViz, dfsViz, dijkstraViz } from './graph-traversal';
import { knapsackViz } from './dp';
import { redBlackViz } from './red-black';
import { kruskalViz, primViz } from './mst';
import { lruViz } from './lru';
import { lfuViz } from './lfu';
import { hashTableViz, mergeSortViz } from './merge-hash';

export const GENERATORS: Record<string, Generator> = {
  'dynamic-array': dynamicArray,
  stack: stackViz,
  'doubly-list': doublyList,
  'circular-queue': circularQueue,
  'skip-list': skipList,
  'binary-search': binarySearch,
  bst: bstViz,
  avl: avlViz,
  heap: heapViz,
  'union-find': unionFind,
  trie: trieViz,
  bfs: bfsViz,
  dfs: dfsViz,
  dijkstra: dijkstraViz,
  'bubble-sort': bubbleSort,
  'insertion-sort': insertionSort,
  'quick-sort': quickSort,
  knapsack: knapsackViz,
  'red-black': redBlackViz,
  prim: primViz,
  kruskal: kruskalViz,
  lru: lruViz,
  lfu: lfuViz,
  'merge-sort': mergeSortViz,
  'hash-table': hashTableViz,
};
