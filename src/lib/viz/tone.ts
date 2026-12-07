/**
 * 动画元素语义色：只消费 app.css 里的 --viz-* token。
 */
import type { Tone } from './types';

export interface ToneStyle {
  fill: string;
  ink: string;
  soft: string;
}

export const TONE: Record<Tone, ToneStyle> = {
  default: { fill: 'var(--viz-default)', ink: 'var(--viz-default-ink)', soft: 'var(--sand)' },
  compare: { fill: 'var(--viz-compare)', ink: 'var(--viz-compare-ink)', soft: 'var(--secondary)' },
  swap: { fill: 'var(--viz-swap)', ink: 'var(--viz-swap-ink)', soft: 'var(--lilac)' },
  visited: { fill: 'var(--viz-visited)', ink: 'var(--viz-visited-ink)', soft: 'var(--mint)' },
  settled: { fill: 'var(--viz-settled)', ink: 'var(--viz-settled-ink)', soft: 'var(--mint)' },
  pivot: { fill: 'var(--viz-pivot)', ink: 'var(--viz-pivot-ink)', soft: 'var(--butter)' },
  active: { fill: 'var(--viz-active)', ink: 'var(--viz-active-ink)', soft: 'var(--primary)' },
  dead: { fill: 'var(--viz-dead)', ink: 'var(--viz-dead-ink)', soft: 'var(--muted)' },
  red: { fill: 'var(--viz-red)', ink: 'var(--viz-red-ink)', soft: 'var(--blush)' },
  black: { fill: 'var(--viz-black)', ink: 'var(--viz-black-ink)', soft: 'var(--sand)' },
};

export const ACTION_LABEL: Record<string, string> = {
  COMPARE: '比较',
  SWAP: '交换',
  INSERT: '插入',
  DELETE: '删除',
  VISIT: '访问',
  HIGHLIGHT: '观察',
  MOVE: '移动',
  LINK: '连边',
  RELAX: '松弛',
  FILL: '填表',
  ROTATE: '旋转',
  RECOLOR: '改色',
  GROW: '生长',
};

/** 图例：只展示教学最常用的四档 */
export const LEGEND: { tone: Tone; text: string }[] = [
  { tone: 'active', text: '正在处理' },
  { tone: 'compare', text: '正在比较' },
  { tone: 'visited', text: '已看过' },
  { tone: 'settled', text: '已就位' },
];

/** 不同画布形态的容器高度（px，375 设计宽下的经验值） */
export const STAGE_HEIGHT: Record<string, number> = {
  array: 210,
  list: 200,
  tree: 260,
  graph: 250,
  table: 300,
  matrix: 280,
};
