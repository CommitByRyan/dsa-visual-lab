/**
 * 代码实验室的数据契约：一个知识节点对应「一道例题 + 三份带注释的实现」。
 * 语言只有 Python / C++ / Java 三种，切换后展示同一题的三种写法。
 *
 * 注意：小程序形态没有代码执行环境，这里的代码是**对照阅读与注释讲解**用的，
 * 不做编译运行与判题。
 */

export type Lang = 'python' | 'cpp' | 'java';

export const LANG_ORDER: Lang[] = ['python', 'cpp', 'java'];

export const LANG_LABEL: Record<Lang, string> = {
  python: 'Python',
  cpp: 'C++',
  java: 'Java',
};

export const LANG_FILE: Record<Lang, string> = {
  python: 'solution.py',
  cpp: 'solution.cpp',
  java: 'Solution.java',
};

/** 一句话点出这份代码最值得看的点 */
export interface LangCode {
  /** 逐行源码，渲染时自动编号；单行请控制在 56 个字符内 */
  lines: string[];
  /** 这份写法的要点（为什么这么写 / 标准库对应物） */
  note: string;
  /**
   * 源码行号 → 伪代码行号（都是 1 起），用于「点代码跳动画」。
   * 省略时按行号比例估算。
   */
  map?: Record<number, number>;
}

export interface CodeSample {
  input: string;
  output: string;
}

export interface Problem {
  /** 例题标题 */
  title: string;
  /** 题意，一到两段 */
  statement: string;
  inputDesc: string;
  outputDesc: string;
  /** 数据范围 */
  constraints: string;
  samples: CodeSample[];
  /** 思路提示，按「先想什么 → 再做什么」的顺序 */
  hints: string[];
}

export interface CodeLabEntry {
  /** 与 lib/content/nodes.ts 的 KnowledgeNode.id 一一对应 */
  nodeId: string;
  problem: Problem;
  codes: Record<Lang, LangCode>;
  /** 该单元伪代码的行数，由 code-lab/index.ts 从 nodes.ts 自动注入，用于行号映射 */
  pseudoLines?: number;
}

/** 判断一行是不是注释（用于弱化着色），只识别三种语言的行注释与块注释起始 */
export function isCommentLine(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  return t.startsWith('#') || t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('"""');
}

/** 判断一行是不是空行 */
export function isBlankLine(line: string): boolean {
  return line.trim().length === 0;
}
