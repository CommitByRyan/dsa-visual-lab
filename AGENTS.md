# 项目技术上下文

微信小程序（Taro 4.2 + React 18 + TS + Vite + Tailwind v4 + weapp-tailwindcss），H5 预览端口 3015。
数据结构与算法「状态帧动画」学习应用，25 个可视化单元 + 代码实验室（25 道例题 × Python/C++/Java 对照源码），进度只存本机，无后端、无登录。
⚠️ 小程序形态没有编译/判题环境，代码实验室只做「阅读 + 注释 + 语法着色 + 样例输出对拍」，不可宣称能运行或判题。

## Dependencies

- `zustand` —— 学习进度 / 收藏 / 播放偏好的状态管理，配合 `Taro.*StorageSync` 做本机持久化
- `@iconify-json/lucide` + `@egoist/tailwindcss-icons` —— 页面图标（模板已装，本项目大量使用）
- `taro-lucide-tabbar` —— 生成 TabBar 所需本地 PNG（微信 TabBar 不支持 SVG）

## Architecture

核心是「引擎与渲染解耦」的状态帧模型，改算法动画前先理解这条链路：

```
lib/content/nodes.ts (KnowledgeNode 元数据 + 数据集)
        │ id 一一对应
        ▼
lib/viz/generators/*.ts ──► FrameBuilder(lib/viz/builders.ts) ──► Frame[]
        每帧含完整 Stage 快照（nodes/edges 归一化坐标 0..1）
        ▼
pages/lab/index.tsx  只做一件事：切换当前帧下标 idx
        ▼
components/stage-canvas.tsx  绝对定位 View + CSS transition 渲染
components/frame-player.tsx  前进/后退/播放/调速/进度条/循环
components/step-explainer.tsx 讲解文案 + 变量监视 + 伪代码行高亮（可点击 → 跳代码实验室）
```

代码实验室是另一条独立数据链，与动画通过 `nodeId` + 「伪代码行号」关联：

```
lib/content/code-lab/types.ts  (Lang / LangCode / Problem / CodeLabEntry 契约)
        ▲ 每行源码 ≤56 字符（小程序不换行会被裁）
lib/content/code-lab/{linear-a,linear-b,lfu,tree,graph,sort,adv-dp}.ts  按模块拆分的例题数据
        ▼ index.ts 汇总 CODE_LAB / CODE_LAB_BY_NODE，并从 NODE_BY_ID 注入 pseudoLines
components/code-lab.tsx  例题卡 + 三语言胶囊 + 着色源码（可点击行 → 跳动画）+ 样例自测 + 判题缺口说明
        ▼
pages/node/index.tsx（伪代码卡下方内嵌 compact 版）
pages/code-lab/index.tsx（无 ?id → 模块目录；有 ?id → 单题阅读 + 上一题/下一题）
```

### 代码 ↔ 动画双向跳转

中间坐标系是**伪代码行号**（1 起），两侧都只跟它对齐，不互相认识：

- 动画侧：`Frame.lines` 已经记录「本步覆盖伪代码第几行」，播放页收 `?line=N` → `framesCovering()` 取第一个覆盖帧
- 代码侧：`LangCode.map`（源码行 → 伪代码行）是**可选精确锚点**；缺省时 `pseudoLineOf()` 按 `algoRangeOf()` 切出的「算法区」线性估算，I/O 驱动段返回 0（UI 显示「动画里没有对应步骤」）
- 全部逻辑集中在 `lib/content/code-lab/anim-link.ts`，URL 构造用 `labUrlByLine()` / `codeLabUrl()`
- 只有 LFU / LRU 写了精确 `map`，其余单元靠估算 —— 补锚点时只改例题数据，不动桥接层

### 语法着色

`lib/content/code-lab/highlight.ts` 是手写逐字符扫描器（小程序装不了 shiki/prism），产出 `Token[]`，颜色一律走 `app.css` 的 `--code-*` 七个 token。只按行处理，因此例题数据里的块注释必须写成行注释。

- `lib/viz/types.ts` 是全局契约（Tone / Shape / StageKind / Frame / KnowledgeNode），UI 层与生成器都必须严格对齐。
- `store/progress-store.ts` 除 store 外还导出派生纯函数（`statusOf` / `moduleProgress` / `heatSeries` / `streakDays` / `lastStudied`），页面直接调用，不再另建 selector。
- 页面：`index`(首页) / `map`(图谱) / `me`(我的) 为 tabBar；`node`(详情) / `lab`(播放器) / `code-lab`(代码实验室) 为 navigateTo 二级页。
- 视觉风格为「柔和有机」，所有颜色必须经 `app.css` 的语义 token（含 `--viz-*` 动画语义色、`--code-*` 代码着色）；`lib/viz/tone.ts` 把 Tone 映射成 `var(--viz-*)` 供 inline style 取色。

## What Didn't Work

- ❌ 树/图生成器每帧用 `buildBST(vals.slice(0,k))` 重建整棵树 → 节点 id 逐帧变化，渲染层无法做位置过渡（旋转表现为瞬移）→ 改为模块内可变 `TNode` + 自增 id，跨帧保持同一 id，每帧只重算布局。
- ❌ 画布元素尺寸按「同行元素个数的均分宽度」计算 → 一维数组等场景算出的宽度远大于真实间距，柱子互相压叠成一整块 → 改为按同排**最小归一化间距** `minRowGap()` 作为尺寸上限。
- ❌ Canvas 组件 / SVG 画连线 → H5 与小程序端兼容性差 → 连线用旋转细长条 View（`transformOrigin: 0 50%` + `rotate`）实现。
- ❌ emoji 当模块/节点图标 → 部分环境无 emoji 字体，显示成方框 → 改用 lucide 图标类名，集中在 `lib/icons.ts` 做 id→类名映射。
- ❌ 生成器里用 `ops.forEach(...)` 又在回调内写 `continue` → `TS1107: Jump target cannot cross function boundary`，且 tsc 才报、eslint 不报 → 需要 continue/break 的帧序列一律写 `for (const x of xs)`。
- ❌ 红黑树 `rotateLeft(root: RB, x: RB): RB` → 调用点传的是 `let root: RB | null`，TS2345 → 旋转函数的 root 必须收 `RB | null` 并返回 `RB | null`（旋转内部本就有 `if (!y) return root` 的空返回分支）。
- ❌ 行号映射直接按「源码总行数 / 伪代码总行数」等比估算 → 例题末尾的 `main` + 读入输出段被算进算法区，跳过去的伪代码行永远偏后 → 改为先用 `DRIVER` 正则从尾部切掉 I/O 段、从头部切掉 import 段，只在算法区内等比映射。
- ❌ 用 `meoo-cli read-browser-screenshot --path "/pages/xxx?id=yyy"` 验证二级页 → Taro H5 是 hash 路由，query 形式会被重定向回首页 → 必须写 `--path "/#/pages/xxx?id=yyy"`。

## Lessons

- 图标类名必须是**完整字面量**，所以 `lib/icons.ts` 里逐个写出 `i-lucide-xxx`，不能动态拼接；新增图标前先确认 `@iconify-json/lucide` 里存在该名字（`x-circle` 不存在，只有 `x`）。
- `FrameBuilder.push` 会深拷贝 nodes/edges，因此生成器可以放心 in-place 修改数组/树而不污染历史帧。
- 伪代码行号约定：`node.pseudocode` 的下标 +1 = `Frame.lines` 的值，两边必须同步改；`LangCode.map` 的值域也不能超过 pseudocode 行数，否则「跳到动画」找不到覆盖帧。
- 新增一个可视化单元要同时动五处：`nodes.ts` 元数据、`viz/generators/*.ts` + `generators/index.ts` 注册、`lib/icons.ts` 图标、`code-lab/*.ts` 例题、`code-lab/index.ts` 汇总顺序。
- `ScrollView` 上不能加水平 padding（子元素 `w-full` 会溢出），水平内边距放内部容器。
- 改过 `src/app.config.ts` 必须重启 `pnpm run dev`，否则 tabBar / pages 不生效。
- H5 预览的第三方依赖必须在 `config/index.ts` 的 `h5-optimize-deps-plugin` 里显式列进 `optimizeDeps.include`。若某个包（如 zustand）只被二级页面 import，vite 冷启动时不会发现它，首次进页面才触发「重新预打包 + 整页 reload」，旧代次依赖 chunk 与新代次 react chunk 混用后 React 实例为 null，报 `Cannot read properties of null (reading 'useCallback')`。判断依据：出错模块 URL 的 `?v=` 与 react chunk 的 `?v=` 不一致。
