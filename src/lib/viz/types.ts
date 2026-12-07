/**
 * 算法可视化引擎类型契约。
 *
 * 设计要点（对应规格书 3.1 状态帧解耦模型）：
 * 引擎不操作 DOM，只消费「帧序列」。每一帧携带结构完整快照（stage），
 * 因此前进=播放本帧、后退=还原上一帧快照、进度条跳跃=直取目标帧，全部无损。
 */

/** 元素语义状态，决定配色（见 app.css 的 --viz-* token） */
export type Tone =
  | 'default'
  | 'compare'
  | 'swap'
  | 'visited'
  | 'settled'
  | 'pivot'
  | 'active'
  | 'dead'
  /** 红黑树专用：红节点 / 黑节点（含 NIL 哨兵） */
  | 'red'
  | 'black';

/** 渲染形态：气泡（链表/队列/栈）、柱（数组/排序）、格（表格）、圆（树/图节点）、标签（轴注） */
export type Shape = 'bubble' | 'bar' | 'cell' | 'node' | 'label';

export interface VizNode {
  /** 稳定 id：跨帧保持同一 id，渲染层才能做位置过渡动画 */
  id: string;
  /** 主文本（数值、字符、节点名） */
  text: string;
  /** 归一化坐标 0..1，渲染时乘容器宽高 */
  x: number;
  y: number;
  shape: Shape;
  tone: Tone;
  /** 柱高比例 0..1（shape='bar' 用） */
  size?: number;
  /** 下方副标签（下标、距离、优先级） */
  sub?: string;
  /** 覆盖宽度比例（表格跨列、长标签用） */
  w?: number;
  /** 覆盖高度比例 */
  h?: number;
}

export interface VizEdge {
  id: string;
  /** 起止节点 id */
  from: string;
  to: string;
  tone: Tone;
  /** 边上的文本（边权、指针名） */
  label?: string;
  dashed?: boolean;
  /** 线宽档位：1 细 2 中 3 粗 */
  weight?: number;
}

export interface Stage {
  nodes: VizNode[];
  edges: VizEdge[];
  /** 画布形态，决定容器高度与布局 */
  kind: StageKind;
  /** 画布顶部一行小字提示（如「队列头 → 尾」） */
  caption?: string;
}

export type StageKind = 'array' | 'list' | 'tree' | 'graph' | 'table' | 'matrix';

/** 变量监视窗口条目 */
export interface WatchVar {
  key: string;
  value: string;
  tone?: Tone;
}

/** 原子视觉动作类型（用于动作徽标文案与图例） */
export type ActionType =
  | 'COMPARE'
  | 'SWAP'
  | 'INSERT'
  | 'DELETE'
  | 'VISIT'
  | 'HIGHLIGHT'
  | 'MOVE'
  | 'LINK'
  | 'RELAX'
  | 'FILL'
  | 'ROTATE'
  | 'RECOLOR'
  | 'GROW';

export interface Frame {
  /** 步骤序号，从 0 开始 */
  i: number;
  /** 需要高亮的伪代码行号（1 起） */
  lines: number[];
  vars: WatchVar[];
  action: ActionType;
  /** 本步骤的人类可读讲解 */
  say: string;
  stage: Stage;
}

/* ==================== 数据集 ==================== */

export interface GraphSpec {
  nodes: { id: string; label: string; x: number; y: number }[];
  edges: { from: string; to: string; weight?: number }[];
  start?: string;
}

export interface DpSpec {
  capacity: number;
  weights: number[];
  values: number[];
}

/** 一个节点的可替换输入数据集 */
export interface NodeInput {
  numbers: number[];
  words: string[];
  graph: GraphSpec;
  dp: DpSpec;
}

/** 数据集设置弹层里允许编辑的字段 */
export type InputField = 'numbers' | 'words' | 'preset';

export type Generator = (input: NodeInput) => Frame[];

/* ==================== 知识节点元数据 ==================== */

export type ModuleId = 'linear' | 'tree' | 'advanced' | 'graph' | 'sort' | 'dp';

export type NodeStatus = 'todo' | 'learning' | 'mastered';

export interface ComplexityRow {
  name: string;
  avg: string;
  worst: string;
  space: string;
  stable?: string;
}

export interface KnowledgeNode {
  id: string;
  module: ModuleId;
  title: string;
  /** 一句话比喻副标题 */
  tagline: string;
  /** 1 入门 2 进阶 3 挑战 */
  difficulty: 1 | 2 | 3;
  emoji: string;
  /** 详情页正文段落 */
  concepts: string[];
  /** 复杂度表；无则为空数组 */
  complexity: ComplexityRow[];
  /** 典型应用 */
  scenes: string[];
  /** 伪代码，逐行；行号 = 下标 + 1，与 Frame.lines 对应 */
  pseudocode: string[];
  /** 输入形态，决定数据集弹层开放哪些编辑能力 */
  inputKind: 'numbers' | 'words' | 'graph' | 'dp';
  /** 预置样例名称（graph/dp 用于切换） */
  presets: { label: string; input: Partial<NodeInput> }[];
  /** 默认数据集（覆盖 NodeInput 的部分字段） */
  baseInput: Partial<NodeInput>;
}

export interface ModuleMeta {
  id: ModuleId;
  name: string;
  emoji: string;
  blurb: string;
  /** 卡片底色 token 名 */
  tint: 'secondary' | 'accent' | 'blush' | 'butter' | 'muted' | 'lilac';
}
