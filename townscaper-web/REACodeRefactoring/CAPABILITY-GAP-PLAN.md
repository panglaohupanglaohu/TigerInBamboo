# 能力缺口补全规划（视频 → 学习 → 重构 → 能力树 → 系统工坊）

数据基准：分支 `wuzx9-lenovo-reacode-refactoring-completion` @ `7dbfbe72d`，`catalog/learning-pipeline.json`（生成于 2026-12-06）。所有数字来自该文件，不是估算。

## 进度（每批完成后更新；数字均由 `build-capability-maturity` / `build-learning-pipeline` 重新生成）

| 指标 | 规划基准 | P1+P2 后 | P3 后 | P3b 后（擂台改真页实测） | P4 后 | P5 后 | P6 后（先静后动） | P7 后（裁决工具） | 收尾①（vendor 同步） | 收尾②（行星/近景擂台） |
|---|---|---|---|---|---|---|---|---|---|---|
| 严格成熟度分布 | L7 65 · L6 1 · L3 84 · L2 9 · L1 4 · L0 5 | L7 89 · L6 1 · L3 76 · L1 1 · L0 1 | L7 153 · L6 1 · L3 12 · L1 1 · L0 1 | L7 146 · L6 8 · L3 12 · L1 1 · L0 1 | L7 146 · L6 8 · L3 44 · L1 1 · L0 1（共 200；宽松 L7 188 · L6 12） | L7 146 · L6 8 · L3 64 · L1 1 · L0 1（共 220；宽松 L7 208 · L6 12） | 同 P5（拆分逐位相同，成熟度不变） | 同 P6（L8 0：要等你点） | 同 P7 | **L7 148 · L6 6 · L3 64 · L1 1 · L0 1**（宽松 L7 213 · L6 7） |
| 有 ④ 等价/差异登记的能力 | 77 | 90 | 154 | 154 | 154（新 32 个未对拍） | 154（新 20 个未对拍） | 154 | 154 | 同 P7 | 同收尾① |
| 四段全通视频 | 162 | 211 | 211 | 211 | 277 | 277 | 277 | 277 | 同 P7 | 同收尾① |
| 只到重构的视频 | 109 | 60 | 60 | 60 | 0 | 0 | 0 | 0 | 同 P7 | 同收尾① |
| 挂上的 REACode 原文件 | 251 | 298 | 298 | 298 | 301 | 302 | 302 | 302 | 同 P7 | 同收尾① |
| 没长出能力的视频 | 69 | 70（见披露 1） | 70（P4 处理） | 70（P4 处理） | 5（全部判不适用；缺口 0） | 5（同左） | 5（同左） | 5（同左） | 同 P7 | 同收尾① |
| 系统工坊实践 ✓ / ◐ / ✗ | 153 / 15 / 0 | 168 / 0 / 0 | 168 / 0 / 0 | 168 / 0 / 0 | 200 / 0 / 0 | 220 / 0 / 0 | 220 / 0 / 0 | 220 / 0 / 0 | 同 P7 | 同收尾① |
| 缺静/动笔记依据的视频 | 8 | 8 | 8 | 8 | 8 | 8 | 0（8 个按作者原帖/学习笔记原文补注） | 0 | 同 P7 | 同收尾① |
| R 里已按静/动真拆的合成器 | 3 处 | 3 | 3 | 3 | 3 | 3 | 22（P6 新拆 19 个，4 组金样 73 键） | 22 | 同 P7 | 同收尾① |
| 用户裁决视频 / ⑧ 用户采用的能力 | 无工具 | — | — | — | — | — | — | 0 / 285 · 0（工具就绪，只由你点击产生） | 同 P7 | 同收尾① |
| 游戏 R 副本待同步 upgrade / blocked / fork | — | — | — | — | — | — | 6 / 0 / 13（P6 拆分未搬，见 P6 披露 3） | 同 P6（工具重跑实为 10 / 1 / 15，其中 1 blocked、2 fork 是误判） | **0 / 0 / 12**（12 个是有意保留的分叉） | 同收尾① |

**P1 证据补登（完成）**
- 附录 B：18 个里 13 个补了真实 parity（`tools/refactor/gap-parity.mjs` 对拍原版 → `catalog/parity/<id>.json`），13 个裁决全部是 `diff-registered`（有差异、已登记），**没有一个是逐位等价**。部分 ② 原版改成真正对拍的文件（battle.waves → `src/boxtest.js`、battle.stage → `src/town.js` 等）。
- 附录 B 剩 5 个如实留缺口：building.prefabs、building.sites、planet.weather-snow-cover（原版没有对应实现）；relief.river、relief.rivernav（登记表归为视频长出的能力，规则禁止挂 ④）。
- 附录 D：16 个升级（例如 planet.sea-level 0→7、object.path-spacing 0→7、build.lighthouse 1→7）；fx.replay、combat.berth-schedule、object.scale-variety、object.yaw-variety、planet.light-ink-rim 升到 L3。
- 55 个已重构视频回链 REACode 原文件（`citedBy`），四段全通 162 → 211。
- refresh-dnd 浏览器测试的雷达段在 8799 已跑通。

**P2 实践补目标（完成）**
- 新增 `agent/practice-targets.js`：3 个确定性目标场景（合成小镇、小镇 + 水上缺口楼环、河网岛），由 R 原代码雕成。
- 能力在莫西斯湖里 no-target 时，改在目标场景上重跑；必须体素真变、本步 applied、验证不为 fail，才记“✓ 目标场景通过”。
- 子工坊能力（life.animals）改到 citadel / apostles 重跑。原因已查清：bookshop 的 55 块陆地全是建筑、moss 只有 1 块陆地，确实没有可走的地面；citadel / apostles 上 24 只动物 100% 落在陆地，验证 pass。
- 修了一个真缺陷：terrain.river-joint-rebuild 在河网岛上会让压在洞/悬挑上的楼柱悬空。`jointRebuild` 新增承托修复（`floatingVoxels` + 恢复邻柱），`supportRestored` / `floatingAdded` 进输出，R 测试断言 `floatingAdded === 0`。
- 15/15 实践通过，截图在 `TigerMessenger/artifacts/capability-practice/<id>.jpg`。

**P3 L3 → L7（完成：严格 L7 89 → 153，L3 76 → 12）**
- ⑥ 接上工坊实践：`build-capability-maturity` 的 `practiceRule`——`learning-practice.json` 里 status=pass、非豁免、截图文件存在，才算 ⑥（3 个 mountain 豁免实践不计）。顺手修了 15 个实践截图路径 `.png` → 实际落盘的 `.jpg`。
- ⑤ 新单测 `tests/registry-practice-caps.test.mjs`：67 个能力逐个写死 id，在 P2 目标场景上真跑——几何类断言 targets、applied、体素真变、verify≠fail、重跑逐格相同；显示层断言真工厂 createLayer 出实例、加了顶点、重复同序列计数相同、dispose 后场景干净。68/68 通过。
- ~~⑦ 新擂台 `record-registry-arena.mjs` 67/67~~ —— **已撤回，见 P3b**：它在 node 里判“targets≥1、层计数>0、顶点>0”，与 ⑤ 单测判据实质相同，同一证据算了两级（证据膨胀）。现降级为 ⑤ 补充证据，只写 `catalog/unit/registry-node-check.json`，不再计入 ⑦。体素擂台 `record-voxel-arena.mjs` 钉死在原 13 个能力，避免登记表扩到 98 个后被它误扫。
- ④ 四组对拍（`tools/refactor/reg-parity-{a,b,c,d}.mjs` + 各自 no-drift 测试）：64 个对上原版——逐位等价 3 个（grid.halfedge-arrows、effects.splash-rings、life.butterflies-orbit），其余 61 个 `diff-registered`，差异逐条登记。
- 对拍中查出并修了 3 个真缺陷：
  1. `r58-nav-layers.js` crowdfluid 层没给流体传面邻接场，人群到达 0/48 → 加 `buildPolyField` 后 48/48（R 导航 8 个 node 测试 + navmesh-battle-flow / navmesh-flow-blend 两个浏览器测试全过）。
  2. `r61-layers.js` 的 `rgb()` 把实测 sRGB 0–255 当线性色，田垄条 / 塔冠 / 台地板 / 灯塔偏浅（#aebd80 显示成 #d7dfbc）；改成 `setRGB(..., SRGBColorSpace)`，与 r57 各层一致，field-stripes 笔色现与原版逐值相同。
  3. relief-pipeline 的河流测试补了只由 `'relief.river'` 一步产生河道的对照断言（前面各步没有河，加这一步才 applied 出同一条河）。

**P3b 真页擂台（完成：67 个里 60 过、7 个如实留 L6；严格 L7 153 → 146）**
- 撤回 P3 的 node 擂台计入 ⑦（理由见上）。⑦ 现在只认 `catalog/arena/<id>.json` 中 `pass: true` 的真页实测。
- 新擂台 `TigerMessenger/tests/registry-live-arena-browser.mjs`：在 8799 的真游戏页 `pipeline.html`（莫里斯湖，与原 65 个 L7 的 Playwright 擂台同一页）里，通过 `studio.js` 的 `window.__tmArena` 钩子逐个能力 apply → 截图 → revert → 截图。判据写在 `catalog/arena/registry-live.json` 的 criteria，跑之前定死、跑中没改：
  - 动画遮罩：同一状态相隔 2 s 两张图之间变化的像素（膨胀 2 px），即水、云、粒子等自己在动的区域；画面先稳定（连续两张差 < 1%，最多 8 张）再拍。
  - apply：before → after 在遮罩**之外**变化的像素 ≥ 0.2% 画面（逐像素阈值 0.1），即肉眼看得出变化。
  - revert：体素编码与 apply 前逐格相同；回位图与原湖面图在遮罩外的差异 ≤ 0.2%（实测约 0.06%–0.12%）。
  - console error 与 pageerror 都为 0；本步为 applied / layer，验证不为 fail；几何类还要求体素真变。
- 场景：湖里能落的直接在湖上跑（11 个）；湖里 no-target 或显示层计数为 0 的，改在 P2 目标场景上跑（合成小镇 52、河网岛 3、水上缺口楼环 1）。
- 结果：60 过。截图对在 `TigerMessenger/artifacts/registry-live-arena/run-1796668245858/<id>-{before,after,reverted}.jpg`，报告在同目录 `report.json`（截图不入库，与以往 artifacts 处理一致）。
- 7 个不过，如实留 L6：effects.planetatmo、effects.skyfilm、world.cube-sphere、effects.backlit-rim、life.birds-orbit、life.butterflies-orbit、effects.birds。层确实建出来了（例如 quadsphere 3456 个、birdsorbit 32 个），但这些都是行星或天空尺度的层，或沿球面轨道运动的层，在湖的俯视画面里遮罩外的变化只有约 0.07%，低于 0.2%，肉眼看不出来。没有为它们放宽判据。要升 L7，需要在行星视图上另建擂台，列入后续。
- 工程说明：静态服务器对 `POST /api/workshop/experience` 返回 501，擂台里拦截并回 204，只影响经验上报，不影响渲染。`pipeline.html` 的 studio 版本号 `still-r1` → `arena-r1`。

**P4 视频长出能力（完成：没进能力树的视频缺口 70 → 0，未重构缺口 14 → 0，四段全通 211 → 277）**
- 分诊表 `TigerMessenger/src/scene-authoring/catalog/video-triage.json`，74 条，逐条有依据：
  - `na` 8 个：判不适用，依据取自学习记录原文（展示片、广告、无法解码），移出缺口统计，原始计数保留。
  - `graft` 7 个：嫁接到已有能力（build.italian-wires ← 1，build.texture-slots ← 5，combat.melee-poses ← 820977247083528192），能力 meta 写 `learn` + `learnBasis`。
  - `new` 39 个：新建 28 个可执行显示层能力（R `src/capabilities/p4a.js` 18 个、`p4b.js` 10 个），真调该视频已经重构好的模块，比如 grid.trigraph-insert、terrain.island-stages-viz、tools.qa-monkey、ui.unit-confirm-ring（包了 battle-c03）。
  - `rebuild` 6 个：都是原来真缺的。4 个看视频原创重建，新模块有 `src/badnorth/phalanx-formation.js`、`src/build/painted-cabin.js`、`src/terrain/jagged-grass.js`、`src/ui/lang-capsule.js` + `lang-capsule.html`，对应能力在 `p4c.js` 里，带 `tests/p4c-rebuilds.test.mjs`。另外 2 个（827561690896162816 血场、815236105079398400 多级台地）其实已有重构，只是 `learn/data.js` 的 where 没指对或写法被解析器丢弃，补正后计入。
  - `declared` 14 个：已有能力的 meta.sources / learn 早就写了这个视频，但管线以前只取 ① 一个视频，漏算了；现在把能力声明的全部来源视频（declaredClips / sourceClips）都计入。
- ⑤ 新单测 `tests/p4-registry-caps.test.mjs`：32 个新能力逐个写死 id，判据与 registry-practice-caps 的显示层段相同（真工厂建层、加了顶点、重复计数相同、dispose 干净），外加“建层前后世界体素逐格不变”。33/33 通过。
- ⑥ 系统工坊浏览器实践 32/32 通过。`wfc.slot-trace` 第一次跑时报 “Reduce of empty array”：真游戏世界的 wfcRegion 为空时 refresh 抛错，这是真缺陷，已在 refresh 开头加空区域守卫后复跑通过。
- ⑦ 真页擂台（判据与 P3b 相同、没改）：32 个里 29 过。3 个如实留 L6：grid.graph-bands 0.163%、tools.qa-monkey 0.124%、ui.lang-capsule 0.194%，都低于 0.2%。截图对在 `TigerMessenger/artifacts/registry-live-arena/run-1796672902450/`，terrain.island-stages-viz 单独补跑在后一个 run。
- 严格级：新 32 个能力没有 ④ 对拍（多数原版没有可比实现，或只是可视化外壳），所以严格级是 L3，宽松级 L7（29 个）/ L6（3 个）。严格 L3 从 12 升到 44，原因全在这里，不是退步。

**P4 披露**
1. 解析修正：`build-learning-pipeline` 解析 learn/data.js 的 `where` 时，把 `#anchor` 和后缀说明去掉（原先 `page.html 说明` 会被整条丢弃）。
2. 排除 `index.html`：解析修正后它变成了一个“重构单元”（其实是应用外壳），把 6 个视频和 13 个能力交叉挂上，属于证据膨胀，已排除，并在代码里写了注释。
3. 试过又撤回：把“重构单元 ≤6 个视频才传播”的规则从 `units[0]` 改成逐单元判断，结果 light.time 多挂了 43 个视频、battle.* 的链接反而丢了，所以撤回，保留原规则。
4. 测试改动：learning-flow 浏览器测试与 learning-pipeline 单测只改了缺口与不适用的计数和清单断言（新增 na 芯片与清单），没有放宽任何阈值。新增 p4-registry-caps 与 p4c-rebuilds 两个单测，并加入 test_workshops 单测清单。
5. 新能力都是显示层，只读世界，不改体素；这些能力的效果是“看得见的可视化”，不代表原版逐位复现。

**P5 能力线归属校正 + 薄弱线加厚（完成）**
- 归线校正：新表 `TigerMessenger/src/scene-authoring/catalog/capability-line-overrides.json`，36 条，每条都写了依据（例如 build.candles 是“屋顶蜡烛 / 窗光，建筑附件”，不是导航）。`build-capability-maturity` 的优先级是：校正表 > 能力 meta.line > 自动归线第一条。校正过的能力 `lines` 只保留主线；每行新增 `lineBasis`（override / meta / auto），override 行同时记下原来的自动归线，方便复核。表里写了不存在的能力或能力线，构建直接报错。
- 规划点名的三处已改：build.candles → 建筑，water.cascades → 水面效果，terrain.field-stripes → 地形。导航线的主线能力 23 → 11，剩下的都是 battle.nav* / navigation.* / combat 流场这类真正的寻路能力。另外 animals 线的 3 个（意式电线、溅水环、天空膜）、light 线的 3 个（建筑编辑、尘土、体素壳）也按依据移走了。36 处变动都来自校正表，没有别的原因。
- 能力树只挂主线：`learning-pipeline.json` 的 `lines[].caps` 改为只收主线能力，各线合计等于能力总数（220），其他归属放进 `lines[].related`。原来一个能力会挂在多条线上，合计 364，导航线显示 77 个能力，大半是别处的能力。
- 加厚：20 个“已重构、有演示页或模块，但还没有可执行能力”的重构单元包成了显示层能力。R `src/capabilities/p5a.js` 10 个：sphere.stereo-insert、combat.unit-soft-shadow、build.steel-reveal、terrain.cage-deform、terrain.rockforms、terrain.island-caves、wfc.prefab-force、wfc.mesh-adjacency、wfc.rare-feature、wfc.frontier-expand。`p5b.js` 10 个：palette.contrast-field、palette.color-volume-panel、lines.patch-blend、lines.uv-radial-atlas、atlas.tree-arm、atlas.rectbin-churn、atlas.allocator、light.megatexture-gi、light.surface-bounce、ui.ornament-panel。每个都真调该单元已重构的模块，meta 写了 `line`。重构单元进能力树 162 → 182 / 183；剩下的 `world/app.js` 是应用外壳，不是能力。
- ⑤ 新单测 `tests/p5-registry-caps.test.mjs`：22 项，判据与 p4-registry-caps 相同，另加能力线断言和空世界不抛错，已加入 test_workshops 单测清单。⑥ 工坊实践 20/20。⑦ 真页擂台 20/20，判据与 P3b 相同、没改，截图对在 `TigerMessenger/artifacts/registry-live-arena/run-1796676029558/` 和 `run-1796676737232/`。新能力没有 ④ 对拍，所以严格 L3、宽松 L7；严格 L3 44 → 64，原因全在这里。

各线主线能力数（括号里是严格级平均值），P4 后 → P5 后：

| 能力线 | P4 后 | P5 后 | 视频 |
|---|---|---|---|---|
| 网格 grid | 17（5.3） | 12（5.3） | 73 |
| WFC | 8（5.0） | 11（4.1） | 31 |
| 球面 sphere | 3（6.3） | 6（5.8） | 29 |
| 工具 tools | 11（5.2） | 13（5.5） | 24 |
| 地形 terrain | 32（6.0） | 39（5.7） | 44 |
| 水面效果 | 4（7.0） | 7（7.0） | 19 |
| 建筑 building | 8（6.5） | 21（6.0） | 59 |
| 光照 light | 9（6.1） | 8（5.5） | 87 |
| 线条 lines | 8（5.4） | 9（4.7） | 35 |
| 调色 palette | 8（7.0） | 10（6.2） | 25 |
| 图集 atlas | 3（5.7） | 6（5.0） | 28 |
| 导航 navigation | 23（6.5） | 11（5.9） | 132 |
| 战斗 combat | 12（5.0） | 10（5.4） | 55 |
| 界面装饰 | 4（4.0） | 6（3.7） | 16 |

**P5 披露**
1. 仍然偏薄、如实保留的：光照线 87 个视频只有 8 个能力，导航线 132 个视频只有 11 个能力，视频数远大于能力数。它们的视频大多已经通过别的线的能力四段全通了（光照视频常常同时挂在阴影、调色线），没有更多“已重构但没成能力”的单元可以包，所以没有硬凑新能力。sediment、hallway、projectiles、camera、fire、campaign 各只有 1–3 个能力，原因相同。
2. 严格平均级下降（例如 WFC 5.0 → 4.1、界面装饰 4.0 → 3.7），是因为新能力严格级是 L3（缺 ④），不是已有能力退步。
3. 工具线的视频数从 56 降到 24：线的视频由线内能力的视频汇总而来，vox-debug、voxel-shell 等能力校正到工具线，同时其他能力不再借道挂到这条线，所以工具线只剩真正属于它的视频。
4. `record-registry-arena.mjs` 的入选规则改了一处：原先按 id 前缀排除 `light.` 等另有擂台的家族，新能力 light.megatexture-gi、light.surface-bounce 是注册表里的显示层，并不属于那些擂台，所以改成“前缀命中且不是 layer3d 显示层才排除”。⑤ 补充 node 检查 99 → 119，全过。
5. 测试改动：learning-pipeline 单测新增“每个能力只挂一条主线、校正表逐条生效”这一项，没有改任何已有断言或阈值。

**P6 先静后动拆分（完成：19 个合成器真拆，缺静/动笔记的视频 8 → 0）**
- 做法：每组先用拆分前的代码生成金样（`tools/still-motion-golden-{life,core,water,sphere}.mjs` → `tests/fixtures/still-motion-golden-*.json`），再拆，然后断言 dt=0 时合成器输出与金样逐位相同、静层不读时钟、动层只读静层数据。合成器的导出名和行为不变，调用方不用改。
- 4 组，19 个合成器：
  - life：birds、birds-orbit、butterflies-orbit、butterfly-orbit、butterfly-flock。16 键 / 184 断言。
  - core：fog-envelope、grass-cards、ballistic-table。17 键 / 108 断言。
  - water：waterfall、waterfall-ribbons、watervol、splash-rings、splash-c07、smoke、smoke-c01。29 键 / 213 断言。
  - sphere：sphere-stages、planet-relax-c08、world/town-growth、world/build-reel-c09。11 键 / 53 断言。
  - 明细见 `STILL-MOTION.md` §③ “P6 续拆”。
- 如实不拆：
  - `ballistic-lut`：唯一和时间有关的是离线烘表，运行时只查表。
  - `scenes.js`、`scenes-r56.js`、`planet-town`、`sphere-world`、`world-sphere`、`planet`：本来就是纯静层。
  - `world/view.js`、`world/app.js`：渲染壳，留在计划里。
  - fusion / spherefusion、scene / app 装配循环、雪层：未拆，留在计划里。
- 8 个缺静/动笔记的视频：这几条学习记录只有审计日志，规则词表匹配不到。新表 `TigerMessenger/src/scene-authoring/catalog/video-still-motion-supplement.json` 逐条写了原文引语：7 条取作者原帖，995034777756536833 没有原帖文字，取学习笔记。找不到原文的一侧留空，不编。只在规则分不出静/动时才补，补的条目标 `补注:caption|note`，逐视频页显示原文引语。新单测断言每条引语在原帖或笔记里逐字存在，并且规则已分出的视频不被覆盖。
- 顺手修复：产品能力代码不再引用测试夹具。`forcePrefab` 等逻辑从 `tests/fixtures/g5-prefab.mjs` 移到 `src/build/prefab-force.js`，夹具改为从 src 重导出，`p5a-layers.js`、`p5a.js`、`prefab.html` 改调 src 版本；grep 确认 `src/` 下没有 `tests/` 引用。
- 验收：
  - R 全套 575 → 579 通过（+4 个拆分测试），`test-capabilities` 150/150。
  - TM node 676/678，2 个失败是已知的 seed-report 版本钉基线。
  - learning-flow 浏览器全过；`build-learning-pipeline --check` 一致。

**P6 披露**
1. 水组第一版被驳回、重做：动层把逐实例属性挂到了静层几何上，测试再按属性名排除。现在逐实例属性只挂在包装几何上，包装几何和静层共享 attribute 与 index，测试对静层做完整 `deepDigest`。
2. 海鸥栖位占用从栖位对象上的 `p.taken` 改记到 `Birds.taken` Map（全仓没有外部读取）；build-reel 静层单独重建时不比 `world.version`（这是建造历史计数，不属于岛本身）。
3. 游戏用的 R 副本（`TigerMessenger/src/vendor/townscaper-rea-refactoring`）没有同步 P6 拆分。拆分后输出逐位相同，游戏行为不变；`vendor-sync.json` 重生成后显示 6 个待升级文件（battle-c01、island、unit-shadow-batch、shore、fine-portals、navmesh-flow），来自之前几轮的修复，不是 P6 引入的，没有在本阶段搬入。
4. wfc.prefab-force 的模块路径改成 `src/build/prefab-force.js` 后，自动归线多了一个次要线（导航），所以 tree-script 计数 375 → 376；主线仍是 WFC，各线主线合计仍是 220。
5. 测试改动：只新增 4 个拆分测试和 1 个补注单测，没有改任何已有断言或阈值。

**P3 如实留缺口（12 个仍是 L3，只缺 ④）**
- 原版没有可比实现：build.multitile-tower（R 是三维 WFC，原版无）、combat.keyframe-rig / combat.melee-poses（自创关键帧）、render.stroke-lines、planet.light-ink-rim（原版是 WebGL/GLSL 后处理，node 下无可比像素）、object.scale-variety、object.yaw-variety、building.prefabs、building.sites、planet.weather-snow-cover。
- relief.river、relief.rivernav：`origin: video`，规则禁止挂 ④。
- 另：relief.fields 仍 L1（无原版）、mountain.anchor 仍 L0（无来源）、planet.grid-subdivision 仍 L6（无擂台）；P3b 后另有 7 个因真页擂台不过回到 L6（见上）。
- 测试改动披露：没有放宽任何阈值。reg-parity-c 的 no-drift 测试因颜色修复重生成（颜色差异登记被删除，因为已逐值相同）；relief-pipeline 只加断言；capability-practice-browser 截图扩展名改为与落盘一致。

**披露**
1. 没长出能力的视频 69 → 70：1305951750638231552 原先错挂了 planet.light-time，现在去掉；另有 13 个战斗视频去掉了不成立的链接。
2. relief.fields 留在 L1：曾挂 `fieldstripes.js` 作 ②，核对后发现那是条纹配色，与地块划分不是一回事，属于牵强挂靠，而且 `origin: video` 的能力规则上不准挂原版，已撤回。
3. mountain.anchor 仍是 L0：没找到原版与来源证据。
4. planet.sea-level 的 ② 证据是同一种阈值思路，不是逐帧复现。
5. 目标场景的预览在游戏里只显示湖内部分；验证在 worker 里对完整数据进行。

## 一、现状：缺口在哪一段

| 段 | 现状 | 缺口 |
|---|---|---|---|---|
| ① 视频（来源） | 285 个，缩略图 285/285 | 8 个视频没有静/动笔记依据 |
| ② 学习（REACode 初学） | 285 个都有学习轮次 | 109 个能重构但未走全链的视频中，55 个没挂 REACode 原文件 |
| ③ 重构（重新构造的能力） | 271 个视频有重构产物，180 个产物 | 14 个视频未重构（8 个是广告/贺卡/CAD，判不适用；6 个真缺） |
| ④ 能力树 | 168 个可执行能力，27 条能力线 | 69 个视频没有长出能力；84 个能力卡在 L3；0 个到 L8/L9 |
| ⑤ 系统工坊实践 | 153 ✓、15 ◐、0 ✗ | 15 个 ◐ 只加显示层、不改体素，缺验收目标 |
| 先静后动 | 3 处已拆（岸浪、建筑生长、战斗单位） | REACode 还有 52 个静动混写文件未拆 |

能力成熟度（9 级）：L1 看过来源 · L2 原版有实现 · L3 重构有落点 · L4 行为等价/差异登记 · L5 可执行+单测 · L6 实景端到端+截图 · L7 过擂台 · L8 用户采用 · L9 默认进游戏。

当前分布：L7 65 · L6 1 · L3 84 · L2 9 · L1 4 · L0 5。

资产雷达：修正缺口算法（缺口 = 未覆盖资产数）后，7 类资产都已覆盖，资产侧 0 缺口。**真正的缺口在成熟度和视频链路上**，不在资产上。

## 二、补全阶段（按收益排序）

### P1　证据补登：先把“做了但没记上”的补上（预计 1–2 小时）
- **18 个能力**：L5–L7 证据都有，只缺 L4 等价登记（附录 B）。补 parity 记录后直接升到 L7。
- **18 个能力**：卡在 L0–L2，缺来源、原版或重构落点（附录 D）。逐个补 evidence 路径；找不到的如实降级，不硬凑。
- **55 个视频**：已重构但没挂 REACode 原文件。按 `where` / 模块名回链到 405 个原文件。
- 验收：`build-learning-pipeline --check` 一致；L7 从 65 提到约 83；“四段全通”视频从 162 上升。

### P2　系统工坊实践补目标：15 个 ◐ 变 ✓（约 2 小时）
- 13 个建筑/地形能力（拱、悬挑、海蚀柱、隧道、高脚屋、木构等）：现在只加显示层，不改体素。
  - 每个给一个专用目标场景和可测断言，例如“体素数变化”“导航可达格变化”“截图像素差”。
- `life.animals`：verify 为 warn，需查明原因。
- 验收：practice 168/168 ✓，或少数如实标“仅显示层（设计如此）”。

### P3　L3 → L7：66 个只到“重构有落点”的能力（主体工作，约 4–6 小时，分 3 批）
按能力线分批，每个能力补齐四件证据：
1. L4：与原版的行为对拍或差异登记（parity json）。
2. L5：能力封装进 capabilities 注册表，加单测。
3. L6：系统工坊实景跑一次，存截图。r63 的 153 次实践结果应直接作为 L6 证据，目前没有计入。
4. L7：进擂台对比。

批次：
- 批 1：导航 15、生物与装饰 7
- 批 2：地形 5、网格 5、战斗、建筑
- 批 3：其余各线

验收：L3 数量 84 → 0，或剩余项附书面理由。

### P4　视频长出能力：69 个“未进能力树”的视频（约 3–4 小时）
先分诊，不硬塞：
- **长新能力**：44 个 seed 级里机制明确的（网格 20、工具 9、纹理 6 为大头），新建可执行能力，走 L3→L6。
- **嫁接**：16 个 graft 级，挂到已有能力的 `learn` 字段即可。
- **判不适用**：7 个 fallen 级加纯展示片，标“不适用”，移出缺口统计。

14 个未重构视频：
- 8 个判不适用。
- 6 个真缺，逐个重建：
  - 827561690896162816、817323301357948928：Bad North 方阵推进 / 守台地
  - 777501038274281472、777596437534240768：手绘木屋与锯齿草地
  - 1277554535297236994：语言切换控件
  - 815236105079398400：多级台地 + 白描边

验收：“未进能力树”从 69 降到只剩判不适用的；Sankey 里“未重构”列只剩不适用。

### P5　薄弱能力线加厚
按“视频多、能力少、平均级别低”排序：

| 能力线 | 平均级 | 能力 | 视频 |
|---|---|---|---|---|---|
| 工具 | 1.9 | 8 | 62 |
| 球面 | 2.3 | 3 | 37 |
| 建筑 | 2.4 | 7 | 44 |
| 战斗 | 2.6 | 8 | 50 |
| 光照 | 4.6 | 7 | 96 |
| 导航 | 4.0 | 20 | 129 |

光照和导航的级别不低，但视频远多于能力，说明看过的东西没长成能力。与 P4 合并执行。

另外需要**校正能力线归属**：`build.candles`、`water.cascades`、`terrain.field-stripes` 等被归在“导航”线下，明显不对。归线错了，能力树就是乱的。

### P6　先静后动拆分：52 个混写文件
按 STILL-MOTION.md 的影响排序：
- fusion / spherefusion
- 鸟群、蝴蝶群
- scene / app 装配循环
- ballisticlut
- fog / snow / waterfall / watervol / splash / smokefx / grasscards 粒子推进

每个文件先生成金样，再拆，保证逐位相同。另外补 8 个缺静/动笔记的视频。

### P7　L8 / L9：要靠你来完成
- L8“用户采用”只能由你逐个看视频、讨论后确认。
- L9“默认进游戏”：在 L8 的基础上，决定哪些默认开启。

**P7 工具（完成；L8 仍是 0，等你点）**
- 逐视频页（`pipeline.html?learningView=video&video=<id>#learning`）顶部新增「⑧ 你的裁决 · 用户采用」：
  - 按钮：✓ 采用 / ✗ 不采用 / 💬 待讨论 / 撤销；
  - 采用时勾选这条视频里你认可的能力（默认全勾，至少一个）；没有可执行能力的视频不能「采用」；
  - 备注框；进度「已裁决 n / 285（采用 / 不采用 / 待讨论）」；视频下拉框前标 ✓ / ✗ / 💬。
- 写回路径：
  - 有后端（`backend/main.py` 的 `POST /api/learning/video-verdict`）：直接写 `catalog/video-verdicts.json`，并由全部裁决重算 `catalog/adoptions.json` 里 `source: learning-video-verdict` 的部分（别的来源原样保留）；
  - 只有静态服务器（8799 的 python http.server，POST 返回 501）：存本机浏览器，页面写明「只存在本机，未写回 catalog」；点「导出本机裁决」得到 JSON，再 `node tools/refactor/import-video-verdicts.mjs <文件>` 导入 catalog；
  - 之后重跑 `build-capability-maturity.mjs` → `build-learning-pipeline.mjs`，⑧ 才出现在成熟度里。
- 防自动标注：
  - 规则只收 `by: 'user'` 的单次点击（JS `src/scene-authoring/video-verdicts.js` 与 Python `backend/video_verdicts.py` 同规则，单测用同一输入对拍）；
  - 单测扫描 `tools/` 与 `backend/`：能写这两份文件的只有导入工具和后端点击接口，生成脚本一个都不写；
  - 打开页面不产生任何记录（浏览器测试断言）。
- 披露：`build-capability-maturity.mjs` 给 ⑧ 挂证据时也要求 `by === 'user'`（原来只在判定器里要求，挂证据处没要求；现有数据没有 adoptions.json，输出不变）。`studio.js` 引用版本号按现有测试约定升为 `maturity-r16`。
- 验证：`tests/video-verdicts.test.mjs` 6/6，`tests/video_verdicts_test.py` 4/4，`tests/video-verdict-browser.mjs` 6/6（独立浏览器上下文；采用 → 本机 → 刷新仍在 → 导出 → 导入临时 catalog → 待讨论 / 不采用 / 撤销），learning-flow 浏览器通过，TigerMessenger node 682/684（2 个是既有 seed-report 版本号基线），`build-learning-pipeline --check` 一致。

### 收尾①　游戏 R 副本同步（vendor-sync 归零）
- 同步：`TigerMessenger/src/vendor/townscaper-rea-refactoring/src` 换成最新 R，共 14 个文件，另补 18 个静/动依赖。
  - 13 个由 `vendor-sync.mjs --apply` 升级：之前待升级的 6 个，即 battle-c01、island、unit-shadow-batch、shore、fine-portals、navmesh-flow；P6 拆分 7 个，即 ballistic-table、fog-envelope、birds、smoke、splash-c07、planet-relax-c08、sphere-stages。
  - waterfall（P6 拆分）用新参数 `--take` 显式覆盖。它的 7 行“本地独有”是 R 的 r332 旧常数（帘宽 0.44、龛顶 +0.12），r332 版在 R 里从未单独提交；文件里没有 `[TM]` 改动。覆盖后用上 r362/r368 的标定：帘宽 0.595、龛顶 −0.18、水头下移 0.15。这是唯一一处可见形制变化，来自上游标定，不是本次新写。
  - 结果：`vendor-sync.json` 中 upgrade 0、blocked 0、addedDeps 0，same 166 → 198，副本文件 192 → 210。
- 工具修了两处误判（都有新单测 `TigerMessenger/tests/vendor-sync.test.mjs`，用 4e52ed335 的旧副本文件反证）：
  1. `export const A = 1, B = 2` 只认第一个名字，所以 splash-c07 被误判 blocked。
  2. `git log --follow` 会略过合并提交。ballistic-table、birds 的副本版本只在 main 合并（f90201af4 的冲突解决）里出现过，因此被误判 fork。现在同时并入 `--full-history`。
- 新增：fork 行写 `localLines`（任何 R 历史版本都没有的行数）和 `tmMarks`（`[TM]` 行数）；`--take` 只接受无 `[TM]` 的 fork；`--vendor` 只供测试指定临时副本。
- 保留的 12 个分叉（不覆盖，逐个核过）：
  - 有游戏侧真实改动的 9 个：battle（22 行，登陆点 focus、MAX 420）、landing-plan（4 行）、view（7 行着色器）、learnpanel（2 行）、camera-motion（4 行 GLSL 孪生注释与函数）、grid（relaxPolygons areaPull）、bake（AO 混色）、battle-navigation（doorCost）、app（window.rea 暴露 loadScene）。
  - 没有独有行、但属于地形核心的 3 个：shape、terrainmesh、worldmesh。副本是 R 某个未单独提交的中间版拼合，换最新会改动游戏地形，不在本次“行为不变”的范围内，留待单独评估。
- 行为对照：同一组 16 个游戏页浏览器测试在同步前后都是 12 过 4 挂，挂的项目和失败信息逐字相同。
  - 通过：battle-apostles、nav-fine-portals、nav-traffic、nav-arch-through、nav-through-synthetic、nav-footing、thin-platform-climb、fx-apostles、morris-live、apostles-look、planet-caps、learning-flow。battle-apostles、nav-traffic、nav-fine-portals 的报告除运行目录外逐字相同。
  - 同步前就挂的 4 个：nav-parity（门洞加价口径缺口没列出）、viking-apostles（240s 超时）、fx-sediment-projectiles（0 高截图）、lightlife。
  - lightlife 同步前那次是“动物 9 只不在陆地”，同步后是 7 个节点、无动物。用 HEAD 副本复跑一次，也是 7 节点、无动物（陆地格 4）：moss 场景采样随运行时状态波动，与同步无关；动物能力的 Worker 直接引 R 最新，不经过副本。
- 其他验证：副本所有具名导入（副本内与游戏侧）逐个导入核对，0 缺失；waterfall、birds、ballistic-table 新版导出 ⊇ 旧版；TM node 685/687（2 个既有 seed-report 基线）。

### 收尾②　行星视图 / 近景擂台（10 个卡在 L6 的显示层能力）

判据沿用 registry-live，一个数没改：动画遮罩外改后变化 ≥ 0.2%、放弃后差 ≤ 0.2%、体素回原样、console 0 error。只换相机。视角规则在跑之前定好，没有按单个能力调：
- 天空/行星类（effects.planetatmo、effects.skyfilm）：用行星视图，取系统工坊行星页签的默认机位 `camera.planet {yaw 0.6, pitch 0.35, distance 720}`。
- 其余 8 个：镜头对准该显示层自己的物体（新增 `cap.frameLayers`）。

结果（第 2 轮为准，报告 `TigerMessenger/artifacts/registry-live-arena/run-1796682015735/`，每个能力有 `<id>-{before,after,reverted}.jpg`）：

| 能力 | 视角 | 改后变化（遮罩外） | 放弃后差 | 结果 |
|---|---|---|---|---|
| effects.skyfilm | 行星 | 11.85% | 0.165% | ✓ → L7 |
| life.butterflies-orbit | 近景 | 0.32% | 0.097% | ✓ → L7 |
| grid.graph-bands | 近景 | 0.40% | 0.000% | ✓ → L7 |
| tools.qa-monkey | 近景 | 4.48% | 0.095% | ✓ → L7 |
| ui.lang-capsule | 近景 | 1.52% | 0.002% | ✓ → L7 |
| effects.planetatmo | 行星 | 0.094% | — | ✗ 留 L6：大气光晕挂在湖面局部坐标，放到行星尺度太小，看不出 |
| world.cube-sphere | 近景 | 0.136% | 0.316% | ✗ 留 L6：方球体在网格外侧（x 34–46），只能按最近 1 格取景，镜头没对准 |
| effects.backlit-rim | 近景 | 0.068% | — | ✗ 留 L6：层计数为 1（外壳已挂上），但取景没取到它的物体，镜头停在默认视角；原因未查清 |
| life.birds-orbit | 近景 | 0.126% | — | ✗ 留 L6：海鸥绕整岛飞，包围盒覆盖全岛，近景就是全景 |
| effects.birds | 近景 | 0.160% | — | ✗ 留 L6 |

成熟度（严格）：L7 146 → 148，L6 8 → 6。另外 3 个新过擂台的能力还缺 ④ 等价登记，所以严格口径停在 L3；宽松口径 L7 208 → 213。

披露：
1. 新增的钩子只动镜头，不动数据和图层：
   - `capability-runtime.js` 的 `cap.frameLayers`：取挂层后新出现物体的包围盒，按盒子大小选格子，交给场景自己的 `frame`；
   - `studio.js` 的 `__tmArena.camera()`：`{planet}`、`{layers}`、`{reset}` 三种；
   - 运行时引用版本号 `cap-r1` 升到 `cap-r2`。
2. 跑了两轮。第 1 轮（`run-1796681677935`）取景只看 `setLayers` 当下新增的物体，并取包围盒水平范围内的格子，鸟类取到了全网格。第 2 轮把取景改成"挂层后所有新物体 + 按盒子大小选格子"，这是机械修正。两轮过与不过的名单相同；数值以第 2 轮为准写入 `registry-live.json` 和 `arena/<id>.json`。
3. registry-live 总数：119 个里过 114 个（之前 109 个）。
4. 测试：TM node 685/687（2 个是已知 seed-report 基线）；learning-flow 浏览器测试全绿；`build-learning-pipeline --check` 一致。

### 已知残差（如实保留，不计入补全）
- ballistic-lut：8/77 差一个量化档，已穷举约 1400 种变体。
- spheretown：seed7 超额 0.355。
- floatprobe：只有 2 台真实设备。
- squad-footprint：5px 噪声。

## 三、执行与节奏
- 顺序：P1 → P2 → P3（3 批）→ P4 → P5 校线 → P6，P7 随你看片同步进行。
- P1+P2 做完即可看到显著变化：L7 约 65→83，实践 ✓ 153→168。
- 每批完成后，学习页的 Sankey、成熟度分布、实践徽章会自动刷新，因为数字都来自同一个 JSON。
- 每批的验收标准：
  - node 全量测试通过
  - learning-flow 浏览器测试通过
  - `--check` 一致
  - 附截图

### 附录 A：只到 L3 的 66 个能力（缺 L4–L7），按能力线
- 导航（15）：`build.candles`、`build.lighthouse-site`、`build.stilts`、`build.timberframe`、`build.tower-crown`、`combat.crowd-fluid`、`combat.poly-flow`、`effects.vox-debug`、`grid.distcontour`、`terrain.field-stripes`、`terrain.ground-patches`、`terrain.terrace-slabs`、`water.cascades`、`water.icefringe`、`water.tideflat`
- 生物与装饰（7）：`build.italian-wires`、`effects.birds`、`effects.skyfilm`、`effects.splash-rings`、`life.birds-orbit`、`life.butterflies-orbit`、`life.butterfly-flock`
- 地形（5）：`build.buildanim`、`terrain.final-rings`、`terrain.river-joint-rebuild`、`terrain.stepped-soft-slopes`、`world.ladder-climb`
- 网格（5）：`build.loop-support`、`grid.halfedge-arrows`、`grid.mixed-tri-quad`、`grid.straight-runs`、`lines.loop-tint`
- 建筑（4）：`build.backyard`、`build.lightcap`、`build.lsystem-dragon`、`lines.grass-plot`
- 描线与纹理（4）：`build.texture-slots`、`effects.backlit-rim`、`effects.decal-boil`、`render.stroke-lines`
- 战斗反馈（4）：`combat.keyframe-rig`、`combat.melee-poses`、`effects.blood-field`、`ui.order-badge`
- 植被（4）：`life.grass-cards`、`lines.dark-contour`、`lines.grass-edge`、`lines.paint-blotch`
- 工具（3）：`build.mesh-merge`、`debug.job-clock`、`ui.bind-chain`
- 模块约束（3）：`build.module-census`、`build.multitile-tower`、`terrain.quad-surface-nets`
- 配色（2）：`build.palette-author`、`world.occupancy-mask`
- 弹道（2）：`combat.ballistic-candidates`、`combat.ballistic-lut`
- 球面（2）：`effects.planetatmo`、`world.cube-sphere`
- 光照（2）：`lines.view-modes`、`world.voxel-shell`
- 精灵表示（1）：`asset.uv-tight-pack`
- 烟火（1）：`lines.rim`
- 水的消费者（1）：`water.waterfall-ribbons`
- 岸线（1）：`water.waterline`

### 附录 B：L4–L7 都有、只缺 L4 等价登记的 18 个能力
`battle.garrison`、`battle.stage`、`battle.waves`、`building.edit`、`building.joint-wfc`、`building.prefabs`、`building.sites`、`light.time`、`mountain.pathway`、`mountain.protect`、`mountain.terrace`、`planet.light-view-grade`、`planet.sea-foam`、`planet.sea-reflection`、`planet.weather-snow-cover`、`relief.river`、`relief.rivernav`、`terrain.preserve`

### 附录 C：未进能力树的 69 个视频，按能力线
- 描线与纹理（9）：1781405550061687016 投影 patch（草/水）+ 手工 ；1704246032626762189 顶面大色块柔和无接缝、无平铺瓦片，机；1703750394164199473 r343 复核，四项可观察行为(不规；1696896119794479541 Art Nouveau 草斑块越崖沿；1696864977171189980 顶面米黄大斑更大更少、到崖肩整齐停住；1480635131614355459 演进=素坯→大笔触柔斑铺开→定型，两 …
- 网格（9）：1677242779162877952 增量插点压力测试已完整：trigra；1670790425232175108 片=同一管线在方/六/三角三档纯格型；1490068909042642944 机制=邻接图环带布局：4条同心环带（；1471817524148940807 片内=阶段流水线循环4轮（空→白线框；1332410042784641026 机制与片中一一对应（块松弛、块边界共；1302686201401442309 bug现场：翻折块塌成暗色皱褶、邻格 …
- 未归线（6）：777501038274281472 三栋手绘橙木屋+锯齿边草地片的慢速巡；777596437534240768 与 7775010382742814；1239901715266244609 原文是给旧作Bad North打广告；1210969316071477248 爸妈来访搭的小镇展示片，红/蓝/黄/；984703192465330176 8人举蓝圆盾围成一圈+三叉尾绿旗，5；913407568730615808 彩色线框长方体绕岛径向排布+地面白圈
- 工具（6）：1430224300003545091 f0079–0117 导出面板升起（；1370772056279805953 Steam商店页滚动录屏(白色log；1344290848180203523 片内五件机制逐件对页全中：种子化连续；1260586697538113537 逐块长出+落水冠状泡沫与外圈点环+同；1198957499027795969 **订正 r284 的「末段 3 行；863019585162932224 画面只能证明跨多帧反复重建（碎片逐帧
- 模块约束（5）：1582293326815862786 0–190 为二维导航图生长（细暗线；1164926304640229376 块体外墙严格贴合地面不规则多边形弯边；793806535898136576 片子=困难管道tile集，红线格套盒；795010582239997952 片子=白框选中单个建筑构件、黄绿细线；865200072685912064 四件机制全部在页内：8×8 槽位 W
- 界面装饰（5）：1277554535297236994 是一条窄条录屏的语言胶囊控件：左右箭；1242824460325052417 面板开合逐帧判为0–77关/78–3；1201179450668441600 本轮补运行验收并收口：图标工具条接主；1105131621391495176 单场+扭动相位已在GPU上验（墨量4；1016680972610359298 原片既有单Move目标确认也有横排三
- 战斗反馈（4）：817323301357948928 同一批素材的另一段：三团方阵远景缓慢；1010979395719319552 每0.26-0.31s一张切角八边形；958371606350454784 同构图蓝底单人像硬切，脸形/发型/眉；820977247083528192 原片=Unity网格姿态循环+脚下接
- 精灵表示（4）：1765115069837221962 臂=真实碰撞查询的树解析（150步逐；1765041830461055127 删除真生效（60步里删25/加35，；1764958522398146667 图集正方形按尺寸族分色装满+3D线框；911913981731885056 【2026-12-02 补完】f00
- 光照（4）：1580846877855338497 mega texture↔六向光体积；1580835075629133825 片=台地峡谷，凹腔内壁恒冷灰蓝、受光；1062374549407350790 腐化复核未漂：墙面连续渐变无face；823848950553780226 尘团形制按片重定：发射由概率撒点改按
- 导航（4）：974579499802202113 同一套教学gizmo另一种时长：灰模；974564862729838592 灰模三角网上一个白球带RGB轴箭头，；959752525867036672 片内是三级台地小岛上对偶格白线按余弦；810878197134950401 片子=棕红岩台上白色采样点+大量点对
- 地形（3）：832633189277409280 三次崩解 f0035-45/f007；1579474420749725696 layers 线稿「层理跟沿口弯」补；906416813810049025 拱洞是真穿山（200–299 能看穿
- 建筑（3）：1995813566344011807 室内 CAD 线稿漫游：阁楼床+攀爬；1246074663546916873 院子道具两套交替（草坪+石篱+大树 ；1189902695303458816 补页面入口缺口：此前 steel-f
- 岸线（2）：1664565063552847873 片内=平流场按 plasma 色带铺；1215642481162887168 r392 复核未腐：town-gro
- 球面（1）：1338829205157646336 球极投影按半径插入（超级三角→逐点→
- 镜头（1）：1310503825510367232 塔身竖棱全片平行+近大远小同时成立
- 生物与装饰（1）：1212732478458343424 同一对墙 3 条平行绳、档距 0.6
- 火焰（1）：1056992291108413446 寿命归一年龄、出生尺寸、到期disc
- 共享风（1）：926890207298899969 白模档4段(0020–0030/01

### 附录 D：L0–L2 的 18 个能力及缺的级别
- `build.lighthouse` L1，缺 L2
- `build.lighthouse-light` L1，缺 L2
- `fx.replay` L0，缺 L1/L2/L4
- `object.path-spacing` L0，缺 L1
- `object.scale-variety` L2，缺 L3/L4
- `object.spacing-relax` L2，缺 L3
- `object.yaw-variety` L2，缺 L3/L4
- `planet.chart-split` L1，缺 L2/L3
- `planet.light-ink-rim` L2，缺 L3/L4
- `planet.light-time` L2，缺 L3
- `planet.sea-level` L0，缺 L1/L2/L3
- `planet.weather-kind` L2，缺 L3
- `relief.fields` L1，缺 L2/L4/L6
- `scene.palette-unify` L2，缺 L3
- `scene.style-pack` L2，缺 L3
- `scene.tone` L2，缺 L3
- `mountain.anchor` L0，缺 L1/L4
- `combat.berth-schedule` L0，缺 L1
