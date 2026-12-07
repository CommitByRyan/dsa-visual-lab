# 数据结构看得见 · DSA Visual Lab

一个数据结构与算法学习应用：用「状态帧动画」拆解 25 个核心单元，并用 Python / C++ / Java 三份带注释实现对照讲解。

在线演示：<https://commitbyryan.github.io/dsa-visual-lab/>

![首页](docs/screenshots/home.png)

## 功能

- 25 个可视化单元，覆盖线性表、树、图、排序、查找与动态规划。
- 每一帧都是完整状态快照，支持前进、后退、拖动进度、播放、调速与循环。
- 代码实验室提供 25 道例题，Python / C++ / Java 三种语言逐行对照。
- 代码与动画通过伪代码行号双向跳转。
- 学习进度保存在本机，不依赖账号或后端。

![动画播放](docs/screenshots/lab-dynamic-array.png)

![代码实验室](docs/screenshots/code-lab.png)

## 技术栈

- Taro 4.2 + React 18 + TypeScript
- Vite + Tailwind CSS v4 + weapp-tailwindcss
- Zustand
- 微信小程序与 H5 双端构建

## 本地开发

```powershell
npx pnpm@9.0.0 install --frozen-lockfile
npx pnpm@9.0.0 run dev
```

H5 开发地址为 `http://localhost:3015`。

## 检查与构建

```powershell
npx pnpm@9.0.0 run validate
npx pnpm@9.0.0 run build:web
npx pnpm@9.0.0 run build:weapp
```

- H5 产物：`dist-web/`
- 微信小程序产物：`dist/`

## 发布流程

### H5 / GitHub Pages

`main` 分支每次推送都会触发 `.github/workflows/deploy-pages.yml`：

1. 安装依赖。
2. 运行 lint 与 TypeScript 检查。
3. 构建 H5。
4. 上传并部署到 GitHub Pages。

日常更新可直接运行：

```powershell
.\scripts\publish.ps1 "feat: 描述本次改动"
```

脚本只执行校验、构建、提交和普通推送，不会修改 Git 身份，也不会强推。

### 微信小程序

1. 修改 `project.config.json` 中的 `appid`，替换开发期占位值 `touristappid`。
2. 执行 `npx pnpm@9.0.0 run build:weapp`。
3. 在微信开发者工具中导入仓库根目录，构建目录使用 `dist/`。
4. 在开发者工具中预览或上传。

## 云端配置

当前 H5 默认使用占位云端配置，页面可正常浏览；判题服务会保持“未配置”状态并降级为本地样例对拍。

如需重新接入云端，在本地复制 `.env.example` 为 `.env` 并填写公开的 Supabase URL / anon key；GitHub Actions 则使用仓库变量 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`、`VITE_ONEDAY_APP_ID`、`VITE_SUPABASE_AUTH_STORAGE_KEY`。

不要提交 `.env`、service role key、判题执行密钥或其他私密凭据。

## 项目结构

```text
src/lib/content/nodes.ts      知识节点与模块元数据
src/lib/viz/generators/       各算法状态帧生成器
src/lib/content/code-lab/     三语言例题与行号映射
src/components/               动画、播放器、代码实验室组件
src/pages/                    小程序 / H5 页面
functions/                    可选 Supabase Edge Functions
migrations/                   可选数据库迁移
```

项目最初由 Meoo 项目 `qmvqcml8b5zh` 完整迁出，当前 GitHub 仓库是后续维护的主副本。
