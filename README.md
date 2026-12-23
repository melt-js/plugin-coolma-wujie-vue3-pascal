# plugin-coolma-wujie-vue3-pascal

Coolma 的 3D 建筑编辑器微应用（P5.2：本地家具/材质目录 + 3D ghost 预览 + 公共 AI 桥），按 `_todo/2026-12-12-PascalEditor插件方案.md` 推进：
`@pascal-app/editor` 完整编辑器（精简自托管形态）+ **Vite 5 + React 19 单入口 SPA**，Wujie 直接装载根目录 `index.html`。

- 线上独立页 / Wujie 入口（同一个）：https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html
- 宿主登记：`desktop-vue3/frontend/src/components/builtins/microAppViews.ts` → `plugin-coolma-wujie-vue3-pascal`（名称「3D 建筑编辑器」，图标 `view_in_ar`）；宿主 `.env.production` 直接指向根 `index.html`
- 旧 `wujie.html` 同源 iframe 壳已移除；所有 `plugin-coolma-wujie-*` 现在都遵循「根目录 `index.html` 单入口」惯例

## 架构与迁移要点

| 项 | 落地 |
|---|---|
| 上游版本 | `@pascal-app/editor@1.1.5` + `@pascal-app/core/viewer/nodes@1.1.6`，对应上游 commit `013f87033b2809ca03dcd3be68a1b7e54f9419bb`（MIT） |
| 构建形态 | Vite 5.4.21，`base: '/plugin-coolma-wujie-vue3-pascal/'`，`index.html` 根入口 + `src/main.tsx`；`inlineDynamicImports: true` 打成单 JS 包，规避 Rollup 跨 chunk 循环依赖与 Pages 503 下动态 chunk 失败 |
| Next 兼容层 | `src/shims/next-image.tsx`、`next-image-config.ts`、`next-image-config-context.ts`、`next-match-remote-pattern.ts` 通过 Vite alias 替换上游 `next/image` 与 `next/dist/shared/lib/image-config*`；`stream` 别名到 `stream-browserify`，入口内联 `window.global = window` |
| 上游同步 | 保留上游源码与 `scripts/localize-deps.mjs` 构建前幂等 patch（外链/解码器/图标/材质贴图 UI/资产白名单/物品目录/节点缩略图等）；每次 localize 会把打补丁后的 `@pascal-app/editor/src` 复制到 gitignore 的 `.pascal-editor/`（复用 pnpm 依赖软链）并由 Vite alias 指向，避免 node_modules 内 raw TSX 在 dev 下 `?v=` 分裂出两份 store；后续既可跟 `@pascal-app/*` 升级，也可在 `components/`、`lib/` 里自行大改 AI 能力 |
| 场景 | 精简自托管：仅 `builtinPlugin` + 本地最小场景（site + building + level + 北/西两面 3m 墙 + 自制立方体，共 6 节点）；不接官方登录/API/scene store 与 8 个外部 GitHub plugin |
| 持久化 | `EditorApp` 接管 `onLoad/onSave`：宿主内直接经 Wujie bus 转发到 Coolma 宿主存储（SQLite settings，key `microapp:pascal:scene:main`）；独立页回退 localStorage key `pascal-editor-p1-local-scene`；保存失败保留旧数据、进入 error 状态并支持重试 |
| Wujie 桥接 | `lib/wujieBus.ts` 直连 `window.$wujie.bus`（requestId/ok/result/error 关联、`$on/$off/$emit`、超时与不可用错误码）；`sceneStorage` 走 `microapp:storage:*`（8s）、`assetStorage` 走 `microapp:asset:*`（60s）、`aiBridge` 走 `libs-ai` 的 `channel:'bus'`（`microapp:ai:chat:*`，65s）；无 `$wujie.bus` 时分别降级 localStorage / data URL / `AI_NO_BRIDGE` |
| 入口守卫与 SW | `index.html` 内联启动守卫：注册 `pascal-sw.js`（同源 GET 502/503/504 最多 7 次退避重试，仅本插件路径，不缓存不改写）、捕获脚本/样式失败与 `ChunkLoadError`、20s 未就绪自动刷新（`sessionStorage` `pascal:boot-retry` 最多 4 次）、就绪清除；旧 iframe 握手已删除 |
| 资产与本地化 | 仅用自制 `public/pascal-assets/minimal-cube.gltf` 与本地家具 catalog（24 个自制低模 glTF + `thumb.svg`）；`public/icons/` 占位图标；`public/pascal-assets/sfx/` 36 个静音 mp3；three 解码器复制到本地；Iconify 图标本地化为 `lib/iconify-local.ts`；零外链（`check:dist` 守门） |
| 许可 | `public/LICENSE.md` 随产物分发；来源记录在 `provenance/upstream-source.json` |

## 能力清单

- **编辑与渲染**：场景树/属性面板、2D 平面图与 3D 视图切换、中键旋转/滚轮缩放；WebGPU 主路径，软件 WebGPU 下自动 `setTextures(false)` 切单色 studio 避免灰屏。
- **物品目录**：手动「物品」面板与 AI 目录工具共用 `lib/localCatalog.ts` 的 24 件本地家具（双人床/沙发/橱柜/卫浴等，按 furniture/kitchen/appliance/bathroom 分类）；`localize-deps.mjs` 将上游 `catalog-items.tsx` 替换为本地目录代理，节点图标走 `resolveCdnUrl`，面板与放置全程无 Supabase 外链；选中条目后在 3D 视图点击地面即创建本地 ItemNode 并加载 `pascal-assets/catalog/<id>.gltf`。
- **材质贴图**：`localize-deps.mjs` 给上游 `material-properties-editor.tsx` 增补 Textures 区（Base color / Normal map / Bump map 选择、预览、Clear、Repeat X/Y、Scale），写回 `MaterialSchema.texture`。
- **宿主资产目录**：`coolma-asset://pascal/<file>` 短 URL + 宿主 `microapp:asset:*` 桥；支持材质贴图、参考图、GLB/GLTF 上传；独立页回退 IndexedDB/data URL。
- **AI 增强（P5.2）**：`libs-ai` 统一宿主 AI 桥；`EditorAiPanel` 以 `id:'ai'` 侧栏 tab 内嵌列 + 可拖分割条接入（非弹框/抽屉）；20 个白名单工具（只读 6 + 写 14，含 `run_batch` 最多 16 步、目录工具 `search_assets/search_materials/place_items/furnish_room`）；严格 JSON + Zod 校验、场景指纹防陈旧、候选先预览「应用/取消」、`runAsSettledSceneStep` 合并为单个撤销步；3D ghost 高亮（青=新建、琥珀=修改、红=删除）叠加在 Viewer；统一错误码与中文提示；独立页禁用输入并显示「未连接 Coolma 宿主」。
- **AI 协议**：`AI_NO_BRIDGE` / `AI_NOT_CONFIGURED` / `AI_TIMEOUT` / `AI_TRUNCATED` / `AI_BAD_RESPONSE` / `AI_TOOL_NOT_ALLOWED` / `AI_INVALID_INPUT` / `AI_APPLY_STALE`；不保存模型 key/baseURL、不直连模型域名（`check:dist` 禁止模型域名与 key 字面量）。
- **PDF/打印**：保留上游 `print-shell-compiler-manifold.worker`（Vite 产物到 `dist/assets/`）与本地字体/ICC 资源。

## 开发与验证

```bash
# 安装（在 coolma-all 根目录；使用仓库既有 pnpm store）
pnpm install --store-dir /home/user/.local/share/pnpm/store/v11 --filter @melt-js/plugin-coolma-wujie-vue3-pascal...

# 独立开发（Vite dev）：http://127.0.0.1:5210/plugin-coolma-wujie-vue3-pascal/index.html
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal dev

# 构建（localize-deps → Vite build → dist）+ 补 Pages 文件 + 产物门禁
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal build
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal prepare:pages
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal check:dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/home/user/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal check:perf

# 独立页浏览器用例（跑 dist 产物 7 条）
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/home/user/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:browser

# AI 协议纯函数单测（22 条）
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:unit

# 真实 wujie 宿主 harness（13 条：挂载/隔离/resize/存储/资产/AI 候选/撤销/目录工具）
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/home/user/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:host
```

### 最近验证结果（2026-12-23，物品目录本地化与 dev 单实例修复后）

- `npm run build` 成功：6352 modules，约 1m27s；`dist` 145 文件 / 15.5 MB（单 JS 包 13.59 MB minified / gzip 4.19 MB，CSS 183.79 KB）。
- `check:dist` 通过：新增禁止 `supabase.co` 字面量；无 `wujie.html` / `_next` 残留、无外链、自制资产与本地家具 catalog 齐全、SW 与启动守卫在 `index.html` 中。
- `check:perf` 通过：`resourceRequests`: 47；`readyMs`: 3528；`loadedMs`: 8011（预算 dist 18MB / JS 14MB / requests 150 / ready 4500 / loaded 10000）。
- `test:unit`: 22 passed；`test:browser`: 7 passed（新增物品面板本地目录 + 选中沙发点击画布放置 + 零外链 + 无 404）；`test:host`: 13 passed。
- Vite dev 修复：`@pascal-app/editor` 的 raw src 从 node_modules 直接加载会让内部相对导入带 `?v=<browserHash>` 而入口/动态导入不带，造成 `use-editor` 两份实例、侧栏点击不生效；改为 localize 复制到 `.pascal-editor/` 并 alias，同时 `optimizeDeps.exclude: ['@pascal-app/editor']`（`@pascal-app/nodes` 仍预构建，其工具 chunk 对 `@pascal-app/editor` 的 bare import 统一解析到 vendor 单实例）；dev 侧栏切换、物品目录与手动放置已验证。
- 线上发布：gh-pages 提交 `4852933c744d7007898b70a1ca9a6d652031410d`，https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html 线上验收通过（物品面板本地目录、沙发放置、零外链/无 404）。

## 构建与兼容注意

- 软件 WebGPU/无独立 GPU 环境：Playwright Chromium 需要 `--enable-unsafe-swiftshader --use-angle=swiftshader --enable-unsafe-webgpu --enable-features=Vulkan --use-vulkan=swiftshader`；软件渲染会自动降到单色模式，属预期行为。
- 3D 旋转用鼠标**中键**拖拽，滚轮缩放；默认选择工具下左键拖拽不旋转。
- Vite 产物依赖绝对子路径 `/plugin-coolma-wujie-vue3-pascal/...`，不能以 `file://` 直接打开。
- Vite dev 的 `optimizeDeps.include` 固定包含 `howler` 与 `@react-three/drei`，并 `exclude: ['@pascal-app/editor']`；上游 editor 的 raw src 由 `localize-deps.mjs` 复制到 `.pascal-editor/` 后走应用模块图（避免 `?v=` 导致双 store 实例），其依赖通过 `.pascal-editor/node_modules` 软链复用 pnpm 隔离目录。后续升级上游若新增 CJS 依赖需同步加入 `include`（构建产物不受影响）。
- Vite build 默认 2GB 堆会在 Rollup 渲染阶段 OOM，`package.json` 的 build 已带 `--max-old-space-size=6144`。
- 升级 `@pascal-app/*` 后需重新核对 `scripts/localize-deps.mjs` 的 patch 点、`src/shims/*`（next/image 兼容面）与 `public/pascal-assets/decoders` 版本，`check:dist` 与 e2e 零外链会兜底。

## 发布（GitHub Pages）

```bash
cd plugin-coolma-wujie-vue3-pascal
pnpm build
node scripts/prepare-pages.mjs
node scripts/check-dist.mjs
node scripts/publish-pages.mjs --repo melt-js/plugin-coolma-wujie-vue3-pascal
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/home/user/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome node scripts/check-online.mjs https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html
```

发布验收会断言旧 `wujie.html` 已不可访问（返回 200 则失败）。

## 未做 / 后续候选

- 真机 Electron 宿主 + 真实模型端到端调用/超时验收（云主机 harness 用 mock AI 桥验证协议/UI/写入）；多层 ghost 真实场景视觉校验。
- 多项目管理与导入/导出（当前单场景 key）；接入宿主文档库/资源库；资产孤儿回收。
- 补齐 zh-CN 翻译与中英文一致；AI 会话持久化；streaming/取消协议；`create_room` 等进入批处理。
- 公网真实 GPU 设备（Windows 独显/核显、macOS）性能与 WebGPU 真机验收。
