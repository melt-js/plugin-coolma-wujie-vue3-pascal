# plugin-coolma-wujie-vue3-pascal

Coolma 的 3D 建筑编辑器微应用（P5.1，含本地家具/材质目录工具与 3D ghost 候选预览），按 `_todo/2026-12-12-PascalEditor插件方案.md` 推进：
`@pascal-app/editor` 完整编辑器（精简自托管形态）+ Next 16 App Router 静态导出 + wujie 入口壳。

- 线上独立页：https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html
- 线上 wujie 入口（Coolma 宿主使用）：https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/wujie.html
- 宿主登记：`desktop-vue3/frontend/src/components/builtins/microAppViews.ts` → `plugin-coolma-wujie-vue3-pascal`（名称「3D 建筑编辑器」，图标 `view_in_ar`）
- 包名沿用方案预留的 `plugin-coolma-wujie-vue3-pascal`；内部实际栈是 Next 16 静态导出 + React 19 + `@pascal-app/editor`，不走 Vue。

## P1 已做

| 项 | 落地 |
|---|---|
| 上游版本 | `@pascal-app/editor@1.1.5` + `@pascal-app/core/viewer/nodes@1.1.6`，对应上游 commit `013f87033b2809ca03dcd3be68a1b7e54f9419bb`（MIT） |
| 构建形态 | Next 16.4.6 App Router，`output: 'export'`、`basePath: '/plugin-coolma-wujie-vue3-pascal'`、`images.unoptimized`、`transpilePackages` 含 core/viewer/editor/nodes/three；标准 Turbopack 构建 |
| 场景 | 精简自托管：仅 `builtinPlugin` + 本地最小场景（site + building + level + 北/西两面 3m 墙 + 自制立方体，共 6 节点）；不接官方登录/API/scene store 与 8 个外部 GitHub plugin |
| 持久化 | `EditorApp` 接管 `onLoad/onSave`：宿主内经 Wujie 壳转发到 Coolma 宿主存储（SQLite settings，key `microapp:pascal:scene:main`）；独立页回退 localStorage key `pascal-editor-p1-local-scene`；保存失败保留旧数据、进入 error 状态并支持重试 |
| 编辑能力 | 场景树可选中墙体，右侧属性面板可展开并修改墙长（Length），2D 平面图/3D 视图切换，3D 中键拖拽旋转、滚轮缩放 |
| 渲染 | WebGPU 主路径；软件 WebGPU（SwiftShader）下检测到 `softwareRenderer` 后自动 `setTextures(false)` 切单色 studio 渲染，规避 `DaylightAtmosphere` 导致只剩天空背景的灰屏；真实 GPU 不受影响 |
| 资产与本地化 | 仅用自制 `public/pascal-assets/minimal-cube.gltf`；`scripts/localize-deps.mjs` 构建前幂等 patch node_modules 本地化官方域名/CDN 与 `/icons/` 前缀；`public/icons/` 64 个占位图标（未使用上游资产）；`public/pascal-assets/sfx/` 36 个静音 mp3；three 的 draco/basis 解码器复制到本地；Iconify 图标本地化为 72 个 `lib/iconify-local.ts` |
| 外链 | `scripts/check-dist.mjs` 禁止 `editor.pascal.app`、`cdn.pascal.app`、`gstatic`、`jsdelivr`、`unpkg`、`esm.sh`、`cdnjs` 字面量；e2e 断言零外部请求 |
| wujie 兼容 | Wujie 直接执行 Next/Turbopack 的 async 脚本与动态 chunk 会失败（`document.currentScript` 空值、`ChunkLoadError`、React #412）；改为 `public/wujie.html` 同源 iframe 壳承载 `index.html`，宿主登记 URL 指向 `wujie.html`；dev 下探测不到 `index.html` 时回退到 Next basePath 根路由 |
| 许可 | `public/LICENSE.md` 随产物分发；来源记录在 `provenance/upstream-source.json` |

## P2 宿主存储

| 项 | 落地 |
|---|---|
| 宿主桥 | `desktop-vue3/frontend/src/services/microAppStorageBridge.ts`：监听 wujie bus `microapp:storage:request/response`，仅允许 `op=get/set`、key 必须 `microapp:` 前缀且 trim 后一致、长度≤200、value 必须可 JSON 序列化且≤5,000,000 字符；经 IPC 调 `settings.get` / `controller/settings/set`，写失败抛 `STORAGE_WRITE_FAILED`；在 `MicroAppHost.vue` onMounted 安装、onBeforeUnmount 卸载 |
| 插件适配 | `plugin-coolma-wujie-vue3-pascal/lib/sceneStorage.ts`：内嵌 iframe 通过 postMessage 与 `wujie.html` 壳通信，壳再走 `window.$wujie.bus` 转发宿主桥；单请求 8s 超时，`BRIDGE_UNAVAILABLE` 才回退 localStorage，其他错误/超时直接抛错避免覆盖旧数据；请求 requestId 用 UUID，兼容 Wujie 沙箱 realm 回包来源是沙箱窗口而非 `window.parent` |
| 保存状态 | 右下角状态 pill（`data-testid="pascal-save-status"`）：就绪 / 未保存… / 保存中… / 已保存 / 保存失败：原因 / 保存已暂停，并标识宿主存储/本地存储；`onSave` 失败向上抛让编辑器保持 dirty/error，重试按钮通过 Ctrl+S 事件触发重存；壳在 `window.__WUJIE_UNMOUNT` 时移除宿主 message 监听 |
| P2 校验 | 宿主桥 vitest 4 条通过；真实 wujie harness 6 条通过（原 P1 4 条 + 宿主存储持久化 + 保存失败保留旧数据并重试）；独立页 e2e 4 条通过（localStorage 回退不回归） |

P2 **未做**：多项目管理、场景导出/导入、宿主文档库/资源库联动（当前仅单场景 settings key）、官方登录/账号、自托管 API/scene store、官方外部 plugin 市场、上游 34MB `public/` 资产、完整 zh-CN 翻译（仅少量 key，界面存在中英混杂）、公网 GPU 真机性能验收。


## P3 体积与冷启动

| 项 | 落地 |
|---|---|
| 解码器去重 | `scripts/localize-deps.mjs` 构建前把 `three` 的 `DRACOLoader` / `KTX2Loader` 默认解码器 `new URL(...)` 改成指向 `public/pascal-assets/decoders` 固定子路径，避免 Turbopack 把整套 draco/basis 再复制进 `_next/static/media`（约 2.4 MB）；删除未使用的 `public/pascal-assets/decoders/draco/gltf/`（约 0.73 MB） |
| 门禁 | `check:dist` 新增：禁止 `_next/static/media` 出现重复解码器、dist 总体积 ≤ 18 MB；新增 `check:perf`：软件 WebGPU 下跑冷启动并校验 dist 体积、首屏 JS 解码体积/请求数、ready 与 scene-loaded 耗时预算 |
| 实测（P3 产物，SwiftShader） | dist 403 文件 / 17.0 MB（P2 基线 413 文件 / 19.6 MB）；首屏 JS 61 文件 / 9.66 MB decoded；首屏资源请求 111；`ready` 约 2.0s、`scene-loaded` 约 5.4s；`check:dist`、`check:perf`、独立页 e2e 4 条、真实 wujie harness 6 条全部通过 |
| B 路线评估 | `@pascal-app/editor` 源码有 26 处 `next/image` 导入和 2 处 `next/dist/shared/lib/image-config*` 导入，迁 Vite 需要 alias/patch 并重跑全部验证；当前 Next 静态导出 + wujie iframe 壳稳定且体积/冷启动已达预算（ready ≤ 4.5s、loaded ≤ 10s、dist ≤ 18MB、首屏 JS ≤ 12MB），暂不切换，保留后续按需评估 |
| 已回滚实验 | 缩短 `transpilePackages`：产物仍 19.6 MB / 413 文件，chunk 大小基本不变；给上游包加 `sideEffects`：dist 16.7 MB 但碎片化成 445 文件、收益有限且有副作用模块误删风险，均已恢复 |

P3 **未做**：Electron 真机 WebGPU/帧率验收（留给用户真机）；真机 GPU 冷启动基准（当前数据来自云主机软件 WebGPU）。

## P4 本地资产与导入

| 项 | 落地 |
|---|---|
| 主进程资产目录 | `desktop-vue3/electron/service/microapp-assets.ts`：二进制落 `<userData>/microapps/pascal/assets/`，文件名 `<sha256前32位>.<ext>`（tmp+rename 原子写、同名去重）；允许 `png/jpg/jpeg/webp/gif/avif/glb/gltf/bin/ktx2/hdr/exr`，单文件 ≤ 50MB；校验文件名防穿越；场景 JSON 只保存 `coolma-asset://pascal/<file>` 短 URL，不把 base64 塞进 SQLite settings。 |
| 自定义协议 | `electron/main.ts` 注册特权 scheme `coolma-asset`（standard/secure/supportFetchAPI/corsEnabled/stream）；`electron/service/coolma-protocol.ts` 的 `protocol.handle('coolma-asset')` 只接受 host `pascal`，流式返回文件并带 `Content-Type`/`Access-Control-Allow-Origin: *`/`Cross-Origin-Resource-Policy: cross-origin`/长期 immutable 缓存；异常 404。 |
| IPC 与宿主桥 | `MicroAppController.saveAsset/removeAsset` + `IPC_CHANNELS.microapp.saveAsset/removeAsset` + preload allowlist + zod schema；渲染端 `desktop-vue3/frontend/src/services/microAppAssetBridge.ts` 监听 wujie bus `microapp:asset:request/response`（op=save/remove，校验 base64 ≤ 70,000,000 字符、name/mime 长度、fileName 格式；请求统一回传 requestId；引用计数安装）；`MicroAppHost.vue` 与存储桥一起安装/卸载；单测 `tests/vitest/micro-app-asset-bridge.test.ts` 4 条 + `micro-app-assets.test.ts` 2 条。 |
| 插件侧协议 | `lib/assetStorage.ts`：经 `window.parent.postMessage` 与 `public/wujie.html` 壳的 `coolma:pascal:asset:*` 消息块往返（60s 超时、requestId 关联），`saveAssetViaHost` 返回 `coolma-asset://` URL；宿主不可用/超时材质导入回退 data URL；`public/wujie.html` 在 `window.__WUJIE_UNMOUNT` 卸载监听并链式保留旧钩子。 |
| 编辑器接入 | `EditorApp` 挂 `__pascalSaveAssetHost`（core patch 的 `saveAsset` 优先走宿主资产目录，失败回退 IndexedDB）与 `__pascalImportAsset`（材质贴图导入）；新增「材质」侧栏 tab 渲染 `MaterialPaintPanel`；注册上传 `uploadHandler` 处理 GLB/GLTF 扫描模型（宿主内存 `coolma-asset://`，独立页 IndexedDB）；`localize-deps.mjs` 幂等 patch：core asset-storage/schema 白名单、viewer asset-url/materials 识别 `coolma-asset:`、action-menu 去掉 `/editor/<projectId>` 路由限制、icon-rail 给扩展面板加 `data-panel-id`。 |
| 材质贴图 UI | `localize-deps.mjs` 给上游 `material-properties-editor.tsx` 增补 Textures 区：Base color / Normal map / Bump map 三个文件选择与预览、Clear、Repeat X/Y、Scale；带 `data-testid` 供 e2e；写回 `MaterialSchema.texture`（`preset: custom`）。 |
| P4 校验 | `next build` + `check:dist` 通过（403 文件 / 17.1 MB）；独立页 e2e 5 条（新增材质贴图导入回退 data URL、预览可见、repeat 与场景保存）；Wujie harness 8 条（新增材质贴图经 mock 资产桥落 `coolma-asset://`、保存与重挂保留，参考图 + GLB 扫描上传走宿主资产目录并写入场景）；desktop-vue3 资产单测 6 条。 |

P4 **未做**：真实 Electron 中 `coolma-asset://` 的文件流加载/CORS/Three TextureLoader 验收（留用户真机）；资产引用清理/孤儿文件回收 UI（已提供 remove IPC 与桥但未做场景引用扫描）；官方 34MB 素材包、官方账号/API、商业第三方扩展不接入。浏览器 harness 的 mock 资产桥只验证 URL/落盘调用与场景持久化，不能直接加载 `coolma-asset://`（仅 Electron 注册该协议）。

## P5 AI 增强

| 项 | 落地 |
|---|---|
| 宿主 AI 桥 | 公共库 `@melt-js/libs-ai` 统一桥协议（Wujie bus / iframe，requestId、超时、AbortSignal、错误码、严格 JSON 提取）；`public/wujie.html` 仍转发 `coolma:pascal:ai:request/response` ↔ wujie bus `microapp:ai:chat:request/response`（requestId 关联、65s 超时、`__WUJIE_UNMOUNT` 清理监听与 pending 定时器）；`lib/aiBridge.ts` 为薄封装，保留原导出签名，无宿主/独立页立即 `AI_NO_BRIDGE`，不保存模型 key/baseURL、不直连第三方模型接口。 |
| AI 侧栏 | 新增「AI」tab（`id:'ai'`、`Sparkles` 图标、`EditorAiPanel.tsx`），`Editor` 传 `columnTabId="ai"`，桌面端复用 v2 `ChatColumn` 内嵌列 + 可拖分割条，不新增弹框/抽屉；状态 pill（Coolma 宿主 AI / 未连接 Coolma 宿主 / 宿主未配置 AI 模型）、示例 prompt、消息流、候选卡片「应用到场景 / 取消」。测试 id：`pascal-ai-panel/status/input/send/message/proposal/apply/cancel/clear`。 |
| 协议与白名单 | `lib/aiAgent.ts`：本地场景摘要（活动楼层、计数、楼层/房间名、当前选中节点 id/type/name；不发完整场景 JSON/glTF/base64）；系统提示词；严格 JSON `{reply, calls}`（容忍整段代码围栏）；每轮最多 1 个顶层调用；最多 4 次宿主请求（初始 + 最多 3 轮只读回填，第 4 次必须回答或写候选）。P5.1 白名单 20 个：只读 `list_levels` / `get_level_summary` / `get_walls` / `get_zones` / `search_materials` / `search_assets`，写 `create_room` / `add_wall` / `add_door` / `add_window` / `move_node` / `delete_node` / `set_zone_intent` / `create_stair` / `add_column` / `add_level` / `paint` / `place_items` / `furnish_room` / `run_batch`；入参复用 `@pascal-app/core/agent-tools` 契约字段 Zod `safeParse` 并拒绝未知字段（`search_assets` / `search_materials` 的 `queries` 按上游 schema 为对象数组）；`run_batch` 递归校验嵌套调用，仅允许 `move_node` / `delete_node` / `add_wall` / `create_stair` / `add_column` / `add_level` / `paint`（最多 16 步）；`delete_node` 保护 site/building/level，`add_column` 拒绝脚本/重建字段，`paint` 拒绝内联贴图材质。上游 `AGENT_OPERATIONS` 未挂的 `add_door` / `add_window` 由插件侧用同一 `addWallOpening` 核心操作补齐。 |
| 预览 / 应用 / 撤销 | 写操作（含 `run_batch` 合并 changes）先在当前 nodes 纯函数执行生成候选摘要（批量步数/成功数、新建/修改/删除类型计数 + 派生楼板/天花板提示），不写 store；应用前复核 `sceneRevision` 指纹，场景变化返回 `AI_APPLY_STALE`；应用时重新执行同一 `AGENT_OPERATIONS`，并用 `runAsSettledSceneStep(useScene, () => applyAgentOutcome(outcome, createAgentHost(liveSceneRuntime)))` 把初始 changes 与 reconcile 派生写入合并为**单个撤销步**（一次 Ctrl+Z 回退房间/墙/门窗/楼板/天花板）。 |
| 本地家具 catalog | `scripts/gen-local-catalog.mjs`（`npm run gen:catalog`）用单位立方体拼装生成 24 个自制低模 glTF（`public/pascal-assets/catalog/*.gltf`）+ 统一占位缩略图 `thumb.svg`，共 104K、零外链；`lib/localCatalog.ts` 维护中文名/中英文 tags/尺寸，覆盖 `furnish_room` 标准件（床、床头柜、斗柜、衣柜、厨房、卫浴、沙发、餐桌椅、洗衣等）并补充落地灯、绿植；Viewer 通过 `assetsBaseUrl` 解析到 `/plugin-coolma-wujie-vue3-pascal/pascal-assets/catalog/`。 |
| 目录工具 | `search_assets` / `search_materials` 作为只读工具回填结果；`place_items` 按 assetId 放家具并写入本地 asset（含 src）；`furnish_room` 按房型自动布置房间（无墙时按轮廓，有墙时校验靠墙），缺件/放不下写入 `skipped` 说明；提示词约束模型只能从搜索结果取 id，不猜 assetId。 |
| 3D ghost 预览 | `buildGhostPreview` 纯函数把候选 outcome 转成盒体 + 高亮（墙/房间/柱/楼梯/家具/门窗的新建/修改/删除；门窗按宿主墙世界坐标换算，楼层按同父建筑排序 + 高度累计 + `baseElevation` 近似）；`lib/aiGhostStore.ts` 同步 viewer `externalSelectedIds`；`EditorApp` 通过 `viewerSceneSlot` 挂 `ViewerGhostSlot`（`three/webgpu` 半透明盒体 + 描边，顶层显示；青=新建、琥珀=修改、红=删除，上限 120 盒）；候选卡片显示 `pascal-ai-ghost` 徽标，发送新消息/应用/取消/清空/卸载时清理 ghost 与高亮。 |
| 错误与降级 | 统一错误码：`AI_NO_BRIDGE`、`AI_NOT_CONFIGURED`、`AI_TIMEOUT`、`AI_TRUNCATED`、`AI_BAD_RESPONSE`、`AI_TOOL_NOT_ALLOWED`、`AI_INVALID_INPUT`、`AI_APPLY_STALE`；refusal/截断/非法 JSON/未知工具/schema 失败均不执行；独立页禁用输入并显示「未连接 Coolma 宿主」，零外部请求。模型超时/截断/未配置只提示错误，不改场景。 |
| 产物门禁 | `check:dist` 新增禁止第三方模型域名与密钥环境变量字面量（`api.openai.com`、`api.anthropic.com`、`generativelanguage.googleapis.com`、`OPENAI_API_KEY`、`ANTHROPIC_API_KEY`、`GEMINI_API_KEY`），并校验 `wujie.html` AI 转发桥存在；`check-online` 校验线上独立页 AI 降级态与 wujie 壳 AI 转发字面量（对 GitHub Pages 新产物偶发 503 增加页面加载最多 4 次重试、wujie.html 拉取最多 3 次重试）。 |
| P5.0 校验（历史） | 纯函数单测 12 条（`tests/unit/ai-agent.spec.ts`）；独立页 e2e 6 条（新增 AI 侧栏降级 + 零外链）；真 wujie harness 11 条（新增 3 条：未配置/超时/截断/越权/非法参数不改场景；取消/应用 `create_room` 生成 zone+墙+门+窗+楼板/天花板并保存重挂恢复、陈旧预览拒绝；应用后 Ctrl+Z 单步撤销 + 只读两轮回填 `list_levels`→`add_wall`）；`check:dist` 403 文件 / 17.1 MB，`check:perf` 冷启动通过（首屏 JS 60 文件 / 9.69 MB decoded、请求 107、ready 1880ms、loaded 4749ms，预算内）；已发布 GitHub Pages（gh-pages `930b7ade`），线上验收通过（ready/loaded=true，画布 744×752，场景树含自制立方体，独立页 AI 降级正常、零外部请求）。线上地址：https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html 。 |
| P5.1 校验 | 纯函数单测 21 条（20 工具契约对齐、本地 catalog 覆盖 furnish 标准 id 且零外链、search_assets/search_materials/place_items 合法执行、furnish_room 自动布置 5 件、ghost 几何新建/移动/删除/加门与空 outcome、`run_batch` 递归白名单、删层护栏、多轮回填、批量摘要）；独立页 e2e 6 条；真 wujie harness 13 条（新增目录工具用例：`search_assets` 只读回填 → `place_items` 候选显示 ghost 徽标且不改场景 → 应用加载本地 `catalog/double-bed.gltf` 并保存 → Ctrl+Z 单步撤销；另含 3 轮只读 → `run_batch` 5 步批量应用与撤销、`delete_node(level_p0)` 护栏）；`next build` 428 文件 / 17.2 MB，补 Pages 文件后 `check:dist` 430 文件 / 17.2 MB（含本地 catalog 与样本 glTF 门禁）；`check:perf` 通过（首屏 JS 60 文件 / 9.71 MB decoded、请求 107、ready 2291ms、loaded 3773ms，预算内）；已重新发布 GitHub Pages（gh-pages `e95de576`，built 2026-12-22T12:53:54Z）并线上验收通过（ready/loaded=true，画布 744×752，场景树含自制立方体，独立页 AI 降级正常、本地 catalog 资产 HTTP 200、零外部请求）。 |

P5.1 后续 **未做**：`create_room`/`add_door`/`add_window`/`set_zone_intent` 进入批量（上游 `BATCHABLE_TOOLS` 不含）；`set_zone_intent` 复杂构造字段的完整引导；真实 Electron 宿主内真实模型端到端调用与超时实机验收（云主机 harness 用 mock AI 桥验证协议/UI/写入，不接真实模型）；streaming / 主动取消协议（宿主当前无取消能力，插件侧迟到响应丢弃）；AI 会话持久化（仅组件内存，刷新即清空）。

P5.2 **已落地**：AI 桥与 JSON 提取迁移 `@melt-js/libs-ai`；多层 ghost 标高改用上游 `getLevelElevations`（含 slab 抬升与 `baseElevation` 累计，叠加建筑 y 偏移），与 Viewer 实际楼层平面一致；单测 22、harness 13、独立页 6 通过并重发 Pages。多层 ghost 真实场景视觉校验与真 Electron 宿主 + 真实模型端到端仍待用户真机验收。

**入口加载容错**：GitHub Pages 偶发 502/503/504 时 Next 的 async chunk 不会自行重试，`index.html` 会停在「正在加载 Pascal 3D 编辑器…」。新增 `public/pascal-sw.js`（同源 GET 最多 7 次重试、总退避约 9 秒，仅本插件子路径）与 `app/layout.tsx` 内联启动守卫（脚本/样式失败、ChunkLoadError 或 20s 仍停在 loading 时，等 SW 接管后自动刷新，最多 4 次；就绪后清除重试计数）。`wujie.html` 的 iframe 同样受这层保护，`check:dist` 校验产物包含 SW 与启动守卫。

## 开发与验证

```bash
# 安装（在 coolma-all 根目录；使用仓库既有 pnpm store）
pnpm install --store-dir /home/user/.local/share/pnpm/store/v11 --filter @melt-js/plugin-coolma-wujie-vue3-pascal...

# 独立开发（Next dev）：编辑器 http://127.0.0.1:5210/plugin-coolma-wujie-vue3-pascal
# wujie 壳开发地址：http://127.0.0.1:5210/plugin-coolma-wujie-vue3-pascal/wujie.html
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal dev

# 构建（localize-deps → next build → sync-dist → dist）+ 产物/体积/冷启动门禁
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal build
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal check:dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/local/bin/chromium pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal check:perf

# 独立页浏览器用例（跑 dist 产物：加载/零外链、选墙改长持久化、2D/3D 切换、旋转缩放、材质贴图、AI 降级）
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/local/bin/chromium pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:browser

# AI 协议纯函数单测（Node 环境）
pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:unit

# 真实 wujie 宿主 harness（跑 dist 产物：挂载、隔离、resize、存储、资产、AI 候选/撤销）
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/local/bin/chromium pnpm --filter @melt-js/plugin-coolma-wujie-vue3-pascal test:host
```

独立页用例（6 条）：加载编辑器/自制场景/最小 glTF、3D 画面有内容且零外链；选中墙体打开属性面板改墙长并在刷新后恢复；2D/3D 切换；中键拖拽旋转与滚轮缩放改变画面；材质面板导入贴图回退 data URL 并随场景保存；独立页 AI 侧栏显示未连接宿主且输入禁用、零外链。

宿主 harness（13 条）：真实 wujie（`alive:false`、`sync:false`）加载 `wujie.html` 后 iframe 内编辑器就绪、画布有尺寸；样式隔离在 shadow/iframe 内不污染宿主；宿主容器 resize 跟随；连续 5 次挂载/销毁无报错；宿主存储编辑保存→销毁重挂恢复；保存失败保留旧数据、进入 error 并点击重试成功；材质贴图经宿主资产桥落 `coolma-asset://` 并重挂保留；参考图与 GLB 扫描上传走宿主资产目录；AI 错误态（未配置/超时/截断/越权/非法参数）不改场景；AI 候选取消/应用 `create_room` 保存重挂/陈旧预览拒绝；AI 应用后 Ctrl+Z 单步撤销与只读两轮回填；`search_assets` 回填 → `place_items` 候选 ghost 徽标 → 应用加载本地 catalog glTF 并单步撤销。

AI 纯函数单测（21 条）：JSON 提取与严格解析、20 个白名单契约与参数校验、run_batch 递归白名单与删层护栏、活动楼层选择、场景摘要与指纹、系统提示词与历史消息拼装、工具结果截断与候选摘要、本地 catalog 资产与目录工具、ghost 几何与预览。

## 构建与兼容注意

- 软件 WebGPU/无独立 GPU 环境：Playwright 系统 Chromium 需要 `--enable-unsafe-swiftshader --use-angle=swiftshader --enable-unsafe-webgpu --enable-features=Vulkan --use-vulkan=swiftshader`；软件渲染会自动降到单色模式，属预期行为。
- 3D 旋转用鼠标**中键**拖拽，滚轮缩放；默认选择工具下左键拖拽不旋转。
- Next 静态导出必须使用 `basePath` 绝对子路径；`dist/index.html` 与 `dist/wujie.html` 均依赖 `/plugin-coolma-wujie-vue3-pascal/...`，不能以 `file://` 直接打开。
- 升级 `@pascal-app/*` 后需重新核对 `scripts/localize-deps.mjs` 的 patch 点与 `public/pascal-assets/decoders` 版本，`check:dist` 与 e2e 零外链会兜底。

## 发布（GitHub Pages）

```bash
cd plugin-coolma-wujie-vue3-pascal
pnpm build
node scripts/prepare-pages.mjs
node scripts/check-dist.mjs
node scripts/publish-pages.mjs --repo melt-js/plugin-coolma-wujie-vue3-pascal
node scripts/check-online.mjs https://melt-js.github.io/plugin-coolma-wujie-vue3-pascal/index.html
```

## 后续候选

- 多项目管理与导入/导出（当前 P2 为单场景 key `microapp:pascal:scene:main`）；接入宿主文档库/资源库。
- 补齐 zh-CN 翻译与中英文一致；接入更多 builtin 工具/属性面板的实际编辑路径。
- 公网真实 GPU 设备（Windows 独显/核显、macOS）性能与 WebGPU 真机验收。
- 真机 GPU 下的冷启动/帧率基准（当前预算基线为云主机软件 WebGPU）；如后续首屏仍偏大，再评估 B 路线 Vite 迁移或 3D viewer 延迟初始化。