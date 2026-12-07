/**
 * 数据集设置弹层：允许用户改输入数据后重新生成帧序列。
 * 数字类校验（整数、2~12 个、绝对值 ≤ 999）失败时即时提示且不生效。
 */
import { useEffect, useState } from 'react';
import { Input, Picker, ScrollView, Text, View } from '@tarojs/components';
import type { KnowledgeNode, NodeInput } from '@/lib/viz/types';

interface Props {
  node: KnowledgeNode;
  input: NodeInput;
  open: boolean;
  onClose: () => void;
  onApply: (patch: Partial<NodeInput>) => void;
}

function parseNumbers(raw: string): { ok: boolean; value?: number[]; error?: string } {
  const parts = raw.trim().split(/[\s,，、]+/).filter(Boolean);
  if (parts.length < 2) return { ok: false, error: '请输入至少 2 个数字，用空格隔开' };
  if (parts.length > 12) return { ok: false, error: `目前 ${parts.length} 个了，最多 12 个才看得清` };
  const out: number[] = [];
  for (const p of parts) {
    if (!/^-?\d+$/.test(p)) return { ok: false, error: `「${p}」不是整数，只支持整数哦` };
    const n = Number(p);
    if (Math.abs(n) > 999) return { ok: false, error: `「${p}」太大了，绝对值请在 999 以内` };
    out.push(n);
  }
  return { ok: true, value: out };
}

function parseWords(raw: string): { ok: boolean; value?: string[]; error?: string } {
  const parts = raw.trim().toLowerCase().split(/[\s,，、]+/).filter(Boolean);
  if (parts.length < 2) return { ok: false, error: '请输入至少 2 个单词，用空格隔开' };
  if (parts.length > 6) return { ok: false, error: '最多 6 个单词，再多就挤不下了' };
  for (const p of parts) {
    if (!/^[a-z]{1,8}$/.test(p)) return { ok: false, error: `「${p}」只能是 1~8 个英文字母` };
  }
  return { ok: true, value: parts };
}

export default function DatasetSheet({ node, input, open, onClose, onApply }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [presetIdx, setPresetIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    setError('');
    setPresetIdx(0);
    if (node.inputKind === 'numbers') setText(input.numbers.join(' '));
    else if (node.inputKind === 'words') setText(input.words.join(' '));
  }, [open, node.inputKind, input.numbers, input.words]);

  if (!open) return null;

  const submit = () => {
    if (node.inputKind === 'numbers') {
      const r = parseNumbers(text);
      if (!r.ok) return setError(r.error ?? '输入不合法');
      onApply({ numbers: r.value });
    } else if (node.inputKind === 'words') {
      const r = parseWords(text);
      if (!r.ok) return setError(r.error ?? '输入不合法');
      onApply({ words: r.value });
    }
    onClose();
  };

  const applyPreset = (idx: number) => {
    const p = node.presets[idx];
    if (!p) return;
    onApply(p.input);
    onClose();
  };

  return (
    <View
      style={{ position: 'fixed', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(77,70,63,.42)', zIndex: 90 }}
      onClick={onClose}
    >
      <View
        className="organic-card"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'var(--card)',
          padding: '18px 16px 24px',
          maxHeight: '76%',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <View className="flex items-center justify-between">
          <Text style={{ fontSize: '17px', fontWeight: '700', color: 'var(--foreground)' }}>换个数据看看</Text>
          <View className="organic-pill flex items-center justify-center" style={{ width: '30px', height: '30px', backgroundColor: 'var(--muted)' }} onClick={onClose}>
            <View className="i-lucide-x" style={{ width: '16px', height: '16px', color: 'var(--muted-foreground)' }} />
          </View>
        </View>
        <Text style={{ fontSize: '12px', color: 'var(--muted-foreground)', marginTop: '4px' }}>
          改完会重新生成全部步骤，并从第 1 步开始播放。
        </Text>

        <ScrollView scrollY style={{ maxHeight: '320px' }}>
          {node.inputKind === 'numbers' || node.inputKind === 'words' ? (
            <View style={{ marginTop: '14px' }}>
              <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--foreground)' }}>
                {node.inputKind === 'numbers' ? '整数序列（空格隔开，2~12 个）' : '英文单词（空格隔开，2~6 个）'}
              </Text>
              <View className="organic-card" style={{ backgroundColor: 'var(--muted)', padding: '12px 14px', marginTop: '8px' }}>
                <Input
                  className="w-full"
                  style={{ backgroundColor: 'transparent', fontSize: '15px', color: 'var(--foreground)' }}
                  value={text}
                  placeholder={node.inputKind === 'numbers' ? '5 3 8 1 9 2 7' : 'cat car dog'}
                  placeholderStyle="color:var(--muted-foreground)"
                  onInput={(e) => {
                    setText(e.detail.value);
                    setError('');
                  }}
                />
              </View>
              {error ? (
                <Text style={{ fontSize: '12px', color: 'var(--destructive)', marginTop: '6px', display: 'block' }}>{error}</Text>
              ) : null}
              <View
                className="organic-pill flex items-center justify-center"
                style={{ marginTop: '14px', height: '46px', background: 'linear-gradient(135deg,#ff7f50,#ffa178)' }}
                onClick={submit}
              >
                <Text style={{ fontSize: '15px', fontWeight: '700', color: '#ffffff' }}>用这组数据重跑</Text>
              </View>
            </View>
          ) : null}

          {node.presets.length > 0 ? (
            <View style={{ marginTop: '18px' }}>
              <Text style={{ fontSize: '12px', fontWeight: '700', color: 'var(--foreground)' }}>
                {node.inputKind === 'graph' ? '选一张图' : node.inputKind === 'dp' ? '选一组物品' : '或者用预置样例'}
              </Text>
              {node.presets.map((p, i) => (
                <View
                  key={p.label}
                  className="flex items-center justify-between"
                  style={{
                    backgroundColor: 'var(--muted)',
                    borderRadius: '18px',
                    padding: '12px 14px',
                    marginTop: '8px',
                  }}
                  onClick={() => applyPreset(i)}
                >
                  <Text style={{ fontSize: '14px', fontWeight: '600', color: 'var(--foreground)' }}>{p.label}</Text>
                  <View className="i-lucide-chevron-right" style={{ width: '16px', height: '16px', color: 'var(--muted-foreground)' }} />
                </View>
              ))}
              {node.inputKind === 'graph' || node.inputKind === 'dp' ? (
                <Picker
                  mode="selector"
                  range={node.presets.map((p) => p.label)}
                  value={presetIdx}
                  onChange={(e) => applyPreset(Number(e.detail.value))}
                >
                  <View className="flex items-center justify-center" style={{ height: '40px', marginTop: '10px' }}>
                    <Text style={{ fontSize: '13px', color: 'var(--primary)', fontWeight: '700' }}>用滚轮挑一个</Text>
                  </View>
                </Picker>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}
