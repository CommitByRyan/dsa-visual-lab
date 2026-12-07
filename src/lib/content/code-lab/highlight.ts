/**
 * 三语言源码的词法着色。
 *
 * 小程序里没有现成的 shiki / prism（它们依赖 DOM 或体积巨大的正则表），
 * 所以这里手写一个按行的极简扫描器：逐字符区分 字符串 / 注释 / 标识符 / 数字 / 标点。
 * 数据里的块注释都写成了行注释形式，因此只需按行处理。
 */
import type { Lang } from './types';

export type TokenKind = 'kw' | 'type' | 'str' | 'num' | 'cmt' | 'fn' | 'plain';

export interface Token {
  t: string;
  k: TokenKind;
}

/** token → CSS 变量，颜色全部走 app.css 的 --code-* 语义 token */
export const TOKEN_COLOR: Record<TokenKind, string> = {
  kw: 'var(--code-kw)',
  type: 'var(--code-type)',
  str: 'var(--code-str)',
  num: 'var(--code-num)',
  cmt: 'var(--code-cmt)',
  fn: 'var(--code-fn)',
  plain: 'var(--code-plain)',
};

const PYTHON_KW = new Set([
  'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not', 'and', 'or', 'is',
  'None', 'True', 'False', 'import', 'from', 'as', 'with', 'try', 'except', 'finally', 'raise',
  'lambda', 'yield', 'pass', 'break', 'continue', 'global', 'assert', 'del', 'self', 'super',
]);
const PYTHON_TYPE = new Set([
  'print', 'len', 'range', 'int', 'str', 'list', 'dict', 'set', 'tuple', 'sorted', 'min', 'max',
  'sum', 'abs', 'enumerate', 'zip', 'input', 'map', 'filter', 'isinstance', 'float', 'bool',
  'OrderedDict', 'defaultdict', 'deque', 'heapq', 'bisect', 'random', 'sys',
]);
const CPP_KW = new Set([
  'int', 'long', 'double', 'char', 'bool', 'void', 'auto', 'const', 'struct', 'class', 'return',
  'if', 'else', 'for', 'while', 'break', 'continue', 'typedef', 'namespace', 'using', 'std', 'true',
  'false', 'nullptr', 'new', 'delete', 'sizeof', 'public', 'private', 'static', 'template',
  'typename', 'this', 'switch', 'case', 'default', 'include',
]);
const CPP_TYPE = new Set([
  'vector', 'string', 'pair', 'tuple', 'map', 'set', 'unordered_map', 'unordered_set',
  'priority_queue', 'queue', 'stack', 'list', 'deque', 'scanf', 'printf', 'puts', 'cin', 'cout',
  'size_t', 'greater', 'less', 'tree', 'null_type', 'rb_tree_tag', 'push_back', 'emplace_back',
  'sort', 'reverse', 'max', 'min', 'swap', 'distance', 'upper_bound', 'lower_bound',
]);
const JAVA_KW = new Set([
  'public', 'private', 'protected', 'static', 'final', 'void', 'int', 'long', 'double', 'boolean',
  'char', 'class', 'new', 'return', 'if', 'else', 'for', 'while', 'import', 'this', 'true',
  'false', 'extends', 'implements', 'try', 'catch', 'finally', 'throws', 'null', 'break',
  'continue', 'switch', 'case',
]);
const JAVA_TYPE = new Set([
  'String', 'Integer', 'Long', 'List', 'ArrayList', 'HashMap', 'HashSet', 'Map', 'Set', 'Deque',
  'Queue', 'ArrayDeque', 'PriorityQueue', 'TreeSet', 'TreeMap', 'LinkedHashMap', 'Collections',
  'Arrays', 'Scanner', 'StringBuilder', 'Comparator', 'Object', 'Entry', 'Math', 'System', 'out',
]);

const KW: Record<Lang, Set<string>> = { python: PYTHON_KW, cpp: CPP_KW, java: JAVA_KW };
const TYP: Record<Lang, Set<string>> = { python: PYTHON_TYPE, cpp: CPP_TYPE, java: JAVA_TYPE };

const isIdentStart = (c: string) => /[A-Za-z_]/.test(c);
const isIdentPart = (c: string) => /[A-Za-z0-9_]/.test(c);
const isDigit = (c: string) => c >= '0' && c <= '9';

/** 把一行源码切成带类型的 token 序列（纯函数，渲染时可直接 useMemo） */
export function tokenize(line: string, lang: Lang): Token[] {
  const out: Token[] = [];
  if (!line) return out;
  const emit = (t: string, k: TokenKind) => {
    if (t) out.push({ t, k });
  };
  let i = 0;
  while (i < line.length) {
    const c = line[i];

    // 行注释：Python 用 #，C++/Java 用 //（数据里没有跨行块注释）
    const isComment = lang === 'python' ? c === '#' : c === '/' && line[i + 1] === '/';
    if (isComment) {
      emit(line.slice(i), 'cmt');
      return out;
    }

    // 字符串：单双引号都吃到闭合或行尾
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\') j += 2;
        else if (line[j] === c) {
          j += 1;
          break;
        } else j += 1;
      }
      emit(line.slice(i, Math.min(j, line.length)), 'str');
      i = Math.max(j, i + 1);
      continue;
    }

    // #include <...> 的尖括号部分按字符串处理
    if (c === '<' && /#include/.test(line)) {
      const j = line.indexOf('>', i);
      if (j > 0) {
        emit(line.slice(i, j + 1), 'str');
        i = j + 1;
        continue;
      }
    }

    if (isDigit(c)) {
      let j = i;
      while (j < line.length && /[0-9._eExXa-fA-F]/.test(line[j])) j += 1;
      emit(line.slice(i, j), 'num');
      i = j;
      continue;
    }

    if (isIdentStart(c)) {
      let j = i;
      while (j < line.length && isIdentPart(line[j])) j += 1;
      const word = line.slice(i, j);
      const after = line.slice(j).replace(/^\s*/, '');
      const called = after.startsWith('(');
      if (KW[lang].has(word)) emit(word, 'kw');
      else if (TYP[lang].has(word)) emit(word, called ? 'fn' : 'type');
      else if (called) emit(word, 'fn');
      else emit(word, 'plain');
      i = j;
      continue;
    }

    // 其余：空白与标点统一 plain，合并成一段减少节点数
    let j = i;
    while (
      j < line.length &&
      !isIdentStart(line[j]) &&
      !isDigit(line[j]) &&
      line[j] !== '"' &&
      line[j] !== "'" &&
      !(lang === 'python' ? line[j] === '#' : line[j] === '/' && line[j + 1] === '/')
    ) j += 1;
    emit(line.slice(i, Math.max(j, i + 1)), 'plain');
    i = Math.max(j, i + 1);
  }
  return out;
}
