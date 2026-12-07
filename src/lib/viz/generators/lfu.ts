/**
 * LFU 缓存：淘汰「访问次数最少」的，而不是「最久没被碰」的
 *
 * 画布按频次分层（频次越高越往上爬），同层内按进入该层的先后排左→右，
 * 最左那个就是淘汰候选。于是「频次 +1」表现为节点整体上移一层，
 * 而 LFU 与 LRU 的分歧（同一串访问踢掉不同对象）在末帧直接对拍出来。
 */
import type { Generator, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, node, stage, vars } from '../builders';

interface Item {
  id: string;
  k: number;
  v: number;
  freq: number;
  /** 进入当前频次层的先后，越小越该被淘汰 */
  born: number;
  tone: Tone;
}

const CAP = 3;

export const lfuViz: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const ops = numbers.slice(0, 8).map((k, i) => ({ k, v: (i + 1) * 10 }));
  const items: Item[] = [];
  /** 同步跑一份 LRU（[0] = 最近使用），末帧对比两者踢了谁 */
  const lru: number[] = [];
  let seq = 0;
  let bornSeq = 0;
  let hits = 0;
  let misses = 0;
  let evicts = 0;
  const lfuKicked: number[] = [];
  const lruKicked: number[] = [];

  const minFreq = () => (items.length ? Math.min(...items.map((i) => i.freq)) : 1);

  const lruStep = (k: number) => {
    const at = lru.indexOf(k);
    if (at >= 0) {
      lru.splice(at, 1);
      lru.unshift(k);
      return;
    }
    if (lru.length >= CAP) {
      const v = lru.pop();
      if (v !== undefined) lruKicked.push(v);
    }
    lru.unshift(k);
  };

  const draw = (caption?: string, marks: Record<string, Tone> = {}) => {
    const nodes: VizNode[] = [];
    const edges: VizEdge[] = [];
    const mf = minFreq();
    const maxF = items.length ? Math.max(...items.map((i) => i.freq)) : 1;
    const levels = Math.max(3, maxF);
    for (let f = 1; f <= levels; f += 1) {
      const y = 0.86 - ((f - 1) * 0.68) / (levels - 1);
      nodes.push(
        node(`lv${f}`, `频次 ${f}`, 0.11, y, 'label', {
          tone: items.length && f === mf ? 'pivot' : 'default',
        }),
      );
      const row = items.filter((i) => i.freq === f).sort((a, b) => a.born - b.born);
      row.forEach((it, idx) => {
        const candidate = items.length >= CAP && f === mf && idx === 0;
        nodes.push(
          node(it.id, `${it.k} : ${it.v}`, 0.34 + idx * 0.21, y, 'bubble', {
            tone: marks[it.id] ?? it.tone,
            sub: candidate ? '淘汰候选' : `第 ${f} 次被用`,
          }),
        );
      });
    }
    nodes.push(
      node('mf', items.length ? `minFreq = ${mf}` : '还没有条目', 0.85, 0.06, 'label', { tone: 'visited' }),
    );
    nodes.push(
      node(
        'cap',
        `容量 ${items.length} / ${CAP}`,
        0.15,
        0.06,
        'label',
        { tone: items.length >= CAP ? 'swap' : 'settled' },
      ),
    );
    return stage('table', nodes, edges, caption);
  };

  fb.push('table', draw('条目住在自己频次那一层'), {
    lines: [1, 2],
    action: 'HIGHLIGHT',
    vars: vars(
      ['淘汰依据', '访问次数最少', 'pivot'],
      ['与 LRU 的差别', 'LRU 看时间，LFU 看次数', 'compare'],
      ['容量', String(CAP), 'settled'],
    ),
    say: 'LFU = Least Frequently Used，「谁被用得最少就先踢掉谁」。它赌的是「被用得多的还会继续被用」，跟 LRU 赌时间局部性正好是两个方向。实现要点：除了 key → (值, 频次)，还要一张「频次 → 这一频次下的 key 集合」，外加一个 minFreq 指针，否则找淘汰对象就得遍历全部，退化成 O(n)。',
  });

  for (const { k, v } of ops) {
    const hit = items.find((i) => i.k === k);

    if (hit) {
      hits += 1;
      const from = hit.freq;
      fb.push('table', draw(`查 ${k}：命中，它已经用了 ${from} 次`, { [hit.id]: 'compare' }), {
        lines: [3, 4, 5],
        action: 'COMPARE',
        vars: vars(
          ['请求', String(k), 'active'],
          ['当前频次', String(from), 'pivot'],
          ['命中累计', String(hits), 'settled'],
        ),
        say: `${k} 在哈希表里，命中。它现在住在「频次 ${from}」这一层。LFU 的记账动作是：把它从频次 ${from} 的集合里摘出来，频次改成 ${from + 1}，再挂进上一层的集合。`,
      });

      hit.freq += 1;
      hit.born = (bornSeq += 1);
      hit.tone = 'active';
      fb.push('table', draw(`${k} 升到频次 ${hit.freq} 那一层`), {
        lines: [6, 7],
        action: 'MOVE',
        vars: vars(
          ['频次', `${from} → ${hit.freq}`, 'active'],
          ['minFreq', String(minFreq()), 'pivot'],
          ['命中', String(hits), 'settled'],
        ),
        say: `节点整体上移一层 —— 这就是「往上爬」。同时检查一件事：如果 ${k} 原来是 minFreq 那一层的最后一个，那 minFreq 就要顺手 +1，因为下面那层空了。这一步不做，之后找淘汰对象就会去找一个空层。`,
      });
      items.forEach((i) => { i.tone = 'default'; });
      lruStep(k);
      continue;
    }

    misses += 1;
    fb.push('table', draw(`查 ${k}：没装过`), {
      lines: [4],
      action: 'COMPARE',
      vars: vars(
        ['请求', String(k), 'active'],
        ['结果', '-1（未命中）', 'dead'],
        ['未命中累计', String(misses), 'swap'],
      ),
      say: `${k} 不在表里。要把它装进来 —— 柜子已经 ${CAP} 格的话，得先决定踢谁。LFU 的答案是：踢「频次最低那一层里最久没动的那个」。`,
    });

    if (items.length >= CAP) {
      const mf = minFreq();
      const victim = items.filter((i) => i.freq === mf).sort((a, b) => a.born - b.born)[0];
      const lruPeek = lru[lru.length - 1];
      items.forEach((i) => { i.tone = i === victim ? 'swap' : 'default'; });
      fb.push('table', draw(`满了：踢频次 ${mf} 层最左的 ${victim.k}`), {
        lines: [11],
        action: 'DELETE',
        vars: vars(
          ['淘汰对象', `${victim.k} : ${victim.v}`, 'swap'],
          ['它的频次', `${mf}（全场最低）`, 'pivot'],
          ['同层还有谁', '按「最久没动」排最左', 'compare'],
          ['淘汰累计', String((evicts += 1)), 'swap'],
        ),
        say: `minFreq = ${mf}，这一层里 ${victim.k} 是最久没被碰的那个，所以同频次打平时用 LRU 收尾 —— 这就是所谓的「LFU + LRU 二级淘汰」。注意 ${lruPeek}：如果是纯 LRU，此刻被踢的会是它，因为 ${lruPeek} 最久没被访问，尽管它的次数不一定最少。`,
      });
      lfuKicked.push(victim.k);
      items.splice(items.indexOf(victim), 1);
    }

    items.push({ id: `u${(seq += 1)}`, k, v, freq: 1, born: (bornSeq += 1), tone: 'visited' });
    fb.push('table', draw(`${k} : ${v} 从频次 1 开始`), {
      lines: [12],
      action: 'INSERT',
      vars: vars(
        ['新条目', `${k} : ${v}`, 'visited'],
        ['起始频次', '1', 'pivot'],
        ['minFreq', '强制回到 1', 'active'],
        ['占用', `${items.length} / ${CAP}`, items.length === CAP ? 'swap' : 'settled'],
      ),
      say: `新来的必然只有 1 次访问，所以落在「频次 1」层，同时 minFreq 必须重置为 1 —— 这一句最容易被漏掉：漏了的话，下一次淘汰会去踢一个高频老人，直接把热数据赶走。`,
    });
    items.forEach((i) => { i.tone = 'default'; });
    lruStep(k);
  }

  const diff = lfuKicked.filter((k, i) => lruKicked[i] !== k);
  fb.push('table', draw('两种淘汰策略的分歧点'), {
    lines: [11],
    action: 'HIGHLIGHT',
    vars: vars(
      ['LFU 踢掉', lfuKicked.length ? lfuKicked.join('、') : '无', 'swap'],
      ['LRU 会踢掉', lruKicked.length ? lruKicked.join('、') : '无', 'compare'],
      ['命中 / 未命中', `${hits} / ${misses}`, 'visited'],
    ),
    say: `同一串访问：LFU 踢掉 ${lfuKicked.length ? lfuKicked.join('、') : '没人'}，纯 LRU 会踢掉 ${lruKicked.length ? lruKicked.join('、') : '没人'}${diff.length ? `，分歧出现在 ${diff.join('、')} 身上` : ''}。LFU 的好处是一次偶发的全表扫描不会冲掉热数据（扫描到的 key 只有 1 次访问，马上就被踢）；代价是「历史功绩」会赖着不走 —— 一个曾经很热、现在没人用的 key 频次很高，新来的永远挤不掉它。`,
  });

  fb.push('table', draw('所以生产系统都用它的改良版'), {
    lines: [1, 11],
    action: 'HIGHLIGHT',
    vars: vars(
      ['经典缺陷', '老热数据赖着不走', 'dead'],
      ['补丁 1', '频次随时间衰减（aging）', 'visited'],
      ['补丁 2', '新数据先进「候选区」攒够次数才转正', 'pivot'],
      ['常见变体', 'TinyLFU / W-TinyLFU / 2Q / LFU+LRU', 'compare'],
    ),
    say: `工程上几乎不会用裸 LFU。Caffeine 用的是 W-TinyLFU：新条目先进一个小的窗口区（LRU 管理），攒够访问次数才被提升到主区（用 Count-Min Sketch 估算频次），既保住 LRU 的适应性，又保住 LFU 抗扫描。Redis 的 allkeys-lfu 则是给频次加了对数衰减。复杂度：get / put 都能做到 O(1)（频次桶 + 每桶一条双向链表），这正是 LeetCode 460 的考点。`,
  });

  return fb.build();
};
