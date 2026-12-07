/**
 * LRU 缓存：哈希表定位 + 双向链表维护「谁最近被碰过」
 *
 * 画布上固定 cap 个槽位（下标 0 = 最近使用），节点用稳定 id，
 * 于是一次「提到队头」在画面上表现为整串泡泡平滑地往右挪一格。
 */
import type { Generator, Tone, VizEdge, VizNode } from '../types';
import { FrameBuilder, edge, node, stage, vars } from '../builders';

interface Slot {
  id: string;
  k: number;
  v: number;
  tone: Tone;
}

export const lruViz: Generator = ({ numbers }) => {
  const fb = new FrameBuilder();
  const cap = 3;
  const ops = numbers.slice(0, 7).map((k, i) => ({ k, v: (i + 1) * 10 }));
  /** order[0] = 最近使用（MRU），末尾 = 最久未用（淘汰候选） */
  const order: Slot[] = [];
  let seq = 0;
  let hits = 0;
  let misses = 0;
  let evicts = 0;

  const draw = (caption?: string) => {
    const nodes: VizNode[] = [];
    const edges: VizEdge[] = [];
    for (let i = 0; i < cap; i += 1) {
      const it = order[i];
      nodes.push(
        node(it ? it.id : `slot${i}`, it ? `${it.k} : ${it.v}` : '空位', (i + 0.5) / cap, 0.4, 'bubble', {
          tone: it ? it.tone : 'dead',
          sub: i === 0 ? '最近使用' : it && i === order.length - 1 ? '淘汰候选' : undefined,
        }),
      );
    }
    for (let i = 0; i < order.length - 1; i += 1) {
      edges.push(edge(order[i].id, order[i + 1].id, { tone: order[i].tone === 'default' ? 'default' : order[i].tone, weight: 2 }));
    }
    nodes.push(node('mru', '链表头', 0.5 / (cap * 2), 0.78, 'label', { tone: 'active' }));
    nodes.push(node('lru', '链表尾', 1 - 0.5 / (cap * 2), 0.78, 'label', { tone: 'dead' }));
    nodes.push(
      node(
        'map',
        order.length ? `哈希表 ${order.map((s) => s.k).join(' ')}` : '哈希表（空）',
        0.5,
        0.12,
        'label',
        { tone: 'visited' },
      ),
    );
    return stage('list', nodes, edges, caption);
  };

  fb.push('list', draw('一个只能装 3 件的小柜子'), {
    lines: [1],
    action: 'HIGHLIGHT',
    vars: vars(
      ['容量', String(cap), 'pivot'],
      ['命中', '0', 'settled'],
      ['未命中', '0', 'dead'],
      ['淘汰', '0', 'swap'],
    ),
    say: 'LRU = Least Recently Used，「谁最久没被碰过就先踢掉谁」。它是哈希表 + 双向链表的拼接：哈希表负责「秒找到」，链表负责「记住谁最新」。操作系统的页缓存、Redis 的 maxmemory-policy、图片加载库的内存池，全是这套。',
  });

  for (const { k, v } of ops) {
    const found = order.find((s) => s.k === k);

    if (found) {
      order.forEach((s) => { s.tone = 'default'; });
      found.tone = 'compare';
      hits += 1;
      fb.push('list', draw(`查 ${k}：命中了`), {
        lines: [2, 3],
        action: 'COMPARE',
        vars: vars(['请求', String(k), 'active'], ['哈希定位', `k % ${cap} → 直接拿到节点指针`, 'visited'], ['命中累计', String(hits), 'settled']),
        say: `哈希表里存的是「key → 链表节点地址」，所以找 ${k} 不需要遍历链表，一次哈希就拿到了节点本身 —— 这是 O(1) 的第一半。`,
      });

      const idx = order.indexOf(found);
      order.splice(idx, 1);
      order.unshift({ ...found, tone: 'active' });
      fb.push('list', draw(`${k} 被提到最前面`), {
        lines: [4],
        action: 'MOVE',
        vars: vars(['提到队头', `${k} : ${found.v}`, 'active'], ['原来位置', `第 ${idx} 格`, 'compare'], ['命中', String(hits), 'settled']),
        say: `命中之后必须做一件事：把 ${k} 挪到链表头，宣告「它刚刚被用过」。双向链表能 O(1) 摘掉中间节点，靠的就是节点自己揣着 prev / next —— 只有数组的话，这里得整体搬一遍。`,
      });
      order.forEach((s) => { s.tone = 'default'; });
      continue;
    }

    misses += 1;
    order.forEach((s) => { s.tone = 'default'; });
    fb.push('list', draw(`查 ${k}：柜子里没有`), {
      lines: [2, 5],
      action: 'COMPARE',
      vars: vars(['请求', String(k), 'active'], ['结果', '-1（未命中）', 'dead'], ['未命中累计', String(misses), 'swap']),
      say: `${k} 不在哈希表里，未命中。接下来要把它装进去 —— 但如果柜子已经满了，就得先决定扔掉谁。`,
    });

    const created: Slot = { id: `x${(seq += 1)}`, k, v, tone: 'visited' };
    if (order.length >= cap) {
      const victim = order[order.length - 1];
      order.forEach((s) => { s.tone = s === victim ? 'swap' : 'default'; });
      fb.push('list', draw(`满了：链表尾的 ${victim.k} 要出局`), {
        lines: [6],
        action: 'DELETE',
        vars: vars(['淘汰对象', `${victim.k} : ${victim.v}`, 'swap'], ['为什么是它', '它在链表尾 = 最久没被碰过', 'compare'], ['淘汰累计', String((evicts += 1)), 'swap']),
        say: `容量只剩 ${cap} 格，必须腾位置。链表尾那个 ${victim.k} 是「最久未使用」的 —— 它上一次被碰到已经过去最久了，赌它短期内不会再被用到，踢掉。这就是 LRU 的全部哲学。`,
      });
      order.pop();
    }
    order.unshift(created);
    fb.push('list', draw(`${k} : ${v} 插到队头`), {
      lines: [7],
      action: 'INSERT',
      vars: vars(['新条目', `${k} : ${v}`, 'visited'], ['占用', `${order.length} / ${cap}`, order.length === cap ? 'swap' : 'settled'], ['未命中', String(misses), 'dead']),
      say: `新节点挂到链表头，同时在哈希表里记一份 ${k} → 节点。此后它就成了「最新」的那一个，离被淘汰最远。`,
    });
    order.forEach((s) => { s.tone = 'default'; });
  }

  fb.push('list', draw('两个 O(1) 拼成一个缓存'), {
    lines: [8],
    action: 'HIGHLIGHT',
    vars: vars(
      ['get', 'O(1)', 'settled'],
      ['put', 'O(1)', 'settled'],
      ['空间', `O(${cap})`, 'compare'],
      ['命中 / 未命中 / 淘汰', `${hits} / ${misses} / ${evicts}`, 'visited'],
    ),
    say: `整趟跑下来：命中 ${hits} 次、未命中 ${misses} 次、淘汰 ${evicts} 次。get 和 put 都是常数时间，代价是每个条目要多存两个指针。Python 的 OrderedDict.move_to_end、C++ 手写 list + unordered_map、Java 的 LinkedHashMap(accessOrder=true)，都是同一套结构。`,
  });

  fb.push('list', draw('命中率取决于访问模式'), {
    lines: [8],
    action: 'HIGHLIGHT',
    vars: vars(['命中率', `${Math.round((hits / (hits + misses || 1)) * 100)}%`, 'settled'], ['适合', '有明显时间局部性的访问', 'visited'], ['不适合', '随机 / 循环扫描（LRU 会全灭）', 'dead']),
    say: `这组数据命中率 ${Math.round((hits / (hits + misses || 1)) * 100)}%。LRU 赌的是「刚用过的还会再用」：热点数据场景很准，但遇到一次全表扫描就会把热数据全冲掉 —— 所以生产系统常改用 LFU 或 2Q、TinyLFU 这类变体。`,
  });
  return fb.build();
};
