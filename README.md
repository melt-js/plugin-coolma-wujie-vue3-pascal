# plugin-coolma-wujie-vue3-pascal

Coolma 的 3D 建筑查看器微应用，按 `_todo/2026-12-12-PascalEditor插件方案.md` 的 **P0 C 路线**落地：
`@pascal-app/viewer` 只读查看器 + Vite React 19 子应用 + wujie iframe 沙箱。

- 线上产物：https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html
- 宿主登记：`desktop-vue3/frontend/src/components/builtins/microAppViews.ts` → `plugin-coolma-wujie-vue3-pascal`（图标 `view_in_ar`）
- 包名沿用方案预留的 `plugin-coolma-wujie-vue3-pascal`；内部实际栈是 React 19 + R3F 9 + three 0.187，避免改动 Coolma 已有命名通道。

## P0 已做

| 项 | 落地 |
|---|---|
| 上游版本 | `@pascal-app/viewer/core/nodes@1.1.6`，对应上游 commit `013f87033b2809ca03dcd3be68a1b7e54f9419bb`（MIT） |
| 子应用 | Vite 5.4 + React 19.1 + `@react-three/fiber@9.8.2` + `@react-three/drei@10.7.9` |
| 渲染 | 查看器首选用 WebGPU；设备不支持时由查看器自身回退 WebGL（无独立 GPU 的云主机软件 WebGPU 约 5s 就绪，WebGL 回退约 15s） |
| 场景 | 自制最小场景：site + building + level + 北/西两面 3m 高墙 + 一个自制蓝色立方体，共 6 个构件 |
| 资产 | 只用 `public/pascal-assets/minimal-cube.gltf`（`scripts/gen-minimal-asset.mjs` 自制生成，无上游模型/贴图/HDRI/音效） |
| 外链 | 构建期把 `@pascal-app/viewer` / drei 的默认官方域名与公共解码器 URL 本地化；产物检查禁止 `editor.pascal.app`、`gstatic`、`jsdelivr`、`unpkg`、`esm.sh`、`cdnjs` 字面量；运行时测试断言零外部请求 |
| 交互 | `OrbitControls` 拖拽旋转、滚轮缩放、右键平移；初始机位 `[7.5, 5.2, -8.5]` 正对开口侧 |
| 生命周期 | 顶层只注册一次 `renderPlugin`；wujie `__WUJIE_MOUNT`/`__WUJIE_UNMOUNT` 中创建/销毁 React root，销毁时释放只读租约并清理 canvas |
| 许可 | `public/LICENSE.md` 随产物分发；来源记录在 `provenance/upstream-source.json` |

P0 **不做**：编辑、选区、画墙/放家具、保存/打开、Pascal 官方编辑器 UI、上游资产库、DEMO 路由集成、保存文件到 Coolma 文档。

## 开发与验证

```bash
# 安装（在 coolma-all 根目录；使用仓库既有 pnpm store）
pnpm install --store-dir /home/user/.local/share/pnpm/store/v11 --filter @melt-js/plugin-coolma-wujie-vue3-pascal...

# 独立开发（默认 http://127.0.0.1:5210/index.html）
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal dev

# 构建 + 产物门禁（跑之前先构建）
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal build
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal check:dist

# 独立页浏览器用例（跑 dist 产物）
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/local/bin/chromium pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:browser

# 真实 wujie 宿主 harness（跑 dist 产物：挂载、销毁、resize、10 次反复挂载）
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/local/bin/chromium pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:host
```

独立页用例：

1. 自制场景与 `minimal-cube.gltf` 加载成功，WebGPU 就绪，零第三方请求；
2. 拖拽旋转、滚轮缩放后画面变化（相机控制真实生效）；
3. 截图非空白（墙面、阴影与蓝色立方体可见）。

宿主 harness 用真实 wujie（`alive:false`、`sync:false`）验证：shadow 内 canvas 有真实尺寸、样式不污染宿主、resize 跟随、销毁后再挂载、连续 10 次挂载/销毁无报错。

## 资产与构建注意

- `scripts/gen-minimal-asset.mjs` 生成 `public/pascal-assets/minimal-cube.gltf`：一个底边 y=0 的 1×1×1 立方体，24 顶点 + 法线 + 索引内嵌 base64，无外部依赖。
- 资产地址用 `new URL('../pascal-assets/', import.meta.url)`：dev 下落到 `/pascal-assets/`，构建后落到 `dist/pascal-assets/`，在 Pages 子路径 / wujie 沙箱里都无需写死 origin。
- 查看器 `Viewer` 的 `daylight=false`、`disablePostFx` 为 P0 减负；`setTextures(true)` 保留自制 glTF 的蓝色材质。
- 上游 npm 包 `viewer-config.js` 和 drei `Gltf.js` 的默认外链由 `vite.config.ts` 的 `localizePascalDefaults` 替换；若升级上游包需重新核对替换点（`check:dist` 会兜底）。
- 打包产物约 7.2 MB（主 entry 约 5.1 MB min / 1.59 MB gzip，另有查看器按需 renderer/system 分片 + 解码器 wasm），P0 接受；P1 可再按路由拆包。

## 发布（GitHub Pages）

```bash
cd plugin-coolma-wujie-vue3-pascal
npx vite build && node scripts/prepare-pages.mjs && node scripts/check-dist.mjs
node scripts/publish-pages.mjs --repo melt-js/plugin-coolma-wujie-vue3-pascal
node scripts/check-online.mjs https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html
```

## P1 候选项（待确认后另开）

- 接入 Pascal 官方编辑器壳/编辑模式（需要更大范围评估 React 19 与编辑器 UI 的依赖、资产与许可）。
- 场景数据源：Coolma 文档保存/加载、替换自制资产为业务资产。
- 大场景性能：WebGPU 设备能力探测、按需拆包、渲染预算。
