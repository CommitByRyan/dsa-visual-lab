/**
 * 环形进度：conic-gradient 画软橙圆环，中心留白放百分比。
 * 不支持 conic-gradient 的老基础库会退化成纯色圆，不影响信息传达。
 */
import { Text, View } from '@tarojs/components';

interface Props {
  ratio: number;
  size?: number;
  label?: string;
  caption?: string;
}

export default function ProgressRing({ ratio, size = 92, label, caption }: Props) {
  const pct = Math.max(0, Math.min(100, Math.round(ratio)));
  const hole = Math.round(size * 0.68);
  return (
    <View
      className="flex items-center justify-center"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '999px',
        background: `conic-gradient(var(--primary) ${pct * 3.6}deg, var(--border) 0deg)`,
      }}
    >
      <View
        className="flex flex-col items-center justify-center"
        style={{
          width: `${hole}px`,
          height: `${hole}px`,
          borderRadius: '999px',
          backgroundColor: 'var(--card)',
        }}
      >
        <Text style={{ fontSize: '19px', fontWeight: '700', color: 'var(--foreground)' }}>
          {label ?? `${pct}%`}
        </Text>
        {caption ? (
          <Text style={{ fontSize: '10px', color: 'var(--muted-foreground)', marginTop: '2px' }}>{caption}</Text>
        ) : null}
      </View>
    </View>
  );
}
