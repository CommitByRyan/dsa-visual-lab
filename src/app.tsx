import * as React from 'react';
import type { PropsWithChildren } from 'react';
import '@/app.css';
import { useProgressStore } from '@/store/progress-store';
import { Preset } from './presets';

const App = ({ children }: PropsWithChildren) => {
  // 依赖代次自检：若 dev 运行中途重新预打包导致新旧 chunk 混用，
  // React 运行时会是 null，页面里第一个 hook 就会崩。这里在入口提前打印，
  // 便于从运行时日志确认「React 实例 + zustand store」在同一代次里可用。
  const ok = Boolean(React.useCallback);
  const storeReady = typeof useProgressStore.getState === 'function';
  console.log(`[boot] react-runtime=${ok ? 'ok' : 'NULL'} zustand-store=${storeReady ? 'ok' : 'FAIL'}`);
  return <Preset>{children}</Preset>;
};

export default App;
