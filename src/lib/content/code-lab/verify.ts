/**
 * 样例自测：把「本地跑出来的输出」和题面期望输出逐行对拍。
 *
 * 小程序形态没有 Python / C++ / Java 的执行环境，所以这里不做真判题，
 * 只做「输出比对」这一半：你在本地跑完，把 stdout 粘进来，立刻知道过没过、
 * 差在哪一行。将来接上真实判题服务时，替换 runSample 这一层即可，UI 不用改。
 */
import type { CodeSample } from './types';

export interface SampleCheck {
  index: number;
  /** 用户是否粘贴过输出 */
  tried: boolean;
  ok: boolean;
  expected: string[];
  actual: string[];
  /** 人话版差异提示 */
  hint: string;
}

/** 归一化：按行 trim、行内连续空白压成一个空格、丢掉尾部空行 */
export function normalizeLines(text: string): string[] {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim().replace(/\s+/g, ' '));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

export function checkOne(sample: CodeSample, actual: string, index: number): SampleCheck {
  const expected = normalizeLines(sample.output);
  const got = normalizeLines(actual);
  if (!actual.trim()) {
    return { index, tried: false, ok: false, expected, actual: got, hint: '还没粘贴输出' };
  }
  if (got.length !== expected.length) {
    return {
      index,
      tried: true,
      ok: false,
      expected,
      actual: got,
      hint: `行数不对：期望 ${expected.length} 行，你这里 ${got.length} 行`,
    };
  }
  const bad = expected.findIndex((l, i) => l !== got[i]);
  if (bad >= 0) {
    return {
      index,
      tried: true,
      ok: false,
      expected,
      actual: got,
      hint: `第 ${bad + 1} 行不一致：期望「${expected[bad]}」，实际「${got[bad]}」`,
    };
  }
  return { index, tried: true, ok: true, expected, actual: got, hint: '完全一致（空格与换行差异已忽略）' };
}

export function checkAll(samples: CodeSample[], actuals: string[]): { list: SampleCheck[]; passed: number; tried: number } {
  const list = samples.map((s, i) => checkOne(s, actuals[i] ?? '', i));
  return {
    list,
    passed: list.filter((r) => r.ok).length,
    tried: list.filter((r) => r.tried).length,
  };
}

/** 逐行对比期望与实际输出，用于「失败详情」面板 */
export interface DiffRow {
  no: number;
  expected: string;
  actual: string;
  same: boolean;
}

export function lineDiff(expected: string, actual: string): DiffRow[] {
  const a = normalizeLines(expected);
  const b = normalizeLines(actual);
  const rows: DiffRow[] = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i += 1) {
    rows.push({ no: i + 1, expected: a[i] ?? '（没有这一行）', actual: b[i] ?? '（没有这一行）', same: a[i] === b[i] });
  }
  return rows;
}

/** 真判题链路的现状说明：转发与题库已就位，只差外部执行服务与隐藏用例 */
export const JUDGE_GAP: { title: string; detail: string }[] = [
  {
    title: '外部执行沙箱（待你填两个空位）',
    detail:
      '判题转发的云函数已经部署，但它自己不会编译代码：需要一个能隔离运行 Python / C++ / Java 的执行服务（judge0 或自建容器池），把它的根地址与密钥填进「执行服务地址」「执行服务密钥」两个空位。没填之前，提交入口会自动退回下面的样例自测。',
  },
  {
    title: '转发、密钥与限流（已完成）',
    detail:
      '前端不直连判题服务：云函数收「语言 + 源码 + 用例输入」，密钥只存在服务端；按本机标识做每分钟频率限制，编译错误只判一次以节省额度，结果归一化成 AC / WA / CE / RE / TLE / MLE 六种状态回传。',
  },
  {
    title: '题库、用例与提交历史（已入库，隐藏用例待补录）',
    detail:
      '题目、样例输入输出、时限已移到数据库表；提交历史逐条记录代码、结果、耗时与内存。隐藏用例的表结构已就绪，但额外用例的「标准答案」必须由人工或参考程序产出，目前只有样例用例在跑。',
  },
];
