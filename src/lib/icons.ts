/**
 * 节点 / 模块图标：小程序与部分浏览器不保证 emoji 字体，改用 lucide 图标类名。
 * 类名必须写成完整字面量，否则 Tailwind 图标插件扫描不到、不会打包。
 */
export const NODE_ICON: Record<string, string> = {
  'dynamic-array': 'i-lucide-boxes',
  stack: 'i-lucide-layers',
  'doubly-list': 'i-lucide-link',
  'circular-queue': 'i-lucide-refresh-cw',
  'skip-list': 'i-lucide-grip',
  'binary-search': 'i-lucide-scissors',
  bst: 'i-lucide-git-fork',
  avl: 'i-lucide-scale',
  heap: 'i-lucide-mountain',
  'union-find': 'i-lucide-users',
  trie: 'i-lucide-key-round',
  bfs: 'i-lucide-radar',
  dfs: 'i-lucide-route',
  dijkstra: 'i-lucide-signpost',
  'bubble-sort': 'i-lucide-circle-dot',
  'insertion-sort': 'i-lucide-corner-down-left',
  'quick-sort': 'i-lucide-zap',
  knapsack: 'i-lucide-backpack',
  'red-black': 'i-lucide-traffic-cone',
  prim: 'i-lucide-milestone',
  kruskal: 'i-lucide-git-merge',
  lru: 'i-lucide-history',
  lfu: 'i-lucide-medal',
  'merge-sort': 'i-lucide-split',
  'hash-table': 'i-lucide-hash',
};

export const MODULE_ICON: Record<string, string> = {
  linear: 'i-lucide-list',
  tree: 'i-lucide-folder-tree',
  advanced: 'i-lucide-puzzle',
  graph: 'i-lucide-share-2',
  sort: 'i-lucide-arrow-up-narrow-wide',
  dp: 'i-lucide-table',
};

export const nodeIcon = (id: string): string => NODE_ICON[id] ?? 'i-lucide-box';
export const moduleIcon = (id: string): string => MODULE_ICON[id] ?? 'i-lucide-layout-grid';
