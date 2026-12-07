/**
 * 学习进度 / 收藏 / 播放偏好。全部存本机（Taro Storage），不接后端。
 * 读写失败时静默回退默认值，绝不抛错拖垮页面。
 */
import { create } from 'zustand';
import Taro from '@tarojs/taro';
import { NODE_BY_ID } from '@/lib/content/nodes';
import type { NodeStatus } from '@/lib/viz/types';

const KEY_PROGRESS = 'viz_progress_v1';
const KEY_FAVORITES = 'viz_favorites_v1';
const KEY_HEAT = 'viz_heat_v1';
const KEY_PREF = 'viz_pref_v1';

export interface NodeProgress {
  status: NodeStatus;
  /** 上次停留的步骤 */
  step: number;
  /** 该数据集的总帧数 */
  total: number;
  /** 累计观看步数 */
  views: number;
  lastAt: number;
}

export interface PlayPref {
  /** 0.5 / 1 / 2 / 4 */
  speed: number;
  autoplay: boolean;
  /** 讲解字号：1 小 2 标准 3 大 */
  fontScale: 1 | 2 | 3;
}

const DEFAULT_PREF: PlayPref = { speed: 1, autoplay: false, fontScale: 2 };

export const todayKey = (): string => {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

const dayKeyOffset = (offset: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = Taro.getStorageSync(key);
    if (!raw) return fallback;
    return typeof raw === 'string' ? (JSON.parse(raw) as T) : (raw as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    Taro.setStorageSync(key, value);
  } catch {
    /* 存储不可用时静默忽略，本次会话内内存状态仍然有效 */
  }
}

interface ProgressState {
  nodes: Record<string, NodeProgress>;
  favorites: string[];
  heat: Record<string, number>;
  pref: PlayPref;
  /** 进入实验室：状态从 todo 变 learning */
  touch: (id: string, total: number, step: number) => void;
  /** 播放器推进/跳转时记录位置与步数 */
  record: (id: string, step: number, total: number) => void;
  /** 完整看完，手动标记掌握 */
  master: (id: string, total: number) => void;
  resetNode: (id: string) => void;
  toggleFavorite: (id: string) => boolean;
  setPref: (patch: Partial<PlayPref>) => void;
  resetAll: () => void;
}

const pick = (state: ProgressState) => ({
  nodes: state.nodes,
  favorites: state.favorites,
  heat: state.heat,
  pref: state.pref,
});

function bumpHeat(heat: Record<string, number>, delta: number): Record<string, number> {
  const k = todayKey();
  return { ...heat, [k]: (heat[k] ?? 0) + delta };
}

export const useProgressStore = create<ProgressState>((set, get) => ({
  nodes: read<Record<string, NodeProgress>>(KEY_PROGRESS, {}),
  favorites: read<string[]>(KEY_FAVORITES, []),
  heat: read<Record<string, number>>(KEY_HEAT, {}),
  pref: { ...DEFAULT_PREF, ...read<Partial<PlayPref>>(KEY_PREF, {}) },

  touch: (id, total, step) => {
    const cur = get().nodes[id];
    const next: NodeProgress = {
      status: cur?.status === 'mastered' ? 'mastered' : 'learning',
      step,
      total,
      views: cur?.views ?? 0,
      lastAt: Date.now(),
    };
    const nodes = { ...get().nodes, [id]: next };
    set({ nodes });
    write(KEY_PROGRESS, nodes);
  },

  record: (id, step, total) => {
    const s = get();
    const cur = s.nodes[id];
    const reachedEnd = total > 0 && step >= total - 1;
    const status: NodeStatus =
      cur?.status === 'mastered' || reachedEnd ? 'mastered' : 'learning';
    const nodes = {
      ...s.nodes,
      [id]: {
        status,
        step,
        total,
        views: (cur?.views ?? 0) + 1,
        lastAt: Date.now(),
      },
    };
    const heat = bumpHeat(s.heat, 1);
    set({ nodes, heat });
    write(KEY_PROGRESS, nodes);
    write(KEY_HEAT, heat);
  },

  master: (id, total) => {
    const s = get();
    const cur = s.nodes[id];
    const nodes = {
      ...s.nodes,
      [id]: { status: 'mastered' as NodeStatus, step: cur?.step ?? 0, total, views: cur?.views ?? 0, lastAt: Date.now() },
    };
    set({ nodes });
    write(KEY_PROGRESS, nodes);
  },

  resetNode: (id) => {
    const nodes = { ...get().nodes };
    delete nodes[id];
    set({ nodes });
    write(KEY_PROGRESS, nodes);
  },

  toggleFavorite: (id) => {
    const list = get().favorites;
    const has = list.includes(id);
    const favorites = has ? list.filter((f) => f !== id) : [id, ...list];
    set({ favorites });
    write(KEY_FAVORITES, favorites);
    return !has;
  },

  setPref: (patch) => {
    const pref = { ...get().pref, ...patch };
    set({ pref });
    write(KEY_PREF, pref);
  },

  resetAll: () => {
    set({ nodes: {}, favorites: [], heat: {} });
    write(KEY_PROGRESS, {});
    write(KEY_FAVORITES, []);
    write(KEY_HEAT, {});
  },
}));

/* ==================== 派生统计（纯函数，供页面直接调用） ==================== */

export function statusOf(id: string, nodes: Record<string, NodeProgress>): NodeStatus {
  return nodes[id]?.status ?? 'todo';
}

export function moduleProgress(module: string, nodes: Record<string, NodeProgress>, total: number) {
  let mastered = 0;
  Object.entries(nodes).forEach(([id, p]) => {
    if (p.status === 'mastered' && NODE_BY_ID[id]?.module === module) mastered += 1;
  });
  return { mastered, total, ratio: total === 0 ? 0 : Math.round((mastered / total) * 100) };
}

export function overallStats(nodes: Record<string, NodeProgress>) {
  const list = Object.values(nodes);
  return {
    started: list.length,
    mastered: list.filter((p) => p.status === 'mastered').length,
    steps: list.reduce((sum, p) => sum + p.views, 0),
  };
}

/** 最近 days 天的学习步数，用于首页热力条 */
export function heatSeries(days = 28): { key: string; value: number; level: 0 | 1 | 2 | 3 | 4 }[] {
  const heat = pick(useProgressStore.getState()).heat;
  const out: { key: string; value: number; level: 0 | 1 | 2 | 3 | 4 }[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const key = dayKeyOffset(i);
    const value = heat[key] ?? 0;
    const level = (value === 0 ? 0 : value < 5 ? 1 : value < 12 ? 2 : value < 25 ? 3 : 4) as 0 | 1 | 2 | 3 | 4;
    out.push({ key, value, level });
  }
  return out;
}

/** 连续学习天数：今天没学则从昨天往前数 */
export function streakDays(): number {
  const heat = useProgressStore.getState().heat;
  let n = 0;
  let offset = (heat[todayKey()] ?? 0) > 0 ? 0 : 1;
  while (offset < 366) {
    if ((heat[dayKeyOffset(offset)] ?? 0) > 0) {
      n += 1;
      offset += 1;
    } else {
      break;
    }
  }
  return n;
}

export function todaySteps(): number {
  return useProgressStore.getState().heat[todayKey()] ?? 0;
}

/** 上次学到哪：优先返回仍在「学习中」的节点，其次返回最近访问的 */
export function lastStudied(nodes: Record<string, NodeProgress>): { id: string; p: NodeProgress } | null {
  const entries = Object.entries(nodes).filter(([id, p]) => Boolean(p) && Boolean(NODE_BY_ID[id]));
  if (!entries.length) return null;
  entries.sort((a, b) => b[1].lastAt - a[1].lastAt);
  const learning = entries.find(([, p]) => p.status === 'learning');
  const hit = learning ?? entries[0];
  return { id: hit[0], p: hit[1] };
}
