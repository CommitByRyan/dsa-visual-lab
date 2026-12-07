/**
 * 柔和有机风格的背景装饰：缓慢形变的彩色泡泡，纯装饰，不拦截点击。
 */
import { View } from '@tarojs/components';

type Tint = 'peach' | 'mint' | 'lilac' | 'butter';

const TINTS: Record<Tint, string> = {
  peach: 'rgba(255, 179, 138, .55)',
  mint: 'rgba(186, 240, 216, .6)',
  lilac: 'rgba(221, 160, 221, .38)',
  butter: 'rgba(255, 209, 102, .42)',
};

interface Props {
  tint?: Tint;
  size?: number;
  left?: number;
  top?: number;
  right?: number;
  delay?: number;
}

export default function SoftBlob({ tint = 'peach', size = 160, left, top, right, delay = 0 }: Props) {
  return (
    <View
      className="organic-blob animate-blob absolute"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: TINTS[tint],
        left: left === undefined ? undefined : `${left}px`,
        right: right === undefined ? undefined : `${right}px`,
        top: top === undefined ? undefined : `${top}px`,
        filter: 'blur(2px)',
        animationDelay: `${delay}s`,
        pointerEvents: 'none',
      }}
    />
  );
}
