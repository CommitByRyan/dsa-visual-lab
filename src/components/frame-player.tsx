/**
 * 时间旅行控制器：前进 / 后退 / 播放 / 调速 / 首尾跳转 / 进度条 / 循环。
 * 后退与跳跃都是直接取目标帧快照，因此无损。
 */
import { useEffect, useRef, useState } from 'react';
import { Slider, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { TONE } from '@/lib/viz/tone';

const SPEEDS = [0.5, 1, 2, 4];
const BASE_MS = 900;

interface Props {
  index: number;
  total: number;
  defaultSpeed: number;
  autoplay: boolean;
  onChange: (i: number) => void;
}

function Ctrl({
  icon,
  label,
  disabled,
  onClick,
  primary,
}: {
  icon: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <View
      className="flex flex-col items-center"
      style={{ opacity: disabled ? 0.35 : 1, padding: '6px 8px' }}
      onClick={disabled ? undefined : onClick}
    >
      <View
        className="flex items-center justify-center"
        style={{
          width: primary ? '52px' : '40px',
          height: primary ? '52px' : '40px',
          borderRadius: '999px',
          background: primary ? 'linear-gradient(135deg,#ff7f50,#ffa178)' : 'var(--muted)',
          boxShadow: primary ? '0 10px 22px -10px rgba(255,127,80,.85)' : 'none',
        }}
      >
        <View
          className={icon}
          style={{ width: '22px', height: '22px', color: primary ? '#ffffff' : 'var(--foreground)' }}
        />
      </View>
      <Text style={{ fontSize: '10px', fontWeight: '600', color: 'var(--muted-foreground)', marginTop: '3px' }}>{label}</Text>
    </View>
  );
}

export default function FramePlayer({ index, total, defaultSpeed, autoplay, onChange }: Props) {
  const [playing, setPlaying] = useState(autoplay);
  const [speed, setSpeed] = useState(defaultSpeed);
  const [loop, setLoop] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const atEnd = index >= total - 1;

  const stop = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => {
    if (!playing || total <= 1) {
      stop();
      return;
    }
    stop();
    timer.current = setTimeout(() => {
      if (index >= total - 1) {
        if (loop) onChange(0);
        else setPlaying(false);
      } else {
        onChange(index + 1);
      }
    }, BASE_MS / Math.max(0.25, speed));
    return stop;
  }, [playing, speed, index, total, loop, onChange]);

  // 页面切到后台立即停止自动播放，避免耗电与状态错乱
  useEffect(() => {
    const onHide = () => setPlaying(false);
    Taro.onAppHide?.(onHide);
    return () => {
      stop();
      Taro.offAppHide?.(onHide);
    };
  }, []);

  if (total <= 0) return null;

  const pct = total <= 1 ? 100 : Math.round((index / (total - 1)) * 100);

  return (
    <View style={{ backgroundColor: 'var(--card)', borderRadius: '28px', padding: '10px 14px 6px' }} className="shadow-warm">
      <View className="flex items-center" style={{ gap: '10px' }}>
        <Ctrl icon="i-lucide-chevrons-left" label="开头" disabled={index === 0} onClick={() => { setPlaying(false); onChange(0); }} />
        <Ctrl icon="i-lucide-chevron-left" label="上一步" disabled={index === 0} onClick={() => { setPlaying(false); onChange(Math.max(0, index - 1)); }} />
        <Ctrl
          icon={playing ? 'i-lucide-pause' : 'i-lucide-play'}
          label={playing ? '暂停' : '播放'}
          primary
          onClick={() => {
            if (atEnd && !playing) onChange(0);
            setPlaying((p) => !p);
          }}
        />
        <Ctrl icon="i-lucide-chevron-right" label="下一步" disabled={atEnd} onClick={() => { setPlaying(false); onChange(Math.min(total - 1, index + 1)); }} />
        <Ctrl icon="i-lucide-chevrons-right" label="结尾" disabled={atEnd} onClick={() => { setPlaying(false); onChange(total - 1); }} />
      </View>

      <View className="flex items-center" style={{ gap: '8px', marginTop: '4px' }}>
        <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', fontWeight: '700', width: '34px' }}>{pct}%</Text>
        <View className="flex-1">
          <Slider
            min={0}
            max={Math.max(1, total - 1)}
            step={1}
            value={index}
            blockColor="#ff7f50"
            activeColor="#ff7f50"
            backgroundColor="var(--border)"
            onChanging={(e) => {
              setPlaying(false);
              onChange(Math.max(0, Math.min(total - 1, Math.round(e.detail.value))));
            }}
            onChange={(e) => {
              onChange(Math.max(0, Math.min(total - 1, Math.round(e.detail.value))));
            }}
          />
        </View>
        <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', fontWeight: '700', width: '52px', textAlign: 'right' }}>
          {index + 1}/{total}
        </Text>
      </View>

      <View className="flex items-center justify-between" style={{ marginTop: '6px', gap: '6px' }}>
        <View className="flex items-center" style={{ gap: '6px' }}>
          {SPEEDS.map((s) => {
            const on = s === speed;
            return (
              <View
                key={s}
                onClick={() => setSpeed(s)}
                className="flex items-center justify-center"
                style={{
                  width: '40px',
                  height: '26px',
                  borderRadius: '999px',
                  backgroundColor: on ? TONE.active.fill : 'var(--muted)',
                }}
              >
                <Text style={{ fontSize: '11px', fontWeight: '700', color: on ? '#ffffff' : 'var(--muted-foreground)' }}>
                  {s}x
                </Text>
              </View>
            );
          })}
        </View>
        <View
          onClick={() => setLoop((l) => !l)}
          className="flex items-center"
          style={{ gap: '4px', padding: '4px 10px', borderRadius: '999px', backgroundColor: loop ? 'var(--accent)' : 'var(--muted)' }}
        >
          <View className="i-lucide-repeat" style={{ width: '14px', height: '14px', color: loop ? 'var(--mint-ink)' : 'var(--muted-foreground)' }} />
          <Text style={{ fontSize: '11px', fontWeight: '700', color: loop ? 'var(--mint-ink)' : 'var(--muted-foreground)' }}>循环</Text>
        </View>
      </View>
    </View>
  );
}
