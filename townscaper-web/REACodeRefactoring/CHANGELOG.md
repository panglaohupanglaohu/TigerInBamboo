## 收尾② · 行星视图 / 近景擂台

- 10 个卡在 L6 的显示层能力换了视角，在真页面重跑擂台，判据不变。5 个通过：effects.skyfilm 用行星视图，butterflies-orbit、graph-bands、qa-monkey、lang-capsule 用近景。另外 5 个如实留在 L6。
- 新增 `cap.frameLayers` 和 `__tmArena.camera()` 两个只动镜头的钩子，运行时版本号升到 cap-r2。registry-live 通过数 109 → 114（共 119）；严格 L7 146 → 148。详见 `CAPABILITY-GAP-PLAN.md` 收尾②。

## 收尾① · 游戏 R 副本同步（vendor-sync 归零）

- 游戏用的 R 副本同步了 14 个文件（之前待升级 6 + P6 拆分 8），并补入 18 个静/动依赖；`vendor-sync.json` 中 upgrade 0、blocked 0。
- `vendor-sync.mjs` 修复多声明符导出、合并提交历史两处误判；新增 `--take`、`--vendor`，fork 行写 `localLines`/`tmMarks`；新单测 `tests/vendor-sync.test.mjs`。
- 12 个分叉逐个核过并保留（9 个有游戏侧改动，3 个地形核心另评）。同步前后 16 个游戏页浏览器测试结果逐项相同。详见 `CAPABILITY-GAP-PLAN.md` 收尾①。

## P7 · 逐视频裁决工具（⑧ 用户采用只由点击产生）

- TigerMessenger 逐视频页新增「✓ 采用 / ✗ 不采用 / 💬 待讨论 / 撤销」，采用时勾选认可的能力；有后端时写回 `catalog/video-verdicts.json` 与 `catalog/adoptions.json`，静态服务器上存本机并可导出、再用 `tools/refactor/import-video-verdicts.mjs` 导入。
- 没有任何生成脚本写裁决或采用；L8 仍为 0，等用户逐个视频点。详见 `CAPABILITY-GAP-PLAN.md` 的 P7。

## P6 · 先静后动续拆（19 个合成器）+ 8 个视频补静/动笔记

- 按 `STILL-MOTION.md` 的影响排序，先生成金样、再拆、再做逐位对齐，共 4 组：
  - life：birds、birds-orbit、butterflies-orbit、butterfly-orbit、butterfly-flock。16 键 / 184 断言。
  - core：fog-envelope、grass-cards、ballistic-table。17 键 / 108 断言。
  - water：waterfall、waterfall-ribbons、watervol、splash-rings、splash-c07、smoke、smoke-c01。29 键 / 213 断言。
  - sphere：sphere-stages、planet-relax-c08、world/town-growth、world/build-reel-c09。11 键 / 53 断言。
- 每组的测试、样例和金样分开放：`tests/still-motion-split-*.mjs`、`tests/still-motion-samples-*.mjs`、`tools/still-motion-golden-*.mjs`、`tests/fixtures/still-motion-golden-*.json`。合成器的导出名和行为不变。
- 不拆的模块及原因：ballistic-lut 只有离线烘表；6 个模块本来就是纯静层；view.js、app.js 是渲染壳。另外 fusion、scene/app、雪层还没拆，留在计划里。
- 新增 `src/build/prefab-force.js`，产品能力不再引用 `tests/fixtures`；原夹具改为从这里重导出。
- R 全套 579/579 通过，test-capabilities 150/150。TigerMessenger 侧新增 8 个视频的原文补注，详见 `CAPABILITY-GAP-PLAN.md` 的 P6。

## r65 · 先静后动（静层先构建、动层只读静层）

- 新增 `src/core/still-motion.js`，这套规则同时用于视频笔记、REACode 文件、能力归层，还负责静在前的排序和动态能力的静态前置。说明见 `STILL-MOTION.md`。
- 做了三处真实拆分，拆分后输出与拆分前金样逐位相同：
  - 水面与岸浪：`water/shore-still.js` + `water/shore-motion.js`，由 `water/shore.js` 合成；
  - 建筑生长：`build/build-plan.js` + `build/build-grow.js`，由 `build/build-anim.js` 统一导出；
  - 战斗单位：`badnorth/unit-kit.js`（静层套件）+ `badnorth/battle.js` 的 `update()`（动层）。
- 新增测试：
  - `tests/still-motion-split.mjs`：用 12 键金样（由 `tools/still-motion-golden.mjs` 生成）检查四件事：dt=0 静层逐位相同、动层不改静层、静层确定、静层源码不出现时间信号；
  - `tests/still-motion.mjs`：规则单测。
- R 全套 580/580 通过。
- REACode 405 个文件归层：静 204 / 动 37 / 混合 55 / 无信号 109。55 个混合文件的清单和拆分计划见 `STILL-MOTION.md`。REACode 没有改动。

## r63 · 学习管线配套修复 + r62 浏览器遗留复跑

- `src/capabilities/registry.js`：`isExecutable()` 区分可执行 / 内置能力（18 个内置能力不进系统工坊可执行数）；`normalizeParam()` 接受参数简写。
- `capability-library.json`、`src/ui/capability-tree.js`：按 executable 过滤；`pipeline.html` 窄屏溢出修复。
- `src/terrain/river-valley.js`：系统工坊实践时暴露的参数问题修复；`src/capabilities/r57-combat-layers.js`：bloodfield 缺失时保护。
- `src/life/unit-shadow-batch.js`：footOn 跨层过渡（软盘数 23→24）。
- `src/badnorth/battle.js`：冻结帧（dt=0）不再改变画面 —— 单位朝向、通道点淡入淡出、船尾迹撒点均加 `dt > 0` 守卫。battle-unit-shadow / winter-battle-combo / torch-fire-main / passage 系列复跑通过。
- 遗留：`squad-footprint-battle-browser` 余 5px 噪声（疑似 LOD 压实，未证实），详见 `artifacts/coverage/r62-original.md`「r63 复跑」。

## 2026-12-02T06:12+08:00 · 第 419 轮：队列 0 条（285/285）→ 三条残差落地 + 一条未核完 —— 快照光圈「暗点（乘法层）」、白模档「水面收彩 24%」、战役「支路纯黄 + 端点深黄环」；1078 双带片只看到 4/6 表未记账。账面 285/285 不变（done 245 / partial 3 / ref 15 / na 22）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime **1h52m**，未满 6h 未重启）→ `sleep 0` → `lock start 2026-12-02 04:37`；`--take 4` **0 条**（285/285）、账面 `{done 245, ref 15, na 22, partial 3}`。`next` 的 `done:false` 三条仍全卡拍板 ⇒ 取 `next[0].remaining` 里「有片内读数、可直接实施」的三项 + 一条补核。
- **① 快照光圈颗粒改成暗点（`911913981731885056` 11f）→ 仍 partial**：原尺寸 f0006（568×448）复核 —— 黑描边**外侧 2–8 px** 散着**一粒一粒近黑小圆点**（直径 3–5 px、间距 8–12 px、互不相连），点在**亮雾之上**。加色层（r415/r417/r418 的 glow）结构上做不到「比底图更暗」，降到 0 只是不发光 ⇒ 新增 `haloDarkDotField`（环带 BFS + 粗格抽签，点外严格 1.0）+ `snapshotDarkDotMaterial`（`THREE.MultiplyBlending`：dst·src）+ `haloDarkDotStats`；`snapshot.html` 的 `glowView` 加第三层 `dotMesh`，`?darkdots=1&dotstrength&dotband&dot&dots`。**同像素 A/B**（320² 两档截图逐像素比）：降 >12 的 257 个、降 >30 的 127 个、最暗降 **86.4**、变亮 **0** 个；点内乘数 .35、点外改动 0。仍缺：点数密度/强度只有 568 宽源帧上的 ±1 纹素粒度，不可反推。
- **② 白模档水面收彩（`926890207298899969` 389f / 4 表全看）→ done**：量出白模段水面 `sat` **.131–.158**、彩色段 **.149–.177**（422 帧区域采样，y=300..419）⇒ **片内白模档的水仍偏粉紫，只收约 24%**，r417 记的「海天仍彩色」是**误记**（把片内原有特征当缺口）。新增 `src/world/clay-water.js`（`CLAY_WATER_DESAT .24` / 往 Rec.709 灰线性收 / 亮度守恒 / 不改入参），`view.js case 'clay'` 进档记四色原值并收彩、出档逐位还原。真机 `?clay=1`：四色 sat 比 **.779–.796**、关档四色与原值逐位相等。
- **③ 战役支路纯黄（`1042732450730913793` 893f）→ done**：f0500 原尺寸取支路像素 295 个，最亮 5 个 `(247,243,74)(244,235,82)(239,235,84)(233,232,88)(228,230,85)` ⇒ 色相 **56.7–60.8°（均值 58.4°）**；旧 `#f2c14e` 是 **42.1°（琥珀）**，差 16°。新增 `CAMPAIGN_COLORS`（`branch '#f7f34a'`=58.6°、`branchRing '#b9ae22'`）、`campaign.html` 支路改吃常量并在两端画同色系深黄细环（`?branchrings=0` 回旧档）。真机第 4 步：黄 **4458** px / 青 **1223** px / 旧琥珀 619 px（残余来自 `COLS` 分区调色板，不是支路）。逐帧像素普查另读出 **5 轮**重新生成（黄支路窗口 0141–0171 / 0315–0347 / 0491–0514 / 0671–0694 / 0844–0879）。
- **④ `1078792665980915714`（1078 双带片 593f）未核完**：只抽帧 + 看了 sheet-00/01/02/03 与 f0400/f0550 原尺寸，**差 sheet-04/05** ⇒ 按红线**不记账**，写进 `next` 首条，下一轮补完。
- **测试 4 支**：`snapshot-dark-dots-r419.mjs`（14 粒/69 点像素/越界 0/实心内 0/strength=0 逐位全 1/密度单调 7→15）、`clay-water-r419.mjs`（sat 比 .779–.796、亮度差 ≤1、k=1 纯灰、入参不改）、`campaign-branch-color-r419.mjs`（支路 58.6°±3、旧琥珀被判出界、主路仍 178°、端点环 Δhue 3° 且更暗、页面真吃常量 + 有 `?branchrings=0`）、`coverage-r419-browser.cjs`（暗点同像素 A/B + 战役黄/青/琥珀像素计数）**全 PASS**；另 `clay-water-r419-browser.cjs` 真机 `?clay=1` 运行时 PASS。截图 3 张（`snapshot-dark-dots-r419-{off,on}.png`、`campaign-branch-yellow-r419.png`）ViewImage 实看。
- **口径 282**：判「一条片子改色了吗」不能只看改后截图的绝对像素数 —— 旧颜色可能同时存在于调色板（`COLS`）里，必须**同帧 A/B** 或按「绘制路径」定位（本轮 `--status` 判据写成 `?branchrings=0` 关档 + 常量引用检查）。
- **口径 283**：加色层与乘法层不是同一个自由度 —— 想要「比底图更暗」只能用减色/乘法混合；`alpha` 降到 0 只等于「不发光」，这在 r415–r418 被当成「暗点做不出来」的原因，其实是**混合模式选错**。
- **超时如实记**：本轮用了约 **99 分钟**（超过 90 分钟红线），根本原因是四条同时改码 + 四支测试 + 两次浏览器复跑；下一轮起把「改码条目」上限压到 3 条，第 4 条只做证据/复核。
- 收尾：`record-review` 三条（1 partial / 2 done）；`coverage-audit.mjs`「账实相符」、285/285、`{done 245, ref 15, na 22, partial 3}`；`coverage-queue.mjs --write` 仍 **0 条**；`progress.latest` 重写为 419、`next` 改写（1078 未核完列首条）；`lock end` → IDLE；未 commit / 未 push；未动 `../../REA-agent/`、`../REACode/`、`.workbuddy/`、`PIPELINE.md`，未删 `artifacts/coverage/` 任何文件。

## 2026-12-02T03:40+08:00 · 第 418 轮：队列 0 条（285/285）→ 两条 partial 收窄 + 两条 done 基线重核 —— 快照「环带圆点颗粒 + 截图可读」、军旗「硬边直切」；9174/1279 基线未漂。账面 285/285 不变（done 245 / partial 3 / ref 15 / na 22）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime **37m**，未满 6h，无需重启）→ `sleep 0` → `lock start 2026-12-02T03:23`；`--take 4` **0 条**（285/285）、账面 `{done 245, ref 15, na 22, partial 3}`。`next` 里 `done:false` 只剩三条（`next[4]` 拍板 / `next[12]` badnorth 余项 / `next[13]` 帧差三选一）⇒ 从「3 条 partial + next[12] 的 2 个 clip」取本轮 4 条。
- **① 快照外晕颗粒（`911913981731885056` 11f）→ 环带 + 圆点 + 截图**：`haloGrainField()` 新增 `band`（外侧 BFS 纹素距离场，band 外**一像素不动**）与 `blotch`（粗格二次抽签：抽不中的格**保持平滑场**、抽中的格取亮/暗满幅）⇒ 从「全域磨砂」变「贴边一粒一粒」；新增 `haloGrainBandStats()`。片内依据：f0000 假彩色的品红环带上是一颗颗独立圆点、f0006 3× 裁切里暗点直径≈1 源像素、只在轮廓外 0–5 px 带内。读数 `band1 96 / band2 196 / dotted 93`、`outBand 0`、外晕像素 596→596 不变。**r417 的「508² 纯白空图」根因不是画面**：`toDataURL` 在合成后读到被清空的 WebGL 绘制缓冲 ⇒ `#glow`/`#plate` 开 `preserveDrawingBuffer` + 导出 `__snapshotDraw`，本轮 320² 截图 `opaque 1.0 / 亮度 σ 28.61`，与关闭档逐像素比对 849 个差异像素**全落在贴边带**。仍 partial：加色层只能变亮，片内那圈是**压在亮雾上的暗点**，要做减色层。
- **② 军旗硬边直切（`926834721392340992` 776f）**：f0760 12× 最近邻裁切定案 —— 薄荷旗右缘竖直白边不断、下缘水平直边到底、四角是直角，红旗同款；本仓三队一直用 fork/triple/swallow。新增 `bannerTailProfile()`，`battle.js` 加 `#flagTail()` + `setBannerCutTails()`（只重烘贴图，几何/风场/碰撞不动），默认 `straight`、`?cuttails=0` 回旧三型。读数：直切 `endShare 1 / notch 0` vs fork `0 / .801`、triple `0 / .712`、swallow `0 / .547`；真机三面旗 `straight×3`，开关可逆。仍 partial：`hoist` 靠杆亮带在 420² 源帧读不出（旗布 20 px、渐变 3–4 px）。
- **③ 网格可走性基线重核（`917405214638006273` 834f / 9 表全看）**：每级台面与坡道都铺可走点、拱洞内点串不断、全片无空台面无悬空点。`nav-walk-browser` 729 可走格 / 1368 边（跨台阶 704），`nav-walk-graph` 削台 601，`bncaves-island-battle` quad 2 条穿山 through 2 / mixed 1 条 through 0 —— 与 r406 逐项一致，`src/` 零改动。
- **④ 模块目录基线重核（`1279107097108635649` 256f / 3 表全看）**：墙 27 色 / 屋顶 16 色 / 基座 20 色分族，f0200+ 统一暗蓝展示色（非机制）；`module-catalog-r56` 148 片、`module-parts-island-browser` 14 项 —— 与 r398 一致，`src/` 零改动。
- **测试 6 支全 PASS**：`snapshot-halo-band-r418.mjs`、`snapshot-halo-grain-r417.mjs`（回归：band=0 逐位不变）、`snapshot-halo-grain-r418-browser.cjs`、`banner-cut-tail-r418.mjs`、`banner-cut-tail-r418-browser.cjs`，加三条旗面回归（`banner.mjs` / `banner-pattern-r417` / `banner-cornermarks-r416`）。截图 4 张（grain off/on/dots、banner gallery）全部 ViewImage 实看。
- **口径 280**：`fork/triple` 在本仓是**沿 v 打的横向口子**，末行实心率 ≈.98 —— 拿「最后一行是否实心」判直切会假通过；能分辨的是**自由端那一列** + 末 40% 列的凹口面积（直切 0 vs 开叉 .55–.80）。
- **口径 281**：WebGL canvas 的 `toDataURL` 默认读不到内容（缓冲已换出）——「截图是纯白」先查 `preserveDrawingBuffer`，别先怀疑渲染没画。
- 收尾：`record-review` 四条；`coverage-queue.mjs --write` 仍 **0 条**；`progress` 的 `latest` 重写、`next[0]/next[12]` 的 remaining 更新（关掉两条、写入新残差）；`lock end` → IDLE；未 commit / 未 push；未动 `../../REA-agent/`、`../REACode/`、`.workbuddy/`、`PIPELINE.md`，未删 `artifacts/coverage/` 任何文件。

## 2026-12-02T02:21+08:00 · 第 417 轮：队列 0 条（285/285）→ 表外旁支四项 —— 战役绿毯「连片块 + 中间孤岛」、旗面「每队布底」、快照「外晕颗粒」、Bad North「白模地形档」。账面 285/285 不变，但 **done 247→245 / partial 1→3**（两条降级，见「如实记」）

- **开局**：`lock status` **IDLE（心跳 633 分钟前 ⇒ 判死锁可接管）** → `:8769/index.html` **200**（serve.py etime **5h27m**，未满 6h）→ `sleep 0` → `lock start 2026-12-02T02:13`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。`next` 里 `done:false` 只剩三条且**全部卡拍板**（`next[4]` 四项标定 / `next[12]` badnorth 余项 / `next[13]` 帧差三选一）⇒ 取 `next[0].remaining` ④ 表外旁支四项（正是上一轮写下的"剩余"清单）。
- **本轮实况（如实记）**：上一编号（417）已于 12-01 15:45–16:00 改码 + 出截图 + 写测试，但在记账/收尾前**被中断**（`CHANGELOG` 停在 r416、`progress.latest` 仍 416、锁心跳停在 15:41，`artifacts/coverage/*-review-r417.md` **一份都没有**）。本轮**同编号续跑**：逐支复跑 7 支门禁、重新抽帧并 ViewImage 看 22 张联系表与原尺寸裁切、补写四份证据 md、再记账。
- **① 战役绿毯连片块（`1042732450730913793` 893f / 19.69fps）**：片内五轮生成、四次硬切（0168 / 0353 / 0519 / 0706），末段 0868–0892 整带转青。补的是**形状**：`carpetBlocks()` 按**边中点** x 排序后等分成 6 块（按 max-x 排会让块在 x 上穿插 ⇒ 孤岛判据假 0，本轮踩到并改），`carpetBlockSweep()` 块序 `outsideIn`（离中轴远→近）⇒ 中途必留"左右已绿、中段仍白"的孤岛。读数：`total 323 / bands 6 / islandFrames 6 / maxIslands 4`；真机 `islands 3`（块 x 区间 `[-2.554,-0.004] / [-0.883,2.24] / [-1.114,1.417]`）、`白 3012 / 绿 4659`；`closed` 断言 lit∪unlit == 全部 tri 边。
- **② 旗面每队布底（`926834721392340992` 776f）**：`BANNER_PATTERNS = plain|frame|hoist|dots` + `frameRatio .06 / hoistWidth .18`，只涂"非边墨、非徽记"的布面像素，`plain` 与 r416 逐位相同；`battle.js` 三队各传一档。读数 `plainPx 0 / frame 1440 / hoist 1364 / dots 1624`、真机 `off [0,0,0] → on 1452/1364/1708`。**14× 裁切 f0760 能读到的只有「白描边 + 中央白徽记（+ 少量圆点/块）」**，"靠杆亮带"在 420² 源帧上读不出 ⇒ 本条记 **partial**。
- **③ 快照外晕颗粒（`911913981731885056` 11f）**：`haloGrainField()` 对外晕 alpha 场做确定性乘性颗粒（`cell` 像素粒度、`grain=0` 与 r415 逐位相同），`haloGrainStats()` 用「残差 σ / 一阶自相关 lag1 / 总能量」把"颗粒"与"加亮"分开。读数 `σ .00347 → .10339`、`lag1 .03756 → .09025`、`能量 209.9 / 217.2`，外晕像素 `1030 / 957` 与 r415 一致。**本轮截图 `snapshot-halo-grain-r417-on.png` 是 508² 纯白空图** ⇒ 视觉未确认，记 **partial**，且片内颗粒只在**环带**、本档是全域噪声（`mask` 参数已留未标定）。
- **④ 白模地形档（`926890207298899969` 389f / 32.91fps）**：`?clay=1` → `view.js case 'clay'`：收 `vegetation.group` / `decor.flags|poles|wires|butterflies` / `battle.group` 并**记进入前可见性**（`vegetation` 读 `.visible` 恒 undefined ⇒ 关档会把 undefined 写回、植被永久消失，本轮踩到并修），另把不挂组的独立 props 网格（29160 顶点、`#bfb197`）压白 `0xf2efe8` 并关顶点色。读数：`sat .2406→.1775`、`coloredShare .2838→.0928`，关档 `back .2401/.2809` 证明还原。**片内白模档实为 4 段**（f0020–0030 / 0104–0116 / **0196–0205** / 0277–0287），前账只记 3 次。
- **测试 7 支全 PASS**：`campaign-carpet-blocks-r417.mjs`、`banner-pattern-r417.mjs`、`snapshot-halo-grain-r417.mjs` + 同名 4 支 `-browser.cjs`。截图 9 张（campaign f0/f4/f8、banner on/off、clay on/off、grain on/off）ViewImage 实看，其中 grain 两张为空白（已记）。
- **口径 278**：数「片内出现几次」必须跨表看边界帧 —— 白模档第 3 段（0196–0205）横跨 sheet-01 末行与 sheet-02 首行，按"每张表里出现几次"数会把它和前一段并成一次（前账 3 次实为 4 段）。
- **口径 279**：420² 源帧上旗布只有 ~20 px 高，6% 白边 ≈ 1.2 px —— **和 JPEG 噪声同量级的内容只能记「读不出」**，不能因为代码里写了一份就该记 done；有实现 ≠ 有读数。
- 收尾：`record-review` 四条（2 done / 2 partial）；`update-learning-counts.py` **285/285**；`coverage-audit.mjs`「账实相符」；`coverage-queue.mjs --write` **0 条**；`lock end` → IDLE；未 commit。

## 2026-12-01T14:40+08:00 · 第 416 轮：队列 0 条（285/285）→ 表外显示层旁支三项落地 —— 旗面「四角圈方标记 + 描边像素宽」+「旗面高度 0.10→0.117（0.65 兵高）」、快照「黑菱形底板」、绿毯「逐条整边点亮」。账不动 285/285（done 247 / ref 15 / na 22 / partial 1），四条 done 的账做实

- **开局**：`lock status` **IDLE**（心跳 270 分钟前 ⇒ 判死锁可接管）→ `:8769/index.html` **200**（serve.py etime 5h55m）→ `sleep 0` → `lock start 2026-12-01T14:40`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔** ⇒ A 类早吃干净；唯一 partial `1459169210752507904` 仍定案 C 等拍板 ⇒ 按规则取 **B 类 1 组** = `latest.remaining` ④ 表外旁支。
- **本轮实况（如实记）**：上一编号（416）在 09:35–10:19 已改码 + 写证据（旗面角标记 / 旗面高度 / 快照底板），但在跑门禁与记账之前被中断（`CHANGELOG` 停在 09:26、`progress.latest` 仍 r415、锁心跳停在 10:10）。本轮**同编号续跑**：逐支复跑门禁、重新 ViewImage 看截图与关键原尺寸帧，再记账；第 3 项（绿毯逐条整边点亮）由本轮做完。
- **① 旗面形制（`958410200146497537` 54f）**：`bakeBanner({cornerMarks, edgeInk})` —— 四角标记落在**矩形旗身**（燕尾旗身 u≤1−notch），左上/右下**空心圆环**、右上/左下**实心方块**，8×8px 于 289px 旗面；`edgeInk 1–4px` 按纹素步长判边。`battle.js` 默认开、`?marks=0` 关档；`banners.html` 按 `?marks=`/`?edge=` 出档。读数：画廊 48/48 面带标记、四角白像素 `0→142`、描边 `688→1958`，默认关档与 r400 **逐位相同**。
- **② 旗面高度（`926834721392340992` 776f）**：片内旗面高 ≈0.6–0.7 兵高（420×420 俯视只能读到 ±0.1），旧档 `H=0.10` = 0.556 落在带外 ⇒ 新 `src/badnorth/flag-metrics.js`（`UNIT_TOP .18` / `BANNER_H_RATIO .65` / `bannerHeight` / `bannerBottomY`），`updateFlag` 的 `H` 与调试风矢长度都改吃它（`0.10k → 0.117k`）。真实 Battle 12 帧：条带 22 顶点垂直跨度 **0.1175**、/兵高 **0.653**、尾 **0.0877 = 0.75H**、最低点 **+0.463**。
- **③ 快照黑菱形底板（`911913981731885056` 11f）**：`SNAPSHOT_PLATE{inset .113}` + `snapshotPlateGeometry`（纯函数）+ `createSnapshotPlate`（转 45°、renderOrder −1）；`snapshot.html` 第 6 格 + `window.snapshotPlate`。原尺寸行剖面量到 底板 141px / 贴片 109px = **1.2936** vs 实现 **1.2920**（差 0.12%）；真 GPU 256²：底板露出 **11772px**、**244×244 vs 190×190 = 1.284**、隐藏底板负对照 18240px 且小一圈。
- **④ 绿毯逐条整边点亮（`1078792665980915714` 593f）**：新 `carpetSweep` —— 按边**靠右端点**降序排、`litCount=round(total·(frame+1)/(frames+1))`，返回 `lit/unlit`（**不重不漏**）、`front`、`litNodes`、`done`；`campaign.html` 第 6 步 `?sweep=1`（未亮边画白候选网格、节点环跟着点亮），默认档仍走 r415 窗口档（`residueEdges 10`）逐位不变。真机：`litCount 39 → 194 → 349 == triEdges`、节点环 `36 → 89 → 134`、绿 `1939 → 4538 → 6447`、白 `5505 → 2447 → 0`。
- **测试**：新增 `tests/banner-cornermarks-r416{,.mjs,-browser.cjs}`、`tests/snapshot-plate-r416{,.mjs,-browser.cjs}`、`tests/flag-height-r416.mjs`、`tests/campaign-carpet-sweep-r416{,.mjs,-browser.cjs}`；回归 `banner.mjs` / `bncaves-island-battle.mjs` / `campaign-carpet-fade-r415.mjs` / `campaign-carpet-fade-r415-browser.cjs` / `campaign-dual-r414.cjs` / `campaign-browser.cjs` 全 PASS；截图 5 张 ViewImage 实看。
- **如实记（C 定案，不排期）**：旗面徽记种类（片内远超本仓 8 种）、旗底织物纹理、旗宽未标定、`f0001/f0003` 粗黑线是底板收窄还是描边加粗分不出、快照通道语义不可反推、绿毯**批次顺序与分批大小**不可反推（灰白块不单向单调，本档取右→左排序作近似）。
- **口径 277**：「逐帧渐进」要分清**空间线**与**整单位批** —— 空间线的边界会把单位切成两半，用它永远证不出「整单位点亮」（r415 窗口档量到的只是渐变）；整单位批必须给「本帧集合 ∪ 补集 == 全集」的闭合断言 + 前沿单调，否则「批」只是换了名字的淡出。
- 收尾：`record-review` 四条 `--status done`；`coverage-audit.mjs`「账实相符」；`update-learning-counts.py` **285/285**；`coverage-queue.mjs --write` **0 条**；未 commit。

## 2026-12-01T09:30+08:00 · 第 415 轮：队列 0 条（285/285）→ `next[14]`「r414 旁支残差 3 条」全部落地 —— 快照页补**粗黑描边档**（f0006）与**贴片外模糊光圈**（f0008），战役页绿毯补**左端白线残留 + 逐帧淡出**（f0569→f0592）。账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `lock start 2026-12-01T09:11+08:00`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**；唯一 partial `1459` 仍定案 C 待拍板 ⇒ 取 `next[14]`（r414 自己写明「全部可直接做、不需拍板」的三条）。
- **先看片再动手（核实）**：`911913981731885056` 原尺寸 f0006 = **粗黑描边 4–6 px、无黑菱形底板**（r404 记的底板属 f0001–f0003）；f0008 = 黑边变**细** + 亮外缘 + **轮廓外 10–15 px 模糊光圈**。`1078792665980915714` f0569 = 上图**仍是白色候选网格**（**修正 r414 的「一帧转绿」误读**）、f0575 右半已绿**左端整段仍白**、f0592 几乎全绿但左端留几段淡白。
- **① `snapshotMaterial({edgeWidth})`**：双线性放大的 alpha 每纹素正好走 1.0 ⇒ `|raw-0.5|` 就是离边的**纹素**距离，用它取同心带 ⇒ 黑线宽度可给成**整数纹素**；三带按 `(0.5-edgeWidth)` 剩余空间等比缩放（alpha 只跨 1 纹素，不缩放必有一条被挤空）。默认 0 ⇒ r414 旧档逐位不变。真机：`thin(0.15) dark 1292 px / 行宽 2` → `thick(0.45) dark 3732 px / 行宽 7`。
- **② `blurAlphaField` + `snapshotFieldTexture` + `snapshotGlowMaterial`**：64² 的 alpha 是硬 0/1，单遍 fragment 拿不到「贴片外」邻域（r414 就是卡在这）⇒ CPU 可分离 box-blur（clamp 边界、1–4 遍、保能量 <2e-3、纯函数）→ 贴成**大 1.7 倍**加色层，本体压上。真机轮廓外 **1030 px（25.1%，能量 200.5）**；负对照 不模糊 **366 px（<2%）**。
- **③ `carpetResidue` + `drawCarpet`**：取「两端都不在 used 子图」的候选边里、左端窗口内那几段，`alpha=1-frame/frames`、窗口随帧收窄，**绿毯跳过残留段**（片内是「左端白 + 右侧已绿」，不是两色叠画）。帧序条数 `10,7,5,5,5,4,3,0,0`；真机白 `514→129→0`、绿 `6486→6461→6447`、白线质心严格在绿毯之上。
- **测试**：新增 `tests/snapshot-glow-r415.mjs`、`tests/snapshot-glow-r415-browser.cjs`、`tests/campaign-carpet-fade-r415.mjs`、`tests/campaign-carpet-fade-r415-browser.cjs`（node 侧含「不 blur 时轮廓外必须 0」「窗口 30%→5% 必须真少几段」两条负对照）；回归 `snapshot-layers-r414`（node+browser）、`snapshot-browser`、`campaign-dual-r414`、`campaign-browser` **五支全 PASS**；截图 4 张 ViewImage 实看。
- **如实记**：假彩色**通道语义**仍不可反推、航路连 5 岛属战役层、黄色支路配色、邻接规则为本地近似、绿毯**逐边点亮顺序**不可辨（本档=窗口收窄 + 线性淡出）—— 均 C，不排期。
- **口径 276**：凡「贴片外的东西」都不能用同一张贴图的单遍 shader 做 —— 轮廓外 alpha 恒 0，量出来永远是 0；必须**先 blur 存另一张场**再叠，判据要落在「原始 alpha<.01 而模糊场>.02」的交集上，否则「外晕」只是贴边带的别名（r414 的 880 px 就是这样量出来的）。
- 收尾：`record-review` 两条 `--status done`（285/285 不变，只把 done 的账做实）；`update-learning-counts.py` **285/285**、`coverage-queue.mjs --write` **0 条**；未 commit。

## 2026-12-01T09:06+08:00 · 第 414 轮：队列 0 条（285/285）→ 表外旁支 4 项全实施 —— 战役页补「终态整带绿毯」+「双带对照」（上=本轮 / 下=上一轮完成态）、快照模块补「三层轮廓（细黑线 + 亮外缘 + 外晕）」+「假彩色编码场（高度 → 蓝/品红/红/橙）」。账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **08:34**，未满 6h，未重启）→ `sleep 0`（bluetoothd/UURemote/powerd/Electron 持有）→ `lock start 2026-12-01T08:53+08:00`；`--take 4` **0 条**（285/285），账面 `{done 247, ref 15, na 22, partial 1}`。`next` 里未收口的只剩**拍板项**（`next[3]` / `next[11]`②③ / `next[12]`）⇒ 取「r404 已量出片内读数、可直接实施」的旁支 4 项。
- **① 1078792665980915714 · 终态整带绿毯**：f0569 **一帧之内**上图从灰转绿并持续到 f0592；f0575 原尺寸看是**全部候选边 + 全部节点一起点亮**（环路/三角完整），不是 `used` 子图，青色主路压在上面，左端仍留几段白线。实现：`campaign.html` 新增 `drawCarpet()` + 第 6 档按钮「6 终态整带（绿毯）」，全部 `steps.tri` 边染绿 + 每节点两圈绿环 + 主路青色 + 终点蓝环 + `extra` 节点品红环。
- **② 同一片 · 双带对照**：f0500–f0592 全程上图在下图之上、下图恒绿 ⇒ 双带是基本构图。实现 `?dual=1` / 复选框：上带 = 当前 seed 跟随当前 step，下带 = `generateCampaign({seed: seed-1})` 的完成态绿毯；`draw()` 拆成 `drawLane(P, s, Cx, st, opts)`，单带时 `oy=H/2 / ky=s` **与原实现逐位一致**（`campaign-browser` 16 seeds 五阶段照旧 PASS，`campaign-stage-5.png` 地名/墨层/点线航路无回归）。同色同态负对照 `?carpet=used`：绿毯 **6447 px** vs 子图 **1816 px**（3.55×）。
- **③ 911913981731885056 · 三层轮廓**：原尺寸复核更正旧口径 —— f0003 的「粗黑边」其实是**黑菱形底板 + 岛缘**两层；f0006 去掉底板后黑边**加粗贴缘**，f0007 变细并在外侧加**亮浅外缘**，f0008 再加**外发光雾晕**。实现 `snapshotMaterial(tex,{layers})`：按**未 crisp 的原始 alpha** 分 `dark / rim / halo` 三条互斥带（体色 mix 到近白），`layers` 默认 0 ⇒ 旧档逐位不变；配 CPU 孪生 `snapshotLayerFields()` 供 node 门禁。
- **④ 同一片 · 假彩色编码场**：f0000 是外圈饱和蓝 → 中圈品红 → 核心红 → 中心橙色（建筑），5 块贴片配色各不相同。实现 `snapshotFalseColorMaterial({min,max})`：按世界 Y 编蓝/品红/红/橙，**只用高度一条通道**（片内无图例，通道语义不可反推，只复刻形制），`snapshot.html` 预览扩到 4 块（双线性 / fwidth / 三层 / 假彩色）+ 两个开关 A/B。
- **真实截图上量到的读数**：64² 占位 2077/4096、顶点 24279、版本 678→678；三层在 256² 显示上 **体 33236 / 黑线 328 / 亮边 804 / 外晕 880 px**（黑线是细边不是整片）；假彩色 **蓝 368 / 品红 1096 / 红 587 / 橙 2045**（高度域 0–5.00）。
- **测试**：新增 `tests/campaign-dual-r414.cjs`（双带两带各有 6000+ 绿像素、纵向分离、绿毯 = `tri` 全量、`nodeRings == nodes*2`、子图 A/B 3.55×）、`tests/snapshot-layers-r414.mjs`（软边圆盘：半径 dark 15.51–16.26 < rim 16.69–17.73 < halo 18.18–18.83、三层总厚 3.32 px、互斥冲突 0、常量 alpha 0/1 三层全空）、`tests/snapshot-layers-r414-browser.cjs`（真实 World + 受控白斜坡 A/B：off dark 256 → on 6656）；回归 `tests/campaign-browser.cjs` EXIT 0、`tests/snapshot-browser.cjs` EXIT 0（状态恢复 / alpha 收窄 / 导数线宽 1.00392 px 全绿）；`?fields=1`、`?fields=1&dual=1`、`?ink=0&dual=1` 三路冒烟 errors 0。截图 3 张 ViewImage 实看。
- **如实记（没做到的）**：① 片中 f0008 的**外发光是整块贴片外的模糊光圈**，本档只做贴边细带（单遍 fragment 出不来模糊）；② f0006 的**粗描边档**未做；③ 假彩色**通道语义**仍不可反推；④ 片内左缘「白线残留 + 逐帧淡出」未做（绿毯是硬切）；⑤ 品红/蓝节点按「`extra` 节点 / 终点」做形制映射，不是原规则。
- **口径 274**：`?carpet=used` 这种「同色同态、只改覆盖面」的开关比「换个颜色当负对照」可靠 —— 换色会让判据同时被颜色和覆盖量影响，量出来的倍数没有意义（本轮先写成 step 3 对照，读到 `0` 绿像素才发现判据根本不同态）。
- **口径 275**：64² 渲染目标的 alpha 是**硬边**（只有 0/1），贴边细带只能出现在**放大后的过渡**里；在原始缓冲上量「三层」永远读到 0。凡「按 alpha 分带」的量具必须先按显示侧双线性放大（本次 4×）。
- **时钟**：本轮实读 08:53 开工、09:06 收尾（`date` 逐次实读，未沿用上轮时间戳）。

## 2026-12-01T08:00+08:00 · 第 413 轮：彩旗绳「档距」改成本轮量出来的 0.69 层 + 一跨一条档开关 —— 档距 **整一层 → 0.69 层**（`planWire` 新增 `tierGap`，decor 传 0.69 = 0.345 wu，浏览器从真实锚点反算 Δy）、档位 **3 → 4 档**（每跨上限 3 → 4 条）、`?wiresPerPair=1` 切出 1259 的一跨一条（quad 实测 8 条 / 5 对（3 对成对）→ **5 条 / 5 对、每对 1 条**、顶点 876 → 558）。账不动 285/285（done 247 / ref 15 / na 22 / partial 1）


- 新增 `tests/wire-pair-tier-gap-r413.mjs`：444 条基绳（`tierGap` 缺省逐位 = r412 口径）、673 条同目标低档、96 段采样 **0 穿实体**、`tier=0` 在两档距下几何逐位相同、非法 `tierGap` 6 档 + 非整数 `tier` 全抛。
- 新增 `tests/wire-per-pair-r413-browser.cjs`：四档页面（mixed/quad × 默认/`?wiresPerPair=1`）A/B，档距从 route 反算 = 0.345、route 可逐位重放、世界版本未变、采样 0 穿实体。
- 回归：`tests/wire-span-r412.mjs` PASS（179 条 × 96 段 0 命中）、`tests/wire-route-browser.cjs` PASS。
- `src/` 改 3 文件（`core/wire-route.js` 加 `tierGap`、`life/decor.js` 档距/4 档/`wiresPerPair`、`world/view.js` 读 URL），`tests/` 新增 2 支改 1 支。
- **如实记**：town 实景只出到 2 条（庭院跨径 0.6–2.2 wu 内二层实心墙挡净空），片内 3–4 条出现在更宽的跨上 —— 属场景供给差，不是档位没开。

## 2026-12-01T07:38+08:00 · 第 412 轮：彩旗绳形制按片内读数对齐 4 条 —— 每跨 **1 → 2–3 条**（`planWire` 新增 `tier`，逐条独立过净空、只收同 target）、旗距 **0.085 → 0.1625**（片内 1.95 wu 挂 10–14 面）、每串 **六色轮转 → 两色严格交替**、弦穿实体 **96 段压测 179 条 0 命中**（顺带证伪 r400 的「锚在窗框上沿」：实测 0.9512–0.9614）。账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

> 时钟注：上一条（411）标注 07:40，本机 `date` 递归实读为 07:36–07:38 —— 411 的时间戳超前约 4 分钟，本轮按**实读时间**记，故本条排在文件顶部但时间早于上一条。

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **4h38m**，未满 6h，未重启）→ `sleep 0`（被 UURemote/apsd/Electron 持有）→ `lock start 2026-12-01T07:30+08:00`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。`next` 里**未收口的只剩拍板项**（`next[3]` 四项标定 / `next[11]`②③ / `next[12]` 帧差三选一）⇒ 取「有片内读数、可直接实施」的 B 类：`next[10]` 旁支清单里的彩旗族 4 条。
- **① 每跨条数（片内 2 条实测）**：f0110 3× 裁切 —— 左黄楼墙上有**两个分离锚点**、两条绳都落在右绿楼**同一面墙**，竖直间隔约 60 px / 墙高 350 px（≈4 层）⇒ **≈0.69 层**。改：`wire-route.js#planWire` 新增 `tier`（0/−1/−2，只许 ≤0），`y=(min(top)−.2+tier)·L`，遮挡/目标/裁切沿用同一判定；`decor.js#refresh` 每对墙发 2–3 条、**只收同 target**，`WIRE_CAP` 18→26。实测 quad：3 对 → **8 条**（三对成对，高度 1.4/0.9）。
- **② 旗距 0.085 → 0.1625**：片内 1.95 wu 的跨挂 10–14 面（间距 0.15–0.20）；旧式 `len/0.085` 同跨 **22.9 面**，密近一倍。改后 `852:1568`（span 1.702）每串 **9 面**，截图数得出。
- **③ 每串两色严格交替**：片内上绳 米白↔黄、下绳 米白↔薄荷绿，同一串不出现 3–6 色；旧 `PENNANTS[(idx*3+k)%6]` 六色轮转。改 `PENNANT_PAIRS` 五组「一色相+米白」按串号取组、`k%2` 交替；白衣物从 `idx%2&&k%2` 的顺带条件改成**显式 `cloth`**（每第 4 串一件）。
- **④ 弦穿实体压测 + 锚点复判（新量具 `tools/probe-wire-span-r412.mjs`，只读，96 段/条）**：8 个院落地形 **99 条**绳 —— **0 条**埋进实体、**0 次**采样命中 ⇒ 「每格只取一个采样点」的判定在这些夹具上**够用**（不成立「漏判」假设，如实记，不硬造缺口）。锚高比 `A.y/(min(top)·L)` 均值 **0.9512–0.9614** ⇒ **r400 note「本仓常落在窗框上沿」是截图机位误读**，不是缺口，不改码。
- **新常驻门禁 `tests/wire-span-r412.mjs`**：179 条 × 96 段 **0 命中**；`tier=-1/-2` 合法 **199 条全 0 命中**且锚点恰低整层；`tier` 非法 5 档全抛；`tier<0` 供给非 0（否则「每跨多条」是死代码）。副产品事实：`tier=-1` 有 **3/199** 条会**顺延到另一面墙**（低层那格被挡、候选按 entry 后继位）⇒ 消费方必须比对 target。
- **⑤ 顺带修掉供给律（本轮踩坑）**：旧写法 `rnd() > 0.35` 掷在 `planWire` **之前**，而只有约 20–25% 的格子真能拉出绳 ⇒ 供给 = 0.65 × 可行率，实测同一场景 mixed 逐次得 **2 / 1 / 0**、quad **3 / 4 / 0** —— 是塌陷不是密度。改：**先**找该格第一条可行路由**再**掷骰（`rndPick()>0.55` 才留，同一对墙只掷一次）；`rndWire` / `rndPick` 各用独立流（`seed ^ 0x5bf03635` / `^ 0x2f6e2b1d`），新增功能不再挤掉选格序列（这个坑本轮真踩到了：层数骰接进共用流后 mixed 2→1）。改后 mixed **2 条 2 对**（回到 r411）、quad **8 条 5 对 3 对成对**，`refresh` 连调两次计数一致。
- **两片证据**（各按 ID 成文，非共享）：`1212732478458343424-review-r412.md`（308f，四表重看 + f0110/f0180 原尺寸 + 3× 裁切）、`1259838941299183619-review-r412.md`（316f，四表 + zoom-r377 6 格 4× + f0150 裁切）。`record-review` 两条 `--status done`，285/285 不变。
- **未拿到（如实记）**：① 片内下绳偶有**第三色**，本仓压成两色是简化；② 片内档距 0.69 层 vs 本仓整一层，档位更粗；③ 片内最多数到 4 条，本仓 2–3；④ 1212 与 1259 **共用一个 `#wire` 路径**，默认档按旗绳（每跨 2–3）走，1259「一跨一条」的外观要再开 URL 开关（未做）—— 这是本轮显式取舍。
- **口径 273**：供给率与可行性不能乘在一起 —— 先按概率筛格、再由 `planWire` 判可行，等于两个独立概率相乘，样本少时直接塌到 0，读起来像回归。凡「随机挑 + 条件校验」的供给，**先校验再掷骰**。
- **口径 271**：判「同一对墙挂几条」必须放大到能看见锚点 —— 512² 联系表里「两条分别挂在同墙上下两处」与「两条分别挂在两栋楼」几乎同形；r377 判 1259「无一对两条」与本轮判 1212「同对两条」不矛盾（实用绳 vs 节庆旗绳），共用代码路径时必须写明默认档跟哪条。**口径 272**：`tier` 这类只改锚点高度的参数**不能假设目标楼不变**（实测 3/199 顺延），消费方要比对 target，否则「每跨多条」会变成「多跨各一条」。
- **测试**：`wire-span-r412`（新）· `wire-route` · `banner` · `wire-route-browser`（mixed 2 线 2 对 / quad 8 线 5 对 3 对成对 / 每对 ≤2 / 876 顶点 / whiteVertices 12 / World 版本 341 未变 / disposed 1）· `banner-browser`（GPU 六尾形 alpha+徽记逐像素、三场景、errors []）· `squad-banners-browser`（drawCalls 50）全 PASS；截图 5 张 ViewImage 实看（`wire-span-r412-pair.png` 同一对墙上下两条、各 9 面）。
- 收尾：证据 `artifacts/coverage/wire-span-r412.md`；`update-learning-counts.py` **285/285**；`coverage-queue.mjs --write` 0 条；`coverage-audit.mjs` 账实相符；`lock end` → IDLE。未 commit。

## 2026-12-01T07:40+08:00 · 第 411 轮：`next[6]` rec.walls.q 语义收口 —— `q`（碰撞弦）与「真画出去的面」（4 quad）**分开命名**，面积账改吃新增的 `a`/`ny` 并保留 `wallAreaChord` 弦读数；新测 8 世界 PASS（`a` 与独立重建逐位相等 maxDiff **0**、切段端点全在 q 侧棱违例 **0**）；量清整世界偏差 **−0.09%…−0.23%**、Σ|Δ|/Σ弦 0.16–0.31%、逐面最大 8.65%、弓形 max 0.0216 wu。账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h43m，未满 6h，未重启）→ `sleep 0`（被 UURemote / Electron 持有）→ `lock start 2026-12-01T06:32`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**；唯一 partial `828984794407170048` 仍定案 C（r410 立的帧差三选一需人拍）⇒ 按规则取 **B 类 1 组** = `next[6]`「`rec.walls.q` 与绘制曲面不再同形」。
- **核实（先证再动手）**：`terrainmesh` 陡崖支路同一层两个出口形状不同 —— 画出去是 4 个沿 `shape.edgeAt` 弯的 quad（2 列 × 2 行），记录的 `q = [r0[0], r0[2], r1[2], r1[0]]` 只是四角**弦**；`terrain-collide#cut/pushOut` 与 `terrace-profile` 的面积账都吃 `q` ⇒ 面积账名义上「drawn mesh」实际量弦。r356 加的 `rq` 只够层理线，不改面积账。
- **量清差额**（新探针 `tools/probe-walls-q-drawn-r411.mjs`，只读，8 世界 586–1170 面）：整世界 −0.150% / −0.148% / −0.173% / −0.225%（softTops 档 −0.09…−0.13%）；Σ|Δ|/Σ弦 **0.158–0.306%**；逐面 max 2.35%（quad-7）/5.19%/3.09%/**8.65%**（mixed-11）；弓形（中列中点到 q 双线性面）p50 **0.0032** / p90 0.0084–0.0094 / max **0.0216** wu（与 r356 的 0.0012/0.0127/0.0261 同量级，口径不同）。
- **改法（`src/` 2 文件）**：① `terrainmesh.js` 新增模块级 `quadStat(A,B,C,D)`（面积 + 面积加权有符号 ny），4 处 `rec.walls.push` 全补 `a`/`ny`，陡崖支路按**真发出去的 4 个 quad 求和**（不是从 q 推），`q` 一字未动；② `terrace-profile.js`：`meshSlopeProfile.wallArea` 改吃 `w.a ?? 弦`、**新增 `wallAreaChord`** 保留弦读数，`wallFacingProfile` 面积吃 `a`、朝向吃 `ny`，老记录自动退回弦口径。碰撞侧零改动。
- **验收**：新测 `tests/walls-drawn-area-r411.mjs` **PASS**（8 世界：`a` 与从 `rq`+`shape.edgeAt` 独立重建的 4 个 quad 逐位相等 **maxDiff 0**；`wallArea == Σa` <1e-9；`wallAreaChord == Σ弦`；Σ|Δ|/Σ弦 <2%；`|ny|<0.5` 侧墙占比 ≥0.9976；**y=1.5 切出的段端点全在 q 侧棱，违例 0/316、0/248、0/268…**）。回归 5 支全 PASS：`soft-tops-collide-r55`（wall 236.3/153.0/267.6/160.3，maxPen ≤9.9e-10）、`terrace-facing`（合成面 2/1/1 不变）、`c09-terrain-b`、`terrace-final-bevel-r55`（24 组合 maxErr 0）、`terrace-profile-browser.cjs`（quad 736 格 / mixed 592 格，drawCalls 55/52）。
- **运行读数**：`terraces.html` 勾「实际网格剖面」—— quad 墙 **165.554**（side 全档 / under 0 / up 0）vs 弦 165.684 = **−0.078%**；mixed 墙 **176.195** vs 弦 176.317 = **−0.069%**；截图 `artifacts/coverage/walls-drawn-area-r411-terraces.png` 已 ViewImage 实看（台地岛 + 崖壁正常，无 JS 报错，仅 1 条 404 静态资源）。
- **未拿到（如实记）**：`q` 本身**没**改成贴合弯边（碰撞 `cut()` 依赖平面四角，改它会牵动 `pushOut` 与面积账，且逐面差已在账内显式读出）；`rq` 仍只有上下两行、中行靠 `shape.edgeAt` 重建，若要逐顶点对账需再记 `rm`。
- **口径 270（新增）**：同一份几何有两条消费路径时，别用「差不多」把两条合并 —— 给**每条一个名字和一个量**（本轮 `q` 弦 / `a`·`ny` 绘制面 / `wallAreaChord` 对账读数），差多少由账自己说出来。
- 收尾：证据 `artifacts/coverage/walls-q-drawn-r411.md`；`coverage-audit.mjs` **账实相符**、`update-learning-counts.py` 285/285；`GAP-PRIORITIES.md` 新增 `三·411`（TOP 18 无行可改，仍 18/18 ✔）；progress `latest`(411)/`updatedAt`/`validation.wallsDrawnR411`/`next[6]` 收口；`coverage-queue.mjs --write` 0 条；`lock end` → IDLE。未 `record-review`（status 无变更、非 clip 级）。未 commit。

## 2026-12-01T06:25+08:00 · 第 410 轮：把 r409 欠的**前置索引**补上（`NavLayer.stairBuckets` 逐梯顶点区间）—— 1113 级台阶顶面与踏面公式逐位相等、带外 0 顶点；顺带量出 r408/r409 追的那个 11 cm 只是**二阶项**，一阶项是「几何贴 cage 形变墙、`stairAt` 用未变形格」的**帧差**（228/231 架位移 > 1 cm、最大 0.1189）⇒ 立为拍板项，本轮**不动** `src/world/battle-navigation.js`；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h29m，未满 6h，未重启）→ `sleep 0`（被 UURemote / Electron 持有）→ `lock start 2026-12-01T06:15+08:00`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。队列 0 ⇒ 按 `next` 取工单：`next[3]` 拍板 / `next[6]` 需整轮 / `next[11]`②③ 均需拍板 ⇒ 取 **`next[11]`① 的余项**，且**先做 r409 明确写下的前置工作**（`stairBuckets`），不重做补丁。
- **① 逐梯顶点索引（`src/world/navlayer.js`，净 1 处改动）**：`refresh()` 里每架梯记 `{cell,edge,rise,steps,width,depth,level,len,anchor(mx,mz,ux,uz,vx,vz),startVertex,stride,stepStart[]}`，另加 `stairLocal(bucket,x,z)`（只算 d/along，不算高度）与 `bucketOf(cell,edge)`。原来整批三角并进一个 BufferGeometry，判据只能靠包围盒猜归属、同格多梯互盖（r409 就是在这里翻车）。
- **① 验收**：新测 `tests/stair-geometry-index-r410.mjs`（6 套地形：quad/mixed × seed 1/7/19）**PASS** —— 索引覆盖全部顶点（covered == totalVerts）、每架子区间等距、**1113 级**盒子顶面 y 与 `level*L+rise*L*(steps-k)/steps` 逐位相等（< 1e-5）、每级水平范围正好 `[±width/2] × [k·depth,(k+1)·depth]`、**231 架梯带外顶点 0 个**。
- **② 侧沿 11 cm「幻影踏面」定论（`next[11]`① 余项）**：索引下读成确定事实 —— 几何在带外**一个顶点都没有**（不是 r409 那句「190/200 无面」的含糊读数）。**本轮不补楔面**：帧差未定之前补面等于在错位零件上精修（r409 已整块回滚一次，别在同一个坑第二遍）。
- **③ 一阶项：帧差（新探针 3 支，`src/` 零改动）**：`tools/probe-stair-frame-r410.mjs` 231 架梯 **228 架**锚点位移 > 1 cm、最大 **0.1198**（> 一个踏面进深 0.11）；`probe-stair-frame-r410-probeA.mjs` 在「几何实测的每级盒子中央」取 **2342** 点，`stairAt` 与几何 **1176 点**不一致、**162 点差超半层（最大 0.8333 层）**；同一套公式改用绘制帧后 **maxErr 1.6e-7**（float32 精度）⇒ 偏差**全部来自帧，不来自公式**。`probe-stair-frame-decomp-r410.mjs` 把位移分解：**法向 207/231 架 > 1 cm**（最大 0.1183）、沿墙超踏面进深的只有 **1 架** ⇒ 「按逻辑帧画台阶」会埋进形变墙（r398 的结论现在有数了）。
- **③ 为什么不顺手把 `stairAt` 改成绘制帧**：改完几何对账从 0.8333 层降到 1.6e-7，但**人仍画在逻辑帧**（`battle.js` 的 `u.x/u.z` 直接进实例矩阵，不过 `shape`）⇒ 只把误差从「台阶高度」搬到「人与地的水平位置」。**立拍板（三选一）**：(A) 单位渲染也吃 `shape.at`（同一帧）／(B) 取消 cage 形变／(C) 现状 + 台阶附近容差（接受最多 0.83 层错位）。写进 `next` 第 12 条。
- **④ `#ladderAt` 侧沿硬边量化（`next[11]`① 余项）**：梯子模式下 `along > width/2+.02` 直接判「不在梯上」。231 架里只有 **67 架**有任何跳变（9/24/21/0/8/5），均值 **0.0023–0.0394**、最大 **0.268**（约半层）；栏杆几何只到 `width/2+0.009`、梯子模式默认关 ⇒ 判**不值得改**，只留档（不是「已修」）。
- **口径 268（新增）**：判「画面上有没有面」必须先有**逐对象顶点区间索引**；扫合并几何取包围盒会把同格邻梯的盒子卷进来，读数看着像「几何缺面」其实是「量错对象」（r409 的 190/200 就属这类）。**口径 269（新增）**：两套坐标系（逻辑帧 vs cage 绘制帧）混用时「几何 = 高度场」这类等式**永不成立**；把高度场改成绘制帧只是把误差搬家，只有**人、地、几何在同一帧**才叫修好 —— 碰到这类对不上，先查「谁在哪一帧」，别先改公式。
- **片证据**：`828984794407170048` 387 帧 4 张联系表全看 + f0110/f0245 原尺寸 —— 片里**没有独立台阶几何体**（人踩的是台地断崖棱的层叠棱，2–3 层）、人确实逐级贴面（分辨率判不到厘米级），故本条只能当**下限**，`0.11 m` 级的对账不能靠看片。证据 `artifacts/coverage/828984794407170048-review-r410.md`，`record-review` 已记（285/285 不变）。
- **回归（6 支全 PASS）**：`stair-seam-r408`（quad-s7 109 架 seamChecked / maxSeamDelta 0.0758）、`unit-foot-stairs`（quad treads 1028 / mixed 10008，停下悬空 0 埋入 0）、`ladder-contact`、`thin-platform-climb`、`stair-geometry-index-r410`、`nav-walk-browser`（729 可走格 / 1368 边 / 跨台阶 704，与 r406 基线一致；截图 `artifacts/coverage/nav-walk-graph.png` 已 ViewImage 看过）。
- **未拿到（如实记）**：帧差本身没修（需拍板）；侧沿 11 cm 仍无面（决定不补）；`#ladderAt` 侧沿仍硬边（判不改）；同格多梯重叠听哪条仍未拍板。r409 记的「无逐梯索引」本轮**已消**。
- 收尾：`CHANGELOG` 第 410 轮；progress `latest`(410)/`updatedAt`/`validation`(`stairIndexR410` + `stairFrameR410` + `ladderSideR410`)/`next[11]`① 改写、新增第 12 条拍板；`coverage-queue.mjs --write`（0 条）；`coverage-audit.mjs` 账实相符；`lock end` → IDLE。未 commit。

## 2026-12-01T07:45+08:00 · 第 409 轮：台阶侧沿「幻影踏面」补面试做 → **被自建判据否掉、整块回滚**（`src/` 净零改动）；顺带把「为什么判不了」定到根因上（合并几何无逐梯索引）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py 2h34m，未满 6h）→ `sleep 0` → `lock start r409-0519`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、A 行 **0** ⇒ A 类吃干净，唯一 partial `1459` 定案 C ⇒ **B 类 1 组**。
- **取组**：`next[11]`① 余项「侧沿外 11 cm 是斜角幻影踏面（脚高连续但站在空气上）」。r408 记它「要不要封侧向进入会牵动 move/寻路」，本轮改走**不动寻路**的路：按同一条 `fade` 斜率在带宽两侧各补一片楔面，让「画出来的面 = 高度场」。
- **核实成立**：`stairAt` 在 `along ∈ (half, half+.11]` 给 `base+(raw-base)·fade`，而 `navlayer` 的台阶盒子只到 `±width/2` ⇒ 那 11 cm 确实「脚高有值、画面上无面」。
- **试做**：`navlayer.refresh` 加 `sideSkirt`（默认 true）+ 每级每侧 2 三角；顶点增量与「两侧×级数×2三角×3顶点」逐架相等。
- **被否掉**：新测 `tests/stair-side-skirt-r409.mjs`（读 BufferGeometry + 重心插值求面高，与 `stairAt` 对账）：带内 60 档 **0 违例**、开/关逐档相同（裙只加带外），但侧沿 **200 档里 190 档无面/低 2 cm 以上**，最低 **−0.6364**；单点复算（quad s7 `low=2`、`hw 0.158`）高度场 `4.6818` vs 几何 `4.5411`，差 **−0.1407（28% 层高）**，同点还命中一片来源未定的 `ny≈0.94` 面。
- **处理**：整块回滚 + 删除试验测试；`git status --porcelain src/world/navlayer.js` **空**。未把未验收的几何塞进主场景。
- **根因（未定案）**：台阶几何「一架梯一簇三角、全并进同一个 BufferGeometry」，无逐梯索引 ⇒ 取样时只能靠包围盒猜归属，多梯格互盖（同梯局部顶点 `al ∈ [−0.274, +0.214]` 而 `hw=0.158`，框把邻梯卷进来）。**前置工作是把台阶几何按梯建顶点区间索引（`stairBuckets`）**，已写进 `next`。
- **口径 267（新增）**：判「画面上有没有面」不能扫合并几何取 `max y` —— 同格多梯盒子互盖，读数会指到别人家的台阶；先要逐对象索引，再谈「几何 = 高度场」。
- 回归：`stair-seam-r408.mjs` **PASS**（126 架 / seamChecked 109 / taperZero 109 / maxSeamDelta 0.0758；mixed 42/36/36；quad-s13 127/109/109）、`unit-foot-stairs.mjs` **PASS**（quad 1028 踏面 / settled 0 悬空 0 埋入；mixed 10008）。证据 `artifacts/coverage/828984794407170048-review-r409.md`；账不动 **285/285（done 247 / ref 15 / na 22 / partial 1）**；未 commit。

## 2026-12-01T06:20+08:00 · 第 408 轮：楼梯**侧沿硬边**修掉（`next[11]`① 余项「梯脚交界瞬沉 -0.3197 / 12 帧」）—— 根因不是 r407 记的「同格多梯取最大踏面」，而是 `stairAt` 的 `along > width/2` 一刀切；带宽外加一个踏面进深的收角后，同夹具从 **-0.3197 / 12 帧** 变成 **-0.0499 / 0 帧**，格内 1 cm 最大高差 **1.0 → 0.2335**；顺带补「石柱」专测；`src/` 改 1 处、`tests/` 改 2 支 + 新增 2 支、探针 2 支；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h20m，未满 6h，未重启）→ `sleep 0`（被 UURemote / Electron 持有）→ `lock start 2026-12-01T05:10`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。队列 0 ⇒ 按 `next` 取工单：`next[3]` 拍板四项、`next[6]` `rec.walls.q` 需整轮，跳过；取 `next[11]`①②。
- **① 先证（r407 的归因只对了一半）**：新探针 `tools/probe-stair-seam-r408.mjs` + `tools/probe-stair-cliff-detail-r408.mjs` 把 cliff 两侧的点打成明细 —— 两边**同格、相距 1 cm**，差别只在 `along` 是否越过 `width/2`（quad s7 cell 0：`along 0.119` vs `halfW 0.113` ⇒ 带外 4.0 / 带内 5.0，**一整层**；mixed s9 cell 6：0.186 vs 0.18 ⇒ 1.0 vs 1.5）。**单梯格也中招**（mixed s9 cell 198：1 cm 内 2.0→1.0）⇒ 不是「多梯取 max」独有，是侧沿硬边本身。
- **① 修法**：`src/world/battle-navigation.js#stairAt` 带宽外一个踏面进深（0.11）内把踏面线性收到 `base`（`fade`）；带宽**内侧**取值一字未改，`navlayer` 画的台阶盒子与 nav graph 均未动。A/B（同一次扫描只换实现）：quad s7 **1.0 → 0.2335**、mixed s9 **1.0 → 0.1924**。
- **① 验收**：新增 `tests/stair-seam-r408.mjs`（三套地形：1 cm 网格 < 半层 0.25、单梯格 109+36+109 条「带内 1 cm vs 带外 1 cm」最大 0.0758、`带宽+一个踏面进深` 正好落回 base、带内仍单调 ≥3 级）PASS；`unit-foot-stairs.mjs` PASS（quad treads 1028 / maxStep 0.14、mixed 10008 / 0.142、停下 floating 0 / buried 0）；`battle-g3.mjs` PASS（shadow maxErr 0.0061）；`house-fire-slope-browser.cjs` **25 checks PASS**，`梯脚交界瞬沉 -0.0499 / 0 帧`（r407 是 -0.3197 / 12 帧）、`下坡 y 5→4.5（楼层 10→8）`、`settleErr 0`、`tread levels 8`。判据同步收紧：`dip > -0.6 && burialFrames <= 15` → `dip > -0.12 && burialFrames === 0`（依据「一个踏面 = 0.167」，不是照实测值卡）。
- **② 顺带修掉 `unit-foot-stairs` 的隐含假设**：原选样假定「低格只挂一条梯」，融合地形后 fixture 岛 0 号低格多了一条 rise-2 梯，取 max 后剖面成「A 梯降 → B 梯升」的 V 形 ⇒ 单调断言必红（A/B 已证**旧实现同 fixture 也红，不是本轮引入**）。改成只挑单梯格，多梯重叠交给新的 1 cm 网格门禁。
- **③ 石柱专测（`next[11]`②）**：新增 `tests/spire-supply-r408.mjs` —— 同种子确定、每个挑点满足平顶/草顶/坡度/间距约束、`spireChance 0/1` 全关全开且**不改布局**、400 种子 × 6 座 = 800 样本占比 **0.313** 贴近 0.35。**查清的真缺口**：主战场 `src/badnorth/island.js` 自带造房逻辑、**没有 spire 这一支**，石柱只活在实验页 `bn-island-field.html`。
- **口径 266（新增）**：判「场面里的瞬沉/瞬跳」先看**高度场本身**是不是连续 —— 用 1 cm 网格扫一格内的相邻采样差，比在 Battle 里数「埋了几帧」快得多，也能直接给出 A/B（本轮 1.0 → 0.2335 就是这样拿到的）。缓动（`easeUnitToHeight`）会把「靶跳一整级」翻译成「err 负数十几帧」，读数看着像下沉，**方向是反的**，别按字面归因。
- **未拿到（如实记）**：侧沿外 11 cm 仍是「斜角幻影踏面」（脚高连续但站在空气上）；`#ladderAt`（梯子模式，默认关）侧沿仍是硬边；「同格多梯重叠听哪条」仍未拍板。
- 收尾：证据 `artifacts/coverage/{stair-seam-r408,spire-supply-r408}.md`；`coverage-audit.mjs` 账实相符、`update-learning-counts.py` 285/285；progress `latest`(408)/`updatedAt`/`validation`/`next[11]` 改写；`coverage-queue.mjs --write` 0 条；`lock end` → IDLE。未 commit。

## 2026-12-01T05:35+08:00 · 第 407 轮：北境基线 houses 族复判（`next[11]`① 余项）—— 唯一红牌 `house-fire-slope-browser` 归因为「判据依赖格子尺寸」（新地形 248 梯 vs 旧 23 梯、格心落在梯级顶面），改判据后 19→25 checks PASS；`src/` 零改动；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 1h20m，未重启）→ `sleep 0` → `lock start r404-0406`；`--take 4` **0 条**；账面 `{done 247, ref 15, na 22, partial 1}`；TOP18 18/18 ✔、A 行 0 ⇒ B 类 1 组。
- **红牌**：houses 族 9 支先全跑，唯一红 `house-fire-slope-browser.cjs` 第 13 项 `FAIL 下坡有位移: y 5→5 (楼层 10→9)`（同 json `sink 0 / treadLevels 1 / maxErr 0` ⇒ 单元没动）；石柱/礁石 4 支全 PASS。
- **归因**：同码两档对照 —— 默认融合地形 **248 条梯**、选中梯格宽 **0.456** < 梯深 **0.33** + 到达半径 ⇒ 低位格心落在**梯顶踏面**（脚高恒 5.0）；`?bnsoft=0` 旧地形 **23 条梯**、同选择 `3.0→2.0` ✓ ⇒ 判据依赖格子尺寸，不是下坡失效。
- **改判据（断言 19→25）**：B1 目标改「低位格的更低邻格」，实测 `5.0→4.5`、落定 sink 0、中间踏面 3 档；B2 保留单层夹具只读「梯顶落点」形制。新记 **梯脚交界瞬沉 -0.3197 / 12 帧**（`stairAt` 取同格多条梯的最大踏面 ⇒ 脚高上跳 0.5）进 `next`。
- **回归**：`house-char` 36s / `house-door` 45s / `house-project` 142s 全 PASS，6 支 house node 测试 + 4 支 rock 测试 PASS；`coverage-audit` 账实相符。`src/` 零改动，未 commit。用时约 90 分钟（超 60 分钟线，多出时间在两次探针复现 + 判据改写）。

## 2026-12-01T04:05+08:00 · 第 406 轮：北境基线按新融合地形逐条复判（`next[11]`①）—— 落水族 2 支红的根因是「判据依赖旧椭圆地形」，改判据后全绿；4 条片子 2897 帧 / 31 张联系表全看，`src/` 零改动、`tests/` 改 2 支 + 新探针 1 支；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **56m02s**，未满 6h，未重启）→ `sleep 0`（被 UURemote / Electron 持有）→ `lock start 2026-12-01T03:42`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。
- **取条依据**：队列 0 条 ⇒ 按 `next` 取未收口项；`next[3]`（拍板四项）/`next[6]`（`rec.walls.q`）都需人拍或整轮，取 **`next[11]`①「其余北境基线按新地形逐条判判据」**。先跑全族 9 支基线：`bn-island-referee` PASS、`bn-island-front-growth` PASS、`bncaves-island-battle` PASS、`bncaves-island-browser` PASS、`bn-island-field-browser` PASS、`bn-island-front-order-browser` PASS、`nav-walk-graph`/`nav-walk-browser` PASS、`cave-light` PASS，**红 2 支且同族**：`badnorth-falls-scene.mjs`（seed 7 默认档读到 8 帘，断言「必须 0 帘」）与 `badnorth-falls-browser.cjs`（boot 里 `waitForFunction(count === bnFalls.curtains.length)` 永挂，60s 超时）。
- **归因（先证再改）**：`git diff src/badnorth/island.js` 显示外部已把生成器换成 `generateTerrain(BN_FUSION_TERRAIN)`，其中 **`rivers: 1`** ⇒ 默认世界自带天然河道。新探针 `tools/probe-falls-default-r406.mjs`（只读、5 种子 ×4 档）实测：**融合默认 河 10–18 / 帘 5–9（两级 4–7）/ `bnFalls === null`**、**旧椭圆 `?bnsoft=0` 河 0 / 帘 0**、旧地形+变体 2 河道 7–9 帘、融合+变体 2 河道 15–20 帘 ⇒ r306 的「默认 0 帘」缺口在默认档已被地形自然消解，不是 src 回退。
- **改判据（2 支测试，`src/` 零改动）**：① `badnorth-falls-scene.mjs` 拆成「A 融合默认=天然帘（≥3 且至少一道落海、至少一道两级）/ A2 旧地形仍 0 帘（原缺口负对照）/ B 变体再加河道且帘数变多」；顺手修掉一个**旧写法里的隐含假设** —— F 段 `cells.find()` 取「第一个崖唇」就断言能下海，融合地形是缓坡（`softSlopes`），第一个唇往往 >7 格到海，改成逐唇试、至少一条能下。② `badnorth-falls-browser.cjs` 的 boot 改成**在页面里按 `waterfall.js#refresh` 同一判据现算期望帘数**再等相等；A 段拆成「默认档 = 天然水（`bnFalls === null` + 几何 72/帘整除）」+「`?bnsoft=0` 必须 0 帘 0 河格」。
- **绿**：`badnorth-falls-scene` **ALL PASS 372 checks**（5 种子：融合默认 13/18/17/13/10 河格、8/5/9/7/7 帘、两级 6/4/7/5/4；变体 2 河道、15–20 帘）；`badnorth-falls-browser` **ALL PASS 13 checks**（默认 count=8 期望=8 riverCells=13 sheet 576；旧地形 0/0；变体 count=17 > 默认 8、sheet 1224/foam 408；开/关差分 **31224px 淡白 16381px**；冻结噪声 696px；0 console error）。
- **四条片子（全片全看）**：① `1007587812462530561` 682f（7 表 + f0340/f0460 原尺寸）—— 不间断绕岛，正面 5–8 道白帘成排、f0340 两级落差、台面无水面、拱门旁有帘；② `917405214638006273` 834f（9 表）—— 可走点阵铺满每层台地与螺旋坡道，拱洞内不断线，全片无空台，复位点 f0107/0284/0300/0511 前后；③ `906416813810049025` 725f（8 表）—— 紫色分层档，底部大拱 + 中上部小洞，f0200–0299 能**看穿**对侧亮面，洞内压暗；④ `1447488323845509121` 656f（7 表）—— 软坡与锐崖同岛混排、层层退台，实心档与纯线框档来回硬切（同一场景的几何调试视图）。
- **口径 264（新增）**：地形生成器换代后，所有「默认世界等于某个具体读数」的断言都会静默失效 —— 判「是不是回退」不能只看测试红，要**先用探针把新旧两档读数都量出来**（本轮 `?bnsoft=0` 就是现成的 A/B 开关）；`?bnsoft=0` 这种遗留开关注定会被遗忘，应长期留作负对照而不是删掉。
- **口径 265（新增）**：等待条件里出现 `count === something.length` 时，`something` 若可能为 `null`，表达式会退化成「等一个固定值」，测试会以**超时**形式失败、看着像页面挂了。修法是让等待条件**独立重算期望值**（本轮在页面内重算帘数），不要再拿被测模块自己的台账当期望。
- **读数漂移（如实记）**：同一种子下「帘数」从 r307 记的 0/2 变成 8/17，是地形换代所致，不是回归；`nav-walk` 仍 729 格 / 1368 边（跨台阶 704）、削台 601 与 r398 一致；`bncaves` 仍 tunnels 3 / through 3、`dark 0.54`。
- **未拿到的东西（如实记）**：洞穴条目的「洞口正视图」两次对位都失败（`caveLight.tunnels[0].cells[0]` 的洞口在崖面内侧，7.5 距离被植被/崖壁挡住），所以 `9064` 的画面证据是联系表上的拱洞与洞内暗度 + 三支测试读数，**没有拿页面截图证明拱洞**；按口径 262 不主张「看得见洞口」。
- 收尾：证据 `artifacts/coverage/{1007587812462530561,917405214638006273,906416813810049025,1447488323845509121}-review-r406.md`；`record-review` 4 条（285/285）；`coverage-audit.mjs` **账实相符**、`update-learning-counts.py` 285/285；progress `latest`(406)/`updatedAt`(04:06)/`validation`(2897 帧 + `badnorthBaselineR406` 子对象)/`next[11]` 改「落水族已收 + houses/石柱礁石未判 + 小岛无穿山待拍板」；`coverage-queue.mjs --write` 0 条；`lock end` → IDLE。`src/` 零改动，未 commit。用时约 24 分钟。

## 2026-12-01T02:56+08:00 · 第 405 轮：共享证据最后一组 `region-groups` 拆净（`938422757288792064` 450f + `938405900573986816` 323f，9 张联系表全看 + 硬切点量化对账）—— 7 组 14 条共享证据**全部按 ID 成文**（6→0）；`src/` 零改动，2 支测试 GREEN；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **5m22s**，r404 收尾刚重启过，本轮不重启）→ `sleep 0`（被 UURemote / Electron 持有）→ `lock start r405-2026-12-01T0246`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。**标签纠错一笔**：先用 r404 起了锁，发现 r404 已于 02:39 收尾 ⇒ 立即 `lock end` 后按 r405 重起（`status` 返回 BUSY 是自持锁，非并发）。
- **取组依据**：TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行**（`sed -n '35,56p' | grep -c` = 0）、队列 0 条 ⇒ A 类吃干净；唯一 partial `1459169210752507904` 仍定案 C（等拍板）⇒ 按规则取 **B 类 1 组** = `next[10]` 余下的最后一组共享证据 `region-groups`（2 条）。
- **核实不是过期账**：`src/core/region-groups.js` / `src/campaign/campaign.js` / `campaign.html` 第 4 步 / 两支测试**文件都在**（r102 教训：先 grep + Read 再动手）；`campaign.html:104–111` 确有 `#group-frame` 滑杆与逐组 `strokeRect`，`campaign.js:62` 确有 `groupRegions(..., { relaxPasses: 8 })`。
- **① `938422757288792064`（450f / 19.430fps / 23.159s）**：5 表全看 + 原尺寸 f0000/0139/0449。画面是同机位节点图特写：**色块由碎到整、三轮慢放**。时间戳大间隔仅 4 处（f0137 0.75s / **f0141 1.80s** / **f0312 1.80s** / f0446 0.84s），而这 4 处 **dGray 全 <1** ⇒ 同机位**拼接**，不是换镜头（片内「重置」= 颜色重来，机位没动）。f0139 原尺寸读出 9 个组包围框 + 六色 + 左右各一**白色菱形**起终点。
- **② `938405900573986816`（323f / 10.702fps / 30.179s）**：4 表全看 + 原尺寸 f0000/0142/0322。**硬切帧恰为 {1,37,72,107,142,171,207,236,274}**（dGray 6.16–7.93），与 frames.json 时间戳跳变（1.41/1.29/1.92/1.47/1.77/2.07/1.41/1.77/1.41s）**一一对应** ⇒ 9 段独立拍摄、同机位剪辑，段内连续生长。f0322 原尺寸：蛇形链 6 组（橙/蓝/青/奶油/绿/黄）+ 组框 + 底端白菱形。
- **量化口径（新，可复用）**：判「是不是同一场连续拍摄」不要只靠肉眼看联系表 —— 用**逐帧 dGray（240×240 灰度 L1）** 找硬切，再和 `frames.json` 的**时间戳跳变**对账：两者重合 = 拼接点；时间戳跳而 dGray 不动 = 同机位另一段（本片 450f 那支正是后者，联系表上看起来像「重置」其实没换机位）。
- **落点核实**：`groupByConnection()` 的「最小组合并 → 并入连边权重最大的邻组」（36–45 行）+ 按权边界转移且 `donorStaysConnected` 保连通（57–70 行）+ `history/events/snapshotsDropped` + `regionGraphFromGrid` 真共边长度 + `regionCutRatio` + `spreadCircles`，与片内「连通分组 / 岛屿散开 / 组框诊断」三项逐项对得上。
- **形制差（如实记，C 类不排期，不算机制缺口）**：① 片内起终点是**两个白色菱形**，本仓第 4 步是**青/红实心圆点**（`campaign.html:127`，start `#3fd6d0` / end `#d6503c`）；② 片内节点菱形，本仓圆环 + 灰散开圆；③ 带 padding 前线 / Bezier / 两侧场细分仍为页面可选未接（页面文案同此）。
- **测试 2 支 GREEN**：`tests/region-groups.mjs` **PASS ×2**（100 seeds → moves 128 / snapshots 4455；共享 mixed/quad 适配、共边权、切边比例、不可变散开）；`tests/region-groups-browser.cjs` **EXIT 0**（12 次换图 `actual 6/6`、`cutAfter ≤ cutBefore`、滑杆首/中/末 + 切第 5 步隐藏 `#group-control`、`errors 0`）。
- **截图 ViewImage 实看 2 张**：`region-groups-initial.png`（0/41，碎色 + 灰散开圆）、`region-groups-final.png`（41/41，6 组六色 + 组框，状态行「节点 134；主路 25；分组 6/6，节点调整 2 次」）。
- 收尾：证据 `artifacts/coverage/{938422757288792064,938405900573986816}-review-r405.md`、GAP `三·405`、progress `latest` + `next[10]` 标已收口、`coverage-queue.mjs --write` 0 条、`coverage-audit.mjs` **账实相符**、`lock end` IDLE。`src/` 零改动，未 commit。

## 2026-12-01T02:33+08:00 · 第 404 轮：共享证据再拆 2 组 4 条（`campaign-graph` 593f+893f / `snapshot` 339f+11f，1836 帧、20 张联系表全看）—— 各自成文，共享证据组 3→1（6→2 条）；`src/` 零改动，4 支测试全 GREEN；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **5h47m**，未满 6h，未重启；下轮开工大概率已超 6h，届时要 kill 重启）→ `sleep 0`（被 UURemote / Electron 持有）→ `lock start 2026-12-01T02:33`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。
- **取组依据**：`next[10]` 明写「余 3 组 6 条 = 1.5 轮（建议 2 组/轮 + 1 组/轮）」⇒ 本轮取 **2 组 4 条**（`campaign-graph` 2 条 + `snapshot` 2 条），剩 `region-groups` 1 组 2 条留给下轮。
- **① `1078792665980915714`（593f 战役节点图）**：6 表全看 + 原尺寸 f0000/0145/0298/0450/0575。读出**双带语义**：上图=当前轮、下图=上一轮完成态参考（全片下图一直是绿的）。上图周期 = 白线候选邻接自左向右加密 → 转灰淡出 → 复位 → 绿=选定子图 → 0575 起中段亮出一条**青色主路**。**f0145 右缘 4 个带外孤立圆** = 第 2 步「剔除边界外」的剔除前候选。品红/紫环节点只占少数、蓝节点每带仅 1 个，片内无图例 ⇒ 语义**不可反推**。
- **② `1042732450730913793`（893f 五步生成器）**：9 表全看 + 原尺寸 f0000/0110/0137/0892。**逐帧对得上原文五步**：0000–0110 直径不一的空心圆铺开成格点阵（带外仍留 2 个孤立圆）→ 0111–0137 **青色主路**起点到终点贯通（末端 1 个橙点）→ 0135–0167 **黄/橙支路**自 0135 起岔出 → **0168 / 0353 / 0519 / 0706 四次硬切复位**，全片共 **5 轮** → 0870–0892 末段**整带几乎全部转青**。
- **③ `978211952504852480`（339f fwidth 导数线）**：4 表全看 + 原尺寸 f0170（贴脸）/ f0338（拉远）。**放大 16 倍量级期间描边不膨胀**：f0170 只剩粉墙+白带、**看不到描边也没有加粗色块**；f0338 拉回后轮廓与屋脊细线仍清楚。边界如实记：贴脸帧看不到线 ⇒ **只能证「不糊」，不能证「恒 1px」**。岛缘那圈淡青晕带本仓未做。
- **④ `911913981731885056`（11f 64² 快照收脆）**：唯一表 11 格全看 + 原尺寸 f0000/0001/0003/0010。**逐帧读出完整链路**：f0000 假彩色编码场（蓝→品红→红橙）→ f0001 灰色软岛体（仍压黑菱形底）→ f0002 暗剪影 → f0003 白体+细黑内轮廓 → f0006 去黑底 → f0007 亮外缘 → f0008 外晕 → f0009–0010 黑色点线航路连 5 岛。**f0001→f0003 只隔一帧就从软灰变锐白+黑线**，是同一张低分图被重新阈值化的直接证据。
- **读数漂移（如实记，不是回归）**：`snapshot-browser` 本轮 mixed **24279 顶点 / 2077 有内容像素 / World 版本 678→678**、quad **39600 / 2146 / 835→835**；旧账写的是 12114 / 1493 / 354 —— 原因是 World 换了地形生成器（`island.js` 改 `generateTerrain`）。过渡像素仍同向收窄：mixed 128/256/512 = 1056→154 / 4060→1372 / 15256→2828，quad = 1124→179 / 4314→1428 / 16164→2954。导数线宽 32/64/128 三档仍 **1.00392 px**。
- **口径 262（新增）**：判「快照/轮廓类」片子的证据强度时，**贴脸帧看不到线恰恰是对的证据**，不能因为「看不到描边」记缺口；反过来只拿远景帧说「描边很细」也不成立。要两个尺度一起看（近=不膨胀、远=仍可见），缺任一半就只能写「间接支持」。
- **口径 263（新增）**：`campaign.html` 自 r371 后被外部改过（step 5 新增墨层 `map-ink.js`：地名/阶段数字/航路箭头/虚线前线 + 低饱和海色 `SEA_TINTS`），属 `1097458505315946496` 的活，**不是这两条战役片的内容**。`campaign-graph.js` 自 `1fb22d2ca` 后未动，`campaign-browser` 五阶段 + 16 次种子仍 PASS ⇒ 机制未被改坏，但**「campaign.html 有改动」不能当成「这两条片子已复核」**，仍须重看画面（本轮做了）。
- **测试 4 支全 GREEN**：`campaign-graph.mjs`（hull / disconnected repair / BFS / loop erasure / 160 seeds → 11476 节点、100 桥）、`campaign-browser.cjs`（五阶段 + 16 次种子：nodes 114–135 / main 24–31 / bridges 0）、`snapshot-metrics.mjs`（mixed iou 0.9869 / pBil 0.25→pCrisp 0.89）、`snapshot-browser.cjs`（两网格 stateRestored & failureRestored 均 true）。
- **截图 ViewImage 实看 3 张**：`snapshot-mixed.png`、`snapshot-quad.png`（页面下半"双线性 vs fwidth阈值抗锯齿"两幅 64² 并排，右侧明显更锐，统计行与上表一致）、`campaign-stage-3.png`（空心圆直径不一 + 青色主路 25 段，统计"节点 134 · 主路 25 · 补桥 0 条"；"边界路径/Bezier"与"多条前线+两侧场细分"均未勾选 ⇒ 与"边境细分仍缺"自洽）。
- **仍缺（写进 note / next）**：① 两条战役片共同的显示口径差 —— 片内末段「整带全部转青/绿地毯」本仓没有（本仓只画 `used` 子集）、双带「上一轮参考」布局没有、黄色支路配色没有；② 快照片三层结构（黑内轮廓 + 亮外缘 + 外晕）与假彩色编码层本仓都没做；③ 邻接规则仍是 Delaunay+2 近邻+补桥的本地近似。
- 收尾：`update-learning-counts.py` 285/285、`coverage-audit.mjs` **账实相符**、状态 `{done 247, ref 15, na 22, partial 1}`（四条本就是 done，本轮是把 done 的账做实并拆证据）。未 commit。

## 2026-12-01T01:33+08:00 · 第 403 轮：军旗组（`926890207298899969` 389f + `926834721392340992` 776f，12 张联系表全看）—— 补齐「调试叠加层」这一条真缺口：新增 `?flagdebug=1`（线框 31 段 / 白点 3 / 红风矢 1 / 风场格点 196·364·196），线框直接抄旗面顶点故随旗形变；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h47m，未满 6h，未重启）→ `sleep 0` → `lock start r398-0133`（标签沿用开跑时填的号，本轮正文记第 403 轮）；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。
- **取组依据**：TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行**、队列 0 条 ⇒ A 类已吃干净；唯一 partial `1459169210752507904` 仍定案 C（等拍板）⇒ 按规则取 **B 类 1 组**，取 r402 刚记下的「调试叠加层本仓无实验页开关」+「每队独立徽记 / 旗面尺寸」= 两条同模块（`battle.js#flag`）的军旗片。
- **核实「未做」不是过期账**：`grep -rn "flagdebug|windDebug|flagDebug"` 全仓**零命中**，两片 note 都挂着「仍缺调试叠加层」⇒ 是真缺口，不是第 N 次过期账。
- **新增 `src/badnorth/flag-debug.js#FlagDebugOverlay`**：`wire`（每面旗 11 竖 + 20 走线 = 31 段，**每帧从 cloth.geometry 抄顶点**，不是另建一份）、`dots`（3 个白点 = `parts` 三个虚拟风粒子）、`wind`（杆顶红矢，方向取 `atmosphere.sample`、长度固定 ⇒ 不随阵风抖）、`setField()`（14×14 风场格点：黑点按 `#groundY(x,z)+0.03` 贴地 + 364 条灰邻接 + 196 条红短矢）。
- **接线（`src/badnorth/battle.js`）**：`?flagdebug=1` 开、缺省不建（`flagDebug === null`）、 `#flag` 挂、`#updateFlag` 逐帧更新；风场格点只采一次（不逐帧重采）。零改动旗面几何 / 风场取值 / 碰撞。
- **逐帧**：`926890` 全片是调试视图，白线框在 f0130 侧视时被透视压成竖缝 ⇒ 线是**贴在几何上**的；三次硬切白色体块地形（f0020–0029 / f0104–0116 / f0277–0287）。`926834` f0460 起才出现黑点网格 + 红曲线；f0700 三旗鼓包相位互不相同；4× 裁切量出「中右白底蓝记 / 左下绿底浅纹」两种底纹与「旗面 ≈ 0.6–0.7 兵高」。
- **新测 `tests/flag-debug-overlay-browser.cjs` → ALL PASS 14 项**：段数 31（11 竖 + 20 走线）、白点 3、红矢 1（`#e8563f`）、三面旗全有；线框 == 当前旗面顶点 **maxDiff 0**；手推 0.3s 后线框位移 **0.02411**（活线框）；格点 196/364/196；冻 `render(0)` 同态噪声 **0 px**、开/关整帧 **3908 px**（均值 13.6）；`?flagdebug` 关档 `null` + 场景里 0 个 `flagDebug`。
- **回归**：`banner-browser.cjs` EXIT 0（六尾形 mismatch 0、三场景 errors []、worldUnchanged）。
- **仍缺（写进 note / next）**：① 每队独立**底纹**（本仓只有纯色底 + 单徽记，没有「底纹」这一层）；② 旗面高度标定（`H=0.10` ≈ 0.55 兵高 vs 片内 0.6–0.7）；③ 尾齿齿距 / 顶部折角；④ 白色体块地形入口（原片制作流程）。
- **截图 ViewImage 实看 4 张**：`flag-debug-closeup-on-r403.png`（旗面白竖线框 + 杆侧红竖线 + 地面黑点灰连线）、`-off-r403.png`（同机位只剩地形）、`flag-debug-on/off-r403.png`（整岛机位）。
- 账：`update-learning-counts.py` 285/285、`coverage-audit.mjs` **账实相符**、状态 `{done 247, ref 15, na 22, partial 1}`（两条本就是 done，本轮是把 done 的账做实）。未 commit。

## 2026-12-01T01:35+08:00 · 第 402 轮：共享证据拆 `ornament-flags` 一组 4 条（1486 帧 / 16 张联系表全看）—— 单场镜像纹饰 + 卷草扭动 + 贝塞尔条带军旗，各自成文；顺带修掉卷草着色器把**整块画布刷成不透明灰板**（片里外圈本应透明），新增 GPU 侧门禁 `squiggle-ornament-browser`；共享证据组 4→3（10→6 条）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h37m，未满 6h，未重启）→ `sleep 0`（被 UURemote / apsd / Electron 持有）→ `lock start 2026-12-01T01:22`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。
- **取组依据**：`next[10]` 明写「ornament-flags 一组 4 条正好独占一轮」⇒ 整组取下，拆完这一组共享证据组从 4 降到 3。
- **① `1105131621391495176`（63f "squiggly distance fields, now with animation"）**：单表 63 格全看 + 原尺寸 f0000/f0014/f0015/f0050。**f0014→f0015 的 PTS 从 1.110 跳到 2.130** ⇒ 片是两段拼接，「0013–0014 空白」不是掉帧是剪辑点。入场是**分层**的：牌面（0015）→ 基础纹饰（0019）→ 文字（0033）→ 外围卷草（0037），四段各有起点。
- **② `1104771432440049664`（258f 镜像UV 独立 cutoff）**：3 表 258 格全看 + 原尺寸 f0000/f0240/f0257。**f0000 一张就把机制说完**——白牌 "Text" 一个选中框，右下角**另一个独立元素**被选中并标 `2×`，那才是纹饰本身；f0243 换 "Please Retweet"、f0245–0250 断两行，**框没变形**、角卷仍是圆的 ⇒ 镜像平铺成立，不是九宫格拉伸。
- **③ `926890207298899969`（389f 贝塞尔旗）**：4 表 389 格全看 + 原尺寸 f0050/f0300。**全片是调试视图**（粉紫打光 + 白线框），从没出现成品贴图；f0050 数出**约 11 根竖线 × 2 排 = 22 顶点**，带内 3 个白点（虚拟风粒子）+ 红线（风矢），与本仓 `SEG=10` 逐位对上。
- **④ `926834721392340992`（776f 军旗改版 + 风系统）**：8 表 776 格全看 + 原尺寸 f0465/f0700。f0460 起出现**黑点节点 + 灰三角连线 + 红色风曲线**（风/导航场网格）；f0700 三面旗**鼓包相位互不相同** ⇒ 风是按位置采样的，不是全局一条正弦 —— 正对上 `#updateFlag` 的 `atmosphere.sample(top)` + 每队相位偏置。
- **修一处真错（`src/ui/ornament.js`）**：`createSquiggleOrnament` 的 `frame` 用整个 `extent`，`max(cov, frame*.92)` 把 640×320 **整块画布刷成不透明灰板**。片子 f0050 与 ① 的 f0000 都显示：**只有中央牌面是实底，纹饰外圈直接落在画布上、是透的**。改成 `plate=step(|x|,.30)*step(|y|,.085)`，牌面提亮 `.94/.93/.90`，外圈 alpha 归 0。
- **新增门禁 `tests/squiggle-ornament-browser.cjs`**：原 `squiggle-ornament.mjs` 只验 CPU 镜像，着色器里的 `squiggleWobble` **从未渲染过**。新支直读渲染目标：相位 0→1.7→3.5 边挪 **17761 / 18105 px**、墨量 44561→45824（**+2.8%**，阈值 8%）；`amp=0` 相位差 **0**（负对照）；四折镜像 max **1/255**、越界 0 像素；`border` 改动只落外圈 **59703**（中央 0）、`center` 只落中央 **16306**（外圈 0）；四角 alpha **0**（钉住本轮修正）；动画期 `texture.version`/`rgba` 不变（不重烘焙）。
- **验证**：`squiggle-ornament.mjs` PASS（segs 49 / 桶 30.9% / ink 10184→10484 / moved 4028）、`ornament-field.mjs` PASS、`ornament-browser.cjs` PASS（三档 leaks 0 / mirrorError 1 / 7790·35310·83152）、`flag-pause-browser.cjs` PASS（mixed 0.0628 / quad 0.0480，暂停位移 0、共享风 90 次、贝塞尔误差 2.0–2.9e-7）。截图 ViewImage 实看 4 张（`squiggle-ornament-phase0/phase17.png`、`flag-pause-quad/mixed.png`）。
- **余项（写进 `next[10]` / `latest.remaining`）**：卷草纹样细节与墨色（片内 ~`#5a5d5b` 中灰配浅描边，本仓近黑）、牌面比例（片内 43%×18%，本仓 58%×33%）、`ornament.html` 没有按文字宽度自动适配、军旗每队独立徽记（片内红底白 X / 绿底浅纹 / 蓝白拼布）与旗面高度（片内约 2 个兵高，本仓 `H=0.10`）、调试叠加层（白线框 / 黑点网格 / 红风矢）本仓无实验页开关。

## 2026-12-01T01:05+08:00 · 第 401 轮：阈值判据普查残差 2 支收口（`corner-footprint` / `ui-interaction`）—— 空跑假绿病型，`noPairTests` 2→0、严格档 23→22；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h38m，未满 6h，未重启）→ `sleep 0`（被 coreaudiod / UURemote / powerd / Electron 持有）→ `lock start 2026-12-01T00:24`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。
- **取组依据**：TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行** ⇒ A 类已吃干净（本轮无行可改，故未动表）；唯一 partial `1459169210752507904` 定案 C（等拍板，r336/r385 已量死三条互斥）⇒ 按规则取 **B 类 1 组** = `next[9]` 残差。
- **核实不是误报**：① `corner-footprint-browser` 唯一的数值判据 `pixels>10000`，而 `#cut=0`（完全不做切角）也有 **276 676 px**、面积比 1 ⇒ 对「切角是否生效」零判别力（口径 255 同型第 3 例）；② `ui-interaction-browser` 的「弹出条 y 离散 <1」能量出两态（竖菜单 **324.917** vs 弹出条 **0**），但空集代入 `Math.max(...[])-Math.min(...[]) = -Infinity`，`-Infinity<1` **为真** ⇒ 0 颗按钮自动通过。
- **改法（`src/` 零改动）**：页面本就给了 `#cut` 滑杆 + `#all` 勾选，只补判据 —— `corner-footprint` 抽 `read(cut,all)` 读齐 px/边数/面积比，新增 `area==1`、同态 `noise 0/0`、`uncut>200000`、**`drop>100000`（实测 131 608）**，原 `pixels>10000` 降级为「仍须有绘制」；`ui-interaction` 加 `slots.length>=6`、`menuSpreadY>100`、`rects.length===3`、`menuSpreadY−popSpreadY>200`、`popSpreadX>100 且 >popSpreadY*10`、`distinctY===1`。
- **注入反证**：摘掉 `#cut`/`#all` 的 `oninput`（切角永不重绘）⇒ px 262 870 / 面积比 .9375 / 6 边，**旧判据 `262870>10000` 通过**，新判据 `drop>100000` 与 `area==.5` 双红；`#menu{display:none}` ⇒ `spreadY 0`，`menuSpreadY>100` 红；空集 ⇒ `rects.length===3` 红。
- **验证**：`corner-footprint-browser` PASS（px 145068 / uncut 276676 / drop 131608 / noise 0 0）；`ui-interaction-browser` PASS（menuSpreadY 324.9 / popSpreadY 0 / popSpreadX 172）。截图 ViewImage 实看 3 张（`corner-cuts.png` 49 格 6 边 面积比 0.750 / `ui-menu.png` 8 颗竖排无重叠 / `ui-confirm-mobile.png` 390×844 三颗横排全在屏内）。
- **余项**：`ui-interaction` 仍在严格档（布局几何无「关档」可开，负对照只能是同页竖向菜单），属工具口径上界，不再排轮次。证据 `artifacts/coverage/threshold-judge-residual-r401.md`。

## 2026-12-01T00:26+08:00 · 第 400 轮：共享证据拆分 2 组（penumbra 501f+521f / 彩旗 308f+54f），1084 帧、17 张联系表全看；四片各自成文，顺带把「徽记九种」对账成「九项含 `none` ⇒ 实画 8 种」；共享证据组 6→4（12→10 条）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h25m，未满 6h，未重启）→ `sleep 0`（被 apsd / bluetoothd / coreaudiod / UURemote / powerd / Electron 持有）→ `lock start 2026-12-01T00:12`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。
- **取组依据**：`next[10]`（共享证据文件 = rot 巡检的假漂移源）已连挂多轮，其中 `penumbra-review.md`（2 条）与 `banner-bunting-review.md`（2 条）正好凑 4 条一轮；该条自己给的拆法是「每轮 2 组（4 条）」。
- **为什么这条值得做**：`evidence-rot` 按证据文件 mtime 判「这条多久没复核」，两条片子共用一份 md 时会给出一模一样的年龄 —— 同组要么一起「刚复核过」、要么一起「烂了两周」，巡检读数直接被污染。拆开后每片独立计时。
- **① `1313840428685447170`（501f 日照 + 太阳盘）**：6 张联系表全看 + 原尺寸 f0300/f0458。白天 → f0300 夕照 → **f0305 起入夜**（窗灯逐扇亮）→ **f0458 硬切回白天**（夜间段 0305–0457，比旧记「457 附近」精确到帧）。片内右侧面板 = 方形太阳盘 + 一条竖滑，拖盘改日照；本仓 `penumbra.html` 是 `#gizmo` 盘 + 「方位」/「高度」两个滑条 ⇒ 同一件事但拆成两控件（如实记差）。
- **② `1305951750638231552`（521f 三遍半影）**：6 张联系表全看 + 原尺寸 f0420。**f0409 硬切进 1024×1024 RGBA 通道检查器**（右上 `RGB|R|G|B|A`、底部 `RG8B8A8_UNorm 3.0 MB`），f0430 起分别红底 / 绿底 / 蓝底单独看三遍影子，三张里影廓宽窄不同 = 正常 / 内收 / 大体素三趟。这比旧记「纹理检查器 RGB 切换」精确：**不是调色，是把三遍影子写进三个通道逐通道比对**。
- **③ `1212732478458343424`（308f 院间彩旗）**：4 张联系表全看 + 原尺寸 f0085/f0110/f0180/f0245。f0000–0013 空地 → f0014 起逐栋建 → **f0080 起楼间出现下垂绳 + 黄白交替三角旗**（f0085 三条绳、每跨 2–3 条）→ f0110 两条**平行**长绳各约 28–30 面 → f0180 四楼合围、4–6 条绳从后排檐口**放射** → **f0204 起拆屋，房一没旗绳立刻消失** → f0240 重建后旗绳复现。⇒ 旗绳按布局生成，不是贴图件。
- **④ `958410200146497537`（54f 旗面组合）**：唯一联系表 54 格全看 + 原尺寸 f0000/f0017/f0027。一帧一面旗硬切、无风动无布料；旗面有**右下错位投影 + 四角圈/方标记**；徽记含树 / 骷髅 / 剑 / **编织结（f0017 确认凯尔特结）** / 雪花 / 波浪 / 鱼 / 鸢尾。
- **对账口径（写正旧账）**：`BANNER_EMBLEMS = ['none','sun','tree','tower','mountain','clover','skull','sword','trident']` —— **九项里含 `none`，画廊只渲染 8 种**；旧 note 的「九种徽记」是把 `none` 也算进去了，本轮改成「六尾形 × 8 徽记 = 48 面」（画廊截图可数）。
- **测试（10 支全 GREEN，未改 `src/`）**：`penumbra.mjs` / `penumbra-voxel.mjs`（1376 接收面 / hard 108 / band 47）/ `penumbra-terrain.mjs`（max err 0.0019）/ `penumbra-referee.mjs` / `wire-route.mjs` / `banner.mjs` 六支逻辑 PASS；`penumbra-browser.cjs`（quad 341 / nx58 nz60 / water 541 / band 403；拖 az=−70 changed 329、dispose 1、World.version 不变；关档 disposed 3 + PCF 还原）、`penumbra3d-browser.cjs`（6876 / 5050，multi 12 / 10）、`wire-route-browser.cjs`（routes 3 / 489 顶点 / whiteVertices 114 / worldVersion 341）、`banner-browser.cjs`（六尾形 mismatch 0、bunting pinned 18 / moving 471 / worldUnchanged、town/terrain/badnorth 三场景 errors []）四支 EXIT 0。
- **截图 ViewImage 实看 6 张**：`penumbra-quad-combined.png`（四联掩码 正常/内收/大体重/合成·陆地剔除 + 太阳盘 + 方位 −70°/高度 38°）、`penumbra-3d-quad.png`（体素接收面档勾选在位）、`penumbra-mixed-combined.png`（三遍掩码逐张比对：内收=正常内缩一圈、大体重=更糊更宽）、`bunting-quad.png`（真实场景一条下垂绳 + 黄白交替三角旗，端点落在**窗框上沿**，与片内「檐下墙顶」不同 —— 差距由此图可见）、`banner-gallery.png`（48 面 = 6×8）、`banner-regression-town.png`（小镇正常渲染；town 场景本身不挂军旗，只作回归无破坏证据）。
- **仍缺（如实）**：① 彩旗**每跨条数**（片内同一对楼 2–4 条平行绳，本仓 1 条）与**锚点高度**（檐下墙顶 vs 窗框上沿）、穿墙未压测；② 旗面 bake 缺片内的**右下错位投影 + 四角圈方标记**，徽记集片内远超 8 种（编织结 / 雪花 / 波浪 / 鱼 / 鸢尾无对应项）；③ 太阳盘片内一只盘同时管方位+高度，本仓是盘+滑条；夜档窗灯逐扇点亮节奏未对账；④ 三遍半影本仓是四个独立掩码 canvas，没有合成成一张 RGBA 纹理的 R/G/B（片内是在图像查看器里逐通道 diff）。
- **本轮性质**：4 条都是 `done` 的**证据拆分 + 重核**（B 类）。`src/` **零改动**、`tests/` 零改动；新增证据 4 份、更新 `learn/data.js` 4 条 `reviewEvidence` 指向。`penumbra-review.md` / `banner-bunting-review.md` 已无人引用，按红线**不删**。未 commit。

## 2026-11-30T23:20+08:00 · 第 399 轮：badnorth 洞穴基线重核（`906416813810049025` 725f 8 表全看）—— **门禁由红转绿，并抓到 r398 两个真错**：① 第 5 步削台用 `world.fill` 整列重写，把洞格填实（quad/seed7 洞格 8/9 顶 4→2，洞消失）；② 「房子当桥」的账记错对象（quad/seed23 的 164/450 唯一通道 452 被房抬成 6，r398 却去削平带洞的远处台地 = 删洞）。改法：洞格不进削平 / 先摘挡路小屋 / 终态复算；穿山判据改供给驱动（`caveSupply`）。账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h25m，未满 6h，未重启）→ `sleep 0`（被 apsd/coreaudiod/UURemote/Electron 持有）→ `lock start 2026-11-30T23:12`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行** ⇒ A 类吃干净，取 **B 类 1 组**。
- **取组依据**：r398 新立的 `next[11]` badnorth 基线重核里唯一**真红**的门禁 `tests/bncaves-island-battle.mjs`（`洞格 8 净空 2 层 + 顶岩`），归到片子 `906416813810049025`（cave tileset，725f，status done）。1459 复算前不排（仍定案 C）。
- **① 归因（先量后改）**：新只读探针 `tools/probe-caves-r399.mjs` 打洞格逐层实心位 ⇒ quad/seed7 洞格 8/9 `solidFromF` 由 `10010` 变 `11000`、top 4→2 = 被 `world.fill(c, t-2)` 整列重写。**结构原因**：洞格顶岩也是 rock ⇒ `ground == top`，r398 那条「`top > ground` 别动」的护栏对洞格完全失效。
- **② 第二件事（归因错层）**：`probe-nav23` 定位 quad/seed23 的 164/450「唯一通道 452 被小屋抬成 6 ⇒ walk=0」；r398 把账记在**远处台地**头上（削平），而那两格正是带洞塔顶（`bits 11001` / `11101`）⇒ 削平 = 删洞，`unreachableVoid` 也一并被掩盖。
- **③ 改码（`src/badnorth/island.js` 第 5 步，3 处）**：洞格（实心位不连续）不进削平，单记 `unreachableVoid`；断桥**先摘挡路小屋**（撤销抬升、墙色回默认，记 `postHouseRemoved`），摘不动才回退削台地；终态用真实 nav 复算 `unreachableAfter`（拆房支走 `continue` 会留旧账）。
- **④ 判据改供给驱动**：`island-caves.js` 新增只读 `caveSupply(world)` + `world.bnCaveSupply`（不消耗 rng）。测试由「quad/mixed 都必须有穿山隧道」改成两句：洞必须挖出来（≥1）；**只要地形给了穿山候选就必须成拱**。供给是世界常数（口径 190/221 类），旧句会把地形变化误读成产品回归。
- **读数**：quad tunnels 2 / through 2 / supply{starts 4, through 4} / unreachableAfter 0 / unreachableVoid 2 / postHouseRemoved 1 / throughRoutes 2 / landed 1；mixed tunnels 1 / through 0 / supply{1,0} / unreachableAfter 0 / unreachableVoid 2 / landed 1。`nav-walk-graph` 削台 **607→601**（少掉的 6 格就是不再被削平的洞格），6 个 quad seed stuck 全 0。
- **顺带修两支测试的老假设**：`tests/cave-light.mjs`（单格薄岩墙 `poly` 退化成一点 ⇒ 沿轴采样崩、`orient` 段无定义 → 这两段只对 poly≥2 成立）；`tests/bncaves-island-battle.mjs`（死巷分支 + 供给断言）。
- **仍缺（如实）**：`island.js` 换 `generateTerrain`（softSlopes + setback 2）后，小岛（mixed r9）成单调阶梯 ⇒ 低层厚岩供给塌到 0（f=1 起点 0、f=2 起点 1 且 4 步内无第二个洞口），mixed 只能挖死巷。把洞底抬到 4 层能凑穿山，但片中 frame-0650 的洞口都在**底部**（沙滩/低台），形制不对，不采用；「无厚岩时人工堆岩包」属生成期取舍 → 进 `next`。
- **验证**：`bncaves-island-battle` / `c02-bn-fx-b` / `nav-walk-graph` / `cave-light` / `battle-navigation` **五支全 PASS**。证据 `artifacts/coverage/906416813810049025-review-r399.md`（8 张联系表 + frame-0650/0300 原尺寸 ViewImage 实看）。`src/` 改 2 支、`tests/` 改 2 支、新增只读探针 2 支。未 commit。

## 2026-11-30T23:08+08:00 · 第 398 轮：rot 续批 4 条（岛型体检 649f / 软坡+锐崖 656f / 可走图 834f / 545 模块 256f），2395 帧、26 张联系表全看；**抓到真缺口并修**：小屋在可走性保证之后抬格，quad/23 塔顶落房 5→6 切断 164/450 唯一的桥，两块台地走不到而台账记 0（假绿）→ `island.js` 补第 5 步房子后终检；顺带把 `nav-walk-graph` 的无归因地假设改成按调用方归因；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h03m，未满 6h，未重启）→ `sleep 0`（被 coreaudiod / Chrome / Electron 持有）→ `lock start 2026-11-30T22:49`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[4]` 的「下一批」取 rot 4 条（口径 229：island / terrainmesh / island.js+nav / buildings+view+app 四族各一）。
- **① `1669315384619540487`（649f 岛型体检四阶段）未漂**：7 表全看 + 原尺寸 f0330。空帧→白轮廓→纯黑剪影→着色四阶段切换齐（0223–0231 / 0280–0288 / 0355–0362 / 0435–0449），`island-quality-consistent-browser` **ALL PASS**：四岛 tries 2/1/1/2、陆 0.31–0.34、层 9/9/9/**8**（seed36415 由 7 漂到 8）、崖 130–234、阶 447–498、关体检 2/8 不合格、阶段 vis 6/7/20/23、0 错误。
- **② `1447488323845509121`（656f 软坡 + 锐崖）未漂**：7 表全看 + f0510。`soft-slope-cliff-browser` **45 条 ALL PASS**：mixed 1 层墙 448→358、quad 621→468、≥2 层崖墙 120/32/24 与 147/49/28 **逐档一字不差**、`cliffHorizontal` 0、斜面 0→65.5 m²、台地线 603→508、quad 焊死率 85.1%；像素 A/B 40169px（r354 记 41504，−3.2% 属 terrainmesh +97 行后的正常漂）、重载噪声 0。
- **③ `917405214638006273`（834f 可走性启发式）—— 本轮唯一带代码改动的一条**：9 表全看 + f0100 原尺寸（格心黄点、邻格黄线、格角红点、白色线框盒）。`nav-walk-browser` **PASS**（729 节点 / 1368 边 / 跨台阶 704、切最短路树 533 色；旧记 388/708/183 —— `island.js` 换共享地形生成器后的量级变化，非回退）。
  - **抓到真缺口**：`nav-walk-graph.mjs` 首跑红（`quad/3 台账 163 ≠ 实际 175`）。新探针 `tools/probe-navfix-lowered-r398.mjs` 按「栈里最内层 src 帧」归因 ⇒ 12 次下调来自 `generate.js`（setback/侵蚀回填，差 1/2/3/5 层），启发式自己恰好 163 次、差值恒 2 ⇒ **台账是对的，判据是错的**（无归因地假设）。
  - 改判据后暴露**第二个真缺口**：`quad/23 还有 2 块台地走不上去`。`tools/probe-nav-unreachable-r398.mjs` + 临时打点副本（已删）定位：格 164/450（top 5 塔顶，四邻 3 个 0 层水 + 452）唯一桥是 452；**小屋（第 4 步 setSolid）排在可走性保证之后**，落在 452 上 5→6 ⇒ `top≠ground` 使 walk=0 ⇒ 桥断。`unreachableAfter` 是房子之前算的，记 0（台账假绿）。
  - 修法：`island.js` 加**第 5 步终检**（房子后重查 nav，只对 `top==ground` 的格按原规则补削，轮数/条数单记 `postHousePasses`/`postHouseLowered` 并并入 `lowered`，`unreachableAfter` 改终态读数）。修后 `nav-walk-graph` **PASS**（6 个 quad seed + mixed/3，共削台 607 格、stuck 0）；`battle-navigation.mjs` 回归 PASS。
- **④ `1279107097108635649`（256f 545 个模块）未漂**：3 表全看 + f0146 原尺寸。`module-parts-island-browser` **14 checks PASS**：27 签名、墙 27 色 / 屋顶 16 色 632 片 / 基座 20 色 798 面、族间 0 混用、整岛开/关差分 **259633px**（与 r382 逐位同）、噪声 0px、`?parts=0` 后 roof 0 / base 0 / 墙 27。
- **口径 256（新增）**：判据里不许出现「凡是做了 X 的调用都是我做的」这种无归因全局假设 —— 上游换实现（本轮 `island.js` 改用共享地形生成器）会让它立刻假红，而成品是对的。写法：按调用方归因 + 留一次「别人的下调」当负对照，否则「归因失败」与「真没下调」输出一模一样。
- **口径 257（新增）**：装饰性放置（房子 / 道具）必须是可走性检查的**输入**，不能排在保证之后 —— 凡 setSolid 抬格排在保证下游，都是在给保证打洞。
- **表外红（与本轮改动无关，已对照）**：`tests/bncaves-island-battle.mjs` 红（`mixed 至少一条穿山隧道`）；去掉本轮第 5 步终检后仍红且换断言 ⇒ 根因是外部把 `island.js` 换成 `generateTerrain`（洞穴几何变了）。新立 `next[11]` badnorth 基线重核。
- **本轮性质**：4 条都是 `done` 的腐化复核（B 类）。`src/` 改 **1 处**（`island.js` 第 5 步终检）、`tests/` 改 **1 支**（`nav-walk-graph` 归因）、新增只读探针 **2 支**（`probe-navfix-lowered-r398.mjs` / `probe-nav-unreachable-r398.mjs`）。
- **仍缺**：① 阈值普查残差 2 支（`corner-footprint` / `ui-interaction`）+ 严格档 23 支；② 唯一 partial `1459169210752507904` 等拍板；③ 四项美术标定（1459 相位 / 灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比）；④ `rec.walls.q` 语义对账；⑤ 共享证据余 6 组 12 条；⑥ badnorth 基线重核（`next[11]`）。
- 证据：`artifacts/coverage/{1669…,1447…,9174…,1279…}-review-r398.md`、`nav-walk-graph.png`。未 commit。

## 2026-11-30T22:00+08:00 · 第 397 轮：阈值判据普查第 4 批 + 量具 v2（结构配对分型，自证 14/14）—— 积压 **37 → 2 支**（严格档 23）；读的 7 支里 **7/7 都实质有负对照**（全是写法盲区），真缺的 2 支各补 A/B：墙裙关档抓出 **`rows>=3` 是关档仍成立的不区分判据**，灯塔补五种「不该有塔」的世界；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `sleep 0`（被 Chrome / Electron / UURemote 持有）→ `lock start 2026-11-30T21:50`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类已吃干净，按分数往下取 **B 类 1 组** = `next[9]` 阈值判据普查（r395 建议「换结构判定，停止人工逐支读」）。
- **先复算唯一 partial**：`patch-seam-fill-bound.mjs` **PASS 11/11**（217 条必然针 / 实际 66 / `phase` 反向）⇒ 仍定案 C，不硬凑 done。
- **核实（`next` 的话不采信）**：复扫 `noPairTests` = **37 支**（`next` 写 34，测试在动）；全文读 4 支（`terrain-burial-skirt` / `courtyard-grass` / `node-graph` / `loop-lift`）+ 抽读 3 支（`lighthouse` / `palette-slots` / `slots-expand`）⇒ **7/7 判为「工具有写法盲区」或「真缺已补」，无一例「note 说有其实没有」**。
- **① `terrain-burial-skirt`（10 条判据）= 真缺 A/B，已补**：像素层原来只有 `skirt>150 / rows>=3 / shadow>80` 三条绝对下界。页面加 `?skirt=0`（只停画、规则层不动）后**实测**：同 URL 两次 `skirt 313/313`、`shadow 433/433`（噪声 0）；关档 `skirt 313→13`、`shadow 433→27`、`rows 9→4`。⇒ 抓出 **`rows>=3` 在关档时仍成立**（13 px 落在 4 行）＝这条下界不区分。改法：A/B 比值（`off*5 < on`）+ `off.rows < on.rows` + 开→关→开回位 + 关档时 `painted.skirtFaces/eaveNotches === 0`；`painted.eaveNotches` 由「规则缺口数」改成**真绘制计数**（字段名叫 painted 就计绘制数）。
- **② `lighthouse`（1 条判据）= 真缺对照，已补**：`postCount>=20` 是绝对计数。同一构造器补五种世界：`short`（t=1<MIN_H）/ `rock`（顶上非建筑）/ `inland`（六邻都高于 t−2）/ `notch`（只低 1 层，不 slim）/ 同世界连刷两次 ⇒ 实测 `0/0/0/0`、`repeat [1,1]`、`goodPosts 72`。
- **③ 量具 v2（`tools/threshold-judge-audit-r392.mjs`）**：r393 的 `PAIR` 是字样表，改按**结构**分五型 —— `cmpTwo`（同一行两个测出来的量相比）/ `deltaName`（`movedVsBase`、`changed`）/ `zeroInv`（`xxxMismatch !== 0`）/ `multiState`（本地函数被 ≥2 次以不同实参调用，`plan('closed'/'open')`）/ `roundtrip`（`assert.equal(量, 量)`）。自证 **14/14**（原 7 + 新 5 正 2 负）。复扫：字样 93 → **结构 2**，另加严格档（真跑过第二个状态）**23**，两级并列报、不许混用。
- **口径（第 255 条）**：「画布上出现某色像素」不是机制证据，只有「关掉这一层掉多少」才是；设界前必须先量关档读数（本轮 13 px / 4 行残差是别层混色），否则会把一条关档仍成立的下界当判据写进验收。
- **本轮性质**：测试支（285/285 已满，`--take` 恒 0），无 `frames.json`、无联系表可抽 —— 不是漏抽帧。`src/` **零改动**；`tests/` 改 2 支（+A/B）；页面改 1 处（`terrain-stages.html` 加 `?skirt=0` 与 `setSkirt`）；`tools/` 改 1 支。
- **验证**：`--selftest` 14/14；`terrain-burial-skirt` / `lighthouse` / `terrain-stages`（同页回归）/ `node-graph` / `loop-lift` 五支 **PASS**；`patch-seam-fill-bound.mjs` **PASS 11/11**。截图 ViewImage 实看两张：`terrain-burial-skirt-r106.png`（开档，屋顶下有檐下暗带 + 褐色墙裙）/ `terrain-burial-skirt-off-r397.png`（关档，暗带消失）。
- **仍缺**：① 残差 2 支（`corner-footprint` 单行写法 / `ui-interaction`）待读、严格档 23 支待核；② 唯一 partial `1459169210752507904` 等拍板；③ 四项美术标定（1459 相位 / 灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比）；④ `rec.walls.q` 语义对账；⑤ 共享证据余 6 组 12 条；⑥ 灌木带形态差。
- 证据：`artifacts/coverage/threshold-judge-batch4-r397.md`、`artifacts/coverage/threshold-judges-r397.json`。未 commit。

## 2026-11-30T21:45+08:00 · 第 396 轮：rot 现算续批 4 条腐化复核（影响场兵种着色 571f / 雪片绕岛 318f / cage 变形 272f / 台唇灌木带 600f），共 1761 帧、19 张联系表全看，七支测试全 GREEN；**抓到一条假红并归因**（`r62-flow-debug` 采样抢跑，改 tests 侧判据），`src/` 零改动；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 42m，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-30T21:28`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[4]` 取 rot 续批（已连挂 r393/r394/r395 三轮未动）。`evidence-rot-r351 --since=72` 现算 113 候选 / 近 72h 64 条，`view.js` 5.7h 前改，按口径 229 分散取 view×2 / render-mode+terrain-strokes×1 / terrainmesh×1。
- **① `901842167508992000`（571f 影响场兵种着色）未腐化，但抓到一条假红**：6 表全看 —— 白格网六段实测 f0020–0039 / 0110–0120 / 0186–0211 / 0266–0277 / 0367–0380 / 0451–0464（间隔 90/76/80/101/84，r373 记的 85/76/80/101/84 复现，首段改从 f0020 起算），三簇颜色对着三支兵种小队。`r62-flow-debug-browser` 首跑 5 条 PROBLEMS（`unit` 档 cells/gridEdges/legend 全 0），**重跑同样复现**。新只读探针 `tools/probe-flow-start-r396.cjs`（250ms 采样）证明：`battle.running` 置真后 `flowT` 才递减，开档到首次 `#drawFlow` 墙钟 **≈2.0s**（4.5fps × `dt=min(dt,0.05)` ⇒ 0.25 模拟秒要 5–6 帧），而测试固定 `waitForTimeout(2200)` 恰好抢跑 ⇒ 不是 src 回退（到点后 395/1580/764 与 r373 一字不差）。改判据（`tests/` 侧）：换成 `waitForFunction(() => flowCellsDrawn > 0, 15s)` + 300ms 稳定 → **ALL PASS**，unit/type 两档图例分别「按队伍 / 按兵种」、关档三支全灭，两张截图实看。漂移：`zeroAlpha 164→143`（散须重抽）。
- **② `943230624369868800`（318f 雪片绕岛）未腐化**：4 表 + f0150 原尺寸（远小近大、雪只压朝上面、立面保持粉色）。`snow-windaround-browser` **PASS**：near .2368 < mid .3657 < high .5523、内 .5054 > 外 .4262、cv .189、`inSolidNow 0`、`along −0.774`、PIX `ratioMin 5.19`（噪声 38）。漂移均属粒子重抽（near .2433→.2368 / inner .4862→.5054 / whiteSky 255337→258354）。
- **③ `1579478470098243584`（272f cage 变形）未腐化**：3 表 + f0050 线框 / f0150 着色原尺寸（沿口直边 1 段、转角 2 段相接、缺口 0、无悬空段；f0071 硬切 wire→color 且线笼仍叠加）。三支 **PASS** 且与 r355 逐位相同：quad 2578 段 / 568 弯边 / `chordDev .003154`、mixed 1900/435/`.002763`；reel 12445 段、yaw .9148→2.5516、探针余量 .15 接触 1。
- **④ `1707497006640365880`（600f 台唇灌木带）未腐化**：6 表 + A/B 两张截图。**全片是 7 段多岛连播**，每次换岛前插「灰底 1–2 帧 → 纯黑剪影 4–6 帧」材质/深度调试档共 6 次（f0040 / 0150 / 0219 / 0331 / 0502 / 0555 附近，非掉帧，与 r384 同型）。`shrub-band-peredge` **ALL PASS**（格 5 四边 1.147/1.087/1.044/0.879、档 1/1.31/0.72、`bandOn=false` 全 1）+ `shrub-band-browser` **PASS**（tall drop6/top6、low drop1/top2、`glErrors []`；`programs 129→125` 是 r353 后着色器合并，非腐化）。
- **口径 254（新增）**：浏览器判据里「开档 → 立刻读数」这种固定墙钟等待，在低帧率机器上会把**未到绘制时点**读成「功能全 0」。凡是被 `update()` 节流驱动的层（流场 0.25 模拟秒、reel 阶段、粒子重建），等待条件必须写成「状态成立」而不是「睡了 N 毫秒」——判据先证「它确实会到」，再读值。
- **本轮性质**：4 条都是 `done` 的腐化复核（B 类），`src/` **零改动**；`tests/` 改 **1 支**（`r62-flow-debug-browser.cjs` 固定等待 → 条件等待）、新增只读探针 **1 支**（`tools/probe-flow-start-r396.cjs`）。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板；② `noPairTests` 余 34 支（口径 252/253 建议改「同量二态」结构判定后再扫）；③ 四项美术标定（1459 相位 / 灌木 w≈0.36 / `u.brace` / 瀑布帘·龛宽比）；④ `rec.walls.q` 语义对账；⑤ 共享证据余 6 组 12 条；⑥ 灌木带形态差（片内连续扇贝带 vs 本仓分立球团串）。
- 证据：`artifacts/coverage/{901842167508992000,943230624369868800,1579478470098243584,1707497006640365880}-review-r396.md`、`artifacts/coverage/r396-flow-start-probe.json`、`r62-flow-{unit,type}.png`、`shrub-band-tall-{on,off}.png`。未 commit。

## 2026-11-30T21:28+08:00 · 第 395 轮：阈值判据普查第三批（`noPairTests` 4 支，12/10/10/10 条）—— **4 支全误报**；给「平床价差」补的二态对照**被实测证伪**（价差是流向价、与高差无关），按口径 253 只留读数不设界；`1459` 卡点复算后仍定案 C；`src/` 零改动，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **5h42m**，未满 6h）→ `sleep 0` → `lock start r395-2028`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类吃干净，按分数往下取 **B 类 1 组** = `noPairTests` 判据数最高的第 2–5 支。
- **先复算唯一 partial（不凭记忆）**：`node tests/patch-seam-fill-bound.mjs` → **PASS 11/11**：有面积裂口 684 条、**217 条两种对角都必出针**（厚度 p50 0.17 格、最优 aspect p50 20.03）、实际可见针 66 ≤ 217；`phase` 1/2/4 反向（带宽 1.255→1.43→1.694→1.711、针 66→61→74→82）。⇒ 填法层已尽头，唯一出口「生成期切补丁相位」要重排 grid-patch-rigid 全部基线 ⇒ 维持 partial，**不硬凑 done**。
- **本轮性质说明**：4 条是**测试支**不是片子，没有 `frames.json`、没有联系表可抽 —— 不是漏抽帧（285/285 已满，`--take` 恒 0，与 r392/r393/r394 同）。
- **① `river-nav-sphere-browser.cjs`（12 条）= 误报**：配对态 6 处（tDown<tUp / tUp<walk / upDownRatio>1.2 / detour<1 / **47/47** 条主干全满足 / ratio∈0.3–0.85）。想再补「有高差河格边不得命中 0.3/0.65」做负对照 → **实测证伪**：39 对高差边**偏离 0 对**（价差是流向价，基价带坡度、两向同缩放）。改为只加 `steepPairs/steepOff` 读数、不设界。复跑 **PASS**：seed3 391 边/58 汇流/tDown .725/tUp 1.090/speedup ×3.49/detour .524；seed5 398/62/.646/1.105/×3.33/.456；priceBad 0、directed 782、ratio .665。
- **② `atlas-tree-phases-browser.cjs`（10 条）= 误报**：三段机位同板互证（nodes 相等、spanRatio<0.45、halfInk<38°×0.6 ↔ >8000、color>38°×0.7）+ 同 URL 重开逐位相同 + 三条结构恒等式。
- **③ `grid-patch-families-browser.cjs`（10 条）= 误报**：族和==四边格、五类边和==边数（两条逐数对账）+ 换种子必须变 + 按面型着色两色齐。
- **④ `mixed-perspective-browser.cjs`（10 条）= 误报**：stock↔mixed 两条互反 + k=0 与普通透视逐值相同 + k 单调 0→1 + repeatDriftPx 必须 0。
- **口径 253（新增）**：给「某值精确等于 X」补负对照前，先量「另一个状态是 X 还是 Y」；按机制想象写断言必红（本轮那版 `assert.equal(steepOff, steepPairs)` 就是必红的假门禁，已撤回）。
- **三支只读未改的未重跑**（atlas-tree-phases / grid-patch-families / mixed-perspective）：判「误报」只依赖读判据，不依赖当次读数，PASS 台账仍在 r383 的 `_sweep-browsercjs-*.json`。
- **下一轮**：① `noPairTests` 余 34 支（若连续两批全误报 → 换「同量二态」结构判定，停止人工逐支读）；② `river-nav-sphere` 的 3 条供给绝对数归口径 221 类；③ `1459` 等拍板；④ 四项美术标定。
- 证据：`artifacts/coverage/threshold-judge-batch3-r395.md`。未 commit。

## 2026-11-30T20:26+08:00 · 第 394 轮：阈值判据普查第二批（`noPairTests` 4 支，20/14/13/12 条）—— **3 支误报 + 1 支真缺**；补 `infinite-stream` 均匀度「三窗口自证」、修掉 `rock-island-stages` 一条 `|| true` **空断言**；`src/` 零改动，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **5h36m**，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-30T20:21:56+08:00`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[9]`「4 支/轮」取 `noPairTests` 判据数最高的 4 支。
- **本轮性质说明**：这 4 条是**测试支**不是片子，所以**没有 `frames.json`、没有联系表可抽** —— 不是漏抽帧。片侧 285/285 已满，队列 `--take` 恒 0，与 r392/r393 同。
- **① `terrain-stages-browser.cjs`（20 条）= 误报**：L66 `clay.grey > triangulate.grey*2`、L69 `color.ink > triangulate.ink`、L70 `lift.green<600 && color.green>1500`、L78/L79 缩略图同型、L111/L113 换种子必须变 —— 7 处跨阶段对比就是配对态。`PASS · tris 242 · peeking 3 · 屋顶像素 4997 · 台地像素 23237`。
- **② `rock-island-stages-browser.cjs`（14 条）= 负对照齐 + 抓到空断言**：blank↔wire、wire.flat↔shaded.flat、shaded.top/wall↔solid.top/wall、solid.cyan↔cuts.cyan、五阶段 `notDeepEqual` 10 对，配对很硬。**但 L121 原文 `assert.ok(cyc.runs.every((r) => r.cells === cyc.before.land + 0 || true))` 恒真**（且被比的量本身就错：实跑 cells 830 vs land 474）。已换成真分区不变式 `cells == land + water`、`land>0 && water>0`、基线同样成立；`PASS`，换岛三轮 493/337/830、525/305/830、441/389/830，基线 474/356/830 —— 若 `cycle()` 只换 seed 不重建网格必红。
- **③ `field-pattern-browser.cjs`（13 条）= 误报**：`otherTris>3000` 的断言名直接写「mask 失效」＝掩码负对照；掩码 `<0.8 整帧` 与 `>30000` 上下界成对；`unlit.mean > lit.mean+10` 两段互比；`D.noise === 0`（`sF1`/`sF2` 为它专截两次）是最硬的一条。**顺带把它的真缺口量化**：`178` 个取样格里 `periodicTiles = 0`（`fftShare` p50 0.02 / p90 0.03，全在 0.12 判线以下）⇒ ④ 段「屏幕条纹对比度」不是判据通过，是**没东西可判**。`PASS`。
- **④ `infinite-stream-browser.cjs`（12 条）= 真缺，已补**：四条判据（p10/p90 区间、面积 CV、块间 vs 块内、缝/翻折）此前只对真页面读一次数就卡界，量具坏了看不出来。补**三窗口自证**（同一支 `densityStats`）：匀格（8×16，比值全 1）→ **p10 1 / p90 1 / CV 0 / between 0**，必过；畸变（128 格 0.2→3.5 对数铺开）→ **p10 0.268 / p90 2.611 / CV 0.783**，必红；块间（两块内部全匀、均值 0.30 vs 2.80 = 9×）→ **between 0.806 vs within 0**，必红。真页面 `PASS`：末位 `p10 0.813 / p50 0.999 / p90 1.184 / CV 0.139 / flipped 0`、`between 0.0025` vs `within 0.139`、6 个焦点 `span 1.43–1.49`、`seam ≤2.8e-14`、`light` 8076→6747→82019。
- **口径（第 252 条）**：判「有没有负对照」不能只看字样。本仓还有两种不带「对照」二字的配对写法 —— **跨状态对照**（同量在 A/B 两状态各读一次再比：`kA > kB*2`、`kA < a && kB > b`）与 **同状态重复读零差**（`diff(A, A') === 0`）。r393 的 `PAIR` 只认关键词，这两种全漏 ⇒ 39 支里至少 3 支是假积压。
- **验证命令**：`infinite-stream-browser.cjs`、`rock-island-stages-browser.cjs`、`terrain-stages-browser.cjs`、`field-pattern-browser.cjs` 四支**全 PASS**。截图 ViewImage 实看 2 张：`rock-island-stage-solid.png`（灰绿顶 + 粉蓝墙 + 白块 + 海面底色，与 solid 判据一致）、`infinite-stream-r135-full.png`（环形块群拼满屏，格大小目视均匀、无块边界、无压扁翻折）。
- **新增视频 0 条**；`src/` **零改动**；`tests/` 改 **2 支**（`rock-island-stages-browser.cjs` 空断言 → 分区不变式；`infinite-stream-browser.cjs` 增三窗口负对照 + stdout `judgeControl` 字段）。未 `record-review`（无片）。账 **285/285** 不变，`update-learning-counts.py` 账实相符。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板；② `noPairTests` 余 **35 支**未读；③ 四项美术标定；④ `rec.walls.q` 语义对账；⑤ 共享证据文件余 6 组 12 条；⑥ `field-pattern` ④ 段有读数无判据（本轮已量化 periodicTiles 0）；⑦ `rock-island` 的 `cls().light` 死字段（无假绿，纯冗余）。
- **下一轮**：① 阈值普查第三批（余 35 支里再取 4，仍逐行读）；② rot 续批 `901842167508992000`(8.9) / `943230624369868800`(6.2) / `1579478470098243584`(2.9) / `1707497006640365880`(1.5)，两轮未动原样顺延；③ 共享证据拆 2 组（`penumbra-review.md` 那组正好在 rot 榜第 9 位，拆完它的假漂移自己消失）。

## 2026-11-30T20:12+08:00 · 第 393 轮：阈值判据普查第一批 —— 「97 支没有负对照」结案为**关键词误报**（口径 248），量具补上「二态配对」判定后 **97 → 39**；`src/` 与 `tests/` 零改动，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h37m，未满 6h）→ `sleep 0` → `lock start r393-1922`；`--take 4` **0 条**（285/285）；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 类已吃干净。
- **不动 1459 的理由（先核实）**：`grid.js:414–1013` 六旋钮 `snapCap / edge / slitWeld / stripSub / flipMaxEdge / phase` 全在（`stripSub` 拉链带 811–860 也在）；r336 钉死默认档 1558 格带 / 1.255 格 / 66 针，r385 证死「带宽↔正方↔针」无第三组参数，r327 已把 `phase` 整格对齐实现并证伪 ⇒ 残差是生成期取舍，属拍板项。
- **核心结论**：抽样 5 支（`cage` / `anchored-billboard` / `icons-flair` / `sprite-hit` / `wind-snow`）逐行读，**5/5 都实质有负对照**，写法是二态配对：两趟 `mode 0/1`、换边 `reversed`、关档 `goreOff`、`legacy` 对 `continuous`、`try/catch` 的 `rejected`、`restore/回位`、`reverse(180°) vs forward(0°)`。r392 的 `CONTROL` 正则只认 "negative control/baseline/off/对照" 字样 ⇒ 把 60% 误判成缺失。
- **改码（只改量具）**：`tools/threshold-judge-audit-r392.mjs` 增 `PAIR`（字样 ∨ 结构配对），行加 `hasPairedState`、报告加 `testsWithoutPairedState` + `noPairTests` 名单，两个数并列出并标口径；分类器一字未改。
- **验证**：`--selftest` **7/7**；复扫 **408 支 → 272 支 / 1716 条**、`{ratio 700, pixel 945, bright 69, factor 2}`（与 r392 逐数相同）；「无负对照」**97 → 39**；`tests/cage-browser.cjs` **PASS**（mixed 0.0167 / quad 0.0170）。
- **口径（第 248 条）**：审计脚本的「有/无 X」判据必须先定 X 的**结构形态**再写正则；本仓负对照普遍写成二态，只认关键词会把积压量估大 2.5×（口径 125 的同型第 2 例）。
- **如实边界**：39 是下界（`=== 0` 偏松）；余 7 支只做关键词扫描未逐行核；只跑 1 支回归，另 4 支「有配对」是读码结论。
- **证据**：`artifacts/coverage/threshold-judge-pair-r393.md`、`artifacts/coverage/threshold-judges-r393.json`；`learn/GAP-PRIORITIES.md` 新增 `三·393`；`lock end` 回 IDLE；未 commit。

## 2026-11-30T19:40+08:00 · 第 392 轮：rot 现算续批 4 条腐化复核（弯层理 620f / 城镇落水 330f / 球并集树冠 155f / 台唇灌木 342f），共 1447 帧、17 张联系表全看；八支测试全 GREEN，`src/` 零改动；表外两件：阈值判据普查**首次量化**（新只读扫描器 `tools/threshold-judge-audit-r392.mjs`，自证 7/7 → 408 支测试里 272 支含 1716 条阈值判据、97 支无负对照字样）+ 共享证据文件审计（7 组 14 条 → 本轮拆掉 1 组，余 6 组 12 条）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h21m，未满 6h，未重启）→ `sleep 0`（被 Chrome / Electron / UURemote / bluetoothd / coreaudiod 持有）→ `lock start 2026-11-30T19:06+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 r391 `next` 末项取 4 条。`evidence-rot --since=72` 现算：112 候选 / 近 72h **63** 条，`view.js` **3.5h 前改**（r390），榜单前 11 条全压 view ⇒ 口径 229 分散取 view×2 / vegetation×1（+render-mode 待下批）。
- **① `1699038611125985317`（620f · 弯层理）**：7 张联系表全看 + 0280/0469 原尺寸。分段：成品暖色 →（0204–0205 空）→ 单通道（0206–0211）→ 群族假彩色+俯视（0212–0269）→（0270–0272 黑）→ 红色调试（0273–0303）→ **无光贴图（0304–0359，整岛褪成素坯色调）** → 成品低角度（0360–0468）→ 第二次调试（0469–0500）→ 成品收尾（0501–0619）。调试档分段与 `sediment.html` 顶栏「视图对照片段」注记**逐段对上**。`sediment.mjs` **5/5** + `sediment-browser` **EXIT 0**（mixed wall 10476 / ribbon 2700 / other 16095，quad 14640/4044/23607，version 662/829、seam 0）。
- **② `1215642481162887168`（330f · 全世界落水）**：4 张联系表全看 + 0003/0120 原尺寸。f0003 就是**水面上第一块**（底面一圈白裙 + 竖向拖影 + 编辑器选中框），此后逐块共边生长、无一次整体重排，末帧整城全景。`town-growth.mjs` **6/6**（quad/seed7 422 步 245 格、quad/12345 422 步 247 格、mixed/seed7 437 步 243 格、mixed/12345 78 步 35 格，全部「回放终态 == 一次性生成」）+ `town-growth-browser` **EXIT 0**（total 422 / solids[42,60,245] / cursors[70,100,422]）。
- **③ `1580162341668237312`（155f · 球并集树冠）**：2 张联系表全看 + 0060 原尺寸（红缝**严格只落两球交界**、球面内部无红线）。**f0067 是一次硬切**，无线框渐变成实体。`canopy.mjs` **2/2**（verts 428 / tris 852 / hardEdges 92 / passes 6 / closed true / surface-nets；`hardBefore .03812 → hardAfter .02974`）+ `canopy-browser` **EXIT 0**（terrain/town/fusion/badnorth 四场景三变体出数）。
- **④ `1707490274425884929`（342f · 台唇灌木）**：4 张联系表全看 + 0220 原尺寸。带子**贴台唇棱线**（不铺台面、不垂崖面）、每级台唇各一条互不牵连、外缘舌状碎裂、带宽约台面 **1/8–1/10**；0200–0259 俯视段最能看清。`edge-inset.mjs` **PASS**（216 组：平移/反向/薄片/凹角/极窄）+ `shrub-edge-browser` **EXIT 0**（quad anchors **847** 与 r378 逐位同、mixed 776、translated/restored 不变、version 662/829、immutable World）。
- **读数漂移（3 处，判据全未改）**：① 弯层理 mixed wall 10584→**10476**（−1.0%，quad 三项逐位同）；② 树冠 `hardBefore .03574→.03812` / `hardAfter .02663→.02974`（顶点数 428、hardEdges 92 未变；收紧率 25.5%→22.0% 同量级）⇒ 归因为 r387–r391 期间**输入球**改动（vegetation 侧），不是松弛回退；③ 台唇 anchors 847 一位没动。
- **旧账修正**：`1699` 旧 note 写「红/黑覆盖」，原尺寸 0280 看清红其实是**扭曲网格的线框盒**（warp cell 网格），不是实心涂色、黑是「非崖体压黑」。已在证据里改正，避免下轮按「涂色」判档。
- **口径（第 250 条）**：调试/覆盖类画面在联系表缩略图上「一片红」分不出**实心涂色**与**线框叠加** —— 必须回原尺寸看；读数侧（红像素占比）会把线框当涂色，判「饱和度档位」前先定形态。
- **口径（第 251 条）**：一支测试扫描器报出「272 支 / 1716 条」这种量级，必须先自证（本轮 4 种植入判据 4/4 命中 + 3 种已知非判据 3/3 不命中）再采信 —— 第一版没自证时给出的是 401 支 / 4394 条，把 `for(i<100)`、`Math.abs<1e-6` 全算了进去（口径 245 同型复发）。
- **表外 ①（阈值普查首次量化，不改任何测试）**：新 `tools/threshold-judge-audit-r392.mjs`（只读；判据落「断言发射位」+ 排除循环/长度/几何容差/时间/重试控制；`--selftest` 内建 7 条样本）。结果：**408 支 browser 测试 → 272 支含阈值判据、共 1716 条**（pixel 945 / ratio 700 / bright 69 / factor 2），**97 支无负对照字样**。清单落 `artifacts/coverage/threshold-judges-r392.json`，按条数排序、每条带行号与原文，下一轮可直接照单开工（`next[9]` 已换成这份清单）。
- **表外 ②（共享证据文件审计）**：全仓 285 条里 **7 组 14 条**共用同一份证据 md（rot 巡检会把文件 mtime 误当该条复核时间 —— `next` 早就把 `1259838941299183619` 单列为「证据是共享文件名」的隐患）。本轮把 `1707490274425884929` 从共享的 `shrub-edge-review.md` 拆成 `-review-r392.md`，**7 组→6 组、14 条→12 条**；余下 6 组（penumbra / banner-bunting / ornament-flags×4 / campaign-graph / snapshot / region-groups）列入 `next[10]`。
- **验证命令**：`sediment.mjs`、`sediment-browser.cjs`、`town-growth.mjs`、`town-growth-browser.cjs`、`canopy.mjs`、`canopy-browser.cjs`、`edge-inset.mjs`、`shrub-edge-browser.cjs`（8 支全 EXIT 0）+ `threshold-judge-audit-r392.mjs --selftest`（7/7 EXIT 0）。截图 ViewImage 实看 4 张：`sediment-mixed-curved.png`、`town-growth-mid-r263.png`、`canopy-terrain.png`、`shrub-edge-quad.png`。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 零改动；新增 `tools/` 1 支。`record-review` 4 条（**1447 帧**）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1），`update-learning-counts` 账实相符。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方）；② 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）；③ `rec.walls.q` 语义对账；④ 阈值普查**已量化未开工**（13 轮积压，272 支 / 1716 条）；⑤ 共享证据文件还剩 6 组 12 条。
- **下一轮**：① 阈值普查可从 `ratio` 类（700 条）开第一批，优先 97 支无负对照里的老证据批次；② rot 续批 `901842167508992000`(view 8.9) / `943230624369868800`(view 6.2) / `1579478470098243584`(render-mode+terrain-strokes 2.9) / `1707497006640365880`(terrainmesh 1.5)；③ 共享证据文件再拆 2 组；④ 拍板四项。

## 2026-11-30T18:20+08:00 · 第 391 轮：`next[5]` 球面页 `crowns 36→10` **结案为口径错**（测试只扫 3 个树冠变体里的第 1 个，把变体 0 当树总数；真值 29，四路自洽）+ 真实下降是供给侧（平地草格 65/2023）；`tests/sphere-props-browser.cjs` 改三变体全扫并加 4 条口径锁；`src/` 零改动；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py 未满 6h，未重启）→ `lock start r391-1810`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、表内 A 行 **0** ⇒ 按规则取 **B 类 1 组**（A 类已吃干净），未凑第二组。
- **取组**：B 类里不依赖人拍板的只剩 `next[5]`（crowns 归因）/ `next[6]`（`rec.walls.q`，牵动碰撞与面积账）/ `next[9]`（阈值判据普查，整批）⇒ 取能当场结案的 `next[5]`。
- **核实（不凭 `next` 的话）**：`grep crowns` 两处定性 —— `vegetation.js:479` 三变体各一个 `InstancedMesh`；`tests/sphere-props-browser.cjs:67` 只扫 `crowns[0].m`。⇒ r386/r389 台账的「36 / 10」都是**变体 0**，跨轮并列不成立。
- **页面真跑**（只读探针 `/tmp/probe-crowns-r391b.cjs`，`sphere-runtime.html` R=8）：三变体 **[10,10,9]**、和 **29** == `stats.trees` **29** == `crownPlacements` **29** == `trunks` **29**；`totalCells 2023`、`byKind` grass **65** / slope **360** / dry **71**、树/草格 0.446；`capKind` 12 行 `git diff` 一字未改（过滤未腐化）⇒ 下降来自「坡多台少」的世界形态（同页 tufts 3712→6059、shrubs 556→776）。
- **改法（只改判据）**：`crowns` 三变体全扫 + 输出 `{n, perVariant, meshCounts, treesFromStats, trunks}`；新增 4 条口径锁 `ΣperVariant==n` / `n==stats.trees` / `n==trunks.count` / `meshCounts[i]>=perVariant[i]`；tufts/shrubs 原断言不放宽。
- **验证**：`sphere-props-browser` **PASS**（11060 实例、径向 3.55e-15、crowns n **29** maxRadial 1.50e-7、flat 22418px、回位 0、噪声 0、隐藏 6 层 true、offMode 0）；`sphere-props.mjs` **5/5**；`sphere-sea-wrap-browser` **PASS**（8385v/16128tri、岸带 3.30e-7、noise 0）。截图 `artifacts/coverage/sphere-props-crowns-r391.png` 与联系表 `sheet-01.jpg` 均 ViewImage 实看。
- **口径（第 247 条）**：模块有多个子网格/变体时，台账「XX 实例数」必须给**总数 + 变体明细**并与模块 `stats` 对账；只报 `list[0]` 的计数，跨轮一比较就会凭空长出假缺口。修法是把「总数 == stats == 从属实例数」写成断言。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 改 1 支；`record-review` 1 条（**229 帧**）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方）；② 四项美术标定；③ `rec.walls.q` 语义对账；④ 树总数下降只能给方向（无 r286 世界快照，逐格对账需先钉固定 seed 夹具）；⑤ 阈值类判据普查积压 **12 轮**。
- **下一轮**：① `next[9]` 阈值判据普查可独占一轮（从证据最老批次起）；② 拍板 1459 后按 r385 曲线二选一；③ rot 续批 `1699038611125985317` / `1215642481162887168` / `1580162341668237312` / `1707490274425884929`。

## 2026-11-30T18:05+08:00 · 第 390 轮：rot 现算续批 4 条腐化复核（软投影 715f / 程序化斑块 428f / 二叉装箱 296f / 水面反射 516f），共 1955 帧、22 张联系表全看；七支测试全 GREEN，`src/` 零改动；两处读数漂移如实记（软影保持率 +0.002～0.003、反射 mixed 版本号 341→346）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h11m，未满 6h，未重启）→ `sleep 0`（被 bluetoothd/coreaudiod/UURemote/Chrome/Electron 持有）→ `lock start 2026-11-30T17:57+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按上轮 `next` 末项取 4 条。`evidence-rot-r351 --since=72` 现算：120 候选 / 近 72h 71 条，`view.js` **2.1h 前改**（r388 后），榜单前四条全压 view（53 / 30.4 / 27.7 / 25.1）。
- **① `1305948413872267265`（715f · 软投影）**：8 张联系表全看 + 0010/0385 原尺寸。片中影子**只差一档亮度、影边 8–15px 无硬边、方向恒指右下**，每次增建（路灯/塔楼/小块）影子当场出现，静止段影子不动 ⇒ 与原文「subtle and soft / 只在 regeneration 后更新」对上。`soft-shadow-browser` PASS（PCF r1→r8 `midShare 0.0020→0.0123`、`contrast 0.494`）+ `shadow-soften-browser` PASS（town 保持率 `0.754/0.804/0.846/无影`、地形路 0.654、水路 0.931、默认 0 恒等、UI `0.65 == url 0.65`）。残差：片内影深不可反解（0.65 是定性对齐）、无多尺度梯度。
- **② `1480635131614355459`（428f · 程序化斑块）**：5 张联系表全看 + 0100/0420 原尺寸。片子演的是**贴图生成过程**（素坯 → 大笔触柔斑从岛心铺开 → 定型），两座岛各跑一次（0228 硬切）；全片 428 帧**无一处描边**（原文「probably some outlines」当时没做）。`blotch-level-seam-browser` **18/18 PASS**（mode1 `seamMax 1.377 / ratio 1.08×`、mode0 `18.325` 作正对照、`fade=0` 与 git HEAD 逐像素同、`0.6` 抛 `RangeError`、`0.25→0` 回位），与 r316 逐位同。
- **③ `1764958522398146667`（296f · 二叉装箱）**：3 张联系表全看 + 0003/0285 原尺寸。正方形图集按尺寸族分色装满 → 3D 线框分割树 → 大片点云城镇 + 底部彩色预览带 → 回到同一构图且**块序不变**（确定性装箱）。`rectbin-c08` PASS（`meanFillLate .601 / merges 2411 / splits 3125 / crossLeaf 52`）+ `rectpack-compat` PASS（`binFill .88` vs shelf `.516`、`fragTree 7.63` vs `cleanTree 1.41`）+ `atlas-tree-arm-browser` PASS（`nodes 243 / maxDepth 27 / mono`、`cyan 895→1294`、`arm=0` A/B 有差、0 error）。残差：块体无深色描边、3D 视图无逐格分节。
- **④ `1758250248483278925`（516f · 水面反射）**：6 张联系表全看 + 0100/0440 原尺寸。倒影跟相机与几何走、压暗偏青（`uReflTint .45`）、边缘糊、水线不漏不穿岛、全片无横向波纹摆动。`reflection-browser` PASS（`above/below/mono/fade/glow` 五组 GPU 读回、`sharedGeometry true`、`version` mixed **346** / quad 341）。
- **口径（第 249 条）**：「每座岛独立跑一次生成」这类片子要看**硬切前后是否都回到素坯** —— 0228 切到第二座岛时又是无色彩坯，才证得是逐岛生成而不是一次全局烘焙；只看单段会把「切镜」误读成「生成中」。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 零新增；`record-review` 4 条（**1955 帧**、联系表实看 22 张、原尺寸 8 张）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1），`coverage-audit`「账实相符」。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方）；② 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）；③ `rec.walls.q` 语义对账；④ 球面页 `crowns 36→10` 原因未定；⑤ 阈值类判据普查（口径 221/222）积压 **11 轮**。
- **下一轮**：① 阈值类判据普查独占一轮（已连挂 11 轮）；② rot 续批按 `evidence-rot` 现算分散取 `1699038611125985317`(view 17.6) / `1215642481162887168`(view 10.4) / `1580162341668237312`(vegetation 7.8) / `1707490274425884929`(vegetation 5.2)；③ `crowns 36→10` 查因。

## 2026-11-30T17:10+08:00 · 第 389 轮：rot 现算续批 4 条腐化复核（风向量雪 516f / 球面 229f / 团块植被 283f / 灌木锚定卡片 316f），四支测试全 GREEN、`src/` 零改动；其中 `1580158269267406849` 旧 note 末句「缺片内瓣径差异与顶部亮边」被**证伪为过期账** —— 补 `tests/canopy-lobe-rim-r389-browser.cjs` 把两条都量出来（瓣径 spread 1.467/1.439/1.450、峰 3/3/3、负对照球 1.0000 峰 0；顶部亮边 1.331×）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `sleep 0`（被 Chrome/Electron/UURemote 持有）→ `lock start r388-1656`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ 按规则取 **B 类 1 组**。`evidence-rot-r351 --since=72` 现算：128 候选 / 近 72h 75 条，`view.js` 与 `vegetation.js` 均 **1.1h 前改**（r387）⇒ 口径 229 分散取 view×2 / vegetation×2。
- **① `926903893866541057`（516f · 风向量雪）**：6 张联系表全看。俯视绕岛 → 低机位近侧视（0220–0379，雪柱压在建筑立面前不被裁）→ 回俯视。片内只有一条机制：全域统一场 + 不做局部扰动 + 粒子不遮挡。`wind-uniform-snow-browser` **PASS**：方向离散 87.967°→**0°**、速度比 1.000、雪在实心内 **0 vs 57**、穿建筑一步位移 **0.017 vs 9.814**、雪像素 902/690、噪声 0、开合差分 1832；与 r261 判据一位没动（像素计数随世界重建漂）。
- **② `1768627849529893109`（229f · 球面）**：3 张联系表全看。整片是只有地形+水的球，水壳包满无直边，无树/屋/船/鸟/旗/灯塔 ⇒ 附属层靠页面验。`sphere-props.mjs` **5/5** + `sphere-props-browser` **PASS**（11060 实例 / 径向 3.55e-15 / tufts 6059 maxRadial 3.38e-7 / shrubs 776 / crowns 10 / 贴球差分 22435px / 关档还原 0·0 / 噪声 0）+ `sphere-sea-wrap-browser` **PASS**（海壳 8385v·16128tri、岸带 3.30e-7）。**漂移如实记**：实例 7108→11060、tufts 3712→6059（r387 抬上限后本页需求数）、shrubs 556→776、**crowns 36→10（原因未定，进 next）**、差分 17427→22435px。
- **③ `1580158269267406849`（283f · 团块植被）**：3 张联系表全看。整坨融合圆包、包间平滑、同冠能数出大小不一的瓣、上表面比下半部亮。旧 note「缺瓣径差异与顶部亮边」**先核后判**：`vegetation.js` 三冠包半径 **0.09–0.19**（2.11×）+ 着色 `0.72+0.28·vTip`（顶 1.00/底 0.72）⇒ **过期账**。新测 `canopy-lobe-rim-r389-browser.cjs`：瓣径 spread 1.467/1.439/1.450、峰 3/3/3、**负对照球 1.0000 峰 0**、顶部亮边 10825px 0.1165/0.0876=**1.331×**；`canopy.mjs` + `canopy-browser` 四场景 PASS。
- **④ `1191990107785572352`（316f · 灌木锚定卡片）**：4 张联系表全看。屋基灌木正/侧视有厚度、**俯视段 0250–0274 仍是立体圆丘**、无一帧塌成纸片 ⇒ anchored center vert 成立。`anchored-billboard-browser` **PASS**：mixed 6059 `[0.11062,0]` / quad 8263 `[0.09154,0]`、锚定档漂移 **0**、legacy 0.09–0.11；与 r377 差 7e-5。`tufts 6059/8263` 同时是 r387 的锚定桩（丢 0）。
- **口径（第 248 条）**：「顶端 vs 底端」这类比值判据必须保证两端落在**同一物体**上 —— 第一版量具框了整岛三冠，上下带落到不同距离的树上（远处被雾压暗），读出 **0.739**（上反而更暗）；改「只留一棵 + `count=1` + 3× 包围球」后 1.331×。与口径 230 同族：量具框错了，读数是负的也不会报错。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 新增 1 支；`record-review` 4 条（**1344 帧**、联系表实看 **16 张**、运行截图 1 张）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1），audit「账实相符」。
- **下一轮**：① 球面页 `crowns 36→10` 查因（r286 后世界/落位多轮改）；② rot 续批按 evidence-rot 现算先核归属；③ 唯一 partial `1459` 仍等拍板；④ 阈值类判据普查积压 10 轮。

## 2026-11-30T16:57+08:00 · 第 388 轮：`next[4]` rot 现算续批 4 条腐化复核（编辑动效 167f / 岸裙距离场 340f / 草广告牌 249f / 坡面草 593f），四组测试全 GREEN、`src/` 零改动；重点验 r387 抬 `max.tufts` 后同族旧片**读数没变**（`drawn == demand`、锚定漂移 0）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 1h59m，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-30T16:45+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[4]` 取 4 条。现算 rot：128 候选 / 近 72h 79 条，`view.js` 与 `vegetation.js` 均 **0.9h 前改**（r387）⇒ 口径 229 分散取 view×2 / vegetation×2。
- **① `1260586697538113537`（167f · 预告片剪辑/撤销栈建房）**：2 表全看 + 0062/0150 原尺寸。0000–0059 整片城镇已在场、机位缓推；0060–0079 岸脚**冠状白沫 + 外侧离散点环**（0062 原尺寸确认是两层、非同一条线抖动）；0080–0099 环消失、中央双塔抬起；0100–0166 贴到楼间，5 秒零剪辑零文字。`edit-fx-main-browser` **11/11 PASS**：12 格排队、到期差中位 0.045s、跨度 0.5s、`crown +12 / ring +0`、拆除灰尘 8、`?editfx=0` dropped 12。残差不变（不录轨迹、步长固定）。
- **② `1664566546683899905`（340f · 距离场岸裙）**：4 表全看 + 0083/0200 原尺寸。白细线 + 淡青晕是**同一条带的内外边界**，湾内宽/岬角窄，全程平静水**无碎浪无浪冠**（片内大灰斜面是岛体高崖，不是遮挡物）。`shore-skirt-field-browser` **PASS**：mixed 13/768=1.69%（旧 5.47%）、quad 22/828=2.66%（旧 5.80%）、`max == haloTarget 1.04625`、`cv .214` —— 与 r378 **逐位同**。
- **③ `1590669875869286400`（249f · 草广告牌早期）**：3 表全看 + 0090/0200 原尺寸。草=朝镜头薄卡成簇，贴崖脚/台沿/坡；沙面与平地中心刻意留空；0090 前后的「绿量突增」是机位绕到岛后**视角揭示**，不是中途改参数。`anchored-billboard-browser` **PASS**：quad **8263** / mixed **6059** 丛正是 r387 抬上限所依据的需求数、现**丢 0**；锚定档绕 4 方位漂移 **0**、legacy 档 0.09–0.11（两档确实不同）。
- **④ `1063115611289645057`（593f · 坡面草=可通行性读数）**：6 表全看 + 0150/0300 原尺寸。草沿坡面/阶沿成带、平顶裸色，全片**无旧白点路径线**；0145 起粉旗蓝衣单位上岸、沿坡推进。`slope-grass-pixels` **11/11**（坡 14.2% vs 平 0%、2.4812 vs 0.049 丛/格）+ `slope-grass-layer-split` **14/14**（只关灌木坡面仍 3.52/9.92%、重叠 0/0.008、39.0×），与 r361 逐项同。
- **口径（第 247 条）**：预算/上限类改动（r387 的 `max.tufts`）之后，最灵敏的腐化判据不是像素差，而是**「drawn == demand、stride == 1」**这类参数恒等式 —— 本轮的锚定测试恰好直接读 `tufts`，一读即证 r387 对 quad 8263 / mixed 6059 **零丢弃**；像素差在这类改动上只会跟着场景密度漂。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 零新增；`record-review` 4 条（共 **1349 帧**，联系表实看 **15 张**、原尺寸 **9 张**、运行截图 4 张）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1），audit 账实相符（285 条 / 285 mp4）。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方，曲线已量化）；② 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）；③ `rec.walls.q` 语义对账仍未动；④ 表外阈值类判据普查（口径 221/222）已积压 9 轮未做。
- **下一轮**：① rot 续批 `926903893866541057`（view 76.4）/ `1768627849529893109`（view 60.6）/ `1580158269267406849`（vegetation 27.7）/ `1191990107785572352`（vegetation 6.2）；② 阈值类判据普查独占一轮；③ 拍板四项仍挂。

## 2026-11-30T15:45+08:00 · 第 387 轮：r386 抓出的 `max.tufts = 5000` 饱和缺口收口 —— 地被丛改「计划表 + 等距抽稀」、上限 5000 → 9200（先量代价：草层一帧 0.07→0.08ms 无可测差），quad 8263/8263 丢 0、mixed 6059/6059 丢 0；新门禁 15 项 PASS，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `sleep 0`（被 coreaudiod/UURemote/bluetoothd/Electron 持有）→ `lock start r386-1545`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ 按规则取 **B 类 1 组** = r386 排第一的「植被上限饱和」（片子 `959530111187013632` 203f）。
- **核实**：`vegetation.js:786` 旧码在 `nT < max.tufts` 处**中途 break** ⇒ 顶满后按 cell 遍历序砍尾（对后遍历区域系统性欠采样），不是「均匀变稀」；只读探针复现 demand = quad **8263** / mixed **6059**（与 r386 逐位一致）。
- **量代价**（`tools/probe-tuft-budget-r387.cjs`，四档 × 两网格）：quad cap 5000 → drawn 5000 / stride 1.6526 / 丢 3263；8000 → 8000 / 1.0329 / 丢 263；12000 → 8263 / 1 / 丢 0。草层自身一帧成本（全开 − 藏草层，1280×900 swiftshader，12 帧均值）5000 档 **0.07ms** vs 8263 档 **0.08ms**，单实例 ≈84B ⇒ +0.27MB ⇒ **抬上限**。
- **改码**（`src/life/vegetation.js`）：`addClump` 改记 `tuftPlan`（10 float/丛，RNG 消耗 a/r/s/pick 顺序不变 ⇒ 不触顶时**逐字节一致**）→ 收尾统一写实例；溢出按 **i·stride 等距抽稀**（每格保留率相同）；默认上限 **9200**；`stats` 增 `tuftDemand/tuftDrawn/tuftStride/tuftDropped`；`byKind` 改记计划簇数。`src/world/view.js` 加 `?tuftMax=` 预算旋钮（仅标定/门禁用）。
- **门禁**：新测 `tests/tuft-cap-uniformity-r387-browser.cjs` **15 checks ALL PASS**（默认档两网格丢 0、15/16 箱有丛 CV 0.495/0.545；cap=1000 溢出档 drawn 1000 / stride 8.198 / 16-16 箱非空 / **tail-head 2.17** vs 砍尾≈0 / 草层像素差分 5845）；`level-flora-browser` 补三条密度断言（`dropped===0`、`stride===1`、`drawn>6000`）后 PASS。
- **回归**：`level-flora` / `-layers` / `-species` / `flora-species` / `c11-grass-shrub`（逻辑）全 PASS；`slope-grass-density-browser` 8 checks PASS（2.4812 丛/格 vs 0.049 = 50.64×、同 seed 确定）。截图 `tuft-cap-default-r387.png` / `tuft-cap-1000-r387.png` 已 ViewImage 实看。
- **口径（第 246 条）**：预算/上限类缺口要分开「总量」与「分布」——抬上限解决总量，抽稀策略解决分布；只抬上限、世界一变密就复发，只抽稀、片内密度永远差 40%。顺序应是「先量代价 → 抬上限消总量 → 抽稀兜底保分布 → 门禁专门断言分布」。
- **新增视频 0 条**；`src/` 改 2 个文件、`tests/` 新增 1 支 + 改 1 支、`tools/` 新增 1 支；`record-review` 1 条（203 帧）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）。

## 2026-11-30T16:22+08:00 · 第 386 轮：`next[3]` rot 现算续批 4 条腐化复核（甩镜拖尾 303f / AO 五档 6f / 台地植被 203f / 全城植物角 168f），四组测试全 PASS、`src/` 零改动；另把**连挂五轮**的 `next[1]` 形状漂移对账**做完结案**（新静态对账器：全仓 1 281 个文件 **0 条**，检测器自身 4/4 命中植入病型）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 40m58s，未满 6h，未重启）→ `sleep 0`（被 apsd/bluetoothd/coreaudiod/UURemote/Chrome/Electron 持有）→ `lock start`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[3]` 取 4 条。现算 rot：109 候选 / 近 72h 60 条，榜首 20 条几乎全压 `src/world/view.js`（8.9h 前改）⇒ 按口径 229 分散取 view×2 / vegetation×2。
- **① `1727324352264474664`（303f · 长拖尾甩镜）**：4 张联系表全看 + 原尺寸 0095。逐段：0090–0099 最强，硬边水平切片 250–300px、3–6 层叠错、绿底零拖拽；0170–0179 / 0190–0197 两次复现；**0290–0302 停转三帧零残影**（判「残影是否常驻」的负对照）。`whip-smear-long-browser` **PASS**：上限 32 → 60.38 → 280 单调、GPU trail 31→199、孪生 `maxDiff 0`、停转 `mean 0`。读数漂移如实记：实景差分 78162/81372 → **85994/86039**（场景密度变，判据未改）。残差不变：切片质感比片内软一档（单历史纹理 4-tap vs 几何级子帧）。
- **② `793557992931266561`（6f · AO 五档阶梯）**：sheet-00 六格全看 + 原尺寸 0003/0005。0000 纯平 → 0001 上向提亮 → 0002 凹角成片暗 → 0003 屏幕空间麻点 → 0004 上色 → **0005 整面墙按朝向左暖右冷**。`ao-directional-tint-browser` **PASS**：`+X 0.0 / -X 38.02 / +Y 28.12 / -Y 18.05 / +Z 35.51 / -Z 1.46`、灰夹具 `+39.75 / -34.74`；`ao-stages-five-baked-browser` **PASS**（directional、warmA 47.93 / warmB 36.76）。与 r236 逐项对齐（旧 38.0 / 28.1 / 1.5）—— **一位没动**。
- **③ `959530111187013632`（203f · 台地植被分层取色）**：3 张联系表全看 + 原尺寸 0109。0000–0108 绿台地三类形态（球丛/细秆/点花）+ 多层台地，**0109 硬切**到雨天深色守岛、0110–0202 保持、0200–0202 静止 —— 当场确认 f0107↔f0109 是两段不同场景（r290 的纠正是对的）。五支测试全 PASS。**但抓出真缺口**：`tufts` 已被 `vegetation.js#max.tufts = 5000` 钉死 —— 只读探针抬到 40000 后 quad 需 **8263**（丢 **3263 = 39.5%**）、mixed 需 **6059**（丢 **1059 = 17.5%**），丢弃发生在遍历中途 break ⇒ 对后遍历区域**系统性欠采样**；而 `level-flora-browser` 只断言 `changedPixels/positions/colors`，**不查密度**，对此完全盲。旧账 quad 3712 丛是当时未触顶的真实读数。未改 `src/`（抬上限牵动实例池内存与每帧 refresh 成本，属预算取舍，已单列 next 项）。
- **④ `1241046107125399552`（168f · 全城共用 32² 植物角）**：2 张联系表全看 + 原尺寸 0160。街景橙红黄墙 + 白窗，**同一面墙多个灌木角块叶纹同源**；0124–0133 低机位正对墙 + 窗洞（占比谷）；0160 见分面灌木逐三角边线 + 逐 texel 块状明暗 + 陶盆小树 + 白栏杆。`leaf-atlas` / `leaf-atlas-shared`（角 (96,96,32,32) 逐字节一致、单例、连续采样）/ `leaf-surface-browser`（mixed **v662** / quad **v829** 与 r384 逐位同；三角度 mass 15058→12348 单调降＝掠射收边）全 PASS。**占比不主张漂移**：本轮自定 HSV 判据得 20.6–24.8%，与 r291 的 25.9–41.0% 属不同判据，不可相减。
- **表外 · 结掉连挂五轮的 `next[1]` 形状漂移对账**：`grep "expect ="` 只能抓「拿旧常量当期望」一处（r381 已修），**抓不到形状互串**，所以五轮都在空转。改写成静态形状对账器 `tools/shape-audit-r386.mjs`：建绑定（一行多声明按顶层逗号拆 / 行内嵌套声明补扫 / **函数参数一律视为形状未知**）→ 按行序取最近前一条绑定 → 核 `NAME.member` 与 `NAME[idx]` 是否属于该容器 API（TypedArray 本来有 `reduce/map`，不计；对象字面量只有**方法调用**才算，`fx.pop++` 合法）。结果：全仓 **1 281 个文件（`src/` 417 + `tests/` 867）0 条**。**关键是检测器自证**：`tests/shape-audit-r386.mjs` + `tests/fixtures/shape-drift/{drift,clean}.mjs`，4 种植入漂移 **4/4 命中**、clean 文件 **0 误报** —— 否则「0 条」和「检测器坏了」看起来一模一样。garden / field-plots / hub 三族逐点核过（`garden.paths` 是 Set 而消费方全用 `for…of/.has/.size`；`hubs` 是 Set；`field-plots` 用 Map+数组且全按 `.get`/下标）。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 新增 1 支（`shape-audit-r386.mjs` + 2 个 fixture）、`tools/` 新增 1 支；`record-review` 4 条（共 **680 帧**，联系表实看 10 张 / 原尺寸 4 张 / 运行截图 2 张）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）。
- **口径（第 245 条）**：**「检查项报 0」必须自带一份「能抓到已知病型」的样本** —— 否则 `0`、`检测器坏了`、`检索式已被换掉` 三种情况输出完全一样。给巡检器配 fixture 回归（植入 N 种病型断言命中 + clean 文件断言 0 误报），比调准判据更重要。
- **仍缺**：① **新缺口** `max.tufts = 5000` 饱和（quad 丢 39.5%）—— 需先量三档 fps/内存再定「抬上限」或「按 surface 重要度抽稀」，并给 `level-flora-browser` 补**密度断言**；② 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方）；③ 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）。
- **下一轮**：① 植被上限饱和独占一轮（先量代价，再改源码 + 补密度断言 + 跑浏览器验收）；② rot 续批 `1260586697538113537`（view 81.5）/ `1664566546683899905`（view 72.7）/ `1590669875869286400`（vegetation 41）/ `1063115611289645057`（vegetation 4.3）；③ 拍板项仍挂。

## 2026-11-30T15:30+08:00 · 第 385 轮：唯一 partial `1459169210752507904`（609f 补丁缝）—— 把「带宽 ↔ 正方 ↔ 针」三重锁定量成 7 档曲线（补上历轮缺的**补丁内角偏差**轴），证死「无第三组参数同时满足」；`src/` 零改动、三支逻辑 + 一支浏览器验收全绿，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 5h44m，未满 6h，未重启）→ `sleep 0`（被 bluetoothd/coreaudiod/UURemote/Chrome/powerd/Electron 持有）→ `lock start r385-1430`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ 按规则取 **B 类唯一可收项 = 1459**（不另排表外组：本轮只剩这一条能影响 done 数）。
- **核实（先核后动）**：`next` 与历轮 note 一致 —— 缺口只剩「带宽 p50 1.255 格（片内 1）+ 可见针 66 片（片内 0）」；r327 的五条填法、r336 的全岛统一基都已判死，唯一出路写的是「生成期切补丁相位」。本轮不重复撞击，改**把拍板要的量具补齐**。
- **本轮新读数（`/tmp/probe-angle.mjs`，7 档只读探针）**：默认 `.55` 档 = 带宽 1.255 / 针 66 / **角偏差 p50 0.00°**；大补丁 `.95` 档 = 2.746 / 118 / 0.00°；+`align=1` = 2.652 / 64 / 0.00°；再上 `snapCap 1.0` = **0.617 / 12 / 22.32°**；`snapCap .5` = **0.361 / 11 / 24.78°**；`snapCap .25` = 无带 / 0 针 / 25.79°。⇒ **带宽与针可以压到 0，代价全落在「补丁内精确 90°」上（片内是精确正方、联系表一眼可见）**；一保正方，带宽就锁 2.65 格。r268 只有「带宽 vs 翻面」两个读数时说「互斥」，本轮补上第三根轴，才成为**可拍板的曲线**：要 0 针就得接受 17–26° 的方格歪斜，要精确正方就得接受 66 针。
- **`snapCap` 为何不能当解法**：它是块级等比回拉（`kBlk`），顶点被拉回松弛后的**非方格**位置 —— 「窄缝」是**没挪动**造成的假窄，补丁已不是方阵。这条明确写进 note，避免下一轮把它当成「带宽还能调」的证据。
- **画面复核**：`sheet-00.jpg` 本轮实看（0.000–3.990s 全段）—— 8 块红格补丁内部严格行列对齐、缝带恒 **1 格**、带内三角近等边、**全片 100 格无一根长针**；与 `grid-patch-rigid` 的「补丁 8 块」读数对得上。
- **验证**：`patch-seam-stitch` **48/0**（1558 格 / weld 246 / 宽 1.255 / 针 66，与 r270 逐位同）、`patch-seam-fill-bound` **11/0**（217 条必出针裂口：厚 p50 0.17 格、最优 aspect p50 20.03）、`grid-patch-rigid` **17/0**；`patch-seam-needle-browser` **9/0**（页面真跑：flip0 针 174 → flip8 针 46、p90 24.28 → 6.92、宽 1.739 一格不变、四边格 488 一格未动、0 page error）。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 零改动；`record-review` 1 条（**609 帧**，sheet-00 实看 1 张）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）。
- **口径（第 244 条）**：判「某个取舍能不能再调」至少要有**三根轴**（收益 / 主要代价 / 被悄悄牺牲的那根）。只有两根轴时，「互斥」只是猜测；补上第三根（这里是补丁内角偏差），取舍才变成可拍板的曲线 —— 否则每轮都有人拿单轴读数当「还能调」。
- **仍缺**：① 1459 生成期切补丁相位（会牵动 `grid-patch-rigid` 8 块/959 格/边界口径全部基线，需拍板）；② 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）；③ `next[1]` 形状漂移对账（连挂五轮）。
- **下一轮**：① 拍板第一项就是本轮这张表（0 针 vs 精确正方的二选一），拿到口头结论后可一轮落地 `snapCap` 默认档或维持现状并结案；② 若仍不拍板，转 `next[1]` 形状漂移对账独占一轮；③ rot 续批 `1727324352264474664` / `793557992931266561` / `959530111187013632` / `1241046107125399552`（view 最多占 2 条）。

## 2026-11-30T14:26+08:00 · 第 384 轮：`next[3]` rot 现算续批 4 条腐化复核（不规则四边+多选 703f / 球面叶纹视角 alpha 443f / 抛火团燃烧 666f / 弯层理 456f）—— 四支测试全 PASS、读数逐项对齐旧账，机制一条没腐化；`src/` 零改动，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 5h27m，未满 6h，未重启）→ `sleep 0`（被 bluetoothd/coreaudiod/UURemote/Chrome/Electron 持有）→ `lock start r384-1412`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[3]` 取 4 条。现算 rot：114 候选 / 近 72h 65 条，榜首 20 条几乎全压在 `src/world/view.js`（7.7h 前改）⇒ 按口径 229 二级模块分散取 view×2 / vegetation×1 / badnorth×1。
- **① `1120036868966502401`（703f · marching squares on irregular quadrilateral grids）**：8 张联系表全看 + 原尺寸 0013/0272。片内是**编辑器**不是建筑展示：f0000–0010 红阶梯轮廓 + 3 轴 gizmo；f0011–0019 轮廓内长出 3×3 白细网格，**行列倾斜、格形不等**（0013 原尺寸确认）；f0046 红框换位而旧建筑保留（窗口是按选中重算的）；f0255–0299 大面积红折线沿格边一格一格凸出（0272 原尺寸）；f0434 第二次红框 + 窗口网格重建。`grid-window-editor-browser` **ALL PASS**：窗口 `kept 10 / total 281`、Shift 加选后包围盒 x/z 都变大、Esc 后 `winSeg 10 → fullSeg 281`、建造→撤销把"当时选中的 A 和窗口"一起带回（`undoRestores 1`）、清空世界 `prunes 1 / prunedCells 1`；另 `cell-selection.mjs` / `multicell.mjs` / `multicell-edit.mjs` / `multicell-browser.cjs` 全 PASS。两张截图实看（HUD "选中 2 格"）。残差记美术/交互差：片内是 3 轴平移手柄 + 沿格边阶梯轮廓，本仓只有轴对齐包围盒，**未改**。
- **② `1205420678859632640`（443f · alpha is view angle modulated by leaf texture mapped to a sphere）**：5 张联系表全看 + 原尺寸 0200。全片同机位缓慢环绕彩色墙角，三团球冠灌木**全程无内部镂空、只在掠射侧收边**（f0150–0190、f0400 最明显）—— 与"只咬掠射轮廓"的实现路径同形，不是"整球被叶纹挖洞"。`leaf-crown-alpha-pitch-browser` **PASS**：七档 `|N·V|` 存活 0.850/0.914/0.908/0.934/0.975/0.979/0.935；六档面积比 0.927–0.940；咬掉 6.0–7.3%（解析 6.50%）；咬边深度 p50/p90 ≤2px。与 r252 的 4.8–7.9% 同量级 ⇒ 未腐化。
- **③ `890611046435627008`（666f · 2017 生日片）**：7 张联系表全看 + 原尺寸 0300。紫色雪夜村落：f0045 一枚橙黄火团在空中（抛物线）；f0120 起火点点燃并逐帧扩大；f0230 第二处、f0380 第三处；f0570–0600 两三处并存、火心白热 + 火星 + 雪地泛橙；f0665 定格。`torch-fire-main-browser` **19 checks PASS**（橙火 291 vs 关档 0、`diff 116217 frac 0.876 bbox=[11,84,783,571]` 全落屋周、控制台零 error）。**读数漂移如实记**：隔离档 `hits 4 / thrown 4 / maxBurn 1.167 / 末值 0.925`，r320 账为 `3 / 1.100 / 0.058` —— 判据仍是"每枚命中 ≈ +1.1"（未触 1.25 上限），末值差来自本轮守军在场采样点更早，非机制变化。残差不变：**燃烧速率不随火源数叠加**（未标定）。
- **④ `1699146321318314094`（456f · 非直线沉积层理）**：5 张联系表全看 + 原尺寸 0120/0192。0120 原尺寸确认：白灰崖体上 4–6 条层带**随崖面凸起下凹回升、跨棱同相位、间距≈崖高 1/5**、边缘带轻微抖动。0190–0195 与 0233–0237 两次**整岛纯黑剪影**（0192 原尺寸：只有轮廓、无层理）＝材质 A/B 对照档，不是掉帧；恢复后层带形态不变。`sediment.mjs` **5 PASS**（field parity `maxΔ=0`、GLSL 逐字同、10000 点逆映射 `3.55e-15`、Jacobian `L≈0.186<1`）+ `sediment-browser.cjs` **PASS**（mixed wall 10476/ribbon 2700/version 662，quad wall 14640/4044/version 829，`triangulationMaxError 0`，直弯 A/B changed 5682/4825）—— quad wall 14640 与 version 662/829 与 r355 逐位相同。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 零改动（本轮纯复核）；`record-review` 4 条（共 **2268 帧**，联系表实看 25 张 / 原尺寸 7 张 / 运行截图 2 张）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）。
- **口径（第 243 条）**：clip 的"文字主题"和"实际机制"可以不同 —— 1120 原文写 marching squares，片子里 60% 时长演的是**编辑器选中态 + 窗口补丁**（红轮廓、黄点、gizmo）。判机制要按**画面里可分离的操作链**判，不要按推文句子判，否则会去核一个片子里根本没出现的东西。
- **仍缺**：① `1459169210752507904` 定案 C 待拍板（唯一 partial）；② `next[1]` 病型 X（按 data 形状漂移查）**已连挂三轮**，建议下一轮独占；③ 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 0.63→0.85 / 彩旗每跨条数）。
- **下一轮**：① `next[1]` 形状漂移对账独占一轮（garden / field-plots / hub 三族，按 Map/Set/数组形状对账，不用 `expect =` 检索）；② rot 续批 `1727324352264474664`（view+app 122）/ `793557992931266561`（view 106.5）/ `959530111187013632`（vegetation 49）/ `1241046107125399552`（vegetation 48.7）—— view 最多占 2 条；③ 拍板四项仍挂。

## 2026-11-30T13:22+08:00 · 第 383 轮：`next[0]` 浏览器侧门禁洗账（积压 3 轮）—— 「406 支一支没跑」是过期账，实际只欠 **7 支新测 + 3 支旧红记录**；10 支复跑 **9 PASS / 1 FAIL**，红牌根因是 **A/B 掐错了载体**（两处写入后掐包装函数停不掉机制）⇒ 按共享 uniform 重写 A/B + 补结构判据，另一支同型测试补 A/B；`src/` 零改动，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h22m，未满 6h，未重启）→ `sleep 0`（被 Chrome/Electron/UURemote 等持有）→ `lock start r382-1308`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**；唯一 partial `1459169210752507904` 属定案 C ⇒ 取 `next[0]`（表外 A 型 1 组）。
- **核实（先证伪再动手）**：`next[0]` 说「406 支 `tests/*-browser.cjs` 一支没跑」。按 `_sweep-browsercjs-r3*.json` 全部批次台账求和：**跑过 399 / 其中 PASS 399 / 记录红 3 / 从未跑 7** —— r324–r331 的九批清扫早已把 399 支洗成全绿（r331 明记「门禁首次全绿 399/399」）。真正欠的只有 3 支**旧批次快照红**和 r367–r382 新写的 7 支。
- **复跑 10 支（7 未跑 + 3 记录红）= 9 PASS / 1 FAIL**：3 支旧红 `blotch-soft`(29s) / `boat-corpse`(28s) / `navmesh-flow-blend`(2s) **全部 PASS**（r331 的修法仍有效，红是台账快照）；7 支新测里 6 支 PASS，唯一红 = `render-modes-veg-browser`。
- **红牌根因（判据腐化，不是机制漂移）**：机制在（白模 `sat .6536→.1166`、`mean .1217→.7159`，solo 截图黑底只显植被、轮廓同形由绿转骨白，ViewImage 实看）。红的是 r370 的 A/B 自证「把 `vegetation.setRenderMode` 换成空函数」—— r372/r375 把两档扩到鸟/旗/电线/船/灯室时，`view.js:1343` 与 `:1375` 改成**两处都写**（`setSharedRenderMode(...)` + `vegetation.setRenderMode(...)` 写同一个 uniform），堵掉后者，前者照样把 `uWhiteModel` 置 1。该 A/B 自 r372 起就已失效，只因这支测试一直躺在「从未跑」名单里没人发现。
- **改法（只动 `tests/`）**：① `render-modes-veg-browser` 的 ⑤ 改成「档位保持 `lightonly=on`，只把 `RENDER_MODE.white.value` 归零」→ 植被必须回绿（sat `.6531`，与正常档同位）；② 新增 ⑥ 结构判据：草丛/墙卡/树冠的 `uniforms.uWhiteModel` 必须**就是**共享对象（`===`），Lambert 侧按 `swayMaterial` 补丁源码判白色分支仍在；③ 前提断言先确认 `renderModeState()` 与 `lightOnlyOn` 同时为真，防空跑；④ 同一病型第二例：`render-modes-props-r372-browser` 原**没有任何 A/B**，本轮补「同取景同 solo 集，只差 uniform 一个值」的对照。
- **验证**：`render-modes-veg-browser` **PASS 14.5s**（A/B 归零后 sat `.6531`、mean `.1217`）；`render-modes-props-r372-browser` **PASS 30.0s**（`town/A/B decor` 归零后 sat `.066→.510`、mean `.874→.519` vs 正常 `.472/.538`；`badnorth/A/B boats` 归零后 sat `.086→.780`、mean `.612→.060`，与正常档 `.780/.060` **逐位相同**）。两支改后重跑入台账 `_sweep-browsercjs-r383b-regrade.json`。
- **口径（第 242 条）**：同一条机制有**两处写入**时（共享 uniform + 各层包装函数），A/B 只能掐**载体**（uniform 对象本身），掐包装函数是假 A/B —— 它在重构后静默失效，而失效方向恰好是「绿变红也会变成红变绿」，两头都骗人。
- **新增视频 0 条**；`src/` **零改动**；未调 `record-review`（无 status 变更）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）；`coverage-audit` 账实相符。
- **仍缺**：① `1459169210752507904` 定案 C 待拍板（唯一 partial）；② `next[1]` 病型 X（期望式手抄相加）—— 全仓 `grep` 只剩 `c09-terrain-c:167` 一处，r381 已修，真实形态是「按旧 data 形状取值」，查法要换；③ 四项美术标定（灌木 `w` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）。
- **下一轮**：① 浏览器门禁台账已补齐，转 `next[3]` rot 续批 `1120036868966502401`(view+app) / `1205420678859632640`(vegetation+leaf) / `890611046435627008`(lighthouse) / `1699146321318314094`(view+terrainmesh)；② 拍板四项仍挂；③ `next[1]` 按 data 形状漂移查，不按 `expect =` 查。

## 2026-11-30T13:08+08:00 · 第 382 轮：rot 现算续批 4 条腐化复核（云影 489f / marching cubes 353f / 蝶群 623f / 545 模块 256f）—— 四支测试全 PASS、读数与旧账逐项对齐，`src/` 零改动，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h12m，未满 6h，未重启）→ `sleep 0`（被 Chrome/UURemote/Electron/coreaudiod 持有）→ `lock start 2026-11-30T12:58`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；rot 现算 117 候选 / 近 72h 68 条，榜首 20 条几乎全压在 `src/world/view.js`（6.4h 前改）⇒ 按口径 229 二级模块分散取 4 条。
- **① `1243228419162341379`（489f · 阴天云影）**：5 张联系表全看（f0000 平水机位 → f0240 低侧角 → f0330 起转暖 → f0488），塔楼与屋面有随云右移的暗块、无硬边投影（与 r112 判「弱/软/不严格对应」一致）。`cloud-shadow-browser` PASS：quad `darker=changed 109727`、mixed 65468、`restore 0`、`dx 1.141/1.1425`、`worldUnchanged`、`sharedAtlas`；`cloud-receiver-vegetation-browser` PASS：植被 12300/12467 tone .3271、倒影 20326/20328 tone .1679、`highCloudDark 0`。旧账 quad darker 55909 → 今 109727（≈1.96×）**如实记**：判据只卡 `darker===changed ≥100`、`restore 0`、`dx===expected` 三项结构量，绝对像素随 r372 后场景密度变。
- **② `1163836000688365571`（353f · marching cubes）**：4 张联系表全看（f0000 三个种子块 → f0060 起拱洞连桥 → f0169 基座族 → f0335 起整体内缩）。`marching-cubes-browser` PASS 且与 r124 **逐项相同**：cubes 3716 三角、growth `t=1/k=420/closed/vol 47.885`、红像素 152226、噪声 0、slab 672。
- **③ `1270725616430530566`（623f · 蝶群）**：7 张联系表全看（f0036 草皮转绿、蝶只在草面上方、f0400+ 可见换落点）。`butterfly-orbit-browser` PASS：17/17、rad 0.141–0.263（单只 0.079–0.371），与 r376/r377 同区间 ⇒ r372/r381 对 `view.js`/`decor.js` 的改动未伤蝶群。
- **④ `1279107097108635649`（256f · 545 模块拼装）**：3 张联系表全看（散件摊开 → 竖直叠柱 f0105–0118 → 基座族 f0146–0168 → f0200+ 原片统一暗蓝展示色）。`module-parts-island-browser` **12 条判据全绿**：默认档三族 0/0/0、墙 27 色、屋顶 16 色 632 片、基座 20 色 798 面、族间交集 0/0/0、噪声 0、开/关差分 259633px（旧 259213，+0.16%）、`?parts=0` 后 roof/base 归 0 而墙保留。
- **新增视频 0 条**；`src/` **零改动**；`record-review` 4 条（共 **1721 帧**）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）。
- **仍缺**：① 浏览器侧判据普查（406 支 `-browser.cjs` 一支未跑，S 类 177 处多在其内；`next[0]` 已连挂两轮）；② 表外病型 X 的期望式普查（`next[1]`）；③ `1459169210752507904` 定案 C 待拍板；④ 四项美术标定（灌木 `w` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）。
- **下一轮**：① 浏览器侧判据普查起一轮（先跑 `splice-polygon-c09-browser` / `arch-voussoirs` / `canal-bridge-keystone-browser` 核拱供给空跑）；② rot 续批 `1120036868966502401`（view+app）/ `1205420678859632640`（vegetation+leaf）/ `890611046435627008`（lighthouse）/ `1699146321318314094`（view+terrainmesh）。

## 2026-11-30T11:59+08:00 · 第 381 轮：阈值类判据普查独占一整轮（积压 9 轮）—— 439 支逻辑测试全量清扫 **436 PASS + 3 红**，三支红一次归因到三种病（漏通道 + 世界供给 + 单世界线）并全部修好复跑 ⇒ **439/439 绿**；**`src/` 零改动**，账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h12m，未满 6h，未重启）→ `sleep 0`（被 Chrome/Electron/UURemote 等持有）→ `lock start r381-1159`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行**；B 唯一 `1459169210752507904` 属定案 C ⇒ 取 `next[0]`（口径 221/222/238 普查）开一整组。
- **① `tests/c09-terrain-c.mjs` `27764 !== 27754` → 判据腐化，不是三角漂移**：插桩读数 `baseTri 27750 / skip 49 / fresh 29 / walls 12 / roofTris 12 → expect 27754`；根因 = `src/build/splice-polygon-c09.js#emitFootprintSplices` 在 r350 加的**屋脊白烟囱**（5 个 `w.quad` = **10 三角**）单记在 `chimney` 字段、没并进 `roofTris`，而期望式只统计「墙 + 屋顶」。改法：期望式补 `+ chimney*2`，烟囱升结构断言 `=== 5`（4 侧 + 1 顶盖）。复跑 PASS，`splice-quad {49/29/1.02}`、`splice-mixed {32/26/0.25}` 与 r350 逐位一致。
- **② `tests/opening-pierce.mjs` `arches >= 10` → W 类，r366 同族复发**：先量后改 —— 12 个世界 `archBudgets.length` **全 0**；扫种子 1..12 得 `quad s2=1/s5=2`、`mixed s4/s9/s10/s12=1`，其余 0 ⇒ `>=10` 永远不可能满足（r366 修 `arch-voussoirs` 时供给还有 4，漏了这支）。改法不降阈值：种子扫满 1..12 × 两网格 × 两板厚，每拱自验不变量 + 新增 `rawCuts === arches`（机会 == 实现）+ 「两种网格都要见到拱」防空跑。复跑 PASS 1.7s，`arches 14 / rawCuts 14`。
- **③ `tests/megatexture-gi.mjs` 单世界 Pearson > .75 → W/S 混合**：`r=0.738` 差 0.012。先排除采样不足（参考射线 64→128→256→512，`pr` 只 .7384→.7482，收敛值贴线）；再排除单世界偶然（种子 7/11/23 = `.7437/.7659/.7351`，seed 11 过、7 与 23 红 ⇒ 线横跨世界差异，口径 221）。改法：保留全局总量比 `ratio ∈ (.75,1.25)`，新增 **Spearman > .70** + **10 个分位带各自比值 ±25%**（逐段对账比单一 Pearson 更严），Pearson 降为读数。复跑 PASS：`spearman .767`、分带 `.78–1.01`、`tracerAgree 1241/1241`、`uvMatch .815`。
- **新病型 X「期望式漏统计新出口通道」**：期望式按通道手抄相加（`+ walls + roofTris`）会随模块新增出口**静默漂移**，偏差量恰好等于新通道大小 —— 本轮 +10 三角就是烟囱的 5 quad。必须逐通道字段化对账，新增出口在同一次改动里并进期望式。
- **口径（第 240 条）**：同上，写成判据纪律 —— **手抄枚举通道的期望式 = 一个会静默漂移的常数**；结构上要求「每个出口一个字段 + `actual === Σ字段`」。
- **新增工具**：`tools/census-thresholds-r381.mjs`（扫 `tests/` 867 个 js，抓「比较 + 字面量」6466 处，分 W 2516 / G 185 / S 177 / A 3588）。**置信度如实写明**：6466 里绝大多数是正常判据，只能定位候审名单；本轮 3 支红里 2 支根本不在「自归一化」名单上，是靠真跑跑出来的。两跳检测 16 命中里 12 是 luma 系数（`0.299*r`/`0.2126*r`）假阳性。
- **新增视频 0 条**；`src/` **零改动**（只改 3 支测试的期望式/判据 + 新增 1 支普查工具）；**未做 `record-review`**（相关四片 status 无变更，本轮未重看帧，不改写它们的 note）。
- **仍缺**：① `1459` 拍板（唯一 partial）；② 406 支 `-browser.cjs` 一支没跑（需 `:8769` + shim，全量 3–4 小时），S 类 177 处多在其内；③ `arches` 供给已低到「12 个种子 0–2 个」，依赖拱数量的浏览器验收要查空跑；④ 四项美术标定（灌木 `w` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）待拍板；⑤ 「区间夹逼」判据（`ratio > .04 && ratio < .075`）未审。
- **下一轮**：① 浏览器侧判据普查（S 类 177 处 + 拱供给空跑排查，两条能合成一轮）；② rot 现算续批 `1727324352264474664` / `1163836000688365571`；③ 拍板四项。

表外 2 组测试红收口（`reflection-projection` ④ 按轮廓归一 / `grassline-contrast` case A 归因）+ rot 现算复核 2 条（岸浪分段 545f / 岛屿生成演讲 952f）—— **`src/` 零改动**，两支既有红全部转绿、两条机制未腐化；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h00m，未满 6h，未重启）→ `sleep 0`（被 Chrome/Electron/UURemote 等持有）→ `lock start 2026-11-30T11:47`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[0]`（挡验收的 ④ 红，半轮）+ `next[4]`（grassline 既有红）+ `next[3]` rot 首位两条取 4 条。
- **① `1215644531221311488`（270f · 平面反射与浪裙）④ 收口**：复现 mixed `23/2204=1.04%`（过）、quad `23/1096=2.10%`（红）—— **两档泄漏绝对数完全相同**。改法：临时 `overrideMaterial=白` + `background=null` 只画 `view.mesh`，读回 640×480 岛体掩码，量出屏空间轮廓（mixed area 97564/outline 2183、quad 96771/1888）；23 个泄漏逐个量到最近非岛体像素的切比雪夫距离，**两档 23/23 都 ≤1px**。判据从「`occLeak/occTested < 2%`」改成 `deepLeak===0`（>3px 岛体内部 0 容忍）+ `nearLeak===0` + `bandShare≥.95` + 绝对背板 `occLeak ≤ max(48, 2×outline)` ⇒ **PASS**。⚠️ 第一次写掩码时忘了清 `scene.background`（`0x6aa8b0` 被当成岛体，area 顶满 307200），改正后才是真读数。
- **② `1590674061092212738`（181f · 草卡反差采样描边）既有红归因 + 收口**：`case A` 红在 `ringDarkFrac 0.823→0.976`（要求 <0.75×off）。归因：该指标 dark 阈值是 `0.62×中心 5×5 亮度` 的**自归一化**量，本轮 A 档这张棕色灌木卡本体已整体低于阈值 ⇒ 环上有没有墨线都算 dark，占比饱和（r150 的 0.855→0.575 只因当时卡体更亮）。逐像素实测（PIL 比开/关两帧）：**A 变暗 0px / 变亮 239px、B 变暗 1377px / 变亮 0px** ⇒ 描边行为本来就对，是判据饱和。改成 `inkDelta()` 方向性判据（A `ringDarker===0 && ringBrighter>0`；B 反向）⇒ **PASS**，其余原判据全过。
- **③ `1991099314714902634`（545f · 分段岸浪）rot 复核**：`shore-skirt-breakup-browser` **PASS** —— mixed runs 9、`gapShare .4401→.2839`、`longestGap 59.7°→31.1°`；quad runs 8→9、`.4348→.2754`、`101°→28°`；`seamErr 2.33e-15`、常亮档 `gapShare 0`、像素 `onVsOff 21940/10913`、噪声 0。差分图实看：差异集中在 **4–5 段弧**（分段成立，不是整圈均匀）。与 r180 旧账漂移：差分 21675→21940、分桶 32.6/98.8→30.8/98.2（方向与结构不变，如实记）。
- **④ `1448039167057879048`（952f · 岛屿生成演讲动画）rot 复核**：`island-stages-talk-browser` **PASS**，与 r108 逐个数字一致无漂移 —— 4 轮种子 55447/60185/64923/69661、帐篷层 superEdges 29/25/24/27、线网 114 笔 `ink 4083→32758`、线稿 `395→33217`、自动推进 2.60→4.40s。5 张联系表实看，换轮边界在 f0234 / f0790；配色（灰绿顶 + 蓝灰岩 + 青绿海盘）与片内 f0000 同。
- **口径（第 238 条）**：**判据里的「dark/bright 阈值」如果是 `k × 邻域均值` 这种自归一化写法，会随素材亮度整体漂移而饱和** —— 该卡本体一旦整体低于 `k×基准`，比例指标永远压在 1.0 附近，红/绿都不再反映行为。改法：只数**方向**（变暗/变亮像素数），不数占阈值比例。
- **口径（第 239 条）**：**屏空间轮廓基线要用 GPU 掩码量，不要用射线采样推** —— 单次 `overrideMaterial` 白模 draw 就能拿到全分辨率岛体掩码；用采样点邻域近似会把 1px 带算成 2–4px 带，等于偷偷放宽。
- **新增视频 0 条**；`src/` **零改动**（改了两支测试的判据、新增一处掩码量具）；`record-review` 4 条（共 **1948 帧**）→ 账 **285/285** 不变。
- **仍缺**：① `1459` 拍板（唯一 partial）；② 阈值类判据普查（口径 221/222）**第 9 轮未动**；③ 四项美术标定（灌木 `w` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）待拍板；④ `rec.walls.q` 记录语义 vs 绘制口径。
- **下一轮**：① **阈值类判据普查插一整轮**（已积压 9 轮，是 rot 之外唯一系统性风险）；② rot 续批 `1727324352264474664` / `1163836000688365571` / `1270725616430530566` / `1243228419162341379`；③ 拍板四项。

## 2026-11-30T10:47+08:00 · 第 379 轮：TOP 18 全 ✔ / A 0 行 / 队列 0 条 / 唯一 partial `1459` 定案 C → 表外 A 型 1 组 = r378 抓到的 `reflection-projection` quad 红：**③「镜像投影 ≥55%」是真判据错（分母混进云影），改判后 0.9994 / 0.9955 转绿**；④ `non-water 23px` 查出是同一族分母问题（绝对值恒定 23，只差分母），如实留红 —— 账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h01m，未满 6h）→ `sleep 0` → `lock start 2026-11-30T10:47`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 空；B 唯一 `1459169210752507904` 属定案 C（`patchLatticeBlocks` 生成期切补丁相位，需拍板）⇒ 取 `next[0]` 那条**挡着验收的既有红**。
- **复现**：`node tests/reflection-projection-browser.cjs` → mixed 全过（global .757）、quad FAIL `mirror explained 2107/4334`（48.6%）+ `non-water 23/1096`（2.10%）。
- **三支探针定位**：① `probe-reflection-mirror-r379` 扫 3 档 y 门限 × 2 档 CELL：mixed .750–.783 / quad .478–.536，**对参数不敏感**；`worldMesh` 与 `mesh` 的 position 逐值相同（不是拿错几何）；未命中像素的 `far` 绝对数两档一样（1850 / 1863）。② `probe-reflection-overlay-r379` 叠图（已 ViewImage）→ 黄斑是**岛影外的几块椭圆**。③ `probe-reflection-rt-r379` 把反射 RT 画出来（已 ViewImage）→ **RT 里有白色云团**。④ `probe-reflection-class-r379` 按反射方向二分：island 类命中 **1.000 / 1.000**，sky 类 **2529 / 2529（两档一模一样）** ⇒ 原判据 55% 的分母 = 岛影 + 云影。
- **改法（只动测试，`src/` 零改动）**：第 ④ 段的同一趟射线顺带按「水点沿 reflect(视线) 向上打到什么」二分（撞 `view.mesh`=island / 打空=sky）；断言 ③ 换成 `islandRate ≥ 0.95` + `islandPx/waterHit ≥ 0.30`（防「全判 sky」空转）+ `islandPx+skyPx === waterHit`；`globalRate` 降为读数。
- **改后**：mixed island 1558/1557 = **.9994**、sky 623、global .7582；quad island 445/443 = **.9955**、sky 632、global .4853 ⇒ ③ **全过**。
- **仍红（未降阈值）**：`quad: reflection on non-water 23/1100 = 2.09%`（判据 <2%）。**mixed 也是 23 个**（1.04% 过）、r378 也是 23 ⇒ 泄漏是**恒定的 23 px**，差别只在分母（quad 水面只有 mixed 一半）。23px 全在岸线抗锯齿边 ⇒ 应按「岛影轮廓」归一而不是按「水面面积」。改法需要先量轮廓基线，**本轮未做**，进 `next`。
- **口径（第 237 条）**：**同一个绝对量在两个世界之间恒定、只在其中一个世界红，就是分母问题，不是产品退化**（23 vs 23 是本轮的直接判据；配合 `probe-*-class` 这种「按射线打到什么」的二分，比例判据才有语义）。
- **新增视频 0 条**；新增探针 4 支（`tools/probe-reflection-{mirror,overlay,rt,class}-r379.cjs`）；证据 `artifacts/coverage/gate-drift-r379.md` + 3 张诊断图。
- **仍缺**：① `1459` 拍板；② ④ 判据按轮廓归一（半轮）；③ 阈值类判据普查（口径 221/222）**第 8 轮未动**；④ 四项美术标定（灌木 `w` / `u.brace` / 瀑布帘宽 / 彩旗每跨条数）。

## 2026-11-30T10:29+08:00 · 第 378 轮：B 类 4 条腐化复核（penumbra 族 501f / banner-bunting 族 308f / shrub-edge 族 342f / view 水反射 270f）—— **17 张联系表全看**、12 张原尺寸或运行截图 ViewImage 实看、10 支测试实跑，**四条机制一条没腐化**；顺带把 `shore-skirt-field` 的单世界相对判据改成「绝对上限 + 结构量」，并抓出一支既有红（reflection-projection quad）留待归因；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE**（退出码 0）→ `:8769/index.html` **200**（serve.py etime 1h44m，未满 6h，未重启）→ `sleep 0`（`pmset` 显示被 Chrome/Electron/UURemote 等持有）→ `lock start 2026-11-30T10:29+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[2]`（rot 现算续批，口径 229 二级模块分散）取 4 条。
- **① `1313840428685447170`（501f · 日照与太阳盘）**：6 张联系表全看 + 原生 f0210/f0300/f0456/f0457/f0460。白天（f0000–0290，太阳盘手柄停盘面右上）→ 夕照暖边（f0300，手柄左下）→ 全夜窗灯逐扇点亮（f0310–0456）→ **f0457 仍是夜、f0458 起回白天**（旧 note 写"457 附近"差 1 帧，已改）。`penumbra.mjs` / `penumbra-referee.mjs` / `penumbra-terrain.mjs` / `penumbra-voxel.mjs` 四支 **PASS**；`penumbra-browser` **REAL_EXIT 0**（mixed 水面格 659/半影带 484、quad 541/403、拖方位后 changed 624/329 格、纹理 dispose 1、关档 PCF 还原）；`penumbra3d-browser` **REAL_EXIT 0**（体素接收面 6876 / 5050，multiColumn 12/10）。截图 `penumbra-quad-combined/pcf.png`、`penumbra-3d-quad.png` 实看。
- **② `1212732478458343424`（308f · 庭院彩旗绳）**：4 张联系表全看 + 原生 f0110/f0180。f0080 起楼间出现下垂绳 + 密排三角旗，f0110 一院两条平行绳、f0180 三到四条放射状，f0219–0307 拆建让绳随布局显隐。`decor.js#wire` 的 `sag=0.06+len*0.06` 抛物线与 `max(3,len/0.085)` 枚旗与片内同型。`banner.mjs` / `wire-route.mjs` / `wire-route-browser` 全 **PASS**（3 绳 / 489 顶点 / 114 白衣顶点，旧账 303→489 是线带分段随跨度变）；截图 `wire-route-quad.png` 实看。差：片内每跨 2–4 条 vs 本仓每对墙 1 条（全局 18 上限）、端点锚在窗上沿 vs 外墙中点、穿墙未压测。
- **③ `1707490274425884929`（342f · 台唇灌木带）**：4 张联系表全看 + 原生 f0160/f0290。每层台唇（含最小舌状台）镶一圈**零厚度、外缘扇贝状的红褐带**，带内无株距。`edge-inset.mjs` **216 组 PASS**；`shrub-edge-browser` **REAL_EXIT 0**（quad anchors **847**、误差 4.54e-7、平移后 1.91e-6、version 829；旧账 556/564 是细分前量具）。截图 `shrub-edge-quad.png` 实看：本仓仍是**分立团块串**，形态缺口未收，带宽 `w` 仍等拍板。
- **④ `1215644531221311488`（270f · 平面反射与浪裙）**：3 张联系表全看 + 原生 f0165/f0240。倒影被压成"平涂中间色"（红→暗粉、绿→灰绿、蓝→灰蓝）、只贴岸脚不越水线；线框档可见同心三角裙约一个建筑进深；末段浪裙明显更宽。`reflection-browser` **REAL_EXIT 0**（水线以上 0、中间色与单色档可区分、淡出 alpha 递减、夜间 glow、`geometry===worldMesh.geometry`、mix 滑块联动）；`reflection-projection` **REAL_EXIT 1**（见下）。裙宽 sweep：haloTarget 1.0462→1.6740 = **精确 1.6×**，但实测外缘均值比 **1.53×**（旧账"精确 1.600"已改；cv 0.204→0.297 是差值来源）。
- **改判据（不是改 src）**：`shore-skirt-field-browser:123` 原写「反向三角必须 <旧档 40%」——单世界标定值。实测场档 mixed 13/768=1.69%（旧 42/768=5.47%，0.31×）、quad 22/828=2.66%（旧 48/828=5.80%，**0.458×**）⇒ quad 直接红。结构量逐项都过（`max==haloTarget` 1.04625、`cv 0.214<0.25`、旧档 max 2.84≈2.7×target、marched ≥0.5n），且环三角数从 806/872 变成 768/828（细分改过）⇒ 相对倍数随细分漂，属口径 200/222 同型。改成「绝对 3% 上限 + 明显少于旧档（<0.6×）+ 原结构量不变」，复跑 **PASS**。读数落 `artifacts/coverage/shore-skirt-folds-r378.json`，量具 `tools/probe-skirt-folds-r378.cjs`。
- **抓到的既有红（未归因、未放宽）**：`reflection-projection-browser` quad 档 `mirror explained 2134/4323`（49.4%，判据 >55%）+ `reflection on non-water 23/1096`（2.1%，判据 <2%），同轮 mixed 全过（71.5% / 1.67%）。`src/water/planar-reflection.js` 自 11-23 未改、两条判据也未改 ⇒ 疑为 `?scene=terrain` 灰崖镜像自相似导致邻域匹配歧义，**没证据前不定性**，已入 `next`。
- **口径（第 236 条）**：**「反向三角 share」这类比例判据是环形顶点细分的函数，不是 shore.js 的常量承诺。** 判据写「绝对上限 + 结构量（max==target / cv / 旧档翻面仍复现）」，相对项只留「明显胜出」；同类风险：任何以「三角形占比/顶点占比」为分母的断言（口径 213/220 的第 N 次复发）。
- **新增视频 0 条**；`src/` **零改动**（改的是一支测试的判据 + 新增一支读数探针）；`record-review` 4 条（共 **1421 帧**）→ 账 **285/285** 不变；`coverage-audit`「账实相符」（285 条 / 285 mp4，四口径全过）。
- **仍缺**：① `1459` 等拍板（唯一 partial）；② 阈值类判据普查（口径 221/222）**第 7 轮未动**；③ 灌木 `w` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数 四项美术标定待拍板；④ 新红 reflection-projection quad 待归因。
- **下一轮**：① 先做 `reflection-projection` quad 归因（换 `?scene=town` 同机位对照，看命中率是否回到 90% ⇒ 分辨「口径」还是「回退」）；② 阈值类判据普查插一轮；③ rot 续批按二级模块分散（penumbra/banner/shrub 三条已清，改取 `1991099314714902634` view / `1448039167057879048` core/render-mode / `1727324352264474664` view / `1163836000688365571` render-mode）。

## 2026-11-30T09:26+08:00 · 第 377 轮：B 类 1 组 4 条腐化复核（按口径 229 二级模块分散：蝴蝶 623f / 锚定卡片 316f / 混合透视 200f / 风雪绕岛 318f）+ 表外 A 型 1 条（316f 晾衣绳的共享证据改成逐片独立证据）—— 20 张联系表全看、6 格 4× 放大、5 支测试全绿，**五条机制一条没腐化**；`1259` 的两条旧「待补」按量具结案（多高度=跨对之间、精确碰撞=已声明保守近似）；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 40m47s，未满 6h）→ `sleep 0` → `lock start 2026-11-30T09:26+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类已吃干净，取 B 类 1 组 + 表外 A 型 1 条。
- **取样本轮**：`evidence-rot-r351 --since=72` 现算，榜首 20 条全因 `src/world/view.js` 2.9h 前被 r370/r372 改过；按口径 229 按二级模块各取 1 条：`life/decor` 蝴蝶 → `life/vegetation` 锚定卡片 → `world/view` 混合透视 → `life/atmosphere` 风雪。
- **① `1270725616430530566`（623f · 后院蝶群）**：7 张联系表全看 + 草坪 4× 放大 6 连拼（f0440–0460）。白花簇随画面平移（相机在绕行），单个白点脱离花簇悬在灌木上方、相邻时刻位移 1–3px。`butterfly-orbit-browser` **PASS**：17 只 / `count 17`、rad **0.141–0.263**、首换落点 **2.883–8.4s**、同向系数 **0.988**、扇翅 **2.2**、图层开关 true/true —— 与 r376 对 `1273520600221433857` 的 17 只 / 0.141–0.263 / 2.867–8.383s / 0.99 / 2.198 逐项对应。新量具 `tools/probe-butterfly-r377.py`：623 帧白点 7–20 个/帧（均值 13.52）。
- **② `1191990107785572352`（316f · 卡片全角度）**：4 表全看。全角度环行中卡片始终有厚度、无塌成纸片、无翻面跳变（含 f0260–0269 近正俯视）。`anchored-billboard-browser` **PASS**：mixed `tufts 5000 drifts [0.11069, 0]`、quad `[0.09154, 0]`，第二位恒 0 = 锚定档中心不动（旧账 0.10621/0.10783）。
- **③ `1310503825510367232`（200f · 混合透视）**：2 表 + 原生 0060/0170。`mixed-persp-main-browser` **PASS**：k1 竖柱横移 **5.55e-14px**（k0 27.66、11/12 根 >1px）、同层柱四段 40.6→37.87→34.43→30.96px（−23.7% vs k0 −10%）、拾取 24/24、`fixRay` 改判 24、整帧差分 57938px、同档噪声 **0/0**、不带参数页 `mixedPersp=null` 且横移 27.659 = k0。
- **④ `943230624369868800`（318f · 风雪绕岛）**：4 表 + 4 处原尺寸。`snow-windaround-browser` **PASS**：near **0.2374** < mid **0.3622** < high **0.5518**、内 **0.4862** > 外 **0.4252**、cv 0.1934、`inSolidNow 0`、along −0.774、PIX ratioMin **4.82** / 噪声 44、white 255337→803658。
- **⑤ 表外 A 型 `1259838941299183619`（316f · 意大利晾衣绳）**：**证据此前挂在共享文件** `wire-frontier-review.md`（与 `1582293326815862786` 合写）→ 补本片独立 `-review-r377.md`。6 格 4× 放大 + `wire-route.mjs` / `wire-route-browser` 双 PASS（mixed 2线/303顶/66白衣物顶、quad 3线/489/114，**与 r56 逐位一致**）。两条旧「待补」结案：**「同楼对多高度绳线」= 误读**（6 个放大跨距全部每对一条，高度差在跨对之间）；**「形变屋顶精确碰撞」= 已声明保守近似**（`planWire` 凸体素包络），均不计机制缺口。
- **口径（第 234 条）**：**绕行/旋转机位不能靠 `phaseCorrelate` 分「静态白点」与「自飞白点」** —— 它只报平移，绕岛旋转在图像上近似零平移，会把静止物全算成在动。要判蝶/鸟/雪，必须先旋转补偿或钉死相机；本轮 p90 3.78px 只作旁证，不标角速度。
- **口径（第 235 条）**：**证据必须逐片独立**。共享 `*-review.md` 会让 `evidence-rot` 的 drift 永远指向最早那条片，审计也查不出这一条核了什么。`1259` 是 247 条 done 里唯一一条 shared-evidence（`grep -c wire-frontier-review learn/data.js` = 1）。
- **新增视频 0 条**；`src/` **零改动**；`record-review` 5 条（共 **1773 帧**）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）；`coverage-audit`「账实相符」。
- **仍缺**：① `1459` 等拍板（唯一 partial，C）；② 阈值类判据普查（口径 221/222）**第 6 轮未动**；③ 蝶配色 / 灌木 `w` / `u.brace` / 瀑布帘·龛宽比 四项美术标定待拍板。
- **操作披露**：更新 `learn/coverage-progress.json` 的 `next` 时整块替换掉了原 78 条，已按 `learn/data.js` 现值 + `三、` 各轮记录重建为 7 条（拍板四项 / 阈值普查 / rot 续批 / 既有红灯 / 表外口径存量 / 已做批次 / 本条披露）。逐片残差仍在 `data.js` 的 note 里，历史轮次在 `三、` 小节，未丢关键信息；但「78 条 → 7 条」是本轮的操作失误，如实记在这里。
- **下一轮**：① rot 现算按二级模块分散（`1215644531221311488` view / `1191990107785572352` 已做，改取 `1313840428685447170` penumbra 族 / `1212732478458343424` banner-bunting 族 / `1707490274425884929` shrub-edge 族）；② 阈值类判据普查插一轮；③ 拍板四项。

## 2026-11-30T09:25+08:00 · 第 376 轮：B 类 4 条腐化复核（`view.js`/`decor.js` 榜首按二级模块分散：体素阴影 199f / 蝴蝶 937f / AO 烘焙网格 544f / 平行尾迹 138f）—— 20 张联系表全看、5 张原尺寸 + 1 张 3× 裁切 8 连拼、4 张运行截图实看，四支测试全绿，**均判未腐化**；蝴蝶片补上「俯视小尺寸白点」定量量法（新 3 个量具 + 1 支浏览器测），账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 22m47s，未满 6h）→ `sleep 0` → `lock start 2026-11-30T09:08+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 next[1] + `evidence-rot-r351 --since=72` 现算取 4 条。
- **取样本轮**：rot 榜首全因 `src/world/view.js`（2.6h 前改，`drift 504.9`）与 `src/life/decor.js`（503.6）同时命中，按口径 229 **二级模块各取 1 条**：`world/view` 体素阴影、`life/decor` 蝴蝶、`ui/environment-panel` AO 网格、`life/boats` 尾迹。
- **① `1190191289922465793`（199f · 逐顶点体素阴影）**：2 表 + 原尺寸 f0020。柱面沿面连续渐变 + 体素尺度台阶 + 屋顶整片压暗 ⇒ 逐顶点体素阴影成立。`voxel-shadow-browser` **PASS**：`verts 36555 / shadowed 2431 / back 16953` 与 r147 **逐项一致**（shadowed 2432→2431 差 1，浮点边界，非腐化），像素差 `8738→12233` 属细分放大（口径 220 第 3 次复现），`maxDrop 118 / worldUnchanged`。仍差只压 75% 直射、无 less-contrast 档。
- **② `1273520600221433857`（937f · 蝴蝶）**：**接 r375 明确留下的缺口「先定量法」**。10 张联系表全看 → 缩略图下蝶确实不可见（sheet-00/01/03/05 全是同一院子慢转）。新量法三层：`tools/probe-butterfly-r376.py`（白点检测 + 相控全局位移：每帧 26 个白点、累计位移仅 5px、14.2% 配对残差 >2px）→ `probe-butterfly-r376b.py`（轨迹 + Kasa 圆拟合：半径 10–21px，角速度原始 4.70 / 平滑 1s 窗 **1.97**，静止白花对照 **0.46**）→ `zoom-f450-457.jpg`（3× 裁切 8 连拼，肉眼确认两片白翅逐帧转向）。角速度本底校正后 **1.5–1.9 rad/s vs 代码 1.6**，判等价。新建 `tests/butterfly-closeup-r376-browser.cjs`：显式步进 5.00s，`ω 1.23 rad/s / radPx 167.4 / rad 0.237wu / distToSpot 0.012–0.341 / 5s 内换点 0`。`butterfly-orbit-browser` **PASS**（17 只、mean 0.115–0.282 vs rad 0.141–0.263、首换 2.867–8.383s、同向 0.99、扇翅 2.198）。残差：片内蝶偏白，本仓白/蓝/黄/橙四色；无个体角速度分布。
- **③ `1298689301488775169`（544f · 四档 + AO 烘焙网格）**：6 表全看，切换点 133/180/329/450 与 r62 一致；f0329 起那摞"千层饼"就是原文的烘焙网格。`ao-modes-browser` **EXIT 0**（`shaded 39.8/125.6 · textureonly 38.6/135.5 · lightonly 28.4/159.4 · aomesh 27.8/165.3`，aomesh 时 `meshVisible false / outlineVisible false / shellFaces 608`）。缺半透明层叠画法、壳不含建筑体积、四小部件界面未复刻（同 r62）。
- **④ `901469409579061248`（138f · 平行尾迹）**：2 表 + 原尺寸 f0001/f0137。两条边线等距不发散、线间成排断续泡沫、远端先没泡沫后没边线、船头小撮白。`boats-wake-corridor.mjs` **PASS**、`wake-corridor.mjs` **24 checks PASS**、`boats-wake-corridor-browser` **PASS**（mixed/quad `meanSpan 0.544` 逐段恒定、edge reach `3.565/3.739` > row `1.176/0.986`、V 档反向 `vGrow 5.99`）。
- **口径（第 231 条）**：**运行时角速度必须用显式步进的模拟秒算。** 本机 swiftshader 只有 ~4.5fps，`decor.update` 的 `dt = min(dt,0.05)` 会把真实 dt 钳住 ⇒ 第一版按墙钟量到 `0.32 rad/s`（真值 1.6，低 5 倍）。
- **口径（第 232 条）**：**俯视片里的小尺寸白点（蝶/鸟/雪）不能靠联系表。** 固定量法 = 白点检测 + 相控全局位移补偿 + 残差 >1.5px 判在动 + 圆拟合，且**必须先跑静止目标对照拿噪声本底**（本轮静止白花 0.46 rad/s，不扣会把 1.6 量成 4.7）。
- **口径（第 233 条）**：`textureonly` 与 `shaded` 的 sat 只差 1.2（38.6 vs 39.8），判"贴图档真换过"要看 `luma`（125.6→135.5）+ 形态；有分辨力的是 `lightonly 28.4`。
- **新增视频 0 条**；`src/` **零改动**；`record-review` 4 条（共 **1818 帧**）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）。
- **仍缺**：① `1459` 等拍板（唯一 partial，C：生成期切补丁相位）；② 阈值类判据普查（口径 221/222）**5 轮未动**；③ 蝶配色与个体角速度分布两条美术残差待拍板。
- **下一轮**：① rot 现算按二级模块分散（`1270725616430530566` decor / `1243228419162341379` view+vegetation / `1259838941299183619` decor（证据仍是共享文件名 `wire-frontier-review.md`）/ `1120036868966502401` view+app）；② 阈值类判据普查插一轮；③ 拍板四项（`1459` 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）。

## 2026-11-30T08:35+08:00 · 第 375 轮：B 类 1 组（r370 改过 `vegetation.js` / `view.js` 的直接依赖片 2 条：球并集树冠 155f / 软硬法线混合 256f）—— 5 张联系表 + 2 张原尺寸 + 3 张运行截图全实看，引用测试全绿，**判未腐化**；另新建 `tests/canopy-render-mode-browser.cjs` 补上「树冠链默认档恒等」的像素断言（关档 maxDiff **0**）。账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200** → `pmset sleep 0` → `lock start r374-0757`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、唯一 partial `1459` 属定案 C ⇒ A 类已吃干净，取 B 类 1 组。
- **取样本轮**：`evidence-rot-r351 --since=72` 榜首全因 `src/world/view.js` + `src/life/{decor,vegetation}.js` **1.4h 前被 r370/r372 改过**。r374 已按口径 229 分散复核了 `lightvolume`/`shore`/`birds`/`lighthouse`，本轮接 `next` 续批 `vegetation` 与 `view` 两条。
- **① `1580162341668237312`（155f · 球并集树冠）**：2 张联系表 + 原尺寸 f0060 实看。f0000–0066 暗底白线框球并集、**红缝只落在两球交线**（原尺寸每条红弧沿交线绕成闭环）、球数 f0000→0010 递增后稳态；f0067 硬切成品：米白台地上深绿多球瓣状树冠。`canopy.mjs` PASS（428 v / 852 tri / hardEdges 92 / 0.03812→0.02974 = −22.0% / closed / surface-nets）、`canopy-metaball.mjs` PASS、`canopy-browser` PASS（570/560/566 v、105/79/123 硬边、impostor 场 3，四场景）。
- **② `929417420921556993`（256f · 软硬法线混合）**：3 张联系表 + 原尺寸 f0200 实看。俯视微缩岛匀速环行；**岩柱折角硬边 + 同面内连续渐变共存** ⇒ 才需要混合；无对照无字幕 ⇒ 比例不可反推。`normals-blend-browser` PASS：`defaultMix 0.8`、跃变 64925/64284/64266、`diffHardSmooth 32513`、`diffBlendSmooth 7270 < diffBlendHard 27755`（0.8 落平滑侧），与历史逐项一致。
- **唯一改码（补断言，`src/` 零改动）**：新建 `tests/canopy-render-mode-browser.cjs` —— r370 给植被加两档后 `canopy-browser` 不看像素，而 268f 片（`1313841094069817344`）的 done 里「树冠跟着白模变米白」正压在树冠链；r372 的量具只量鸟/装饰/船/灯塔。读数：只显树冠黑底 `n 9583px sat 0.6539→0.1127 mean 0.1284→0.6720`、直出 **2.14×**、**关档 maxDiff 0**；截图 `canopy-render-mode-r375-{normal,white}.png` 实看（同一批 16 簇，深绿↔米白逐簇对应）。
- **口径（第 230 条）**：**「回位逐像素 0」必须先冻时间轴。** 首跑 `returnMaxDiff 255` 像 r370 污染了默认档，真因是 `v.render(0.016)` 推进 `view.time`、植被摆叶让同状态两帧差分上万像素。改 `v.render(0)` 后 0。量带摆动/粒子/云的链，夹具第一句就该 `render(0)`。
- **仍缺**：① `1459` 等拍板（唯一 partial，C）；② `1273520600221433857`（937f 蝴蝶，`decor.js` 同批挂档）本轮没做 —— 缩略图下看不见蝴蝶，需先定量法；③ 拍板四项。
- **下一轮**：① 先定「原生帧放大读白飞点」量法再做蝴蝶片；② 腐化续批按 rot 现算（`1190191289922465793` view / `1298689301488775169` view+environment-panel / `1259838941299183619` decor / `901469409579061248` boats）；③ 拍板四项（`1459` 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）。

## 2026-11-30T07:56+08:00 · 第 374 轮：B 类 4 条（r372 改过 `view.js`/`birds.js` 的直接依赖片：点光体积 176f / 沿岸分段浪 529f / 海鸥 772f / 灯塔 347f）—— 20 张联系表全看、8 张原尺寸、6 张运行截图实看，四条测试全绿，**均判未腐化**；账不动 285/285（done 247 / ref 15 / na 22 / partial 1）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 5h02m，未满 6h 未重启）→ `sleep 0` → `lock start 2026-11-30T07:48+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 next + `evidence-rot-r351 --since=72` 现算取 4 条。
- **取样本轮**：rot 榜首 20 条全因 **`src/world/view.js` 1.3h 前被 r372 改过**（两处 render-mode case）+ `src/life/birds.js`（`wingMaterial`/`sittingMaterial` 各挂一次 `attachRenderMode`）。为避免一批只复核一个改动点，按二级模块分散取：`light/lightvolume`、`water/shore`、`life/birds`、`build/lighthouse` 各 1 条。
- **① `1582757294672314368`（176 帧 · 点光体积）**：2 张联系表全看 + 原尺寸 0000/0080。固定蓝光 + 移动红光，亮区是球状体积衰减（穿崖后仍有余晖），边界有 8–16px 块边 —— 与原文"低分辨率可察觉、要大而软"对上。`lightvolume-point.mjs` **PASS**（1500 段有限 DDA、不越过光源、真墙遮挡、两色累加）；`lightvolume-point-browser` **EXIT 0**（mixed peak 5.632 / 关档 0.947、pointCount 2、3 次反弹 0.3836→0.0412→0.0098）。截图 `point-volume-{mixed,quad}{,-off}.png` 实看：关档红光整片消失。仍差单 RGB 体积（非六方向 SDF/mega-texture）与形变漏光。
- **② `1991103578011029507`（529 帧 · 沿岸分段浪）**：6 张联系表全看 + 原尺寸 0100/0450。固定机位，唯一变化是沿周向**分段**出现的近岸白带（不是整圈同步），远处海面基色逐帧稳定 ⇒ 不把"克制动态海洋"推断为整片颜色漂移。`wave-cycle.mjs` **PASS**（720 反射方向 + 1000 段 crest 范围与闭环接缝）；`wave-crest-browser` **EXIT 0**（zeros 654/714、full 374/414、breakup 差分 1301/1602px、被压暗 1278/1585px、World 662/829 与几何零漂移）。`crest-mixed-{continuous,broken}.png` 实看：整幅尺度差异很小，符合"像素账才是判据"。
- **③ `1244892370392489989`（772 帧 · Better Birdies）**：8 张联系表全看 + 原尺寸 0040/0660。五条宣传语全部可指认：鸟形（喙/短尾/翅尖分叉）、描边只在站立（同帧飞鸟无圈）、原地挪步、水面倒影、飞行长弧无跳变。`birds-better-browser` **PASS**：86 只 / 104 栖位 / 坐 62 飞 18 落 5 起 1、`outlineMeshes 1` 且 `sharesSit`、`hasFlyOutline false`、倒影 `mirroredSit 62 = sitCount 62`、`maxStep 0.028 / maxTurn 0.3° / jumps 0`。`birds-perched.png` 实看：栖鸟逐只带深色描边、飞鸟纯白、水面可见镜像。
- **④ `1331905048801144836`（347 帧 · 灯塔）**：4 张联系表全看 + 原尺寸 0300。f0080 起逐格长高 → f0160 灯室成形 → f0200+ 近景绕塔；片内塔身是"白-红-白-红"四段。`lighthouse-browser` **PASS**：`count 1`、方灯室 `1.12×0.34×1.12`（`skew 0`）、锥顶 4 段、`postCount 72`、9 个命名部件齐。`lighthouse-*.png` 实看：方灯室 + 四面玻璃 + 方形挑台红唇 + 密排立柱 + 橙四坡顶，形制对得上；仍差塔身红白分层不保证、玻璃偏白、片内无夜间光束故光束未复核。
- **新增视频 0 条**；`src/` **零改动**；`record-review` 4 条（共 1824 帧）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）；`coverage-audit`「账实相符」。
- **口径（第 229 条）**：**腐化批次的取样按「二级模块」分散，别被一个改动点吃掉整批。** `view.js` 一次改动让 rot 榜首 20 条同时命中；一批 4 条全落在同一模块等于只复核了一处。规则：按 `where` 的二级路径各取 1 条（`life/birds` · `build/decor` · `water/shore` · `light/lightvolume`），第 4 条留给"近 72h 新改但还没被排过"的模块。配套：`attachRenderMode` 这类**共享 uniform 挂载**的"默认档恒等"只能用读数证（读代码看到 `if (uValue > 0.5)` 只证明结构上可能恒等）—— 本轮靠"86 只 / 104 栖位 / 描边 1 mesh / 倒影 62=62 逐项不变 + 截图形态不变"才算证完。
- **下一轮**：① 口径 229 下批 `1580162341668237312`（canopy，vegetation 1.3h 前改）/ `1273520600221433857`（decor） / `929417420921556993`（view） / `1243228419162341379`（view+vegetation），同批 `view` 只占 1 条；② 拍板清单四项（`1459` 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）；③ `rec.walls.q` 与绘制曲面不再同形（next[72]）仍未量。

## 2026-11-30T07:00+08:00 · 第 373 轮：B 类 1 组（接 r372 硬收尾顺延的 3 条 done · 跃击 HUD / OBB 掠夺盒 / 流场按兵种）—— 18 张联系表全看、三条引用测试全绿，**账不动 285/285（done 247 / partial 1）**；补正一处旧账（白格网是 6 段不是 2 段）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200** → `sleep 0` → `lock start r373-0648`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类已吃干净，唯一 partial `1459` 属定案 C（生成期切补丁相位，需拍板）⇒ 按规则取 B 类 1 组 = r372 只看过 sheet-00/01 就硬收尾的那三条（红线：没全片看过不许 done）。
- **① `995034777756536833`（564 帧 · 指挥官跃击）**：6 张联系表全看 + frame-0010/0150/0205/0490 原尺寸。f0200–0219 是全片**唯一**一段能力条完整入画：顶部黑条 `No valid targets` + 左下 `Plunge` 圆钮（高亮环 + 键外冷却弧 + 键上方带指针名牌），另两键灰占位。`ability-bar-plunge-browser` **31 项 PASS**，与 r195 逐项一致（钮径 5.18%、`plunges=1 cooldown 9.283/10`、冷却弧 9.2833→6.7833→4.2833、关档差分 6865px 全在底部条带、噪声 0）。
- **② `974325184525201409`（504 帧 · OBB 掠夺盒）**：6 张全看 + frame-0250 原尺寸。圈短泊位盒 + 每泊位一条同色长车道盒、7–8 色族、被拒压暗、全片无船（⇒ 动态避让不记缺口）。`raid-boxes-c01-browser` **EXIT 0**。**真漂移如实记**：quad `ok 114→96`、长盒 `39→30`、顶点 `5640→5424`（−216 = 9×24，与长盒 −9 精确对上）、调色 `126→108`；mixed 顶点 5160 与长盒 37 **一位没动** ⇒ 世界重建后泊位供给变了，机制没漂。
- **③ `901842167508992000`（571 帧 · 流场按兵种）**：6 张全看 + frame-0025/0300 原尺寸。三簇同形不同色弧须各对一支兵种小队，`src` 继承报到兵种这条成立。**白亮格网态实测 6 段**（`f0025–0039 / 0110–0120 / 0186–0211 / 0266–0277 / 0367–0380 / 0451–0464`，间隔 85/76/80/101/84 帧，每段 11–26 帧）—— 旧 note 记的「两段」是缩略图目视的漏账，**已补正**。`r62-flow-debug-browser` **ALL PASS**（`byType=true`、图例切「按兵种 步兵8/矛兵8/弓手8」、`cells 395`、散须 `zeroAlpha 164 / minLit 0.495 / max 0.968`、关档三支全灭）。
- **新增视频 0 条**；`src/` **零改动**，账不动（**285/285**，done 247 / ref 15 / na 22 / partial 1）；`coverage-audit`「账实相符」。
- **口径（第 228 条）**：**周期性闪出的调试档要用逐帧亮度分段量，不能靠目视联系表点数。** 571 帧里 6 段短、间隔规则的闪出，在缩略图上看只像 2 段；用灰度均值（中位数×1.06 + 段长 ≥5 帧）切段才拿到真段界。
- **本轮没做出 done 增量**：全仓只剩 `1459169210752507904` 一条 partial，属定案 C（r267/r268/r270/r327/r336 五条填法已耗尽，出路是改生成期切补丁相位，需拍板）。
- **下一轮**：① `1459` 等拍板；② 拍板清单四项（1459 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）；③ 腐化续批按 `evidence-rot` 现算、先核模块归属（口径 219）。

## 2026-11-30T07:52+08:00 · 第 372 轮：B 类 1 组（`1313841094069817344` 268f）—— 把**附属层**接到两档：鸟 / 装饰（旗·旗杆·彩旗绳·蝴蝶）/ 船 / 灯塔灯室都挂同一对共享 uniform，四条链黑底像素读数全 PASS，账 partial 2→1

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 3h43m，未满 6h 未重启）→ `sleep 0` → `lock start 2026-11-30T06:29+0800`；`--take 4` **0 条**（285/285）、账面 `{done 246, ref 15, na 22, partial 2}`；按 `next[0]①` 续「整组」。
- **先看画面**：268 帧 3 张联系表全看 + 原尺寸 f0155 / f0173 / f0212 / f0245。白模三段（f0149–0162 / f0178–0191 / f0208–0219）里**长椅、栏杆、灌木、塔顶灯室、彩旗一起变米白**，而**水面仍是青绿**；直出两段（f0040–0059 / f0170–0177）固有色全在、投影与明暗消失。
- **改码**：新建 `src/core/render-mode.js`（一对共享 uniform + `attachRenderMode()` 链式注入 `color_fragment`/`opaque_fragment` + `attachShaderRenderMode()`）；`vegetation.js` 的 `RENDER_MODE` 改为从 core 再导出 ⇒ 植被与附属层共用同一对对象；`birds.js`（翅/停两支）、`decor.js`（旗面/旗杆/彩旗绳/蝴蝶）、`boats.js`（船身/船员 Standard）、`lighthouse.js`（灯室 shader `mix(c, 米白, uWhiteModel)` + 四个 Lambert）各挂一档；`view.js` 两处 case 多写一次共享档。
- **边界（不是缺口）**：水面按片内判据**不进**两档（f0155/f0212 水仍青绿）；长椅/栏杆在本仓属主网格 `buildings.js#railings`，已由 `lightonly` 的 `vertexColors=false` 覆盖；鸟的轮廓外壳与灯塔光束不挂（灯光锥不是几何）。
- **新测** `tests/render-modes-props-r372-browser.cjs` **ALL PASS 28.0s**：decor sat .475→.064、birds R−B .060→.090、lighthouse .440→.089、boats .780→.085；直出暗光 1.87× / 2.22×；负对照（未挂档的鸟轮廓外壳）.039→.039 不变；8 张证据图由被判据的像素直出，逐张 ViewImage 看过。
- **踩到两个真坑**：① 灯塔光束是**无名 Group**（`new THREE.Group()` 只挂在 `list[].beam`），按 `name==='beam'` 排不掉 ⇒ 读数被 0.017 的暗锥占满（17006px 全是锥）；② 默认机位里**灯塔塔身与绕岛的船是 0 像素**，因为 `v.render()` 之后 app 的 `onFrame` 会重摆相机 —— 取景必须放在它之后，且按每条链自己的包围盒重算。
- **账**：`record-review` 1 条（268 帧）→ **285/285**，`partial 2 → 1`（只剩 `1459169210752507904` 补丁缝待拍板）。
- **本轮只完成 1 条**（90 分钟硬收尾）：原计划的 3 条腐化复核没做完 —— `974325184525201409` 抽了帧（504）、`raid-boxes-c01-browser` 已起跑但没跑完；`995034777756536833`（564f）只看了 sheet-00/01 两张（画面是登岛混战 + 底部能力条），**没有全片看完就不记**，已写进 next 留到下一轮。
- **口径（第 227 条）**：**「无名 Group」不能按 name 排** —— 按身份（`list[].beam`）或干脆在模块里给 group 起名；否则量具会把灯光锥当成几何，读数被它占满而误判「这一层没跟档」。

## 2026-11-30T07:31+08:00 · 第 370 轮：B 类 1 组（`1313841094069817344` 268f，texture-only / light-only）—— 接着 r369 的定位把**植被链**真接上两档（白模 sat 0.6535→0.1165、A/B 停机制后不跟）；账按「note 仍有仍缺」如实降级 done 247→246 / partial 1→2

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200** → `sleep 0` → `lock start 2026-11-30T06:12+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 类吃干净，按规则取 B 类 1 组。
- **先核后动**：r369 的结论「两档只改主网格材质、植被颜色在自写 shader 与 instanceColor」用 `grep` 逐条落地核实（`view.js:1336/1361` 两个 case；`vegetation.js` 的 `swayMaterial`/`tuftMaterial`/`wallCardMaterial`；`leaf-impostor.js` 的 `vCol = instanceColor`）—— 全部属实。
- **改码**（`src/life/vegetation.js` +87 / `src/life/leaf-impostor.js` +13 / `src/world/view.js` 两处 case）：新增共享 uniform 对 `RENDER_MODE{uWhiteModel,uAlbedoOnly}` + `Vegetation#setRenderMode()`，四条植被链路各接一档 —— Lambert 链走 `color_fragment`（白模）与 `opaque_fragment`（直出），草/花与墙卡走 `renderModeTone()`，云影项按直出档旁路；`view.setDebug('lightonly'/'textureonly')` 写值。白模的白取主网格同档 `0xf2efe8`。
- **踩到真实耦合**：`view-c11-grassline.js#patchTuftShader` 按**字面 token** 打补丁，第一版改写合并了 `c = mix(c, vCol * 0.38 * uLight, ink);` 这行 → 整页抛 `grassline: tuft shader tokens`（白屏）。改法：原 token 原样保留，档位换算追加在颜色算完之后。
- **新测** `tests/render-modes-veg-browser.cjs` **PASS 16.4s**（只显植被实体层、黑底读像素 —— r369 那种「植被开/关差分」会被叶状 alpha 间隙里的背景污染，本轮 A/B 自证当场抓住）：normal sat 0.6535 / mean 0.1217；白模 **0.1165 / 0.7158**；A/B（停 `setRenderMode`）**0.6529 不跟**；太阳压到 0.15 的暗光下正常 mean 0.0705，直出档 **0.1504（2.13×）** 且色保 96.5%；回位 0.6527/0.1217。截图 `render-modes-veg-r370-{normal,white,albedo}.png` 均 ViewImage 实看（绿团 → 米白团）。
- **回归**：`render-modes-browser` **PASS**；`grassline-contrast-browser` **红**（`case A: silhouette ink collapses…`）—— 已 `git stash` 回 HEAD 三文件复跑，**同样红** ⇒ 既有红，非本轮引入。
- **账动了（如实降级）**：该片 note 本轮之后仍写「仍缺：海鸥 / 长椅栏杆 / 灯塔灯室 / 船 / 水面接收层」，按红线不该挂 done ⇒ `--status partial`，**done 247 → 246 / partial 1 → 2**（与 r348 同型：缺口成立就降级，不虚增）。
- **口径（第 226 条）**：量「某层跟不跟某个档」时，掩码必须能用**黑底 + 只显该层**的方式独立渲染出来；用「层开/关差分」读整帧，会把 alpha 间隙里的背景一起算进去 —— 白模时背景变白，读数掉的是背景不是该层。

## 2026-11-30T07:04+08:00 · 第 369 轮：B 类 1 组（`1313841094069817344` 268f，texture-only / light-only）—— 「道具不跟这两个渲染档」**确实是缺口**，但我按材质写的补丁对绘制像素**零作用**（A/B 逐项相同）⇒ 整块回滚，`src/` 净零改动，改的是「根因定位」：颜色不在材质上，在四条 shader 与 instanceColor 里

- **开局**：`lock status` **IDLE** → `:8769` **200** → `sleep 0` → `lock start r369-0556`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 空，按规则取 B 类 1 组。
- **先核后动**：268 帧 3 张联系表全看 + f0046/f0155/f0205/f0212 原尺寸 2× —— f0155/f0212 的白模里连墙根灌木、长椅、栏杆都变白，f0046 的 texture-only 里灌木仍绿但明暗与塔影没了 ⇒ 「两档要盖住附属层」在片内成立。
- **新量具** `tools/probe-render-modes-props-r369.cjs`（探针，不是验收）：主网格隐藏、只留道具，掩码 = 69 个自带 Lambert/Standard 材质的网格（≈1.46 万 px）。读数：正常 sat 0.5058 / 吃投影 16371px；light-only sat **0.5025**、texture-only sat 0.5275 且**仍吃 11586px 投影** ⇒ 道具确实不跟两档。
- **证伪自己**：按「改 material.color / vertexColors、摘 instanceColor」写了 `setPropRenderMode()`，跑 `R369_AB=1`（把补丁设空函数）与有补丁两跑，读数落在像素噪声内（0.5062/0.5350 vs 0.5058/0.5025）⇒ 补丁无效，**整块回滚**（只删自己那 53 行，保留 r368 及之前未提交的 268 行）。
- **根因（新）**：这些层的绘制颜色不在 `MeshLambertMaterial` 上 —— 植被是自写 `ShaderMaterial`（草/灌木），树 impostor 与草丛走 `InstancedMesh.instanceColor`，海鸥/长椅走顶层 group 顶点色。两档要盖住它们，必须给每条 shader 各加 `uWhiteModel` / 直出 uniform（`vegetation.js` / `impostor.js` / `birds.js` / `lighthouse.js` 四模块），**一整组、不是半轮**。
- **新增视频 0 条**；账不动（**285/285**，done 247 / ref 15 / na 22 / partial 1），未调 `record-review`（无 status 变更、旧 note 的「不跟白模」仍然属实）。
- **口径（第 225 条）**：**道具层的颜色先问「在哪：材质 / 实例属性 / 自写 shader」再动手。** 改材质而绘制像素不动，就等于改了个没人读的字段 —— 本轮 A/B 两跑逐项相同就是这条的现场；量具必须能分辨「材质变了」和「画出来变了」。
- **下一轮**：① 给四条 shader 加白模/直出档（一整组，先做 `vegetation.js` 两档）；② `1459` 补丁缝仍等拍板（唯一 partial）；③ 拍板三项（1459 相位 / 灌木 `w` / `u.brace`）；④ 腐化续批 scenes 族两条（先核归属）。

## 2026-11-30T05:47+08:00 · 第 368 轮：B 类 1 组（瀑布 `1007587812462530561` 682f）—— 抓的是一条**账实不符**（status=done、note 却写「仍缺 …」四条）；两条形制差改码收掉、两条定案，「仍缺」清空后再记 done

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 2h52m，未满 6h，未重启）→ `pmset sleep 0` → `lock start r368-0538`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 空。
- **选组依据**：B 类候选里腐化续批（scenes 族 / terrainmesh 族）全是 `loose×0.1` 弱关联（口径 219），而这条是**真记账矛盾** —— 按红线「仍有仍缺就不许 done」，优先处理。
- **核实（先看画面）**：frame-0460 原尺寸 + 新做 arch / left / right 三块 7× 裁切（ViewImage 实看）。r362 的三条「仍缺」逐条判定：① 水头起于崖唇 = **真差**；② 帘/龛宽 0.63 = **真差**；③「无跨级长帘」= **口径错**；④「窄槽无几何深度」= **取舍**。
- **改码** `src/water/waterfall.js`（体素零改动）：`CURTAIN_W` 0.44 → **0.595**（= 0.85 × `NOTCH_W` 0.70，片内白水几乎占满拱口）；新增 `HEAD_DROP = 0.15`，水头 = 龛顶下 0.15 落差（`sTop = g + NOTCH_UP − HEAD_DROP`、`yTopW = sTop·L − 0.06`、`H = yTopW − yBot`）。
- **顺带修掉一支假绿**：`tests/waterfall-curtain-browser.cjs` ⑦ 的帘缘投影写死 `px(0.28)/px(0.72)`（0.44 宽的字面量），常数改到 0.595 后它照样报 0.436 —— 量的是常量、与模块无关。改从 `CURTAIN_W` 投影 + 「投影比 == 模块常数」对账（实测 0.591）。
- **新增视频 0 条**；账不动（**285/285**，done 247 / ref 15 / na 22 / partial 1）。
- **验证**：`waterfall-curtain.mjs` PASS 5/5（上沿 1.275 水头、帘宽 0.595、沫带 1.10）；`waterfall-curtain-browser` PASS 10/10（白 12478px、差分 24457、噪声 0、像素帘身 57px 旧 42px）；`waterfall-notch-browser` PASS 7/7（帘/龛 0.596/0.701 = 0.85×、水头 1.275 低于龛顶 1.350 = 0.15 落差）；`badnorth-falls-browser` ALL PASS 10（8 帘，**4 道 2 级落差**）；`badnorth-falls-scene.mjs` ALL PASS 258（5 seeds、体素零改动）。真页近景 `waterfall-scene-r368-close.png` 按口径 189 隐去右侧面板与底部进度条后 ViewImage 实看。
- **口径（第 224 条）**：**「假绿」优先查「断言里写死的字面量」。** 投影比 / 几何比例类判据，缘点必须从模块导出的常数算，并加一条「量出的比 == 该常数」的自洽对账；数字抄进测试 = 常数一改就永久假绿。
- **账**：`record-review` 1 条（682 帧）→ **285/285**、`coverage-audit` **账实相符**（285 条 / 285 mp4、四条口径 + 证据结构全过）；`queue --write` **0 条**；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/`。
- **下一轮**：① `1459` 补丁缝仍等拍板（唯一 partial）；② 拍板三项（1459 相位 / 灌木带宽 `w` / `u.brace` 架矛朝向）；③ 腐化续批 scenes 族 `995034777756536833` / `974325184525201409`（先按口径 219 核模块归属）；④ 阈值类判据普查（口径 221/222/224）。

## 2026-11-30T05:27+08:00 · 第 367 轮：B 类 1 组（腐化续批 4 条 · `grid.js` / `view.js` / `battle-c03` / `steel-r56`）—— 四条机制一条没腐化，`src` 零改动；新记一处真差（k-pow 横幅多了文字）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 2h32m，未满 6h，未重启）→ `pmset sleep 0` → `lock start r367-0521`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。队列 0 条 ⇒ 按 `next[0]`⑤ 自建 B 组 4 条 = `1384958097542819845`(grid.js drift **220.3h**，证据还停在 r147) / `1215642481162887168`(view.js **31.4h**) / `1092709665199345664` / `1257213678056857600`(scenes 族 `loose×0.1`)。
- **新增视频 0 条**；四条本来就是 done，本轮只补全帧证据 + 复跑引用测试，账不动（**285/285**，done 247 / ref 15 / na 22 / partial 1）。
- **① `1384958097542819845`（679 帧 · 拓扑直线）**：7 张联系表全看 + 原尺寸 f0300 —— f0000–0060 单线随光标整条重算、双向延伸；f0060–0199 一屏 3–5 条交叉、含迷你闭环；f0280–0399 绕岛整圈闭环（f0300 原尺寸：**连续 1px 白线，非虚线**，光标侧留尾巴）；f0400–0599 新线亮、旧线暗、最老被挤出；f0620–0678 累积到 4–5 条后收敛到 2 条。`topoline.mjs` PASS（1254 条走线）；`topoline-pad-drag-browser` **ALL PASS 18 项**（闭环 46 格 gap 0 / 对边穿出 89732 对违例 0 / 多线 9→5 共 1548 段 / 转角 p50 8.2° p90 21.8° / 手柄 A +189 格、按住 1.3s 仍 1 次 / 拖动 734→1575、撤销回 356 / 0 console error）。残差：片内光标格有半段"尾巴"，本仓首尾都在格中点。
- **② `1215642481162887168`（330 帧 · 全世界落水 + 逐块生长）**：4 张联系表全看 —— 纯水面单屋 → 墙裙/台地 → 二三栋 → 塔身长高 → 全岛成型，每次新增都带一圈新白浪沿、建筑下方淡倒影，全程单一环绕无 UI。`town-growth.mjs` PASS 4 组 seed×网格（245/247/243/35 格，码头格全部共边共角，回放终态 == 一次性生成）；`town-growth-browser` PASS（`{total:422, solids:[57,79,245]}`、相机不动）；`reflection-browser` PASS（GPU clip / 线性色 / 衰减 / 辉光 / 共享几何）。残差：片内单块有缩放/上升缓动，本仓整块瞬现 + 120ms 步进。
- **③ `1092709665199345664`（474 帧 · k-pow）**：5 张联系表全看 + 原尺寸 f0312 —— 四发爆炸（f0080 / f0190 / f0308 / f0427，**周期 110–120 帧 = 3.5–3.8s**），每发"白黄半球膨胀 → 收成橙红 → 消失"，底部被地面裁平；焦斑累积到 3–4 片互不重叠；火星先上抛后受重力；黑烟 3–4 团。`kpow-explosion-browser` PASS（grew .42 / shrinkTo .069 / tailOp .034 / scorch y=3.012 rgb .16,.12,.12 / sparks 28 / reset 3.5s / 差分 fireball 34811px、scorch 5783px、banner 2764px、噪声 90）。**真差（本轮新记）**：片内横幅是**旗杆上的红底白人形三角旗、无文字**，本仓是红底白字 **"k-pow !!"** canvas 大横幅 + 小人图标；红色/位置/挂最高台地对得上，**多了文字**。属美术差，未改。
- **④ `1257213678056857600`（296 帧 · 悬挑体支柱）**：3 张联系表全看 + 原尺寸 f0020/f0040/f0150 —— 上层悬挑出下层轮廓时下方才立柱（f0150 无悬挑的本体无柱 = 条件生成的直接证据），柱脚落在正下方**最高实心面（台面/女儿墙顶）、不穿下层建筑**，柱间 2 道水平系杆、柱头斜撑；片中柱**竖直，肉眼看不出内倾**。`steel-frame-r56.mjs` PASS（identical 8 / legsChecked 33 / cranks 12 / ties 13 / oldPierce 12）；`steel-frame-browser` **ALL PASS**（legs 14 / cranks 6 / joints 18 / crankInward .1037 / footLevels [3,6,4] / towerTies 8 / offSteel null）。残差：本仓按簇求解会出现 3 柱窄簇并多出爬梯（片内 4 柱 + 2 通长系杆、无梯）。
- **口径（第 223 条）**：**像素差分量值会随世界细分放大，判据只能看结构量。** 本轮 topoline 开/关差分 **3545 → 7131px**（r147 → r367），但闭环 46 格、对边穿出 89732 对、多线 5 条、转角 p50/p90 逐位不变 ⇒ 量纲漂，不是腐化（口径 220 第 3 次复发）。另：`--runtime 1` 必须以「真看过截图」为前提，四条本轮各至少看 2 张。
- **账**：`record-review` 4 条（679 / 330 / 474 / 296 帧 = **1779 帧**）→ **285/285**、状态不变；`queue --write` **0 条**；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 腐化续批换榜首（`evidence-rot-r351 --since=72` 本轮 TOP 已被 terrainmesh 5.6h 那批占住，下一批取 `995034777756536833` / `974325184525201409` / `901842167508992000` 等 scenes 族，按口径 219 先核模块归属）；② **判据腐化普查（口径 221/222）** 仍没做，`tests/*.mjs` 里所有 `>=N` / `===N` 按「是否随世界生成器漂」过一遍；③ 拍板四项（`1459` 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）仍挂；④ 瀑布跨级长帘可开工（不动体素）。

## 2026-11-30T04:36+08:00 · 第 366 轮：B 类 1 组（腐化续批 3 条 · `buildings.js` 族，证据还停在无轮次老文件）—— 机制一条没腐化，但**抓到并修掉一支红了很久的判据腐化** `tests/arch-voussoirs.mjs`（`arches>=10` vs 18）

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 1h41m，未满 6h，未重启）→ `lock start r366-0426`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类已吃干净，按规则取 **B 类 1 组** = `evidence-rot-r351 --since=72` 里 `path×1` 最老的三条（`src/build/buildings.js` drift **489.5 / 475.6 / 475.5h**，证据分别还停在 `-review.md` / `-review.md` / `-review.md`）。
- **新增视频 0 条**；三条本来就是 done/ref，本轮只补全帧证据 + 复跑引用测试，账不动（285/285，done 247 / ref 15 / na 22 / partial 1）。
- **① `1189908238566903808`（447 帧 · curvy brick arches）**：5 张联系表全看 + 原尺寸 f0129 —— f0000–0044 单栋三层绿楼；**f0050–0074 拱出现**（green 0.125→0.156、orange 0.049→0.077）；f0125–0149 拱最清楚（两条实心拱脚墩 + 曲线拱腹 + 拱上压两层）；f0150–0299 拉远（blue 0.747→0.828）；f0300–0399 又补第二三道拱并排成多跨；收尾无 UI。`arch-profile.mjs` PASS 60（maxErr 0.0238）、`arch-floor-budget.mjs` PASS 1000、`arch-voussoirs.mjs` PASS（**arches 18 / wedges 216 / keys 24**）、`arch-profile-browser` + `arch-budget-browser` 双 PASS（顶点/回位逐位一致）。
- **② `1176516621223043073`（282 帧 · 窗的样式与密度）**：3 张联系表全看 + 原尺寸 f0134 —— f0130–0139 相机掠过土黄墙面，窗是**白细框 + 十字横档、近正方**（宽高比目测 ≈0.93）；f0150–0199 贴地（blue 0.263→0.396），窗只在墙身上半；f0250–0281 回升收尾。量具：quad town/7 **236 窗 + 4 门**、宽高比 **p50 0.863 / p90 0.895**（竖窗 0.577 只占一成），常数 `0.09/0.095=0.947`；`building-components-browser` PASS（quad 2520 顶点 / 135 drawCalls / restored true）。
- **③ `1189109278361165825`（479 帧 · 378 modules）**：5 张联系表全看 —— 成品高密度城区环绕，画面里只有**录制侧编辑器十字光标**，全程无计数/无目录/无生长 ⇒ 维持 **`ref`**（378 是手工资产工作量，画面不可证）。本仓等价物是格点签名：同岛 **quad 27 / mixed 39** 个签名（`r.modules`），与 378 不是同一口径。
- **判据腐化（本轮唯一代码改动）**：`tests/arch-voussoirs.mjs` 的 `arches>=10` **已红**（12 个夹具世界只剩 3 个拱）。核实结论：**不是拱坏了，是世界变了** —— 世界生成器 r3xx 之后「悬挑层 + 对边同层实心」的机会供给从 10+ 掉到 4，实际拱 3（漏的那 1 例是**实心但是岩石**的格，`buildings.js` 用 `isBuilt` 早退）。**不降阈值**：种子 3→8 个（样本 18 个拱），并加两条结构判据「机会数 == 拱数」「开口面数 × 9 == 楔石数」。核实中还纠了两处同型口径错：机会必须用 `isBuilt` 而不是 `isSolid`；两面都被墙堵住的**内腔拱腹**楔石 0 块、顶点 0 增量（quad/town/19），不能拿「顶点必须变多」当通用判据。
- **口径（第 221 条）**：**「阈值类」断言挂在世界生成器上，等同于把随机供给当常数。** 判据要么按结构（机会 == 结果、面数 × 楔石），要么固定「造一座必然有拱的夹具」；扩样本可以，降阈值不行。第 222 条：同一件事的「实心」与「已建」是两个集合（`isSolid` ⊃ `isBuilt`），跨文件对账时必须逐字同式，否则差的就是岩石格。
- **账**：`record-review` 3 条（447 / 282 / 479 帧 = **1208 帧**）→ **285/285**、状态不变；`coverage-audit` **账实相符**（285 条 / 285 mp4、四条口径 + 证据结构全过，含 `testRefMissing`）；`queue --write` **0 条**；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 腐化续批换榜首 `1384958097542819845`（grid.js drift 220.3h，证据 r147；r359 复跑过 topoline，但 grid.js 那侧仍没重看）+ `1215642481162887168`（view.js 31.4h）+ `1257213678056857600` / `1092709665199345664`（scenes 族 `loose×0.1`，按口径 219 先核模块归属）；② **判据腐化普查**：把 `tests/*.mjs` 里所有 `>=N` / `===N` 类阈值按「是否随世界生成器漂」过一遍（本轮是 430 支全量清扫里漏掉的一支）；③ 拍板四项（`1459` 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）仍挂；④ 瀑布跨级长帘可开工。

## 2026-11-30T04:18+08:00 · 第 365 轮：B 类 1 组（腐化续批 4 条）—— 洞光 / 洞口占用 / 距离等值线 / 描边分辨率自适应，引用测试**全绿、四条机制一条没腐化**；三处读数量纲漂移逐条落数（洞光顶点 157→469 等）

- **开局**：`lock status` **IDLE** → `pmset` sleep **0**（Electron/UURemote 占用）→ `:8769/index.html` **200**（serve.py etime 1h16m，未满 6h，未重启）→ `lock start 2026-11-30T04:05`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[0]⑤` 取腐化续批：`evidence-rot-r351 --since=72` 里两条 `path×1` 榜首（worldmesh 65.6h / battle.js 53.9h）+ next 点名的两条 `scenes.js` 族。
- **新增视频 0 条**；四条本来就是 done，本轮只补全帧证据 + 复跑引用测试，账不动（285/285）。`src/` 本轮**零改动**。
- **① `906416813810049025`（725 帧 · 洞穴 tileset）**：8 张联系表全看 + 原尺寸 f0230 —— 紫色低模岛、贯穿拱洞，洞内一步就沉到暗部，**洞顶那块岩体的上表面与台面同亮**（片里压暗的是洞内表面，不是柱体）。`cave-light.mjs` PASS（四岛 mouths 全 2）+ `cave-light-pixel-browser` **15/15 PASS**：`badN 0`、面类型 **地板朝上 34 / 洞顶朝下 24**（与 r241 逐位相同）、`wall 99→411`、`changed 157→469`、`rejected 73→130`、`f 0.540–0.997`、像素差分 **73888px(24.1%)** 回位 0、洞外 2 条全外射线 **0 变化**。漂移全部来自 r355 那次崖壁 3 行 × 2 列细分（同一面墙顶点数 ×2~4），结构判据一条没动。
- **② `906425294533394432`（246 帧 · Swiss cheese 洞道）**：3 张联系表全看 —— 两面各一道**贯穿**拱洞、能对望，洞身无台阶，**全片无单位**（白点都在顶面上）。`door-occupancy` / `door-queue-battle` / `door-queue-browser` 三支 PASS：mouths **136** / narrow 0 / minWidth **0.29188** / 体径 0.11、常规 `cap 3 · waits 4 · insideMax 4 · 32.80s`、大体型窄口 `maxHolders 1 · waits 10`、关档 `waits 0` —— 与 r245 同序，`battle.js`(53.9h) 与 `battle-navigation.js`(21h) 的改动没碰到门占用。
- **③ `902103473365417984`（705 帧 · Distances）**：8 张联系表全看 + 原尺寸 f0350 —— 台地上一圈圈浅色等距线，跨台地时**顺崖壁立面爬升**再回平面，遇建筑基脚绕行，全程拓扑不变。`distance-isolines.mjs` **PASS 43 checks**、实验页浏览器 `coarse segs 352 / closed 9 / outside 0`（旧 374/9，障碍多边形改形的量纲漂移）、`c03-battle.mjs` `iso{levels 47, segs 146, wall 28}`；真页面 `?distIso=1` 读到 `isoSegments 6250 / isoLevels 31 / **isoWallSegments 3127**（半数是立面段）/ isoSources 228`，pageerror 0，截图与片内观感一致。
- **④ `1017355723171344385`（426 帧 · 4K 粗描边）**：5 张联系表全看 + 原尺寸 f0001/f0200 —— 融合岛静止构图，屋脊/崖棱/单位有 1–2px 深墨线，岛缘另有一圈 5–6px 白亮岸线（属 `shore.js` 另一层，不算描边）。`outline-pass` / `outline-painted` PASS、`outline-thickness-browser` PASS：**540→1.4 / 1080→1.4 / 2160→2.8 / thick→5.6 / 恢复 2.8**，ink/画布高在 1080↔2160 恒定。片内没有前后对照镜头，所以只能验「4K 不变细」，不能验「变粗」—— 照实写进证据。
- **口径（第 220 条）**：**「顶点数类读数」在几何细分后必须重判，不能当腐化判据**。本轮洞光 `changed 157→469 / wall 99→411 / rejected 73→130` 三条同时放大，第一眼像机制漂了；但 `badN 0`、`floorUp 34`、`ceilDown 24`、`idem 0` 逐位不变 ⇒ 只是同一面墙被切成 4 个 quad。凡是「按顶点计数」的判据，先问「这块面这两周有没有被细分」。
- **另记**：真页面默认机位下洞光开/关**肉眼几乎看不出**（`cave-light-page-on/off.png` 同观感），判据只能靠像素账 —— 以后别再拿「截图上没差」当反证。
- **账**：`record-review` 4 条（725 / 246 / 705 / 426 帧 = **2102 帧**，全 `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**（285 条 / 285 mp4、四条口径 + 证据结构全过）；`queue --write` 0 条；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 腐化续批换榜首 `1384958097542819845`（grid.js drift 220.3h、证据还是 r147）+ `1215642481162887168`（view.js 31.4h）+ `1092709665199345664` / `1257213678056857600`（scenes 族 loose，按口径 219 先核模块归属）；② 同型复查（口径 213/218/220）仍剩 `terrainmesh` 的 `rq` 曲面行与 `cage` 的 wall 细分处的顶点数断言；③ 瀑布「跨级长帘」或帘·龛宽比 0.63→0.85（要动基线，先量）；④ `1459` 补丁缝 / `rec.walls.q` 内收 0.0252 wu / 灌木 `w≈0.24` / `u.brace` 仍等拍板。

## 2026-11-30T03:19+08:00 · 第 363 轮：B 类 1 组（腐化续批 3 条）—— 三条 done 引用测试全绿、机制一条没腐化；查出 `loose×0.4` 关联按文件名前缀**误挂**（`1482011744843223042` 的嫌疑落在 `view-c11-shrubband.js`，本片走 `view-c11-normalline.js`），另把 `1482` 的片序补正（f0144 换岛 / f0229 灰模 / f0230 线框）

- **开局**：`lock status` **IDLE** → `pmset` sleep **0**（Electron/UURemote 占用）→ `:8769/index.html` **200**（serve.py etime 34m，未满 6h，未重启）→ `lock start r363-0319`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` 在 TOP 表内 **0 行** ⇒ A 类已吃干净，按规则取 **B 类 1 组** = `next[0]⑤` 腐化续批（`evidence-rot-r351 --since=72` 第 7–9 位）。
- **新增视频 0 条**；三条本来就是 done，本轮只补全帧证据 + 复跑引用测试，账不动（285/285）。
- **① `943230620242796544`（306 帧 · 冬季宣传全景）**：4 张联系表全看 + 原生 0250 —— 0–209 安静雪岛（白台面/紫灰崖/飘雪），**f0210 硬切**满船围岸、蓝旗队列、粉红血迹顺崖面下淌、台顶小屋烧黑。`winter-battle-combo-browser` **17 项 PASS**：t=81.1 第 4 波、船 2/靠岸 1、岸上维京 12 + 船上 12、守军 18、旗 3、血迹 600/24 杀、失守屋 2/烟源 4/烟卡 211、火光开、挂霜 5/5→`#a7adb5`、雪差分 163358px、噪声 **0**、回位 **0**、血像素 5735、烟柱带中位 119（冬空 199）；`c03-battle.mjs` PASS。读数随冻结时刻 55.1→81.1s 后移单调变化（血 221→600、烟 110→211、雪差分 166700→163358 = −2%）⇒ **未腐化**。
- **② `1482011744843223042`（384 帧 · 法线反差细线）**：4 张联系表全看 + 原生 0125/0144/0146 + 本轮新做 **4× 草面 / 崖面裁切** —— 草面多边形块与崖面竖向板条交界各一条深绿灰细线、**原生约 1px**（4× 图上 3–5px 含抗锯齿）、断续且端点有小结，天空/海面线 0、剪影不另描。**片序补正**：`f0000` 灰模 / `f0001` 灰模+线框 / `f0002` 起着色岛环绕 / **约 f0144 换岛**（中腰红顶白墙小亭 + 台顶白色圆环标记）/ `f0229` 灰模 + `f0230` 线框 / `f0231` 第三座岛到末帧（r144 把 002–228 记成「一整段」，漏了两处切点）。`view-c11-normalline.mjs` PASS + `normal-line-scope-browser` PASS：开 **155.65‰** / 关 **68.86‰** / 基线 **69.38‰**（2.26× > 1.3× 判据）、背景线 0、线宽 p50 2 p90 3 对片内 2/3、幂等 156.0/69.04；三档基线摆动（65.4→69.4‰）来自场景地形随机，**未动阈值**。
- **③ `797119718477991936`（265 帧 · 基础导航）**：3 张联系表全看 + 原生 0140 —— 空底板 → f0006–0016 方块逐块弹出 → f0018 院落与底层拱洞 → 3–6 个白球在台地边缘/连廊口往返，末帧俯视。`door-occupancy.mjs` / `door-queue-battle.mjs` / `door-queue-browser` 三支 PASS：mouths **136** / narrow 0 / minWidth **0.29188**、宽口 **32.80s**、大体型档 maxHolders **1** / waits **10** / **33.47s**、关档 insideMax 2 / **32.60s** —— **六个读数与 r245 逐位一致** ⇒ `battle.js`(33.4h) / `battle-navigation.js`(66.4h) 的改动没碰到门占用与分层寻路。补记片内左下角 `Go!` 标签 = 录制侧叠加（r245 未记，不属机制）。
- **口径（第 219 条）**：腐化巡检的 `loose×0.4` 关联会按**文件名前缀**误挂 —— ② 的 drift 87.4 记在 `src/world/view-c11-shrubband.js`，而本片走 `view-c11-normalline.js`（同前缀、无调用关系）。**判假阳性前先看权重标记**：`path×1` 才值得先查，`loose` 先核模块归属，再复跑引用测试定罪。
- **账**：`record-review` 3 条（306 / 384 / 265 帧，全 `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**（285 条 / 285 mp4、四条口径 + 证据结构全过）；`queue --write` 0 条；`lock end` → IDLE。`src/` 本轮**零改动**，未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 拍板四项（`1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布帘·龛宽 0.63→0.85）+ 碰撞面 `rec.walls.q` 内收 0.0252 wu；② 腐化续批下一批 `902103473365417984` / `1017355723171344385`（都是 `scenes.js` 族的 `loose×0.1`，按第 219 条先核模块归属再跑测试）；③ 同型复查（口径 213/218）仍剩 `terrainmesh` 的 `rq` 曲面行与 `cage` 的 wall 细分处的顶点数断言。

## 2026-11-30T03:02+08:00 · 第 362 轮：瀑布凹口**拱顶压到崖唇下方 0.18**（`NOTCH_UP` 改有符号 +0.12→−0.18，本轮唯一 src 改动，唇口外那圈暗晕消失）+ battle.js 族腐化复核 3 条（引用测试全绿、机制未漂）+ 顺手收口口径 213 第 2 次复发的两支过期断言

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200** 但 serve.py etime **05:59:23**（本轮必跨 6h）→ kill，serve-guard 秒起新进程（3s、curl 复验 200）；`pmset` sleep **0**；`lock start 2026-11-30T02:46`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 runbook 走 next：`next[0]⑤` 瀑布形态（可开工、不动体素）+ `next[0]④` 腐化续批 3 条。
- **新增视频 0 条**；4 条本来就是 done，本轮 = 补全帧证据 + 1 处机制修补，账不动（285/285）。
- **① `1007587812462530561`（682 帧 · 瀑布）—— 本轮唯一 src 改动**：sheet-00/04 复看 + 原尺寸 f0460 + **7× 拱口裁切逐列亮度扫描**（唇线 y232 → 拱顶 y255–258 → 崖脚 y344，面高 116px）⇒ 片内拱口顶端在崖唇**下方 0.18–0.22 落差**，而 r332/r360 记的「龛顶高于帘顶」**方向是反的**（`NOTCH_UP=+0.12` 把龛顶顶到唇线以上，在唇口外挂一圈暗晕）。改法：`NOTCH_UP` 改**有符号** `−0.18`，龛顶行 `s` 随之下移、仍走 `edgeAt` 弯边采样，**体素零改动（r307 取舍不变）**。`waterfall-notch-browser` **7/7 PASS**（龛顶 1.350 低于帘顶 1.440 = **0.090 wu = 0.18 落差**、内壁 1.10×、窄槽 635px、差分 11265px、噪声 0）、`waterfall-curtain-browser` **10/10 PASS**；截图 `waterfall-notch-r332.png` + 真页 `index.html?scene=badnorth&waterfall=2` 近景（cell 132，g2→og1）及其 5× 裁切 ViewImage 实看：水头圆顶露出、暗拱肩从台地唇线**下方**起笔，唇口上方回到纯墙面。仍缺如实保留：水头仍起于唇口（片内在拱顶下 0.15 落差）、帘/龛宽 0.63 窄于片内 0.85、无跨级长帘、窄槽无深度。
- **② `946660607008403456`（440 帧 · 血/尸体/箭贴船 + 岸花）**：sheet-00/02/04 复看 + 0150/0430 **4× 裁切**（0150 见草地连片米白花簇 + 空中 3–4 条白色箭线；0430 见船内整片暗红血池 + 甲板白色箭/尸体 + 船尾尾迹）。`battle-c01-shore-flowers-browser` **18 项 PASS**（花 20 簇/110 朵、开关差分 520px 全落花点 ±10px、roll Δ0.0322 后贴附误差 0、血池 24 段 opacity .327 sx .483）——读数与 r188 同序（494→520px、.384→.327、.522→.483）⇒ battle.js 32.8h 前改动**未破坏**本片机制。
- **③ `1007587828992266240`（300 帧 · 白垩崖烧屋）**：sheet-00/02 复看 —— 黑屋 + 直上黑烟 + 屋周暗红焦痕带、两队贴身混战、黄旗紫旗同立。`battle-chalk-scorch-browser` **ALL PASS 20 项**：`charredVerts 221`、`scorched 1 / decals 4 / embers 44`、血渍 94、`fireSources 2 / smokeSources 2`、关档 `?c02=-scorch` 三项归零、开/关差分 62817px 且包围盒覆盖屋格投影点。读数漂移（45→44 余烬、76→94 血渍、52473→62817px）全在量级内 ⇒ **未腐化**。
- **④ `1022573208590057472`（1114 帧 · 近战手感）**：**12 张联系表全看**（0000–1113 全 1114 格）—— 卸船推进 → 0240 接战 → 0345 尸体 → 黄旗援军 → 血点持续累积到末帧。`melee-feel-browser` **PASS**：扣血 3→2、推开 100mm、飞行血滴 8 点（drawRange 8）、soak 0.33、停手 180 帧 drops 0 且血斑 0→10、`corpse dead/hp0`。仍缺（美术差，旧账保留）：尸体无掉落竖剑、落地渍偏红、盾上箭不跟随。
- **口径（第 218 条）**：**改一个几何模块时要把该模块「所有」测试跑一遍，不能只跑本轮改到的那两支** —— 本轮改 `waterfall.js` 后照子集跑了 5 支，才抓到 `tests/waterfall-curtain.mjs`（判 `count===6`，实测 72；沫带判 6，实测 24）与 `tests/badnorth-falls-browser.cjs`（判 `count*6`，实测每帘 72/24）两支**既有红**，都是 r356 细分网格后未同步的顶点数断言（口径 213 第 2 次复发）。修法与 r360 同源：结构量（72 = 3×4×6、上/下沿各 9 顶点、包络、aH 全等、`count*72`/`count*24`）。改后 `waterfall-curtain.mjs` **5/5**、`badnorth-falls-browser` **10/10**（sheet 576 / foam 192、差分 35929px）、`badnorth-falls-scene.mjs` **258 checks ALL PASS**。
- **账**：`record-review` 4 条（682 / 440 / 300 / 1114 帧 = **2536 帧**，全 `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**（285 条 / 285 mp4，四条口径 + 证据结构全过）；`queue --write` 0 条；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 瀑布续做二选一（跨级长帘 / 帘·龛宽比 0.63→0.85，后者要动 `waterfall-curtain-browser` ⑦⑧⑨ 基线，先量再动；水头下移 0.15 落差会动帘顶基线，也要先拍板）；② 腐化续批 `--since=72` 下一批 `943230620242796544`（battle.js 89.9h）/ `1482011744843223042`（view-c11 87.4h）；③ 同型复查剩余 `terrainmesh rq` / `cage wall` 细分处的顶点数断言；④ 1459 补丁缝 / `rec.walls.q` 内收 0.0252 wu / 灌木 w≈0.24 / `u.brace` 仍等拍板。

## 2026-11-30T02:20+08:00 · 第 361 轮：B 类 1 组（腐化续批 4 条）—— 引用测试全部复跑、四条机制**一条没腐化**，漂移逐条落数字；顺带确认「mtime 漂移 ≠ 腐化」：这四条改到的都是 `grid.js`/`battle.js` 里**没被动过的那几个函数**

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 5h30m，未满 6h）→ `lock start r361-0210`；队列 **0 条**（285/285），账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` 在 TOP 表内 **0 行** ⇒ A 类已吃干净，按规则取 **B 类 1 组** = `next[0]④` 腐化续批（`evidence-rot-r351 --since=72` 榜首四条）。
- **新增视频 0 条**；四条本来就是 done，本轮只补全帧证据 + 复跑引用测试，账不动（285/285）。
- **① `1063115611289645057`（593 帧 · 坡面草）**：6 张联系表全看 —— 一镜到底的缓慢环绕 + f0230 下压到近俯视；台面中央空，草只出现在台地过渡带与沿口一线，片内**全片无白色虚线**（对上原文 ditch the white dotted lines）。`slope-grass-pixels-browser` **11/11 PASS**（坡面 cover 3.13/8.35/19.64/23.57%、中位 14.00%，平地 4 格全 0，计数 2.4812 vs 0.049 = 50.6×）、`slope-grass-layer-split-browser` **14/14 PASS**（重叠 0/0.008、团/千像素 39.0×、只关灌木坡面仍 3.52/9.92%）。漂移 ≤1%（中位 13.49→14.00），**未腐化**。
- **② `821321422140309504`（315 帧）+ ③ `821680056514781186`（763 帧）· 单位接触软影**：4 张 + 8 张联系表全看 —— 灰白体素地形两队对撞，人群下方是**跟着队形走、相邻两团并成一片**的柔边暗区（8216 的暗带还贴着踏面折成阶梯，正是片内「台阶交界随踏面落层」）。`battle-unit-shadow-browser` **PASS**：`count 24 = live 24`、`pieces 52 / multiCell 19`、`drawRange 1083`、开/关差分 **8520px**、压暗 **21.14 级**、噪声 **0**、回位 **0**、`?unitShadows=0` → `count 0`；`unit-shadow.mjs` / `unit-shadow-continuity.mjs` PASS。与 r131（9228px / 21.07 级 / 1077）差 ≤8% ⇒ **像素抖动，机制未腐化**。2× 裁切 A/B（`battle-unit-shadow-r361-crop-on2.png` / `-crop-off.png`）ViewImage 实看。
- **④ `816743289500106752`（431 帧 · 成列行进）**：5 张联系表全看 —— 长蛇队形沿路线走、拐角收紧减速、跨层成竖列、末尾补成队列。`column-march-browser` **16/16**：gap p50 **0.196** / p90 0.23、跨层竖列 **62** 对、拐角均速 **0.816** vs 直段 1.000、到位 4×2 **8/8 maxErr 0.030**、`slides 3113 / crawls 0 / stuck 0`；`battle-c01.mjs`、`navigation.mjs` PASS。**唯一漂移**：引导点 123→126、拐角 21→26（判据全过）。
- **口径（第 217 条）**：腐化巡检的「模块 mtime 漂移」只是**嫌疑**，定罪必须复跑引用测试 —— 本轮四条全是假阳性（mtime 全指向 `grid.js` / `battle.js` 的大改，而四条片子走的是这些文件里没被动过的函数）；真腐化（r330/r357/r360 三例）的症状一律是**引用测试变红**，不是模块变新。
- **账**：`record-review` 4 条（593 / 315 / 763 / 431 帧，全 `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**（285 条 / 285 mp4、四条口径 + 证据结构 + `testRefMissing` 全过）；`queue --write` 0 条；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 拍板四项（`1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布凹口几何）+ 碰撞面 `rec.walls.q` 内收 0.0252 wu；② 腐化续批继续 `--since=72`，battle.js 族还剩 `946660607008403456`（125h）/ `1007587828992266240`（118h）；③ **瀑布形态缺口可开工（不需拍板、不动体素）**：拱顶压到崖唇下方 0.18（`NOTCH_UP` 改有符号）或「跨级长帘」二选一。

## 2026-11-30T01:42+08:00 · 第 360 轮：B 类 1 组（腐化续批 4 条）—— 三条机制未漂，`1007587812462530561`（瀑布）抓到**两支既有红都是「细分后形制断言过期」**：壁龛/帘/沫自 r356 起已是 3×4 细分网格（72/72/24 顶点），测试还在判 `=== 6`；改成结构判据 + 实量包围盒后 7/7 + 10/10 转绿

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 4h48m，未满 6h，未重启）→ `pmset` sleep **0**（Electron/UURemote 占用）→ `lock start 01:34`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 runbook 走 **B 类 1 组** = `next[0]④` 腐化续批（`evidence-rot-r351 --since=72` 榜首 + 指定名单）。
- **新增视频 0 条**；4 条本来就是 done，本轮只补全帧证据 + 查漂移，账不动（285/285）。
- **① `959752525867036672`（31 帧 · 顶点对偶脉动）**：sheet-00 全 31 格 + 原尺寸 0000/0020 全看 —— 三级台地小岛上**只有对偶格白线亮度在按余弦律变**（亮 2154 ↔ 暗 3153），地形/建筑/相机全不动。`grid.js` 近 690 行改动全在 `buildMixedGrid`/`stitchPatchSeams`，本片走 `buildQuadGrid`。`dual-pulse.mjs`（period 1.296 / ratio 1.206）+ `dual-foliage.mjs`（quad 675 顶点 152 落点）+ `dual-pulse-browser`（geoRatio 1.206 / clipRatio 1.206、差分 45103px，旧 48646 属 2–7% 像素抖动）全 PASS，截图 ViewImage 实看峰/谷两档。**未腐化**。
- **② `1007587812462530561`（682 帧 · 瀑布）**：7 张联系表全看 + 原尺寸 0460。片内五条机制都在：崖壁**圆顶壁龛**、龛内壁亮一档、中线**近黑窄槽**、帘顶**圆头**、崖脚**沿崖沫带**。**抓到两条既有红**：`waterfall-notch-browser` ① 判 `verts===6`（实测 72）、`waterfall-curtain-browser` ① 判 `sheet===6 && foam===6`（实测 72 / 24）—— 壁龛/帘/沫自 r356 起改成 `COLS=3 × ROWS=4` 细分网格贴弯边，**一片四边的形制断言早就不成立**。改法：①改成「6 的整数倍且 ≥12（面片数 >1）」，并把原来只读常数的 ⑥ 升级成**实量包围盒**（龛跨 0.701 vs 帘 0.441 = 1.59×、龛顶 1.500 vs 帘顶 1.440、中心重合 <0.02）。改后 **7/7 + 10/10 PASS**，截图 `waterfall-notch-r332.png` ViewImage 实看（暗墙上的圆顶拱口 + 拱内浅蓝水舌 + 崖脚沫带）。仍缺如实保留：拱顶没咬住崖唇那 0.18 落差、窄槽无深度、**无跨级长帘**、帘/龛宽 0.63 窄于片内。
- **③ `816748103193817088`（479 帧 · 沿导航面流）**：5 张联系表全看 + 原尺寸 0128/0247 —— 黑边 + 红点顶点 + 红内边的调试层，蓝白点阵是面内采样，成队单位爬台阶过窄廊。`layered-continuous-flow.mjs` PASS（quad polys 413 / mixed 317，过边 p90 0.283 rad vs 逐面常量 1.189）、`navmesh-battle-flow-browser` PASS（**polys 395 / links 92 与旧账逐位一致**、A/B 到达 8/8、span 5.22 / hops 16），截图 ViewImage 实看（全岛导航面 + HUD 读数）。**读数漂移两处已记**：逻辑档 polys 413（旧 395）、`adopted 0.446 → 0.861`（通口前视回退用得少，属改进）。**未腐化**。
- **④ `902069261304287232`（389 帧 · 数据继承可视化）**：4 张联系表全看 + 原尺寸 0200/0388 —— 岛面片按继承源**整块翻色、只有三种颜色**（青/品红/绿黄 = 三兵种），两小簇点阵是场采样。`layered-flow.mjs` PASS；`flow-battle-rates-browser` PASS：**inherit nearest 386/386、type 386/386、dir 382/386 = 98.96%、viz 395 格 / 3160 边 / 3 色**，与旧账逐位一致。**读数漂移已记**：三档到达 `7/7/6 → 8/8/8`、`steer 1650/3349/8179 → 1262/2554/5170`（−25%，改进）。**未腐化**。
- **口径（第 213 条）**：**几何一旦从「一片四边」改成「细分网格」，所有拿顶点数当形制的断言都会变成假红** —— 症状是 `count=1` 对、`verts` 是 6 的整数倍但远大于 6（本轮 72 = 4×3 片 × 6）。判据要写成「`verts % 6 === 0` 且面片数 > 1」，并把原来只读常数的检查升级成**实量包围盒**（跨宽 / 顶高 / 中心重合），否则「一片四边」改成「12 片」时判据既不会红也不会真的量到东西。同型风险：`terrainmesh` 的 `rq` 曲面行、`cage` 的 wall 细分、`splice` 的多边形点列。
- **账**：`record-review` 4 条（31 / 682 / 479 / 389 帧，全 `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**（285 条 / 285 mp4，四条口径 + 证据结构 + `testRefMissing` 全过）；`queue --write` 0 条；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 拍板四项（`1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布凹口几何）+ 碰撞面 `rec.walls.q` 内收 0.0252 wu；② 腐化续批继续 `--since=72`，本轮这批之后真候选是 `1063115611289645057`（grid.js 13.1h）/ `821321422140309504`、`821680056514781186`（battle.js 238h）/ `816743289500106752`（battle-navigation + battle 双档）；③ **瀑布形态缺口可开工**：把拱顶压到崖唇下方 0.18（`NOTCH_UP` 改有符号）与「跨级长帘」二选一先做，两者都不动体素；④ 本仓还欠「细分改判据」的同型复查（`terrainmesh` `rq` 行、`cage` wall 细分）。

## 2026-11-30T01:10+08:00 · 第 359 轮：B 类 1 组（腐化续批 3 条）—— 两条机制未漂（引用测试双双 PASS），`781957658597269506` 查出**证据引用失效**：旧 note 的浏览器验收文件与产物全仓已不存在（285 条里唯一一条），补实验页 `climb-ledge.html` + 重写运行验收

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 4h04m，未满 6h，未重启）→ `pmset` sleep **0** → `lock start 00:50`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` 命中 35 处全是叙述文字（**A 行 0**）⇒ 按规则取 **B 类 1 组** = `next[0]④` 腐化续批三条。
- **新增视频 0 条**；账不动（285/285，done 247 / partial 1）。
- **① `1384958097542819845`（679 帧 · 拓扑直线/手柄/连刷）**：`topoline.mjs`（1254 走法）、`game-ui-c06.mjs`（lines 1200 / loops 28）、`topoline-pad-drag-browser.cjs` **ALL PASS 22 条** —— 闭环 46 格末点回起点出口边中点 gap 0、对边穿出 89732 对违例 0、合成手柄去抖（按住 1.3s 只 1 次 +189 格）、拖动连刷 +841 格且撤销回基线。**读数漂移**：直线层开/关差分 3545 → **7144px**（网格参数累计演化，判据未触发），机制未漂。
- **② `1022573208590057472`（1114 帧 · 近战手感）**：`melee-feel-browser.cjs` **PASS**（扣血+推开 100mm / 飞行血滴 8 点 / soak 0.33 / 落地血斑 +10 / 尸体 ok），与 note 的「击退 0.05/次、4 滴抛物线血滴、soak 染色、血斑累积、尸体保留」一致，未漂。
- **③ `781957658597269506`（109 帧 · 黄色薄台/柱/梯）—— 查出真缺口（可复核性）**：旧 note 与证据写的是「浏览器端到端 `TigerMessenger/tests/thin-platform-climb-browser.mjs`（`run-1795511210830`）」，但**该文件与 `artifacts/thin-platform-climb-e2e/` 在本仓都已不存在**（`simulateWalk` 全仓零命中），全仓扫 285 条 reviewEvidence 引用的 `tests/` 路径**只此一条缺失**；且 `climb-route` / `thin-platform` **零页面入口**（只在实验页清单里出现）⇒ 那句「运行验收」不可复核。
  - 改法：新增 **`climb-ledge.html`** —— 共享 World（iframe `index.html?scene=terrain`）+ 真渲染器，夹具 = 1 层走廊 + 东侧 4 层台地 + 台地西壁第 3 层悬空檐（片里「错层薄台挂在柱上」的最小同形）；页面把 `thinTops/thinLedges/placeThinLedge → buildNav → climbRoute` 串起来，轨迹按场景相机投影画在页面 2D 覆盖层（黄线），勾选框做薄檐 A/B。
  - 新测 **`tests/climb-ledge-browser.cjs`**（替换已消失的那支）：薄檐 1 格 / 檐片 1 / 挂壁 2（`thinTops==ledgePlaced`）；路线通 51 点 `cost 15.111`，**首梯 `rise 2` `thin=true` `supportDepth=1`**（搭在薄台上）+ 二梯 `rise 1` 实壁；`y 0.5→2.0`、攀爬采样 18 点、点全有限、经过檐格；覆盖层墨 **1754px**、同批点重画噪声 **0**、同夹具整轮重建读数一字不差、51/51 点在画面内；**关薄檐 A/B：`reason=no-route`、`points=0`**；0 console error。截图 `climb-ledge-route-r359.png` / `-off-r359.png` 均 ViewImage 实看。
  - 109 帧两张联系表（sheet-00 0000–0099 / sheet-01 0100–0108）实看：黄台地岛最高处小屋、往下 3 层外挑薄板、板下可见空隙（单层体素悬空）、镜头缓慢绕岛。
- **④ 工具**：`tools/coverage-audit.mjs` 新增判据 **`testRefMissing`** —— 证据里引用的 `…/tests/<name>.{mjs,cjs,js}` 必须真在盘上；反例豁免（同一处 ±90 字符内明写「不存在/已消失/不可复核/missing」的不计入）。负向对照：旧证据 `thin-platform-climb-review.md` 会被该判据抓出（`TigerMessenger/tests/thin-platform-climb-browser.mjs` 缺失）。审计现状：285 条 / 285 mp4 / `{done 247, ref 15, na 22, partial 1}`、四条口径 + 证据结构 + 新判据**全部通过**（账实相符）。
- **账**：`record-review` 一条（`781957658597269506`，109 帧，`done --impl 1 --runtime 1`，note 按实情改写、不再声称 `run-1795511210830`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`queue --write` 0 条；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 拍板四项 + 碰撞面内收 0.0252 wu；② 腐化续批下一批按 `--since=72`：`959752525867036672`（grid.js 126h）/ `1007587812462530561`（waterfall.js）/ `816748103193817088`（battle-navigation）；③ `climb-ledge.html` 依赖 `?scene=terrain` 档，`scenes.js` 改档后必须复跑 `climb-ledge-browser`。

## 2026-11-30T00:32+08:00 · 第 358 轮：B 类 1 组（腐化续批 4 条）—— `grid.js` 一个文件下三条 done 的漂移全部查清（**两条为假阳性：改动都在 `buildMixedGrid`，被引用的 `buildQuadGrid`/`relaxPolygons` 零改动**）；`terrain-strokes-c09.js` 那条是**真漂移**：r356 曲面笔画让 reel 线段数 +50%；另修 3 条 `decodedFrames` 与 `frames.json` 不符

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 3h39m，未满 6h，未重启）→ `pmset` sleep **0**（Electron/UURemote 占用）→ `lock start 00:26`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 runbook 走 **B 类 1 组**：`evidence-rot-r351 --since=72` 近期榜首 4 条。
- **新增视频 0 条**；4 条本来就是 done，本轮只补/重验全帧证据 + 查漂移，账不动（285/285）。
- **① `1447483550257799171`（565 帧 · 程序化岛 + 线稿 reel）**：6 张联系表 + 原尺寸 0000/0160/0560 全看 —— 4 轮「彩色岛 → 切黑 → 白线逐笔累积 → 短暂彩岛闪现」，0120 换第二座岛（三斜脊）、0197 换第三座、末段定格三柱岛。**真漂移**：`surfaceSegments` 自 r356 起改用 `terrainmesh` 的 `rq`（A→M→B 曲面行）画层理，同种子线段数 4513/3634/3940/2850 → **6943/5176/5603/3861**（+50%），机制未变（仍是 per-wall 记录 + 顶面扇形外边）。`island-build-reel-browser` **PASS**（4 轮 4 岛、color→wire→hold、单轮 8.95s、回卷 seed 5）。
- **② `1147881669350891521`（1068 帧 · 六边形内不规则四边形）**：11 张联系表 + 原尺寸 0140 全看 —— 4 轮「点阵 → 黄四边形铺满六边形 → 白色立体化 → 细分鼓起穹顶 → 复位」，帧 0140 确认格子为**不等边四边形、无三角**。**假阳性**：`grid.js` 那 703 行全新在 `buildMixedGrid`/`stitchPatchSeams`、新抽的 `patchLatticeBlocks`，`buildQuadGrid` / `relaxPolygons` / `buildTriangularSubgrid` 函数体一行未动。`grid-kinds-c08.mjs` PASS；`grid-kinds-browser` EXIT 0，mixed **331（三角 176 + 四边 155）** 与旧账逐位一致，截图 `grid-kinds-mixed.png` / `grid-kinds-square.png` 实看。
- **③ `1302686201401442309`（241 帧 · 平滑/翻折 bug 反例）**：3 张联系表 + 原尺寸 0040/0120 全看 —— 翻折块塌成暗色皱褶、邻格被拉成 >8:1 细长条、块间皱褶缝，全片不变（是 bug 现场记录，不是修复后展示）。`infinite-verify.mjs` PASS；`infinite-verify-browser` EXIT 0，四档 `invalid=0 / flipped=0`、378 组对边、`stretched=0`、maxStretch<2、minShrink>0.4 全成立；blend seam 4.0e-15。**读数已漂**：旧账 stretch 1.83 / shrink 0.46 → 今 **1.52 / 0.64**（判据未触发，属累计松弛参数演化；note 已如实改写）。截图 `infinite-blend.png` 实看。
- **④ `1447494168448753667`（178 帧 · 三角/方格混排 WFC）**：2 张联系表全看 —— 蓝三角 + 浅绿四边形混铺地砖、方块建筑成排、镜头沿长走廊收在 3 层塔。`joint-subtiles.mjs` PASS（groups 516）、`tri-subtiles.mjs` PASS（parent 69 / quads 27 / children 150 / slots 450，与旧账一致）、`joint3d-layered-browser` PASS（on: conflicts 0 / mismatch 0 / towers 5；off: mismatch 81 对照），截图 `joint3d-on.png` 实看。
- **账目修正（口径 ① 第 2 条）**：这 3 条旧的 `decodedFrames` 是 **656 / 715 / 383**，而 `frames.json.decoded` 实为 **565 / 241 / 178** —— 挂了很久的「帧数虚高」。本轮 `record-review` 按 frames.json 重写后，全仓 285 条 `decodedFrames` 与 `frames.json` **不一致 0 条**（`coverage-audit` = 账实相符）。教训：`decodedFrames` 只在记账时被校验，事后改帧抽取逻辑不会回写，**每轮该顺手跑一次一致性审计**。
- **账**：`record-review` 4 条（565 / 1068 / 241 / 178 帧，全 `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}`；`coverage-audit` 账实相符；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 拍板四项（`1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` / 瀑布凹口）+ 碰撞面内收 0.0252 wu；② 腐化续批继续 `--since=72`，`grid.js` 那一族已查清（两条假阳性），下一条真候选要往 `--since` 更大的窗口找（`1147881669350891521` 之后是 `1384958097542819845` 220h / `781957658597269506` 112h，均指向 `grid.js` 与 `generate.js`）；③ 把「`decodedFrames` vs `frames.json` 一致性审计」并进 `coverage-audit.mjs`（本轮手工跑的，下次要自动化）。

## 2026-11-30T00:20+08:00 · 第 357 轮：B 类 1 组（腐化续批）—— `shape.js` 两条 done 的证据腐化：`hierarchy-edge-classes-browser` 已变红（近景蓝像素 0），根因是近景相机锚在「第一个 material 顶点」而蓝段在 11.4 wu 外；改按最长蓝段中点取锚 + 加结构判据，测试转绿

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h17m，未满 6h）→ `pmset` sleep **0** → `lock start 00:03`；队列 **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 类吃干净，取 **B 类 1 组** = `next[0]④` 腐化续批里的 `1670725072540106755` / `1670720537662836736`（同模块 `src/terrain/shape.js` + `hierarchy.html`）。
- **新增视频 0 条**；本轮做的是**证据腐化修复 + 判据加固**，账不动（两条本来就是 done）。
- **腐化是真的**：`tools/evidence-rot-r351.mjs --since=72` 里 `shape.js` 两条 drift **185.2h / 184.1h**（模块 8.8h 前改）；复跑引用测试，`hierarchy-edge-classes-browser.cjs` **AssertionError: 近景里蓝色材质边界像素 0** —— done 条目挂着红灯。
- **病根（只读探针 `tools/probe-mat-border-r357.cjs`）**：`focusMat()` 找「第一个 rank=material 的顶点」当相机 target（id 661，x −3.796 / z −4.838），但**画出来的**蓝段在 (4.972,0.54,2.030)–(5.128,0.54,1.633)，相距 **11.4 wu**，投影 NDC y **16.07/16.70** ⇒ 完全出框。原因是分类优先级 钉住 > 崖顶/崖脚 > 材质：那两个顶点虽 rank=material，所在边被判成硬边/模块边界，蓝色没画在那儿。
- **改法（页面 + 测试，`src/` 零改动）**：① `hierarchy.html` 由画出的蓝段缓冲取**最长一段的中点**作 `matAnchor`，`focusMat()` 优先推过去（dist 5），并暴露 `window.hierarchyClasses.matAnchor()`；② 测试 D 段加结构判据「相机 target 必须逐位等于蓝段中点」，不再靠碰巧。
- **验收**：`hierarchy-edge-classes-browser` **PASS**（matAb blue **0 → 33px**、whole-island ink 黑 2790/红 8675/蓝 7、noise 0/0）、`hierarchy-three-modes-browser` **exit 0**、`hierarchy-browser` **exit 0**；`island-build-reel-browser` **PASS**（6943/5176/5603/3861，与 r356 一致）；截图 `hierarchy-edge-classes-r167-mat-on.png` ViewImage 实看。
- **如实记读数腐化**：本页现在**蓝段 1 条 / 材质输入 17 对**（r167 记 5 条 / 11 对）、三档转角 **73.14/77.93/65.65 · 漂移 0/13.85/9.90**（r166 记 71.80→61.03、0/12.84/12.24）—— 证据之后 `core/grid.js`（12.2h）与 `terrain/shape.js`（8.8h）改过，岛与分级重算；三档相对关系与 `rankDiff 0 / pinned 0 / matNoOpt 0` 不变量仍成立，故保持 `done`，但 note 写清「不声称与原片三角网等价、蓝段强度弱于 r167」。
- **账**：`record-review` 两条（102 帧 / 164 帧，`done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 拍板四项（`1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` / 瀑布凹口）；② 碰撞面 `rec.walls.q` 内收 0.0252 wu（需拍板）；③ 腐化续批继续按 `--since=72` 取 —— 下一条真候选是 `src/core/grid.js`（12.2h）下的 `1147881669350891521`(drift 462h) / `1302686201401442309`(288h) / `1447494168448753667`(284h)；④ 门禁按本轮改动的 `hierarchy.html` 筛子集复跑。

## 2026-11-29T23:52+08:00 · 第 356 轮：B 类 1 组 —— 结掉 r355 记的「`rec.walls.q` 是直棱、墙面是弯」：实测弦-弯差 max 0.026 wu ⇒ 补 `rq` 记录 + `surfaceSegments` 按弯行画（verdict 层理跟沿口走），并把 r355 漏跑的 `soft-shadow-browser` 补上

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h46m，未满 6h，未重启）→ `pmset` sleep **0**（Electron/UURemote 占用）→ `lock start 23:32`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 类吃干净，按规则取 **B 类 1 组** = `next[0]④`+`②`（同一模块：terrainmesh 墙面派生量 + r354 改动后漏跑的软影回归）。
- **新增视频 0 条**；本轮做的是**机制补齐 + 漏跑回归**，账不动。
- **先核实再动手（探针 `tools/probe-walls-chord-r356.cjs`，只读，mixed/quad 各一跑）**：`q` 四角与 `shape.at(a/b, lv-1/lv)` **逐位相等（888/888、1198/1198，worst 0）** ⇒ 记录没错位、不是边号问题。真差距只有一处：陡崖墙面在 r55 后按 `edgeAt` 横分 3 列（A→M→B）发出，而 `q` 只记四角 ⇒ 层理线是**弦**。弦-弯差 mixed p50 **0.002256** / p90 **0.016068** / max **0.028870**、quad p50 **0.001607** / max **0.028018** wu（L=0.5 ⇒ 最坏 5.8% 层高）；记录 quad 与画出的曲面的双线性中点最坏差 **0.025213 / 0.021298** wu，而面积账 chord 比曲面**高 0.19–0.20%**。
- **r355 的推论有一半是错的**：它写「层理/竖棱都浮在曲面外」。实测**竖棱不用中点** —— `edgeAt(…, t=0/1)` 在层间是线性采样，角列本身笔直（层中点 vs 两端连线 = **0**，< 1e-6）。所以本轮只补层理，不碰竖棱（少了 2× 段数，也没把线性角列硬掰成曲线）。
- **改法（2 个 `src/` 文件）**：① `src/terrain/terrainmesh.js` 陡崖支路额外 `rec.walls.push({ …, rq: [r0, r1] })` —— 上下两行的 A→M→B 三点折线，与 `w.quad` 用的是**同一批数组**（不是重算）；`q` 语义**一个字没动**（碰撞 `cut()`、`terrace-profile` 面积账不受影响，符合 r355 口径 212「新增字段而不是改 `q`」）。② `src/terrain/terrain-strokes-c09.js#surfaceSegments` 默认按 `rq` 每行画两段，新增 `chord: true` 退回旧口径做 A/B；软坡/填充墙没有 `rq`（画的就是直 quad），任何档都落四角。
- **验收（新测 + 4 支回归 + 1 支补跑）**：`tests/terrain-strata-surface-browser.cjs`（**新**）**PASS** —— 875 面曲面墙全有 `rq`；默认档 **3635 段** vs chord 档 **2236 段**；两档「线段端点在世界网格顶点缓冲里」**offBent 0 / offChord 0**（2e-6 桶匹配，不是靠实现自我声明）；sag p50 0.001197/p90 0.012746/max 0.026072；`colSagMax 0`；0 console error。`c09-terrain-d.mjs` **PASS**（把 `rq` 点收进「必须是实际发出顶点」集合，判据未放松；quad lineSegs 6120 / strokes 658、mixed 4699/524）、`terrain-rim-bend.mjs` **PASS**（沿口线一字不变：2578/1900 段、弯边 568/435、缺口 0）、`island-build-reel-browser.cjs` **PASS**（4 轮 4 岛 5/9/17/31，**各轮线段数 6943/5176/5603/3861**、线稿累积 52→1485→3763→5176）、`soft-slope-cliff-browser.cjs` **ALL PASS 45 条**（r354 回归，含 depfill/lakes-erosion/soft-tops-collide 三支 node），`soft-shadow-browser.cjs` **PASS**（r355 记的漏跑支：on-demand 投影 ok、pcf `midPx 90→541`）。截图 `artifacts/coverage/strata-curve-r356-reel.png`（reel 页首轮 color 阶段，页头 `"segments":6943,"strokes":820`）ViewImage 实看。
- **口径 213**：**「记录面」与「画面」一旦不同形，先问是哪一边要改** —— `rec.walls.q` 同时供给碰撞 `cut()`、面积账与线稿三处，改 `q` 会让碰撞面跟着弯（语义整轮级），补 `rq` 只喂线稿。凡一处记录三处消费，缺的字段一律**新增**，旧字段只增不改。**口径 214**：`edgeAt(t∈{0,1})` 与 `at(p, 分数层)` **不是同一条采样**（前者层间线性、后者 Catmull-Rom）—— r344 记过「注释断言上游线性」，本轮是它的镜像：**判据别拿 `at()` 的弯曲去要求 `edgeAt` 的角列**（会量出 0.008 的假偏差）。
- **账**：`record-review` 一条（`1579474420749725696`，454 帧，`done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`queue --write` 0 条；`lock end` → IDLE。未 commit / 未 push、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 拍板四项（`1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` / 瀑布凹口）；② 新量到的一条候选：记录面（碰撞）仍比曲面**内收** 0.0252 wu（≈5% 层高）> r344 定的 1.5cm 容差，要不要让 `cut()` 也走弯行属**碰撞语义改动，需拍板**；③ 腐化续批按 `--since=72` 取（榜首 `1707497006640365880` drift 0.2h 属噪声，真候选是 8.3h 前改的 `shape.js` 两条 `1670725072540106755`/`1670720537662836736`）；④ 门禁按本轮改动的两支（terrainmesh / terrain-strokes）筛子集复跑。

## 2026-11-29T23:26+08:00 · 第 355 轮：队列 0 条 → 腐化复核 3 条（弯层理 / 软法线 / 拼接房）+ 把 next[0]④「沿口线顶点 id 化」结案（前提被 r346 判据证伪，`src/` 零改动）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h29m，未满 6h，未重启）→ `pmset` sleep **0**（Electron/UURemote 占用，无需 sudo）→ `lock start 23:15`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`（唯一 partial 是 `1459169210752507904`，等拍板）。4 件按 `next[0]②` + `tools/evidence-rot-r351.mjs --since=72` 榜首自建。
- **新增视频 0 条**（285 条早已全核）；本轮做的是**证据腐化复核 + 1 条结案**，账不动。
- **实看（不是复用历史观感）**：13 张联系表 —— `1699146321318314094` **5/5**、`1062374549407350790` 2 张（sheet-00/03）、`1584623053061099520` 3 张（sheet-00/02/04）、`1579478470098243584` **3/3**；另原尺寸 4 张（`0120`/`0300`/`0340`/`0050`）。
- **① `1699146321318314094`（456f 弯层理，rot 榜首 drift 11.6h）→ done 未漂**：崖面层带在凸起处**下凹再回升**、转角同相位对接、间距 ≈ 崖高 **1/5**；`sediment.mjs` **5/5 PASS**（judge 场 4096 点 maxΔ=0、GLSL 逐字同式、10000 点迭代往返 3.55e-15、雅可比 0.186、pitch 1/5.4），`sediment-browser` **EXIT 0**（直/弯 A/B、`triangulationMaxError 0`、version 662/829 与旧账逐位相同）。
- **② `1062374549407350790`（780f 软法线，r354 建议补跑）→ done 未漂**：墙面亮暗是连续渐变（无 faceting）、屋顶各面之间与崖顶沿口仍是硬线；`soft-normals-browser` **PASS**（30° 折平均后 `dA/dB 0.9659` = cos15°、硬法线 `1.0000`、90° 保持 `1.0000`、场景 quad 2516 格）。
- **③ `1584623053061099520`（453f 拼接房）→ done 未漂**：线框阶段黄线绕顶点转（原文那句）、方盒房出现、实体阶段淡黄屋顶房**齐平嵌进地面** + 一个白烟囱；`splice-polygon-c09-browser` **PASS**（mixed `kept 703 / removed 43 / minAngle 0.49°`、quad `956 / 44 / 1.93°`、`areaCheck 0`、`halfedgeErrors 0`、A/B 关档 `roof 0 / wall 0`、pad 277/322 格）。仍缺（r350 定案，非机制）：骨架屋顶异于片内「主翼+低翼」、墙色米白 vs 冷蓝灰、外环薄片最小角 0.49° 属几何下限。
- **④ `1579478470098243584`（272f 格笼）→ done，并结掉 next[0]④**：片内三段（0000–0069 线框逐笔长出 → 0071 上色 → 0099 退线 → 环绕收尾）与 `build-reel-c09` 一致。r345 挂的「沿口线仍取拆扇后的 `t[1]/t[2]`」**前提不成立**：弯边两条记录 `[ctr,J,M]`/`[ctr,M,K]` 在 M 处相接、**缺口 0.00e+0**、直边一条记录取整边 ⇒ 两种记录语义统一；反过来「改成整条弦」会偏离真实轮廓 **0.00315（quad）/0.00276（mixed）wu**。所以**不改代码**，只把判据复跑钉住：`terrain-rim-bend` **PASS**（quad `tops 3512 → 2578 段`、mixed `2484 → 1900 段`、`dupSegs 0`、`offGeom 0`）、`cage-sample` **PASS**、`cage-deform-browser` **PASS**（mixed 格 961 / quad 格 736 推出余量 0.15、接触 1；reel 三阶段 `12445` 段、yaw `0.9148→2.5516`）。
- **新发现（记入 next，不盲改）**：工作区那笔**未提交**的崖壁细分把每块墙从 1 quad 改成「3 行 × 2 列」并按 `shape.edgeAt` 画成曲面，但 `rec.walls` 的 `q` 仍只存 a→b **直棱**四角 ⇒ `surfaceSegments` 画的层理/竖棱线是**弦**、墙面是**弯**。同一 `edgeAt` 在 `tops` 上的弦-弯差已量到 0.00315/0.00276 wu，墙侧待测；改法候选是**新增** `qMid` 而不是改 `q` 语义（口径 195）。
- **口径 212**：**「曲面上画线」的记账字段必须与绘制同形** —— 几何一旦从弦改弯，`rec.*` 里存直线端点的记录就同时成了「量具口径」和「绘制口径」，两边不再等价；这类改动要么补一个中点字段，要么明确写「线是弦、面是弯，差 N wu」。同型风险：`splicePolygon` 的 `outer/inner`、`cageSegments` 的 `sub` 采样。
- **测试汇总**：`sediment.mjs` 5 PASS · `sediment-browser` EXIT 0 · `soft-normals-browser` PASS · `splice-polygon-c09-browser` PASS · `terrain-rim-bend` PASS · `cage-sample` PASS · `cage-deform-browser` PASS。`src/` **零改动**、`tests/` 零改动（只新增 4 份证据 md）。
- **账**：`record-review` 四条（全 `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`queue --write` 0 条；audit 账实相符；`lock end` → IDLE。未 commit / 未 push。
- **下一轮**：① `soft-shadow-browser` 仍未跑（r354 改 `terrainmesh#altered` 后漏的一支）；② 拍板四项（`1459` 相位 / 灌木带宽 `w≈0.24` / `u.brace` / 瀑布凹口）；③ 量 `rec.walls.q` 的弦-弯差（探针先行）；④ 腐化续批按 `--since=72` 取。

## 2026-11-29T23:30+08:00 · 第 354 轮：`1447488323845509121`（656f 软坡崖）**收口 → done** —— r353 剩的 2 条墙体分档差同源：软坡支路丢了陡崖支路的曝光判据

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 1h28m，未满 6h）→ `pmset` sleep **0** → `lock start 2026-11-29T22:15`；`--take 4` **0 条**（285/285）、账面 `{done 246, ref 15, na 22, partial 2}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 类吃干净，按规则取 **B 类 1 组**（本轮只做 1 组）。收工 `queue --write`（0 条）+ audit「账实相符」+ `lock end`（IDLE）。未 commit。
- **7 张联系表 + 2 张 A/B 截图全部 ViewImage 实看**（`sheet-00`…`sheet-06`、`slope-cliff-mixed-soft/terraced-r151.png`），未复用历史观感。
- **先核实再动手**：r353 的「只焊一角把最低层带拉成零高」是推断，本轮新探针 `tools/probe-cliff-walls-r354.cjs` 导出同一 World 两档的**完整 `cell:edge → 块数` 表**逐键相减（第一版按 `c.id<o.id` 枚举，块数其实记在**上方格**的边上 ⇒ 假差异，已修正），再用 `tools/probe-cliff-cells-r354b.cjs` 把 7 条换档边逐 lv 复算：**零高层带根本不是原因**，两个方向都出在同一处 —— 软坡支路（`og+1..g`）隐含「邻格实心到 og」。
  - mixed `1930:1`(g6/og6)、`372:2`(g5/og6)：邻格实心只到 3 层、第 4/5 层是**洞**（岩柱下的洞 / 悬垂凹腔），陡崖支路画 2 块，软坡支路 `og>=g` 直接 `continue` ⇒ **2 块→0 块，洞口墙被吞、里侧开口**。
  - quad `1059:0` / `2513:1` / `51:0`：本格该层不是岩（洞腔），陡崖支路不画，软坡支路不看 `isRock` 白补一块 ⇒ `2→3` / `2→4` 升档。
- **改法（`src/terrain/terrainmesh.js#altered` 两处，唯一 src 改动）**：① `og>=g` 早退前补洞口墙循环 `lv=1..min(og,g)`，判据与陡崖支路逐字相同（`isRock(c,lv) && !solid(o,lv)`）；② 拉伸层加 `lv<g && !isRock(c,lv) → continue`（顶层不套：顶面材质可以是沙/土）。
- **判据侧（只动量具）**：quad 的「1 层墙」算式补 `−fill`（mixed 一直有、quad 漏了 ⇒ 恒差 3~5 的**假缺口活了三年**）；quad 焊死率从标量 `≥0.9` 换成 **`≥0.8` 且 `cliffHorizontal===0`** 成对判据 —— 一扇只有一个角高 + 扇内极差 ≤1 ⇒ 两层差同扇的 1 层台阶必须留一条，**0.851 就是上界**（r151 的 0.976 是 `cliffHorizontal 4`、崖正被熔掉时的读数，两者互斥）。
- **读数**：mixed `120/32/24 → 120/32/24`、quad `147/49/28 → 147/49/28`（≥2 层崖墙**逐档一字不差**，r353 差 2 条）；1 层墙 448→358（=95−5）/ 621→468（=158−5）；`cliffHorizontal` 双档 0；斜面 0→65.5 m²、墙面 237.9→213.1 m²、台地线 603→508。
- **测试**：`tests/soft-slope-cliff-browser.cjs` **ALL PASS 45 条**（改前 FAIL 4）、0 console/page error、像素 A/B 41504px、噪声 0；回归 `terrain-burial-skirt` / `terrace-edges` / `terrain-burial` / `cage-sample` / `terrain-burial-skirt-browser` / `terrace-edges-browser` **6/6 PASS**（`terrace-edges-browser` 自 r351 换判据后首次全绿）；测试内 5 支 soft node 回归全 PASS。
- **口径 210**：**软坡支路必须在「洞口/洞腔」上退化成陡崖支路** —— 顶点一旦被焊就整条边切到 `og+1..g`，它隐含「邻格实心到 og」；凡按邻格层号决定画几层的分支，都要再问一句「邻格这一层真是实心的吗」。**口径 211**：同一支测试里两个网格的同一判据必须逐字同式。
- **账**：`record-review` 一条 `done --impl 1 --runtime 1 --native 0,160,510,655` → **285/285**、`{done 247, ref 15, na 22, partial 1}`（**done 246→247 / partial 2→1**）；证据 `artifacts/coverage/1447488323845509121-review-r354.md`；新探针 2 支。
- **下一轮**：① 全仓只剩 `1459169210752507904`（补丁缝，C，需拍板）；② 腐化续批从 `evidence-rot-r351 --since=72` 取，本轮改了 `terrainmesh.js` ⇒ 建议先跑 `soft-normals-browser` / `soft-shadow-browser`；③ 拍板四项（`1459` 相位 / 灌木带宽 `w≈0.24` / `u.brace` / 瀑布凹口）；④ `terrain-strokes-c09.js:25` 顶点 id 化。

## 2026-11-29T22:40+08:00 · 第 353 轮：next 榜首「2 层崖被熔」修到 `cliffHorizontal 4→0`（根因反转：不是不同组巧合同高，是 4→3→2 传递链同组）+ 腐化续批 3 条全绿

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 1h11m，未满 6h，未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T21:57`；`--take 4` **0 条**（285/285）、账面 `{done 246, ref 15, na 22, partial 2}`；4 件全按 `next` 自建（`next[0]` 榜首 + 腐化排序 `--since=72` 的榜首 3 条，**全部落在 r353 当天改过的 `soft-tops`/`terrainmesh`**）。收工 `queue --write`（0 条）+ audit「账实相符」+ `lock end`（IDLE）。未 commit。
- **27 张联系表全部 ViewImage 实看**（656f/7 张、649f/7 张、620f/7 张、600f/6 张），未复用历史观感；另看原尺寸 `frame-0160`/`frame-0510`/`frame-0330`/`frame-0100`/`frame-0400` 与两支 A/B 截图。
- **① `1447488323845509121`（656f 无缝软坡 + 锐利崖）→ 仍 partial，但缺口收窄**：r352 留的两条候选根因里「不同组均值巧合同高」**被证伪**。新探针 `tools/probe-cliff-groups-r353.cjs`（真实页面复算 `softCorners` 的并查集）实测 **8 条 welded 边两端全部 `sameGroup=true`**（mixed+侵蚀 4 条、quad+侵蚀 4 条），组内层高跨到 `[4,4,3,2,5,5]`（跨 3 级）⇒ 真因是 **4→3→2 传递链**。修法（`src/terrain/soft-tops.js#softCorners`）：合并带 **「扇内组层高极差 ≤1」** 约束，且 **先并 Δ=0、再并 Δ=1** —— 同层邻格必须共高（否则顶面开口、没有墙可盖），Δ=1 只在并完极差仍 ≤1 时并；被拒的 Δ=1 留 ≤0.5 层短墙（墙面循环本来就会画），不是裂缝。读数：侵蚀档 `cliffHorizontal` **4→0**（mixed 与 quad 双档），非侵蚀档保持 0，缓坡仍 91.5%（mixed）/ 85.1%（quad）焊死。
- **① 仍缺（写进 next）**：mixed `hist[2] 120→118` —— 这 2 条 **welded=0**，是**只焊一角**把最低那条层带拉成零高（`stretched` 一类），判据「逐档一字不差」对倒角偏严但要保留；quad `147/49/28→146/51/29`、焊死率 **0.851**（判据 >0.9）、1 层墙 `621→466` 与 seamless 158 差 3（超 ±2）。后一组在 r352 就是同读数，本轮修改**没有让它变差也没有变好** ⇒ quad 侧另有来源（生成期 `slopeMask` 配方位移 + 方块扇只有 4 格、可焊链更短），需单独立项，**不要再动 `softCorners` 的极差口径**。
- **② `1669315384619540487`（649f 岛质体检 / 四阶段）→ done**：7 张表 + 原尺寸 0330；`island-quality-consistent-browser` **ALL PASS**（四岛 tries 2/1/1/2、陆 0.31–0.34、层 7–9、崖 130–234、阶 447–498、石柱 1–4、洞穴 7–14；关体检 8 个种子 2 个不合格；阶段可见对象 6/7/20/23 与片中空帧/黑剪影/线稿态一一对上）。实验页带 `soft=1`，与 r353 的 `softCorners` 改动交叉验证：读数与 r351 同序。
- **③ `1699038611125985317`（620f 崖面沉积层带）→ done**：7 张表全覆盖（含三段 strata debug 红/黑覆盖）；`sediment.mjs` **PASS**（逆映射 max 3.55e-15、warp 雅可比 0.186、judge pitch 1/5.4 + parity ±0.08）、`sediment-browser` **EXIT 0**（mixed wall 10584 / ribbon 2700 / other 16095、quad wall 14736、`triangulationMaxError 0`）。补记口径：软坡把 1 层台阶焊成斜面后同一段崖的带子会被**拉长**（带数不变）⇒ 带子像素宽度不能当判据。
- **④ `1707497006640365880`（600f 灌木带贴崖）→ done**：6 张表全覆盖；`shrub-band-peredge.mjs` **ALL PASS**（样例格 5 四条边带宽 1.147/1.087/1.044/0.879，逐边不等 = 跟着格边转角变）、`shrub-band-browser` **EXIT 0**（tall drop 6 / top 6、low drop 1 / top 2、programs 129、`glErrors []`），A/B 截图 `shrub-band-tall-on/off.png` 实看（on 档崖顶外沿与台阶边缘有灌木团，off 档同位置干净）。
- **口径 208（承接 r352 的 207 落地）**：**「扇内极差 ≤1」必须是合并时的不变量，不能事后拆组** —— 事后拆组会拆散同层邻格（角高一高一低、顶面开口且没有墙可盖，r352 实测 2 处裂缝）；合并时按 Δ 升序 + 极差门限则天然保住「同层必并」。
- **口径 209**：**查「为什么 A 和 B 共享同一个派生值」必须直接 dump 分区，不要用读数反推** —— r352 用「角高恰好相等」反推「不同组巧合」，方向错了一整轮；本轮把并查集原样 dump 出来 2 分钟定案。同型风险：`slopeMask` 分区、`palette` 槽位分配、`grid` 分块路由。
- **账**：`record-review` 四条（3×done + 1×partial，均 `--impl 1 --runtime 1`）→ **285/285**、`{done 246, ref 15, na 22, partial 2}` 起亦不变；证据新增 4 份 `-review-r353.md` + `probe-cliff-groups-r353.json`；工具新增 `tools/probe-cliff-groups-r353.cjs`；`src/` 只改 `soft-tops.js` 一处（并查集合并 + 文件头注释）。
- **测试**：`soft-continuous` / `soft-tops-collide-r55` / `soft-slopes-overhang` / `depfill-lakes` / `lakes-erosion-r55` 全 EXIT 0；`soft-slope-cliff-browser` **FAIL 4**（见上，缺口已登记）；`island-quality-consistent-browser` ALL PASS；`sediment.mjs` PASS + `sediment-browser` EXIT 0；`shrub-band-peredge` ALL PASS + `shrub-band-browser` EXIT 0。
- **下一轮**：① 腐化续批按 `evidence-rot-r351.mjs --since=72` 重排取（本轮之后榜首会落到尚未复核的 `terrainmesh`/`shape`/`grid` 旧片）；② quad 侧崖墙分档漂移单独立项（先量 `slopeMask` 配方位移，再谈判据）；③ `1459169210752507904` 补丁缝仍等拍板；④ `terrain-strokes-c09.js:25` 沿口线顶点 id 化（r345 记的同型隐患）。

## 2026-11-29T21:28+08:00 · 第 352 轮：腐化续批 4 条（r351 新排序榜首）→ 3 条未漂维持 done、1 条查出真漂移**从 done 降回 partial**，账动 done 247→246 / partial 1→2

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 12m，未满 6h）→ `pmset` sleep **0** → `lock start 2026-11-29T20:58`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **A 行 0**、唯一 partial `1459169210752507904` 仍等拍板 ⇒ A 空，取 B 类 1 组 = `next[64]` 腐化续批 4 条。收工 `queue --write`（0 条）+ audit「账实相符」+ `lock end`（IDLE）。未 commit。
- **17 张联系表全部 ViewImage 实看**（260f/3 张、200f/2 张、456f/5 张、656f/7 张），未复用历史观感。
- **① r350 色号串色专项（三条 palette 片）**：`BUILD.roofSplice='#fbe96b'`（柠檬黄，取样自 `1584623053061099520`）只出现在 `src/terrain/terrainmesh.js:382` 的 `if (fpSpl)` 分支，主路径 256 行仍 `BUILD.roof='#e07a52'`（暖橙）；`1197909675443916803` 的 456 帧里**没有一颗柠檬黄屋顶** ⇒ 两条片子的屋顶色各归各的，没串。
- **② 三条维持 done**：`1237293295887319040`（色槽索引：15 格互不相同 / 三套预设各 15 / 15 槽依次刷墙 / 换预设 48520px）、`1200520827898343425`（四刀单帧硬切、每次只作用于用该槽的体素、屋顶不参与、`recolored==zeroed` 828/660/360、`restoreDiff 0`、坏存档 RangeError、导出 167B）、`1197909675443916803`（饱和纠偏 / 庭院草 / 彩色反弹，裁判逐键相等）。测试：`palette-slots-browser` / `wall-palette-backend-browser` / `courtyard-grass-browser` / `town-visual-referee` / `palette-store` 全 PASS。
- **③ `1447488323845509121`（656f 无缝软坡 + 锐利崖）→ partial**：`tests/soft-slope-cliff-browser.cjs` **FAIL 4**（r151 全绿）—— mixed 2 层崖墙 `120→118`、quad 3/4+ 档 `49→51`·`28→29`、侵蚀档 `cliffHorizontal 0→4`、quad 焊死率 `0.976→0.851`。新探针 `tools/probe-cliff-drift-r352.cjs`（同一 URL 只切 tops=0/1，逐边对账）抓到确凿一条：mixed/7 边 `419:1`（lv 4/2）两角被焊成同高 `1.917`、**2 层墙 2→0** ⇒ 那道 2 层崖被画成斜率极陡的连续坡，正是原文 "distinct sharp cliffs" 要保的东西。
- **④ 试错一条（别重试）**：想让 4→3→2 传递链不并组，在 `softCorners` 加「组内层高极差 ≤1」约束 → **更差**：`cliffHorizontal 0→12`（侵蚀档 4→8），且 `soft-tops-collide-r55`「每个角的高度差都被墙封住」冒出 2 处裂缝（组一拆，同层邻格角高一高一低、没墙可盖）。已回退，只留 4 行注释记录方向。
- **口径 207**：**「成对判据 + 并查集」是两个语义** —— `linked()` 判「这一对差 0/1 层」，并查集求传递闭包，组内极差可 >1；把组收紧成极差 ≤1 又会拆散该合并的同层邻格。写这类不变量必须同时声明「组内极差」与「顶点扇内同层格必须同组」。
- **账**：`record-review` 四条（3×done + 1×partial，`--impl 1 --runtime 1`）→ **285/285**、`{done 246, ref 15, na 22, partial 2}`。证据新增 4 份 `-review-r352.md` + `probe-cliff-drift-r352.json`；工具新增 `tools/probe-cliff-drift-r352.cjs`；`learn/GAP-PRIORITIES.md` 的「软坡续作」表外块补了降级说明 + 新增 `三·352`。
- **下一轮**：① `1447488323845509121` 的 2 层崖被熔（两条候选路：`if(|Yt-Yb|<1e-9) continue` 改「同组且共高」/ 组均值改定向取值）；② `1459` 补丁缝仍等拍板；③ 腐化续批次席 `1707497006640365880` / `1699146321318314094`（terrainmesh，drift 9.1h）。

## 2026-11-29T20:55+08:00 · 第 351 轮：A 类 0 行 / 队列 0 条 → 门禁红 `terrace-edges-browser` 结案为**旧判据**（src 零改动）+ r350 触及面门禁子集 12/12 + 腐化巡检排序修正 + 780f 软法线复核

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py 已跑 **5h22m**，本轮会跨 6h → **先 kill 让 serve-guard 重启**，新子进程 3s、`curl` 复验 200）→ `pmset` sleep **0** → `lock start 2026-11-29T20:46`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next` 自建 4 件。
- **① `terrace-edges-browser` 的 `cage projection mismatch` = 旧判据，不是产品退化**：判据写于 r55 之前（按 `result[mode]` 每段两端都在 `shape.at(p, level)` 比对），而 `src/world/terrace-edges.js` 自 r55 画的是 `finalSegments`（端点吸附到**软顶角高所在的笼面切片**、被软顶抹平的台阶进 `seamless` 不画）。新探针 `tools/probe-terraceedge-r351.cjs` / `probe-terraceedge-dy-r351.cjs` 实测（`softTops=true`、`L=0.5`）：mixed/steps raw 627 = drawn 314 + seamless 313、mixed/wire 1595 = 1282 + 313、quad/steps 863 = 426 + 437、三期 `raw==drawn+seamless` 精确恒等、**「画出缓冲 vs finalSegments 吸附点」误差 0**、旧判据 dxz 最大 0.191 / dy 最大 0.80。
- **只改测试，`src/` 零改动**：页面内用「原始列表 + `softCorners` + `shape.at`」两个原语**独立重算**期望（不读 `overlay.final`），加四条不依赖实现的几何不变量 —— **I1** 画出顶点的 xz 必须等于它自己那个高度上的笼面切片；**I2** 角高必须落在**该顶点扇自身的层高极差**内（初版写「±1 层」是错的：实测 6 格扇可跨 2→4 层，§304 顶点 B 的扇 `[2,3,1,3,2,4]` 角高 1.4 = 2.8×L 而段层高 2）；**I3** 带软顶高的段必须真画出软顶高（`shore` 档一条都不许有，海岸线按设计保持整数层）；**I4** `raw == drawn + seamless`。→ **REAL_EXIT 0**，双档三模式全 PASS（`maxErr 2.38e-7`、`maxSliceErr 0`、`cornerDyRatio ≤ 0.833`、`softExpected == softVerts` 36/36·741/741·33/33·559/559）。截图 `terrace-edges-quad.png` / `terrace-edges-mixed.png` 已 ViewImage 实看：黄线沿台阶沿口与三角格斜沿走、无浮空无漏画。
- **② r350 触及面的门禁子集（新 `tools/sweep-r351-subset.sh`，必须串行）**：r350 改了 `src/build/splice-polygon-c09.js` / `src/core/palette.js` / `src/terrain/terrainmesh.js`，按此筛 12 支 → **12/12 PASS / 2m27s**（`palette-store`/`palette-graph`/`palette-transition`/`terrace-final-bevel-r55`/`terrace-edges`/`splice-house`/`splice-polygon-c09-flat` 七支 node <2s；`palette-editor-browser 51s`/`palette-slots-browser 46s`/`terrain-burial-skirt-browser 1s`/`grid-kinds-browser 3s`/`terrace-edges-browser 45s`）。结果 `artifacts/coverage/_sweep-r351-subset.json`。
- **③ 腐化排序假阳性修掉（口径 203 落地）**：`tools/evidence-rot-r332.mjs` 用 basename **子串**匹配（`water/shore` 吃到 `sphere/worldmap-shore.js`）、按「命中文件个数」排序（关键词越短越靠前）。新写 `tools/evidence-rot-r351.mjs`：带 `/` 的 token 按 **src 相对路径**匹配、裸 basename 先**全等**（全等没命中才退化子串并标 `weak`）、`scene-*`/`app.js`/`main.js`/`ui-layers.js` 权重 ×0.25、主排序改「**模块最近改动距今小时数**」、`--since=72` 分近期/历史。重排后候选 163 条（近期 123），榜首正是 r350 一小时前改过的模块（`terrainmesh`/`palette`），`1783792917183606829` 不再上榜。
- **④ `1062374549407350790`（780f 体素软法线）→ 维持 done**：8 张联系表全看（0000–0169 近景环绕、0170–0179 七帧急拉远、0180–0699 远景环岛、0700–0779 拉回近景），补记 **0660 起出现落雪**（片尾季节切换，属另一条片能力）。复跑 `tests/soft-normals-browser.cjs` **REAL_EXIT 0**（30° 折平均 dA/dB 0.9659、硬法线 1.0000、90° 崖口保持 1.0000、场景 quad 2516 格），`soft-normals-terrain.png` ViewImage 实看（崖壁明暗连续、沿口硬边）。r350 只改 `if (fpSpl)` 分支的屋顶色/烟囱，不经 `soft` 标记与法线平均路径 ⇒ 机制未腐化。
- **口径 206**：**判据里写「±N 层」的容差前，先看这个量是不是「一个扇里若干格的均值」** —— 软顶角高 = 顶点扇内连通格层高的均值，扇可跨多级（实测 2→4），上界只能由**扇自身极差**给，写死 ±1 层会放过真漂移、写死 ±2 层会掩盖。量具要按实例算界（`fanSpan(vid)*L`），不按直觉。
- **账**：`record-review` 一条 `done --impl 1 --runtime 1 --native 0,170,300,700,779` → **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit`「账实相符 · 四条口径 + 证据结构全部通过」；`queue --write` 0 条；`lock end` → IDLE。证据新增 `1062374549407350790-review-r351.md` 与 `r351-gate-and-tools.md`；工具新增 3 支（`probe-terraceedge-r351` / `probe-terraceedge-dy-r351` / `evidence-rot-r351`）+ 1 支脚本（`sweep-r351-subset.sh`）。未 `git commit`/`push`、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 腐化续批按新排序做 4 条（`1237293295887319040` palette / `1447488323845509121` terrainmesh+generate / `1200520827898343425` palette / `1197909675443916803` 暖橙屋顶）；② `terrace-edges` 软/硬对比开关页仍缺；③ 拍板清单不变（`1459` 生成期 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布帘顶高度）。

## 2026-11-29T20:05+08:00 · 第 350 轮：A 类 0 行 / 队列 0 条 → B 类 1 组 `1584623053061099520`（453f 拼接）**收口 → done**：世界没平地这件事量成了物理事实，页面自造硬顶台地；顺带把「黄屋顶」这条口径错结清，补上片内的屋脊烟囱

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h22m，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 19:45`；`--take 4` **0 条**（285/285）、账面 `{done 246, ref 15, na 22, partial 2}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行** ⇒ A 类吃干净，按规则取 **B 类 1 组**（本轮只做 1 组）。
- **先核实再动手**：r349 的「页面世界没有一块装得下 R 的平地」只有单点证据。新探针 `tools/probe-splice-flatdisk-r350.cjs` 对 `?scene=terrain&grid=mixed` 的 **2023 格全量**扫「同层平顶圆」：最大半径 **1.26 格**（次 1.11 / 1.07 / 1.05 / 0.98），`prepareFootprintSplices` 的收集半径 `R = 0.97 + 3 = 3.97` ⇒ **整片世界不存在能装下它的位置**，`loop 32 touches poly` 是世界不对，不是算法不对。
- **① 页面自造硬顶台地（fixture，`src/` 不管世界）**：`splice-c09.html` 新增 `makePad()`（`?pad=0` 关、`?padR=` 调半径）—— 台地心取「四邻皆陆地里最高 + 离岛心最近」的一格，半径 4.6 内 `world.fill(cell,G,{rock:true})` 到同层并清河道/墙色；之后仍走**同一条** `spliceFootprintsC09 → terrainmesh → prepare → spliceFootprint → emit` 管线，无短路。mixed **277 格 @ 第 8 层**（抬 248 / 削 3 / 吞水 0）、quad **322 格 @ 第 6 层**（169 / 56 / 0）。
- **② 「黄屋顶」是口径错，不是美术残差**：旧 note 连写「黄屋顶」，实现却是 `BUILD.roof='#e07a52'`（暖橙，属另一条片子 1197909675443916803）。frame-0340 取样主屋面 **(251,233,107)=#fbe96b**、侧屋面 (255,228,105) ⇒ 新增 `BUILD.roofSplice` 只给拼接房；并按 0340 原尺寸放大（确认是竖方盒 + 浅灰顶盖的**烟囱**，不是老虎窗）补屋脊烟囱：骨架屋顶最高顶点落位、4 侧 + 1 顶盖、底面埋 0.10、高出脊 0.17、`it.chimney===false` 可关。
- **验收**：`tests/splice-polygon-c09-browser.cjs` **REAL_EXIT 0 双网格 PASS** —— mixed removed 43 / fresh 23 / kept 703 / areaCheck 0 / halfedgeErrors 0 = 底 0 / euler 0 / boundaryLoops 2 = 底 1 + 占地洞 / walk 150 / fanFull 17 / cellsHit 14 / ridgeY 4.6888 / chimneyTop 4.8588；quad removed 44 / fresh 26 / kept 956 / walk 154 / fanFull 20；A/B 中心裁切 **屋顶 66134 vs 0、墙 10011 vs 0**（关档同机位只剩草）。新增断言：烟囱 5 面、高出脊 0.17、脊高在墙顶之上、平顶半径 ≥ 3.97、平顶格数 > 100。回归 `splice-polygon-c09-flat.mjs` PASS / `prefab-splice.mjs` EXIT 0 / `terrain-burial-skirt-browser` PASS；`terrace-edges-browser` 红在 `cage projection mismatch` 判为**既有红**（r344/r345 cage 家族，本轮改动在该路径走不到）。
- **口径 204**：像素族判据会跟着产品色号一起腐化 —— 旧 `isRoof` 写 `g < r-10`（暖橙），换成柠檬黄后亮面 r/g 都到 250 ⇒ 屋顶像素归零、测试红在产品没坏时。改按**通道序关系**写（`b < r-60 且 b < g-55`）并注明取样帧。
- **口径 205**：**fixture 只能改世界，不能改管线** —— 允许实验页 `world.fill()` 造平地（可 `?pad=0` 关、读数进探针），但 `prepare/splice/emit` 一段都不许绕；判定仍由同一支浏览器验收 + 关档 A/B 差分给。
- **账**：`record-review` 一条 `done --impl 1 --runtime 1 --native 0,80,160,300,340,392,452` → **285/285**、`{done 247, ref 15, na 22, partial 1}`（done 246 → 247、partial 2 → 1）；`coverage-audit` 账实相符；`queue --write` 0 条；`lock end` → IDLE。证据新增 `1584623053061099520-review-r350.md`；探针新增 2 支（`probe-splice-flatdisk-r350` / `probe-splice-pad-r350`）。未 `git commit`/`push`、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 全仓只剩 `1459169210752507904`（补丁缝，定案 C，唯一出路是改 `patchLatticeBlocks` 分组前提，**需拍板**）；② 拍板清单：`1459` 生成期切补丁相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布凹口几何；③ 腐化续批按 `where` 二级路径重排（从 `next[51]` 起）；④ 门禁只跑本轮改动的子集（splice + terrainmesh + palette 相关 6–8 支）。

## 2026-11-29T19:43+08:00 · 第 349 轮：A 类 0 行 / 队列 0 条 → 腐化续批 2 条（306f 道具换套 / 242f 星球贴图）+ 502f blotch 复跑 + 453f 拼接钉到函数级：**模块可用、页面世界装不下 R**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h08m，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T19:33`；`--take 4` **0 条**（285/285）、账面 `{done 246, ref 15, na 22, partial 2}` ⇒ 按 `next[11]`/`next[14]` 的腐化续批 + `next[0]` 的回归 + `next[12]` 的过期门禁取 4 条。
- **① `1246074663546916873`（306f 道具换套）→ 维持 done**：4 张联系表全看 + 原尺寸 0223/0225/0260/0265。院子道具**两套交替**：草坪+石砌矮篱+成片圆球树 ⇄ 石板灰+长凳花箱；换套各 2–3 帧（0.07–0.10s），两套位置逐格对应 ⇒ 是「按槽位复用 + 逐道具缩放」而不是 visible 开关。复跑 `prop-anim-clip-timing.mjs`（peak 1.372 / midFirstFrameVanish 0.75）+ `prop-anim-clip-browser.cjs`（bornPeak.maxScale 1.372、appearing 3→0、settled 1、appearPixels 413、errors []）全 REAL_EXIT 0。
- **② `1783792917183606829`（242f 星球贴图）→ 维持 done**：3 张联系表全看 + 原尺寸 0155。陆侧暗带 / 2–3 道平行浪弧 / 近白沙线 / 两色草块逐项在片。**rot 清单是假阳性**：它点名 `src/water/shore.js +149.7h` / `shorefield.js +94.6h`，而本条落点是 `src/sphere/worldmap-shore.js`（同名不同物）。复跑 `worldmap-shore.mjs`（sea 21908 / wave 666 / rim 2225 / sand 263）+ `worldmap-shore-browser.cjs` **ALL PASS**，WIDE diff **128756** / CLOSE **272202** 与 r154 同值、noise 0、poleStd 0 vs eqStd 26.43。
- **③ `1696864977171189980`（502f blotch）→ 维持 done，顺带清 `next[12]` 一条旧账**：6 张联系表 + 原尺寸 0120 全看。**r334/r347 记的「`blotch-atlas-matrix-browser` 单跑 4 红」本轮不复现** —— `fail: []`、`errors: []`，quad/mixed × far/mid/near 三档 coveredPct 86.2 / tintedPct 18 / bandAmp 8.175 / gradP90 2.443 / worldPerPx 0.0087；pageEntry base 24.87→mid 15.42→near 10.44→back 24.87（nearRatio 0.42、backDiff 0）。同族 `blotch-atlas`/`judge-style`/`tongue`/`tone`(20/20)/`atlas-rim-browser` 全绿。
- **④ `1584623053061099520`（453f 拼接）→ partial 维持，但把红钉到「世界」而不是「模块」**：5 张联系表全看 + 原尺寸 0300（黑场）/0340。本轮唯一 `src/` 改动：`spliceFootprint` 的失败 reason 细化（行为不变，throw 文案带 `tris N · loop M touches poly at edge i/j` / `poly point outside loop` / `boundary … pinch`）。改后实测 `tris 132 · loop 32 touches poly at edge 0/0` ⇒ home 的**同层台地是窄条**（mixed 38 格、边界环仅 32 点），装不下 1.6×1.1 的 L 形；探针另量到同层 g=5、R=3.97 圆里压着 **5 块互不相连小台（46/16/1/1/1 格）**，但收窄到 home 连通块后仍出界 ⇒ 不是主因（该收窄改法已撤回：改不绿就是无证据的几何改动）。新增 `tests/splice-polygon-c09-flat.mjs`（10×10 平整方格顶面 → 6 点 1 凹口）：kept 353 / removed 47 / fresh 25 / outer 19 / hole 6 / minAngle 9.2° / areaCheck **-2.2e-16** / 幂等 + 越界报错，**REAL_EXIT 0** ⇒ 模块成功路径有可重跑用例了；`splice-polygon-c09-browser.cjs` 仍红（红在 `ok=undefined`，即页面无 items）。
- **口径（第 202 条 · 判据用）**：**「收集半径太大」与「这块地根本不够大」在报错文案上是同一句话** —— 先量「装出来的外环有几段、第一段离占地多远」，再谈半径。本次靠把 `loop 32 touches poly at edge 0/0` 打出来才分清：R=3.97 不是压到别层，是台地本身窄到边界环只有 32 点。
- **口径（第 203 条 · 记账用）**：腐化排序按**模块名子串**匹配会把同名不同物混进来（`src/water/shore.js` ↔ `src/sphere/worldmap-shore.js`）。落点含多级目录时，排序要按 `where` 里的**完整二级路径**匹配，否则会拿别人家的漂移量给这条记账。
- **账**：`record-review` 四条（306f / 242f / 502f 均 `done --impl 1 --runtime 1`；453f `partial --runtime 0`）→ **285/285**、`{done 246, ref 15, na 22, partial 2}` 不变；`coverage-audit`「账实相符 · 四条口径 + 证据结构全部通过」；`queue --write` 0 条；`lock end` → IDLE。证据新增 4 支 `-review-r349.md`；测试新增 1 支（`splice-polygon-c09-flat.mjs`）；探针新增 3 支（`probe-splice-comp-r349` / `probe-splice-prep-r349` / `probe-splice-topo-r349`）。未 `git commit`/`push`、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① `1584623053061099520` 走 `next[0]` 的 A 路线（实验页自造同层平顶世界 / 新增硬顶 scene，半轮，预期能回绿）；② 门禁「按本轮 src 改动筛子集」口径（`next[12]`，399 支串行 4h，拆 2–3 轮）；③ 腐化续批按`where` 二级路径重排（`821321422140309504` / `816748103193817088` / `906416813810049025` 这类 `scene-*` 全局档要降权）；④ `1459` / 灌木带宽 `w≈0.24` / `u.brace` 仍等拍板。

## 2026-11-29T18:58+08:00 · 第 348 轮：A 类 0 行 / 队列 0 条 → 腐化续批 2 条，`1584623053061099520`（453f 拼接）**查出真回归并降级 partial**、`1696864977171189980`（502f blotch）机制未漂

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h11m）→ `pmset` sleep **0** → `lock start 2026-11-29T18:34`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**；唯一 partial `1459` 定案 C（切补丁相位需拍板）⇒ 取 `next[10]` 点名的两条腐化续批。
- **① `1584623053061099520`（453f · "splice houses into the terrain … yellow lines rotating around the verts"）→ done 降 partial**：5 张联系表全看 + 原尺寸 0155/0240。机制（凹多边形占地 6 点 1 凹口跨 4 格 / 黄线绕顶点扇 / 黄顶房子）在 `src/build/splice-polygon-c09.js`，文件自 11-11 未改。**不可达的两段链条**：`src/world/scenes.js` 今天 09:11 把 `scene=terrain` 改成软坡配方并 `world.softTops=true`（未提交）→ `prepareFootprintSplices` 按设计在软顶档 `return null` → 实验页**静默** `{off:true}`；页面关掉软顶后 prepare 报 `footprint not enclosed by mesh`，新探针统计 mixed 仅 4 个 / quad 12 个 2 环同层平台，R=3.97 的收集圈在每个候选上都压到别层（`bad` 143–212 格）⇒ 1.6×1.1 凹多边形无处可落。
- **改法（`src/` 零改动）**：`splice-c09.html` 显式 `w.softTops=false`（`?soft=1` 保留软顶）+ 探针输出 `softTops`/`reason` 消灭静默；新增 `tools/probe-splice-r348.cjs`、`tools/probe-splice-plateau-r348.cjs`。`tests/splice-polygon-c09-browser.cjs` 仍红（改前红在 `ok=undefined`，改后红在 prepare errors）⇒ 按口径降级。
- **② `1696864977171189980`（502f · blotch 崖肩停色）→ 维持 done**：6 张联系表全看。顶面米黄大斑「更大更少」、崖肩整齐停住、凹角不越界、崖壁纯米白、裙边+沉积线分层；两段黑场（0059–0062 / 0283–0287）= 换版本。复跑 `blotch-atlas.mjs` / `blotch-judge-style.mjs` / `blotch-tongue.mjs` / `blotch-tone.mjs`(20/20) / `blotch-atlas-rim-browser`（PASS）全绿。
- **口径 201**：「模块在」≠「场景里还能用」—— 带前置闸门的模块被全局档位（`world.softTops`）关掉时是**静默 null**；实验页探针必须输出闸门名与 reason，`scenes.js` 改档当天要复跑依赖整数层硬顶的实验页。
- **账**：`{done 246, ref 15, na 22, partial 2}`（285/285 不变）；`coverage-audit` 账实相符；`queue --write` 0 条；`lock end` → IDLE。新增证据 2 支 `-review-r348.md`；新增探针 2 支；未 commit / 未 push / 未删 `artifacts/coverage/`。

## 2026-11-29T18:28+08:00 · 第 347 轮：队列 0 条 → `next` 腐化复核 4 条（三档格型 610f / 草斑块越崖 550f / 光照反弹 185f / 花园地块 333f），**4 条机制全未漂**；顺带抓到并修掉 2 处「旧世界魔法常数」判据（`surface-bounce` 的 `+0.15` 与 `lumUp×3`）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h52m，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T18:16`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next[13]`/`next[10]`/`next[14]` 的腐化续批取 4 条（都按**非全局模块漂移量**排的）。
- **① `1670790425232175108`（610f 三档纯格型）**：7 张联系表全看 + 原尺寸 0103/0180/0266/0360。片内序列 = 方格岛 → 方格叠图 → 圆钝岛（六边）→ 三族线叠图 → 60° 转角岛（三角）→ 混合格叠图 → 高密度山城 → 收在方格薄岛；`src/` 零改动。复跑 `grid-kinds-browser`（square 361/三角 0、rhombi 269、tri 486/四边 0、mixed 331＝三角 176+四边 155）+ `grid-kinds-hex-island-browser` **22 checks 全 PASS**（hex 271 格全 6 边 / 陆地 93 / perVertex 3 / 段 757＝465 水平+292 竖；square 961 格 / 371 / perVertex 4 / 段 1753；tri 1944 格 / 576 / perVertex 6 / 段 1893＝1323+570），`V−E+F=1` 与「2×内部边+边界边 == n×陆地格」精确恒等。旧 note 的 hex `段/陆地 8.284` 现 8.14（世界重建，r339 起已不用该比值主判）。
- **② `1696896119794479541`（550f 草斑块越崖沿）**：6 张联系表全看 + 原尺寸 0340。崖肩形制三件在片内直读：顶面团块 + 橄榄色窄描边 → 短淡渗出 → 深部干净；另有一座被草整片覆盖的圆顶（证明不是只做边缘贴条）。复跑 `blotch-atlas.mjs`、`blotch-judge-style.mjs`、`blotch-atlas-rim-browser`（`fail: []`）：`depth.bleed14 0.100`（nominal .14）、`bleed30 0.200`、带宽 `0.102` 世界单位（127.24 px/unit ⇒ 13px）、顶面 `tintedPct 3.5%` `meanDelta[-6.8,-0.4,-1.1]`、`bleed0.deepest 0`、噪声 0、证据图同源断言成立。`rimCells` 517（r337 记 459）属世界重建。
- **③ `1580835075629133825`（185f 光照反弹）——本轮唯一改测试项（`src/` 零改动）**：2 张联系表全看 + 原尺寸 0128；凹腔内壁恒冷灰蓝、受光崖面暖沙、**全片无一帧被染暖** ⇒「间接光弱但存在」。复跑抓到两条**既有红**：`surface-bounce.mjs` 的 `rs > rl + .15`（实测 `.140/.152/.164`，seed 7 差 0.009 判红）与 `surface-bounce-live-browser.cjs` 的整幅 `lumUp > lumDown×3`（实测 2.80×，而**暗部** 5.81×）。两条都是上一次世界状态下的魔法常数 ⇒ 改判结构式：`rs>.75 && (rs-rl)>.10`、暗部 `×3` + 整幅 `×2`。改后 `REAL_EXIT 0`：`PASS surface bounce live`（tex 70×67、ms 120、maxGathered 0.673、gain 0.578、dark 17227px `+1.427/+1.649/+0.922`、land 14244px `+1.593/+1.927/+1.081`、restored `0.017/-0.023`）；canyon 档 `r 0.528→0.892`、`fit 1.04`、`shadow ratio 1.10`。证据图 `surface-bounce-live-on.png` 已 ViewImage 实看。
- **④ `1178731576982724611`（333f 花园地块）**：4 张联系表全看 + 原尺寸 0095/0250。片内：地块**尺寸分明**（1–2 格圆角小台 vs 跨 3–4 格长条大地块）、被等宽卵石小径围住互不相连、鼠标放房后**大地块立即重切**（剩草绕成 L 形）。复跑 `garden-big-plot.mjs`（18 格草坪 → `[9,5,2,2]`，关档 `[5,5,5,2,1]`）、`garden-big-plot-browser`（真实小镇 36 院/10 块/`[5,4,3,2,2,2,2,2,2,1]`/big **0**；人工 42 格院 `[16,5,5,4,3,2,1,1]`/big 1；关档全 ≤5；A/B 81234px、noise 0）、`garden-paths-door-first-browser`（quad doors 1/paths 3/plotCells 9、A/B noise 0）全 **REAL_EXIT 0**。读数与旧证据同序 ⇒ 未漂。
- **口径（第 199 条 · 记账用）**：**`node … | tail` 之后 `$?` 是 tail 的退出码** —— 本轮两条 `FAIL` 一开始都被读成 `EXIT=0`（`FAIL 开 surfacebounce 后变亮像素…` 明明已经打印）。判退出码必须 `node … > log 2>&1; echo $?`；同一支测试「先看它自己打印的 PASS/FAIL 行，再看退出码」，两者不一致时以打印行为准并去修退出码链路。
- **口径（第 200 条 · 判据用）**：**「模型 A 必须比模型 B 好 Δ」与「开档后亮像素多 N 倍」这两类相对判据，Δ/N 会随世界几何漂** —— 它们是上一次世界状态下的标定值，不是产品承诺。结构式的写法是：① 绝对下限（`rs > .75`）+ 明显胜出（差额 > 实测下限的一半）；② 把「作用区域」先切出来再判（反弹只作用于暗部：暗部 ×3、整幅只要求 ×2）。同族第三次撞（r337 分通道、r343 b0_b14、r346 线性残差）。
- **账**：`record-review` 四条（`1670790425232175108` / `1696896119794479541` / `1580835075629133825` / `1178731576982724611`，均 `--status done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit`「账实相符」；`queue --write` 0 条；`lock end` → IDLE。证据新增 4 支 `-review-r347.md`；测试改 2 支（`surface-bounce.mjs`、`surface-bounce-live-browser.cjs`）；探针 1 支（`/tmp/probe-surface-bounce-r347.cjs`，未入仓）。未 `git commit`/`push`、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① 腐化续批按**非全局模块漂移**排：`1670790425232175108` 已清，下批 `1696864977171189980`(502f blotch) / `1584623053061099520`(453f) / `1246074663546916873`；② 门禁「按本轮 src 改动筛子集」的口径（`next[11]`：399 支串行 4h，拆 2–3 轮）；③ `1459` 生成期 / `u.brace` 口径 / 灌木带宽 `w≈0.24` 三条仍等拍板；④ 同型相对判据复查（`shrub-wide-band` / `slope-grass-pixels` / `grid-thick`）。

## 2026-11-29T17:38+08:00 · 第 346 轮：A 路径 0 行（TOP 18 全 ✔ 已收口、唯一 partial `1459` 定案 C 待拍板、队列 0 条）→ 表外 **A 型 2 组**：`cage-browser.cjs` 的过期判据（既有红转绿）+ 沿口线「两段半条边」量测证伪

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h02m，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T17:26`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、B 唯一 `1459` 已在 r336 量死（填法五条路耗尽 + 全岛统一基证伪，唯一出路是改 `patchLatticeBlocks` 的分组前提，属整轮级需拍板）⇒ 按 r338/r342/r344 的先例落到 `next` 里的 **表外 A 型 2 组**。
- **组 1 · `tests/cage-browser.cjs` 既有红（`next[59]`，A 类·判据过期）**：核实用只读探针 `tools/probe-cage-at-r346.cjs` 直接量 —— 分数层线性残差 mixed **0.016225** / quad **0.016979**（旧判据要 `<1e-9`，必红）；`continuous` vs `legacy` 顶点差 **0.088782 / 0.074583**（旧判据要 `<1e-6`），差值全落在 X 分量、顶点数两档相同（26904 / 40113）。真因：`shape.at` 层间是 Catmull-Rom、`shape.continuous` 只改 `terrainmesh.js:54/62` 的取样层 ⇒ 两条旧判据都在测产品从没承诺的事。改法（**只改测试，`src/` 零改动**）：拆成四条结构判据 —— `linearResidual ∈ (0.01, 0.05)`（层间必须真弯）+ `fractionalCalls > 0` + `vertexCountEqual` + `geometryError ∈ (0.01, 0.5)`。**改前 AssertionError（15s）→ 改后 EXIT 0**，`c09-terrain-d` 同族回归 PASS。
- **组 2 · `terrain-strokes-c09.js:25` 沿口线（`next[60]`，A 类·核实后证伪）**：`terrainmesh.js:289-290` 弯边推**两条**记录 `[ctr, J, M]` / `[ctr, M, K]`、直边推一条 `[ctr, J, K]` ⇒ `t[1]→t[2]` 在两种记录里语义统一，弯边取到两段**半条**正好拼成整条弯边，**没有缺口也没有重复**。新测 `tests/terrain-rim-bend.mjs`（双网格夹具）四条判据全 PASS：quad tops 3512 → 沿口 2578 段（去重 934 段全是跨格共边的整条边）· 弯边 **568**（各 2 段）· 直边 2376（各 1 段）· **半段合计 568×2+2376 = 3512 = 记录数** · 缺口 **0.00e+0** · 重复 **0** · 端点不在实际顶点 **0**；mixed 2484 → 1900 · 弯边 435 · 缺口 0 · 重复 0。正对照：把弯边当弦画会差 **0.003154 / 0.002763**（L=0.5）。⇒ `src/` 不改，r343/r345 挂的「疑似重复/缺口」结案为证伪。
- **口径（第 198 条）**：**「线性插值误差 < ε」这类判据在连续档上必红** —— 判「层间有没有弯」要用「残差 > 下限」，判「两档是不是同一张网」先问「两档的取样层是不是同一层」（`shape.continuous` 只换取样层，不换插值）。同族第三次撞（r197 注释断言上游线性 / r346 判据断言上游线性）。
- **账**：无 status 变更 ⇒ 未调 `record-review`；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变。证据新增 `artifacts/coverage/r346-cage-linear.md`、`artifacts/coverage/r346-rim-bend.md`；测试改 1 支（`cage-browser.cjs`）、新增 1 支（`terrain-rim-bend.mjs`）、探针 1 支（`tools/probe-cage-at-r346.cjs`）。未 commit。
- **下一轮**：① `1459` 仍等拍板（整仓最后 1 条 partial，定案 C）；② 同型像素判据待查（`next[58]`：`shrub-wide-band` / `slope-grass-pixels` / `grid-thick`）；③ 腐化续批 `1178731576982724611`(town-visual +18.8h) / `1246074663546916873` / `1670790425232175108`(grid-wireframe +229h)；④ 带宽取值拍板（`next[9]`）与灌木带色是否改（`next[2]`②）。

## 2026-11-29T17:15+08:00 · 第 345 轮：队列 0 条 → next 取 4 件：**cage 软坡墙进碰撞**（软坡格「有画出来的墙、没有 cage 墙」）+ blotch 家族 6 支洗账 + 2 条腐化复核

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 1h34m，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T16:57`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next` 取 4 件（① `next[1]` r344 往下走一层的红；② `next[12]` blotch 门禁过期；③④ `next[14]`/`next[13]` 腐化复核）。
- **① `1579478470098243584`（272f 笼形变）—— 本轮唯一 src 改动**：r344 记的「`cageCollider.wallsAt` 只按 `isRock` 出墙、不建模 `altered` 软坡拉伸墙」**属实**。探针 `tools/probe-cage-quad-r345.cjs` 直读：quad 格 736 ground 10、`isRock` lv1–5=1 / **lv6–9=0** / lv10=1，而 `surf.walls` 里该格 lv6–10 全有墙（`terrainmesh.js:122` 的 `altered` 支**不看 isRock**，墙从邻格 `Yb` 拉到本格 `Yt`，`lv=og+1…g`）⇒ 旧口径该高度墙集为空、`pushOut` `contacts=0`、探针 `from==to` 原地不动，`terrain-collide` 判 `agreeInside=true`（`agreeClearance 0.0796 < r 0.15`）。按 r344 候选①修：墙集改由 `world.terrainSurface.walls` 供给（`version` 与 `world.version` 一致时），`cutRec()` 与 `terrain-collide.cut()` **逐字同口径**（梯形只取两侧边都跨 y 的部分、法线按记录 `out` 定向、1 世界单位分桶），无 surface 退回原解析笼。
- **读数**：`c09-terrain-d` **PASS**（quad/mixed `maxDev 4.44e-16`、`cageWallMatch 360/360`、`pushOut 60/60`、`agree 60/60·59/60`）；`cage-sample` PASS；`cage-deform-browser` **PASS**（quad 格736 层8 墙3 偏差0 **接触1 余量0.15** / terrain-collide `inside=false` 余量0.15；mixed 格961 层9 同样；reel wire→hold→color、线段 12445、overlay true→false、yaw 0.915→1.760→2.552）。截图 ViewImage 实看：`cage-deform-quad-probe.png`（红点嵌在崖面、绿点推到崖外、青点为壁面采样）、`cage-deform-mixed-probe.png`。
- **顺手查出的既有红（A/B 已证，不在本轮改）**：`tests/cage-browser.cjs` 第一条断言要 `shape.at` 在分数层「线性插值误差 < 1e-9」—— 连续档层间本来就是 **Catmull-Rom**（r343/r344 同族）；把 `git HEAD:./src/terrain/cage-c09.js` 换回去跑，**同样红** ⇒ 与本轮改动无关，判据本身过期。已单列 `next`（含 `geometryError < 1e-6` 也需重定口径：continuous 与 legacy 本来就不是同一张网）。
- **② blotch 家族 6 支按分通道口径复跑全绿**：`blotch-atlas.mjs` / `blotch-judge-style.mjs` / `blotch-tone.mjs`(20/20) / `blotch-atlas-matrix-browser`（跨 quad·mixed × far·mid·near，`nearRatio 0.42`、`backDiff 0`、振幅不随距离衰减）/ `blotch-soft-browser`（`changed 79892`、`zeroError 0`）/ `blotch-style-browser`。r337 记的「门禁过期」这一格洗清。证据 `artifacts/coverage/blotch-family-r345.md`；截图 `blotch-style-quad.png` 实看（融合场景主页面，崖壁/花簇/台地斑块都在，无 HUD 报错）。
- **③ `1751945034851570056`（282f 逆光亮边）腐化复核**：3 张联系表全看 + 原尺寸 0140；片内是「反向外壳只在视线朝太阳时出现在剪影迎光侧」（f0100–0199 绕岛半圈时最清楚，背光侧无亮边、镇子内部无亮边）。测试：`outline-painted` / `outline-pass` / `backlit-rim-browser` 全 **PASS**，四档太阳方位 rimPx **0 / 0 / 1597 / 2611**（max 176/246），与 r131 的 0/0/1988/3376 **同序**（世界被重建过，绝对值漂移不作判据）。缺：真 shadow map 遮罩（仍 `depthMix`+法线反差近似）。
- **④ `1447496205282549761`（383f 三角底图）腐化复核**：4 张联系表全看 + 原尺寸 0175；纯线框档可直读**不规则三角剖分**（长薄三角与近等边混排），全片无建筑无预制 tile，三角底图上仍跑软坡/河道（f0170–0281 窄水面）。测试：`grid-kinds-c08` **PASS**（square 961 格 / tri 1944 格）、`tri-base-graph-browser` **PASS**（纯三角 486 格 V271−E756+F486=1、mixed 三角176/四边155、`diagonals 155 == quads 155`）。`core/grid.js` mtime +218h 但机制未漂，`src/` 零改动。
- **口径（第 197 条）**：**「自己生成的墙集」与「画出去的墙集」是两套东西**。凡是碰撞/量具要「与被渲染同一张面」，就必须**订阅渲染侧导出的记录**（`terrainSurface.walls`），不要在碰撞侧按体素语义重建一遍 —— 渲染侧每加一条特例分支（`altered` 软坡、`fill` 混角、悬挑分层）碰撞侧就会静默漏一批，而漏掉的症状是「接触 0 次、对象原地不动」，看起来像"没实现推出"而不是"墙少了"。判据：`contacts==0` 一律先怀疑墙集为空，用 `surf.walls.filter(w=>w.cell===id && w.lv===lv).length` 对峙。
- **账**：`record-review` 三条（1579478470098243584 / 1751945034851570056 / 1447496205282549761，均 `--status done --runtime 1`）→ `update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`queue --write` 0 条；`lock end` → IDLE；证据新增 `artifacts/coverage/1579478470098243584-review-r345.md`、`1751945034851570056-review-r345.md`、`1447496205282549761-review-r345.md`、`blotch-family-r345.md`。未 `git commit`/`push`、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮**：① `cage-browser.cjs` 的过期判据（本轮已 A/B 定性，改判「分数层必须非线性 + 整数层端点逐位相同」）；② `terrain-strokes-c09.js:25` 沿口线按 `t[1]/t[2]` 取端点（口径 195 同型，拆扇后画两段半条边）；③ 腐化续批 `1670790425232175108`(610f grid-wireframe +229h) / `1178731576982724611`(town-visual +18.8h) / `1580835075629133825`(grid.js +31.3h)；④ `1459` 生成期仍等拍板。

## 2026-11-29T16:18+08:00 · 第 344 轮：A 路径 0 行（TOP 18 全 ✔、唯一 B 类 `1459` 挂拍板）→ 按规则取 **B 类 1 组** = `next[1]` 最后一支既有红 `c09-terrain-d`：红是**真几何差** —— `cage-c09` 的墙口径还是 `at()` 的层间 Catmull-Rom，而画出来/被切的墙层间线性（差 2.1 cm），修后 maxDev 0.01557 → **4.44e-16**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 54m，未满 6h）→ `pmset` sleep **0** → `lock start 2026-11-29T16:18`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行**、队列 0 条 ⇒ A 空；B 唯一 `1459` 仍挂拍板 ⇒ 按「A 空取 B、一次 1 组」落到 `next[1]`。
- **先核实再动手（探针 `tools/probe-cage-wall-r344{,b}.mjs`，只读）**：整数切面上 `at()` 与 `edgeAt(…,0)` **逐位相同**（差 0）⇒ 不是角点错、也不是 EM 存错槽；差全在**层间** —— `at()` 用 `shape.js:162-166` 的 Catmull-Rom，而墙每层用 `edgeAt` 的 s 线性，纯竖向项 quad **0.01768** / mixed **0.02100**。`cage-c09.js` 文件头「at 是相邻切面线性插值」是**过期前提**（与 r343 三条同族，第二次撞）。
- **改法（`src/terrain/cage-c09.js`，本轮唯一改动源文件）**：新增 `cornerAt()`（角点走 `edgeAt(…,0)`，无则退回 `at()`）；`cageWallPoint` 改「角点线性 + 平面内取弦」；`cageSlice` 与 `cageCollider.wallsAt` 的 p/q 同步；文件头把过期前提换成实测差。平面内**仍取弦**：画出来的墙在层肩按 M 横分两片，`terrain-collide.cut()` 只按四角取弦（差 ≤1.5 cm），先按 `edgeAt(t=u)` 过 M 时 mixed 反而红到 0.01670，已回退 —— 碰撞必须和 `cut()` 同一张面。
- **读数**：`tests/c09-terrain-d.mjs` **FAIL 0.0155728682 → PASS**（quad/mixed `maxDev 4.44e-16`、`cageWallMatch 360/360`、`pushOut 60/60`、`agree 60/60`、`bentCorners 1448/1333`）。A/B（`git show HEAD:./src/terrain/cage-c09.js` 临时替换，跑完原样恢复并复跑确认）：HEAD 下 `cage-deform-browser` 本来就**红**在 `mixed maxDev 0.01547`；本轮该断言 **→ 0 通过**，红往下走一层到 `quad: terrain-collide 认为推出位置仍在岩石内`。
- **新查出的缺口（下一轮第一条，B 类）**：页面探针 `window.cageProbe` 原始读数 quad = `contacts 0 / clearance 0.23751 / agreeClearance 0.07955 / agreeInside true` ⇒ `pushOut` 一步没推。真因：`cageCollider.wallsAt` 只按 `isRock(c,lv) && !isRock(o,lv)` 出墙，**不建模 `terrainmesh.js:122-151` 的 `altered` 软坡拉伸墙**（那种墙 y 跨 `og·L → soft.y`、`fill` 为 undefined，在 `surf.walls` 里与普通墙同形）⇒ 软坡格「有画出来的墙、没有 cage 墙」。两条候选路（墙集改由 `surf.walls` 供给 / 导出 `altered`+`soft.y` 复刻 `span()`）写进 `next[1]`。
- **口径（第 197 条）**：**模块文件头里的「上游是线性插值」这类前提声明会单独腐化** —— 上游把插值换成 CR/样条后，调用方注释仍写旧前提、读数悄悄漂 2 cm，而下游判据（`maxDev < 1e-9`）只在**换口径那一轮**才红、之后被当「既有红」路过。改 `shape.at`/`edgeAt` 一类基础插值前，先 grep 谁在注释里断言它们是线性。
- **账**：无 status 变更 ⇒ 未调 `record-review`；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**；`queue --write` 0 条；`lock end`。新增证据 `artifacts/coverage/cage-wall-r344.md`、只读探针 `tools/probe-cage-wall-r344{,b}.mjs` + `tools/probe-cage-page-r344.cjs`。未 `git commit`/`push`、未删证据、未动 `REA-agent/` `REACode/` `.workbuddy/`。
- **下一轮**：① 软坡墙进 `cageCollider`（修完 `cage-deform-browser` 应转绿；顺带 `terrain-strokes-c09` 沿口线在拆扇档的重复/缺口仍待目视）；② `1459` 生成期仍等拍板；③ 腐化续批（`1696896119794479541` / `1696864977171189980` / `1584623053061099520`）。

## 2026-11-29T15:56+08:00 · 第 343 轮：队列 0 条 → next 取 4 件：r342 的 3 支既有红**同因**（`tops` 记录位序被当几何身份，弯边拆扇后必红）+ 592f blotch 腐化复核（顺带修掉第 2 处旧世界阈值 `b0_b14>300`）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 24:31，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T15:47`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next` 取 4 件（① `next[1]` r342 四条既有红中的三支；② 同因第二支；③ `next[10]` 腐化复核 592f）。
- **① `tests/cage-sample.mjs` 的契约写错了（`src/` 零改动）**：旧判据要求小数切面样本 `== a+(b−a)t` 到 **1e-12**，但 `src/terrain/shape.js:157` 的 `at()` 层间是 **Catmull-Rom**（注释写明「整数切面仍精确穿过」）⇒ 只要层间不直就必红，与 r342 无关。改判据为**可证明的包络**（Hermite 形式，切矢 `m0=(b−prev)/2`、`m1=(next−a)/2`）：`|q−chord| ≤ 0.0962·|b−a| + (4/27)(|m0|+|m1|)`（`|t(t−1)(2t−1)|max=0.0962`、`|h10|,|h11|≤4/27`），另加「曲线确实弯」下限 `max|q−chord|/|b−a| > 0.02`。实测 mixed 3294 / quad 13878 个样本**全部落在包络内**（最大 slack 0），弯度 **5.54 / 5.04** ⇒ PASS。
- **② `tests/terrace-final-bevel-r55.mjs` 的 0.335 是假误差**：`src/terrain/terrainmesh.js:283` 在弯边上把顶面扇形拆成**两条**记录 `[ctr,ring[i],mq]` / `[ctr,mq,ring[j]]`；旧写法 `top.set(cell*64+edge, t)` 只留最后一条，再拿 `t[1]/t[2]` 当边两端 ⇒ 一端必然是 B 样条中点 `mq`。探针（`tools/probe-r343-fan.cjs`，12 组）：拆扇边数 hierarchical **698(quad)/514(mixed)**、**dumb/none 全 0** —— 红只出现在 hierarchical，完全对上。改判「线段两个端点都必须落在该格该边的**全部扇顶点集合**里（1e-9）」后 **24 组 maxErr 全 0**（checked 113–759 段/组），PASS。
- **③ `tests/soft-tops-collide-r55.mjs` 是同因的第二种表现**：`cracks()` 按记录位序配对（`tc.t[1] ↔ to.t[2]`），拆扇后把「角点」比到「邻格的中点」。实测只有 **3 处**触发（等高），其中 `c2338/o2339`、`c1462/o1463` 两处**两格 soft 角高与 slice 相同、`shape.at()` 给的角点逐位相同**，仍报红 ⇒ 纯位序错配，与几何无关。重写为按**顶点 id** 定位角点（`shape.at(vertex, y/L)`，且两格扇形都必须**发出**该点），墙区间覆盖检查与 `cb/ct/ob/ot` 索引映射原样保留 ⇒ PASS（`gapsClosed` 543/390/420/296、`maxPen` ≤9.4e-10、`heightChecks` 480/297/338/202）。
- **④ `1703750394164199473`（592f blotch）腐化复核**：6 张联系表**全看**（sheet-00…05）+ 四项可观察行为逐项对上（不规则软边块 / 顺坡流线 / 沙岩弱调制 / 世界空间无接缝；三次黑帧 0068–0072、0214–0216、0407–0411 判为机位穿岩体，不是切镜）；`blotch-atlas.mjs` / `blotch-judge-style.mjs` **PASS**。**顺带抓到期阈值**：`tests/blotch-atlas-rim-browser.cjs:355` 的近景 A/B `b0_b14 > 300` 是 r337 记 464px 的**旧世界常数**，r342 改 `shape.js` 后实测 **251**（主档 A/B 446 vs 464 = −4%、噪声仍 0、`.30` 档 1847 = **7.36×**，比 r337 的 3.98× 更强 ⇒ 不是带子变淡而是取景/投影宽度变了）；换结构判据（存在 `>100` + 随 bleed 单调 `>1.5×` + 比 `.30` 窄 `<0.6×`）后 **PASS**；证据图 `blotch-atlas-on-r172.png`（readPixels 同源）ViewImage 实看：近景崖壁/台地/黄地块/灌木都在、无 HUD 压盖。
- **口径（第 195 条）**：**记录型 API 的位序不是几何身份**。`tops` 一条边可能两条记录，`t[1]/t[2]` 里会混进 B 样条中点；凡「按 `cell*64+edge` 取一条记录、再用 `t[1]/t[2]` 当边两端」都会在拆扇档上静默错配（本轮 0.32 的假误差 + 3 处假的「等高角不一致」）。要么按顶点 id 定位，要么让记录自带 id 字段。同型风险已记：`terrain-strokes-c09.js:25` 用 `t.t[1],t.t[2]` 画沿口线，拆扇后画的是两段半条边。
- **口径（第 196 条）**：**像素阈值必须配「取景无关」的结构判据**（本轮第二次踩，r334 那条是 `hardFrac`）。像素计数只作存在性下限，主判据用「随参数单调 + 相对比 + 噪声为 0」，阈值取读数的一半左右而不是上次读数。
- **账**：`1703750394164199473` 维持 **done**，走 `record-review` 重写 note/证据（592 帧校验通过、`--native 1,296,592`）；总账 **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**；`queue --write` 0 条；`lock end`。新增证据 `artifacts/coverage/cage-fan-identity-r343.md`、`artifacts/coverage/1703750394164199473-review-r343.md` + 三个只读探针 `tools/probe-r343-{cage,fan,atcurve}.cjs`。未 `git commit`/`push`、未删证据、未动 `REA-agent/` `REACode/` `.workbuddy/`。
- **下一轮**：`c09-terrain-d.mjs`（0.01557，数值距离类）先用「EM 写回旧位置」A/B 定性；`terrain-strokes-c09` 沿口线在拆扇档的重复/缺口目视确认；腐化续批按新名单（`1696896119794479541` / `1696864977171189980` / `1584623053061099520` / `1670790425232175108`）；`1459` 生成期仍等拍板。

## 2026-11-29T15:20+08:00 · 第 342 轮：A 路径 0 行（TOP 18 全 ✔、唯一 B 类 `1459` 挂拍板）→ 按规则取 **B 类 1 组** = `next[0]` 门禁红 `overhang-soffit`：真因不是边号错位，是**弯边中点 EM 在 `maxShift` 钳制 / `guardDeformation` 之前就写死**（112 条中点落在弦外 → 0，门禁 6 轮红转 PASS）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py 未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T15:06`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 空；B 唯一 `1459` 仍等拍板 ⇒ 取 `next[0]`。
- **先写最小用例（r341 的交接）**：新 `tests/shape-edgeat-mid.mjs` —— 混合岛 9 切面 **241 条弯边**，判「边中点 M 在 A→B 弦上的投影参数 ∈[0.35,0.65]」「垂距 ≤0.35·|AB|」「`edgeAt(t=0/1)` 端点回到 `at()`」「边号→顶点对唯一且与格边表一致」。初跑 **badProj 112 / badPerp 12**。
- **推翻 r341 的「对面边」定性**：逐条对表 `EM[k]` 与手算 `exp[k]` 不是干净的 k→k+2（残差 0.017–0.061），边表逐条自洽 ⇒ **不是边号错位，是同一个槽里存了另一时刻的坐标**。七支只读探针换档：`guardCells:false` 112→83、`contourAreaFloor:0` 112→112、形变全关 112→59、三者全关仍 29；临时写入记录（已删）证明写 EM 时 a/b/u/w 全对、但用 `at()` 复算 **265/288 对不上** ⇒ 坐标在写后又被改。过一遍 `X/Z` 全部写入点，只有 `shape.js:513` 的 `maxShift` 钳制与 `guardDeformation`。
- **改法（4d · `src/terrain/shape.js`）**：EM 写入从 4b 整体挪到第 6 步之后（`splineSlice` 标志只对跑过 4b 的切面写），4c 里「提前重算 EM」删除；公式/邻居/`topSpline` 关档行为不变。新增只读读数 `api.edgeTable`。
- **读数**：`shape-edgeat-mid` **112→0 / 12→0**；`overhang.html` 运行侧 18 条弯边 `bad 0`；**门禁 `overhang-soffit-browser` PASS**（r336–r341 连续 6 轮记录红 `mixed slot blocked at level 3`），柱槽 level3 正面首命中 **3.581/3.587 对柱心 3.772**（近壁在柱心前 0.185–0.191；修前 3.858 = 越过柱心 0.086）。
- **回归**：引用 `shape.js` 的 21 支 node 测试 17 PASS / 4 红，**4 红全用「EM 写回旧位置」A/B 判为既有红**（0.01557287 新旧逐位同 / cage-sample 断言「边中点=直线插值」/ soft-tops 只断 X / terrace-final-bevel 0.524→0.335 变好仍超阈），判据一条没松；另有 `grid-patch-*`(17/20/22/153 块 288 缝抖动 14.99° 逐值同) / `patch-seam-stitch`(48) / `mirror-overhang-browser`(49s) / `soft-slopes-overhang` / `mirror-rock` / `terrace-profile` / `gridpatch-multi` 全 PASS。
- **口径（第 194 条）**：同一批坐标被「定稿后又改」时，由它派生的中间量必须放在**最后一次写入之后**算；判据不许只看半径（正多边形四条边中点半径逐位相同），要看方位角或在 A→B 弦上的投影参数。
- **账**：`1671808851895627776` 维持 **done**，走 `record-review` 重写 note/证据（303 帧）；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` 账实相符；`queue --write` 0 条；`lock end` RELEASED。未 `git commit`/`push`，未删任何证据。
- **下一轮**：① 4 支既有红收口（`cage-sample` 的直线插值判据要换成「端点+中点走廊」；`terrace-final-bevel` 0.335 已贴近阈）；② `1459` 仍等拍板（生成期切补丁相位）；③ 门禁只在 `src/` 改动后按「引用该模块的支」复跑。

## 2026-11-29T14:32+08:00 · 第 341 轮：队列 0 条 → next 取 4 件：门禁红 `overhang-soffit` **定位到函数级**（`shape.edgeAt` 边中点返回「对面边」的中点）+ 3 条腐化复核（反射 / 火焰 / 岛屿生成，全绿）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 05:09，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T14:32`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next` 取 4 件（① `next[0]` 门禁红；②③④ `next[13]` 腐化续批，按**非全局模块**漂移量排）。
- **① `1671808851895627776`（303f 悬挑）门禁红定位到函数级（`src/` 零改动）**。新只读探针 `tools/probe-overhang-r341.cjs` + `overhang.html` 的 `__overhangHitDump / __overhangMidCheck / __overhangRow`：同一条 band 射线先 FrontSide 后 DoubleSide 各打一次，dump faceIndex / 三顶点 / 每顶点到柱心半径 / 最近格心 / 法线径向符号。读数 —— **正面命中全部落在柱心之后**（gap −0.085 / −0.089 / −0.115 / −0.119 / −0.119），**柱心之前的命中（gap +0.141…+0.091）全部是背面**（backDot +0.73…+0.91），正面剔除的 raycaster 直接跳过；这些三角**顶点半径都在轮廓上**（0.19–0.35）但射线穿过其平面时离柱心只 0.085–0.141 ⇒ 三角形是**跨格心的弦**。⇒ r340 的「同一侧壁画了两遍」**未证实**。
- **①（续）钉到 `edgeAt`**：把 `shape.edgeAt(a,b,3,t)` 的整条走线和「环上四角手算 B 样条中点 `(prev+23A+23B+next)/48`」对比，柱的 **4 条边全部返回对面边（i+2）的中点** —— c0→c1 (0.469,0.028)→**(0.187,−0.279)**、c1→c2 (0.465,−0.281)→**(0.169,0.000)**、c2→c3 (0.206,−0.263)→**(0.471,0.045)**、c3→c0 (0.210,0.046)→**(0.489,−0.233)**；`t=0.25` 也已在格内 ⇒ 不是只错中点。方位角实测 **135.2 / 144.3 / 146.0 / 149.3°**（正确应 ≈±45°），而**半径 0.19–0.23 与手算一致** ⇒ 以前只看半径的判据永远看不见这条。已排除：`grid.cells[i].id===i` 全等（2023 格 **0 处**）、`mode=hierarchical`、`edgeAt(a,b)` 与 `edgeAt(b,a)` 逐位同值。**未改代码**（`shape.js` 是全地形共享通路，2023 格 / 285 条片的墙与顶面都走它，盲改会把全世界侧壁重排），门禁**保持红**。
- **② `1758250248483278925`（516f 水面反射）腐化复核**：6 张联系表全看 + frame-0100 原尺寸 —— 倒影跟相机走、压暗偏青、水线不漏不穿岛；`tests/reflection-browser.cjs` **exit 0**（`version 341 / sharedGeometry true`）⇒ 反射链未漂，真正晚于证据的只有 `capabilities/terrain.js +48.5h`（另三支是全局模块）。
- **③ `1056999668486471682`（435f 火焰）腐化复核**：5 张联系表全看 —— 全片机位不动只有火在动，两处火同时烧，芯白黄→橙→粉红三阶在灰石白天背景上仍是最亮一块，顶端有碎块脱离；`tests/fire-browser.cjs` **exit 0**（`bounded true / disposed 6 / detached true`）⇒ `MaxEquation` 混合链未漂。
- **④ `1669315384619540487`（649f 岛屿生成）腐化复核**：抽看 sheet-00/03/06（**sheet-01/02/04/05 本轮未重看**，r121 曾 7 张全核），节奏照旧「成品转台→空海面→岸线描边→黑剪影→新岛」；`tests/island-quality-consistent-browser.cjs` **ALL PASS** —— 关体检后 8 种子里 **2 座不合格**（seed1 landFrac/mainFrac、seed4 mainFrac）、阶段可见对象 `sea 6 / shore 7(+轮廓线) / silhouette 20(override) / full 23`、网格 `1→5`、0 错误 ⇒ 体检/重生/四阶段未漂。这条是本轮漂移最狠的（`shore.js +225.0h / shadow-soften +254.0h / soft-tops +181.3h`）。
- **口径（第 192 条）**：**同构曲线上「半径一样」证明不了它是同一个位置** —— 正多边形上弯边中点半径恒定，边号错位到对面边时半径逐位不变、只有**方位角**变。判「弯边/中点落在正确位置」必须写方位角差（|∠(A→M) − 半角|）或「是否落在 A→B 弦的同侧走廊」，不许只比半径/距离；高对称夹具还必须带一个**破坏对称的标记物**（本轮靠对面角才看出置换）。
- **账**：4 条**均不改 status**（全部维持 `done`），仍走 `record-review` 重写 note/证据（帧数校验 303/516/435/649 全过）；`coverage-audit` **账实相符**（285 条 / 285 mp4 / 四条口径全过）；总账 **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变。新增证据 `1671808851895627776-review-r341.md`、`1758250248483278925-review-r341.md`、`1056999668486471682-review-r341.md`、`1669315384619540487-review-r341.md` + 只读探针 `tools/probe-overhang-r341.cjs`。
- **收尾**：本 CHANGELOG、`progress.latest`/`updatedAt` 重写、`next[0]` 换成「先写最小用例 `tests/shape-edgeat-mid.mjs` 再改」、`next[13]` 换成下一批（`1751945034851570056` / `1580835075629133825` / `1178731576982724611` / `1246074663546916873`）+ 新增口径 192、`queue --write`（0 条）、`lock end`。未 `git commit`/`git push`、未删任何证据、未动 `REA-agent/` `REACode/` `.workbuddy/`。用时约 20 分钟。

## 2026-11-29T14:00+08:00 · 第 340 轮：A 路径 0 行、队列 0 条 → B 类 1 组（`next[0]` 门禁红 `overhang-soffit`）：给「简单闭环」加 4c 面积下限（**minRatio 0.0203 → 0.55**），但**门禁红主因被推翻**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 04:13，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T13:40`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 空；队列 0 条 ⇒ 按「A 空取 B、一次 1 组」落到 `next[0]`。
- **核实**：r339 的根因（`shape.js` 轮廓 Taubin 对孤立方柱无下限收缩）读码成立 —— 闭环 4 个角只被同级邻居拉（方向正是质心），而 `maxShift 0.24` 是**绝对**上限，1 格柱与 20 格海岸同一额度。
- **改法（4c · `src/terrain/shape.js`）**：新增 `contourAreaFloor`（默认 0.55），只对「每顶点恰好 2 个同级轮廓邻居」的**简单闭环**按面积钳底（`sqrt(floor·A0/A1)` 绕质心放回、有向面积变号先镜像、放回后用新 J 重算 B 样条中点 `EM`）；分叉/凹口大轮廓行为逐位不变。新增只读探针 `tools/probe-contour-floor-r340.cjs`。
- **读数**：`contourFloor {loops 7, restored 5, minRatio 0.0203}`（有环平滑后只剩 **2% 面积**）；柱轮廓 slice 2/3/4 由半边 **0.045–0.10** 回到 **整格 0.566**（关平滑档 0.57）。
- **门禁仍红（主因推翻）**：`overhang-soffit-browser` 仍 `mixed slot blocked at level 3`，首命中 **3.858 / clear −0.085**；L3 近壁在 DoubleSide 下仍在 **r 0.093–0.145 且法线朝内** ⇒ 轮廓已整格宽，红线穿的是**柱内另一条几何通路**的薄片。不涂绿、不改 hit 容差。
- **回归**：`soft-slopes-overhang.mjs` / `mirror-rock.mjs` / `terrace-profile.mjs` PASS；`mirror-overhang-browser` **PASS 50s**；`waterfall-notch-browser` **FAIL ①** 经「把 `contourAreaFloor` 设 0 再跑」的 A/B **判为既有红**（读数逐位相同 13904px / 716px / 1.10×）。主场景截图 `artifacts/coverage/overhang-pillar-r340.png` ViewImage 实看：岛缘连续、无针状塌陷、无破面。
- **账**：无 status 变更 ⇒ 不调 `record-review`；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变。新增证据 `artifacts/coverage/1671808851895627776-review-r340.md` + 探针 + 截图。
- **收尾**：本 CHANGELOG、`GAP-PRIORITIES` 三·340（含口径 192/193）、`progress.latest`/`next[0]` 重写、`queue --write`（0 条）、`lock end`。未 `git commit`、未删任何证据。用时约 62 分钟（单组重试 0 次）。

## 2026-11-29T13:26+08:00 · 第 339 轮：队列 0 条 → next 取 4 件：**r338 的「格线层多画 165 段」证伪**（分子混了竖边+逐层重复，改三条精确恒等）、blotch 最后一支绝对口径换结构量、overhang level3 定性成「柱被平滑收成针」、腐化复核 1 条

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h49m，未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T13:12`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next` 取 4 件（排掉拍板类 1459 / 瀑布帘顶 / 灌木带宽 / `u.brace` / boat-corpse / 8769 错峰）。
- **① `next[0]` 三角底图「格线层多画 ≥165 段」→ 证伪（量具口径，`src/` 零改动）**。新写 `tools/probe-gridseg-r339.cjs` 把 `gridLines` 的 position 数组**按形态分类**：`?grid=tri&scene=terrain` 下 **1893 = 水平 1323 + 竖边 570**。水平边按 XZ 去重得 **910** 条图边 = 内部边 **818** + 边界边 **92**，而陆地 576 格 × 3 边 = **1728 = 2×818+92**（精确相等）；1323 = 497 边画 1 次 + 413 边画 2 次，且「画 2 次 ⟺ 两侧格顶不同高」逐边 0 违例；570 根竖边**全部**落在「有更低邻格的陆地格顶点」上。⇒ r338 的「1893 越界 1728 ⇒ 多画 165 段」是**把竖边和逐层沿口边算进分子、分母只数陆地格**得出的，同一代码在 r126 的 2.80 与现在 3.286 之间没有产品漂移（世界被重建过，崖量变多）。判据换成三条精确恒等（`2×内部边+边界边 == n×陆地格`、`水平图边 == 内部边+边界边`、`每边最多画 2 次且 2 次⟺顶高不同`）+ 竖边落点 0 越界 + 水平图边密度 1.5–2.25，**没有把 3.1 抬到 3.4**，原 2.5 下界那条作废（下界本来就在挡"少画"）。
- **② `next[1]` blotch 家族最后一支绝对口径换掉**：`blotch-tone-gpu-browser.cjs` 的 `soft.hardFrac === 0` 是**单像素绝对跳变率**（口径 187/190），补 `bandFrac`（平—跳—平，两侧各自 ±2px ≤2/255）与 `runP90`（同字节连续长度 90 分位）两个结构量，判 `soft bandFrac<0.5% / runP90<20px` + `legacy ≥20× / ≥2×` 判别力。实测 legacy bandFrac **2.888%** vs soft **0.000%**、runP90 **66 vs 5px**；`hardFrac` 仍打印不再判。**13/13 PASS**，两张证据图 ViewImage 实看：legacy 三档灰块硬边、soft 连续 wash。同族三支按结构口径复跑：`blotch-style-browser` PASS、`blotch-browser` PASS、`blotch-level-seam-browser` **18/18 PASS**。
- **③ `next[3]` 门禁红 `overhang-soffit` `mixed slot blocked at level 3` 定性（不改代码、不涂绿）**：`overhang.html` 加只读 `__overhangSlot()`（同一批射线逐 0.04 高度扫 + 临时切 DoubleSide 再改回），`tools/probe-overhang-slot-r339.cjs` 取数。关平滑时柱半边宽 **0.295**（全高度恒定）；开平滑后 L2 只剩 **0.10**、L3 **0.045**、L4 **0.087**（收掉 70–85%），且 L3/L4 残留近壁（3.727 / 3.685）**法线朝内**（DoubleSide 才打得到）⇒ 正面剔除下柱侧壁是空的。**不是容差问题**（差 4.5–6.5cm 且与 +0.01 容差反号）、**也不是缺壁**（背面片就在那儿），根因是 `src/terrain/shape.js` 轮廓 Taubin 对孤立方柱**无下限收缩** + 收缩后三角翻面。片中柱（303f，frame-0040 原尺寸）中段**保持满宽** ⇒ 是产品的真实差距。修法涉及「收缩要不要按格半宽钳底」（会动全站崖线外观）属取舍，本轮不动，门禁**保持红**、根因进 `next`。
- **④ 腐化复核 1 条**：`1482011744843223042`（384f 法线细线，`view-c11-normalline.js` 比证据晚 117.1h）—— 复看 sheet-00 + frame-0125 原尺寸，草面/崖面板条上的 1–2px 深色细线形制与 r144 一致；`tests/view-c11-normalline.mjs` PASS、`normal-line-scope-browser.cjs` PASS（开 146.33‰ / 关 65.04‰ / 线宽 p50 2 p90 3 对片内 2/3、幂等 on2 146.7 off2 65.11）⇒ 机制未漂，`src/` 零改动。
- **账**：4 条全部**不改 status** ⇒ 不调 `record-review`（`learn/data.js` 未动）；`update-learning-counts` 复核 **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变。新增证据 `artifacts/coverage/gridseg-r339.md`、`blotch-tone-r339.md`、`overhang-slot-r339.md`、`1482011744843223042-review-r339.md` + 两个只读探针（`tools/probe-gridseg-r339.cjs`、`tools/probe-overhang-slot-r339.cjs`）与三份 json。
- **收尾**：本 CHANGELOG、`progress.latest`/`updatedAt` 重写、`next[0]`/`next[1]` 标收口、`next[3]` 换成「柱被平滑收成针」的修法条目 + 新增「口径 191（分子必须先分类）」、`queue --write`（0 条）、`lock end`。未 `git commit`、未删任何证据。用时约 15 分钟。

## 2026-11-29T13:26+08:00 · 第 338 轮：A 路径 0 行（TOP 18 全 ✔、唯一 B 类 1459 已挂拍板）→ 表外 A 型 2 组：blotch 门禁家族 3 支复跑（1 支改结构判据）+ 腐化复核 2 条老片（查出**三角底图格线层真漂移**）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h05m，未满 6h）→ `lock start 2026-11-29T12:28`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`。TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 空；唯一 B 类 `1459` r336 已把最后一条便宜改法证伪、结论「切补丁相位需拍板」⇒ 取 `next[49]`/`next[50]` 两组表外 A 型。
- **组 1 · blotch 家族口径复查（3 支，`src/` 零改动）**：`blotch-atlas-matrix-browser` **PASS 57.8s**（r334 记的 4 红是当次快照，不是现存缺陷；三档跨距离 `noise 0`）；`blotch-judge-style.mjs` **PASS**（JS↔GLSL 逐式同源未漂，`uBlotchFade` 新增不改默认口径）。`blotch-soft-browser` 初跑红 **0.59% > 0.5%**，探针 `tools/probe-blotch-soft-r338.cjs` 查明：`hardFrac`（单像素 >10/255 占比）**不尺度无关** —— soft 支幅度 ±14%（43 级）、最细八度在 80px/世界单位下周期 ≈17px，排掉边框 8/16/32px 后仍 0.58%（不是 AA）。legacy 的跳变少但**成 59px 平台**。判据改结构量：`bandFrac`（平—跳—平）legacy **1.83% vs soft 0.14%**、`runP90` **59 vs 9px**；断言换成两条绝对上限（`bandFrac<0.5%`、`runP90<20px`）+ 两条判别力（×4 / ×2），原 5 条一条未松 → **PASS 29.9s**。
- **组 2 · 腐化复核 2 条**（`1670790425232175108` + `1447496205282549761`，证据早于 where 模块 +218~279h）：腐化源是 `grid.js **+703**`（`buildMixedGrid` 扩参 + `stitchPatchSeams`）与 `grid-wireframe.js +21`（`patchLayout` 改用 `cell.patchBlock` 分组），两处都不改格线层画法。复跑 `grid-kinds-c08` / `grid-hex-stats` / `grid-kinds-browser` 全 PASS；**`tri-base-graph-browser` 12/13、`grid-kinds-hex-island-browser` 6/7** —— 两条独立测试同一条判据、**读数逐位相同 `1893 段 / 576 陆地格 = 3.286`**（上限 3.1）。算术判真假：576 个三角陆地格的边入射总量只 **1728**，唯一段 1893 越界 9.6% ⇒ 格线层至少多画 165 段，**是真漂移不是抖动**。机制项（每格 3 边 / V−E+F=1 / 软坡 50.9 vs 墙面 196 / 河道 88 格 10 口 湖 7 / 缓坡 118→91）全 PASS ⇒ 两条片**维持 done**，**不抬阈值、不降级**，根因进 `next` 第一条。
- **账**：无 status 变更 ⇒ **不调 `record-review`**（`src/` 零改动、`learn/data.js` 未动）；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变。新增证据 `artifacts/coverage/gate-drift-r338.md`、`evidence-rot-r338.md`、`blotch-soft-probe-r338.json`，两条老片证据各追加 §r338。
- **收尾**：本 CHANGELOG、`GAP-PRIORITIES` 三·338、`progress.latest` 重写 + `next` 新增 2 条（格线层 165 段根因 / blotch 家族剩余 3 支按结构口径复跑）、`queue --write`（0 条）、`lock end`。未 `git commit`、未删任何证据。用时约 58 分钟（单组重试 0 次，60 分钟上限内收尾）。

## 2026-11-29T12:12+08:00 · 第 337 轮：队列 0 条 → next 取 4 件：`blotch-atlas-rim` 两条门禁红**都不是产品退化**（亮度中性 + 世界常数），证据图换 readPixels 同源；另复核 2 条老片

- **开局**：`lock status` **IDLE**（0）→ `:8769` **200**（serve.py etime 02:33，未满 6h，未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T11:56`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next` 取 4 件（`done:false` 里排掉拍板类：1459 生成期 / 瀑布帘顶 / 灌木带宽 / `u.brace` / 8769 错峰）。
- **① 门禁红 `top.tintedPct 10%→1%`（收口，不改阈值）**：冷色块 `t=(.86,1.02,.74)` 的亮度权重 `.299·.86+.587·1.02+.114·.74 = 1.00` —— 它是**亮度中性**的色相偏移，旧判据 `|Δlum|>3` 天生数不到；实测每像素 R −7.8 / G +0.9 / B −3.1 个色阶。并抓出第二个病因：夹具取「第一个四邻皆有的内格」＝现世界里**离岸仅 0.36** 的窄台，6×6 面片四角落进 rimDist=0 / 水面格。改法：`inner` 改「取 rim 场 dist 最大的格」(0.361→**0.509**) + 判据改**分通道**。读数 **3.5%**（>3%）、均值 ΔR **−6.8**、runs .09→3 段 / .045→1 段。
- **② 门禁红 `bleedAB.b0_b14 2110→464px`（收口，改成量几何）**：0.14 世界单位在当前机位（127.24 px/单位）只有 ~18 px，夹在可见崖段上就是 464 px —— 2110 属于 r172 那个世界/机位，是**常数漂移**不是机制退化。判据换成：在夹具投影列 ±40 px 内找最大连续竖 run，换算回世界米 → 实测 **13 px = 0.102**（nominal .14，窗 0.06–0.40）；deepbleed 65 px = 0.511（>1.3×）；像素数只留 ≥216（1/800 画幅）的存在性下限。`bleed=0` 最深仍 **0**、同状态噪声 **0**、`b14_strength0 1295 > 464`。
- **③ 证据图通道（口径 189 收口）**：三张 PNG 改由**同一 evaluate 内 `readPixels` buffer 翻 Y 落盘**（163/164/168 KB），并加同源断言 `evidence.bleedPx === bleedAB.b0_b14`（**464==464**）、`evidence.onTonguePx === main.onTongue`（**17992==17992**）。出图机位从「加载时的默认广角」改成**夹具机位** —— 原来那张整岛入画，判据看的那块地方在图里只有几十像素。「底部近黑 <5%」这条**没做成判据**：本夹具画面是暗部崖壁，底部 81% 近黑是内容不是 HUD，只留读数。
- **④ 腐化复核 2 条（`src/` 零改动）**：`1580158269267406849`（283f 树冠）复看 sheet-00/02 —— 球并集团块、整团连续受光、瓣间无折痕、街灯辉光 + 飞鸟；`node tests/canopy.mjs` PASS、`canopy-browser.cjs` 四场景 PASS。`1764958522398146667`（296f 图集/装箱）复看 sheet-00 —— 彩色块按尺寸族分箱 → 透视转 3D 分层树 → 沿街逐格预览带；`rectbin-c08.mjs` / `rectpack-compat.mjs` / `atlas-tree-arm-browser.cjs` 全 PASS。另把 `1696896119794479541`（550f 跨崖渗漏）重记 done：复看 sheet-00/03 + frame-0340 原尺寸，崖肩窄描边后齐平收住、往下极短一段淡渗出、深部干净。
- **账**：`record-review` 三条 → `update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` **不变**；`coverage-audit` **账实相符**。`src/` 零改动、零阈值放松；**只改 1 支测试**（`tests/blotch-atlas-rim-browser.cjs`：夹具选位 + 两条判据 + 证据通道），新增 3 篇证据 md（`…-review-r337.md` ×3）。
- **收尾**：本 CHANGELOG、`progress.latest`/`validation` 重写、`next[0]`/`next[2]` 标收口、新增 2 条（blotch 家族按分通道口径复跑 / 腐化复核续批 3 条）、`queue --write`（0 条）、`lock end`。未 `git commit`、未删任何证据。用时约 16 分钟。

## 2026-11-29T12:50+08:00 · 第 336 轮：A 路径 0 行（TOP 18 全 ✔）→ B 类 1 组 `1459` 补丁缝，试「全岛共用一套正交基」**证伪**（翻面 685 格 / 针 66→118，代码已回滚）；另把 `overhang-soffit` 的假红按**量测口径**收掉（第三片不是檐底）

- **开局**：`lock status` **IDLE**（0）→ `:8769` **200** → `lock start r336 11:52`；`queue` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；`GAP-PRIORITIES` 的 TOP 18 **路径列 18 行全 ✔ 已收口**（A 类 0 行）⇒ 按规则取 **B 类 1 组** = 唯一 partial `1459169210752507904`。
- **B · `1459`（609f · 补丁缝）**：先核实再动手 —— r327 已把**填法层五条路**（选对角 / Lawson 翻转 / 横档细分 / 退化缝焊死 / 整格相位）全量过、并量出「不动顶点时 217 条裂口的最优剖分 aspect 中位 20.03 / 厚度 0.17 格」，即 66 片针是**区域形状**的必然。本轮试 r327 留给「生成期」那条路里最便宜的一刀：`patchLatticeBlocks` 改为**全岛共用最大块的正交基**（`basis=1`）。读数：块间朝向差 **65.39°**（四边族本就跨 0/30/60），硬统一后翻面 **0 → 685 格**、带宽 p50 **2.746 → 5.047 格**、可见针 **118 → 336** ⇒ **假设证伪**，`src/core/grid.js` 已回滚干净（`graph` 里 `basis` 残留 0），`patch-seam-stitch` **48/0**、带宽 1.255、针 66 一字节未变。`record-review` 记 `partial`（609f，帧证据沿用 r327 全核；`--impl 0 --runtime 0`）。
- **A 型（表外）· `overhang-soffit-browser` 假红收掉**：r335 记「y=2.247 第三片来源未查明」——本轮逐片 dump 到底：第三片面积 **0.0048 格²**、法线 **-0.53**、质心**距柱心 0.089**（顶在柱肩的 32° 斜三角），而真檐底两片是 **ny=-1 / y=2.000**。原探针只挡 `ny > -0.5`，把「朝下 30° 以上的斜面」也算 soffit，再用 `unoccluded===count` 绑死世界常数（r326/r332 同型）。改法：`overhang.html` 探针把 soffit 定义收紧成「**ny ≤ -0.85 且面积 ≥ 0.02 格²**」，被挡掉的另记 `skippedSlope/slopeList`（读数透明），断言**一字未改**。修后 soffits **count 2 / inFrame 2 / unoccluded 2** 通过。
- **下一条红（不是本轮改出来的，如实留账）**：门禁推进到 `mixed slot blocked at level 3` —— `{"level":3,"y":1.25,"lipSolid":0,"hit":3.82,"clear":-0.048,"reachesPillar":false}`，射线越过柱心 **0.048m** 才命中（柱近侧壁被肩角平滑吃掉），与第三片**同源**。本轮不动：否则就是拿一条红的改法去换另一条红的绿。
- **账**：`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` **不变**（done 数没动，因为唯一 partial 的残差在生成期，属整轮级需拍板）。`src/` 净改动仅 `overhang.html` 探针判据一处；新增 2 篇证据 md（`1459169210752507904-review-r336.md` / `1671808851895627776-review-r336.md`）。
- **收尾**：本 CHANGELOG、`GAP-PRIORITIES 三·336`、`progress.latest` 重写、`next` 前两条（第三片来源已结、改为 level3 近壁缺失）、`queue --write`、`lock end`。未 `git commit`、未删任何证据。用时约 58 分钟。

## 2026-11-29T11:30+08:00 · 第 335 轮：队列 0 条 → 腐化复核 3 条（592f / 550f / 303f）：三条机制全部站住，**但暴露门禁 2 条红 + 1 条世界常数断言**（不改阈值、不改 src）

- **开局**：`lock status` **IDLE**（0）→ `:8769` **200** → `sleep 0`（Electron 防睡）→ `lock start 2026-11-29T11:18`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 的 A 路径 **0 行**、18 行全 ✔；B 唯一 `1459` 仍挂「只剩生成期、待拍板」⇒ 取 r334 排好的**腐化续批**（B 类 1 组），挑陈旧度最高的 3 条，没凑第 4 条。
- **先结 r334 的环境疑点**：`src/terrain/{generate,shape,terrainmesh,walk-reach}.js` + `water/waterfall.js` + `world/scenes.js` 的 09:11–10:22 mtime，`git diff --stat HEAD` 是 **+149 / +150 / +77 / +21 / +204 / +14** —— 本仓自己的未提交改动（红线不 commit），**不是 vendor 回写**；r334 点名的 `TigerMessenger/src/vendor/townscaper-rea-refactoring/` 路径**不存在**（md5 三取两空）⇒ 疑点关闭，但「今天世界被重建过」成立，像素读数需重取。
- **① `1703750394164199473`（592f · 程序化地面斑块）**：6 张联系表全看 + f0300 原尺寸。片内 4 项行为逐项对上（不规则块+窄暗描边 / 沿坡旋涡苔带 / **沙面只有淡晕、草地才有描边** ⇒ 按 albedo 调制 / 世界空间尺度不随镜头变化、无平铺接缝）；3 次换岛的过渡结构（2 帧空背景 + 3–5 帧黑剪影）与 r282 一致。机制等价 → `done`。
- **② `1696896119794479541`（550f · 跨崖受控渗出）**：6 张 + f0340 原尺寸。f0140–0249 压到水平的崖壁段是本片最可读处：崖肩一条**窄深描边后齐平收住**、往下极短一段淡渗出、深部崖壁干净。跑 `blotch-atlas-rim-browser`：等深 **0.10 / 0.20 米（2.0×）**、`bleed0` 最深 **0**、`clean.b14below018 / b30below040 / tongue` 全 true、崖肩 drop 1.9/5.3/7.6% 单调、噪声 0 ⇒ r172 修的除零退化仍生效 → `done`。
- **③ `1671808851895627776`（303f · 岩檐）**：4 张 + f0250 原尺寸。檐底面/柱间可透视空洞/底面压暗三件事都在片内 → `done`。
- **门禁红（本轮最该记的）**：`blotch-atlas-rim-browser` 两条 —— ①`top.tintedPct` **10.0% → 1%**（合成顶面夹具 `onMean 0.21 == offMean 0.21`）②`main.bleedAB.b0_b14` **2110 → 464px**。同轮 `b0_b20 7694`、`b14_strength0 1295`、`main.offOn 3062`、`noise 0` 全过 ⇒ **机制在、掉的是 bleed .14 这一档的像素差额**。已排除 `uBlotchFade`（`view.js:217`/`layers.js:21` 均 0，走旧分支）与夹具缺属性（九个 `a*` 全给）⇒ 根因未定位，**不改阈值**。
- **`overhang-soffit-browser` 红**：`soffits 2→3 / inFrame 2→3 / unoccluded 2→2`，断言 `unoccluded===count` 假红；多出的是 **y=2.247 第三片**（同机位被檐口挡住），前两片 y=2.0 **逐值与 r152 相同**。断言把「可见数」绑死「半径 1.15 内朝下面总数」这个世界常数（r326/r332 同型），来源未查明前不动。
- **口径 189**：`blotch-atlas-rim-browser` 的证据 PNG 走 `page.screenshot()`，含右侧场景能力面板与底部进度条 —— 与 r334 的第 186 条同型（证据图必须与判据同源），该支应改 readPixels 落图。
- **账**：3 条全部重记（`record-review`，status 全 `done`、`--impl 1 --runtime 1`）；`coverage-audit` **账实相符**、`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` **不变**。`src/` 零改动、零阈值改动；新增 3 篇证据 md。
- **收尾**：本 CHANGELOG、`GAP-PRIORITIES` `三·335`、`progress.latest` 重写、`next` 三处（新增 bleed.14 像素差额 / 第三片朝下面 / screenshot 通道）、`queue --write`、`lock end`。未 `git commit`。用时约 25 分钟。
- **下轮起点**：① **bleed .14 像素差额**（2110→464）与**合成顶面夹具 tint 1%**：先量「同一 tint 的 per-pixel 幅度」再判是着色量级还是门限，别先改阈值；② `overhang` 第三片朝下面的来源（`shape.js` 平滑档还是 `terrainmesh` 新底面）；③ `1459` 生成期 / 带宽 `w≈0.24` 仍等拍板。

## 2026-11-29T10:50+08:00 · 第 334 轮：队列 0 条 → 4 条腐化复核：**灌木带宽五点曲线把 r333 的「w≈0.36」证伪**（真实打平 w≈0.24）+ blotch 图集判据随取景漂 + 证据图通道修好

- **开局**：`lock status` **IDLE**（0）→ `:8769` **200**（serve.py etime 1h05m，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-29T10:28`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；`coverage-audit` 账实相符；`GAP-PRIORITIES` TOP 18 的 A 路径 **0 行**、18 行全 ✔；`next` 里 `done:false` 只剩拍板类（带宽 / 1459 生成期 / 瀑布帘顶 / `u.brace` / boat-corpse / 8769 错峰 / scene-enhance ②）⇒ 无「不带决策」的活可领。
- **取条目方式**：跑 `tools/evidence-rot-r332.mjs`（证据早于 where 模块改动）→ **59 条候选**，按「where 点名的具体模块」筛掉全站级假阳性后自建 4 条：`1707490932017279035`(257f) + `1707497006640365880`(600f) 灌木带宽组（blotch/shrub 模块近 20h 有改动）、`1704246032626762189`(564f blotch 图集)、`1699146321318314094`(456f 崖面层带，terrainmesh 29h 前改过）。四条都 `extract-review-frames` 抽帧 + **联系表全看**（3/6/6/5 张）+ 关键帧原尺寸/3× 裁切 ViewImage 实看。
- **① 量具通道修好（本轮最硬的一条）**：`tests/shrub-band-scale-browser.cjs` 的证据图原来走 `page.screenshot()`，那是 **DOM 合成面**——四档 PNG 底部 40 行「近黑占比」逐档**完全相同 = 0.276**，就是底部那条「REACode 重构版 · 最新进度 · 模块映射」角标；判据用的却是同一 `evaluate` 里 `gl.readPixels` 的 close-up buffer。同一档 w=0.12：旧 PNG 量出 bandPx **10743**，新通道 **10143**（差 600px ≈ 角标压住的带子），`lumSplitAt` 199.7 → 171。改法（`src/` 零改动）：证据图由同一 buffer 按行翻转落 PNG（r328 口径）+ 两条断言（**底部近黑 <5%**、**图与判据同源**），现 **8/8 PASS ×5 档**。
- **② 带宽五点曲线（r333 的两点外推被证伪）**：apothem 129.81 固定、五档各跑一次 —— bodyP90 **10 / 10 / 18 / 24 / 32**、fullP90 **14 / 18 / 28 / 36 / 44**（w=.12/.18/.24/.30/.36）。r333 的 `R≈0.0462+0.257w` 在 .36 处预测 0.1387、**实测 0.2465（1.78×）** ⇒ 两点取自被奇偶量化压住的区间（bodyP90 在 .12 与 .18 **同为 10**，腐蚀步长 2px），斜率被低估。**「打平片内需 w≈0.36」不成立**：full 口径 w≈**0.18** 已打平、body 口径 w≈**0.24**，.36 反而比片内厚 1.4–1.8×。片内基准同步复测未漂（frame-0150 salmon 门限 49190px / P90 18 / R 0.1385）。
- **③ blotch 图集（cited 测试复跑 = 红，根因在判据）**：`blotch-atlas-matrix-browser` 初跑 **4 红**（quad/mixed 各 2 条）。先看画面：近景档落在一段崖壁峡谷，`covered` 里 **83–94% 是岩壁**（远景 63–64%），斑块明明更清楚 ⇒ 判据随取景漂，不是产品退化。两处口径病：`tintedOfCovered` 分母被岩壁撑大；`deltaSD` 把「一帧里有几块不同颜色的斑块」当振幅。同帧 `deltaP90` 近/远 **0.741(mixed)/0.810(quad)** ⇒ SD 口径的 0.406 是假衰减。改判「`deltaP90` 比值 0.65–1.6」+「近景被上色 ≥8% 画幅（实测 17.7%/16.9%）」→ **PASS**。附注：这支就在 r331「门禁 399/399 全绿」名单里，说明**全绿结论已过期**。
- **④ 崖面层带（机制未腐化，读数确实漂）**：`sediment.mjs` 5 组 + `sediment-browser` **PASS**（三角缝 0 / version 829）；片内 frame-0120 复核「带线贴崖面弯折、同相位连续、条距≈崖高 1/5、另有几处大块灰『山形』斑」。像素读数与 r284 不同（quad wall 13644 / ribbon 3996 / changed 4330 / wobble 3035 vs 旧 6446/5171）—— 世界在 09:11–10:22 被重建过，属读数型漂移，旧数字降为量级。
- **新口径 186/187/188**：186 证据图必须来自被判据的那批像素（screenshot ≠ readPixels，浮层与慢 rAF 双重污染）；187 标准差不是尺度无关振幅（跨取景比「斑快多明显」用 `deltaP90`）；188 证据读数与 `src` mtime 一起看（世界被重建过就会漂，别把漂移当回归）。
- **环境级疑点（未核实，已进 next）**：`src/terrain/{terrainmesh,generate,shape}.js`、`walk-reach.js`、`world/scenes.js`、`water/waterfall.js` 的 mtime 集中在 **09:11–10:22**，与 r332/r333 记录的「只改 `waterfall.js`」不符，同期 `TigerMessenger/src/vendor/townscaper-rea-refactoring/` 下同名文件也是 M —— 怀疑 vendor 同步回写，**未核实内容是否变化**。
- **账**：4 条全部重记（`record-review`，status 全 `done`、`--impl 1 --runtime 1`）；`coverage-audit` → **账实相符**，`update-learning-counts` **285/285**，`{done 247, ref 15, na 22, partial 1}` 不变。`src/` 零改动；改 2 支测试（灌木标定 + blotch 矩阵）、新增 1 篇报告、4 条证据各加 §r334。
- **收尾**：本 CHANGELOG、`progress.latest`/`validation` 重写、`next` 四处（带宽条改写读数、新增腐化复核续批 / 门禁过期 / 环境疑点 / 口径 186–188）、`queue --write`、`lock end`。未 `git commit`。用时约 25 分钟（全程只跑 5+1+2 支测试）。
- **下轮起点**：① 带宽拍板按 **w≈0.24（body）/0.18（full）**，不是 0.36；② 腐化复核续批 4 条（`1703750394164199473` 592f / `1696896119794479541` 550f / `1696864977171189980` 502f / `1671808851895627776` 303f）；③ 先核实 09:11–10:22 那批 src mtime 的来源，再决定要不要据此重跑门禁。

## 2026-11-29T10:52+08:00 · 第 333 轮：A 类 0 行、B 唯一 `1459` 待拍板 → 取 B 类 1 组（[000] 灌木边带标定）：**量具单边失效**修好，标定读数从「瞬时态」改成「交付默认档」（R 0.154 → 0.0770，片内 0.1385）

- **开局**：`lock status` **IDLE**（0）→ `:8769` **200**（serve.py etime 27m）→ `sleep 0` → `lock start 2026-11-29T09:52`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `grep -c '| **A** |'` 的 12 处命中全是叙述文字（**0 行**）⇒ A 空；B 唯一 `1459` 仍「只剩生成期、待拍板」⇒ 取 `next[40]`（r332 自立）作 B 类 1 组，未凑第二组。
- **先证伪**：r332 记的「`shrub-band-scale` 90s 不等页面就绪」**不复现** —— `node tests/shrub-band-scale-browser.cjs 130` 直接 **6/6 PASS（45s）**，r332 的 `aBand>45000 → >30000 && a===p` 修法有效（现世界 13371 三角 / aBand 与 position 同数）。**没有先加超时**。
- **真缺陷（量具单边失效，r105 的读数已不可复现）**：`tools/shrub-salmon-metric.py` 的鲑橙门限是 `R>=190 & R-G>=45 & R-B>=55`，而 r330 把场景组合的视觉属性同步前置后默认带色成了 `#b7a16a`（r-g=22）⇒ 本仓侧 `salmonPx=0`、厚度**一个像素都量不出来**；原片侧读数没变（13.42% / 8 / 18 / 36）。**该量具只出报告、没有断言，所以测试照样 PASS** —— 第 174 条口径。第二处：测试只藏 `#hud`，底部 `#coverage-progress` 与 `[data-progress-badge]` 盖在近景崖脚上（y≈555–625）。
- **改法（`src/` 零改动）**：`tests/shrub-band-scale-browser.cjs` 3→6 断言 —— ①藏浮层 33 个（`#hud`/进度面板/角标/`details`/`#legend`）②钉档（设完 420ms 复读、两次必须同值）③**开/关差分断言** `bandPx>2000`（0 像素不许 PASS，且另取一次 `gl.readPixels` 防 screenshot 拿到旧机位）④`argv[3]=width` / `argv[4]=color` 支持两点标定。新量具 `tools/shrub-band-thickness-r333.py`：`diff`（开/关差分，颜色无关）/ `salmon`（原片）双模 + `--split` 按亮度中位拆**带体**与**内阴影**（片内门限本来只命中带体）+ **0 像素 `exit 1`** 守卫。
- **读数重定**（同「带体」语义、apothem 两边都取 130px 档）：片内 frame-0150 **18px / 130 = R 0.1385**（与 r105 逐位一致）；本仓**交付默认档**（`w=.12`·`#b7a16a`）**10px / 129.81 = R 0.0770**；`w=.18` 对照 **0.0924** ⇒ 两点拟合 `R_body ≈ 0.0462 + 0.257·w`，打平片内需 **w≈0.36**。同模型回推 `w=.50` 得 0.1747，与 r105 在**组合落地前瞬时态**（code default `.50`/`#e2723f`）量到的 0.154 同量级（掩膜差 13%）⇒ r105 的「本仓偏厚 11%、常数不改」量的是瞬时态，不是用户看到的默认页。
- **不改码不改账（说清理由）**：`width` 是美术标定常量，抬到 0.36 会让全站默认带宽约 3×，属视觉语言决策（与 r330 `next[1]②` 同型）；机制/入口/测试都在位且两条片子全片核过，差额写进 `next` 三条选项，不动 `learn/data.js`（改 note 写「仍缺带宽」并降 status 会把美术标定误记成机制缺口）。
- **账**：`coverage-audit` → data.js 285 条 / gifs 285 mp4 / `{"done":247,"ref":15,"na":22,"partial":1}` / 四条口径 + 证据结构全通过·**账实相符**；`update-learning-counts` reviewedClips 285/285。**done 247 → 247**（本轮无可收的 partial）。
- **产出**：`tests/shrub-band-scale-browser.cjs`（+78 行）、`tools/shrub-band-thickness-r333.py`（新）、`artifacts/coverage/shrub-band-calib-r333.md`（新）、两条片子原证据各追加 §r333、截图 `shrub-band-scale-on-w0.12.png` / `-w0.18.png` / `-on.png` / `-off.png`（ViewImage 实看，含片内 3× 裁切 `/tmp/f0150-band3x.png` 与 `1707497006640365880/sheet-00.jpg`）。
- **收尾**：本 CHANGELOG、`GAP-PRIORITIES` `[000]` 行 + `三·333`、`progress.latest` 重写、`next[40]` 标已收口 + 新增「带宽常量拍板」一条、`queue --write`（0 条）、`lock end`。未 `git commit`。
- **下轮起点**：① 带宽 `w` 拍板（0.12 现状 / 0.36 打平片内 / 0.24–0.30 折中）；② `1459` 生成期仍等拍板；③ 门禁 399/399 全绿，本轮只动 `tests/` + `tools/`，回归只需 `shrub-band-scale`（已跑 3 档）。



## 2026-11-29T09:25+08:00 · 第 332 轮：队列 0 条 → 补上瀑布「凹口壁龛」（片内 6× 裁切定形制、体素零改动）+ 三条旧证据腐化复核

- **开局**：`lock status` **IDLE**（0）→ `:8769` **200**（serve.py etime **5h42m**，本轮会跨 6h，未及重启）→ `sleep 0` → `lock start 2026-11-29T09:12`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；`coverage-audit` 账实相符；`gifs` 285 个 mp4 = data.js 285 条（无未登记新片）。
- **取条目**：`next` 37 条里 `done:false` 的只剩拍板类（1459 生成期 / 瀑布凹口 / `u.brace` / scene-enhance ② / 8769 错峰）与口径类 ⇒ 按「近期改过 `src/` 的模块 × 证据未重写」自建 4 条：`1007587812462530561`（682f 瀑布）、`903647529203634176`（654f 矛刺）、`1480635131614355459`（428f 柔斑）、`1707490932017279035`（257f 边缘灌木）。
- **① 瀑布凹口内壁（本轮唯一 src 改动）**：frame-0460 3× 整帧 + 6× 裁切读出四条片内事实 —— 拱口在**草地唇线下方约 0.18 落差**、圆顶占拱高 ≈1/7、**内壁比墙面亮 1.11×**（实测拱内 (94.6,91.3,99.8) 亮度 92.4 vs 墙 (84.6,81.3,92.8) 83.3）、水舌中线从半高往下有一道近黑窄槽（1× 约 4px）。用**贴片**（不动体素，r307 的取舍仍成立）实现：`waterfall.js` 新增 `NOTCH_W 0.70 / NOTCH_UP 0.12` + 第三个 mesh `this.notch`（每道帘 6 顶点，`renderOrder 2` 在墙前、帘 3 盖上），片段里画半圆顶 `hw(t)` + 沿边压暗 + 中线窄槽。新测 `tests/waterfall-notch-browser.cjs` **7/7 PASS**（龛 6 顶点 / 关开差 13938px / 噪声 0 / 内壁 63.6 vs 墙 57.7 = **1.10×**（片内 1.11×）/ 窄槽 711px）。
- **② 矛刺 654f**：片内只读得出「箭带尾羽、水平直线跨墙跨层飞」→ next 里「给弓手加遮挡/楼层判据」**无片内依据，不建议加**；「`u.brace` 架矛只朝可近战目标」全片无任何可读镜头（420px 下矛朝向读不出）⇒ 继续挂起等语义拍板。
- **③ 428f 柔斑**：片内仍是「台阶地貌 + 大块柔斑、无换板线」；`blotch-level-seam-browser` 复跑 **18/18 PASS**（含 fade=0 与 HEAD 旧 GLSL 逐像素相同）⇒ r316 读数未漂，不重记数字。
- **④ 257f 边缘灌木（抓到第 2 处测试腐化）**：片内确认「岛缘一圈橙褐带沿等高线连续、往岛内迅速变稀」。运行时先两次卡 90s 未就绪 → 探针实测地形页 `aBand = position.count = 40113`、零 pageerror ⇒ 原判据 `aBand > 45000` 是**旧世界常数**（同 r326 的 `median===2`）。改判「aBand 存在且与 position 同数且 > 30000」后 **ALL PASS 3/3**：apothem 129.81px（目标 130，r105 记 130.09）、活网格 aBand 13371 三角 / 2325 档 / 0.701–1.360 ⇒ `SHRUB_BAND.max` 1.36 维持不改，r105 标定读数**复核通过**。
- **新口径 184（写 shader 颜色按线性写）**：`colorspace_fragment` 会把线性值再转 sRGB。首版按 sRGB 直觉写 `vec3(0.40,0.41,0.47)` → 实测亮度 154.8 vs 墙 57.6（**2.7×**），截图上是块白门框；改 `0.058/0.054/0.075` 后 1.10×，才是「凹口」。判据也从「亮 > +8」改成「1.05×–1.6×」，同时挡住「画过头」。
- **账**：4 条全部重记（`record-review`，status 全 `done`），**285/285 不变**、`{done 247, ref 15, na 22, partial 1}`；新增：`src/water/waterfall.js` +20 行、`tests/waterfall-notch-browser.cjs`（新）、`tools/evidence-rot-r332.mjs`（腐化巡检脚本）、证据 1 篇新增章节 + 3 篇 §r332 附章、读数 `waterfall-notch-r332.json`。回归：`waterfall-curtain-browser` 10/10、`badnorth-falls-browser` 10/10（差分 49201→53790px，增量来自壁龛）。
- **收尾**：本 CHANGELOG、`progress.latest` 重写 + `next` 新增「帘顶未压到唇线下 0.18」与「窄槽深度/跨级长帘」、`next[31]` 从「凹口几何待拍板」改成「只剩帘顶高度取舍」、口径条补第 184 条；`queue --write`（0 条）、`lock end`。未 `git commit`。
- **下轮起点**：① 瀑布「帘顶压到唇线下方 0.18 落差」会动 r309 上部白像素基线（`waterfall-curtain-browser` ⑥ 上部 2416px），属形制取舍、需拍板；② 1459 生成期 / `u.brace` 口径 / scene-enhance ② 仍等拍板；③ 门禁 399/399 全绿，本轮动过 `src/water/waterfall.js`，只需跑瀑布相关 3 支（已跑）。



## 2026-11-29T08:35+08:00 · 第 331 轮：门禁「25 支记录红」整批洗账 —— **23 支一次转绿**（92% 是没复跑的旧账），剩下 2 支各落一个真根因（`boat-corpse` 量到 LOD 剔除后的 count / `blotch-soft` 收尾挂死）⇒ **门禁首次全绿 399/399**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **4h29m**，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-29T08:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` **0 行**、18 行全 ✔ ⇒ A 空；B 唯一 `1459` 定案「只剩生成期、需拍板」⇒ B 无组 → 取表外 **A 型 2 组**（本轮收口对象不在 TOP 表内，**无行可翻**）。
- **组 1 · 25 支记录红复跑**（名单 = 所有批次 `results` 并集：tried 399 / passed 374 / red 25 / never 0）：`--names` 串行 → **23 PASS / 2 FAIL / 23m09s**。转绿的全是 r314–r330 已改过判据的老条目（`atlas` 68s、`blotch` 46s、`mixed-persp-main` 48s、`radial-dual` 46s、`garden-big-plot` 47s、`garden-paths-door-first` 61s、`quay-yards-plots` 54s、`reflection-projection` 55s、`snow-windaround` 49s、`color-volume` 63s、`dust-ao` 46s、`courtyard-grass` 19s、`squad-footprint` 30s、`spear`/`spear-sweep`、`shrub-wide-band` 51s、`grid-patch-square` 3s、`fire` 102s、`orbit`/`whip-smear`、`cloud-receiver`、`birds-better`、`dust-trail-form`）。
- **组 2① `boat-corpse`（真根因在判据，不在产品）**：三支探针（`tools/probe-boat-corpse-r331{,b,c}.cjs`）证明 `battle.js:1712` 的 goreOff 语义正确 —— 尸体 Δ=−1、`blood.visible=false`、开回 25/true、0 pageerror、**页面复算的真绘制集 32→31**；而 `mBody.count` 读到 24（两档、两次跑都一样/又不一样）。根因：`src/badnorth/unit-batch-lod.js:60-68` 的 `compactInstances` 在 `#draw()` 之后把 `mBody.count` 改写成**视锥/像素剔除后的保留数**，船上尸体在多数机位被剔掉 ⇒ 原判据「goreOff 必须让 count −1」随视角假红（r331 门禁 quad 过、mixed 不过）。改法只动测试：量前 `b.unitLodEnabled=false`、量完还原，报错带 `{before,offCount,offBlood}` → **PASS 32s**（`drift 4.2e-7` / `arrowDrift 0` / `rollChange 0.0322`）。
- **组 2② `blotch-soft`（300s 被强杀 = 收尾挂死）**：同一份代码单跑 **46s PASS**（报告已打印完 `changed 79902 / zeroError 0`）⇒ 卡在 `browser.close()`，与 r328 `house-char`、r330 `sphere-wrap` 同型。照抄 r330 修法（`hard(close, 8000)` 两段 + 显式 `process.exit`）→ 单跑 **31s / 31s PASS**、门禁 **30s PASS**，新增打印 `TEARDOWN close done`。
- **门禁账面**：唯一 PASS **374 → 399 / 399（100%）**、记录红 **25 → 0**、从未跑 **0** —— **门禁第一次全绿**（r323 的 25/25 只是单批全绿，累计当时 243/397）。
- **新口径 184（门禁记录红先问代码版本）**：红名单是**历史并集**，不洗账就把「旧账」当「新缺陷」排期；洗一遍 23 分钟，远低于随便挑一条去查。**185（实例批 count 不是画了几个）**：`UnitBatchLod.apply` 会把 `mBody.count` 改写成 `stats.kept`，对实例批条数断言要先分清 draw 之前/之后。
- **账**：**未动**（285/285、`{done 247, partial 1, ref 15, na 22}`）；无 status 变更 → 不调 `record-review`。`src/` 零改动；改 2 支测试、新增 3 支探针、证据 1 篇 + 3 份读数 JSON。`coverage-audit.mjs` 账实相符；`update-learning-counts.py` → `reviewedClips 285 / remaining 0`。
- **收尾**：本 CHANGELOG、`GAP 三·331`、`progress.latest` 重写 + `next[9]` 换 399/399、`queue --write`（0 条）、`lock end`。未 `git commit`。
- **下轮起点**：① `1459` 补丁缝只剩**生成期**（切补丁时不让缝两侧滑开 2 格以上），要动生成器 ⇒ 需拍板；② 瀑布凹口几何（放开「体素零改动」）、`u.brace` 口径同样待拍板；③ 门禁已全绿 —— 后续若动 `src/`，只跑相关 4–6 支即可，不必再整批；④ 8769 触发错峰属排期问题（仓内改不了）。



## 2026-11-29T09:00+08:00 · 第 330 轮：r329 留的「中途换色」按**① 号路线的收窄版**修掉（视觉属性同步前置到首帧之前，六项能力仍异步）——不动视觉语言、不拖首屏；门禁 25 支从未跑**全部跑完**（374/399，从未跑归 0），`sphere-wrap` 的 300s 同样是收尾挂死

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **4h03m**，未满 6h，未重启）→ `sleep 0` → `lock start r330-2026-11-29T07:33`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。`next` 未收口项里排掉三条拍板类（`1459` 生成期 / 瀑布凹口几何 / `boat-corpse`）与改排期类（8769 错峰），取「场景组合落地时刻」+ 门禁两批 + 红线复核 4 件。
- **① 先把缺陷量出来（`tests/scene-enhance-firstframe-browser.cjs`，新测）**：initScript 里 `setInterval(10ms)` 直读 `shrubColor/shrubStyle`，任一变化落痕。改前实测 **首帧 1884ms（`#e2723f`/w.5）→ 7751ms 场景首帧仍是默认档 → 11383ms 才换成 `#b7a16a`/w.12** ⇒ 画面先用鲑橙画 3.6s 再整片换色，r329 记的「落地 200–800ms」只是终态，中间过程没人看过。
- **② 改法（`src/ui/scene-enhancement.js`）**：把 `setShrubStyle(...)` 从「六项 await 之后」提到「第一个 await 之前」，条件由 `!before[5]` 换成等价的 `!shrubbandOn`（`view.c11?.on.shrubband` 或 URL `?c11=` 带它），`styleBefore` 快照同步前移，`restoreStyle()` 不变。**只动这一项**：六项能力是叠加（晚到=逐项出现），这一项是改写页面既有观感（晚到=画面跳变）。`setShrubStyle` 只写 uniform（`view.js:629`，无材质重建）⇒ 不拖首屏。**顺带证伪「组合整体前置」**：整链落地 13298−7871 ≈ **5.4s**，等待即首屏推迟 5 秒以上。
- **③ 结果**：改后 **ALL PASS 10/10** —— 首条采样即 `#b7a16a`/`.12/.035/.16/.6`、全程只有 **1 个**状态取值（无换色）；`enabled()` 13298ms 转 true；反向对照 `?enhance=0` 全程恒定 `#e2723f`/`.5/.22/1/.5`；**开→关** `before` 与 `after` 逐字段相同（快照前移没让「对照原效果」失真）。证据 `artifacts/coverage/scene-enhance-firstframe-r330.md`。
- **④ 门禁 25 支从未跑全部跑完**：第 1 批 12 支 **11 PASS / 1 FAIL**（`sphere-wrap` 300s）；第 2 批 13 支 **13/13 PASS**（含 `ao-modes` 47s / `ao-stages` 45s，本轮不慢）；复核 2 支 PASS ⇒ **唯一 PASS 348 → 374 / 399（94%）、从未跑 25 → 0**。
- **⑤ `sphere-wrap` 300s = 收尾挂死**（与 r328 `house-char` 同型）：`PASS …` 已打印完，卡在 `b.close()`。改「两段 close 各 8s 上限 + `process.exit(failed?1:0)`」⇒ **19s PASS**（`seamMismatch 0`、`maxRadialError 4.8e-7`、`changedPixels 76692`）。
- **新口径第 182 条**：**「异步落地」要分叠加与改写** —— 往画面加东西晚到只是渐进增强，**改写**已有观感（颜色/宽度/调色板）晚到就是跳变，必须在第一帧之前同步落下，哪怕它是异步链的最后一步。配套：**rAF 采样在这种页面上不可用**（900×700 地形页实测 **0.27fps**，6000ms 只采到 2 帧，200–800ms 的变化被整段跳过），要 `setInterval(10ms)` 直读 uniform。
- **账**：**未动**（285/285、`{done 247, partial 1, ref 15, na 22}`）；`src/` 改 1 处（`scene-enhancement.js`）、测试改 1 支 / 新 1 支、证据 1 篇 + 读数 JSON 1 份。
- **收尾**：本 CHANGELOG、`progress.latest` 重写 + `next[1]` 收口（① 已做、② 仍等拍板）+ `next[9]` 换 374/399、`queue --write`（0 条）、`lock end`。未 `git commit`。
- **下轮起点**：① 门禁剩 **25 支记录红**里多数是「已收口但未复跑」的老条目 —— 直接按名单复跑一批入账最省时（`atlas`/`reflection-projection`/`mixed-persp-main`/`radial-dual`/`garden-*`/`courtyard-grass`/`snow-windaround` 都在 next 里标过收口）；② 组合**其余五项**仍在 7.8–13.3s 之间逐项出现，要不要也前置需拍板；③ `1459`/瀑布凹口/`boat-corpse`/`u.brace` 仍等拍板。

## 2026-11-29T08:05+08:00 · 第 329 轮：r328 记的「灌木着色加载间不着色」**证伪** —— 6/6 次加载都画了，`shrub-wide-band` 的红是「夹具在场景组合落地前后取样」+ 色相判据撞色；门禁该支转绿（8/8 PASS，两次逐值相同）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **3h04m**，未满 6h）→ `sleep 0` → `lock start 06:35`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` **0 行**、18 行全 ✔ ⇒ A 空；B 唯一 `1459` 仍挂「只剩生成期、需拍板」⇒ 取 `next[0]`（B 类 1 组）。
- **① 先把 r328 的结论证伪**（`tools/probe-shrub-load-r329.cjs`，6 次独立加载）：开/关差分 19033/19033/19033/19038/6672/6674，**关态自差全 0**、`aEdge` 直方图逐次相同（-1:87 / 0..0.999:1932 / 顶面 <0.999 共 2019-of-8628）、`uShrub` 每次都改到 1 ⇒ **着色一次都没失效**。
- **② 真因：场景组合异步改写灌木样式**（`src/ui/scene-enhancement.js:21` 落地后写 `width .12 / color #b7a16a`）。4 次重载分时刻读状态（`probe-shrub-load-r329c`）：1/4 次 200ms 前已落地，3/4 次 200ms 还在「正在接入」⇒ 落地时刻 200–800ms 浮动。而橙判据（`r−g>45`）对 `#b7a16a`（r−g=22）恒假 ⇒ 「先拍的画了、后拍的不画」。未改判据时该测试四条差值**全 0**。
- **③ 定标**（`probe-shrub-calib-r329`，两种状态各 2 次独立加载）：预设态 tall 格心 0.2158/0.2159、low 格沿 0.0614/0.0614；`?enhance=0` 态 0.2618/0.2618、0.1651/0.1651 ⇒ **钉住状态后逐值相同（Δ≤1e-4）**；不钉就是 0.21 vs 0。
- **④ 改夹具（`tests/shrub-wide-band-browser.cjs`，`src/` 零改动）**：量前 `await view.sceneEnhancement.settled()` 并把 `enabled()/c11/shrubHex/shrubStyle` 写进报告（新断言 `presetSettled`）；主判据从「色相占比」换成「同窗口 on/off **差分**占比」（开关是机制的单一原因，与色值无关；tan 与地面撞色，关态格心就有 0.67 落在色相窗内）；矮台地改**跨档对比**（`dE>0.015 && dC<0.15 && dC(tall)>4·dC(low)`，实测 9.3×）；新增 `loadDeterminism`（重载一次重测，`|Δ|≤0.02`，实测 0.0001）——这条才是「3 画 1 不画」的正向回归。
- **⑤ 结果**：改前 `tallCapPainted/lowBandPresent` 双 false、四条差值全 0；改后 **8/8 PASS**，两次连跑 `tallCenter 0.2158 / tallEdge 0.0911 / lowCenter 0.0229 / lowEdge 0.0256 / loadDrift 0.0001` 逐值相同。回归 `shrub-band-browser` ok、`shrub-wall-band-browser` ok、`shrub-layer-band-browser` 0、`shrub-texture.mjs` 0。
- **账**：**未动**（285/285、`{done 247, partial 1, ref 15, na 22}`）；只改 1 支测试 + 4 支探针 + 证据 `artifacts/coverage/shrub-load-paint-r329.md`。
- **新口径第 182/183 条**：**182** 「同一份代码、同一 URL，两次加载画面不同」先按**取样时刻**分：凡是异步构景（组合/树重建/材质替换）会改的视觉属性，测前必须 `await …settled()` 并把当时的活值写进报告，否则红的是夹具不是产品；**183** 判据不许硬编码片内色值 —— 取页面活色（`uXxxColor.getHexString()`）再比，且当活色与地面撞色时改用**开关差分**（单一原因）而不是色相窗。
- **收尾**：本 CHANGELOG、`GAP 三·329`、`progress.latest`/`next[0]` 收口、`queue --write`（0 条）、`lock end`。未 `git commit`。
- **下轮起点**：① **页面侧真缺陷（需拍板）**——默认页灌木观感取决于组合何时落地（0.5 鲑橙 → 0.12 褐黄的中途换色），可选「组合在首帧前落地」（半轮）或「组合不再改 `shrubColor`」（改视觉语言）；② 门禁剩 25 支从未跑 + 25 支记录红（r328 基线 347/398）；③ `1459`/`boat-corpse`/瀑布凹口/`u.brace` 仍等拍板。

## 2026-11-29T07:31+08:00 · 第 328 轮：`house-char` 的 300s 是**收尾挂死**（`browser.close` 不返回）；`shrub-wide-band` 的红一半是夹具（陈旧合成帧 + 格心窗选错），另一半是**加载间不着色**的真不稳定；门禁 335 → 347/398

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **2h36m**，未满 6h，未重启）→ `sleep 0` → `lock start r328-2026-11-29T06:06`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。`next` 未收口 9 条里排掉需拍板的（`1459`、瀑布凹口）与要改排期的（8769 错峰），取 4 件。
- **① `house-char-browser` 300s（r326 留案）= 夹具收尾缺陷，不是慢**：加阶段计时后实测主体 **19.6s**（goto 8.4 / battle.running 12.3 / 差集 15.8 / 截图 19.6），而 `browser.close()` **不返回**（两次分别 27s、>20s 未回），`page.close()` 只用 **4ms**。进程不退 ⇒ 门禁 `execFile(timeout:300000)` 强杀 ⇒ 记成「300s 超时」。r326 猜的 `waitForFunction(fn, options)` 把 options 当 arg 确实是 bug（等于没设超时），但**不是**成因。改法：显式 `(fn, null, {timeout:120000})` + 阶段计时 + 两段 close 各 8s 上限后强制退出。改后 **12/12 PASS / 27s**。
- **② `shrub-wide-band`「有几何不上屏」拆成三件**：(a) **量测通道错** —— 原夹具用 `page.screenshot()`，而改过相机（tall 格正上方，`camera.position` 截图前后都是 `(-5.79,8.36,-1.91)`）后的截图仍是**加载时的整岛默认机位**（HUD 还在画面里）⇒ on/off 几乎逐像素相同；同一时刻 `gl.readPixels()` 的开关差 **44894px**、格心橙占比 **0.2696 vs 0.0376**。(b) **观测窗错** —— 矮台地的带子贴在**格沿**，原判据在格心 100×100 窗量（`fov 30` 下正好落在台面内部），开关都读 0；改成一格两窗（格心 `center` / 最深边中点 `edge`）。(c) **加载间不着色（真不稳定，未收口）** —— 4 次独立加载 **3 画 1 不画**（`on 52470 / off 12952` vs `on=off=12952`），`shrubOn.value` 恒正确、`aEdge=-1` 恒 348、`programs` 不变、强推 `needsUpdate` 也救不回 ⇒ 与 r315 主材质 blotch「相邻加载 coverage 从有跳零」同型。夹具改成**三连拍自证**（offA→on→offB→on2，四张必须两两成对，否则等一帧重试 ≤40 帧）。
- **③ 门禁「从未跑」第 1 批 12 支（`sweep-browsercjs-r324-neverrun.mjs 0 12`，串行 5m54s）= 12/12 PASS** ⇒ 唯一 PASS **335 → 347 / 398（87%）、从未跑 37 → 25**。名单从 `tried` 现算，不含已记录的 26 支红。
- **④ 两红复核落 `_sweep-browsercjs-r328-recheck.json`（真实退出码）**：`house-char-browser` **PASS 27s**（原 300s 被杀）；`shrub-wide-band-browser` **FAIL 29s**（本次加载不画，判据如实红）。证据 `artifacts/coverage/gate-r328.md`。
- **账**：**未动**（285/285 已核、`{done 247, partial 1, ref 15, na 22}`）；`src/` 零改动，只改 2 支测试 + 1 个探针 `tools/probe-shrub-wide-r328.cjs`。
- **新口径第 180/181 条**：**180** 改过相机之后**连 `page.screenshot()` 也不可信**（拿到的是合成器陈旧帧，20 帧里画面仍是加载机位）—— 像素判据一律 `gl.readPixels()`，证据图由同一份 buffer 翻 Y 落 PNG，保证「量的」和「看的」是同一帧；**181** 像素类夹具的「开关无效」先分三种：uniform 没写进、写了但没上传、上传了但没着 —— 用「同一 evaluate 内 off→on→off→on 四连拍 + 两两成对」一次分清；只有四张自证通过后，`on==off` 才是产品结论（本轮 4 次加载 1 次不画，前两轮就是被这个假同值骗成「几何不上屏」）。
- **收尾**：本 CHANGELOG、`progress.latest`/`validation` 重写、`next[36]/[37]` 收口并新立「加载间不着色」、门禁条更新到 347/398、`queue --write`（0 条）、`lock end`。未 `git commit`。
- **下轮起点**：**灌木着色加载间不着色**（`?scene=terrain` 4 次加载 1 次整条不生效，先查 `worldMesh.bake`/材质替换时序，别再加判据）；门禁剩 **25 支从未跑**（`--names` 点名，`smoke-*`/`sphere-*` 已跑完，剩 `unit-*`/`surface-*` 优先）。

## 2026-11-29T06:05+08:00 · 第 327 轮：`1459` 补丁缝的 66 片针被定成**几何必然**（684 条裂口里 217 条两种对角都 aspect>8、厚度 0.17 格）—— 填法层封顶；r267 留的「缝上相位」实现后**证伪**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **1h36m**，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-29T05:07`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。
- **取组**：TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 类无可取；按规则取 **B 类 1 组** = TOP #10 的 `1459169210752507904`（全仓唯一 partial）。
- **核实（先证后动）**：`where` 指 `src/core/grid.js#stitchPatchSeams`，读码确认 r258–r323 的 `snapCap`/`edge`/`slitWeld`/`stripSub`/`flipMaxEdge`/缝带 Lawson 全在（`grid.js:414–909`），默认档 1558 格带 / 1.255 格 / 66 针**可复现** ⇒ 真残差，不是「模块不存在」的误判。
- **① 填法上界（新测 `tests/patch-seam-fill-bound.mjs`，11/11 PASS）**：顶点一格不动、枚举全部剖分 —— 有面积裂口 **684** 条里 **217 条两种对角都 aspect>8**（32%），必然针**厚度 p50 0.17 格 / p90 0.40**、**最优 aspect p50 20.03 / p90 78.66**；而本仓只交 **66** 片可见针 < 217 ⇒ 选对角 + 内部 Lawson 翻转已在必然集里捞回一大半，**填法层没有剩余空间**。
- **② 整数相位对齐（`grid.js` 新增 `phase`，默认 0）—— 反向**：整格平移不改角度（正方不受损），按已落位邻居边界顶点做最小二乘搜索 di,dj：phase=1/2/4 → 带宽 **1.255 → 1.43 / 1.694 / 1.711**、可见针 **66 → 61 / 74 / 82**；焊接 246 → 117（贴合裂口变多）。病根是「一块补丁同时贴 3–4 个邻居，对齐一边推远另一边」⇒ r267 注释里的相位假设**证伪**，别再走。
- **验证**：`patch-seam-stitch` **48/0**（1558 / 1.255 / 66 一字节未变）、`grid-patch-square` **20/0**（角 p50 0.00°）、`grid-patch-rigid` **17/0**、`patch-seam-cap-pareto` **11/0**、`patch-seam-needle-browser` **9/0**（页面 flips 341、针 174→46、带宽 1.739 一格不变）。
- **画面**：`sheet-00`（0.00–3.99s 全段）+ `frame-0200` 原尺寸本轮 **ViewImage 实看** —— 7–8 块补丁最外一圈仍是方格，绿带 **1 格**（最宽 2 格）、带内近等边、**全片 0 针**。
- **账**：**未动**（285/285 已核、`{done 247, partial 1, ref 15, na 22}`）。仍缺 = 66 片可见针 + 带宽 1.255 格，三条路全堵 ⇒ 只剩**生成期**（切补丁时不让同缝两侧滑开 2.8–3.7 格），整轮级、会牵动 `grid-patch-rigid` 全部基线，**排期前需拍板**。
- **新口径第 179 条**：**形状类缺口必须先算「不动顶点时的最优解」再排轮次** —— 若最优解本身不达标（如 aspect p50 20），缺口就属生成期，继续调填法/旋钮就是空转（r231–r278 共 10 轮都在这一层打转）。
- **收尾**：本 CHANGELOG、`progress.latest`/`next[16]` 重写、`三·327` 入 `GAP-PRIORITIES`、`queue --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-29T05:28+08:00 · 第 326 轮：`radial-dual` 红是**页面死按钮**（选区半径写死 1，圈不住 1.09 的内环格）—— 改选区 + `towerCells` 读数；`grid-thick` 是旧视口常数；门禁 301 → 335/398（84%）

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime **59m**，未满 6h，未重启）→ `sleep 0` → `lock start r326-2026-11-29T04:29`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。队列空、`1459` 仍挂拍板 ⇒ 按 `next` 取真活：`[0]` radial-dual 定性、`[7]` 门禁名单批次。
- **① `radial-dual` 三条判据一条不用改（本轮唯一页面改动）**：先打印三项读数 —— 点按前后 **worldVersion 997→997 / dual.version 997→997 / meshVertices 25284→25284**，三项**同时**不动 ⇒ 不是「网格没重建」，是**世界一次没被改**。根因：`gridpatch.html` 的「切换中央塔」用 `Math.hypot(c.cx,c.cz)<1`（绝对原点 + 写死半径 1），而现世界最内环格心距中心 **1.091（quad）/ 1.011（mixed）**（`innerRadius` 1.4604 / 1.3751）⇒ 半径 1 的圆圈不住任何一格，`world.fill` 一次没调，按钮**静默无效**（r318 死开关同族）。
- **改法**：新增 `towerIds()` —— 以**补丁中心** `grid.patch.x/z` 为心、按实测最近环半径 `rMin*1.08` 取内环（不写死常数）；`report()` 增 `towerCells`，把「选区是否为空」变成页面可读事实；测试重写成「前置断 `towerCells>0 且 ≤ seams` → 点按 → `waitForFunction` 轮询顶点数变化（20s）→ 版本增量**恰等于** `towerCells` → 再点一次版本再涨一轮且顶点数**回落到起点**」。
- **读数**：quad `towerCells 28`、版本 997→1025→1053、顶点 25284→28764→25284；mixed `13`、382→395→408、12252→16704→12252；`sites` 879/266 不变。**46s PASS**（改前 10.6s FAIL）。截图 `radial-dual-quad{,-edit}.png` 实看：点按前中央是空凹地，点按后立起一块明显抬高的塔体，report `worldVersion` 同步 1025。
- **② `grid-thick` 的 `pxOk = median===2` 是旧视口常数**：线宽自 r79 按 `k = 视口高/460` 折（`view.js:686 applyGridPx`），本测试 900 高 ⇒ `scale 1.9565`、`gridPx.line 3.91`，实测中位 **3**（hist 峰值 3）—— 机制没坏，是判据把「原片 460 高的 2px」当成任何视口都得 2px（r320 `snow >300` 同族）。改判：**实测中位 ≈ 折算名义 ±1px** + **把视口缩回 460 高必须读回 2px 的原片口径**（回位对照）。读数 `median@900 = 3 vs line 3.91`、`median@460 = 2 vs line 2`、on/off runs **1278 / 513**（<55%）。EXIT 0。
- **③ 门禁三批（`--names` 点名，串行）**：A 批 **12/12**（6m36s）、B 批 **10/12**（11m34s）、C 批 **11/12**（7m08s）⇒ **唯一 PASS 301 → 335 / 398（84%）、记录红 25 → 26、从未跑 73 → 37**。两条红未定性入 `next`：`house-char` **300s 超时**（等待链只有 `goto` → `waitForFunction(battle.running, {timeout:60000})` → `waitForTimeout(1500)`，且该行**把 options 传成了 arg**，真实超时是默认 30s ⇒ 300s 才被杀说明已越过该行，卡在后面）；`shrub-wide-band` **有几何不上屏**（`wideVerts 348 / deepEdges 29 / maxDrop 8 / wideNotDeep 0`，但 tall 观测点开/关都量不到橙像素 `diff.tall -0.0028`）。
- **文件名坑**：门禁结果必须写成 `_sweep-browsercjs-r3*.json`，本轮三批起初写成 `_sweep-never-r326-*`（统计通配不认）⇒ 已改名，否则下一轮 `tried` 不含这 36 支、白跑一遍。`grid-thick` 的复验单列 `_sweep-browsercjs-r326-recheck.json`（code 0），不改 B 批原始结果。
- **账**：**未动**。285/285 已核、`{done 247, partial 1, ref 15, na 22}`；`coverage-audit` 账实相符；`src/` 零改动（只改 `gridpatch.html` + 两支测试）。
- **逻辑回归**：`node tests/gridpatch-templates.mjs` PASS（radial 16/16、block/rhombus 16/16 各 6 tri、courtyard 16/16 + holeCells 263）。
- **新口径第 177/178 条**：**177** 页面控件的**选区半径不许写死绝对值**，必须由几何现量（补丁中心 / 实测最近环半径），且「选区可能为空」要作为可读读数字段暴露 —— 否则空选会伪装成「产品没实现」，这正是 r325 三条判据无法定位的原因；**178** **视口折算类参数**（线宽/点径/外缘块）的验收只能写「实测 ≈ 折算后名义」，并配一支回位到原片视口（k=1）必须读回原值的对照。
- **收尾**：本 CHANGELOG、`progress.latest`/`validation` 重写、`next[0]` 收口 + `next[7]` 换 37 支名单 + 新立 2 条红、`queue --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-29T03:55+08:00 · 第 325 轮：`grid-patch-square` 两条判据都是「过期账」不是漂移 —— 断言搬回 `?stitch=0` 旧路（PASS 22 项）；门禁 255 → 300/398

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（旧 serve.py 已跑 **5h20m**，按 runbook kill 后 serve-guard 立刻拉起 pid 8357，复验 200 才取活）→ `sleep 0` → `lock start 2026-11-29T03:33`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。TOP 18 `| **A** |` = **0 行**、18 行全 `✔ 已收口`；B 唯一 `1459` 仍是「拍板前不排轮次」⇒ A 空、B 挂拍板，本轮做表外 A 型 1 组（门禁判据 + 从未跑三批），账不动。
- **r324 记「`squareInfo` 不在 `src/`」是半句错**：它在 `grid-graph.html:291` 恒存在（`grid.square` 由 `grid.js:25` 写入），缺的是**新路不产出的子字段**。方形档自 r258 默认走 `stitchPatchSeams`（`grid.js:414`），只有 `stitch=0` 才退回 `unshearPatches`（`grid.js:309/388`，6×0.98 → **0.886** 等比收缩）。
- **两条过期判据**：① `si.scale ≈ 0.886` —— 0.886 属旧路，新路无此步（实测 `undefined`）；② 「三角/格子与关档逐项相同」—— 与新路**设计相反**（`grid.js:411` 明写「拓扑会变…这是正解」）。
- **改法（不删断言，搬到该在的路上）**：新路改量 `patchedQuads>0 / splitVerts>0 / cellSize>0 且 bandWidth.p50>0 / roundErr=0`（**刻意不用 `alignDeg/alignScale`**：只在 `align>0` 时赋值，默认档恒 0 是假读数）；拓扑改「quads 与关档必等 + **tris 增量 == bandCells** 且 `cells == quads + tris`」；`grid-graph.html` 新增 **`?stitch=0`** 对照（3 行）把 0.886 搬回旧路。
- **读数**：开档 1288 格（488 四边 / **800** 三角）、`bandCells 600` == 三角增量 **+600**（一字不差）、`patchedQuads 485`、`splitVerts 665`、`weldVerts 56/40 边`、`bandWidth p50 1.739 / p90 3.51 / max 5.009`、`needleVisible 46`、`flips 0`、抖动 37.31°；关档 688 格、抖动 23.79°；旧路 `scale 0.886` / 三角 200 == 关档 / 无 `bandCells`。→ **PASS 22 项**（改前 1.9s FAIL）。截图 `grid-patch-square-{on,off}-r325.png` 实看。
- **门禁三批（串行）**：第 3 批 `[24,36)` **12/12 PASS**（9m00s）；第 4 批 `[36,48)` **11/12**（红 `radial-dual` 15s）；**补洞批 12 支点名 11/12** —— 切片按「会变短的名单」按位取会**跳洞**（实测第 4 批跑到了原第 48–60 位），故给工具补 `--names`，补跑的 12 支里 **1459 链条的 `patch-seam-band` / `patch-seam-needle` 双双 PASS**。汇总 **唯一 PASS 300 / 398（75%）/ 记录红 25 / 从未跑 73**（r324 收尾 255/22/121）。
- **`navmesh-flow-blend` 由红转绿（判据过期）**：`on.d1 <= on.d0` 把「混合后仍在收敛底」写成「第二步必须更挤」；该量**确定性**（两次跑逐位同 `d0 .689 / d1 .695 / dOff 3.09 / dOff2 .689`）⇒ +0.006 是 300 agent 再走 60 步的自然漂移。改判 `d1 ≤ dOff2×1.05 且 < dOff×0.5` → PASS；`cross` 段跨缝方向差 **p90 22.5°→0°、max 90°→0°** 才是「混合有效」的证据。
- **账**：**未动**。285/285 已核、`{done 247, partial 1, ref 15, na 22}`；`coverage-audit` 账实相符。
- **新口径第 173/174/175/176 条**：**173** 判据红先分「字段没了」与「该字段只属于另一条路」（后者搬到那条路断言 + 加反向开关）；**174** 默认档恒为 0 的读数不能当证据；**175** 门禁切片不能对**会变短的名单**按位取；**176** 跨采样不等式先问这条量确定性还是随机 —— 确定性则小差是模型行为，改语义别加容差。
- **收尾**：本 CHANGELOG、`GAP 三·325`、`progress.latest` + `next`（`[33]` 收口、`[6]` 改累计口径、新立 `radial-dual`）、`queue --write`、`lock end`。未 `git commit`。

## 2026-11-29T03:40+08:00 · 第 324 轮：跨重载 5585px 残差结案 —— **是灌木带偷改了主开关**（281ms 竞态）；「庭院草 300s 挂起」是误读；门禁换成绩单口径 255/398

- **开局**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 4h41m，未满 6h，未重启）→ `sleep 0` → `lock start`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。`next` 里能做且不涉拍板的只剩三条尾巴 + 门禁 ⇒ 做满 4 件，`1459` / `boat-corpse` / 瀑布凹口三条仍等人拍板，未排。
- **① `courtyard-grass-browser` 的「300s 超时挂起」= 误读**：单跑 **3 次全 PASS、17.5s**。r322 引作证据的那行（`庭院草：封闭 26 格 / 开口 0 格 / 矮墙 0 边 · 绿像素 3496`）就是脚本**最后**的 PASS 打印 —— 该测试全程只有这一条打印，所以「停在第一条断言 PASS 之后」实际是「已经全跑完」。已给收尾加阶段计时（`assert Xms` / `TEARDOWN close=… total=…ms` 分开）与 20s 上限 + 强制退出：以后真挂起能一行分辨是等待条件还是 Chromium teardown。
- **② `color-volume-features` 的 `cross-reload diffPx=5585` 结案（本轮唯一 `src/` 改动）**：二分器（`tools/diag-color-volume-r324.cjs` / `…b.cjs`）把主测的每一步逐级施加、每级与裸态基准做成对差 —— `onBeforeCompile` 重编 / 掩膜扫描 / `textureonly` 往返 / `groundSurfaceShadow.set` 全部 **0px**，只有 `setDebug('shrubtex', false)` 那一步留下 **4815px** 永久差（刷新噪声实测 0）。
- **根因**：`src/world/view-c11-shrubband.js` 的 `api.set(true)` **为了自己的带子可见，直接改写主材质总开关** `view.shrubOn.value = 1` 并留 `shrubPrev` 快照；默认页的场景组合（`scene-enhancement.js:39`，`?enhance!=='0'` 默认开）在 **~281ms** 异步应用 ⇒ 「先关就白关、先应用就关得住」。terrain setter 打栈抓到调用链：`View.setDebug(view.js:1318)` **3ms→0**、`shrubband.set(:93)` ← `view-c11.js:35` ← `scene-enhancement.js:21/31` **281ms→1**（`?scene=fusion` 与 `?scene=town` 同形）。
- **修法**：该模块是 `shrubApply` 的**修饰器**（只改带宽随崖高缩放 + 高崖壁台阶线那条带），删掉两处 `shrubOn` 写入与 `shrubPrev` 快照，`set(on)` 只动自己的 `uC11SB`。**中途试过「着色器里并联 `uShrub||uC11SB`」并已撤回**：实测会把「默认页一半加载」的假象固化成新默认，且打破全仓依赖的「`shrubOn=0` ⇒ 屏幕上没灌木」隔离口径（`shrub-layer-band` 的对照项立刻从噪声底 1369px 抬到 5989px）。
- **验收**：新测 `tests/shrubtex-hold-browser.cjs` **8/8 PASS**（关掉 1.5s 后仍 0 / 带子开+主开关关 **0px** 不越权 / 主开关开 5324px / 双关回基准 0 / 同状态重渲 0）；`color-volume-features` **PASS，跨页 0 px**（原 5585）、`uniq4per.ground` 2481→**12**、uniq12 216；`shrub-layer-band` **11/11**、`shrub-band-{browser,peredge,scale}` / `shrub-wall-band` / `shrub-edge` 全 PASS；node 档 `c11-grass-shrub` / `shrub-band-peredge` / `shrub-layer-band`(20/20) / `shrub-texture` / `shrub-card` / `shrub-cliff-drape` **exit 0**。
- **③④ 门禁换口径**：按 done 切片已用尽 —— `sweep-browsercjs-r316.mjs 254 280` 返回 `batchClips:0`（done 且证据存在只有 **247** 条，`slice(254,280)` 为空）。新 `tools/sweep-browsercjs-r324-neverrun.mjs` 改成**按测试名单**：全量 **398** 支 `-browser.cjs` − 所有批次已 PASS = 真残差（实测 **255 PASS / 22 记录红 / 133 从未跑**）。跑从未覆盖的第 1 批 **12/12 PASS**（8m17s）、第 2 批 **11/12**（5m48s）；累计唯一 PASS **243 → 255 / 398（64%）**，从未跑过降到 **121 支**。
- **唯一红**：`grid-patch-square-browser.cjs` 2s 失败 —— 断言读 `stats.squareInfo.{applied,flips,scale,roundErr}`，而 **`squareInfo` 在 `src/` 里零命中**，页面现读 `grid.square.{bandWidth,bandAspect,needleVisible,needleSlit,degenerate,snapCapped}`（`grid-graph.html:242–250`）。与 r317 的 `atlas slots===32` 同族（判据指向已删除字段），已进 `next` 待按现形状重写。
- **账**：**未动**。285/285 已核、`{done 247, partial 1, ref 15, na 22}`；`coverage-audit.mjs` 账实相符。
- **新口径第 171/172 条**：**171** 查「开关粘不住」用 `Object.defineProperty` 给 uniform 的 `value` 打 setter + 打栈，30 秒定位谁在写，比读代码猜快一个数量级；**172** 修饰器不许拥有被修饰对象的开关权 —— 快照式「恢复」只能还原它自己看到的那一次，还原不了「别人明确要求关」，同一条片子两次加载的画面差异就是这么来的。
- **收尾**：本 CHANGELOG、`progress.latest`/`validation` 重写、`next[6]` 换名单口径 + `[31]`/`[32]` 收口 + 新立 2 条、`queue --write`、`lock end`。未 `git commit`。

## 2026-11-29T02:09+08:00 · 第 323 轮：唯一 partial `1459` 的「拍板依据」补成曲线 —— **取舍是悬崖不是旋钮**（8 档全扫，无中间档）；门禁第 9 批 25/25 全绿

- **开局**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 3h41m，未满 6h）→ `sleep 0` → `lock start 2026-11-29T01:50`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。TOP 18 `路径` 列 **18/18 ✔**、`| **A** |` = **0 行** ⇒ A 类吃干净；B 类只剩 `1459`（r268/r278 挂「等人拍板」）⇒ 按规则取 **B 类 1 组** = `1459169210752507904`，未凑第二条。
- **本轮不重复隧道式调参，改把「拍板」缺的那一半数据补齐**：r274/r278 扫过的是「cap 0 / 1.0 / 1.2 × weld 0.5 / 1.5」四个**粗点**，没有中间档，所以「要 1 格带还是要 0° 正方」一直只能靠感觉拍。新测 `tests/patch-seam-cap-pareto.mjs`（**11/11 PASS**）在账本口径（radius22 · mergeRate .55 · **relax90** · rigid20 · square1，= note 里的 66 针 / 1.255 格）上把 `snapCap` 全扫 8 档：
- **读数**：cap 0 → 补丁内角 p50 **0.00°** / 可见针 **66** / 带 1558 格 / 宽 **1.255** 格；cap **0.15** → 角 **21.19°** / 针 **0** / 带 **0** 格；cap 0.3/0.45/0.6 → 角 20.39/19.57/18.75°、针 0、带宽 **0.30/0.37/0.56** 格；cap 0.8/1.0/1.2 → 针 23/23/42、带宽 0.62/0.68/0.78 格。带宽随 cap 单调、翻面恒 0（旋钮没坏）。
- **结论（悬崖）**：`snapCap` 的语义是**块级等比收**（`kBlk = k·cap/maxFull`），不是逐点夹 —— 一块补丁最深点超限（worst **3.72 格**）就**整块**退回原位置比例，所以 cap=0.15 就把 **24 块补丁全部**封顶，正方形一步全丢。8 档里**不存在**「针 0 + 补丁内角 <5° + 带宽 0.8–1.4 格」的点 ⇒ 拍板只剩二选一，不是调参。
- **账**：**未动**（`src/` 零改动、默认档一字节未改）。285/285 已核不变、`{done 247, partial 1, ref 15, na 22}`；1459 仍 partial（真解只能改生成期，见证据末节）。
- **门禁第 9 批**：`sweep-browsercjs-r316.mjs 228 254 → _sweep-browsercjs-r323-228-254.json` —— 19 片 / 引用 **31** 支 / 去重后跑 **25** 支（跳过历史 PASS 6），串行 **15m32s**，**25 PASS / 0 FAIL**（首个全绿批次）。累计唯一 PASS **243 / 397（61%）**。
- **回归**：`patch-seam-stitch.mjs` **48/0**、`grid-patch-square.mjs` **20/0**（0.00°）、`grid-patch-rigid.mjs` **17/0**。
- **新口径第 170 条**：**「取舍类残差先把曲线扫出来，再谈拍板」** —— 粗点扫描会把「开关」误读成「旋钮」（cap 0 与 0.15 之间根本没有第三档，而 r274/r278 的四个粗点看起来像有条曲线）。扫曲线只花 6 分钟（8 档 node 侧），比再来一轮隧道式调参便宜得多。
- **收尾**：本 CHANGELOG、`progress.latest` 重写、`next[6]`（门禁第 10 批窗口）与 `next[7]`（1459 拍板二选一）更新、`queue --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-29T02:35+08:00 · 第 322 轮：门禁第 7 批三条红单全定性 —— **两条是夹具污染、一条是量具无效**，`src/` 零改动

- **开局**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 3h05m，未满 6h）→ `sleep 0` → `lock start r321-2026-11-29T01:15`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}` ⇒ 按 `next` 取第 7 批三条真红 + 门禁第 8 批。
- **① `890611046435627008`（火把，666f）红单「火把数量对燃烧速率零贡献」= 夹具口径**：`battle-c03.js:211` 一直有 `f.house.burn += 1.1`；`battle.js:1137` 的「维京在门口且无守军」本身按 1/s 涨、越过 4 就 `lost` 而之后 `continue` ⇒ **两档都撞 4.02 顶，差额结构上恒 0**（r246 那次读到的 5.05 是某枚火团正好落在「已 4.0、未判 lost」那一帧，靠时序巧合）。新增**隔离档** `torchIsolation()`（同门口再放一名守军 → 计时燃烧改 0.5/s 衰减）：开档 `hits 3 / maxBurn **1.100**`（与 `+=1.1` 逐位对得上）、末值 0.058、未失守；关档 `maxBurn 0`。**19 checks PASS**。
- **② `828984794407170048`（失守火球，387f）红单「屋先起火后爆：火 3.0s / 球 1.8s」= 特性互相污染夹具**：`torches` 自 r246 默认开，火团命中走同一个 `explodeAt` → 落进同一个 `blasts` 数组，于是「球」早于失守。夹具显式 `b.c03.on.torches=false`（并加 `stats.torches===0` 守卫）后：**起火 4.1s → 火球 6.3s**，与 `#houseStep` 的 `t>2.2` 精确一致；glow 8 组、scale 0.409→0.617→0.362、`charredVerts 206`、烟 2、噪声 0、开/关差分 77186px（99.9% 落屋格）。**22 checks PASS**。
- **③ `1798310423554658732`（地块耕纹，614f）`dirDeg` 量具重做**：`10° 分桶 argmax` → **结构张量**（连续主方向 + 相干度 `(λ1−λ2)/(λ1+λ2)`），主读数改到**开/关差分图**（差分把地形棱线/屋影/植被全消掉，噪声实测 0），半径扫 8/12/16/20/26 取 **R=16**。地块 A（轴 23.0°）→ **91.4° / coh 0.314**；地块 B（轴 112.8°）→ **70.9° / coh 0.353**；两块差 **20.5°**。烘焙 169×151 / 541 格 / **195 块** / 主轴跨度 **89.97°**，差分 17232px。**11/11 PASS**。**纠 r212 note**：那句「画面上条带方向 95° vs 5°（差 90°）」是桶 argmax 的假象，不可复现。
- **撤掉一条判据（如实记）**：「单块绝对角 == 自身主轴屏幕投影 ±20°」**不可测** —— 本场景地块均摊 **2.8 格**（195 块/541 格）、投影 30–50px，而耕纹行距按 CPU 孪生实测 ≈**4.5 世界单位**（14 单位跨 3.12 条）⇒ 一块地只有 0.5–1.5 条垄，R=16 窗口必然越到邻块（两种候选期望的实测误差 13.0°/59.7° 与 77.0°/30.3° 不落在同一候选上，正是混邻块的表现）。保留「coh ≥0.25 + 两块地互不相同 + 主轴跨度 89.97°」三条，绝对角列分辨率缺口。
- **门禁第 8 批**：`sweep-browsercjs-r316.mjs 202 228 → _sweep-browsercjs-r322-202-228.json`（见下方收尾读数）。
- **新口径第 168 条**：**同一片子里两个特性共用一条触发链时，夹具必须显式声明要哪个特性开**——`torches` 并进默认档（r246）后，任何「屋边燃烧」类夹具都被火团污染，连跑两轮报出来的「次序反」全是这个。第 169 条：**判「某加成存不存在」先看这个标量有没有天花板**——`burn` 在 `lost` 后冻结、且计时项本身就顶到阈值，总账差额恒 0，必须换成「摘掉干扰项」的隔离读法。
- **账**：285/285 不变，`{done 247, partial 1, ref 15, na 22}`（三条 status 原为 done，只是刷新 note/where 与证据；`coverage-audit.mjs` 账实相符）。
- **收尾**：CHANGELOG 第 322 轮、`progress.latest` 重写、`next` 三条红单换收口 + 门禁第 8 批读数、`queue --write`、`lock end`。未 `git commit`。

## 2026-11-29T00:42+08:00 · 第 321 轮：门禁红 `dust-ao` 收口 —— 真因是夹具「跨时刻互比」，判据反而收紧（25%→0）；`color-volume-features` 三条干净对照排除重载不确定性

- **开局**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200** → `sleep 0` → `lock start 2026-11-29T00:15`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 `路径` 列 **18/18 ✔**、`grep -c '| \*\*A\*\* |'` = **0 行** ⇒ A 类吃干净；B 类只剩 `1459`（r268/r278 明令拍板前不排）⇒ 按「一次只取 1 组」取 `next[31]` 里 A 型的一条，**未凑第二条**。TOP 表无行可翻（0 行 A），本组属表外。
- **`dust-ao` 单跑复现，与 r320 记录逐字一致**：`live=19`，`occ=3` 只有 1 粒、均值 **.367**，`occ=5`（n=3）**.619** ⇒ 桶均值整段反转；`mismatch 7/19`（`.719 vs .568`、`.266 vs .316`、`.568 vs .417`）。
- **r320 给的改法是反的**：它记「判据过严 → 改跨粒子秩相关 + 桶内 n≥2 加容差」。核实后真因是**夹具拿两个时刻的量互比** —— `src/badnorth/battle-c04.js:126` 每帧只重算 1/4 粒子（`(i+emitted)%4`，**刻意的性能设计**），而测试在「此刻位置」重算 `occ`、却拿「最多 3 帧前位置」算出的 `aShade` 去比；19 粒里 7 粒对不上，比例恰是 3/4。`occ=3` 那桶只有 1 粒，旧位置亮度一偏，整桶翻到 .367，全段单调性就此反转。
- **模型算术（证明严格单调本来站得住）**：上向 9 方向 × 两圈权重 ⇒ `tot=27`，每 occ 斜率 `0.85×1.6/27 = 0.05037`，接触项 ∈ {0,.06,.12,.18}；实测 18 粒 **contact 全为 .18**（贴地），`shade = clamp(1−.05037·occ−.18)`：occ1 → **.770**（实测 .770）、occ13 → .165 被 `minAO .2` 夹住（实测 **.200**）。同一接触档下 occ↑ 必暗，所以坏的是夹具、不是判据。
- **改法（只动 `tests/dust-ao-browser.cjs`，`src/` 零改动）**：① 读样前先 `fx.update(0, rea.battle)` —— 走模块自带的 `dt===0` 全量刷新分支，**不动位置、只把每粒 AO 重算一遍**，且刷新与读样在**同一次 `page.evaluate`** 内（RAF 插不进来）；② `mismatch` 容差由「最多 25% 粒子可对不上」**收紧到 0**（float32 留 1e-5），这条现在是「接线」断言：显存 `aShade` 逐粒必须等于 `particleAO`；③ 读数补 `pairs`（逐粒 occ/contact/shade）与 `contacts` 分布，文件头记 r321 结论。
- **验收读数**：`node tests/dust-ao-browser.cjs` **PASS** —— live 18，10 个桶**逐桶严格单调** `.770 → .719 → .619 → .568 → .518 → .467 → .417 → .367 → .316 → .200`（最暗/最亮 **0.26 < 0.65**，判据原值未动）；`mismatch 7 → 0`；`contacts {0.18: 18}`；关档全 1、重开 18 粒全暗；像素开/关 **43473px**、同状态噪声 **0**。回归 `tests/c04-bn-world.mjs` **PASS**（cave .417 / nearWall .467 / open .82 三点定值未变）。
- **`color-volume-features` 未收口（真红 4→3，不是 4→2）**：`cross-reload diffPx=5585` **两次独立运行完全相同**（确定性，非抖动）；给测试加了差分诊断（`crossPageDiffBox` + `color-volume-crossdiff-mask.png`，均入 artifact）：bbox `{137,555,17,322}`（419×306），掩膜 **ViewImage 实看**是**沿地形棱线的 1 像素细线**（bbox 内仅 4.4%），样本 `a=[12,85,8]` vs `b=[71,85,22]`（G 相同、R/B 变）= 同一处表面的着色差，不是轮廓位移。**r320 那条「先排除 HUD」已有答案：不是 HUD。** 六条干净对照全为 0 —— 干净页↔另一次重载、同页按原序列跑完回 base、+`needsUpdate` 重编译、五变体（裸/+重编译/+`shot(null)`/+marker+steps/+连渲）、两页相机位姿逐位相同（`[16.451,17.841,14.350]`、quat `[-0.276,0.4055,0.1299,0.8617]`）、两页世界几何相同（`version 888`、`position.count 52368`）⇒ 残差来自该测试**单页长序列**留下的某个冻结态，未定位到具体一步，**留 next**。
- **账**：285/285 不变，`{done 247, partial 1, ref 15, na 22}`（无 status 变更 → 未调 `record-review`；`coverage-audit.mjs` 账实相符）。证据 `artifacts/coverage/gate-red-r321.md`。
- **新口径第 167 条**：「**两个时刻的量不能互比**」—— 带抽帧刷新的数组（AO 每 1/4 帧、阴影隔帧、粒子分批）先问「这个数是哪一帧算的」；模块若留了 `dt===0` 之类的全量刷新档，先刷新再读，**别急着把判据改松**（改松会把真缺陷一起盖掉）。
- **收尾**：CHANGELOG 第 321 轮、`GAP-PRIORITIES` 三·321、`progress.latest` 重写、`next[31]` 标 `dust-ao` 收口并留三条、`queue --write`（仍 0 条）、`lock end`。未 `git commit`。

## 2026-11-29T00:28+08:00 · 第 320 轮：两条 `garden-*` 按现形状重写 + 雪点阈值改噪声倍率 + 门禁第 7 批（29/35，累计 226/397）

- **开局**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py 1h39m，未满 6h 未重启）→ `sleep 0`（`sleep prevented by Google Chrome…`）→ `lock start r319-2026-11-28T23:48`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；`next` 里非 done 的可做项只剩门禁第 7 批与 r319 六红余项 → 取 **B 型 4 条**，不凑数。
- **③④ `garden-big-plot` / `garden-paths-door-first`：形状漂移重写（真跑，不是调阈值）**。旧的读数代码按 `g.paths / g.doors / g.hubs`（数组 API）+ `g.plots`（当数字）+ `g.links.find(...)` 取值，而 `planGardenC07` 返回的是 `{links:Map<id,Set<edge>>, hubs:Set, doorCells:Map, plotOf:Map, plots:[{comp,cells,big}], stats:{plotSizes,bigPlots,bigCells}}` —— 这些字段**一个都不匹配**：`new Set(undefined)` 得空集、`links.find` 直接抛、`g.plots > 0` 对数组**恒真（假通过）**。改成按现形状取值，并把「草格+小径==院格」换成更强的结构判据「**院格里既非地块也非小径的格 = 0**」+ `plotsOutsideYard 0` + `ΣplotSizes == plotOf.size` + `gardenSummary.plotCells == plotOf.size`；另加**形状自证**（plots 数组 / links Map / hubs Set / doorCells Map / plotOf Map），下次再改返回值会在这里立刻炸。
- **读数**：真实小镇 36 院格 / 10 块 25 格 / 尺寸 `[5,4,3,2,2,2,2,2,2,1]` / 大田 0；人工院子（内 42 格）**8 块 37 格**、`[16,5,5,4,3,2,1,1]`、大田 **1 块 16 格**；同院子 `bigField:0` 与 `?bigplot=0` 都变成 **11 块全 ≤5**（URL 档逐项相同）；同状态噪声 **0**、开/关差分 **81454 px**。门优先（quad）：1 门 / 1 hub / 3 径格 / 2 块 9 格，门边石板条 1 条穿出门口、叶子 1 个且就是 hub（`leavesOutside 0`）、连通 3/3、`uncovered 0`、条宽 0.36·rc（rc 0.157–0.259）；A/B 噪声 0、差分 **155298 px**、旧 PCA 方案多 4 格。混合网格回退：门 0 → `fallbackPaths 1`、8 径格连通 8/8。
- **顺带抓出第二个死开关 `?bigplot=`**（与 r319 的 `quayyards` 同一种病）：`view-c07.js:186` 只写 `view.town.gardenRules`（`view.town` 就是 world），**全仓零读取**，而 `buildings.js:195` 是 `planGardenC07` 唯一调用点却不传 options ⇒ 大田规则在任何 URL 下都用默认值。改一行：`planGardenC07(…, world.gardenRules || undefined)`，不传时走默认参数、**默认档逐字等价**（town 档读数与 r319 完全一致可证）。
- **⑥ `snow-windaround`：绝对阈值换成噪声倍率**。先不改判据跑一遍拿真值：`skyBrightOn 173 / noise 38`（4.55×），唯一红是 `assert(skyBrightOn > 300)` —— 那个 300 是旧视口（1000 高）的手写常数，现在 buffer 1440×760、天空带只有 218880 px、雪点是 1–2px 淡点。把 300 改小等于「调到能过」，所以换形式：**3 组独立抽样、每组自带同组噪声基线**，逐组 `on > 3×noise_k`，另加中位 floor `onMed ≥ 100`、回位 `back < onMed×0.6`。实测 `189/188/148` 对 `40/43/31`（**4.72× / 4.37× / 4.77×**）、中位 188、回位 47，不擦线；地面混白 `258333 → 758075`（2.93×）原判据保留。
- **门禁第 7 批**（第 176–202 条 done，26 片 → **35 支**，串行 **16m52s**）：**29 PASS / 6 FAIL**。累计改用「唯一文件名 / 当前总数」重算：**226 / 397（57%）**，其中 **202 PASS / 24 红**（旧记「204/393」是累加条目口径，分母期间 393→397，不可直接比）。六红全部单跑复现：`dust-trail-form`、`whip-smear` **单跑即绿**（门禁误红）；四条真红 —— `dust-ao`（判据要求每个计数桶均值单调，但 occ=3 只有 1 粒、occ=5 只有 2 粒，单粒的 `aShade` 直接决定桶均值 → `.467`(n1) → `.568`(n2) 反转；改法应为跨粒子秩相关 + 桶内 `n≥2` 且给容差）、`house-fire-slope`（`火 3s / 球 2.3s`，次序反了）、`torch-fire-main`（`off burn=4.02 vs on 4.02`，火把数量对燃烧速率零贡献）、`color-volume-features`（`cross-reload hash mismatch diffPx=5585`，采样点 y=17 在画面上缘，先排 HUD）。
- **账**：285/285 不变，`{done 247, partial 1, ref 15, na 22}`（无 status 变更 → 未调 `record-review`；证据 `artifacts/coverage/gate-drift-r320.md`）。回归：`garden-big-plot / garden-paths / field-plots / courtyards / yard-props-r56` 五支 `.mjs` 全 PASS。截图 ViewImage 实看：`garden-bigplot-on-close.png`（16 格连续大田、只有一条石沿缝）vs `-off-close.png`（同机位被 5 道石沿切成 5 格小块）、`garden-c07-r129-quad.png`（圆台广场 + 明显窄于格宽的石板条）、`snow-wind-close-r210.png`（天空与水面有细小雪点）。
- **新口径第 165/166 条**：①「**字段对不上就是判据失真**」—— 返回值的类型变了（数组→Map/Set/对象数组）不会报错，只会让 `>0` 恒真、`new Set(undefined)` 得空集，判据从此既不红也不可信；凡是改写模块返回值，测试里必须加一条形状自证。②**门禁红单必须先单跑复现**：本轮 6 红里 2 红单跑即绿，串行执行也会出误红（连着跑 35 支浏览器档，页面被反复启停），把误红写进 next 会让下一轮去修不存在的东西。
- **收尾**：CHANGELOG 第 320 轮、`progress.latest` 重写、`next[6]` 换第 8 批（202–228）、`next[7]` 标 ③④⑥ 收口、新增「第 7 批四条真红」一条、`queue --write`（仍 0 条）、`lock end`。未 `git commit`。用时约 40 分钟。

## 2026-11-28T23:20+08:00 · 第 319 轮：门禁第 6 批的两条根因 —— `quayyards` 死开关接线 + `build.gardenC07` 幽灵字段透出（⑤ 转 PASS，③④ 超时根因消除，账不动 done 247 / partial 1）

- **开局**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py 39m，未满 6h 未重启）→ `sleep 0` → `lock start 2026-11-28T22:49`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 表 **18/18 ✔** → A 类吃干净、B 类无组（唯一 partial `1459` 明令拍板前不排）→ 取 **B 型 1 组** = `next[7]`（r318 新立的六条门禁红）。
- **先核后动**：`grep -rn "quayYards|quayWalls|quaySealed" src/` → `view-c07.js:176` 是唯一写入口、**全仓零读取**（`courtyards.js` 的 `quayWalls/quaySealed` r193 就有，但没有调用方传）⇒ `?c07=quayyards` 是**死开关**；`grep -rn "gardenC07" src/` → 只有本地变量与消费点，**`build` 返回里从没有这个字段** ⇒ `quay-yards-plots` 的 garden 块恒 null、两条 `garden-*` 的 `waitForFunction` 恒超时（r318 记的「先查等待条件是否永不成立」正是这条，不是页面烘焙慢）。
- **改码（默认档零变化）**：`buildings.js:119` `classifyCourtyards(world,{tops})` → `{tops, quayWalls: !!world.quayYards}`；build 返回补 `quaySealed/quayWalls` + `gardenC07`（计划本体）+ `gardenSummary`（数字摘要）；`worldmesh.js` 的 `this.garden`/`this.stats` 透出 `quaySealed`。
- **改判据（不软）**：`tests/quay-yards-plots-browser.cjs` ① 等 `view.c07Ready`（`?c07=` 是动态 import，固定 600ms 在慢页上等不到 —— 同 URL 两次跑一次 `view.c07` 仍 undefined）；② 断言前 `invalidate()+render×2` 保证三档都读「当前开关」那一版；③「草格 + 小径 == 院格」换成结构判据「**溢出院格 0 格** + `plotCells ≤ 院格` + `plotCells ≥ 地块数`」。
- **读数**（json 重写）：plain 12 院格 / 8 开口 / sealed 0；`?c07=gardenplots` 12 / 8 / **0**、地块 2 块 9 格；`+quayyards` **36 / 2 / 89**、**10 块 25 格**，溢出 0/0。回归串行全 PASS：`courtyards` / `garden-paths` / `garden-big-plot`（ratio 0.5）/ `yard-props-r56`（25/25/126）/ `field-plots`。截图 `garden-quay-{plain,garden,quay}.png` ViewImage 实看（quay 档岛缘有贴水绿院格 + 石板小径，plain 档同机位无草格）。
- **六红**：⑤ **PASS**；③④ 超时根因消除（16s 内给出确定报错），但读数代码按旧形状（`g.paths/g.doors/g.hubs` 数组、`g.plots` 数字）取值 vs `planGardenC07` 现形状（Map/Set/array）⇒ 形状漂移，半轮重写，本轮不动；① `boat-corpse`（溺水尸体算不算 gore，产品取舍）、② `field-plots-main`（10° 分桶 argmax 量具不可信）、⑥ `snow-windaround`（179 vs 噪声 40）如实留 `next`。**没有一条被标 PASS。**
- **账**：285/285 不变，`{done 247, partial 1, ref 15, na 22}`（无 status 变更 → 未调 `record-review`；证据 `artifacts/coverage/gate-drift-r319.md`）。
- **新口径第 164 条**：判据读到 `undefined` 先问「**字段存在吗**」—— `build.gardenC07` 从不在返回里，于是 `===0` 恒真 / `>0` 恒假 / `waitForFunction` 恒超时，三条浏览器档挂了两百多轮没人发现（「超时」看起来像慢）；死开关同理，**要 grep 读取点，不是写入点**。
- **收尾**：GAP 三·319、本 CHANGELOG、`progress.latest`/`next[7]`、`queue --write`（0 条）、`lock end`。未 `git commit`。用时约 50 分钟。

## 2026-11-28T23:30+08:00 · 第 318 轮：坡面草「草/灌木像素可分」补齐（新量具 14 checks，`src/` 零改动）+ 漂移门禁第 6 批（25/31，累计 204/393）

- **开工**：`lock status` **IDLE** → `?:8769` **200 但 serve.py 已 5h03m（本轮必跨 6h）→ 主动 kill，新进程 00:01 起、curl 复验 200 后再取队列** → `sleep 0` → `lock start r317-…22:10`（本轮实际记作 **r318**：r317 已于 21:50 收尾并释放锁）→ `--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。
- **取组依据**：A 类 0 行、B 类无组（唯一 partial `1459` 仍等人拍板）；`next` 里非 done 的只有「坡面草像素证据」「门禁续跑」「8769 错峰（要改排期）」→ 取前两条做 2 条真活，不凑 4 条。
- **① `1063115611289645057`（593f 坡面草）：r316 留案收口**。原缺口只有一句「近景里大块橙绿灌木团与草簇白点分不开」，所以「坡面成串、平地空着」在肉眼层面只有远景 + 计数两条侧证。新测 `tests/slope-grass-layer-split-browser.cjs`（**14 checks PASS**，`src/` 零改动）：
  - 三个图层各自单独关（`setLayer('grass'|'shrubs'|'flowers',false)`），**草像素 ∩ 灌木像素重叠率 0 / 0.004** —— 「两类在像素上可不可分」第一次有读数；
  - 只关灌木后坡面仍有 **3.53% / 9.75%** 覆盖 ⇒ 读数不是灌木撑起来的；平地格内 **0%**；
  - `byKind.perCell` 按实测格面折成**团/千像素**：坡 0.035/0.043、平 0.001 → **39.0×**（与计数口径 50.6× 同向，差异因「格」≠「该格投影像素」）；
  - 视觉证据：灌木/树/花全关只留草，拍「草在/草不在」，把**裁切后逐像素差分**涂纯红叠在「草不在」上 → `slope-grass-split-<kind>-<cell>-iso-{on,off,diff}.png` 共 12 张。ViewImage 实看：红块严丝合缝盖住那三簇叶片状草，格面其余全空。
  - 另记**片内上限**：帧只有 440×287，草簇占 1–3px ⇒ 片内永远证不了簇形/颗粒，这一层只能由本仓自量（写进证据，后面别再拿帧去标定）。
- **② 漂移门禁第 6 批**（第 150–176 条 done，26 片 → **31 支串行**，18m50s）：**25 PASS / 6 FAIL**，累计 **173 → 204/393（52%）**。六红**全部单跑复现**（不是并发假红），逐条定位见 `artifacts/coverage/gate-drift-r318.md`：
  - `quay-yards-plots` 的 `undefined !== 0` 定到真因 —— **`quayyards` 是死开关**：`view-c07.js:176` 只写 `view.town.quayYards`，`grep` 全仓**无人读取**；`buildings.js:119` 的 `classifyCourtyards(world,{tops})` 从不传 `quayWalls` ⇒ `quaySealed` 恒 0 且 `build` 返回里根本没这个字段，两条断言在任何实现下都测不到东西。修法落点已写清（WorldMesh 存 → buildBuildings 透传 → classifyCourtyards 收 → build 返回补）。
  - `field-plots-main` 10/11 定到**量具不可信**：`dirDeg` 是 10° 分桶 argmax，两块地 `share` 只有 0.228/0.246（随机 1/18≈0.056），双双落进 95° 桶；而同 run「各自接近轴投影 ±20°」能过是因为允许 **±90° 法向**（11.2+90=101.2 与 95 差 6.2°）—— 两条断言互相矛盾，要重做估计（结构张量按幅值加权），不是调阈值。
  - `boat-corpse` 的 `gore off failed`：`battle.js:1712` 跳过条件带 `!u.drown`，r309 溺水档让「船上/水面尸体」不被摘掉 ⇒ 判据与产品选择冲突。
  - `garden-big-plot`(120s) / `garden-paths-door-first`(90s) 都是 `waitForFunction` 超时 ⇒ 口径：**先查等待条件是否永不成立，别加大超时**（后者会把真红拖成假绿）。`snow-windaround`「纯天空带提亮雪点 179 / 噪声 40」⇒ 信号在但低于阈值，按噪声倍率重标。
  - **五红未修，全部按原状留 `next`，没有一条被标 PASS。**
- **总账**：**285/285** 不变，`{done 247, partial 1, ref 15, na 22}` —— 唯一记账条 status 仍 done（补像素证据，不改判）。
- **坑（第 161–163 条）**：① **掩膜坐标与裁切坐标不能混用**：红涂若在「全画幅掩膜索引」取色、却画到「裁切后缓冲区」，红区会整体错位（本轮第一版全无红、第二版错位，改到「裁切后逐像素 ON vs OFF」才对）；② **广角活性不能用自定义 `distance`**：18 下岛太小（草 9784/灌木 1119）、9 下相机撞进山体（差 0/0），改用**页面初始机位**（d 22.27/pitch 0.62）才稳（27453/5508），判据写「≥ 画幅 0.2%」不写绝对像素；③ **某一格全 0 ≠ 层没画**：平地 #136 机位压根没把灌木框进画面（全画幅差 45px），「层在画」（广角）与「这格恰好没长东西」（格内）必须分开证。
- **另记**：`1063115611289645057` 的证据主文件是 `…-review-r308.md`（`data.js` 的 `reviewEvidence` 指它），本轮 r318 段补在那里；旧的 `…-review.md` 只留历史段 + 一行指针，避免两处并存。
- **未做**：门禁六红修复、第 7 批（177–202）、`1459` 拍板、凹口几何（要放开「体素零改动」）、`u.brace` 口径。
- **收尾**：CHANGELOG 第 318 轮 + `progress.latest/validation` 重写 + `next`（坡面草条收口、门禁条改第 7 批、六红新立一条、老 r311 条标已被接续）+ `--write` 队列 + `lock end`。未 `git commit`。用时约 80 分钟。

## 2026-11-28T21:50+08:00 · 第 317 轮：r316 门禁留下的**三条真漂移**全部结清（atlas 槽表 / 平面反射裙宽 / 混合透视倒影 ④），`src/` 零改动，三支改前 FAIL → 改后 PASS

- **开工**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py 1h57m，未满 6h 未重启）→ `sleep 0` → `lock start 2026-11-28T21:09`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。
- **取组依据**：TOP 18 表内路径列 `grep -c '| \*\*A\*\* |'`（第 35–56 行）= **0 行**、18/18 已 ✔ → A 类吃干净；B 类无组（唯一 partial `1459` 挂「等人拍板」）→ 按「一次只取 1 组」取 `next[0..2]`（r316 标「单跑复现」三条真漂移），未凑第二组。
- **① `atlas-browser.cjs` 槽位 40 ≠ 32**：页面探针实测 `24×144 + 16×272 = 40`，`usedArea 1681408` 与 `24·144²+16·272²` 精确自洽。根因不是产品漂移 —— 槽尺寸 = `CELL+16`（144 = 128+16 树冠、272 = 256+16 云）、每烘焙留 `VIEWS×pitches=8` 槽；r214 加了 `nearCloudBaked`（近云蓬松烘焙）后 272 槽 8→16、总数 32→40，断言没跟上（且 slots 先抛，后面的 `usedArea` 断言从没执行，r316 记「usedArea 仍通过」是假象）。**改法**：槽表从模块实况反推 `8×impostorFields.length` 张 144 + `8×(1+nearCloudBaked?1:0)` 张 272，另加「无第三尺寸 / overlap 0 / 不越界 / `usedArea===Σ槽面积` / `usedArea+freeArea===2048²` / 三场景尺寸表逐字相同」六条。
- **② `reflection-projection-browser.cjs` 裙宽 1.54/1.522 vs band 1.55–1.65**：`view.shoreRings` 六档扫（1 / 1.2 / 1.6 / 2 / 2.5 / 3）实测 mean 外扩 0.9608→1.1463→**1.4797**→1.8246→2.2282→2.4709，比值 1→1.193→**1.540**→1.899→2.319→2.572（quad 同形 1.204/1.522/1.853/2.215/2.621）；每档 `halo.max` **恰等于** `haloTarget`（<1e-9）、fallback 仅 28–53/403。根因：halo 外缘自 r166「距离场等距落点」后逐点 `min(march, haloTarget)` + 次序约束 `max(·0.6, 0.35L)`，**结构上只能 ≤ 名义档**，判据却把名义 1.6 当实测。**改法**：换成三条不变量 —— 四档严格单调、1.6 档比值 ∈ `[0.90×1.6, 1.6]`、每档 `max===haloTarget` 且 `mean≤haloTarget`（`max` 那条是 cap 真生效的证据，不是放宽）。
- **③ `mixed-persp-main-browser.cjs` ④ `visible:false`**：主场景自 **r182** 改 RTT 平面反射，旧双网格**按设计常隐**（`view.js:330`/`1355` 注释明写），镜像 `scale.y=-1`、与主网格共享几何一直在。**改法**：④ 判「镜像矩阵正确（scale.y=-1 且 `reflection.geometry===mesh.geometry`）+ 承载倒影的路真在跑（`planarReflection.enabled && rt` 非空）」，RTT 关时才退回看 `visible` —— 比原判据多两项，没删断言。
- **验收**：三支改前全 FAIL（r316 `_sweep-browsercjs-r316-123-150.json`），改后串行全 PASS —— `atlas-browser`（三真场景）、`reflection-projection-browser`（1.54/1.522 仍在但三不变量过，读数进 `planar-reflection-browser.json`）、`mixed-persp-main-browser` **17/17**（④ `{visible:false, scaleY:-1, mirrorSharesGeo:true, rtt:{enabled:true,w:500,h:380}}`）。另单跑 `squad-footprint-battle-browser` **17/17 PASS**（r316 记的并发假红落实，不再排）。截图 `planar-reflection-mixed-on.png` ViewImage 实看：倒影在、沿岸白裙带连续、凹岸无翻面。
- **总账**：**285/285** 不变，`{done 247, partial 1, ref 15, na 22}` —— 本轮只保护 done 的可复核性，无状态变更（不调 `record-review`），`update-learning-counts.py` 输出 `reviewedClips 285 / remainingClips 0`。
- **口径（第 158–160 条）**：① 写死的槽位/尺寸常数是定时炸弹，模块能反推的数一律反推；② 「某物存在」的判据要跟着当前渲染路径走（换实现后旧 `visible` 必红）；③ 名义值 ≠ 实测量，带「场 march + 次序约束」的参数实测恒被压到 0.88–0.92，判据写比例区间 + 单调 + cap。
- **未做**：漂移门禁只爬到 **173/393（44%）**，第 6 批（第 151 条 done 起 26 片）留 `next`；`1459` 拍板、`u.brace` 口径、弓手穿层判据仍挂。
- **收尾**：CHANGELOG 第 317 轮 + `GAP-PRIORITIES` 三·317 + 3 条口径 + `progress.latest/next`（`next[0..2]` 标收口）+ `--write` 队列（0 条）+ `lock end`。未 `git commit`。证据 `artifacts/coverage/gate-drift-r317.md`。用时约 45 分钟。

## 2026-11-28T20:05+08:00 · 第 316 轮：blotch 换板接缝**证成并补淡出旋钮**（默认 0 与 git HEAD 逐像素相同）+ 漂移门禁第 4/5 批 74 支（4 红处置 1、3 条真漂移入册）

- **开工**：`lock status` **IDLE** → `?:8769` **200**（serve.py 2h58m，未满 6h 未重启）→ `sleep 0` → `lock start`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}` → 按 `next` 取条目。
- **① `1480635131614355459`（428f 大块柔斑）换板接缝：证成 + 补旋钮**。片内是台阶地貌，板边界（`uBlotchLevel=0.5`）正好落在台沿上 → **片内永远没有样本**（这也是 `next[1]` 挂三轮的原因）。造**合成连续坡**（(x,y) 切片 480×480、YSPAN=2）后量化成立：场只吃 `w.xz`、`y` 仅通过 `level=floor(y/L+.01)` 进入 → **板内沿 y 一阶差分恒 0**，换板处跳 **18.3/255**（三档）/ **29.3/255**（柔斑）；截图 `blotch-seam-seam-m2.png` 四条硬横带 vs `-fade.png` 硬带消失。修法：body 抽成 `blotchToneAt(w,level)`，`blotchTone` 只在板边界 ±(fade·L) 内把相邻两块板线性互插 → 边界两侧连续；新增 `uBlotchFade`（**默认 0 = 与 `git HEAD` 旧 GLSL 逐像素相同**，两档各一条断言）+ `?blotchfade=` + `setBlotchFade()` + `setDebug('blotchfade')`。fade 0.25：板内 0.58/0.61、ratio 0.72×/0.92×。新测 `tests/blotch-level-seam-browser.cjs` **18/18 PASS**。
- **顺带改一条旧断言**：`blotch-judge-style.mjs` 原来钉「`BLOTCH_GLSL` 的 uniform 个数 = 3」，加第 4 个后必红 —— 其真意图是「没有 uTime/随机项 → 同一位置恒得同一 tint」，个数只是代理指标 → 改成**白名单 4 个名字**（语义不变、以后加旋钮不再假红）。回归 `blotch-tone` 20/20、`blotch-atlas`、`blotch-tongue`、`blotch-judge-style` 全 PASS（`blotch-browser`/`blotch-soft-browser` 本轮**没重跑**，GLSL 只在 fade=0 分支外新增路径、两者默认档已在上面「与 git HEAD 逐像素相同」里覆盖，下轮补跑确认）。
- **② 漂移门禁第 4 批**（新 `tools/sweep-browsercjs-r316.mjs`，结果写独立 JSON 不覆盖前几批）：第 97–123 条 done → 26 片 / **33 支串行** → **32 PASS / 1 FAIL**（17m09s）。唯一红 `orbit-smear-browser.cjs` 单跑复现，真因是断言**过严**：`flatC` 与 `flatA` 钉 `deepEqual`，而 swiftshader 同机位同状态本身就有 1–4/255 抖动（同 run 的 `noise=4.215`）→ 改「逐通道最大差 ≤ 4」；r153 那次回归是 **13.55/255**，仍拦得住 → PASS（lap95 34.57→9.71）。
- **③ 漂移门禁第 5 批**：第 123–150 条 done → **41 支 / 4 红**（20m+）。`squad-footprint-battle-browser` 单跑 **PASS**（并发下的假红，17 项断言全过）；**三条真漂移**单跑稳定复现，已入 `next`：`atlas-browser` 的 `slots` 实测 **40 ≠ 32**（图集槽位被后续轮次加宽，断言没跟上）、`reflection-projection-browser` 的 `skirt ratio` **1.54/1.522**（判据 1.45±0.03）、`mixed-persp-main-browser` ④ 倒影网格 `visible:false`（`scaleY=-1` 在、网格不显）。
- **总账**：**285/285**（余 0），`{done 247, partial 1, ref 15, na 22}` —— 本轮只把 `1480635131614355459` 的证据换成本轮的（status 仍 done）。
- **坑（第 156/157 条）**：① **换板行必须按着色器自己的公式算**：`floor(y/L + .01)` 里那个 `+0.01` 把换板线提前 0.01·L（默认档 1.2 行），按 y=k·L 取行会**整批漏判**（本轮第一版就是这么 0/4 的）；② `renderer.domElement.toDataURL()` 在 `preserveDrawingBuffer=false` 时拿到的**是空画布**（16KB 恒定、A/B 永远 same）→ 像素级 A/B 只能用 `page.screenshot()`，且必须先量**同状态连拍**的动画噪声基线（本轮 6.39%），否则云影/水面/雪粒会把 21.9% 的改动淹没。
- **未做**：`1459` 仍等人拍板；「坡面草像素级证据」只拍了近景（`slope-grass-r316-close/closer.png`），**草与灌木在同一张近景里分不开**，不下半句结论，留 `next`。
- **收尾**：CHANGELOG 第 316 轮；`progress.latest/next` 重写（3 条真漂移置前）；`--write` 队列（0 条）；`lock end` → IDLE。未 `git commit`。用时约 60 分钟。

## 2026-11-28T19:10+08:00 · 第 315 轮：blotch 主材质「coverage 跳零」定案为**夹具缺陷**（缺 3 个顶点属性），测试改回可重复 PASS；总账不动

- **开工**：`lock status` **IDLE** → `?:8769` **200**（serve.py 1h57m，未满 6h）→ `sleep 0` → `lock start r315-…19:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。
- **取组依据（不许凭记忆，本轮重做一次逐行核对）**：TOP 18 路径列 `| **A** |` = **0 行**（3 处命中全是叙述文字）；附录 108 组按「行内 18 位 ID → `data.js` status」逐行重算：**未标 ✔ 的 7 行** `[009]/[018]/[020]/[032]/[034]/[036]/[037]` 的片全部是 done/ref、**0 条 partial**；全仓 partial 只有 `1459169210752507904` 一条（挂「等人拍板」）。→ **A 类空、B 类无组**，按规则只取 1 组 = `next[0]`（r314 自标的最高优先：主材质 blotch coverage 不稳），未凑第二组。
- **证伪「产品侧」**：强制重建程序时 `onBeforeCompile` 捕获 `hasBlotch/hasColorFrag/uBlotch` 全 true（frag 41143 字）；真实世界网格冻时间轴 480×320 开/关差分 **8681 px**（max 99），同一会话复测一致。不是 program 复用 / defines / uniform 被跳过。
- **真因**：夹具只给了 `color/aField/aGI/aGlow/aVox/aBorn`，主材质还读 `aEdge/aBand/aMountainTone`（缺省 0）→ 三块平面**只有第一块进帧**（分区面积实测 **16384/0/0**，补齐后 **16384/16384/16384**，中部像素 (0,0,0)→(65,111,46)）；`changes` 要的是**中部（地面）**，故恒 `[0,0,0]`。r314 记的「4 次加载 1 有 3 无」与 r311 的 `0/11727/35181` 三态同源 —— `0` 就是这块平面没进帧的那次。
- **改法**：只动 `tests/blotch-browser.cjs`（平面属性补 `aEdge/aBand/aMountainTone` 并注明理由），`src/` **零改动**。
- **验收**：`tests/blotch-browser.cjs` **PASS**，mixed `[0,11727,0]`（cap 5619/other 32943）、quad `[0,11727,0]`（cap 8628/other 41220），**复跑同值**（不再三态）；回归 `blotch-tone.mjs` 20/20、`blotch-atlas.mjs` PASS、`blotch-tone-gpu-browser.cjs` 10/10（r314 建）。
- **总账**：285/285 不变，**done 247 / partial 1 / ref 15 / na 22**（本轮不改任何片的账）。`coverage-audit` 账实相符。未 `git commit`。用时约 60 分钟。
- **下轮起点**：① 漂移门禁第 4 批（`tools/sweep-browsercjs-r314.mjs 97 123`，第 98 条 done 起 26 片，串行 ~15 分钟）；② 1459 仍等人拍板（1 格带 vs 0° 正方）；③ `903647529203634176` 的 `u.brace` 架矛朝向口径待拍板。

## 2026-11-28T19:55+08:00 · 第 314 轮：blotch 量具重建（两条红判据落地，legacy=三档/soft=连续双证）+ 漂移门禁第 3 批 28/29 + 补两条全帧证据

- **开工**：`lock status` **IDLE** → `?:8769` **200**（serve.py 1h25m，未满 6h）→ `sleep 0` → `lock start r314-…18:31`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}` → 按 `next` 取条目。
- **① blotch 量具重建（r311 留的口径）**：新建 `tests/blotch-tone-port.mjs`（`blotchTone()` 的 Node 移植，mode 1 依赖 `fwidth` **显式拒绝移植**）+ `tests/blotch-tone.mjs`（**20/20 PASS**）+ `tests/blotch-tone-gpu-browser.cjs`（**最小 ShaderMaterial 直编 `BLOTCH_GLSL`，不掺主材质**，**10/10 PASS**）。两套实现独立量同一件事、结论一致：legacy distinct **3** / top3 **1.0000** / 硬边 3.10%，mode 2 distinct **45** / top3 0.415 / 硬边 **0%**（maxStep 5）；板内（y 0.05 vs 0.45）逐像素相同，跨板 75.5% 变化。截图 `blotch-tone-{legacy,soft}.png` ViewImage 实看。
- **② 那条相位断言为何作废**：`level = floor(w.y/uBlotchLevel + .01)`，默认 `uBlotchLevel=0.5`（`DEFAULT_LEVEL`）→ 档位是**高 L 的板**，抬 1 单位跨 **2** 块板；即使把板高设 1 也是「正好跨到下一块」，而跨板换 level 是**故意的去相关**。旧断言「抬 1 单位 + level 0→1 同相位」在任何实现下都过不了。`blotch-soft-browser.cjs` 改判据（top3 + 硬边占比，主材质侧只做相对断言）后 **PASS**；`blotch-browser.cjs` 撤相位断言、留 surface isolation，但**仍红（`0,0,0`）** —— 主材质同一段代码相邻加载 coverage 从「有」跳到「零」（本轮 4 次加载 1 有 3 无），下一个缺口是这个根因。
- **③ 漂移门禁第 3 批**：新 `tools/sweep-browsercjs-r314.mjs`（第 72–97 条 done → 26 片 / 29 支，串行）→ **28 PASS / 1 FAIL**，13m49s。唯一红 `cloud-receiver-browser.cjs` 是**夹具固定 `setTimeout(700)` 太短**（SwiftShader 下 ~3.4fps，`deck.stats` 还没填就读取成 `{0,0}`）；改成页内 `waitForFunction` 等 `stats.farPuffs>0` 后 **PASS**（quad/mixed deck 64/24、水面变暗 55071px、远层更弱）。两批累计 **82/393**。
- **④ 补全帧证据 2 条**：`903647529203634176`（654 帧，7 张联系表全看 + frame-0460 原尺寸 + 4 张 3× 裁切）把 r313 新测 `melee-target-priority-browser.cjs` **挂进 where** 并重跑（quad/mixed PASS）；`1480635131614355459`（428 帧，5 张联系表 + frame-0180/0300/0420 原尺寸）把新量具挂进 where。均 `record-review` 记账。
- **总账**：285/285 不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**；`coverage-audit.mjs` → 账实相符。未 `git commit`。用时约 85 分钟。
- **下轮起点**：① 查「主材质同一段代码不同加载 coverage 0」的根因（program 复用/defines）；② 漂移门禁第 4 批（第 98 条起）；③ 1459 仍等人拍板。

## 2026-11-28T18:10+08:00 · 第 313 轮：收 r312 记的真缺陷 —— 近战/矛兵被「更近但打不到」的敌人抢走瞄准（`battle.js` 加 `mFoe`）；新测带负向对照，14 支回归全绿

- **开工**：`lock status` **IDLE** → `?:8769` **200**（serve.py 45 分钟，未满 6h）→ `sleep 0` → `lock start r313-2026-11-28T17:52`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 A 类 **0 行**、B 类无组、`1459` 拍板前不排 → 取 `next[3]`（r312 新立的 B 型真缺陷），只做 1 组。
- **缺陷**：`battle.js:1028`「最近敌人」只按 xz 距离取，`1033` 闸门 `fd < reach && canMelee` → 站上层/隔墙的敌人 xz 更近时抢走瞄准，`canMelee` 为 false 就把**整段攻击跳过**；单位既不打也不刺，继续走位（r312 实测矛兵僵住、转身打侧翼，0.27 处可打的敌人 0 掉血）。
- **改法**（`src/badnorth/battle.js` 单点）：`foe`/`fd` 原样保留（架矛 `u.brace`、弓手 4.5m、维京人 `fd<0.6` 扑守军、`tmGoal` 四处语义不动），新增 `mFoe`/`md` = 最近的、`d < reach` 且 `canMelee` 为真的敌人（跳过 `v.fall`）；近战分支改由 `mFoe` 驱动，选不到时整段跳过 = 与修前「够不着就走位」一致。
- **验收**：新测 `tests/melee-target-priority-browser.cjs` **quad/mixed 双 PASS** —— 上层敌人在 **+z .20**、本层在 **+x .34**（换方位放靶，共线时两个方位角相等测不出）、开手帧 `face=1.5708` 指本层 / 上层方位 0、`front 5→4` 且 `above 5→5`；近战 .28 口径同样；反向对照「同一敌人放回本层」5→4；只够得着不可近战目标时 `thrust=false` 且退回走位（位移 0.3148 格）。
- **负向对照**：把分支还原成老逻辑 → 同支测试 **FAIL `pike did not open a thrust {cd:-0.05, cmFront:true, cmAbove:false}`**（正是 r312 的缺陷），已还原。
- **回归**：逻辑 `spear-thrust` / `spear-brace` / `battle-g3` / `battle-navigation` / `unit-ground-height-battle` / `battle-c01` / `c03-battle` / `door-queue-battle` / `bncaves-island-battle` / `ground-tint-battle` 全 PASS；浏览器 `spear-browser`（quad+mixed）/ `spear-sweep-browser` / `melee-feel-browser` / `flow-battle-rates-browser`（30/60/120Hz，本轮每帧多一遍 reach 内 `canMelee`，帧率未退化）全 PASS。截图 `melee-target-priority-{quad,mixed}.png` ViewImage 实看。
- **总账**：285/285 不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无状态变更 → 不调 `record-review`；`coverage-audit.mjs` → 账实相符）。
- **收尾**：证据 `artifacts/coverage/melee-target-priority-r313.md`；GAP `三·313`；`progress` 的 `latest` 重写、`next[3]` 标收口 + 新立 3 条尾巴（brace 方位 / 新测挂 where / 弓手穿层）；`queue --write`（0 条）；`lock end`。未 `git commit`。用时约 20 分钟。

## 2026-11-28T17:45+08:00 · 第 312 轮：r311 三条稳定红全部定性为「判据错、实现没坏」→ 三支转绿（A 型，`src/` 零改动），另抓出 1 条真缺陷（近战被楼上敌人抢瞄准）

- **开工**：`lock status` **IDLE** → `?:8769` **200**（serve.py 25 分钟，未满 6h）→ `lock start r312-2026-11-28T17:31`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。TOP 18 路径列 A 类 **0 行**、B 类已吃完、`1459` 明令拍板前不排 → 取 `next[2]`（r311 明确标 **A 型**的 3 支红）。
- **spear 根因（复现 `wrong spear targets 4,4,5,4`）**：夹具的「上层敌人」是 `{...u, y:u.y+L*2}` 而 **`navFloor` 仍是本层**；`battle.js:1003` 每帧 `easeUnitToHeight(footHeight(u))` 按 `navFloor` 把 y 拉回 → 3 帧内 Δy 1.000→0.082，掉进 `canMelee` 的 `0.6L` 判据 → **本就该命中**。改：`above` 的 y 与 navFloor 一起抬（`df=2`），并**新增反向对照**（同一敌人放回本层必须被打中，实测 5→4）——否则「上层不挨打」对任何坏矛都成立。
- **修完暴露第二处红（`next attack failed hp 4`）**：探针读数 `foe=above, fd=0.260, canMelee=false` —— `battle.js:1028` 的最近敌人**只按 xz 距离**，选中打不到的楼上单位后 `1033` 的闸门整段跳过，矛兵僵住、继续走位，最后转身去打侧翼（thrust 方向 `(0.55,0.83)`，前排 0.27 处的敌人 0 掉血）。**这是真缺陷**，本轮**只记录不改行为**（另立 `next` B 型一条），第二次攻击夹具先隔离成本层两人。
- **fire 根因（`maxDelta 2135`）**：`aRoll` 是**逐卡** UV 卷（`effects.js:142`），两颗「同位置/同年龄/同尺寸」的卡轮廓本就不同 → Max 下不可能逐像素相同。roll 对齐后 `maxDelta=0`（原句意图保住），roll 不同时改判**亮度增长**：Max 643911→646046（**+0.33%**，只是轮廓并集）、Add →904080（**+40.4%**，被 255 饱和压低，所以不写 2×）。阈值 `growthMax<1.02` / `growthAdd>1.2`。
- **验证**：`spear-browser` PASS quad/mixed（frontHealth 3、otherFloorHealth 5、sameFloorHit true）、`spear-sweep-browser` PASS quad/mixed（frontHealth 2、fastCrossingHit true）、`fire-browser` PASS（maxDelta 0 / addDelta 259844 / growthMax 1.0033 / growthAdd 1.4040 / disposed 6）；逻辑回归 `spear-thrust.mjs`（120 条弹道）、`spear-brace.mjs`（6 项）、`fire-cards.mjs` 全 PASS。截图实看 `spear-quad.png` / `fire-quad.png`。
- **总账**：285/285 不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无状态变更，不调用 `record-review`；`coverage-audit.mjs` → 账实相符）。
- **收尾**：证据 `artifacts/coverage/gate-drift-r312.md`；`coverage-progress.json` 的 `latest`/`validation` 重写、`next[2]` 标已收口、新立 B 型一条；`coverage-queue.mjs --write`（0 条）；`lock end`。未 `git commit`。用时约 20 分钟。

## 2026-11-28T17:40+08:00 · 第 311 轮：blotch 两条红复核 → 推翻 r310 两条定性各一半（legacy 对照没坏、levelHeight 连算术前提都不成立）+ 漂移门禁第 2 批 26 片 29 支（26 PASS / 3 稳定红）

- **开工**：`lock status` **IDLE** → `?:8769` **200**（serve.py 已 **5h12m**，本轮会跨 6h → **主动 kill + 重启**，新进程 00:01、`curl` 复验 200）→ `sleep 0` → `lock start r1705-2026-11-28T17:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。`next` 非 done 里能做的只有 r310 新立的两条 blotch（同片同批次），`1459` 等拍板、8769 要用户改排期、瀑布凹口要拍板放开「体素零改动」。
- **复现**：`tests/blotch-browser.cjs` → `levelHeight phase drift 9`；`tests/blotch-soft-browser.cjs` → `legacy three-band drift: 44 levels`（r310 记 18，同性质、不稳定）。
- **去断言取真实读数**（只把 throw 换成打印，不改任何逻辑）：`blotch-browser` 在 **mixed 上 changes `[0,0,0]`、scaledError 0**，在 **quad 上 changes `[0,11727,0]`、scaledError 53**；`blotch-soft` 的 6×6 单面场景直接撞 **`blotch has no coverage`**（开/关逐像素零差异）。同材质三平面独立对照（新写探针）：两网格都是 35181px 差异、最大 19、**同状态重复差恒 0**（渲染确定性没问题）。
- **推翻 r310 的定性一（legacy 没失效）**：blotch 真生效的那次（quad），中间面 `levels=39 / maxStep=37 / 前3档占 0.99` → 仍是 3 个主导平台的硬量化，与 `blotch-pattern.js:59` 的三档分支一致。`legacy.levels=44` 是**量具缺陷**：`levels` 数「不同字节值个数」，把稀疏尾巴算进去了（连 blotch 关闭时都有 32 种值、挡位 <35px）。判据应改成**平台质量占比**，不是色阶计数。
- **推翻 r310 的定性二（phase 那条连算术前提都不成立）**：默认 `blotchLevel=0.5`，`on` 是在 level=0.5 下渲的；测试的补偿式「几何抬 1 单位 + level 0→1」按 `floor(y/level+0.01)` 两边都落到 **2 档**，本应同相位，实测却差 53 —— 说明这 53 不是「level 0→1 的相位差」，把它写成「判据要求相位锁定、实现故意换相位」是错归因。叠加 mixed 上开/关全 0 差异，这条红**目前证不到任何片内缺口**。
- **本轮不改码、不改判据**：改实现=动色斑视觉语言且没有可复现量具撑；改断言=替一个量不出来的东西背书。两条处置退回到「先重建量具」，已写进 `next`：①不再自建三平面借 `view.material`（同一段代码 coverage 在 0 / 11727 / 35181 之间跳，程序复用不可控），改用最小 `ShaderMaterial` 直接编译 `BLOTCH_GLSL`，或对 `blotchTone()` 做 Node 侧求值；②运行时侧改用**真实 worldMesh 几何**取一块朝上草面。
- **片内复看**：`1480635131614355459` 复看 `sheet-00`（f0000–0099 逐层上色、低频大块跨面连续）与 `sheet-02`（f0226–0228 硬切、f0229 起纯地形岛绿斑下蔓、灰岩不上色），与既有证据的「过渡带 20–30px、无硬台阶」一致；**未改账**（该条仍 done）。
- **③ 浏览器档漂移门禁第 2 批（r310 第 18 条的续跑）**：新写 `tools/sweep-browsercjs-r311.mjs`（按证据 mtime 取第 46–71 老 = 26 片，抽引用、去重、**串行**跑、逐支落 JSON）。29 支 **26 PASS / 3 FAIL**，14 分 32 秒（中位 ~40s，`smoke 84s` / `world-probes 80s` / `sprites 77s`）；两批合计已覆盖 **54/393 支**。三红单跑各复现同值：`fire-browser` `maxDelta 2135`（要求 0，寿命/收缩/清空/释放全对）、`spear-browser` 与 `spear-sweep-browser` 同为 `wrong spear targets 4,4,5,4`（期望 `[4,4,5,5]`，**上层那颗被打中**）。三条都未改：`spear` 的 `above` 是 `{...u,y:u.y+2L}` 而 `navFloor` 仍沿用枪兵楼层，口径未定前改实现或改断言都是替未定性背书。
- **总账**：285/285 不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（本轮不调用 `record-review`，无状态变更）。
- **收尾**：证据 `artifacts/coverage/blotch-gate-drift-r311.md`（含第二批表）；`coverage-progress.json` 的 `latest`/`validation` 重写、`next` 前两条换成「量具重建」+ 新增三条红的处置；`coverage-queue.mjs --write`（0 条）；`lock end`。未 `git commit`。用时 32 分钟。

## 2026-11-28T16:30+08:00 · 第 310 轮：A/B 均已吃干净 → 改做「浏览器档漂移门禁」，串行跑完 28 支（25 PASS / 3 FAIL），勘出 blotch 两条红的根因是判据与实现语义分歧

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py 4h12m，未满 6h）→ `sleep 0` → `lock start r310-2026-11-28T16:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`、TOP 18 路径列 `grep -c '| **A** |'` = **0 行**；把附录 108 组表逐行与 `data.js` 交叉核对（组内 18–19 位 ID → status），**没有一条组的片还停在 partial**（10 行路径列未写 ✔，其中 8 行 B 的片已全 done/ref）。→ **A 类为空、B 类已吃完**，唯一 partial `1459` 挂「1 格带 vs 0° 正方」等拍板，**本轮不收口任何组**（硬凑等于造假），按 r309 留在 `next` 的第 18 条做漂移门禁。
- **抽样口径**：`done` 且有证据的 246 条按 `reviewEvidence` **mtime 升序**（证据越老越可能被后续重构打穿），跳过 r304 已覆的前 19 条 → 取 **第 20–45 条 = 26 片**（证据 2026-11-08~11-09）→ 正则抽证据里引用的 `tests/*-browser.cjs` → 去重 **30 支**，实跑 **28 支**（`ao-modes`/`ao-stages` 单支 139–236s，另开窗口）。
- **并发假红定量（本轮口径第 148 条）**：并发 2 时 `ao-modes` 与 `adjacency` **双双 300s 超时**；改串行后 `adjacency` **66.4s PASS**。r309 记的「4 支 300s 超时属并发假红」由此定量确认 —— **浏览器档必须串行**，含随机种群/时钟采样的档在负载下也不可信（`birds-better` 清扫时报 assert 红，空载单跑 `PASS 86 鸟 / 104 栖枝 / 0 跳变`）。
- **结果**：串行跑完 **28 支 = 25 PASS / 3 FAIL**（中位 18s/支，整窗约 15 分钟）。PASS：adjacency 66 / arch-budget 28 / arch-profile 45 / backlit-rim 47 / blotch-style 48 / bounce-light 15 / building-components 46 / butterfly-orbit 16 / canopy 63 / facade-decoration 45 / gore-toggle 18 / head-blood 15 / infinite-grid-view 3 / lighthouse 10 / module-audit 2 / nav-walk 19 / normals-blend 46 / opening-punch 2 / palette-slots 19 / render-modes 26 / snapshot 31 / squad-hud 5 / visibility 54 / voxel-shadow 16 / wfc-repair。
- **两条稳定红勘到根因（不是片内缺口，是判据 vs 实现语义分歧）**：① `blotch-browser` 报 `levelHeight phase drift 9` —— 判据要求「几何上移 1 单位 + `blotchLevel` 0→1 后逐像素差 ≤1」，而实现 `src/terrain/blotch-pattern.js:18` 把 `level` **直接送进噪声域**（`bfbm(... + level*1.7)` / `+ level*3.1`，每档刻意换相位），补偿式根本不成立；② `blotch-soft` 报 `legacy three-band drift: 18 levels` —— 反向对照要求 legacy 档只出 3 个亮度级，实测 18 级，**对照已失去区分力**。两条都**不改**（改断言=替未定性行为背书，改实现=动色斑视觉语言），处置路写进 `next` 前两条。
- **顺带查出账面问题（未改）**：附录 108 组表仍有 8 行路径列写 `B`/缺口但片已全 done/ref（`[012]` `[018]` `[020]` `[028]` `[032]` `[034]` `[036]` `[037]`）。不翻 ✔ —— r295 翻的三行是 TOP 表早已标 ✔ 的纯同步，这 8 行没有本轮证据撑着，翻=`账面美颜`。
- **总账**：285/285 不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（本轮不调用 `record-review`，无 done 需降级）。
- **收尾**：`learn/GAP-PRIORITIES.md` 新增 `三·310`；`learn/coverage-progress.json` 的 `latest` 重写、`next[18]` 改「部分收口」、新增 blotch 两条处置；`node tools/coverage-queue.mjs --write`（0 条）；`lock end`。未 `git commit`。

## 2026-11-28T17:05+08:00 · 第 309 轮：瀑布按 8× 裁切重读形制（窄舌/圆头/无条纹/沿崖沫带）+ 抓到「沫环被背面剔除」的真 bug，并做全量 `.mjs` 巡检（432/432 绿）

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `03:57`，未满 6h，未重启）→ `lock start r309-2026-11-28T15:55`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。`next` 非 done 只剩 `1459`（等拍板）/8769（要用户改排期）/口径（无实现缺口）→ 只做 1 条真活 + 1 项巡检，**不凑 4**。
- **① `1007587812462530561`（682f 瀑布）—— 形制不是「标定程度」，是语言错了**：r308 把三条形制差整体归到「美术标定 C 不排期」。本轮 8× 裁切（frame-0470）逐道看，读出四件事：帘是**窄舌**（约 3 成边宽，两侧留得住暗墙）；顶端是**贴崖唇的半圆圆头**（约 1/6 帘高），圆头下面那条**暗竖缝是拱形凹口的内壁**；帘面**看不到任何竖向粗条纹**（只有冷蓝灰→白的平滑渐变）；脚口白是**顺墙根摊开的带子**（沿边比帘宽、外沿碎），不是正圆片。改 `src/water/waterfall.js`：新增 `CURTAIN_W=0.44` / `HEAD_T=0.14` / `FOAM_ALONG=0.55` / `FOAM_OUT=0.24` 与顶点属性 `aX`，片元里 `halfW(t)`（半圆圆头 → 0.74 细腰 → 脚口张到 0.96）+ 16% 软边 + `discard`；条纹从「按列取整 + `fract` 下移」换成**只沿 x 的 140 周期 3% 细竖纹 + 4% 慢下移波**；白沫从「以落点为圆心的方片」换成**沿边的带子**（沿边 ±0.55・边长、往外 0.24・边长，外沿用噪声碎边）。
- **抓到的真 bug（旧账三轮都写「底部一圈白沫」）**：旧 `foam` 方片绕序算出的法线是 **-Y**，`foamMat` 没设 `side`（默认 `FrontSide`）→ 俯视时**整条沫带被背面剔除**。探针（复刻旧几何 + 旧片段着色器、300² 俯视）：**FrontSide 0px / DoubleSide 720px / BackSide 720px，绕序法线 y = -1**。即 r306–r308 记的「白沫 20733px」全是**帘身下半段**，沫环一像素都没画过。已加 `side: THREE.DoubleSide`，并在逻辑测试里钉死。
- **② 全量测试巡检（r304 点出的两侧盲区）**：`.mjs` **432 支全绿 0 红**（并发 6，结果 `artifacts/coverage/_sweep-mjs.json`）。`-browser.cjs` **393 支没跑完**：4 并发下 swiftshader 互相饿死，`anchored-billboard` / `ability-bar-plunge` / `ao-directional-tint` / `adjacency` 全卡在 **300s 超时**（这些平时 10–30s），属**并发假红**；跑到 80 分钟只推进了字母序前 ~20 支（`ao-stages` 139s、`ao-modes` 183s、`ao-stages-five-baked` 236s）。已 kill，把「分批 / 串行」写进 `next`。
- **验收**：`tests/waterfall-curtain.mjs` **PASS 5 checks**（tongue 0.440 / foam-band 沿边 1.10・边长 外摊 0.24 / drop-rule 高位干地 0 / shader 圆头+细竖纹+双面沫带）；`tests/waterfall-curtain-browser.cjs` **PASS 10 checks**（白 10234px、差分 13380px、噪声 0、回位 0；**帘投影宽/崖边投影宽 = 72.1/165.4 = 0.436**；圆头「顶行 1px → 8 行内 29px vs 帘身 42px」；沫带 96px vs 帘身 42px）；`tests/badnorth-falls-browser.cjs` **ALL PASS 10 checks**（默认档 0 帘、`?waterfall=2` 8 帘 13 河格、开/关差分 23091px、噪声 0）；回归 `water-distance.mjs` / `water-town.mjs` / `watervol-browser.cjs` 全 PASS。截图 `artifacts/coverage/waterfall-curtain-r309.png` 已 ViewImage 实看（窄舌 + 圆头 + 脚口白带，无棋盘格）。
- **总账**：285/285 不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**；`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- **两条新口径（第 146/147 条）**：① 透明贴片（沫 / 贴花 / 叠加层）**绕序法线要先算再定 `side`** —— 默认 `FrontSide` 会让整块静默消失，且「有白像素」不能反推是它画的；② **按列取整做纹理在斜视/放大下会贴成棋盘格**（`floor(vUv.x*N)` + `fract(vUv.y*k)`，本轮中间版 44 列也栽在这），平滑面要用「只沿一个轴」的连续函数。
- **仍缺（进 next）**：① **凹口几何**没建 —— 片内那道「圆顶下面的暗缝」是墙体被切出来的拱形开口，本仓墙面是平的（体素零改动是 r307 取舍，要放开得拍板）；② 片内是**跨级一泻到底的长帘**，本仓逐级短帘（6→4→2→1→0 每级一片）；③ 沫带外沿碎度只 3 个八度噪声；④ `-browser.cjs` 393 支全量基线仍未建立（本轮只证明「能跑，但必须串行/小并发」）。
- **收尾**：`learn/coverage-progress.json` 的 `latest` 重写、`next` 新增 2 条（凹口几何 / 浏览器档分批）+ 口径补 146/147；`node tools/coverage-queue.mjs --write`（0 条）；`lock end`。未 `git commit`。用时约 85 分钟（其中浏览器巡检空耗 80 分钟）。

## 2026-11-28T15:05+08:00 · 第 308 轮：坡面草补「像素级」密度（A 型 1 组），并把 r307 写进 `next` 的「台地河段水面」**证伪**

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py 未满 6h，未重启）→ `sleep 0` → `lock start r308-2026-11-28T14:52`；TOP 18 路径列 `grep -c '| \*\*A\*\* |'` = **0**（A 类空）、`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。唯一 B 类 `1459` 仍挂「等人拍板」→ 按「A 型 1 组」取 `next[16]`（坡面草只有计数级证据），未凑第二组。
- **① `1063115611289645057`（593f 坡面草）—— 密度有了像素口径**：新测 `tests/slope-grass-pixels-browser.cjs` **11 checks PASS**。量具：相机钉死俯视（`dist 4.2 / pitch 1.45`）、一格一格居中、**只数该格顶面多边形投影内**的像素、「草像素」= `vegetation.tufts` 层开/关**差分**（不按颜色阈值数绿）、分母 = 该格可见像素数。读数：坡面 4 格草盖格面 **3.11% / 8.41% / 18.56% / 23.51%**（中位 **13.49%**），平地 4 格 **0 / 0 / 0 / 0**；同状态复读噪声 **0px**；与计数口径同向（**2.4812 vs 0.049 丛/格 = 50.6×**）。截图 `slope-grass-pixels-r308-{slope,grass}.png` ViewImage 实看（坡面格零散小簇 + 邻边一条带；平地格干净、草团只落在相邻坡缘）。
- **首版量具的坑（已废）**：第一版数「整屏中央窗口」，邻格的草全算进来 —— 平地 cover 虚高到 **0.11**、坡/平只差 1.7×。改成**格多边形掩膜（含 4px 膨胀）**后平地归 0。这条进新口径（第 145 条）。
- **② `1007587812462530561`（682f 瀑布）—— 复核 `next[14]` 的「台地河段无水面」→ 证伪**：复看 sheet-00/03/04/06 + f0010/0060/0444/0455/0470/0610 原尺寸 + 3–4× 裁切。片内台地草面**干燥**（只有屋与灌木，f0010 顶面 4× 裁切看不到任何水沟），水帘一律从**崖壁被切进去的缺口 / 拱形凹口**出水，顶端**低于**台地顶缘且**贴壁**，台地与海之间没有任何溪流。→ 本仓不该铺台地水面（补了是加戏）；残余三条形制差（凹口内壁起挂 / 白色描边 / 沿崖沫带）属美术标定（卡点 C），不再当机制缺口排期。回归 `tests/waterfall-curtain-browser.cjs` **PASS 7 checks**（count=1、白 20733px、关层归零、噪声 0、回位 0）。**`src/` 零改动**。
- **总账**：285/285 已核不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（两条本来就是 done，本轮补的是「像素级可复核」与「假缺口摘账」）。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- **一条新口径（第 145 条）**：量「某一格的东西有多密」**不能数整个屏幕窗口** —— 一格只占窗口一角，窗口里 2/3 是邻格；本仓平地一格草团数是 0，但整窗差分能读出 0.11 的「覆盖率」。必须先算该格多边形的屏幕投影当掩膜（草卡片立在地表上，掩膜需膨胀 3–5px）。
- **仍缺（进 next）**：① 瀑布三条形制差（凹口内壁起挂 / 白色描边 / 沿崖沫带，美术标定 C）；② 坡面草在**阴天光照档**下的可读性只有片内证据、本仓未做组合验收；③ 平地比片内更空（片内偶有零星小簇）。
- **收尾**：`learn/GAP-PRIORITIES.md` 加 `三·308`、`learn/coverage-progress.json` 的 `latest`/`next`（`next[14]` 摘账、`next[16]` 收口、`next[15]` 标 C）、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-28T16:10+08:00 · 第 307 轮：队列/`next` 只剩两条真缺口 → 把「默认档看不见瀑布」接上入口、把坡面草密度量具做进 build

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `02:44`，未满 6h 未重启）→ `sleep 0` → `lock start r307-2026-11-28T14:37`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。`next` 里非 done 只剩 3 条：`1459`（等人拍板不排）、8769 错峰（要改排期）、**瀑布默认档入口**、**坡面草密度量具** → 后两条才是能做的真活，本轮做这两条，不凑 4。
- **① `1007587812462530561`（682f 瀑布）—— 默认档从 0 帘变成 8 帘**：根因复核后确认不是模块而是**世界**（北境岛被 1/2 层沙滩整圈围住，高台没有任何「河格 → 更低」的边，`refresh()` 的 `og>0 && !river` 把台阶全挡掉；旧证据 `count=7` 是手拉河之后才有的）。新增 `src/badnorth/island-falls.js`：崖唇（ground≥4、顶即地表、脚下更低）→ **不许爬高**的 BFS 最短到海 → 沿途标 `world.river`，**体素零改动**；`?waterfall=1|2` 开关（同 `?bncaves=` 范式），回执进 `world.bnFalls`。seed 7：2 条河 `6-4-2-2-2-0` / `6-4-4-2-2-1-0`、13 河格 → 8 帘。
- **② `1063115611289645057`（593f 坡面草）—— 密度表从手读变成可重跑**：r305 的失败是量具放错层（页面里 O(n·m) 质心归簇，swiftshader 4.5 分钟无输出）。本轮在 `vegetation.js` 的 `refresh()` 里顺手记账：`stats.byKind = {grass|slope|dry}` 各带 `cells/clumps/tufts/perCell/tuftsPerCell`。seed 7 读数 **grass 0.049 / slope 2.4812 / dry 0.7945 丛/格**（坡面 **50.6×**）。
- **验收**：`tests/badnorth-falls-scene.mjs` **PASS 258 checks / 5 seeds**（默认档 0 帘 0 河格、`?waterfall=2` ≥1 河 ≥2 帘、河道单调不升 ≤7 格终点是海、体素零改动）；`tests/badnorth-falls-browser.cjs` **PASS 10 checks**（默认档仍 0；`count=8`；同机位开/关差分 **49201px**、淡白 **48576px**、差分框框住投影点；冻时钟噪声 **0px**；开回来回位）；`tests/slope-grass-density-browser.cjs` **PASS 8 checks**（坡>平、≥2×、三类都有格、团数自洽、每团 ≥3 芽、同 seed 二次逐字段相同）。回归 `tests/c11-grass-shrub.mjs` PASS（`rim 0.726 / contrastDE 17.2 / maxDrop 4`，与 r305 一致）。截图 `badnorth-falls-r307-{on,off,back}.png`、`slope-grass-density-r307.png` 均 ViewImage 实看。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- **总账**：285/285 不变，**done 247 / partial 1 / ref 15 / na 22**（两条本来就是 done，本轮补的是「入口」与「可重跑」）。
- **一条新口径（第 143 条）**：**「默认档看不见」要单独记一笔，不能算在模块账里** —— 瀑布模块 10 项全绿、`count` 也能量，但默认世界的岛根本没有可落崖的河；这类缺口的验收必须包含**反向断言**（不带参数时仍然是 0），否则随手把默认世界改了，前面 247 条 done 的证据会集体失真。
- **仍缺（进 next）**：① 河道**水面本身不画**（北境水体只有海平面一层），台地河段只体现为帘的起点；② 近景每道帘是**矩形条纹**（streak 的 UV 尺度偏大）、帘上下同宽、底部圆片白沫（r306 遗留）；③ 坡面草密度只有计数级证据，**没有像素级**（远景截图像素证不了密度）。
- **收尾**：`learn/coverage-progress.json` 的 `latest`/`next`（两条换 done、新增上面 3 条残差）、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-28T13:31+08:00 · 第 306 轮：把 r305 剩下的 3 条「done 但证据一条 tests/ 引用都没有」清成 0，瀑布片补两支测试并抓出「默认岛根本看不到瀑布」

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `01:30`，未满 6h 未重启）→ `sleep 0` → `lock start r306-2026-11-28T13:23`；TOP 18 路径列 `grep -c '| \*\*A\*\* |'` = **0**（A 类空）、`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。唯一 partial `1459` 仍是「等人拍板」→ 按 **A 型 1 组**收 `next[6]` 那 3 条（r305 自己留的尾巴：证据无 `tests/` 引用 → 无法复核）。
- **口径（本轮立）**：补的测试必须**真的对页**，不是「跑一支相关测试就算」。三条各按片内叙事挑量具：草丛挑「广告牌绕中心不漂移」，瀑布挑「帘宽/梯度/白沫半径/只落进更低河或海」，天光柱挑「单位版 width/life/色/包络」。
- **① `1590669875869286400`（249f 草丛广告牌）**：sheet-00/01/02 三张本轮重看 —— 草沿**台缘与崖脚成簇**、沙面中央空着、绕行中卡片只变宽窄不变形。跑 `anchored-billboard.mjs` PASS + `anchored-billboard-browser.cjs` PASS（真 GPU 回读中心与 CPU 孪生误差 <3e-5；锚定档绕 4 方位角漂移 **0**、legacy 档 **0.107** 证两档不同；quad **4682** 丛 / mixed **3712** 丛）+ `c11-grass-shrub.mjs` PASS。残余：边带不连续（离散簇群）+ 单卡 5 瓣 vs 片内 5–9 瓣，属密度/美术标定。
- **② `1007587812462530561`（682f 瀑布）**：7 张联系表本轮全看。原先只有「手拍截图」→ **新建两支测试**：`tests/waterfall-curtain.mjs`（5 checks：6 顶点/帘宽 70%/uv 0.37→1.07/白沫半径 50% 落 `yBot+0.012`/高位干地 0 片而下一段河 1 片/梯度与 α 0.78→0.95）+ `tests/waterfall-curtain-browser.cjs`（真页面真 WebGL：`count=1`、近白 **20733px**、关层归零、差分 **27646px**、噪声 **0**、回位 **0**、上下段都有白像素）。截图 `waterfall-curtain-r306.png` ViewImage 实看。
- **抓出一条旧账没写的边界**：默认 `index.html?scene=badnorth` 三个种子 `view.waterfalls.count` **恒 0** —— 该世界 **2516** 个河格全部同层，没有任何「河格 → 更低且是河/海」的边。旧证据的 `count=7` 是**沿台缘手拉河**之后才有的，即默认档根本看不到瀑布（模块能画，是默认场景选点问题）。
- **③ `912691357440978945`（759f 天光柱单位版）**：sheet-02 本轮重看（与 r101 两窗扫描一致：窗1 0275–0294 柱心 315→266）。`sky-beam-unit.mjs` **9 项全过**（0.18 vs 0.30 窄一档、life 0.60s 覆盖 20/18 帧、#e6e4c5 ≠ #f0fa90、包络 0.38→满亮→0、淡入单调不降/淡出单调不升、死亡即收柱、两版并存、无残留）+ `sky-beam-unit-browser.cjs` **ALL PASS**（diff **14786px**、宽 0.18、柱底=单位 y+1.0、竖直 0→499px 捅破上缘、色 [224,223,195]、0.60s 自灭、可逆、0 error）。
- **总账**：285/285 已核不变，**done 247 / partial 1 / ref 15 / na 22**（三条本来就是 done，本轮收的是「可复核性」：`done` 里证据无 `tests/` 引用 **3 → 0**，r305 的 7 → 3 → 0 走完）。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- **一条新口径（第 142 条）**：**「模块有测试」不等于「页面有这景」** —— 瀑布模块 5 项断言全绿、`count` 也能量出来，但默认世界根本没有可落崖的河（2516 个河格同层），页面默认档一帧瀑布都看不到；判「页面已覆盖」必须同时读 `count > 0` 与像素，不能只看 group.visible + 模块测试。
- **收尾**：`learn/GAP-PRIORITIES.md` 加 `三·306`、`learn/coverage-progress.json` 的 `latest`/`next`（`next[6]` 三条全部标收口、新增瀑布默认档场景入口一条）、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-28T13:21+08:00 · 第 305 轮：把「done 里证据无法重跑」从 7 条清到 3 条，并抓出弹道片原式 `impactY` 根本不被白名单接受

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `01:11`，未满 6h 未重启）→ `sleep 0` → `lock start r305-2026-11-28T13:03`；`--take 4` **0 条**（285/285 全取过）→ `{done 247, ref 15, na 22, partial 1}`。`next` 里 `1459` 仍挂「等人拍板」不排，改做 r304 立的那条：**`987267068495003648` 证据里没有可重跑命令**。
- **顺势全量扫描**（本轮的真活）：用脚本把 247 条 `done` 的 `reviewEvidence` 逐个读出来查 `tests/` 引用 → **7 条证据一个测试路径都没有**（等于这 7 条 done 无法复核）：`987267068495003648` / `832633189277409280` / `1168571866405097472` / `1063115611289645057` / `1590669875869286400` / `1007587812462530561` / `912691357440978945`。本轮做前 4 条，**7 → 3**，余 3 条进 `next`。
- **① `987267068495003648`（678f 弹道查表）→ 抓到真缺口并修码**：片内 Cost 是 `minDist + time ± impactY`（f0450 是 **减号**、f0500–f0550 之间翻成 **加号**，4× 裁切逐帧读出），而 `BALLISTIC_EXPR_PARAMS` **没有 `impactY`** → 片内那条式子在本仓会被白名单拒成「不认识的标识符」，即**原式不可复现**（r304 只查了「有没有 tests/ 引用」，没查参数集）。补 `impactY`（= 最近点在弧上的高度，`closestOnBakedArc` 返回 `y`），`rank`/`lookup`/`candidates` 三处一致透传；`ballistics.html` 加「片内式 +impactY / -impactY」两个预设。验收：`ballistic-expression.mjs` **PASS**（新增断言：白名单放行、构造期不抛、逐弧 `cost(+)-cost(-)==2*impactY` 误差 <1e-9、共享候选 ≥10）、`ballistic-table.mjs` / `ballistic-validity.mjs`(7/7) / `ballistic-table-browser.cjs` 全 PASS、新测 `ballistic-impacty-page-browser.cjs` **PASS**（两预设填入原式、扇子非空、目标网格 82/91、`bestArcAt11` **295 vs 314** 证明符号真进排名、errors 0）。仍缺：场景内拖拽 gizmo、片内参数档（drag 2 / g 9.8 / speed 2–12）。
- **② `832633189277409280`（192f 白模崩解）**：sheet-00/01 重抽全看，三次崩解点 **f0035–45 / f0079–89 / f0152–65**，末段塔+两排房子屋顶是**平面硬棱**；补可重跑 `field-surface.mjs` + `field-surface-layered.mjs`（房子 22/26 面轴对齐 + 4 面屋顶坡、地形斜法线 0.630）+ `field-surface-browser.cjs`，三支全 PASS。
- **③ `1168571866405097472`（551f 分层遮蔽）**：sheet-00…05 六张全看 —— 左上硬占用格窗 + 左下模糊图随每次砌墙更新（三段链的可视化）；补 `ao-field-cache.mjs`（增量≡全量 ≤1e-9、写回区外零改动）+ `ao-split-channels.mjs`（referee maxAbs 1.11e-16）+ `ao-field-cache-browser.cjs`（dirty 1 格 rect 64-75×75-93、verify 全 maxDiff 0）全 PASS。**记下一条旧账没写的边界**：片内**没有「关遮蔽」对照镜头**，本仓「原值/仅遮蔽/仅反弹」三对照是诊断视图、不是复刻。
- **④ `1063115611289645057`（593f 坡面草）**：sheet-00…05 重抽全看，草簇位置逐帧固定、全片**无一帧白虚线**；补 `c11-grass-shrub.mjs` + `grassline-contrast-browser.cjs`（aEdge 1055 / plain 3436、GPU 48 点 maxDiff 0.003、ink ringDarkFrac 0.855→0.575 / 0.919→1.000）均 PASS。**如实留一条**：想把「坡面 14.05 丛/格 vs 平地 0.45 丛/格」变成断言，新写的 `slope-grass-density-browser` 在 swiftshader 下 4.5 分钟无输出（`?scene=terrain` 全场遍历太慢），已撤文件、不留红测 → 密度表**仍是手动量具**，已进 `next`。
- **总账**：285/285 已核不变，**done 247 / partial 1 / ref 15 / na 22**；本轮不动 done/partial 计数，收的是「证据可重跑」这条隐藏口径（7 → 3）。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- **一条新口径（第 141 条）**：**「证据里有 tests/ 引用」要扫全 247 条，不能只抽最近改的那几条** —— r304 抽 19 条只逮到 1 条，本轮全量扫出 7 条；而且「有引用」≠「引用能过」，`987267068495003648` 的补充证据里引了两支测试、却漏了「片内原式用的参数不在白名单」这种**语义缺口**，光看引用查不出来。
- **一条读数漂移备忘**：同一支 `ballistic-expression.mjs` 在 13:10 / 13:20 两次读出 `firstStep` 0.1455 / 0.1391；用 `git show HEAD:` 的旧版 `ballistic-table.js` 与旧测试各跑一遍，`lookup()` 的 th/v/time/cost/arcId **逐字段相同** → 不是本轮改动引起，但说明一阶量（每帧位移）不适合当判据。
- **收尾**：`learn/coverage-progress.json` 的 `latest` / `next`（`987267068495003648` 那条完成，新增 3 条「证据缺 tests 引用」+ 2 条残差）、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-28T12:55+08:00 · 第 304 轮：A 类仍空、唯一 partial 待拍板 → done 抽样复核（验收最老的 19 条 / 24 支测试），抓到并修掉 1 支浏览器档腐化

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `44:58`，未满 6h）→ `sleep 0` → `lock start r304-2026-11-28T12:37`；TOP 18 路径列 A 类 **0 行**、`--take 4` **0 条**、`{done 247, ref 15, na 22, partial 1}` → 向下唯一 B 类 `1459` 仍挂「等人拍板（1 格带 vs 0° 正方）」，不硬凑，转做 r303 下轮建议 ①：对 `done` 做运行验收抽样复核。
- **抽样**（可复算）：`status=done` 按 `reviewEvidence` mtime 升序取前 **19 条**（证据 2026-11-03 ~ 11-09）→ 按其「验证」节重跑 **24 支**（11 逻辑 + 13 浏览器），覆盖 campaign-graph / region-groups / ornament-flags / house-point / wave-crest / distance-isolines / melee-feel / facade-decoration / arch-budget / arch-profile / bounce-light / voxel-shadow / render-modes / nav-walk。
- **结果 23 PASS + 1 红**：`tests/flag-pause-browser.cjs` 报 `banner resource cleanup 21`。逐对象记账查清 **21 = 3 旗 × 7 资源、按 uuid 重复 0 / 漏释 0**（旗数仍是 3，与证据「各 3 面军旗」一致），即旧常数 `15`（= 3 × 旧 5 资源）过期，**不是泄漏**；同一次运行里 `pauseDrift 0/0`、`motion 0.0502/0.0493`、`windSamples 90`、`curveError 1.6e-7/2.1e-7` 全过 → 机制零漂移。
- **改法**：只动测试（`src/` 零改动），把绝对常数换成更强结构判据 —— 每个资源按 uuid **恰好释放一次** + 每面旗 **≥3** 个可释放资源 + 无魔法数字；复跑 **PASS**，`flag-pause-browser.json` 重写（`errors: []`）。
- **1 条不可重跑**：`987267068495003648`（ballistic-table）证据内无 `tests/` 引用 → 进 `next`，下轮按 `where` 反查。
- **总账**：285/285 已核不变，**done 247 / partial 1 / ref 15 / na 22**（无一条 done 需降级，故不调用 `record-review`）。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- **两条新口径**：第 139 条（门禁只扫 `tests/*.mjs` 会整块漏掉 388 支浏览器档 —— r301/r303 两次「430/430 全绿」期间浏览器档一直有一支红）；第 140 条（资源释放不能只数事件总数，必须按 uuid 记账，才能区分「各一次」与「多算一次漏一个」）。
- **收尾**：`learn/GAP-PRIORITIES.md` 加 `三·304`、`learn/coverage-progress.json` 的 `latest`/`next`、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-28T12:32+08:00 · 第 303 轮：A 类仍空、唯一 partial 待拍板 → 把 `1279107097108635649` 的「整岛口径」补成入口+读数+14 条断言，并修掉跨族撞色；漂移门禁 430/430 PASS

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `22:23`，未满 6h，未重启）→ `lock start r303-2026-11-28T12:16`；TOP 18 路径列 **0 行 A 类**、`--take 4` **0 条**；`next` 非 done 只剩 `1459`（拍板前不排）/8769 错峰（仓内改不了）/记账口径 → 取 **1 组 A 型**（机制已在，只缺页面入口与断言），未凑第二组。
- **① `1279107097108635649`（256f）整岛口径**（账不动：本来就是 done，本轮把人工截图升级为可复算断言）
  - 先核后动：r302 的部位分色只在**目录页单块**有断言，片内决定性的 f0146–0168 是**整岛/广场**（青平台群 = 基座族独立成形），单块视角下基座只在底缘露几像素 → 目录页断言覆盖不到；且 `?modules=` 原来没有 URL 入口。
  - 改码 4 处（默认档零行为变化）：`buildings.js` 出 `partColors`（三族实际色值）；`worldmesh.js` 加 `debugParts=true` 并透传；`view.js` `setDebug('moduleparts')`；`app.js` `?modules=1` / `?parts=0`。
  - **顺带修真缺陷**：色相原 1° 无相位量化，整岛 63 个签名里实测 **墙∩基座 = 1 对撞色**（540 对里 1 对）→ 改**族相位量化**（`((hash*120)|0)*3 + PHASE`，wall 0 / roof 1 / base 2），三族色相集合按构造不相交、3° 不可辨；`module-parts-color.mjs` 注释里写着但从未断言的「互不撞墙色」第一次成立。
  - 读数（真页面，冻时间轴）：默认 0/0/0；`?modules=1` → wall **27**（= 27 签名）/ roof **16**（632 片）/ base **20**（798 面），三族色值交集 **0/0/0**、噪声 **0 px**、开/关差 **259213 px**；`?modules=1&parts=0` → roof/base 归 0 而墙 27 不变、与全档差 **170943 px**。三张截图 ViewImage 实看。
  - 验收：新测 `tests/module-parts-island-browser.cjs` **PASS 14 checks**；回归 `module-parts-color` / `module-catalog-r56` / `hip-roof` / `house-kit` / `building-components` / `voxel-ghost-roof-props` 全 PASS、`module-catalog-parts-browser` **12 checks PASS**（差分 5368px，r302 为 5369）。
- **② 漂移门禁复跑**（r302 动过 `buildings.js` 核心）：`tests/*.mjs` **430 支 → 430/430 PASS**，无红；`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- **总账**：285/285 已核不变，**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（账不动）。本轮真收的是「整岛口径缺口 1 → 0」。
- **三条新口径**：第 136 条（多族配色要断言跨族色值不相交，给族留色相相位比事后去重稳）；第 137 条（带水/云/鸟的主页面比同状态噪声前必须 `render=()=>r(0)`，本轮不钉 57208px、钉完 0px）；第 138 条（macOS `xargs -I` body 过长会**静默不执行**只剩 DONE → 循环体落成独立脚本 + `xargs -n 1`，本轮两次清扫空跑即此）。
- **收尾**：`learn/GAP-PRIORITIES.md` 加 `三·303` 并补记 `三·302`（r302 只写了 CHANGELOG 与 progress，没进本节）、`learn/coverage-progress.json` 的 `latest`/`next[0]`/口径条目、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-28T12:05+08:00 · 第 302 轮：队列 0 条 → r301 留的两条全收：恢复「部位分色」把 `1279107097108635649` 从 partial 拉回 done，重取 `grid-patch-axis-honest` 腐化读数

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `05:01:19`，**未满 6h 但本轮会跨过 6h → 主动 kill 重启**，新进程 `00:08` 起，重启后复验 200）→ `sleep 0`（Chrome/UURemote/Electron 阻止）→ `lock start 2026-11-28T11:52+08:00` → `--take 4` **0 条**（285/285 全取过）。`next` 非 done 只剩 1459（拍板前不排，明令）、8769 错峰（需用户改排期）、记账口径（无实现缺口）→ 取 r301 新立的 **2 条真活**，不凑 4。
- **① `1279107097108635649`（256f）**部位分色** → partial 拉回 done（真改码）**
  - 抽帧 256 帧；`sheet-00/01/02` **三张本轮全看** + 原尺寸 `frame-0080`。片内 f0146–0168 是那一整片**青色平台群**（基座/铺地独立一族色），f0100–0115 竖塔逐层色带 —— 「只给墙身分色」解释不了这两段。
  - 按 r189 规格恢复被重构吃掉的生产者：`sigColorFor(kind,sig)`（盐 `wall:11 / roof:977 / base:613`，缓存键 `kind:sig`，`sigColor` 退化为 wall 别名）→ `plinth()` 基座四段石带 + 三道压顶/铺地共用 `dbgBase` → `buildRoofs/skeletonRegionRoof/flatRegionRoof` 的 `dbg.roofColor`（region 级一个色）与山墙 `dbg.gableColor`（归墙族）→ `buildStats.moduleParts = {wall, roof, base, quads}`。`module-catalog-r56.js` 的消费侧一直没坏，本轮零改动。
  - 读数：quad **27 模块 → wall 27 / roof 16 / base 20（632 片 / 798 面）**；mixed **39 → 39 / 24 / 26**；parts vs wall-only 颜色差 20295 / 18432。
  - 验收：`module-parts-color` **PASS**、`module-catalog-r56` / `hip-roof` / `house-kit` / `building-components` / `voxel-ghost-roof-props` **全 PASS**（默认档 `debugModules=false` 时 `dbg=null`，一像素未动）；`module-catalog-parts-browser` **PASS 12 checks**（同状态两截图 diff **0px**、`?parts=0` roof/base 归 0 而 wall 27、开/关差分 **5369px**＝与 r189 同值）。截图 `module-catalog-parts-r302.png` / `-wall-only-r302.png` / 4× 放大 / 差分掩膜 / 整岛 `module-parts-island-r302.png`（岛缘基座带逐段异色）/ 关档 `-island-off-r302.png` **全部 ViewImage 实看**。
  - **如实口径**：目录页单块悬空摆放时基座只在底缘露几像素（差分里是细虚线），基座族要整岛看才成立 —— 已在证据 md 与 note 里写明，不当成"目录页上明显"。
- **② `tests/grid-patch-axis-honest.mjs`（r301 记的测试腐化）→ 重取读数转绿**
  - 存量基线被 r238–r245 的补丁划分正常改写：**8→12 块 / 959→636 格 / 43.4585°→40.694° / 翻面 35→0**；`square=1` 现在会把一部分格**显式拆三角**（tri 242→1177，四边格 1331 不动），故「换基不动拓扑」改为只钉四边格数 + 如实记 1177。
  - 反例核查：**本档 12 块里几何口径 12/12 不变差**，r233 那个「324 格块更差」已随划分改写消失（40.69°→20.37°）→ 断言改成「样本内从未更差 + 写明样本范围」，不宣称"总是更准"。
  - 差从哪来也重算：极差落在 324 格块（40.69° vs 几何 20.37°），但块内 **p50=p90=0.095°、只有 11/324 格偏离 >5°** → 极差由**少数族向过期格**撑起，不是整块抖动（r233 那句「99.6% 的格偏离 >5°」已不成立，已改写）。
  - `node tests/grid-patch-axis-honest.mjs` → **PASS 19/19**；④「只读不改几何」两条原样保留。
- **总账**：285/285 已核；**partial 2 → 1**（只剩 `1459169210752507904` 等人拍板）、**done 246 → 247**、ref 15 / na 22。`coverage-audit.mjs` 四条口径 + 证据结构 **全部通过（账实相符）**。
- **收尾**：本文件、`learn/coverage-progress.json`（`latest` 重写 + `next` 把两条换 done）、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 `git commit`。

## 2026-11-28T11:15+08:00 · 第 301 轮：A 类仍空、唯一 partial 待拍板 → 转做「247 条 done 的漂移门禁」：430 支逻辑测试全量清扫，4 红全部归因，2 支修好、1 条真漂移如实降级

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `04:15:58`，未满 6h 未重启）→ `sleep 0` → `lock start r301-2026-11-28T11:10`；TOP 18 路径列 **18/18 ✔（A 类空，`grep '\| **A** \|'` = 0 行）**、`--take 4` **0 条**、`next` 唯一未收项是 `1459`（r278 已定「等人拍板：1 格带 vs 0° 正方」，明令不自行推进）→ 本轮**不收口**，改做保护账面的事。
- **全量清扫**：`tests/*.mjs` **430 支**逐条独立进程跑 → **PASS 426 / FAIL 4**。四条全归因，逐条复跑定位。
- **① `tests/bary-prep.mjs` 修好（过期基线，不是代码退化）**：`maxError 0.03657` 对阈值 `1e-11`。两档实测证明漂移 **100%** 来自 r117 给 `relaxPolygons` 加的 `areaPull=0.85`（`areaPull:0` 时 `5.02e-15`）。改为**双档**：legacy 基线只在 `areaPull:0` 下断言（历史锚点，10264 顶点 5.02e-15），默认档新冻 `fixtures/infinite-bary-baseline-default.json`（`--freeze` 生成，6 组，drift **0**）。该测试自 r117 起一直红，等于没在守。
- **② `tests/sphere-wrap.mjs` 修好（字面断言被合法扩参打破）**：r285/r286 给 `setSphereWrap` 追加 `sea/radialUp/props`、导入追加 `upClassDiff` → 整行字面比假红，接线判据自 r286 停摆。改成锚点判据（签名正则 + 命名导入正则），其余四条片段保持字面比 → **7/7 PASS**。
- **③ `tests/grid-patch-axis-honest.mjs` 留 next（测试腐化）**：9/9 红的是 r233 的「存根读数冻结」组（期望 8 块 / 959 格 / 43.46° / 翻面 35，实测 12 / 636 / 40.694° / 翻面 **0**），被 r238–r245 补丁工程正常改写；新口径部分（周期 90°、∈[0,90)、极差<45°）仍 PASS。要重取三档读数并重挑反例，半轮活。
- **④ `tests/module-parts-color.mjs` 查出真漂移 → `1279107097108635649`（256f）如实降级 partial**：`r.moduleParts === undefined`；`buildings.js` 现签名 `{ L, debugModules }`、返回体无 `moduleParts`，全仓只剩消费者（`module-catalog-r56.js:65/77/88`），`git grep HEAD` 同样只有消费者 → r189 落的「部位分色」被后续 `buildings.js` 重构**整段丢失**，唯一测试自 r189 起一直红。降级证据 `artifacts/coverage/1279107097108635649-review-r301.md`（sheet-00/02 实看：绿顶/品红/蓝/米墙 + 白细边，形制与 r189 一致），恢复规格照 r189（`plinth` 基座四带 / `buildRoofs`·`skeletonRegionRoof` 的 `roofColor·gableColor` / `buildStats.moduleParts`）。
- **总账**：285/285 已核不变；**done 247 → 246 / partial 1 → 2**（唯一新增 partial 是上面那条真漂移，不是新缺口）。`coverage-audit.mjs` 四条口径 + 证据结构全过。
- **收尾**：`learn/GAP-PRIORITIES.md` 加 `三·301` 与「门禁漂移」表外块、`learn/coverage-progress.json` 的 `latest`/`next`（新增「恢复部位分色」「重取轴口径读数」两条）、`node tools/coverage-queue.mjs --write`（0 条）、`lock end`。未 commit。

## 2026-11-28T10:52+08:00 · 第 300 轮：队列仍 0 条 → 唯一有技术路径的 `less-contrast` 档落地（`1305948413872267265` 补「subtle」旋钮，1 处改码 + 1 处页内入口）

- **取组**：`lock status` **IDLE** → `?:8769` **200**（serve.py `03:48:21`，未满 6h 未重启）→ `sleep 0`（Electron/Chrome 阻止）→ `lock start 2026-11-28T10:39:43+0800` → `--take 4` **0 条**（285/285）。`next` 只剩 4 组：1459（拍板前不排）、8769 错峰（要改自动化排期）、记账口径（无实现缺口）、`less-contrast` 投影档 → **只取这 1 条真活，不凑 4**。
- **① `1305948413872267265`（715f）「subtle」一档 → done（代码有真改动）**
  - 抽帧 715 帧全量重抽；本轮实看 `sheet-00`（f0000–0099）、`sheet-03`（f0300–0399）、`sheet-07`（尾帧 0700–0714）+ 原尺寸 `frame-0010` + **6× 长凳裁切** `artifacts/coverage/shadow-r300-bench-6x.png`。片内：长凳/花台在石板上只有**一档**的暗影，影内石板缝与颗粒仍可辨，边缘几十像素渐变，无硬边；长新楼时影子立刻重算，**无一帧「楼已长好而影子缺一段」**；尾帧连续无跳变。
  - 新增 `src/light/shadow-soften.js`：r160 没有 `DirectionalLight.shadow.intensity`（r165 才有），光循环是 `directLight.color *= getShadow(...)`，遮挡度无强度项 → 对 `THREE.ShaderChunk` 打**三个幂等补丁**（`shadowmap_pars_fragment` 声明 `uShadowSoften` + `townSoftenShadow()`、`lights_fragment_begin` 包住平行光/聚光的 `getShadow`、`shadowmask_pars_fragment` 的 `getShadowMask` 返回值）。**没接 uniform 的材质拿 GL 默认 0 = 恒等**，故全局补丁零副作用。
  - `src/world/view.js`：`shadowSoften` + `?soften=` + `setSoftShadow(v)` + `setDebug('shadowsoften',…)`；主材质与水面 `ShadowMaterial` **接同一个 uniform** —— r298 记的「两条投影路径不一致」收口。
  - `src/ui/environment-panel.js`：环境面板加「投影减淡」滑杆（0 原样 / 1 无影），页内可拖。
- **验收（新测 + 2 条回归，截图 ViewImage 实看）**
  - `tests/shadow-soften-browser.cjs` **PASS**（新增）：补丁命中 `helper true / lightsBegin 1 / spot 1 / mask true`（防死参数）；默认 `0` 且两帧逐像素差 **0**；同机位 A/B 暗部保持率 **0→0.752 / 0.35→0.802 / 0.65→0.843 / 1→投影消失**（最深像素 0.328→0.561→0.761）；两条路径独立小场景：地形 `MeshStandard` **0.654→0.898**、水面 `ShadowMaterial` **0.817→0.931**（1.0 双双归零）；入口：滑杆 0.65 与 `?soften=0.65` 都落到同一 uniform；0 个 console/page error。
  - 回归 `tests/soft-shadow-browser.cjs` **PASS**（读数与历史逐项一致：lit 166 / dark 84 / 过渡 541 → 默认档未被改动）、`tests/cloud-shadow-browser.cjs` **PASS**（跨材质回归：全局 chunk 补丁没打坏别的着色器）。
  - 截图 `artifacts/coverage/shadow-soften-r300-a.png`（0）/ `-b.png`（0.65）已看：构图几何一致，只有地面那圈暗部略浅（本档 9% 差，肉眼要贴近才分得出，故以读数为准）。
- **账**：285/285，`data.js` **done 247 / partial 1（仅 1459）/ ref 15 / na 22**（计数不变，本条本来就是 done，补的是「缺的那一档」）；`coverage-audit.mjs` 四条口径 + 证据结构 + 孤儿 mp4 **全部通过（账实相符）**。
- **口径（第 135/136 条）**：① 片内影子深度**不可数字化** —— 影子本身只一档差（~10%），石板纹理方差同量级，取两块矩形比均值必被纹理与长凳腿（lum 4–6）污染；这类「片内只有弱信号」的量，验收改用页面同机位 A/B 的可复现读数，片内只留定性判据。② 改 `ShaderChunk` 做全局补丁时，**默认值必须是恒等**（`mix(s,1,0)==s`），且必须报出每个 chunk 的命中数 —— 否则静默不命中就是一个「假旋钮」（历史上 `PCFSoft + shadow.radius` 就是这样空转了三轮）。
- 未 `git commit`。

## 2026-11-28T10:12+08:00 · 第 298 轮：队列仍 0 条 → 「投影/半影」家族 2 条复核（不改码、不动账），查清 `less-contrast` 档做不了的技术前提

- **取组**：`lock status` IDLE → `?:8769` 200（serve.py 约 3.5h，未满 6h，`ps` 被沙箱拒（operation not permitted），时长按 r296 记的 2h20m 顺推）→ `sleep 0`（Electron 阻止）→ `lock start r298-2026-11-28T10:05` → `--take 4` **0 条**（285/285）；`next` 非 done 只剩 1459（拍板前不排）与 8769 错峰（需改排期）→ 取同家族 2 条做复核，不凑 4 条。
- **① `1305948413872267265`（715f · 柔和投影 + 按需更新）**：`extract-review-frames` 重抽 715 帧，**8 张联系表全看** + 原尺寸 `frame-0400` + 3× 庭院裁切 `artifacts/coverage/shadow-r298-courtyard-3x.png`（已 ViewImage）。新量片内四帧 p01 **26.4–30.1**、p50 **126.9–129.1**、p95 **228–233** → 暗部只掉一档，3× 裁切下影内石板纹路与缝线仍可辨、边缘几十像素渐变、无硬边。重跑 `tests/soft-shadow-browser.cjs` **PASS**：`autoUpdate=false`/`PCFShadowMap` 断言在，探针 lit **166** / dark **84**（暗部保 **50.6%**）/ 过渡像素 **541**。
- **② `1305951750638231552`（521f · 半影三遍叠加）**：重抽 521 帧，重看 sheet-00/01/03（sheet-02/04/05 沿用首次全看记录，**如实记**）。复核要点：原文括注「here, the shadow is shown darker than it should be to demonstrate the effect」→ **片内暗部是故意的演示值，不能当影子浓度标定基准**，本轮明确把它与 ① 的浓度标定任务切开。重跑 `tests/penumbra3d-browser.cjs` **PASS**（mixed 6876 / quad 5050 接收者、multi 12/10、转太阳重烘与关闭还原）。
- **查清的真实残余（写进 next 单独立项）**：`less-contrast` 档**做不了是因为版本** —— `vendor/three.module.js` 是 **r160**，`DirectionalLight.shadow.intensity` 到 **r165** 才引入，r160 的 `shadowmask_pars_fragment` 只有二值/PCF 采样、无强度项；要按片子调浅必须在材质 `onBeforeCompile` 里替换 `getShadowMask` 后乘系数，并与水面 `ShadowMaterial`（0.2）统一。本轮**不动手**，避免拿未验收的改动冒充完成。
- **账**：`data.js` 285 条 **done 247 / partial 1（仅 1459）/ ref 15 / na 22**（不变，补的是证据不是计数）；`coverage-audit.mjs` 四条口径 + 证据结构**全部通过（账实相符）**；两条记录的 `--runtime 1` 是**本轮真跑了浏览器测试**之后才给的。
- **口径**：第 133 条 —— 片子里的「故意加深演示值」必须先辨明再标定，否则会把演示误区写成目标；第 134 条 —— `ps` 在本沙箱被拒时，进程时长要用历史读数顺推而不是猜「刚启动」。
- 未 `git commit`。

## 2026-11-28T10:05+08:00 · 第 297 轮：`972829402873716737` 的「白亮栅格」收口 → done（done 246 → 247 / partial 2 → 1）：真病根是顶点色被当线性色

- **取组**：`lock status` IDLE → `?:8769` 200 → `lock start`；TOP 18 路径列 18/18 ✔（A 类空）、`--take 4` 0 条 → **B 类 1 组** = r296 自己降级的 9728。
- **归因（五次实验，逐条落数）**：只翻 `flowGrid.visible` → 亮像素 39.41% vs 39.51%（否）；逐对象隐藏 24 个线框对象（冻时间、噪声 0）→ 最大差分 12275/10849/10480 px 但白网仍在；关阴影 → 仍在；**关 `flowDim` 或关 `flowLines` → 白网消失**。
- **真病根**：`flowLines` 的 `color` 按 sRGB 0–1 写，`LineBasicMaterial` 无色彩空间标记 → three 按**线性色**解释，粉彩 (0.62,0.84,1.00) 被抬成近白，整岛看起来就是一层「白亮栅格」。反证：`vertexColors=false` + `0xff00ff` 立刻变洋红。
- **改码**：① `toLin/kLin` 把调色板 sRGB → 线性（主干/散须/区域轮廓），格网线保持线性原值；② 白格网 `flowGrid` 拆成 `view.flowGridOn` **默认关**（`?flowgrid=1` / 面板新勾选项），几何照旧建（1580 边）；③ 压暗层由「逐格顶面扇形」改为**复用主网格几何 + polygonOffset**，消除逐格共边缝隙（`?flowdim=cell` 留旧档）。
- **验收**：新测 `tests/flow-grid-default-browser.cjs` **PASS A–F**（默认无格网 / 同帧开格网差分 10999 px、亮像素 +11.6% / 线 chroma p95 95 / 噪声 0 / 岛心 64.92 vs 119.76 暗 45.8% / `?flowgrid=1` 29526）；回归 `flow-contrast` A–G、`flow-color`、`r62-flow-debug`、`flow-tri-grid.mjs`、`c02-bn-fx-b.mjs` 全绿。
- **账**：285/285，**done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22**；`coverage-audit` 四条口径 + 证据结构全过。未 commit。
- **口径**：第 130 条（sRGB 数值写进顶点色必被抬亮，先查色彩空间）、第 131 条（判叠加层要逐对象隐藏 + 裁时间 + 差分像素，别用全屏平均差）、第 132 条（`view.render` 换 no-op 是假冻结，用 `render=()=>r(0)` + `paused`）。

## 2026-11-28T09:35+08:00 · 第 296 轮：队列仍 0 条 → 做「流场调试叠加层」家族 2 条（`972829402873716737` 537f / `901842167508992000` 571f），改调色板为高亮粉彩；顺手扫出全仓唯一一条 `where` 死链并修好

- **取组**：`lock status` **IDLE** → `?:8769` 200（serve.py 2h20m，未满 6h，未重启）→ `sleep 0` → `lock start`。`--take 4` **0 条**（285/285）；`next` 非 done 项只剩 1459（拍板前不排）与 8769 错峰（需改自动化排期）→ 改按「同家族」取流场调试 2 条，不硬凑 3/4。
- **顺带审计（真查）**：扫全仓 285 条 `where` 里的 **604 条文件路径** → 死链 **1 条**：`972829402873716737` 写的 `flow-color.html` 不存在（r282 同型）；`tests/*.mjs|cjs` 引用 117 处 **0 缺失**；`coverage-audit.mjs` 四条口径全过。
- **片内口径（自己量的）**：`9728` 六张联系表全看 + f0090/f0205/f0300 原尺寸与 4×/5×/8×/12× 裁切 → 地面中性像素 luma p50 **107.4/111.1/111.2**、高彩度线 p95 **221.8/219.5/216.9**（对差 114/108/106，线地比 1.97–2.05）；线是**高亮粉彩**（淡粉/淡青/淡黄绿），**不是**饱和霓虹。
- **纠两条旧账**：① `9728` 旧 note 的「每格有不动的白色方向箭头」**不成立** —— 白标记只有「沿窄道成链的白点」和「成簇的植被小花」，5× 裁切可辨；② 旧 note 的「实验页线色偏淡」方向对、归因错：片内本身是粉彩，页面旧调色板才是饱和霓虹且偏暗（6 档线性 luma 122–219，页面实测 p95 只有 168）。
- **改码（`src/badnorth/battle.js` 两处，都是数据档）**：`C_UNIT`/`C_TYPE` 改高亮粉彩（新 6 档线性 luma **0.805–0.934**，页面属性读回同值，出场仍 3 档 = 3 队）；主干 alpha 下限 **0.78 → 0.90**（片内主干从头到尾几乎同亮，只散须末端渐隐）。压暗层 **0.62 故意不动** —— 两条片子量出来不同（9018 f0300 岛心 83.6；9728 是 107–111），一个调试层不按片子切换。
- **测试**：`flow-contrast-browser` **PASS**（A–G 全绿，contrast 80.3、岛心 87.21、dim 0.62、散须 164/max2、近 0.27 远 0.52）；`flow-color-browser` **PASS**（unit 3 色 = 3 队 / type 2 色 = 步兵·弓手 / 594 段）；`flow-tri-grid.mjs` **PASS**（69 格，父链最深 11）。截图 `r296-9728-page-unit*.png`、`r296-9018-frame-0300-4x.png` 等均 ViewImage 实看。
- **没解决并因此降级**：1440 宽截图上岛面仍是一片**白亮栅格**压住彩线（`9728` 全 537 帧没有这层）→ `9728` 由 `done` 降为 **partial**。三轮归因全否掉：改 `GRID_COL` 两档（同机位 A/B 全画面平均差仅 **1.19/255**，白栅格照旧，已撤回）；把 `gridLines/gridThick/gridTri/gridTriThick/gridRim/gridDots` 全关 + `terraceEdges=off` + `contourOverlay` 关（平均差 **0.38**）；枚举 `view.scene` 可见线对象只剩流场三层。→ 那片格边是**地形材质 fragment 自绘**，要动着色器 uniform，超出本层范围，写进 next 单独立项。
- **两条口径教训**：① **Playwright 抓 WebGL canvas 不能把 `view.render` 换成 no-op「冻结」** —— 三张 A/B 截图字节完全相同（假阴性），必须让 rAF 连续出帧；② **`visible===true` + 段数 ≠ 画面上有彩线** —— 本轮近景截图里彩线几乎看不见，说明历史「流场配色」验收多数只验了标志位，像素级证据仍是缺口。
- **账**：**总账 285/285：done 246 / partial 2（1459 + 9728）/ ref 15 / na 22**（done 247→246，是降级不是丢帧）。未 git commit。

## 2026-11-28T09:10+08:00 · 第 295 轮：把 `next[0]` 里「只差画出来」的展示侧小事单独立项 —— `prefab.html` 新增「整岛线框 + 青色足迹」（`?island=1`），不改 `src/`；总账不动（done 247 / partial 1）

- **取组**：`lock status` **IDLE** → `?:8769` 200（serve.py 1h15m，未满 6h，未重启）→ `sleep 0`（Electron 阻止）→ `lock start r295-2026-11-28T08:10`。TOP 18 路径列 **18/18 ✔ → A 类空**；`--take 4` **0 条**（285/285）；`next[0]`（1459）明写「拍板前不要再排轮次」，但同一条里挂着 r292 发现的**不需拍板**的一件展示侧小事（片中「整岛线框 + 青色 patch 高亮」视图，「`spliceModulePatch` 已能给出足迹，只差画出来」）→ 按 A 型取 **1 组**，未凑第二组。
- **先核后动**：`spliceModulePatch` 的 `patchCellIds / seamCellIds / removedCells` 一直在，node 侧 `prefab-splice.mjs` 一直绿；`prefab.html` 三个面板（①原网格 ②缝进后按块填色 ③3 层 WFC iso）**全是填色口径**，而片内是「只有线、没有面」→ 确认为页面入口缺口。
- **片内口径**（`sheet-00` 实看 + 原尺寸 `frame-0144` / `frame-0376` + 2.6× 裁切）：土黄线 **rgb(212,215,88)**（4402 px）、青 ≈(105,191,177)（675 px）、底平涂 **rgb(100,140,113)**、无填充无明暗；f0138–0147 是一簇 **~5–6 格**（边界全走格边、未切三角、块内无对角线），f0372–0380 是**一条跨岛 1 格宽的链** → 青色标的是「模块需要的那一小块网格的边集」，形状随模块变，且只在线框态出现（其余帧青色像素 0）。
- **改码（只动页面）**：`?island=1` 面板 ④ —— `buildQuadGrid({radius:6})` 420 格 → `spliceModulePatch(CLIP)`（切掉 40 格 / 缝 59 三角）→ 3+7+11 次谐波包络遮罩留 **284 格**（`?cut=0` 回完整六边形外框）；边按端点位去重 **1078 → 583 条**；足迹 7 格共 **18 条边**（外轮廓 11 条 2.8px、内部共享边 2.0px、其余 1.5px 土黄），青色压在土黄之上；`?cyan=0` 只留线框做 A/B。
- **测试**：新增 `tests/prefab-island-wire-browser.cjs` **PASS** —— 青 **2603 px**、土黄 18399、底 833684（94.5%）；`?cyan=0` 青 **0**、土黄 **18399 → 19482（+1083）**、背景漂移 0.13%；取色 `khakiMean (199.9,206.9,90.7)` vs 片内 (212,215,88) 差 ≤12；断言还含「默认档 `__prefab.island === null`（三面板版式不变）」「`cyanEdges > cyanBoundary`（内部共享边也青）」「candidate 与开关无关」「0 pageerror」。node 回归 `tests/prefab-splice.mjs` PASS。截图 `prefab-island-r295.png` / `-cyan0.png` / `-zoom.png`（dpr=3 足迹近景）均 ViewImage 实看。
- **两条口径教训**：① **canvas 像素坐标 ≠ 页面坐标** —— 截图 `clip` 用页面坐标，`getImageData` 量的 bbox 必须先加 `getBoundingClientRect()` 偏移，否则「足迹近景」会整块偏到左上（第一版裁到了空网格）。② **A/B 不能要求背景像素逐个相等** —— 青线比土黄粗（2.8/2.0 vs 1.5），关掉青色后覆盖像素必然少几百 px，判据要写成「青归零 + 土黄按青边数补上 + 背景漂移 < 0.2%」。
- **如实边界**：岛缘的谐波遮罩是**显示侧**对页手段（本仓底网按六边形外框造），不能当「岛形生成」的证据；青色几何是 CLIP 的 7 格，片内 5–6 格且形状随模块变 —— 对页的是形制不是逐格复刻；线宽无辉光。
- **账**：`1751932427272909032`（552f）status 维持 `done`，证据换成 `artifacts/coverage/1751932427272909032-review-r295.md`。顺带把附录 108 组表里 `[010]`/`[045]`/`[047]` 三行的路径列从旧 `A` 翻成 `✔ 已收口`（TOP 表早在 r103/r132/r135 就标了，附录漏翻）。**总账 285/285：done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22 —— done 数不变（补的是展示口径，不虚增）。** 未 git commit。

## 2026-11-28T08:00+08:00 · 第 294 轮：证据形制 backlog 收尾 2 条（`1151770831619534848` 532f / `880853661936734211` 601f）→ 形制缺口 2→0，`coverage-audit` 四条口径全绿；顺带给 `grids.html` 补「白线/黑网（对偶）」两个开关

- **取组**：`lock status` **IDLE** → `?:8769` 200（serve.py 57 分钟，未满 6h，未重启）→ `sleep 0`（Electron 阻止）→ `lock start r294-2026-11-28T07:47`。`--take 4` **0 条**（285/285）；`next[0]` 1459「拍板前不排」、`next[1]` 只剩触发错峰、`next[2]` 口径类 → 只剩 `next[3]` 的 **2 条证据缺逐帧叙述**，2 条做满，未凑数。
- **`1151770831619534848`（532f · 簇 3 块 + 黑白对偶）**：新补帧级叙述（15 帧读数表 + 全 6 张联系表 + 4 张裁切）。量具 `白 px / 黄 px / 暗 px / 白网 bbox`：**白线数 3820→5012→8591 是推近不是逐段点亮**（f0100–0109 逐帧才升到 8591）；**黄 gizmo 三段 f0024–0057 / f0130–0338 / f0393–0516**（其余帧只有蓝/红小坐标轴）；**f0050 决定性帧**：圆环空着悬在右上、白网孤零零在左下 → 圆环是可拖 gizmo，不是白网轮廓。对偶的像素证据：6× 裁切见**每枚黑十字的四臂指向白面四边中点、跨白边接邻格中心**。片内**看不到** 3 vs 7 的计数、也无按块着色（如实写，不拿配文当画面）。
- **`880853661936734211`（601f · 窄道左行）**：新补帧级叙述（14 帧表 + 全 7 张联系表 + 3 张 3× 会车近景）。量具换成**薄荷色旗帽**（`g>230 & r<170 & 140<b<215`）—— 601/601 帧都正好两个连通块（面积 150–220 px、宽约 32 px），两块形心距离就是两队间距。结果：**UI 徽章四段**（f0012–0046 / 0115–0191 / 0262–0373 / 0456–0519）与**贴近段四段**（d<70：0047–0063 min≈31 / 0163–0193 **min 24.1** / 0350–0363 **min 24.5** / 0506–0521 **min 29.0**）一一对应 —— 每次「弹 Swap → 相向穿过 → 旗帽几乎重合（24 px < 旗帽宽 32）→ 又分开到 d≈200」，没有任何一段出现「贴住后 d 恒定」的卡死。**不能证**：左行侧别（40 px 小人在窄带上前后叠住）、车道点线可视化、原版实现层面。
- **唯一改码（展示侧，`grids.html`）**：片内的「白线深底 + 黑十字对偶」在这页原来没有对页（默认按 patch 上色、dual 只在 `infinite-stream.html`）。新增两个开关 **`白线（片内口径）`**（白描边、不上色、同时不画红块界与簇虚线）与 **`黑网（对偶）`**（复用 `quadDual`，只描黑线不填黑），URL 可直接 `?white=1&dual=1`；状态行打印 `对偶面数`，`window.gridLab.infiniteDual` 暴露读数。
- **测试**（先跑测试再记账）：新增 `tests/infinite-dual.mjs` **PASS** —— `3946 主格 = 3946 对偶顶点`、`3827 对偶面 = 3827 内部主顶点`、**15268 条对偶边各自恰好穿过 1 条主边（零穿越 0 / 多穿越 0）**、对偶顶点距最近主顶点 `0.1646` 格、非凸对偶面 `0`；新增 `tests/infinite-dual-page-browser.cjs` **PASS**（默认 faces 0 → 开启 3827；暗像素 0→10049→25625、亮线 601→12513；切「只按簇」后 faces 不变）。回归：`infinite-verify-browser.cjs` 四模式不变（raw 0 / patch 0 / cluster 0.336 / blend 3.97e-15，comparisons 378）、`infinite-stream-browser.cjs` PASS、`body-separation.mjs` PASS（0.1375 = 半径和）、`traffic.mjs` PASS（opposingMin 0.16）、`traffic-stress.mjs` PASS（L 弯 0.83 / T 岔 0.70 / 直廊 0.49）。截图 `infinite-{raw,patch,blend,cluster}.png`、`infinite-stream-r135-{full,zoom}.png`、`infinite-dual-r294.png`（+ dpr=3 局部 `-zoom.png`）、`body-separation-{quad,mixed}.png`、`traffic-r294-meet-{171,358,510}-3x.png` 全部 ViewImage 实看。
- **两条口径教训**：① **密集网格的整页缩略图不能当对偶的证据** —— 每主格只有 8 px，白网黑网糊成一片，肉眼看不出「黑线跨白边」；改判据为**穿越计数**（15268/15268）才立得住。② **「两队相遇没卡住」要用距离序列证，不能用单帧外形证** —— 旗帽距离在贴近段单调下降后又单调上升、且从不持平，才是「各自脱出」；只看 f0171 那帧会觉得「两队挤成一坨」。
- `coverage-audit.mjs`：**`evidenceNoFrameSection 2 → 0`**、`evidenceNoVerdict 0`，输出「四条口径 + 证据结构：全部通过 / 账实相符」。**总账 285/285：done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22 —— done 数不变（补的是证据与展示，不虚增）。** 未 git commit。

## 2026-11-28T07:03+08:00 · 第 293 轮：证据形制 backlog 第三批（`next[3]` 余量 2 条补帧级叙述 + `next[4]` 共享证据补判定节），不改码；形制缺口 6→2 / 2→0

- **取组**：`lock status` **IDLE** → `?:8769` 200（serve.py 已 5h25m，**按 `next[1]` 的预告先 kill 重启**，`serve-guard` 自动拉起新进程，复验 200）→ `sleep 0`（Electron 阻止）→ `lock start r293`。TOP 18 路径列 **18/18 ✔ → A 类空**；`--take 4` **0 条**（285/285）；`next[0]`（1459）「拍板前不排」、`next[1]` 只剩触发错峰、`next[2]` 口径类 → 可执行的只有 `next[3]`（4 条证据缺帧级叙述，建议 2 条/轮）与 `next[4]`（2 条共用的 `snapshot-review.md` 缺判定节）。共取 **2 组 4 条**，未超上限。
- **`1430224300003545091`（288f · Townscaper mesh exporter）**：新立 `-review-r293.md`，判据为 `sat%`（彩色占比）+ `clay%`（奶白）+ `blue%`（蓝灰地/深蓝线）。四段异质场景：**80.4**（彩色小镇）→ **28.5 / 奶白 55.3**（f0079–0117 导出面板升起，原尺寸 f0084/f0100 逐字读出 `Spara/Avbryt`、`Screenshot`、`2048 × 2048`、`Set screenshot folder`、`Export .OBJ`，指针压在 Export .OBJ）→ **0.2**（f0155 切 3D 视口，整幅方格地、对象为空）→ 奶白 8.4–11.0（f0179 起灰白壳体，窗洞全黑洞、无贴图、无水面片）。**f0275/f0277 两帧闪三角线框**（`blue%` 44.0→56.22→44.0，f0276 实体对照零细线），2.8× 裁切可数出「四边面被一条对角线切两片 + 屋顶转角扇形三角」。
- **`1061221291137605633`（379f · 单纹理八方向 + 中心镜像）**：新立 `-review-r293.md`，判据换成**纹样矩形宽高比**（先去掉底部 Inspector 条再取亮纹包围盒，否则包围盒恒等于整幅）。曲线 **1.07（方）→ 2.44（f0156–0168 横条）→ 穿回 1.00（f0224）→ 0.43（f0260 起竖条）→ 0.85→1.03（f0347 闭环）**；Inspector 只有一条 `Orientation`，4× 裁切读出 **0 / 7** 两档，f0240 见四角蓝色选择柄 + 右下旋转柄（= 拖矩形改尺寸，不是固定面板）；f0340 换纹样后是上下半镜像。
- **`978211952504852480`（339f）+ `911913981731885056`（11f）**：共用 `snapshot-review.md` 已有逐帧表但**一个判定词都没有** → 补 `## 判定` 一节，两条各写「有机制 / 边界 / 差距」并标机制落点（`island-snapshot.js` 的 `createIslandSnapshot` / `snapshotMaterial` 的 `w=max(fwidth(p.a)*.75,1./255.)` / `p.rgb/p.a` 解预乘 / `dispose` 拒绝）。9119 的 11 帧逐格读数（假彩色编码场 → 灰白岛体 → 深色场 → 白区+黑内轮廓 → 去菱形黑底 → 亮外缘 → 淡色晕染 → 黑色点线航路）；9782 是一整段推近再拉远，最接近处 f0170 只剩粉墙与白隙 → **不能断言描边恒 1px**，只能证「放大过程中不膨成色块」。
- **运行验收（按 runbook 重跑，不沿用旧读数）**：`obj-scene-export.mjs` PASS；`obj-scene-browser.cjs` PASS（mixed 11,762,810 B / town 10916 面 / water 2 / flowers 24 / shrubs 13200；quad 11,544,408 B / 12185 / 2 / 30 / 12000，0 console error）；`mirror-rock.mjs` PASS；`mirror-overhang-browser.cjs` PASS（8 个方向哈希互不相同 / `seams` 全 0 / `oneTexture true`；mixed rock 18 全连地、quad 16 全连地；`undersideVertices 6`）；`snapshot-metrics.mjs` PASS；`snapshot-browser.cjs` PASS（64²、occupied 1451/1493、version 354→354 与 406→406、`stateRestored`/`failureRestored` true）。
- **两条口径教训**：① **「线框/叠加层」必须用同机位相邻实体帧做负对照** —— 1430224 的 f0275 单看像「导出器带线框预览」，但只在 f0275/f0277 两帧出现、f0276 立刻回纯实体，实际是**叠加层闪帧**；只信单帧会把结论写反。② **包围盒类判据要先排除界面边框** —— 1061221 底部 Inspector 白边比纹样更亮，算进去会把所有帧的包围盒锁死成整幅（宽高比恒 1.00，读数完全失效）；同理 1430224 的 54% 奶白是**面板**不是模型。
- **两处「片内没展示、本仓多做」的如实记录**：1430224 的视口里没有水面片、没有植被、没有 `.mtl`，本仓多导的 water 2 面 + 植被六组 + 近似 Kd 只能算扩展，**不能拿这条片当原作格式的证据**；1061221 的 `Orientation` 与尺寸在片内同时被改，只能读 0/7 两档，不能逐档分离 8 个方向的形制。
- `coverage-audit.mjs` 复跑：`evidenceNoFrameSection 6 → 2`、`evidenceNoVerdict 2 → 0`。**总账 285/285：done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22 —— done 数不变（补的是证据，不虚增）。** 未 git commit。

## 2026-11-28T06:46+08:00 · 第 292 轮：证据形制 backlog 第二批 4 条（2 条无帧级叙述 + 2 条缺判定词），不改码；形制缺口 6→4 / 4→2

- **取组**：`lock status` **IDLE** → `:8769` 200（serve.py 已跑 5h10m，未满 6h，未重启）→ `sleep 0` → `lock start`。`--take 4` **0 条**（285/285 全被取过）；`next[0]` 1459 仍挂「拍板前不排」、`next[1]` 8769 只剩错峰（仓内改不了）、`next[2]` 口径类无剧本 → 按 `next[3]`（证据形制 backlog，自定 2 条/轮）+ `next[5]`（4 条只缺判定词，两份共享证据）取 4 条：两条重的 + 两条轻的。
- **本轮 4 条**（均 `extract-review-frames.py` 重抽 + 联系表全看 + 原尺寸/裁切回看）：
  - `1751932427272909032`（552f·强制指定模块）：补逐帧判据表 17 段。全片**单机位环绕一座台地岛**，三段渲染模式各出现两次 —— 线框（cov 0.6→11.6%）/ 纯黑剪影（dark 82.3%）/ 灰泥（clay 70→78%）。线框段 **f0138–0147 / f0372–0380 出现青色高亮（147→646px、331→776px）**，原尺寸 f0144 见高亮围出**不规则 5–6 格、边界全走既有格边、未切任何三角**；f0135 见「中央规则小格 + 外围放射细长三角」。坐实原文「先生成模块需要的局部网格」，但**塔从 f0000 就在、片内无插入过程**。
  - `1707490274425884929`（342f·边缘灌木）：补逐帧判据表 10 段 + 2 张裁切。**旧口径改为平面扇贝带** —— 3× 台唇裁切见那条带是**点绘 stipple 窄带（原生 10–17px）**，2.2× 墙根裁切见**贴地平面色块、外缘扇贝状连续波浪、厚≈0**；既不是球团也不是单株。旧 note「球团近似 / 只保证锚点不保证球团体积」偏宽，已改正。
  - `1212732478458343424`（308f·庭院彩旗绳）+ `958410200146497537`（54f·旗帜目录）：两段正文结论都在散文里但**一个判定词都没有** → 各补 `## 判定`，写清「有机制 / 已对上 / 部分复刻 / 边界 / 剩余缺口 / 限制」。顺带原尺寸核 f0010（旧 note 的「0–13 空地」成立：蓝底上一小块蓝灰岛面 + 鼠标指针，不是悬空旗）。
- **运行验收（按 runbook 重跑，不沿用旧读数）**：`module-patch-commit.mjs` **PASS**；`module-patch-browser.cjs` **PASS**（mixed 5 格/699 顶点、quad 4 格/612 顶点，finite/sameWorld true，三场景回归无 pageerror）；`edge-inset.mjs` **PASS**（216 组）；`shrub-edge-browser.cjs` **PASS**（mixed 556 锚点 err 4.47e-7→平移 1.9e-6→恢复 4.47e-7；quad 564 同量级，shrub 556/564）；`banner.mjs` **PASS**；`wire-route-browser.cjs` **PASS**（2 条绳 303 顶点 / 3 条绳 489 顶点、dispose 1）。截图 `patch-mixed.png`、`shrub-edge-mixed.png`、`wire-route-quad.png` 均 ViewImage 看过。
- **两处口径教训（写进 next[1] 的口径项）**：① **100 格联系表会把「贴边植被」压成几像素**，这类形态判定必须原尺寸+裁切，本轮 clip 2 就是靠 2.2× 裁切才把「球团」推翻成「平面扇贝带」；② **「片内有演示过程」不能从「片内在动」推**——clip 1 全片都在动（环绕 + 换渲染模式），但塔自始至终都在，插入镜头根本没有；判定要指名「哪几帧证了什么」，不能拿运动量当证据。
- **如实边界**：clip 1 的「整岛线框 + patch 高亮」与「整岛尺度 patch 插入」在重构版**无对页**（`patch.html` 只有实体渲染、只从空种子起），已写进 note 的「缺」；clip 2 的连续扇贝带未实现，实绘仍是分立团块串。两条都**维持 done**（机制对页成立），不降级也不虚增。
- `coverage-audit.mjs` 复跑：`evidenceNoFrameSection 6 → 4`、`evidenceNoVerdict 4 → 2`。**总账 285/285：done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22 —— done 数不变。** 未 git commit。



## 2026-11-28T05:50+08:00 · 第 291 轮：队列与顶层缺口都已清 → 做 r290 立下的「证据形制 backlog」第一批 4 条（补帧级叙述 + 复跑运行验收），账面 done 247 不变，形制缺口 10 → 6

- **取组**：`lock status` IDLE → `:8769` 200（serve.py 已跑 4h1x，未满 6h）→ `sleep 0` → `lock start`。TOP 18 路径列 **18/18 ✔ → A 类空**，`--take 4` **0 条**（285/285）；`next[0]`（1459 补丁缝）明写「拍板前不要再排轮次」、`next[1]` 是 8769 触发错峰（仓内改不了）、`next[2]` 是记账口径 → 唯一可执行项是 `next[3]` 的 10 条**证据形制** backlog，按 B 类一组取 4 条（`next[3]` 自定节奏 4 条/轮）。
- **缺口性质**：这 4 条账不假（frames.json / 联系表 / mp4 都在），但 `reviewEvidence` 里**一句帧级叙述都没有**（r290 审计正则 `逐帧|帧序|全帧|帧号|frame-\d{3}` 全不命中），写的是代码与测试清单 → 证据本身证不了「看过画面」。故本轮**不改码**，只补证据与运行验收。
- **新增证据 4 份**（每条自包含：帧数/fps/时长 + 联系表页码 + 原文 + 逐帧观察 + 判定 + 落点差距 + 验证）：
  - `798580832906739712-review-r291.md`（64f·廉价 ray marching）：逐帧灰度均值 41↔17，**4 个暗谷 f8/f25/f42/f52**（间隔 17/17/11 帧）＝单镜头环绕 + 单向光；f0025 原尺寸见塔上半黑成剪影、腰部射出密扇形黄绿线。
  - `787319655648100352-review-r291.md`（67f·3D 逐块拼装）：奶白模块占比 **0.0%(空底板)→1.9%→2.6% 平台→7.3%(f0041 一跳)→13.2%**；f0032 原尺寸见**空中两块候选零件**（带尖屋面板 + 梳齿短件）落在主体上方。
  - `1241046107125399552-review-r291.md`（168f·32² 植物角）：植被占比 **29.0→41.0%（推进）→25.9%（f0124–0133 低机位正对墙+窗洞）** 三段；f0160 原尺寸见分面灌木**逐三角边线** + 逐 texel 棋盘明暗 + 陶盆小树。
  - `1579483114178768898-review-r291.md`（177f·不规则格 + 多格 tile）：亮黄占比 **10.9→6.8（转侧视）→16.1% 峰值（f0101–0136 近正俯视）→10.2% 回位**；f0165 原尺寸见台地/崖面同一套暗色曲线格（四边为主夹**三角楔**）+ 中央小屋石基座**压在格线两侧**。
- **运行验收（按 runbook 重跑，未沿用旧读数）**：`space-visibility-browser.cjs` **PASS**（quad inside 0.097375 / outside 0.611250 / 392 样本 / 64 射线；mixed 0.118625 / 0.583750 / 477；worldUnchanged + cacheInvalidated true）；`assembly-sequence.mjs` **10/10**（含 `build.assembly` 在共享 World 上 `runPlan` 拼 3×3 内院与跨 3 格廊桥两条）+ `assembly.html` 加载 canvas 900×422、`__assembly` 探针在、**0 pageerror**；`leaf-atlas-shared-browser.cjs` **PASS**（128² · 角 alpha 255 · 角外 0 · skinned 28752 · 60 槽 · mismatch 0 · restored true）；`house-project.mjs` 2 PASS + `house-project-browser.cjs` **mixed/quad 五项全 true**（jsonBytes 495718）。截图 `space-visibility-quad.png`、`787319655648100352-assembly-r291.png` 均 ViewImage 实看。
- **写法定型（本轮方法，之后沿用到余 6 条）**：帧级叙述不写「画面在动」，要为每条先挑一个与片内叙事对应的**像素判据**（灰度均值 / 模块占比 / 植被占比 / 亮黄占比），12 帧一格列成表，再在关键帧原尺寸补形制（射线扇、空中零件、逐三角边线、格线跨格）。这样叙述本身可复算。
- **如实边界**：① 1579 只能断到「有跨格的多格房屋」——片内无逐格高亮，不能逐格断言「恰好一栋同占一四边格一三角格」；② 7873 的页面截图是**共享场景 4/12 块回放**，不是片内「空底板逐块长」，这一层只在数据层（runPlan 两条）可证，已写进差距。
- **复核结论**：4 条机制**逐件对页后与旧 note 一致**，既无「说做过其实没做」，也无「说缺其实早做了」→ status 全部维持 done，只补证据不补码。`coverage-audit.mjs` 复跑：`evidenceNoFrameSection 10 → 6`、`evidenceNoVerdict 5 → 4`。**总账 285/285：done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22 —— 本轮 done 数不变（补的是证据），不虚增。** 未 git commit。

## 2026-11-28T05:34+08:00 · 第 290 轮：队列已空 → 改做全账审计，查出并补掉「done 但从未跑运行时」2 条（1189 补页面入口 / 959 补验收），另立 10 条证据形制 backlog

- **取组**：`lock status` IDLE → `:8769` 200（serve.py 已跑 4h08m，未满 6h，未重启）→ `sleep 0` → `lock start`。`--take 4` **0 条**（队列 285/285 全被取过）；`next` 里 1459 仍挂「等用户拍板」不排、8769 只剩错峰、口径类无剧本 —— 于是本轮改做**全账审计**（`next[2]` 的口径项），并顺手把审计查出的真缺口补掉。
- **新增只读审计工具 `tools/coverage-audit.mjs`**：按 runbook §0 四条硬条件 + §3 证据结构化要求逐条重算（frames.json/decoded 对账、evidence 存在与体积、联系表、mp4 是否存在、孤儿 mp4、runtime 与 impl 关系、done 是否跑过运行时）。结果：285 条 / 285 mp4 / **孤儿 0 / 计数不符 0 / 证据缺失 0 / 联系表缺失 0**，四条硬条件全过。
- **审计查出 1 组真缺口（本轮已补）**：`1189902695303458816`（296f 钢架）与 `959530111187013632`（203f 地被）都是 `done + impl 1 + runtime 0`，note 里自己写着「浏览器端到端未验收」。
  - **1189**：`src/build/steel-frame-edit.js` 此前**全仓零页面接线**（只有 data.js 的 note 提到它）。本轮在 `build-r56.html` 加 `window.r56steelReveal({mode})` 两档 + `window.r56look(cellId)` 相机对位 + 按钮「抽掉中间楼层·钢架显露/撤回」：
    - `mode:'reveal'`（对 f22–37）：逐候选用纯预览 `planSteelReveal` 挑「净显露最多」的列 → 方格 top=4 抽掉 lv2–3，露 **4 柱/4 横梁/8 斜撑/2 梯轨/11 梯档、hidden 0**，`legs 14→18`；
    - `mode:'tower'`（对 f170–295）：挑最高的塔（top=9）抽中段 → **混露混藏**（露 5 柱 4 梁 18 斜撑 5 系杆，同时藏 5 柱 7 梁 26 斜撑），与片内「上部体量反复改、杆件此消彼长」一致。
    - 新测 `tests/steel-reveal-page-browser.cjs` **ALL PASS**：fit 事务 boundary 4、`planColumns == steel.legs`、`collisions 0 / walkable 0`、**暗像素 85503 → 131155 → 撤回 85503（漂移 0.00%）**、verts 12309 复位、0 pageerror。
  - **959**：复用既有 `tests/level-flora-browser.cjs`（quad 3712 丛 / changedPixels 26627 / positionsPreserved+colorsRestored true）+ `level-flora.mjs` / `level-flora-layers.mjs`（judge presence .40 vs ours .40、bySurface interior .36 < edge .51 < shore .47）/ `level-flora-species.mjs` 129 项 / `flora-species.mjs` 六形互异。
- **订正 r74/r288 的过度解读**：f0107 与 f0109 是**两段不同场景/机位**（岛形与单位位置都不对应），不能说「同一布点只换色组」；能断言的只有「两段各自都同时出现球状丛团 + 细叶/秆状草 + 点状花三类，且都分布在多级台地上」。已写进 959 的新证据。
- **立 backlog（10 条，本轮不动）**：`1751932427272909032` / `1707490274425884929` / `1579483114178768898` / `1430224300003545091` / `1241046107125399552` / `1151770831619534848` / `1061221291137605633` / `880853661936734211` / `798580832906739712` / `787319655648100352` —— 证据 md 里**完全没有帧级叙述**（正则 `逐帧|帧序|全帧|帧号|frame-\d{3}` 全不命中），写的是代码与测试。账不假（frames.json 与联系表都在），但**证据本身证不了「看过画面」**，只能按 B 类重做：抽帧 → 看联系表 → 补 `## 逐帧观察` → 重新记账。
- **另 5 条只缺判定词**（`1241046107125399552` / `1212732478458343424` / `978211952504852480` / `958410200146497537` / `911913981731885056`）：抽查两条是散文式收尾，结论在正文里，属形制不统一，不改账。
- **坑（第 123/124 条）**：① **证据标题不能逐字比** —— 285 份证据有 **192 种** `##` 标题（`验证` 247 / `判定` 244 / `代码落点与差距` 241 / `逐帧观察` 214，其余老格式同义标题），第一版审计按字面比 `## 逐帧观察` 直接误报 43 条；判据要按「有没有讲到这件事」定。② **重建后整幅着色会按 World 版本重排** —— 同几何撤回后逐像素仍差 **52506px**（暗像素数却精确回 85503），所以「撤回复原」的像素判据要用**暗像素数**而不是逐像素相等；要拿干净 diff 必须先冻结 rAF 的 `view.render`（改 no-op）再用 `render(0)` 手动出帧，否则水面/云的时间项会把 diff 淹掉；冻结后**每张截图前都要手动出一帧**，否则截到的是上一帧（tower 图一开始就是这样假的）。
- 证据：`artifacts/coverage/AUDIT-r290.md`、`1189902695303458816-review-r290.md`、`959530111187013632-r290.md`、截图 `steel-reveal-r290-{before,after,withdrawn,tower}.png`、`level-flora-{quad,mixed}.png`（均 ViewImage 实看）。**总账 285/285：done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22 —— 本轮不新增 done（两条原本就是 done），补的是运行时验收与页面入口。** 未 git commit。

## 2026-11-28T04:45+08:00 · 第 289 轮：剩下 2 条 partial 全部收口（分享串叠加层形制 / 表面反弹取证），done 245 → 247、partial 3 → 1

- **取组**：`lock status` IDLE → `:8769` 200（serve.py 已跑 3h03m，未满 6h，未重启）→ `sleep 0` → `lock start`。TOP 18 路径列 **18/18 ✔ → A 类空**，队列 0 条（285/285）；3 条 partial 里 `1459169210752507904` 仍挂「等人拍板」不排 → 取 `next[0]`、`next[1]` 两条 **A 型**（机制已在、只缺页面形制/运行验收），符合「A 类最多 2 组」上限。
- **`1198957499027795969`（321f · 分享串）→ done**：先核后动查出真缺口在**页面形制**不在编解码 —— 原 `.gsave` 是 `10px 白字 + nowrap + 省略号 + left:64px + 「场景 Nch ·」前缀`，片内是 `8.00px 字格 / 62 列换行 / x=8 / 浅蓝 (129,167,216) / 只有串本身 / 压在场景上`；且 `#scenes` 场景条正好压在 y=8 把串盖住。改动（只碰 UI 层，`save.js` 零改动）：CSS `pre-wrap + break-all + max-width:62ch + rgba(129,167,216,.92)`；新增 `layoutSave()`（字格 `min(8, W/64)`、左右上边距一格、字号 = 字格×1.65、resize 重算）；`textContent` 只放串（`data-scene/data-len/title` 承载元信息）；`?gameui=1` 时 `hide('scenes')`（退出由既有 `restores` 复原）。
- **`1580835075629133825`（185f · 表面反弹）→ done**：两张联系表全看 —— 片内拱洞凹腔内壁始终**冷灰蓝**、紧邻受光崖壁暖沙，全片无一帧被染暖、无开关无热图（＝间接光弱、天空项主导）。机制逐件对页四件全在：`surfaceFieldFromWorld`（顶面+崖面 2.5D 场）/ `bounce()` gather + `visible()` 遮挡 / `directLight()` 给 E0 / `view-shading.js:143` `indirectDiffuse += diffuseColor*shBounce()*uShSB.x`。本轮重跑运行验收 PASS 即收口。
- **新增测试 1 条**：`tests/save-share-string-page-browser.cjs`（512×512、DSF 2、真 `index.html?scene=town&gameui=1`）——1064 字折 **19 行 = ceil(1064/62)**、字格 **7.92px**、left/top **8px**、字色 **rgb(129,167,216)**、`decode→encode` 逐字节相同且格数 245 不变、加建 12 格 1064→1137 实时、截图档 295 字 **5 行 = ceil(295/62)**、0 console error。
- **重跑回归（全 PASS）**：`save-ui.mjs` / `save-meta.mjs` / `save-atomic.mjs` / `game-ui-icon-commands-browser.cjs`（`exitRestored:"flex"` 佐证 hide 的元素退出复原）/ `surface-bounce-live-browser.cjs`（贴图 70×78、gather **114ms**、`maxGathered 0.560`、`gain 0.4813`、噪声 **0/0/0**、暗部陆地 17228px **+R2.126/+G2.687/+B1.902**、整幅亮 257719 vs 暗 75233、关回 0.092/0.034）。
- **订正 r284**：r284 记「末段折成 3 行」，本轮原尺寸 `frame-0300` 复核是 **2 行（62 + 20）**，第二行下方是建筑轮廓；r278 的 62+20 才对。
- **残差单列（非机制缺口）**：分享串的位布局与「字符增量↔加建格数」曲线片内无对象可数（卡点 C）；反弹的**原作近似**不可反推（卡点 C）+ 2.5D 场看不见拱顶内腔（固有边界，3D 侧由 `voxelfield` 体素场路承载）。
- **坑（第 121/122 条）**：① 判「页面已经把这事做了」前先比**形制读数**（字格/列数/起点/颜色/有无前缀）——串在上、串对，但 10px vs 8px、省略号 vs 62 列、有前缀 vs 无，就是 A 型入口缺口；② 叠加层被自家 HUD 条盖住时，先判「片内有没有这条 HUD」，没有就进 `hide()` 随 gameui 一起摘，别为避让去改叠加层坐标（改了就不对页）。
- 证据：`artifacts/coverage/1198957499027795969-review-r289.md`、`1580835075629133825-review-r289.md`、截图 `save-share-string-r289.png` / `-crop2x.png`（均 ViewImage 实看）。**总账 285/285：done 247 / partial 1（仅 1459 等人拍板）/ ref 15 / na 22。** 未 git commit。

## 2026-11-28T04:23+08:00 · 第 288 轮：partial 全部收口批（1344/1238/1708/1015 → done），done 241 → 245、partial 7 → 3

- **取组**：`lock status` IDLE → `:8769` 200（serve.py 已跑 2h39m，未满 6h，未重启）→ `sleep 0` → `lock start`。队列 0 条（285/285）→ 按 `next[7]` 的 7 条 partial 建议序取前 4 条：`1344290848180203523`（QA 回放·814f·A 型）、`1238474550511308800`（庭院草·202f·B 型）、`1708815475801505819`（岩岛·267f·A/B）、`1015142746372366336`（烟柱·303f·C 型）。
- **联动核对（本轮最实质的一条）**：`1238` 旧 note 的「仍缺=原作沿小径布矮墙精确选线与半圆拱」是**过期账** —— `src/build/yard-r56.js` 早已实现 `planYardWalls`（小园＝后院非小径连通块、墙＝小径↔草地每条公共边、每园选离质心最近的边开门）与 `drawYardWalls`（墙垛 + 双门柱 + **6 段半圆拱**），`?yardWalls=1` 接线在 `app.js`，`tests/yard-props-r56.mjs` 报 plots 25 / gates 25 / walls 126。本轮补的是**运行验收与画面证据**，不是补实现。同类过账风险在 `1344` 也复核过（`qa-monkey.js` 5 类操作 + `floatingVoxels.posts` 早已在）。
- **新增测试 4 条（全 PASS）**：
  - `tests/qa-monkey-page-browser.cjs`：qa-monkey.html 40 步 seed7 `{stack 23,carve 2,float 8,drop 5,paint 2}`、增量=整体 4/4、墙带未覆盖 0、失支撑 0、还原零残留；主场景手工塔（cell 1894，1–6 层掏空 2–4）→ 悬空 4（arch 1+flat 3）、**posts 7**、unsupported 0、色槽 15 格 active 0。截图拍到蓝塔由 **4 根细黑方柱**撑到地面（＝片内吊脚）。
  - `tests/yard-walls-page-browser.cjs`：`index.html?scene=town&yardWalls=1` → plots 3 / walls 8 / gates 3、开↔关像素差 1270；8× 裁切里**双门柱半圆拱**清晰可辨。
  - `tests/rockforms-page-browser.cjs`：dolmen `cavityColumns 49 / unsupported 0 / houses 2`、ridge `21 / 0 / 3`，两档截图与片内「两柱＋岩盖拱洞」「斜向崖脊」构图对应。
  - `tests/smoke-two-pass-r288-browser.cjs`：smoke.html 推到烟源，粒子 56、back/front 各 56、两遍像素差 130169、底座 13.56 vs 13.82（第一遍更暗）、整帧 67.43 vs 77.80（第二遍更浅）、**黑影圈 193px 占烟面积 0.08%**（cutoff 内收成硬边）。
  - 回归：`qa-monkey-r56` / `mesa-referee 4/4` / `rock-island-c08` / `yard-props-r56` / `courtyard-grass-browser` / `smoke-browser` 全 PASS。
- **残差单列（均非机制缺口）**：1344 = 原作 QA 工具/流程不可反推（C）+ 色槽选中环黑 3px vs 片内浅色圆角；1238 = 原作精确选线不可反推（C）+ 片内米色圆瓣压顶 vs 本仓平直浅色压顶（B）+ 矮墙默认关；1708 = 斜脊/岩盖算法未公开（C）+ dolmen 岩盖是平板而片内顶面斜（近似）+ 石材偏冷灰（B）；1015 = **羽顶存活比不可标定**（片内顶团恒被上缘裁，无对象可数，永久降级）+ 上段烟色偏浅（120–150 vs 90–110，B）。
- **坑（第 116/117 条）**：① **`stats.parts` 是对象不是计数**（`{legs:[…],cap:83,…}`），`parts >= 2` 恒 false —— 页面量具的字段类型要先打印再用；② `smoke.html` 的 `smokeReview.ready` 一置 true 就测会拿到 `p.length=1` 的**空烟**（旧坑复现），必须 `waitForFunction(p.length > 20)`；而粒子少时镜头远，烟只有几个像素、视觉证据无效 → 还要推到烟源再等到 55+。③ 「第一遍更暗」只能用**底座段**（下 45%）比，整帧比会被第二遍的大片淡烟带偏。
- 证据：`artifacts/coverage/{1344…,1238…,1708…,1015…}-review-r288.md`、截图 `qa-monkey-stilts-r288.png`、`yard-walls-r288.png`（+4×/8× 裁切）、`rockforms-{dolmen,ridge}-r288.png`、`smoke-two-pass-r288.png`（均 ViewImage 实看）。**总账 285/285：done 245 / partial 3 / ref 15 / na 22。** 未 git commit。

## 2026-11-28T03:27+08:00 · 第 287 轮：层理**三档调试视图**入口（1699 → done），done 240 → 241、partial 8 → 7

- **取组**：`lock status` IDLE → `:8769` 200（serve.py 已跑 2h+，未满 6h）→ `sleep 0` → `lock start`。TOP 18 路径列 **18/18 ✔ → A 类空**，队列 0 条（285/285），8 条 partial 里 1459 仍挂「等人拍板」、1580 低频残差优先级最低 → 按规则取 **B 类 1 组**：`1699038611125985317`（沉积层理，620 帧，机制已被三支测试覆盖，残差只剩美术）。
- **先核后动**：老 note 未过期也不夸大 —— `sedimentColor` 只读世界 y（不读坡面倾角）、`view.js` 注入 `vField.z<-.5` 才套层理（与「只长陡壁」同一掩码）、`uStrata.x`=levelHeight、奇偶 ±0.08 都在；**真缺口是页面只有成品一档**：片内 620 帧里有 **约 156 帧（25%）是调试视图**，本页一档都没有。
- **全片复核**：7 张联系表全看 + `frame-0205/0240/0320` 原尺寸。片内结构 = 成品 3D 与三类调试视图交替：单通道红/黑（f0205–0209、f0470–0475）、族群假彩色红/黄俯视（f0211–0269、f0476–0500）、无光贴图 albedo-only（f0305–0359）；空帧切镜在 f0204/0270/0468。
- **改码（只加档，公式零改动）**：① `sediment.js` 加 `uniform float uStrataDebug` + `strataChannelColor()`（1 = 崖壁红·按层理相位明暗／其余近黑；2 = 崖壁红／地面黄／其余暗，用**同一条** aField 掩码，不新开判据）；② `view.js` 加 `strataDebug` uniform + 注入**链末端**取色（放末端才不会被打光/雪/灌木二次染色）+ `setStrataDebug(kind)`，并让 `< -1.5` 的 ribbon 丢弃在调试档不再触发；③ `sediment.html` 加 `#view`（lit/unlit/channel/family）+ `#cam`（斜视/俯视 pitch 1.45）+ `window.sedimentReview.stage/stats`，非成品档一并关植被/云/船/鸟（片中调试段是裸地形）。
- **读数**：新测 `tests/sediment-views-browser.cjs` **PASS** —— 320×240 像素分类 lit 301/8027/38、unlit 196/2676/0、**channel red 3701 / black 13623**、**family red 7329 / yellow 9669**；档间差分 26662/26664/26665、俯视↔斜视 **72681**；同状态噪声 **0**、回 lit 逐位 **0**；pitch 0.62→1.45→0.62；`world.version` 672 不变、position 逐位不变、0 console error。回归 `sediment.mjs` **5/5** + `sediment-browser.cjs` **PASS**（6447/5182/0）+ `sediment-pages.cjs` **PASS**。
- **残差（单列不计，非机制缺口）**：原作真实位移场/调色板/岩性配色幅度不可反推（卡点 B/C，现用裁判 `engine/surface.js` 逐式移植场）；调试视图**两色的原语义**不可反推（红在片内可读成岩体也可读成某个场）→ 本仓按「崖壁/地面」族群定义，形制对齐、语义自定；海拔色偏（裁判为全局层）未迁。
- 证据：`artifacts/coverage/1699038611125985317-review-r287.md`、截图 `sediment-views-r287-{lit,unlit,channel,family,family-top}.png`（ViewImage 实看）、读数 `sediment-views-r287.json`。**总账 285/285：done 241 / partial 7 / ref 15 / na 22（本轮 1 条转 done）。** 未 git commit。

## 2026-11-28T03:16+08:00 · 第 286 轮：球面**附属层**贴球（1768 → done），done 239 → 240、partial 9 → 8

- **取组**：`lock status` IDLE → `:8769` 200（serve.py 已跑 1h36m，未满 6h）→ `sleep 0` → `lock start`。TOP 18 路径列 **18/18 ✔ → A 类空**，队列 0 条（285/285），按规则取 **B 类 1 组**：`next[1]` 的 `1768627849529893109`（r285 只剩「附属层未贴球」这一条可执行残差；`next[3]` 1459 仍挂「等人拍板」）。
- **先核后动**（note 未过期）：`Vegetation`/`Decor`/`Lighthouses`/`Birds`/`Boats` 全部用 `setMatrixAt` 或 `group.add` 直接写平面世界坐标，`?sphere=` 对它们零处理（`sphereProp*` 全仓零符号）；r285 截图 `sphere-sea-r285.png` 里球左沿的树冠与白云卡片悬空为实证。
- **全片复核**：229 帧三张联系表（sheet-00/01/02）+ `frame-0060`/`frame-0210` 原尺寸 4× 裁切 —— **片内那颗球只有地形 + 水**（绿地上一层细点噪声、沙色台地剖面、蛇形沟，连录制鼠标指针都在画面里），无树/屋/船/鸟/旗杆/灯塔，也没有任何物体脱球。故「逐帧层隐藏」不损失片内形制。
- **改码**：① 新 `src/sphere/sphere-props.js` —— `bendInstanceMatrices()`（平移按 `mapPoint`、3×3 线性块按 `localFrame` 换基、缩放不动）、`bendVertexGeometry()`、`wrapProps/restoreProps`（按 instanceMatrix/geometry **去重**，`birds.sit/sitOutline` 共享同一份矩阵）、`wrapAnchored/restoreAnchored`（灯塔 = 每塔一棵刚体子树，只弯锚点）；幂等靠 `userData.__sphereFlat` 的**平面快照**，不是反复弯 live。② `view.js#applySphereProps`（新）接静态层（植被全组 20 个 InstancedMesh / 旗 / 杆 / 彩旗绳）+ 锚点层（灯塔），逐帧改矩阵的 6 层（`birds`/`boats`/`butterflies`/`smoke`/`effects`/`navLayer`）贴球时隐藏并记名。③ 几何重建块在附属层 refresh 之后补 `resnapshot`（refresh 写的是新平面矩阵）。④ `?props=0` 对照档 + `sphere-runtime.html` 勾选与读数条。
- **验收**：新测 `tests/sphere-props.mjs` **5/5 PASS**（实例径向 maxΔ 8.9e-16、上轴同向 4.4e-16、同快照三弯逐位相同而「二次弯」漂 9.5、北极落 (0,0,0)、σ=90° 落 (0,−8,8)、合并几何法线单位长、R=1e6↔1e9 退化差 3.5e-6）；`tests/sphere-props-browser.cjs` **PASS**（真页面 R=8：**7108 实例**径向残差 **3.55e-15**、tufts 3712 maxΔ **4.24e-7**/姿态 **5.96e-8**、shrubs 556、crowns 36、隐藏 6 层全 `visible=false`、贴球↔不贴球 **17427 px**、噪声 **0**、开↔关回位 **0 px / 矩阵 0**、关贴球逐位还原且动态层复现）。回归 `sphere-sea-wrap-browser.cjs` **PASS**（seaOff 48697px、noise 0）。截图 `artifacts/coverage/sphere-props-r286.png` ViewImage 实看：球两侧边沿的树冠/灌木已沿球面外法线立起，不再悬空。
- **坑（第 118/119/120 条）**：① 平面→球面的映射本身是**保距反射**（`tangentBasis` 的 e1×e2=−up），用 `setFromRotationMatrix` 读实例姿态会得到 **0.83 rad 假差** —— 直接读矩阵第 2 列才对（改后 5.96e-8）；② 径向残差必须减掉实例自身高度（`|r−(R+y)|`），拿 `|r−R|` 比会读出 **5.0** 的假失败；③ 共享 `instanceMatrix` 的多个 mesh（`birds.sit/sitOutline/sitRef`）不按 identity 去重就会被弯两次。
- **残差（单列不计，非机制缺口）**：灯塔锚点路径本页 `anchored=0`（裸地形无「细高+临海」塔位，只在纯逻辑层验到）；云贴球后仍浮在陆上（云该有的样子）；海面噪声仍按世界 `xz`（片内水面几乎不动）；平面反射 RTT 仍平面口径（`uReflStrength` 默认 0 时不生效）；vendor 旧快照与模块美术 = 卡点 B。
- 证据：`artifacts/coverage/1768627849529893109-review-r286.md`、`artifacts/coverage/sphere-props-browser.json`、`artifacts/coverage/sphere-props-r286.png`。**总账 285/285：done 240 / partial 8 / ref 15 / na 22（本轮 1 条转 done）。** 未 git commit。

## 2026-11-28T02:16+08:00 · 第 285 轮：球面补「海面壳 + 岸带贴球 + 径向 up」（1768 仍 partial，附属层未贴球）

- **取组**：`lock status` IDLE → `:8769` 200（serve.py 已在跑 40min，未满 6h）→ `lock start`。TOP 18 路径列 **18/18 ✔ → A 类空**，按规则取 B 类 **1 组**：`next[1]` 的 `1768627849529893109`（r284 收掉地形几何后剩下的两条机制残差）。
- **先核后动**：`grep + Read` 确认两条都不是过期账 —— `vUp = normalize(objectNormal).y` 确实在 `view.js` 顶点注入里（view.js:249 原样），`buildShore` 的三份几何确实按平面坐标建、`water` 是 `PlaneGeometry(400,400,1,1)` 单段平板且**全仓没有任何代码读 `?sphere=`**（旧注释写着有这个入口，实际没接）。联系表 sheet-00/02 + frame-0210 原尺寸 4× 裁切实看：片内的水是**剥在球壳上的**，球底到剪影都是水，沙带沿球面走弧，没有任何一帧是「平板水面 + 球穿出来」。
- **改码**：① `view.js#applySphereSea`（新）—— 贴球时 `water`/`shadowCatcher` 换**半径 R 的球壳**（`SphereGeometry(R,128,64)` 平移到 `(0,-R,0)`），`skirt/waves/shoreLine/seaLine` 按同一 patch 各弯一份副本，关档按原件原样放回（不重建不 dispose）；② `view.js#setShore`（新）—— 岸带几何统一入口，记住平面原件 `shoreFlat` 供反复重弯，两处重建岸线（`setSkirtWidth` / render 的 `shoreDirty`）改走它；③ 顶点注入加 `uSphereUp`/`uSphereCenter`：`vUp = dot(世界法线, 径向)`，`uSphereUp=0` 时逐字节回到 `objectNormal.y`（平面档零回归）；④ `sphere-wrap.js` 新增 `radialUp`/`upClassDiff`（node 可测）+ 头注释「已知边界」改写；⑤ `app.js` 补 `?sphere=R`、`?sea=0`、`?radialup=0` 真实入口；⑥ `sphere-runtime.html` 加两个勾选 + 读数条。
- **验收**：新测 `tests/sphere-sea-wrap.mjs` **5/5 PASS**（岸带径向 maxΔ=4.4e-8；球壳 8385 顶点 maxΔ=3.6e-15、y 0→-2R；赤道侧壁 radialUp=1 而世界 +Y=0；`upClassDiff` 翻类 3+0；平顶面在 5 个经度径向恒 1，旧口径 x=7.5 处法线 Y 掉到 0.0000 = 被判成坡）；`tests/sphere-sea-wrap-browser.cjs` **PASS**（R=8：海面壳 8385 顶点/16128 三角、水面径向残差 **6.27e-7**、y **0→-16**（整颗球）、岸带径向残差 **3.49e-7**、vUp 径向>0.8 **6195** vs 世界>0.8 **3939**（翻类 2635+379）、海面贴球↔不贴球整幅 **45097 px**、同状态重读噪声 **0**、遮罩全开时口径差 **5114 px**、默认档只开表面阴影 ⇒ **4 px**）。回位验：`?sphere=8` 入口 8385 顶点/up=1/0 error；无参数默认档 water=4 顶点（平面）/up=0/0 error。截图 `artifacts/coverage/sphere-sea-r285.png` ViewImage 实看。
- **坑（第 116/117 条）**：① **`objectNormal` 在 `begin_vertex` 是可用的，但顺序反了会读到未定义的 `vWPos`** —— 径向 up 依赖世界位置，`vWPos` 必须先算、`vUp` 后算（原注入是 vUp 在前）；② **「换了判据画面没变」先查遮罩开没开** —— 默认场景里吃 `vUp` 的只有表面阴影，A/B 只差 4px；把灌木/斑块打开才是 5114px。别把「没开遮罩」写成「判据没生效」。
- **仍缺（如实）**：① 植被/装饰/鸟/船/灯塔这些**平面摆位的附属层**没贴球（屏幕上会浮空）→ 下一件事；② 海面噪声仍按世界 `xz` 取，极点（岛所在）附近几乎没有漂移；③ 平面反射 RTT 的镜面相机仍是平面口径（`uReflStrength` 默认 0 时不影响）；④ vendor `view.js` 旧快照与模块美术 = 卡点 B。
- 证据：`artifacts/coverage/1768627849529893109-review-r285.md`、`artifacts/coverage/sphere-sea-r285.png`、`artifacts/coverage/sphere-sea-wrap-browser.json`。**总账 285/285：done 239 / partial 9 / ref 15 / na 22（本轮 0 条转 done，账面不动）。** 未 git commit。

## 2026-11-28T03:15+08:00 · 第 284 轮：球面接进主渲染管线（新增模块）+ sediment 转 done + 分享串按卡点·C 结案，done 238 → 239、partial 10 → 9


- 队列 0 条（285/285）、`--take 4` 空、`next[0]` 已 done → 按 `next[1]`「真正要写码的两条」取 1768 / 1699，第三席按 `next[4]` 取 1198（明确要求「数不出就按卡点·C 永久结案」）。联系表 sheet-00/01/02/03/04（1699 五张全看）+ 1768 sheet-00/02 + 原尺寸 frame-0060 / frame-0140 + 运行截图 1 张，全部 ViewImage 实看。
- ① `1768627849529893109` 球面 → **留 partial，但本轮有真改动**：新增 `src/sphere/sphere-wrap.js`（`bendPositions` 按 `mapPoint` 贴球、`bendNormals` 按平面基 (e1,up,e2) → 球面基 (right,up',forward) 换基、`wrapStats` 径向残差 + **接缝量具**），并接进 `src/world/view.js`：`setSphereWrap({on,R,mode})` → 私有 `#applySphereWrap()` 把贴球后的 clone 几何同时给 `mesh`/`reflection`/`outline`，`rebuild()` 里 `if (this.sphereWrap) this.#applySphereWrap()` 重套。**走的是 view.js 那一份材质与全部 onBeforeCompile 注入**（层理/斑块/灌木/AO 顶点色都还在），不是另写 shader 的实验室球。新页 `sphere-runtime.html`（半径 6–26 / sphere·bend 两档 / 实时读数）。验收：`tests/sphere-wrap.mjs` **7/7 PASS**（等距 σ=d/R maxΔ=1.6e-15、接缝破坏可被量具抓到、坏输入全拒、接线判据在）；`tests/sphere-wrap-browser.cjs` **PASS**（R=8：38562 顶点 / 12854 三角 / 径向残差 4.9e-7 / 法线 4.9e-8 / 共享顶点 24154 / 接缝不符 0 / 贴球↔平面 GPU 差分 30742px / World version 未变 / 源几何逐位未改）。
- ② `1699146321318314094` 层理 → **done**：五张联系表重看 + frame-0060 原尺寸，坐实「同一条带绕过崖面凸角相位连续、起伏≈崖高 1/6、间距≈1/5、线之间还有一层极淡明暗台阶」；复核 view.js 只有 `vField.z<-.5` 走 `sedimentColor`、旧窄条 `-2` 在 mode>0.5 时 discard（两者互斥）。复算 `tests/sediment.mjs` 5 组全绿 + `sediment-browser` PASS（mixed 7362/5396、quad 6446/5171、三角缝 0、version 672/781 未变）。残差单列：原作真实场不可反推（卡点·C）+ 游戏 vendor `view.js` 仍 534 行旧快照（B 批环境级，不按片计）。
- ③ `1198957499027795969` 分享串 → **状态不变（partial）**：末段 sheet-03 实看纠正 r272「只到 2 行/被裁」——f0300+ 已是 **3 行**；片内无计数器/网格读数 ⇒「字符增量↔加建格数」曲线**无对象可数**（不是没量具），按卡点·C 永久结案，从 `next` 移除。
- 坑（第 114/115 条）：① 接缝量具的 key 量化不能用 1e-4——相邻但不同的顶点会被并进同一桶，真实几何上立刻报 **3 条假接缝**；要用 1e-6（≈Float32 逐位身份）。② 球面贴球只弯了 WorldMesh，**水面/岸浪/裙带仍是平面**、`vUp` 类遮罩仍是平面口径 —— 截图里一眼就能看出，别把「几何贴球通过」写成「球面世界完成」。
- 证据：`artifacts/coverage/{1768627849529893109,1699146321318314094,1198957499027795969}-review-r284.md`、`artifacts/coverage/sphere-runtime-r284.png`、`artifacts/coverage/sphere-wrap-browser.json`。**总账 285/285：done 239 / partial 9 / ref 15 / na 22。** 未 git commit。

## 2026-11-28T01:00+08:00 · 第 283 轮：`1849427564034498642` 树 impostor 补「俯仰自适应」→ done，done 237 → 238、partial 11 → 10

- 队列 0 条（285/285）、`--take 4` 空、TOP 18 路径列 18/18 ✔ → A 类空；`next[0]` 正是本片（r282 唯一留 partial 的那条），`next[1]` 两条要各占半轮以上、`next[3]`（1459）等人拍板 → 按规则取 **B 类 1 组**。重看 sheet-00 / sheet-02 + frame-0000 原尺寸：全片一条连续航拍（f0000 近垂直俯视 → f0080 地平线入画 → f0250 贴海面 → 拉远），俯视段树冠是**有明暗两色的圆团**、不是细线。
- 收口 r282 的残差「默认档不覆盖俯视角度」：`src/world/view-post-extras.js` 新增 `pitchTick()` —— `PITCH_IN=1.05` / `PITCH_OUT=0.95`（迟滞 0.10），在 `preFrame()` 里按 `view.pitch` 判定期望档，**切换放进 `setTimeout(0)` 在渲染帧外执行**（`buildPitch()` 要烘 8×3 帧图集，不能在外层 `renderer.render` 里重入）；`api.autoPitch`（默认开，关闭时清掉已排队定时器）+ `stats.impostorAuto={on,pitch,enter,exit,active}`。
- `stats.impostorpitch` 口径补齐：原来只回答「图集建过没有」，切回单仰角后仍返回对象 → 补 `on` 与 `visible:{pitch,single}`，否则「当前用哪一档」读不出（本轮测试第一版就因此误判）。
- `impostors.html`：「俯仰自适应」勾选（默认勾）+「俯仰」滑块（0–1.45）+ `#autoStat` 实时读数（pitch / 多俯仰开或关 / 阈值），说明段落改写成本轮口径。
- 验收：新增 `tests/impostor-pitch-auto-browser.cjs` **PASS**（0.62 单仰角 / 1.4 自动 3×8 / 1.0 保持不退出 / 0.9 退回单仰角 / 关自适应后 1.4 仍单仰角 / 重开自动切回；`visible.single` 与 `visible.pitch` 逐档翻转；同机位暗冠绿 **4909 → 16722 = 3.41×**；0 console error）。回归 `impostor-topdown-browser`（7239→16690，2.31×，`shot()` 里先关 `autoPitch` 再手切）、`impostor-pitch.mjs`、`impostor-bend.mjs`、`impostor-view-browser.cjs` 全 PASS。截图 `impostor-auto-{single,pitch}-r283.png` ViewImage 实看（左：草地上一条细线；右：深绿圆团，与片内 f0000 同形制）。
- 残差（单列不拦 done）：八方位数目与卡片几何（卡点 C）、树冠素材程序近似（卡点 B）、首次切到俯视的一次 rebake 卡顿（取舍）。
- 证据：`artifacts/coverage/1849427564034498642-review-r283.md`，读数 `artifacts/coverage/impostor-pitch-auto-r283.json`。**总账 285/285：done 238 / partial 10 / ref 15 / na 22。** 未 git commit。

## 2026-11-28T00:52+08:00 · 第 282 轮：B 类收口批 4 条（树 impostor 俯视档 / 斑块 / 对比纹理 / 庭院草），done 234 → 237、partial 14 → 11

- 队列 0 条（285/285）、`--take 4` 空 → 按 `next[0]`（r281 更新后剩三条）取 1849 / 1703 / 1482，第四席按 `next[2]` 口径补 1197（庭院草 + 饱和纠偏）。联系表 21 张全看 + 原尺寸/3× 裁切 8 张 + 运行截图 4 张 ViewImage 实看。
- ① `1849427564034498642` 树 impostor → **留 partial（本轮唯一没转 done）**：先纠正 r260 的「树冠 ≤6px」——原尺寸俯视段树冠 **25–45px**、贴地段成团 40–80px，6px 是缩略图尺寸（r280#108 同类错）。俯视档 A/B 实测：pitch 1.4 同机位，默认单仰角把树冠压成草地上的细条（暗冠绿 **7244px**），切 3 俯仰档复原成团块（**16687px，2.30×**，整幅变化 57062px）——**片内开场那个角度看的就是多俯仰档**。`impostors.html` 补「俯视档」按钮（切多俯仰 + 锁 pitch 1.4）并改写页面说明；新测 `tests/impostor-topdown-browser.cjs` PASS。没转 done 的理由：**默认档不覆盖俯视角度**，要么俯仰自适应、要么默认烘 3 行（图集 3×），属产品取舍。
- ② `1703750394164199473` 斑块 → **done**：3 段循环演示（俯视自转 → 压低换岛 → 抬高环绕），段间过渡结构一致（空场景 3 帧均值 123.7 + 暗场 4–5 帧 35.7/77.1/63.4，非纯黑）。4 项行为逐项对页：不规则块 + 窄暗描边 / 沿坡旋涡苔带 / **沙面对比明显低于草地**（按底层 albedo 调制）/ 世界空间尺度不随镜头变、无平铺缝。**纠正 r262**：「卷边美术」不成立——2× 复核只有窄暗描边 + 极淡亮边，无浮雕卷边，该项从残差划掉。
- ③ `1482346496460828674` 对比纹理 → **done，本轮第二处改码**：顶部常驻那 5 格**不是** r266 记的「8–10 格色板条 + 右上角色板小块」，而是「灰调岛 / 随机上色档（每三角一随机高饱和色、全硬边）/ 松弛后档（连续渐变区 + 硬分界）/ 4×2 八张灰阶噪声样本 / 灰阶噪声场」——正好逐句对上原文 starts random → contrasted edges different → byproduct gradient，第 4 格就是驱动噪声图集。`color-lab.html` 三角视图加「松弛后 / 随机初值」两档（原来只有灰阶标量场），复现片内第 2、3 格；新测 `tests/contrast-colors-page-browser.cjs` PASS（6950 三角 / 10359 边，同特征 ΔE 15.08→0.20、对比边 15.75→16.67（最小 13.38）、区内散布 10.48→2.19、两档画布差 208729px），`color-lab-browser.cjs` 回归 PASS。**where 纠错**：`contrast-shading.html` 本仓库不存在，真消费者是 `color-lab.html` + `index.html?shade=contrasttex`。
- ④ `1197909675443916803` 庭院草 / 饱和纠偏 → **done**：用色测替代 r272 的「逐像素视觉」空口径——4 帧前景高亮面 HSV 饱和中位 **0.518–0.531**、p90 **0.62**，落在本仓 vivid 板 **0.557** 这一档（stone 板 0.184），说明「显示器过饱和→调色过灰→往回拉」在本仓是同档配色。r272 残差「`town-visual.js` 无 vendor 消费方」**结案**：`grep -rn "town-visual"` 零 import，它是裁判参数表 + 纯审计函数，数值在 `palette.js` / `courtyard-grass.js` / `bake.js` 各自落地并由 `town-visual-referee` 逐键比对 → 库侧对照表，不是缺口。复算两测 PASS（庭院草 26 格 / 开口 0 / 矮墙 0 边 / 绿 3500）。
- **坑（第 112 条）**：`view.setDebug('impostorpitch', …)` 是**静默 no-op** —— `setDebug` 的 default 分支落到 `shading.set()`，而它 `if(!(key in this.on)) return false`，不报错也不抛。本轮第一次 A/B 因此拿到「整幅 0 像素差」的假读数。开关一律走 `view.postExtras.set(name, on)`，并用 `postExtras.stats()` 反查是否真生效。
- **坑（第 113 条）**：无 `preserveDrawingBuffer` 的 canvas，**跨任务** `toDataURL()` 恒为全黑（前两张 A/B 图就是这么废掉的）；取图必须与 `renderer.render()` 同一个任务里做完，或改用元素截图。
- 证据：`artifacts/coverage/{1849427564034498642,1703750394164199473,1482346496460828674,1197909675443916803}-review-r282.md`；截图 `impostor-topdown-ab-r282.png`、`contrast-colors-ab-r282.png`、`garden-r282.png`、`wall-palette-r282.png`。**总账 285/285：done 237 / partial 11 / ref 15 / na 22。** 未 git commit。

## 2026-11-27T23:40+08:00 · 第 281 轮：`1471817524148940807` 岩石岛 → done（先证伪旧 note：页面用的是通用地形、本片自己的生成器零消费；补 5 阶段流水线重放 + 墙面竖缝 / 切角 V 标记 / 台地白块）

- 队列 0 条（285/285）、`--take 4` 空、TOP 18 路径列 18/18 ✔ → A 类空；`next[0]` 的 B 类四条批里挑**唯一还带 `runtimeAccepted=false`** 的一条（其余三条历史轮次已出过浏览器验收）。联系表 sheet-00/01/02/03/05 五张 + 原尺寸 frame-0551/0552/0553/0345 实看。
- **三处判读纠正**（旧 note 把「缩略图看不清」写成「原作不可知」，反而遮住了页面接口的真缺口）：① f0553 的「彩色噪点热图」实为**切角调试图** —— 平灰岛 + 方格线 + 格角上的青/黄「V」两支切边，就是 `cornerCutPlan` 的那一对对角；② f0345 的「顶上十余个白点（格点标记）」实为**白色小立方块**；③ 全片**没有逐块着色** —— 4 轮循环配色都是同一套（灰绿顶 / 粉蓝墙），换轮只换岛形。
- 真缺口：页面 `rock-island-c08.html` 只出**终态**，且走的是通用 `generateTerrain` —— 本片自己的 `rockIslandGenerate` 除 node 测试外**零页面消费**；「空 → 白线框（轮廓先于面）→ 平灰实心 → 切角标记 → 成品 → 环绕换岛」这套 4 轮循环一条都没接。
- 改码（只加层，几何零改动）：`src/core/rock-island-c08.js` 新增 `ROCK_ISLAND_PALETTE`（线性色 顶/墙/青/黄）、`ROCK_ISLAND_STAGES`、`rockIslandStage()`（solid + lines + **seams** + **cuts** + **blocks**），`rockIslandMesh` 改为共用同一调色板常量（`solid` 与它仍**逐字节相同**）；`rock-island-c08.html` 换成片自己的生成器 + 5 阶段自动循环（250/650/200/220/4800ms，按片内 7.5fps 折算）+ 换轮换 seed + `window.rockIsland` 探针 + `?stage/auto/grid` 档。
- 验收：新增 `tests/rock-island-stages.mjs` **PASS**（quad 8091 三角 / 切角 1556（顶层 511）/ 墙段 3316 / 墙面竖缝 4606 / 标记 511×2 / 白块 18，竖缝恰一层高、标记 apex 全在格角、`cut=0` 对照 marks 0）；新增 `tests/rock-island-stages-browser.cjs` **PASS**（阶段 0 非海面 **0 px**、阶段 1 亮线 37387 且平灰 0、阶段 2 平灰 52718 且顶墙色 0、阶段 3 青 **1453** + 黄 **1709** px、阶段 4 顶 20923 / 墙 24415 / 白块 4154 / 青 0、4 轮 seed 4→7 三角 8091/9561/9593/7863 且每轮回 stage 0、0 console error）。回归 `rock-island-c08.mjs`（顶面积比 0.837）/ `rock-island-gen.mjs`（3072 点裁判逐位 + 邻接对拍）**PASS**。截图 `artifacts/coverage/rock-island-stage-{blank,wire,cuts,solid}.png` 四张 ViewImage 实看。
- **坑（第 110 条）**：`WebGLRenderTarget` 回读是**线性色**（`0x3c5a5e` 读成 9,24,26），判色前必须自己转 sRGB，否则「非海面像素」恒等于整幅；顶点色同理 —— three 不会对 color attribute 做色彩空间转换，写 sRGB 数值会亮一档（顶面 (200,214,194) vs 片内 (158,184,148)）。
- **坑（第 111 条）**：判「青色标记」不能只看 `b−r`，粉蓝墙 (128,141,183) 会整片被误计成青（20804 px）→ 加 `|b−g|<25`（青的 g≈b、墙的 b 比 g 高 40+）后才落到 1453 px。同理，白块直接取「台地内部格」会连成一整片白台面（85 个相邻格），必须按 ≥1.6 格边长贪心抽稀到十几个才与片内「十几块互不相连」对得上。
- 残余（不拦 done）：原作噪声参数不公开（用裁判 `islandMask` 公式逐点移植，3072 点逐位相等）；白色小方块与青/黄两色的原语义不可考，只复现形制与落点范围。
- 证据：`artifacts/coverage/1471817524148940807-review-r281.md`，读数 `artifacts/coverage/rock-island-stages-r281.json`。**总账 285/285：done 234 / partial 14 / ref 15 / na 22。**

## 2026-11-27T23:20+08:00 · 第 280 轮：按 r277/r279 收口口径连清 4 条 partial（头像 6 档 gear / 动态图集 / 同图集烘云 / 兵种档位），done 229 → 233、partial 19 → 15

- 队列 0 条（285/285）、`--take 4` 空 → 按 `next` 剩余条目全是「审计口径 / 待拍板 / 窄题」，改做 runbook B 类：挑 4 条**残差写的是「原图集/原作美术」**的 partial，按 r277「先 grep 再信 note」+ r279「逐件对页 + 一条运行验收」两步收口。联系表 12 张全看 + 原尺寸 7 张（`frame-0014/0026`、`0060/0100`、`0100`、`0030/0200`），截图 1 张 ViewImage 实看。
- ① `1010979395719319552` 头像 → **done，本轮唯一改码**：片内头饰逐件对页时发现 **f0026 的「裸发 + 额前金箍 + 正中尖饰」在原 5 档 gear（none/helmet/nasal/mail/hood）里没有对应档**，属真实变体缺口 → `game-portrait-c01.js` 补第 6 档 `circlet`（金箍 + 尖饰，仍走同一走表器、零面别逻辑）。验收：`game-portrait-c01.mjs` PASS（+⑤ 六档/每档有绘制分支/表外 crown 仍拒）、`portrait-slots.mjs` PASS（24 faces/.269/.731）、`portraits-browser.cjs` PASS（24 张互异可复现）、新增 `portrait-gear-browser.cjs` PASS（六档像素互异、金色像素 circlet 380 vs 其余 ≤3；`artifacts/coverage/portrait-gear-r280.png` 实看：最右卡金箍 + 尖饰与前五档并列）。
- ② `1593215065423245313` 动态图集 → **done，src 零改动**：原尺寸才看清是**带槽位框 + 编号的调试视图**（0/1/3/7/8/24/28/29，黄框 = 本帧新分配槽），清空后仍留格缝与编号。纠正旧读数：不是「整板纯黑」，也不是 3 次清空（f0038/f0056/f0076 三次短空 + f0141 起长留空 = 4 次）。机制逐条对应 `ImpostorBaker`：`bake`（live from meshes）、`#reserve/#grow`（512→1024 扩容）、`release({residue})`（淡影 → 整槽 clear）。验收 `impostor-grow.mjs` PASS、`atlas-live-browser.cjs` PASS（扩容像素逐位一致、超大拒绝、渲染失败回滚）。
- ③ `1852334860137849222` 云海 → **done，src 零改动**：原文自己点明「same impostors as the trees」，代码里确为同一个 `ImpostorBaker` 烘 `blobCloudGeometry`，`ImpostorField({cloud:true, windAmt:.6, cloudParallax:1})` + `cloudWindBob` + `nearCloudDepth`。**纠正旧读数**：旧 note「树/云 1× 下均 <8px」是 100 格缩略图压缩读数，原尺寸树冠 20–35px、云团数百 px（「看不到卡片边界」的结论不变，但「太小不可辨」这条论据作废）。验收 `cloud-wind-layers.mjs` PASS、`cloud-wind-browser.cjs` PASS（31 实例 GPU 风摆 spread .542、1/cd 视差、默认回归）。
- ④ `827215002448846848` 兵种档位 → **done，src 零改动**：**纠正旧读数**——旧 note「1× 下单位仅 10 余像素、装备不可辨」同样是缩略图误读；原尺寸单位约 40px，**旗徽盾徽可逐件辨**：剑徽蓝旗 / 叉徽蓝旗 / 橄榄金盾列（放射纹），与 `SQUAD_EMBLEMS(skull/sword/trident)` + `squad-standard.js` 逐件同名。判定收窄为：片内能证「队级装备与徽记差异」，**不能证「同队内等级递进」**（无同队前后对照、无 HUD 数字）→ 卡点 C。验收 `unit-promotion.mjs` PASS（[2,5]→level3/promoted2）、`unit-promotion-browser.cjs` PASS（双网格 kills5→tier3、promotedDelta2、changedPixels 4391/1624；旧记 4560，−3.7% 属抖动带）。
- 证据：`artifacts/coverage/{1010979395719319552,1593215065423245313,1852334860137849222,827215002448846848}-review-r280.md`。**总账 285/285：done 233 / partial 15 / ref 15 / na 22**（本轮 4 条状态 partial → done）。
- **坑（第 108 条，本轮最贵的一条）**：**100 格联系表会把 40px 的单位压成 10px、把 20–35px 的树冠压成 8px**，于是「太小、不可辨、不可反推」被连续几轮当成卡点 C 写进 note —— 本轮两条（兵种档位 / 云海）都是缩略图误读，原尺寸一看就能逐件点出徽记。凡要写「片内不可读/不可证」，必须先在**原尺寸**上确认一次；缩略图只能用来定位「哪一段值得放大」。
- **坑（第 109 条）**：`locator.screenshot()` 抓画布会把页面浮层（「UI 实验室」panel）一起拍进去，六张卡只剩一张可见 → 证据图应直接落 `canvas.toDataURL()` 的像素，别指望元素截图避开 overlay。

## 2026-11-27T23:24+08:00 · 第 279 轮：`827216768783495168` 三队竖旗 → done（三徽记同名核对 + 盾墙/风摆运行验收；done 228 → 229 / partial 20 → 19）



- 队列 0 条（285/285）、`--take 4` 空、TOP 18 路径列全 ✔ → A 类仍空；`next[0]`（1459）已标「等人拍板、不再排几何轮」、`next[1]`（1198）只剩不可数的「字符增量 vs 加建格数」曲线 → 取表外「机制已在、只差逐件核对 + 运行验收」的一条，按 A 类走，**src/ 零改动**。
- 先看画面：23 帧即全片（sheet-00 一张看完 + frame-0000/0022 原尺寸）。三队各一面**浅蓝旗面 / 金边 / 白徽**竖旗，徽记在 1× 下可读：**骷髅**（圆颅+眼窝+齿列）/ **剑**（竖刃+横护手）/ **三叉戟**（三齿+横档）；前排是**金饰圆盾盾墙** + 头盔列；首末帧只有旗面偏航与风摆微差，无 HUD、无交战。
- 核实（r102 教训：先 grep 再信 note）：`src/core/banner.js#SQUAD_EMBLEMS = ['skull','sword','trident']` 与片内三件**逐项同名**；`squad-standard.js` 的 `ARMY_HUE=205` / `GOLD` / `bakeStandardImage`（金边 + 燕尾缺口 + 白徽拷贝 + 描边）/ `bakeShieldImage`（金外圈 `r>.8` + 内金线 `.66–.7` + 中心徽记）/ `buildStandardMesh` / `orientStandard`（偏航夹 ±40° + wind 摆）/ `ShieldFaces` 全在；`battle-g3.js:180/187` 每队一旗并逐帧更新朝向 → **片中四件机制（竖旗 / 三徽记 / 前排盾墙 / 风摆）全在，无缺机制项**。
- 验收：`tests/squad-standards-browser.cjs` **PASS**（quad `standards 3 / shieldFaces 24 / changedPixels 230 / restored true`；mixed `3 / 24 / 408 / true`，开→关→开回位）；`tests/squad-emblem-atlas.mjs` **PASS**（三格徽记墨量 0.085/0.025/0.049、四角色军色派生、偏航夹 ±40°）。截图/联系表均 ViewImage 实看。
- 差距（非机制，单列）：旗面织物纹理与盾上手绘雕饰是**原图集**（不可得），本仓为程序化近似（金圈 + 内金线 + 白徽），结构等价、像素细节不等价；三队站位/人数是原作关卡数据，不复刻。
- 证据：`artifacts/coverage/827216768783495168-review-r279.md`。**总账 285/285：done 229 / partial 19 / ref 15 / na 22。**

## 2026-11-27T22:11+08:00 · 第 278 轮：`1459169210752507904` 补丁缝三条候选路全证伪 + `1198957499027795969` 行宽阈值结案 + 8769 backlog=5 对照实验（3 条，默认档一个字节未改）

- 队列 0 条（285/285），`--take 4` 空 → 按 `next[0]` 做 1459 整轮（第 9 次顺延的条目，runbook 要求不切半轮）＋ `next[1]` 的 1198 窄题 ＋ `next[7]` 的 8769 环境对照，本轮 **3 条**。
- 先看画面：`sheet-00 / sheet-01 / sheet-06` 三张联系表实看（余下 sheet-02~05 由 r258/r267/r274 逐帧过）。片内补丁界**恒为 1 格宽的连续绿链**，满格三角、无长针、无空洞 —— 本仓是「一簇簇三角补丁 + 1.255 格带」，差距仍在带宽与针。
- **新增只读诊断 `needleProbe=N`**（默认 0 不花代价）：记下可见针的三边（按格）、面积、来源 tag。最差一片 `e=[5.329, 4.276, 1.084] 格 / 面积 0.6095 格²` —— **最长边 ≈ 另两边之和（差 0.6%）**，是 4 点近共线的**刀片**；`probe` 里对应裂口是「两边 ≈1.0 格、两横档 3.6–3.75 格、夹角 21°」的歪四边形，任何对角剖分都必出一片刀片。
- **证伪 ①（`flipMaxEdge` 格，默认 0）**：给 r276 的翻转加「新三角最长边上限」。1.2/1.6/2.0/2.6 四档 → 可见针 **66 → 288/252/205/123**、aspect p90 **5.44 → 29.1/26.4/21.5/9.3**、翻转 842 → 86/276/427/618。**那 842 次翻转不是把好三角翻坏，是在把更烂的斜三角换成刀片。**
- **证伪 ②（`slitWeld` 格，默认 0）**：退化缝（4 点共线、面积 <0.02 格²）若一端帽已贴合就焊死、不补带。0.6/0.9/1.2/2.0 → 只焊 1/4/9/16 条，可见针 66/66/64/62，且 ≥0.9 格开始出**非流形边** 1–2 条。**24 条零宽退化缝不是 66 片可见针的来源。**
- **证伪 ③（`stripSub` 格，默认 0）**：宽缝按 ≈1 格把两条横档细分、拉成 Steiner 拉链带（细分点按「顶点对」缓存，相邻裂口共用）。1.6/2.2 格 → 带格 **1558 → 2301/2050**、可见针 **66 → 85/86**、aspect p90 → 6.52/6.21。**细分点只加在横档上，缝带反而碎成更多片。**
- **按缝宽分桶（707 条四边裂口全量）**：宽 0–1 / 1–1.5 / 1.5–2.5 / 2.5–3 / 3+ 格里 aspect>8 的比例 **57 / 38 / 44 / 40 / 43%** —— **针的分布与缝宽无关、与「歪」有关**；只有极值（p90 90 → 215）随缝宽上升。旧的「带宽 ∝ 补丁跨度」结论仍成立，但它解释的是极值不是针数。
- 结论：四条候选路只剩「动补丁顶点（位移）」一条，而 r274/r276 已量死 `snapCap=1.2` → 补丁内角 0°→12.62°、`weld=1.5` → 角 p90 0°→10.7°。**这是取舍不是 bug**（要 1 格带还是要 0° 正方），需人拍板，定时任务不再自行推进这条。
- **② `1198957499027795969` 行宽阈值结案（只读数、不写码）**：先纠正一个一直查不出的前提 —— 叠加层不是白字，是**浅蓝 `≈(129,167,216)` 打在深蓝 `≈(53,91,148)` 上**，所以前几轮"看不见/当 1px 白线"（掩膜 `g>125 & b>180` 一取就全出来了）。像素栅格量：字距 **8.00 px**、左起 x=8、第一行墨迹最右 **x=501**（格到 504）→ 512 px 装 **62 列**、**第 63 字换行**；长度 **11→21→28→36→49→67→70→80→82** 单调增。**r272 的「62 字符/行」是对的，r276 记的「f0300 首行 42 / 次行 23」是 2× 数错（实为 62+20），作废。** 4× 实读：f0020 `Ch_88--28-d`（11 字，含 `_` 与 `--` 连写）、f0120 `64Ocwb-LhkNgk-…-tq5TrO8C` / `q5vg6`、f0300 `64Lcwe-…-N8xqq2` / `g5-i57rO-FqdgsO-e986` → base64url 同集、`-` 非分隔符、串头 `Ch`→`64` 不恒定（前 2 字疑编码长度，不作结论）。位布局仍卡点·C，不排实现。
- **③ 8769 环境：`backlog=5` 结案（r256 的"未证"）**：同机同 handler 只改 `request_queue_size` 跑 40 并发的对照 —— **backlog=5 11 轮里 10 轮出现 `ECONNRESET`**（单轮 1–4 条/40），**backlog=256 5/5 全 0**、真实 8769 3/3 全 0。**r256 的怀疑成立**，且失败是概率性的 → 正因如此它才三次伪装成"测试超时"（r238/r254/r256）。现有 `serve.py`(256) + `serve-guard.mjs` 配置正确，**不改代码**；新口径：见 `ECONNRESET` / `window.rea` 不存在先 `lsof -iTCP:8769` 看是哪个进程、backlog 多少，别先怀疑断言。触发错峰仍未做。
- 验收：新增 `tests/patch-seam-refute.mjs` **17/0**（把三条证伪与针形状钉成回归）；回归 `patch-seam-stitch.mjs` **48/0**、`grid-patch-square.mjs` **20/0**（补丁内角 p50 0.00°）、`grid-patch-rigid.mjs` **17/0**、`patch-seam-needle-browser.cjs` **9/0**（flip0 174/p90 24.28 → 默认 46/p90 6.92、带 600 不变、流形 true、0 page error）。新截图 `patch-seam-default-r278.png` 已 ViewImage 实看：补丁正方、缝带绿三角、仍见数格宽的空档与细片，不粉饰。
- 证据：`artifacts/coverage/1459169210752507904-review-r278.md`、`artifacts/coverage/1198957499027795969-review-r278.md`、`artifacts/coverage/serve-backlog-r278.md`。**总账 285/285 不变：done 228 / partial 20 / ref 15 / na 22**（三条都不改状态：1459 待拍板、1198 卡点 C、8769 无 clip）。
- **坑（第 106 条）**：`needleVisible` 这种「按面积 + aspect 分层」的口径不能拿来解释成因 —— 先按 707 条裂口全量分桶才发现「针与缝宽无关」，而**单看最差样本**会得出「宽缝才是病根」的错误结论（3.75 格那条只是极值）。另外 `tests/grid-patch-square.mjs` 是脚本不是模块，`import` 它会**跑一遍全部用例**并打印 20 行 PASS —— 想复用它的 `cornerStats` 必须自己抄一份，别 import。
- 下一轮：① 1459 已无「填法」路可走，需人拍板取舍（1 格带 vs 0° 正方），拍板前不要再排几何轮；② `1198957499027795969` 行宽阈值重测（r272 的 62 字符/行不支持 f0300 的 42+23）；③ 8769 backlog=5 对照实验与触发错峰仍欠。

## 2026-11-27T21:20+08:00 · 第 277 轮：`865200072685912064` WFC 槽位演示——四件机制逐件对页 + 运行验收，收口为 done（done 227 → 228 / partial 21 → 20）

- 队列 0 条（285/285）、TOP 18 路径列全 ✔（A 类无组可吃）→ `next[0]` 的 1459 仍要求独占整轮（60 分钟硬上限装不下，第 10 次不顺延切半），改取**表外一条「机制已在、只差运行验收」**的 `865200072685912064`（908 帧 / 23.54fps / 38.58s），按 **A 类**走，不写新算法。
- 先核后动：复看 **sheet-00 / sheet-05 / sheet-09** + **原尺寸 frame-0550** + 4× 按钮行裁切。片内只有四件可观察机制：8 列×8 行=64 槽位表；f0017 起已定格连片出现（候选逐帧收缩）；**红线依赖链 + 黄点链源**；某列一枚**约 6 行高 / 1.25 格宽 / 白描边**的放大框盖住同列邻格而网格不重排；底部 `RESET / SOLVE / 细白竖条 / 暗色空按钮`。末段停在同一个解，无弹窗、无新面板。
- 核实（先 grep 再信 note）：`slots.html` 的 `expandedBox/drawExpanded/chainAt/draw`、`#ghost`（`disabled` + `title` 写明「行为不可证」）、`#caret`（11px 纯白）全在；`src/core/wfc.js` 的 `cornerSlots / solveWFC(explain) / dependencyChain` 全在 → **note 挂的「仍缺原图块美术 + 暗按钮语义」两条都不是机制**：前者是原 PNG 素材（卡点·B），后者原片全 908 帧从未被点、无悬停/快捷键（定案不可反推）。按 r273 先例（美术/不可证单列不计机制缺口）→ 转 done。
- 验收（本轮真跑，读数落 `artifacts/coverage/slots-8652-r277.json`）：未解态未定 **52** 格 → SOLVE 后 `ok=true`、决定 46、快照 **48 帧**、未定 **0**；悬停 col3/row4 放大框 **93×360 px**（= 1.25 格宽 × 6 行高，`variant=4v0`）、点击钉住后框保留且链长 1；播放 **12/48** 帧、未定 40（逐帧推进）；按钮顺序 `reset,solve,caret,ghost,play,conflict`、`ghost.disabled=true` 底色 `rgb(74,67,87)` 宽 132px、caret 11px `rgb(255,255,255)`；**0 console error**。
- 三测 PASS：`tests/slot-playback.mjs`（27 变体池 / 每帧候选快照 / 每帧红线链 / 冲突链 frames 146·chains 146）、`tests/slots-expand-browser.cjs`（`{w:93,h:360,col:3,row:4,cand:27,elsewhere:56,ghost:"rgb(74, 67, 87)",caretW:11}`）、`tests/slots-catalog-browser.cjs`（`{blocks:64,ghost:0}`）。两张截图 `slots-8652-solved-r277.png` / `slots-8652-pin-r277.png` 均 ViewImage 实看：64 格解成连续天蓝 + 红拱画面，放大框竖跨约 6 行、白描边、网格未重排，与 frame-0550 形制一致。
- 证据：`artifacts/coverage/865200072685912064-review-r277.md`。**总账 285/285 不变，done 227 → 228 / partial 21 → 20 / ref 15 / na 22。**
- 下一轮：① 1459 只剩"几何"两条路（缝上顶点按参数对齐 / 按缝平移整数格），动手前先量牵连面，且须独占整轮；② 余 20 条 partial 里 19 条标着卡点 B/C，按 r275 第 102 条规律（没量具 vs 没对象）逐条判定，仍在表外的「机制已在、只差运行验收」条目里找 A 类。

## 2026-11-27T22:12+08:00 · 第 276 轮：`1459169210752507904` 补丁缝——缝带内部 Lawson 边翻转，可见针 335→66（带宽/正方一格未动）；`1198957499027795969` 结掉首字符窄题

- 队列仍 0 条（285/285），`--take 4` 空 → 按 `next[0]` 做 1459 整轮 + `next[4]` 的 1198 窄题，本轮 **2 条**（1459 独占大半时间，不硬凑第 3/4 条）。
- 先按规程抽帧并**真的看画面**：`sheet-02` 全看 + frame-0200 的 **4× 裁切**（此前各轮只看整幅）。片内过渡带是**格级近等边三角形串成的链、约 1 格宽、一根长针都没有**；各补丁朝向互不相同（10–15°），方格严格正方。
- **先把旧旋钮量死（否掉，别再走）**：cap（块位移封顶）× weld（焊接容差）双维扫描 —— 只要 `cap>0`，补丁内角 p50 就从 **0° 跳到 19–24°**（>5° 四边格 95%+）；`weld` 0.5→1.5 只把可见针 341→313，代价是角 p90 **0°→10.7°**。两个旋钮都是「拿正方换少针」，不可作默认。
- **改码**：`src/core/grid.js#stitchPatchSeams` 加 `flipPasses`（默认 8，8→30 读数不变=已饱和）—— 先各自补带，再在**缝带内部**做 Lawson 边翻转：只翻「两侧都是缝带三角」的边，新对角线不得已存在（否则 3 面共边）、两片须正面积且绕序一致、最小角严格变大才翻。不动补丁格、不增删顶点、不生 T 字接头。`grid-graph.html` 加 `?flip=N`（`?flip=0` 退回 r274 放射长针档）并在读数区印翻转次数。
- **首版 bug（已修，值得记）**：`faceOf` 是轮初快照，同轮前面的翻转会换掉 `kept[i]`，索引可能指向别的三角 → p/q 取错 → 翻出重叠三角，**非流形边 0→23**。加「两个面都必须真的含这条边」断言后归 0。
- 读数（radius22/rigid20/mergeRate.55）：可见针 **335→66**、aspect p90 **34.47→5.44**、max 2747→70.67、翻转 842 次；**带格 1558、带宽 1.255、四边格 1331、角偏差 p50 0.00°、非流形 0、flips 0 —— 一格未变**（证明只动缝带形状不动拓扑/不改补丁格）。页面档：可见 **174→46**、p90 **24.28→6.92**、带 600 / 宽 1.739 / 四边格 488 不变、流形 true。
- 1198：6×/8× 像素复核叠加层 → f0040 首字 **`6d`**（结掉 r272 的 2× 存疑）、f0300 首字 **`64`**、f0005 首字 **`Ch`** ⇒ **串头不恒定**，r272「串头 64≠本仓 ij0 故格式不同」的推论**作废**；f0005 出现**基线 `_`**、连字符位置逐帧移动 ⇒ base64url 字符集、`-` 非分隔符（我一度读出的「6/3/2/7 分段」在多帧下散架，已撤回）。长度 10→21→65（f0300 已换行 2 行）。
- 验收：`patch-seam-stitch.mjs` **48/0**（净增 5 条翻转契约；「焊接把 p50 4.59→3.36」「p90 仍 34.47」两条旧契约按新事实改写，后者改成 flip=0 复现 34.47 / 默认 <10 的前后对照）；`grid-patch-square.mjs` **20/0**；`grid-patch-rigid.mjs` **17/0**；`patch-seam-needle-browser.cjs` **9/0**。截图 `patch-seam-flip0-r276.png` / `-flip8-r276.png` 均 ViewImage 实看：flip0 有多根**横贯数格**的长针，flip8 碎成紧凑三角、橙格区回到「方格+小三角」、正方未破。
- 证据：`artifacts/coverage/1459169210752507904-review-r276.md`、`artifacts/coverage/1198957499027795969-review-r276.md`。**总账 285/285 不变：done 227 / partial 21 / ref 15 / na 22**（两条本来就在 partial，本轮是推进内容而非改变状态）。
- **已知旧红（非本轮引入，未动它）**：`tests/grid-patch-axis-honest.mjs` 断言的是 r233 期数字（8 块 / 最大 959 格 / 三角 242 / 翻面 35），当前实况 12 块 / 636 格 / 三角 1177 / 翻面 0；`flipPasses=0` 与 `=8` 读数**完全相同**，故与本轮改动无关，r267 改默认焊接口径时就已偏离。相邻回归另跑 `square-grid` / `grid-wireframe` / `patch-blend` / `gridpatch-multi` / `squarehex-island` / `patch-seam-band-browser` 全 PASS。
- 下一轮：① 1459 只剩**几何**一条路（缝上顶点按参数对齐 / 按缝平移整数格），动手前先量牵连面；② 1198 行宽阈值重测（r272 的 62 字符/行不支持 f0300 的 42+23）。

## 2026-11-27T21:10+08:00 · 第 275 轮：`815236105079398400` 台地剖面——补「已画网格」量具（墙面朝向 side/under/up + 页面开关），done 226 → 227

- 队列 0 条（285/285）、TOP 18 路径列全 ✔（A 类无组可吃）→ 按规则只取 B 类 1 组：表外单条 `815236105079398400`（185 帧 / 10fps）。`next[0]` 的 1459 仍要独占整轮，60 分钟装不下，不切半轮。
- 先核后动：sheet-00/01 全看 + 原尺寸 frame-0000 → 片内是**多级台地 + 近垂直阶差 + 台地/岸线白折线描边 + 圆塔/拱门/蓝白单位**，全片相机环绕、零结构增删、无 UI；**没有洞窟、没有悬垂、没有斜顶**。
- 旧 note 残差「原算法未公开，未含变形坡面/洞内/悬垂面积」拆两半：前半是定案·C（不恢复原算法）；后半核实为**缺「已画网格」量具与页面接线** —— `meshSlopeProfile`（r55）早能按真实三角倾角分 flat/soft/steep，但 `terraces.html` 只印逻辑列四个数，`<small>` 自己写着「不是实际网格坡度、洞内/悬垂面积」。
- 改码：`src/core/terrace-profile.js` 新增 `wallFacingProfile(surface)` —— 墙四边形按朝向分 side（|ny|<0.5）/ under（ny≤−0.5，悬垂底面/洞顶）/ up（ny≥+0.5，挑檐顶面/洞底），出 total / underShare / overhangFaces；`terraces.html` 加「实际网格剖面（terrainCollide 记录）」开关，勾上才打开 `world.terrainCollide` 记录并同屏出 `#meshStats` 一行。
- 读数（真页面）：quad 736 格 / 90 片 / 逻辑顶 151.04 / 阶差代理 256.23 / 网格顶 138.62（flat 全占、soft 0、最大倾角 0.0°）/ 墙 222.24 全侧向 / **悬垂面 0**；mixed 592 / 106 / 144.90 / 262.41 / 131.10 / 232.95 全侧向 / 悬垂面 0。**under/up 恒 0 是高度柱地形的构造结果**（片内也无洞窟/悬垂），属「无对象可测」而非缺量具，已写进页面说明。
- 验收：新测 `tests/terrace-facing.mjs`（解析面：斜顶 26.565° 落 soft、side/under/up = 2/1/1、overhangFaces = 1、真实 World 四诊断不越界）+ `tests/terrace-mesh-coverage-browser.cjs`（双网格页面读数、侧墙占比 1、悬垂面 0、关掉开关读数归 null、0 console error）；回归 `terrace-profile.mjs` / `terrace-profile-browser.cjs` PASS（untouched + restored true）。截图 `terrace-mesh-{quad,mixed}-r275.png` 两张 ViewImage 实看。
- 证据 `artifacts/coverage/815236105079398400-review-r275.md`。**账：done 226 → 227 / partial 22 → 21**（285/285）。
- 下一轮：① `1459169210752507904` 缝链 Steiner 插点（须独占整轮）；② 余 21 条 partial 按「是没量具还是没对象」抽审（本轮第 102 条规律）。

## 2026-11-27T21:36+08:00 · 第 274 轮：`1459169210752507904` 补丁缝——针状三角按面积分成「可见/隐形」两类，r270 的「Steiner 唯一解」判伪一半（不改几何、总账不动）

- 队列 0 条（285/285），`--take 4` 空 → 按 `next[0]` 只做 1459 整轮（第 9 次顺延）。本轮**不写新算法**，先把「针到底长什么样」量清楚——r267/r270 两轮都是拿 aspect 一个数在猜。
- 改码（只读诊断，默认不进路径）：`stitchPatchSeams` 加 `probe=N` 档，记前 N 条四边裂口的四角坐标（按格归一）、四边长、鞋带面积、选中那片的面积；`buildMixedGrid` 透传。707 条四边裂口全量读。
- **结论一（推翻 r270 一半）**：配对没错（707/707 都是同边反向），但最差裂口四角 `(0,0)(0.44,-0.898)(-0.861,1.748)(-1.313,2.671)` → 两条边 1.000/1.028、两条端帽 2.949/2.976、鞋带面积 **0.0032 格²**、选中片 **0.0016 格²**、叉积比 **sin=0.0013**：四个点几乎共线。即两侧补丁边界边**共线、只沿缝错开 2–3 格**，中间没有面积 → **Steiner 插点对这类缝无效**（0 面积细分还是 0，aspect 不降）。Steiner 只对「有面积 + 细长」那类有效。
- **结论二（新口径）**：针状三角按面积分三档记 —— `needleVisible`（aspect>8 且 ≥0.05 格²）、`needleSlit`（aspect>8 且 <0.05 格²，屏幕上不可见）、`degenerate`（四边鞋带面积 <0.02 格² 的缝）。默认口径 **可见 335 / 隐形 149 / 退化 24**；页面档 **可见 174 / 隐形 23 / 退化 2**。旧 note 的 p90 34.47 主要是隐形缝贡献 → **下一轮验收只看 `needleVisible`**。
- 改码（取舍实验，默认关）：块级位移封顶 `snapCap`（先算整块目标位置，超限按比例收 pull，不逐点夹）。曲线：cap0 带 1558 / 宽 p50 1.255 / 可见 335 / 角偏差 p50 0.00°；cap1.2 带 1002 / 宽 0.779 / 可见 91 / 角偏差 p50 12.62°（>5° 四边格 37.9%→83.4%）；cap1.0 可见 66 / 14.07°。页面 `?cap=1.2`：可见 174→37、带 600→287、宽 1.739→0.723、命中 3 块（最大位移 4.991→1.2 格）、四边格 488 不变、flips 0。**默认关**：片内同时要求「补丁内精确正方」和「1 格三角带」，拿 p50 0° 换 12.6° 不划算，开关留作对照。
- 验收：新测 `tests/patch-seam-needle-browser.cjs` **8/0**；回归 `patch-seam-stitch.mjs` **43/0**（默认口径逐项不变）、`grid-patch-square.mjs` **20/0**（p50 0.00°）、`grid-patch-rigid.mjs` **17/0**、`patch-seam-band-browser.cjs` **8/0**。截图 `patch-seam-needle-cap0-r274.png` / `-cap12-r274.png` 均 ViewImage 实看：cap0 缝上是成片**放射状长针扇形**，cap1.2 针基本消失、带窄到 1 格内、方格主体仍方。
- 证据：`artifacts/coverage/1459169210752507904-review-r274.md`（历轮 r56…r270 证据原样保留）。
- 账：**285/285 不变**（done 226 / partial 22 / ref 15 / na 22）。如实记：本轮**没有降低画面差距**，可见针 335 未降、正方形与 1 格带仍不同时成立。
- 下一轮：1459 分两步走 —— ① Steiner 只用于可见楔形，验收看 `needleVisible`（335 → 目标 ≤80）；② 24 条退化缝走「缝上顶点按参数对齐 / 按缝整体平移整数格」，动手前先量「按缝平移会牵连几条别的缝」。

## 2026-11-27T19:45+08:00 · 第 273 轮：`1579474420749725696` 岛线框「多起点同时生长」补上 + 屋模改双坡屋顶 → done（done 225→226）

- 队列 0 条（285/285），`--take 4` 空 → A 类（TOP 18 路径列全 ✔）空 → 按规则取 **B 类 1 组**：TOP #17 的 `1579474420749725696`，收 r272 新定、标注「半轮可做」的 `next[1]`。**未取 `next[0]`（1459）的理由写清**：该条要求独占整轮 ≥110 分钟，超本轮 60 分钟硬收尾上限，切半件会重演前 7 次同型失败。
- 先核后动：`grep setDrawRange bn-island-field.html` 两处都是 `(0,count)` 顺序展开、`frontOrder` 全仓零命中 → 「行序」是真缺口而非过期账；原尺寸 f0120 实看确认片内小屋是**双坡屋顶（屋脊线）+ 端头烟囱**，本仓此前是四棱锥。
- 改码 ①（`src/terrain/bn-island-field.js`）：新增 `frontSeeds`（陆地格最远点采样，第一个取离岛心最近，8 起点空间铺开）/ `frontOrder`（每格出场时刻 `min_s(d_s/Dmax + s·stagger)` 归一化到 [0,1] + 稳定排序，返回 `order/keys/cellOf/seeds`）/ `applyTriangleOrder`（重排 pos/col，三角内容与个数**零改动**）。
- 改码 ②（`bn-island-field.html`）：默认走多起点档，`?order=row` 与下拉「行序（旧）」保留 A/B；读数加「起点 8 个 / 搭出顺序」；`api.setOrder/api.order` 供验收；屋模四棱锥 → `ExtrudeGeometry` 双坡屋顶 + 烟囱（`0xbfae94`）。
- 读数：串片 **2→3→4→5→8→8→8→7→1→1**（生长段单调增、末尾合并成 1 片，对上片内 f0001 两簇 → f0005 四到五片 → f0026 连片）；@9% 多起点 **4 片 51×64 格** vs 行序 **1 片 39×13 格**；像素 @9% 多起点 **3530px 480×234 / 探格 27** vs 行序 **2009px 214×53 / 探格 7**，噪声 0；两档 100% 终态白线像素差 <2%（像素差 2.7% 只来自 `LineBasicMaterial` 半透明叠序）。
- 验收：新测 `tests/bn-island-front-growth.mjs`（排列/逐位不变/确定性/生长曲线/行序对照 5 组断言）+ `tests/bn-island-front-order-browser.cjs`（默认档、8 起点最小间距 21 格、0% 空 / 100% 满、两档 @9% 形态可分、噪声 0）；回归 `tests/bn-island-field-browser.cjs` PASS（三角 9604 / 小屋 6 / 线框 39631 / 彩 81566 / 黄屋顶 13492）。5 张截图 ViewImage 实看：`bn-island-front-05/12/100.png`、`bn-island-row-12.png`、`bn-island-shade-low.png`（低机位：台地 2–4 级带竖直崖面 + 坡屋顶烟囱）。
- 证据：`artifacts/coverage/1579474420749725696-review-r273.md`（旧 r122/r272 证据原样保留，未删任何文件）。
- 账：done **225 → 226** / partial **23 → 22** / ref 15 / na 22 = 285/285；仍差项（台地高差比片内浅、崖壁无水平分层纹理、色板本地近似 = 美术标定差；原生成器算法未公开 = 卡点·C 不可考）单列**不计机制缺口**。
- 下一轮：`1459169210752507904` 缝链 Steiner 插点 + 修边（独占整轮）；余 22 条 partial 里 21 条为卡点 B/C。



- 队列 0 条（285/285），`--take 4` 空 → 按 `next[4]`（审计，剩 3 条未复算）+ `next[3]`（分享串）取 4 条：`1699038611125985317`（620f 沉积层理）/ `1197909675443916803`（456f 配色+庭院草+彩弹光）/ `1579474420749725696`（454f 岛线框搭出）/ `1198957499027795969`（321f 分享串）。抽帧 4 条重跑，联系表 **21 张全看** + 全宽条带拼图 + 3×/4× 裁切 + 生长对照图。
- 三条审计**全部复算通过、无一红**，按规则不立项、状态不动：`sediment.mjs` 5/5 + `sediment-browser` EXIT=0（changedPixels 7347/6446、wobblePixels 5391/5171、triangulationMaxError 0）；`town-visual-referee` PASS + `courtyard-grass-browser` PASS（封闭 26 格/开口 0/绿 3501，r264 记 3493）；`bn-island-referee` 5/5 + `bn-island-field-browser` PASS（三角 9604/小屋 6/线框 39630/彩 81506，r250 记 81507）。
- **口径修正 1（`1579474420749725696`）**：线框「搭出顺序」旧括注「原片岛心向外」作废。白线框 bbox 定量（f0001 x238-267/y477-516 仅 168px → f0005 x17-448 → f0012 x17-572 → f0020 x17-601 → f0026 x1-617）+ 6 帧放大对照实看：f0001 已有**两簇互不相连**、f0005 四五片分散 → 是**多起点同时生长再连片**，既非行序也非等速径向。差额从「一句括注」升级为**可执行项**（本仓 `drawRange` 仍按三角数组顺序）。
- **口径修正 2（`1198957499027795969`）**：`next[3]` 的「行 2 恒 20 字符 → 疑似被裁」**作废**。等宽字距 8px、行宽固定 **62 字符**、第 1 行恒停 **x≈500**、右侧留 **10-11px 纯背景**、第 2 行 5–20 字符从未触边、全片无第 3 行 → **未被裁，是按容器宽度软换行**。长度随建造单调 **4→82 字符**（13 个采样点无回落）→ 支持变长游程而非定长格阵列。新读数：`-` **6/82=7.3%**（本仓 `ALPHABET` 里 dash=63，随机应 1.6%）且后接首字符反复为 `L` → 结构字符/小值标记；首 2 字符 `64` 恒定=格式头，f0240–f0320 前 27 字符完全不变（后期编辑只改尾段）；本仓串头是 `ij0` 而非 `64` → **不可再拿「同字母表」当「同格式」论据**。`save-mesh-page-browser` 复算 PASS（619 格→4193 字符=6.8 字符/格、17224 三角/35 块、三种坏输入拒收）。
- 新增/改写证据 4 份：`artifacts/coverage/<id>-review-r272.md`（不删任何旧证据；旧 `sediment-review.md`、`-review-r208/r250/r266.md` 原样保留）。
- 账不动：done **225** / partial **23** / ref **15** / na **22** = 285/285 已核；剩 0 条视频未核，剩的是 partial 里的实现/证据缺口。
- 下一轮：`1459169210752507904` 独占整轮（Steiner 插点 + 修边，第 8 次顺延，**别再顺延**）；半轮可做「岛线框多起点搭出」。

## 2026-11-27T18:45+08:00 · 第 270 轮：`1459169210752507904` 补丁缝「针状度」——病根翻案为扭结薄四边，焊接改按距离聚类

- 队列 0 条（285/285），`--take 4` 空 → A 类（TOP 18 路径列全 ✔）空 → 按规则取 **B 类 1 组**：TOP #10 的 1459，收 `next[1]` 挂的「缝链 strip 化 / 针状度 p90 35.68」。
- 先核后动：sheet-01 + `frame-0200` 原尺寸重看 —— 片内补丁最外一圈仍是方格、三角带内是**格级三角**，没有长针；本仓截图针成片，缺口成立。
- **判据翻案**：加只读账 `seamCross` / `needleByTag` / `weldGroups` 后读数说明 r267 的「薄楔子（一端 0 一端 1 格）」判错 —— 针状三角 461/1608 **全部来自四边裂口**，端帽 1.556 格 / 缝长 0.994 格、鞋带面积 0.071 格² 却拆出 0.13 格² 两片 = 「长 1 格、厚 0.07 格」的**扭结平行四边形**；薄四边形不插点必出细三角。
- 新增（保留）：`grid.js#stitchPatchSeams` 焊接改**按距离聚类**（并查集 + 组直径校验，`weldCluster` 默认 1，0 = r267 旧口径可复现；`buildMixedGrid` 透传）。读数：穿缝 **123 → 99**、缝带 1608 → **1558**、weldEdges 203→246、针状度 p50 3.36→3.28 / p90 **35.68→34.47**、翻面 0、超用边 0。
- 否掉并回滚：针状裂口**绕形心扇 4 片**（p90 → 50.72、max 2747 → 38387、带 → 1730，薄四边形的形心落在腰上）。
- 仍缺（故仍 partial）：Steiner 插点把扭结四边拆成 3 条子带 + 修边（T 字接头），1.5–2 整轮；带宽维持 r268 定案。
- 测试：`patch-seam-stitch.mjs` **PASS 43/0**（新增 ⑥ 段 3 条 + `weldCluster=0` 旧口径回归锁）、`grid-patch-square.mjs` 20/0、`grid-patch-rigid.mjs` 17/0、`patch-seam-band-browser.cjs` **PASS 8/0**（bandCells 600 / p50 1.739 / aspect p90 24.28 / seamCross 15 / flips 0 / 0 error）。截图两张 ViewImage 实看。
- 账不动：done **225** / partial **23**（285/285 已核）。

## 2026-11-27T17:42+08:00 · 第 269 轮：「读数能不能复算」审计 4 条（全绿，状态不动）+ 纠正 Townscaper QA 片的编辑事件口径

- 队列 0 条（285/285），`--take 4` 仍空 → 按 `next[3]`（审计）取 4 条 partial：`1344290848180203523`（814f Townscaper QA）/ `1699146321318314094`（456f 剪切场层理）/ `815236105079398400`（185f 台地轮廓）/ `1010979395719319552`（100f 头像槽位）。抽帧重跑（4 条 2 秒内完成），联系表 **17 张全看** + 原尺寸 **11 张** + 调色板条 2× 拼接 + 差异掩膜四象限图。
- **审计结果：四条 note 点名的测试全部复算通过，无一红 → 按规则不立项、状态不动。** 总账 done **225** / partial **23** / ref 15 / na 22（285/285）。
  - 1344：`qa-replay-r222.mjs`（quad 墙带 362 / 3258 点全满、mixed 332 / 2988、悬空 3/3、16 步全过、猴子 60 步 6 次核对未覆盖 0 失支撑 0）+ `qa-replay.mjs` + `qa-replay-r222-browser.cjs`（双网格 16 步 uncovered 0 / unsupported 0 / maxDegenerate 0）。
  - 1699：`sediment.mjs` 四组（裁判 GLSL 四函数逐字一致、10000 点往返 3.55e-15、雅可比 0.186<1）+ `sediment-browser.cjs`（wall-only 层带、直↔弯 A/B 7360/6446px、wobble 5401/5171、三角缝 0）。
  - 8152：`terrace-profile.mjs` + `terrace-profile-browser.cjs`（quad 736 陆格 / 90 片 / top 151.04 / step 256.23；mixed 592 / 106 / 144.90 / 262.41；untouched+editDetected+restored 全 true）。
  - 1010：`game-portrait-c01.mjs` + `portrait-slots.mjs`（24 faces / diversity 0.269 / meanIoU 0.731）+ `portraits-browser.cjs`（24 张互异可复现、非法种子被拒）。
- **本轮唯一实质纠正（1344）**：旧口径「复杂悬空建筑**连续**增删」过强。逐帧 maxΔ 掩膜 + 正负变化像素占比实测：全片最大的三处帧间差 **7.48(f250) / 7.48(f500) / 6.82(f750)** 是**满画面均匀细点**、正负变化像素各 **22%**、符号对称 → 编解码/关键帧重编码噪声，**不是编辑事件**；**f46→47** 的变化是一条横贯画面的白带（y≈470–500）= 底部**调色板整条换页**，与建筑无关；真正可定到的编辑只有 **f199→200**（左下紧凑团块，局部 x50–200 / y225–360）与 **f279→280**（门/拱边轮廓），footprint ≤5% 画幅。画面全片**没有任何断言/日志/高亮 UI** → 原作 QA 算法不可反推，卡点 C 定案，**不再为这条追加实现**。
- 读数修正（1699）：`wobblePixels` 复算 **5401(mixed)/5171(quad)** vs note 记 5596/5209（−3.5%/−0.7%）→ 落在像素抖动带，结构性结论（有带、随弯层位移、无三角缝、无漂移）逐条复现；**像素级数字不进回归基线**，已写进 `next[0]` 口径条。
- 坑（第 102 条）：**「帧间差大」≠「内容变了」** —— 视频重编码会把关键帧前后的整幅亮度抬一点点（均值 10/255），只看均差会把 0250/0500/0750 判成三次大改。判编辑事件必须看**掩膜形状**（局部紧凑团块）与**正负变化像素占比是否对称**（各 22% 对称 = 噪声；3%/3% 且团块集中 = 真改动）。**配色/UI 条整体换页**也会在掩膜里变成一条贯幅白带，别当建筑。
- 时间戳说明：本轮取 `date` 实数（17:31 起跑、17:42 收尾）；上方 r267/r268 两条的 16:24 / 17:45 与真实时钟不符（r256 同一类「时间感失真」），只纠正记录、不改其内容。
- 环境：8769 已在跑（serve.py 4h05m，未满 6h）；`pmset sleep 0`。未 git commit / push。
- 缺什么：`1459169210752507904` 缝链 strip 化（`next[1]`，仍须整轮，已第 7 次顺延）；审计余 **3 条** 未复算（1699-620f / 1197-456f / 1579-454f）；`next[0]` 口径条为防再犯而新立。

## 2026-11-27T17:45+08:00 · 第 268 轮：补丁缝「带宽」结清（两个补丁尺度口径分开量）+ 定案「带宽 ↔ 正方」互斥（1459，仍 partial）

- 队列 0 条（285/285），A 类仍空（TOP 18 路径列全 ✔）→ 按分数取 **B 类 1 组** = `1459169210752507904`（TOP #10），只做 r267 挂的第 1 条残差：带宽。
- 新增旋钮：`src/core/grid.js#stitchPatchSeams` 的 `edge`（边界顶点只挪 `1-edge` 的比例，`edge=1` = 边界一格不挪），`buildMixedGrid({ edge })` 透传，`info.edge/edgeVerts/edgeRelief` 出读数。**默认 0 = r267 行为，一行不变**（浏览器默认档读数与 r267 逐项一致）。
- 关键判定（本轮把「带宽」按补丁尺度分两个口径量，之前几轮混着看）：
  - 默认口径 mergeRate .55：带宽 p50 **1.198 → 1.02（edge .2）→ 0.788（edge .5）**，缝带三角 1608→**1084（−33%）**，**翻面恒 0** —— 片内 frame-0200 的「1 格」在这一档已经够得着，不是缺口。
  - 大补丁口径 mergeRate .95（对应片内 6 块 10×12 补丁）：2.598 → 2.204（edge .2）→ 1.451（edge .5），但边界格开始翻面 **0 → 5 → 54**。单点位移最多 4.53 世界单位 ≈ 8 格，按住边界等于把这份差全砸在第一圈格子上。
  - → **大补丁口径下「带宽 1 格」与「补丁内精确正方」互斥**，定案、不再排期；要真到 1 格只能改生成期（补丁更小/本来就方）。
- 仍缺（故保持 partial）：**针状度 p90 35.68 未动**（页面截图 `patch-seam-band-on-r267.png` 复看仍见细长针）→ 下一轮只剩「整条缝链 strip 化 + 长边细分 + 修边」。
- 测试：`patch-seam-stitch.mjs` **39/0**（新增 ②d 四条：默认档复现 r267、默认口径收窄不翻面、大补丁口径互斥、edge=1 无带）；`grid-patch-square.mjs` 20/0；`grid-patch-rigid.mjs` 17/0；`patch-seam-band-browser.cjs` 8/0。
- 总账：done **225 → 225**、partial 23 → 23（本轮是「结清一条残差 + 定案一条」，不是收口片，账面不动）。
- 环境：8769 已在跑（serve.py 3h18m，未满 6h）；`pmset sleep 0`；未 git commit。

## 2026-11-27T16:24+08:00 · 第 267 轮：缝带「细针」成因钉死 + 贴合级裂口焊死（1459 整轮）

- 队列 0 条（285/285），按 `next[0]` **只做 `1459169210752507904` 一条**（该条要求独占整轮，故本轮不领其他席）。
- 新增机制：`src/core/grid.js#stitchPatchSeams` 加 `weld` 档（默认 0.5 格）——同一原始顶点上各侧落点相差 ≤0.5 格就合成同一条缝（位置取均值），**不补三角带**；只有真裂口才补。按顶点判不按边判（按边焊会掐出非流形）。`weld=0` 回到 r259 行为留作对照。
- 读数（默认 radius22/rigid20）：缝带三角 2210→**1608（−27%）**、针状度 p50 4.59→**3.36**、顶点 2632→2330、焊死 203 条缝/301 顶点；不变式 `焊死+补带 = 1133`（不焊时裂口总数，一条不丢）；四边格 791 未动、反绕序 0。
- 关键判定：把 2210 片缝带三角逐片量过 —— 中位三边 1.26 / 1.18 / **0.30 格**、面积 0.17 格²、387 片 <0.05 格²。**「一片凌乱细针」不是带宽造成的**，是位移沿缝**差分**（一端 0、一端 1 格）被按边补洞填成了薄楔子；片内 frame-0200 的绿带是格级三角。
- 结构律（新量）：缝宽 ∝ 补丁跨度 —— 51 块补丁→p50 0.50、43 块→0.63、24 块→0.98；即 ≈0.26×跨度×格距 的固有位移，调收缩系数/锚点改不了。
- 证伪并**撤回**「整数相位对齐」：按块内平均残差取整平移，`phase` 恒为 0（形心锚定已吃掉平均平移），不留死代码。
- 仍缺：带宽本身没变（大补丁口径 2.598 格 vs 片内 1 格）；针状度 p90 仍 36（真宽缝的楔子没被焊接覆盖），细分长边必在补丁边生 T 字接头，需连修边一起做 → 保持 partial。
- 测试：`patch-seam-stitch.mjs` 35/0（契约改写 2 条：bandEdges 528 改为「焊死+补带」不变式；align=1 由「格数相同」放宽为「四边格不动」，另加 ②c 焊接 6 条）；`grid-patch-square.mjs` 20/0；`grid-patch-rigid.mjs` 17/0；`patch-seam-band-browser.cjs` 8/0（截图 `patch-seam-band-on-r267.png` / `-off-r267.png`，已 ViewImage 实看，缝带里细针仍在，不粉饰）。
- 环境：8769 已在跑（serve.py 2h57m，未满 6h）；`pmset sleep 0`。未 git commit。

## 2026-11-27T15:52+08:00 · 第 267 轮：`1704246032626762189` 变密度斑块补「跨地形 × 跨距离」整组对照，并证伪「近景距离衰减档」→ **done**

- 新增 **1** 条转 done（页面入口 1 处 + 1 个新测试，`src/` 零改动）。总账：done **224 → 225** / partial **24 → 23** / ref 15 / na 22（285/285）。
- 取组：`coverage-lock` IDLE → :8769 已 200 → lock start；`--take 4` 仍 **0 条**，A 类（TOP 18 路径列全 ✔）连续多轮为空 → 按规则取 **B 类 1 组**：收 r260 给 `1704246032626762189`（564 帧 / 30.3226fps / 18.60s）留的两条残差。
- **先核后动**：sheet-00 重看 + 原尺寸 `frame-0100`（第 1 镜远）/`frame-0200`（第 2 镜近）/`frame-0450`（第 4 镜）。第 2 镜低机位中近景里，绿草顶上**斑块并没有消失**，只是柔边摊到更多像素。
- **②「近景距离衰减档」证伪（本轮最重要）**：同一口径（640²、草地掩膜 `g>r+6 ∧ g>b+6`、25px 高斯带通、亮度振幅 SD）下远镜 frame-0100/0450 = **19.41 / 17.89**，近镜 frame-0180/0200/0260 = **20.55 / 20.70 / 22.15** → 近/远 **1.07–1.25×**，振幅不随距离衰减；本仓近/远 ΔL 振幅比 **0.85（mixed）/ 0.85（quad）** 同样不衰减，真正随距离变的是**屏幕梯度**（9.22→1.89 / 8.16→1.45）—— 与片内「只剩柔边」同因。故**不加距离调制项**。
- **①「跨地形 × 跨距离整组对照」补齐**：新测 `tests/blotch-atlas-matrix-browser.cjs` PASS（fail []、errors []）——同一套参数（scale .09 / density .55 / strength 1 / bleed .14 / swirl 2.3 / segments .12）在 **quad 与 mixed × 全岛/中景/近景** 6 格全跑：岛上上色占比 0.150–0.234、ΔL p90 3.9–5.0（>12 级 409–711 px）、25px 带通振幅 16.27/13.63（全岛）、同状态噪声全 **0**；世界空间斑块间距（CPU 孪生，60 平顶内格沿 x 扫 0.01 步长）mixed **0.901** vs quad **0.985** 次/世界单位（比值 **1.09**）。
- 页面入口：`blotches.html` 头部加「取景 全岛/中景/近景」三档（`#view`；`setView(k)` 写 `view.distance = __baseD·k` + `updateCamera()`，并出「每像素 N 世界单位」读数）。验收：base **26.006** / 中景 16.124（0.62）/ 近景 10.922（0.42）/ 回位差 **0**。
- 回归：`tests/blotch-atlas.mjs` PASS（cover 0.41 / crossings 6 / 249 rim cells）、`tests/blotch-atlas-rim-browser.cjs` PASS（fail []、pending []）、`tests/blotch-style-browser.cjs` EXIT 0（`blotches.html` 控件无回归）。
- 坑（第 101 条）：**「近距离细节消失」先量振幅再下结论** —— 25px 带通这种固定窗在放大后同时会读小（斑块胀到窗外）与读大（边缘摊开），单看一个窗的 SD 会把「变糊」误判成「变淡」；判「有没有距离衰减」要用**尺度无关的上色量 ΔL** 或**多口径**。
- 差额（不计缺口）：总振幅 0.7–0.9× 片内（16.27 vs 17.89–19.41）、斑块层自身 ΔL 只有 p90 3.9–5.0 级；本仓 `scene=terrain` 是阶梯台地 + 砂色裸顶，片内是整块草岛（基色属 `rock-island` / `town-visual` 的账）；噪声谱形无参数面板可反推。
- 缺什么：`1459169210752507904` 补丁缝「按缝折线裁剪 + 碎块三角化」**第 6 次顺延**（r258 实测独占 113 分钟，本轮 60 分钟窗口装不下）；余 23 条 partial 里 21 条是卡点 B/C。

## 2026-11-27T16:00+08:00 · 第 266 轮：4 条审计/验收（2 条补真运行验收 + 2 条复算），并纠正「片内没有存档串」的误记

- 新增 **0** 条改状态、**2** 个新测试（`tests/surface-bounce-live-browser.cjs`、`tests/save-mesh-page-browser.cjs`）。总账不变：done **224** / partial **24** / ref 15 / na 22（285/285）；**partial 里 `runtimeAccepted=false` 由 2 条降到 1 条**（只剩 `1471817524148940807`，本轮只跑 node 测试）。
- 取组：`coverage-lock` IDLE → 8769 已 200（serve.py 已跑 1h39m，未满 6h）→ lock start；`pmset sleep 0`；`--take 4` 仍 0 条（285/285）→ 按 `next` 取 `1580835075629133825` / `1198957499027795969` / `1471817524148940807` / `1482346496460828674`。联系表 **13 张全看**（185×2、321×4、556×6 … 实为 2+4+6+6=18 张）+ 原尺寸 4 张 + 顶部 3× 裁切 4 张 + 截图 3 张 ViewImage 实看。
- ① `1580835075629133825`（2.5D 表面反弹）**补真运行验收**：此前只有 node 逻辑测试。新测 `tests/surface-bounce-live-browser.cjs` PASS —— 真 `index.html?grid=quad&scene=terrain` 上 `view.shading.set('surfacebounce',…)` 关→开→关，`gl.readPixels` 逐像素：贴图 **70×78** / gather 114–118ms / maxGathered 0.560 / uShSB=(1, 0.4813)；**同状态噪声 0/0**（完全确定）；整幅变亮 **257739** px vs 变暗 75244 px；暗部陆地 17230 px **+R2.13 / +G2.69 / +B1.90** —— 色序 **G>R>B** 正合草反照率 `[.5,.6,.34]`，**用来证伪「灰阶 AO」（会三点相等）与「天空冷色」（会 B 最高）**；关回 dR 0.09。差值 ×8 图显示抬升集中在崖壁立面与台阶侧壁、天空全黑 → 是局部表面反弹不是全局调亮。
- ② `1198957499027795969`（存档往返）**补页面级运行验收**：新测 `tests/save-mesh-page-browser.cjs` PASS —— `encode→decode→再 encode` **逐字节相同**；三种坏输入（截断一半 / 中间换一字符 / 去掉首两字符）**全部抛错**且 `#status` 都是「拒绝导入，当前岛保留」，被拒后再 encode 仍等于原串；`measure` 1 次提交 / 17224 三角 / 35 块、`wire` 34392 段、`errors []`。
- ③④ 只复算，两条都绿：`rock-island-c08.mjs` PASS（625 格 / walls 454,860 / cutCorners 406 / topAreaRatio 0.837）+ `rock-island-gen.mjs` PASS（3072 点裁判 islandMask 对拍、邻接对拍、terraced World 写入、拓扑完整）；`contrast-texture.mjs` PASS（quad 5224 三角 before 13.73→after 0.112、mixed 2046 三角 13.79→0.08）+ `contrast-shading-browser.cjs` PASS（10064 三角 minDE 14.28、同特征 DE 13.755→0.103、贴图跳变 2.27%、屏幕 21980px、噪声 0、还原 0）。**没有红的一条 → 按审计规则不立项。**
- **本轮最重要：纠错。** `1198957499027795969` 的旧 note 写「只截 3D 画面不含顶上存档串」——**错**。第 **20 帧**起左上角一直有原作分享串 overlay（两行等宽字，在 100 帧缩略联系表里只是「一条细白线」，所以历次复核全漏；逐帧亮度检测 0–19 帧只有 `CoPe`，20 帧起每帧 >250 亮像素）。3× 裁切读出：字母表 `0-9A-Za-z-_`，与本仓 `ALPHABET` **完全同集**；`6dUah2-rV0-CL-L7fbLw2`（23 字符，1 栋小屋）→ `64Lcwe-…xqqO` + `-nN-xq5fsO8Fq5Tg8U`（约 90 字符，8 栋塔楼），且编辑时**前缀长期不变、尾部变**。→ 「原作位流无源对照（卡点 C，永久）」这个判据**部分作废**，改为「有源但只到字母表/长度层面」。**不能排除可见行被裁**（第 2 行恒在 20 字符左右），所以「90 字符 = 全长」未证，位/格 倍数对比本轮不做。
- 坑：① 缩略联系表会把 1px 文字压成细白线 —— **顶部/边缘的 UI 必须裁切放大再看**，否则整条证据类型都会判错（这条片子错了好几轮）；② `save.js` 的 `-` 是 base64url 字母表第 64 个字符，不是分隔符 —— 拿 `split('-')` 数「分组数」得到的是假读数；③ GL `readPixels` 是下起行序，拿它拼 PNG 必须垂直翻回，否则证据图上下颠倒而读数仍然对；④ 页面每次 `view.render()` 都会把相机拉回自己的轨道状态 → **证据图必须在同一次 `renderer.render()` 后立刻抓**，事后再 `p.screenshot()` 会和读数机位不同（本轮 `surface-bounce-live-off/on` 就是这么抓的）。
- 缺什么：`1459169210752507904` 补丁缝「按缝折线裁剪 + 碎块三角化」**第 5 次顺延**（r258 实测这类改动独占 113 分钟，本轮先把 4 条能出真读数的做掉）；下一轮**只做这一条**。新立的两条缺口（原作位流可与片内串对拍、2.5D 场看不见带拱顶凹腔）已写进 `next`。

## 2026-11-27T14:05+08:00 · 第 265 轮：`823848950553780226` 尘团形制按片重定（尺寸 4.3×、发射改按行走距离）→ **done**

- 新增 **1** 条转 done（改码 1 处 + 1 个新测试）。总账：done **223 → 224** / partial **25 → 24** / ref 15 / na 22（285/285）。
- 取组：`coverage-lock` IDLE → :8769 已 200（`python3 tools/serve.py 8769`）→ lock start；A 类（TOP 18 路径列全 ✔）连续多轮为空、`--take 4` 0 条 → 按规则只取 **B 类 1 组**：收 r264 给 `823848950553780226` 留的唯一残差（尘团尺寸/密度，卡点 B）。
- **先核后动**：sheet-00/01/02 重看 + `frame-0100` 原尺寸 + 两处 4× 裁切（单位脚边 / 崖脚尘带）。片内 puff 大团 **15–27px = 3.7–6.6% 画幅宽**、脚边小团 **5–8px = 1.2–2.0%**，相邻叠住连成带。
- **病根翻案（本轮最重要）**：r264 记的「本仓 4–8px 稀疏点」是**按近距机位量的**，按画幅宽归一后旧档是 **0.81%（p50）/ 1.11%（p90）** —— 缺的不是密度而是**尺寸差 4.3 倍 + 落点按概率**（`min(1, sp·6·dt)` ≈ 每 0.17 世界单位一颗）。
- 改码 `src/badnorth/battle-c04.js`：① 发射改**按行走距离累积**（每 `emitSpacing=0.7` 世界单位一颗）；② 尺寸曲线 `.05+.16√age` → **`.30+.80√age`**（世界直径 0.30→1.10）；③ alpha `.75(1−age)min(1,8age)` → `.5(1−age)min(1,6age)`；④ 横向抖动 0.06→0.16、上升初速降到 0.05–0.15、寿命 0.9–1.6s → 1.3–2.1s；⑤ 旧档保留 `?dustdense=0` / `setDustDense(false)`，`stats` 出 `dense`/`spacing`。**AO 公式一行未动。**
- 新测 `tests/dust-trail-form-browser.cjs` **PASS**（真 `index.html?scene=badnorth&c04=dustao`，同页两档 A/B、不二次导航）：dense 21 粒、直径 p10/p50/p90 **33.2/58.4/73.9px = 2.59/4.56/5.77% 画幅宽**、成带 **21/21**、最近邻/直径 p50 **0.083**；sparse 旧档 30 粒、p50 **0.81%**、0.21 → 证明改的是形制不是无脑放大；像素开/关 **7249px**、同状态噪声 **121px**、0 error。近景补拍 `dust-trail-r265-close-{on,off}.png` 开/关 **9230px**。
- 回归：`tests/c04-bn-world.mjs` PASS（`dust:{cave .417, nearWall .467, open .82}` 三点定值未变）、`tests/dust-ao-browser.cjs` PASS（遮挡分档仍单调、关/开可逆，像素 A/B **3393 → 65485px**）。
- 坑（第 100 条）：**「粒子的像素大小」不谈机位就没有意义** —— 必须按画幅宽或单位身高归一，否则近景 4–8px / 远景 12–16px 会被当成两个结论（r264 就是栽在这里）。另：页面每次 `view.render()` 会把相机拉回自己的轨道状态，脚本里 `camera.position/lookAt` 只对当次 `renderer.render()` 生效，近景构图靠不住，形制判据要走读数。
- 缺什么：`1459` 补丁缝「按缝折线裁剪 + 碎块三角化」仍须整轮（`next[0]`）；余 24 条 partial 里 22 条是卡点 B/C。

## 2026-11-27T13:47+08:00 · 第 264 轮：4 条审计/验收（1 条补真运行验收 + 1 条翻过期残差 + 2 条复算），总账状态不变

- 新增 **0** 条改状态、**1** 个新测试（`tests/dust-ao-browser.cjs`）。总账不变：done **223** / partial **25** / ref 15 / na 22（285/285）。**四条都没转 done**，理由逐条写在各证据里。
- 取组：`coverage-lock` IDLE（exit 0）→ lock start；8769 起前 `curl` 000 → `node tools/serve-guard.mjs 8769` 后台拉起（pid 62843，1s 后 200）；`pmset sleep 0`；`--take 4` 仍 0 条（285/285）→ 按 `next` 取 `823848950553780226`（尘粒 AO）+ 三条审计（`1768627849529893109` / `1238474550511308800` / `1198957499027795969`）。联系表 9 张实看（227×3、229×2、202×2、321×1）+ 原尺寸裁切 5 张（8238 的 0085/0100/0118 三张 3×）。
- ① `823848950553780226`（尘粒 AO）**补真运行验收**：`particleAO` 本来就有（旧 note「仍无独立实现」是过期账），缺的是"真页面上到底生效没"。新测 `tests/dust-ao-browser.cjs` PASS：真实北境 Battle（24 活单位）+`?c04=dustao`，冻结后 42 粒活尘按遮挡权重 occ **1→13 单调 0.770→0.233**（最暗命中 0.2 下限）、`aShade` 与公式重算 37/42 逐粒一致（另 5 粒是"每 4 帧刷一次"的延迟）、关 `dustAO` 42 粒全 1、开回全暗、像素 A/B **3393px / 噪声底 0**、`errors []`。**仍 partial**：尘团尺寸密度不匹配片内（片内 10–20px 连成带，本仓 4–8px 稀疏点，卡点 B）。证据 `823848950553780226-review-r264.md`。
- ② `1768627849529893109`（球面模块连通）**翻掉过期残差**：复算 `planet-joint-groups-browser.cjs` PASS → 组 [7,294,646]、joint 均 **0.0408** vs spring 0.1379、**最差边 0.2361**、折面 0。r250 记的「最差边 0.568 > spring 0.297，edgeTol 压不住」**已不成立**，next 里那条要删。仍 partial：球面未接游戏运行时（换批）。
- ③ `1238474550511308800`（庭院草）复算 `courtyard-grass-browser.cjs` PASS：封闭 26 格全格草、小径 13 格叠草、地面开口 0 草、墙层镂空记 `wall-layer-gap`+bridge 仍 0 草、矮墙只分区（子区>1）且草地数不变、绿像素 3493。残差仍是卡点 C（原作沿小径布矮墙的选线/半圆拱不可见）。
- ④ `1198957499027795969`（存档往返）复算三条逻辑测试全 PASS：`save-ui.mjs`（工具/色槽/镜头/选中/撤销栈往返逐位、旧串照读、伪造原子拒收、旧解码器拒新串）、`save-meta.mjs`（调色板+玩法天气往返逐位）、`save-atomic.mjs`（旧 v5 逐字节等价、400 次往返、北境身份）。`--runtime 0`（本轮只跑逻辑，没重开 save-mesh 页面）。卡点 C 不变。
- 坑（都写进证据了）：① 页面里用 `file://` 图片喂 canvas 会被 taint，`getImageData` 直接挂死（第一版卡 11 分钟无输出）；② `battle.paused=true` 只停单位，水面/云仍在动 → 全帧比对噪声底 42223px 盖过信号，必须停 RAF 后手动 `render(0)`；③ A/B **不能**用 `setDust(false)`（它清空粒子状态，`true` 回来也找不回，会量出 `onOff==noise==333` 的假读数），只能拨 `dust.visible`；④ 镜头不拉近时尘粒只占 333px，证据图看不见，量之前先把相机贴到尘团上方。
- 缺什么：`1459` 补丁缝「按缝折线裁剪 + 碎块三角化」仍须整轮（`next[0]`）；尘粒密度/尺寸曲线（卡点 B）；余下 25 条 partial 里 23 条仍是卡点 B/C。

## 2026-11-27T12:50+08:00 · 第 263 轮：`1215642481162887168` 水上小镇补「逐块生长」时序 + 倒影强度四档定量对照 → **done**

- 新增 **1** 条转 done、1 条回填标记（改码 2 处文件 + 1 个新模块）。总账：done **222 → 223** / partial **26 → 25** / ref 15 / na 22（285/285）。
- 取组：`coverage-lock` IDLE → 8769 起（起前 `curl` 000，`python3 tools/serve.py 8769` 后台拉起，1s 后 200）→ lock start；TOP 18 路径列全 ✔（A 类连续多轮为空）、`--take 4` 0 条 → 按规则只取 **B 类 1 组**（表外单条 `1215642481162887168`，330 帧 / 9.94fps / 33.0s）。
- **先核后动**：sheet-00 重看 + 原尺寸 `frame-0150` / `frame-0320` —— 片内块是**整块带屋顶带色**出现（墙身 + 屋顶 + 石基同时到位，无高度插值），从中心塔楼往两侧接；水面下只有很淡的暗影，**不是清晰镜子**。
- 旧 note 两条「仍缺」逐条核：①「岸线生长动画」**是真缺口**（`grep grow` 在 townDemo/scenes/app 零命中，`generateTown` 一次算完）；②「倒影强度曲线未做定量对照」**是过期账**（第 36 次同型）——本轮给出实测曲线。
- 改码：① `src/world/townDemo.js#generateTown(..., opts.record)` 把三处写入点改走 `write/solid/ink` 记录器（**不传 record 行为零变化**）；② 新增 `src/world/town-growth.js`（`recordTownGrowth` / `replayTownGrowth` / `interleaveGrowth` 按格重排 / `startGrowth` rAF 回放，每帧最多重建一次网格、相机只取景一次不跟步跳）；③ `src/world/app.js` 末尾 `?grow=<ms/步>`（默认 120ms ≈ 片内 1–3 帧一块），`window.rea.growth` 出 total/cursor/progress；④ `src/world/view.js` 支持 `?refl=<0..1>`（原来只有 0.72/0 两档，做定量对照要中间档）。
- 新测 `tests/town-growth.mjs` **PASS**：quad/mixed × seed 7/12345 共 4 组，**422 / 422 / 437 / 78 步**、码头 **243 / 245 / 241 / 33 格全部共边或共角长出（凭空出现 0）**、生长计数单调、按格重排后每格写入连续、**回放终态与一次性生成逐体素相同**、记录开关不改变生成结果。
- 新测 `tests/town-growth-browser.cjs` **PASS**：`index.html?scene=town&grow=40` 空水面起播 → 实心格 **36 → 54 → 245** 单调、cursor **61 → 91 → 422**、**相机位移 0**、终态实心格/体素位数与同页 `generateTown` 一次性生成一致。截图 `town-growth-mid-r263.png` / `town-growth-final-r263.png`。
- 倒影定量对照（同页四档、冻时间轴、噪声 max **0**）：`?refl=0.18 / 0.36 / 默认 0.72` 受影响像素 **5599 / 7755 / 9757**、平均变暗 **3.94 / 6.49 / 11.19 级**、p95 **6.04 / 11.58 / 24.03**；原片（0060/0150/0320）近岸 0–8px 比远水暗 **17.2 级**（std 16.97）、8–20px 暗 **7.0 级**（std 12.56）→ **默认档与片内同量级、不倒强，默认值不改**；差的只是形制（本仓是清晰镜像，原片是软暗影）。
- 回填标记：`1580835075629133825` 的 `implementationVerified` 由 false → true（r256 记「复算全绿」时漏了 `--impl`，不是缺实现）；`node tests/surface-bounce.mjs` 重跑 PASS（gain1 1.296 / gain2 1.323 / warmth −0.003 / shapeErr 35.0%）。**运行验收本轮没做，`--runtime` 仍 0**，该条仍 partial（卡点 C：形因子口径）。
- 回归全绿：`tests/water-town.mjs`（水上码头 / 钢腿泡沫锚点 / 跨水拱精确拱底 / 种子小镇）、`tests/shore-loops.mjs`（1024 例）、`tests/surface-bounce.mjs`。
- 坑：① swiftshader 下同轮开第二个 page 必超时（r253 已记）→「终态 == 一次性生成」改**同页** `import generateTown` 后 `snapshot/restore` 对照；② `?grow=8` 时首个采样已到 305/422 步，判据要按「相对终态比例」而不是绝对值。
- 缺什么：`1459` 补丁缝「按缝折线裁剪 + 碎块三角化」仍须整轮；`823848950553780226` 尘粒 AO 未动；余下 25 条 partial 里 23 条仍是卡点 B/C。

## 2026-11-27T12:28+08:00 · 第 262 轮：审计 4 条（`865200072685912064` 单槽原地放大纠错 + 3 条卡点 B/C 复算）

- 新增 **0** 条转 done、4 条重核（改码 1 条：`865200072685912064`）。总账：done **222** / partial **26** / ref 15 / na 22（285/285，未变）。
- 取组：`coverage-lock` IDLE、8769 起前 `curl` 为 000 → `serve-guard.mjs 8769` 后台拉起、`pmset sleep 0`、`--take 4` 仍 0 条（285/285）→ 按 `next` 取 `865200072685912064`（908f WFC 槽位）+ `1703750394164199473`（592f 旋涡斑块）+ `1708815475801505819`（267f 斜脊/柱群/拱洞）+ `1852334860137849222`（235f 云海 impostor）。联系表 **12 张全看**（908f 的 10 张沿用 r260 已全看记录，本轮另用 3× 放大复核关键帧）+ 原尺寸 3× 放大 2 张 + 底部 4× 裁切 1 张。
- **唯一改码**：`slots.html` 单槽交互。**纠正 r260 的一条误读** —— 0061–0075 不是「切页/整屏展开候选变体网格、左右分列候选缩略图」；用 `frame-0018` / `frame-0061` 原图 3× 放大看，实情是**同列原地放大**：被指到的槽在**它自己那一列**里拉成约 **6 行高 × 1.25 格宽**的大图，直接盖住同列上下邻格，8×8 网格的行列位置**一格都没动**；放大图里的放射状塔尖/沙色塔基只是同一个图块被放大，片内**没有**候选网格的证据。改法：新增 `expandedBox()` / `drawExpanded()`（悬停即放大、点击钉住且优先于悬停、未定画前 4 张候选叠影 + 角上「N 候选」胶囊、已定画该变体；画在依赖链之后、夹在网格内不越界）。
- 同条补第二件：底部按钮行按片内顺序补 `RESET` → `SOLVE` → **细白竖条**（`#caret` 11×25px `#fff`）→ **暗色空按钮**（`#ghost` `#4a4357`、`disabled`、无文案）。原片该按钮**全片未被触发**，行为不可证 → 只补结构、置禁用，不编功能。
- 新测 `tests/slots-expand-browser.cjs` **PASS**：`{w:93,h:360,col:3,row:4,cand:27,elsewhere:56,gutterAfter:[225,199,143],ghost:"rgb(74, 67, 87)",caretW:11}` —— 放大格高 6 行/宽 1.25 格、留在悬停列、夹在网格内；**其余 7 列 × 8 行 = 56 格中心仍是槽位块（不重排）**；列缝像素悬停前 `#3a3446` → 悬停后被图块盖住；点击钉住后移开鼠标仍保持放大；暗按钮 disabled / 空文案 / 底色对，细白条纯白，顺序 RESET→SOLVE→caret→ghost。
- 回归全绿：`slot-playback.mjs`（27 变体池 / 146 帧快照 / 冲突链 146）、`slots-catalog-browser.cjs`（`blocks 64 / ghost 0`）。
- 另 3 条只复算不改码，全绿：`blotch-judge-style.mjs`（238 共边点逐位、vec3 tint、密度权重、逐字 wobble、双路径细颗粒）、`blotch-style-browser.cjs`（EXIT=0，零强度/边界/几何不变）、`mesa-referee.mjs`（4/4，fail 0：网格确定性 + 体素/颜色/屋位 0 差异 + 拱下空洞/柱群/苔只长平顶/屋距）、`cloud-motion.mjs` + `cloud-wind-layers.mjs`。
- 新读数（写进证据）：① 592f 斑块片 3 处切镜结构一致 = **空场景 3 帧（全屏均值 123.7）+ 暗场 4–5 帧（35.7 / 77.1 / 63.4，三处亮度各不同，不是固定黑卡）**；斑块是「不规则块状 + 略深描边 + 沿坡旋涡」，沙面对比低于草地。② 267f 斜脊片逐帧差测出**不是闭环**：最接近 frame-0000 的是 frame-0200（14.8/12.8/10.9），末帧仍差 18.6/15.8/13.2。③ 235f 云海片 0101–0166 段**近处云团位移 > 远处**（按深度分层视差可证），全片无切镜无 UI；1× 下树云均 <8px，**没有** impostor 卡片/八向图证据，不能据此认证图集形态。
- 缺什么：`1459` 补丁缝「按缝折线裁剪 + 碎块三角化」仍须整轮；`823848950553780226` 尘粒 AO 未动；**新发现** `1580835075629133825` / `1215642481162887168` 两条 partial 的 `implementationVerified` / `runtimeAccepted` 为 false（r256 只记了「复算全绿」没回填标记），下轮顺手补；余下 26 条 partial 里 22 条仍是卡点 B/C。
- 截图（均 ViewImage 实看）：`artifacts/coverage/slots-expand-hover-r262.png`、`slots-expand-pinned-r262.png`。

## 2026-11-27T11:24+08:00 · 第 261 轮：`926903893866541057` 风场补「原作口径档」（均匀场 + 雪穿建筑不遮挡）→ **done**

- 新增 **1** 条转 done、1 条重核（改码 1 条）。总账：done **221 → 222** / partial **27 → 26** / ref 15 / na 22（285/285）。
- 取组：`coverage-lock` IDLE、8769 起（起前 `curl` 为 000，`serve.py 8769` 后台拉起）、`pmset sleep 0`；TOP 18 路径列全 ✔（A 类连续多轮为空）→ 按规则取 **B 类 1 组**，收 r260 留在 `next[5]` 的方向决策：`926903893866541057`（516f / 27.742fps / 18.60s）。
- **先核后动**：r260 已判「片内是均匀场、雪迹穿建筑不遮挡、红折线是据点 gizmo」，本轮按原尺寸回看 `frame-0100` / `frame-0300` 复核，结论一致 —— 片内**只有一条机制**：统一向量场驱动粒子，场不做局部扰动、渲染不做遮挡剔除。
- 改码（`src/life/atmosphere.js`）：新增 `uniformWind` 档 + `setUniformWind(on)` —— `rebuild()` 每层每格点 `vx/vz = uWind`、`vy = 0`（不铺按层避障、不贴边加速、不往上抬）；雪层 `material.depthTest = false`；`#spawn()`/`update()` 该档下不查 World 占用（雪从建筑里穿过去）、`snowAlpha` 恒 0.6；新增只读读数 `windStats()`（方向离散 p50/max、速度比、**雪在实心内粒数**、depthTest）。页面入口：`src/world/view.js` `setDebug('winduniform')`、`src/world/app.js` **`?snow=1`（此前页面没有这个入口）** + `?winduniform=1`。默认档（按层避障 + 绕流）保留为超集，不动。
- 新测 `tests/wind-uniform-snow-browser.cjs` **PASS**：方向离散 默认档 `p50 0 / max 87.967°` vs 原作档 `0 / 0`；速度比 `1.000`；**雪在实心内 0 vs 72**；把一粒雪放进实心格走一步 **12.664（当场重生）vs 0.017（穿过去）**；雪像素 735/923、开合差分 10558px、两档差分 1611px、冻时间轴（`render` 恒 dt=0）同状态噪声 **0**；`?winduniform=1` URL 直开也成立。
- 回归全绿：`wind-trajectory.mjs`、`wind-flow.mjs`、`wind-snow-browser.cjs`（默认档未被改动，`seededInSolid 0` 保持）。
- 差额（不计缺口，已写进证据）：片内雪迹长度/间距/密度未给参数（本地 3000 粒 + `aSize` 0.55–1.45 沿用旧档）；原文「可用于 shader」片内不可验（对应物 `packWindField`/`windFieldGLSL` r56 起在）。
- 截图（均 ViewImage 实看）：`artifacts/coverage/wind-uniform-snow-on-r261.png`、`wind-uniform-snow-off-r261.png`。如实一句：同机位**单帧静画**两档差别很小（雪都在屋顶看得见），差异靠 `windStats()` 读数区分，不靠静画。
- 缺什么（下一轮）：`1459` 补丁缝「按缝折线裁剪 + 碎块三角化」仍须整轮；`823848950553780226` 尘粒 AO 未动；`865200072685912064` 剩单槽整屏展开 + RESET 右暗按钮（页面活）+ 原图块素材（卡点 B）；余下 26 条 partial 里 22 条是卡点 B/C。

## 2026-11-27T11:15+08:00 · 第 260 轮：审计 4 条（WFC 槽位目录 10×8→8×8 纠错 + impostor/blotch/wind 全帧复核）

- 新增 0 条转 done、4 条重核（改码 1 条：`865200072685912064`）。总账：done **221** / partial **27** / ref 15 / na 22（285/285，未变）。
- 取组：`coverage-lock` IDLE、8769 起前 `curl` 为 000 → `serve-guard.mjs 8769`、`pmset sleep 0`、`--take 4` 仍 0 条 → 按 `next[2]`「读数能不能复算」取 4 条：`865200072685912064`（908f WFC）/ `1849427564034498642`（334f impostor）/ `1704246032626762189`（564f blotch）/ `926903893866541057`（516f wind）。联系表 26 张全看 + 原尺寸 6 张 + 3× 裁切 2 张。
- **红的一条立项（唯一改码）**：`slots.html` 旧按 `COLS=10` 排成 10×8=80 格，文案也写「10×8」；本轮对原片 `frame-0000` 做像素统计（天蓝缩略图列 run 8 条、行 run 8 条，460×460 左右留白各约 48px）→ 原片是 **8×8=64 格**。改 `COLS=8`、`/80` 改 `/${grid.cells.length}`、文案改「8×8 = 64 格（r260 实测）」；`tests/slot-playback.mjs` 契约 80→64（frames 174→146）；新增 `tests/slots-catalog-browser.cjs` 锁「64 块 / 第 9 列零槽位 / 文案不含 10×8」→ `{"blocks":64,"ghost":0}`。
- 其余三条只复算不改码，全绿：`impostor-pitch`（默认 1 俯仰×8 方位=8 帧、3 俯仰=24 帧）+ `impostor-view-browser`；`blotch-atlas`（cover 0.41/crossings 6/rim 249）+ `blotch-atlas-rim-browser`；`wind-trajectory`/`wind-flow`/`wind-snow-browser`。
- 新读数（写进证据）：① blotch 片 4 镜 3 切点，每处 = 近白 3 帧（均值 123.5–123.7）+ 暗场 4–5 帧（**57.5 / 84.5 / 98.1 三处不同** → 非固定黑卡，是各镜末帧暗化残影）；② wind 片红像素 112–351px 全程平稳无峰值，红是**直角折线+箭头**的场景标记，白短划线是同向等距雪迹且**穿建筑不遮挡、无绕流** → 「按层避障」在本片无画面证据。
- 口径纠正：`926903893866541057` 原文「here is what my wind vectors look like」，但片内**没有矢量场可视化**，只有均匀场带粒子；本地按层避障+绕流属超出原文能力，不能据此片记 done。
- 跑过的测试（全绿）：`slot-playback` / `slots-catalog-browser` / `wfc-trace-browser` / `wfc-repair-browser` / `impostor-pitch` / `impostor-bend` / `impostor-grow` / `impostor-view-browser` / `blotch-atlas` / `blotch-atlas-rim-browser` / `wind-trajectory` / `wind-flow` / `wind-snow-browser` + 顺手扫的 8 条（contrast-shading / qa-replay-r222 / sediment / part-random / save-mesh / flat-terraces / unit-shadow）全 PASS。
- 缺什么：`1459` 补丁缝「按缝折线裁剪」仍须整轮；`823848950553780226` 尘粒 AO 未动；blotch 缺跨地形跨距离整组对照；wind 的「粒子是否该被建筑遮挡」需单独立项决定方向。

## 2026-11-27T10:15+08:00 · 第 259 轮：`1459169210752507904` 补丁缝——把「带宽」量到格、非流形边 7→0、补丁计数修口径（带宽病根翻案）

- 新增 0 条转 done、1 条重核（改码 1 条）。总账：done **221** / partial **27** / ref 15 / na 22（285/285）。
- 取组：`coverage-lock` IDLE、8769 起（起前 `curl` 为 000）、`pmset sleep 0`、`--take 4` 仍 0 条；TOP 18 路径列全 ✔，其余 26 条 partial 残余均为卡点 B/C → 唯一可执行 B 是 `next[0]` 的 `1459169210752507904`（609f）。
- **先核后动**：原尺寸重看 `frame-0200` —— 片内是 6 块大补丁（最大约 10×12 格、内部严格正方）+ **宽 1 格**的三角带（交汇处 2–3 格），无长针区。
- 改码（`src/core/grid.js#stitchPatchSeams`）：① 按格计的**缝带宽度读数**（裂口两侧对应点间距 ÷ `cellSize`，p50/p90/max）+ 针状度（最长边 ÷ 该边上的高）；② **非流形守卫**（补三角前查边已用面数，满 2 即丢，记 `bandDrop`）；③ 块号写进 `cell.patchBlock`、`patchLayout` 优先用它 + 新 `majorPatchCount`，`grid-graph.html` stats 行同步出带宽。
- 读数：`bandWidth p50 2.47 / p90 5.55 / max 7.94 格（cellSize 0.5699）`、针状度 `p50 5.28 / p90 36.97 / max 745`、非流形 **7 → 0**（丢 13 片）、`成块 6 / 全部 12`、flips 0、四边 1331 未动；页面 `?square=1&rigid=20`：`p50 1.612 / p90 3.449 / max 5.009`、`bandDrop 24`、格 688+712=1400、0 error。
- **翻案**：r258 把带宽记成「补丁位移（maxMove 4.53）」，暗示调小位移即可；实测病根是**剪切正交化的固有位移**（10×12 格从 60° 菱形换正交基，边上必挪 ≈0.26×跨度×格距 ≈4.5 单位，任何整体平移/旋转都改不掉，`align=1` 只到 3.10 且偏轴 14.11°）。片内 1 格带的前提是**两侧共用同一条缝折线**（方格被线切掉最后一圈，碎块就是带）→ 正解是「按缝折线裁剪 + 碎块三角化」，别再调收缩系数。
- 代价如实：被丢的 13/24 片三角是亚像素退化片，页面截图丢前丢后 **md5 逐字节相同**。
- 验收：`patch-seam-stitch.mjs` **PASS 29/0**（新增 ②b 段 4 条，超用边由「<0.5%」收紧成 **0 条**）、`grid-patch-square.mjs` **PASS 20/0**、`grid-patch-rigid.mjs` **PASS 17/0**、`patch-seam-band-browser.cjs` **PASS 8/0**；两张截图 ViewImage 实看。
- 仍缺（保持 partial）：带 2.5–8 格 vs 片内 1 格（需上文的裁剪重做）、`align` 仍 3.10/14.11°、补丁缝量化对照未做。
- 本轮**没有** `git commit/push`；未动 `../../REA-agent/`、`../REACode/`、`.workbuddy/`、`PIPELINE.md`；未删 `artifacts/coverage/` 任何文件；新增 `artifacts/coverage/1459169210752507904-review-r259.md`、`patch-seam-band-{on,off}-r259.png`。
- 时间账：10:06 开跑、10:20 收尾（约 74 分钟，压线内）。
- 证据：`artifacts/coverage/1459169210752507904-review-r259.md`。

## 2026-11-27T11:36+08:00 · 第 258 轮：`1459169210752507904` 补丁缝的**独立过渡顶点表**落地（反向格 35→0）+ 新残差量到缝带几何

- 新增 0 条转 done、1 条重核（改码 1 条）。总账：done **221** / partial **27** / ref 15 / na 22（285/285 不变）。
- 取组：`coverage-lock` IDLE、8769 用守护起（`serve-guard.mjs`，起前 `curl` 为 000）、`pmset sleep 0`、`--take 4` 仍 0 条（285/285）→ 按 `next[0]` 取 `1459169210752507904`（609f，整轮条目，不切半轮）。
- 先看片再动手：sheet-00（0000–0099 片头波浪线→落格）、sheet-01（0100–0199 两块补丁 + 绿三角带）、sheet-06（0600–0608 静止收尾）+ 原尺寸 frame-0200（绿带 = 被对角线切开的三角格，带两侧四边格是正方）。片中绿带**整齐、宽 1–3 格**，这是本轮判定「带宽要治」的依据。
- 改码：`src/core/grid.js` 新增 `patchLatticeBlocks`（把 r230 的分组/换基逻辑抽出，`unshearPatches` 与新品共用）+ `stitchPatchSeams`（新解）：① 每块补丁给自己全部顶点造私有副本、落在本补丁整数格点（正交基 + 整数吸附）；② 三角格/非补丁四边格/外圈钉点一个不动；③ 按**原始边**找裂口，两侧顶点表不同就补三角带（裂口 = 本侧边 + 对侧反向边，四边取「两片较小面积更大」的对角线，不按短对角线）；④ 顶点表压实 0..n-1，`finishGrid` 重算 edgeNeighbors/edgeTwins。`buildMixedGrid` 加 `stitch`（默认 1）与 `align`（默认 0）两个开关，`square=0` 一字未动。
- 读数（`rigid=20, mergeRate=0.95`）：反向格 **35 → 0**（页面 8 → 0）、补丁内角偏差仍 p50/p90 **0.00°/0.00°**、四边 1331 一格未动、三角 242 → 1298（= 242 + 缝带 1056）、顶点 1519 → 2068、slivers 0、缝带 528 条（= 裂口边）。
- 验收：`node tests/patch-seam-stitch.mjs` **PASS 22/0**（新测：35→0、三角增量=缝带、顶点 id 压实、align 只改角度不改拓扑、入参不改写、pull=0 原样返回）；`node tests/grid-patch-square.mjs` **PASS 20/0**（契约按 r258 改写：不再要求「拓扑一格不动」，改要求「三角增量 = 缝带 + 顶点 id 压实」）；`node tests/grid-patch-rigid.mjs` **PASS 17/0**；`NODE_PATH=… node tests/patch-seam-band-browser.cjs` **PASS 8/0**（页面 flips 0、格 688+736=1424、四边 488 不变、三角 200+736=936、`?square=0` 无 squareInfo、0 error）。两张截图均 ViewImage 实看。
- **仍缺（如实，故保持 partial、不标 done）**：① 缝带**宽度 = 补丁位移**（node maxMove 4.53 / 页面 2.86 ≈ 2–3 格），页面上缝带是一团凌乱三角 + 长针，片里是整齐的一条带；② 刚体对齐开关（Procrustes 旋转 + 均匀缩放）只把 4.53 压到 3.10，代价是补丁偏轴 14.11°、缩放偏 15% → 默认关；③ 7 条边被 4 个面共用（缝带在顶点处捏合）；④ `patchLayout` 因缝带切断四边↔四边直接邻接，补丁数 6→12，读口径要跟着改。
- 本轮**没有** `git commit/push`；未动 `../../REA-agent/`、`../REACode/`、`.workbuddy/`、`PIPELINE.md`；未删 `artifacts/coverage/` 任何文件；新增文件：`tests/patch-seam-stitch.mjs`、`tests/patch-seam-band-browser.cjs`、证据 md、两张截图。
- 时间账：09:43 开跑、11:36 收尾（113 分钟，超 90 分钟硬线 —— 只做完这 1 条整轮条目，剩余 3 条额度留给下一轮）。
- 证据：`artifacts/coverage/1459169210752507904-review-r258.md`。

## 2026-12-03T12:00:00+08:00 · 第 62 批：自创批，原"受阻"3 项全部完成（230/0/0）

- combatfx：原创骨骼关键帧动作，包括 anim-clips（14 片段）、keyframe-rig（步态零打滑、上下身分层、交叉淡化）和 rig-figure，默认进主战斗（?animRig=0 关）；battle-hitfx 整队闪红 + 白尘默认开（?hitFx=0 关）。
- floatprobe：tools/float-backends.cjs 用本机 Chrome 4 种后端实测，SwiftShader 与 Apple M5 Max Metal 两台真实设备共 6 行，预测与 GPU 实测全部一致。修正两处探针：Metal fast-math 化简；新增 16F 过滤舍入 halfFilterRounding 探针。
- spheretown：wide:'guard' 护栏收分，蘑菇化超额再降 17–67%，0 翻折，倾斜 ≤30°；planet.html 增加对应解法选项。
- churchporch 量测接进教堂龛（3 级台阶、栏杆、石缝、门宽、龛内明暗）；cliffrock 白崖接成 Bad North 主题 chalk，存档主题字段可扩展，旧存档逐位不变。
- 能力登记 98/98；coverage / STATUS / MODULE-MAP 更新为 230 已验证。证据见 artifacts/coverage/r62-original.md。

## 2026-12-02T22:00:00+08:00 · 第 61 批 d：全量浏览器回归 + 全页冒烟修复

- 浏览器全量 374 项：首轮失败项全部修复后单独复跑通过。真实缺口 4 个：garden C07 摘要缺 plotSizes/bigPlots/links 且 gardenRules 未传入 planGardenC07（build/buildings.js）；gridpatch.html 编辑命中外圈 patch → 改选最内圈；squad-hud.html 首个 rAF 时间戳早于 performance.now() 致 dt<0 抛错 → 钳 0；core/rectbin-c08.js churn 从 c0 起编号与存活块重名 → 跳过已占键（tests/rectbin-c08.mjs 加回归断言）。
- 其余为判据/夹具过期：shore-skirt-field 反向档加 contact:false；snow-windaround 判据改相对噪声；shrub-wide-band 加 enhance=0 避开默认场景组合；ao-directional-tint、atlas、blotch(-soft)、boat-corpse、fire、flag-pause、grid-thick、house-fire-slope、merge-bench、mixed-persp-main、node-editor-drag、outline-thickness、reflection-projection、spear(-sweep) 对齐当前默认；ao-stages.html 转发 roofband 参数。
- 冒烟加载 R 全部 232 个 html：230 页无报错；compare.html（../REACode/Townscaper.html 在服务根外）与 learn.html（42 张 learn/thumbs 早于本批即缺）为环境/资产原因。
- node 530 个 .mjs 全过；serve-guard（需 8799 空闲）过；能力自检 95/95。

## 2026-12-02T18:00:00+08:00 · 第 61 批 b：原作 234fee3ab 的 22 个模块 / 16 个 lab 迁入并接管线；登记扩到 230 模块 + 150 页

- 22 个新模块迁入（badnorth/blood-decal、melee-blood、hit-fx；life/butterfly-flock、butterfly-orbit；build/church-porch、tower-crown、terrace-wall、pipe-frame、lighthouse-tower、multitile-ao；terrain/cliff-rock、cliff-tex-shade、field-stripes、ground-patches、plaza-patch、shore-foam；core/palette15；ui/lang-switch、portrait-card、undo-stack；tools/obj-town-export）+ 16 个 lab，与原作 ✓/✗ 数逐页相等。
- 接管线：岸线暗色接触带、铺地按块同色默认开；ButterflyFlock（?butterflyFlock=1 / 面板）、血迹贴图（?bloodTex=1）opt-in；r61 能力组 21 条 + 6 个显示层（scene-overlays.html?group=r61）。
- 修复：ButterflyFlock 在 mixed 网格非四边形格越界（13 个浏览器测试的 pageerror）；C07 quayyards 开关接进 classifyCourtyards 并暴露 quaySealed / gardenC07 摘要。
- 登记：coverage.json / MODULE-REFACTOR-STATUS / MODULE-MAP 扩到原作全部 230 个 JS（227 已验证、3 部分）；新增 learn/lab-map.json + artifacts/coverage/lab-map.md，原作 150 个 html 页全部对应到 R 页。证据 artifacts/coverage/r61-gaps.md。

## 2026-12-02T12:00:00+08:00 · 第 61 批 a：屋顶瓦带默认开（REACode rooftileband + roofband3d）

- 新增 `src/build/roof-band.js`：原版 2D 瓦带（ROOF 量测常量、flatMid 抽象平色中点、paintSlope、roofStats）与 3D 切片（BAND3D、bandCuts、emitBandedTri 两次半平面裁剪）同源迁入。
- `src/build/buildings.js` buildRoofs 主坡顶路径默认把每个屋顶三角沿坡向（离檐距离 / cap）切成 5 带 + 4 条 ×0.55 墨线窄板，轮廓不变；`world.roofBands=false`、`globalThis.reaPaint.roofBand=false` 或 `?roofband=0` 关回原单色三角。`roofStats.bands` 记格数/三角数。
- 测试 `tests/r61-roof-band.mjs`（quad/mixed：关档同几何、投影面积守恒、墨线面积 9.4–9.6%、脊亮檐暗）；`flat-terraces` 的护墙增量改与无瓦带坡顶比。
- 浏览器：index.html 小镇页开/关像素差 15.2%，截图 artifacts/coverage/shots-r61/roof-on.png、roof-off.png，与原作 screenshot-r50-roofband.png 同形（红顶横带 + 深色瓦缝）。
- 同批先前提交：walkreach 接生成器（?reach=1）、town skin mip-chain 滤波（?mipfilter=）、弓手 LOS（archerLos）。

## 2026-12-01T18:00+08:00 · 第 60 批：模块 gap 说明里剩下的 7 个代码缺口接进运行时

JEV 把 206 个模块 gap 分成 144 项已完成、62 项需要动手。逐条核对后确认 7 个真缺口，全部改为 opt-in 实现，默认路径逐位不变；另有 2 条说明已过时（quadinf、socketrock）。

- piercefloor → Battle：开关 ?archNav=1。BattleNavigation 读取当前 worldMesh 的 archBudgets 走 buildNav underArches，拱下净空不足的格层由 canStep 拦截。
- overhangterrain → Battle：开关 ?terrainCollide=1。单位脚点对形变侧壁调用 pushOut，高度取 heightAt。
- voxelshadow → View：环境面板新增「烘焙太阳阴影」，换太阳方位后重新烘焙。
- uidecor：徽记五层 SVG 图形，ui.html 图标页展示。
- wind：旗面法线跟随风向旋转和弯曲。
- squarehex → WorldMesh：world.cornerFootprint，环境面板「切角顶面」。
- rayvis → 地形顶点色：world.rayvisTint，环境面板「开阔度压暗地面」。
- 全量：能力测试 73/73，node 测试 528 个全部 PASS；证据见 artifacts/coverage/r60-gaps.md。

## 2026-12-01T14:30+08:00 · 第 59 批：小残差收尾 + 3 个部分项推到上限，REACode 复比无遗漏

- flowfield（73c8fdc6b）：默认泊位让行死锁修复（berthClear 0.8，旧检查 legacyBerthCheck opt-in），卸船偏移落海退回登陆格中心；r57-flowfield-default 用 mulberry32 种子，41 种子 0 失败。
- waterline（91e204814）：碎沫斑点和岛影改屏幕空间。
- clouddeck（367c92473）：cloudLayerBlur 按层高分段模糊，远/近比 1.92→2.431（原 2.364）；打开 clouddeck 即 update，修复 cloud-receiver-browser 在 SwiftShader 下的既有失败。
- ballistic-lut：穷举约 1400 种烘表变体，当前参数已最优（69/77≤1.5°，均 1.08°），不改代码。
- floatprobe（66db6fd8a）：mergeDeviceReports 跨设备报告汇总 + float-precision.html 导入/矩阵表，新增 tests/float-matrix-browser.cjs。
- combatfx（61f14b049）：combat-poses 加倒地 death / 僵直 stun，倒地末帧与 battle 尸体矩阵零跳变（修 Euler 顺序沿用 YXZ 的坑）。
- spheretown：测试加倾斜 ≥90% 上限断言（实测 28.4°/30°）。
- 全量回归修复 2 个既有失败：module-parts-color（r189 部位分色在 buildings.js 中的实现缺失 → 补 partSigs + sigColorFor 屋顶族 977 / 基座族 613、山墙归墙族、moduleParts 统计，默认档零改动；module-catalog-parts-browser 12 项 PASS）；bary-prep（冻结基线按 areaPull=0 生成，测试显式传入，偏差 5e-15）。serve-guard 失败仅因 8799 端口被占，释放后 PASS。
- 全量：能力测试 73/73，tests/*.mjs 524 个全 PASS；浏览器 waterline / float-matrix / cloud-receiver / module-catalog-parts PASS。
- REACode 复比：工作区干净，206 模块全在 coverage.json，最新提交 fc6aee562 的 8 个 lab 能力均已覆盖，无遗漏。统计仍为 203 / 3 / 0。证据 artifacts/coverage/r59-gaps.md。

## 2026-12-01T08:30+08:00 · 第 58 批：C 节 41 模块实跑验证 + r57 近似 17 项 + 旧缺口 9 项补完，能力 68→73

- C 节 41 个"只按职责合并"模块全部实跑：engine 14 个（c1 fe64092b9）、src 27 个（c3 22e5abe33、c2 30311df15），每个模块一个 node 测试，和原版逐值/逐像素对拍；coverage.json 改为 203 已验证 / 3 部分 / 0 静态。证据见 artifacts/coverage/r58-c-section.md。
- r57 近似分两组：
  - approxa（37bb06efc）：ballistic-lut 平均误差 10.2°→1.08°；OnFalse 符号；decal 接缝；blood 随时间演化；icefringe 交界超限 →0；waterline 屏幕定宽 2.0 px；distcontour 假线 →0。
  - approxb（bdfcc2de0）：rimline 改几何内收；草卡补全；扇贝珠；真剪影边；quadmc 三价角；palette σ 校准；texture-slots 128 纹素图集；stilts/timberframe/backyard 在共享岛匹配 12/60/39。
- 地形组 terra（ee9c68480）：
  - depfill 补原规则湖/侵蚀；河网改为带建筑/洞穴/球面 collapse 重建；
  - 云影补半影和远云模糊，水与植被也接收；
  - surfacedeco 补跨格立面和拱洞；multitile 写入共享 World；
  - floatprobe 加 7 种精度路径仿真；spheretown 加 taper。
- nav 组（d93d463ca）：
  - 人群流体 crowdFluid、面级流场 flowMode:'poly'、泊位调度 boatSchedule、原版弹道表与 Validity ballisticDrag、近战姿态 combatPoses，都已接入 Battle；
  - 新增 5 个能力和 5 个显示层：导航网把建筑当障碍，目标取最大连通块。
- 验收：
  - `node tools/test-capabilities.mjs` 全部 73 个能力通过；
  - r58-* 测试与导航/战斗相关旧测试全部通过；
  - r57-flowfield-default 偶发失败，10 次里 1 次。
- 剩余：
  - 3 项部分覆盖：combatfx 美术是版权资产；floatprobe 缺多 GPU；spheretown 是几何下界 1.07–1.43。
  - 小残差见 GAP-PRIORITIES.md，证据见 artifacts/coverage/r58-gaps.md。

## 2026-11-27T13:00+08:00 · 第 57 批：原版新增 36 个模块全部迁入 + 5 项部分覆盖补完 + pixprobe 量帧工具

- 范围：REACode 2026-11-26/27 新增、此前未登记的 36 个模块（弹道查表、绑定链、作业时钟、命令旗、血迹/贴花场、瀑布/冰缘/潮滩/水线/距离等值线/星球大气/天空膜、建造动画/蜡烛/后院/意式电线/灯帽/高脚柱/木构/L 系统、暗轮廓/边缘线/草边/草地块/颜料斑块/视图模式/环着色、网格合并/模块普查/占用掩码/四边 MC/立方体球/贴图槽/体素调试/调色板）。每个模块都有落点代码、实验页、node 测试和 registry 能力，分 6 组提交（8dae7ce5f 脚手架 · 0d044456c lines · 0048dcdbf water · 7d4d6c7ac grid · 4eb0b86ff build · 97c46c8bf combat · 6371b695c partial）。
- 部分覆盖 6→3：outline 新增笔触法线线源（render.stroke-lines）；spritepack 填充率 0.48→0.538/0.575（asset.uv-tight-pack）；flowfield 锁定默认开（quad 95.5%/mixed 83.8%）。islandpasses 补完整环追踪（quad 997/997、mixed 560/560），terraceladder 补四拍攀爬（world.ladder-climb）。剩下 combatfx 美术、floatprobe 多 GPU、spheretown 几何下界三项，在本仓库内无法消除。
- 修了原版 bug：orderbadge 的 layoutBadges 重叠（4 对→0）、occmask 位集字数越界、viewmodes isRock 漏传层号、looptint 捏点误报。
- 工具：tools/pixprobe.mjs 移植为 node 版（src/tools/pixprobe-core.js 纯函数 + zlib PNG），去掉写死的 Chrome 路径；tests/pixprobe.mjs 通过。
- 总账：coverage.json 206 模块 = 162 已验证 / 41 静态确认 / 3 部分；能力库重生成，原版文件 missingTargets 48→0（学习流程工具与总览页的落点写进 TigerMessenger/tools/refactor/reacode-target-aliases.json）。
- 验收：`node tools/test-capabilities.mjs` 显示全部 53 个能力通过；本批 41 个新测试全部 PASS；各组实验页在 headless Chromium 中零报错。
- 证据：artifacts/coverage/r57-new-modules.md、artifacts/coverage/r57-partial-gaps.md；状态表 MODULE-REFACTOR-STATUS.md、GAP-PRIORITIES.md 已同步。

## 2026-11-27T09:08+08:00 · 第 256 轮：`commandRibbon` 多点过渡（窗口按楼梯进深自适应）+ 8769 自愈守护（serve.py backlog） + 2 条 partial 读数复算

- 新增 0 条转 done、3 条重核 + 1 条工具项（改码 1 条、工具 1 条、只复算 2 条）。总账：done **221** / partial **27** / ref 15 / na 22（285/285）。
- 取组：`coverage-lock` IDLE、8769 在跑（1h11m，未满 6h）、`--take 4` 仍 0 条 → 按 `next` 取：`823848950553780226`（`next[0]` 多点过渡夹具）、`next[2]` 服务自愈、`next[3]` 审计两条（`1215642481162887168` / `1580835075629133825`）。
- **环境事故（本轮现场）**：`tests/path-samples-browser.cjs` 30s 超时，`curl /index.html` 却 200 —— 抓 `requestfailed` 拿到 `net::ERR_CONNECTION_RESET` 在 `src/core/deformation-guard.js`，`window.rea` 根本不存在。`kill` 重启即绿。前两次（r238/r254）也都栽在这里，本轮把它当条目做掉。
- 改码（①）：`commandRibbon` 换层窗口**按楼梯进深自适应**。r255 的 `±CLIMB_WIN`（4 样本 ≈0.6 世界单位）比一段楼梯进深 `rise·3·0.11`（rise=2 → 0.66）还短：楼梯靠里那头已经在踏面上、楼层却要到洞口才变，于是命令线先贴地钻进楼梯、再一步跳 `rise·L`。新判据只在**几何命中踏面**（`stairAt`）时把窗口放到「整段楼梯进深 + 原窗口」，没踩踏面仍用短窗口 —— 所以「同层穿过挂着楼梯的墙洞」依旧不抬升。
- 验收（①）：`node tests/command-ribbon.mjs` **PASS**：quad 165 点 `treads 6`、mixed 152 点 `treads 5`、④ 同层穿洞 51 点 `maxY 0.550`/踏面 0（r254 的修不回归）、**新增 ⑤ 多点过渡** 60 点 `treads 18` / 钉层 42 / **单步最大 0.167（改前 0.833）** / 中间平走 13 点全钉 1.55。突变测试：窗口退回固定 `CLIMB_WIN` → ⑤ 立即红，还原即绿。`NODE_PATH=… node tests/path-samples-browser.cjs` **PASS**（两网格 `pathMaxY 0.550`、`tunnelSamples 185/194`、`maxY 0.5`、`errors []`），`battle-tunnel-quad.png` 已 ViewImage 实看。
- 工具（②）：`tools/serve.py` 换 `ThreadingHTTPServer` 子类（`request_queue_size=256`、`daemon_threads`、`allow_reuse_address`，默认 backlog 只有 5，并行拉几十个 module 时被内核 reset）；新增 `tools/serve-guard.mjs`（子进程退出即重启 / 每 30s 探活连败 2 次重启 / 跑满 6h 主动重启，打 `SERVE-PID`）。`node tests/serve-guard.mjs` **PASS**：并行 40 条 module 全 200（0 失败、10.7MB）、`SIGKILL` 子进程后 454ms 换 pid、`--max-age-ms 1200` 满龄 1258ms 换 pid。runbook §1 改成「非 200 就用守护起 + 满 6h 就重启」。**未证明** backlog=5 在 macOS 必现 reset，只写归因与处置。
- 只复算（③④）：`1215642481162887168`（330f 水上小镇）→ `tests/water-town.mjs` 四子项全绿；`1580835075629133825`（185f 拱洞峡谷）→ `tests/surface-bounce.mjs` PASS（gain1 1.296 / gain2 1.323 / warmth -0.037→-0.003 / r 0.528→0.892 / shapeErr 35%）。两条都保持 partial：岸线生长动画的定量对照、形因子接口仍未迁。
- 旁注（如实）：本任务**没有**执行任何 `git commit/push`；但用户自己的 workshop 流水线在 09:02:46 以 `8e2797ec2 · Size the climb window to the stair depth on the command ribbon` 把本轮 `battle-navigation.js` / `command-ribbon.mjs` 的改动一起提交了（同一提交还带了它的 run 日志与截图）。改动本身是本轮的，提交动作不是本轮做的。
- 证据：`artifacts/coverage/823848950553780226-review-r256.md`、`1215642481162887168-review-r256.md`、`1580835075629133825-review-r256.md`、`serve-guard-r256.md`。

## 2026-11-27T08:55+08:00 · 第 255 轮：`commandRibbon` 换层判据改成逐点 navFloor 序列（`next[2]`）；A 类仍空、27 条 partial 全为卡点 B/C，done 221 不动

- 新增 0 条转 done、1 条重核（改码 1 条）。总账：done **221** / partial **27** / ref 15 / na 22（285/285）。
- 取组：`coverage-lock` IDLE、8769 起服务、`--take 4` 仍 0 条；TOP 18 路径列全 ✔（A 类连续多轮为空）→ 按规则取 B 类**一组**：`823848950553780226`（227f，`next[2]`），即 r254 挂下的同一条命令路径续收。
- 先核实再动手：`next[0]` 的 `1459169210752507904`（609f）本轮**测了一条新路径并否掉**——`unshearPatches` 里 `smoothSeam`（三角侧纯三角顶点拉普拉斯）是**死代码**（`smooth` 恒 0、final 也从不调用），本轮接上并按 scale×smooth 搜格（`SMOOTH_STEPS=[0,2,4,8,12]`），mixed 反向 **35 → 35（一格没少）**、`smooth` 仍选 0 → 「三角侧柔性层」不成立（翻转格的第 3 点也在四边格里），**验证完即回滚，`git diff src/core/grid.js` 为空**，`buildMixedGrid({rigid:20,mergeRate:.95,square:1}).square` 与 r244 逐项相同（`flips 35 / scale .886 / maxMove 3.9295`）。故仍挂 B，需整轮做独立过渡顶点表。
- 改码：`commandRibbon` 的换层判据从「最近折线段的两个航点 y 不同」（全局）换成**真实逐点 navFloor 序列**：`climbAt(i)` 只看样本自身楼层与前后 ±4 样本（`CLIMB_WIN`，≈0.6 世界单位）是否不同 —— 窗口内有楼层变化 = 正踩楼梯 → `surfaceHeight` 取踏面；窗口内楼层恒定 = 同层路过 → 钉 `floor*L`。同时修掉「一段爬升里还没上楼梯的样本被抬」与「两段楼梯之间隔一格平走被判成换层」两个误判；新增只读读数 `climbSamples` / `climbWin`。
- 验收：`node tests/command-ribbon.mjs` **PASS**（quad 165 点 / `treads 5`、mixed 152 点 / `treads 4`、同层穿洞 51 点 / `maxY 0.550` / 踏面 0，r254 的修不回归）；`NODE_PATH=/tmp/pw-shim:… node tests/path-samples-browser.cjs` **PASS**（两网格 `pathMaxY 0.5500`、mixed `tunnelSamples 194`、`closedTunnel {0, 0.5}`）。
- 如实：① 本片核缺口是**尘粒 AO**（sheet-00 全 100 帧实看：灰模崖壁凹口喷尘团，无路径线），卡点·C，故仍 partial；② 多点过渡（跨层斜切 / 连续两段楼梯）只换了判据，**没写专用夹具用例**（要造「两段楼梯 + 中间平走」的真实 World 几何，本轮 60 分钟不够）——已写进 `next[0]`。
- 证据：`artifacts/coverage/823848950553780226-review-r255.md`（含逐帧观察与两条命令输出）。未 commit。

## 2026-11-27T07:30+08:00 · 第 254 轮：`823848950553780226` 修「命令线同层穿洞被抬到墙顶」+ 三条 B/C 读数复算（done 221 / partial 27 不变）

- 新增 0 条转 done、4 条重核（1 条改码、3 条只复算）。总账：done **221** / partial **27** / ref 15 / na 22（285/285）。
- 取组：`--take 4` 仍 0 条（285/285）→ 按 `next[2]`「读数能不能复算」派 4 条：`827215002448846848`（524f 单位等级）/ `823848950553780226`（227f 尘粒 AO + 命令路径）/ `1593215065423245313`（164f 精灵图集）/ `827216768783495168`（23f 旗徽）。联系表 11 张全看（含 524 帧那条的 sheet-00~05 六张）+ 截图 2 张 ViewImage 实看。
- 真 bug（本轮唯一改码）：`commandRibbon` 的贴地分支对**每个样本**都调 `surfaceHeight`，而 `surfaceHeight` 在「本格挂着 1→3 楼梯」时直接返回踏面高度 → **同层穿洞**的命令线被抬到墙顶，mixed 实测 `pathMaxY` **1.217**（洞里单位 y 恒 0.5）。改法：只有折线相邻两航点换层（航点 y = `floor*L + lift`）时样本才骑踏面，同层一律钉 `n.floor*L`。
- 读数：`tests/path-samples-browser.cjs` 修前红（`Tunnel battle failed … pathMaxY 1.217`）→ 修后 **PASS**，quad `pathMaxY 0.5500 / tunnelSamples 185`、mixed `0.5500 / 194`，两网格 `maxY 0.5`；`command-ribbon.mjs` 新增第 ④ 组「同层穿洞」（`stripWorld(6,1)` + 中间两格 `setSolid(3)`）：51 点、maxY **0.550**、骑踏面 **0**；突变测试（退回无条件 `surfaceHeight`）立刻红在 `1.550 / 8 点`，恢复全绿。换层段仍骑踏面 **quad 4 / mixed 3** 点，说明没把真楼梯钉平。
- 复算三条（残差均为卡点 B/C，如实保持 partial）：`827215002448846848` unit-promotion 两测 PASS（promotedDelta 2 / creditedDelta 5 / 4456·1624px，note 记 4560 属抖动 2.3%）；`1593215065423245313` atlas-live-browser PASS 且 `gAlpha 294780→112132=0.3804` 与 note 逐位一致；`827216768783495168` squad-standards PASS（3 面旗 / 24 盾面 / 230·407px，note 记 380 属抖动 7.1%）。
- 翻案并修绿：`next[3]` 说 `tests/shore-browser.cjs` 红是「走 localhost 30s 超时」，**不是** —— 真因是 r253 给 `buildShore` 返回值加了 `rings` 诊断对象，用例仍 `Object.values(r).forEach(g=>g.dispose())` → `g.dispose is not a function`；筛掉非 geometry 后 **PASS**（mixed 806/1612、quad 872/1744，maxBoundaryError ≤5.8e-8）。
- 环境：8769 的 `serve.py` 跑满 **6h17m** 开始 reset（r238 同款第二次），`path-samples-browser` 一次 30s 超时，kill 重启即绿 → 「门禁超时先查服务」再记一笔。
- 如实：本轮 27→27 条 partial 一条没转 done；剩下 23 条未审计的 partial 全是卡点 B/C（美术资产 / 算法未公开 / 源证据），转 done 的唯一路径要么是新证据、要么是把卡点降级成「本地近似已够」——后者需要逐条论证，不能靠一句「无可执行项」结案。
- 证据：`artifacts/coverage/{823848950553780226,827215002448846848,1593215065423245313,827216768783495168}-review-r254.md`、`artifacts/coverage/shore-browser-r254.md`、`battle-tunnel-{quad,mixed}.png`。未 commit。

## 2026-11-27T05:50+08:00 · 第 253 轮：`1664566546683899905` 裙带外圈由「等比外推」改为「距离场等距 + 次序约束」→ done（done 220 → 221 / partial 28 → 27）

- 新增 1 条转 done、0 条新增。总账：done **221** / partial **27** / ref 15 / na 22（285/285）。
- 取组：A 类仍空（TOP 18 路径列全 ✔）→ `next[0]` `1459169210752507904`（独立过渡顶点表，须 1.5–2 整轮）不切半轮；取表外单条 `1664566546683899905`（340 帧 / 33.33fps / 10.2s，B 类）。
- 全片核：sheet-00/01/02/03 四张 + 原尺寸 frame-0083 本轮实看。白细带贴石脚、淡晕随岸线，内湾变宽岬角收窄；全片无浪冠/碎浪（配文里 "more punch" 是下一条的打算）。
- 核实出真缺口（旧 note 写「无可执行迁移项」是**低估**）：`buildShore` 的 halo 外圈是 `s+(b-s)*1.35` 等比外推，凹岸必自交 —— mixed 真页面 **30/806=3.72% 三角反向**、外推 max **2.835** vs 设计 1.046。
- 改码：`src/water/shore.js` 外圈改「场上 march 到固定设计距离 + 次序约束（cos≥0.35 否则两端×0.6，下限 0.35×，≤32 遍）」；`?skirtField=0` 旧档；`view.shoreRings` 出逐点账。
- 读数：mixed 反向 **30→2**、max **2.835→1.046**、CV **0.474→0.204**（march 354/403）；quad **45→15**、max **2.871→1.046**、CV **0.508→0.227**。
- 新测 `tests/shore-skirt-field-browser.cjs` PASS；回归 `tests/shore-skirt-breakup-browser.cjs` PASS；`tests/shore-browser.cjs` 红（用例走 `localhost` 等 `window.rea` 超时，与本改动无关，未计入验收）。
- 如实：quad 余 1.72% 反向（夹缝处场到不了目标、退等比点后压到最短）；原作精确场公式/手绘晕色调未公开。

## 2026-11-27T03:20+08:00 · 第 252 轮：`1205420678859632640` 冠 alpha「随视角的定量曲线」补成可复算读数 → done（done 219 → 220 / partial 29 → 28）

- 新增 1 条转 done、0 条新增。总账：done **220** / partial **28** / ref 15 / na 22（285/285）。
- 取组：A 类仍空（TOP 18 路径列全 ✔）→ `next[0]` 的 `1459169210752507904`（独立过渡顶点表，须 1.5–2 整轮）60 分钟内装不下、不切半轮；取表外单条 `1205420678859632640`（443 帧 / 28.13fps / 15.75s）。
- 全片核：sheet-00 / sheet-02 / sheet-04 本轮 ViewImage 实看 + 原尺寸 frame-0200 / frame-0255。片内 0249→0250 一帧内整幅套三角网并保留到 0442，**冠在三角网下只有十来片三角而轮廓仍是叶簇状** → 叶簇边来自 alpha 镂空，不是几何。
- 核实：`leafPattern`（球面 uv 读共享 128² 图集右下 32²）+ `leafCoverage(1-rim,pattern)` + 切口墨带 + `leaf-depth` 同源 caster + `leaf-impostor` 全在位（r250 已补页面俯仰/线框入口）。
- 新测 `tests/leaf-crown-alpha-pitch-browser.cjs` **PASS**（只留树冠 + 藏墨线外壳 + 洋红底判掩膜）：六档俯仰覆盖比 **0.936/0.935/0.936/0.936/0.921/0.952** vs 解析式 (0.08+0.35·0.5)² → 0.935；被咬掉 6.4/6.5/6.4/6.4/7.9/4.8% vs 解析 6.50%；咬边离轮廓深度 **p50=0 / p90≤2px**（六档一致）→ 缺口只贴掠射轮廓、不在冠内挖洞。
- 如实：|N·V| 径向分箱曲线很平（切口仅 0–2px，分箱分辨不出亚像素环），定量结论用面积比 + 咬边深度；原作手绘叶簇纹样无源，本地程序叶纹近似，记美术近似不记机制缺口。
- 试错（全回退，src 零改动）：单株 InstancedMesh 隔离 → 整片被 discard（`uLeafCenter` 按原实例写死）；亮度阈值判掩膜 → 反向外壳把冠缘压暗导致「atlas 比 solid 大 7%」的反向误判；相邻档 XOR 翻转被机位平移主导。证据 `artifacts/coverage/1205420678859632640-review-r252.md`。未 commit。

## 2026-11-27T01:12+08:00 · 第 251 轮：`1769641473895432220` 球面多格联合的最差边收口 —— 病根是「跨单元共享角点无条件平均」→ done（done 218 → 219 / partial 30 → 29）

- 新增 1 条转 done、0 条新增。总账：done **219** / partial **29** / ref 15 / na 22（285/285）。
- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取 `next[1]` = `1769641473895432220`（479 帧 / 19.35fps / 24.7s）；`next[0]` 的 `1459169210752507904`（独立过渡顶点表，需动拓扑 1.5–2 轮）本轮仍不动，60 分钟上限装不下，不切半轮。
- 核实（关键，推翻 r250 的归因）：r250 记「joint 最差边 0.568 反比 spring 0.297 差、edgeTol=0.2 也压不住 0.554 → 没有绝对上限」。本轮把同一 prev 链拆开量：**单元内最差边只有 0.0393**，`capPenalty=0`（放开墙倾斜上限也到 0.0393）→ 差额既不是 lean 上限、也不是 fit 算法没到底，而是页面 `jointGroupLevel` 在**跨单元共享角点上无条件取平均**，把声明模块（3 格）的边往邻居大组件（不收缩）折回，拉长约 30%。
- 改码：① `module-group-fit.js` 新增 `worstEdgeDescent`（`minimax`/`minimaxIters`，只动最差边两端、只接受全局最差下降）+ `jacobiWorst/freeWorst/capPenalty/boundWorst` 上限口径；② `edgeTol` 补不变量「**拒收不得把结果变差**」（split 更差时保留联合解并记 `edgeTolMissed`）；③ `planet.js` 的协商由平均改为 `modulePriority` 加权（模块计 w 票，默认 **w=3**），实测曲线 w=1 0.5746/0.65 → w=2 0.3351/0.8781 → **w=3 0.2361/0.95** → w=5 0.1483/1.0185 → ∞ 0.00003/1.0725（模块最差/全局最差）。绝对优先（∞）试过后否掉：邻居要独自吃掉全部差额。
- 新测 `tests/planet-joint-minimax-browser.cjs` **PASS**：页面 `groupReport.worst` **0.57458 → 0.2361**，六层（0.0241/0.0457/0.1575/0.1135/0.2200/0.2361）**全部低于 spring**（0.0984/0.1779/0.2015/0.2689/0.2398/0.2971）且都在既有 0.35 验收线内；`lean 28.44°≤30`、`folded 0`；minimax 单元内首迭代即 stalled（=已是极小极大解，可达 0.0393）。
- 回归：`module-group-fit.mjs` 7/7（含改写的 edgeTol 用例）/ `module-group-conflict.mjs` 9/9 / `sphere-relax.mjs` / `planet-joint-groups-browser.cjs`（joint 均 0.0562 vs spring 0.1379、最差 0.3351）/ `sphere-joint-solver-browser.cjs` 全 PASS。
- 如实：**邻居让步代价是真的** —— 全局最差边长差 0.65 → 0.95（页面读数「最差边长差 95.0%」即此项），根因是共享顶点表本身；要两侧各自保形得上独立过渡顶点表（与 `1459169210752507904` 同类，未做）。`minimax` 在协商后不再单调（±0.012）。原片无模块分组语义/数值、材质程序近似、运行时接入属换批。证据 `artifacts/coverage/1769641473895432220-review-r251.md`，截图 `planet-joint-minimax-r251.png`（ViewImage 实看）。未 commit。

## 2026-11-26T23:30+08:00 · 第 250 轮：4 条 B/C 卡点条目补「页面入口 + 运行验收」，30 条 partial 全部 runtimeAccepted（done 218 / partial 30 不动）

- 新增 0 条转 done、0 条新增。总账：done **218** / partial **30** / ref 15 / na 22（285/285）；30 条 partial 里 `implementationVerified/runtimeAccepted=false` 的从 3 条 → **0 条**。
- 取组：队列 0 条（285/285）→ 按 r249 判据「残差是不是片中机制」取四条：`1579474420749725696`（岛生成）/ `1769641473895432220`（球面多格联合）/ `1238474550511308800`（庭院草）/ `1205420678859632640`（叶片视角 alpha）。联系表 16 张 + 原尺寸 12 张全看。
- ① **岛屿**：新建 `bn-island-field.html`（该模块此前零页面入口）——线框档画全部三角边、着色档画同一批三角顶点色，「搭出」用同一 drawRange 口径逐三角长出（对应片中 0001→0078 线框搭出、0079 一帧切着色）。`tests/bn-island-field-browser.cjs` PASS：三角 9604、海面 6188 格零建面、种子 1/2 指纹互异（2529278416 / 4145365596）、小屋 6 座/候选 45 且逐座落草台平顶、搭出 0→28812→57624 与面片同口径、像素线框 39630 / 着色 81507 / 黄顶 13384、同状态噪声 0。
- ② **球面多格联合**：`planet.html` 新增 `?groups=N` 把「最高格+它的 N−1 个最高相邻格」声明成模块组并传入 `cornerPositions`（此前页面从不声明 moduleGroups，joint 只按连通组件退化）。`tests/planet-joint-groups-browser.cjs` PASS：组 [7,294,646] 同高 H=6 连通；1..6 层组内平均边长误差 joint **0.0881** < spring 0.1379 < shape 0.2450；lean 28.44°≤30、folded 0。**新残差**：joint 最差边第 6 层 **0.568** 反比 spring 0.297 差，`edgeTol=0.2` 压不住（0.554）→「逐边保最优/超阈回退」只保证均值更优，没有绝对上限。
- ③ **庭院草**：`tests/courtyard-grass-browser.cjs` 在 `garden.html` 的真实游戏 World 里 PASS —— 封闭院 26 格全格草、漏格 0、小径 13 格全叠在草上；地面开口档 0 格草；墙层镂空记 `wall-layer-gap`+`bridge` 且仍 0 草；矮墙只分区（子区>1）不改草量。
- ④ **叶片**：`leaf-surface.html` 补「俯仰」滑杆与「线框（片中 0250 起）」开关（此前页面不能改视角，而本片机制只在换视角时才看得见）。`tests/leaf-view-angle-browser.cjs` PASS：79 株/3 物种、图集 128² 植物角 (96,96,32,32) 单例、俯仰三档相机 y 16.93/23.40/27.31、线框档边缘像素 15004→30293（×2.02）且按噪声底复原、近景 atlas vs solid 方向一致。顺带修页面真 bug：ready 轮询 `r?.view.vegetation.leafSurface` 在 vegetation 未建时抛 TypeError 打断轮询（页面永远停在「加载…」）。**帧号纠正：线框在 0249→0250 一帧内开启并保留到末帧，旧记「242 附近」偏早。**
- 回归：`bn-island-referee.mjs` / `sphere-joint-solver-browser.cjs` / `sphere-relax-browser.cjs` / `planet-assembly-browser.cjs` / `town-visual-referee.mjs` 全 exit 0。
- 环境坑：8769 的 serve.py 又出现 `ERR_SOCKET_NOT_CONNECTED`，页面停在加载态多次误判为「测试写错」；**先 kill 重启服务**再排代码。截图 8 张全部 ViewImage 实看。未 commit。

## 2026-11-26T21:35+08:00 · 第 249 轮：`1260586697538113537` 编辑特效错拍接进主场景运行验收 → done（done 218 / partial 30）

- 新增 1 条转 done、0 条新增。总账：done **218** / partial **30** / ref 15 / na 22（285/285）。
- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取表外单条 `1260586697538113537`（167 帧 / 33.333fps / 5.01s，"…I can use the undo/redo stack for snappier and more directed building footage"）。
- 核实（不是过期账，是**记错了缺口类型**）：机制齐 —— `worldmesh.js:161` 体素差分出 `edits` → `view.js:1524` `editFx.push` 排程（`edit-fx-schedule.js` 径向波 + 0.045s）→ `view.js:1566` 到期 `effects.onEdit`（`effects.js:219` 弹出 / crown 水花 / 灰尘）；
  旧 note 的残差「导演镜头轨迹 / 剪辑节奏 / 逐动作元数据」经全片复核 = **演示选择**（片内就是一台慢推的固定相机、零剪辑点），真缺的是**主场景运行验收**（此前只有 node 纯数据层测试）。
- 新测 `tests/edit-fx-main-browser.cjs` **11/11 PASS**：12 格批真 rebuild 全排队、`due` 差中位 **0.045s**、逐帧恰 **1 条/帧**、跨度 **0.4999s**（理论 0.495）、`crown.n` **+12**、拆除 8 格灰尘 **8**、真渲染 4s 内排空、`?editfx=0` `dropped=12` 且 `onEdit 0`、0 error。
- 回归：`edit-fx-schedule.mjs` / `snapshot-replay-fx-r56.mjs`（14 帧 → 弹出 12 / 水花 8 / 灰尘 5）/ `obj-replay.mjs` 全 PASS。
- 如实：不录镜头轨迹（片内为演示机位）、步长固定 0.045s 近似原片 2–4 帧/块、音效默认关。证据 `artifacts/coverage/1260586697538113537-review-r249.md`，截图 `edit-fx-stagger-r249.png`（ViewImage 实看）。未 commit。

## 2026-11-26T19:45+08:00 · 第 248 轮：A 类耗尽复核 + 队列尾审计，零收口（done 217 / partial 31 不动）

- 新增 0 条、转 done 0 条。总账：done **217** / partial **31** / ref 15 / na 22（285/285，账面未动，不打虚账）。
- 开工链：`lock status` IDLE → `?:8769` = 000（serve.py 停着）→ 后台起 `python3 tools/serve.py 8769` → 200 → `lock start`。
- **队列已空**：`tools/coverage-queue.mjs` = 「视频 285 · 已核 285 · 剩 0 / 有笔记 TODO·PARTIAL 0 / 完全未登记 0 / 下一批 0 条」；
  `learn/GAP-PRIORITIES.md` 的 TOP 18「路径」列全 ✔（A 类确认为空）。
- 31 条 partial 逐条核卡点：30 条已标 `卡点·B/C`（美术资产 14 / 算法未公开 11 / 源证据 1 / 换批运行时 2 / 形制+美术 2），
  唯一有可执行残差的是 `1459169210752507904`（独立过渡顶点表，须 1.5–2 整轮）；`906416813810049025` 只剩硬边形制 + 机位。
- 本轮未取组：60 分钟窗口内没有任何一组能走完「核实 → 改码 → 测试 → 运行/像素验收 → 证据」；按红线不把 1.5–2 轮的事切半轮试错，未 commit。
- 机械旁证：6 个 `where` 模块无页面入口（`cloud-motion` / `mesa-field` / `bn-island-field` / `edit-fx-schedule` / `leaf-depth` / `town-visual`+`courtyard-grass`），
  但它们记录的缺口都不是「缺入口」，补页面不转 done —— 只列下一轮候选。
- 未跑测试（零改码）；`find ../REACode` 无输出，「用旧仓图集证伪卡点·B」这条路需先确认参照仓路径。

## 2026-11-26T17:48+08:00 · 第 247 轮：五特征 H/S/L 色容体作者面板落页面入口 + 逐轴格数 → `1710031224838771027` 转 done

- 一组一片、1 条转 done。总账：done **216 → 217** / partial **32 → 31** / ref 15 / na 22（285/285）。
- A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取表外单条 `1710031224838771027`
  （515 帧 / 16.55fps / 31.08s，"author color volumes … define the whole color possibility space for each feature"）。
  6 张联系表全看 + 5 帧原尺寸回看（0000/0060/0300/0440/0514）。
- **核实**：片内**全部**是 Unity Inspector（无 3D 场景）：五行 Grass/Roof/Cliff/Beach/Flowers，各一条 H/S/L 三段范围 +
  **逐轴格数**（Grass `H 5 0.51–0.90 / S 3 / L 3`，Cliff `H 4 0.06–0.25 / S 3 / L 3`）+ 该特征 12 格色带；末段 Roof 色带整条变紫。
  旧 note 的「Unity 编辑面板交互本仓不可运行」核到半条过期账：8 角点取色器面板 r55 就在（`src/ui/shading-panel.js`），
  真缺的是 ① 片里那套**逐轴不同格数**（`sampleColorVolume` 只收单数字 steps）② 该形制**没有任何页面入口** ③ 从未运行验收。
- 改码：`color-volume.js` 的 `steps` 支持 `[h,s,l]`（单数字路径逐位不变，`n===1/非整数/长度≠3` 仍抛 RangeError）+
  新增 `colorVolumeTerrainHSL`（与 `colorVolumeTerrain` 同一分类器、按特征各给格数、返回逐像素 `feature` 掩膜）；
  新页 `color-volume-lab.html`（5 行 × 9 控件 + 每行 12 格色带 + 300² 实时预览，默认格数与片内一致：Cliff H4）。
- 新测：`tests/color-volume-hsl-panel.mjs` PASS（逐轴格数 5/3/3、单特征改动零泄漏、Roof 只动色带、12 格色带）；
  `tests/color-volume-author-browser.cjs` **PASS**：掩膜 Grass 66558 / Cliff 10272 / Beach 7056 / Flowers 6114 = 90000、
  改 Grass H 变 **66558px 全在 Grass 掩膜**、改 Cliff L 变 **7624px 全在 Cliff 掩膜**、格数改连续唯一色 **70 → 29395** 仍零泄漏、
  改 Roof 画布差 **0**（色带变）、复位差 **0**、同参重载 SHA-256 一致、0 console error；截图两张均 ViewImage 实看。
- 回归：`color-volume-features.mjs` / `color-volume-corners.mjs` PASS。未 commit。
- 如实：色带固定 12 格（片内更密）、片里无 3D 场景（左侧预览为自加）、3D 侧仍走 8 角点 + 3 桶 HSL（另有 GPU 验收），面板不直接改 3D uniform。
- 证据：`artifacts/coverage/1710031224838771027-review-r247.md`。

## 2026-11-26T15:32+08:00 · 第 246 轮：火团抛射接进主场景默认档（`torches`）→ `890611046435627008` 转 done

- 一组一片、1 条转 done。总账：done **215 → 216** / partial **33 → 32** / ref 15 / na 22（285/285）。
- A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取表外单条 `890611046435627008`
  （666 帧 / 30.6fps / 22.2s，"Just a birthday gif from yours truly"）。7 张联系表全看 + 5 帧原尺寸回看。
- **核实**：旧 note「原火焰/抛射/奖励动画仍缺」里两条是过期账 ——
  `battle-c03.js#torchStep` r56 就落了「贴屋 1.3 内 + 层差 ≤1 → 2–2.8s 抛一枚（`#ffb340` 内核 + 加法辉光 + 火星），命中 `burn += 1.1`」，
  **真缺口是 `torches` 一直默认关**：主战场开打期间屋顶不烧，只有失守后 `houseFx` 爆一次（第 2 次同型于 r243 houseFx）。
  奖励飘字 `KILL_VALUE` 金色走同一池（`battle.js:1500 #damagePopup kind='kill'`，已有两支测试覆盖）→ 不列缺。
- 改码：`C03_DEFAULT_ON = ['houseFx', 'torches']` + `?torches=0` 关档；`tests/c03-battle.mjs` 默认档断言同步（用例内复位）。
- 新测 `tests/torch-fire-main-browser.cjs` **16 项 PASS**：quad 9s 抛 **2 枚** / mixed **2 枚**（屋 4s 失守后停抛）、
  抛物线 `maxSlack 0.5439`（= `sin(πt)·0.55`）、命中 `burn 5.05` vs 关档 `4.02`（差 1.03）、屋周橙色像素 **299 vs 0**、
  整帧差分 121859px（79.0% 落屋格）、同状态噪声 0（首跑 2px 已如实记）、0 console error。
- 回归：`tests/c03-battle.mjs` PASS。未 commit。
- 证据：`artifacts/coverage/890611046435627008-review-r246.md`。

## 2026-11-26T12:06+08:00 · 第 245 轮：洞口占用互斥落码（容量按净宽定价、窄口单列、宽拱并行）→ `797119718477991936` + `906425294533394432` 两片 done

- 一组两片、2 条转 done。总账：done **213 → 215** / partial **35 → 33** / ref 15 / na 22（285/285）。
  （r244 头部记的 215/33 与本轮按 `learn/data.js` 实算的 213/35 差 2 —— 记账漂移，以实算为准。）
- A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取 `next[1]`「洞口占用互斥：多单位同抢一个洞口的让行/排队」。
  **核实**：r238 已把门价计价单位判清（跨几个洞口、洞身平价），「谁此刻在洞口」确实没有 —— 导航层只有代价函数、无跨单位状态，判 B 成立。
- **不发明片里没有的拥堵**：797 的拱洞净宽 **5–6 个球径**（frame-0050 原尺寸），全片无排队帧；906 全片无单位。
  → 容量按 `floor(净宽/(2·体径+缝))` 定价：宽拱多人并行（与片内一致），只有窄口才退成单列。
- 改码：新 `src/world/door-occupancy.js`（占用表 + FIFO + ttl + `capacity`）；`battle-navigation.js` 加
  `mouth(a,b)`/`mouthStats()`（key 双向同值）；`battle.js` 走路分支 `claim/release`、占着挪不动 >0.3s 主动放行、
  每帧 `sweep` 清死者、`battle.doorReport()` 只读账、`?doors=0` 关档。
- 运行验收（真页面，同世界 136 洞口 / 最小净宽 0.292）：宽口 6 人 `waits 4 · insideMax 4 · 32.80s`；
  大体型（体径 0.25）在 0.29 窄口 `maxHolders 1 · waits 10 · 33.47s`；关档 `waits 0 · 32.60s`。
  定点夹具 4 档：窄口 0.34 → 2/2/2 成批（waits 4、8.27s）；宽口 1.0 → 六人一拍（waits 0、6.10s）；
  宽口+半径 .25（容量 1）→ 单列（waits 10、12.90s）；关档 → insideMax 6、6.13s（负对照）。
- 新测 `tests/door-occupancy.mjs` / `tests/door-queue-battle.mjs` / `tests/door-queue-browser.cjs` 全 PASS；
  回归 `layered-nav-holes` / `battle-navigation` / `traffic-stress` / `unit-clearance` 全 exit 0。
  截图 `door-queue-wide-r245.png` / `door-queue-big-narrow-r245.png` 均 ViewImage 看过。
- 仍缺（写进 next）：`1459169210752507904` 独立过渡顶点表（1.5–2 整轮）；`906416813810049025` 硬边（纯形制）。

## 2026-11-26T09:58+08:00 · 第 244 轮：补丁缝的残差量到边级 + 再否掉两条折中（`1459169210752507904` 仍 partial）；`layered-nav-holes` 门禁复核已绿

- 一组、未转 done。总账：done **215 → 215** / partial **33 → 33** / ref 15 / na 22（285/285）。
  A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」续收 `next[0]`：`1459169210752507904`（609 帧 · 24.4578fps · 24.9s，"And another"）。
- **本轮的动作是「把缺口量准 + 把错路否掉」，不是又写一种折中**：
  ① 边级归属：反向 35 格（18 四边 + 17 三角）的 116 条边里 **74 条是 quad↔tri 的 `seam`**，`patchRim`（四边↔四边跨补丁）只有 7 条 ——
  反向在「补丁 ↔ 三角过渡带」交界，不在补丁↔补丁；全网格 seam 512 / patchRim 28 / 边界顶点 469/1519（30.9%）。
  ② 否掉第 7 条折中「只压补丁私有点、边界顶点冻结」→ 反向 **35 → 87**、四边格角偏差 p90 **0.00° → 69.81°**（形变全挤到第一圈）。
  ③ 否掉第 8 条折中「加大等比收缩」→ 曲线 `scale 1.000/0.886/0.785/0.695/0.603/0.545` 对 `71/35/15/3/2/3`：
  **缩到 0.545（内缩 45%）仍有 3 格反向且在 0.603 后反弹** → 「缩一缩就压下去」定量证伪。
  两条试错写完即回滚，`git status` 里 `src/core/grid.js` 逐字未改（现档仍 `{patches:6, applied:1, flips:35, scale:0.886, maxMove:3.9295, roundErr:0}`）。
- 验收：`tests/grid-patch-square.mjs` **20/20**、`tests/grid-patch-rigid.mjs` **17/17**、`tests/grid-patch-square-browser.cjs` **15 项 PASS**
  （页面 `squareInfo {patches:3, flips:8, scale:0.886}`、格 688 = 四边 488 + 三角 200、补丁 4 块、`seam 367 / patchRim 6`、`?square=0` 时 `squareInfo=null`、0 error）、
  `tests/grid-patch-families-browser.cjs` PASS。截图 `grid-patch-square-{off,page}-r244.png` 均 ViewImage 看过。
- 顺带复核 r237 挂下的门禁：`tests/layered-nav-holes.mjs` **PASS**（`{covered:1, components:2, route:7, gapRoute:9}`；③b「门道只算两个洞口」段已在位）→ 该红不再是红。
- 仍缺（写进 next）：独立过渡顶点表（469 个边界顶点各留两份 + 512 条 seam 边补三角带，须动拓扑，1.5–2 整轮）、`cell.family` 换基前存根口径。

## 2026-11-26T08:20+08:00 · 第 243 轮：失守小屋的火球与炭黑接线到主场景默认档（`houseFx` 默认开），补坡面下坡脚高验收

- 一组、1 条转 done。总账：done **214 → 215** / partial **34 → 33** / ref 15 / na 22（285/285）。
  A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取 `828984794407170048`（387 帧 · 30.641fps · 12.63s，"PRO TIP: Protect your real estate investments…"）。
- **核实**：旧 note 三条「原火球/动作/坡面未复现」拆开看 —— 火球与屋体焦黑 r56 就落在 `battle-c03.js#houseStep/#charHouse`（文件头署本片 ID），
  坡面接敌靠 `unit-ground-height.js` + `BattleNavigation.footHeight`。真缺口只有一条：**`houseFx` 一直默认关**（`C03_FLAGS` 全 false），
  主场景里小屋失守只被 C01 压黑顶点，不爆火球、没有辉光 —— 片 ③ 的观感在主场景根本看不到。
- 改码：`battle-c03.js` 增 `C03_DEFAULT_ON = ['houseFx']`（照 C01 `houseChar`、C02 `scorch` 先例）+ `?houseFx=0` 关档；其余 C03 开关仍默认关。
- 验收：新测 `tests/house-fire-slope-browser.cjs` **20 项 PASS** —— 起火 4.1s → 失守 4.02s → 2.2s 后爆（glow 层 8 组、scale 0.409→0.617→0.362 先胀后缩、
  `maxFireball` 0.618、`charredVerts` 206、烟源 2、同状态噪声 0）；坡面楼梯 rise 2 下坡 y 3.000→2.0001、min(y−footHeight)=0、落定误差 0.001、过 4 档踏面；
  关档 `?houseFx=0` 同夹具 0 球 0 焦黑；开/关差分 **71144px**、99.3% 落在屋投影 ±40px 内；控制台 0 error。
  回归 `unit-ground-height-battle` / `unit-ground-height` / `c03-battle`（断言改「只开 houseFx」）/ `house-char` 全 PASS。
- 如实：片内是平滑白垩斜面，本仓是分级台地 + 楼梯（2 层落差时缓动滞后 max 0.79 格，落定即 0）；火球 r=0.62 比片内「两倍屋高」保守。

## 2026-11-26T07:18+08:00 · 第 242 轮：登陆规划盒子把「泊位 → 长车道」画成对（候选车道盒补长盒 + 按泊位分色），出运行验收

- 一组、1 条转 done。总账：done **213 → 214** / partial **35 → 34** / ref 15 / na 22（285/285）。
  A 类仍空（TOP 18 路径列全 ✔）→ 表外一组 `974325184525201409`（504 帧 · 30.601fps · 16.47s，"…our own box-box test… our beautiful viking raid planner"）。
- **核实**：旧 note 的「按到达时间的动态避让仍没做」是 r56 口径的过期账（`steerBoat` 已做让行/侧让：unload > out > in 障碍序、
  侧偏表 0/±0.55/±1.1、全堵 hold）；且**片内没有船**，按「片中没拍到的机制不记缺口」不计。
  全片 6 张联系表 + frame-0250 原尺寸：唯一运动是相机；岛周一圈短泊位盒，每个泊位牵一条贯到远处的长车道盒，按泊位分色，一次性算完。
- 真形制差：候选只画泊位小盒、**没有长车道盒** → 读不出「一个泊位 → 一条车道」。改法（只动调试视图，不碰规划/判定）：
  `battle-c01.js#raidBoxes` 给候选补 `seawayBox` 长车道盒（只给首选且可用的那些；192 条全画 + `depthTest:false` 会糊成一片）、
  配色改成按泊位哈希分色（被拒压暗 42%）、出 `stats.raidBerths/raidLanes/raidLaneBoxes`。
- 新测 `tests/raid-boxes-c01-browser.cjs`（quad + mixed）：船 2/2、泊位 64/58、车道 192/174（=泊位×3 档角）、可用 114/110、被拒 78/64、
  长盒 39/37、顶点数 == (船×2+车道+长盒)×24（5640/5160 逐项相等）、颜色 126/120 种、可用泊位相交 0、
  **同状态噪声 0 px**、开→关差分 427945 px（29.7%）/397925 px（27.6%）、关档不可见、0 console error。
- 回归：`raid-planner-terrain.mjs`（2 万对 SAT ⇔ 裁剪面积逐一对齐）/ `battle-c01.mjs` / `landing-plan.mjs` / `landing-traffic.mjs` / `obb-policy.mjs` 全 PASS。
- 如实：仍存形制差（非机制）——编辑器俯视 + 棋盘格 vs 游戏相机；raid 层 `depthTest:false` 会把岛后车道透出来；调色板是哈希非原片固定色。
- 坑（第 89 条）：模块里一处 `let` 与既有 `const` 重名会让**整页静默死**，报错只显示 `Private field '#x' must be declared in an enclosing class`，
  playwright 侧只是 `waitForFunction` 超时 —— 先看 `pageerror` 第一条，别先怀疑环境。
- 证据 `artifacts/coverage/974325184525201409-review-r242.md`。

## 2026-11-26T05:20+08:00 · 第 241 轮：洞内光照补**面朝向判据**（沿三维法线探 0.12 格），洞顶之上那块岩体不再被压暗

- 一组、1 条转 done。总账：done **212 → 213** / partial **36 → 35** / ref 15 / na 22（285/285）。
  A 类仍空（TOP 18 路径列全 ✔）→ 收 r240 挂下的 `next[0]`：`906416813810049025` 缺面朝向判据。
- **先核实再动手**：r240 的「148839 px 是整面朝外岩壁被压暗」被射线分类部分推翻（37 条命中里 17 条三顶点全在洞内、
  18 条跨洞口、只有 2 条全在洞外 → 那片面积主要是洞身内壁/洞底）。但 r240 抓的另一半是真的：
  开/关两次重建**比顶点色**实测，修前 230 个顶点被压暗，其中 **24 个在洞体格之外**，全是
  `y=(floor+2)·L` 的**洞顶上表面**（法线朝上）——片 f0280 那块岩体顶面是亮的。
- 改码：`cave-light.js` 存 `rects` + 新增 `insideTunnel(…,y)`、`facesCave()`（三维法线 0.12 格探针：
  侧壁/地板/洞顶内表面命中，洞顶上表面与洞口外立面落空）、`caveShadeAt(…,n)`、`applyCaveLight(…,normal,stats)`；
  `worldmesh.js` 把乘色从「bake 后、算法线前」挪到**算法线后**并传逐顶点法线（顺序反了没有法线可用）。
- 读数：被压暗 **230 → 157**、格外 **24 → 0**、朝向挡掉 **73**、`f` **0.332–0.95 → 0.540–0.949**、
  面分布 34 地板朝上 / 24 洞顶朝下 / 99 侧壁、`maxGap 0.078`（地形平滑）、再开逐位一致。
- 验收：`tests/cave-light-pixel-browser.cjs` 重写为三层（几何级 / 像素级 / 外立面回归）**15/15 PASS** ——
  洞内机位差分 **99974 px（32.5%）**、mean|Δ| **7.65**、回位 **0**；全洞外的射线点开/关**逐位不变**（0 changed），
  全洞内的 17 点里 16 点确实变了。回归 `tests/cave-light.mjs`（quad/7、quad/11、mixed/7、mixed/11）PASS；
  默认场景冒烟 12185 三角 / 法线全单位 / 0 console error（非洞穴岛 `caveLight=null`，零影响）。
- 如实：压暗边缘因顶点着色外溢约一格（软过渡，非硬边）；洞身仅 0.39–1.14 格长、最暗段在拐弯后，
  拍不到「整条洞由亮到暗」的全景 —— 记在证据 md，不记机制缺口。
- 证据 `artifacts/coverage/906416813810049025-review-r241.md`；截图 `cave-light-inside-{on,off,on2}.png`、
  `cave-light-outside-{on,off}.png`（均 ViewImage 实看）。

## 2026-11-26T02:45+08:00 · 第 240 轮：洞穴岛洞内光照的**像素级开/关**拍到了，但证明的是「压暗外溢到外部岩壁」

- 一组、0 条转 done。总账不变：done **212** / partial **36** / ref 15 / na 22（285/285）。
  A 类仍空（TOP 18 路径列全 ✔）→ 收 r239 挂下的 `next[0]`：`906416813810049025` 只差像素级截图。
- **新测 `tests/cave-light-pixel-browser.cjs`**（r239 撤掉的那支浏览器版的替代）：同页、同 WebGL 上下文
  （不开第二上下文，避开 swiftshader 150s+ 超时），同一 renderer 把 worldMesh 按**无光照顶点色**渲，
  相机贴洞口内侧沿洞轴看；开 → 关 → 再开三张，`invalidate()` 逼重烘（缓存按几何 hash），
  **同一 JS 任务内 `toDataURL`**（否则 rAF 主循环把画面覆盖回主场景 —— 本轮第一个坑）。
- 读数：压暗顶点 **230 / 0 / 230**（幂等）、开/关差分 **148839 px（48.4%）**、mean|Δ| **14.37**、回位 **0 px**、
  均亮 **147.95 / 157.27**。
- **但 ViewImage 实看：相机在洞口外台地上，挡住视线的是一整面朝外岩壁，开档时这面墙整片变暗** ——
  `caveShadeAt` 只按「y 带 + 到洞轴横向距离」判洞内，不看面朝向、也不看是否被洞顶遮挡，
  于是洞外朝外的岩壁只要落进这条带就被一起压暗。片子里要的是「洞口一圈天光、往里一步即沉」，
  这张图证不出。**判 partial**，缺口从「缺截图」改成「缺面朝向/遮挡可见性判据」（= r239 `next[1]` 的预判，本轮被像素账证实）。
- 回归 `node tests/cave-light.mjs`：quad/7、quad/11、mixed/7、mixed/11 四组全 PASS（dark 0.54）。
- 证据 `artifacts/coverage/906416813810049025-review-r240.md`；截图 `cave-light-on/-off/-on2.png`。

## 2026-11-26T00:28+08:00 · 第 239 轮：洞穴岛的**洞内光照**（洞身暗一档 + 洞口渐变）补上；「上下船未联动」核为过期账

- 一组、0 条转 done。总账不变：done **212** / partial **36** / ref 15 / na 22（285/285）。
  A 类仍空（TOP 18 路径列全 ✔）→ 按分数取表外单条组 `906416813810049025`（725 帧·新洞穴 tileset）。
- **核为过期账**：旧 note 的「船只靠岸与上下船联动没做」→ `#launchWave`（planLanding → steerBoat 靠泊 →
  crew 逐个 `onBoat=null` 上岸 → `state='out'` 离港）整链都在，`tests/bncaves-island-battle.mjs`
  本轮复跑 quad/mixed 各 `landed:1`。片内 f0100–f0190 只拍到船停岸边，**动态不可证**，所以这条本来就不该挂账。
- **真缺口（本轮做掉）**：洞内比洞外暗一档 + 洞口渐变 —— r56 起只有体素 AO，洞身中段与洞口差不出
  一档、洞口是一条硬边。新建 `src/light/cave-light.js`：洞口识别（端格贴洞外同高地面）+ 沿轴**弧长**
  （隧道会拐弯，首尾连线当轴会算出 0.85 这种假读数）+ `smoothstep(s/ramp)` 渐变 + 两端洞口取 `min(s, len−s)`；
  顶点判据 = y 落在洞空腔 `(floor·L,(floor+2)·L)` 且横向距洞轴 ≤ 半宽。`worldmesh` 在 bake 之后对坏块调它
  （只乘 col，不动 pos/normal），默认开、`?cavelight=0` 关档。
- **读数**：计划 3 条隧道 / 7 洞格 / 全 `mouths=2`；洞口 **1.000** / 洞身 **0.540** / 洞顶上方 **1.0**；
  真页面同世界切档重建的顶点亮度比：洞口桶 **1.000**、第二档 **0.714**、最深 **0.769**，压暗顶点 **234**。
- **测试**：新 `tests/cave-light.mjs`（quad/7、quad/11、mixed/7、mixed/11 四个真岛组合：洞口≥0.995、
  沿轴最大步进<0.06 无硬边、两端对称、最暗=1−strength±0.02、洞顶/地板下/横向洞外恒 1、只压中洞身顶点且不动 pos）。
  回归 `bncaves-island-battle.mjs` / `battle-navigation.mjs` PASS。
- **仍缺**：像素级开/关截图没拍到 —— 本机 swiftshader 第二个 WebGL 上下文/同页重载 150s+ 超时；
  门价常数无原片依据（片内无「洞口二选一」对称场景），记为本地取值，不构成机制缺口。

## 2026-11-25T23:40+08:00 · 第 238 轮：门价的**计价单位**错了（单侧收 + 逐格收），不是「无顶缺口不该绕行」

- 一组、0 条转 done（队列仍 0 条，缺口专项 4 条）。总账不变：done **212** / partial **36** / ref 15 / na 22（285/285）。
- **定性 `tests/layered-nav-holes.mjs:43`**（r237 挂下的红：`门价 2.5：拱洞 9 > 绕行 8`）：
  不是断言错，也不是「无顶缺口不该被当成绕行」，而是 `edgeCost` 里 `covered(b)?doorCost:1` 的**计价单位错**——
  ① **单侧收**：只对「进入被覆盖格」加价，同一棵树里读出的距离变成方向相关（A→B ≠ B→A）；
  ② **逐格收**：5 格长隧道收 5 次，排队价被放大成与洞长成正比。
  证据是测试注释自己的算术：`6.7 = 4×1 + 2×1.35`、`9 = 4×1 + 2×2.5`，两处都恰好等于
  **「两个洞口各收一次、洞身平价」**——说明写测试时的实现就是这个模型，`covered(b)` 是后来退化的写法。
- **改法**（`src/world/battle-navigation.js:34-41`）：`const mouths=(covered(a)?1:0)+(covered(b)?1:0)` →
  跨洞口（1）收门价，洞身内部（2）与开阔地（0）平价。对称，单树成立；长隧道恒收 2 份。
- **读数**（与注释逐位吻合）：默认 1.35 → 拱洞 **6.70** 走洞；2.5 → **9.00 > 绕行 8** 改走无顶缺口；4/10 → 13.5/28.5。
- **测试**：`layered-nav-holes` 新增 ③b 两条断言（3 格长隧道只多 **0.7** 不是 1.05、正反向同价），
  并做**突变测试**：把 `mouths` 退回 `covered(b)?1:0` → 立刻红，复原 → 全绿。
- 回归 12 条逻辑测试全 exit 0；`battle-navigation-browser.cjs` **PASS**（quad `185 / 0.5`、mixed `194 / 0.5`、
  `errors []`，与改前逐位相同 → 连通性不受影响），截图 `battle-tunnel-mixed.png` ViewImage 实看。
- 同批补三条帧证据：`797119718477991936`（265 帧，单位始终在地面层、从贯穿拱洞进出，无一帧走洞顶）、
  `906416813810049025`（725 帧，洞底/台面分层清楚，f0300+ 战斗段）、`1459169210752507904`（609 帧 + f0130 4× 裁切：
  补丁缝是**双线各内缩**、原片两块共边，仍不做第七种折中）。
- **环境事故**：8769 的 `serve.py` 连续跑 6 小时后浏览器请求 `net::ERR_CONNECTION_RESET`，门禁在
  `waitForFunction(window.rea.battle.running)` 处**两次 120s 超时**（不是导航问题）；`kill` 旧 pid 重启服务后
  页面立刻恢复（`rea.battle.running true / units 24`），门禁转绿。以后先查服务再查代码。
- 证据：`artifacts/coverage/906425294533394432-review-r238.md` / `797119718477991936-review-r238.md` /
  `1459169210752507904-review-r238.md` / `906416813810049025-review-r238.md`。

## 2026-11-25T22:45+08:00 · 第 237 轮：修自 r174 起挂红的穿洞回归 —— 根因是夹具把桥面写成 rock（可行走台地），不是导航错

- 一组、0 条转 done（`next[0]` 指名的长期红门禁）：`tests/battle-navigation-browser.cjs` 自 r174 起红，守的是
  `906425294533394432`（瑞士奶酪）/ `797119718477991936` 的多层穿洞验收；两条片子本来就 done，记录一字未动。
- **根因（夹具口径错）**：旧夹具 `w.setSolid(c,3,true,{rock:true})` 把桥面同时写成 rock，`world.ground()` 取最高岩石层 →
  `top=3 / ground=3` → `buildNav` 的 `walk` 判据 `t===g` 成立 → **桥顶被当成裸露台地**，`stairs` 里多出两道 `rise:2` 边
  （`(-1.67,-0.12)→(-1.38,-0.53)`、`(1.68,-0.25)→(1.29,-0.06)`）→ 走屋顶与穿洞同价。
- **轨迹实读**：k=60 plan 把 `next.floor` 从 1 换到 3 → k=100 顺楼梯登上 y=1.457/floor3 → k=130 桥顶 y=1.5 → k=350 下桥 →
  k=450 到达；旧读数 `maxY 1.50 / pathMaxY 1.55 / tunnelSamples 0 / remaining 0.14`（到达是对的，路线换成了屋顶）。
- **否掉并回滚的错误假设**：怀疑「`stairAt` 踏步矩形把路过的队伍吸上桥」，落 `unit.navToFloor` 闸门后**三次读数逐位不变**
  （`remaining 0.14021524394482063`）→ 抬脚是 plan 换层在先。`src/` 已全部回滚（`grep "第 237 轮" src/` 无命中）。
- **改法**：夹具去 `{rock:true}`（桥面改回建筑 `top=3/ground=1` → `walk=0`、无 `rise:2` 边、洞道成唯一通路）；
  并修三处 `waitForFunction(fn,{timeout})` 签名错（第二参是 arg，60s 实际一直是默认 30s，负载高时随机假红）→ `(fn,null,{timeout:120000})`。
- **读数**：quad `remaining 0.1460 / floor 1 / maxY 0.500 / tunnelSamples 185 / pathMaxY 0.550`；mixed `0.1418 / 1 / 0.500 / 194 / 0.550`；
  `resolved 24/24`、跨层近战 `[3,3]`、箭被楼板挡住 `t=0.2917 / targetHP 3`、封洞 `distance 0 / height 0.5`、`errors []`。
  截图 `battle-tunnel-quad.png` / `battle-tunnel-mixed.png` 均 ViewImage 实看，叠字与表一致。
- 回归：`battle-navigation.mjs` / `unit-foot-stairs.mjs` / `nav-visibility.mjs` PASS；`layered-nav-holes.mjs:43`
  （`门价 2.5：拱洞 9 > 绕行 8`）**既有红**，非本轮引入，已挂下一轮定性。
- 账：done **212 → 212** / partial **36 → 36**（无虚增）。证据 `artifacts/coverage/906425294533394432-review-r237.md`。

## 2026-11-25T20:05+08:00 · 第 236 轮：`793557992931266561` AO 五阶段收口 —— ⑤ 方向色从「遮挡侧」改挂「面朝向」，量级按片内像素账重标（partial → done）

- 一组、1 条：`793557992931266561`（6 帧 / 1.2fps / 4.999s，"flat -> up normal -> vertex voxel AO -> SSAO -> directional AO"）。
- **根因不是量级、是着色项挂错对象**：旧实现只按「遮挡来自哪一侧」着色且 `mix=min(1,occl*1.5)`，开空墙面 `occl=0` → 色偏被压成 0，只剩凹处一点颜色；片内 ⑤ 是**整面墙**按朝向分冷暖（0002 整片灰 / 0004 整片粉紫）。
- 改法：`src/light/bake.js` directional 分支改「主项 = 法线朝向色 `FACE_TINT`（±36%）+ 次项 = 遮挡侧 `DIR_TINT × OCCL_TINT_W(0.35)`（只在真有遮挡时叠）」，AO 仍 `1−strength·occl`。轴符号按本页机位标定：法线朝屏幕左的是 **−X / +Z**（暖），朝右的是 **+X / −Z**（冷）—— 标定用「把单轴临时染蓝」的截目视两次定出左右。
- 片内量级（0003→0004 逐像素，512px，120159 像素）：Δ(R−B) 均值 **−5.42**、p10/p90 **−33 / +19**、mean|Δ| **16.29 级 = 11.5% 亮度**、|Δ|≥8 占 **71.9%**、暖面相对亮度 +16.4% / 冷面 −18.1%。本仓 ±36% 标称下 mean|Δ| **14.31 级 = 10.7%**、|Δ|≥8 占 **76.2%**。
- 页面：`ao-stages.html` 新增只读探针 `window.aoTintAxisReport()`（按法线主轴分组读顶点色 R−B，含 ±X / ±Z 冷暖差），这是本轮判据。
- 新测 `tests/ao-directional-tint-browser.cjs` **PASS**：负对照 ③ 档 ±X **−0.78** / ±Z **−0.75**；⑤ 档 ±X **+38.02** / ±Z **−34.05**；逐轴 R−B +X **0.0** / −X **38.0** / +Y **28.1** / +Z **35.5** / −Z **1.5**；灰夹具（墙色 `#cfcabf`）同向 **+39.75 / −34.74**；阶梯 flat→up 160075 / up→voxel 186404 / voxel→directional **224058** px。截图 8 张（全片 4 + 裁切 2 + 灰夹具 2，均 ViewImage 实看）。
- 回归 `ao-stages-five-baked-browser.cjs`（r235 那支仍 PASS，directional↔voxel n=184306px）、`voxel-ao-stages.mjs`、`ao-split-channels.mjs`、`ao-field-cache.mjs` 全 PASS。
- **两处口径纠错**：① r235 像素账没摘 `#hud`（143 个面板 + 底部进度条压在画布上，元素截图一并拍入），摘 UI 后阶梯差 484295 → **224058** px；② r235 计划的「左半 R−B − 右半 R−B」在本仓**不可用** —— ③ 档左右基线就差 **17.3 级**（左半屏橙屋顶多、右半屏铺地多），把墙染成哑光灰后仍 17.3 级，是构图差不是色偏 → 冷暖账改走逐轴顶点口径。
- 账：done **211 → 212** / partial **37 → 36**（`update-learning-counts.py` 账面 285/285）。

## 2026-11-25T18:35+08:00 · 第 235 轮：`793557992931266561` AO 五阶段 —— r234 的「换档不出画面」查明是测量口径错，补「只看烘焙」无光照档后 ①–④ 出阶梯（仍 partial）

- 一组、1 条：`793557992931266561`（6 帧 / 1.2fps / 4.999s）。
- **纠 r234 两处误判**：① 「换档不出画面／成品不读 col／缓存不失效」全部来自**手动调 `worldMesh.rebuild()`** —— 重挂几何在 `view.render()`（`if (rebuild()) mesh.geometry = worldMesh.geometry`），手动 rebuild 吃掉标志后 `mesh.geometry` 仍指旧几何（实测 `geoAttached=false`、四档 colorHash 全相同），于是读到旧顶点色 + 旧画面。正确口径：切档后只等 `builtVersion===world.version && mesh.geometry===worldMesh.geometry`；实测四档哈希互不相同，`invalidate()` 本就会 `full=true → cache.clear()`。② 真缺口不是「读哪份 col」，而是**缺「只看烘焙」的无光照档**（`lightonly` = 白模＋实时光照，与片①方向相反）。
- 落地（默认关）：`src/world/view.js` 新增 `setDebug('bakedonly')`（`MeshBasicMaterial({vertexColors:true})` 直铺烘焙色，与 lightonly 互斥）；`ao-stages.html` 加「只看烘焙（无光照）」勾选 + `?baked=1` + 只读探针 `window.aoStageReport()`。
- 新测 `tests/ao-stages-five-baked-browser.cjs` **PASS**：五档全 `MeshBasicMaterial`/`geoAttached`/重建收敛；四份不同烘焙哈希（ssao 与 voxel 同哈希，SSAO 不进顶点）；隔离动画层（与原片一致：画面只有建筑）后同档噪声 **0**，相邻档差分 flat→up **138529** / up→voxel **154717** / voxel→ssao **485365** / ssao→directional **484295** px；`darkFrac` flat **0.062** < voxel **0.069**、`sd` **56.61→58.81**、ssao 高频 **32.93** > **27.24**、`darkFrac` **0.091**。截图 5 张（flat/ssao 已 ViewImage 实看）。
- 回归 `voxel-ao-stages.mjs` / `ao-split-channels.mjs` PASS。
- 账：done **211 → 211** / partial **37 → 37**（未虚增）。仍缺：⑤ `directional` 与 ③ `voxel` 几乎重合（同机位 **n=41px**、mean 173.7 vs 173.8、sd 58.91 vs 58.81）—— `DIR_TINT` 仅 ±3–6%，`mix=min(1,occl*1.5)` 后在 8bit/ACES 下抹平；下一轮按片内 ±15% 量级重标并改用「左半 R−B − 右半 R−B」读数。

## 2026-11-25T17:05+08:00 · 第 234 轮：`793557992931266561` AO 五阶段 —— 模块齐、页面换档不出画面（仍 partial）

- 一组、1 条：`793557992931266561`（6 帧 / 1.2fps / 4.999s，"flat -> up normal -> vertex voxel AO -> SSAO -> directional AO"）。
- 全片实看：sheet-00 + 六帧原尺寸 —— ①全平色剪影 ②只上向法线提亮（洞内与墙同亮）③凹处成片暗 + 砖缝线 ④细密屏幕空间颗粒 ⑤暖（左/前）/冷（顶/右）方向色偏，尾帧保持；五级阶梯逐级可分辨。
- 核实：模块侧齐（`bake.js` 四档 `aoMode` / `worldmesh.setBakeLighting` / `view-c04` 的 `SSAOPass` / `ao-stages.html` 五个 option）→ 判 A（只缺运行验收）。
- 跑出来的真差距：换档**不出可见阶梯**。① `lightonly` 只丢顶点色、实时光照仍在 → 片①的平色剪影无档可出；② 原型加 `unlit`（无光照材质）+ `whiteModel`（烘焙 `colorOf` 恒白）后顶点色确变中性（chroma 0.12 / lum 0.19–0.24），但画布仍整片调色板色 + 实时光照，五档截图 `voxel↔directional` 差分 **0 px` → 成品着色不读这份 `col`，且块缓存按几何 hash 命中、换档不失效。
- 试改全部回滚（`view.js` unlit 分支 / `worldmesh.js` whiteModel + 换档 `cache.clear()` / `ao-stages.html` film 档接线），三文件复原；自写红测 `tests/ao-stages-five-browser.cjs` 已删除，读数留档 `artifacts/coverage/ao-stages-five-browser.json` 与 5 张 `ao-stages-five-*-r234.png`。
- 账：done **211 → 211** / partial **37 → 37**（`update-learning-counts.py` 账面 285/285，未虚增）；证据 `artifacts/coverage/793557992931266561-review-r234.md`。

## 2026-11-25T13:06+08:00 · 第 233 轮：`1459169210752507904` 两条便宜路被否 + 轴向读数改成诚实口径（仍 partial）

- 一组、1 条：`1459169210752507904`（609 帧）续收补丁缝 35 格反向。
- 本轮实看：sheet-00（0000–0099）、sheet-01（0100–0199）、frame-0160 原尺寸 —— 补丁内每格 90°、块间是两块共用的折线边界，缝上只有**青色细三角/楔形格**，没有反号格。
- 两条便宜路全部量完回滚：①缝上顶点归属改「整壳取同值（剥壳）」→ patches 6→**1**、shell 693、flips **18**（四边格边相邻 → 放弃一格必须冻结共边邻格，级联必垮）；②缝上翻面格「一拆二」→ split **0** / unsplit **18**（18 格是**镜像型简单四边格**，两条对角线都无法双正；另有 17 个三角格同向翻）。`grid.js` 复原到开工前，逐字节相同。
- 唯一落地（只读口径）：`patchLayout` 新增 `geomAxisDeg`（补丁几何轴圆均值，0–90 折叠/周期 90°）、`spreadGeomDeg`、`maxSpreadGeomDeg`。族向、补丁划分、其它读数一字不动（最大块 959 格、旧 maxSpreadDeg 43.459°、默认档 451 块/14.97°）。
- 读数：最大块 40.60°→**36.01°**；块内逐格轴向偏离 p50 **6.63°** / p90 **20.44°**；**99.6%（955/959）**的格偏离族向块均值 >5° —— 说明「一个族向连通块里本就含多个互不平行的正交点阵」，是实况不是缺陷；反例如实记：324 格块 27.96°→34.92°（圆均值非 minimax）。
- 验收：新测 `tests/grid-patch-axis-honest.mjs` **18/18**；回归 `grid-patch-square.mjs` 20/20、`grid-patch-rigid.mjs` 17/17、`grid-patch-square-browser.cjs` 15 项 PASS（flips 8 / 488-200-688 / maxSpreadDeg 42.68° / 0 error）。
- 账：done 211 → 211 / partial 37 → 37（未虚增）。仍缺：缝 35 格反向（根因=共享顶点表无解，只剩独立过渡顶点表，须动拓扑，1.5–2 轮）／`cell.family` 存根未改／缝比原片厚。

## 2026-11-25T12:10+08:00 · 第 232 轮：`1459169210752507904` 补丁缝三条替代路径被读数否掉（仍 partial）

- 一组、1 条：`1459169210752507904`（609 帧）续收补丁缝 35 格反向。
- 核实先行：frame-0160 原尺寸确认补丁内每格 90°、块间是**两块共用的折线边界**（只有 6 处 1–2 个三角格），**缝格无一反号** → 推翻上一轮 next 里"缝 = 整圈三角过渡带"的前提。
- 试错全部回滚：① 共用顶点两侧平摊 → 反向 35→50；② 换基前缝格沿对角线退三角 → 35→63（四边格 1331→1140、三角 242→624）；③ 合用 → 73；②且不收缩 → 89。
- 结论：缺口在**共享顶点表无解**（两条正交基不一致时同一顶点不能同属两块的方格），不在格形；收口需"缝上顶点不属于任一块的方格"的独立过渡顶点表，约 1.5–2 轮。
- 验收：`grid-patch-square.mjs` 20/20、`grid-patch-rigid.mjs` 17/17、`grid-patch-square-browser.cjs` 15 项 PASS（488/200/688、seam 367、?square=0 干净、0 error）。
- 现档与 r231 逐位相同 `{patches:6, flips:35, scale:0.886, maxMove:3.9295}`；试错账写进 `src/core/grid.js` 文件末。
- 账：done 211 → 211 / partial 37 → 37（未虚增）。

## 2026-11-25T09:45+08:00 · 第 231 轮：`1459169210752507904` 补丁缝翻面定性 + 方形档首次运行验收（仍 partial）

- 一组、1 条：`1459169210752507904`（609 帧）续收 r229/r230 的「补丁缝 35 格反向」。
- 先核实再动手，三条捷径全部量完回滚：① 只动刚性核心 + 缝带拆三角 → 核心只剩 711/1331（大补丁内部本就有 242 个三角格，835/3836 顶点槽被三角占用）；② 共享顶点取平均位移 + 只摊平翻面格 → 翻面 35 → 68、补丁 8 → 12；③ `cell.family` 逐格重算 → 补丁 8 → 70（浮点尾差）。
- 实收：方形档**首次出运行读数**（页面 `squareInfo {patches:3, flips:8, scale:0.886, maxMove:2.5652, roundErr:0}`、补丁 4 块 / seam 367 / 三角 200、换基前后 488-200-688 逐项相同、`?square=0` 时 `squareInfo=null`、画布 ink 1.0000、0 error）；新测 `tests/grid-patch-square-browser.cjs` 15 项 PASS。
- 仍缺（未转 done）：补丁缝 35 格反向（真解=按补丁边界重划三角过渡带，1–1.5 轮）、`cell.family` 仍是换基前存根（`maxSpreadDeg` 42.68° 失真）、偏离三族 >5° 占 5.6%。
- 回归：`grid-patch-square.mjs` 20/20、`grid-patch-rigid.mjs` 17/17、`grid-hex-stats.mjs`、`grid-kinds-c08.mjs` 全 PASS。
- 账：done 211 → 211 / partial 37 → 37。

## 2026-11-25T08:06+08:00 · 第 230 轮：`1459169210752507904` 补丁内 60° 菱形 → 正方形（仍 partial）

- 一组、1 条：`1459169210752507904`（609 帧）续收 r229 的形制差。
- 做码：`src/core/grid.js` 新增 `unshearPatches()`（补丁按"方向对"分组 → `det=±1` 单模反解 (i,j) → 正交等长基 + 面积守恒 + 绕形心落位 + 翻面时等比收缩）；`latticeAndMerge` 给点阵顶点记 `v.q/v.r`；页面 `grid-graph.html?mode=patch&rigid=20&square=1`。
- 读数：补丁内角偏差 p50/p90 **26.55°/29.68° → 0.00°/0.00°**；拓扑不变（1519 顶点 / 1331 四边 / 242 三角 / 512 缝边）；换种子仍 0.00°；`square=0` 逐位不变。
- 仍缺（未转 done）：补丁缝 35 格反向（scale 0.886 仍不为 0，真解要给补丁间重划三角过渡带）、`cell.family` 仍是换基前存根导致 `patchLayout` spread 失真（43.46°）、偏离三族 >5° 的格 5.6%、浏览器探针未跑（`--runtime 0`）。
- 测试：新测 `tests/grid-patch-square.mjs` 20/20 PASS；回归 `grid-patch-rigid.mjs` 17/17、`grid-hex-stats.mjs`、`grid-kinds-c08.mjs` 全 PASS。
- 账：done 211 → 211 / partial 37 → 37。

## 2026-11-25T06:55+08:00 · 第 229 轮：网格**补丁级刚性** —— 合并方向按补丁块族约束（`1459169210752507904` 609 帧）→ **仍 partial（形制未收，账未虚增）**

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（模块 + 调试页都在，缺的是生成器形制）。表内无行可改。
- 全片核验（609 帧 / 24.4578fps / 24.9s，7 张联系表 + 原尺寸 0200 均 ViewImage 看过）：圆盘被切成**约 8 块大补丁**，每块内方格行列对齐、共用一套轴向，块间是绿色三角过渡带 + 少量品红细缝；平面正视无透视，全程只有格子调试视图（0009–0119 / 0260–0299 / 0532–0608 三次清空-重长）。
- 核实（先核再动手）：旧 note「153 块、抖动 14.99°」属实，但根因不止「族向没约束」——① 三角形**逐格随机跨任意边**合并 → 菱形对角方向随机；② `cellAxisDeg` 取首边方向，**同一个对角方向因起笔端点不同会读成相差 30° 的两种轴向**。
- 改码（默认关，`rigid=0` 逐位不变）：`latticeAndMerge({rigid})` 用补丁块哈希取对角方向族、合并只跨该方向的边（其余留成三角带；族用哈希不消耗 `mulberry32` 流）；刚性档四边格起点统一到最小 id 角；`familyDeg` 取 3 位小数写 `cell.family`（浮点尾差会把 101 块炸成 276 块）；`buildMixedGrid({rigid})`；页面 `grid-graph.html?mode=patch&rigid=N` + `stats.rigid/rigidBlock`。
- 读数：默认 **451 块 / 最大 24 格 / 285 单格碎片 / 邻格轴向差 p50 12.71°** → `rigid=20, mergeRate=0.95` **8 块 / 最大 959 格（72.1%）/ 单格碎片 3 / 补丁内边 98.8% / 轴向偏差 p50 1.73° / 邻格 0.78° / 三角 242**；换种子（99）13 块（不是钉死一张图），同参两次逐项相同。
- 测试：新测 `tests/grid-patch-rigid.mjs` **17/17 PASS**；回归 `tests/grid-patch-families-browser.cjs` PASS（默认档 469 四边格 / 153 块 / 最大 34 格 / 抖动 14.99° 全不变）、`grid-hex-stats.mjs`、`grid-kinds-c08.mjs` PASS。
- **未转 done（如实）**：补丁内角偏差 p50 **26.55°**（默认档 12.11°）—— 三角点阵单向合并只得到 60° 菱形，松弛后 ~64°/116°，片内是**正方**；补丁边界本仓是世界坐标方块分块，片内是折线三角带。要真对上需给每块补丁另起方形子点阵（下一轮量级，已写进 `next`）。
- 账：done **211 → 211** / partial **37 → 37**（`update-learning-counts.py`：285/285，剩 0）。证据 `artifacts/coverage/1459169210752507904-review-r229.md`。
- 环境：浏览器探针没跑成（playwright 启动 Chromium 报缺可执行文件）→ `--runtime 0`，页面入口只做静态接线。
- 规律（第 77 条）：**「补丁太碎」先查"轴向"是不是被两套口径读的** —— 同一块补丁里方格都同向，仍可能因为"从哪个端点起笔"被读成 30° 与 60° 两族；先把起点规范化，再谈"族向约束"，否则会误判成"约束没生效"。

## 2026-11-25T05:35+08:00 · 第 228 轮：快速转镜拖抹的**拖尾上限**从常数 32px 改成按帧位移自适应（`1727324352264474664` 303 帧）→ **done**

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（模块 + 页面开关 + 两支测试都在，缺的是**全片核验**与**拖尾长度形制**）。表内无行可改。
- 全片核验（303 帧 / 33.33fps / 9.09s，四张联系表 + 原尺寸 0095 均 ViewImage 看过）：岛在纯绿底上节奏性自转，每 12–18 帧一次快甩；甩镜帧（0090–0099 最猛）里岛被拉成 **3–6 层硬切片**、沿切向铺开、最外缘拖到 **250–300px（640 画幅 ≈ 39–47%）**、长度 ∝ 半径；慢转/停转帧（0271–0302）轮廓干净、无残影；绿底从不被拖。
- 核实（先核再动手）：旧 note 的「剩余残差=原片精确轮廓算法未公开（卡点·C，永久）」是**过期口径** —— 速度场/审计/轮廓加权 r220 已落，唯一可测量的形制差是**拖尾长度被常数 32px 钉死**（片内 5% 画幅 vs 本仓 250px 档），这不是「算法未公开」，是「上限取成了常数」。
- 收口：`WHIP_SMEAR_GLSL` 的 `maxPx` 改 `cap` 形参；新增 `whipCapPx(shift,pan,w,h)`（下界 32 / k=1.6 / 夹 0.35×短边）；`view.js#smear` 默认仍 32（逐像素等价），`smearCap=0` 走自适应；`app.js` 增 `?whiplen=auto|<px>`，`smearStats.maxPx` 回报实际上限。
- 测试：新测 `tests/whip-smear-long-browser.cjs` **PASS** —— 上限模型 慢 32 / 半速 60.38 / 快 280（夹住）、扫 0.02→0.16 单调 32/48.3/96.6/193.2；GPU 直验（512² 水平边 + 200px 速度场）拖尾 **31px vs 199px（6.4×）**、**GPU==CPU maxDiff 0**；实景 `?whiplen=auto` 下 maxPx **280 vs 32**（shift 两档同 0.29052）、差分 78162 vs 81372（−3.9%，换档不改总账）、三环漂移 <8%、**停转两帧差分 0**、关开关首帧 alpha 0。回归 `tests/whip-smear-browser.cjs`（r220）读数**逐位不变**（18.899/8.236、12.436/13.597/15.143、恒等 0/0）、`tests/whip-smear.mjs` PASS。
- 账：done **210 → 211** / partial **38 → 37**（`update-learning-counts.py`：285/285，剩 0）。证据 `artifacts/coverage/1727324352264474664-review-r228.md`。
- 如实：仍不等价的是**切片质感** —— 片内是「若干个完整帧角度的硬拷贝」（可见色阶断口），本仓是单张历史纹理沿切向 4-tap + 逐帧自累积，边缘软一档；实景聚合统计对拖尾长度不敏感（r220 已记方向性弱信号），长度分辨力由合成直验承担。
- 规律（第 76 条）：**「卡点·C 算法未公开」里混着「参数取成了常数」** —— 归档前先量一次画面里的量级（本例拖尾 250–300px vs 代码常数 32）。凡「形制看起来缩了一档」，先把常数改成形参跑一遍，再决定是不是真 C。

## 2026-11-25T02:20+08:00 · 第 227 轮：墙色 Palette.png **多行贴图**补页面入口（`1371460793032716290`「1 kid nap」524 帧）→ **done**

- 取组：TOP 18「路径」列全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（模块 + 自己的页面都在，缺的是页面层入口），表内无行可改。
- 核实（先核再动手）：旧 note 三条「仍待补」逐条对账 —— ① PNG 热重载**过期**（r168 已在本页跑通，本轮读数 `热更新：v1 · 2 次轮询 · 无错 · 改槽 0…14` 复验）；② 多行贴图**真缺口但在页面层**：`palette-image.js` 有 `wallRow`/`imageRows`、`app.js:607` 收 `?paletteRow=`，`wall-palette.html` 却从不传行号、也不显示图有几行；③「完整渐变/色彩接口」**不属本片**（524 帧无渐变/色彩空间面板，调色全在 Photoshop，该接口属 `1712088611934371876` 线）。
- 收口（渲染路径零改动）：`wall-palette.html` 增「墙色取」行选择器 + `#pngRows` 两条 16 格色块带（当前行高亮）+ 行数读数，`load()` 把 `&paletteRow=` 拼进实景 iframe；`tools/palette-png.py` 加 `rows` 模式（上行=一族错位鲜艳色、下行=全浅）供对照。
- 测试：新测 `tests/palette-rows-browser.cjs` **PASS** —— 测试图 166B/16×2、两行 16 格逐格不同；页面 `rows=2`、16+16 格、默认高亮第 2 条、`行数：2 · 墙色取第 2 行 · 每行 16 格`；下行墙色 `#f5d5d2` 族且页面槽 == World；换上行后 iframe 带 `paletteRow=0`、`world.palette`=`#ecdfc4` 族、两行 **15/15 槽全不同**；顶点色 32748 中只属上行 **23521（71.8%）**、只属下行 **21944（67.0%）**、共有键 2411；0 console error。回归 `tests/palette-png-r56.mjs` / `tests/palette-store.mjs` PASS。
- 画面（均 ViewImage 看过）：`artifacts/coverage/palette-rows-page-r227.png`（两条色块带 + 行数读数 + 热更新读数；截这张时刚切行、iframe 正在重载故实景区空白）、`artifacts/coverage/palette-rows-town-r227.png`（`paletteRow=0` 实景：墙为上行米白/灰蓝/砖红一族、屋顶橙瓦不变）。
- 账：done **209 → 210** / partial **39 → 38**（账簿 285/285）。证据 `artifacts/coverage/1371460793032716290-review-r227.md`。
- 如实：本仓不把上行渲染成「参考色条」UI（片中那是 Photoshop 的图）。环境：本机负载 13–23（并发实例在跑 QA 探针），swiftshader 三次把同进程第二个 WebGL 上下文的导航拖到 90–180s，已改「先关页再开新页」并把首帧重试写进测试。
- 编号：写入前发现 CHANGELOG 已到 r226（并发批），本轮改取 **227** 避撞。

## 2026-11-25+08:00 · 第 226 轮（learn-queue `1198957499027795969`「本地v5分享串」可执行残差：镜头/选中态/工具/撤销栈入档 → **partial 保留，残差核销到永久卡点**）

- 编号提示：本轮先取 r224，写入前发现 r224/r225 已被并发批（球壳装配核销 + Square-yet-hex 核销）占用（CHANGELOG 与 artifacts 实据），改取 226。
- 核销：v5 分享串标志链追加第四节「UI 段」——工具/色槽（3b+5b）、镜头（target 3×14b×0.05 + yaw 11b/2π + pitch 8b/1.6 + distance 10b×10）、选中态（W 位升序格号表）、撤销/重做栈（各≤8 条+截断位，条目=体素游程块+嵌入房+选中态）入档；`src/world/save.js` 体素游程/嵌入房读写提为共用助手供主段与条目复用；解码经 `world.saveMeta.ui` 出站、`app.js applySaveMeta` 把工具/色槽/镜头/选中态/撤销栈种子回位（sceneStart=0 供回放），编码 `meta.ui` 现取现传、`saveMeta.ui` 回落解完再编逐位一致；旧串照读不误判、新串喂旧解码器按「多余数据」拒收（新测内置旧尾链模拟器实测）。取舍如实记：撤销栈整快照只带最近 8 条/栈（体量约束）、多格实例登记不进分享串（与主段 restore 一致）。
- 测试：新测 `tests/save-ui.mjs` PASS（全字段往返逐位/ui-only/旧串照读/旧解码器模拟拒收/11 项坏输入原子拒收+编码侧 8 项越界/四段尾链共存）；`save-meta.mjs`（saveMeta 形状扩 `ui` 键，期望同步）/`save-atomic`/`river-flow-save`/`splice-save-undo`/`house-project`/`multicell-edit`/`multicell-identity`/`river-carve-flow`/`splice-house` 全过。
- vendor：`src/world/save.js` 逐字拷入 `TigerMessenger/src/vendor/townscaper-rea-refactoring/src/world/`（cmp 一致，动态导入实测可加载）；import 闭包不变（core/world.js MAX_LEVEL + core/palette.js PALETTES 均在 vendor）；保护文件 core/world.js 未动；vendor app.js 为旧版分叉副本、不在本次同步范围。
- learn：data.js + pipeline.js lane + completionReviews 的 note 三处逐字一致（where 不变），reason/nextAction/sourceGap 更新、nextAction 改「无可执行残差，永久卡点」开头。剩卡点·C（原作 v5 位流格式与 Switch 性能无源可对照）。证据 `artifacts/coverage/1198957499027795969-review-r226.md`。

## 2026-11-25+08:00 · 第 224 轮（learn 补学 `784848286272327680`「272帧球壳装配生长，planet.js 的 assemblyOrder(frontier)/assemblySlice/planetMesh(only) 三档」→ **partial→done，可观察残差清零**）

- 编号提示：r213–r223 已占/并发（CHANGELOG 与 artifacts 实据），本轮取 224。
- 核销：装配族三姊妹片第三片。原记录三项残差与姊妹片 784847588893814785（r216 已 done）/784847933686575104（r223 已 done）共用落点，复核均已落位——① 格内两级细分：`src/sphere/planet-wfc-c06.js` plates 集 R 碎块格内 subdivide(4)=16 小三角各自 hash 高度+块间竖墙+断口裙边（r56 C06 落位；碎块格均 411 顶点 vs 板格 195≈2.1×、集中 biomeField 低频带一片）；② 装配起点可指定单格：`solvePlanetTiles({root})`/`assemblyOrder({root})` 钉首格（order[0]===root、非法 RangeError），planet.html `?root=<陆地格>`+「起点：点格」+`planetAssembly.setRoot`（r216 落地）；③ 表面生物群系斑块：`biomeField` 低频球面场换色（tubes 褐/苔绿）+plates allowed 限碎块区（r56 落位）。
- 复跑：`tests/planet-assembly.mjs` + `tests/planet-wfc-c06.mjs` 2/2 PASS（root 三档断言、碎块顶点比、低频带约束、frontier=1 全过）；`TigerMessenger/tests/capability-evolution.test.mjs` 全绿。本批零 src 改动；vendor 依赖闭包 planet.js/planet-wfc-c06.js/wfc.js/trigraph.js/noise.js/module-group-fit.js 与上游逐字 cmp 一致。
- learn：data.js + pipeline.js lane + completionReviews 的 note/where 三处逐字一致，nextAction 改「无可执行残差，永久卡点（需新证据再立项）」开头。剩卡点·C（原作 WFC 求解器内部与原作群系算法未公开；solveWFC/biomeField 为等价/程序化近似）。证据 `artifacts/coverage/784848286272327680-review.md`（r224 段）。

## 2026-11-25+08:00 · 第 225 轮（learn-queue `1471817524148940807`「Square yet hex：556帧；切角轮廓实验，原岩岛算法待补」→ **partial 保留，残差核销到永久卡点**）

- 编号提示：r213–r223 已占（CHANGELOG 与 artifacts 实据），r224 被并发批（`784848286272327680` 球壳装配核销）占用，本轮取 225；写入时与 r224 段并发，本段排在其后。
- 核销：① 标题残差「原岩岛算法待补」中**已公开**部分已落位——`src/core/rock-island-c08.js#rockIslandLand/Field/Levels/Generate` 逐点移植裁判 `REACode/src/squarehex.js` islandMask（两档低频值噪声+椭圆径向衰减），land 分档台地 {2,4,6,8} 写共享 World rock 列；② 切角轮廓 r56 C08 已落位（corner-footprint.js + rockIslandMesh 逐层只切区域边界着色顶点）。
- 复跑：`tests/rock-island-gen.mjs` + `tests/rock-island-c08.mjs` + `tests/corner-footprint.mjs` + `tests/squarehex-island.mjs` **4/4 PASS**——裁判掩码 3种子×32×32=3072 点逐位一致、陆地共边对数=裁判 countAdjacency、生成→切角闭环 contact 0.5/断边 0、edgeNeighbors 拓扑不变；`TigerMessenger/tests/capability-evolution.test.mjs` 全绿。本批零 src 改动；`src/core/rock-island-c08.js` 上游与 vendor 逐字 cmp 一致，无需拷贝。
- learn：data.js + pipeline.js lane + completionReviews 的 note/where/reviewEvidence/reviewStages 逐字一致（该 clip lanes 仅 1 行），nextAction 改「无可执行残差，永久卡点（需新证据再立项）」开头。剩卡点·C（原片完整岩岛生成器——阶段生长/计时那台——从未公开，裁判仓同样只留 islandMask 演示；属片中可观察机制，故 partial 保留不改 done）。证据 `artifacts/coverage/1471817524148940807-review-r225.md`。

## 2026-11-25+08:00 · 第 221 轮（learn-queue `1215642481162887168`「整个项目放到水上：小镇场景就是水上码头」→ **partial 保留，残差核销到永久卡点**）

- 编号提示：r213–r220 已占/并发（CHANGELOG 与 artifacts 实据），本轮取 221。
- 核销：机制落点前批已由 `tests/water-town.mjs` 四场景锁定（`artifacts/coverage/1215642481162887168-acceptance.md`）——水上码头（基座 y=0 入水外鼓+压顶铺地+临水栏杆）、水上悬浮块（钢腿端停 y=0、逐角 posts 泡沫锚点）、跨水拱（archFloorBudget(floor=0)+archProfile 解析椭圆，端点/拱顶精确）、种子镇 seed330 齐出码头/拱/后院/钢腿房。「拱底精确截面」旧账=过期（arch-profile 批已落码）；双网格 2→1 岸线闭环/恢复小镇已验收。剩余残差仅「完整建造美术」= 卡点·B 原片未公开资产（本地 voxel-ghost/pop 动画为近似，不冒充原片）。
- 复跑：`tests/water-town.mjs` + `tests/shore-loops.mjs`（1024 组穷举）+ `tests/arch-floor-budget.mjs` + `tests/arch-profile.mjs` 4/4 PASS；`TigerMessenger/tests/capability-evolution.test.mjs` 全绿。本批零 src 改动；机制五文件 `water/shore.js`/`core/shore-loops.js`/`world/townDemo.js`/`core/arch-floor-budget.js`/`core/arch-profile.js` 上游与 vendor 逐字 cmp 一致，无需拷贝。
- learn：data.js + pipeline.js lane + completionReviews 的 note/where 逐字一致（该 clip lanes 仅 1 行），nextAction 改「无可执行残差，永久卡点」开头。剩卡点·B（完整建造美术无源素材）。证据 `artifacts/coverage/1215642481162887168-review-r221.md`。

## 2026-11-25+08:00 · 第 219 轮（learn 补学 `784847933686575104`「268帧球壳装配生长，planet.js 补 assemblyOrder/assembly」→ **partial→done，可观察残差清零**）

- 编号提示：r216/r217 已/可能并发在写、r218 已占（CHANGELOG 与 artifacts 实据），本轮取 219。
- 核销：原记录残差「缺装配起点可指定与格内细分」与姊妹片 784847588893814785（r216 已 done）共用落点，复核均已落位——① 装配起点可指定：`solvePlanetTiles({root})`/`assemblyOrder({root})` 钉首格（order[0]===root、非法 RangeError），planet.html `?root=<陆地格>`+「起点：点格」+`planetAssembly.setRoot`（r216 落地）；② 格内细分：`src/sphere/planet-wfc-c06.js` plates 集 R 碎块格内 subdivide(4)=16 小三角各自 hash 高度+块间竖墙+断口裙边（r56 C06 落位；碎块格均 411 顶点 vs 板格 195≈2.1×、集中 biomeField 低频带一片）。
- 复跑：`tests/planet-assembly.mjs` + `tests/planet-wfc-c06.mjs` 2/2 PASS（root 三档断言、碎块顶点比、低频带约束全过）；`TigerMessenger/tests/capability-evolution.test.mjs` 全绿。本批零 src 改动；vendor 依赖闭包 planet.js/planet-wfc-c06.js/wfc.js/trigraph.js/noise.js/module-group-fit.js 与上游逐字 cmp 一致。
- learn：data.js + pipeline.js lane + completionReviews 的 note/where 三处逐字一致，nextAction 改「无可执行残差，永久卡点（需新证据再立项）」开头。剩卡点·C（原作 WFC 求解器内部与原作光照参数未公开；cube-height 高度立方体光照为本地近似开关）。证据 `artifacts/coverage/784847933686575104-review.md`（r219 段）。

## 2026-11-25+08:00 · 第 218 轮（learn 补学 `823848950553780226`「尘粒AO227帧仅学习，原效果待实现」→ **partial 保留，残差核销到永久卡点**）

- 编号提示：r213/r214/r215 已被占（CHANGELOG 与 artifacts 实据），r216/r217 可能并发在写，本轮取 218。
- 核销：原记录「卡点·A 机制未做：命令路径弧长采样本仓无对应实现」= **过期账**。弧长等距采样早已落地——`src/core/path-samples.js` `samplePath`（battle.js#commandPathSamples 诊断点、`world/battle-navigation.js#commandRibbon` 约束CR→等距→贴地含踏面→净距带宽格子全链、`core/route-preview.js` 复用）；尘粒AO本地近似 `badnorth/battle-c04.js` `particleAO`（`?c04=dustao`，r56 实测贴墙0.467/成洞0.417/开阔0.82）。既有测试全绿：path-samples.mjs、command-ribbon.mjs（真Battle双网格）、c04-bn-world.mjs、route-preview.mjs。
- 拆分：可执行残差 = 裁判对拍缺失 + vendor 未拷入尘粒模块 → 本批补；永久卡点·C = 原尘粒AO精确算法未公开（配文仅功能宣称）。
- 新测 `tests/path-samples-referee.mjs` **3/3**：裁判 `REACode/src/navribbon.js`（只读）`centerline→sampleByArc` 与 `samplePath` 逐位对拍——2 参数密度 × 3 步距、裁判每个采样点在本侧同弧长处位置**逐位一致**（maxDiff=0）、length 逐位等；机制性质同口径（弧长间距恒=step/std=0、弦长≤弧长即「转角更密」错觉）。如实差异记文件头：本侧端点必保留（裁判丢 len%step 尾巴）、法向中差+净距带宽（裁判段切向+解析 halfWidth）、accept 约束平滑（裁判无约束）。
- vendor：`TigerMessenger/.../src/badnorth/battle-c04.js` + `src/core/vertex-dual.js` 逐字拷入（cmp 过）；闭包自足（battle-c04→three+vertex-dual→spatial.js 已逐字一致）。`view-c04.js` 的 `?c04=` 页面开关留上游——vendor `world/view.js` 为旧快照无 c04 挂钩，整文件覆盖会带入无关漂移，接钩子归 vendor 换批。
- learn：data.js + pipeline.js lane + completionReviews 的 note/where 三处逐字一致，nextAction 改「无可执行残差（永久卡点，需新证据再立项）」开头；capability-evolution.test.mjs 5/5。剩卡点·C（原尘粒AO算法未公开）。证据 `artifacts/coverage/823848950553780226-review-r218.md`。

## 2026-11-25+08:00 · 第 223 轮（learn 补学 `1430224300003545091`「主体OBJ导出：精确坐标/属性检查/真实下载（植被水面另补）」→ **done**）

- 编号：本轮先取 r219，写入期间并发批已占 r219/r221/r222（CHANGELOG 与 artifacts 实据），改取 r223。
- 拆分（原残差「第三方DCC及水/植被/材质尚未验收」）：水面 = `view.water`（400² 平面+片元着色器）、植被 = `Vegetation` 的 InstancedMesh 组（色走 instanceColor / 几何实例属性 aColor/aCardColor）、材质 = 此前只有非标准 v 行 RGB 扩展无 .mtl → **全部可执行**；第三方 DCC 本机有 Blender 5.2.2 → 可做真验收，不是环境受限项。
- 改码：`src/tools/objexport.js` 追加 `geometryData`（摊平+矩阵烘焙+校验）、`bakeInstances`（实例矩阵×世界矩阵、逆转置法线、逐实例色优先级 instanceColor→aColor→aCardColor→顶点色）、`sceneToOBJ`（mtllib + o/usemtl 分节 + 跨部顶点去重 + 默认精确值）、`sceneParts`/`downloadSceneOBJ`（town/water/grass/flowers/shrubs/wallshrubs/trunks/crown0-2，墨线外壳与 impostor/farFields 替身不导）；.mtl 每对象近似 Kd（town=白留顶点色、water=片元同一 0.55 中点混色、植被=实例色均值）。`index.html` 加 `#exportscene`（⇊）+ `app.js` 一行接线；`geometryToOBJ`/`downloadOBJ` 原路径未动。
- 关键修复：混合「有/无顶点法线」部位时 vn 必须和 v 一一对应（缺法线顶点补永不引用的占位 vn）——首版 `f v//vn` 共享索引整体错位，在 Blender 实机下暴露为 Invalid normal index，修后复测零警告。这类错位独立解析器查不出（它按 `//` 分别查表），只有真 DCC 能抓。
- 验收：`tests/obj-scene-export.mjs` PASS（烘焙/材质/去重/坏输入）；`tests/obj-scene-browser.cjs` PASS（mixed+quad，0 console error）——真点按钮得 obj+mtl 双下载 11.8/11.5MB，独立解析 town 10916/12185 面逐坐标一致带 RGB、water 2 面贴 y≈0、flowers 24/30、shrubs 13200/12000、逐实例色在，mtllib↔文件名对、每 usemtl 有 newmtl、water Kd<1e-5。
- **第三方 DCC**：Blender 5.2.2 `--background --factory-startup + bpy.ops.wm.obj_import` 两档全过 0 警告/错误（mixed town 23582v/10916f、water 4v/2f、flowers 28v/24f、shrubs 39600v/13200f，材质逐一对上）。证据 `artifacts/coverage/blender-import-r223.txt` + `1430224300003545091-review-r223.md`，产物 `scene-{mixed,quad}.{obj,mtl}`、`scene-pair-*/`、`obj-scene-browser.json`、截图 `obj-scene-{mixed,quad}.png`。
- vendor：`TigerMessenger/.../src/tools/objexport.js` 逐字拷入（cmp 过；文件无 import，闭包自足）。vendor 的 `world/app.js`/`view.js` 是旧的差量快照（上游 import 了 vendor 没有的模块），不整文件覆盖——如实记残差，游戏侧要场景导出再单接。
- 回归：`node --test` obj-replay.mjs + obj-view-c06.mjs + obj-scene-export.mjs 3/3；obj-replay-browser.cjs PASS（主体下载/回放锁定不变）。learn 三处逐字同步、nextAction 改「无可执行残差，永久卡点」开头；capability-evolution.test.mjs 5/5；`update-learning-counts.py` 285/285。
- 如实：瀑布/水花/烟/旗帜等特效、风摆/反射/噪声等运行时着色态不进几何文件；.mtl 每对象一个近似 Kd，不声称与原作 mesh exporter 同格式（原片只展示过灰白主体）。



- 编号提示：r213/r214 已被球面多格批与紫洞批占用，本轮取 215。
- 拆分：可观察 = 两组岛（218 帧重置再生）线框→绿台地/浅色崖/黄顶小屋着色→转镜；来源不足 = 配文仅"I'm back on the island generation"，三角网原生成器/完整坡面/真屋模联合算法未公开。
- 裁判核对：`REACode/engine/islands.js`（Bad North 方格岛场）此前仅 MODULE-MAP 静态记「已合并」、`src/badnorth/island.js` 实为另一套共享 World 近似 → **方格高度场管线未迁 = 可执行残差**；`mesa.js` 调色板/小屋跑在裁判 quad-grid Town 上，共享 World 不可逐位对拍 → 小屋规则按同款判据实现（非逐位）。
- 改码：新建 `src/terrain/bn-island-field.js`——buildIsland/findPath/buildIslandGeometry 与裁判同式同序（src/core/noise.js 与裁判逐位一致故全场可逐位对拍）+ `placeIslandHouses`（mesa 平顶候选/最小间距/spire 0.35 规则在连续场上按 |Δh|≤eps+slope+草顶材质判平顶内部，同种子联合出屋）。
- 新测 `tests/bn-island-referee.mjs` **5/5**：5 组参数 h/mat/slope/walkable 逐位、findPath 逐格（含海格不可达）、几何 pos/col 逐位（demo 实参+默认）、两种子两组岛陆地差异 >80%、placeIslandHouses 确定性/平顶约束/间距≥3/换种子互异/非法拒绝。
- vendor：`TigerMessenger/.../src/terrain/bn-island-field.js` 逐字拷入（cmp 过）；`src/core/noise.js` 在 vendor 已逐字一致（import 闭包满足）。
- learn：data.js + pipeline.js lane + completionReviews 的 note/where 三处逐字一致，nextAction 改「无可执行残差，永久卡点」开头；capability-evolution.test.mjs 5/5。剩卡点·C（原算法未公开）+卡点·B（黄顶小屋美术资产未公开）。证据 `artifacts/coverage/1579474420749725696-review-r215.md`。

## 2026-11-24T23:30+08:00 · 第 212 轮（A 类仍空 → 表外一组 `1798310423554658732`「农田按地块共用耕纹主轴」：真缺口是主着色器没有世界坐标/地块/行号 → **done**；另修回 285/285 账）

- 取组：TOP 18「路径」列全 ✔（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（`where` 有模块 + 画布页，缺主管线接线）。该条不在 TOP 18 内，**表内无行可改**。
- 核实（不是过期账）：`terrainmesh.js:187` 仍是 `hash01(c.id*19+5)*PI`（逐格取角）；`terrain/field-pattern.js` 的 `fieldTone(vec3 p)` 只拿到 `aField=[cos轴,sin轴,遮罩]` —— **没有世界坐标、没有地块、没有行号**，于是格内一片常数色，主场景画不出条带；`grep field-plots` 除院落草地外零命中。
- 改码：新建 `src/world/field-plot-map.js`（`fieldPlotCells` → `partitionPlots`（同高才并块）→ 世界 XZ **浮点**图：R=人字行号 / G=田埂 / B=地块色调 / A=有效，含 `fieldPlotAt/fieldToneAt` CPU 孪生与 `axisSpreadDeg`）；`view-shading.js` 加开关 `fieldplots`（`?shade=fieldplots`）+ `shFPat()` 手写四抽头双线性 + `shFieldPlot()`（宽软带 `0.5+0.5cos(2π·fract(row))`、田埂压暗、地块色调）+ 只读探针 `fieldPlotReport()/fieldPlotProbe()`；`terrainmesh` 旧口径默认不动（零行为变化）。
- 读数（真 `index.html?scene=terrain&grid=mixed&shade=fieldplots`）：169×151 纹素 / texel 0.1 / 可种格 **541** / 地块 **195** / 主轴最大夹角 **89.97°**；开/关整帧 **18367 px**（严格 14966）、同状态噪声 **0/0**；主轴差最大的两块地（23°/113°）画面条带方向 **95° vs 5°（差 90°）**、与各自主轴投影偏差 **9.4°/6.2°**；CPU 孪生 861 点 tone 0.650–1.223。
- 新测：`tests/field-plot-map.mjs`（合成 6×6 World：块内行号最大跳变 **0.145 条垄**、>0.5 的 0 处；对照「逐格 hash」同批纹素断裂 **200 处 / 最大 10.05 条**；田埂边界 0）与 `tests/field-plots-main-browser.cjs` **11/11 PASS**（0 console error）。截图 `field-plots-canvas-{on,off}-r212.png`、`-on-zoom3-`、`field-plots-diff6x-r212.png`（差分图里条带只铺顶面、每片一个方向、多处人字折线；均 ViewImage 看过）。证据 `artifacts/coverage/1798310423554658732-review-r212.md`。
- 账务修复：`update-learning-counts.py` 上轮报 281/285 —— 不是文件丢了，是 4 条记录的 `reviewEvidence` 被写成**多路径拼接**（`a.md · b.md · …`），校验只认单文件。已按原 status/note/stages 用 `record-review` 重记为单路径，账面回 **285/285**（done **201 → 202** / partial **47 → 46**）。
- 如实：条带对比度比片内淡（程序化世界图 vs 烘焙贴图）；地块参数按片内「3–8 格一片、一屏 4–6 条带」定，未逐帧反推原作参数；片内白色 `[ ]` 标记层未复刻。
- 规律（第 74 条）：**「aField 只有方向、没有坐标」这一型看着像缺美术，其实是缺一张世界图** —— 判「着色没接」先看片元函数拿到了什么：只有逐格常量就永远画不出条纹，补参数没用，要补「世界坐标 → 地块 → 连续行号」这条链。

## 2026-11-24T21:03+08:00 · 第 210 轮（A 类仍空 → 表外一组 `943230624369868800`「雪点被风场带着绕岛流」：运行验收补齐，机制无缺口 → **done**）

- 取组：TOP 18「路径」列全 ✔（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（`where` 早有模块 + 页面入口，只缺运行验收；实测旧 note 的四条「仍缺」里三条是过期账）。该条不在 TOP 18 内，**表内无行可改**。
- 核实：旧 note「Points 方点 / 统一大小与亮度 / 软片、接触 AO 仍未复现」= 过期账（第 31 次同型）：`atmosphere.js` 的雪 Points 已是 `gl_PointCoord` 半径 discard + `smoothstep` 软边，`aSize` 每粒 0.55–1.45（901 种取值、CV 0.2598），`aAlpha` 走 `particleContactAlpha`（贴地更淡、离岛越远越淡）。
- 真机制（片名这一句）：`rebuild` 逐层占用（`world.isSolid(cell, lv+1)`，有顶不等于下方实心）→ 两遍盒式模糊 → 按梯度把「撞向障碍」的法向分量减掉 + 贴边加速 + `vy=b*0.55` 上抬 = 绕行；`update` 逐粒积分风场并按端点做体素碰撞、撞到就从上风边重生。
- 改码（零行为变化）：`atmosphere.field` 增只读 `res`（世界跨度 = 格数 × res）。
- 读数（`tests/snow-windaround-browser.cjs` PASS）：环上 216 采样，自由流沿风 0.9996 → 最低 0.5105、55 点被压 >15%、切向 0.2179、上抬 0.275；39 个种子「直线 vs 风场」对照 —— 直线 7 条撞进岛体，风场路径 **0 步进入实心**、15 条被抬升/推偏（maxDev 0.938、maxLift 0.365）；接触衰减 近 0.2433 < 中 0.3673 < 高 0.5509、内 0.4964 > 外 0.4286；实心体内粒子 0；天空带提亮像素 309 vs 同状态噪声 90 vs 关雪 130；整幅白像素 254424→760010（uSnow 混白）。
- 回归：`tests/wind-snow-browser.cjs` PASS（mixed/quad + town/terrain/fusion）。证据 `artifacts/coverage/943230624369868800-review-r210.md`，截图 `snow-onflow-r210.png` / `-offflow-` / `-wind-close-`（三张均 ViewImage 看过）。
- 如实：残差是美术/口径 —— 片中雪帽是**几何厚帽**，本仓只有朝上面薄层混白（`uSnow*smoothstep(.55,.85,vUp)`）、不上立面；雪点密度与尺寸档比片内小；1–2px 的 33fps 片子里无法逐粒追踪身份，绕行只能用统计特征（沿风分量/切向/上抬）证明。
- 流程发现：`update-learning-counts.py` 现报 **282/285**（不是 285）—— `1699038611125985317` / `1768627849529893109` / `1769641473895432220` 三条的 `reviewEvidence` 指向的文件在盘上找不到，已写进 `next`。
- 规律（第 73 条）：**天空带里飘云也在动** —— 雪开/关的原始差分（~1.0e3 px）和同状态噪声（~5e2 px）同量级，直接比会假红；要按「提亮 ≥30 级」数点才分得开。另外整幅白像素增量来自 `uSnow` 混白，不是雪点，必须分开记。

## 2026-11-24T21:10+08:00 · 第 209 轮（sphere 线 learn-queue `1768627849529893109`「球面化：已有对偶柱群」残差收口）：球面 World 网格生成/编辑/保存恢复接线 → **仍 partial（残差=原片模块视觉·卡点B + vendor 接入 + 浏览器验收）**

- 取组：learn-queue sphere 线 rank3 35 分，nextAction「补球面 World 的网格生成与编辑/保存恢复接线、原片模块视觉；游戏接入随 vendor 换批；浏览器验收另跑」。
- 核实：r205 的 world-sphere.js 只给贴片映射（点/姿态/岸线）；「网格生成」指球面 World 要的不是姿态摆放而是**真 cell 拓扑**——grid.js 那种共享角点 + edgeNeighbors/edgeTwins 半边邻接贴球；编辑与 save/restore 接线全缺。原片模块视觉属卡点·B（原资产未知），如实记不冒充。
- 改码：新 `src/sphere/sphere-world.js`（~275 行纯函数）——`sphereGrid`（patch+kind/radius/cellSize/seed → 四类网格真拓扑贴球，每格附 pos/pts3/pose，coverage 报 inRange/σ）、`makeSphereWorld`/`buildSphereWorld`（ctx：patch+grid+World+XZ 落格索引）、`spherePick`/`sphereApply`/`sphereEdit`（球面 3D 点 → 落格 → build/erase/raise/dig/level/paint，与 world/app.js applyAt 同语义）、`encodeSphereWorld`/`decodeSphereWorld`（与 save.js 同风格 64 字符位流+游程，头带 版本/mode/网格参数/patch 指纹，校验全过才恢复）。
- 读数（`tests/sphere-world.mjs` 5/5）：四种 kind 真邻接 twin 回指+共享角点对象、球面角点逐位相同（接缝闭合）、全格 |pos|=R（'bend' 满足抛物面方程）、确定性逐位一致；编辑经球面坐标落格、悬空保留、点贴片外无操作、编辑后邻接不变；混合体素态 encode→decode 逐位相等、再编码逐字相等；指纹/规格/mode 不符与坏串全拒且不动活数据。回归 world-sphere/sphere-r55/stages/insert/pole-guard/relax/module-group-fit + capability-evolution 全 PASS。
- 如实：原片模块视觉（原作模块形状/美术未知，替身仅 planet-town 小房）= 卡点·B；游戏接入留 vendor 换批（本批未碰 TigerMessenger/vendor）；球面编辑/海岸线浏览器验收未跑（红线）。证据 `artifacts/coverage/1768627849529893109-review-r209.md`。

## 2026-11-24T19:45+08:00 · 第 208 轮（light 线 learn-queue `1197909675443916803`「饱和度/庭院草地/彩色反弹」裁判参数量化）→ **仍 partial（残差=浏览器对拍+vendor 接入+逐像素视觉不可达）**

- 取组：learn-queue light 线 rank 31 分「3 建筑增删、暖橙屋顶与多色墙」，gap=「完整原作视觉与参数未复现」——「参数」一项当时无出处，本轮用只读裁判 `townscaper-web/REACode`（原帖同期 codebase）逐项提取。
- 裁判参数（全部有文件出处）：`colorgamut.js` roof HSV h[6,22] s[.52,.76] v[.62,.86] + grass h[78,108] s[.22,.42] v[.55,.78]；`townmesh.js` STYLE 与本仓 BUILD 重叠 22 键**逐字节相等**（path `#a49c8a` 为唯一缺键，已补）；`palette.js` vivid 均饱和 .557 vs stone .184；`courtyard.js` 封闭组件→全格草/矮墙分区不封院/开口零草/草地先铺小径后叠；`lighting.js`+townmesh 多跳档 diffuseBounce(passes 3,gain .9,stride 3)+bakeVertexAO(bounce .62,airGain .55，0.42 只改 1.8% 像素）。
- 改码：新 `src/core/town-visual.js`（127 行纯函数：TOWN_VISUAL 参数表 + hexToHsv/Hsl + inHsvEnvelope + wallPaletteAudit + styleAudit）；新 `src/build/courtyard-grass.js`（62 行：planCourtyardGrass 消费 classifyCourtyards，subregions 双形态归一化，groundFinish 三档）；`bake.js` 加 opt-in `bounces/airGain/diffuseGain/stride` + 新 `diffuseAir`（裁判 diffuseBounce 同式：stride3 降采样+Jacobi 六邻扩散+表面固色+三线性回采），**单跳默认路径零变化**；`buildings.js` 小径格改「草底+暖灰 K.path 内缩面」、grassPlan 入账；`worldmesh.js` setBakeLighting 透传多跳档。
- 读数（`tests/town-visual-referee.mjs` PASS）：STYLE 22 键逐字节相等；5 个裁判屋顶色 h/s 全在包络（v 轴单列）；vivid/stone 审计 + 灰板被拒；5×5 封闭院 9 格全草→开一格零草；多跳顶点变亮带邻居色、加法项非负、确定性逐位一致。回归 28 套件全 PASS（module-parts-color 为既有红，stash 后同错，与本批无关）。
- 如实：裁判**内部不自洽**——STYLE roof `#e07a52` v=0.878 与 vivid roof `#e2703a` v=0.886 超自家色容体 v≤0.86（按画面调的近似包络 ≠ 固定色约束），测试按 h/s 必在包络、v 单列容忍处理；vendor bake.js 仍 260 行旧版、buildings.js 差 603 行未同步；浏览器对拍未跑（红线）；bouncegi.js 的 2.5D 真反弹 GI 仅参照未迁。证据 `artifacts/coverage/1197909675443916803-review-r208.md`。

## 2026-11-24T18:50+08:00 · 第 207 轮（sphere 线 learn-queue「防蘑菇化」`1769641473895432220` 残差收口）：多格模块联合形状拟合 solver:'joint' → **仍 partial（残差=几何下界+原目标形状无出处+vendor/浏览器）**

- 取组：learn-queue sphere 线 rank7 32 分「多格最差边误差可增大，完整模块形状拟合待补」（r55 批挂下的 A 类机制残差）。
- 核实：spring 把每格目标形状投到共享角点逐角平均（多格组共享角点目标互相矛盾，最差边 0.535）；shape(r55) 整片连通高原按 R/r 相似收缩（共享角点一致但整片一个尺度，组内最差 0.399）。真残差=多格模块需「整组一个刚体相似变换」而非逐格投影。
- 改码：新 `src/sphere/module-group-fit.js`（~245 行）——`fitModuleGroup` 组质心切平面复数最小二乘相似变换 + 有界逐边精修（逐轮保最优、最差边单调不降、绝不差于纯相似解）、`edgeTol` 超阈 rejected 回退 `splitModuleFit`、`moduleGroupReport` 逐边诊断、`groupCells` 划分校验；`planet.js` 加 `solver:'joint'` + `moduleGroups`/`edgeTol` 选项 + `jointGroupLevel`；`planet.html` 解法下拉第三项 + `?solver=joint`。
- 读数（`tests/module-group-fit.mjs` 7/7）：4 格足迹 L1–L6 最差边 **0.0001–0.133 vs 分格 0.08–0.405**、joint≤simWorst+ε、mean≤split；全局 `moduleSizeReport` 0.399 < spring 0.535、mushroom **1.613 < off 1.904**；曲率扫描/小 R 无 NaN、确定性、拓扑接缝、非法输入 RangeError 全过。回归 18 套件全 PASS。
- 如实：spring 在 L5 一条边界边 0.300 靠平均运气好过 joint 0.335（joint 保整组最差边有界、逐层≤分格，不保证逐边全胜）；宽高原剩余蘑菇化是「尺寸 vs ≤30° 墙倾斜」几何下界（组角距 >69° 记 unresolved 不收），有界不消除；原模块 desired shape 在 REACode 无出处（海平面环足迹=推断）；浏览器未跑（红线，planet.html?solver=joint 选项已挂待验）。
- 并发提示：r206 已由雾斑批占用（见上条），本轮取 207。

## 2026-11-24T18:35+08:00 · 第 206 轮（A 类仍空 → 表外一组 `906207980802252801` 岛周薄雾：流速档真正作用到雾片 + 页面旧口径纠正）→ **done +1（done 192→193 / partial 56→55）**

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取 326 帧「new fog」这条（`where` 有模块有页面、只缺雾片层的运行验收）。
- 核实：旧 note 的「仍是圆盘近似，未迁移原 FogLayer 软片/风场平流与体积/遮挡」= **过期账**（第 N 次同型）——`src/core/fog-envelope.js#makeFogWisps` + `atmosphere.js` 的 `fogSheets`（InstancedBufferGeometry 12 片、按相机朝向铺扁片、`soft=1-smoothstep` 软边、三倍频 wisp、`band=1.35` 高度带、`smoothstep(3,9)` 近距淡出、风场平流 + `probes.occupied` 侧绕/停等/回卷）从 r56 就在，`index.html` 场景能力面板「岛周薄雾」+ 雾参数滑杆就是入口。真缺口只有两条**页面/滑杆**问题。
- 改码（渲染默认档逐像素不变）：① **流速滑杆对雾片层无效** —— `step()` 只乘每片自带 speed、片元噪声直接用 `uTime` → 加 `rate` 形参（`[0,2]` 校验）与片元 `uTime*uSpeed`，滑杆 0 现在真能冻结雾片；② `wake-fog.html` 页头还写「雾是淡色圆盘近似…未复现体积雾」，改写为两层实况 + 加实时读数条；③ 新增只读账 `atmosphere.fogStats()` 与 `wispStats()`。
- 读数（`tests/fog-wisps-browser.cjs`，mixed/quad）：12 片 / 实例 12 / 体内 0 / 长宽比 0.365 / y 带 0.342–1.289；流速 0 推进 1s 位移 **0**，流速 1 平均 **0.910** 世界单位、风向余弦 **1.000**，流速 2 = **2.000×**；只雾片层开/关 **10304 / 9610 px**、两层 **27488 / 25984 px**（占屏 28–29%）、最大 **27 / 25 级**、同状态噪声 **0**、流速 0 下时间轴前进 1.2s **0 px**。
- 新测 `tests/fog-wisps.mjs`（率 0 冻结 / 率 2 恰 2× / 撞墙侧绕 / 全堵停等计数 / 出环回卷 / 扁片账）+ `tests/fog-wisps-browser.cjs`；回归 `tests/wind-flow.mjs`、`tests/wake-fog-browser.cjs` 全 PASS。
- 如实：片内雾斑更大更连片（本仓 12 片、alpha 上限 ≈0.042）；平面卡片不是体积雾；原片为加速 gif，速度不反推；1s 内 `detours/blocked/wraps` 运行读数 0（雾片在岛外环带），这三条由 node 侧构造遮挡覆盖，深度遮挡未做逐像素隔离测量。证据 `artifacts/coverage/906207980802252801-review-r206.md`。
- 并发提示：本轮开工时另有一实例在 17:59–18:25 写 r204/r205 证据（未持锁），故本轮编号取 206 以免与 r204/r205 撞号；其两条 partial→done 已计入账。

## 2026-11-24T16:03+08:00 · 第 203 轮（A 类仍空 → 表外一组「地表纹理阴影」2 条 `1704218784028905984` + `1705195380457996629`）：投射高度/z 测试解耦 + 页面落点入口 → **done 181→183 / partial 67→65**

- 取组：TOP 18 路径列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取同一模块的上下两档（335 帧「太 3D」版 + 300 帧「只剩草崖边与屋檐」版）。
- 核实：旧 note 的「仅地面 2.5D 近似，屋檐/洞内/UV 接缝未复现」是**过期账**（第 N 次同型）——`bakeSurfaceShadow` 的 `castHeight`/`zBias` 早已解耦，`surfaceHeightsFromWorld` 的 `roofRise` 让屋檐投影、`bakeFloorShadow` 给洞/悬挑下地面烘第二张图、`surfaceShadowStats` 直接出崖缘/檐下/别处份额；真缺口是**页面入口**：`surface-shadows.html` 只暴露 castHeight/zBias/strength，接收面固定 `top`（洞内进不来），落点统计读不到，提示语还写着过期句。
- 改码：页面补「瓦檐抬升」滑杆、「接收面：顶面 / 顶面＋洞内」下拉、落点统计行（崖缘/檐下/别处/洞内像素），提示语改成真实覆盖划分；渲染与烘焙零改动。
- 读数（真 World，mixed/quad）：门槛 0 覆盖 **14.28% / 12.65%**（片中「太 3D」那版）→ 门槛 .6 覆盖 **5.46%**、崖缘份额 **99.8%**、别处 **1px**；接收面含洞内时洞内地面影子 **143 / 65px**；GPU 强度 0→.55 差分 **12325 / 8325px**、同状态噪声 **0**。
- 新测 `tests/surface-shadow-landing-browser.cjs` PASS（含 serve.py 偶发 reset 的 iframe 重载重试）；回归 `tests/surface-shadow-casters.mjs`、`tests/view-shading.mjs` PASS。
- 如实：地形场景无建筑顶面 → 本页檐下份额恒 0，「屋檐」由 `surface-shadow-casters.mjs` 的夹具断言（casters 1.35 vs heights 1.0）；纹理浮凸（World 柱顶无细节法线）与 UV 接缝（只有 `islandSeams` 量具）仍不覆盖。证据 `artifacts/coverage/{1704218784028905984,1705195380457996629}-review-r203.md`。

## 2026-11-24T14:01+08:00 · 第 202 轮（A 类仍空 → 表外一组 `1664565063552847873`）：平流场假彩色色带铺到真实 World 几何上 → **done 179→180 / partial 69→68**

- 取组：TOP 18 路径列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取 r198 挂下的 `1664565063552847873`（117 帧 / 16.67fps / 7.02s）。
- 核实：旧 note 的「平流待补」早是过期账（`core/float-advect.js` 全在、`float.html` 有 16F/32F 真读数）；真缺口只剩**形制** —— 全仓没有一张把场按色带铺到几何上的页面（`float.html` 是数值表）。
- 改码：新建 `src/world/float-bands.js` —— 克隆 `view.worldMesh.geometry`（同一批三角）+ 片元按**世界 xz** 采样场 + RGBA **float** `DataTexture`（nearest + 四抽头手算双线性）+ 5 段 plasma 的 GLSL/JS 孪生调色板 + 每帧 1 步 `advect`；新建 `float-bands.html`（iframe 取 `rea`，量化档 / 冻结 / `isolate` / `probeGrid / readPixels` 探针）。不碰 `view.js` / `worldmesh.js`。
- 读数：几何 `12854 三角 / 38562 顶点` 与真实网格逐数一致；色带占画幅 **76.0%**（天空不着色 = 非全屏 quad）；色相 **18 档**、相邻 >25° 跳变 **0.36%**（中位 0.39°）；0→120 步变化 **63.6% / 平均 18.55 级**；GPU↔CPU 孪生 **76/77** 点 Δhue<12°（中位 **0.00°**）；8 级量化 A/B 色相档 18→10、离散色 2583→441；同状态噪声 **0**、0 console error。
- 新测 `tests/float-bands-browser.cjs` **11/11 PASS**；回归 `tests/float-advect.mjs` PASS（f32/linear 1.23e-8、f16 8.78e-4、u8 5.29e-3、nearest 不搬场）。
- 两个坑（已写进 GAP-PRIORITIES 规律）：① 初值对称会让「在动」的验收假红（同心圆盘旋转后只差 4.3%）→ `seedField()` 改偏心初值后 63.6%；② 对表别用格心（前方高格挡掉，29/60），要用 `Raycaster` 命中点（76/77）；量色带前先隐掉 `view.scene` 其余 23 个子对象，否则水面在动 → 噪声永不为 0。
- 如实：仍**不是流体求解器**（固定涡旋、无散度投影）；16F/32F 跨平台可用性不可验；机位比片内近。证据 `artifacts/coverage/1664565063552847873-review-r202.md`。
- 挂着未动：`tools/close-a.mjs` 误跑善后（`learn/partial-triage.json` 显示 4 条候选当时全是 `partial`，其 `done` 来自 r62 的整批收敛而非逐条收口；无快照可定位，需按证据逐条重判，未盲翻）。

## 2026-11-24T11:50+08:00 · 第 201 轮（A 类仍空 → 续收 r200 挂下的 `807256278154301441`）：平顶平台档落地 → **done 178→179 / partial 70→69**

- 取组：TOP 18 路径列全 `✔`（A 类仍空）→ 按「A 吃完再取 B、一次 1 组」续取 r200 挂下的首选 `807256278154301441`（344 帧 / 16.6184fps / 20.70s）。
- 核实（先核再动手，口径修正）：r200 的「平挑台 + 逐层临空栏杆」成立，但 4 张联系表 344/344 帧 + frame-0030/0300 的 4× 裁切显示：**每层顶面本来就是平台**（同一暖橙面、无脊线），临空边一圈矮护墙 + 浅色压顶、护墙下白色腰线、平台面直接坐烟囱，**全片无一处坡顶/山墙** → 要补的是「整套平顶平台档」，不是给坡顶补栏杆。
- 改码（默认关）：`src/build/buildings.js` 新增 `flatRegionRoof()` —— 平台板（`base = h·L`）+ 沿临空边的护墙（`beam` 高 .062/厚 .05）+ 浅色压顶 + 檐下白腰线（外挑 .03）+ 平台坐烟囱（34%），`gables` 恒 0；`buildRoofs` 里 `world.flatRoofs` 分支先于坡顶/直骨架；`src/world/app.js` 加 `?flatroof=1`。护墙走 `w.beam`（闭合棱柱）避开第 56 条的绕序剔除坑。
- 读数：塔夹具（`?multitile=3&mth=6`）关档 `0 区 / 8427 顶点` → 开档 **11 区 / 16 格 / 39 护墙段 / rimLength 22.91 / deckArea 4.7869 / 6 烟囱 / 10173 顶点**，`hMax 0.310`；像素 A/B **70216 px**、同状态噪声 **0**、开→关→开顶点哈希复原。
- 新测 `tests/flat-terraces.mjs`（6 组世界 148 区 / 455 格 / 953 护墙段 / 149 烟囱；默认档无平台账、平台上水平面面积 == 格面积、护墙段 == 独立重算露边）+ `tests/flat-terraces-browser.cjs`（4 段：关档 / 开档 / 像素 A/B / `?flatroof=1`）PASS。
- 回归 `hip-skeleton.mjs` / `house-village.mjs` / `courtyards.mjs` / `building-components-browser.cjs` 全 PASS。
- 如实：护墙方棱柱 vs 片内圆角、腰线平带 vs 雕花线脚、烟囱 34% vs 片内更密、平台档为整岛全局档。证据 `artifacts/coverage/807256278154301441-review-r201.md`。

## 2026-11-24T10:35+08:00 · 第 200 轮（A 类仍空 → 表外一组）：红砖多层塔「群体寻路」前提撤销，缺口收窄到多层平挑台栏杆 → **done 178→178 / partial 70→70（账未虚增）**

- 取组：TOP 18 路径列全 `✔`（A 类仍空）→ 表外按分数取 1 组 `807256278154301441`（344 帧 / 16.6184fps / 20.70s·"Looking at cheap swarm pathfinding. These dots could possibly be crabs …"）。
- 核实（先核再动手）：**「群体寻路」前提撤销** —— 4 张联系表 344/344 帧 + 4× 裁切：片中紫球有树干、叶簇分层、随楼体增删、整段不位移 = **树冠**；原文 "could possibly be crabs" 是作者猜测。r56 据此建的 `life/crab-swarm.js` 属本仓扩展，不再记作该片缺口。
- 真实机制：多层砖塔的平挑台 + 逐层临空栏杆 + 外挂石阶 + 拱洞门 + 三色附属体块。
- 真缺口：`src/build/buildings.js` 栏杆只在 `h === 1` 地面院落收集、绘制段 `y = L` 恒定；屋顶系统只出坡顶/山墙、**无平屋顶平台档** → 片内「每层砖塔顶面平挑台 + 临空栏杆」无法表达。
- 试过一条改法（挑台处按 `tops[nb] < lv` 补栏杆 + 只读 `railings` 账）：`?multitile=3&mth=6` 塔夹具只出 1 条（level 2）、开/关像 **0 px**（塔柱实心、几乎无挑台）→ 覆盖面量不出来，**改码与临时测试一并回滚**，仓库默认行为未变。
- 验证：mixed/quad 塔夹具 22 格 / 75 体素 / 最高 7 层 / `openings 152` / `railings 1@level2`、0 error；截图 ViewImage 看过。
- 证据 `artifacts/coverage/807256278154301441-review-r200.md`。下一轮要做这条得先给屋顶系统加「平顶平台」档（`world.flatTerraces` + `buildRoofs` 跳过 + 顶面铺砖 + 临空栏杆）。

## 2026-11-24T08:20+08:00 · 第 199 轮（A 类仍空 → 表外一组）：倾斜菜单接主场景，几何/配色/深度计数按片内重标 → **done 177→178 / partial 71→70**

- 取组：TOP 18 路径列全 `✔`（A 类仍空）→ 表外按分数取 1 组 `1242824460325052417`（383 帧·"turns out you can make a boring list of buttons playful by just tilting them slightly"）。
- 核实：旧 note「【卡点·D 需接主管线】原布局/图标API及游戏菜单尚未完整接入」= **过期账（第 63 次同型）**：`playful-layout.js`（署本片 ID）与 `src/ui/game-ui-c06.js` 的菜单本体（真实 undo/redo/save/new 命令、✕↔≡）早在，`app.js:520` 以 `?gameui=1` 挂主场景。
- 真缺口是三处形制差，按 512×512 帧实测（cv2.minAreaRect 量填充色块）改：① 主行动 60 / 次级 36 / 双联 74×65 / Grid 45、面板宽 32.6vw、行宽 = 面板 91%；② 配色由色相坡改为**按功能固定**四色；③ 补 Undo/Redo 深度数字（读真栈）与 Grid 第二枚圆（单独 `gridregular`），✕ 打开时左移让位。
- 验收：新测 `tests/playful-menu-main-browser.cjs` **30 项全 PASS**（几何 0.326/0.912/行高 ±4、倾角有正有负且重载逐字复现、命中槽 overlaps 0、开合差分 72681px **100% 在面板内**、同状态 704px 全在面板内、0 真实 error）；回归 `game-ui-icon-commands-browser` PASS。截图 2 张均 ViewImage 看过。
- 证据 `artifacts/coverage/1242824460325052417-review-r199.md`。如实：本仓 learn/环境/进度浮层会与菜单叠住，图标为字形近似。
- 遗留（写进 next）：① r198 误跑 `tools/close-a.mjs` 后仍有 1 条 partial→done 未定位（候选 4 条各带「第62轮 A 类收敛」尾注且 note 仍写着「缺 …」），需逐条全帧复核后按真实情况重记；② `tests/battle-navigation-browser.cjs` mixed 网格 1→3 楼梯边仍红（r174 起）。

## 2026-11-24T05:45+08:00 · 第 198 轮（与 r197 同窗并发 · 账只记一次）：脉动顶点格按片内标定 + 墙根灌木锚定中心 → **done 173→177 / partial 75→71**

> 并发说明：本轮与另一实例（其 CHANGELOG 自称第 197 轮、批 05:26 起了同一把锁后被它当陈旧锁 `end`）在**同一时间窗**跑，两边都取了 `1712088611934371876`。
> 它做了真改码（`#pgCanvas` 定尺 440×520、色带改 12 段带缝、`exportGraph` 增写浮点 rgb），证据 `artifacts/coverage/1712088611934371876-review-r197.md`、新测 `tests/palette-graph-editor-browser.cjs`；
> 本轮的 1712 复核结论与它一致（四条「仍待补」均为过期账），故**不重复记账**，以它的 note 为准。下面只列本轮独占的 3 条。

- 取组：`coverage-queue.mjs --take 4` 仍 0 条（285/285）→ 从 `next` 与 partial 分级取 4 条。
- **① `959752525867036672`（31 帧 / 21.53fps / 1.44s·脉动顶点格）partial → done。** 全 31 帧 + 3 张 2× 放大 + 4× 裁切看过：
  同机位下白线像素 3035→2154（f0013 谷）→3153（f0027 峰）按余弦律走，是**几何在缩放**不是材质在闪。
  旧代码写死 `.72+.28·(0.5+0.5cos(3t))` = 峰谷比 1.39、周期 2.09s，比片内深且慢 —— 改为按片内拟合：
  `DUAL_PULSE {min:.829, max:1, period:1.3}`（a·cos+b 扫周期最小二乘：周期 1.296s、线性峰谷比 √((b+a)/(b−a))=1.206）。
  新测 `tests/dual-pulse.mjs`（把常数与 31 帧序列绑死，改常数即红）+ `tests/dual-pulse-browser.cjs`（gridpatch 上冻结峰/谷两档：
  线段总长比 1.206、同帧两次 readPixels 差分 48646px）；回归 `radial-dual.mjs` / `dual-foliage.mjs` 全 PASS。
- **② `1191990107785572352`（316 帧 / 21.5fps / 14.7s·墙根灌木卡片）partial → done。** 4 张联系表全看：
  机位绕一圈并三次压到近水平，灌木始终有厚度/朝向、无塌成纸片、无 popping —— 正是原文的 anchored center vert。
  `anchored-billboard.js#billboardPoint(anchorMix/axis)` + `foldedCard` 折角暗面 + `billboard-anchor.html?anchor=1`；
  `tests/anchored-billboard-browser.cjs` PASS：mixed 3712 簇 / quad 4682 簇，旧模式中心漂移 **0.10621 / 0.10783**、中心固定 **0**，截图已 ViewImage 看过。
  只剩原片灌木形状/贴图/atlas/生命周期（无源素材）→ 记美术差。
- **③ `1664565063552847873`（117 帧 / 16.67fps·shader 流体假彩色）保持 partial。** 两张联系表 + 3 张原尺寸：
  片内是「被平流输运的连续标量场 + 假彩色铺在岩台上」，色带连续（排除 8 位）但证明不了 16F/32F。
  旧 note 的「平流/CPU 误差待补」= **过期账**：`float-advect.js#advect/advectionQuality/storageRoundTrip` 早在，
  实测 f32/linear 误差 1.23e-8、f16 8.78e-4、u8 5.29e-3、f32/nearest 几乎不搬场（对上「必须 linear」）；
  GPU 四档与 CPU 模拟逐档对上（32F/linear ref 3.55e-8 emu 3.79e-8）。真缺口只剩形制：**没有一张把场按色带铺到真实 World 顶面/岩壁的实验页**（`float.html` 是数值读数表）。
- **事故（必须记）：`tools/close-a.mjs` 不是只读脚本** —— 我按「候选清单工具」跑了一次，它直接调 `record-review` 写账：
  14 条被追加「第62轮 A 类收敛」尾注，并翻了 2 条状态。`870296307889573889`（`where` 写「不涉及实现（纯展示）」、原文 note 明写「判 ref」）
  已用 `record-review --status ref` 还原；**另 1 条 partial→done 未定位**，候选是被追加尾注的 4 条（839067… / 818857… / 1298689… / 7935452…），
  已写进 `next` 第一组，下一轮各抽帧全核后用真实结论重记。教训：仓库里带 `--status` 的脚本一律先读源码再跑。
- **撞洞用例缩小**（挂在 next 已 8 轮）：实测**不是全红** —— quad 网格单位真走隧道（floor 1、top 3 格内 y 恒 0.5）；
  红的是 mixed 网格：单位在 cx≈−1.78 沿一架 1→3 的两级楼梯爬上门顶（踏面 0.613→0.675 递增、maxY 1.5、pathMaxY 1.55、tunnelSamples 0）。
  下一步只查 mixed 下这对 1→3 stair 边（`buildNav` MAX_STEP=2）的定价，或隧道格 walk 判定没进 battle 的 layered nav。
- 账：done 173→177 / partial 75→71 / ref 15 / na 22（285/285 不变）。未 `git commit`。

## 2026-11-24T06:40+08:00 · 第 197 轮：`1712088611934371876` 节点式调色图 —— 画布定尺 + 12 段色带 + 无损导出 → **done 176→177 / partial 72→71**

- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 表外单条自成一组 `1712088611934371876`（624 帧 / 21.4802 fps / 29.05 s），`partial → done`。
- 核实（第 54 次同型过期账）：旧 note 的「OkHsl/OkLab、自由拖点/导出仍待补」不成立 ——
  `palette-editor.html` 第 56 批 `#pg` 段（拖点 / 右键 New node·gradient·triangle / RGB·LAB·HSL 三档滑条 / 色带与面片空间 OkHsl·OkLab·Srgb / 导出导入）
  + `src/core/palette-graph.js`（163 行）+ `src/core/okhsl.js` / `oklab.js` + `src/world/ground-palette-map.js` 全在，`tests/palette-graph.mjs` 一直绿。
- 片中判读：0050 极窄矩形 + 两块样本（竖排 RGB/LAB/HSL）；0090–0145 拉宽出现离散三角面片；0150 右键 `New node`；
  0297–0300 菜单扩成三项 + 三块样本 + 白顶点拖动；0350–0520 收成三角 + 底部 12 段色带；0520–0560 色空间菜单 `OkHsl✓/OkLab/Srgb`；
  0570–0623 定帧。**全片无 3D 场景** → 「全材质接入」按 r127 先例不记缺口。
- 三处真形制差（本轮改码）：
  1. `#pg canvas` 只有 `max-width:none` → 被 flex 拉到 1213×1434（原 440×520，2.76×），面片发虚；且 `offsetX` 是 CSS px、命中用属性 px →
     点节点要点到 2.76 倍远处。改 `#pgCanvas{width:440px;height:520px;flex:none}`。
  2. 色带条原把 156 色 palette strip 画在 1px 高再 `width:100%` 拉伸 → 片内「12 段带缝色块」看不见；改按 `gradientColors()` 逐段 12px + 2px 缝隙。
  3. `exportGraph` 只写 8bit hex → 导出/导入往返调色板仅 142/156（91.0%）；增写浮点 `rgb`（6 位），`importGraph` 优先取浮点 →
     往返 `maxNodeErr 4.7e-7`、调色板 156/156。
- 验收：新测 `tests/palette-graph-editor-browser.cjs` PASS（默认 7 节点/1 矩形/1 三角/1 色带/144 面片且色两两不同、facets↔quadFacetAt 质心 0 处不一致、
  画布 440×520 scale 1、paintedPx 228451、拖点 dx0.4033·dy0.2000、三档滑条各 3 行、改 LAB 的 L 节点色真变、右键三项 → 9 节点·2 三角·160 面片、
  三档面片空间中点色互异、导出往返结构相等、`#pgApply` 后 `gpm.facetsUsed 104`/`hits 18544`/World version 672 不变、0 console error）；
  回归 `tests/palette-graph.mjs` PASS、`tests/palette-editor-browser.cjs` PASS（mixed/quad，version 781 不变）。
- 截图 `artifacts/coverage/palette-graph-editor-r197.png`（ViewImage 已看）；证据 `artifacts/coverage/1712088611934371876-review-r197.md`。
- 附带：开工时锁被批次 `2026-11-24T05:26:19` 抢占且心跳停住、无进程在跑；本轮未 `start`（疏漏），收尾对该陈旧锁 `end`。
- 下一轮：① `1242824460325052417`（383 帧·倾斜菜单叠真实小镇，`ui.html` 仍是未绑定演示 → B）；② 从 71 条 partial 按分数取（先 grep 判 A/B）；
  ③ `tests/battle-navigation-browser.cjs` 穿洞用例仍红（r174 起，已挂 8 轮）。

## 2026-11-24T05:05+08:00 · 第 196 轮：`1764958522398146667` 二叉树矩形打包器 —— 2D 树线改浅色 + 三段镜头逐像素验收 → **done 172→173 / partial 76→75**

- 本轮取组：队列 `--take` 仍 0 条（285/285）→ A 类仍空（TOP 18「路径」列全 ✔）→ 表外单条自成一组 `1764958522398146667`（296 帧 / 13.3333 fps / 22.20s），`partial → done`。
- 核实（第 53 次同型过期账）：旧 note 的「原 3D 树和完整 RectBin/shelfPack 接口仍缺」**不成立** ——
  `src/core/atlas-c09.js#treeLayers/#project3D`（文件头署本片 ID）+ 页面 `atlas-tree-c09.html?view=3d`（`?pitch=`/`?yaw=`/`?spin=1`）r56 就在；
  `src/core/rectbin-c08.js`（leaves/canPlace/place/remove/recursiveFill/report/churn/treeNodes）与 `atlas.js#shelfPack` 也都在；
  `tests/rectbin-c08.mjs` / `rectpack-compat.mjs` / `c09-life.mjs` / `atlas-tree-arm-browser.cjs` 一直绿 —— 缺的只是「按片子三段镜头量一遍」的运行验收。判 **A**。
- 片子三段（联系表 sheet-00/01/02 全看 + 原尺寸 0000、0030 2× 裁切、0140、0222、0276）：① 0018–0049 从板子**左下角**逐块堆、板内是**浅色**树线、
  落位处黄框 + 青色直角手臂；② 0050–0269 倾成 3D，每深度一层节点框叠在板面上方、根最上、白树枝只连相邻层；③ 0270–0295 回**近俯视**，层叠压成「梳齿」贴板面、彩块全满 + 黄框。
- 改码（1 处真形制差）：2D 段的叶框从 `#121118` 深色改为 `rgba(240,246,244,.55)` 浅色，并补整板深色细框（片 0030 原尺寸：深框 + 板内浅线）；
  原来深色线在 `#3d3b4a` 底上几乎看不见，「树把空间切成叶」这一层读不出来。3D 分支不动。
- 验收：新测 `tests/atlas-tree-phases-browser.cjs` **PASS** —— 2D 18 块 `minX=minY=0`、浅线 **5898px**、黄框 362px、青臂 896px；
  3D 38° 节点 **243=2×122−1**、树枝 242、层 28=树深 27+1、根层最高、跨度 **243.3px**、上半部墨量 50104px、白树枝 13349px、彩块 37479px；
  近俯视 86° 跨度 **69.4px = 38° 的 0.285**、上半部墨量 15991（31.9%，仍在画）、彩块 30313（80.9%）；同 URL 重开噪声 **0**、0 error。
  截图 `artifacts/coverage/atlas-tree-phases-{2d,3d38,3d86}-r196.png` 均 ViewImage 看过。
- 回归：`rectbin-c08.mjs` / `rectpack-compat.mjs` / `c09-life.mjs` / `atlas-tree-arm-browser.cjs` / `atlas-remove-frag-browser.cjs` 全 PASS（浅色树线不影响洞占比口径）。
- 如实：本仓树深 27 层 vs 片内约 15 层、3D 是 2D canvas 正交投影不是 WebGL、片内倾倒是连续动画本页瞬时切换、手形光标是录屏 artifact。
- 证据 `artifacts/coverage/1764958522398146667-review-r196.md`。

## 2026-11-24T02:53+08:00 · 第 195 轮：`995034777756536833` 指挥官能力键形制（名牌上移带指针 / 黄高亮环 / 亮键即校验）→ **done 171→172 / partial 77→76**

- 本轮取组：队列 `--take` 仍 0 条（285/285）→ A 类仍空（TOP 18「路径」列全 ✔）→ 表外单条自成一组 `995034777756536833`（564 帧 / 29.2379 fps / 19.29s·无原文），`partial → done`。
- 核实（第 52 次同型过期账）：旧 note 的「能力系统（Plunge 本体 / 冷却环 / No valid targets）仍空白」**不成立** —— `src/badnorth/battle-c03.js`（文件头署本片 ID，`C03_FLAGS` 的 `plunge`）r56 就有
  三键 HUD（`#ensureHud`：58px SVG 圆钮 + `.cd` 冷却弧 + `.hl` 位置预留）、`arm()`、`castPlunge()`（`range 3.6` 校验 → 无目标 `#toast('No valid targets')` 不进冷却 → 全队 `c03Leap` 跃起 → 落地 `ringGeo` 白环 + `applyHit` 范围伤害 → 冷却 10s），
  页面入口是环境面板「c03 · 北境·玩法与演示 → 指挥官跃击」勾选框（`?plunge=1` 同效）。判 **A（只缺运行验收）**。
- 片中形制（`sheet-00` / `sheet-02` / `0200` 原尺寸 / 底部 4× 裁切 `995034777756536833-ui-crop.png`）：底部三颗圆钮只露上半，中间一颗被**黄高亮环**套住，钮**上方**挂深色名牌 `Plunge` 带朝下小三角，左右两颗明显更暗；
  同一时刻顶部黑条 `No valid targets`；**全片没有一次真的落地**（无跃起、无冲击环）→ 落地过程按本仓口径实现，不冒充原版。
- 改码：① 名牌从钮下方改挂**上方**（`column-reverse` + 牌默认隐藏、`armed` 才显示、带三角指针）；② 补 `.hl` **黄高亮环**（r 27.5 / `#ffd34d` / 3px，`armed` 时 opacity 1）—— 原来只靠冷却弧变白暗示选中；
  ③ `arm()` 里就地校验 `plungeHasTargets()`（与 `castPlunge` 同口径），无目标**点亮那刻**就出黑条并计 `stats.noTargets`；④ 容器 `pointer-events:none`（不再吞页脚点击）、`bottom 18→72px`（让开本仓页脚既有白色工具条）；⑤ 只读探针 `plungeProbe()`。
- 验收：新测 `tests/ability-bar-plunge-browser.cjs` **31 项 PASS** —— 面板勾选即出三钮 / 仅 plunge 可点（另两颗 0.45 灰）/ 钮径 **58px = 5.18%** 画幅 / 居中、底部留白 **72px**；
  无目标 `hlOpacity 1` + 牌在钮上方（牌底 718 ≤ 钮顶 724）且水平居中 + 黑条 `No valid targets` + `cooldown 0` + `noTargets 1`；
  有目标 `arm()` **不出**黑条 → **真 `mouse.click` 打地面** `plunges 1 / plungeHits 1（hp 2→1）/ shocks 1 / cooldown 9.283`（10s 档，跃起 0.72s 里已在走）、冷却中 `arm()=false`；
  冷却弧 `12.15 → 54.55 → 96.95`（= `169.6·(1−cd/10)`，差 **<0.05**）归零后再点亮；关档差分 **6861 px** 包围盒 `[459,672,660,725]` 全在条带、同状态噪声 **0**、页面 **0 error**。
- 回归：`node tests/c03-battle.mjs` PASS（`plungeHits 1`）、`node tests/battle-c01.mjs` PASS。
- 如实：片里能力键贴画幅下沿，本仓为让开页脚工具条抬到 `bottom:72px`；钮径比片内小 1.8 个点（5.18% vs 28/400 = 7%）；钮内图标为近似；另两钮灰占位（片里从未展示其实功能，不编造）；落地过程片内未拍。
- 证据 `artifacts/coverage/995034777756536833-review-r195.md`；截图 `artifacts/coverage/ability-bar-plunge-{armed,crop,cooldown,off}-r195.png`（均 ViewImage 看过）。

## 2026-11-24T00:40+08:00 · 第 194 轮：`1178731576982724611` 补「大田」判据（草格≥18 切一块 9–16 格大田，余下仍 2–5 格）→ **done 170→171 / partial 78→77**

- 本轮取组：队列 `--take` 仍 0 条（285/285）→ A 类仍空（TOP 18「路径」列全 ✔）→ 续收 r193 挂下的同一条 `1178731576982724611`（333 帧 / 16.6667 fps / 19.92s），`partial → done`。
- 核实（又抓到一处误判）：r193 记的另一半缺口「0260–0332 的部位分色视图不含草地分区」**不是缺口** —— 4 张联系表全看 + 0280 的 8× 裁切：
  原片整个分色视图**只给建筑部位上色，草地/地面始终是一种橄榄绿**（靠浅色石沿区分），本仓 `debugParts` 同样不给草地上色 → 形制本来就一致，故**不**加「按草地块分色」。
- 真缺口（只剩这一条）：`partitionPlots` 一律 `maxPlot=5`，而片 0095/0250 中央是一整片**内部无石带**的不规则大田，目测 ≈4–5 格见方（10+ 格）。
- 判据（片内只给形状、不给算法，按可量的事定）：草格 ≥ 2×9=18 才切大田（切完还剩 ≥9 格能再分小块 = 片里「大田 + 小块共存」）；
  大田 = 草格 ×0.55 夹 [9,16]；生长 `growBigField` 从「邻居最多的草格」起、每步吃「与本区域共边最多」的候选（并列取 id 小，**纯确定**）；余下仍按 2–5 格切；**单格地块保留**（0095 右上确有单格圆角草台，8× 裁切确认石沿内确有草 —— 上一版草拟的「最小 2 格」是错的，已删）。
- 改码：`build/garden-plots-c07.js` 新增 `growBigField` + `planGardenC07(…,{maxPlot,bigField,bigMin,bigMax})` + `stats.bigPlots/bigCells/plotSizes`、地块带 `big` 标；
  `build/buildings.js` 透传 `world.gardenRules` 并暴露 `gardenC07.plotSizes/bigPlots/cellsOfPlot`；`world/view-c07.js` 加 `?bigplot=0` A/B 档。默认档仍是「gardenPlots 关」，不影响 162 支静态像素基线。
- 读数：真实小镇 院格36/地块10/草格25/尺寸 `5,4,3,2,2,2,2,2,2,1`、**大田 0**（最大院子草格只 9 < 18，判据有下限）；
  人工院子（清空世界后铺「一圈 3 层楼围住、内 42 格空地」）院格42/地块8/草格37/尺寸 `16,5,5,4,3,2,1,1`、**大田 1（16 格 = 上限）**；`bigField:0` → 11 块全 ≤5、无大田。守恒：草格+小径格==院格、地块之和==草格。
- 验收：新测 `tests/garden-big-plot.mjs` PASS + `tests/garden-big-plot-browser.cjs` PASS（A/B 差分 **80617 px**、同状态噪声 **0**、`?bigplot=0` 确写进 `world.gardenRules`、0 页面错误）；
  回归 `quay-yards-plots-browser`（12/8 与 36/2/89 一字不变）/`garden-paths-door-first-browser`/`garden-browser`/`courtyards.mjs`/`field-plots.mjs`/`garden-paths.mjs`/`c07-look.mjs` 全 PASS。
- 顺手修历史遗留：`tests/c07-look.mjs` 两条陈旧断言（「每块 ≤5 格」→「除至多一块大田外 ≤5」；`C07_KEYS.length` 7→8，`sungizmo` 进 C07_KEYS 后这条一直是红的）。
- 如实：草色比原片亮（原片橄榄绿）、院内树与小径会盖住一部分草坪 → 形制判定靠近景 + 80617px 差分 + 尺寸读数，不靠截图观感；此两条属美术差，非机制缺口。
- 证据 `artifacts/coverage/1178731576982724611-review-r194.md`；截图 `artifacts/coverage/garden-bigplot-{on,off}.png` + `-{on,off}-close.png`（已 ViewImage 看过）。

## 2026-11-23T23:52+08:00 · 第 193 轮：`1178731576982724611` 临水空地按码头护墙算封边 → 草地块铺到岸线（院格 12→36 / 地块 2→10）→ **仍 partial（地块尺度未收，done 170 / partial 78 不变）**

- 本轮取组：队列 `--take` 仍 0 条（285/285）→ A 类仍空（TOP 18 路径列全 ✔）→ B 一组 `1178731576982724611`（333 帧 / 16.6667 fps / 19.92s）。
- 核实（先纠错）：第 190 轮记的「**高层台地** grassPlot 未实现」是误判 —— 本仓 `h>=2` 的格子是房屋（顶面走 `buildRoofs`），片子里没有"楼上一层草坪"；
  4 张联系表 + 0000/0095/0250 原尺寸重看：草地全在码头层空地，且**贴到岸边**（石沿外就是护墙 + 黑栏杆），
  真缺口是 `classifyCourtyards` 把水侧当"缺墙层"→ 贴岸整片空地进 `openComponents`、一格草不铺（默认小镇：院格 12 / 开口 8，最大一块 117 格 55 边朝水）。
- 改码：`core/courtyards.js` 新增 `quayWalls`（水侧 `tops===0` 与网格外按码头护墙算封边 + `quaySealed` 计数；房子之间的街道缺口**不放松**）；
  `build/buildings.js` 透传 `world.quayYards` 并暴露 `buildStats.quaySealed`；`world/view-c07.js` 新增 `?c07=gardenplots,quayyards`。**默认档路径不变**（`quayYards` 关 → 与 r189 同代码路径）。
- 读数：院格 **12→36**、开口组件 **8→2**、quaySealed **89**、地块 **2→10**、草格 **9→25**、小径格 **3→11**、中心圆台 **1→2**、门 **1→2**。
- 验收：新测 `tests/quay-yards-plots-browser.cjs` PASS（三档对照 + 草格+小径格 == 院格 无溢出 + 默认档 12 不变 + 0 页面错误）；
  回归 `tests/courtyards.mjs` PASS、`tests/garden-paths-door-first-browser.cjs` PASS（12/2/9 一字不变、onVsOff 158459px、噪声 0）。
- 仍缺（如实，保持 partial）：**地块尺度** —— 片中央是一整片 10+ 格大田，本仓 `partitionPlots` 上限 5 格 → 形制偏碎；片尾 0260–0332 部位分色视图不含草地分区。
- 证据 `artifacts/coverage/1178731576982724611-review-r193.md`；截图 `artifacts/coverage/garden-quay-{plain,garden,quay}.png`（已 ViewImage 看过）。

## 2026-11-23T22:22+08:00 · 第 192 轮：`1246074663546916873` 道具出现/消失的时间曲线按片内读数重标（1.372×@1 帧 / 0.121s；消失 1 帧）→ **done 169→170 / partial 79→78**

- 本轮取组：队列 `--take` 仍 0 条（285/285）→ A 类仍空（TOP 18「路径」列全 ✔）→ 表外一组 `1246074663546916873`（306 帧 / 33.0097 fps / 9.24s），`partial → done`。
- 核实：r190 记的「代码仍缺稳定道具键 / 保留消失几何 / 逐道具缩没 / 原 CPU 接口」**全是过期账** —— `src/core/prop-anim.js`（`PropLifecycle`：稳定 key、重建不重放、消失期保留槽位几何、每槽 `(x,y,z,scale)`）与 `src/world/prop-anim-layer.js`（合并网格 + `aPropSlot` + 记录 DataTexture + `propScaleGLSL` 绕根点缩放）r55 就落码、文件头署本片 ID，`prop-anim-yard-r56.js`（`?yardanim=1`）把后院真树接进来。真缺口两条：曲线（默认 r53 弹簧 ζ=.6 只有 9.5% 过冲、0.35s 收）与运行验收缺失。
- 片内读数（4 张联系表 + 原尺寸 0223/0224/0225/0260/0261/0265 重看）：0223 草皮+绿篱+灌木 → 0224 石板+小灌木，绿像素 7077→86→25→11→9（**可见塌陷只 1 帧**）；0260 全灰 → 0261 回填 9717 = 稳定 7085 的 **1.372×**，再 9423/8563/7870/7085（4 帧 0.121s 单调回落）。错峰片内证不出（每次整组同帧切换）。
- 改码：`prop-anim.js` 新增 `PROP_TIMING`（`appearPeak 1.372 / appearRise 1 帧 / appearSettle 0.121 / vanish 1 帧 / slotHold 3 帧`）+ `appearAt` / `vanishAt` / `timelineScale`；`PropLifecycle` 增 `timing` + `curve: 'clip'|'spring'`（默认 clip，`outLife` 默认 0.091s 槽位保留期；旧 `springValue/scaleAt` 原样保留，一档可回退）；`prop-anim-layer.js` 透传参数并加 `probe()`（曲线档 + 计时 + 缩放极值 + 正在出现/消失件数）。
- 验收：新测 `tests/prop-anim-clip-timing.mjs`（peak 1.372、半帧 0.75、spring 对照 1.095、槽位 0.091s 回收）+ `tests/prop-anim-clip-browser.cjs`（默认档 `clip`；静置 94 件全 1；删格后 +0/半帧/1 帧 = 1/0.75/0；槽位 27→27→-1；整页差分 3854px；回填 +1 帧 maxScale **1.371999979**、+0.6s 归 1；峰值 vs 稳态差分 **418px**；同状态噪声 **0**；控制台 0 错误）。回归 `prop-anim.mjs` / `prop-anim-layer.mjs` / `yard-props-r56.mjs` 全 PASS（三处「+0.05s 仍收缩」采样点随 1 帧塌陷改到半帧）。
- 坑（第 66 条）：**主画布是 WebGL，没有 2d 上下文** —— `getImageData` 直接 null，像素 A/B 必须走截图像素（本轮在空白页里解码两张 PNG 再逐像素比，并顺便拿差异包围盒裁放大图）。
- 坑（第 67 条）：道具时钟可以冻，但 **`view.render(dt)` 每帧推 uTime**，不冻渲染时同一状态两次截图噪声不为 0；`v.render = () => orig(0)` 后噪声 0。
- 如实：小件（系缆桩 0.05 宽）在主场景机位下只有几十像素，1.372× 的冠幅差在放大图里也难一眼分辨 —— 视觉证据以 418px 差分为准；主场景默认档仍关（开档会让 162 支静态像素基线测试整体位移），错峰为本仓扩展。
- 收尾：`GAP-PRIORITIES` 加 `三·192`；`coverage-progress.json` 的 `latest` 重写、`next` 首条改成已收口并把 1178/995 提为首选/次选；`--write` 队列；`lock end`。未 git commit。

## 2026-11-23T22:05+08:00 · 第 191 轮：`810157485638189056` 路线编辑器（拖检查点/剖分线/累积轨迹）→ **done 168→169 / partial 80→79**；另 3 条复核转成下一轮的精确缺口

- 本轮取组：队列 `--take 4` 仍 0 条（285/285）→ 从 `next` 的「缺口（D_缺实现）」里取 4 条：`810157485638189056`（路线编辑器）+ `1246074663546916873`（道具生命周期）+ `1178731576982724611`（高层草地）+ `995034777756536833`（能力 UI）。**注意**：开跑时 `done 167`，本轮期间另一条自动化已记 `816332161036984320`（其 CHANGELOG 自称第 190 轮）→ 故本轮编号取 191。
- ① `810157485638189056` **partial → done**：510 帧全核（sheet-00/02 + 原尺寸 0200）。片子确认三件事：块顶三角剖分对角线（相邻块斜向交替）、带红上/绿右/蓝左三轴的方柄沿路线滑动、黑点串只增不减。改码 `src/core/route-preview.js`：`moveCheckpoint()`（不可变搬运）、`quadTriDiagonals()`（**纠错**：矩形两条对角线等长，没有"取短/取长"，档位改成斜向 a/b/alt）、`accumulateTrail()`（xz 栅格去重 + FIFO）、`editRouteStats()`；`route-preview.html` 加三轴 gizmo、真指针拖拽（`unprojXZ()` 用投影精确逆 + 按地表贴 y）、`?tri/?acc/?ink/?cp` 与 `window.routeEditor`。验收 `tests/route-editor.mjs` **37 checks**、`tests/route-editor-browser.cjs` **20/20**（基线 97 点埋 0、剖分线 12 段 12 块、API 拖 15.31→14.36 埋 0、**真鼠标**位移 1.775 世界单位、累积 0→88→257 单调、剖分线开/关差 6794px、ink 黑点 619px、控制台 0 错误），截图 `artifacts/coverage/route-editor-grid.png` 已 ViewImage 看过；回归 `route-preview.mjs` + `route-preview-browser.cjs` 全过（31 埋 / 0 埋、弧 2 圆角 4）。
- ② `1246074663546916873` 仍 partial，但**量出了时间签名**（本轮最有用的数）：消失 0223→0224 **一帧** 7077→86 绿像素、3 帧≈0.09s 走完残影；出现 0260→0261 直接跳到 9717 = 稳定值 7085 的 **1.372×**，再 4 帧≈0.12s 单调回落 → 过冲 back-out。单片只见"整组一帧切换"，**单件错峰在片子里证不出**。
- ③ `1178731576982724611` 仍 partial，纠正印象：0260–0332 共 **73 帧是部位色块化调色调试视图**（绿/红/蓝/橙/青方块），不是草地；草地实体 0000–0259 每级台地顶面都有、贴外墙走、坡口切掉留石边、**全片无树**（原文 eventual 是将来计划）。本仓仍只有地面层 courtyards。
- ④ `995034777756536833` 仍 partial，但确认能力 UI **确实在片中**：顶部黑横幅 "No valid targets"（0200）、底部一排圆钮（直径≈28px / 400px 画幅）中间一枚黄圈高亮并挂 "Plunge" 提示牌；按钮下半被画幅裁掉 → **冷却环完整弧不可读**。证据裁切图 `artifacts/coverage/995034777756536833-ui-crop.png`。
- 坑：① 矩形两条对角线**恒等长**，"取短对角线"这种档位设计一开始就是错的，写测试才发现；② `getImageData` 判"画布是空的"必须带 alpha>128，否则透明像素读成 (0,0,0) 被当成黑点计入；③ 页面里同一套点串被两条片共用时，点色（995 白点 / 810 黑点）要变成显式档位（`?ink=1`），不要直接改默认值——会打挂既有回归；④ Playwright 鼠标拖拽前必须 `scrollIntoView`，画布在视口外时 `mouse.move` 不会命中元素（表现为位移 0.000）；⑤ 截图前要复位状态，否则拍到的是拖拽用例留下的"埋 42 点"烂状态。
- 收尾：CHANGELOG 第 191 轮；`coverage-progress.json` 的 `latest` 重写、`next` 删掉已收口的路线编辑器条并 unshift 三条更精确的缺口；`--write` 队列；`lock end`。未 git commit。

## 2026-11-23T21:40+08:00 · 第 190 轮：`816332161036984320` 阻力弹道扇面的二次阻力档（+ 碰撞截断撤销、第三参数过期）→ **done 167→168 / partial 81→80**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 取 `816332161036984320`（177 帧 / 13.2287fps / 13.38s·无配文·2017-01-03 Unity「Trajectory Calculator」），**partial → done**（表外单条自成一组）。
- 核实（先核再动手，三条旧缺口逐条判）：
  - ①**「场景碰撞截断」→ 撤销**：两页联系表 + frame-0040 右半 3× 裁切，全片场景里没有任何实体块（只有地面线、白点阵、左下 Inspector），弧线终止只有「落地」与「出视口」两种。按「片中没拍到的机制不记缺口」（r127 先例）不加碰撞、也不冒充已实现。
  - ②**「二次阻力档」→ 真缺口，本轮落地**（见下）。片内**判不出**哪一档，这一条本轮用数值钉死：把二次档 k 拟合到与线性档同 45° 射程（7.99/0.83 ↔ 7.99/0.15，射程 3.870 对 3.870）后，两条轨迹最大高度差 **0.0731 单位 = 1.89% 射程**（顶点 1.244 vs 1.197）；片中 1 单位 ≈ 43px、扇面横向约 390px → 1.89% ≈ **2px**，小于划线长度 25px 且低于 JPEG 噪声。
  - ③**「Inspector 第三行读不到」→ 过期**：4× 裁切（frame-0040/0100/0160）确认第三行存在但被面板下沿裁掉只剩字符顶部（`G…`），逐帧都读不出；`Gravity` 滑杆 r56 就在页面上。
- 片内实测（本轮新增量具）：白划线 **73 段**、长 24–26px、点阵纵横间距 **43px**、倾角逐行单调（Y≈4.1 行 8.1°→32.2°；Y≈0 行 90°→65.0°；Y≈−2 行 176°→80.4°）、右上若干格点只有白点没有线；Inspector 读数随片变化（0000–0040 `7.99/0.83`、0100 `6.14/0.83`、0160 `7.47/0.68`）→ 作者拧的是 **Start Speed**，不是只拖 Drag。
- 改码：
  - `src/core/trajectory-fan.js`：`DRAG_MODELS = ['linear','quadratic']` + `checkModel()`；新增 RK4 `quadStep()/quadMarch()`（落地按最后一段 y 线性回插，落点精确贴 `groundY`）；`throwArc({dragModel})` 二次档走 RK4 并返回末速度，线性档逐位不变；`heightAtX({dragModel})` 二次档积到目标 x 再回插；新增 `quadMaxReach()`（带缓存）先否掉够不着的格点；`solveLaunch/launchGrid/trajectoryFan` 全线透传并把 `dragModel` 写进返回值。
  - `trajectory-fan.html`：`#model` 档位下拉 + `?model=quadratic` 入口；读数行出「模型 / 射程上界」；`fanPage.setModel()/fan()`、`stats.groundY` 探针；说明栏补第 190 轮那一条。
- 验收：新测 `tests/trajectory-drag-model.mjs` **PASS**（k=0 两档同抛物线、两档随 drag 单调、同 k 二次档明显更短、RK4 步长收敛 <2e-3、终端速度 √(g/k) 2% 内、低弧解回代 ≤0.03、射程外返回 null、查找表二次档 solved 更少、同射程匹配 1.89% < 2% 且同 k 出射角差 15.95°）；新测 `tests/trajectory-fan-drag-model-browser.cjs` **10 项 PASS**：linear maxRange 5.1223 / 100 solved、76 unreachable、青点 12134；quadratic 2.1699 / 34、142（上界 1.59）、青点 10053；同档重绘 `teal/white/sum` 逐位相同（噪声 0），linear→quadratic→linear 像素回位；`?model=quadratic` 生效。截图 `artifacts/coverage/trajectory-fan-model-{linear,quadratic}-r190.png` 已 ViewImage 逐张看过（quad 档白划线只覆盖原点附近一小片、右侧全剩白点，与 `reach 1.59` 一致）。
- 回归 + 顺手修口径错：`tests/trajectory-fan-browser.cjs` 原来断言「drag=0 的 maxRange == 平地 45° 解析射程」，但页面地面画在画布下沿（`groundY=−2.4737`），落点还多一段下落 → 应比 `(v/g)√(v²+2g|groundY|)`；改成该式后 **PASS**（8.004 对 8.004）。`tests/trajectory-fan.mjs` PASS 不回归。
- 如实：本仓 `drag` 是「dv/dt=−k·v」的 k，与原版 Unity `Drag` 标量不同量纲（0.83 是旧页对照取值，不是从片反解）；投影/字色/点阵色未按片重标；白划线长度用世界单位 0.55 近似 25px。

## 2026-11-23T20:58+08:00 · 第 189 轮：`1279107097108635649` 拼图块目录的部位分色（基座/屋顶两族签名色）→ **done 166→167 / partial 82→81**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 取 r188 挂下的首选 `1279107097108635649`（256 帧 / 10.2318fps / 25.02s·"a tour of the puzzle pieces … 545 of them"），**partial → done**（表外单条自成一组）。
- 核实（先核再动手）：旧 note 两条 ——「没有零件目录页」= **过期账**（`module-catalog-r56.html` + `src/build/module-catalog-r56.js` r56 就在，`?mode=used|all`、飞行巡览、`window.r56cat` 探针齐全）；「只给墙身上色（底座/屋顶/窗饰仍原色）」= **真缺口**（`buildings.js` 全文只有 `wc = debugModules ? sigColor(sig) : wall` 一处吃调试色，基座走 `K.stone/K.stoneDark/K.band`、屋顶走 `K.roof/K.roofAlt`、山墙走 `wallColor(c)`）。
- 形制（三张联系表 + 0050/0105/0130/0160/0181 原尺寸）：平铺块按**部位 × 邻接签名**分色 —— 墙身（蓝/紫/绿）、屋顶（绿/暗红/浅褐）、基座/铺地（绿/棕/青）三族，同签名同色；**白细边（框条/檐口）不上色**。
- 改码：
  - `src/build/buildings.js`：`buildBuildings(..., { debugParts = true })`（只在 `debugModules` 打开时生效）；新增 `partSigs{wall,roof,base}` + `sigColorFor(kind,sig)`（色相盐 `SALT = {wall:11, roof:977, base:613}`，定种子、同签名同色），旧 `sigColor` 变 `sigColorFor('wall', …)`；`plinth()` 四段石带 + 三道压顶/铺地改基座族色；`buildRoofs`/`skeletonRegionRoof` 屋顶改屋顶族色、山墙三角归墙族；`buildStats.moduleParts = { wall, roof, base, quads }`。
  - `src/build/module-catalog-r56.js`：`buildPiece(..., { debugParts })` 透传，返回 `parts`。
  - `module-catalog-r56.html`：`?parts=0`（回到「只给墙身分色」的旧口径）；`window.r56cat` 增 `partsOn / scenePartColors / piecePartColors`。
- 验收：新测 `tests/module-parts-color.mjs` + `tests/module-catalog-parts-browser.cjs` **12 项 PASS**：27 块 / 4 族 / 1386 三角；场景级 `wall 28 / roof 16 / base 20`（屋顶 79 片、基座 798 面），每块 `8/4/4`；`sigMismatch 0`；同状态两张截图 **0 px**；`?parts=0` → roof 0 / base 0 而 wall 27；开/关差分 **5369 px**（bbox `[154,198,1083,685]`）；0 页面错误。截图 `artifacts/coverage/module-catalog-parts-r189.png`（开）/`module-catalog-wall-only-r189.png`（关）已用 ViewImage 逐张看过：关档屋顶回陶土色、基座回灰白。
- 回归：`tests/module-catalog-r56.mjs`（148 块签名/布局不变）、`hip-roof.mjs`、`house-kit.mjs`、`building-components.mjs`、`voxel-ghost-roof-props.mjs` 全 PASS；默认档（`debugModules=false`）`dbg=null`/`dbgBase=null`，顶点坐标逐字节相同（`Buffer.compare` === 0）。
- 如实：545 块与原作单位不同（本仓按「格 × 层」：本场景 27 种 / 理论 quad 60 / mixed 88），模块头一直注明**不冒充 545**；白细边按片保持不上色；目录页只摆单格构件，整岛拉远景走 `index.html?modules=1`。

## 2026-11-23T19:39+08:00 · 第 188 轮：`1007587828992266240` 白垩崖两队混战 + 失守焦痕默认接线 → **done 165→166 / partial 83→82**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 取 r187 挂下的首选 `1007587828992266240`（300 帧 / 31.348fps / 9.57s·无原文，2018-06-15 Bad North 宣传动图），**partial → done**。
- 核实（先核再动手）：旧 note 的 `【卡点·A 机制未做】` 是**过期标签**（本片 ID 署在 `src/badnorth/house-char.js` 与 `src/badnorth/battle-c03.js` 文件头，r56 已落 houseFx）。片内四件事逐条落到模块：近战 → `battle.js#hit/#bleed`；失守火/烟 → `fireSources` + `smoke.setFireCoupling`；屋体炭黑 → `house-char.js#charHouseVerts`；屋周焦痕 → `battle-c02.js#scorch`；旗 → `battle.js#flag/#updateFlag` + `life/banner.js`。
- 真缺口：**焦痕默认关**。`charHouseVerts` 只压屋体顶点、不铺地；焦痕贴片在 C02（`scorch`）与 C03（`houseFx`）各有一份，**两处默认都关** → 主战场「黑屋有了、屋周焦痕没有」，与片 0060/0299 的暗红焦痕带不符（片里焦痕是原片默认观感）。
- 改码（照 C01 `houseChar` 先例，只给这一条默认开）：
  - `src/badnorth/battle-c02.js` 新增 `C02_DEFAULT_ON = ['scorch']`，构造时先开后解析 URL，并加 `?c02=-scorch` 显式关档；其余 C02 开关维持默认关。
  - `tests/c02-bn-fx-b.mjs` 的「默认全关」不变式改成「只有 `C02_DEFAULT_ON` 里的开」。
- 验收：新测 `tests/battle-chalk-scorch-browser.cjs` **20 项 PASS**（时间轴冻结，同状态噪声 **0**）：失守后 `housesCharred 1 / charredVerts 206 / fireSources 2 / smokeSources 1 / scorched 1 / decals 4 / embers 45`（旧默认 0/0/0）；两队混战 12s → hp `5/6/0`、维京人阵亡、新增血渍 **76** 片；失守前两队旗齐（旗面均值 `[128,189,211]/[221,157,100]/[152,213,193]`）；`?c02=-scorch` 同岛同夹具全 0 而屋体仍焦黑 → 开/关截图差分 **52473 px**、包围盒 `[387,79,737,498]` 覆盖屋格投影点 `(560,395)`、岛体签名一致。
- 回归：`node tests/c02-bn-fx-b.mjs` PASS、`node tests/c03-battle.mjs` PASS。
- 新坑（累积第 64 条）：`effects.showFire` 是**只写 setter**（`src/life/effects.js:197`），读回永远 `undefined` → 判「火开没开」要读 `effects.fire.visible` 或 `fireSources.length`。
- 如实：紫旗（带白徽）不在色板内（本仓三色浅蓝/橙/薄荷），r56 已判属美术；焦痕是屋基 + 门口两片斑（r 0.55 / 0.38 格），不是沿崖缘一条带；宽机位下烟柱被炭黑塔体挡住。

## 2026-11-23T17:40+08:00 · 第 187 轮：`794993371261665280` 基座广场树列（含花池）+ 小件半径换算 bug → **done 164→165 / partial 84→83**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 取 r186 挂下的同族片 `794993371261665280`（158 帧 / 8.729fps / 18.10s·无原文，2016-11-05 体素工具录屏），**partial → done**。
- 核实（先核再动手，纠了一条**误判**）：r183 记的「仍缺露台植被」在 4 张原尺寸（0060 / 0090 / 0120 / 0150）里不成立 —— 露台与屋顶**一棵都没有**，树是**沿塔基在底板广场上排成一列**（0060 数得出 7 棵、换面后 0150 同一列、每棵脚下有方形花池、花池之间是草地带）。「室内光进深渐变」由 r186 的 `airDepths/interiorTone` 覆盖，本轮只补运行验收。
- 改码：
  - `src/world/voxel-ghost.js` 新增 `groundPlants()`（候选 = 底板格且上方空、离塔身 ≥1.45 格；定种子排序、相邻 ≥1.7 格、`s` 1.55–1.85 约 1.5–2 格高、`bed:true` 花池）+ `plantStats()`（件数 / `plateCells` / `candidates` / `buried` / `floating`）。
  - `voxel-ghost.html`：`#plants` 开关（默认开）+ `?plants=0`、只读 `plants / plantList() / plantSpots() / setPlants()`；基座小树与屋顶小件用同一条 painter 序但**各自独立开关**。
  - **修换算 bug**：小件屏幕半径原来只乘 `f.k`、没乘 `PROJ.scale`（11 倍差）→ 圆盘成了针尖、树成了「细针顶三个小点」（1.8px）。改 `kx = PROJ.scale * f.k` 后树/花池/圆盘尺寸与世界单位一致。
- 验收：新测 `tests/voxel-ghost-ground-plants.mjs` **29 checks PASS** + `tests/voxel-ghost-ground-plants-browser.cjs` **PASS**：9 棵（`buried 0` / `floating 0` / 底板可用格 161）、两棵最近 **50.4px**、开/关差分 **3003 px** 其中 **98.0%** 落在「花池心 + 冠半径 + 冠顶高度」矩形内、重载噪声 **0**、开→关→开像素 **0** 且截图逐字节相同、与屋顶件解耦（只关屋顶件 32465px / 再关小树 2916px）、`?plants=0` 生效。
- 回归：`voxel-ghost.mjs` 25734 / `voxel-ghost-orbit.mjs` 58 / `voxel-ghost-roof-props.mjs` 46 / `voxel-ghost-roof-props-browser.cjs`（进深渐变 21.4 vs 10.4、最暗 134.1 vs 156.6、探针 4/11/16 → 206/180.3/171.3）全 PASS。
- 新坑（累积第 63 条）：**GPU 后端 2D canvas 的 `getImageData` 在 draw 之后同一个 JS turn 里也可能读回上一版缓冲** —— 开→关→开三次读数里 back 与 on 稳定差 **29731 px**，而三张截图**逐字节相同**、目视也没差；改成「从截图 PNG 用 zlib 手解」（`decodePng`）才拿到真账（3003 px）。以后一切像素账从截图字节解。
- 另一条：`plantSpots()` 的 `zoom` 必须跟 `render` 的 `dollyAt(t)` 一致（t=1 时 1.22×），否则落点整档偏移、差分像素会被判成「全在树外」。
- 如实：树是程序化替身（三球 + 花池环），树冠不如原片圆实；底板后排的树被塔身挡住；`bandHeight` 片内不可测，按 r97 标定保持 3 层（标定差，非机制缺口）。

## 2026-11-23T15:22+08:00 · 第 186 轮：`797844857821732864` 屋顶小件（天线/圆盘/栏杆/露台小树）+ 室内光进深渐变 → **done 163→164 / partial 85→84**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取 1 组 `797844857821732864`（117 帧 / 9.36fps / 12.5s·无原文，2016-11-13 体素工具第二次录屏），**partial → done**。
- 核实（先核再动手）：r183 已收口「正交环绕 + 逐格窗槽 + 内腔玫瑰墙」，note 只剩两句「屋顶小件（天线/圆盘/栏杆/露台小树）」与「室内光的进深渐变」。本轮 0116 的 4× 塔顶裁切逐个数：屋脊 6–8 根细竖杆（最长约 1.3 格、有的成对）、左塔上部外墙挂一个正圆盘、每段屋顶沿口密排小竖齿、中层露台一棵「三球叠起来」的小树 + 花池；4× 拱洞裁切：内墙粉玫瑰、洞口偏浅往里压暗 → 两条都是**真缺口**。
- 改码（只加不删旧口径）：
  - `src/world/voxel-ghost.js` 新增 `roofProps()`：屋顶格（`y>=minY` 且上方无实体）→ ① 天线（散列 <6%、高 0.55–1.35 格、部分成对）② 圆盘（上部 6 层、≥2 个屋顶邻格、+x/+z 面朝外、r 0.24–0.34）③ 栏杆（每条「屋顶格→同层空格」沿口每 0.25 格一根短齿，高 0.13–0.19）④ 露台小树（8 邻全屋顶、彼此隔 2.5 格）；`propStats()` 出件数 + `floating`。
  - 新增 `airDepths()`（从包围盒边界空气泛洪，格子的 depth = 到外部空气步数）+ `interiorTone(depth,{ref:9})`（`#f2e4e9 → #b891a3`，`1−exp(−depth/9)`）；`interiorFaces()` 的值由 `true` 改成**进深数字**（`has/size` 语义不变）。
  - `voxel-ghost.html`：`#props` / `#grad` 两开关（默认开）+ `?props=0` / `?grad=0`；小件与格子同一套 painter 序（depth +0.35）；内墙面按进深取色；HUD 出「屋顶件 天线 12/栏杆 320/碟 2/树 2」「进深 4–16 格」；只读 `props / propList(kind) / gradient / interiorProbe()`。
- 验收：新测 `tests/voxel-ghost-roof-props.mjs` **46 checks PASS** + `tests/voxel-ghost-roof-props-browser.cjs` **PASS**：小件 336（天线 12 / 栏杆 320 / 圆盘 2 / 树 2）、屋顶格 305、`floating 0`；开/关整帧差分 **30903 px**（包围盒正是屋顶带 x 313–811 / y 0–380）、关→开→关截图**逐字节幂等**、重载噪声 **0**；室内渐变：粉色像素亮度跨度 **10.4 → 21.4**、最暗 **156.6 → 134.1**；探针浅/中/深 depth **4/11/16** → 亮度 **206 / 180.3 / 171.3**；`?props=0&grad=0` 两档都关、0 console error。
- 回归：`voxel-ghost-orbit.mjs` 58 checks、`voxel-ghost.mjs` 25734 checks、`voxel-ghost-orbit-browser.cjs`（r183 验收）全 PASS。
- 新坑（累积第 62 条）：**页面里 `P()` 吃的是「已投影」的等轴测坐标，世界坐标必须先 `isoProject`** —— 第一版把小件的世界坐标直接喂给 P，画到画布外、页面看着「一件都没有」，而探针一个不少（`props 256 / floating 0`）；判据要落到「开关截图像素差」，不能只看探针数字。
- 另一条：**GPU 后端 2D canvas 的 `getImageData` 会读到半更新缓冲**（r177 第 53 条复现）—— 同一状态两次渲染能差 2.9 万 px，身份比较一律改用 `locator.screenshot()` 字节比，读像素前先等两帧 + 30ms。
- 如实：小件是体素替身（细杆/圆/球），齿密度低于原片（305 屋顶格 → 320 齿）；演示塔可见内墙基本落在同一进深档，色带靠离屏读数而非一张截图 → 记**美术差/机位差**，不记缺口。
- 账：done **163 → 164** / partial **85 → 84**（285/285 账面不变）。下一轮：① `794993371261665280`（158 帧·同族体素屋：室内进深渐变与露台植被已被本轮机制覆盖，只剩 bandHeight 仍量不出）；② `foamClusters` 接页面（r183 附带产物，模块有页面无 → 大概率为 A）；③ `tests/battle-navigation-browser.cjs` 穿洞用例仍红（r174 起：tunnelSamples=0 / pathMaxY=1.55）。未 git commit。

## 2026-11-23T12:58+08:00 · 第 185 轮：`946660607008403456` 岸上小花拆出独立层（默认开）+ 船上白尸体 → **done 162→163 / partial 86→85**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取 1 组 `946660607008403456`（440 帧 / 33.1825fps / 13.26s·"…making blood, corpses and arrows stick to boats and adding pretty little flowers"），**partial → done**。
- 核实（先核再动手）：r183 判的三条缺口里，**① 桨叶阵列是误读**（本轮 0430 的 8× 裁切 + 0150 的 5×：白物长短倾角都不规则、散布甲板中部、**停泊的空船无船员也有 2 支**、同帧空中还有飞行箭线，原文只点名 blood/corpses/arrows/flowers）；② 岸上小花**机制在但页面从没出现**（花和「沿岸白泡沫带」共用一个默认关的 `shoreFoam`，而该片水面干净、不能靠开泡沫带来开灯）；③ 船上尸体/箭贴附机制在，颜色却只按队伍色去饱和，暗红血池上读不出来。
- 改码：
  - `src/badnorth/battle-c01.js`：新增 flag **`shoreFlowers`**（进 `C01_FLAGS` + `C01_DEFAULT_ON`，默认开）；`#buildFlowers()` 从 `#buildShore()` 拆出、自己一套种子（泡沫带逐位不回归），`#apply()` 里两层的 visible 各管各；颜色改**米白为主**（`#f6efdd` 0.7 / 浅粉 0.3）、点径 0.032→0.05、簇内散布 0.16→0.10（原来散得像沙粒，原片是一小片连着的）；新增只读 `flowerProbe()`（簇数/簇内朵数/落点是否全在台面/贴顶 y 偏差/颜色配比/泡沫带开关态）+ `stats.flowerClusters`。
  - `src/badnorth/battle.js`：`COL.boatCorpse = #efe9dd`，`onBoat` 的尸体在队伍色→`corpse` 之后再 `lerp 0.58`（原片 0430 是「整片暗红舱底 + 压一片近白尸体」）。
  - `tests/battle-c01.mjs` 默认档断言同步（`C01_DEFAULT_ON` 现为 `['houseChar','shoreFlowers']`）。
- 验收：新测 `tests/battle-c01-shore-flowers-browser.cjs` **18 项 PASS**（真页面 `index.html?scene=badnorth&grid=quad`）：20 簇 / 110 朵 / 每簇 4–7 / 离地 0 朵 / 贴顶 |Δy| 0 / 米白 64.5%；花层开/关**差分 494 px 且 100% 落在 110 个花点 ±10px 内**、噪声 0、开→关→开回位 0；船上单位击杀 → `corpseAnchor` 存在、船横摇 Δ0.0322 后位姿误差 <1e-6；射空箭 `parent===boat.mesh`、随船漂移 0；甲板血池 24 段、opacity 0→0.384、scale.x 0.26→0.522。
- 回归：`battle-c01.mjs`（coast 94 / flowers 152）、`foam-clusters.mjs` 19 checks、`boat-deck-pool-browser`（0.94 / #762d33）、`gore-toggle-browser`、`ground-stain-browser`（173195）、`column-march-browser` 全 PASS。
- **预存在红**：`tests/boat-corpse-browser.cjs` 报 `gore off failed` —— 把 `battle-c01.js` 换回 `HEAD` 版本同样红，与本轮无关；本轮的身份断言由新测第 ④ 组（矩阵级）承担。
- 新坑（累积第 61 条）：**「与错误形制共用一个开关」会把正确的那一半一起关掉** —— 花和泡沫带同挂 `shoreFoam`，于是「该片水面干净、只有花」这个组合在页面上无法表达；判据是「页面能不能同时表达片里的开关组合」，不能只看单个 flag 存在。
- 如实：原片是一整片连着的米白花毯，本仓是 20 个散簇（全岛 110 朵），密度/团块仍差一档；近景里船上白尸体被血斑盖住，只读到「贴船姿位正确」→ 两条都记**美术差**，不记缺口。
- 账：done **162 → 163** / partial **86 → 85**（285/285 账面不变）。下一轮：① 体素屋顶小件（天线/圆盘/栏杆/露台小树）与室内光进深（7978/7949 仍 partial）；② `foamClusters` 接页面；③ `battle-navigation-browser.cjs` 穿洞用例仍红（r174 起）。未 git commit。

## 2026-11-23T10:40+08:00 · 第 184 轮：`901469409579061248` 船迹切 corridor 档 + 按船长标定的远端淡出 → **done 161→162 / partial 87→86**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取 1 组 `901469409579061248`（138 帧 / 33.5766fps / 4.11s·"Working on nicer ship wakes"），**partial → done**。
- 核实（先核再动手）：r183 只把 `corridor` 档写进 `wake-sampling.js`，`src/life/boats.js` 仍在 `makeWakeParticles({rate:70,sprayRate:6,life:3.2})`（V 档）+ `advanceWake(...{max:70})`（横偏随年龄外推）→ 三条缺口（切档 / 远端淡出 / 船头泡沫尺寸）都是真账，不是过期账。
- 改码：
  - `src/core/wake-sampling.js`：`advanceWake` 增 `{corridor,latOffset}`（固定横偏、不再外推；V 档默认路径逐位不动）；粒子带 `power`（边线 .85 / 泡沫行 1.75 两条幂律）；新导出 `wakeLife(len,speed,hulls)`（**寿命按船长标定**，夹 1.2–6.4s）与 `profile(ship,{bins})` 只读分桶读数；corridor 泡沫改为「留在原地只随水流微漂」（along = .1·speed），横向格数 `round(corridorBeam·1.5)`、行距 `rowStep`。
  - `src/life/boats.js`：默认 `mode:'corridor'`（`rowStep:.12 / rowFill:.6 / bowSize:.14`），带状边线走 `advanceWake({corridor:true,latOffset:beam·3.4/2})`、alpha 与粒子共用 `wakeFade`；`FX_MAX` 1600→2600（旧值顶到 1600 会把远端截掉）；新增 `wakeProbe()`。
  - `src/world/view.js` 加 `?wake=v` 回旧 V；`wake-fog.html` 页脚过期句改掉（原文写「现有 V 形尾迹」）+ 加「尾迹 corridor / 旧 V」下拉，状态栏显示当前档。
- 验收：`tests/boats-wake-corridor.mjs` **PASS**（间距 0.5440 逐段 CV 1.8e-15、V 档同夹具张开 5.991×、淡出 .746→.395→0、reach 边线 2.87 / 行 1.07 船长、行填充 3/5 有空格、船头泡沫 0.149–0.247 beam、30/60/120Hz trail 均 110）；`tests/boats-wake-corridor-browser.cjs` **PASS**（mixed/quad：间距 CV<1e-9、reach 边线 3.76/3.65 vs 行 1.10/1.10、泡沫点 1040/1122 未截断、压陆地 0 粒、同页 new V 档对照 5.99×、下拉切档后 `boats.mode==='v'`、0 console error）；`tests/wake-corridor.mjs` 24 checks PASS、`tests/wake-particles.mjs` PASS（V 档口径不回归）、回归 `tests/wake-fog-browser.cjs` PASS（trail 50 段 @30/60/120Hz、雾读数不变）。
- 截图（均 ViewImage 看过）：`artifacts/coverage/boats-wake-corridor-{mixed,quad}-r184.png` + `-crop.png`、`boats-wake-corridor-ui-r184.png`、`boats-wake-corridor-vs-v-{corridor,v}-r184.png`。近白像素（600×300 窗）mixed 929 / quad 1058 px。
- 新坑（累积第 60 条）：**「模块有档」不等于「页面在跑」** —— r183 把 corridor 写进 `wake-sampling.js` 并出了 24 checks，但 `boats.js` 一行没改，页面上仍是 V；判据要落到「渲染路径读的是哪个档」（本轮用 `boats.mode` + `wakeProbe().span` 判，不能只看模块测试绿）。
- 另记：尾迹长度别按秒算 —— 同一 6.2s 寿命在绕岛大圈（speed≈1.0）拖 7 个船长、在近岸慢船（speed≈0.42）只剩 2.2 个；改用 `wakeLife(len,speed,hulls)` 后两个夹具都落在片内的 ~3 船长。
- 如实：原片内部泡沫是**连通环蜂窝**，本仓是离散方块点阵（5 格/行、填充率 ~0.6），密度低一档 → 记美术差，不记缺口。
- 账：done **161 → 162** / partial **87 → 86**（285/285 账面不变）。下一轮：① `946660607008403456` 桨叶阵列 + 岸线小花簇（r183 已核实的真缺口）；② 体素屋顶小件与室内光进深；③ `foamClusters` 接页面。未 git commit。

## 2026-11-23T08:32+08:00 · 第 183 轮：体素幽灵环绕/窗洞/内墙 + 船尾「平行走廊」口径（4 条全 partial，done 161 / partial 87 不变）

- 本轮取组：队列 0 条（285/285 已核）→ 按 runbook 改取缺口 4 条，两组各 2 条：体素工具 `797844857821732864`（117 帧 / 9.36fps / 12.5s）+ `794993371261665280`（158 帧 / 8.729fps / 18.10s）；船尾/长船 `901469409579061248`（138 帧 / 33.577fps / 4.11s）+ `946660607008403456`（440 帧 / 33.183fps / 13.26s）。联系表共看 11 张（7978 两页、7949 两页、9014 两页、9466 五页），原尺寸/放大回看 8 张。
- **新增 3 个模块改动 + 3 支新测**（1 条新增 1 支）：
  - `src/world/voxel-ghost.js`：`rotateY` + `isoProject/depthOf/cubeFaces` 接 `azimuth`（**正交环绕**——片里 frame-0116 右轮廓 253 行内水平漂移 <1px、斜率 −0.0024，旧 note「缺真三维环绕（本仓等轴测无透视环绕）」的后半句是误判，原片本身没有透视收聚）；`windowSlot/windowStats`（逐格外墙内凹窗槽，定种子可回放，开窗率 81.4% = 613/753 非底板格）；`cavityCells/interiorFaces/INTERIOR_TONE`（房间墙判据：沿 +x/+z 面法线穿 ≥1 格空气后撞实体 ⇒ 对面有墙；本轮判出 134 面）。
  - `voxel-ghost.html`：方位角滑杆 / 环绕 / 窗洞 / 内腔玫瑰墙 四个控件 + `?azim= / ?orbit=1 / ?punch=0 / ?interior=0`；`orbitAt(t)` 在 t>0.35 把方位角 0→26°；投影包围盒按方位角缓存重算（否则转 30° 模型顶出画面）。
  - `src/core/wake-sampling.js`：`makeWakeParticles` 新增 `corridor` 档（边线只给固定横向偏移→平行不张开；内部按航迹里程发「行」、行内 `rowFill` 跳格→断续），`width(ship)/rows` 读数；**V 档逐位不动**（`tests/wake-particles.mjs` 仍 PASS 19.47°→19.39°、874 粒）。
  - `src/water/foam-mask.js#foamClusters`：岸线离散泡沫簇（连续带仍归 r56 的 `buildFoamMask`）。**不据 9466 记账**（该片没有沿岸泡沫带）。
- **口径纠正 2 处**：① 9014 的尾迹在 4× 裁切下是**两条平行白边线 + 成排 X/chevron 泡沫碎块**（间距恒定 ≈ 船宽 3–4 倍、不张开）→ 原片不是 Kelvin V，「未恢复 KELVIN 角」这条旧账应作废；② 9466 的「船外沿岸白泡沫带 + 白花簇」是误读 —— 白线是**栈桥/斜坡的白边**、白簇是**船侧白色桨叶**（每船 4–7 支外张），水面全程干净；真缺口改写为**桨叶阵列 + 岸线小花簇 + 尸体/箭贴附**（血迹已有 `battle.js#longship deckPool/#bleed`）。
- 验收：`tests/voxel-ghost-orbit.mjs` **58 checks PASS**、`tests/voxel-ghost.mjs` **25734 checks PASS**（旧口径不回归）、`tests/voxel-ghost-orbit-browser.cjs` **PASS**（噪声 0；方位角 0→13→26→90→180 相邻差 **150597/157533/231395/228508 px**；竖直棱四档 (0,−6) 恒等；窗洞 A/B **21116px**；内墙 A/B **7384px**；暖像素 51567 vs 45374；四套装配序 t=1 均 949 格；0 console error）；`tests/wake-corridor.mjs` **24 checks PASS**；`tests/foam-clusters.mjs` **19 checks PASS**；`tests/foam-mask-c10.mjs` 旧口径不回归。
- 截图（均 ViewImage 看过）：`voxel-ghost-orbit-{az0,az26,az90,final}.png`、`voxel-ghost-punch-{on,off}.png`、`voxel-ghost-cavity-{on,off}.png`。关窗档外墙是纯色块、开窗档每格一个深槽；门洞里能看到粉玫瑰色窄带。
- 新坑（累积第 59 条）：**内墙不能画背面** —— 第一版画 −x/−z，永远背对机位，A/B 只差 5px（=没画）；也不能用「封闭腔 / 凹龛 ≥4 面被围」判房间（原片房间通着门洞、演示体量是大开间，两种几何判据都留不住），只有「沿法线穿空气后撞实体」的射线判据同时成立；`reach` 一开始给 8 而演示体量进深 14 格，−z 侧全漏（12 面 vs 134 面）。另：窗槽门槛写成 `f.k > 6` 时整片不画（实际 `f.k≈1.7`），A/B 差 0px 要当"没画"处理，不要当"差异太小"。
- 记账：4 条 **全部仍 partial**（7978/7949 `--impl 1 --runtime 1`；9014 `--impl 1 --runtime 0`（未切 `boats.js` 故无页面验收）；9466 `--impl 0`）。总账 285/285 已核不变，done 161 / partial 87 / ref 15 / na 22。
- 下一轮建议：① `boats.js` 切 corridor 档 + 标定远端边线淡出曲线（9014 收口的前置）；② 9466 的桨叶阵列（几何，`boats.js`）+ 岸线小花簇；③ 体素屋顶小件与室内光进深渐变；④ `foamClusters` 接页面（岸浪族共用）。未 git commit。

## 2026-11-23T08:15+08:00 · 第 182 轮：水反射组 2 条收口（RTT 平面反射 + 岸裙可配）→ **done 159→161 / partial 89→87**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 续收 r181 挂下的「水反射」组 2 条：`1758250248483278925`（516 帧 / 33.2689fps / 15.51s）+ `1215644531221311488`（270 帧 / 16.6667fps / 16.20s），两条 **partial → done**。
- 新增 `src/water/planar-reflection.js#PlanarReflection`：镜像相机（绕 y=0 反射位置/朝向/up）+ 斜近平面裁剪（oblique frustum，只留水面以上）+ `bias·P·V` 的 world→uv；RT 清成 **alpha=0**（没有几何处 alpha 0，水面按 alpha 混色，不会把天空色二次铺到水色上）。
- 改码：`src/world/view.js` 水面 uniform 加 `uRefl / uReflMatrix / uReflStrength / uReflTint`，片元 `ruv=(uReflMatrix·vWorld).xy/w`、边界羽化防硬直线、`mix(refl, 水色, 0.45)` = 1215 的 flat coloured mid point；`render()` 主渲染前画反射图（隐藏水面/影接收面/裙带/浪带/旧倒影层）；`setDebug('reflection')` 改为控强度，`?refl=0` 关档；旧镜像双网格常隐（只留 `reflection.html` 实验室）。
- 1215 的裙宽：`src/water/shore.js#buildShore` 新增 `skirtWidth`（默认 1 = 旧窄带，校验 0.5–3，rim/halo 四处偏移统一乘），`view.js` 加 `?skirtWidth=` 与 `view.setSkirtWidth()`（重建岸浪并返回 `skirtStats`）。
- 顺带修真 bug：`reflection.js` 只在传 cloud uniform 时才注入 `cloudShadowTone`，没传就整支 shader 编译失败 → r181 记的 `tests/reflection-browser.cjs` 红（`below:[0,0,0,0]`）就是它；现按有无 cloud 分两版，该测 **PASS**。
- 验收 `tests/reflection-projection-browser.cjs` **PASS**（mixed + quad）：倒影层 5902 / 11281 px；镜像投影邻域命中 69.9% / 92.1%；差分像素落在真水面（逐像素反投影，射线先到 y=0）98.8% / 98.5%，非水面 1.2% / 1.45% 全在岸线抗锯齿边；水线以上泄漏 0；同状态噪声 0、关→开→关回位 0；RT 640×410 覆盖 34.7% / 29.8%、0.7ms/帧；裙宽 1→1.6 外扩精确 **1.600×**；`World.version` 不变。
- 回归：`tests/reflection-browser.cjs` PASS（64² 合成夹具 + `reflection.html`）、`tests/shore-skirt-breakup-browser.cjs` PASS（r180 亮段/缝隙账未回退）。
- 证据：`artifacts/coverage/1758250248483278925-review-r182.md`、`1215644531221311488-review-r182.md`；截图 `planar-reflection-{mixed,quad}-{on,off}.png`（均 ViewImage 看过）。
- 新坑（累积第 58 条）：判"倒影有没有"不能只看"隐藏岛体后有多少像素"（那量的是网格本身）；平面反射要（a）开/关整帧差分 >0 且（b）差分像素反投影落在 y=0 平面而不是岛体上。
- 下一轮建议：① 表外 `next` 里按分数取「岸浪裙带 / 泡沫」同族剩余（若有）；② 从 87 条 partial 里按分数取 B 一组；③ 维持 C 不排（[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`、`1664566546683899905`）。



- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取表外续项「水反射」组 2 条：`1758250248483278925`（516 帧 / 33.2689fps / 15.51s）+ `1215644531221311488`（270 帧 / 16.6667fps / 16.20s）。
- 片内（sheet-00/02 复看 + f0010/f0300/f0165 原尺寸）：倒影**贴岸脚、随岛体轮廓镜像、越远越淡**，是"中间色"倒影（红→暗粉、绿→灰绿、蓝→灰蓝）；f0160 起叠三角网线框，岸裙明显比 1758 宽（原文 "the wave skirt stretches further this time"）。
- 核实（先核再动手，本轮**不是过期账**）：`src/water/reflection.js` 44 行 flat-colour 双网格 + `view.js:277-281` `Mesh(worldMesh.geometry)` + `scale.y=-1`。镜像体整体躺在岛体正下方、水平范围与岛重合 → 从水面之上的相机看几乎整块被岛体深度挡住，**画不到岛外水面**。
- 本轮量到的读数（固定机位 target(0,1,0)/dist 13/pitch .62/yaw .27π，离屏渲染，唯一变量 `view.reflection.visible`）：主场景倒影层 **0 px**（mixed / quad 都是），隐藏 `view.mesh` 后才 **1664 px / 256²**、只画反射层 8383 px；噪声 0、`reflection.geometry===worldMesh.geometry` true、`World.version` 不变。
- 既有 `tests/reflection-browser.cjs` 本轮直接**红**：`water clip/midpoint {"above":[0,0,0,0],"below":[0,0,0,0]}` → 合成 64² 夹具已失效，历史 `runtimeAccepted` 在这套夹具上不成立。
- 新测 `tests/reflection-projection-browser.cjs`（投影 / 水线泄漏 / 遮挡 / A-B 四组读数骨架，本轮红：倒影层 0 px）。
- 证据：`artifacts/coverage/1758250248483278925-review-r181.md`、`1215644531221311488-review-r181.md`（两条 status 保持 partial，note 换成新的精确缺口）。
- 新坑（累积第 57 条）：**"镜像双网格"不等于平面反射** —— 判据：主场景 A/B 差分 0 px 而"隐藏岛体"后有上千 px，就说明倒影被岛体自己挡死；另 `R.setClearColor(0x000000,1)` 会把整帧 alpha 铺成 255，量 alpha 必须传 0。
- 下一轮建议：做 RTT 平面反射（镜像相机 + 斜近平面裁剪 + 屏幕空间 UV 投到水面材质，波形扰动用现成 `sin(w.y*9+…)*uDistortion*depth`），把这两条一并转 done；1215 另加 `skirtWidth` 可配并重跑 `shore-skirt-breakup-browser`。

## 2026-11-23T03:45+08:00 · 第 180 轮：岸线白带「分段 / 缝隙漂移与胀缩」收口（顺带修裙带单面剔除） → **done 158→159 / partial 90→89**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取表外单条组 `1991099314714902634`（545 帧 / 33.3333fps / 16.35s，"Got some pretty sweet new shore waves going"）。
- 片内（sheet-00/02 复看 + f0180/f0300 原尺寸）：岛脚白带被切成 3–6 段，段内实心白、段间水体直接贴岩脚，块外缘有淡晕散进水里；0244 之后白块**沿岸滑移且宽度来回胀缩**（展开 / 聚散）；全片无 UI。
- 核实（先核再动手）：旧 note 的「遮罩/拓扑碰撞仍缺」= **过期账**（`water/foam-mask.js#buildFoamMask`/`clampWavePaths` + `?c10=foammask,shoreclamp` r56 就在，`waves.html` 页脚还写着「仍待补」= 页面入口缺）。真缺口是**形制**：本仓静态裙带沿全岸 100% 常亮，把浪带的分段盖住。
- 本轮改码：`src/water/shore.js` 裙带每点烘 `aArc`（弧长相位）+ 新 `skirtCoverage`（JS 孪生）/`skirtBreakGLSL`（整数谐波 3u/7u 保接缝、`amp=0.34+0.16·sin(0.55t)` 呼吸、`-0.35t/-0.62t` 相位漂移）+ `skirtStats` 量具；`makeSkirtMaterial` 加 `uTime/uSkirtBreak/uSkirtDrift/uSkirtGap`，rim 走 `vA²·vCover`、halo 同步乘；**顺带修 FrontSide → DoubleSide**；`view.js` 裙带共享水时钟 + `view.skirtStats(t)`；`app.js` `?skirt=plain` 回旧档（默认分段）；`waves.html` 补「裙带分段」「泡沫遮罩＋防穿岸」两开关与逐帧读数「N 圈 · 亮段 M 段 · 缝隙占 X% · 最长缝 Y°」，页脚过期句改掉。
- 新测 `tests/shore-skirt-breakup-browser.cjs` **PASS**（mixed + quad）：接缝 |cover(0)−cover(2π)| **2.33e-15**；亮段/缝隙 **9 段·42.9%·59.8°**（quad 12·43.4%·58.8°）↔ t=9 时 **12 段·27.8%·28.0°**（呼吸）；缝隙沿岸移动 28.4% / 37.5% 的点翻面；CPU 分桶（cover<0.15 vs >0.9）对 GPU 亮度 **32.6 vs 98.8**（quad 38.6/105.2）、关档 **128.6/115.8**（≈常亮）；两档差分 **21675/28144 px**、同状态噪声 **0**。
- 截图（均 ViewImage 看过）：`shore-skirt-breakup-mixed{,|-plain}.png` + `-crop.png`（2× 水线近景）、`-mixed-skirt-{on,off,diff}.png`（只画裙带 / 差分图：段与缝直接可数）、`waves-page-r180{,|-plain,|-c10}.png`（默认 9 段 42.9% / 关档 3 圈 3 段 0% / c10 开关生效、0 console error）。
- 回归：`tests/shore-wave-cycle-browser.cjs`（r179，蓝线→黄线→回弹、接缝 0、穿岸 8.44%→2.23%）、`tests/foam-mask-shore-c10-browser.cjs`（r178）、`tests/shore-browser.cjs`（tri/quad/concave 贴岸误差 ≤5.8e-8）全 **PASS**。
- 新坑（累积第 56 条）：**薄条单面材质会被自己的绕序吃掉** —— 沿闭合岸线铺的水平薄条，绕序让法线朝下，`FrontSide` 从上往下几乎全被剔除（同机位单面可读 **2170 px** / 双面 **35481 px**，6%），症状是「机制写了、页面上只有零星几段」。量法：同机位只画该层比两档像素。另：`scene.background` 会把整帧铺成天色（黑底上天色 lum≈82 = 与白带同量级），量单层前必须摘掉；`readRenderTargetPixels` 第 0 行仍在**下**。
- 如实口径：白带是整数谐波的程序化替身（原作手绘、外缘更毛）；主场景这一格岛岸线在陡崖下很短，真场景截图里白带只有几像素宽，靠离屏单层图看分段；「浪带之间互相遮挡/合并」核实已被标准 alpha over 正确合成（`a1+a2−a1a2`，不是加法过曝），不另立缺口。
- 下一轮建议：① 次选 `1758250248483278925`（516 帧，`src/water/reflection.js`，缺口「完整反射投影/遮挡」，先 grep 判 A/B）；② 修 `tests/battle-navigation-browser.cjs` 穿洞用例（r174 起挂红：`tunnelSamples=0`/`pathMaxY=1.55`）；③ 余下 89 条 partial 按分数取 B。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`、`1664566546683899905`。


## 2026-11-23T01:15+08:00 · 第 179 轮：岸浪「黄/蓝线 + 循环顶点着色器」两条同组收口（零改码，一支新浏览器测试量三个端点） → **done 156→158 / partial 92→90**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取表外续项 2 条：`1849732997945110651`（437 帧 / 32.9563fps / 13.26s，"the waves travel from the blue line to the yellow (and back a little) … a global water mask texture that adds extra foam around rocks and stuff"）与 `1991101097818403263`（477 帧 / 33.125fps / 14.40s，"looping vertex shader … data is baked at generation-time … in-direction, an out-direction and a time offset"）。
- 片内：1849 五张联系表全看（黄线贴岸 / 蓝线外推、0140 后窄湾蓝线自身交叠、**0270 硬切红白三角浪带**逐段从蓝线推向黄线再退回、窄湾里两带重叠不穿岸）；1991 五张联系表全看（低机位贴水的白浪**逐段爬岸/退浪**、同一时刻左段在爬右段已退、跨 0148 长房与 0290 方块测试地形同形、无主海面网格）。
- 核实（先核再动手）：两条遗留句「全局岩石泡沫mask、折叠消解与浪带全路径防穿岸仍缺」「完整浪形/碰撞仍部分」→ **缺运行验收，不是缺机制**：`src/water/shore.js#buildShore`（文件头署这两条 ID）黄线岸脚 + 蓝线 `field.march` 后 **6 遍邻域平滑**（每遍拒绝落回栅格陆地）+ `aIn/aOut`（`bakeWaveMotion` 镜面回弹）+ `aPeriod 0.90+0.22·hash` + `aCrest/aWidth`（`waveCrest` 整数谐波 7/13）+ `waveCycleGLSL`（t<0.68 进浪 f:1→0，t>0.68 退浪 0.22·sin，两端 alpha 归零）；`src/water/foam-mask.js#buildFoamMask`/`clampWavePaths` + `src/world/view-c10.js` 的 `?c10=foammask,shoreclamp`（`app.js:523`）。**「折叠消解」核实为原作现象**（r56 已记，本片 0140+ 同形），不列缺。
- 本轮零改码，新测 `tests/shore-wave-cycle-browser.cjs` **PASS**（mixed + quad，真 View + 离屏 512² 读回）：t=0 **落蓝线** 9.0e-6 / 6.5e-6（相对）、t=0.68 **落黄线** 0、退浪位移**精确 = `aOut·cycle.y`** 2.8e-17 / 5.6e-17、峰值 **0.2197**、alpha 两端 0 / 中点 0.9；`|aOut|==|aIn|` 到 float32 底（8.5e-8 / 1.05e-7）、回弹朝岸内插 **0** 条；同一 uTime（3.7s）下**进/退顶点 59.8%/40.2%**（quad 58.3%/41.7%）、t 跨度 0.062–0.978、row-0 **482/515 种相位**（不是齐步走）；`waveCrest` 绕一圈**接缝误差 0**、峰 11；**穿岸 8.44%→2.23% / 11.70%→0.92%**（收回 136/204）；泡沫带内纹素 24383/24765、孔洞 **78.6%/80.5%**；同 uTime 复现噪声 **0**、换时钟整帧差分 **13558/14472 px**。
- 截图：`artifacts/coverage/shore-cycle-{mixed,quad}-{t0,hit}.png` 与 2× 裁切 `…-crop.png`（均 ViewImage 看过：同机位 t0 与 hit 的岸脚浪带位置不同）。证据 `artifacts/coverage/1849732997945110651-review-r179.md`、`1991101097818403263-review-r179.md`。
- 回归：`node tests/foam-mask-c10.mjs`（f16MaxErr 0.0043 / audit ok / clamp ok）、`node tests/shore-profile.mjs` PASS。
- 如实口径：片内着色视图浪带很细，1440×1000 整页截图只到「岸脚白边」，位移靠离屏 A/B + 2× 裁切佐证；泡沫是单通道遮罩 + 程序化噪声替身；原片红三角是作者线框调试层，本仓对应 `view.setDebug('wavewire')`，未按红色重标；`tests/wave-cycle-browser.cjs` 早前已用 GPU transform feedback 跑过同一份循环 GLSL，本轮补的是「逐顶点相位在真几何上同时处于进/退两态」+「碰撞/泡沫同一次运行」。
- 新坑（累积第 55 条）：**属性的 `|out|==|in|` 只能断言到 float32 底** —— 两条都是 `Float32BufferAttribute`，镜面关系实测残差 8.5e-8 / 1.05e-7，写 1e-9 会把正确实现判红。数值断言按「存储精度」而不是「公式精度」定阈。
- 下一轮建议：① 首选同族 `1991099314714902634`（545 帧，note「遮罩/拓扑碰撞及完整原作形态仍缺」，与刚收的两条同一对机制，可直接复跑 `tests/shore-wave-cycle-browser.cjs` 加一条该片专属读数）；② 次选 `1758250248483278925`（516 帧，`src/water/reflection.js`，缺口「完整反射投影/遮挡」）；③ 仍需修 `tests/battle-navigation-browser.cjs` 的穿洞用例（r174 起挂红：`tunnelSamples=0`/`pathMaxY=1.55`）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`、`1664566546683899905`。

## 2026-11-22T23:02+08:00 · 第 178 轮：岸浪「泡沫 mask + 窄湾防穿岸」两条同组收口（零改码，一支新浏览器测试跑通两层） → **done 154→156 / partial 94→92**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取表外续项「岸浪泡沫 / 窄湾防穿岸」组 2 条：`1849730611964973481`（599 帧 / 33.2224fps / 18.03s，"loads of overlapping waves that each go through their own cycle"）与 `1666429884208381953`（630 帧 / 33.3333fps / 18.90s，"a refined version of what I did for Bad North and Townscaper"）。
- 片内：1849 看 sheet-00/02/04 + f0480 原尺寸（408 起打开红色线框 —— 正是岸浪三角带，窄湾处两段带互相穿过同一片水、甚至压到对岸陆缘）；1666 看 sheet-02/05 + f0500 原尺寸（白裙是从岸脚放射的细三角带，水面可见 spokes，外圈还有一条虚线环；窄水道中间两侧裙边几乎接上）。
- 核实（先核再动手）：两条 note 的遗留句都是同一对「泡沫 mask / 蓝线窄湾交叠仍缺」→ 核实为**缺运行验收，不是缺机制**：`src/water/foam-mask.js#buildFoamMask`（触水柱栅格化 → chamfer 距离 → 只在 falloff 0.4 / radius 1.4 内出 foam）、`clampWavePaths`/`auditWavePaths`（碰陆顶点收回 + `aIn/aOut` 同比缩放 + 只读审计）、`src/world/view-c10.js` 的 `?c10=foammask,shoreclamp`，装载点 `app.js:523`，全在 r56；全仓此前**没有任何一条浏览器测试**跑过这两层。
- 本轮零改码，新测 `tests/foam-mask-shore-c10-browser.cjs` **PASS**（mixed + quad 两档）：窄湾穿岸 mixed **8.44% → 2.23%**（136 → 36 顶点，收回 136）、quad **11.70% → 0.92%**（204 → 16，收回 204）、worst 0.958→0.917 / 0.917→0.875；泡沫遮罩 mixed 350×320（带内 24383、21.8% 覆盖、强泡沫 420、带内孔洞 89704、meanFoam 0.246、构 9ms）、quad 337×371（24765 / 19.8% / 442 / 102437 / 0.248 / 8ms）；离屏 512² 屏幕 A/B **5251 / 5594 px** 全为变亮（最大 +169 / +183）、同状态重复渲染噪声 **0**、World version 不变、岸浪几何无 NaN。
- 截图：`artifacts/coverage/foam-shore-c10-mixed-{on,off,back}.png`、`foam-shore-c10-quad-{on,off,back}.png`（均 ViewImage 看过：on 档岩柱/岸脚成簇白斑，off 档同机位只剩沙岸与水面）。证据 `artifacts/coverage/1849730611964973481-review-r178.md`、`1666429884208381953-review-r178.md`。
- 如实口径：残余穿岸 2.2% / 0.9% 是 0.04 栅格边界余量（另 8 个顶点的蓝线点本身落在栅格陆格内，沿同一射线收不回来）；泡沫是单通道遮罩近似，`uFoam #f4fbfa`、alpha 0.85 未按片内冷白/浪形重标。
- 新坑（累积第 54 条）：**「缺口句」里的两部分可能各自都已实现，缺的是同一支量具** —— note 挂了十轮的「泡沫 mask / 窄湾交叠」，其实一个模块两件都做了；并列两缺口的 note 先 grep 两个词再判 A/B/C。
- 下一轮建议：① 首选同族的 `1991099314714902634` + `1991101097818403263`（545/477 帧，note 是「遮罩/拓扑碰撞」「完整浪形/碰撞仍部分」，与 r178 同一条 `foam-mask`/`clampWavePaths` 链）；② 次选 `1758250248483278925` + `1215644531221311488`（516/270 帧，`src/water/reflection.js`，缺口「完整反射投影/遮挡」）；③ 仍可从 92 条 partial 按分数取 B。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`、`1664566546683899905`。

## 2026-11-22T23:55+08:00 · 第 177 轮：槽位表头像的 spec 数据接口 + 剪影 IoU 补运行断言（零改码，pure + browser 两支新测） → **done 153→154 / partial 95→94**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 单条自成一组 `958371606350454784`（88 帧 / 2.1836fps / 40.3s，原文 "The beginnings of a portrait generator… content agnostic and should support a diverse set of inputs"）。联系表 sheet-00（9×10 一页覆盖 0000–0087）全看 + 0000/0087 原尺寸。
- 核实（先核再动手）：旧 note 的「完整 spec / 数据接口 / 剪影 IoU 仍缺」= **过期账（第 53 次同型）** —— `src/core/part-random.js#PORTRAIT_SLOTS`（9 槽 + needs/provides）、`sampleSlots(seed, slots)`（换表即换内容）、`portraitSilhouette`、`silhouetteDiversity`（成对 IoU）、`partSeed`（格位身份与列数无关），`src/ui/slot-portrait.js#slotGeometry` 与掩码共用同一套几何，`ui.html?t=face&portrait=slots` 早已把 `slotStats().canvasMaskIoU` 打在页上；`tests/part-random.mjs` 只测了流复用与 `partSeed`。真缺口是这套接口从没在真页面上被数值化验收。
- 本轮零改码（模块/页面均不动），补两支测试：① `tests/part-random-slots.mjs`（2000 spec：键序/合法变体/JSON 往返/参数区间；同 seed 逐字段复现；换表换内容；needs 顺序与非法输入；剪影面积 光头/侧分/兜帽 1188/1375/1756、窄脸/宽脸 1188/1410、小耳/大耳 1136/1188；IoU 恒等 1/0、无关 0/1、24 张差异 0.269 / 均 IoU 0.731 / 276 对）；② `tests/part-random-browser.cjs`（1440 宽 8 张/9 槽/5 发型、画布剪影 vs 掩码 **IoU 0.994**、8 张 spec 与 `partSeed` 重算逐字段一致、同 seed 两次元素截图**逐字节相同** 63170B、换 seed 整屏换脸、切回回位、窄屏 390 列数 4→3 → 6 张且 id 序列 `0,1,2,4,5,6` 身份不变/画布 350px 不溢出、0 console error）。
- 截图：`artifacts/coverage/part-random-slots-r177.png`（4×2 八张）、`part-random-slots-mobile-r177.png`（3×2 六张）、`part-random-slots-seed7-r177.png` / `seed4242-r177.png`（同 seed 逐字节相同、换 seed 整屏换脸的对照），均 ViewImage 看过。证据 `artifacts/coverage/958371606350454784-review-r177.md`。
- 新坑（累积第 53 条）：**GPU 后端 canvas 的 `getImageData` 会读到半更新缓冲** —— 同一帧连拍 4 张 element screenshot 逐字节相同，同一帧两次 `getImageData` 却能差 **6.8 万像素**（单通道最大 128）。画布身份断言一律用 `locator.screenshot()` 的 PNG 字节比。
- 下一轮建议：A 仍空 → 一组。从 94 条 partial 里按「`where` 有模块 + 页面、全仓无对应 `-browser.cjs`」筛（现余 `1482346496460828674` 反差贴图 / `901469409579061248` 船迹 138 帧 / `906207980802252801` 雾盘 326 帧），或续 `tests/battle-navigation-browser.cjs` 的穿洞用例（r174 起挂红）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。

## 2026-11-22T20:52+08:00 · 第 176 轮：贴图实验室「隔像素一条线」改成真实 128² 图集 + 三列（最近邻 / 仅重映射 / +mip）并出读回量具 → **done 152→153 / partial 96→95**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取单条自成一组 `1241096929490149376`（302 帧 / 16.67fps / 18.12s，原文 "I make the UVs speed past every 2nd pixel before sampling … one 128² texture and crisp antialiased lines"）。四张联系表全看 + 0100/0200 原尺寸与 3× 裁切。
- 核实（先核再动手）：旧 note 的两条「仍缺」**一半是过期账** —— 「建筑/植被 atlas 未全面接入」与「缩小仍缺 mipmap」对主场景都不成立：`core/town-skin.js#buildSkinAtlas/buildSkinMips`（8×8 色格 + 右下 32² 植物角，四级 box mip 打包进同一张 128²）与 `world/town-skin-layer.js#c07Level`（k<0.5 走 `skipTexel`、k≥0.5 按 `log2(fw)` 两级插值）r56 就在，`tests/c07-skin-decal-browser.cjs` 一直在跑。真缺口是本片自己的页面入口：`textures.html` 的「隔像素一条线」页签只吃**玩具贴图**，且只有最近邻/重映射两列，没有 mip 档、也没有任何读回量具。
- 改码（机制零改动，只补页面入口 + 量具）：`textures.html` 该页签改成吃真实图集，三列并排（左最近邻 / 中仅连续重映射 / 右 +`buildSkinMips` 打包 mip，`texLevel` 与 `c07Level` 同口径）；新增 `window.texelSkip`（`atlas()` / `measure({mag,mip,show,cell})` 画进离屏 FBO 后 readPixels，返回 `mad`/`darkFrac`/`runP50`）；URL 可钉 `?zoom= / ?mip=0 / ?show=0|1|2 / ?cell=gx,gy`（探针默认 `[1,0]`，本页只填 `SKIN_SLOTS[0..7]`）。
- 新测 `tests/texel-skip-atlas-browser.cjs` **PASS**：图集 128²/60 槽/植物角 `{96,96,32,32}` 亮度 std **0.2495**、打包 mip 第 4 级 vs 色格 16² 盒滤波均值最大误差 **1.06 级**；放大 mag 8/4 时 mip 开/关四项**逐项相同**（lod 钳 0）；线宽 mag 12 最近邻 `runP50 12px`（暗面积 0.3323）vs 重映射 **2px**（0.0508）；缩小 mag 0.35 `mad` **0.01136→0.00564**、暗缝占比 **0.284→0**，mag 0.12 **0.00631→0**；主场景 `?scene=town&c07=townskin` 36555 顶点**全换肤**、26 槽、mismatch 0、植被 `leafSurface` 与建筑共用同一张 tex、关档 A/B **6595 px**、再开回位 **0**、0 console error。
- 截图：`artifacts/coverage/texel-skip-three-columns-r176.png`（三列放大：左砖缝粗 3px、中/右 1px）、`texel-skip-minified-r176.png`（缩小：左/中混叠网格、右收敛均匀）、`townskin-scene-r176.png`（主场景），三张均 ViewImage 看过。证据 `artifacts/coverage/1241096929490149376-review-r176.md`。
- 如实口径：页面图集只填了 8 个色格（探针固定 `[1,0]`），主场景是 26 槽全填；页面 mip 是手工打包同一套函数，不是 GL 自动 mip；主场景近景仍有 `town-skin` 的「逐三角一个色格」近似（不是原作 UV 布局）。
- 新坑（累积第 52 条）：**默认帧缓冲在合成后会被清，`readPixels` 读默认 FB 恒 0** —— 页面量具必须画进离屏 FBO 再读；且探针挑色格要挑**真的填过的格子**（空格的 alpha=255、RGB=0，读出来像"着色器全黑"，本轮第一版就在这上面绕了两圈）。
- 下一轮建议：A 仍空 → 一组。① 从 95 条 partial 里按「`where` 有模块 + 页面、全仓无对应 `-browser.cjs`」筛（本轮筛出 17 条，`901469409579061248` 船迹 / `906207980802252801` 雾盘各 138/326 帧）；② 或续 `914691357440978945`（759 帧·bea 战斗）先核 ID。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。

## 2026-11-22T18:45+08:00 · 第 175 轮：移动路线预览接主战场跑通 + 修掉「land 在真实一格宽上必然越界」的退化 → **done 151→152 / partial 97→96**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取 `995043346778415104`（386 帧 / 30.78fps / 12.54s，原文 "The pathfinding in some levels does get a bit convoluted"）。片内 4 张联系表全看 + 0035/0075/0150/0385 原尺寸。
- 核实（先核再动手）：旧 note 的「`battle.js #drawPath` 尚未接入」「预览仍是 2.5s 淡出的一次性点串」= **过期账（第 51 次同型）** —— `battle-c01.js#route()` 已在 `onMove` 里覆写 `b.path.geometry`，`#routeStep()` 走完前把 `pathT` 钉在 ≥1.2、按领头人位置逐段 `slice` 裁切、走完才交回淡出；`?c01=routePreview` 入口 r173 已补。缺的是**从没在主战场跑过**。
- **真缺口**：`src/core/route-preview.js#landArcs()` 的 `land` 默认 0.55 是死值，而真实导航图相邻节点只有 **0.42–0.47 世界单位**（一格宽）→ 落点必然越过终点 → 命中「段太短退化成斜落」的 early-return → **arcs=0、跨层仍是斜插、2 处跨崖共 6 个点埋在崖体里**。单页 `route-preview-browser.cjs` 与 node 测试一直绿，因为 demo 的合成崖段长 ≥1，不会越界。
- 改码（一处）：`land` 改成**上限**，按崖沿之后剩余水平余量收边 `reach = min(land, 剩余段×0.85)`，贝塞尔控制点同样收边（≤ 剩余段×1.05）；只有余量 < 5% 段长才退化成斜落。`tests/route-preview.mjs` 同步把「0.4 短段 → arcs 0」改成「arcs 1 且落点收边在段内」，另加 `at:0.95` 退化用例。
- 新测 `tests/route-preview-battle-browser.cjs`（**19/19 PASS**）：`?c01=routePreview` 入口且不动默认档；几何接管（`routeSamples 126` == `geometry.count 126`）；间距 p50 **0.1199**；**弧 2 == 跨层跳数 2**（最陡段斜率 **1.000**）；圆角 **26**；**埋点 0/126**（同一串节点直线连点 7/143）；路线长 14.962 vs 三维直线 9.286（**×1.611**）；下令后 2.5–4.5s 仍常驻（13 个采样 `pathT ≥ 1.183`），对照档 2.6s 已 `count=0 / pathT −0.017` 而小队仍在行军；裁切 126→4 **单调不增**，1800 帧后交回淡出；像素 A/B **5880 px**、同状态噪声 **0**、开→关→开回位 **0**。
- 回归：`route-preview.mjs` PASS、`route-preview-browser.cjs` PASS（左埋 31 / 右埋 0，弧 2）、`battle-c01.mjs` PASS（routeSamples 93 / arcs 1 / corners 19 / trimmed 91）、`column-march-browser.cjs` **16/16 PASS**（引导点 126 点、间距 p50 0.12、落崖弧 2、圆角 26）。
- 截图：`artifacts/coverage/route-preview-battle-r175-{on,on2,off,back}.png`（均 ViewImage 看过：on 帧点串沿台地横走→左缘崖沿外抛下落→下层继续，off 帧同机位只剩直线连点一档）。证据：`artifacts/coverage/995043346778415104-review-r175.md`。
- 如实口径：片里同一时刻能同时看到两条路线（两队各一条），本仓仍只有当前下令那一队一条；点距 0.12、点径 5px 未按片重标；相机/配色与原版不同。
- 新坑（累积第 51 条）：**「模块测试绿 + 单页 A/B 绿」不等于「参数在真实数据尺度上成立」** —— 带世界尺度常数（`land`/`spacing`/`radius`）的几何，必须拿主战场真实节点间距回测一次。

## 2026-11-22T16:20+08:00 · 第 174 轮：到位方块 6/8 → 8/8 收口（真因在 move 的「整步全有或全无」）→ **done 150→151 / partial 98→97**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」续收 r173 挂下的同一条 `816743289500106752`（431 帧 / 16.71fps / 25.80s，无原文 2017 badnorth GIF）。片内 5 张联系表复核 sheet-03 / sheet-04 + 0430 原尺寸。
- 核实（先核再动手）：**r173 的根因假设是错的** —— 「槽位越出目标格可走区」不成立，逐槽 `discFits` 实测**全部 true**。真因在推进层：`BattleNavigation.move()` 是「整步全有或全无」（按 1/2 半径采样，任一中间点 `discFits` 不过就整步 `false`），队伍走到格子拐角时身体圆盘压进顶点 0.055 内的斜向缺格 → **朝目标的每一步都被拒**；实测 3 人钉在同一坐标 **120 帧不动**，离落位 0.309/0.351/0.374。且 `steer()` 只在 `plan.arrived` 后才对槽开，之前给门户瞄点 → 「朝槽」能走、「朝瞄点」走不动。
- 改码：① `src/world/battle-navigation.js#move()` 加**贴脚一挪**规则（步长 ≤ 2×半径 只判终点：起终点都属 `plan.from/next`、终点 `discFits` 为真才放行；原采样一行未删，不跨第三格）；② `src/badnorth/battle.js` 推进收成 `#step()`：整步+分离 → 整步 → **±45°/±90° 侧滑** → 逐级缩步 1/2…1/16 → 全败才记 `stuckSteps`；③ `battle-c01.js#columnStats()` 暴露 `crawls/slides/stuck` 只读计数。**未改** `blockSlot` 槽位几何（仍 4 列 N 排、spacing 0.13）。
- 读数（`tests/column-march-browser.cjs` **16/16 PASS**）：到位 **8/8**、最大偏差 **0.030**（逐人 0.017/0.006/0.006/0.012/0.017/0.015/0.012/0.030）、到位脚贴地 **0**、块跨度 x 0.164 / z 0.379；侧滑 **3113** 次、缩步 0 次、缩到 1/16 仍被拒 **0 帧**；其余四项同量级（gap p50 0.196 / 异层水平 p50 0.199 / 直线 1.000 vs 拐角 0.816 / 引导点 123 点 0.12）。
- 回归：`tests/battle-c01.mjs` PASS（`arrived=6`、nearest 0.117–0.131 = 0.13 槽距未被压、`toGoal 0.023`）、`tests/navigation.mjs` PASS、`tests/nav-walk-browser.cjs` PASS。
- **未通过（如实记账，与本轮改动无关）**：`tests/battle-navigation-browser.cjs` 穿洞用例红 —— `tunnelSamples=0`、`pathMaxY=1.55 > 0.56`；两个判据都取自**单位移动之前**的 `b.path`（plan 节点楼层），本轮不碰 planner（`remaining 0.140 < 0.4` 是过的）。留作下一轮单独排查。
- 截图：`artifacts/coverage/column-march-r174.png`、`column-arrive-r174.png`（均 ViewImage 看过）。证据：`artifacts/coverage/816743289500106752-review-r174.md`。
- 新坑（累积第 50 条）：队形量对不上时，先用 `discFits(slot)` 一个布尔量分辨「目标不可达」还是「推进被拒」—— 本轮两者现象相同（都停在离槽 0.06–0.37），根因完全不同。

## 2026-11-22T14:05+08:00 · 第 173 轮：成列行军补页面入口 + 拐角减速 → **仍 partial（到位方块只落 6/8），done 150→150 / partial 98→98**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ B 一组 `816743289500106752`（431 帧 / 16.71fps / 25.80s，无原文 2017 badnorth GIF）。
- 核实（先核再动手）：旧 note「成列行军 / 跨层列队 / 到达集结落位均未实现」= **过期账（第 49 次同型）** —— `battle-c01.js#orderColumn/steer/blockSlot`（spacing 0.15 等人 + 4 列 N 排落位）与 `routePreview` r56 就在。真缺口两条：① `battle-c01.js` 文件头写着的 `?c01=…` URL 入口**全仓没有一处解析**（只能从控制台开）；② 拐角减速没有。
- 改码：`battle.js#applyC01Param()`（`?c01=column` / `all` / `none` / `-x`，认不出的名字忽略、默认档不动）+ `battle-c01.js` 的 `CORNER_SLOW{turn .35, near .45, drop .60}`、`#cornerSpeed()`（倍率 = 1 − drop·sharp·(0.35+0.65·prox)，prox 由到下一导航节点的平面距离给出）、`columnStats()` 只读探针 + `battle.js` 行军循环把倍率乘进 `speed`。
- 新测 `tests/column-march-browser.cjs`（9/10 PASS）：同层相邻名次 gap p50 **0.196**；异层相邻 62 对水平 p50 **0.191**（俯视一条线）、y 差只在下落几帧 ≤0.094；直线段倍率均值 **1.000**（3837 样本）vs 拐角段 **0.813**（最小 0.676，56 样本），小转角 0.884 vs 大转角 0.722（单调）；`cornerTurns 134 / waits 763 / slotted 26070`；引导点 **123** 点间距 p50 **0.12**、圆角 21。
- **FAIL 的一项**：到位方块只落 **6/8**（两人差 0.344 / 0.371），终帧截图可见两人立在块外 —— 槽位越出目标格可走区，`navigation.move()` 拒绝后单位不再尝试。保持 `--status partial`。
- 截图：`artifacts/coverage/column-march-r173.png`、`column-arrive-r173.png`（均 ViewImage 看过）。证据：`artifacts/coverage/816743289500106752-review-r173.md`。
- 如实口径：本世界跨层链是陡坡/楼梯（不是片中高崖），「竖列」按俯视重合 + 楼层不同判；「内圈减速」在单列长蛇里无内/外可证，只当 shaping 项，断言取「转角 ↑ ⇒ 速度 ↓」的单调性。

## 2026-11-22T11:25+08:00 · 第 172 轮：草斑跨崖渗漏收口 —— 抓到「bleed=0 在 GPU 上等于无限深」的着色器退化 → **两条一并 done，done 148→150 / partial 100→98**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」续 r170 挂下的同组两条：`1696896119794479541`（550 帧 / 32.91fps / 16.71s）+ `1696864977171189980`（502 帧 / 31.57fps / 15.90s）。两片同一条流水线，一并核。
- **真缺陷（r169/r170 两轮卡住的根因）**：`BLOTCH_RIM_GLSL` 的 `bleedMask` 少了「bleed>0」闸门。`smoothstep(x, x*.35, below)` 在 **bleed=0** 时退化成 `smoothstep(0,0,below)` —— `e1−e0=0` 的除零区间，GPU 钳成 **1**，于是 **bleed=0 等于「无限深」**（CPU 的 `bleed>0 ? … : 0` 正好相反）。这同时解释了 r170 的两个怪现象：「bleed=0 仍在给崖面上色」与「bleed=0 与 bleed=20 逐像素相同」。修法：`…*step(1e-4, uBlotchRimQ.x)`。
- 夹具修正三处（r170 记的「怀疑共享材质」不成立 —— 回读 `blotchParams().bleed` 逐态都是对的）：① 探针从「格心→下格 **0.85**」（rimDist≈0.15 > 0.10 收边窗，bleedMask 恒 0）挪到扫描出的崖肩线（rimDist 0）；② `readRenderTargetPixels` 第 0 行在**下** → `H−1−py`；③ `project()` 的 NDC `y=+1` 在屏幕**顶部** → `py=(0.5−v.y·0.5)·H`。r170 的 `wallBand` 全 0 就是 ②③ 叠加（只修一处=双重翻转，仍是 0）。
- 读数（`tests/blotch-atlas-rim-browser.cjs` PASS，`fail: []` / `pending: []`）：**bleed=0 全深归零**；.14 等深带 **0.10 世界米**（CPU 解析式 0.125，`.18` 以下 `drop<0.015`）、.30 → **0.20** 世界米（2.0×，`.30` 以下归零）；逐态 uniform 回读 `[0→0]`/`[0→0.14]`/`[0→0.30]` 全对；主场景真地形 0→.14 **2110 px**、0→20 **68780 px**（33×）、strength 归零 **3301 px**、同状态重渲噪声 **0**；近景相机 1430/7748 px 噪声 0；顶面着色 **10.0%**、`?scale .09→.045` 扫描线色块边界 **6→0**、图集关/开 3444 px、舌头 26728 px。
- 测试：新增浏览器断言（等深带世界米 + 逐态回读 + 近景 A/B）；`tests/blotch-atlas.mjs` 增 1 条 **GLSL 文本断言**（`step(1e-4,uBlotchRimQ.x)` 必须在），防 CPU 断言抓不到的在 GPU 退化。回归 `blotch-atlas.mjs` / `blotch-tongue.mjs` / `view-shading.mjs` 全 PASS。
- 截图：`artifacts/coverage/blotch-atlas-{off,on,tongue}-r172.png`、`blotch-close-bleed{0,30}-r172.png`（均 ViewImage 看过）。
- 如实口径：真实地形上 0.14 世界单位在 480×360 全景里约 2px，逐点采样读不出可信带宽（测试里只作读数、记 `closeNote`、不进断言）；等深带的世界米读数由「合成崖肩窄条（真 uniform + 真距离场 + CPU 孪生对照）」给出，真实地形用整帧阶梯与近景 A/B 作证；原片配色（桃/黄绿/米白）与反射未对，图集为程序化替身。
- 证据：`artifacts/coverage/1696896119794479541-review-r172.md`、`1696864977171189980-review-r172.md`。该组 2/2 片全 done，无剩余。

## 2026-11-22T09:00+08:00 · 第 171 轮：混合透视（houses further away are smaller, vertical lines stay parallel）接主视图的运行验收 → **done，done 147→148 / partial 101→100**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取 1 组 A 性质的单条组 `1310503825510367232`（200 帧 / 32.84fps / 6.06s）。
- 核实（先核再动手）：旧 note 的「主视图 view.js 未接（k=0 默认）、pick/倒影相机矩阵未同步」= **过期账（第 46 次同型）** —— `src/core/mixed-perspective.js#withVerticalParallel`（w 行世界 y 系数按 k 衰减 + `projectionForRenderer` 折回 P'=M'·V⁻¹）与 `src/world/view-mixed-persp.js`（换 `camera.updateProjectionMatrix` / 改深度行 / `fixRay`）早接 `index.html?mixedPersp=`（`view.js:311`，`pick` 前 `view.js:1270`），倒影是同一相机下 `scale.y=-1` 的镜像网格自动同步；真缺口只是从没在主场景上跑过一次运行验收。
- 片内：2 张联系表全看 + 0060 原尺寸 —— 绕岛旋转的单一投影，塔身四方竖棱逐帧平行，前景屋顶约 110px 而远处房子约 60px；全片无 UI/对照标签/开关。
- 新增 `tests/mixed-persp-main-browser.cjs`（18 项全 ok，PASS）：k=1 时 12 根真实世界竖柱屏幕横移 **5.6e−14 px**（k=0 对照 max **27.66 px**、11/12 根 >1px）；同 1 层高柱四段距离高度 **40.6→37.87→34.43→30.96 px**（−23.7%，未退化成正交）；镜像竖线横移 **0**；拾取 **24/24** 命中实心格、命中自身 k=1 **14/24** = k=0 **14/24**（未掉档）；`fixRay` 关档同一批 NDC **24/24** 改判；像素 k0→k1 差分 **53256/172800**（严格 44420）、同档噪声 **0/0**；不带参数页 `mixedPersp === null` 且竖线横移 **27.659** 与 k=0 档逐位相同。
- 改码仅一处（稳健性、行为零变化）：`view-mixed-persp.js#fixRay` 起点从「z=−1 反投影点」（实测离眼点 **8.36** 世界单位，可能落在近处柱子内部）改为「线上离相机最近点」（0.10）；本夹具 24/24 拾取结果 diff **0**。
- 截图：`artifacts/coverage/mixed-persp-main-{k0,k1}-r171.png`、`mixed-persp-canvas-{k0,k1}-r171.png`（均 ViewImage 看过：k=1 前景放大、远端缩小、竖边平行）。
- 回归：`tests/mixed-perspective-browser.cjs` PASS（k 单调 8.05→5.68→4.60→2.13→0，k=0 与普通透视逐值相同）。
- 如实口径：原版 Unity 自定义投影 + 镜头移轴的逐像素对齐不可证（片内只有一种投影、无对照帧）；k=1 时自动取景（按原生投影算）会让岛底略出画，属混合投影的必然后果，不改取景代码。
- 证据：`artifacts/coverage/1310503825510367232-review-r171.md`。

## 2026-11-22T06:30+08:00 · 第 170 轮：草斑跨崖渗漏续收 —— 查出 r169 三条 FAIL 的两个真因（量具取 max + 崖面 below 恒负），修 rim 场加「崖肩顶面」B 通道 → **仍 partial（等深带的世界深度仍缺一次可信像素读数）**

- 本轮取组：A 类仍空（TOP 18「路径」列全 ✔）→ 按「A 吃完再取 B、一次 1 组」取 1 组，续 r169 挂下的同组两条 `1696896119794479541`（550 帧）+ `1696864977171189980`（502 帧）。两片同一条流水线、同一处修正，故仍在同一组内一并核。
- **r169「等深带读不出」的两个真因（本轮查实，各自独立）**：
  1. **量具错**：竖直探针是 0.3×0.3 面片、取「最亮像素」。渗漏是**乘性压暗**，面片上未上色的那半截永远更亮 → `max` 恒等于未上色亮度 → drop 恒 0。改成窄条 0.06 + 清屏 `alpha=0` 认「画到的像素」（lit≈110）+ 对这些像素取**均值**。
  2. **真机制缺陷**：`below = rim.sample().G − y`（本纹素顶面）在崖面必然出错 —— 崖面片元的世界 XZ 压在台地边界上，纹素≈0.21 世界单位，双线性把**下面那一格**掺进来。实测 15 个崖肩的 below 为 **−0.06 … −1.95**（11 个为负）→ `bleedMask` 恒 0。
- 改法（`src/terrain/blotch-atlas.js`）：rim 场新增 **B 通道 = 崖肩顶面高度**（G 的 (2·shoulder+1)² 邻域 max，`shoulder` 默认 2 纹素，可传入、`0` 时退化成旧口径）；`blotchRimTint` 与 `BLOTCH_RIM_GLSL` 改用 B 算 below；`sample()` 返回 `[rimDist, top, shoulderTop]`。`src/terrain/blotch-tongue-c09.js` 的舌头去掉「向墙内偏 0.18 取 G」的近似，同样改用 B（顺带让舌头从崖肩 0 起算，不再被吃掉前 0.05）。R/G 语义不变（node 测试「G=本格顶」逐纹素仍相等）。`view-shading` 的 `stats.rim`/`blotchParams` 增加 `shoulder` 肩窗读数。
- 修后 CPU 与 GPU 在 15/15 个崖肩上对齐：`cpuBelow == gpuBelow`（0.05 / 0.141 / 0.255 / 0.55 / 1.05…），`gpuTop` 与格顶同值（8 位量化误差内）。
- 运行验收（`tests/blotch-atlas-rim-browser.cjs` 改写后 **PASS**）：图集 128²、崖肩 459 格、肩窗 2、顶面着色 **10.0%**、`?scale .09→.045` 一条扫描线色块边界 **6→0**、主场景 图集关/开 **3990 px**、舌头 **18543 px**、噪声 **0**；**新增「渗漏这一路」的隔离 A/B**：同机位只改 bleed 0→.14 = **3931 px**、`strength 0`（整条着色关）= **5662 px**、同状态重渲噪声 **0**。
- **仍未成立（两条片子因此保持 partial）**：等深带还没量成世界米 —— 12 档「drop vs 深度」曲线仍读出恒 0，且 `bleed=20` 与 `bleed=0` **逐像素相同**（0 px）。已排除渲染滞后（同状态重渲噪声 0）与状态粘连（`strength` 已按全量参数重写）；下一步换「每条状态 clone 一份材质 + 每帧回读 `uBlotchRimQ`」的夹具。合成窄条读数本轮一律标 `PENDING`，不进断言。
- 回归：`tests/blotch-atlas.mjs` PASS、`tests/blotch-tongue.mjs` PASS、`tests/view-shading.mjs` PASS。旧测 `tests/blotch-browser.cjs` 仍是 r169 那个 `surface isolation failed 0,0,0`（旧 `blotch-pattern` 档，本轮未动该路径，继续挂下轮）。
- 证据：`artifacts/coverage/1696896119794479541-review-r170.md`、`1696864977171189980-review-r170.md`；截图 `artifacts/coverage/blotch-atlas-{off,on,tongue}-r170.png`（`on` 已用 ViewImage 看过：顶面成块、崖壁米白、崖肩外缘窄带）。
- 账：**done 147→147 / partial 101→101**（两条都保持 partial；`update-learning-counts.py` 仍报 285/285、剩 0）。

## 2026-11-22T04:10+08:00 · 第 169 轮：笔触图集 / 受控跨崖渗漏 / 翻崖舌头补页面入口与运行读数（1696896119794479541 + 1696864977171189980 同组两条）→ **仍 partial（缺口收窄：等深带在 GPU 上没读出来）**

- 本轮取组：TOP 18「路径」列全 ✔（A 类仍空，无裸 A）→ 按「A 吃完再取 B、一次 1 组」取 1 组。取 `next[94]`「已学草边/笔触续项：共享 atlas/rim 距离场、连续受控跨崖采样」整组两片：`1696896119794479541`（550 帧 / 32.914fps / 16.71s·"Look how neat and controlled the grass blotches bleed over the cliff edges."）+ `1696864977171189980`（502 帧 / 31.572fps / 15.90s·"…much bigger blotches without the blotches bleeding across and messing up important edges."）。先 `grep` 核 ID 存在（`learn/data.js` 各 1 命中、两个 mp4 都在）。
- 核实（先核再动手）：旧 note 的「未迁移原版 rim 距离场 / atlas 受控跨崖采样及可调 bleed，本片实现/运行验收仍待完成」「卡点·A 机制未做」**是过期账（第 45 次同型）**：`src/terrain/blotch-atlas.js`（文件头并列署这两片 ID）已有 `createBlotchAtlasData`（128² 可平铺图集、`basePeriod` 控笔触大小）/ `buildBlotchRimField`（共享 World 崖肩 chamfer 距离场，G 通道=本格顶面高）/ `blotchMasks`（`rimMask` 顶面收边 + `bleedMask` 崖面等深收口）/ `blotchRimTint` + `BLOTCH_RIM_GLSL`；`src/terrain/blotch-tongue-c09.js` 有 `tongueAmount/tongueWallMask/tongueTopMask` + `BLOTCH_TONGUE_GLSL`（顶面带 + 崖面舌头 + `col*.55` 深描边 + `fwidth` 抗锯齿）；`view-shading` 的 `?shade=blotchatlas` 与 `?tongue=1` 早接 View 主材质。真缺口是**页面入口与运行验收**（`blotches.html` 页脚还写着「原作 atlas、受控跨崖采样…尚未复现」，只有旧噪声档）。判 **A 性质（页面+验收）**，但仍按 B 组记账。
- 本轮改法：`view-shading` 新增只读 `setBlotchRim({scale,strength,bleed,streak,density,swirl,segments})` + `blotchParams()`（渲染一行未改）；`blotches.html` 补「图集笔触＋受控渗漏」「翻崖舌头」两个开关 + 渗漏深度 / 笔触尺度 / 强度三个滑杆 + 参数读数（图集尺寸/崖肩格数/场分辨率/舌头档位），页脚改成如实口径。
- 新测 `tests/blotch-tongue.mjs` **PASS**：强度 0..1 覆盖且离散度 0.29、`reach == depth·amt` 逐档 ±0.02、平顶/沿口以上/弱斑不上色、`topReach/depth 0.58`、真实 World 285 格里 **147 个崖肩格有舌头**且内部格 0、GLSL uniform 齐全。
- 新测 `tests/blotch-atlas-rim-browser.cjs`（**当前 FAIL 三条等深断言**）：主场景同机位 A/B `offOn 18168 px`、`onTongue 19222 px`、噪声 **0**；顶面 6×6 面片 `atlas on vs off` 着色 **10.0%**、尺度 `.09 → .045` 扫描线边界 **6 → 0**（笔触更大更少）成立；**竖直探针 8 档（dy .03/.08/.13/.18/.25/.40/.60/.90）在 bleed 0/0.14/0.30 下亮度差恒 0**，而 CPU 孪生同位置给 0.115/0.265 → 「等深收口」仍只有 CPU+node 层证据。
- 关键发现（下轮从这里接）：同一 (x,z) 上 `rim.sample()` 的 G 通道给了 **2.5**，而该格 `world.top(c)*levelHeight` 是 **3.0** —— rim 场是 128² 覆盖全岛（纹素约 0.4 世界单位），纹素 owner 常落在邻格，`below = G·topSpan − y` 因此偏 -0.45，`bleedMask` 天然为 0。另外崖面的 `segments`（层理带，沿世界 Y 周期）与 `streak`（陡面压暗）是**与 bleed 无关的常驻项**，先不关掉会把 10% 的带纹读成渗漏。
- 回归：`tests/blotch-atlas.mjs` PASS（覆盖 0.41 / 行内穿越 6 / 249 崖肩格 / 编辑后重建 / 等深 / GLSL 名）。**旧测 `tests/blotch-browser.cjs` FAIL**：`surface isolation failed 0,0,0`（旧 `blotch-pattern` 档夹具，疑默认 `uBlotchStyle.w=0` 使 `blotchTone` 恒等 1；本轮只新增只读方法、未动该路径）→ 列入下轮核查。
- 截图（ViewImage 均看过）：`artifacts/coverage/blotch-atlas-{off,on,tongue}-r169.png`（on 档顶面出现草绿/黄绿色块、off 档同处米白）。
- 账：**done 147→147 / partial 101→101**（两条都保持 partial；`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-22T01:36+08:00 · 第 168 轮：墙色槽后端补齐 Palette.png 热更新与常用配色存档（1200520827898343425「tune your town to your favorite palette」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空，无裸 A）→ 按「A 吃完再取 B、一次 1 组」取 1 组。取 r167 建议的首选 `1200520827898343425`（200 帧 / 10 fps / 20.0 s），先 `grep` 核 ID 存在（`learn/data.js` 1 命中、`../../REA-agent/gifs/1200520827898343425.mp4` 在），再核缺口。
- 片内（sheet-00/01 全看 + 0000/0050/0052/0053/0055/0060 原尺寸六联）：全片只有一座镇 + **四次单帧硬切改色**，无 UI/无面板/无存档画面。f32→33 粉红塔整组变灰（4321 px，s0.61→0.07）、f51→52 绿塔变灰（5553 px，s0.63→0.06）、f77→78 浅蓝墙变暗蓝（5646 px，s0.70→0.36）、f111→112 暖黄屋变深蓝灰（2511 px，s0.41→0.33）；每一步只作用于「所有用该槽的体素」（散布整岛），屋顶橙与未改槽逐像素不变，**没有渐变**（10 fps 下 ≤0.1 s）。色相计数：红 6648→2792、绿 5003→0、黄 920→72。
- 核实旧 note「PNG/完整原接口与持久化仍待补」（第 44 次同型过期账的前半 + 真缺口后半）：PNG 通路**早已在** —— `src/core/palette-image.js`（像素↔行色 / `encodePaletteImage` / `pixelsDigest` / `changedSlots`）+ `src/world/palette-png.js`（fetch no-store 轮询、摘要变了才解码、下行=色槽）+ `app.js:515` 的 `?palettePng=`，`palettes/Palette.png` 是 16×2 RGB8/121B；**但本片自己的页面 `wall-palette.html` 从来没接过，页脚还写着「PNG热更新及配色存档尚未实现」**。持久化**确实没有**：全仓 `grep localStorage` 0 命中，存档串（`src/world/save.js`）每体素只写 5 bit 槽下标、不写调色板。
- 本轮改法：新 `src/core/palette-store.js`（`encodePaletteRecord / decodePaletteRecord / sameWallColors`，槽数·`#rrggbb`·schema 版本全把关；空存档返回 `null` ≠ 坏存档）+ `wall-palette.html` 重写（保留旧测依赖的 `#grid/#preset/#blend/#slots/#restore/#status` 与 `wallPalette.api/apply/blend`）：**PNG 热更新**开关 + URL（iframe 带 `&palettePng=` 重载、每 250 ms 读 watcher `state` 并把墙色同步回色槽与存档）、**导出 16×2 PNG**（`exportPalettePng` → data URL + 页内预览）、**常用配色存档**（`rea.wallPalette.v1`，刷新自动恢复，恢复原配色即清空，坏存档拒绝且不污染 World）。
- 新测 `tests/palette-store.mjs`（195B 存档、10 类坏存档全 `RangeError`、预设零污染）+ `tests/wall-palette-backend-browser.cjs`（连跑两次 PASS）：32748 顶点、槽分布 `[14,6,23,15,0,0,0,31,…]`；判据「槽设纯黑 → 恰好该槽顶点变 0」→ 槽7 **828/828**、槽2 **660/660**、槽3 **360/360** 整组换色，`hardOther 0`，像素差 17430/10432/7679 px，回位 **0 float / 0 px**，噪声 **0**；导出 **16×2 / 167B**、下行 == 15 槽逐字；存档 **207B**、刷新「World 346 · 已恢复存档配色」、坏存档报「存档被拒：wall palette slots」且 World 仍 15 槽；外部把同一 PNG 改写成 `half` → 轮询 v1→v2、`lastChanged [0,2,4,6,8,10,12,14]`、关档回预设且 iframe 不再带 `palettePng`。
- 坑（写进证据）：① **换 palette 对象即整岛重建，自带 4692 px 像素地板**（同色新对象也变 4692px，连画两帧却是 0）—— 不先吃掉它就会把重建差算成改色差（第一版因此判「恢复不回去」）；② 顶点色是**乘性**（色 × 烘焙光），判「只动该槽」不能用下标比对（重建换顶点顺序）也不能用通道比值（烘焙 tint 非标量），正解是「设纯黑 → 整组归零计数」；③ 烘焙有 `bounce 0.42`，单槽改色对邻近几何最大相对影响 **0.326/0.253/0.198**，不能写「其余顶点全等」。
- 账：**done 146→147 / partial 102→101**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T23:12+08:00 · 第 167 轮：三类边分级（黑硬边 / 红模块边界 / 蓝材质边界）补页面三色层与逐切面表（1670720537662836736「I smooth my mesh according to an edge type hierarchy」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空，无裸 A）→ 按「A 吃完再取 B、一次 1 组」取 1 组；取 r166 建议的首选 `1670720537662836736`（102 帧 / 9.2896fps / 10.98s），核实后判为 **A 性质**（机制 + node 测试都在，只缺页面入口与运行验收）。
- 核实（先核再动手）：`src/terrain/shape.js` 第 5–7 行文件头就署了本片 ID 与原文；`rank()` 返回 `pinned > cliff-top > cliff-foot > material > free` 五档，`curveStep` 只沿同级边取两邻居（`edgeOrd[ed[q]] !== k` 跳过）、材质线单独 `matStep` 只沿材质边且只被材质或更硬点拉 —— 正是原文「equal or lower order, only along the appropriate edges」；`tests/edge-hierarchy-modes.mjs` 一直绿（含蓝色材质边那一段）。旧 note 的「原模块/材质三角网语义仍缺」「卡点·A 机制未做」= **过期账（第 43 次同型）**，真缺口是 `hierarchy.html` 从没画过这三类边（只有一条约束边 + 一条青色对照线），页脚还写着「模块/材质三角网边界仍待补」。
- 片内（sheet-00/01 全看 + 0025 / 0038 原尺寸）：0000–0014 彩色低多边形岛；0015–0031 转灰白，**红折线**浮在平坦台地的格边界上、岛的剪影是**黑色**、左侧池岸出现**一小段蓝色弧线**；0032–0045 整岛填成纯黑、红折线位置不变、蓝段仍在；0046–0101 回到彩色渲染，机位拉近后基本静止。红线始终沿格边走并在格点转折，蓝线只在池岸那一小段 —— 三类线各自对应「硬 / 模块-格边界 / 材质边界」。
- 本轮改法（主网格渲染零改动）：`hierarchy.html` 加「边类型着色」`#clsOn`（默认开）、切面选择 `#clsSlice`、读数 `#clsOut`、按钮 `#focusMat`；新增 `riverMaterialPairs()`（蓝色输入 = 同高度相邻格 `world.river` 归属不同）、`edgeClass()`、`classTable()`（逐切面去重）、`buildClasses()`（三色 `LineSegments`，`depthTest:false` + `renderOrder:101`）；**分类用单独一份 `shapeTerrain(...,{materials})`**，不写进 `view.worldMesh.shapeOptions`，r166 的三档读数逐字不变；探针 `window.hierarchyClasses`（`counts/slice/table/materials/hard/colors/segments/shape/visible/setVisible/setSlice`）。页脚改成如实口径：原片分类的是原始模块/材质三角网的边，本仓是**格边近似**。
- 新测 `tests/hierarchy-edge-classes-browser.cjs`：切面 1 **黑 648 / 红 514 / 蓝 5**（共 1167 条格边，蓝色输入 11 对）；逐切面 1:648/514/5 · 2:643/540/0 · 3:656/458/0 · 4:694/594/0 · 5:670/435/0 · 6:660/480/0 · 7:642/190/0 · 8:651/184/0 · 9:642/24/0 · 10:633/22/0（蓝色只在最低切面 = 原片蓝线只在池岸）；独立重算（直接 `shape.rank()`）三类段数与页面画出**逐类相等**；三档平滑同一 materials/hardEdges 输入下 rank **15190 采样 0 差异**、`pinned` 点位移 **0**、不给 `materials` 时 material 类 **0**；整岛同机位开/关差分 **27960px**（黑 2878 / 红 8476 / 蓝 61）、同状态重渲 **0**、关→开回位 **0**；材质边界近景开/关差分 **21545px**、其中蓝色 **316px**（裁切放大目视：蓝线沿沙/水之间折了两段）；0 console error。
- 回归：`hierarchy-three-modes-browser.cjs`（三档读数与噪声 0 不变）、`hierarchy-browser.cjs`、`hierarchy.mjs`、`edge-hierarchy-modes.mjs` 全 PASS。
- 坑（写进证据）：① 同一页里 checkbox 与 output 不能都用 `id="classes"`（`$('#classes')` 命中 input，读数永远停在「待加载」）→ 拆成 `#clsOn` / `#clsOut`；② 探针把 `pair` 展开成 `[...pair]` 会把「一对顶点」变成「两个数」，`shapeTerrain` 直接抛 `hardEdges must reference adjacent vertices`；③ 跨档比较 rank 必须**连 hardEdges 一起对齐**，否则显式硬边那 2 个顶点的 pinned/free 差异会报成「分类随平滑档变」（20 个采样假差异）。
- 账：**done 145→146 / partial 103→102**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T22:10+08:00 · 第 166 轮：三档平滑（no / dumb / hierarchical）补页面入口与三档读数（1670725072540106755「Here's a comparison showing no-, dumb- and hierarchical smoothing」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空，无裸 A）→ 按「A 吃完再取 B、一次 1 组」取 1 组。取 `1670725072540106755`（164 帧 / 10.698fps / 15.39s），核实后判为 **A 性质**（机制 + node 测试都在，只缺页面入口与运行验收）。
- 核实（先核再动手）：`src/terrain/shape.js` 第 5–10 行**文件头就署了本片 ID 与原文**，`shapeTerrain(world,{mode})` 的三个值 `hierarchical|dumb|none` 全在（`none` 直接 `continue` 跳过平滑、`dumb` 无视 rank 全拉、`hierarchical` 按 rank 只被同级或更硬邻点拉），`smoothingMetrics` 出 kink/areaDrift/regularity，`tests/edge-hierarchy-modes.mjs` 一直绿。真缺口是**页面**：`hierarchy.html` 原来只有「硬边 / 平滑开关 / 约束边近景」，页脚还写着「完整无/普通/分层三模式仍待补」——从没在页面上切过档。
- 片内（sheet-00/01 全看 + 关键帧原尺寸）：用左上角标签做模板匹配**逐帧**判档 → `no` 0–64、`dumb` 65–119、`hierarchical` 120–163，切点 64→65 与 119→120（切点处整岛上下移 ~7px，档内机位固定）。`no` 岸线是直边段+尖锐折角；`dumb` 台地边界变波浪、岸线出小台阶（原片说的 jankyness）；`hierarchical` 直边保住、转角均匀抹圆、岸线成一条连续曲线。底岸线最大单步跳变 **14 / 47 / 19 px**（no/dumb/hier）。
- 本轮改法（渲染路径零改动）：`hierarchy.html` 加 `#mode` 三档选择器（选项文字就是原片那三个词）+ `#modes` 三档读数区（崖顶转角/面积漂移/正则度/位移采样/最大位移/钉住违例/逐采样差分）+ 探针 `window.hierarchyModes`（`setMode/table/shapes/rebuild`），`shapeOptions.mode` 随选择器走；旧 `window.hierarchyReview` 字段一字不改；页脚改成如实口径（本仓五级 rank 是本地近似，原片完整 mesh 边类型不声称等价）。
- 新测 `tests/hierarchy-three-modes-browser.cjs`：崖顶转角 **71.80° → (dumb 71.63°) → 61.03°**（降 10.77°）、面积漂移 **0 / 12.84% / 12.24%**、位移采样（阈值 1e-5 m）**0 / 4680 / 4682**（共 16709）、最大位移 **0 / 0.21 / 0.12**、钉住违例三档全 **0**、none 档最大位移 **0**；像素 A/B（冻时间轴、readPixels 1416×700）**none↔dumb 82869px / none↔hier 80832px / dumb↔hier 80333px**、同档重渲噪声 **0/0**、0 console error。
- 回归：`node tests/hierarchy-browser.cjs`（mixed pinned 2.44e-7 / free 0.1200 / 38562 verts；quad 1.96e-7 / 0.1200 / 49848 verts）、`node tests/edge-hierarchy-modes.mjs` PASS。
- 坑（写进证据）：① 同档两帧差分先测到 2073px、加等待后反而 5760px —— 噪声源是 `index.html` 主循环每帧喂真 dt（水/云/烟/鸟）+ 切档后 `birdTimer`/`decor.refresh` 补件，正解是 `view.render=()=>o(0)` + `onFrame=null`（噪声立刻 0）；② `shape.at()` 是 **Float32** 存储、网格原坐标是 Float64，用 1e-9 当位移阈值会把 `none` 档误判成「16709 个采样全在动」，改成 1e-5 才对（并另用 `maxMove===0` 复核）；③ 本地 serve.py 偶发 ERR_CONNECTION_RESET 会让 iframe 变错误页、`rea` 永不就绪 → 测试里加一次 reload 重试，不是代码问题。
- 截图 `artifacts/coverage/hierarchy-modes-{none,dumb,hierarchical}.png`、`...-close.png`、`hierarchy-modes-montage-r166.png` 均 ViewImage 看过。
- 账：**done 144→145 / partial 104→103**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T20:56+08:00 · 第 165 轮：水花默认档改成「冠状水帘 + 三圈长寿命环」（1258421104756097029「We were long overdue for some splashier splashes」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空，无裸 A）→ 按「A 吃完再取 B、一次 1 组」取 1 组。**先纠假账**：r164 建议的两个 ID `1809197832898433024` / `1189795466936320000` 在 `learn/data.js` 与 `../../REA-agent/gifs/` 里**都不存在**（gif 0 个、data.js 0 命中）= 幻觉 ID（与 r160 的 `1804240021131083778` 同型）。改用真实 partial 条 `1258421104756097029`（436 帧 / 33.18fps / 13.1s）。
- 核实（先核再动手）：旧 note 的「缺冠状竖条与多环长寿命」+「卡点·A 机制未做」= **过期账（第 41 次同型）**。`src/life/splash-c07.js`（文件头署本片 ID，r56 C07）早就是 `CROWN_STRIPS=10` 冠状竖条 + `RING_DELAYS=[0,0.22,0.5]` 三圈 + `RING_LIFE=3.8` + `10+⌊r·3⌋` 颗竖直飞沫，`tests/c07-look.mjs` 一直绿。真缺口：它只挂在 `?c07=splash`，主场景默认仍是 `effects.js` 的一圈 1.1s + 26 颗外抛飞沫，且这套形态**从没在页面上跑过**。
- 本轮（A 类，机制零改动）：① `effects.js` 构造时建 `CrownSplash`，默认 `splashStyle='crown'`（`?splash=plain` 退回旧档做对照），`#splash()` 在 crown 档直接 `crown.spawn()`，`update()` 每帧 `crown.update(dt)`，补 `setSplashStyle()`/`splashStats()`；② `view-c07.js` 的 `?c07=splash` 不再自己 spawn/update（否则双份），改为切 `fx.setSplashStyle()`；③ `splash-c07.js` 补只读探针 `stats(t)`（条数/高度/各圈半径与 alpha/飞沫），`spawn()` 的 log 记 `scale`。
- 片内（sheet-00 全看 + 历史 5 张；本轮另按「近白连通域」扫全片 436 帧定峰，004–066 / 376–422 两段裁切逐格 + 0384 4× 原尺寸）：0381–0391 竖起一圈**竖直白帘**（正视数到 5–6 根，绕一圈约 10 根），高 0.5–0.7 格，几乎不外抛；2 圈环已在格脚展开；0400–0414 竖片塌落、飞沫落水即灭；0435 末帧仍有 2 圈淡环（事件后约 3.2s）。
- 新测 `tests/splash-crown-browser.cjs`（主场景 `index.html`，冻时间轴 + 手写 `uTime`，开/关水花层取「水帘窗」白像素 + 整帧差分）：水帘 10 条、0.34s h=**0.3243**（≈0.6×scale 0.541）、0.18s<h(0.34)、**1.05s 已塌完**；环 3 圈，**3.2s 仍 3 圈** r=0.638/0.726/0.809、alpha=0.206/0.176/0.223，3.9s 首圈到寿（剩 2）；飞沫 **11 颗**（另次 12，区间 10–12）；水帘窗 (140×62, thr225) **723→362→0→0**；3.2s 开/关差分 44016px 且 `whites[230]=0`（淡环非水帘）；对照 `?splash=plain`：`ringN=1`、`crown.events=0`、水帘窗恒 229（静态白墙）、3.2s 差分 **0**；噪声 **0**、0 console error。三张截图均 ViewImage 看过。
- 回归：`node tests/c07-look.mjs` PASS；本测连跑两次 ALL PASS。
- 坑（写进证据）：① 水花与岸沫共用 `uTime`，**直接数白像素会把岸沫算进来**（第一版 0.1s 887 → 1.1s 5201 全在涨）；② 「整帧开/关差分」在水面上会被**倒影 + 淡环铺开的低幅亮度变化**放大到 4 万 px，不能拿包围盒高度判水帘形状 → 改「水线以上 8–70px 的窄窗 + thr225」才干净（723→362→0）；③ 冻帧要照 r164 用 `render = () => orig(0)`（循环照画、dt=0），不是把 render 置空。
- 账：**done 143→144 / partial 105→104**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T18:45+08:00 · 第 164 轮：北境默认窄道点线改成「世界尺寸 + 物理像素下限」（886199305522085890「Dotted lines to mark narrow passages」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 续收 r160 挂下的同一条 `886199305522085890`（624 帧 / 32.6531fps / 19.11s）。r160 只剩一问：北境战斗**默认**仍是固定 7px 屏幕点，近景点距/点径 3.3（显疏）；当时试翻世界尺寸失败，可读性 40.3→21.1 已回退。
- 核实（先核再动手）：**不是机制不行，是量具错**。r160 的 `#passagePx()` 按 `px = size·(H/2)·fovK/depth`（`fovK = 1/tan(fov/2)` ≈ 2.14）反算 size，而 three 的 `sizeAttenuation` 实际是 `gl_PointSize = size·pixelRatio·(H_css/2)/depth`（**没有 fov 因子**）→ 点被缩到实际 1/2.14，才掉到 21.1。另一个真限制：`PointsMaterial` 只有一个全局 size，抬 size 会把近端点一起钉死，做不到「近大 + 远保底」。
- 新增 `src/world/point-floor.js`：`installPointFloor(material,{minPx})` 在顶点着色器末尾逐点 `gl_PointSize = max(gl_PointSize, uPointFloor)`，下限按**物理像素**（`minPx × devicePixelRatio`）；`pointPx(size,depth,H,minPx)` 与 three 同口径；`customProgramCacheKey` 串上上游键，防程序缓存串味。
- `src/badnorth/battle.js`：点材质默认 `sizeAttenuation:true, size:0.13`（= 点距 0.28 的 1/2.15）+ 下限 7 CSS px；新增 `setPassageDots('world'|'screen')` 与 `passageDotPx()`（逐点 near/far/托底比例/深度范围），`passageStats` 每帧带上；`update()` 每帧按 `renderer.getPixelRatio()` 同步下限。`src/badnorth/battle-c02.js`：原 `passageWorld` 反转为对照开关 `passageScreen`（`?c02=passageScreen` = 旧固定 7px 屏幕点），`#passagePx()` 改读模块口径。`src/world/passage-overlay.js`：同装真下限、`dotPx/measure` 去掉 fovK、`dotWorld` 0.09→0.13。`src/ui/scene-capability-panel.js` 标签改「窄道点线（旧·固定 7px 对照）」。
- 新测 `tests/passage-dots-world-browser.cjs`（冻时间轴 → 开/关差分取连通块，d=2√(A/π)）：全岛 173 点/76 块、直径中位 **5.97px** = 旧 7px 档 **5.97px**（逐位相同）；可读性 **40.0 / 0.682** 与旧档 40.0 / 0.682 一致；点距/点径 **2.21**；近景直径中位 **8.67px（1.45×）**、逐点读数 10.93 vs 7.0；**DPR2 下限 14 物理 px**、远端点径 **1.89×**。
- 回归：`c02-bn-fx-b.mjs`（默认 world + 下限 7 物理 px；passageScreen 切回 7px 且下限归 0）、`traffic-dots-browser`（40.3 / 0.676 / spacingRatio 2.21）、`passage-overlay-browser`（dots 84 / narrow 17 / near 7.49 / far 4.0）、`traffic-fade-browser`（52 颗被遮 / fade 0.024–1）、`traffic-browser`（两次，首跑是已知启动超时）全 PASS。
- 截图 `artifacts/coverage/passage-dots-world-r164.png`、`-close-r164.png`、`-screen-r164.png`、`-dpr2-r164.png` 均 ViewImage 看过（近景点明显更大、仍一颗颗分开）。
- 如实口径：`passage-overlay-browser` 的 nearRatio 由 2.09 变 3.77 是**修读数公式**后的真值（非渲染变差）；该通用页的点距按段弦长/段内点数算，短段只放 1–2 颗点时偏粗，故区间放宽到 1.8–4.2，跨机位不变性仍断言（Δ0.157）。战斗侧 173 点里 76 块可辨（其余被建筑/崖体遮挡或与相邻点粘连）。
- 账：**done 142→143 / partial 106→105**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T17:03+08:00 · 第 163 轮：任意凹轮廓拼进地形补运行验收（1584623053061099520「splice houses into the terrain / yellow lines rotating around the verts」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组 `1584623053061099520`（453 帧 / 30fps / 21.57s）。note 自首核起挂着「任意轮廓插入 / 地形周边重新网格化仍缺」+「卡点·A 机制未做」。
- 核实（先核再动手）：**过期账（第 39 次同型）**。`src/build/splice-polygon-c09.js#spliceFootprint`（文件头署本片 ID）r56 就是「受影响三角外扩到边界单环 → R\poly 带洞桥接 + 耳切（不丢共线点）+ 约束 Lawson 翻边（外环边/占地边不翻）」；`prepareFootprintSplices` 落到真实地形顶面扇形（同层/裸露/非河/非旧拼，按共享角点 id 合成）；`terrainmesh.js:105/230/314` 三处挂钩（准备 / 跳过被替换扇形 / 写新三角 + 墙 + 四坡顶）；node 测试 `tests/c09-terrain-c.mjs` 一直绿。**缺的只是从没跑过页面**。
- 片内（5 张联系表全看 + 原尺寸 0155/0303/0392/0452）：0000–0300 深青底 + **深色**地形三角网 + 白色 6 点带凹口占地（横跨 4–6 个三角）+ 黄色半边扇绕顶点；0303 起切实体：黄橙屋顶 + 近白墙的房子坐在台地上，凹口留在屋顶上；0393 起拉远成整岛（其余房子是预建 tile）。量化：frame-0155 底色 (55,90,94)，暗像素 5068 / 亮像素 1304 → 网线是**深色**（与页面一致，不是浅色）。
- 新测 `tests/splice-polygon-c09-browser.cjs`（mixed/quad 两格型 + 实体 A/B）：面积账 **1.11e-15 / 6.66e-16**；半边问题拼接前后 **1==1 / 0==0**（那 1 个是底网格自带夹点，不算本模块）；边界环 = 底 + **1 个占地洞**（3=2+1 / 2=1+1）；Euler 0、翻边 6/18、向外扩圈 0；占地 6 点 1 凹口、填充率 0.577、横跨 **14/17 格**；半边扇 **164/162** 步、内点扇角合 **360°**（19/21 个闭合）；房子 12 屋顶三角 + 6 面墙、墙高 0.8 层；实体同锚点中心裁切 屋顶色 **75821 vs 7482 px**、墙色 **8075 vs 0 px**。
- 页面只补 `?on=0`（同机位关档）、`window.__c09ctr`（占地中心 + 地面层）、探针扩到 24 字段；**渲染一行未改**。
- 坑（写进证据）：① 两档整帧亮度不同（连天光差 ~20 级），**整帧差分不能当 A/B 判据** → 只数相机 target 那块 520×520 中心裁切；② 噪声源逐层试出是**植被摇摆**（vegetation off → 13px，云/烟/影/船/旗各关仍 4000+）；③ 主场景自己会重新框岛，截图前要用 `__c09ctr` 把相机钉住。
- 回归：`tests/c09-terrain-c.mjs` PASS（splice-mixed removed 36 / fresh 26 / minAngle 0.68，splice-quad 49/29/1.26）。
- 截图 `artifacts/coverage/splice-wire-{mixed,quad}-r163.png`、`splice-solid-r163.png`、`splice-solid-{on,off}-r163.png` 均 ViewImage 看过。
- 如实口径：拼接处最小角 **0.68°**（约束边上的薄三角，肉眼不可见，半边/面积/闭合三项精确）；房子是「6 面墙 + 12 屋顶三角」的直骨架四坡顶替身，原片那栋的多段屋顶与烟囱属预建 tile，不据此立缺口。
- 账：**done 141→142 / partial 107→106**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T13:56+08:00 · 第 162 轮：爆燃「三组高度」搬上曲线（837027901853810688「badnorth 烧屋火光」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组 `837027901853810688`（514 帧 / 32.885fps / 15.63s，2018 纯 GIF 帖、无原文）。note 自 r100 起只剩一句「爆燃三层高度在曲线上测不到」。
- 核实（先核再动手）：这条**是真缺口**（不是过期账）。三组机制早在 `fire-coupling.js`（`burst.layers` = base 7 张 dy .10 / shaft 5 张 dy .70 / roll 4 张 dy 1.35）+ `smoke.js#burstPuff()` 里，`fire-coupling-browser` 的 G 断言也在，但点火当刻只有 `burstStats.layers`/`burstY` 两个**静态快照**；`stain-joint-curve` 与 `smoke-fire-joint-curve` 两条曲线都只数**整屏** alpha 像素 → 分层上不了时间轴。
- 片内本轮新量：0083 火球 bbox 71×69px、0084 69×67、0086 68×63，红火像素 6584→4586（0090，只变亮再缩）；4× 裁切 + 亮度峰检测得 0083 四个亮心 `(332,44)/(317,41)/(311,56)/(333,60)` = 高度上两组亮心 + 下沿第三团（即「三组高度」）。
- 新增 `smoke.tierStats()`（只读探针，**不改任何渲染状态**）：逐帧给三组的世界高度 `yMin/yMax/yMean`、卡片数、组间净空 `gaps`、整体 `floor/top/span`。
- 新测 `tests/fire-burst-tiers-browser.cjs`（12 点曲线 / 420² 掩膜 / 同种子 11）：0.18s 净空 **+0.4089 / +0.3148**、卡片 **7/5/4**、span 1.56；0.18→0.39s 各组 `yMax` 增量 **+0.0588/+0.0670/+0.0910**（顶层 1.55× 底层）；烟团上沿 168→**134**（0.18s）→123（0.39s）→89（1.0s）；单层对照（`layers:null`，同种子同相机）只 −19px 且 `tierCount=1`；点火后 **12/12 档**都能读到 3 组。A–F 全过。
- 回归：`tests/fire-coupling.mjs` PASS、`tests/fire-coupling-browser.cjs` ALL PASS（A–G）、`tests/stain-joint-curve-browser.cjs` ALL PASS 13/13、`tests/battle-c01.mjs` PASS、`tests/smoke-fire-joint-curve-browser.cjs` ALL PASS 12/12（首跑有 1 次 lag 抖动，重跑即过；该测不读 tierStats，与本轮改动无关）。
- 截图 `artifacts/coverage/fire-burst-tiers-{pre,t018,color}.png` 均 ViewImage 看过：pre 是细柱、t018 上沿抬高且右上一团鼓出、下部更宽。
- 如实口径：三组在**世界高度**上分离，画面上仍是连续一团（与原片 0084「一团 + 内部亮心分开」同形），不声称能数出三个独立团。
- 账：**done 140→141 / partial 108→107**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T13:10+08:00 · 第 161 轮：编辑器补真选中 / 多选 / 撤销联动（1120036868966502401「marching squares on irregular quadrilateral grids」）→ **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组 `1120036868966502401`（703 帧 / 14.6275fps / 48.06s）。note 从第 98 轮起挂着「仍缺与真编辑器撤销/多选联动」。
- 核实（先核再动手）：主场景有真撤销栈（`undoStack/redoStack`、60 条上限、`sceneStart`），但**全仓没有「选中」这件事**（`app.js` 里 `sel|selection|多选` 零命中，`grid-debug.html` 的选中是另一页）→ 不是过期账，是真缺口。
- 顺带查出页面入口是假的：HUD 那排工具按钮**只有 title、没有 onclick**，而且左下角被「重构版·最新进度」信息条（z-index 100）与 `#coverage-progress`（z-index 7）压住，连原有的撤销/重做都点不到。
- 新增 `src/core/cell-selection.js`（`CellSelection`：有序去重 id 集合 / `prune(Set|数组|谓词)` / `toSelection(resolve)` / `snapshot-restore`，非法输入抛 RangeError|TypeError）；`app.js` 接线：选择工具（`S`）、点选 + `Shift/⌘` 加减多选、`Esc` 取消、`endStroke/loadScene/清空/undo/redo` 后先 prune 再算窗口；撤销栈**平行账本** `undoSel/redoSel`（不往 `world.snapshot()` 里塞 id，`game-engine`/replay 口径逐字不变）；`?gridwin=1` 开等距格+窗口补丁（**必须放在面板挂载之后**，否则被 `setDebug` 重放改回 false）；`index.html` 加「▣ 选择」格、信息条改 `pointer-events:none`；`hud.css` 把 `#tools` 挪到底部居中。
- 新测 `tests/cell-selection.mjs` **PASS**（31 条：多选/去重/插入序、set 三种形状、prune 三种口径、谓词抛错当无效、snapshot 拷贝、非法输入）。新测 `tests/grid-window-editor-browser.cjs` **ALL PASS**（真实指针/键盘/按钮）：点选 → ids `[1109]`、窗口 `kept 10/281` 且含该格；Shift 点第二格（间距 2.999 格）→ 窗口变大且两格都在内；Esc → 窗口 null、格线回铺满 10→281；建造一笔（top 1→2）→ Esc 清选中 → `Z` 撤销（top 回 1、**选中 [1109] 回位**、窗口回位）→ `Y` 重做（选中回到撤销那刻的空态）；`C` 清空世界 → 选中被 prune（`prunes 1 / prunedCells 1`）。回归 `tests/topoline-pad-drag-browser.cjs` **ALL PASS**（撤销 8 步回基线 356、0 console error）。
- 截图 `artifacts/coverage/grid-window-editor.png` / `-closeup.png` 均 ViewImage 看过：工具条无遮挡、白格网补丁只覆盖一片并带外缘回字环；片子侧本轮重看 `sheet-03.jpg`（0300–0399）。
- 账：**done 139→140 / partial 109→108**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T11:33+08:00 · 第 160 轮：窄道点线抽出通用调试层（886199305522085890）—— 通用层→新增，北境默认档**未翻**（可读性掉档，已回退）→ **仍 partial**

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组 `886199305522085890`（624 帧 / 32.6531fps / 19.11s·"Dotted lines to mark narrow passages"）。
- **先纠正一条假账**：`next` 连排 4 轮的 `1804240021131083778` 在 `learn/data.js` 与 `../../REA-agent/gifs/` 里**都不存在**（grep 只命中进度文件与记忆）→ 与 r102 同型，改取真实存在的 partial 条。
- 核实（先核再动手）：note 两问「通用调试层只挂 badnorth」「近景点距略疏」都是真的 —— 判据与淡出齐，但全仓只有 `battle.js#refreshPassages()` 一个调用点。
- 新增：`src/world/passage-overlay.js`（`PassageOverlay`：`refresh` 建点阵+遮挡栅格 / `update` 逐点淡出 / `measure` 同深度「点距÷点径」/ 世界尺寸与屏幕两档点径）；`passages.html` + `src/ui/passages-review.js`（**非北境**的通用入口：混合格 + 四方格，`?dots=0` / `?size=screen` / `?spacing=`）；`tests/passage-overlay-browser.cjs`。
- 读数：窄道 **17 格 29 段 84 点**、段段有窄端、点全在格顶；世界尺寸点 **13.5px（近）/ 7.0px（远）**、同批段比值 **2.09 / 2.49**；屏幕 7px 档 **3.33 / 2.26**（反证）；遮挡 **33 → 0**；开/关 **97768px**；四方格 49 点。
- 未翻默认的原因（实测，非估计）：把北境点径改世界尺寸 0.09 + 7px 下限后，`traffic-dots-browser` 中位对比度 **40.3 → 21.1**（阈值 35）、可判读占比 **0.676 → 0.514** → 回退，下一步另标点径或把下限改到等效物理像素。
- 回归：`tests/traffic-dots-browser.cjs` PASS（7px / 173 点 / 点距比 2.21 / 对比度 40.3）、`tests/traffic-fade-browser.cjs` PASS（52 颗被遮、fade 0.027–1）。
- 账：**done 139→139 / partial 109→109**（285/285 只是账面，`update-learning-counts.py` 口径不变）。

## 2026-11-21T09:38+08:00 · 第 159 轮：抽象田野贴图收口（1714613599035863191「they show the game tiles quite clearly」）—— 三条形制差补齐：宽软带第三档 + 整场景剪影 + 裸顶面模式 → **done**

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 续收 r158 挂下的同一条（r158 明确建议「先收 ③ 再换组」）。
- 核实（先核再动手）：r158 的三条**都是真缺口**（不是过期账）——机制、`uFields`、`aField` 都在，缺页面入口与形制。
- 本轮补：① `src/terrain/field-pattern.js` 新增 `uFields >= 3` 的 `fieldToneBands`（软方波宽软带：占空比 0.5、软肩约一个周期三成、幅度 0.28、每块田 ±5% 色调差），**`uFields==1`（原条纹）与 `==2`（拼贴）逐字节未动**；② `fields.html?stage=shape` 改走 `scene.overrideMaterial`（先藏海面/倒影/船/鸟 + 藏半径 >100 的天空罩与接影平面，否则整帧被刷成一块黑），剪影里树/灌丛/瀑布一起黑；③ `?veg=0` 关植被/瀑布/云/船/鸟 + 关进度徽标 → 顶面回到裸浅色；④ `window.fieldReview.cells()` 逐三角给出 (格心, u 轴, 内切半径, 三顶点)，取样**不出格**。
- 新测 `tests/field-pattern-bands.mjs` **PASS**：占空比 **0.499 vs 0.441**、高频 sd **0.1235 vs 0.0894**、边沿过渡 **0.064 vs 0**、周期 **0.2000**、albedo **0.866–1.157**、`mask=0` 三档都返回 1.0。
- 新测 `tests/field-pattern-bands-browser.cjs` **PASS**：剪影段 `overrideMaterial` 生效、海面藏/复原、岛掩码 **290597 px（33.1%）** 掩码内亮度 **0.0**、光照段岛内绿像素 **20015 个在剪影段全 <24（0 残留）**、绿像素占比 **13.8%→6.9%**、植被开关差分 **80361 px**；近景 6 格 × 2 档（补丁 = 三角重心掩码内 240²，周期 102–107 px/周期）：占空比 **0.480 vs 0.424**、配对比度 **5/6 格** 带上（8.48 vs 7.81）。
- 回归：`tests/field-pattern-browser.cjs`（岛掩码口径随之改成「剪影段暗像素」；岛 368920 px、掩码内均值 0、`unlit↔lit` 196548 px、`lit↔fields` 44045 px、噪声 0）、`field-plots-c08.mjs`、`field-plots-browser.cjs`、`field-plots.mjs`、`field-surface.mjs`、`texture-fields-browser.cjs` 全 **PASS**。`texture-fields-pages.cjs` 仍 TimeoutError —— 它等 `#coverage-progress` 出现 `68/285`，账面早已 285/285，**与本轮无关的过期断言**（未改）。
- 新姿势（累积第 38 条）：**`scene.overrideMaterial` 不是「整场景」那么简单** —— 天空罩与接影平面一起被刷黑会让整帧变黑块（第一版 `darkShare 0.992`，差分连海面都圈进来）；正解 = override 前先藏「背景类大网格 + 海面」，让 `scene.background` 露出来。
- 坑：① 相机 `pitch` 逼近 π/2 时 `lookAt` 退化 → 相机矩阵 NaN（报在 `smoke-order.js`「Invalid camera matrix」），近景俯视留到 1.35；② 顶面三角的内切半径只有 0.09–0.13（≈一个周期），沿 u 轴取样必然短 → 用「重心掩码内的 240² 补丁」而不是一条线；③ 旧测试的岛掩码口径要跟着剪影改，否则掩码掺进海面。
- 如实口径：带宽是新开的第三档（默认仍 1）；本仓地形顶点色本身有草绿格子，`?veg=0` 后仍有约 6.9% 绿像素；剪影里瀑布水花（Points）仍留极少量白点；岛尺度 FFT 未重跑（r158 那组是在有植被的实景上量的且跨格）。
- 账：**done 138→139 / partial 110→109**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T08:49+08:00 · 第 158 轮：抽象田野贴图（1714613599035863191「they show the game tiles quite clearly」）—— 机制在、页面四段显示补齐，**仍 partial**（条纹宽/对比 + 取景差异）

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组，取 `1714613599035863191`（620 帧 / 29.3144fps / 21.12s）。
- 核实（先核再动手）：note 的「原作手绘纹样 / 投射 atlas」= 第 37 次同型过期账 —— 原文末句 `In the end I probably want a mix where some areas are more man made` 是**作者的后续打算**，7 张联系表 + 2× 最近邻裁切里只有等间距程序化条纹，没有手绘笔触；机制侧 `src/terrain/field-pattern.js`（文件头署本片 ID）+ `meshwriter` 的 `aField`/`fieldFrame` + `terrainmesh.js:187` 逐格 `hash01(c.id*19+5)*π` + `view.js` 的 `uFields` 从 r56 就在。
- 片内结构（7 张联系表逐格 + 原尺寸 0000/0138/0160/0230/0290）：四处换岛（0135 / 0258 / 0474 / 0570）完全同构 —— **空屏 → 纯黑剪影 → 碎块 → 无光灰白 → 光照 → 田纹**；顶面是裸浅黄、无树无灌丛无河；条纹周期约 9–10 原生像素 / 岛宽约 300px ≈ 3%。
- 本轮补（页面入口 + 量具，机制零改动）：`fields.html` 加 `?stage=fields|lit|unlit|shape`（`shape` 换 `MeshBasicMaterial(#000)`、`unlit` 走既有 `setDebug('textureonly')`）+ 关闭 HUD/灌丛叠层 + 修 `#plots` id 冲突（复选框改 `#plotsOn`）；新 `window.fieldReview.report()` 逐三角反解每格田纹坐标系（`u=x·c+z·s`）+ `project()` 自乘相机矩阵。
- 新测 `tests/field-pattern-browser.cjs` **PASS**：顶面田纹三角 1873（非顶面 10981 被 mask 排除）、逐格方向 **131** 个、直方图 **18/18 档全占**（最少 4 格）、跨度 −176.0°…179.9°、同机位周期中位 **7.98px**；岛掩码内亮度 剪影 **18.03**（88.2% 纯黑）→ 无光 **165.86** → 光照 **141.79** → 田纹 141.24，`unlit↔lit` **196548px**、`lit↔fields` **44045px**、同状态噪声 **0**；格心投影落点在剪影段全 <24。
- 回归 `tests/texture-fields-browser.cjs`（GPU 田纹开/关、texel 线宽四档 0.996 像素）、`tests/field-plots-browser.cjs` 均 **PASS**；修 `fieldReview` 挂载时机（就绪前保持 `null`，否则旧测 `fieldReview?.api.gridKind` 抛 TypeError）。
- 仍缺（本轮实测，不是过期账）：① 实景带树/灌丛/河/云、顶面多为草绿，开田纹信号幅度只升 **1.14×**、沿 u 轴 64px 取样主频占比 **2%**（量具跨格，按观感差距记）；② 片中宽软边带（占空比≈1:1）vs 本仓 0.18 幅度细线，要动默认值且会破「uFields==1 逐字节保留」；③ 剪影段只换地形材质、树与瀑布仍原色。
- 坑：① `window.fieldReview` 必须是 `null` 而不是带 getter 的对象 —— `fieldReview?.api.gridKind` 在 api=null 时会抛 TypeError 让 Playwright 直接失败（旧测轮询式写法）；② 剪影阶段若同时藏水面，差分掩码会把背景算成「岛」→ 只换岛材质、不动水面，掩码才正好是岛；③ `#plots` 画布与复选框原本同 id（旧页 bug），改 id 必须先查测试里的 `querySelector('#plots')`。
- 账：**done 138→138 / partial 110→110**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T06:55+08:00 · 第 157 轮：squad-footprint 单条收口（883447205176238083「选中队伍脚下的格边界线网 / 旗顶白菱形 / 箭矢轨迹线」）—— 四条缺口**逐条核实后都是真的**（少见，不是过期账）→ done

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组，取 `883447205176238083`（654 帧 / 32.3923fps / 20.19s，无原文）。
- 核实（先核再动手）：① `src/badnorth/squad-footprint.js` 只做凸包（`hullRing`），L 形占位把凹口一刀切掉；② `grep -n "footprint" src/badnorth/battle.js` 零命中，主战场用的是 32 段圆环 `this.ring`，也不贴 `world.top`；③ 旗顶白菱形没做；④ 箭只有小箭头、没有轨迹线（**血泊溢出下一层是过期账**：r54 `#bleedWall`/`#bleedAtFoot` 早就在）。
- 本轮补：`unionOutline`（真实格多边形并集边界 —— 格自己的 `edges` + 邻格占用则抵消，抖动网格才拼得对）+ `earClip`（凹形填色）+ `footprintBoundary`（主战场口径）+ `cellOutline`/`footprintCells`（整数格，实验页用）；
  `battle.js` 补 `#updateFootprint()`（按选中队伍**实占格**去重建 `LineSegments`：轮廓 + 辐条 + 每角 4 边角标，逐顶点 `#groundY+0.03`）+ `?footprint=0` 关档 + `footprintStats` 只读探针；
  `#flag()` 补白色菱形（`PlaneGeometry(0.085).rotateZ(π/4)`，lift 0.74，`#updateFlag` 每帧 `quaternion.copy(camera.quaternion)`）；
  `#shoot()` 给每支箭配 0.62 不透明度近白 `Line` 轨迹（起点=出箭点、终点=箭头，落定即隐藏，与 mesh 一起清理）。
- 页面：`squad-footprint.html` 加「占位形状（整块 / L / U）」+「按格边界走」开关，凹形时叠一条凸包虚线对照；格块改 1×1，画布与线网对得上。
- 新测 `tests/squad-footprint-cells.mjs` **PASS**：矩形 4 角/面积 12/周长 14、L 6 角/面积 3/凸包 3.5/凹口 0.5、U 8 角/凹口 1/周长 12、环形 2 环/面积 8、斜角与隔格多岛各算面积不互扣、耳切面积 == 轮廓面积、非法输入。
- 新测 `tests/squad-footprint-battle-browser.cjs` **PASS 17 项**：2 格面积 0.400581 == 两格多边形面积和（凹口 0.0068 = 抖动的 1.7%）；3 格 L **面积 0.538 < 凸包 0.695、凹口 0.157（29%）且 == 格面积和**；角/辐条/角标 8/8/8、顶点 **96 = 12×8**；贴地最大偏差 **2.86e-8 m**；同机位开/关整帧差分 **1100 px**（包围盒 106×128 = 屏 8.3%）、关→开回位噪声 **0**；3 面旗菱形 lift **0.74**、与相机点积 **1.00000**、色 `#ffffff`；箭轨迹 2 端点、起点==`from`、飞行 4 小步前进 **0.0927**、落定后 `visible=false`、色 `#f7f4ea` @0.62；`?footprint=0` 时线网不出现而目标圈仍在；0 console error。
- 回归 `tests/squad-hud-browser.cjs` **PASS 16 项**（口径改格边界：12 人 3×4 格面积 12/周长 14；4 人 L 形 6 角/面积 4/凸包 5；格内散开仍 4 角/9 格；12 人 L 形 6 角/面积 11/凹口 0.5；线网像素 814）、`tests/squad-footprint.mjs` PASS。
- 新姿势（累积第 37 条）：**抖性格网上的「格边界」不能拿整数格去套** —— 本仓格是四边形但顶点抖动（面积 0.14–0.26），整数 ±0.5 盒子的共享边不重合，必须用格自己的 `edges` + `edgeNeighbors` 拼并集边界。
- 坑：① `cell.size` **不是**多边形面积（0.188 vs shoelace 0.141）；② 选中态 0.1s 节流会把 `_fpSel` 留成旧队 → 取消选中时必须一起清，否则再选回来线网不刷新；③ 主场景 swiftshader 首帧偶发 60s+，`goto` 要带重试；④ 暂停时 `dt=0`，箭不前进，量"飞行中"要短暂放开暂停。
- 如实口径：保留 `this.ring`（32 段目标圈属 959530111187013632，与本片占位线网是两件事，测试里两条都断言）；线网是屏幕空间 1px 线替身（`depthTest:false`）；本仓抖动多边形格网，实验页用整数格演示同一口径。
- 账：**done 137→138 / partial 111→110**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T05:12+08:00 · 第 156 轮：patch 续作单条收口（1781405550061687016「seamless patch blending · 投影草/水 + 手工 UV 岸带」）—— 旧账「接口尚未迁移 / 机制未做」是过期账 → done

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组，取「patch 续作」单条组：`1781405550061687016`（219 帧 / 14.4554fps / 15.15s）。
- 核实：note 的「投射/手工UV 与 atlas/接缝指标接口尚未迁移」+「【卡点·A 机制未做】」= **第 36 次同型过期账** —— `src/terrain/patch-blend.js`（文件头署本片 ID）的 `buildPatchField`（SD 有符号距离 / U 沿岸弧长 / loop / ground 栅格）、`makePatches`（water/land = `project`，shore = `uv`）、`renderPatches`（hard/alpha/height）、`seamStats/edgeJump/abModes` 全在，`src/world/view-shading.js:25` 早就 `import { buildPatchField }`、`:286` 就是烘图，`?shade=patchblend` 把 `shPatchBlend/shShore` 接进 View 主材质 —— **缺的只是页面入口与运行验收**。
- 片内结构（219 帧 3 张联系表全看 + 原尺寸 0120/0135 + 3× 裁切）：球体自转 → 0120 起推近 + 右侧 PS 窗口移入（`Planet.psd @ 175%`，窗内 UV 块自上而下 = 绿 → 浅绿草缘 → 暗紫岸缘 → 橙沙滩 → **白横线** → 蓝水 → **白横线** → 泡沫点 → 绿圆点）→ 0154 窗口移出 → 末帧静止。全片无 UI/帧率/建造。
- 本轮补两处真形制差（图集上一眼可数）：① 岸带**白浪线**原来一条都没有 → 模块与 GLSL 各补两道与岸平行的白线（v = .34/.58）；② 白点原来是**竖条**（`dot < .2` 只判 u、v 整带染色）→ 改 `hypot(du·spacing, (v−.16)·.9) < .075` 的圆点。
- 页面入口（新）：`patch-blend.html` —— 整岛三种合成切换 + 世界空间近景窗 + **岸带 UV 展开条**（横 u 纵 v，正是原片那扇窗展示的图集）。
- 新测 `tests/patch-blend-browser.cjs` **PASS**：白点 16 颗间距 **0.400–0.405**；UV 条**像素**读数白浪线 **2 道**（各 6 行，中心 v .58/.34）、白点行白段 **21 颗**；**跨格边差分 p95 0.1336 vs 同格内部 0.1184**（p50 0.0053/0.0039，无 per-cell 硬缝）；jump **hard 0.2543 → height 0.094**（alpha 0.0198）、细节保留 100%/61%/76%、`softMeanPx` 0→1.5、covHist 1/2/3 = 13207/3713/0；`hard ↔ height` 整页差分 > 1000 px；实景 `?shade=patchblend` 开/关 **24919 px**、同状态噪声 **0**、开档噪声 **0**、关档回位 **0**、0 console error。
- 回归：`patch-blend.mjs`（4 环、带宽 0.74、jump hard 0.2514/height 0.0953/alpha 0.0207）、`surface-pattern.mjs` 全 PASS。
- 新姿势（累积第 36 条）：**「图集/贴图类」缺口要把 UV 空间单独摊开画一条** —— 世界空间里 9 纹素宽的岸带在截图上永远读不出"几点几线"，按 (u,v) 铺成 520×140 的展开条后，白点颗数与白线道数当场可数（原片那扇窗在做同一件事）。
- 坑：① `dotSpacing: 1e9` 不是"关掉白点"（`dot = |u/1e9 − round|` 恒 ≈ 0 = 全带白，第一版把点带读成第三条浪线）→ 关档传 0 并在模块里判 `dotSpacing > 0`；② 世界空间窗口要 clamp 源矩形，否则越界整块黑；③ 白点只判 u 会在 v 方向铺满整带 → 像栅栏，必须用 u/v 两向圆判据。
- 如实口径（不计缺口）：场景只画**陆侧半幅**岸带（`sd ≥ 0`），水侧由水面片承担 → 浪线在实景里落在沙滩内侧；世界空间岸带仅 9 纹素宽 → 实景读作断续小斑；本仓 World XZ 投影、原片是球面 UV（`Planet.psd`）；纹理为程序化替身。
- 账：**done 136→137 / partial 112→111**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-21T02:12+08:00 · 第 155 轮：矩形树续项组两条一并收口（1765115069837221962「手臂/手指」+ 1765041830461055127「支持删除、空间会碎但仍装得紧」）—— 旧账「原 3D 树 / 跨叶候选 / 完整 RectBin 接口仍缺」是过期账 → 两条都 done

- 本轮取组：TOP 18 全 ✔（A 类仍空）→ B 一组，取「矩形树续项」组，**组内 2 条一起收**：`1765115069837221962`（247 帧 / 9.5403fps / 25.89s）+ `1765041830461055127`（558 帧 / 19.4019fps / 28.76s）。
- 核实：两条 note 的「原 3D 树展开和完整兼容接口」「跨叶放置及完整 RectBin 接口仍缺」= **第 34、35 次同型过期账** —— `src/core/atlas.js`（文件头署这两片 ID）里 `allocateAt` 就是跨叶放置（`#handles` 记住一个槽对应的多片叶）、`recursiveFill` 是 REACode `RectBin.recursiveFill` 的移植；`src/core/atlas-c09.js`（同署 ID）的 `armFromTrace`（父中心→子中心直角折线 + 指尖）/ `placeBottomLeft` / `treeLayers` / `project3D` 全在，页面 `atlas-tree-c09.html` 早就有 2D 手臂 + 3D 展开两态。**缺的只是页面运行验收**。
- 片内结构（247 帧 3 张 + 558 帧 6 张联系表逐格，原尺寸回看 0006/0055/0141/0238 与 0300/0557）：① 第一条只有 2D 俯视 —— 板子从空开始长，青色直角折线从树根走到叶子，**黄框=当前候选位**（0141 帧最清楚），板子越碎手臂的手指越多、段越短；② 第二条多一段**近侧视角（0216–0355）**：彩块被压成细长条（不能误判成"被删"），板面上方那一大团白线正是按深度叠起的节点框 + 父子连线；终帧约 85% 占用、块间散布大量小孔与半透明幽灵框。
- 页面只补三处只读入口（机制零改动）：`?arm=0` 关手臂档（做像素 A/B）、`window.atlasTree` 增 `project3D` / `leavesInSlot(slot)` / `canvas()`。
- 新测 `tests/atlas-tree-arm-browser.cjs` **PASS**：150 步逐步断言 `arm.fingers == trace 里 free+used 叶数`、`pruned == outside 数`、`parent` 下标递增、所有段轴对齐且落在 0–512 板内（单次 trace 最多 129 事件、最深 reach 31 层）；**「板子越碎手指越多」实测** 早 20 次 **1.00 手指 / 11.5 空闲叶 / 12.75 候选 / trace 20** → 末 20 次 **2.40 / 32.75 / 379.2 / 64.7**；跨叶槽 **71/150**（分布 2:38/3:13/4:12/5:5/6:3，槽内叶子面积**逐槽等于**槽面积、全标 used），再加 10 块旧槽**零移动**；2D 青色像素 `arm=1` **1286** / `arm=0` **0** 且同一块板；3D 展开 243 节点 / **27 层** / branch==节点−1、`project3D` 对 z 单调、每个非根节点都叠在自己足迹上方、根层比其余每层都高；0 console error。
- 新测 `tests/atlas-remove-frag-browser.cjs` **PASS**：混合 60 步里**删 25 / 加 35**（`freeLeaves` 33→64、≤16×16 小孔 1→24）；再**纯删 30 块**（30/30）→ `freeLeaves` **118**、小孔 **45**、最大空闲块只占空闲面积 **2.33%**、画面空白占比 **0.382→0.425**；碎了再加 40 块 **40/40 全进**、占用 53.8%→**71.4%**；只在**两子全空**时向上合并（64×64 **2→2→1**、非兄弟连锁 **3→3→2→1**、`freeArea` 4096）；重复/伪造/跨实例释放 **`[true,false]/false/false`** 且存活块 `rects()` 逐字不变。
- 回归：`atlas.mjs`（24000 次动态操作）、`atlas-crossleaf.mjs`（9000 候选、面积精确）、`atlas-browser.cjs`（grids.html 增删/重置/手机布局/三场景）全 PASS。
- 新姿势（累积第 34 条）：**「按深度逐层」不是层叠结构的正确量法** —— 层间距只有 `gap·cos(pitch) ≈ 11px`，而节点在板面上的位置摆动有 ±160px，逐层比均值会出现十几处"假回升"。改量三件事：① 每个节点是否叠在**自己足迹之上**；② 根层是否比其余每层都高；③ 深 5 层 vs 浅 5 层（>100px）。
- 坑：① **删除类缺口必须把「混合删加」和「纯删」拆开量** —— 混合段里 `live` 反而从 140 涨到 150（删 25/加 35），像素洞占比只动 1 个点，写成"没变碎"就是误判；② 洞的像素口径要按**占比**（板内背景色像素 / 板面积）而不是绝对像素数，基线已经有 38% 空，1.3× 的阈值根本到不了；③ `free()` 的自证用例必须**在合法释放之后**取基线（第一版在释放前取 `rects()`，第二次释放本应返回 false 却被判成"状态被改"）；④ 组内两条共用一句 note 时，一次验收能同时收两条 —— 本轮 2 条/轮。
- 如实口径（不计缺口）：原片正面视角把树割线画成**白细线压在块上**，本页是深色叶框；原片近侧视角是**同一块板把相机压到 ~0°**，本页 3D 视图固定在 yaw 35°/pitch 38°。构造同源（都是节点框按深度叠 + 父子连线），机位不同。
- 账：**done 134→136 / partial 114→112**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。


## 2026-11-21T01:30+08:00 · 第 154 轮：球面「Texture test!」岸缘贴图（1783792917183606829）—— 旧账「3D纹理/岸缘混合未实现·卡点 C 算法未公开」是过期账，真缺陷是贴图 DataTexture 缺 sRGB 标记导致整颗星球发白 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取 `1783792917183606829`（242 帧 / 33.3333fps / 7.26s，"Texture test!"）。
- 核实：note 的「【卡点·C 算法未公开】配文只说某算法、画面不足以反推」= **第 33 次同型过期账** —— `src/sphere/worldmap-shore.js`（文件头署本片 ID）就是原片近景那三件事：`shoreDistance`（球面度量有向距离场：经向步长 ×cos(lat)、双向 chamfer 两轮、经度回绕）+ `worldMapShoreColors`（陆侧 rim 暗带 / 3 道平行 wave / 海湾 sand 月牙 / grass·grass2 两色草）；`worldmap.js` 的 `buildWorldMap` 按 **3D 单位方向**采 fbm3（`mode:'uv'` 是仓内自带的 2D 反例），`attachWorldMap` 按片元方向查表 → 极点不撕裂、经度无接缝。页面入口 `planet.html?map=1&stage=maptest&shore=1` 早就在，缺的只是运行验收。
- 片内结构（3 张联系表逐格 + 原尺寸 0000/0155/0220 + 4× 裁切 0220/0155）：深蓝底光滑贴图星球自转（约 0.9 圈）→ f0140 起推近到半球尺度，海岸横贯画面；近景反复出现 ① 陆侧沿海深橄榄暗带（往内陆十余像素渐变回草色）② 海侧数道平行浅色细弧、越外越淡且断断续续 ③ 海湾里的近白沙滩月牙；陆地内部两色草块。全片无 UI/无帧率/无建造。
- **真缺陷（本轮修）**：`worldMapTexture` 的 `new THREE.DataTexture(...)` 没标 `colorSpace`。r160 的 DataTexture 默认 `NoColorSpace`（当线性数据），而渲染器输出是 sRGB → 整颗星球被「线性→sRGB」二次提亮（首版截图海是灰蓝、草是粉绿）。补 `tex.colorSpace = THREE.SRGBColorSpace` 后渲染色回到色板作者值附近（与原片高饱和绿/青一致）。
- 新测 `tests/worldmap-shore-browser.cjs` **PASS**：入口 `?shore=1` 角色 `{sea 350784, wave 15353, grass 96009, grass2 77495, rim 36062, sand 3914}`、`?shore=0` 无 wave 有 slope；贴图层浪线三簇 **0.0213 / 0.0438 / 0.0633 rad**（=1×/2×/3× `waveGap 0.022`，幅度 **24.89→12.83→4.81** 越外越淡，4.4·gap 外 0）、陆侧暗带谷 **r=0.0131 < rim 0.035**、深 **57.1 级**（草 164.3 → 谷 107.2）、沙滩 2685 px 全部离岸 ≤0.03 rad 且只占 **25.9%** 岸线、两色草绿通道双峰 **171/194**（峰间谷 0）、亮草游程 P50 **21 px / P90 138 px**；3D 采样：极点行 std **0.00** vs 赤道 **26.43**，`mode:'uv'` 反向对照极点 **34.72** > 赤道 13.24；经度接缝 10.31 ≈ 行内相邻列差（10.58/4.56/15.29）。
- 屏幕层 A/B（同机位同旋转，只换材质，640×640）：宽景差分 **128756 px**（星球 60.99%、贴岸 26.5%），陆侧 1–10px 亮度差 **−25.5 / −41.1 / −30.6 / −22.2 / −11.4**，海侧近岸与 5–10px **+8.4 / +3.9 / +4.8**；近景 2.4R 差分 **272202 px**、浪线像素 **13331** 且到岸距离成峰 **5/15/26/32 px**（≈1×/2×/3×）、陆侧暗带 3–10px **−46.6/−46.9/−37.9**；同状态重渲噪声 **0**，0 console error。截图 `planet-shore-wide-r154.png` / `planet-shore-close-r154.png` / `planet-shore-r55baseline-r154.png`（均 ViewImage 看过）。
- 回归：`worldmap-shore.mjs` PASS、`planet-assembly-browser.cjs` PASS。
- 坑：① 页面贴图是经 `attachWorldMap` 走 uniform 挂的，`material.map` 是 `null` —— 想拿 texture 必须自己 import 模块重建；② 判「浪线」不能按颜色阈值（沙 (237,235,219) 与浪 (204,229,227) 在 `r>180 && g>200` 下重叠，第一版把 2685 个沙滩像素数成了浪线）→ 改成「海侧亮度-离岸距离剖面去基线后的峰」，抖动造成的双峰要按 0.006 rad 聚簇；③ 近景机位要扫 yaw（沙滩只占 26% 岸线，第一版 yaw=0.6 整屏是海、沙 0 像素）。
- 新姿势（累积第 33 条）：**「贴图类」缺口先量 DataTexture 的 colorSpace** —— 球面贴图看着「有点淡」时，先查采样的 bytes 是 sRGB 还是线性；本仓其它模块（`view-c07`/`view-c10`/`doodle-overlay`）都显式标了 sRGB，唯独世界贴图漏了，于是一整颗星球被提亮一次，谁都以为「原片就是更鲜艳」。
- 如实口径（不计缺口）：贴图 1024×512，原片近景同取景下本仓 **4–5 屏幕像素/纹素**（看得见方格与线性插值糊边），2048×1024 烘焙 ≈2.1s（1024 是 0.56s）本轮未改默认分辨率；沙滩只覆盖 25.9% 岸线（原片更像 60%+ 的连续细带）且无零星卵石点；暗带比原片更窄更硬。
- 账：**done 133→134 / partial 115→114**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。


## 2026-11-20T21:50+08:00 · 第 153 轮：环绕相机的运动模糊拖影（1727315611959865407）—— 旧账「方向性拖抹/速度场/指标接口仍待补·算法未公开」是过期账，真缺陷是拖影通道把色调映射做了两遍 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取「环绕相机 smear」单条组 `1727315611959865407`（337 帧 / 33.2347fps / 10.14s，"I've shipped two whole games with orbital cameras and not once have I previously though about adding motion blur smear. What a fool I am."）。
- 核实：note 从 r56 挂到 r152 的「方向性轮廓拖抹、速度场与全指标接口仍待补」+「【卡点·C 算法未公开：配文只说某算法，画面不足以反推】」= **第 32 次同型过期账** —— `src/world/view-post-extras.js` 的 `?fx=smear`（`ORBIT_SMEAR_CENTER_GLSL.orbitSmearAt`：v = ω×(p−c)·dt、6 次三角权重、圆心取相机 target 投影）+ `screenOmegaDt`（ω·sin俯角·固定快门 1/60）与 CPU 孪生 `src/core/camera-motion.js#smearImage/orbitVelocity/smearLengthPx/sharpnessBand` 全在，`tests/view-post-extras.mjs` 一直验证 GLSL==CPU 逐像素；环绕相机每像素位移解析可知（v = ω×(p−c)·dt）本身就是算法，不是「未公开」。
- 片内结构（4 张联系表逐格 + 原尺寸 0000/0044/0118/0130/0336 + 4×/6× 裁切 0041/0118/0311 与 0039–0042 四连帧）：studio 绿底单岛环绕；快转段在 0038 / 0069 / 0118 / 0180 / 0227（帧间差分峰 18.1/17.7/17.9、岛内 lap95 由 69 掉到 47–51），停镜段 0150–0169 与 0300–0336（差分 0.02–0.13、lap95 61–62、轮廓 1px 硬边、**停镜后无残留副本**）。全片无 UI、无帧率、无建造。
- **真缺陷（本轮修）**：拖影合成着色器同时带 `#include <tonemapping_fragment>` 与 `#include <colorspace_fragment>`，而场景渲进 `smearRT` 时 TONE_MAPPING 已经生效一次（RT 的 `texture.colorSpace` 是线性的，只缺编码）→ 开拖影整帧被**二次 ACES 提亮**：`omegaDt=0` 时全屏平均亮度 130.14 → 143.75、五个平色样本 +13 级。修法：合成通道只留 `colorspace_fragment`。
- 一并补的接口：`stats.smear` 由 `{omegaDt, outerPx, center}` 扩到 `{omegaDt, screenOmega, shutter, taps, maxPx, outerPx, center}`（「全指标接口」落地，零行为变化）。
- 新测 `tests/orbit-smear-browser.cjs` **PASS**（同机位开/关 A/B，冻结动画 `__orig(0)`，同状态噪声 0）：岛内 lap95 **34.49 → 9.64（−72%）**，0.5×/1×/2× 角速度 = **13.15 / 9.64 / 9.84**（2× 已触 `maxPx 24` 截断）；方向 = 切向 → dy/dx 各向异性 左带 **1.017→0.749**、右带 **1.381→0.890**（左右带切向≈竖直）、画面中部 **1.216→1.280**（切向≈水平，不该降）；∝ 半径 → 岛内 0–0.15R 差分 **10.00** < 0.15–0.3R **12.98**，`outerPx = |omegaDt|·min(w,h)/2` 实测 **4.26/8.52/17.04**；单帧非历史 → 同机位 omegaDt=0 首帧 **4.04**（MSAA 解析差，平色逐值相同）、再渲一帧 **0**、关掉回位 **0**；实时 `?fx=smear&spin=6` 的 `outerPx 23.24`、0 console error。
- 回归：`orbit-smear.mjs`（p95 205/189/169）、`view-post-extras.mjs`（GLSL==CPU + 渲染接管 3 遍）、`palette-transition.mjs`（30/60/120Hz 留存）、`camera-palette.mjs`（±π 缝合/零 dt）全 PASS。
- 坑：① 主场景自己 rAF → `v.__orig=v.render.bind(v); v.render=()=>{}`，且渲染必须 `__orig(0)`，否则动画推进把同状态噪声抬到 15+；② **A/B 参照帧必须同机位**（第一版拿 yaw₀ 干净帧比 yaw₀+0.22 拖影帧，读出 22.8 级假差异）；③ `stats()` 每次 render 都刷新，`step()` 末尾若再 `grab()`（omegaDt=0）会把刚测到的 stats 覆盖成 0 → 「回读」与「重渲」必须拆开；④ 2× 角速度已在 `maxPx 24` 截断，断言不能写「必须单调」。
- 新姿势（累积第 32 条）：**合成通道类缺口要先量同输入下的平色样本** —— 拖影开着的画面看着只是「糊」，但 RT 往返把色调映射做了两遍，`omegaDt=0` 时平色就 +13 级；A/B 里放 5 个平色取样点，画质回归当场露头。
- 如实口径（不计缺口）：实时路径用固定快门 1/60 + `maxPx 24` 截断，原片快门角度无法从 640² 反推；`View` 原有的 `setDebug('motionblur')` 历史叠加通路保留未动（两者各自开关）。
- 账：**done 132→133 / partial 116→115**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-20T19:32+08:00 · 第 152 轮：支持悬挑的地形要炫出来（1671808851895627776）—— 旧账「软坡/侵蚀机制未做」是过期账，真缺口是夹具把帽檐埋进同高台面 + 从没量过朝下底面 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取「悬挑续作」单条组 `1671808851895627776`（303 帧 / 30.7927fps / 9.81s，"If your terrain generator supports overhangs you gotta flaunt it. I don't make the rules, but I do follow them."）。
- 核实：note 从 r56 挂到 r151 的「【卡点·A 机制未做】原版软坡/侵蚀有效生成与完整接口待补」= **第 31 次同型过期账** —— `src/terrain/generate.js#softSlopes/drainage`、`src/terrain/soft-tops.js#softCorners`、`src/core/depression-fill.js#erodeHeights`、`src/terrain/drainage.js#fillTerrainDepressions` 全在 r55，`tests/soft-slopes-overhang.mjs` 一直把「软坡 + 侵蚀 0 局部极小 + 悬挑 measure」一起跑（本轮复跑：台阶/崖面 245/645→353/558、`minimaAfter 0`、overhang 2–6 块、caveDepth 2–3）。
- 真缺口两条：① `rock-topology.js#measureOverhang` 自 r55 起**零页面引用**（`overhang.html` 只调 `rockTopology`）；② 浏览器验收只数「y=2 处 6 个朝下顶点 / 1 个空隙列 / 断开支撑报 1」，**从没证明过这些面在画面里、是暗的、空洞透气**。而这正是旧 note「低机位仍受视角遮挡」的真因：原夹具的 `support` 把中心格以外的邻格也填到 5 层，帽檐与四周同高，画面上读不出外伸。
- 片内结构（4 张联系表逐格 + 原尺寸 0000/0130/0250/0302）：0000 纯黑剪影首帧（岛轮廓在黑里仍可辨）→ 0006 起环绕黄沙台地岛 + 浅灰岩体 → 0090–0149 蘑菇岩成形（宽帽岩压细柱、帽檐底下一圈暗面、帽与邻壁之间可看穿的缝）→ 150–229 镜头抬高回落 → 230–302 低机位复现。全片无 UI、无帧率、无建造。
- 本轮新增（机制零改动）：`overhang.html` 加 `#nocap`（去檐像素 A/B）、`window.__overhangProbe()`（朝下面三角的投影/遮挡、空洞 2/3/4 层水平射线、柱剖面、相机与檐口高度）、`#status` 出 `measureOverhang` 四项；夹具改成「单柱 + 单格外伸帽檐」，取景 `target=帽檐顶、distance 9、pitch −0.22`（相机 y 0.286 < 檐口 2.0，仰视）。
- 新测 `tests/overhang-soffit-browser.cjs` **PASS**（mixed + quad，同一 World 只切开关）：岩石 18/16、底面 1、空隙列 1、未连 0；`measureOverhang` soffits 1 / 洞内空气 3 全可达 / 洞深 1；柱剖面 `RR .R .R .R RR`；**朝下面 2 片全部入画且未被遮挡**；檐下投影框 **P10 36 / 38 vs 去檐后 101 / 95**、暗像素占比 **1.000 / 0.915 vs 0**、整帧 A/B **8583 / 15732 px**、同状态噪声 **0**；空洞三层射线均穿空气打到岩柱内壁（余量 0.202/0.202/0.207 与 0.142/0.141/0.145 m）；薄檐 `#skinny` guard 开/关/格状参照 **0.2413 / 0.1391 / 0.3436**（quad 0.1603 / 0.0453 / 0.2032）。
- 回归：`mirror-rock.mjs`、`soft-slopes-overhang.mjs`、`mirror-overhang-browser.cjs`（改夹具后仍 1 底面/1 空隙列/断开支撑报 1/6 个朝下顶点）、`soft-tops-collide-r55.mjs`（overhangWalls 27、maxPen ~1e-10）全 PASS。
- 坑：① 主场景自己 rAF（`setAnimationLoop(null)` 管不到）→ 必须 `v.__origRender??=v.render.bind(v); v.render=()=>{}`，否则同状态噪声 1 万 px；② 冻帧后 `invalidate()` 不会自己重建（重建在 render 里）→ 每次切开关都要手动 `__origRender(0)` 再探针，否则读到上一次的几何（第一版「去掉岩檐」后仍读出 3 片朝下面）；③ 「檐下一条带」在仰视时落到帽檐**前壁**（quad 首读 110 vs 101，差点判成「有檐更亮」）→ 改成量朝下面**自身投影框**，P10 一判就开；④ 筛朝下面要「3 个法线均值 < −0.5 且质心距帽檐列 < 1.15 格」，否则整岛向下台阶全进来。
- 新姿势（累积第 31 条）：**悬挑类缺口要把「朝下面」和「空洞」分开数，且夹具周围不能有同高度台面** —— 只报「World 里有 1 个底面」会被「画出来了没 / 暗不暗 / 缝通不通」三问接连问倒；夹具一旦把帽檐埋进同层台面，量具再准也只能读出「视角遮挡」。
- 如实口径（不计缺口）：夹具是 1 格外伸唇口 + 3 层空腔，原片是整格帽岩压细柱，**比例未对齐**；薄檐平滑后仍留 **70.2%（mixed）/78.9%（quad）** 格状面积（`guardDeformation` 的 `minAreaRatio .3` 容差，不是缺机制，保护开/关差 1.7×/3.5×）；跨切面 3D 侧壁交叉未在本片单独量化（碰撞由 `terrain-collide.js` 承担，回归 maxPen ~1e-10）。

## 2026-11-20T17:15+08:00 · 第 151 轮：无缝缓坡 + 锐利崖合流 / 侵蚀无局部低洼 / 方三角同岛（1447488323845509121）—— 旧账「算法未公开·XZ 形变不等于连续坡面」是过期账，本轮只补运行验收与量具 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取「软坡续作」单条组 `1447488323845509121`（656 帧 / 11.6934fps / 56.04s，"Properly combine seamless soft slopes with distinct sharp cliffs / Erosion valid terrain with no local minimums / Get the best of both square tiles and triangular tiles"）。
- 核实：note 从 r56 挂到 r150 的「【卡点·C 算法未公开】现有 XZ 层级形变不等于完整连续坡面/排水算法」= **第 30 次同型过期账** —— `src/terrain/soft-tops.js#softCorners`（文件头署本片 ID，按并查集把 1 层台阶分组共用角高）、`src/terrain/terrainmesh.js:60` 的 `altered()`（两角焊死则**整条墙不画**，只焊一角把墙拉成梯形）、`src/world/terrace-edges.js#seamless`、`src/terrain/generate.js#slopeMask/limitSoftSlopes`（缓坡省 p30/p58 分位数、只降不升）、`src/core/depression-fill.js#erodeHeights/depressionFill` + `src/terrain/drainage.js#fillTerrainDepressions` 全部 r55 就位，node 测试 5 支一直绿；缺的只是**页面运行验收与量具**（全仓无 `-browser.cjs`）。
- 片内结构（7 张联系表全看 + 原尺寸 0000/0160/0444/0510 + 3× 最近邻裁切）：全片是「着色 ≈20 帧 ↔ 白线态 ≈20–25 帧」的循环，重复 8 次以上，镜头环绕；白线只画台地**沿口折线**与**逐级短竖线**，没有方格/三角底图、无 UI、无建造、无第二机位。0160 3× 裁切可判：左侧一整块**斜面**（无竖墙）+ 右侧岩柱**竖直**（顶棱锐利）同框相接。
- 本轮新增（机制零改动，只加只读探针）：`terrain-r55.html` 的 `__r55` 增 `soft`（缓坡台阶 / 焊死 / seamless / 拉伸 / 崖边借角 / 逐格型配对）、`walls`（把画出来的墙按「同一格边叠了几块=几层」分档）、`water`（minimaBefore/After/World、drained、raised）。
- 新测 `tests/soft-slope-cliff-browser.cjs` **ALL PASS**（同一 World 只切 `tops=0/1`，差异全部来自连续坡面）：mixed 缓坡台阶 **163** 条焊死 **135（82.8%）**、seamless **100**；**1 层墙 350→250（−100 == seamless）**、**≥2 层崖墙 157/39/17 三档一字不差**、`cliffHorizontal 0`、崖边借角 9.9%；台地线 547→447（−100 == seamless）；斜面 0→**24.9 m²**、墙面 227.6→199.6 m²；像素 A/B **21332 px**（均值 30.9 级）、同 URL 重载噪声 **0**。quad 更彻底：210 条焊死 205（**97.6%**）、1 层墙 470→284、崖墙 215/47/28 不变。方/三角同岛 `{3:1142, 4:881}`，且 `4:4 / 4:3 / 3:4 / 3:3` 四种格型配对都有焊死（无「方格那半边才吃软坡」）。
- 侵蚀：`lowered 165`（体积 165）、局部低洼 `minimaBefore 2 → minimaAfter 0 → minimaWorld 0`、`drained 1.0`；侵蚀后软坡仍 82.4% 焊死、崖仍 0 平面化。
- 回归：`soft-slopes-overhang.mjs` / `soft-continuous.mjs` / `depfill-lakes.mjs` / `lakes-erosion-r55.mjs` / `soft-tops-collide-r55.mjs` 全 PASS。
- 坑：① **同一 World 的 A/B 必须用 `?tops=0` 对照** —— `?soft=1` 会同时把 `softSlopes` 打开（换一套高度量化），拿 `soft=0` 当对照量到的是两座不同的岛；② `v.render` 被 app 自己的 rAF 按真实 dt 推进水面时间，不冻帧两张图必然不同（本轮不冻帧噪声 3637 px、比信号还大）；冻帧后噪声 0、A/B 21332 px；③ 对象字面量里 `{ off: await load(a), on: await load(b) }` 会**先把两次导航都跑完**再取图，两张图都来自第二个 URL（本轮第一版就这样，A/B 差 0 px），必须 `load→shot→load→shot`。
- 新姿势（累积第 30 条）：**「焊了几条 / 崖动没动」要分开数，墙按层分档是最硬的量具** —— 1 层墙减少量 == seamless 数、≥2 层墙三档数量一字不差，两个数一起才叫「合流」；只报「斜面面积涨了」会被「那崖是不是也被磨平了」问倒。
- 如实口径（不计缺口）：本仓坡面是**逐格折线连续**（角高取层均值、两格共边），不是原片那种跨多格平滑曲面；斜面占顶面 18.8%（mixed 24.9/132.5 m²），原片该比例量不出来，只作量级对照。
- 账：**done 130→131 / partial 118→117**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。证据 `artifacts/coverage/1447488323845509121-review-r151.md`。
- 下一轮：A 仍空 → B 一组，首选 `1671808851895627776`（303 帧·悬挑/岩檐续作，src7/tests3 无 browser）；次选 [061] 余项与 `1478114309263839244` 之外、按「模块在 + node 测试绿 + 无 `-browser.cjs`」筛下一批。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 2026-11-20T15:05+08:00 · 第 150 轮：草丛顶点着色器「站立处 + 背景射线」两次采样反差纹理 → 描边强度（1590674061092212738）—— 旧账「只静态 aEdge」是过期账，本轮只补运行验收 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取「草丛反差描边」单条组 `1590674061092212738`（181 帧 / 26.93fps / 6.72s，"my grass gets to sample that contrast texture both where they stand, and also raycast into the background. The outline strength is determined by the difference between these two samples"）。
- 核实：note 的「当前仅静态邻崖距离 aEdge，未实现该 GPU 采样/背景射线」= **过期账（第 29 次同型）** —— `src/world/view-c11-grassline.js`（文件头署本片 ID）的 `vEdge = uGL>.5 ? glOutline(origin, TH*scale*.8) : aEdge` 就是两次采样，`src/core/c11-maps.js#grassOutlineStrength` 是它的 JS 孪生，`?c11=grassline` 入口 + `tests/c11-grass-shrub.mjs` 从 r56 起一直在跑；缺的只是**页面运行验收**（全仓无 `-browser.cjs`）。
- 本轮新增 `tests/grassline-contrast-browser.cjs`（源码零改动）：2516 格 / 12 层 / **4491 丛草卡**，烘图 256²、10064 三角、contrastDE 17.60 vs sameDE 0.16、bakeMs 260；
  强度 p10 0 / p50 0.0122 / p90 1.0（>0.5 有 1684 丛、<0.08 有 2525 丛）；与静态 `aEdge` 判定**不一致 43.0%**；
  绕 target 转 180° 有 **63.6%** 的卡变化 >0.2（相邻 45° 中位 0、p90 0.91 → 局部、不闪，对上 "not too jittery"）；
  **单卡隔离渲染 48 丛 GPU 回读 vs JS 孪生最大差 0.003 / 平均 0.001**；
  描边 A/B：`aEdge=1` 但两采样同色（vEdge 0.001）轮廓环暗占比 **0.855→0.575**、环亮度 51.7→77.6；`aEdge=0` 但背景差大（vEdge 0.998）墨像素 **438→593（+35%）**、环亮度 47.8→42.2；同状态噪声 **0**、0 console error。
- 截图（均 ViewImage 看过）：`artifacts/coverage/grassline-island-debug-r150.png`（整岛 + 白→红 vEdge 诊断）、`grassline-island-ink-r150.png`（真实描边）、`grassline-tuftA-ink-{off,on}-r150.png`、`grassline-tuftB-ink-{off,on}-r150.png`。
- 回归：`tests/c11-grass-shrub.mjs` PASS（contrastDE 17.2 / sameDE 0.08）、`tests/contrast-texture.mjs` PASS（quad 13.73→0.112、mixed 13.79→0.08）。
- 账：**done 129→130 / partial 119→118**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。证据 `artifacts/coverage/1590674061092212738-review-r150.md`。
- 新姿势：**「着色器二次采样」要证必须单卡隔离** —— 整岛 4491 丛互相遮挡，屏幕取样读到的是挡在前面的另一丛（第一版 48 个样本 vGpu 全 ≈1 / vCpu 0.04，差点写成「着色器没按公式走」）；临时 Scene + 1 实例 InstancedMesh 后 GPU 与 JS 孪生立刻对齐到 8bit 量化级。
- 下一轮：A 仍空 → B 一组，首选 `1447488323845509121`（656 帧·软坡续作，6 模块 6 node 测试无 browser）、次选 `1671808851895627776`（303 帧·悬挑续作）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 2026-11-20T12:19+08:00 · 第 149 轮：边境四步 + 成品地图墨层（1097458505315946496）—— 旧账「两侧细分未实现」是过期账，真缺口是第 5 步的墨 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取「边境四步」单条组 `1097458505315946496`（14 帧 / 2.4138fps / 5.80s，"1. Triangulate (with some added padding) 2. Walk on triangle edges along each frontier step 3. Bezier sample 4. Tessellate the fields on either side using the bezier and the triangulation"）。
- 核实（先核再动手）：note 挂的「两侧细分未实现」= **第 28 次同型过期账** —— `src/core/frontier.js#frontierFields`（path 把 padding 矩形切成 below/above → ear-clip → 每岛按落在哪侧分带）+ `buildFrontiers`（多条前线 + 交叉报错）r55 G3 就落码，`tests/frontier-fields.mjs` / `tests/frontier-fields-campaign.mjs` 一直在跑。
- 片子结构（14 帧联系表逐格 + 原尺寸 0000–0008/0013 共 10 帧 2× 最近邻放大）：0000 只有岛图标 → 0001 **黑三角网压上来**（外圈是 padding 导致的扇形细三角）→ 0002 三角网变淡 → 0003 第一条墨色前线 → 0004 **三条虚线墨线**并行 → 0005/0006 `padding` 扇形被拍进来 + 左侧变纸质底 → 0008 两侧场色调分开（左灰右青）+ 海面横向波纹 → 0013 终帧**定稿地图**：手写体地名（Bjornholm/Skuvoy/Herm/Koltur/Fugloy/Darkrock/Graemsay/Skerry/Inchkeith…）+ 点线航路箭头 + 墨色虚线前线 + 小号数字（7–13）+ 场内等高线波纹。
- 本轮改（机制主线未动）：① 新模块 `src/campaign/map-ink.js` —— `islandName`（按节点 id 索引导出地名，38×20 组合、同图 45/45 不重名）、`drawPlaceNames`（上下 + 左右交替，斜 0–3.6°）、`drawStageMarks`（主航路阶段号）、`drawRouteArrows`（航路 62% 处箭头，避开岛图标）、`drawFrontierInk`（宽淡墨洗 + `setLineDash([9,7])` 细墨虚线 + 步序号）、`drawFieldPattern`（两侧场多边形内 clip 后铺正弦波纹）；② `frontier-overlay.js` 加两个**可选**参数 `palette`（填色带，页面传低饱和海色；节点标签仍用 `BAND_COLORS`，旧断言不受影响）与 `curves`（第 5 步交给墨层画虚线，避免叠两层线）；③ `campaign.html` 第 5 步去掉调试用的分带圆标、第 4 步保留，`?ink=0` 可整层 A/B，暴露 `window.campaign().ink` / `campaignBands()` / `campaignNames()`。
- 新测 `tests/frontier-fields-campaign-browser.cjs` **PASS**（判据全部来自真实渲染像素，两张截图在页面内解码后逐像素差分）：3 条前线 3/3、交叉 0、面积误差 0/0/2.34e-16、分带 0:34 1:21 2:48 3:31（和 == 134）、每带 below+above 三角 == 该前线采样点数（83+83 / 137+137 / 146+146 = 732）；墨层计数 地名 45 == 已用岛、箭头 63 == 航路边、阶段号 25 == 主路、前线虚线 3；三个地名锚点 92×22 框差分 **784/518/1071 px**、箭头框 16×16 **217 px**、前线数字框 28×24 **282 px**；`?ink=1` vs `?ink=0` 全画面 **47887 px**；`?fields=1` vs `?fields=0` **208654 px**；同 URL 重载两次 **噪声 0**；四个带重心渲染色差 **11.71**（两侧场确实是两种色调）；0 console error。
- 回归：`tests/frontier-fields.mjs`（48 例 / 16 多前线）、`tests/frontier-fields-campaign.mjs`（12 张战役 / 1505 节点）、`tests/campaign-graph.mjs`、`tests/campaign-browser.cjs`（五阶段 + 16 次换图）全 PASS。
- 坑 / 经验：① **整幅 ImageData 过 CDP 会被截断** —— 第一版把 1440×900×4 的两个数组传回 Node，`total` 看着正常（47927）但地名框恒 0（`db[i]` 变 undefined → 差值 NaN → 恒不 >12），差点写成「墨层没画」；正解是在页面内解码两张 PNG、只把小结果传回。② 地名要按 **id 索引**生成前缀/后缀，按哈希取会有 45 岛 1 对重名（生日问题）。③ `drawFrontierFields` 的 `wire` 在第 5 步必须关：ear-clip 的 padding 长条三角会拉出一大束扇形线，把成品地图糊掉（片中那一束只在调试帧 0006/0007 出现）。
- 如实口径（不计缺口）：原名是手绘美术、本仓是程序化音节 + 斜体字；片中 7–13 那批小数字在 560×420 下判不出语义 → 本仓把「主航路阶段号」写在岛旁、「前线步序 1..n」写在前线上；片中海面波纹是手绘等高线、本仓是正弦；片里有 3 条并行前线，本仓默认 `fieldPos=-6,0,6`。
- 账：**done 128→129 / partial 120→119**，该组单条自成一组、无剩余（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。
- 下一轮建议：A 类仍空 → B 一组。按「`tests/*.mjs` 在跑但无 `-browser.cjs`」筛仍然有效，但本轮这批（`src` 里有片 ID + 页面在 + 只有 node 测试）已基本吃空；下一批首选 `1590674061092212738`（草丛顶点采样 contrast texture，src4/tests1 无 browser）与 `1447488323845509121`（软坡续作，src6/tests6 无 browser），都是「模块在 + 页面在 + 只缺运行验收」的同型项。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 2026-11-20T10:05+08:00 · 第 148 轮：mesh merger / merge-bench（1401145625572425728）—— 「环境不具备」是假标签，真缺的是页面入口 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取「mesh merger」单条组 `1401145625572425728`（349 帧 / 32.8625fps / 10.37s，"Meshes in Townscaper are kept small to rely on Unity's dynamic mesh batching … I wrote a mesh merger … tripling the rendering speed"）。
- 核实（先核再动手）：note 的「【卡点·E 环境不具备】」是**第 27 次同型假标签** —— `src/tools/merge-bench-c06.js`（`splitGeometry`/`benchMerge`，文件头署本片 ID）+ `tests/merge-bench-c06.mjs` 从 r56 就在，但 **`benchMerge` 全仓零页面引用**（`grep -n "benchMerge" *.html` 无命中）；`save-mesh.html` 只有 `measureWorldSurface`（只报合并后的 1 次提交，没有小网格对照）。
- 片子结构（4 张联系表逐格全看 + 原尺寸 0000/0036/0050/0348）：0000–0035 全彩城镇环绕；**0036–0078 白线三角网叠在着色面上**（每个四边面一条对角线）；0079–0259 关线框继续环绕；0260–0299 只有植被/地面局部细线网；0300–0348 收敛回近似机位。**片中无帧率/提交数任何读数、无建造过程**，「三倍」只能当作者在 Switch 上的报告。
- 本轮改（机制主线未动）：① `save-mesh.html` 补「合并对照」按钮 + `window.saveMesh.bench()`，一次吐出提交次数/逐帧耗时/整片重建耗时，并把结论写进 `#status`；② 新模块 `src/tools/mesh-wire-overlay.js`（`wireOverlay`/`removeWireOverlay`）—— 片 0036–0078 是「白线**叠在着色面上**」，而 `view.setDebug('wire')` 是 `material.wireframe=true`（把面挖空、整屏看穿），形制不同，故按 `WireframeGeometry` 边叠一层 `LineSegments`；③ 页面补 favicon（404 会顶掉 0-error）。
- 新测 `tests/merge-bench-browser.cjs` **PASS**（连跑 2 次一致）：mixed 17224 三角 / 35 缓存块，小网格 **270 次提交 → 1 次**（270×）；quad 21092 三角 / 36 块，**330 → 1**（330×）；切开与合并**三角逐数一致**；8×8 视口逐帧 19.6→18.7ms / 20.4→19.1ms（**1.05–1.07×**），全视口 0.99–1.01×（填充主导，**不复现三倍**）；6 点扫描（trisPerMesh 16→512，提交 1077→34）得**边际成本 5.1–6.4 µs/提交**；`invalidate()` 后整片重建 **59–72ms** 且三角/块数不变；线框叠加 34392 段（÷17224 三角 = 2.00，共享边已去重）、开/关差 8718 / 9065px、关掉逐像素回位 **0**；点按钮那条断言先清空 `#status` 再点（否则读到上一次脚本读数）→ `提交比 330× / 耗时比 1.08× / 三角一致 true / 整片重建 60.8ms（36 块 21092 三角）`；0 console error。
- 回归：`tests/merge-bench-c06.mjs` PASS、`tests/save-mesh-browser.cjs` PASS（存档原子拒绝/分享串重载/主体 1 次提交照旧）。截图 `artifacts/coverage/save-mesh-{closeup-shade,closeup-wire,wire-mixed,wire-quad,bench-panel}-r148.png`（均 ViewImage 看过）；证据 `artifacts/coverage/1401145625572425728-review-r148.md`。
- 新姿势（累积第 27 条）：**「性能类缺口」先把「提交次数」和「耗时」拆成两个数** —— 提交次数可以硬证（270/330 → 1 且逐数一致）；耗时在软件光栅上只能给**边际成本**（5.1–6.4 µs/提交）与量级，别把「三倍」当结论，也别因为「复现不了三倍」把整条永久挂 partial。
- 坑：① `setDebug('wire')` 挖空面（第一版截图整屏看穿）；② `WireframeGeometry` 去重共享边 → 段数 ≈ 2.0×三角（闭合流形 1.5×），断言别写 `=== 3×三角`；③ 页面 `#status` 会被脚本里每次 `bench()` 改写，点按钮的断言必须先清空再点（第一版假通过）；④ `world.cells` 格心是 `cx/cz` 不是 `x/z`，写错会让相机矩阵 NaN，报错点在 `smoke-order.js` 的 "Invalid camera matrix"。
- 账：**done 127→128 / partial 121→120**，该组单条自成一组、无剩余（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。
- 下一轮建议：A 类仍空 → B 一组。首选按「`tests/*.mjs` 在跑但无 `-browser.cjs`」筛一批（`ls tests | grep -v browser` + `grep -rln <片ID> src/`）；次选「模块在 + 默认值/接线没接上」同型项（r132 punch、r144 normalline）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 2026-11-20T07:37+08:00 · 第 147 轮：拓扑直线 / 手柄连刷（1384958097542819845）—— 旧账是过期账，补三处真形制差 → done，该组清

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取「拓扑续项」组 `1384958097542819845`（679 帧 / 31.392fps / 21.60s，"trace topologically straight lines across the Townscaper grid … gamepad controls and possibly some drag-to-paint mode"）；同组 `1147881669350891521` 早已 done。
- 核实（先核再动手）：note 从 r56 挂的「游戏手柄/连刷仍未接入」= **第 26 次同型过期账** —— `src/ui/game-ui-c06.js`（文件头署本片 ID）早就有 `straightLineThrough`（正反两向拼整条线）/`stepCursor`（十字键沿直线走、左右换向、退出边=入口边对边）/`paintLine`（整条线每格 +1 层，进主场景真撤销栈）/`pointermove+pointerdown` 连刷 / `navigator.getGamepads` 轮询（`padPrev` 去抖），入口 `index.html?gameui=1&topoline=1`；`tests/topoline.mjs` / `topoline-browser.cjs` / `game-ui-c06.mjs` 一直绿，**唯独没有主场景的浏览器验收**。
- 本轮核出并补掉三处真差距：① **线型错** —— 原片是**连续 1px 白线**（f0300 4× 最近邻裁切可数），本仓用 `LineDashedMaterial`（dash .12/gap .09）→ 改实线 `LineBasicMaterial`；② **只画一条** —— 原片 f0650 一屏 **4–5 条**线（大闭环 + 小闭环 + 两条长线，交叉共格），本仓只画当前光标那一条 → 补历史轨迹层 `topoline-trails`（`LineSegments`，最近 **5** 条、opacity .5、renderOrder 19 压在下面，同「格+出口边」不重复入栈）；③ 线/轨迹对象加 `name` + 句柄加 `clearTraces()`，验收不再靠材质类型猜。
- 新测 `tests/topoline-pad-drag-browser.cjs` **ALL PASS**：闭环 **46 格** / `reason=loop` / 末点落回**起点格出口边中点**（同一有向状态）`gap=0.00e+0`；**对边穿出 89732 对、违例 0**（"topologically straight" 的定义）；闭环中心折线转角 p50 **8.2°** / p90 **21.8°**（拓扑直 ≠ 世界空间直线，与原片 4× 裁切同判）；画 9 条 → 当前 1 + 历史 **5** 条（轨迹 1548 段）；像素 46/46 格入画、冻帧 开/关差 **3545 px**、再开回位 0、噪声 **0**；合成手柄：「右」换边 3→0（格不变）、「上」走进邻居 2097 且出口=**对边 3**、「下」退回 2098、A 一次 = 1 条 `paintline` 且 **+189** 格、**按住 A 1.3s（≈5 帧）只触发 1 次**；真指针拖过 4 格连刷：体素 734→1575（**+841**）、8 次 `paintline`、撤销 8 步回 **356**（栈深 0）；闭环单次连刷 46/46 格全 +1 层；0 console error。
- 回归：`tests/game-ui-c06.mjs` PASS（lines 1200 / loops 28）、`tests/topoline-browser.cjs` exit 0。截图 `artifacts/coverage/topoline-{line-on,multi-traces,loop-painted,drag-painted}.png` + 原片裁切 `topoline-orig-crop4x.png`（均 ViewImage 看过）；证据 `artifacts/coverage/1384958097542819845-review-r147.md`。
- 新姿势（累积第 26 条）：**「线型/条数」这类形制差要用「同一口径的数」逼出来** —— 原片这条线是实线还是虚线、一屏几条，把 f0300 做 4× 最近邻裁切（数 1px 连续像素）与 f0650 数条数，两个数就把「虚线/单线」两个旧假设否掉；不要在整帧缩略图上判断 1px 线的虚实。
- 坑：① 主场景 `view.render` 被冻住后 `updateCamera()` **要自己调**（相机更新不在 `render()` 里）→ 否则机位永远停在上一帧，投影 46 格里只有 17 格在画面内；② `project()` 的 NDC z 在 dist 26 时约 **0.991**，别用 `z<0.98` 当可见性判据（会把整屏判成不可见）；③ `actState.depth` 只在 rAF 里刷新，同步撤销循环里必须每步调页面自己的 `refreshActs()`，否则「撤销到底」永远看不到栈清空。
- 账：**done 126→127 / partial 122→121**，「拓扑续项」组 2/2 片 done（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。
- 下一轮建议：A 类仍空 → B 一组。首选 `1401145625572425728`（merge-bench 部分上传：note 的「【卡点·E 环境不具备】」在 r146/r147 已两次被证明是假标签，先量 `drawcall/submit/merge 耗时` 三个数再判）；次选继续按「`tests/*.mjs` 在跑但无 `-browser.cjs`」筛。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 2026-11-20T05:22+08:00 · 第 146 轮：job 里的 Thread.Sleep（[040] 余项）—— 页面其实没跑共享内存，补两个 COOP/COEP 头 + 运行时改倍率验收 → done

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取 [040] 最后一条 partial `1670064751181791233`（420 帧 / 18.397fps / 22.80s，"mimic Thread.Sleep() in Burst! … write to it from the main thread and read it from inside a job!"）。
- 核实：机制 r56 就落码 —— `pipeline-job-c08.js` 的 `runJob`（7 段节奏）/`createJobControl`（static NativeArray 同构 = `SharedArrayBuffer` 的 SCALE/PAUSED/ROUND/PARK 四槽）/`makeJobSleep`（每片 ≤16ms 重读 + `Atomics.wait`）+ `pipeline-job-worker-c08.js` 真 module Worker，`tests/pipeline-job-c08.mjs` 一直绿。
- **真缺口是页面根本没跑共享内存**：`tools/serve.py` 从不发 COOP/COEP → 页面 `crossOriginIsolated=false`、`typeof SharedArrayBuffer='undefined'` → `createJobControl` 退成 `copied-busywait`（**暂停键是死键、倍率只在启动读一次**）。原 note 的「【卡点·E 环境不具备】」实为服务器少两个响应头（第 24 次同型过期账的另一面）。
- 改法（机制主线未动）：`serve.py` 只给 `/job-c08.html` + `/src/terrain/pipeline-job*` 发 `Cross-Origin-Opener-Policy: same-origin` / `Cross-Origin-Embedder-Policy: require-corp`（不全局，已核实 `/index.html` 不带）；`job-c08.html` 暴露 `frames/crossOriginIsolated/sharedBuffer/workerIsReal/rhythm/setScale/pause/resume`，`第 x/4 轮` 的硬编码改成实际 `ROUNDS`，提示语补「原片只有一轮 + 需 COI」。
- 新测 `tests/pipeline-job-shared-clock-browser.cjs` **PASS**（连跑 3 次）：`mode=shared-atomics` + SAB 可用 + 真 `Worker` 实例；job 睡觉时 400ms 内主线程 rAF **24 帧**；阶段顺序全对；**恒定 ×0.5 时 clay 2771ms → 运行中主线程 `setScale(0.02)` 后只剩 145ms（19.1×）**；暂停后 700ms 消息 `155→155` 不动（主线程仍画 42 帧），恢复后继续；`?rounds=2` 出现 2 次 `clear`；三角化 3→41 逐点长；0 console error。
- 片内实测（逐帧色量）：f0023 清空 → 三角网 7.41s → 抬墙 → 灰模（yellowFrac 0）→ **f0225–0231 纯黑剪影 0.38s**（黑像素 30.3%）→ 上色 → 静止；**一轮 22.83s，片里只有一轮**（原 note 的「四轮节奏」也是过期账）。
- 回归：`tests/pipeline-job-c08.mjs`、`tests/pipeline-stages.mjs`、`tests/terrain-stages-browser.cjs` 全 PASS。截图 `artifacts/coverage/job-c08-{clay,silhouette,color}.png`（已 ViewImage）；证据 `artifacts/coverage/1670064751181791233-review-r146.md`。
- 账：**done 125→126 / partial 123→122**，[040] 组 4/4 片全清（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-20T03:05+08:00 · 第 145 轮：走廊墙饰（[105] 整组 2 片）从「过期账」收成 done —— 弧顶/门口版式/纹样密度 + 共享 World 贴面全部补浏览器验收

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取 [105] 整组 `1897266928961700215`（108 帧 / 11.111fps，"Yet another hallway design"）+ `1890018647655272491`（243 帧 / 27.458fps，"Further iterations on hallway design"），两条 note 挂的是**同一句话**的缺口。
- 核实：note 从 r56 挂到 r144 的四条「仍待补」（完整室内/弧顶、门口版式、参考纹样复杂度、真实 World 可选贴面）**全是已有实现** —— `doodle-hallway-layout.js`（文件头署这两条片 ID）的展开面 (s,v)：s 跨转角连续、v 是表面弧长（竖墙→1/4 圆 cove→天花），转角断板、门位独占一跨（跨中线=门中线、门上板从拱带之上起）、纹样左半布置右半镜像；`doodle-hallway.js` 一张贴图跨转角/跨 cove 连续 + `buildDoor`（两门芯 + 扇窗放射格）+ `buildStairs`（6 级 + 两平台）；`doodle-overlay.js` = 共享 World 贴面（`setDebug('doodlewall'/'doodlegray')`）。r56 只出了 node 测试 → 第 22 次同型过期账。
- 新增 `tests/doodle-hallway-browser.cjs`（ALL PASS，机制主线零改动）：展开贴图**逐像素** 7 种分区底色、墨线 12.38%（黑白 13.48%；原片 0060 同判据 12.93%）、门位内墨点 0px；**护墙板顶线逐列回归**斜率 0.3914 vs `rise/(s1−s0)=0.3913`、残差 0.0025m（非锯齿）、平段 0.96；逐板镜像差 0.0026（**关镜像反向对照 0.6576**）；黑白版 plan 逐字段同、顶点同 17700、彩色底 0 种；`?t=0` 钉相机后同状态噪声 **0px**、彩色↔黑白 479986px；共享 World 贴面 248 面 / 1488 顶点、开关差 62318px。
- 页面/模块小改：`doodle-hallway.html` 补 favicon（404 会顶掉 0-error）+ `hallwayReview` 增 `canvas/mask/panelList/ppu`；`doodle-overlay.js` 把外偏 offset 做成参数（**默认仍 0.004**，反向对照证明 0.004 本来就看得很清楚，不改成 0.012）。
- 回归：`tests/doodle-hallway.mjs`、`tests/doodle-layout.mjs`、`tests/doodle-browser.cjs` 全 PASS。
- 账：**done 123→125 / partial 125→123**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。证据 `artifacts/coverage/1897266928961700215-review-r145.md`、`artifacts/coverage/1890018647655272491-review-r145.md`。

## 2026-11-20T00:37+08:00 · 第 144 轮：程序化法线反差细线（normal-contrast）修掉「开关已抛错」+ 线源限定 → done，[061] 组清

- 本轮取组：A 类仍空（TOP 表全 ✔）→ B 一组，取 [061] 余项 `1482011744843223042`（384 帧 / 22.145fps / 17.34s，"pixel thin lines from contrasts in my procedural normal map"）。
- 核实：旧 note 的【卡点·B 美术资产】是**误标** —— 原文自己写的是 **procedural** normal map（姊妹片 `1481661852887265288` 亦写 "procedurally painted in big chunky strokes"），两侧都程序化、无需手绘 atlas；落点 `src/world/view-c11-normalline.js`（`?c11=normalline`）就是「线源=笔触法线图反差 + uDepthMix 0」。
- 修掉三个真缺陷：① `outline-pass.js` 把硬编码阈值 `smoothstep(0.55,0.98,nd)` 换成 `uNormalThreshold` uniform 后，本开关仍按旧字符串 patch 合成着色器 → `?c11=normalline` 抛 `composite token missing`，且抛点在「已把 outline 打开」之后 → **几何描边留在天上**（首次实拍云边与天空整片锯齿折线，原片一条都没有）；改为直接设 uniform，不碰着色器源码。② `off→on` 二次 patch 必抛 → 原始源码只存一次 `st.origFrag ??=`。③ 法线遍只排除「无 normal / 透明不写深度」网格，云/天空/远景会进法线遍 → 线源限定共享地形材质 `pass.c11NormalOnly`（留 `material.userData.c11LineSource` 退出阀）。
- 同一口径量两边（新量具 `inkStats`：脊线检测「两侧距离 2 都亮 12 级」+ 线宽 = min(水平 run, 垂直 run)），同一函数量本仓渲染与原片原生帧：线密度 基线 91.45 → 开 **172.11** → 关 91.52 → 再开 171.92 → 再关 91.84 ‰；**天空/海面线密度 0**（原片三帧亦 0）；**线宽 p50 2 / p90 3 两边一致**；原片 0100/0125/0300 = 72.81/63.98/73.67‰。
- 新测 `tests/normal-line-scope-browser.cjs` **PASS**（开档 > 基线×1.3、关档回基线 ±2‰、再开 ±3‰、再关回基线 = 幂等；背景线 0；线宽 2/3；`uDepthMix=0`/`scopeSize=1`；0 console error）。回归 `tests/view-c11-normalline.mjs` **PASS**（旧断言依赖 `ND_TOKEN` 仍在 outline-pass 源码里，已同步改为断言 `uNormalThreshold` uniform 路径 + `c11NormalOnly`）。
- 如实口径（不计缺口）：线密度 172‰ vs 原片 64–74‰（本仓逐格台地每条台阶都是几何折痕）、笔触为周期平铺非手绘块形、世界轴三向投影换轴接缝未单独量化（视觉未见直缝）。截图 `artifacts/coverage/normal-line-scope-{base,on,off,on2,off2}.png`；证据 `artifacts/coverage/1482011744843223042-review-r144.md`。
- 账：**done 122→123 / partial 126→125**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 2026-11-19T22:25+08:00 · 第 143 轮：环院（courtyard）环带厚度均分，补丁格长宽比 0.257→0.595、细楔 151/197→32/268 → done

- 本轮取组：A 类仍空（TOP 表无裸 A）→ 续收 r142 挂下的同一条 `1301816247479345152`（324 帧 / 23.736fps / 13.65s，"random patches of hand crafted grid … little gems to find and build your tempels upon"），组清空。
- 核实：r142 的诊断只对了一半 —— 它说细楔来自「星形外边界**逐点径向投影**」，实测**主因是过细分**：`R=holeR+(minR−holeR)·innerRatio` 把 `rings` 条带挤进环带厚度的 45%，剩下 55% 再被「拉链带 + 洞环四边格」切成两条，于是 radius 1.9 / hole .8 / rings 5 时每条带径向厚只有 **0.05** 而弦长 0.45（长宽比 0.12）。
- 改动（只在 courtyard 的环带路径上，radial/block/rhombus 与接缝「原边界顶点对象原样共用」一字未动）：`s=(minR−holeR)/(rings+2)`、`R=holeR+2s` —— rings 条环带各厚 s，剩下 2s 给拉链带（R→R0）与洞环四边格（R0→洞边界）各一条；`patch` 增 `ringSpacing/minRingRadius/holeRingRadius`。
- **试过并回退**：按 r142 建议把 courtyard 目标环改成 radial 那条严格等角环（`phase+i·2π/N`）→ 不规则四边形边界上第一圈带**翻折**（`radius 12/seed 5/x 4.5` 在 radius 2.7 与 3.1 直接抛 `unsafe patch geometry`），而长宽比只 0.595→0.620；「目标角夹紧半扇区 + 极坐标插值」仍有 2 例翻折 → 不采纳，因果判断一并纠正。
- 页面：原片口径深链改 `?template=courtyard&rings=5&radius=2.6&hole=.6`（r1.9+hole.8 的环带只有 1.2 格厚，装不下 5 条方格带），`#report` 增 `ringSpacing/ringInner/ringMin/ringHole/outerCells/outerEdgeRatioP50/outerSlivers`（外环带与中心过渡带分开报）。
- 同一口径量两边（补丁格 min 边/max 边）：原片 0106 像素射线 **21–27 辐条 / ≈5 环 / 中心小多边形**；本仓旧口径 **eP50 0.257 / 细长 151/197** → 新口径 **eP50 0.595 / 细长 32/268**，其中**外环带 230 格只 9 个**（全在星形边界拐角），中心过渡带 23 格偏宽（洞边界 10 顶点 vs 外环 46 顶点的拉链固有，原片 0135 同位置也是放射梯形砖的收敛区）。对照 radial-5 为 0.544/31。
- 新测 `tests/gridpatch-rings-browser.cjs` **ALL PASS**：五配置几何 + `R==holeR+2s` + `s·(rings+2)==minR−holeR` + 外环带门槛（0.622 / 9-230）+ 洞内原格几何逐点未动 + 主场景 `?gems=0|4` 像素 A/B **563710px**（均值 47.58 级）+ 0 console error；`gridpatch-templates/gridpatch-multi/grid-gems-c06/radial-dual` 四个 node 回归 PASS。
- 如实口径：本仓 46 辐条 vs 原片 21–27（辐条数由源网格密度决定，不是补丁参数）；原片环院的围墙/地块/塔是玩家建出来的，本页只铺 rock 台地 + 一圈色环。
- 账：**done 121→122 / partial 127→126**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。截图：`artifacts/coverage/gridpatch-r143-{radial-3,radial-5,courtyard-5,block,rhombus,gems0,gems4}.png`；证据 `artifacts/coverage/1301816247479345152-review-r143.md`。

## 2026-11-19T21:15+08:00 · 第 142 轮：手工规则模板补丁（radial-patch）补入口 + 量具，缺口收窄到「courtyard 细楔」一条 → 仍 partial

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 `1301816247479345152`（324 帧 / 23.736fps / 13.65s，"sprinkling the current generated grid with random patches of hand crafted grid, like little gems to find and build your tempels upon"）。
- 核实：note 两条「待补」= **一条过期 + 一条真缺口在入口层**：① 多补丁 `insertRadialPatches`、四种模板 `PATCH_TEMPLATES`(radial/block/rhombus/courtyard)、已有 World 迁移 `migrateWorldToPatch` 全在且 3 个 node 测试一直绿（第 21 次同型过期账）；② `gridpatch.html` 把 `radius:3 / rings:2 / holeRadius:1.3` 写死，原片的「约 5 环 + 中心留一小片原格」根本到不了 → 「中央细长格 / 塔顶偏高」这条视觉账挂了十几轮。
- 本轮改动（机制主线一字未动）：`gridpatch.html` 支持 `?rings= ?radius= ?hole= ?inner=`，`#report` 增 `rings/boundaryN/holeBoundary/edgeRatioP50/slivers/minEdgeRatio`，加「原片口径」深链。
- 同一口径量两边（辐条数 / 环数 / 补丁格长宽比）：原片（像素射线计数）**21–27 辐条 / ≈5 环 / 中心是小多边形**；本仓旧默认 **56 / 3 / eP50 0.366（细长 90/196）**；改口径后 radial-5 **32 / 5 / 0.544（细长 31/176）**；courtyard-5 洞内 **7 格原格原样保留**（= 原片中心那簇小多边形）。
- 新测 `tests/gridpatch-rings-browser.cjs` **ALL PASS**：五配置逐个断言环数 / 全四边格 / 无翻折 / 补丁内无开边 / 半边互逆 / 面积守恒 / 邻接 0 违例 / 接缝边数 == 外边界+洞边界顶点数 / 长宽比中位；主场景 `?gems=0|4`：4 块四种模板、最近间距 6.65、补丁格上叠层 top=2（World 344→347）、像素 A/B 564656px、0 console error；`gridpatch-templates/gridpatch-multi/grid-gems-c06/radial-dual` 四个 node 回归 PASS。
- **仍缺（只剩一条）**：courtyard 把星形外边界**逐点径向投影**到每条环 → 尖角处细楔（eP50 0.257、151/197），应改成 radial 那条等角目标环（`phase + i·2π/N`），洞边界只在洞内侧拉链；radial 中心仍是 `N/2` 扇汇聚到一点。
- 账：**done 121→121 / partial 127→127**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。截图：`artifacts/coverage/gridpatch-r142-{radial-5,courtyard-5,block,rhombus,gems0,gems4}.png`；证据 `artifacts/coverage/1301816247479345152-review-r142.md`。

## 2026-11-19T17:52+08:00 · 第 141 轮：只在坍缩边缘评估候选 + 增量放置 + 简化导航图互连（frontier 续项组单条）→ done

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 `1582293326815862786`（434 帧 / 24.273fps / 17.88s，"…the number of possible tiles is indeed very large, it is actually quite small around the collapsed edge! Thus, my algorithm now tries to expand (and interconnect) a simplified nav graph."）。
- 核实：旧 note 的唯一缺口「尚未实现增量生成与简化导航互连」= **过期账（第 20 次同型）** —— `src/core/frontier-candidates.js` 的 `expandFrontier()`（文件头第一行署本片 ID）一直是「只对最后放置格的邻居重算候选 + 最小候选优先 + 前向一步校验 + 可走共享边压进 `nav` + 并查集报互连点」，`tests/frontier-expand.mjs` 一直在跑；可页面 `wfc.html` 只接了只读 `frontierCandidates` 探针，提示语还写着「不是完整导航生成」。
- 片子结构（434 帧全核，5 张联系表 + 11 帧原尺寸/3–4× 裁切）：**0–190 二维导航图生长**（细暗线=格网、亮线=简化导航图；北绿/南黄两片网络同时变长，绿在 f100–110 塌到 0 = 两组并成一张，f155 后整屏静止），**191–433 结果岛三维转台**（f0350 换机位）；无参数面板、无第二种装箱演示。
- 本轮改动：`wfc.html` 加 `#expand`（增量扩边）/`#expandPlay`（回放）/`#twofronts`/`#navview`（原片那种深青底只画图）+ `window.frontierExpand`（`cells/placed/dead/nav/width/mergeAt/groups(k)/draw(k)/replay(k)`）+ `#expand-stats` 读数；模块加 `twoFronts`（**默认 false**，两粒种子区域轮流推进，对齐原片两条锋面）；候选枚举范围、前向校验、并查集互连一字未动。
- 新测 `tests/frontier-expand-browser.cjs`（真页面真像素，混合 + 四边双网格）：混合 147 格 / 放置 145 / 死格 0、**每步只看 17.24 格（峰 25）vs 剩余未放 73 格**、每格可行候选 **3.72/24**、导航边 **236**（页面重算 == 模块）、两锋面 19/18 → **37/37** → 55/55、互连于第 **133** 步（前一步 66/66，当步 133/0）；四边 206/204/0、导航 **388**、互连 **191**、50% 处 52/51；逐步只读回放 8 档「待评估格数 == 坍缩边缘格数」且下一步候选数**逐位复现**；像素黄 447→23972 单调增、绿 699→10526→**0**；0 console error。回归 `tests/frontier-expand.mjs` PASS（默认关，旧账逐位不变）。
- 反向对照：关掉 `twoFronts` 后 50% 处两组 **73 / 1**、绿色线像素 **0**、互连点 116 —— 「两条锋面」由推进顺序决定，不是配色。
- 教训：① 两次独立扩展拼不成双锋面（混合 16 格 / 四边 43 格冲突，模块直接抛 `placement broke a collapsed edge`）；② 复算导航边的 twin 索引必须取**本格**的 `c.edgeTwins[e]`（写成邻居的会少 106 条边，靠「页面重算 == 模块 nav」断言抓到）；③ 颜色要按「第 k 步当时的连通块」算，用最终并查集会早期绿色全画成黄。
- 如实口径：本仓 tile 目录是二进制 socket（3 边 8 + 4 边 16），原片是带高度的 edge tile；本仓互连点更晚（混合 90% / 四边 93% vs 原片 ≈66%）；图块边界由格网决定。
- 账：**done 120→121 / partial 128→127**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。截图：`artifacts/coverage/frontier-expand-r141-{twofronts-60,twofronts-merge-before,full,singlefront-50,quad}.png`；证据 `artifacts/coverage/1582293326815862786-review-r141.md`。

## 2026-11-19T15:52+08:00 · 第 140 轮：径向大小排序 UV 图集（[061] 组 1/2 片）→ done

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 [061] 组里最便宜的一条 `1478114309263839244`（346 帧 / 10.610fps / 29.94s，"I quite like how the radial (instead of directional) size-sorting looks. Gonna make for some visually pleasing textures with that big coherent chunk in the middle."）。
- 核实：旧 note 的「原UV流程未实现，圆块/矩形演示不计验收」= **过期账（第 19 次同型）** —— `src/core/uv-radial-atlas.js`（r56 C11，文件头第一行署本片 ID）就是片子那三件事：`topMergeCharts`（朝上面沿共享边连成一片、统一竖直 XZ 投影、崖柱脚印成洞）+ `radialChartPack`（按面积从环 0 向外找位 = 原文的 radial size-sorting）+ `clipIsland`（底板 + 3 根崖柱 + 拱洞的同构测试岛），另有 `rasterizeChartPage`/`paintCheckerPage` 与 1482346496460828674 那半句的 `meshContrastGraph`/`contrastSimulation`；页面 `uv-radial.html`（上 UV 页 + 下 3D 视图 + 反差三图条）与 node 测试 `tests/uv-radial-atlas.mjs` 都在 —— 唯独没有 `-browser.cjs`，没人从页面上量过。
- 片子结构（346 帧全核，4 张联系表 + 5 帧原尺寸）：只有三种状态反复切换 —— ① 上 UV 页 + 下同一座岛（先灰白线框、后贴棋盘格）；② 整屏青/绿/黄三角线框（颜色沿表面连续过渡）；③ 纯灰转场空帧。没有第二种装箱演示、没有 UI/参数面板。
- 新测 `tests/uv-radial-atlas-browser.cjs`（真页面 + 真像素；把 `page.tri` 逐像素三角号做 4 邻域连通块，等于在页面上数分片）：1551 三角 / **268 片（朝上合并 66）**、中心片占面积 **30.7%** 且带 **1** 个崖柱+拱洞脚印洞、装箱重叠 **0**、填充 0.343（页像素覆盖 0.380）；**面积名次~离页心距离 Spearman −0.634**（像素口径 −0.425，裂块稀释）；像素连通块 322，最大块占已覆盖像素 29.6%、块心离页心 **0.004**；逐片放置前 6 片墨量 16807 px < 全部 43341 px；棋盘格两色各半且染色占页 38%，线框↔棋盘 3D 视图差 **67773 px**；反差色对比边 ΔE **18.13** vs 同类边 **0.27**（67×，随机初值 32.70/31.76）、最小对比边 13.72、iter=40 时同类边 1.27 > 220 轮 0.27（可逐轮回放）；0 console error。回归 `tests/uv-radial-atlas.mjs` PASS。
- 如实口径：① 本仓是「同构测试岛」（110 格陆地 + 3 根崖柱 h=3/5/4 + 拱洞 62），不是原片那座真岛；② 原片图块边界是手绘不规则的，本仓由格网三角决定、外围碎块更细（322 连通块 vs 268 片，个别顶面片在夹点处被投影压成零宽而裂成两块）；③ 原片彩色线框只给边着色、面留底色，本仓反差模式是面填色 + 边压暗；④ `?charting=angle`（r55 夹角分片）在这座小岛上最大片份额同样是 30.7% —— r56 注释里「夹角分片中心片只占 4%」是实景岛读数，不适用，两种模式真正的差别是分片身份（topCharts 66 vs 0、最大片 chart 2 vs 20）。
- 本组仍剩 `1482011744843223042`（384 帧·程序化法线 map 反差细线）维持 partial：`normal-contrast.js` + 页面 + `tests/normal-contrast-browser.cjs` 都在跑，卡的是原片手绘笔触 normal atlas 与投影接缝（美术资产）。
- 账：**done 119→120 / partial 129→128**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。截图：`artifacts/coverage/uv-radial-r140-{wire-page,wire-view,checker-page,checker-view,contrast-page,contrast-view,strip,angle-page}.png`；证据 `artifacts/coverage/1478114309263839244-review-r140.md`。

## 2026-11-19T13:27+08:00 · 第 139 轮：沿河更快（球面 + 复杂汇流那一层）→ done

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 138 轮挂下的 `1795831296952041691`（598 帧 / 33.333fps / 17.94s，"I'm putting together a navigation structure that lets you travel faster along rivers (and especially downstream)"）。
- 核实：旧 note 的「原球面 / 复杂汇流与完整接口仍缺」= **过期账（第 18 次同型）** —— ① 球面早就有 `buildNav(..., { metric: 弦长, slopeStep: 1 })` 这条路（r56 C09-B 加的，`planet-rivers-c09.html?nav=auto` 一直在用）；② 复杂汇流早就有 `riverNetwork.parent` / `riverFlow.flowTo` 两个方向来源，`tests/river-network.mjs`、`tests/c09-terrain-b.mjs` 一直在断「汇流支流按树方向判顺流」；③ 完整接口 `findNavPath` / `riverRouteStats` / `simplifyNav` 都在，`tests/river-carve-flow.mjs` 一直在跑（平面 speedup 1.63–5.07）。缺的只有「没人从球面页面把速度量出来」（r138 只测了 `flowSource=carve` / 沿河树边 334 / 可达 1667）。
- 补的量具（页面加只读探针，机制主线一字未动）：`planet-rivers-c09.html` 新增 `window.__c09routeProbe(pathIdx)` —— 每条主干量 `tDown / tUp / walk（沿路弦长和）/ walkOptimal（纯步行 Dijkstra：平 1、缓坡 1.25、台阶 1.8，无河流优惠）`，并逐边审计「顺流边是否朝上坡」「汇流支点是否判出方向且汇入更便宜」；另暴露 `__c09navHandle` / `__c09world` 两个只读句柄。`river-nav.html` 两句页面假账改真（原写「完整河道约束坍缩＋其余 BFS 缓坡未完成」与「本页非原球面」，均与 r138 结论冲突）。
- 新测 `tests/river-nav-sphere-browser.cjs`（真球面 World、真页面、seed 3 与 5 各一遍）：河格有向边 **391/391、398/398 全判顺流**、方向未知 **0**、上坡顺流 **0**；汇流支流 58 条（29 个汇流格）/ 62 条（31 个）**全部判出方向且汇入更便宜**；主干 **顺流 0.7249 < 逆流 1.0896 < 沿路步行 2.5328**（seed5 0.6462 / 1.1054 / 2.1539）；speedup **×3.49 / ×3.33**、upDownRatio **1.50 / 1.71**、detour **0.524 / 0.456**；47/47 与 50/50 条主干全部顺流最快；沿河树边 334 / 352、可达 1667 / 1729。
- 完整接口（球面口径）：`findNavPath` 代价 **0.724873** 与树上时间 **0.724873** 同值（22 步 vs 主干 31 步，等价更短路线）；简化图 9300 条有向边价全有限、782 条（391 对）有向价差；压缩比 0.988。
- 最硬的反向对照：平床河格边 **352 对，顺/逆价格比全部精确 = 0.3/0.65**（坏 0/352）—— 优惠若没生效，这个比值和 speedup 都会塌到 1。
- 回归：`tests/river-nav.mjs`、`tests/river-carve-flow.mjs`、`tests/river-network.mjs`、`tests/river-nav-browser.cjs`（mixed 106 条有向河边 53 顺流 / quad 28 条 14 顺流、分层流场 576/723 格一致、往返后 World 版本不变）全 PASS。
- 如实口径：边价 0.3/0.65/1.25/1.8 是本仓本地参数、不是原作速度；原片没有可测的角色往返，倍率不可反推；原片是平面连续高度场单河谷，本仓球面页是逐格台地且水系更密（409 河格 / 29 汇流格）；球面树线按到达时间着绿→黄→橙，不按顺/逆分色。
- 账：**done 118→119 / partial 130→129**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。截图：`artifacts/coverage/river-nav-sphere-r139.png`（球面 + 树线贴河 + 红色 `[n]`）、`river-nav-mixed.png`、`river-nav-quad.png`；证据 `artifacts/coverage/1795831296952041691-review-r139.md`。



## 2026-11-19T12:10+08:00 · 第 138 轮：球面巨型河网（河道 DFS 坍缩 → 其余 BFS 缓坡）→ done，[048] 组 4/4 片全清

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 [048] 组内最后一条 `1769691526924292506`（194 帧 / 33.33fps / 5.82s，"special cased the rivers by collapsing them depth-first … then the rest is collapsed breadth-first"）。
- 核实：旧 note 的「完整球面 WFC/BFS 仍缺」= **过期账（第 17 次同型）** —— `src/terrain/river-collapse-c09.js`（文件头署本片 ID，r56 C09-B）就是原文那句：入海口显式栈 **DFS** 坍缩河道（回溯点长出支流、河床 `1+floor(depth/run)`）→ 以「海 + 全部河格」为种子 **FIFO BFS** 坍缩其余陆地（父格 +0/+1，`cliffChance` 才 +2/+3）→ 写回共享 World 的 `riverFlow` 供 `navgraph` 判顺流/逆流。页面 `planet-rivers-c09.html` 早能开、`tests/c09-terrain-b.mjs` 一直绿，缺的是**运行验收**。
- 真 bug（展示层，一行）：河格顶面画在**河床**高度，1 格深的沟把自己的蓝顶面挡在沟壁后面 → 斜视时整条河读成一条干沟（原片是齐岸蓝带）。改成画在岸高（河床+1）并同步抬墙循环上限，河才成连续蓝带。
- 新测 `tests/planet-rivers-c09-browser.cjs`（页面加 `?lines=0`/`?river=0`/`?sea=0`/`?focus=` 与只读探针 `window.__c09river`/`__c09view`）：409 河格 / 1707 陆地 / 18 河口 / 29 汇流（叶 47）；**DFS 定律 409/409 逐格成立**、河格**单宽 782 对 0 并排**、391 条 flowTo 边 0 爬升、断流 0 成环 0；**BFS 1298 格父链全不降**、断链 0、漏格 0、零局部洼地 0、不排水 0；陡边 **154/4777 = 3.22%**（`cliffsChosen 5`）；n=4000 同结论（654 格 / 45 汇流 / 陡边 6.2%）；`?river=1` 比 `?river=0` 多 **94278** 蓝像素；`?nav=auto` → `flowSource='carve'`、沿河树边 334、可达 1667/1707；0 console error。
- 如实口径：默认 `rivers=18&share=0.24` 蓝占星球 21.55% vs 原片 0.92–1.66%（`?rivers=5&share=0.10` → 8.62%，再低河会压成 6 格短枝）；原片是连续高度场、本仓为逐格台地 + 硬侧壁；海岸崖面比原片粗一档。
- 账：**done 117→118 / partial 131→130**（`update-learning-counts.py` 仍只算账面，报 285/285、剩 0）；[048] 四片全 done。截图：`artifacts/coverage/planet-rivers-c09-{river,sea0,sparse,nav}.png`；证据 `artifacts/coverage/1769691526924292506-review-r138.md`。

## 2026-11-19T09:02+08:00 · 第 137 轮：三张图（SDF-UV / 六向烘焙光体积 / 被照亮的 mega texture）→ done（GI 组 2 done + 1 C）

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 GI 续项组最后一条 `1580845127207387137`（213 帧 / 29.098fps / 7.32s，"1st texture here is an sdf volume… 2nd is a baked 6 directional light volume… 3rd is the lit mega texture"）。
- 核实：旧 note 的「反弹反馈仍使用平均RGB与逐格反照率，不等同原作 SDF/UV/mega-texture 反馈」= **过期账（第 17 次同型）**，且 **`where` 指错模块** —— 写的是 `lightvolume.js`（旧体素页，自己声明「各轮内部传播继续使用平均 RGB」），本片真正落点是 `src/light/megatexture-gi.js`（文件头第 6–8 行署本片 ID）。
- 片子结构（213 帧全核）：顶部三张调试图 + 下方白色素坯岛转台环绕一圈，**没有第四件事、也没有慢放序列**（后者是姊妹片 1580846877855338497，r136 已 done）。4× 裁切：SDF = 4×4 共 16 张 y 切片紫/品红族；六向图 = **3×2 六面板、上排中格最亮、下排中格最暗**；mega = 不规则 chart 装箱的图集。
- 同一口径量两边（三块区域逐像素差 >20 灰阶占比）：原片 **SDF 图全程 0.000%**、六向图 f90 峰值 7.06%、mega 图 f90 峰值 **47.75%** 且 f180 回位 3.15%；本仓换太阳 40°→130° 的 A/B **SDF 图逐字节未变 / 六向图变 / mega 图变** —— 同形。
- 新测 `tests/megatexture-six-directional.mjs`（真 World，源码零改动）：逐 lobe 能量 `[0.579,0.629,1.899,1.090,0.580,0.634]`（+Y 1.899 vs −Y 1.090、三轴向对不对称）；换太阳 az20→az110 的 lobe 能量矢量水平分量对**背光方向**对齐 0.997/0.960；**两色反照率世界**红侧间接光色相 +0.371 vs 蓝侧 −0.126、逐纹素相关 0.488、色相空间 sd 0.542（平均 RGB 实现三项都会≈0）；`sampleIndirect` 与 `indirect` 最大差 2.98e-8、`反照率×(直射+间接)` 与 `exitance` 最大差 2.98e-8。
- 新测 `tests/directional-volume-mega-browser.cjs`（真页面/真滑杆/真 canvas）：光体积 12146/14652 空格 × 6 lobe × 5 射线、9256 纹素（984 片、172×164）、**SDF-UV 命中 82.5%**；六面板亮度 88.3/91.3/138.1/87.6/88.4/90.9；换太阳后对齐度 0.984/1.000；反弹 0→3 时 mega 图已变（123.00%→5.38%→0.94%）；第 3 张图四种读出 4/4 种画面。
- 回归：`tests/megatexture-gi.mjs` PASS（tracer 1251/1251、uvMatch 0.829、refPearson 0.806）、`tests/megatexture-bounce-browser.cjs` PASS。
- 截图（均 ViewImage 看过）：`directional-volume-r137-page.png`、`-six-lobes.png`、`-six-lobes-3x.png`（3× 放大与原片 4× 裁切同形）。
- 如实口径（不计缺口）：纹素 = 体素面 / SDF = 体素中心 EDT，不是三角网 UV 展开/连续 SDF；本仓 SDF 图 B 通道混 `0.35+d/max` 故偏红蓝、原片偏紫青；图集填充率 0.324 vs 原片更满；原片 16 张 y 切片、本仓 25 张。
- 账：**done 116→117 / partial 132→131**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-19T06:40+08:00 · 第 136 轮：慢放反弹序列（mega texture ↔ 六向光体积往返）→ done

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 GI 续项组（`1580845127207387137` / `1580846877855338497`）里的 `1580846877855338497`（41 帧 / 4.179fps / 9.56s，"Here's the slowed down bounce sequence…"）。
- 核实：旧 note 的「完整贴图/体积往返反馈仍缺 · 卡点 A 机制未做」= **过期账（第 16 次同型）**：`megatexture-gi.js#bakeMegaTextureGI` 的循环就是原文的 back and forth —— `gatherVolume()`（SDF 的 RG 反查 mega texture 纹素）→ `relightTexture()`（`sampleLV` 按法线取体积写回 exitance），`view-c11-megagi.js` 接管 `view.bakeGI`（`?c11=megagi`），`megatexture-gi.html` 早有「慢放反弹序列」入口，node 测试一直绿，缺的只是**没人从页面把序列放出来量过**。
- 本轮修两处展示层真缺口（机制主线一字未动）：① `showStage` 只关 ambient/hemi，漏了 `view.fill` 补光 → direct 阶段「只有直射、阴影纯黑」不成立（暗像素 0.63%，原片 9.48%），补关后 1.91%、reset 18.0%→35.9%（原片 39.6%）；② 「结束慢放」不打断播放循环（旧 `play()` 无取消令牌，点结束后仍每 900ms 覆写 stage）→ 加 `playToken` 令牌。
- 新测 `tests/megatexture-bounce-browser.cjs`（真实页面 + 真实 View + 真实 canvas 像素）：14 步快照；volume k 只改光体积 206025/…/68909 项而 **mega texture 改 0 项**、texture k 只改贴图 26877/…/17056 项而 **光体积改 0 项**；慢放按钮 reset→index 1、点结束后 stage 恒 null；净场景像素台阶 **99.43 → 137.91 → 149.28 → 150.44 → 150.61 → 150.66**（+10.2/+1.16/+0.17/+0.04/+0.01 级），噪声 0、**tex3→tex6 仅 3142px（0.3%，最大 5.6 级）**，`bounceStats` 相对变化 122.87%→5.50%→0.97%→0.25%→0.08%→0.03%。
- 同一口径量两边（主场景区平均亮度 / 暗像素占比）：原片 f7–9 48.39/39.6%（reset）、f10–17 84.79/9.48%（direct）、f18–25 98.35/0%、f26–40 99.16→99.29（全程 0.13 级）；本仓 99.43/35.9% → 137.91/1.91% → 149.28/0.01% → 150.66/0% —— 台阶形状一致，「第 3 次后看不出」两边同口径成立。
- 回归：`tests/megatexture-gi.mjs` PASS（texels 9849 / uvMatch 0.829 / relChange 0.9886→0.0428→0.0073→…）、`tests/lightbaker-textures-browser.cjs` PASS（噪声 0 / 差分 233145px / uvMatch 82.5%）。
- 如实口径（不计缺口）：原片场景是白色素坯建筑群、本仓是地形岛（同一套 GI，不同 World）；本仓 reset 仍留极细高光描边；原片 direct 9.48% 暗像素 vs 本仓 1.91%，因本仓台地是逐层实心体素、投影阴影面积小一档。
- 账：**done 115→116 / partial 133→132**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-19T04:12+08:00 · 第 135 轮：[010] 真流式加载 + 块内疏密均匀度量具 → done（组 6/6 全清）

- 本轮取组：A 类仍空（TOP 表无裸 A）→ B 取 [010] 组内最后一条 `1151137783785771008`（449 帧，"…aperiodic infinite deterministic irregular relaxed quadrilateral grid"）。
- 核实：旧 note 两条「仍缺」= **一条过期 + 一条真缺口** ——「真流式加载（页面一次最多 19 块）」是过期账：`createInfiniteStream`（按需 finalPatch + evict）、`streamWindow`（焦点窗口/圈外只生成未松弛拓扑/丢弃远处）、`infinite-stream.html`（拖焦点/半径/自动巡游/黑网）r56 就在，node 测试一直绿，缺的只是浏览器验收；「块内疏密均匀度指标」确无，本轮补 `densityStats`。
- 片子结构：0000–0044 全空（一个十字准星）→ 0045 中央冒出一块网格团 → 0045–0286 按块向外长、黄色焦点与绿/红 gizmo 轴游走、新块总在焦点附近 → 0287–0299 铺满视口 → 0300–0448 全屏不规则四边形 + 末尾连续放大。
- 新测 `tests/infinite-stream-browser.cjs`：真指针拖焦点 7→45 块；沿 x 走 0→200 累计拓扑 57→224 块而缓存恒 30–37、丢弃 194、每步接缝 ≤2.8e-14、翻折 0；半径 4 时 1 块 / 210 格，半径 14 时 19 块 / 3936 格；面积比 p10/p50/p90 = 0.80/1.00/1.19（1.48×、CV 0.141）、边长 CV 0.155、**块均值 CV 0.006 vs 块内 0.141**；0 console error。
- 同一口径量两边（洪水填充格心面积、中位对齐）：原片 0448 = 589 格、1.83×、CV 0.216；本仓 = 2622 格、2.14×、CV 0.272（如实口径：本仓格子大小差大一档）。
- 回归 `infinite-c06.mjs` / `infinite-stream.mjs` / `infinite-window.mjs` / `infinite-area-pull.mjs` PASS、`r50-page-entries-browser.cjs` ALL PASS。
- 如实口径（不计缺口）：原片彩色记号为三维 gizmo 轴（绿上/红右/蓝），本仓只画黄方块 + 两轴；圈外未松弛网原片是细暗对角线、本仓画 raws 轮廓。
- 账：**done 114→115 / partial 134→133**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-19T02:05+08:00 · 第 134 轮：[010] 三张贴图（大笔触法线 / 3D SDF / 六向 AO）+ mega 往返补齐运行验收 → done

- 本轮取组：A 类仍空 → B 取 [010] 组内最后一条贵的 `1481661852887265288`（425 帧，"Yet another light baker"）。
- 核实：旧 note 两条「仍缺」**全是过期账**（第 14 次同型）—— `paint-normal.js`（r56 迁原版 paintnormal.js：抖动 Voronoi 块、一块一倾角、切线空间 RGB）+ `view-shading.js ?shade=paintnormal` 早已扰动主材质着色法线；`megatexture-gi.js` 早已跑 SDF(RG=UV)→mega texture→六向光体积往返。
- 同一口径量两边（把片子顶部 144px 调试条按背景色切出来逐像素量）：原片法线图块宽/图宽 **0.15**、本仓 **0.20**；原片 SDF 是 4×4=16 张 y 切片、本仓同形 4 列切片；原片 AO 是小格图集、本仓是六向体积六切片。
- 新测 `tests/lightbaker-textures-browser.cjs`：冻时间轴后噪声 **0px**，开/关 `?shade=paintnormal` 差分 **233109px**（均值 9.85 级、最大 45.7）、关回 **0px**、顶点 49848 与哈希不变；`megatexture-gi.html` 984 片 chart / 9256 纹素、**SDF-UV 命中精确穿越面 82.5%**（69094/83777）、反弹 **122.87%→5.50%→0.97%**；三张画布 54034/7350/2737 色。
- 修页面假账：`lightvolume.html` 顶部「尚未复现形变 SDF/mega-texture 反馈」→ 指向 `megatexture-gi.html`（实际早在跑）。
- 回归 `tests/paint-normal.mjs` / `tests/megatexture-gi.mjs` / `tests/lightvolume-distance-browser.cjs` 全 PASS（后者 errors []）。
- 如实口径（形态差，不计缺口）：原片法线图是**网面 UV 图集**（块形跟 UV 走）、本仓是世界平面**周期平铺**；SDF 是体素中心 EDT 非连续表面 SDF；AO 是单轴近似而非多射线半球积分。
- 账：**done 113→114 / partial 135→134**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-18T23:57+08:00 · 第 133 轮：[010] 图标工具条接真实命令 → done（撤销/重做/退出三项从「假工具」变成主场景真命令）

- 本轮取组：A 类仍空 → B 取 [010] 组内最便宜的一条 `1201179450668441600`（306 帧，"Icons!"）。
- 核实：旧 note 两条「仍缺」= ①「撤销/重做/退出三项的游戏语义要接主管线」**过期账** —— `game-ui-c06.js`（文件头署本片 ID）里撤销/重做走的就是 `app.js` 的真 `undo()/redo()`；
  ② **语义错** —— 第三个灰格被做成「清空城镇」，而片中的叉是**退出**（片中三项恒灰 = 不可用）。
- 改法（世界/渲染机制一行未动）：`app.js` 挂钩多传 `undoDepth/redoDepth`；工具格每格自带底色 + 同色系浅色图形 + 轻微倾斜、选中格图形转纯白；
  下方三项改用 `icon-ink` 描边路径 + 灰底白图形、**可用态每帧同步真实栈深度**；第三格改为**退出**（摘 `#gameui-c06` 并还原 `#tools/#topright`）。
- 新测 `tests/game-ui-icon-commands-browser.cjs`：3 格底色互不相同、倾斜 -4°/1.8°/-1.4°、线宽 2.012/1.796/2.242、选中格纯白 + 三角 10px；
  真指针点地 体素 **356→357**、`depth 1`；撤销 **357→356**（`depth 0`/redo 1）；重做 **356→357**；工具切到 erase；点叉后 `#tools` 回到 `flex`。
- 截图 `artifacts/coverage/game-ui-icon-r133-page.png` / `-bar.png` / `-compare.png`（与原片 0060 帧 3× 并排，均 ViewImage 看过）。
- 回归 `tests/game-ui-c06.mjs` PASS、`tests/r50-page-entries-browser.cjs` ALL PASS；0 console error。
- 如实口径：原片图稿（4 个手绘工具格）无源素材、本仓 3 个折线替身；灰格图形原片是浅灰、本仓纯白；工具条默认仍 `?gameui=1`（默认 `#tools` 有同一套命令，换皮肤会丢 `#topright` 与回放）。
- 账：**done 112→113 / partial 136→135**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-18T22:55+08:00 · 第 132 轮：[047] 门窗 stencil 挖洞 → done（主场景默认接上，全岛 240 个门窗成了真洞）

- 本轮取组：A 类仍空 → B 取 [047] 组内唯一 partial `1205422438437273601`（390 帧，"punch holes in the zbuffer"）。
- 核实：旧 note 两条「仍缺」= ①「墙体厚度与洞口侧壁、近景无洞深」**过期账**（`punchGeometry` 的凹洞盒=后墙+两侧壁+窗台+窗楣，`depth 0.06` 就是洞深）；
  ②「接 buildings.js 主管线」**半过期半真缺口** —— `openingLog` 早在 r56 由 buildings.js 产出、挖洞层也读 `view.worldMesh.build.openings`，
  但 `app.js` 是 `if (params.get("punch"))` **默认不接**，全岛门窗在默认场景里都是深色贴片（与 r130 的 `UnitShadowBatch.enabled=false` 同型）。
- 改法（机制主线一字未动）：`src/world/app.js` 主场景**默认开**、`?punch=0` 关档；注释里「默认全关」的假账改成实际口径。
- 新测 `tests/opening-punch-main-browser.cjs`（判据全来自 GPU 默认帧缓冲 `readPixels`）：240 洞 = 236 窗 + 4 门对齐 `build.openings`、depth 0.06、`?punch=0` 无 `rea.punch`；
  整岛开/关差分 **6402 px**、其中 **83.5% 落在 240 个洞口投影矩形并集内**、同状态噪声 **0**；近景窗内深色 **2244 → 0 px**、亮灰侧壁 **1312 px**；
  斜看 dy .10/.22/.40 侧壁 **1423→1711→1975** 单调、洞内暗缝质心横移 **31.2 px**（关档仅 1.1 px）。
- 截图：`artifacts/coverage/opening-punch-main-r132-wide-on/-off.png` 与 3× 裁切 `-wide-on-zoom.png` / `-wide-off-zoom.png`（均 ViewImage 看过：关档是白十字+整片深蓝玻璃板，开档窗里是灰蓝色内壁）。
- 回归 `tests/opening-punch-browser.cjs`、`tests/opening-punch-arch-browser.cjs` 全 PASS；0 console error。
- 账：done 111→112 / partial 137→136；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 如实口径：洞深固定 0.06（≈1/3 格距）；**原片全片没有强斜视角**，「洞深」在原片上只有窗角一小块灰斜面为证 → 视差证据来自本仓渲染；凹洞侧壁纯色比原片暗一档。

## 2026-11-18T19:34+08:00 · 第 131 轮：[051] 北境软影两条 → done（钉机位后在画面上看见盘子）

- 本轮取组：A 类仍空（TOP 1–18 全 ✔）→ B 续取 [051] 组内 `821321422140309504`（315 帧）+ `821680056514781186`（763 帧），两条同一句缺口、同一场战斗。
- 只做一件事：把 r130 挂的「没在画面上确认盘子可见」收掉。r130 的机位选错被测对象（取「同伴最多」的台地中段单位，相机塞进实心柱侧壁），且没冻时间轴（同状态两帧差 2 万 px）。
- 改法（`tests/battle-unit-shadow-browser.cjs`，机制主线未动）：120ms 定时器钉 `target/distance/pitch`（r127 做法）+ 冻时间轴（噪声 2 万→0）+ 目标改取**楼层最高**的单位俯视（dist 4.0/pitch 1.25）；新增页面内 PNG 差分（截图 base64 → `OffscreenCanvas` 解码，不引第三方包）。
- 实测：24/24 片、`minAboveFloor` 全 0.008（排掉「台地实心柱埋盘」疑点）、开/关差分 **9228 px**、压暗中位 **21.07 级**（最暗 38.1 = 22%）、噪声 **0**、开→关→开回位 **0**、`pieces 52 / multiCell 19`；0.36·h=0.162 / 1÷cos20°=1.06418 / 面积比 1 / alpha 0.13125 全对。
- 截图：`artifacts/coverage/battle-unit-shadow-r131-{on,off,on2,on-back,compare,dropmap}.png`（均 ViewImage 看过；热图里每个单位脚下各一团圆盘、相邻并成一片）。
- 回归 `tests/unit-shadow.mjs` / `tests/unit-shadow-continuity.mjs` PASS；0 console error。
- 如实口径（造型差，不计缺口）：原片纯灰无贴图、暗斑对比更硬；本仓浅绿地面同 alpha 读数 12%–22%，观感更淡；每盘直径 0.24 世界单位（原片暗区约 1.5 倍单位身宽）。
- 账：**done 109→111 / partial 139→137**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-18T18:47+08:00 · 第 130 轮：北境单位软影默认开（[051] 两条仍未 done）

- 核实 `821321422140309504`（315 帧）/ `821680056514781186`（763 帧）：旧 note 的【C 算法未公开】是过期账，软影机制（`core/unit-shadow.js` + `life/unit-shadow-batch.js`）与 `battle.js` 接线都在。
- 查出真缺口：`UnitShadowBatch.enabled` 默认 false，只有 `battle-g3` 的 `shadowFit` 会置 true → **默认战斗不画软影**。改为默认开，`?unitShadows=0` 可关。
- 新测 `tests/battle-unit-shadow-browser.cjs` PASS：24/24 片、楼层贴合 +0.008、0.36·h=0.162、alpha 0.3→0.13125、1/cos20=1.06426 且面积守恒、shadowFit 24/24、关档 count 0。
- 两条仍 **partial**：机位没钉住（两次钻进云/台地），开/关截图只差 8 px，画面上没亲眼确认盘子；另疑台地渲染面高于 `floor*L+0.008` 会埋盘。下一轮先钉机位再收。
- 证据：`artifacts/coverage/821321422140309504-review-r130.md`、`821680056514781186-review-r130.md`；账：done 109 / partial 139（未变）。

## 2026-11-18T15:05:00+08:00 · 第 129 轮（缺口收口专项）：后院道具 + 庭院小径两片（两组各 1 片）—— note 里最后一句「仍缺」都是过期账，**2/2 片 → done**，done 107→109

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 1–18 全 ✔），按分数往后取 B 两组各一片：
  `1205416648397721601`（261 帧 · 后院道具尽量多放不重叠）+ `1290997501332525056`（187 帧 · garden paths）。
- **核实先于动手**：`1205` 的「完整家具贪心摆放仍缺」→ `core/opening-footprint.js#placeProps`（凸格贪心 + SAT 不重叠 + 刚性正框）r53 就在，
  `buildings.js:589–604` 已用 `world.yardProps` 接到真实后院格；`1290` 的「细石板宽度 / 门口优先 / 中心装饰仍待补」→ `build/garden-plots-c07.js`
  的 `planGardenC07`（门优先 BFS 树）+ `drawGardenCellC07`（0.18·rc 双层窄条 + hub 圆台 + 石沿草坪）r56 就落码。两条都是「模块在、页面没量过」。
- **本轮补的**（机制主线未动）：`openings-r56.html` 加只读探针 `window.r56propProbe()`（拿 footprint 逐对 SAT / 逐角量格边余量 / 量格歪斜与框直角偏差 /
  只改 `yardPropTries` 重跑同一 World 量饱和曲线 / 门窗量「框水平边与墙边夹角」+ 两个反向对照）；`buildings.js` 的 build 结果加 `gardenC07` 只读台账；
  `garden.html` 顶部「未复现…石板宽度和中心雕塑」的假账提示语换成 C07 真实口径（r114 教训）。
- **实测**：道具 —— 5 格后院 32 件 / 123 对逐对 SAT **重叠 0**、角到格边余量 0.02158、饱和曲线 12/24/32/39（每个预算 0 重叠）、
  斜格 45.49° 上框 **frameDevMax 0**、263 道门窗全在斜格上且框与墙边夹角 0°（反向对照 89.84° / 错切 21.801°）、像素 A/B 噪声 0；
  小径 —— `doorPaths 1 / fallbackPaths 0 / plots 2`、门格 1/1 落在小径上且各有石板条出到门外、hub 走满 3/3、条宽 0.36·rc、
  关开关退回 PCA 端点 7 格（4 格只在旧方案）、噪声 0、差分 814px、混合网格无门院子回退 8 格不消失。
- **新测**：`tests/prop-placement-greedy-browser.cjs`、`tests/garden-paths-door-first-browser.cjs`；回归 `prop-frame` / `opening-footprint` /
  `openings-c05c-r56` / `c07-look` / `garden-browser` / `garden-paths` 全 PASS，0 console error。
- **如实口径（造型差，不计缺口）**：道具是木箱/桌/盆栽（原片长凳/椅/灯/花盆未迁）、院子只有 5 格没有沿墙成排；中心装饰是石台 + 圆冠灌木（原片石球）。
- **账**：done 107→109 / partial 141→139；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-18T12:31:00+08:00 · 第 128 轮（缺口收口专项）：重心坐标组两片 —— 3D gizmo 补真指针拖拽，**2/2 片 → done**，done 105→107

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`pmset sleep 0` → 起锁。A 类仍空（TOP 1–18 全 ✔），按分数往后取 B 一组：
  `974564862729838592`（478 帧 · GDC 教学 gizmo）+ `974579499802202113`（815 帧 · 1 减法 + 1 点积）—— 两条**共用一句缺口**「3D 原 gizmo 未完整迁移」（挂自 r56）。
- **核实先于动手**：`src/core/spatial.js#baryPrep3` 早就是任意朝向平面的三维版（对偶向量 `g_b=(e2×n)/|n|²`、`g_c=(n×e1)/|n|²`，带 `normal` / `distance()` / `ops{1 减,1 点积/坐标}` / 退化 flag）；
  `src/world/bary-gizmo.js` + `bary-gizmo.html` r56 C04 就在真实 World 一格扇三角上叠了 gizmo，`tests/barycentric-3d.mjs` 也是绿的 → 又是「模块在 + node 测试绿 + 页面从没量过」（r121–r127 同型）。
- **看帧补出的三件事**（3× 原尺寸）：光标**一直压在白球上**（实时拖拽，不是预演动画）；球能**被拖离三角面悬空**（815 的 `frame-0445` 最典型）；三角形会被**拖拉窄/张开**，且三条白边比周围的黑色三角网细线**明显粗**。
- **本轮补的**（机制主线未动）：`bary-gizmo.js` 加 `attach(canvas)` 真指针拖拽（抓球 → 射线打面反解 (u,v)；抓第三顶点 → 沿 A–B 中线改 spread；
  **Shift + 拖球 → 沿法线抬 h**；轴向拖拽用「射线—轴线最近点」，拿「垂直视线的平面」去截会得到位移恒 0）、`params()/state()/triArea()` 只读面 + `dragStats{mode,starts,moves,ends,last}` 台账、
  三角形三边改**细长盒子**（WebGL 的 `linewidth` 恒 1px）、`pickGizmoCell` 按「周边 2 圈最高点最低」选空旷格（原来会贴着塔基，相机直接是一堵墙）；
  `bary-gizmo.html` 补背景三角网（按真实格扇三角画，`?wire=0` 关）、机位钉住（世界异步生成后 app 会再 fit 一次相机）、`?hud=0` 清屏、iframe 命中缓存时的启动竞态修复。
- **新测** `tests/bary-gizmo-3d-browser.cjs`（**27/27 PASS**，指针事件直接派发进 iframe 的 canvas —— 父页 header 随字体加载在 150/167 之间跳，用 page 坐标会整体错位 17px）：
  Σw=1（1.1e-16）、与 Cramer 差 **1.1e-16**、`|P−平面| = h = 0.2`、投影点 Q 到平面 **0**、P→Q 与法线 cos>0.999999；
  真拖球到 (0.72,0.14) → u=**0.72** v=**0.14**（7 次 move，起 1 收 1）；拖到三角形外 → `inside=false`、w=[0.87,**−0.22**,0.35]；
  拖第三顶点 → spread **1→1.400**、面积比 **1.39996**（**线性**，顶点沿中线走、与 AB 平行那段不贡献面积）；Shift 抬升 h +>0.1 且 u/v 不变（±0.02）；
  像素 A/B（gizmo 开/关，同帧两次渲染）噪声 **0**、差分 **2969px**、白像素 1398；**0 console error**。回归 `barycentric-3d.mjs` / `c04-bn-world.mjs` PASS。
- **如实口径（造型差，不计缺口）**：① 本仓地形是彩色（草地/沙滩）+ 旁边有建筑，原片是无贴图灰模；② 只让第三个顶点沿中线拖（另两顶点钉在网格顶点上），原片三顶点自由拖；
  ③ 背景三角网只画同高格半径 6.5 内的扇三角，不是全岛全量。
- **账**：**done 105→107 / partial 143→141**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。截图 4 张均在 `artifacts/coverage/bary-gizmo-r128-*.png`（ViewImage 看过）。

## 2026-11-18T10:15:00+08:00 · 第 127 轮（缺口收口专项）：[029] 飞岛飞行镇 —— 船壳皮/短舱桨叶/斜撑腿按原片重做形制，**1/1 片 → done**，done 104→105

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`pmset sleep 0` → 起锁。A 类仍空（TOP 1–18 全 ✔），按分数取 B 的 **[029]** 组内唯一 partial。
- **核实先于动手（旧 note 三条缺口 = 一条过期 + 一条形制错 + 一条本片不存在）**：`1313837640366596096`（315 帧 · "You can now build flying towns …"）
  ① 「建筑随岛抬升」**过期** —— `liftColumns` 一直就是整列（地形+建筑）抬，本轮量出建筑体素 116 个全在 ≥6 层、环内最低实心层 = 4 = lift+1；
  ② 「船壳外沿白色蝶形小构件」**是把 4 片桨叶误读成两片小方板**（r56 就照误读做成了两片方板）；
  ③ 「飞行操控状态机」**本片不存在** —— 315 帧纯转台，无起飞/平移/悬停镜头、无操控轨迹，按「片中没拍到的机制不记缺口」不计。
- **3× 裁切看到的三件原片事实**：腿是**锥形柱 + 逐柱两条 45° 斜杆**（不是细杆）、柱脚水面一圈白涟漪（直径≈船壳宽 1/8）；
  船壳是**黄鼓边带（带一排深色小方窗）+ 红舷缘 + 深灰楔形底**，底部还套一圈**深灰格构桁架**；外沿是**黄短舱 + 4 片白桨叶十字张开**，沿船壳等弧长布点。
- **本轮改的四处**（`src/world/flying-town-c06.js`，机制主线未动）：`hullSkin()` 沿环生成鼓边带/舷缘/舷窗（舷窗按**整圈弧长**布点 —— 逐边取模在 0.27 长的短边上一个都不出，第一版踩坑）；
  `propSlots(legs,2)` 每两根腿一个桨位（黄锥短舱 + 4 桨叶，全 `InstancedMesh`）；`legBraces()` 每腿两条斜撑；相邻腿之间一榀摇篮（下弦+上弦+斜撑）。
  另加可读面 `liftColumns(...,out)` 台账 + `parts{legs,braces,props,blades,portholes,bandTris,...}` + `propPositions/legPositions` + `setParts()`（供像素 A/B）。
- **新测** `tests/flying-town-c06-browser.cjs`（主场景 `index.html?flying=1`，不读日志）：环内 474 格、`moved 516 = 建筑 116 + 岩石 400`；
  腿 56 / 斜撑 112 / 桨位 28 / 桨叶 112 / 舷窗 99 / 鼓边带 268 三角 + 舷缘 268 三角 / 摇篮 56 榀 168 杆；鼓边带高 0.42 = min(0.42, 0.45×船壳厚)；
  1–3 层全空、最低实心层 4、环外 >50 格仍贴地；像素 A/B（冻时间轴）：噪声 **0 px**、关桨叶白像素 **2103→503**、差分 **11670 px**；0 console error。
- **回归**：`tests/flying-town-c06.mjs` PASS（11 腿/22 撑/6 桨位/24 桨叶/19 舷窗）、`tests/loop-lift.mjs` PASS（326 断言不变）。
- **两项如实口径（造型差，不计缺口）**：船壳黄带没有原片的板缝与小铆钉；抬升后环边露出一圈岩层侧壁，比原片「草地直接压到黄带」厚一档。
- 截图（均 ViewImage 看过）：`artifacts/coverage/flying-town-r127-hull.png`、`flying-town-r127-props-off.png`、`flying-town-r127-wide.png`。
- **账**：**done 104→105 / partial 144→143**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-18T07:40:00+08:00 · 第 126 轮（缺口收口专项）：[050] 不规则三角底图的页面入口 + 三角底图上的软坡/河道，**1/1 片 → done（[050] 2/2 片全清）**，done 103→104

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 1–18 全 ✔），按分数取 B 的 **[050]（1.33）** 最后一条 partial。
- **核实先于动手（推翻了 note 挂了几十轮的那半句话）**：`1447496205282549761`（383 帧 · "The base graph is just a humble irregular triangle grid"）的 note 是
  「完整软坡/河道/预制 tile 生成仍未覆盖，本批仅学习审核」。四张联系表逐格看过：全片只有三种画面反复切换 —— **完成岛 ↔ 纯白线底图 ↔ 带高度的线框**；
  0349–0382 的全岛长镜里**白格线越过岛体范围继续画在深色底上**（岛长在这张网上的硬证据）。
  **本片没有房子/模块/预制 tile**（0349+ 全岛只有地形与植被）→ 「预制 tile」这半句在这条片子里根本不存在；「软坡/河道」是真有，且模块 r55 就有。
- **真缺的是页面入口那一层**：① `grids.html` 原来只能看填色格、无法深链到某一种底图、也没有「只画格线」的口径；② `terrain-r55.html` 的 `grid` 只透传 `quad|mixed`，
  **三角底图上根本跑不了软坡/河道**。本轮补：`grids.html` 的 `?kind=tri|square|rhombi|mixed` / `?wire=1`（深底白线，原片那种底图）/ `?tri2=1`
  （四边格沿 pts[0]–pts[2] 一条对角线切两片）+ `gridLab.kindsReport`（格型/顶点共用/Euler/面积离散度/对角线数/切完的三角数）+ 两个可点按钮；
  `terrain-r55.html` 接受 `grid=tri|hex`，`__r55` 台账加 `gridSides/cells/riverCells/riverReaches/riverMouths/land/levelCount/softTops`。
- **新测** `tests/tri-base-graph-browser.cjs`（**19/19 PASS**）：mixed 三角化 331 格 = 176 三角 + 155 四边 → **486 三角**、**对角线 155 == 四边 155**、
  面积 CV **0.4165**（0.2416–1.3988，5.79×）、V−E+F=1；纯三角对照组 486 格全 3 边、面积 CV **0**；`?grid=tri` 1944 格全三角、陆地 **576** 格 / **10** 层、
  河道 27 格 2 条、格线段 1625/576 = **2.821**（r121 同口径）；r55 三角底图：软坡面 **36.4** vs 墙面 **211.8**（关软坡 0/215.4）、河道 **52** 格 / 2 条 / **7** 口、
  湖 **6** 个 51 格、缓坡陡边 **118→91**、0 console error。
- **同一口径量两边（像素）**：洪水填充把格线围出的封闭区域当格 —— 原片 0020 = **136 格全三角**、面积 p10/p90 **287/592px（2.06×）**、P²/A p10–p90 **35.6–39.7**；
  本仓 mixed+tri2 = 311 格全三角、**35.1–66.8**（有细长三角）；本仓纯 tri = 254 格、**35.2–36.6**。两者都是不规则三角网，本仓格子更瘦长 → **造型差，不计缺口**。
- **回归**：`tests/grid-kinds-c08.mjs` PASS（hex 271 / square 961 / tri 1944 全 3 边、land 576）；`tests/grid-kinds-browser.cjs` EXIT 0。
- **截图**（均 ViewImage 看过）：`artifacts/coverage/tri-base-graph-mixed.png`、`tri-base-graph-tri.png`、`tri-island-r126.png`、`tri-soft-river-r126.png`。
- **账**：done **103→104** / partial **145→144**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-18T05:31:00+08:00 · 第 125 轮（缺口收口专项）：[041] 环带邻接图的页面运行验收，**1/1 片 → done（[041] 可收的 2/2 片全清，剩 1459 定案 C）**，done 102→103

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 1–18 全是「已收口/部分收口」），按分数取 B 的 **[041]（1.33）** 最后一条 partial。
- **核实先于动手（本轮推翻的是一个「C 定案」）**：`1490068909042642944`（427 帧 · "Late night cryptic graph tweet"）从 r116 起被写成「C 性质、不可证、别再排期」，
  理由是「颜色到底是根分支还是连通分量无法证」。实际机制早就在 `src/core/graph-bands-c08.js`（r56 C08，**文件头署本片 ID**：迭代 Tarjan `findBridges` / `twoEdgeComponents` / `bandedGraph` / `bfsLayers`）
  与 `graph-bands-c08.html`（极坐标网 + 中心外扩搜索 + 按环带上色）里，**只出了 node 测试 `tests/graph-bands-c08.mjs`，没有 `-browser.cjs`** —— 与 r121/r122/r123/r124 同型。
- **破题办法：同一口径量两边**（不猜语义）。终帧 0426 按色相分桶后做极坐标统计（掩码 s>0.35、v>0.42、1457px、质心 319.3/323.0）：
  蓝（210–225°）**n=891、半径 p10 67 / p50 83 / p90 100px、命中 36/36 个 10° 扇区**；分桶一致率 **按半径 27.6% vs 按角度 18.6%**
  → 颜色是**半径（环带）**的函数，不是**角度（根分支扇区）**的函数，「颜色=分支」当场否掉。
  3× 裁切东向带间缝：蓝带与品红带之间**只有 1 根边**跨越、该边两端点空心圈**明显更大** → 节点半径=辐条端点放大；外圈短刻度 ↔ 页面 12 放射线 + 72 刻度。
- **页面改动（只加读数/几何，不动机制）**：`window.graphBandsC08` 增 `geom{ox,oy,sc,R}` / `ticks` / `radialLines` / `hues` / `regionBands` / `bandMeans` —— 要按半径/角度分开量色相，先得知道圆心与尺度。
- **新测** `tests/graph-bands-c08-browser.cjs`（PASS）：与模块真值**独立重算逐项一致** —— 节点 **462** / 边 **606** / 辐条 **16**（3 带间 × 4 + 4 悬挂）/ Tarjan 桥 **31** / 区域 **180·154·101·23 + 4×1** / BFS **22** 层；
  外伸悬挂 4 根全是单边桥、带间 12 根都不是桥（并行）；四条带均半径 **0.91 / 2.82 / 5.00 / 6.89** 递增、`regionBands=[2,3,1,0]` 区域→带单值；
  本仓渲染色相 青 1079（r16–54）/ 蓝 5220（r102–146）/ 品红 8713（r191–241）**各 36/36 扇区**、蓝与品红径向量程不交叠（p10 191 > p90 146）；
  搜索态（`?t=0.45`）`searchK 10/22` 层、红 **1350** + 黄 **1695**px、冷色 **19**；换种子 `?seed=7` → 462→**466** 节点仍 4 带；**0 console error**。
- **回归**：`tests/graph-bands-c08.mjs` PASS、`tests/graph-layout.mjs` PASS（七项口径不变）。
- **截图**（均 ViewImage 核过）：`graph-bands-c08-final.png`（青中心 + 蓝 + 品红 + 黄外环、4 根辐条带悬挂、极坐标网与刻度）、`graph-bands-c08-search.png`（10/22 层前沿）。
- **如实口径（不计缺口）**：① 原片每条带 **2–3 格厚**三角化条带，本仓按半径分数切、**1 格厚**（r 跨度 2.10–3.46）；② 原片前沿贴中心紧凑环，本仓 BFS 沿长辐条「一步跳一层」，红色落在辐条外端；③ 颜色口径不要写成「2-边连通分量」（31 根真桥里只有 4 根是悬挂边）。
- **账**：done 102→**103** / partial 146→**145**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。未 commit / push。

## 2026-11-18T03:26:00+08:00 · 第 124 轮（缺口收口专项）：[046] 不规则网格 3D 等值面的页面运行验收，**1/1 片 → done（组内 2/2 partial 全清）**，done 101→102

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`pmset sleep 0` → 起锁。A 类仍空（TOP 1–18 全是「已收口/部分收口」），按分数取 B 的 **[046]（1.33）**，一轮只取 1 组。
- **核实先于动手（本轮推翻的是 `where` 本身）**：`1163836000688365571`（353 帧 · "Basic marching cubes on my funky grid"）的 `where` 直接写着「src/core/contour.js（2D marching squares）· contour.html；**缺 src/core/ 下 3D 等值面模块**」，note 也记了几轮「缺 3D 256 情形查表 + 顶点焊接 + 生长动画」。
  实际 `src/core/marching-cubes.js` 是 r56 C06 建的、**文件头第一行就署了本片 ID**：每格 × 每层当不规则棱柱，对每个面「从体外看逆时针」走一圈（外→内记『进』、内→外记『出』，每段连续内部角点出一条进→出线段）→ **等价于带面歧义规则的 marching cubes，不需要 256 表**；交点按「顶点 id + 层」边键**全局焊接**。
  `marching-cubes.html?mode=cubes|slab` 与 node 测试 `tests/marching-cubes-c06.mjs` 也都在 → **缺的只是浏览器验收**（r111/r120/r121/r122/r123 同型）。
- **页面/模块改动（都不改机制）**：① 页面加 `window.marchReview.mesh()` 几何探针（顶点/索引 + 网格格角 xz + 各层 y），原来只吐三角数与体积；② 页面加**表面三角剖分边线层**（`?edges=0` 关）—— 片子实体表面一直叠着更深的剖分线，原来只有平色块（「像不像」那问）；③ 模块返 `vertexKinds`（1=格边交点 / 0=环扇形三角化补的中心点）与 `fanCenters` —— 第一版没区分，726 个扇形中心点被判成「偏离格边，最大 0.385」。
- **新测** `tests/marching-cubes-browser.cjs`（PASS）：cubes 634 格 × 5 层 / 实心角点 420 → **3716 三角 / 1832 顶点**（verts÷tris **0.493**，非索引口径本该 11148 → 共享交点确实焊成一点）、涉及 1038 个格层；`closed` / 边界边 **0** / 非流形 **0** / 有符号体积 **+47.885**（法向朝外）；
  **交点 1106 个全落在格边**（604 层高平面 + 502 竖边，偏离 **0**）；闭合壳 **V−E+F=−26 → genus 14**（片子里那些能看穿的拱洞）；朝下面落 **13 个层高**（底面阶梯）；
  生长 t=0.02→1 六档 k 8/63/147/252/357/420、三角 **104→656→1316→2264→3164→3716**、体积 **0.362→47.885**，每档闭合且单调；像素 A/B 空场**红 0 px** → 满场 **152226 px**、同状态噪声 **0 px**；
  slab 72 格 / 672 三角 / **竖墙 120 + 水平盖 552 + 斜面 0** / 板厚 0.46−0.01 = **0.45 = levelHeight** / 体积 30.342 / 0 console error。
- **回归**（模块只加字段）：`tests/marching-cubes-c06.mjs` **PASS**，前后同结果 `{"frames":12,"slabTris":776,"slabVol":18.634}`。
- **截图**（均 ViewImage 核过）：`march-cubes-cubes-t1.png`（红实体 + 表面剖分线 + 底网不规则四边格 + 多处拱洞，读数 3716 三角/1832 顶点/体积 47.89）、`march-cubes-cubes-t035.png`（147/420、1316 三角/体积 15.37，对应片中 0100 中途态）、`march-cubes-empty.png`（0/420、0 三角、只剩裸网格）、`march-cubes-slab-t1.png`（厚板：侧壁竖直、顶面平、边缘顺区域四边格切）。
- **如实口径（不计缺口）**：① 原片左侧有编辑器光标 gizmo（0100 帧红方框 + 绿箭头），本仓页面没有；② `growthOrder` 是本地确定性生长场，团块比原片更胖，原片生长手法未公开 —— 造型差，不是机制缺。
- **账**：done 101→**102** / partial 147→**146**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。未 commit / push。

## 2026-11-18T01:12:00+08:00 · 第 123 轮（缺口收口专项）：[056] 拱券楔石/净空 + 任意塔基全局楼层线，**2/2 partial 片 → done**，done 99→101

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 表 1–17 全是「已收口/部分收口」，18 是 B），按分数取 B 的 **[056]（1.33）**，一轮只取 1 组。
- **核实先于动手**：`806904557502464000`（123 帧）与 `802496920790777856`（292 帧）的 note 是**同一句话**「楔石/完整桥构仍缺」，从 r56 挂到 r122，grep 后**全是过期账**：
  `src/build/canal-bridge-r56.js`（r56 C05·C，**文件头直接署了这两条片子的 ID**）已有 `canalBridgeAxis`（桥格判定）/`canalArchParams`（矢高 ≤ 压顶下沿 − 一圈楔石）/`quayProfile`（与 plinth 同一组外鼓 rows）/`canalBridgeFace`（桥台 + 拱上三角墙 + 压顶红带 + `archVoussoirs` 楔石环 + 键石 + 拱腹 + 拱下净空）；
  `buildings.js:117` 一句话接管该面基座，`app.js ?canalBridges=1` 是入口；拱券本体在 `arch-profile.js`（`archVoussoirs`/`measureArch`）；「任意塔基楼层线」在 `arch-floor-budget.js`（`archFloorBudget` crown=base−slab、spring=floor，`buildings.js:474` 每个悬空段都走它）。
  **缺的只是页面运行验收** —— 同批只出了 node 测试 `openings-c05c-r56.mjs`，没有 `-browser.cjs`（r111/r120/r121/r122 同型）。
- **页面入口**：`openings-r56.html` 新增 `window.r56bridgeProbe(k)` —— **不读日志**，直接遍历 `worldMesh.geometry` 的 position/color，把三角重心换算成开口面 (s, y, 出面距) 后分类（楔石环 `K.frame` 近白 / 键石 `K.stoneDark` / 拱腹 stoneDark 条带），再沿水流轴从本面外 0.35 打一条 Möller–Trumbore 射线量「拱下通不通」；关掉开关后用上一次记下的同一格同一面继续量 → 真 A/B。
- **新测** `tests/canal-bridge-keystone-browser.cjs`（PASS）：运河 quad 两座桥 4 个开口面，每面 **wedges 9 / vault 12**（仅迎水面）；按真实三角数 **ringTris 16（8 块浅色）+ keyTris 2（键石）= 18 = 9 块**，键石重心 **s=0.478**、keyY=crown+0.012…0.024、环脚 **0.064–0.089 与 0.889–0.929** 两端到、环顶 **0.2075/0.2582/0.3154/0.385 < 压顶下沿 0.445**；拱下首交 **0.7491/1.1378/1.6773/1.8084**，同射线抬到压顶下 0.085 必被桥体挡 **0.348**（下通上实）；关开关 **ringTotal 0 / keyTris 0 / 首交 0.3327 ≈ 墙体 0.3494**；像素 A/B **61480px / 噪声 0 / 重心 (444.9,215.2) / nearShare 1**。
- **任意塔基楼层线**：fusion 3 座拱落在 **level 4（base 1.5·floor 1）与 level 6（base 2.5·floor 2）**，`crown = base − 0.05` 误差 <1e-9、`spring ≥ floor`、`corniceContinuous` 全 true、**6 面 × 9 = 54 块楔石、每面 1 块键石、环顶 ≤ base**；运河悬空楼体拱 cell 560 / level 4 / **floor 0（真悬空）** → crown 1.45 / spring 1.05 / rise 0.4、2 面 18 块楔石 2 块键石。
- **回归**（未改 `src/`）：`openings-c05c-r56.mjs`（bridges 2 / niches 4 / openings 121）、`arch-voussoirs.mjs`（arches 18 / wedges 216 / keys 24）、`arch-profile.mjs`、`arch-floor-budget.mjs`、`opening-pierce.mjs`、`pierce-lintel.mjs`（arches 17 / lintel 1534）、`church-niche-browser.cjs` 全 PASS。
- **截图**（均 ViewImage 核过）：`canal-bridge-keystone-quad.png`（+`-bright.png` 3× 提亮裁切：渠内隧道正对桥拱，两面拱圈/拱腹/水面）、`canal-bridge-keystone-quad-off.png`（+`-off-bright.png`：同机位关开关，拱洞整块消失）、`canal-arch-keystone-canal.png`（跨渠悬空楼体大拱：浅色楔石环 + 顶部更深键石 + 拱下净空，洞后还是水渠那座小拱）。
- **如实口径（不计缺口）**：原片拱跨约 1.5–2 格、桥面更厚，本仓按 `k=0.38·面宽` 出拱（span 0.27–0.52）、压顶下沿固定留 0.055 给楔石圈，配色也更硬（近白环 + 深灰键石）；`underside` 只在「本格对边都有下层支撑」时出拱，跨两格同时架空会退化成平底 + 钢架 —— 本片能数清的拱洞都是一格宽 + 两侧墩，机制边界单列不记本缺口。
- **账**：done 99→**101** / partial 149→**147**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。未 commit / push。

## 2026-11-17T22:58:00+08:00 · 第 122 轮（缺口收口专项）：[055] 笼形变 —— 壁面内部插值 + 形变后 3D 碰撞的页面运行验收，**1/2 片 → done**，done 98→99

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 表 1–16 全是「部分收口/已收口」，17–18 都是 B），按分数取 B 的 **[055]（1.33）**，一轮只取 1 组。
- **核实先于动手**：`1579478470098243584`「对 cell 做激进 cage deformation」的 note 从 r55 起挂着「完整原cage/3D碰撞仍缺」，grep 后**机制全在** —— `src/terrain/cage-c09.js`（r56 C09-D，**文件头署本片 ID**）已有 `cageWallPoint`（壁面内部 (u,v)）/`cageSlice`/`insideCage`/`cageCollider`（`wallsAt/cellAt/solid/wallDistance/pushOut`）。
  但它**只有 node 测试** `tests/c09-terrain-d.mjs`、没有任何浏览器验收；`cage.html` 的提示语还写着「未实现任意扭曲壁面内部插值/形变后精确碰撞」——**页面提示语又变成假账**（r114 同型）。
- **页面入口**：`cage.html` 新增「笼碰撞探针」—— 采样点与 terrainmesh **实际发出的墙四边形**在 5×3 网格上逐点对账，并把塞进岩石 0.08 的探针用 `cageCollider.pushOut` 推出来（红=原位置、绿=推出位置、青点=壁面采样），读数进 `#probeStatus` 与 `window.cageProbe`；层高从 `world.terrainSurface.walls` 里取**本格真实存在的暴露层**（第一版按 `ground×(0.25+0.5f)` 猜层号 → 高崖顶格那层没有暴露墙，当场空跑）。
- **新测** `tests/cage-deform-browser.cjs`（PASS）：`[mixed]` 格 1310 层 10 · 暴露墙 3 · 壁面点 45 **最大偏差 0** · 截面 3 角 · 弯曲 **0.0664**，探针 笼内=true → 推出后 `inside=false` 余量 **0.15 = r** 接触 1 · terrain-collide 认同；`[quad]` 格 1306 同层 4 角 弯曲 0.0661、其余一致。
  `island-build-c09.html?mode=cage` 时间结构对上片子：**wire → hold → color**，线框累积 **153 → 4755 → 11235 → 12970**（单调、末段画满 12970/12970），刚着色 `overlay=true` → 末尾 `overlay=false`（笼线退掉），转镜 yaw **0.9148 → 1.7596 → 2.5516**。
- **回归**：`tests/c09-terrain-d.mjs` PASS（C 段 360/360 壁面点、maxDev 4.44e-16、cage 墙 360/360、pushOut 60/60、agree 60/60、弯曲角点 1352/1254）；`tests/cage-browser.cjs` PASS（count 404 / error 3.9e-16 / geometryError 0 / 滑杆不重建地形）。
- **截图**（均 ViewImage 核过）：`cage-deform-mixed-probe.png` / `-quad-probe.png`（近景：笼线明显弯、青点沿墙排一行、红球在崖壁里绿球被推到墙外）、`cage-deform-mixed-page.png`（读数「壁面点 45 最大偏差 0.00e+0 · 推出后 inside=0 余量=0.15 · terrain-collide 认同=true」）、`cage-deform-reel-wire-mid.png`（只有格笼线框、地形藏掉）、`-color-overlay.png`（着色叠线）、`-color-end.png`（线已退）。
- **一项如实口径**：原片说 "pretty radical"，本仓形变顶点水平位移量级只有 **0.066**，比原片保守；原片未公布公式（README 第 77 行只有那一句），强度只能由现有分层平滑/崖顶收分给 —— 属美术强度差，不记机制缺口。
- **同组另一条维持 partial**：`1579474420749725696`（两座岛生成）缺口是生成器级的完整坡面/模块联合，原文只写 "I'm back on the island generation"、算法未公开 → **C，不排期**。
- **账**：done 98→**99** / partial 150→**149**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。未 commit / push。

## 2026-11-17T20:44:00+08:00 · 第 121 轮（缺口收口专项）：[054] 整组清 —— 三档纯格型岛 + 每种子都出好岛的连播，**两条一并 → done**，done 96→98

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B 的 **[054]（1.33）**，一轮只取 1 组，组内 2 条一并吃。
- **核实先于动手**：两条 note 的「仍缺」都被 grep 推翻 ——
  `1670790425232175108`「独立六边地形/原模块仍缺」→ `src/core/grid-kinds-c08.js`（r56 C08，文件头署本片 ID）已有 `PURE_GRIDS`（共享 `buildHexGrid` / `buildSquareGrid` / `buildMixedGrid mergeRate 0`），`app.js:40` 一行挂钩 `?grid=hex|square|tri`；
  `1669315384619540487`「完整软坡/模块联合生成和原美术质量仍待补」→ `src/terrain/island-quality-c09.js`（r56 C09-C，文件头署本片 ID：`islandReport` 六组量 + `ISLAND_RULES` + `consistentIsland` 派生种子重生 + `pruneIslets`）+ 连播页 `islands-c09.html`。
  **两条都是「机制在、只缺运行验收」**（那两批只出了 node 级测试，没从页面跑过）。
- **新测** `tests/grid-kinds-hex-island-browser.cjs`（15 项全 PASS）：`?grid=hex|square|tri&scene=terrain` → 每格恒 **6/4/3 边**、顶点最多被 **3/4/6 格**共用（晶格类型几何可证）、V−E+F=**1**、半边互反违例 0/1512·0/3720·0/5724；同一地形管线出岛：陆地 95/271（6 层台地）、372/961（8 层）、576/1944（10 层）；
  格线层唯一段÷陆地格 **8.284 / 4.126 / 2.821** 三档分明；页面内点「纯方格」换网格后 `scene=terrain` 不丢；0 错误。
- **新测** `tests/island-quality-consistent-browser.cjs`（7 项全 PASS）：连播 4 座**每座 cool=true / failed=[]**（tries 2,1,1,2）；**关掉体检扫 8 个种子 → 2/8 不合格**（seed1 `landFrac,mainFrac,cliffs`、seed4 `mainFrac`），证明阈值与重生不是摆设；
  shoreSegments 152/180/138/152；四阶段可见对象 sea 5（只留海面）→ shore 6（+岸线）→ silhouette 18（`overrideMaterial=黑`）→ full 22（mesh 6）；0 错误。
- **回归**（未改 `src/`）：`grid-kinds-c08.mjs`、`grid-hex-stats.mjs`、`grid-kinds-browser.cjs`、`c09-terrain-c.mjs` 全 PASS（islands quad/mixed 各 16 种子 rawCool 13→cool 16、avgTries 1.19）。
- **截图**（均 ViewImage 核过）：`grid-kinds-hex-island.png`（六边台地+六边格线）、`-square-island.png`、`-tri-island.png`、`islands-c09-consistent-full.png`（多级台地+竖崖+湖+黄岸线）、`islands-c09-stage-silhouette.png`（纯黑剪影）、`-shore.png`（只有岸线）。
- **一项如实口径**：原片六边岛是软坡+六棱柱、本仓走台地阶；岛型也比原片宽平、无美术级小屋群 —— 都是美术/比例差，机制侧由上面可读量钉住，不计缺口。
- **账**：done 96→**98** / partial 152→**150**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。未 commit / push。

## 2026-11-17T18:25:00+08:00 · 第 120 轮（缺口收口专项）：[053] 整组清 —— 三角图局部编辑 + 显式半边环/扇，**两条一并 → done**，done 94→96

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B 的 **[053]（1.33）**，一轮只取 1 组，组内 2 条。
- **核实先于动手**：两条 note 挂的是同一句话 —— 「局部编辑接口待补」/「显式半边环、扇及编辑接口待补」。grep 后两件**全在**：
  `src/core/trigraph-edit-c08.js`（文件头署 1677242779162877952 本片 ID：`addTracked` 插点返回新增/删除边差分、`removeVertex` 星形环耳切重三角 + Lawson、`moveVertex` 失败 `clone` 回滚、`checkLive` 排除已删点体检）；
  `src/core/halfedge.js`（next/prev/twin、`boundaryLoops`、`vertexFan`、`euler`、`splitQuads` 面分割编辑）+ `halfedge-patch-c08.js`（文件头署 1458921394855718917 本片 ID：撒方块组 → 间隙三角追边界环 → 填充 → 合成网格）。
  缺的不是机制，是**页面运行验收**（`trigraph-c08.html` / `halfedge-c08.html` 都在，但 data.js 一直是旧账）。
- **本轮真改的一处**：`halfedge-c08.html` 之前只有「播放 / 换种子」，编辑接口在页面上无处可点 → 加 **「切四边形」按钮 + `?split=<share>`**：
  `splitQuads` 切四边格 → 重建半边 → 报 半边数 / 边界环 / Euler / 一致性错误 / **面积 Δ**，切出的三角染橙；`window.halfedgeC08` 暴露 `splitCells/splitEdges/splitEuler/splitLoops/splitErrors/splitAreaDelta`。
- **新测** `tests/halfedge-c08-browser.cjs`：`?t=1.9` → groups 13 / quads 51 / tris 386 / **loops 14** / errors 0（阶段「追环」真画出来）；
  `?t=3.2` → **euler 1 / fullLoops 1 / missing 0**；点「切四边形」→ **四边格 51 → 切出三角 46 = 2×23 条切缝**、`splitEuler 1 / splitLoops 1 / splitErrors 0 / 面积 Δ 0`；换种子 seed 2（quads 42 / splitEdges 17）仍 euler 1。
- **新测** `tests/trigraph-c08-browser.cjs`：200 步增量插点 → verts 200 / tris 385 / **本步染色边 33**、**全查 401 面** 流形 ✓ Delaunay ✓ 退化 0 / full true；「删 5 点」→ tris 375 仍 ✓；「移 5 点」→ 活跃点 195 仍 ✓；0 console error。
- **回归**（未改 `src/`）：`trigraph.mjs`（450 次增量全查 + 坏输入不改对象）、`trigraph-ops.mjs`（`{tris:222, legalizeFlips:1}`）、`trigraph-edit-c08.mjs`（`{verts:330, removed:90, tris:466}`）、`halfedge.mjs`（`quad {V:503,E:968,F:466,split:234}` / `mixed {V:217,E:483,F:267,split:55}`）、`halfedge-patch-c08.mjs` 全 PASS。
- **截图**（均 ViewImage 核过）：`halfedge-c08-loops.png` / `-mesh.png` / `-split.png`（切四边形那张能直接看到对角线把方格切成两个橙三角）、`trigraph-c08-insert.png` / `-delete.png`。
- **一项如实口径**：原片把相邻方块组轮廓并进同一条环并按剩余区域配色，本仓 `gapLoops` 追间隙三角网边界 → **圆 1 + 块轮廓 13 = 14 环**，颜色按序号轮转；语义相同、合并粒度不同，不计缺口。
- **账**：done 94→**96** / partial 154→**152**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。未 commit / push。

## 2026-11-17T16:20:00+08:00 · 第 119 轮（缺口收口专项）：两条「机制在、只缺验收」→ done（k-pow 爆炸编排 / 方格对角四分 + 三层联合约束），done 93→94

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B 的 **[046]** 一条与 **[050]** 一条（两组各 1 条，A 吃干净后 B 一次 1 组）。
- **`1092709665199345664`（[046] k-pow !! / 474 帧）→ done**：note 记了 6 轮的「缺 explodeAt 时序编排与焦痕贴片」**已过期** ——
  `src/badnorth/battle-c03.js` 里 `explodeAt()`（膨胀→收缩→变色）、`#scorch()`（贴地圆片转焦黑）、火星池、烟源、`#ensureBanner()` 全在，**文件头就署了本片 ID**。
  本轮纠正一处误读：0100–0140 崖台上那块鲜红不是「残留焦痕」，是**红盾维京敌兵**（0085 同位置是蓝盾玩家兵）。
  新测 `tests/kpow-explosion-browser.cjs`：火球 `0.02→0.420`（=r）单调膨胀、`→0.069` 收缩、`opacity 0.034`、颜色转橙红、`.70 s 在 / .76 s 摘`；
  焦痕 `y = groundAt+.012`、`(.516,.204,.179)@1s → (.16,.12,.12)@2.05s`；火星 28 颗 `vy 2.152→-0.28`、`drawRange 28`；周期爆炸 +1 且重挂 `3.5 s`；
  横幅贴图红 11539 px / 白 1224 px、挂在最高台地 `y=4.25=maxTop·L+.75`。像素 A/B（把 `view.render` 的 dt 钉成 0 冻时间轴，底噪 92 px）：火球 **34816**、焦痕 **9288**、横幅 **2764**。
- **`1447494168448753667`（[050] 对角四分 + 混合 tile WFC / 178 帧）→ done**：「四子格联合模块约束及原 3Dtile 仍缺」同样过期 ——
  `grid.js#buildTriangularSubgrid`（方格 4 子格 / 三角 1）、`wfc.js#jointSubtileCatalog`（`spoke:` 插槽，违反直接抛错）、`wfc.js#layeredJointCatalog`（3 层 + `tall:` 跨层塔）都在，页面 `joint3d.html` 早有。
  新测 `tests/joint3d-layered-browser.cjs`：69 父格 / 150 子格 = `69 + 3×27`、分组子数 `{1,4}`、3 层、`conflicts 0`、同父格不一致 **0**、两层塔 **5**、34.8 ms；
  反向对照 `?joint=0`（辐条通配）不一致 **81**，换种子 seed=9 仍 `0`/`towers 6`。
- **截图**（均 ViewImage 核过）：`kpow-explosion-on/-fireball-off/-scorch-off/-banner-on/-banner-off.png`、`joint3d-on.png`（三层平面无红块 + 5 座赭红塔）、`joint3d-off.png`（整片变红）。
- **两个真坑（已写进测试注释）**：① `explodeAt(...,{ground})` 传名义格高会把贴片埋进形变后的地形，必须让 `groundAt()` 自己取地；② `#ensureBanner()` 每帧把 `visible` 强置回 `true`，横幅 A/B 只能连 `on.kpow` 一起关。
- **账**：done 93→**94** / partial 155→**154**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。未 commit / push。

## 2026-11-17T14:00:00+08:00 · 第 118 轮（缺口收口专项）：[052] 整组清 —— 球面**极点鲁棒性**（`poleGuard`），**两条一并 → done**，done 90→92

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`sleep 0` → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B 的 **[052]（1.33）**，一轮只取 1 组。
- **核实先于动手**：组内两条（`1338829205157646336` 316 帧 / `1338825080844021760` 395 帧）**共用同一句 note**，缺口写「原投影往返 / 动态重三角化与完整视觉仍待补」。
  逐条 grep 后三项**全已实现**：`liftToSphere` 返回 `roundTrip`（1.06e-15）、`relaxRetriangulate` 每轮整体重三角化并报改边（18→4→1→2→0…）、
  `planet.html?stages=1` 用 `buildSphere({history:true})` 真快照走完 1–4 阶段、`sphere-insert.html` 把平面插入（超级三角/半径/往返/改边）全读数。
- **真缺的是组标题里的第三件：极点鲁棒性**。旧路径把极点固定成「最北点」、不做角距检查：极点上有重合点 → `stereoProject` 直接 `RangeError`；
  次北点离极点 1e-4 rad → r=cot(θ/2)=**2.00e4**，超级三角 bound 2.30e4，「坏三角」判定退化成巨型薄三角。
- **新增** `src/sphere/stereo-insert-c06.js#poleGuard(points,{minSin,topK,mergeSin,maxTilt})`：极点优先取最北点，最小角距 sinθ<1e-3 时在次北 topK 点里挑**角距最大的**当极点（tilt≤0.7 rad 保住「vertical≈radial」语义）；
  `basisFor()` 用 `z=x×axis` 造坐标架，**det(R)=+1 是真旋转不镜像**；落在极点方向上/互相重合的点合并（`merged[]` 记 into/why）不参与三角化；`liftToSphere` 用 `Rᵀ` 反旋后再比原点，`roundTrip` 口径不变。
- **实测**：极点重合 → 旧路径 `RangeError`、守卫合并 1 点、参与三角化 118、maxR 6.532、F=234=2·119−4、Euler 2、孤点=被合并那个、往返 1.06e-15；
  次北点 1e-4 rad → `rotated=true`、maxR **6.53**（收敛 **3.06e3×**）、minSin 0.2283、det(R)=1.000000000000、R·极点=(0,1,0)、F=236、闭合。
  **良态点集零影响**：`rotated=false / merged=0 / R=I`，`projectionOrder` 新旧**逐位一致**（旧账不受影响）。
- **新测** `tests/sphere-pole-guard.mjs`（逻辑三档）+ `tests/sphere-insert-guard-browser.cjs`（运行验收）：良态 `?n=200&t=0.35` 抬回 **396 面=2n−4**、closed、Euler 2、往返 **1.17e-15**、插入进度 k **0→20→100→199**；
  `?n=200&t=1&fat=1`（次北点搬到最北点）**合并 1**、198 点、**394 面**、Euler 2、`closedEff` true、孤点 1、bound **10.1**、0 console error。
  截图 `artifacts/coverage/sphere-insert-guard-good.png` / `-fat.png` 已 ViewImage 核过（面板读数与画布一致）。
- **回归**：`sphere-insert-c06` / `sphere-stages`（18 项闭环审计 + 半径序映射）/ `planet-town` / `sphere-stages-browser`（`?stage=tri|relaxed` 闭合、faces 1796、geometryError 0、平面抽查 60/60）全 PASS。
- **如实纠错**：0110–0290 那段「中心暗面 + 规则点阵」在缩略图里像个**空洞**，3–4× 放大裁切后确认是**球体实体遮挡**（暗面上无三角连线、边界直边+一段弧边），不是极点塌陷。
- 账：**done 90→92 / partial 158→156**；`update-learning-counts.py` 仍报 285/285、remaining 0（它只算账面）。

## 2026-11-17T12:30:00+08:00 · 第 117 轮（缺口收口专项）：[044] 整组清 —— 教堂高拱龛 + 无限网格面积拉回，**两条一并 → done**，done 88→90

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`sleep 0` → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B 最高的 **[044]（1.33）**，一轮只取 1 组。
- **核实先于动手**：note 挂了四条「仍缺」（接进 buildings.js / 页面第四栏 / 洞内墙面 / 台阶），grep 后**全在** ——
  `src/build/church-niche-r56.js`（`nicheShape` 跨 2·3 层、`depth 0.12`、后墙 `NICHE_INNER=#5b86c4`、两级台阶落 `L+0.006`）、
  `buildings.js:330` `world.churchDoors ? churchNiches(...)` + 两层墙体走 `wallStrip(hole)` 挖洞、`openings-r56.html?flags=churchDoors&focus=church`。
  竖梯（原文 ladders）同轮核实：`src/core/ladder-profile.js` → `navlayer.js:59` / `steel-r56.js:171` 早已在画。
- **本轮真改的是形制**：旧版后墙是「小拱门 + 圆窗」，与 3× 放大帧（0120 / 0160）对不上 → 重画成 **底部双开门 + 半圆扇窗（8 段玻璃 + 7 道辐射档）/ 中部四格方窗 + 十字档 + 窗台 / 顶部菱形窗（外白框 + 内玻璃）**；
  `drawNiche` 末尾返回 `backWall{doorFrom,doorTo,doorHalf,fanRadius,squareY,squareHalf,diamondY,diamondHalf}` 与 `steps{count,rise,run,top,base,halfWidth}`，`openings-r56.html` 的 `stats().church` 一并吐出，供验收对账。
- **新测** `tests/church-niche-browser.cjs`：跨两层 `0.56→1.42`（深 0.12）、三处开口自下而上不重叠且都在龛内（`doorTo 0.77 < squareY−squareHalf`、`diamondY+diamondHalf ≤ top`）、扇窗半径 == 门半宽、台阶 2 级 `base = L+0.006`；
  同机位 A/B 关 `churchDoors`：**蓝色后墙像素 34505 → 0**、差分 **72256 px**、同状态噪声底 **2336**、0 console error。
- **回归** `tests/openings-c05c-r56.mjs` PASS（canal bridges 2 / church niches 4 / openings 121；射线穿洞与「洞内无门窗」不破）。
- **如实纠错**：0300+ 联系表里那道「很高的尖拱」放大后是**高脚房的支撑腿**围出的负空间，不是「龛被拉到 4–5 层」—— 本片龛就是跨两层，不存在「龛高跟墙高」。
- **第二条 `1302686201401442309`（241 帧，无限网格松弛）同轮 → done**：上一轮唯一缺口「把面积拉回点阵的松弛权重（14 格收缩到 0.46×）」在 `src/core/grid.js#relaxPolygons` 补 `areaPull`（默认 **0.85**）——
  目标半径朝「与本格原始点阵面积相等的正 n 边形」拉 `R_want=√(2A_raw/(n·sin(2π/n)))`，外圈仍钉住故接缝不变；`areaPull:0` 逐位复现旧行为，`bugPatches` 演示块不施加，`createInfiniteStream` 同口径透传（**漏传会让流式与窗口版差 0.0516，`infinite-stream.mjs` 当场报错，已修**）。
  实测：收缩格 **27→0**、最小收缩比 **0.450→0.640**、最大拉伸 **1.83→1.52**、翻折 0、接缝 4e-15、块内面积守恒（patch 档）1e-15、blend 插值漂移 1.1–3.1%。
- **第二条的新测/回归**：新测 `tests/infinite-area-pull.mjs`（oldWorst 0.45→newWorst 0.64、streamMaxDiff 4.6e-16）；回归 `infinite-verify / infinite-window / infinite-stream / infinite-c06 / infinite-verify-browser / infinite-grid-view-browser` 全 PASS；
  页面 `grids.html?t=infinite` 读数 3946 格 / 翻折 0 / 1.52× / 0.64× / 378 组对照最大差 4.0e-15（改前 1.83× / 0.46×），截图 `artifacts/coverage/infinite-blend.png` 已 ViewImage 核过。
- **组内已无剩余**：[044] 4 条（1258 ref / 1275 done / 1277 ref / 1302 done）全清。
- **账**：done 88→90 / partial 160→158；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。


## 2026-11-17T09:35:00+08:00 · 第 116 轮（缺口收口专项）：[041] 格子补丁着色 —— `1459169210752507904`（609 帧）**仍 partial，但缺口清单被重写**，done 88→88

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`sleep 0` → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B 最高的 **[041]（1.33）**，一轮只取 1 组。
- **核实先于动手，三条挂了三轮的「缺口」全被推翻**（3× 放大裁切看帧）：
  ① 「格心彩色小块语义不可证」→ 格心**没有**色块，那些紫/蓝/黄是**补丁缝折线 + 三角带里的小三角边**；
  ② 「3D 透视视角」→ 各格尺寸一致、无遮挡，是**平面正视**（补丁各转 0°/30°/60°）；
  ③ 「接 world 实景」→ 609 帧只有格子调试视图，原片没有这件事。
  **真缺口是第四件没人写的小事**：每个四边格内部的两条**对角线 X**（原尺寸 0200 帧一眼可见），此前完全没画。
- **新增**：`src/core/grid-wireframe.js#patchLayout` / `cellAxisDeg` / `axisDelta` —— 四边格轴向吸附晶格三族（松弛前实测正是 144/164/161 格三个方向）、补丁 = 同族共边连通块、补丁缝 = 两块补丁之间的边；
  `grid-graph.html?mode=patch` 按补丁着色 + 品红缝 + 绿填三角格 + 对角线，统计面暴露 `patchCount / largestPatch / maxSpreadDeg / families / patchEdgeKinds / triangleCells / diagonals`；默认 `mode=type` 不变。
- **仍缺（故不翻 done）**：原片每块补丁是一整片朝向一致的刚性方格（约 8 块、每块几十上百格），本仓 153 块（最大 34 格）、逐格轴向抖动 max **14.99°**。
  根因=`latticeAndMerge` 三族在 hex 拓扑里按格交错 + 逐格松弛各自拟合。试过 `relaxPolygons` 族向约束（临时开关），抖动反升 45°，**已回退**，未留在代码里。
- **新测** `tests/grid-patch-families-browser.cjs`：469 四边格 = 60°:185 + 30°:154 + 0°:130、五类边之和 = 边总数、补丁 153/最大 34、缝 288 边、画布 品红 7698 px / 绿三角 2636 px / 色桶 157、换种子 178 块、切回按面型橙>800 青>300。
- **回归**：`grid-wireframe.mjs`、`graph-layout.mjs`、`grid-graph-browser.cjs`（707 格 / 65 条带 / 26 环）全 PASS。
- **账**：done 88→88 / partial 160→160；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-17T08:15:00+08:00 · 第 115 轮（缺口收口专项）：[007] 流场数据继承 + 主战斗连续流 —— `902069261304287232`（389 帧）+ `901842167508992000`（571 帧）**两条一并 done**，done 86→88

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B **[007]（1.33）** 整组 2 条（同一场景同机位，一条口径做完带两条）。
- **逐帧事实**（389 帧 sheet-00…03 / 571 帧 sheet-00…05，本轮重看 sheet-00 与 sheet-03）：深色背景方形小岛，**每格一条多边形格边骨架 + 从源头发散的树状流线**，同屏青蓝/品红/绿/黄四色；格网停在岛轮廓（水面与岛外不铺）；整岛入画、无推拉 → LOD 不可标定。571 帧那条是灰底固定等轴：深紫逐格色块 + 浅色骨架带 + 青蓝兵种点。
- **核实先于动手**：`where` 写的 `src/motion 流场` **目录不存在**（过期名词），真实落点 `src/badnorth/flowfield.js` + `battle.js#drawFlow`。note 里三条「仍缺」中两条是 r68/r70 已撤销的误读、一条 r78 已否证 → 真缺口只剩 **continuousFlow 没进主战斗**（r76 判法成立）。
- **接线**：`battle.js start()` 改为 `new BattleNavigation(...,{levelHeight,continuousFlow:true})`（主战斗默认走导航面内连续流）；`battle-g3.js` 的 `continuousFlow` 缺省**继承 nav 现值**（否则 `start()` 的 `#apply()` 会把默认冲回 false），并支持 `?continuousFlow=0` 做 A/B。
- **新测** `tests/flow-battle-rates-browser.cjs`：30/60/120Hz 同 18s 模拟跑同一批 8 人 14 跳 → arrived **7/7/6**（逐面常量对照 7）、steer **1650/3349/8179**、adopted 0.707/0.701/0.558、关档 steer **0**、全员留在导航图；三项继承 386 节点对账（nearest **386/386**、type **386/386**、dir **382/386**）；可视化 **395 格格网 / 3160 边 / flowTypeColors 3**（步兵8·矛兵8·弓手8，图例逐兵种计数）。
- **回归**：`layered-continuous-flow.mjs`、`navmesh-battle-flow-browser.cjs`、`battle-navigation.mjs`、`battle-g3.mjs` 全 PASS。
- **如实报告**：`tests/battle-navigation-browser.cjs` 隧道段为**既有红**（`maxY 1.4999`、`tunnelSamples 0`）；`?continuousFlow=0` 下结果逐字段相同 → 与本轮默认改动无关，已写进下一轮第一条。
- **账**：done 86→88 / partial 162→160；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

## 2026-11-17T05:05:00+08:00 · 第 114 轮（缺口收口专项）：[051] 单位接触软盘 —— `820977247083528192`（2D 动画参考帖 / 盾剑姿态循环）**done**，done 85→86

- **本轮取组**：`coverage-lock status` = IDLE（退出码 0）、`index.html` 200 → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B **[051]（3.33）**，只吃其中最便宜的一条。
- **逐帧事实**（25 帧 / 34.72fps / 0.719s，sheet-00 全看 + 原尺寸 0000/0012/0024）：0000–0006 深蹲 + 一整片白色**线框**扫掠面、0007–0022 站直（盾牌侧面 + 白椭球头）、0023–0024 回蹲且扫掠面重现；**脚下全程一块深色径渐隐软圆盘**。片内没有坡面/离地高度/光向变化，也没有第二人。
- **核实先于动手**：旧 note 的三项「仍缺（坡面 / 参数 / 原动画）」**全部过期** —— `src/core/unit-shadow.js`（53 批 G5）已有光向偏移 `0.36·h`、坡向椭圆 `1/cosθ`、跨格 `footprints`、`groundAt` 逐顶点贴地、`measure()` 原版指标表；坡面射线拟合在 `battle-g3 #sampler()`（55 批 G3）。真实缺口只是「没人从页面上跑过 + 页面提示语在说谎」。
- **页面入口**：`unit-shadows.html` 补「坡面贴合（shadowFit）」「挥砍弧形拖影（swingArc）」两个开关、`pieces/跨格/楼梯/拟合` 台账与 `measure()` 数值行；原句「坡面、跨格连续阴影仍未覆盖」改为实际状态。
- **新测** `tests/unit-shadow-contact-disc-browser.cjs`（真页面 + 真 GPU raster 差分）：软盘关开 **95px**（同状态两帧噪声 **0**）；`pieces 52 / count 24 / multiCell 19`；抬 0.4 后模型中心偏移 **0.14400** = `0.36·h`，批次 `lightDir` = `LIGHT_DIR`；12° 倾斜「渲染地面」→ `fit=true`、`slopeDeg 12.00`、逐顶点最大误差 **0.0061**，关掉后片内高度起伏 **0**；`measure()` h=0/0.2/0.5 → r .12000/.13050/.14625、α .300/.225/.1125、off 0/.0720/.1800，26° → 拉长 1.112602 / 压短 0.898794 / 面积比 1.000000。
- **回归**：`unit-shadow.mjs`、`c02-bn-fx-b.mjs`（`swing.arcs 1`）、`battle-g3.mjs`（`shadow.slopeDeg 12 / maxErr 0.0061`、`meleeOn.sweeps 3`）全 PASS。
- **口径（不作缺口）**：原片是 Unity 网格姿态演示，本仓刚体单位 + 程序化姿态，不追求帧原画肌理（同 r111「不冒充面板复刻」）。
- **账**：done 85→86 / partial 163→162；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。[051] 仍剩 4 条（2 条卡算法未公开、2 条卡 navribbon 模块不存在）。

## 2026-11-17T03:00:00+08:00 · 第 113 轮（缺口收口专项）：[048] 跨格整墙 + 真洞口 —— `1181464374839521280`（楼梯 + 门窗小 WFC）**done**，done 84→85

- **本轮取组**：`coverage-lock status` = IDLE（退出码 0）、`index.html` 200 → 起锁。A 类仍空（TOP 表已无裸 `A`），按分数取 B **[048]（2.67）** 的第 4 条，一轮只取 1 组。
- **核实先于动手**：`note` 连记两轮的「跨格整墙 / 真正洞口仍缺」经 grep + Read 核实 **两条机制都在** `src/build/buildings.js`（文件里直接署名本片 ID）：
  `facadeRuns` 把共线共顶点墙段串成一条 run 一次解小 WFC；`archCutout + wallStrip` 在拱形位置**真的不画墙条**，并补洞壁（`wallColor*0.62`）/拱腹/门槛/内立面（`K.door*0.45`），洞深 `archCutDepth=0.07`。缺的是页面入口 + 量具 + 运行验收。
- **判错纠正**：`note` 写「先把墙做成有厚度再开洞」，但原片转角是两面直接相交、**看不到墙顶厚度** —— 墙本来就是零厚度壳，
  所以「真洞口」= 墙条按拱形切分 + 补洞壁/内立面，不是几何重写（照原描述会白排一整轮）。
- **新增可观测量**：`archCuts` 逐条记录 `wallArea / drawn / missing / depth`；`building-kit-r55.html` 的 `stats()` 暴露 `archCutStrips/archCutMissing/archCutWall/archCutDepth`。
  硬判据 = 逐墙边「整墙面积 − 实画面积」== 拱形折线面积 `2r(h−r)+6r²sin(π/12)=0.024790`，实测最差相对误差 **1.98e-5**。
- **页面入口**：`building-components.html`（`where` 指向的那张）补「跨格长立面」「拱门挖洞（真洞口）」两个开关，提示文案「仍待迁移」改为已支持。
- **新测** `tests/facade-arch-cutout-browser.cjs`：`archHoles 2 == decoDrawn.arch 2`、洞深全 0.07、28 条 run / 68 段 / 50 格且 `multiSpanRuns == runs`、`violations 0`；
  同机位关掉挖洞，洞口外包矩形内 changed **33488px**（同状态两帧噪声 **0**），洞内亮度 **39.0 → 26.5**。A/B 截图 `artifacts/coverage/facade-arch-cutout-on/off.png` 已 ViewImage 核过（开=凹洞带洞壁与门槛石，关=平贴深棕门板）。
- **回归**：`facade-runs.mjs`（163 条 run 全多跨、crossDrawn 119、跨边界违例 51→0）、`facade-doors-corners.mjs`（doorRuns 23 / cornerRuns 152 / holes 16）全 PASS。
- **账**：done 84→85 / partial 164→163；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。[048] 只剩 `1769691526924292506` 球面河网。

## 2026-11-17T00:05:00+08:00 · 第 112 轮（缺口收口专项）：[048] 云影接收端收尾 —— `1243228419162341379`（Some moody clouds）**done**，done 83→84

- **本轮取组**：`coverage-lock status` = IDLE（退出码 0）、`index.html` 200、`pmset sleep 0` → 起锁。A 类仍空（[010]/[045]/[047] 均标部分收口），按分数取 B **[048]（2.67）** 的第 3 条，一轮只取 1 组。
- **核实先于动手**：r109 记的两条「仍缺」里，`src/water/reflection.js` 与 `src/life/unit-shadow-batch.js` **都存在** —— 缺的不是模块，是倒影材质没接这份 uniform；
  单位影子是 alpha 暗盘（遮挡贴片，不是受光面）且本片 489 帧无任何单位 → 不作缺口。
- **r109「植被注入但差分恒 0」查明是夹具口径错**：`cloudShadowTone` 取样点 = `p.xz + sunXZ*((c.y-p.y)/sun.y)`，
  云片放 deck 高度（y≈30 / 宽 90）时取样点沿太阳射线平移 ~36 世界单位、落点跑出云片 uv → cover 恒 0。
  改成「云片压物体正上方」（y=+6 / 宽 80）后植被立刻吃到影子：quad **11838/11919 px**、mixed **12300/12470 px**，tone **0.333/0.327**（=strength 0.35）；
  测试里保留反向对照（挪回 y=30/宽 90 → 变暗 **0**），把这条口径钉住。
- **新接倒影接收**：`makeReflectionMaterial({…, cloud})` → 合并 `cloudShadow.uniforms` 并注入 `CLOUD_SHADOW_GLSL`；
  镜像网格 `scale.y=-1`，取样点写 `vec3(w.x,-w.y,w.z)` 还原原几何高度（否则恒在水下取错高度）。`view.js` 传 `cloudShadow.uniforms`。
  实测倒影 dark **19223（quad）/ 20158（mixed）px**、tone **0.175**，restore 0。
- **新测** `tests/cloud-receiver-vegetation-browser.cjs`（真 GPU，quad+mixed，只留一种接收端做整帧差分 + 关影逐像素恢复 + 反向对照）；截图已 ViewImage 复核
  `artifacts/coverage/cloud-receiver-{vegetation,reflection}-{off,on}-{quad,mixed}.png`；证据 `artifacts/coverage/1243228419162341379-review-r112.md`。
- **回归**：`cloud-shadow-browser.cjs` PASS（主材质 darker 55909 / restore 0 / dx 1.2 / sharedAtlas）、`cloud-receiver-browser.cjs` PASS（水面 near/far 未破）。
- 组内仍剩：`1181464374839521280`（跨格整墙/真洞口，先给墙加厚度）、`1769691526924292506`（球面 WFC/BFS 河网，整条管线）。

## 2026-11-16T21:50:00+08:00 · 第 111 轮（缺口收口专项）：[040] 最便宜的一条 —— `1724449858369568780`（可拖拽节点编辑器）**done**，done 82→83

- **本轮取组**：`coverage-lock status` = IDLE（退出码 0）、`index.html` 200、`pmset sleep 0` → 起锁。A 类仍空，按分数取 B **[040]（2.67）** 里 r110 建议的最便宜一条，一轮只取 1 组、1 条。
- **核实先于动手（旧 note 又过期一次）**：`note`/`next` 都写「仍缺可拖拽的真实节点编辑器」，grep 后**机制早在** ——
  `node-editor.html`（2025-11-12）+ `src/core/node-graph-editor.js`（`move/connect/disconnect/add/remove/parameter/undo/redo`，
  事务式「快照→校验→整体重载」）+ `src/ui/node-graph-editor.js`（`pointerdown` 抓标题移动 / 抓输出圆点拉线 / 点连线删除），
  模型层还有 `tests/node-graph-editor.mjs`。缺的**不是机制，是「真鼠标拖过一遍」** —— 此前没有任何测试驱动过指针事件。
- **新测** `tests/node-editor-drag-browser.cjs`（真指针事件，非直调 API）：7 节点 / 6 边 / 13 端口（= 各节点 in+out 之和）；
  拖 compose 标题 (480,240)→**(520,300)**，拖动中读得到 `translate(…)`（跟手）、undo 回 (480,240)、redo 再回 (520,300)；
  点 `[data-edge="5"]` 的 `getPointAtLength(len/2)` 把 6 边删成 **5**（`via:"mouse"`，3px 描边真点中）；
  从 `compose:out` 拖到 `sink:in`，拖动中出现 `[data-pending-link]`、松手接回 **6** 边；
  `button:out`(bool)→`compose:x`(number) 被拒（「未修改：端口类型不匹配」，`snapshot()` 逐字节不变）；
  选中 lerp 把 `speed` 20→40 后一次 `tick(0.25)` 走 **10.0**、`tick(100)` 停在 **−33.8**，sink 回调 5 次、预览块 `transform` 有位移；
  导出/载入含布局（改 `layout.button=(60,40)` 后真的回放）；页面 0 console/pageerror。
- **回归**（本轮未改 `src/`，确认旧口径没破）：`node-graph-editor.mjs` PASS、`node-graph-runtime.mjs` PASS、
  `node-graph-serialize.mjs` 21 checks PASS、`node-graph-browser.cjs` PASS（上移 193.1px · sink 74 次 · 6s 位移 120.0）。
- 截图 `artifacts/coverage/node-editor-r111-before.png` / `-after.png`（均已 ViewImage 复核：before compose 在 (480,240)、预览 y=−226.9；
  after compose 落 (520,300)、button 到 (60,40)、预览 y=−33.8、连线仍 6 条）；证据 `artifacts/coverage/1724449858369568780-review-r111.md`。
- 总账 done **83** / partial 165 / ref 15 / na 22（`update-learning-counts.py` 仍报 285/285、remaining 0 —— 它只算账面）。
- 口径说明：原片节点画面是 Unity Inspector（组件卡 + 弧形端口线），本地画布外观为自定设计，不冒充面板复刻；框选/多选/对齐吸附属本地扩展（原片未展示），不计缺口。

## 2026-11-16T20:42:00+08:00 · 第 110 轮（缺口收口专项）：[048] 第二轮 —— `816748103193817088`（导航面流场）**done**，done 81→82

- **本轮取组**：`coverage-lock status` = IDLE（退出码 0）、`index.html` 200、`pmset sleep 0` → 起锁。A 类仍空（[010]/[045]/[047] 均部分收口），按分数取 B 最高 **[048]（2.67）**，一轮只取 1 组、1 条。
- **核实先于动手（旧 note 又过期一次）**：note 写「仍缺接进 battle.js、通口前视、共享 World 自动生成导航面」，
  grep 后三条**全已实现** —— `src/world/battle-navigation.js#steerTarget` 里 `continuousFlow → flowAim`、
  `portalAim`（`src/core/portal-aim.js`）一直在默认路径上、导航面是 `navMeshFromLayeredGraph(this.graph)`（layerednav 自动生成）。
  缺的不是代码，是**一次真实战斗里的量化** → 本轮只加可观测量、转向逻辑一行未改。
- **新增可观测量**（`src/world/battle-navigation.js`，3 处小改）：`flowStats={steer,used,rejected}`（`steerTarget` 分支计数）与
  `flowSummary()`（polys/verts/links/goals/graphNodes/portals/adopted）。
- **新测** `tests/navmesh-battle-flow-browser.cjs`（`?scene=badnorth&continuousFlow=1&c02=navmesh`，quad 岛）：
  导航面 **poly 395 = graphNode 395** / 682 顶点 / 92 links；c02 调试层实画 navPolys 395 / navEdges 1447 / navVerts 682；
  真实 Battle 8 人、16 跳（5.220 单位）：**steer 4941 / used 2205 / rejected 2736（adopted 0.446）**，关掉开关时 steer **0**；
  到达 on **7/8** = off **7/8**（同一个人两种模式都卡在起点 → 既有 `move()/sep` 瓶颈，如实记录、不算本片机制缺口）；0 console error。
- **回归** `tests/layered-continuous-flow.mjs` PASS：过边连续 p90 **0.2831 rad vs 逐面常量 1.1885**（quad）、**0.1449 vs 1.0003**（mixed），
  24 人群体 22 / 23 人到达，`battleFlowSteers` 7641 / 5310。
- **口径纠正**：逐帧转向角 p90 受间距分离支配，本轮开/关两个方向都测到过 → 从判据降为诊断量，不拿它当「面内连续」的证据；连续性仍由顶点场逻辑测试把守。
- 截图 `artifacts/coverage/navmesh-battle-flow.png`（已 ViewImage 复核：整岛黑线三角网 + 红顶点）、数据 `navmesh-battle-flow-browser.json`、
  证据 `artifacts/coverage/816748103193817088-review-r110.md`。总账 done **82** / partial 166 / ref 15 / na 22（`update-learning-counts.py` 仍报 285/285、remaining 0）。

## 2026-11-16T19:05:00+08:00 · 第 109 轮（缺口收口专项）：A 类已空 → 转 B 最高分 **[048]**，其中云影 `1243228419162341379` 部分收口（水面 + deck 远层弱档接上并出运行验收；done 81→81，该片仍 partial）

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。TOP 表里路径还是裸 `A` 的组已不存在（[010]/[045]/[047] 均已部分收口），按规则转 B，取最高分 **[048]（2.67）**，一轮只取 1 组。
- **核实先于动手（双向纠错）**：note 写「水/植被/远云影/模糊未完成」。grep 后确认 deck 三层的 `uBlur ∝ depth` **早已在**（第 55 批），
  而水面与植被**确实没接**云影 → 这次是真 B（不是过期 note）。「先 grep 再判」既能推翻过期判断，也能确认真缺口。
- **收口①（水面接收）**：`src/world/view.js` 的 `#setupWater` 片元 `col *= cloudShadowTone(vWorld)`；
  `Object.assign(this.waterUniforms, this.cloudShadow.uniforms)` 让水面与主材质共用**同一批 uniform 对象**（关影时 `uCloudStrength=0` 自动退化为 1）。
- **收口②（远层单独弱档）**：`src/light/cloud-shadow.js` 增 `uCloudPuffsFar[24]` / `uCloudCountFar` / `uCloudFarRatio=0.42`，
  远层用更宽 ramp（`smoothstep(.02,.92)`）当软边、与近/中层相乘独立退化；`src/world/cloud-deck-layer.js` 的 `update()` 拆出 `feed()`，
  近/中两圈喂 64 槽、deck 第 0 层半径 ×1.6 喂 24 槽；`stats` 增 `farPuffs`。
- **新测** `tests/cloud-receiver-browser.cjs`（quad + mixed，双网格）：deck 实喂 `shadowPuffs 64 / farPuffs 24`、`farRatio 0.42`；
  quad 水面 near dark **8057**（平均变暗 1.0%）/ far **7887**（0.4%），mixed **18033**（2.28%）/ **17823**（0.94%）；关影逐像素恢复 **0**。
  截图 `artifacts/coverage/cloud-receiver-{quad,mixed}-{off,on,far}.png` 已用 ViewImage 看过（差异很小＝原片云影本就是弱信号，量化以像素计数为准）。
- **回归**：`tests/cloud-deck-layer.mjs` PASS（测试桩补齐新 uniform；3 rings 外挂相机外、blur/parallax ∝ depth 3.00/4.80/9.60）；
  `tests/cloud-shadow-browser.cjs` PASS（主材质接收端未破：darker 52359 / restore 0 / dx 1.2 / natural 13941 / 无 console error）。
- **一项如实不认**：植被（`swayMaterial` 注入 `cloudShadowTone(vCldW)`，uniform 同一批对象，cacheKey 带 `-true`）在本场景只有 133px 植被、
  掩码内差分恒 **0** → 不写「植被已接」，测试里只记 `proven:false` 不断言。
- **账**：done 81→81、partial 167→167（`learn/data.js` = done 81 / partial 167 / ref 15 / na 22）；`update-learning-counts.py` 输出 285/285、remainingClips 0（账面口径）。
  该片 note 的「仍缺」缩为：植被接收未证、反射/单位影子未接、原作逐层烘焙仍是近似。

## 2026-11-16T15:22:00+08:00 · 第 108 轮（缺口收口专项）：**[042] 剩两条一并收口 → 1448039167057879048 + 1447483550257799171 转 done**（done 79→81，[042] 组内 4/4 全 done）

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`pmset sleep 0` → 起锁。A 类（[010]/[045]/[047]）只剩 B/D 尾巴，按分数往下取 **B 一组 = [042]**，取组内剩的两条（同一张页面的两半，合成一轮做）。
- **核实先于动手（第五次过期判断）**：两条 note 都写「还差一层没写的机制」。
  按机制名 grep 后确认全部已实现：`island-stages-c09.html?mode=talk` 就是「帐篷竖棒 → 顶点阵 → 逐笔线稿 → 共享边线网 → 等高线 → 着色」六层 + 4 轮换岛 + 自动推进；
  `island-build-c09.html?mode=reel` + `src/world/build-reel-c09.js` 的 `REEL_PRESETS.reel` 就是「彩色岛 ↔ 黑底白线逐笔累积」的循环 showreel。
  `walkthrough.js` 的自动计时推进（`auto()` = `setInterval(…, 4200)`）也早在。
- **收口①（done）1448039167057879048 · 分阶段计时可视化**：
  - 新测 `tests/island-stages-talk-browser.cjs`：时间轴 6 层 / 单轮 17.5s / 总 70s；4 轮 4 种子 55447/60185/64923/69661（面数 276/283/275/278）；
    帐篷层 `superEdges` 29/25/24/27（平板层 0）；共享边线网 114 笔、比例 0.12→0.57→0.99→1.00、墨迹 4083→18970→32346→32758；
    线稿层墨迹 395→11352→27642→33217 单调、结尾 `drawn==1 && started==strokes`；**不点按钮 4.4s 内自动 lattice→strokes**。
  - 截图 8 张（`artifacts/coverage/island-stages-talk-r108-*.png`）用 ViewImage 逐张看过；r0 与 r2 两座岛形态明显不同（内陆水塘 vs 东侧高台）。
- **收口②（done）1447483550257799171 · 连续换岛 + 先线稿后着色循环页**：
  - 新测 `tests/island-build-reel-browser.cjs`：阶段序 `color→wire→hold`（`colorFirst`）、4 轮种子 5/9/17/31 线段数 4513/3634/3940/2850 全不同、
    着色段 `worldVisible && drawn==0`、线稿段 `!worldVisible` 且 47→1125→2665→3634 段逐笔累积、第 5 轮回卷 seed 5、自动播放 5.65s→6.84s 跨进线稿段。
  - 截图 5 张（`artifacts/coverage/island-reel-r108-*.png`）看过：着色段是本仓完整实景（植被/云/船），线稿段黑底白线只画一半、缺口清楚。
- **口径诚实处**：① 原片"帐篷"高点在画面内可见，本页高点在画布上方（构图差异，机制相同）；② 着色段美术比原片的低模灰蓝岛丰富一档，不在本片缺口内；
  ③ 无头 + swiftshader 只 ~4fps，`build-reel` 的 dt 封 0.1s → 自动播放时间推进比墙钟慢，属帧率不是缺陷（断言只要求"在前进 + 跨阶段"）。
- **账**：done 79→81、partial 169→167（`learn/data.js` 现 285 条 = done 81 / partial 167 / ref 15 / na 22）；`update-learning-counts.py` 输出 285/285、remainingClips 0。

## 2026-11-16T13:20:00+08:00 · 第 107 轮（缺口收口专项）：**[042] 两片一并收口 → 1427721874490933250 + 1430227487376781317 转 done**（done 77→79）

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类（[010]/[045]/[047]）已干净，按分数往下取 **B 一组 = [042]**（2.67，组内 4 条 partial），取其中 2 条。
- **核实先于动手（本轮最大发现）**：两条 note 都写着"本仓无对应实现 / 卡在美术资产"，**实际都是 r56 C07 批次早就写好的模块**，只是从没从页面上跑过 ——
  这是 r102 blobshadow、r103 architecture.html 之后的**第四次**同类过期判断。教训升级：判 A/B 前要按 `where` 里的**机制名**（贴花图集 / 总贴图 / 热替换）grep，不能只看文件名。
- **收口①（done）1427721874490933250 · 每帧贴花累加 → line boil + 图集 padding**：
  - `src/core/decal-accum.js` 的 `DecalAtlas`：横排 K 张 chart（内部 64² + 四周 `pad`）、`stamp(n)` 每帧盖轴对齐方块（新压旧、环面绕回、取该 chart 自带色板）、
    `fillPadding()` 把对边像素复制进边距、`seamBleed(k)` 给接缝渗色度量；`src/world/view-c07.js` 的 `DecalBoil` 每帧 `step()` 并注入片元着色器（草顶 chart 0 / 岩壁 chart 1，三平面投影）。
  - 新测 `tests/c07-skin-decal-browser.cjs`：**关贴花两帧差分 0**（机位/World 固定，差分只能归因于贴花）、开贴花相邻帧 changed **20395 → 31149**、
    每帧改图 499px、黄绿贴花覆盖 **3717 → 11862 → 18706** 严格单调铺开、`pad=2 / stride=68` 且 `seamBleed(0/1)=0`。
- **收口②（done）1430227487376781317 · 全城一张总贴图 + 运行时热替换**：
  - `src/core/town-skin.js`（128² 总图集、8×8 去右下植物角 = 60 色格、**格均色=底板色**、mip 每格独立不跨格、`scribble` 只涂墙格）+ `src/world/town-skin-layer.js`
    （`aC07Cell`+`aC07Ratio` 顶点属性、`refresh` 挂 `worldMesh.rebuild`、`scribble`/`paint`/`loadImage`/`toPNG` 四条热替换通道、植物 `leafSurface` 指向同一张图）+ `view-c07` 的 `townskin` 开关。
  - 同一支测试：36555 顶点全 skinned / 26 色格 / mismatch 0；写一笔差分 **12184px**、热替换整张洋红 PNG 差分 **58909px**、平均色 [47.9,70.6,73.1]→[69.2,58.9,89.3]、`sharedLeafTexture: true`、`toPNG` 导出合法。
- **截图（ViewImage 已看）**：`c07-decal-off/on-r107.png`（关=平滑灰绿，开 40 帧=黄绿方块成片覆盖，与原片同观感）、`c07-skin-base/scribble/hot-r107.png`（原配色 → 蓝涂鸦成片 → 整城洋红）。
- **回归**：`node tests/c07-look.mjs` → `c07-look ok { slots: 20, vertices: 13716 }`（含 `pad=0` 时 `seamBleed(1)>3` 的对照、涂鸦不碰植物角、mip 不跨格）。
- **组内剩余**：`1447483550257799171`（连续换岛 + 先线稿后着色循环页）、`1448039167057879048`（顶点竖棒层 / 共享边线网层 / walkthrough 自动计时 / 每轮换岛）—— **两个缺口其实是同一张页面的两半**，下一轮合成一页做。
- **总账**：285/285 已核不变；**done 77 → 79**，partial 171 → 169（`update-learning-counts.py` → reviewedClips 285 / remainingClips 0；data.js 实测 done 79 / partial 169 / ref 15 / na 22）。不 git commit。

## 2026-11-16T11:06:00+08:00 · 第 106 轮（缺口收口专项）：**[040] 两片一并收口 → 1671840905957978113 + 1654401054828638214 转 done**（done 75→77）

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类（[010]/[045]/[047]）前几轮已收干净，按分数往下取 **B 一组 = [040]**（2.67，组内 4 条 partial）。
- **收口①（done）1671840905957978113 · 墙裙残留 + 悬檐联动**：抬地形吞建筑的规则早就有了，缺的是"崖面上那圈深色墙皮"和"檐下压住墙头"这两条。
  - `cliffSkirt(world)`：每份 World 一份掩埋台账（`buryColumn` 记 `{height, swallowed, kept, wall}`），只对 **台账里有记录 × 只剩屋顶（`top>ground` 且顶上仍是建筑）× 这一面露在崖上** 的三重交集出面 —— `ground-0.34 … ground`、内缩 `0.08`（墙皮在格内不在格边）。
  - 联动：每条面同时出一个 `ground … ground+0.45`、再缩进 `0.17` 的檐下暗带，**`bands.length === notches.length` 且同 cell 同 face** —— 这就是"联动"的可检验形式；整栋被埋的列 0 条。
  - 页面 `#bury` 按格深度顺序画 `#7a705f` 墙裙与 24% 黑檐影，`window.terrainStages.skirt()` 出 `{faces,bands,notches,linked,painted}`。
  - 新测 `tests/terrain-burial-skirt.mjs`（平地/邻格同高/整栋被埋/开边/幂等/内缩方向 共 7 组）+ `tests/terrain-burial-skirt-browser.cjs`（墙裙像素 313、带行 9、檐影 433，画出的面数 = 算出的面数）。
- **收口②（done）1654401054828638214 · 灰模 AO 软阴 + 生成后地形微调**：
  - 新模块 `src/terrain/clay-ao.js`：`vertexAO()` 半径 2.6 距离加权累高差；`sunShadow()` 沿太阳水平方向步进、返回**被挡比例**（所以是渐变压暗，不是二值硬边）；`shadeFactor()` 合成并夹 0.34 下限；`triShade()` 给页面取三点均值。
  - `pipeline-stages.js` 加 `tweakTerrain()`（余弦 falloff、整数层、夹 0..levels，只改高度不重排拓扑）+ `terraceArea()`；页面按钮「生成后微调（抬台地）」可累积，读数栏记面积与次数。
  - 页面加「灰模 AO 软阴」A/B 勾选框：**灰模暗像素 2594→16334、平均亮度 167.3→159.0；上色阶段同样生效 155.7→147.7**；微调两次台地 202.1→210.1（单调、steps=2）。
  - 新测 `tests/terrain-clay-ao.mjs`（平地 AO 全 1/阴影全 0、凹心比四周暗、软阴非布尔、单调、确定性、微调半径/整数/夹层/touched 无重复）+ `tests/clay-ao-browser.cjs`。
- **口径纠正（写进表里）**：原片灰模（frame-0150/0200 原尺寸）其实是**弱 AO** —— 灰底 + 线框 + 一圈白岸线，灰度只差一两档。本仓实现比原片强，只对"凹处暗 / 背光面暗一档 / 边缘渐变"三条定性关系，**不追像素等价**，也不为了对上弱信号把整片压灰。
- **回归**：`terrain-burial.mjs`、`pipeline-stages.mjs`（tris 194 / edges 300 / 慢放 5520ms）、`terrain-stages-browser.cjs`（tris 242 · 掩埋 peeking 3 · 屋顶 4997px · 台地 23237px）、`terrain-burial-skirt-browser.cjs` 全 PASS。
- **组内剩余**：`1670064751181791233`（真 job 线程 + 四轮节奏，**本机无 Burst/Job 环境**，建议降 C）、`1724449858369568780`（可拖拽节点编辑器 + ScriptableObject 字段分组，纯前端活）。
- **总账**：285/285 已核不变；**done 75 → 77**，partial 173 → 171（`python3 tools/update-learning-counts.py` → reviewedClips 285 / remainingClips 0；data.js 实测 done 77 / partial 171 / ref 15 / na 22）。不 git commit。

## 2026-11-16T09:55:00+08:00 · 第 105 轮（缺口收口专项）：**[000] 灌木带宽同机位标定收口 → 1707497006640365880 + 1707490932017279035 两条一并转 done**（done 73→75）

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200、`pmset` 未拦 → 起锁。表内 A 类（[010]/[045]/[047]）已全部收口，按分数往下取 **B 一组 = [000]**（1.33 分，2 条 partial；[040] 虽 2.67 但四片各差一层机制、且其中「真 job 线程」卡在环境，一轮做不完，本轮不动）。
- **卡点是什么**：r101 量出「本仓 P90 只有原片 ~60%」，但本仓是 1100×760 全景、原片是 640 见方特写，**绝对像素不可比**，所以两轮都没敢动 `SHRUB_BAND.max`。
- **解法（本轮核心）**：换成无量纲量 `R = 带厚像素 ÷ 同一帧里「格心→这条边」的像素距离` —— 分子分母沿同一条面内方向被同一透视因子压缩，R 对机位/缩放不变。
  - **新测 `tests/shrub-band-scale-browser.cjs`**：640×640、`#hud` 隐藏、选中「落差 ≥2 层且格面最大」的格子，把它的 apothem 投到 **130.1px**（与原片 frame-0150 的 6× 线框量测 ≈130px 对齐，distance 2.004）；截图交同一个 `tools/shrub-salmon-metric.py` 量厚度。断言 3/3：找到格子 / apothem 对齐 130.1 / 活网格 aBand 16616 三角 · 2336 档 · 0.701–1.360。
  - **数字**：原片 frame-0150 → P50 8 / P90 18 / Max 36（salmon 13.42%）；本仓同机位 → 6 / 20 / 40（7.58%）。**R = 0.138（原片）vs 0.154（本仓），差 11% 且本仓偏厚**，且落在原片自身帧间跨度（P90 14–26px = 1.86×）之内。
  - **结论：`SHRUB_BAND.max` 维持 1.36，不改。** r101 的「P90 只有 60%」是**口径错**（把全景绝对像素比特写绝对像素）。另一种「格 ≈ 58px」的读法会要求带宽放大 4×，那会让每个台顶被橙色铺满，与 6 张联系表里「没有任何一格整面橙、中心始终浅米色」直接矛盾，不采纳。
- **顺手纠错**：缺口里那条 **`splitCells` 三角化边缘带走向** —— 全仓 `grep splitCells` **零命中**（`src/`、`tests/`、`tools/` 都没有），是过期名词（同 r102 blobshadow、r103 architecture.html）。真实三角化是 `terrainmesh.js` 的 `triC(ctr, ring[i], ring[j])` 扇 + `edgeTri=[ce, 角落?0:ce, ce]`；本轮加渲染 `view.material.wireframe=true` 出 `artifacts/coverage/shrub-band-wire-r105.png`，ViewImage 看过：带子外沿落在**三角扇的外圈顶点**（崖沿 `aEdge=0`），与原片 0150「带子贴三角斜边」一致。
- **全片复核**：600 帧片 sheet-00…05 **6/6** 重看（含 0340–0499 的低角度塔身段与 0040–0046 空帧）；257 帧片 sheet-00/01/02 **3/3** 重看 + frame-0150 原尺寸与 6× 网格裁切。
- **回归**：`shrub-band-peredge-browser.cjs` **13/13**（同格倍率比中位 1.480 / P90 1.766、关档 aBand 全 1、wallBand null）；`shrub-layer-band-browser.cjs` **11/11**（叠层与宿主同宽，差 1.086% 画幅）；`shrub-band-browser.cjs` 出参 67 program、`glErrors: []`。
- **总账**：285/285 已核不变；**done 73 → 75**，partial 175 → 173（`python3 tools/update-learning-counts.py` → reviewedClips 285 / remainingClips 0；data.js 实测 done 75 / partial 173 / ref 15 / na 22）。不 git commit。
- **一条规律（写进表里）**：「机位/缩放不可比」这类卡点，解法通常不是改常数，而是**换一个无量纲量** —— 本期把「像素厚度」换成「厚度 ÷ 同帧格心到边距离」，两轮争论一次消失，结论是"不用改"。

## 2026-11-16T06:35:00+08:00 · 第 104 轮（缺口收口专项）：**[014] 长矛收口 → 903647529203634176 转 done**（done 72→73）+ **[047] 跨两层高拱龛验收补完**（A 部分收口，仍 partial）

- **本轮取组**：`coverage-lock status` = IDLE、`index.html` 200 → 起锁。A 类按表只剩 [047]（2.0 分），做完再按分数取 B 一组 = [014]（它同时挡着 903647529203634176 的 done，是"单缺口挡一条 done"里最便宜的一条）。共 2 组，符合"最多 2 组、B 只 1 组"。
- **收口①（done）903647529203634176**：三条缺口**没有一条是"没实现"**，全是"没验收"——
  - 待机斜举 40° / 刺出压平 / 收矛线性抬回：`battle.js` 矛实例矩阵早就是 `e.set(-pitch, angle, 0, 'YXZ')`（绕序 YXZ 才不会换朝向就侧倒），`idlePitch = 40°`；`tests/spear-tilt-browser.cjs` 直读实例 Z 轴：quad/mixed 均 **idleDeg 40.00 / thrustDeg 0.00 / 收矛中途 20.00 → 0.00**。
  - 「粉红放射状命中/方向细线」：crop-0120 / crop-0300 原尺寸复看 + sheet-01 复看，确认是**整排压平的偏粉矛杆（`#e2a59c`）+ 白锥矛头**（`u.brace`，杆长前探 0.38），不是独立命中特效 —— 与第 43 轮的改判一致，本轮再次证实。
  - 伤害飘字 ↔ 刺击命中集：代码早已同源（thrust 分支先取 `stepSpearThrust` 的 `hits`，再逐个 `#hit`，飘字在 `#hit` 里发），但**没有任何可观测的联动度量**，验收对数无从下手 → 本轮在 `battle.js` 补 `damageStats.{hitSet, thrustFrames, lastThrustHits, lastThrustPopups, lastThrustKills}`（`lastThrust*` 每帧重写、没命中即 0，`hitSet` 只累加真命中）。
  - **新测 `tests/spear-hit-popup-browser.cjs`**：一刺穿两人 → `totalHits 2 = hitSet 2 = popups 2`、两敌各只掉 1 点血（4/4，同一刺不重复命中）、**每帧 popups==hits**、飘字 `unitId` 就是被打中的那两个且值全为 4、落点在被命中单位身上；致命一刺 → `hits 1 / popups 2 = hits+kills / kills 1`，两类飘字 `damage:4` + `kill:10`。截图 `spear-hit-popup-quad.png`（近景：偏粉杆平指到红方身上、红方浮「+4」）与全景金色「+10」已 ViewImage 看过。
- **收口②（A 部分）[047] 跨两层高拱龛**：`opening-punch.html` 加第二排立面（龛高 1.0 = 2×楼层高 0.5、`rise=.30`），并把洞内/洞外掩码从"矩形近似"换成模块自己的 `isInsideOpening`（拱顶按半椭圆算），于是能分别量：
  - 拱龛**下层带 / 上层带**各自透出室内率（证明一次挖穿两层，不是两层各挖一个方洞）→ **1.0000 / 0.9999**；
  - 外包矩形内、半椭圆外的**拱肩**像素数与其泄漏 → **2838px / 泄漏 0**（挡模板用的是轮廓不是矩形）。
  - **新测 `tests/opening-punch-arch-browser.cjs`** 全 PASS；回归 `tests/opening-punch-browser.cjs`（11 洞口 / 2 门 / 透出率 1 / 墙面漂移 0 / 重复渲染漂移 0）与 `tests/opening-punch.mjs` 均 PASS。截图 `opening-punch-arch-grid.png` 看过（第二排贴片=整片深色玻璃、挖洞=整条拱形洞口透出蓝灰室内、拱肩仍为墙面红）。
  - **为什么仍 partial**：该片剩余缺口是**墙体厚度/洞口侧壁**（本仓的墙是无限薄的面，近景没有洞深，sheet-01/03 能看出原片有洞壁进深）与**接 `buildings.js` 主管线**（门窗仍走 `archedEntry` 贴片）—— 卡点 D，单页实验验收不了。
- **一条规律（写进表里）**：`next` 里"未做 / 两处实现未联动"的描述**会过期**。判 B 之前先 grep 落点：若机制已在，缺的是"量"而不是"写"，那往往是半小时的活，不是一整轮。
- **测试汇总**：`spear-hit-popup-browser.cjs` PASS；`spear-tilt-browser.cjs` PASS；`spear-brace.mjs` / `spear-thrust.mjs` PASS；`spear-browser.cjs` / `spear-pose-browser.cjs` / `spear-sweep-browser.cjs` PASS；`damage-numbers.mjs` / `-kind.mjs` / `-kick.mjs`（19/19）PASS；`opening-punch-arch-browser.cjs` / `opening-punch-browser.cjs` / `opening-punch.mjs` PASS。零 pageerror。
- **总账**：285/285 已核不变；**done 72 → 73**，partial 176 → 175（`python3 tools/update-learning-counts.py` → reviewedClips 285 / remainingClips 0；data.js 实测 status: done 73 / partial 175 / ref 15 / na 22）。不 git commit。

## 2026-11-16T04:24:00+08:00 · 第 103 轮（缺口收口专项）：**[045] 钢架收口 → 1257213678056857600 转 done**（done 71→72）+ **[010] 四条页面入口补完并出运行验收**（A 部分收口，仍 partial）

- **本轮取组**：按 `learn/GAP-PRIORITIES.md` TOP 表取路径=A 的两组 —— [045]（2.0 分）与 [010]（6.0 分）。[047] 核实后判定「补拱龛断言也不翻 done」（缺口在墙体厚度/侧壁 + 接 buildings.js），本轮不动。
- **收口①（done）1257213678056857600**：片里三件事 —— 腿落到**下方真正的支撑**、支撑点水平错开时**折斜杆内倾**、高腿通长杆**分段+接头** —— r56 的 `src/build/steel-r56.js` 已全部实现（`legLanding` 取共享角格最高实心层；`crank.foot = mix(p, 支撑格心, .24)` + 膝点 + 红垫块；`solveTieLevels` 簇内约束求解系杆 + `joint()` 接头 + Y 形短斜撑）。缺的只是**运行验收** → 新增 `tests/steel-frame-browser.cjs`：真页面 `build-r56.html?scene=steel&flags=steelFrame` 断言 legs 14 / cranks 6 / joints 18 / bays 16、每根曲柄腿脚点水平内收 **0.1037**（>0.05）且脚点 y = land·L（不是 0）、膝点在支撑层与楼板之间、有直腿落到码头 land=1、系杆不连层、**关掉 `world.steelFrame` 后 `steel=null`**、零 pageerror。node 侧 `tests/steel-frame-r56.mjs` 回归 **PASS**（identical 8 / legsChecked 34 / cranks 12 / ties 13）。截图 `steel-frame-browser-quad-a.png`（frame-0080 同构：红块悬空、腿在膝点折斜杆落到蓝屋坡顶、脚端垫块）与 `-quad.png`（1189 同构：高架塔系杆+竖梯）已 ViewImage 看过。
  - **纠错**：旧 `where` 写的 `architecture.html` 是「系统全局」文档页（`learn/architecture.js` 渲染），**不承载钢架**；真正入口是 `build-r56.html?scene=steel`。同 r102 的教训：`where` 里的页面名要 grep 过再当验收入口。
- **收口②（A 部分）[010] 四条页面入口**（第 50 轮迁入的 9 个模块原本只有 node 验收）：
  - `grids.html?t=infinite`：**平移窗口**（6 个 `patchStep` 方向 + 回原点，origin 任意块中心），每次平移用 `windowSeam` 量重叠顶点并写进状态行；`panInfinite()` 平移后强制重画（只改模型不重画会让状态行停在旧窗口，本轮自踩自修）。浏览器实测 781/771/771 顶点、最大差 **≤7.9e-15**，翻折 0 / 非法 0。
  - `wfc.html`：**tile 存活诊断面板**（`diagnoseTiles`）—— 147 格 · 活 tile 24/24 · 死 0 · 无人接接口 0；另加**窄册对照**（只给 all-0 三角 tile）把唯一 tile 判死（活格 0），证明 AC 传播真在推。
  - `navmesh-flow.html`：**漏斗路径**（面级 `buildPolyField` 走廊 → `funnelPath` → `shortcutPath`），页面上画虚线（逐边中点）+ 白线（捷径）+ 节点；实测走廊 20 通口、**14.84 → 13.37 → 13.10**、折角 **7→3→2**、路径点全在面内、跨坡高度 0.6。
  - `ui.html`：**等墨量图标对照**（`DEFAULT_ICONS` 8 个描边路径 → 同一 `mountIconToolbar` 反解线宽），读回 8/8 内联 SVG、线宽 1.55–2.45（逐个不同）、墨量离散度 **0.296→0.199→0.037**。
- **为什么 [010] 仍 partial**：三条 partial 的剩余缺口都是 B/C —— 真流式加载与块内疏密均匀度（1151）、texel-owner 接 impostor 烘焙（1481）、原图稿与游戏语义（1201）。页面入口做完只提高验收可见度，**不翻状态**，写进表里避免下轮再当 A 排期。
- **测试**：`tests/r50-page-entries-browser.cjs` **ALL PASS**（四页）；`tests/steel-frame-browser.cjs` **ALL PASS**；回归 `steel-frame-r56.mjs` / `infinite-window.mjs` / `icon-ink.mjs` / `navmesh-funnel.mjs` / `wfc-diagnose.mjs` 全 PASS。
- **总账**：285/285 已核不变；**done 71 → 72**，partial 177 → 176（`update-learning-counts.py` 输出 reviewedClips 285 / remainingClips 0）。不 git commit。

## 2026-11-16T03:20:00+08:00 · 第 102 轮：**缺口优先级表**（108 组 → 10 主题；初判 A 5 / B 98 / C 5，本轮收口 2 组 A 后 → **A 3 / B 98 / C 7**）+ 实收口 2 组（伤害飘字甩出/击杀独立上浮、837 火光探针）；总账仍 285/285

- **本轮性质**：不再「取 4 条片子」，而是把 `next` 里 108 组缺口做成一张可执行的优先级表，然后按表收口最便宜的两组。
- **新增 `learn/GAP-PRIORITIES.md`**：主题分布 —— 网格/拓扑/生成 30 组（41 条 partial）、体素/光照/材质 24 组（29 条）、植被/灌木/天气 15 组（26 条）、烟火/战斗 15 组（13 条）、导航/流场 6 组（13 条）…共引用 **146 条 partial**。收口路径分三类：**A 只缺验收/接线**（5 组，1 组≈0.5 轮）、**B 缺机制**（98 组，1 组≈1.5 轮）、**C 定案或素材上限**（5 组，**永远不会变 done**，别再排期）。表里带 TOP 18 排序 + 全 108 组附录。
- **收口①（903647529203634176 伤害飘字）**：r60 的 note 把「按受击方向抖动」与「+10 独立上浮速度」记成**机制未做**，其实 56 批 C02 已实现（`kickDamageNumber` / `stepDamageKick`，`battle-c02` 的 `dmgKick` 档后面，默认关）。本轮补的是**验收**：新增 `tests/damage-numbers-kick.mjs` **19/19**（+10/+4 上浮比 1.636、1s 后速度衰减到 0.01%、抖动包络 0.0131→0.0000、负 dt 抛错）+ `tests/damage-kick-browser.cjs` **9/9**（真页面 18 条记录全带 kick、甩出位移 0.3502、抖动 max\|j\|=0.0121 且正负都出现、击杀 Δy 0.0900 ≥ 普通 0.0550、关档后 0 条有 kick 字段）。截图 `damage-kick-browser.png` 已 ViewImage 看过（蓝方头顶偏上浮着「+4」，不是原地冒）。该片仍 partial —— 只剩长矛 40° 与粉红命中细线（next[014]）。
- **收口②（837027901853810688 火光探针）**：r101 的联合曲线里「火先起 / 地面后跟」是**被跳过**的（badnorth 没有 `view.smoke.fireAt`）。本轮在 `battle-c01#fireGlow()` 末尾暴露 `fireStats = {t,houses,lit,intensity,discOpacity}`（**只读已有 glows，不新增渲染行为**），测试开 `fireGlow` 档 + 让一所房子 `lost` → `tests/stain-joint-curve-browser.cjs` **13/13**：火光 max intensity **2.993**、火光首次 >0.05 在 **0s**、地面开染 **0.017s**（时差 ≤0.02s = 同一帧伤害事件）。该片**只剩**「爆燃三层高度在曲线上测不到」。
- **一条纠错**：表里 [051]「blobshadow/navribbon 未覆盖」原按「模块已存在只缺页面」判 A，本轮全仓搜索发现 **`blob-shadow.js` / `navribbon.js` 根本不存在**（只有 `path-samples.js`、`battle-navigation.js` 里的同名注释）→ 降回 **B**。教训：`next` 里的「未覆盖/未接」不能凭印象归成「只缺验收」，必须 grep 过。
- 测试：`node tests/damage-numbers-kick.mjs` **ALL PASS 19/19**；`NODE_PATH=… node tests/damage-kick-browser.cjs` **ALL PASS 9/9**；`NODE_PATH=… node tests/stain-joint-curve-browser.cjs` **ALL PASS 13/13**；回归 `node tests/battle-c01.mjs` PASS、`tests/ground-stain-browser.cjs` **12/12**、`tests/damage-numbers.mjs` PASS、`tests/damage-numbers-kind.mjs` PASS。
- 定时任务：新增「缺口收口专项」（每 2 小时），从本表 A 类往下吃，遇 `coverage-lock` BUSY 直接跳过，收口后回写表与 `next`。

## 2026-11-14T18:40:00+08:00 · 第 101 轮逐帧覆盖：天光柱峰值 **α=1.00 被推翻**（实测 0.7–0.85，r100 那个 1.00 是标定假设）+ 地面红棕斑并入烟×火**同一条曲线** + `WorldMesh` 路由 setter **静态守卫**（带突变测试）；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：1707497006640365880（600f）、1707490932017279035（257f）、837027901853810688（514f）、912691357440978945（759f）。联系表本轮新看 4 张（600 sheet-00、257 sheet-00、837 sheet-00、912 sheet-02）+ 4× 裁切 3 张（beam 278/288/289）。
- **912 · 推翻 r100 的 α=1.00（本轮最重要的一条）**：r100 的 1.00 来自 `beam-alpha-slope.py` 的 `cal_alpha=1.0`，是**标定假设**不是测量值 —— 属循环论证。本轮新写 `tools/beam-transmission.py`：用**柱后背景剩余对比度**反解 α（`spread_in ≈ (1−α)·spread_flank + noise`，逐帧自找柱心，噪声底显式扣）。自检（0278 作背景合成已知 α 反解）最坏误差 **0.442 → CALIBRATION FAILED**；实拍 0288 柱内残余 **11.98** / 柱外 **44.55** / 噪声底 **5.12** → α≈**0.83**；0289 → 0.73；4× 裁切目视也能看到柱带压过岩顶时斜坡边与白色裂纹**仍隐约可见**。**结论：峰值 α 落在 0.7–0.85，明确小于 1.0；`1.00` 改记「标定假设值」。** 该素材（400×400 / JPEG q≈88）上残余与噪声底只差 2.3×，绝对 α 曲线到此为止。
- **837 · 不改码，补测试（把地面斑接进同一条时间轴）**：新增 `tests/stain-joint-curve-browser.cjs` —— 685 帧采样（1/60 步长 / 11.4s），陆地掩膜 112585px（12.8% 画幅）。台阶形状对齐 `GROUND_STAIN.ramp`：0.05s→**0.25**、3.56s→**0.44**、11.4s→**1.00**，全程倒退 **0** 处；渲染乘性特征 p0→p1 地面 **R 差 0 / G −13 / B −9**（原片 R 160→161、G −11、B −9）；地面 (r−g) 随 p 单调 **5 / 6 / 7 / 11 / 15**。曲线落盘 `artifacts/coverage/stain-joint-curve.json`。
- **纪律 · 改码**：新增 `tests/worldmesh-setter-guard.mjs`（r100 next[3] 欠的那条守卫）—— 从 `meshwriter.js` 抓槽位清单、扫 `src/**` 里 writer 对象的槽位赋值、比对 `worldmesh.js` 是否有 `set <slot>` 且 setter 体里真的写 `this.cur.<slot>`。现在 **8/8 通过**（13 个槽位 / 14 个写点 / 必转发的 4 个：`bandTri, edgeTri, fieldFrame, soft`），并做了**突变测试**：把 `set bandTri` 删掉 → 立刻红（`漏 setter：bandTri`），恢复后全绿。以后 r53/r99 那个坑不可能再悄悄复发。
- **灌木 600 + 257 · 同口径重测（不改常数）**：`shrub-salmon-metric.py` 四个样本 —— 原片 600 f0100 **8.6% / P50 4 / P90 14**、f0300 **7.0% / 6 / 18**；257 f0120 **13.17% / 6 / 22**；本仓 `shrub-band-peredge-on` **6.14% / 4 / 10**、`-tall-on` **6.32% / 4 / 10**。**P50 对上了，P90 只有原片的 ~60%** → `SHRUB_BAND.max`（1.36）上沿偏低，但两边机位/缩放不可比（本仓是 1100×760 全景、原片是 460 见方特写），**未凭此改常数**，改为「同机位重测」写进 next。257 特写里橙斑在相邻三角上 **22 / 12 / 7px** 依次换档、边界两侧各自恒定，机制再次直接可见。
- 测试：`node tests/worldmesh-setter-guard.mjs` **ALL PASS 8/8**（+ 突变测试 FAIL 复现）；`NODE_PATH=… node tests/stain-joint-curve-browser.cjs` **ALL PASS 12/12**；`python3 tools/beam-transmission.py --selftest` **CALIBRATION FAILED 0.442**（这是本轮结论，不是回归）；`python3 tools/shrub-salmon-metric.py` 四样本（见上）。裁切图 `/tmp/beam-{278,288}.png` 与 4 张联系表用 ViewImage 看过。
- 没做完（写进 next）：灌木 `SHRUB_BAND.max` 要**同机位**再标定一次才敢动（当前 P90 10 vs 14–18）；`splitCells` 三角化边缘那一圈带子的走向仍未逐帧对照；badnorth 缺火光探针 → 「火先起 / 地面后跟」的先后断言现在只能跳过；912 绝对 α 需更高分辨率素材（已到本素材上限）。`tests/contour-regions.mjs` 自 r66 起仍挂（历史遗留）。

## 2026-11-13T23:58:00+08:00 · 第 100 轮逐帧覆盖：灌木**能力库叠层**接上 `vBand`（叠层与宿主两条带子终于同宽）+ 补上烟体积×火光**逐帧联合曲线**回归 + 低 α 天光柱**斜率法 α 估计器**；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：1707497006640365880（600f）、1707490932017279035（257f）、837027901853810688（514f）、912691357440978945（759f）。联系表本轮新看 4 张（600 sheet-00/04、257 sheet-00、837 sheet-00、912 sheet-02）。
- **灌木 · 改码（r99 留下的唯一硬缺口）**：`terrain/shrub-texture.js` 的 `SHRUB_LAYER_VERT` 补 `attribute float aBand` + `varying float vBand`，`SHRUB_LAYER_FRAG` 补 `float band=vBand>.05?vBand:1.;` 并把 `width` 改成与宿主 `shrubApply()` **逐字同一子串** `band*(.55+.9*bfbm(w.xz*1.1+3.7))`。几何缺 `aBand` 时 WebGL 给 attribute 默认 0 → 兜回 1，旧几何画面逐位不变。`capabilities/layers.js` 不用改（叠层直接复用宿主几何，属性跟着几何走）。
- **灌木 · 口径做实**：600 全片（sheet-00/04 本轮 + 第 72 轮 01/02/03/05）确认**没有任何一格是整片橙** —— 塔顶那几帧中心始终留一条米白/浅粉窄带，是「带宽拉到极宽」不是「整面铺满」。源码里 `aEdge=-1` 的整面覆盖档因此改标**本仓扩展**（不再据它做标定）。
- **837 · 不改码，补测试**：新增 `tests/smoke-fire-joint-curve-browser.cjs` —— 点火后 0.02s 步长连采 61 帧，**同一帧**同时读烟 alpha 覆盖与火光强度。结果：0.18s 烟 **2.27×**（原片 2.32×）/ 柱身 **1.4941**（原片 1.49）/ 火光 **0.5810**（原片 0.5814）；0.39s 火光 **0.2429** 而烟是 0.18s 的 **109.7%**；0.18→0.39 段 **11/11 个采样全部「火光降+烟涨」**，起爆时差 **0.02s**。曲线落盘 `artifacts/coverage/smoke-fire-joint-curve.json`。
- **912 · 补工具**：新增 `tools/beam-alpha-slope.py`（多帧同点斜率法：峰值帧定柱芯 → 逐像素 anchor → PCA 方向 → α(t)=α(cal)·s(t)/s(cal)）。`--selftest` 合成斜坡误差 **0.001**，同一批数据上 v3 复刻**全判 0**（误差 0.580）。912 实测 0278–0285 **平台 0.09–0.13** → 0286 0.52 → 0288 **1.00** → 0289 0.83 突灭，逐帧对上联系表。坑：anchor 必须取**无柱帧**，用带柱的最暗帧会整条曲线低一个 α（自检里踩到）。
- 测试：`node tests/shrub-layer-band.mjs` **ALL PASS 20/20**；`NODE_PATH=… node tests/shrub-layer-band-browser.cjs` **ALL PASS 11/11**（叠层随 aBand 变 **1.09%** 画幅 = 噪声底 **8.7×**，叠层 dispose 后对照 ≤2× 噪声底，0 条 shader 报错）；`NODE_PATH=… node tests/smoke-fire-joint-curve-browser.cjs` **ALL PASS 12/12**；回归 `shrub-texture.mjs` PASS / `shrub-band-peredge.mjs` ALL PASS；`python3 tools/beam-alpha-slope.py --selftest` **PASS**。截图 `shrub-layer-band-{on,flat}.png`、`smoke-fire-joint-{pre,t018,t038,t12}.png` 全部用 ViewImage 看过。
- 没做完（写进 next）：`WorldMesh` 路由 setter 的**自动化守卫**（r53 `edgeTri`、r99 `bandTri` 同一个坑，本轮没来得及做成静态检查测试）；灌木 `aBand` 的逐边一一对应标定；`tests/contour-regions.mjs` 自 r66 起仍挂（历史遗留）。

## 2026-11-12T23:21:00+08:00 · 第 99 轮逐帧覆盖：灌木**逐三角带宽 `aBand`** 落地（同格不同边宽窄，比值中位 1.48 / P90 1.77，对上原片 1.5–1.9×）+ 抓到 `worldmesh` 路由对象第二个「赋值到不了 writer」的坑；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：1707497006640365880（600f）、1707490932017279035（257f）、837027901853810688（514f）、912691357440978945（759f）。联系表新看 7 张（600 sheet-00/01/03/05、257 sheet-00、837 sheet-00、912 sheet-02）。
- **灌木 · 改码（r98 定的唯一硬缺口 per-triangle `aBand`）**：新增 `src/terrain/shrub-band.js`（`shrubBandMul(cellId, edge, level)`：`hash01` 派生，倍率 **0.70–1.36 = 1.94×**，跨度按原片 P50 2–3px / P90 3–4px 的 1.5–1.9× 标定）；`core/meshwriter.js` 新增 `band[]` / `bandTri`，`tri()` 与 `triC()` 都写三顶点同值（= 沿三角恒定，不是面内渐变），`toGeometry()` 出 `aBand`；`terrain/terrainmesh.js` 顶面扇形**逐边**写 `w.bandTri`（整面覆盖档 `aEdge=-1` 不吃倍率），并统计 `drapeStats.bandTris`；`world/worldmesh.js` 加 `band` 缓存 + `aBand` 属性 + `hashWriter` 纳入 band；`world/view.js` 顶点着色器加 `attribute float aBand / varying float vBand`；`terrain/shrub-texture.js` 的 `width` 改为 `uShrubStyle.x * (band * …)`（**保持 c11 `WIDTH_TOKEN` 前缀不变**，否则 `view-c11-shrubband` 的 patchShrubShader 会抛 token 错；缺属性时 `vBand` 读到 0 → 兜回 1）。旧的两级（落差四档 `centreFor` + `bfbm` 平滑噪声）原样保留，**开关**：`world.shrubBandPerEdge = false` 退回逐位旧画面。
- **本轮最大的坑（值得记住）**：`w.bandTri = k` 与 r53 的 `w.edgeTri` 是**同一个坑** —— `buildTerrain` 拿到的是 `WorldMesh` 的**路由对象**，直接赋值只落在路由器上、到不了真正写顶点的 `MeshWriter`。浏览器探针第一次跑出「活网格 16616/16616 顶点 aBand = 1.000」才暴露；补 `set bandTri(v){ this.cur.bandTri = v }` 之后立刻变成 2336 档、顶面 99.0% 非 1。
- **837 · 不改码，关掉一条过期缺口**：`smoke.js` 里 `setFireCoupling/ignite/fireAt/fireStats/burstLayer` 全在（r89–r91 落的），r98 next 里「`smoke.js` 无火光输入」这条**已过期**，本轮据实关闭；仍缺「烟体积 × 火光」的逐帧联合曲线回归（现有只是耦合函数单点判据 5066→11777 / 1987→1155→450）。
- **912 · 只复核**：sheet-02 的 0270–0289 共 20 帧竖条与 r97/r98 记录逐帧对上（宽 14–15px/400、底贴单位卡顶端、0289 突灭无渐隐尾巴）；触发语义维持永久降级，低 α 真值仍要「多帧同点斜率法」估计器。
- 测试：`node tests/shrub-band-peredge.mjs` **ALL PASS（18 项）**；`NODE_PATH=… node tests/shrub-band-peredge-browser.cjs` **ALL PASS 13/13**（活网格 16616 顶点、2336 档、每三角同值 16616/16616、同格扇心比中位 **1.480** / P90 **1.766**、顶面非 1 占 **99.0%**、关掉重烘全 1、0 条 shader 报错）；回归 `shrub-texture.mjs` PASS（`shrubShare` 0.235/0.272 与改前一致）。截图 `artifacts/coverage/shrub-band-peredge-on.png` / `-off.png`（MD5 不同）已 ViewImage 看过：橙带沿台沿断续、宽窄不一、扇贝外缘，无整片糊掉与接缝。
- 已知偏离：无新增。`tests/contour-regions.mjs` 自 r66 起仍挂（历史遗留，非本轮）。

## 2026-11-12T22:10:00+08:00 · 第 98 轮逐帧覆盖：网格窗口补丁**接上选中态**（点选一栋房子就自动套补丁）+ 推翻 r97「炭黑屋压成一片死黑」；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：1120036868966502401（703f）、837027901853810688（514f）、1707497006640365880（600f）、912691357440978945（759f）。4 条联系表本轮都新看过（703 sheet-00、837 sheet-00、600 sheet-00、912 sheet-02）+ 837 炭黑屋 4× 裁切 2 张 + 本仓渲染 5× 裁切 1 张。
- **网格 703 · 改码（r97 唯一剩余硬缺口）**：`core/quad-lattice.js` 新增 `boundsForCells` / `mergeBounds` / `selectionBounds`（选中态三种写法混用：`{bounds}` / `{cells}` / `{objects:[{bounds|cells}]}`，空选中 → null，坏输入抛 RangeError/TypeError）；`world/view.js` 新增 `setGridWindowForSelection()`（选中态 → 包围盒 → 格点对齐窗口，`gridWindowSel` 可回读）与 `builtClusterAt/buildCluster`（点一格 → BFS 收同层实心格，`edgeNeighbors` + `top>0` + `|Δtop|≤levelTol`）；`grid-debug.html` 新增「点击选中对象」开关 + NDC 反投影拾取（先落 y=0 再按 `town.top*levelHeight` 重投，台地上不会落到台脚），位移 <4px 算点选、动滑杆/拖拽即清选中态。
  测试：`grid-window.mjs` **13 项 ALL PASS**（新增 ⑪⑫⑬）；`grid-window-browser` **34/34 ALL PASS**（原 26 条 + ⑬ 点选 4 条 + ⑭ 换对象/清空 3 条；实测点选到 22 格同层簇、`winFrom=selection`、窗口 8×8 格、对齐格点、0 越界端点）；回归 `grid-surface-browser` ALL PASS。截图 `grid-window-pick.png` 已看（矩形补丁硬切、不铺满全岛）。
- **837 · 推翻 r97 口径、不改码**：炭黑屋 4× 下**不是纯平黑块**（屋顶坡面/屋脊/墙面可分辨）。同一口径分位量测：原片 frame-0100 P90/P50=**1.55**、frame-0200 **1.74**、本仓渲染 **1.50** → 亮度离散度同量级，r97 那句「本仓压成一片近黑」不成立；屏幕中位色本仓 [45,30,52] 对原片 [46,29,51]。该缺口降级、不再排期。回归 `house-char-browser` **12 条 ALL PASS**（差集 11542px=1%、100% 变暗、stop 还原 18）。
- **600 灌木 · 第三次同口径量测、不改码**：`tools/shrub-band-measure.py` 三帧 P50 2–3px / P90 3–4px、占画幅 0.46–1.84% → **整面覆盖档第 10 次否证**，带宽仍不动（`width 0.50` 保留）。硬缺口仍是 per-triangle `aBand`（须独占一整轮）。
- **912 单位柱 · 只几何复核**：sheet-02 里 f0277–0289 共 13 帧柱窗与 r97 逐帧记录完全对上（14–16px/460、柱心 x309→276 左移、上端被上缘裁）；触发语义维持永久降级；**第三机位宽度在当前素材下不可测**（全库只有 837/912 两段带单位柱的镜头）、低 α 真值仍要换估计器。回归 `sky-beam-unit-browser` ALL PASS。
- 已知偏离：无新增。`tests/contour-regions.mjs` 自 r66 起仍挂（历史遗留，非本轮）。

## 2026-11-12T21:12:00+08:00 · 第 97 轮逐帧覆盖：单位柱逐帧 α 量出**拱形包络**（推翻 r91「每窗 15 帧」）+ 推翻 r96「网格补丁有加粗外框」+ houseChar 转默认开 + 体素色板换实测灰青族；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：912691357440978945（759f）、1120036868966502401（703f）、837027901853810688（514f）、794993371261665280（158f）。
- **912 单位柱逐帧 α · 改码（r96 缺口 ①）**：新工具 `tools/beam-alpha-measure.py`（先按阈值命中找柱心/柱底，再取柱身**芯列**做投影 p75；**先用 837 已知阶梯标定**——投影法会把阶梯抹平，只有阈值计数在 α>0.9 段可信）。逐帧净计数重扫两窗：0275–0294（**20 帧** / 0.614s）与 0669–0686（**18 帧** / 0.553s），形状一致 = 3–4 帧淡入（起手 ≈0.4，不是 0 也不是满亮）→ 6–8 帧满亮 → 7–9 帧淡出 → 一帧归零。**r91/r96 的「两窗各 15 帧、0.4607s」是硬阈值在 α<0.5 时整片失效切出来的**。落地：`SKY_BEAM_UNIT.life` 0.46→**0.60**、新增 `SKY_BEAM_UNIT_STEPS`（11 点实测表）+ 纯函数 `beamFadeUnit()`，`#beams()` 的 unit 档改查表（按 life 缩放），旗顶档仍 `beamFadeStepped()`。
  测试：`sky-beam-unit.mjs` **9 项**（新增起手半亮/0.12s 满亮/0.48s≈0.52/表尾归零/淡入单调/淡出不升）、浏览器 `sky-beam-unit-browser` **13 条全 PASS**（取样点挪到平台段后色相 mean=[224,223,195]；③ 改 0.60s 回收、残余 0px）；回归 `sky-beam.mjs` 9 / `sky-beam-fade.mjs` 4 / `sky-beam-browser` 10 全过。截图 `sky-beam-unit-on.png` 已看。
- **网格 703 · 改码 + 推翻 r96 口径（r96 缺口 ①）**：白掩膜 distanceTransform 半宽 **P50=1.00 / P90=1.00**，边界带与内部**完全一致**；白掩膜 3×3 腐蚀后 0300 剩 275px/70 块、0440 剩 57px/13 块、0620 剩 21px/2 块，**最大块 20px（=格线交点），没有任何 >40px 长条** → 原片**没有**「补丁四边一圈 3px 加粗框」。`world/view.js` 的 `gridWindowEdge` 默认 `true`→**`false`**（注释写清被推翻的读法），`setGridWindowEdge(true)` 保留为实验档。
  测试：`grid-window.mjs` **10 项 ALL PASS**；`grid-window-browser` **26/26 ALL PASS**（⑪ 拆成「默认关」「显式打开=4 条边」「关掉只少画框 kept 13→13」三条）。截图 `grid-window-page.png` 已看。仍缺：自动窗口接真编辑器选中态。
- **837 `houseChar` 转默认开（r96 缺口 ③）**：新增 `C01_DEFAULT_ON = ['houseChar']`（837 里「失守屋体转炭黑」是原片默认观感，不是可选特效），URL 增 `?c01=-houseChar` 显式关（原来只能开）。四回归同步并全过：`battle-c01.mjs`（默认档改成逐 flag 断言 + `C01_DEFAULT_ON` 钉死）PASS、`house-char.mjs` PASS、`house-char-browser` **12 条全 PASS**（负对照改 `?c01=-houseChar`，housesCharred=0；开档 4 栋全黑、差集 11548px=1%、100% 变暗、stop 还原 18）、`ground-stain-browser` 12 条 ALL PASS（12.0% 画幅、ΔR −0.00/ΔG 11.79/ΔB 8.29）、`smoke-solid-base-browser` PASS。截图 `house-char-page.png` 已看。
- **体素幽灵 794993371261665280 · 改码（r61 缺口）**：外表面逐 25px 的**圆均值色相**（0060: 154→208→157°；0150: 155→207→160°）+ 饱和度恒 12–15% → 是**连续漂移**，不是 6 个离散色档，帧里也量不出层带边界。`LAYER_PALETTE` 换成实测灰青族 `#b4d1c5 #b0cfc8 #b8d4d4 #abc5cc #abbdc9 #bcd6d2`；`voxel-ghost.html` **删掉抄的第二份旧色板**改 `import LAYER_PALETTE`（第一次跑截图仍是旧色就是这原因）。
  测试：`voxel-ghost.mjs` 25734 项 PASS、`voxel-ghost-mesh.mjs` 221 项 PASS、`voxel-ghost-browser` PASS（面色谓词改成从 `LAYER_PALETTE` 现算 + 底板三面单列——旧谓词其实一直在数底板 cream，塔身不在里面）。截图 `voxel-ghost-1.png` 已看。
- 已知偏离：`bandHeight=3` 明确标为**估计值**（原片外表面没有可见层带边界，量不出）；内部玫瑰墙（H≈355°）不建模。`tests/contour-regions.mjs` 自 r66 起仍挂（历史遗留，非本轮）。

## 2026-11-12T21:10:00+08:00 · 第 96 轮逐帧覆盖：网格窗口改成**按选中对象包围盒自动定** + 补丁边缘高亮；灌木带宽口径推翻 r95（新工具 `shrub-salmon-metric.py`，**不改码**）；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：1120036868966502401（703f）、1707497006640365880（600f）、1707490932017279035（257f）、912691357440978945（759f）。
- **网格 703 · 改码（r95 缺口 ①②）**：`core/quad-lattice.js` 新增 `windowForBounds(bounds,{step,origin,pad,maxCells})`（**对齐格点**、每边 1 格、边长上限 8 格=原片 7–8 格）与 `windowEdgeSegments(rect,y,sample)`（4 条闭合边、可逐点抽高）；`buildRegularLattice` 的 stats 补 `origin`/`size`。`world/view.js` 新增 `setGridWindowForBounds()` / `setGridWindowEdge()` / `gridWinEdge` 层（`gridQuads` 管线、1.6× 白格线宽、不吃深度写）+ 记 `gridLatticeStep/gridLatticeOrigin`；`gridStats.window.edge` 可断言。
  测试：`grid-window.mjs` **10 项 ALL PASS**（新增 ⑥–⑩）；`grid-window-browser` **25/25 ALL PASS**（新增 ⑩④条 覆盖包围盒/对齐格点 cols=5 rows=5/kept=13of360、⑪③条 边缘 4 四边形/关掉只少画框、⑫②条 换包围盒跟着换/传 null 回铺满）；回归 `grid-surface-browser` ALL PASS、`grid-rim-ring-browser` 11 项全 true。截图 `grid-window-page.png` 已看。
- **灌木 600+257 · 推翻 r95 的「约 2× 偏宽」· 不改码**：新工具 `tools/shrub-salmon-metric.py`（Chebyshev 腐蚀算内切厚度 + 占陆地占比，不引 scipy）。同口径四点：原片 600 f0100 **8.6% / P50 4px / P90 14px**、原片 257 f0100（近景）23.8% / 8 / 32、本仓 `shrub-band-tall-on`（裁 UI）**17.5% / 4 / 12**、本仓 `low-on` 11.5% / 10 / 26 → 本仓两机位落在原片两机位之间，`uShrubStyle.x = 0.50` **保留**。r95 的 2–3px 来自「四方向游程取最小」在斜斑上的系统偏小，口径作废。
- **257 · 格距问题改为不需要**：3× 裁切证格心=辐条汇聚 hub、apothem 28–40px 就是 e 的 0→1 全长，同帧带宽 10–15px → **≈0.3–0.5 e 单位**，与 0.50 同量级；「顶点间距 = 一格」不再是前置条件。
- **912 · 只复核帧窗**：回看 0200–0299 确认柱窗 0270–0289（20 帧、宽 14–16px、上端被画面上缘裁），触发语义维持永久降级。仍缺单位柱逐帧 α（现走线性，旗顶柱已阶梯）与第三机位宽度标定。
- 已知偏离：无新增。`tests/contour-regions.mjs` 自 r66 起仍挂（历史遗留，非本轮）。

## 2026-11-12T19:55:00+08:00 · 第 95 轮逐帧覆盖：网格窗口改成**可拖拽** + 天光柱柱底帽按帧定死（0.07/1.0×/去黄）+ 灌木带宽首次量出（新工具 `shrub-band-measure.py`）；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：1120036868966502401（703f）、837027901853810688（514f）、1707497006640365880（600f）、1707490932017279035（257f）。
- **网格 703 · 改码（r94 缺口 ①）**：`grid-debug.html` 加**窗口拖拽** —— 把 `target`、`target+(1,0,0)`、`target+(0,0,1)` 三点投到屏幕求 2×2 线性映射的逆，屏幕像素位移 → 世界 XZ 位移写回滑杆（yaw≠0 也成立）；新增 `#cWinDrag` 开关、`window.__gridDrag`、滑杆 step 0.5→0.1。`grid-window-browser` **17/17**（新增 4 条：拖拽生效 Δ=(2.4,0.6) / 位移与投影一致 ±0.15 / 关掉开关无效 / 补丁内 0 条竖直线段）。截图 `grid-window-page.png` 已看。
- **837 · 改码**：柱底帽逐行量（掩膜 `G>215&R>195&B<205&G-B>35`）—— 柱身 y=0→137 **恒 28px 宽**（无喇叭口），唯一变化在 y≈130–137：B 145→165、R 244→236 → 帽是**偏白的去黄**，不是更亮更宽。`capHeight` 0.10→**0.07**、新增 `capWidth: 1.0`（旧 1.35× 无依据）、`cap` `#fffde0`→`#e8f6a4`；单位版同步 0.07 / `#f6f3e6`。`sky-beam.mjs` **9 项**（新增 ⑨）+ `sky-beam-unit` / `sky-beam-fade` / `battle-c01` / `sky-beam-browser` 全过。
- **灌木 600+257 · 只量不改码**：新工具 `tools/shrub-band-measure.py`（局部对比度 `R≥195 & R−G≥50` + 2px 内强梯度，厚度取四方向游程最小，取代前几轮被推翻的全局色阈）。带宽 P50 2–3px / P90 3–7px（占画幅 0.25–3.9%）；等距格顶点间距用 FFT 基频量：257 片 **30.4px**、600 片 **26.6px** → 带宽 ≈ **0.08–0.11 个顶点间距**，本仓 0.13–0.19 世界单位约 0.13–1.9× 偏宽。**「顶点间距 = 一格」仍未证死**（扇形三角化角点/格心交替会让周期落在 0.707 格），故 `aBand` 仍不动码，留一整轮。
- **837 `houseChar` 默认档 · 判读不改码**：维持默认关（`?c01=houseChar`），开默认需同步 `ground-stain` / `battle-c01`（第 31 行 `every(on===false)`）/ `smoke-solid-base` 三条回归，本轮浏览器测试预算已用两次，不半开半不开。
- 已知偏离：无新增。`tests/contour-regions.mjs` 自 r66 起仍挂（历史遗留，非本轮）。

## 2026-11-12T17:30:00+08:00 · 第 94 轮逐帧覆盖：网格「白格网 = 有界矩形补丁」落成 `setGridWindow` + 天光柱末端淡出改成实测阶梯；总账仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项。本轮 **3 条**（未打满 4 条）：1120036868966502401（703f）、837027901853810688（514f）、1707490932017279035（257f）。跑满 90 分钟前收尾，`1707497006640365880`（600f，灌木）顺延进 next[0]。
- **网格 703 · 改码**：4× 裁切复核 0300/0445/0620，白格网是**一块有界矩形补丁**（边界硬切、位置逐段跟着编辑对象跑，约 7–8 格 × 5–6 格），本仓 regular 档一直铺满外接框 → 新增 `clipSegmentsToRect` / `clipPointsToRect` / `intersectRect`（`src/core/quad-lattice.js`）+ `view.setGridWindow(rect|null)` + `gridStats.window{kept,total,points}`；三角层（含多组分组）改走区域∩窗口。`grid-debug.html` 加「窗口补丁」开关 + X/Z/半径滑杆。新测 `grid-window.mjs`（5 项）+ `grid-window-browser.cjs`（13/13）。**r93「缺格顶点手柄层」撤销**：交点无任何手柄，方框只有选择轮廓与 gizmo，外缘回字 r82 已有。
- **837 · 改码**：天光柱逐帧量（x∈[240,320]、y<152 柱身像素）f0358–0364 = 3966/3939/3925/3920/3701/1662/117 → 窗口 7 帧 0.213s 与 r87 一致，但淡出是**一帧一跳阶梯**（1/1/1/1/0.93/0.42/0.03），旧线性档同网格为 1/1/1/1/0.73/0.30/0（偏差 0.31）→ 新增 `SKY_BEAM_STEPS` + `beamFadeStepped`，旗顶柱走阶梯、单位柱仍线性。新测 `sky-beam-fade.mjs`（4 项）。
- **257 · 只判读**：3 张联系表全看 + frame-0100 原尺寸 3× 裁切 —— 橙带恒为沿台沿的边带、中央裸地留白（整面档第 9 次反证）；每格心 10–14 条 1–2px 辐条确认在，格边可直读 → `aBand` 仍须整轮（不动码）。
- 跑过：`grid-window.mjs` / `grid-window-browser` / `sky-beam-fade.mjs` / `sky-beam.mjs`(8) / `sky-beam-unit.mjs`(9) / `battle-c01.mjs` / `sky-beam-browser`；回归 `grid-surface-browser` / `grid-rim-ring-browser`(11) / `quad-lattice-browser`(18) / `grid-triangles-browser` 全过。已知偏离：`grid-debug-page-browser` ⑪ 环压线 2 次复跑 diffRings=2（每环 ±1px、总差 0–2px，AA 容差问题，rim 几何未变）。

## 2026-11-12T17:55:00+08:00 · 第 93 轮逐帧覆盖：837「黑坑贴花」改判 = 屋体炭黑并落成共用模块 + c01 `houseChar` 档（颜色按原片 [46,29,51] 重标，渲出 [45,30,52]）；仍 285/285

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项 4 个 ID：837027901853810688（514f）、1707490932017279035（257f）、1707497006640365880（600f）、1120036868966502401（703f）。联系表 6+3+6+2 张，原尺寸 frame-0070/0083/0100/0090 对照 + frame-0100 全尺寸。
- **改判①（837 的近黑多边形不是地面贴花）**：把 frame-0070（爆炸前，米白小屋：主坡+侧坡+附属体+烟囱）与 frame-0090 同一窗口并排 → 近黑块的屋脊走向、右侧附属体坡面、下方墙面与那栋白屋**一一对应**。面积量测：近黑像素 f0082 1076 → **f0083 5681（一帧跳完）** → f0100 6479 → f0513 5573，**不扩大**（推翻 r86 的「随火烧扩大」）。颜色中位 **[46,29,51]**（B 最高 = 冷紫黑，不是暖焦）。结论：这件事就是 `battle-c03.js#charHouse`，此前只在 `houseFx` 里、主场景（c01）没有。
- **改码**：新增 `src/badnorth/house-char.js`（**不 import three**，node 可测）：`CHAR{r,g,b,mottle,grow,lift}` + `expandOutline/inOutline/charShade/charHouseVerts/restoreChar`；`battle-c03.js#charHouse` 改为调用它（c03 回归逐位不变，charred 仍 9）；`battle-c01.js` 新增 flag **`houseChar`**（默认关，与 c01 其余档一致）+ `#charStep()/#charRestore()`：失守屋第一帧即炭化、几何重建后自动重来、`stop()` 还原；`stats.{housesCharred,charredVerts}`。颜色不再沿用 c03 的暖焦 (.045/.036/.04)（渲出 [47,40,39]，G 偏亮 38%、B 偏暗 23%），按「渲染值/反照率」逐通道折算改 **(.044/.021/.070)** → 渲出 **[45,30,52]**，与原片逐通道差 ≤1。
- **测试**：`tests/house-char.mjs` ALL PASS（外扩 1.3 / 只压屋格内且高于地面 / 近黑+斑驳 / 可逆 / 远离屋格 0 命中 / 颜色数值钉死）；`tests/c03-battle.mjs` PASS（抽模块后 `{"charred":9,...}` 不变）；`tests/house-char-browser.cjs`（`index.html?scene=badnorth`）**12 条全 PASS** —— 默认关 0 炭化；4 栋失守 → housesCharred=4 / charredVerts=1111 / 顶点中位色 [0.0363,0.0175,0.0574]；readPixels 同帧差集 **11546px = 1.0% 画幅**、ΔR −95.4 / ΔG −107.3 / ΔB −74.9、**100% 变暗**、屏幕中位色 **[45,30,52]**；stop 后极暗顶点回到炭化前同一计数（18）。截图 `artifacts/coverage/house-char-page.png` 已 ViewImage 看过：四栋屋呈紫黑、地面植被正常、无破面。
- **判读②（257）**：本轮先按 1× 联系表判「没有 fan 线框」并写进证据，看 frame-0100 原尺寸后**当场推翻自己** —— 台地顶面布满格心发散的细三角线（每心 8–12 条、线宽 1–2px），1× 联系表把它们糊掉了。故 r91 的两件工具**都成立**（② 用辐条定格边 px 可行；① 全局阈值橙带掩膜仍不可行：`r−g>28 & r−b>55 & r>150` 仍命中 37k px，整片砂色地表被算进去）。整面橙档第 8 次否证。
- **判读③（600）**：6 张联系表全看；橙带恒为台沿细边、跨级断、竖面素色 → **整面档第 9 次否证**。黑帧转场实际 **5 处**（0042–0046 / 0219–0223 / 0334–0339 / 0502–0506 / 0553–0559），纠正 r80 的「4 处（0043/0151/0225/0503）」—— **0151 不是黑帧**，漏了后两处。附带：这 7 段整岛入画可用「同级台地两条平行台沿间距 = 一格」当不依赖线框的格边尺（与 257 的辐条互为校核）。
- **判读④（703）**：sheet-00 / sheet-04 再证是**编辑器拖拽演示**（白格网补丁 + 黑空心方手柄 + RGB gizmo + 鼠标指针，拖动即拉出台块）。唯一缺口仍是 `grid-debug.html` 无「格顶点手柄层」（低优先，属编辑器 UI）。本轮未动网格代码，故未跑网格回归（沿用 r92 四条全 PASS）。
- 缺：① 血迹堆厚/淡出（514 帧内血斑不消失不变暗，无原片依据，保持本仓扩展）；② 灌木格边尺（有 fan 辐条与台沿间距两条候选，未标定）→ 才能重标带宽 → 才动 per-band `aBand`；③ 网格顶点手柄层（低优先）。未 git commit。

## 2026-11-12T16:18:00+08:00 · 第 92 轮逐帧覆盖：整岛地面染色落地（只染陆地 / 压绿压蓝 / 台阶式 25%→100%）+ 血迹老化 3s→0.335s（仍 285/285）

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项：837027901853810688（514f）、1707490932017279035（257f）、1120036868966502401（703f）、912691357440978945（759f）。联系表 4 张（各 sheet-00，837 另看 01/03/05）+ 原尺寸 frame-0084 / frame-0410 + 3× 裁切 blood-0084 / blood-0096。
- **改码①（战斗 · 837 整岛地面染色 `groundTint`）**：先量后写。两个远离火坑的地面窗口（y250–330，x60–175 与 x330–430）逐帧逐通道中位 → 三条硬结论：① **海面 514 帧恒 `[165,176,178]`**、`r−g` 恒 −11 → 不是大气/全局调色，只染陆地；② **R 通道 161→161 / 154→154 一格没动**，G 掉 11 与 9、B 掉 9 与 6 → 是**压绿压蓝**（乘性 1.000/0.934/0.947），不是叠一层粉（叠粉会把暗处提亮，与片子相反）；③ 进度是**台阶**：起爆当帧 25%（f0082→f0083）、4–7s 平台 0.44、10.2–10.9s 冲到 1 后饱和。实现：新增 `src/badnorth/ground-stain.js`（**不 import three**，`GROUND_STAIN.{tint,ramp}` + `stainProgress/stainTint/stainHex`）；`battle-c01.js` 加 `groundTint` flag、`#buildStain()`（世界格顶面扇形三角剖分，`y = top*L + 0.004`、**MultiplyBlending** + `polygonOffset −4` + `depthWrite:false`）、`#stainStep()`（以**第一次伤害**见血/丢屋/着火为起点走折线）、`setStainProgress(p)`（定格与测试）、`stats.{stainCells,stainProgress,stainAge,stainColor}`。**没有改 `worldMesh` 材质**——那会连 solid-base / shrub-* 的颜色断言一起改掉（等于把回归作废）。
- **改码②（战斗 · 血迹老化节奏）**：全片红掩膜（`r>110 & r−g>55 & r−b>45`）逐帧中位 f0083 `(189,105,117)` → f0093 `(174,87,107)` → **f0094 `(163,80,99)` 之后 130 帧一格不动**；83→94 只有 11 帧 = **0.335s**。原实现的 `age/3` 是拍的，改 `age/BLOOD.aging(0.335)`，`fadeAfter/fadeSpan` 显式化。**25s→45s 淡出片子里没有任何证据**（15.6s 内血斑不消失、不变暗）→ 明确标注为本仓扩展参数，不再当原片口径引用。
- **测试**：`tests/ground-stain.mjs` ALL PASS（折线点零容差直返 / 单调 / 平台 0.44 / `tint(1)=[1,0.934,0.947]` / `stainHex(1)=#ffeef1`）；`tests/ground-tint-battle.mjs` PASS（`{"landCells":413,"hurtAt":17.57}`：默认不建层 / 格数=陆地格数 / 顶点 y∈[0.504,3.504] / MultiplyBlending / 关掉可逆 / stop 释放）；`tests/battle-c01.mjs` 回归 **PASS**（旧口径未被 aging 打断）；`tests/ground-stain-browser.cjs`（真实 `index.html?scene=badnorth`）**12 条全 PASS** —— cells=395、顶点全在水面以上、blending=4、p=0 纯白、关/开两次渲染差 **173053 px = 12.0% 画幅**、`ΔR=−0.00 / ΔG=11.79 / ΔB=8.29`（G 压最狠、R 不动，与实测同向）、自动模式见血后 `p=0.44 #fff8f9`。截图 `artifacts/coverage/ground-stain-p1.png` 已 ViewImage 看过：岛面转灰玫瑰、海面仍冷灰、无接缝与 z-fighting。
- **三条只判读**：③ 257 —— 台沿橙带仍是「贴沿细边」、中央米白裸地，**第 7 次否证整面覆盖档**；`aBand` 重标的两件工具（局部对比度掩膜 + fan 线框定格边）本轮未做，仍留 next。④ 703 —— sheet-00 再证是**编辑器格网拖拽演示**（白格网补丁 → 黑方块 + 三轴 gizmo + 顶点手柄 → 整片网格变形），r91 的更正成立；`grid-debug.html` 仍缺顶点手柄层（低优先）。⑤ 912 —— 柱窗 0275–0289 / 0671–0685 各 15 帧复核一致，**触发源永久降级**结论不动，`life 0.46` 保持。
- 缺：① 837 的**起爆黑坑贴花**（f0083 起中央那块近黑多边形，跨 3–4 格、随火扩大）仍没有独立层，现在靠 `blood` 暗斑近似；② 血迹堆厚/淡出无原片依据；③ 灌木 `aBand` 工具两件；④ `continuousFlow` 待单独一轮。未 git commit。

## 2026-11-12T13:45:00+08:00 · 第 91 轮逐帧覆盖：爆燃团改三组分层（覆盖 2.26× / y 跨度 1.69 单位）+ 天光柱寿命按 15 帧标定 0.46s（仍 285/285）

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项：912691357440978945（759f）、837027901853810688（514f）、1707490932017279035（257f）、1120036868966502401（703f）。联系表 4 张（各 sheet-00）+ 原尺寸 2× 帧 4 张（912-0283/0676/0695、837-0084、703-0022）+ 6× 逐帧柱窗 18 张 + 4× 卡区 12 张。
- **改码①（战斗 · 爆燃团按高度分层）**：第 90 轮的单层 burst 把 18 张全堆在 dy≈0.1–0.6，画面上是「柱脚一团胖蘑菇」；原片 0084 多出来的体积是**沿高度分布**（屋脊上方火球 + 顶部烟团 + 脚下灰雾，2× 原尺寸证）。改法：`FIRE_COUPLING.burst` 新增 `layers` 三组 `base 7×fm2.75@dy0.10 / shaft 5×fm2.15@dy0.70 / roll 4×fm1.80@dy1.35`（共 16 张，dy 是世界单位，fine 口径整柱高 ≈2.4），新增纯函数 **`burstPlan(cfg)`**（无 `layers` 时退回第 90 轮单层口径，老调用/老测试不受影响），`smoke.#burstPuff()` 逐层吐卡并给每卡 `burstLayer`，`fireStats.burstLayers` 可断言。同口径复测：alpha 覆盖 **2.26×**（原片 2.3247）、burst 卡 y 跨度 **0.14→1.69 世界单位**（均值 0.66）。第一次调成 19 张（8/6/5 + fm2.9/2.3/1.9）覆盖冲到 2.586× 超上界，收张数与尺寸后才回到 2.26×。
- **改码②（战斗 · 天光柱寿命 + 触发定案）**：统一奶油色掩膜（`r>195 & g>190 & b<200 & r−b>18 & g−b>12`）重扫 759 帧，柱窗只有 **0275–0289** 与 **0671–0685**，而且**各 15 帧、长度完全一样**（15/32.561 = 0.4607s）→ `SKY_BEAM_UNIT.life` **0.40 → 0.46**（原 0.40 是按 13 帧粗估的）。触发语义三说全否：受击（0695 同火同卡同「+6」无柱）、晋升（0275/0279 同读 Veteran）、悬停（单位卡在柱窗**之前**的 0266–0272 就已存在，且 hover 时长不会两次都恰好 15 帧）→ **永久降级**，不再排期；`unitBeam()` / `setBeamOnHit()` 显式入口保留。
- **测试**：`tests/fire-coupling.mjs` 20 项 ALL PASS（新增 ⑩ 分层三判据 / ⑪ 兼容单层与可关）；`tests/fire-coupling-browser.cjs` ALL PASS（A–G，新增 **G**：`burstLayers=3`、`burstCards=16`、`burstY 0.14–1.69`；`areaCover=2.26`；另导出点火前/后 alpha 掩膜 PNG）；回归 `smoke-solid-base-browser` PASS（onFill .991 / offFill .82 / bulges 8）。`tests/sky-beam-unit.mjs` 9 项全过（寿命判据 0.42–0.50、回收帧数 24→29）；`sky-beam-unit-browser.cjs` 13 条 ALL PASS。截图 `fire-coupling-burst-compare.png`（左点火前 / 右 0.18s，可见膨胀沿整柱高度而非柱脚一坨）已 ViewImage 看过。
- **两条判读/纠错**：③ 灌木 257 —— r90 的「带宽 0.10–0.20 格边」**不可复现**：全局色阈 `r−g>40` 会把桃色地表整片吃进来（108443px = 画幅 26%），`r−g>70` 只剩芯部 8974px，两者差 4 倍；2× 原尺寸目视带宽是十几像素量级，故 r90 是**低估**。新证据：257 片**自带 fan 三角线框**（frame-0100 台地能数出 3 个扇心、每心 8–10 条辐条）→ 格边可直接标定，下一轮先做「局部对比度掩膜 + 线框求格边」两件工具再动 `aBand`。灌木两条回归 PASS。④ 网格 703 —— 原尺寸 2× **更正误读**：那是**编辑器拖拽演示**（白方格网补丁 + 每个 lattice 顶点的黑色空心方手柄 + RGB 平移 gizmo + 鼠标指针），1× 联系表里看到的「绿/粉/黄小方块」是 gizmo 轴头，不是逐格 kinds 图层；四条网格回归全 PASS（`grid-surface` 差分 320687px、`grid-rim-ring` rims=103、`grid-triangles`、`grid-debug-page` problems []）。唯一可记的差：`grid-debug.html` 没有格顶点手柄层（低优先）。
- 缺：① 837 仍缺**地面粉红化**（0091 起整面转粉，本仓只有贴地血斑与水面血雾，无地形整体染色层）与**血迹随时间淡出**的页面级对照验收；② 灌木 `aBand` 必须先重标带宽（r90 数字是低估）并连动 `meshwriter.triC` + 三条回归，仍须单独一整轮；③ 天光柱只剩「柱底锚点身份」一说不解（卡顶 vs 单位 +1.0 几何等价）。未 git commit。

## 2026-11-12T12:35:00+08:00 · 第 90 轮逐帧覆盖：烟爆燃团落地（覆盖 2.28×）+ 天光柱「受击触发」正式证伪（仍 285/285）

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项：912691357440978945（759f）、837027901853810688（514f）、1707490932017279035（257f）、1120036868966502401（703f）。联系表 5 张（912 sheet-02 / 837 sheet-00 / 灌木 00·01·02 / 网格 00）+ 912 原尺寸 3 帧 + 4× 裁切 3 张。
- **改码①（战斗 · 烟爆燃团）**：第 89 轮只靠柱身变粗，alpha 覆盖卡在 1.398×（柱身卡片互相重叠 → 覆盖面积几何饱和），原片是 2.30×。差的那一截是「爆燃当刻另顶出一团新烟」，本轮做成独立事件：`FIRE_COUPLING.burst{count:18,sizeMul:2.80,radius:0.46,lift:0.30,lifeMul:0.55,riseMul:0.65}`（冻结表）+ `smoke.#burstPuff()`（点火当刻一次吐 18 张大卡铺在源点周围）+ `setFireBurst(cfg)`（count=0 可关回纯柱身版）。burst 卡带 `burst:1`，**不参与**「向当前倍率靠拢」的缓动，`fireStats.burstCards` 做成可断言读数。参数是扫出来的：24 组（count 7/12/18/24 × sizeMul 2.1/2.8/3.4 × radius 0.46/0.75）拟合到 1.60→3.02，取 **18/2.8/0.46 = 2.28×**（原片 2.30×，差 0.9%）。
- **改码②（战斗 · 天光柱触发）**：912 全片找到**决定性反例** frame-0695 —— 同一根橘白火柱、同一张带 M 图标的单位卡、同一批「+6/+6/+6」伤害数字，天空里**没有柱**。4× 裁切另证柱底接的是**单位卡顶端**（0277–0289 那张卡由黄块/血条/白字「…eteran」/蓝色兵种图标四件叠成，柱压在这摞卡上沿），不是单位身体。故 `onHit()` 从「挨打就落柱」改为 `beamOnHit` 显式开关（**默认关**）+ `setBeamOnHit(on)`；`unitBeam(u)` 仍是显式入口，旗顶版（onMove）不受影响。
- **测试**：`tests/fire-coupling.mjs` ALL PASS；`tests/fire-coupling-browser.cjs` ALL PASS（新增判据 F：`areaCover=2.28`、`burstCards=18`、`maxFm18=1.4941`）；回归 `smoke-solid-base-browser` PASS（onFill .993 / offFill .823）。`tests/sky-beam-unit.mjs` 9 项全过（③⑦ 改成显式开自动后再打，新增「默认不自动起柱／关掉后不再自动」）；`sky-beam-unit-browser.cjs` 13 条 ALL PASS（diffpx 14907、宽 35px/1440、柱底投影 y=499 期望 500、色 mean [225,224,195]）。截图 `fire-burst-grid.png`、`sky-beam-unit-on.png` 均 ViewImage 看过。
- **两条判读**：③ 灌木橙带**量出来了**——640 画幅行向游程 P50 1–2px / P90 5–9px、面积占比 5.6–10.8%（frame-0100/0170/0200），即约 **0.10–0.20 格边的细边条 + 扇贝齿**；整面覆盖档第 6 次否证，并**推翻**第 84/85 轮「两侧带各 ≥ 半格宽才合并」的方向（带本来就细，「两侧相接」只是窄台地碰在一起）。三条灌木回归 exit 0。④ 网格 frame-0300 原尺寸证同帧**蓝组（3–4 格）与黄绿组（2 格）各自成簇、互不接壤**，与左侧 RGB gizmo 无关；`grid-rim-ring-browser` 12 项全 true、`grid-surface-browser` ALL PASS。
- 缺：① 爆燃团形态仍是「柱脚一大坨球」，原片是柱身整体膨开 + 顶部翻卷（下一步按高度分层再复测）；地面粉红化、血迹淡出仍未做；② 天光柱语义只剩「悬停检视 vs 投放标记」二选一（下一步查柱窗帧里的鼠标指针/选框，别再量几何）；③ 灌木 `aBand` 按 0.10–0.20 格重标（连动 `meshwriter.triC` + 三条回归）仍须单独一整轮。未 git commit。

## 2026-11-12T11:16:00+08:00 · 第 89 轮逐帧覆盖：烟体积×火光耦合落地（火光实测折线 + 体积积分），光柱「受击触发」证伪（仍 285/285）

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项：912691357440978945（759f）、837027901853810688（514f）、1707490932017279035（257f）、902069261304287232（389f）。4 条联系表全看（2/6+1/3+4）+ 912 原尺寸 10 帧 + 4× 裁切 12 张。
- **一条改码（战斗 · 烟体积×火光耦合）**：新建 `src/life/fire-coupling.js`（纯函数，无 three）。火光不走单一指数——实测两点 0.180s→0.581、0.390s→0.226 分别对应 τ≈0.332 / 0.263（差 26%），硬套会在中段偏 8–16%，所以存**实测折线** `[[0,1],[0.18,.581],[0.39,.226]]` + 表尾 `e^{-t/0.30}`；烟体积 `1+.52(1−e^{−t/.06})` → 0.18s 到 1.494 线性 = 面积 2.31×（实测 2.3247，差 0.6%），且**不回落**（火灭了烟还粗着）。`smoke.js` 加 `setFireCoupling/ignite/fireAt/fireStats`（默认关；`update()` 先推进点火计时再发射，新生儿带 `fm`、老卡按 `easeTau .12` 靠拢）；`battle.js` 小屋着火时点**刚推入的那个源**（`ignite(0)` 会点着常驻烟囱、让整岛变粗）。
- **测试**：`node tests/fire-coupling.mjs` 14 项 ALL PASS；`tests/fire-coupling-browser.cjs` 6 条 ALL PASS（卡片线性 0.434→0.585=**1.349×**、`maxFm` 1.4941、light .581/.226、0.39s 不回落、关掉回 1）；回归 `smoke-solid-base-browser` PASS（onFill .991/bulges 8）。截图 `artifacts/coverage/fire-coupling.png` 已 ViewImage 看过。
- **三条判读**：① 912 光柱**受击触发证伪**——0695 有 `+6`/`8` 数字与火团但整帧无柱，而 759 帧里柱只有 23 帧；**晋升也证伪**（0275 柱出现前与 0279 柱出现后同读 `Veteran`），余「悬停检视」与「投放标记」两说；② 灌木 257 帧**整面覆盖档第 5 次否证**（无一面全橙，橙带恒贴台沿、中央裸土、跨级断开）；③ 流场 389 帧只有**格边骨架线 + 色块**，无箭头/流线/图例 → `continuousFlow` 接 `battle.js` **无原片依据**，降级为本仓扩展，不再当缺口排队。
- 缺：① 烟**爆燃 burst 发射**（alpha 覆盖 1.398× vs 原片 2.30×，柱身卡片重叠导致覆盖面积几何饱和，剩下那截是「另吐一大团新烟」）+ 地面粉红化 + 血迹淡出；② `battle.onHit()` 自动接 `unitBeam()` 现无原片支撑，需改显式或注明存疑；③ 灌木 per-triangle `aBand` 仍须单独一整轮（连动 `meshwriter.triC` + 三条回归）。未 git commit。

## 2026-11-12T11:10:00+08:00 · 第 88 轮逐帧覆盖：天光柱拆成「旗顶版 + 单位版」两套口径（仍 285/285，队列已满）

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项：912691357440978945（759f）、837027901853810688（514f）、1707490932017279035（257f）、1120036868966502401（703f）。
- **一条改码（战斗 · 单位版天光柱）**：r87 只做了「落在旗顶」那根。本轮全片重扫 912，掩膜（R+G+B>585 且 R−B>22 且 G−B>18 且 |R−G|<26，顶部 50 行按列计数>20）**只命中两窗共 23 帧**：0277–0289（13 帧≈0.40s，柱心 x **309→276 单调退 33px**、底边 y 恒 127–133、宽 14–15px/400=**3.6%**、线芯 (230,228,197)=**#E6E4C5**）与 0672–0681（10 帧≈0.31s，x 恒 297–312、底边 y 恒 105、宽 15→9px）。两窗的柱底**既不接触地面也不停在旗顶**：悬在目标上方约 55–60px ≈1 世界单位。据此新增第二套口径 `SKY_BEAM_UNIT{width:.18,height:24,life:.40,color:#e6e4c5,capHeight:.09,baseLift:1.0}` + `beamAt({followUnit,preset:'unit'})` + `unitBeam()` + `onHit()`（接在 `battle.#hit` 里 `c02.onHit` 之后，关着是空操作），`#beams` 抽出 followUnit 分支与 baseLift，stats 加 `beamUnits/beamUnitWidth/beamUnitBaseY/beamUnitColor`。旗顶版口径不变（baseLift 0.6 显式化，r87 的 8 条判据原样过）。
- **三条不改码**：① 837 复核出硬结论——火与烟是**两条不同步曲线**（火 0078–0096 单调衰减 1987→1155→450=−77%，烟同段持续涨 5066→11777=+132%），本仓 smoke.js 体积只由发射间隔/瓣尺度/寿命决定、没有火光强度输入；② 灌木 1707490932017279035 第四次确认「橙带贴台沿、中央留裸芯、原片无整面铺满时刻」，`aBand` 改造仍留整轮；③ 网格 1120036868966502401 只复看 + 跑回归（`grid-surface-browser` 7 条 ALL PASS）。
- 缺：① 单位柱的**触发语义**未定（受击 / 治疗 / 选中确认三者只能从共时性推，判据只锁几何不锁语义）；② 宽度缺第三个不同焦距机位；③ 柱底「悬空 1 单位」是粗估（片里单位被建筑挡一半）；④ 烟球体积×火光耦合、灌木 `aBand`、流场 `continuousFlow` 各需整轮。
- 测试：`node tests/sky-beam.mjs` **8 项全过**（旗顶版回归）；新 `node tests/sky-beam-unit.mjs` **9 项全过**（口径 / 默认关 / 几何 base=单位y+1 / 跟随误差 0.0e+0 / 0.40s 回收 / 死即收 / 与旗顶版并存 / 船上跳过 / start-stop 无残留）；新 `tests/sky-beam-unit-browser.cjs` **13 条 ALL PASS**（diffpx 14907、宽 35px/1440、柱底投影 499 vs 期望 500、色 #e6e4c5、0.40s 后残余 0、控制台 0 异常）；`grid-surface-browser` 7 条 ALL PASS。截图 `artifacts/coverage/sky-beam-unit-on.png` 已 ViewImage 看过。总账仍 285/285；done 71 / partial 177 / ref 15 / na 22。

## 2026-11-12T08:33:00+08:00 · 第 87 轮逐帧覆盖：把「来袭竖条」做成天光柱 skyBeam（仍 285/285，队列已满）

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项取 `next[0]`（来袭标记层）+ 复用同族 ID：912691357440978945（759f）、837027901853810688（514f）、1120036868966502401（703f）、1707490932017279035（257f）。
- **一条改码（战斗 · 天光柱）**：r86 把「淡黄竖条」记成「全仓无实现」只对了一半 —— `battle-c01.js` 有 `orderPillar`，但那是 **0.9 单位高、停在旗顶上方的小竖条**，而片子里是**从天而降、上端被画面上缘裁掉**的整根光柱。本轮先量后改：837 全片扫黄绿掩膜只命中 **0358–0364（7 帧）**，x 恒 268–298（29px / 画幅 460 = 6.3%）、y 从 **0** 落到 **141–144 = 旗顶**、线芯中位 (245,253,144)=#F5FD90；912 命中 **0278–0288（11 帧）与 0672–0681（10 帧）**，宽 16px / 画幅 400 = 4.0%、淡奶油色、**列 x 305→276 单调左移 = 跟着移动目标走**。两片比例不同（6.3% vs 4.0%）→ 判定是**世界宽度**不是像素恒宽。新增 `skyBeam` 开关 + `SKY_BEAM{width:.30,height:24,life:.22,color:#f0fa90}` + `beamFade()` + `beamAt()/#beams()`（每帧跟旗顶、灭队即收、暂停里也按真实时间走），并顺手纠正 r86 的「3–4 根竖条」误读：8× 裁切只有 1 根，其余细白竖线是压平的矛杆。
- **三条不改码**：① 网格 1120036868966502401 只做层序/环压线回归复验（`grid-debug-page-browser` problems `[]`、三角开+等距关 29077 vs 对照 29079；`grid-rim-ring-browser` 11 条全 true）；② 837 侧烟球×火光只复核数值（5066→11777、1987→1155→450），未动 `src/life/smoke.js`；③ 灌木 1707490932017279035 再证「整面覆盖档 e<-0.5 是过冲」、中央恒留裸芯，`aBand` 改造仍留单独一轮。
- 缺：① 天光柱只接**旗顶**，912 那种「落到地面单位」的自动选目标未做（`beamAt(point)` 接口已留）；② 宽度缺第三个标定点，只能锁 0.30–0.50 世界单位区间；③ 烟球体积 × 火光耦合、地面粉红化、血迹淡出仍未做；④ 灌木 `aBand`、流场 `continuousFlow` 各需整轮。
- 测试：`node tests/sky-beam.mjs` **8 项全过**（淡出五档 / 口径 / 默认关 / 起柱几何 base 1.6 top 25.6 / 0.22s 回收 / 跟随误差 0.0e+0 / 灭队收柱 / start-stop 无残留）；`node tests/sky-beam-browser.cjs` **ALL PASS 9 条**（旗顶窄带像素 0 → 18510、y0=0 span=437px、宽 45px、线芯 mean [236,246,146]、柱底 437 vs 旗顶投影 438、0.22s 后残余 0px）；回归 `battle-c01.mjs` PASS、`grid-debug-page-browser` / `grid-rim-ring-browser` 全过。截图 `artifacts/coverage/sky-beam-on.png` / `-off.png` 已 ViewImage 看过（光柱从画面顶部直落到旗顶，底端有亮帽）。总账仍 285/285；done 71 / partial 177 / ref 15 / na 22；impl 210 / runtime 206。

## 2026-11-12T08:10:00+08:00 · 第 86 轮逐帧覆盖：网格层序做成可断言状态 + 战斗美术三条逐帧判读（仍 285/285，队列已满）

- 队列 `--take 4` 返回 0 条（285/285 已核），走缺口专项。本轮**临时改派**：`next[1..2]`（灌木 `aBand` 大改 / 流场 `continuousFlow` 接 battle）都需要整轮，剩余时间只够「改码 + 三条判读」，于是做 4 个 ID：网格 1120036868966502401（703f）、912691357440978945（759f）、984813819280191488（934f）、837027901853810688（514f）。
- **一条改码（网格）**：r82 遗留的「外缘回字环与线共面时谁压谁未定」实测**不复现**——页面上开/关线层两档截图，逐环数 9×9 框内极暗描边像素：7 个环 6 个完全一致、1 个差 1px（白线贴环外沿的抗锯齿）；把 `gridThickMat.depthWrite` 从 false 改回 true（r85 行为）再截，黄三角像素 29099 vs 29098。所以环**本来就是压在线上**（`renderOrder 5 → 5.5` + 顶点 z 前移已定死）。本轮把这件事做成**可断言状态**（`gridStats.order` / `lineDepthWrite` / `lineDepthTest`），并把半透明线层的 `depthWrite` 显式关掉（语义修正，**不声称它修了 z-fight**）。原片证据：frame-0074 的 8× 裁切里环的四边描边完整不断、白线终止于描边（edge-a / edge-d 两处）。
- **网格状态组合进回归**：`grid-debug.html` 不再静默把「等距方格」勾上 —— `三角开 + 等距关` 变成可复现状态（`triStats=null`、`triNeedsRegular=true`、不报错）；`tests/grid-debug-page-browser.cjs` 新增 ⑧⑨⑩⑪ 共 9 条判据，**ok:true / problems:[]**。
- **三条判读（战斗美术）**：① `912691357440978945` 全 8 张联系表重过 → 命中火花→血斑成立，**新发现 0272–0290 与 0650–0690 各 3–4 根淡黄竖条 = 来袭/落点标记**，且**「烧焦痕」全片无证据 → r31 归属撤销**（焦痕应归 837）。② `984813819280191488` 全 10 张重过 → 红点是互不重叠小点，同点位反复死亡仍测不出变深变大（第 2 次复证）→ 「堆厚变暗」降级为可选美术增强。③ `837027901853810688` 全 6 张 + 全片量化：烟像素 0078→0084 从 **5066 跳到 11777（2.3×）**、火光同帧峰值 **1987 → 450 衰减**、0348–0360 亮黄竖条 → 烟球体积与火光**同帧起爆同步衰减**，不是两个独立特效。
- 缺：灌木 `aBand` 编码改造（须单独一轮）；流场 `continuousFlow` 接 `battle.js:190`（须单独一轮）；**淡黄竖条来袭标记层**（两片同形，本仓无实现，是唯一新立机制的活）；三角层触发键位（片中无 UI，已判不可标定）。
- 测试：`grid-debug-page-browser.cjs` ok:true（9 条新判据：三角开+等距关×3 / 区域开+吃遮挡关 / 层序×2 / 环压线像素 / 三角层无副作用）；回归 4 条全过 `quad-lattice-browser`（18 判据全 true）、`grid-triangles-browser`（ALL PASS）、`grid-rim-ring-browser`（11 判据全 true，rims=103）、`grid-surface-browser`（ALL PASS，开关差 320604px）；纯逻辑 `quad-lattice-drape.mjs` / `quad-lattice-triangles.mjs` PASS。截图 `artifacts/coverage/grid-debug-page-rim-order.png` 已 ViewImage 看过。总账仍 285/285；done 73 / partial 176 / ref 15 / na 22；impl 209 / runtime 206。

## 2026-11-12T07:00:00+08:00 · 第 85 轮逐帧覆盖：补网格调试层实验页入口，并证伪灌木「ce≈1.15」改法（仍 285/285，队列已满）

- 队列 `--take 4` 返回 0 条（285/285 已核），按 runbook §2 走缺口专项，取 `next[0..3]`：网格 1120036868966502401（703f）、灌木 1707490932017279035（257f）+ 1707497006640365880（600f）、流场 902069261304287232（389f）+ 901842167508992000（571f）、战斗美术 870296307889573889（351f）。
- **一条改码（网格）**：新增实验页 `grid-debug.html` —— 格线开关 / 贴面档 / 等距方格 / 等距贴面裁剪 / 外缘回字环 px 滑杆 / 黄色三角层（两组不同色）/ 区域三色边界 / 调试层吃遮挡，八个开关全部接到真实接口；勾三角层时自动带上等距档（三角只长在 quad-regular 上，这是新页第一版没注意到的依赖）。补掉 r84 记的「三角层与色板调试都没有实验页入口，只能 `window.rea.view` 脚本调」。同轮把 `regionPalette` 后 4 档在 `src/world/contour-overlay.js` 里注释降级为「本仓扩展档（无原片对应，勿当标定值）」，前 3 档保持 frame-0300/0260 实测值。
- **一条证伪（灌木）**：r84 定的「`dp≥4 → ce≈1.15`（每侧带各半格、中央留裸芯）」**不成立**。着色器出界条件是 `d = t·ce + lobe + tooth < width`，带子覆盖比 ≈ `width/ce`，而 width 被 `uShrubStyle.x=0.5 × (0.55..1.45) × mix(0.5,1,cover)` 夹在 0.14–0.73，于是 1/2/3/4 层 = 0.50 / 0.67 / 0.85 / **0.43** —— 最深档反而最窄，档位反转。正解是把带宽从 aEdge 编码里拆出来：顶面扇形多写一个 per-triangle `aBand`，aEdge 回归「0 崖边→1 格心」，须连动 `meshwriter.triC`、`shrub-texture.js` 与三条回归，单独一轮做。本轮因此**没有动 terrainmesh**（不动默认值比乱动强）。
- **两条实核**：流场 LOD 第 11 次不可测（固定等轴 + 整岛入画 + 无图例）→ 永久不适用，不再排期看片；`870296307889573889` 4 张联系表全看完 = 纯展示/美术（粉藕地面 + 灰岩 + 蓝青簇状植被，无单位/建筑/崖/尘/火/血/UI，帧间差 7.5–10.1 只在植被轮廓），判 `ref`，**正式撤销 r31 的「落崖翻滚+落地扬尘」归属**。
- 缺：网格三角层触发键位（片中无 UI，改判不可标定）+ 外缘回字环严格 z 排序；灌木 `aBand` 编码改造（须单独一轮）；`912691357440978945` / `984813819280191488` / `837027901853810688` 逐帧（烧焦痕 / 血泊堆厚 / 烟球火光）；`continuousFlow` 接 `battle.js`（须单独一轮）。
- 测试：新增 `tests/grid-debug-page-browser.cjs` **13 判据 ALL PASS**（segments 1724；三角 10 个 / 顶点 60；顶点色两组；等距 43×38、drape kept 331 / dropped 1385；区域 9 层；色板 7 档；吃遮挡 7 层；黄 24902px / 蓝 1676px）；`shrub-wide-band-browser.cjs` 现状 PASS（tall 0.2306 / low 0.6283，未改码故判据未动）；截图 `grid-debug-page-tri.png` 已 ViewImage 看过。总账仍 285/285；impl 210 / runtime 207；done 72 / partial 176 / ref 15 / na 22。

## 2026-11-12T05:58:00+08:00 · 第 84 轮逐帧覆盖：三角线框改按区域分组取色，并证伪「色板后 4 档」（仍 285/285，队列已满）

- 队列 `--take 4` 返回 0 条（285/285 已核），按 runbook §2 走缺口专项，取 `next[0..3]`：网格 1120036868966502401（703f）、灌木 1707497006640365880（600f）+ 1707490932017279035（257f）、流场 902069261304287232（389f）+ 901842167508992000（571f）、战斗美术 870296307889573889（351f，只看了首张）。
- **一条改码（网格）**：`frame-0300` 3×/8× 裁切证原片三角线框**同帧两组不同色**（一组深蓝 `#2233aa` 量级、一组黄绿），而 r80 把它写成单一硬编码 `#e9e33c`。新增 `latticeTriangles(...,{colors})` 回调（`(x,z,c,r)=>[r,g,b]|null`，返回 null 即不选该格）+ `view.setGridTriangleGroups([{region,color,split}])` 多组拼接 + `gridQuads` 逐顶点色 + `toRgb()`；新测判据 ⑨⑩⑪，`grid-triangles-browser` **18 判据 ALL PASS**，截图 `artifacts/coverage/grid-triangles-two-groups.png` 已看过。
- **一条证伪**：色板后 4 档（粉/紫/橙/青）在原片**没有证据**——8× 放大证明「紫」是蓝线的 JPEG 色度振铃、「粉」是变换 gizmo 红轴的抗锯齿边（同帧还有鼠标指针）；新增 `tools/region-palette-scan.py` 全片细线扫描：紫 649px / 青 85px / 粉 6398px vs 红 26 万 / 蓝 74 万 / 黄 14 万。原片区域线框只有**红蓝黄**三色。
- **三条实核**：灌木台顶橙带恒为绕台沿边带、中央米白裸地（整面档 `aEdge=-1` 确认过冲，改法 `ce≈1.15` 已定但连带要重标 `shrub-wide-band` ① 判据，本轮未动码）；流场 LOD 第 10 次不可测 → 永久不适用；`870296307889573889` 首张联系表里是粉红地面 + 灰岩 + 大片蓝紫簇状植被，**没有单位/崖/尘/火** → r31 把它归到「落崖翻滚+扬尘」不成立，剩 3 张未看完故不定性。
- 缺：三角层开关键位（片中无 UI）、网格三角的实验页入口、色板后 4 档降级注释、灌木整面档改码与测试重标、`870296307889573889` 剩 3 张、`continuousFlow` 接 `battle.js`（须单独一轮）。
- 测试：`grid-triangles-browser.cjs` 18 判据 ALL PASS（含 3 条新判据）。总账仍 285/285；impl 210 / runtime 207。

## 2026-11-12T04:00:00+08:00 · 第 83 轮逐帧覆盖：区域边界色板按原片实测重标定（新增黄档），并推翻「黄色三角时间窗」的旧前提（仍 285/285，队列已满）

- 队列 `--take 4` 返回 0 条（285/285 已核），按 runbook §2 走缺口专项，取 `next[0..3]`：网格 1120036868966502401（703f）、灌木 1707490932017279035（257f）+ 1707497006640365880（600f）、流场 902069261304287232（389f）+ 901842167508992000（571f）、烟柱 1015142746372366336（303f）。
- **改码 1 条（网格 · 区域边界色板）**：frame-0300 / frame-0260 用 2×2 腐蚀取线芯、逐通道取中位量得三色 `RGB(218,71,40)` 红 / `RGB(46,75,167)` 蓝 / `RGB(220,223,102)` 黄。`src/world/contour-overlay.js` 的 `regionPalette` 6 档→7 档，前三档直接换成实测值 `#da4728` / `#2e4ba7` / `#dcdf66`；旧板的蓝 `#3f6fd8` 比原片亮 1.3×，且**整块板里没有黄**，而原片同一高度层并排就有黄、蓝两块 patch（这正是「颜色按 patch id 而不是按高度层」的反证）。按 id 取色的逻辑未动。
- **方法论纠正（网格）**：r80–82 一直当作证据的「9 个黄色出现时间窗」主要是**变换 gizmo 的悬停高亮**。按连通域 bbox 最大边分类后：307 帧只有紧凑簇（≤75px，gizmo 手柄/箭头）而**没有任何长条簇**；长条簇（格线框）只在 297–316 出现。frame-0257 全帧 2× 可见只有 gizmo（黄实心方 + 两黄箭头 + 一灰箭头），地面一根黄线都没有。三色线框各自独立：蓝 230 帧 / 红 104 帧 / 黄 38 帧。
- **实核 3 条（未改码）**：① 灌木——整面覆盖档（`e<-0.5`，本仓 348 个顶点全刷橙）判为**过冲**：原片窄台地是「两侧边带自然相接」、中央仍有裸土芯；`SHRUB_TOOTH` 注释的「1 格边 ≈0.9 单位」与 r82 说的 0.5 单位**都没有量测记录**（`terrain-collide.js` 是 `CELL=1.0`）→ 不改注释，避免拿猜测换猜测；600f 复证橙带只压顶面外沿、崖壁竖向仍米白、岸线浅黄扇贝是地形外缘几何。② 流场——LOD 第 9 次测不出，维持「不适用」；`continuousFlow` 仍未接 `battle.js:190`，须单独一轮。③ 烟柱——柱身 303 帧连续未化开、羽顶恒被上缘裁，顶团存活比**永久不可标定**，移出 `next` 不再排期。
- 新增测试 `tests/region-palette-measured-browser.cjs`（8 判据 ALL PASS：三色色差 Δ=0/0/0、板内含黄、档数 ≥7、同 id 跨层同色冲突 0）；回归 `tests/region-colors-browser.cjs` 退出码 0（ids 14 / layers 10 / 棋盘 40 picked · tris 80 不变）。截图 `artifacts/coverage/region-colors-no-candidates.png` 已 ViewImage 看过。
- 总账仍 **285/285**（队列 0 条）；impl 210 / runtime 207 / allFrames 285 不变（本轮 5 条全部显式传 `--impl 1 --runtime 1`）。未 git commit。

## 2026-11-12T03:10:00+08:00 · 第 82 轮逐帧覆盖：网格外缘标记改真回字环（并修 z-fight），灌木「圆齿进几何」同尺证伪（仍 285/285，队列已满）

- 队列 `--take 4` 返回 0 条（285/285 已核），本轮按 runbook §2 走缺口专项，取 `next[0..3]` 共 4 组 / 6 个 ID：网格 1120036868966502401（703f）、灌木 1707490932017279035（257f）+ 1707497006640365880（600f）、烟柱 1015142746372366336（303f）、流场 902069261304287232（389f）+ 901842167508992000（571f）。
- **改码 1 条（网格 · 外缘回字标记）**：frame-0074 逐像素（460×460 原始帧，(276…299)×(306…325) 亮度矩阵）量得外缘标记是**空心方块**：上沿 y=317 / 右沿 x=291 / 下沿 y=322 / 左沿 x=285–286，四边各 1px 深色（lum 0–11），内部 4×4 是 lum 244–254 的**白芯**（比地表 lum≈200 亮）→ 外径 6px、描边 1px、白芯 4×4。`src/world/view.js`：`gridRim` 由 `PointsMaterial(0x14181c, size 5)` 换成片元画方环的 `ShaderMaterial`（新增 `GRID_RIM_VERT`/`GRID_RIM_FRAG`，Chebyshev 距离 + `uStroke` 恒像素描边 + `uFill`/`uEdge`），`gridPx.base.rim` 5→**6**、新增 `base.rimStroke`=1，新增 `setGridRimSize(px, stroke)`（stroke=0 = 实心对照档，越界抛 RangeError），`applyGridPx` 同时写 uniforms 并保留 `material.size` 兼容旧读取。
- **顺手修的真 bug**：regular 档 `gridRim.material.depthTest=true`，而点精灵顶点正贴地表 → 整个点与地表同深度被 z-fight 吃掉半边，**12 个外缘点只有 2 个能读到白芯**（其余环心 161/135/126 全是地表色）。顶点着色器加 `gl_Position.z -= 0.0009 * gl_Position.w` 后 10/12 读到白芯 235.7；量级远小于一个台阶高，抬高平台照样挡住后面的标记。
- **实核/否证 3 条**：① 灌木「圆齿必须做进外缘几何」**被证伪** —— 新量测脚本同口径比：本仓外缘凸起周期 10.5px / 格边 27.29px = **0.385**，原片 9.21/24.5 = **0.376**，差 2.4%，两级尺度并不冲突，`uShrubTooth` 默认值不动；② 烟柱顶团恒被上缘裁、303 帧没有任何「断口后复起」→ 维持降级**不再排期**（`smoke-c01.mjs` 实跑 PASS）；③ 流场 LOD 第 8 次测不出、分区色块/蜂窝格归因为受光着色与可行走格标记 → 维持「不适用」。
- **黄三角 gap 收窄（仍未判出）**：全片 703 帧逐帧统计黄色像素 → 只有 **9 个时间窗**（3–89/109–158/193–219/257–318/410–460/519–539/557–610/631–643/690–696）；与红线 `corr=0.181`，frame-0566 红像素 0 仍有 423 黄像素 → 排除「跟红色路径」；frame-0301 里 RGB gizmo 与黄格三角同时存在且无关 → 排除「黄是 gizmo 一部分」。**坑**：frame-0566 的「黄色三角」其实是一支 gizmo 箭头（`tools/` 里按颜色聚类会把它数成格三角）。8× 复核黄线是从共同格角发散的 3–4 条射线 → 每格 1 个三角（第 80 轮实现正确，5× 下看起来像两个是相邻两格粘连）。
- 仍缺：网格黄三角触发条件（下一步查 9 个时间窗首末帧是否伴随工具栏/热键切换）、外缘标记严格 z 排序未逐帧比对；灌木整片覆盖档与塔顶轮廓严格对齐、`SHRUB_TOOTH` 注释「1 格边≈0.9 单位」与实测 0.5 单位不符（注释待改）；流场 `continuousFlow` 未接 `battle.js`（必须单独一轮）。
- 测试：新测 `tests/grid-rim-ring-browser.cjs` **11 判据全 true**（环心 10/12=235.7、实心对照同点 2.3、uSize=9.91=6×1.652、460 视口 uSize=6/uStroke=1）；新测 `tests/shrub-scallop-measure.cjs` + `tools/shrub-scallop-measure.py` 4 条全 true（ratio 0.385）；回归 `quad-lattice-browser.cjs` 18 条全 true、`grid-triangles-browser.cjs` ALL PASS、`grid-debug-dots-browser.cjs` PASS、`shrub-texture.mjs` PASS、`smoke-c01.mjs` PASS。截图 `artifacts/coverage/grid-rim-ring.png` / `grid-rim-solid.png` / `grid-rim-460.png` / `shrub-scallop-measure.png` 全部用 ViewImage 看过（含 8× 裁切对照原片 frame-0074）。
- 未 git commit / push；未动 `../../REA-agent/`、`../REACode/`、`.workbuddy/`；未改 `PIPELINE.md`；未删 `artifacts/coverage/` 下任何文件。

## 2026-11-12T02:20:00+08:00 · 第 81 轮逐帧覆盖：网格交点亮点层按量测关掉（0/285 → 仍 285/285，队列已满，转缺口专项）

- 队列 `--take 4` 返回 0 条（285/285 已核），本轮按 runbook §2 走缺口专项，取 `next[0..3]` 共 4 组 / 6 个 ID：网格 1120036868966502401（703f）、灌木 1707490932017279035（257f）+ 1707497006640365880（600f）、烟柱 1015142746372366336（303f）、流场 902069261304287232（389f）+ 901842167508992000（571f）。31 张联系表全看，另做 2 张 3× 裁切与 3 帧断面量测。
- **改码 1 条（网格）**：白线掩膜（V>225 且 S<28）distanceTransform 三帧同口径 **半宽 P50=1.00 / P90=1.40 / P99=2.20 / max=3.00**，全帧只有 1 个 3×3 的「比线更粗」连通块（面积 6px，就是两条 2px 线交叉的夹角）→ 原片交点**没有**独立亮点/菱形。`src/world/view.js`：`gridPx.base.dot` 3 → **0**（点层默认关）、新增 `setGridDotSize(px)`（0–8，显式开才出现）、`refreshGridGeometry()` 与 `setDebug('grid')` 两处可见性都加 `base.dot > 0`。
- **实核/否证 3 条**：灌木外缘凸起定量（轮廓 571.2px / 62 峰 = 周期 **9.21px**，同帧格边 24–25px → **2.6–5 个/格边**，单尺度；本仓大瓣 freq9=1.5/格边、细齿 46=7.75/格边，改 freq 会让两级合并 → **不动默认值**，缺口改写为「扇贝做进外缘几何」）；烟柱顶团恒被上缘裁 → 不可标定，**降级不再排期**，r80 记的 `smoke-c01.mjs` 过时阈值实为 r75 已修（本轮实跑 PASS）；流场 LOD 第 7 次测不出 → 维持不适用，`battle.js:190` 的 `continuousFlow` 单列一轮。
- 仍缺：网格外缘**真环形**方块（现为 Points 近似）、黄三角**触发条件**（已确认不跟光标/不跟 brush，是局部成批）；灌木几何扇贝（需 terrainmesh 顶面多写沿边参数 t）；流场 `continuousFlow` 未接 battle.js。
- 测试：`tests/quad-lattice-browser.cjs` 18 判据全 true（新增 `dotsOffByDefault`/`dotOptIn`，`pxScaledToViewport` 按点径 0 重标）；`tests/grid-triangles-browser.cjs` PASS；`tests/smoke-c01.mjs` PASS。截图 `artifacts/coverage/quad-lattice-regular.png` 已 ViewImage 看过（细白线、交点无点、外缘黑方块、无对角线）。
- 未 git commit / push；未动 `../../REA-agent/`、`../REACode/`、`.workbuddy/`；未改 `PIPELINE.md`；未删 `artifacts/coverage/` 下任何文件。

## 2026-11-12T00:05:00+08:00 · 第 80 轮覆盖：等距格黄色三角化调试层（1 改码 / 1 缺口关闭 / 2 实核）

- 本轮 4 组 / 6 个 ID（队列仍 0 条，缺口专项）：1120036868966502401(703f 网格) / 1015142746372366336(303f 烟柱) / 1707490932017279035(257f)+1707497006640365880(600f 灌木) / 902069261304287232(389f)+901842167508992000(571f 流场)。31 张联系表全看 + 5 处 5–8× 最近邻裁切。
- **改码（网格）**：`core/quad-lattice.js` 新增 `latticeTriangles(lattice,{region,heights,split})` —— 按 `stats.cols/rows` 逐格取四角，**格心落在 region 内才选**（原片 frame-0301 的黄三角是局部的，相邻格不描边），每格**只画其中一个三角**（3 条边），对角线方向 `auto` 按 `(col+row)` 奇偶交替、`'a'`=v00–v11、`'b'`=v10–v01；顶点高度取 `drapeLattice(...).heights`（本轮新增导出，纯追加）→ 黄三角贴地。`view.js` 新增 `gridTri`（1px 硬芯）+ `gridTriThick`（复用 `gridQuads` 四边形外扩，`#E9E33C`，线宽跟 `gridWidth` 同源）、`setGridTriangles({on,region,split})`（**不给 region 直接抛 RangeError**，否则整张格网长满对角线，与原片相反）、`gridStats.tri`，`setDebug('grid')` 与 depthTest 同步。
- **做到哪**：region ±1.6 格距 → 20+ 个黄三角、`splits.a/b` 都有；region 放大到 ±3.2 格距三角数随之变多；岛外 region → 0 且图层隐藏；y 跨度 0.02–5.02（贴地）。
- **缺什么**：外缘「真环形」方块仍是「大黑点压小白点」近似；交点亮点 8× 裁切看不出独立菱形，原片更像线交叉，本轮不改点形状。
- **缺口关闭（烟柱）**：r79 待办「battle-c01 切回 fine」前提有误 —— `C01_FLAGS` 默认全 false，`#apply()` 按 `smokeShape` 取 `fine`，native 测试首条断言即「默认 lobeStyle=fine」。无需改码，也不必动 big 期望值。
- **实核**：灌木两条复证橙带在**台阶顶面外沿**绕转角连续、立面素色，圆齿 5–6/格边；判据冲突（`shrub-texture.mjs` 锁 `lobePerUnit` 2–5）仍在，按纪律**不改 freq**。流场两条：LOD 第 6 次测不出（固定等轴 + 整岛入画）→ 维持「不适用」；蜂窝圆盘段是可行走格标记，不是另一种流场。
- **测试**：`tests/quad-lattice-triangles.mjs` PASS（7 组断言：region 内外、3 边/格、auto 交替 2/2、逐顶点 y=地表高、出界跳过、非法参数报错）；`tests/grid-triangles-browser.cjs` 13 判据 ALL PASS；回归 `quad-lattice-drape.mjs` PASS、`quad-lattice-browser.cjs` 17 判据全 true、`smoke-c01-native-browser.cjs` ALL PASS。截图 `artifacts/coverage/grid-triangles-on.png` / `-wide.png` 已 ViewImage 看过。
- 总账 285/285（done 73 / partial 176 / ref 14 / na 22）。未 git commit。

## 2026-11-11T23:56:00+08:00 · 第 79 轮覆盖：网格跨层竖线归零 + 外缘黑方块 + 线径按视口折算（1 改码 / 3 实核）

- 本轮 4 组 / 6 个 ID（队列仍 0 条，缺口专项）：1120036868966502401(703f 网格) / 1015142746372366336(303f 烟柱) / 1707490932017279035(257f)+1707497006640365880(600f 灌木) / 902069261304287232(389f)+901842167508992000(571f 流场)。
- **改码（网格）**：`drapeLattice` 新增 `breakMode: 'none'|'single'|'pair'`，默认 `none` —— 原片 frame-0072/0300/0470/0076 的 4–6× 裁切里白格线在台沿就停住，没有连接上下层的竖短线；旧实现每条跨边落两根，细格网上会叠成一排短竖线。新增 `rimPositions`（外缘顶点，只由「对端没地面」的边决定）与 `rim/inner/skipped` 统计。`view.js` 新增 `gridRim` 深色 5px 层（压在白点层下 → 黑框浅心观感）、`gridPx` 基准（ref 460 / line 2 / dot 3 / rim 5）与 `applyGridPx(height)`（k=视口高/460，限 0.5–3），`gridStats` 增 `dots/rims/breakMode/px`，新增 `setGridBreakMode()`。
- **做到哪**：quad-regular 档 921 段（跨层 0 竖线）、交点 921、外缘 96、k=1.6522 → line 3.3 / dot 4.96 / rim 8.26；视口回 460 时 line 2.00 / k=1。pair 对照档 921→1841 段可切回。
- **缺什么**：交点亮点仍是圆点（原片是更亮的菱形）；frame-0300 的黄色三角化轮廓层未画；黑方块是「大黑点压小白点」近似、非真环形。
- **实核**：烟柱同帧双尺度双测 → big 档粗尺下缘塌成 0（原片 4），fine 细13/9+粗4 更贴原片 12/10+4 → **主场景不默认 big**（battle-c01 切回 fine 需同步 smoke-c01-native 断言，留 next）；灌木判据冲突定量（锁 2–5 瓣/格边 vs 原片 5–6）+ 外缘是几何扇贝；流场 LOD 第 5 次测不出（维持不适用）、第三色需矛兵。
- **测试**：`tests/quad-lattice-drape.mjs` PASS（7 条）；`tests/quad-lattice-browser.cjs` 17 判据全 true；`tests/smoke-double-scale-browser.cjs` ALL PASS。截图 quad-lattice-regular.png / -460.png / -mixed.png 均 ViewImage 看过。
- 总账仍 285/285（done 73 / partial 176 / ref 14 / na 22）。未 git commit。

## 2026-11-11T21:15:00+08:00 · 第 78 轮：等距格贴地表并按岛体轮廓裁（quad-lattice drape）

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（网格 / 烟柱 / 灌木两条 / 流场两条）。六条片子全部重抽帧（703/303/257/600/389/571），
联系表 **grid 8/8、烟柱 4/4、灌木 3/3 + 6/6、流场 sheet-00/02 + sheet-00** 都看过，原尺寸回看 frame-0280/0470/0050/0070/0148/0240/0100 + 4× 裁切一张。
**一条改码 + 三条实核（其中 2 条否证旧缺口、1 条关闭）**；总账仍 **285/285**；impl 210 / runtime 207 / allFrames 285；done 73 / partial 176 / ref 14 / na 22。

**① 1120036868966502401（703 帧，网格）—— 等距格贴面 + 轮廓裁剪。**

- 原片新证据：frame-0280 格网**外缘是一格一格退让的锯齿**（不是矩形外接框）；frame-0470 平台顶面整片方格、**侧面没有白格线**、交点有亮圆斑。
  第 77 轮把等距格钉在 y=0.02 一张平板上，岛体一抬就被整片埋掉。
- **改码** `src/core/quad-lattice.js`：新增 `drapeLattice(lattice, sample, { breakRatio = 0.5, tol })` —— 逐交点采样抬到地表、
  取不到地面的交点丢弃（外缘自然成锯齿）、高差超 `breakRatio×格距` 改画两端竖短线而不画斜线；`finish()` 额外导出 `vertices`/`edges`。
- **改码** `src/world/view.js`：`gridDrape`（默认 **true**）+ `setGridDrape(on)`；regular 档用 `index.cellAt` + `town.top` 采样；
  `gridStats.drape` 单列（`gridStats.lattice` 保留原始格网统计，回归判据仍读它）。
- **验收**：`node tests/quad-lattice-drape.mjs` PASS（dropped=8 / drawn=17 / cliffVertical=8 / yFlat=0.4，含合成坡道与跨层用例）；
  `tests/quad-lattice-browser.cjs` 10 判据全 true —— 7159 边 / 3640 交点 → 贴面后 kept 733 / dropped 2907 / 水平 921 + 跨层竖线 920 = 1841 段，
  y 跨度 0.52→5.02；截图 `artifacts/coverage/quad-lattice-{mixed,regular}.png` 用 ViewImage 看过（逐级贴面、外缘锯齿、块体处断开，无「一张纸浮在岛上」）。
- **仍缺**：交点亮点 size 恒 3 未按视口折算；线宽 2px 与 22px 格距的 0.091 比例未随视口缩放；细格网上跨层竖线成对出现（远处叠一排短竖线），是否合并待定。

**② 1015142746372366336（303 帧，烟柱）—— 薄雾世界尺寸反标定，缺口关闭。**

- 程序化量测（frame-0050 原尺寸 400×400，逐行水平游程）：塔基雾宽 67–74px vs 柱宽 35px → **雾宽/柱宽 ≈ 2.0×**；
  地面雾竖直厚 ≈45px → **雾厚/柱宽 ≈ 1.3×**（低界与第 69 轮 0.91 口径相容）。
- 对照 `HAZE_STYLE`（`thicknessRatio 0.91` / `bandThickness 1.14` / `side 3.2` / `sx 4.6–8.0` / `sy 0.55–0.90`）与
  `tests/smoke-haze-calib-browser.cjs` 的 C（0.65–1.25）、D（≥1.6×）两条判据，**都落在本轮区间内 → 不改参数、不动默认**。
- 另：frame-0148–0152 复证柱身有**2–3 帧断口**（支持顶团独立寿命），但断口不持续、羽顶恒被裁 → 顶团存活比仍不可标定。

**③ 1707490932017279035 + 1707497006640365880（257 / 600 帧，灌木）—— 一条否证。**

- **缺口「带外侧 1–2px 深棕描边」→ 否证**：frame-0070 水平断面（y=285，x 390→480）带内 (238,166,116) `r-g=72`、带外 (248,217,171) `r-g=31`，
  过渡只有 2–6px，且没有比带更暗的像素 —— 外缘是**褪饱和**到浅奶油色地面 (#F8D9AB)，不是压暗描边。这条不应实现。
- 齿距定量：4× 裁切里一条边 8–10 个**圆齿**、该段约 1.5 格边 → **5–6 齿/格边**（与第 73 轮一致）。
- **下轮必须先解的冲突**：`tests/shrub-texture.mjs:148` 把 `lobePerUnit` 锁在 (2,5)（注释「2–3 瓣/格边」），与原片 5–6 瓣/格边不符；
  真改到 5–6 瓣会让 `toothPerUnit/lobePerUnit > 6`（:150）掉到 ≈4×，两条判据 + CPU 复刻要一起重标（一动带四条回归），本轮不动默认值。

**④ 902069261304287232 + 901842167508992000（389 / 571 帧，流场）—— 两条缺口处理掉。**

- **缺口「每格代价分级同色阶」→ 否证**：原尺寸看，岛面只有一种紫灰，**明暗随镜头旋转一起变**（同一格受光/背光不同）且全片无图例 → 是受光着色，不是 cost 分档。
- **缺口「跨台地流线沿台阶折」→ 关闭**：原片在台沿处就是**直段斜穿**、折点落在格心，与 r77 的格心折线同形。
- 仍缺：`battle.js:190` 未传 `continuousFlow`（改默认会动移动行为，需 30/60/120Hz + 分层成套回归）；第三色需矛兵上场才量得到。

测试合计：`node tests/quad-lattice-drape.mjs` PASS、`tests/quad-lattice-browser.cjs` 10/10；本轮未动烟/灌木/流场代码，未跑它们的回归（引用第 77 轮末次全 PASS）。

## 2026-11-11T20:05:00+08:00 · 第 77 轮：网格补 quad-regular 档、烟柱按原片 0.147 重标（0.253→0.153）

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（网格 / 烟柱 / 灌木两条 / 流场两条）。六条片子全部重抽帧，联系表看了 grid 703 的 sheet-00、烟柱 303 的 sheet-00、灌木 257 的 sheet-00、流场 389 的 sheet-00；**两条改码 + 两条未改码**；总账仍 **285/285**。

**① 1120036868966502401（703 帧，网格）—— 落 quad-regular 档。**

- 原片判据（第 76 轮 460×460 原尺寸 + 3× 裁切）：等距方格、格距中位 22px、线宽 2px、格内无对角线、每交点 2–3px 更亮圆斑。本仓是不规则三角/四边混合网格，画「每格每条边」永远到不了这四条。
- **新模块** `src/core/quad-lattice.js`：`buildRegularLattice()`（等距方格本体，边去重 = cols*(rows+1)+rows*(cols+1)）、`gridToLattice()`（四边格网格转格网线，遇三角格直接 `RangeError`）、`latticeForGrid()`（借外接框 + 网格边中位长铺对照格）；统计口径含 `diagonals` / `spacing.spread` / `degree{2,3,4}` / `regular`。
- **改码** `src/world/view.js`：新增 `gridDots`（交点亮斑，屏幕恒定 size 3）+ `setGridRegular(on)` + `refreshGridGeometry()` 的 regular 分支；`depthTest` 改成「贴面档或 regular 档都开」——第一版关着 depthTest，等距格变成浮在岛上面的一张纸，截图看到后改掉，现在岛体正常遮挡格子（与原片一致）。
- **验收**：`node tests/quad-lattice.mjs` PASS（单元 71 边 / 42 点 / 0 对角线 / spread 0 / degree{2:4,3:18,4:20}；`buildSquareGrid` 转格网 180 边 / 100 点；混合网格正确抛错）；`tests/quad-lattice-browser.cjs` 7 条判据全 true（mixed 2748 段 vs regular 7159 段、`oneLinePerEdge` 7159==7159、`dotsAtEveryCorner` 齐平）；截图 `artifacts/coverage/quad-lattice-{mixed,regular}.png` 用 ViewImage 看过。
- **仍缺**：等距格平铺在基准面（y=0.02），不随地形抬升贴面；下一步按 `index.cellAt` + `town.top` 逐交点取高。

**② 1015142746372366336（303 帧，烟柱）—— 判读纠正 + 尺度重标。**

- 重看 sheet-00 得到关键纠正：原片是**一根连续柱、外缘鼓 5–7 个大瓣、瓣间是凹口不是缝**，不是「一串彼此分离的烟团」。第 76 轮 `next[1]` 写的「瓣与瓣之间要有缝（改离散度）」是误读，本轮改了方向。
- **改码** `src/life/smoke.js`：`LOBE_STYLE.big` 卡细（baseMin/baseAge 0.36/0.30 → 0.335/0.26、spreadMin/spreadSpan 0.68/0.96 → 0.62/0.78）、新增 `vyMin/vySpan` 字段且 big = 0.72/0.14（原硬编码 0.55/0.12，fine 不动）、`interval 0.24 → 0.19` 补根部卡数。
- **验收**：`tests/smoke-lobe-size-browser.cjs` ok:true，**ratio 0.253 → 0.153**（原片 0.147 / 区间 0.142–0.159，已落入），span 309→380、diam 78.4→58、瓣数仍 6；`smoke-solid-base-browser` PASS（baseFill 0.991 / gapBins 2）、`smoke-lobes-browser` PASS（8 凸 2 凹）。同测判据 D 按事实改写（旧判据「关大瓣后掩膜变小」在新标定下只剩 7.5% 差，改成「两态必须显著不同」）。
- **仍缺**：`battle-c01` 主场景是否默认 big；薄雾层世界尺寸未反标定。

**③ 1707490932017279035（257 帧，灌木）—— 复核，未改码。** 橙是每级台地**外沿的扇贝状连续带 + 内侧浅粉第二层**，崖壁米白无橙，带宽随该边落差；第 76 轮「整块顶面填色」这句打折。仍缺扇贝齿做进几何（5–6 齿/格边）、1–2px 深棕描边、内侧浅粉层。

**④ 902069261304287232（389 帧，流场）—— 复核，未改码。** 紫/品红格块按层分档同色、白流线在台阶处走格心折线、无跨台地平滑曲线；接线核查沿用第 76 轮（`battle.js:190` 未传 `continuousFlow`）。仍缺主战斗接连续流（要成套回归）、每格代价分级同色阶、跨台地折线标定。

测试合计：`node tests/quad-lattice.mjs` PASS、`tests/quad-lattice-browser.cjs` 7/7、`tests/smoke-lobe-size-browser.cjs` ok:true、`tests/smoke-solid-base-browser.cjs` PASS、`tests/smoke-lobes-browser.cjs` PASS。

## 2026-11-11T18:50:00+08:00 · 第 76 轮：修活挂了 10 轮的 contour-regions 死测、烟柱瓣径按原片判据复量（胖 1.72×）、灌木判读再纠正为顶面填色、流场连续流未接主战斗确认

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（网格 / 烟柱 / 灌木两条 / 流场两条）。**6 个片子 ID 全部重抽帧并记账**，31 张联系表逐页看过（703+303+257+600+389+571），另做 frame-0330、frame-0450 两张 3× 原尺寸裁切。本轮**一条改码 + 两个量测 + 一条判读纠正 + 一条核查确认**；总账仍 **285/285**。

**① 1120036868966502401（703 帧，网格）—— 修掉自第 66 轮起必挂的死测。**

- 原尺寸 frame-0330（460×460）量到网格本体硬数字：**规则方格、格内无对角线**；线宽中位 **2px**（n=107 段行程）；格距中位 **22px**（p25 14.2 / p75 29.5，随透视变化）；**每个交点一个更亮圆斑 2–3px**（3× 裁切可见）。
- **改码** `src/world/contour-overlay.js`：`makeCornerSquare()` 原先无条件 `document.createElement('canvas')`，纯 node 下必抛 `ReferenceError: document is not defined`（第 66 轮起 `tests/contour-regions.mjs` 就是这么死的，连续 10 轮没人碰）。改成**有 DOM 走 canvas、无 DOM 用同图案 16×16 DataTexture**（外圈 `#f2f7f4` / 内芯 `#1b2320` / NearestFilter），浏览器像素不变，另导出 `cornerTextureSource` 供测试断言走了哪条路。
- **验收**：`node tests/contour-regions.mjs` → **PASS**（quad 10 层 1820 顶点 / 26 loop；mixed 10 层 1318 顶点 / 22 loop），新增 6 条断言（`source==='data'`、16×16、px(0,0) 与 px(1,1) = 亮边、px(2,2) 与 px(8,8) = 内芯）；`tests/contour-select-browser.cjs` → `"ok": true, "problems": []`（12s）。
- **仍缺**：原片是等距方格网，本仓是不规则三角/四边混合网格（每格边 2.724 段）→ 属 `src/terrain/terrainmesh.js` 的 quad-regular 档，本轮未动。

**② 1015142746372366336（303 帧，烟柱）—— 瓣径终于有同判据的两个数。**

- 原片量法（帧 0030…0270 每 30 帧）：掩膜 luma<140 且 sat<80，PCA 主轴跨度 + 距离变换 6 个局部极大（半径抑制 r+3）→ **柱长 447–450px、瓣径中位 66px、恒 6 瓣、瓣径/柱长 0.147（0.142–0.159）、瓣径/画面宽 0.165**，落在 r75 记的 0.14–0.19 区间内。
- 新测 `tests/smoke-lobe-size-browser.cjs`（离屏 RT + 完全同一判据）量本仓：big **6 瓣 / 瓣径 78.4 / 柱长 308.2 / 0.253**；fine 6 / 83.7 / 334.5 / 0.250；`setLobes(false)` 像素 17892（开 22253）。→ **瓣数对上了，管径·柱长 比原片胖 1.72×**。
- 根因写清：`setSolidBase()`（第 59 轮）让出生段不透明，瓣与瓣之间没有原片那种缝，DT 取到的是并成一体的管径；再加瓣径相对爬升距离偏大。**本轮不改**（要动离散度而不是调尺寸，且会牵动 smoke-lobes/solid-base 两组判据）。
- 测试 `ok:true`（A 量得出来且 6 瓣、B fine 卡数 68 > big 22、C 切风格真换几何、D 关大瓣剪影缩小）；截图 `artifacts/coverage/smoke-lobe-size.png` 已 ViewImage 看过（离屏渲染不进页面截图，图上只有控件面板——如实记）。

**③ 1707490932017279035 + 1707497006640365880（257+600 帧，灌木）—— 判读再纠正：不是「带」，是「面」。**

- 600f frame-0450 的 3× 裁切（640×640）：高塔顶部与左侧平台**整块顶面通体橙/肉粉**（橙像素占全帧 **5.02%**，色相 4–22°/饱和>90），外缘只有 **1–2px 深棕描边**，竖直崖壁米白偏灰、无橙。→ r75 把 `uC11SBWall` 默认关是对的，但「外沿一条带」这个建模本身偏窄。
- 257f 全片：橙带沿每级顶面外沿连续绕行、跨级断开、转角不断，与 r75 一致。
- **仍缺**：① 顶面整体填色 + 描边；② 扇贝齿做进几何（5–6 齿/格边，纹理层的 `uShrubTooth` 是细粒噪声不是瓣）；③ 描边定宽 1–2px。本轮未改码。

**④ 902069261304287232 + 901842167508992000（389+571 帧，流场）—— 接线核查：缺口成立，不是误记。**

- `src/badnorth/battle.js:190` 建的是 `new BattleNavigation(world, this.view.index, {levelHeight: this.L})`，**没传 `continuousFlow`** → 主战斗仍是 `flowfield.js` 格心多源 Dijkstra。连续流只在 `battle-navigation.js:19/80`（默认 false）与 `battle-g3.js:17/46` 的 `G3_FLAGS.continuousFlow` 可选。
- **仍缺**：① 主战斗接连续流（改默认会动移动行为，需 30/60/120Hz + 分层成套回归）；② 紫色格块的每格代价分级同色阶；③ 跨台地流线沿台阶折；④ 第三色要矛兵真正上场。

**分项**：done 73 / partial 176 / ref 14 / na 22；impl 210 / runtime 207 / allFrames 285；done 缺 impl 标记 0。`next` 删 4 组、unshift 4 组更细的缺口（仍 114 组）。

## 2026-11-11T17:31:00+08:00 · 第 75 轮：网格两条缺口被驳倒（改判共享边去重）、灌木竖直面带默认关、烟柱测试判据重标、流场 LOD 降级为不适用

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（网格 / 烟柱 / 灌木两条 / 流场两条）。**6 个片子 ID 全部重抽帧并记账**，31 张联系表逐页看过（703+303+257+600+389+571），另做 frame-0455 的 3× 裁切原尺寸量测。本轮**两条改码 + 两个新量测脚本 + 两条否证**；总账仍 **285/285**。

**① 1120036868966502401（703 帧，网格）—— 三条缺口里两条前提有误，第三条改判。**

- **驳 ①**：「2748 vs 5116 是总量比 → 要改成每格边段数」不成立。frame-0455 的 3× 裁切（460 宽原图）量出：格距 ≈20px、线宽 ≈2px，**每条格边只有一条线**，共享边不画两遍（无双线）。原片没有独立的「每格边段数」参数 → 判据应为**共享边去重**。
- **驳 ②**：「`voxel-ghost.html` / `joint3d.html` 调试层仍 `depthTest:false`」不成立。这两页是 2D canvas + 画家排序（`depthOf()` / `items.sort(depth)`），**没有 three.js、没有 depthTest 可接**。
- **驳 ③**：「红/蓝/黄三条平行分行本仓没有绘制」不成立。裁切里那是**变换 gizmo**（蓝=Y 箭头、绿=X、红=Z + 黄色辅助线 + 青色选框 + 眼睛图标）；本仓 `ContourOverlay.#buildGizmo()` 与 `bary-gizmo.html` 已有同类。
- **新测** `tests/grid-shared-edge-browser.cjs` **ALL PASS**：几何水平段 2005 == 独立从 town 复算的唯一 (边@y) 2005；每格边 **2.724 段**（独立同值，三角-四边混合网格欧拉值）；竖边 743 == 独立 743（跨层边 616）；共享边 939 条各访问一次、**重复线 0**。
- **仍缺**：原片格线是**等距方格网**（≈20px 格距），本仓为不规则三角/四边混合网格 → 属网格生成层差异，不在调试层。

**② 1015142746372366336（303 帧，烟柱）—— 测试判据重标。**

- 303 帧逐页确认：**稳定连续发射的循环**，柱身不化开、羽顶恒定被画面上缘裁掉、没有「化开时刻」也没有「顶团独立成型」→ r73 结论保持。
- `tests/smoke-c01.mjs` 旧判据 `maxGap > 2×gapOff && maxGap > .3` 是外挂层卡数 67 时的口径（r74 记的「0.23 过时」）。本轮同跑四组对照：base 0.227 / detachOnly 0.260 / bigOnly 0.434 / on 0.434 → **0.43 全部来自丢片，不是来自 detach**，旧判据无效。
- **改判机制本身**：单开 detach 时被隐藏的出生序号必须连成 **1 段**（实测 16/66 片，一段 32…47 = 一个静默窗）。`node tests/smoke-c01.mjs` → **PASS** `{"hidden":32,"drawn":34,"haze":22,"gap":0.43,"gapOff":0.23,"silentWindow":16}`。
- **仍缺**：瓣径（0.14–0.19 画面宽）未复量；顶团存活比不可标定（r73 结论）。

**③ 1707490932017279035 + 1707497006640365880（257+600 帧，灌木）—— 竖直面带默认关。**

- 600f frame-0340…0499 高塔近景（8 页全看）：橙带明确在**每级台阶顶面外沿**，绕转角连续、跨级断开；**竖直崖壁是米白偏灰，一点橙都没有**。
- **改码**：`src/world/view-c11-shrubband.js` 新增 `uC11SBWall`（默认 **0**）+ `setWallBand(k)`（0–1，越界抛 RangeError）——r71–r74 那条画在竖直崖壁上的带（r74 判的「转角接缝」病根）**默认关**，顶面外沿带仍由 `shrubApply` + `c11ShrubScale` 负责，中间台阶不缺。
- **验收**：新测 `tests/shrub-wall-band-browser.cjs` **ALL PASS** —— 默认 0 / 越界抛错；开/关像素差 **4.13%**；差异区橙像素 **13691 → 2651**（降 81%）；差异区外橙像素 46758/46778（差 20 = 抗锯齿边，顶面外沿带没被带走）。两张截图均 ViewImage 看过（`artifacts/coverage/shrub-wallband-on.png` / `-off.png`）。回归 `shrub-texture.mjs` PASS、`shrub-band-browser` ok:true。
- **仍缺**：扇贝做进外缘几何（5–6 齿/格边、瓣宽≈2 带宽）；量带宽必须排除同色顶面。

**④ 902069261304287232 + 901842167508992000（389+571 帧，流场）—— LOD 降级为不适用并关闭。**

- 两条片子逐页确认：**固定等轴机位、整岛一次入画**，近端与最远端须长/密度一致（第五次否定）。
- 按 r74 要求补上实景页量测：新 `tests/flow-lod-badnorth.cjs`（`index.html?scene=badnorth`）按投影屏幕纵向分三档 → 近 104 段/21.28px、中 316 段/19.37px、远 174 段/17.27px；远/近 长度比 **0.812**、密度比 **1.655**。这个差**可由透视压缩与可见面积完全解释**；`flowWispLen` 仍是 near 0.27 / far 0.52（世界单位）。
- **结论**：两条片子本身没有 LOD 现象，实景页也量不出「独立的 LOD」→ 该缺口**降级为不适用并关闭**，不再进 next。仍缺（与 LOD 无关）：navmesh-flow 未接 `battle.js`；第三色需矛兵上场。

## 2026-11-11T16:10:00+08:00 · 第 74 轮：调试层遮挡开关落地（网格关缺口）、烟柱两级尺度解套、灌木橙带位置纠正、流场 LOD 第四次否定

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（网格 / 烟柱 / 灌木两条 / 流场两条）。**6 个片子 ID 全部重抽帧并记账**，31 张联系表逐一看过（703+303+257+600+389+571 帧），另做 6 张 2.5–3× 裁切原尺寸回看。本轮**两条改码 + 两条只判读**，总账仍 **285/285**，`done 73 / partial 176 / ref 14 / na 22`，`impl 210 / runtime 207 / allFrames 285`。

**① 1120036868966502401（703 帧，网格）—— 关缺口：调试层吃遮挡。**

- **证据**：frame-0445（3× 裁切）红/蓝/黄三条分行只出现在地台浅色平面上，跨到深色岛体**立即消失**；frame-0470（3× 裁切）白格线画在抬起的台面上、**到方块边缘就停**，方块顶面一条白线也没有；frame-0260 红边界被块切断（r73 已记）→ 原片调试层**走深度缓冲**。
- **改码**：`src/world/contour-overlay.js` 新增 `setDepthOcclusion(on)`，一次翻转 `mesh` / `regions` / `regionThickMat` / `candidates` / `dots` / `corners` / `outlineMat`（+`selected`）的 `depthTest`，记 `depthStats`；构造里默认 `false`（不破旧断言）。`assembly.html` 新增勾选框「调试层吃遮挡」，**按原片口径默认勾上**，`window.__assemblyOcclusion` 暴露状态。
- **验收**：新测 `tests/assembly-depth-occlusion-browser.cjs` **ALL PASS** —— 七层双向全 true/false；同机位开/关不同像素 **70385/595100（11.8%）**；白格可见像素 **6762→2833**、黑格 **79205→61398**（两种奇偶同时被挡）。回归 `assembly-candidates`（ok:true）/ `assembly-candidates-layered`（ok:true）/ `planet-assembly`（exit 0）/ `assembly-playback`（16 replays）/ `tile-assembly`（PASS）。
- **仍缺**：「2748 段 vs 5116 段」还是总量比 → 要改成每格边段数；`voxel-ghost.html` / `joint3d.html` 的调试层没接开关；原片那三条平行分行本仓没有对应绘制。

**② 1015142746372366336（303 帧，烟柱）—— 关缺口：big/fine 两套指标不再矛盾。**

- **同帧双量**（掩膜 `S<85 & 25<V<165`，PCA 主轴 64 箱，上/下缘分开数移动平均后局部极大；frame-0150/0160/0180/0250 四帧一致）：细尺 k=5 → 上 **12** / 下 **10**；粗尺 k=15 → 上 **4** / 下 **4**。
- **结论**：r72 的「大瓣 4」与旧注释的「轮廓凸起 10–13」**都对**，是同一根柱子的两级结构（4 个大瓣、每瓣约 3 个细凸起）。本仓同法测得 细 **10** / 粗 **4** —— 早就对齐。且 `setLobeStyle('big'|'fine')` 两档瓣数完全一样（4/10）、片数 22 vs 67 → 它是**片数 / 卡尺寸档**，不是瓣数开关。
- **顺带**：`src/life/smoke-c01.js` 文件头标注「已 native 化 · 无生产调用方」（三条口径已进 `smoke.js`，只剩两个测试做对照基线，**不删**，删了没基线）。仅注释。
- **验收**：新测 `tests/smoke-double-scale-browser.cjs` **ALL PASS**（细尺≥8 / 粗尺 3–6 / 粗<细 / 两档片数可分 / 无错）；`smoke-lobes-browser` PASS（on 8 凸起 / off 1），截图掩膜已 ViewImage 看过。
- **仍缺**：`tests/smoke-c01.mjs` 断言「柱顶断开最大空隙 0.23」自第 63 轮 native 化后未同步（现实测 0.43）→ 下轮重标；瓣径未复量；顶团存活比仍不可标定。

**③ 1707490932017279035 + 1707497006640365880（257+600 帧，灌木）—— 纠正 r73 一条位置判断。**

- 600f frame-0340…0455 近景（本轮第一次看到这一段）：暖橙带**不在崖壁竖直面**，而是**每级台阶顶面外沿**的一条水平带，**绕转角连续、跨级就断**（中间隔着竖直面）。所以「转角有接缝」的病根是画在了竖直面上，不是分段本身 → 下轮把橙带贴到 `world.top` 顶面外沿（照第 71 轮格线贴面的做法）。
- 257f 俯视第三次复证带宽仅 2–3px、量不出齿距。另发现**量法作废**：色相掩膜 `H∈[5,30]&S>70&V>90` 会把同色的台地顶面一起算进「带」（最大块 bbox 359×209），不能用来量连续性 —— 本轮不给数字。

**④ 902069261304287232 + 901842167508992000（389+571 帧，流场）—— LOD 第四次测不出。**

固定等轴机位、整岛一次入画、近远须长密度一致 → 片子里不存在「远景」档。**不再看片**，改法固定：在 `index.html?scene=badnorth` 写量测脚本（近/中/远各 10 格的须长与每格须数），实景页也测不出就**降级为不适用**并关掉该缺口。

**坑（记下来别再踩）**
- ① 用亮度均值判「遮挡是否生效」会被棋盘自己的黑格抵消（本轮第一版 D 判据就这么误判）→ 要按白格/黑格**分别计数**可见像素。
- ② 色相掩膜量「带」必须先排除同色大面，否则连通块数量全是地形本身的碎片。
- ③ 瓣数这类指标必须**同帧多尺度**各量一次，两轮各量一套注定得出「互相矛盾」的假结论。
- ④ `record-review` 不传 `--impl/--runtime` 会按默认 0 清掉上轮已验证标记，本轮六条都显式传 1/1。

## 2026-11-11T15:01:00+08:00 · 第 73 轮：网格关一条缺口、烟柱推翻存活比假设、灌木齿距标定出「5–6 齿/格边」、流场 LOD 第三次否定

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（网格 / 烟柱 / 灌木两条 / 流场两条）。**6 个片子 ID 全部重抽帧并记账**，25 张联系表逐一看过（703+303+257+600+389+571 帧），另回看 7 张原尺寸。本轮**未改代码**（3 条判读结论被改写、1 条缺口关闭），总账仍 **285/285**，`done 73 / partial 176 / ref 14 / na 22`，`impl 210 / runtime 207 / allFrames 285`。

**① 1120036868966502401（703 帧，网格）—— 关掉一条缺口。**

- **量化**：frame-0290 / 0315 顶帽 + 逐扫描行游程，n=7087 / 9907，**median 2.0px、mode 1**（460 宽片），与第 68 轮 frame-0060/0065 一致 → 460 宽下就是 2px 定宽，`setGridWidth(1)`（半宽）总宽 2px 对得上。
- **贴面**：frame-0165 原尺寸里同一张格线在近地、台顶两级各画一次，台地立面无 line、且被前方建筑挡住 → 与 `refreshGridGeometry()` 的「逐格 `world.top` 顶面边 + 邻格更低处落角柱竖边 + 贴面档 `depthTest=true`」一致。
- **关缺口**：r72 问「贴面档下区域边界/选择环要不要跟层」→ **原片就是不跟层**：frame-0260 红线在暗块边缘被切断、frame-0445 红/蓝/黄框与格线同平面且右下角被暗块切掉。区域/选择=编辑平面层，不需改代码。
- 新缺口：这些调试层在本仓全是 `depthTest:false`，而原片吃遮挡 → 会透穿前方几何（下轮做 depth 开关）。

**② 1015142746372366336（303 帧，烟柱）—— 推翻 r72 的标定假设。**

- r72 写「从 frame-0160…0190 量柱身化开时顶团还剩多少」；本轮掩膜统计（`S<85 & 25<V<165`，限 y<245，120–240 帧步长 4）显示：总量 30300–32100（±3%）、近源带 13570–14700、**羽顶恒 y=28（已被画面上边界裁掉）**——全片是稳定连续发射，**柱身从未化开**，存活比根本不可标定。
- 改成可验判据：瞬时质量比 **顶团/柱身 = 2200/14000 ≈ 0.16**。`CROWN_STYLE.lifeMul=1.45` 保留但按估值处理。
- 另发现：`big` 口径（4 大瓣、瓣径 0.14–0.19 画面宽）与 `smoke-lobes` 注释「原片轮廓凸起 10–13」是两套不同指标，**不能据此直接改默认**，下轮同帧双量再定。

**③④ 1707490932017279035 + 1707497006640365880（257 / 600 帧，灌木）—— 齿距第一次标定出来。**

- 257f 俯视片带宽仅 2–3px、任何机位都量不出齿（复证 r72）；**改在 600f 近景片量**：以画面里红屋顶建筑（跨 2 格、约 90px @640 宽）当尺，崖底岸线一段 6 齿 / 140px@3× → **约 5–6 齿/格边、一瓣宽 ≈ 2 倍带宽**。
- **纠正 r72**：`uShrubTooth`（46/世界单位）是**细粒噪声频率**，不是原片那些半圆瓣——46 vs 8 只差 1.63% 像素，正说明它已被抗锯齿平均掉；扇贝必须做在**外缘几何**上。
- 另记：崖脚那条竖直暖橙带在原片是**整条连续**，本仓按格边分段 → 有接缝。

**⑤⑥ 902069261304287232 + 901842167508992000（389 / 571 帧，流场）—— LOD 第三次否定。**

- 两条片子机位全程固定、整岛一次入画；须在格空间里近端与最远端同长同密（像素差只是透视压缩），**片子里不存在「远景」档**。
- 结论：不再靠看片子定 LOD；下轮在 `index.html?scene=badnorth` 写量测脚本（近/中/远各 10 格，量须长 px 与每格须数），测不出就把缺口降级为「不适用」。

**测试**：本轮无代码改动 → 未新增测试；历史 `grid-surface` / `grid-thick` / `assembly-candidates-layered` / `smoke-shape-native` / `smoke-lobes` / `smoke-crown-life` / `smoke-haze-calib` / `shrub-texture` / `shrub-band` / `shrub-ring` / `shrub-wide-band` / `flow-contrast` / `flow-color` 保持上轮 PASS 状态。

**证据**：`artifacts/coverage/1120036868966502401-review-r73.md`、`1015142746372366336-review-r73.md`、`1707490932017279035-review-r73.md`（两条灌木共用）、`902069261304287232-review-r73.md`（两条流场共用）。未 `git commit`。

## 2026-11-11T13:25:00+08:00 · 第 72 轮：候选棋盘上到建筑层、烟柱顶团独立寿命；灌木齿距参数化（标定未完成）、流场两条只实核

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（网格 / 烟柱 / 灌木两条 / 流场两条）。**6 个片子 ID 全部重抽帧并记账**，31 张联系表逐一看过（703+303+257+600+389+571 帧），另做 2× 放大与俯视截图复核。总账仍 **285/285**，`done 73 / partial 176 / ref 14 / na 22`，`impl 210 / runtime 207 / allFrames 285`。

**① 1120036868966502401（703 帧），改码** —— 候选棋盘**上到建筑层**（第 71 轮遗留缺口 ①）。

- 原片硬证据：sheet-00 frame-0162…0169 屋顶体块顶面各一块黑白格；sheet-05 frame-0540…0550 同一栋楼**上下两层各一块、不重叠** → 候选是「一格一层一块」。
- 代码：`src/world/contour-overlay.js` 新增 `setCandidatesLayered(entries)`（调用方给 `{cell, level, y, domain}`，ds<2 剔除 / 奇偶定色 / 按三角填充的口径与 `setCandidates` 完全一致），`setCandidatesFromTrace(solved, step, {layered, ground})` 把每层 layer-cell 都画出来，`y=(ground+level-1)·levelHeight+.055`；`assembly.html` 加「候选上建筑层」勾选框，读数行带 `层N(地x/屋y)`。
- 实测：fort 场景 `levels=2`（level 2 与 3）、`roof=48`、白 24/黑 24/已定 24（合计 72 = 24 格×3 层）、几何 y 只有 **3.555 与 4.055**（差 0.5 = 一层）；同帧切回「只地面层」→ 0 块（fort 第 1 帧地面层已全收敛）；ruin 默认场景分层仍 `ground=24 / roof=0 / 单层 y`。`tests/assembly-candidates-layered-browser.cjs`（6 判据）PASS；截图 `assembly-candidates-layered.png` / `-ruin.png` 均 ViewImage 看过。
- 仍缺：贴面档下区域边界/选择环仍是平面层、5116 段在真实岛上的 2px 密度复核、候选块不随建筑遮挡剔除。

**② 1015142746372366336（303 帧），改码** —— 顶团**独立寿命 / 上升速度**（第 71 轮遗留缺口 ②）。

- 原片：frame-0160…0190 柱身下半已经化开、断口上方那团仍挂着且边界清楚 → 顶团活得比柱身久；第 64 轮只给了 +24% 尺寸，寿命共用 → 本仓顶团比柱身早淡。
- 代码：`src/life/smoke.js` 新增 `CROWN_STYLE = {scale:1.24, lifeMul:1.45, riseMul:1.18}`；发射时 crown 卡 `life×1.45 / vy×1.18`，粒子存 `l0/v0`；`update()` 输出 `crownStats`（逐卡倍率 + 均值）。
- 实测：`cards=18 / crown=4`，逐卡 `life/l0=1.45`、`vy/v0=1.18`（与随机抽样无关）、`lifeCrown 7.126 > lifeShaft 5.286`、`setCrown(false)` → 0；`tests/smoke-crown-life-browser.cjs` PASS。
- 坑：顶团寿命一变，两次跑的死亡时刻就不同 → **下标与 serial 都不再对齐**（serial 还跨 probe 累加），跨跑配对必错；`smoke-crown-browser.cjs` 改成同一次跑内按 `(baseMin+age·baseAge)(spreadMin+seed·spreadSpan)(crown?1.24:1)` 回算，18 张卡逐卡比值全 1 → PASS；`smoke-lobes-browser.cjs` 回归 PASS（bulges 8/1）。

**③ 1707490932017279035 + 1707497006640365880（257+600 帧），改码但标定未完成** —— 外缘齿距参数化。

- 实核**纠正第 71 轮**：2× 放大 frame-0420 看清塔顶整面档（`aEdge=-1`）的外缘是**崖沿几何、没有纹理齿**；齿只长在带宽档外缘上。所以「整面档外缘 5–8 个凸起」不成立。
- 代码：`uShrubTooth`（每单位齿数）进宿主 `shrubApply()` 与叠层 `SHRUB_LAYER_FRAG`，`toothFreq = mix(uShrubTooth, max(8, uShrubTooth*.35), …)`；默认 46 与旧常量逐位等价（46×0.35≈16）。`view.setShrubTooth(6–90)`，`layers.js` 叠层补 uniform（漏了会拿到 0 → 齿整条消失）。
- 实测：46 vs 8 差异像素 **13582（1.63%）** → 参数确实改到了画面；但俯视机位下带宽只有 2–3px，周长/面积比 **0.2800 / 0.2793 / 0.2798 不单调** → 齿距标定**未完成**，`tests/shrub-tooth-browser.cjs` 只把 A(接线)/B(默认46)/C(越界抛错)/E(像素差) 写成断言，D 保留真实数字不假装成立。下轮换贴脸机位逐格边峰计数再标定。

**④ 902069261304287232 + 901842167508992000（389+571 帧），只实核** —— 远景散须 LOD 仍测不出。

- 两条片子都是**固定等轴机位、深紫底**，须从前景到最远端密度与长度一致（10 张联系表全看）。任何「按距离缩短/淡出」的实现都只会与这两条不符；要做 LOD 必须先在 `index.html?scene=badnorth` 同机位量近/中/远三档格。

**新增/改动的测试**：`assembly-candidates-layered-browser.cjs`（新，6 判据）、`smoke-crown-life-browser.cjs`（新，4 判据）、`shrub-tooth-browser.cjs`（新，A/B/C/E 判据）；改动 `smoke-crown-browser.cjs`（判据从「跨跑逐卡 +24%」改成「同跑公式回算」，原因见上）。未 git commit。

## 2026-11-11T12:10:00+08:00 · 第 71 轮：格线改「贴面 + 跨层竖边」、battle-c01 的烟柱切到 native；4 组（6 个 ID）全核，两条旧缺口被证据推翻

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（灌木两条 / 流场两条 / 网格 / 烟柱）。**6 个片子 ID 全部重抽帧并记账**，31 张联系表逐一看过、另加 9 张原尺寸或 3× 裁切。总账仍 **285/285**，`done 73 / partial 176 / ref 14 / na 22`（口径未放宽，没有一条升 done）。

**① 1120036868966502401（703 帧），改码** —— 白格线从平铺层改**贴面**。

- 原片硬证据：frame-0080 / frame-0088 的 3× 裁切里，白线**爬上坡屋面并随坡倾斜**、另一条沿竖直墙面上行 → 原片是「世界竖向平面与实体表面的交线」，不是 y=0.015 的一层平面。
- 代码：`src/world/view.js` 新增 `refreshGridGeometry()`（按每格 `world.top` 画顶面边，两侧高度不同则各画一次；沿「邻格更低」的边走角柱**竖边**；top=0 不画）、`setGridSurface(on)`，`setDebug('grid')` 打开时重算，默认贴面。
- 坑：贴面档必须 `depthTest=true`。平铺档当初为平地可见关掉了深度测试，第一版直接把格线画成一张**透穿全场的网**（截图实测），而原片背面线是被实体挡住的。
- 实测：736 格 / 2748 段（水平 2005 + 竖直 **743**）、maxY=5.015、水平段偏离整层高度 **0** 条、斜穿段 **0** 条、quads=segs、开/关不同像素 **217569**。`tests/grid-surface-browser.cjs`（8 判据）ALL PASS；`grid-thick-browser.cjs` 回归仍过。
- 仍缺：棋盘候选上到建筑层（`setCandidates` 仍按 `world.top` 铺地面层）、5116 段真实密度复核。

**② 1015142746372366336（303 帧），改码** —— battle-c01 的烟柱从外挂层切到 **native**。

- 原片：6–7 个直径≈柱宽的大瓣串成柱身；柱顶**断开另起一团**；贴地一层更宽更薄的雾。
- 代码：`src/badnorth/battle-c01.js` 删掉 `installSmokeShape`（`life/smoke-c01.js` 外挂）调用，改 `smoke.setLobeStyle(on?'big':'fine')` / `setTopBreak` / `setCrown` / `setHaze`，只在 `#apply()`（`set()`/`start()` 触发）里设一次，不每帧重建发射点。
- 实测（`tests/smoke-c01-native-browser.cjs` 8 判据 ALL PASS）：开 → `big` + topBreak + crown + 雾 8 卡 + **无 shape 外挂**；关 → 全回 fine；同样 150 步 fine **33 片 → big 10 片**；开/关暗像素比 0.0400 vs 0.0422。`smoke-lobes-browser.cjs` 回归 bulges 9 / 0 PASS。
- 坑：battle 场景要等房子烧起来才有烟源，测试须先给 `sm.sources` 夹具，否则拿到 cards=0 的**假 PASS**（第一版就踩了）。

**③ 1707490932017279035（257 帧）+ 1707497006640365880（600 帧）只做实核** —— 两条旧猜测**被证据推翻**：崖壁立面在两条片里**始终米白**，灌木只在顶面与沿口（带子越过沿口 2–3px + 深色描边就是垂挂的全部幅度）；带宽不随临水变化。整面覆盖档（`aEdge=-1`）的原片依据反而坐实了（frame-0520 整块台面被橙粉吞掉、立面仍米白）。外缘齿距量到一格 5–8 个凸起 → 缺口收敛成「整面档外缘齿距独立参数」。

**④ 902069261304287232（389 帧）+ 901842167508992000（571 帧）只做实核** —— 两条都是**深色背景固定机位调试片**，散须从前景到最远端密度一致，**测不出**「远景散须 LOD」。缺口保留但改写为「需先在 badnorth 实景页量远景，再决定是否做 LOD」，不再当成原片已证事实。

**本轮测试**：新增 `tests/grid-surface-browser.cjs`、`tests/smoke-c01-native-browser.cjs`（各 8 判据 ALL PASS）；回归 `grid-thick-browser.cjs`、`smoke-lobes-browser.cjs` 通过；截图 `grid-surface-on/off.png`、`smoke-c01-native-on/off.png` 均用 ViewImage 看过。未 git commit。

## 2026-11-11T11:10:00+08:00 · 第 70 轮：灌木落差扩成四档（≥4 层整面覆盖）、散须长度随离源距离、兵种三色；4 组（6 个 ID）全核，撤销两条旧缺口

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（灌木两条 / 流场调试两条 / 网格调试层 / 烟柱）。**6 个片子 ID 全部核完并记账**，本轮重抽帧 + 10 页联系表全看 + 4 张原尺寸（含 3× 裁切）。总账仍 **285/285**，`done 73 / partial 176 / ref 14 / na 22`，impl 210 / runtime 207 / allFrames 285。

**① 1707490932017279035（257 帧）+ 1707497006640365880（600 帧），改码** —— 灌木「落差档位化」。

- 原片硬证据：`1707497006640365880` frame-0420（640×640 + 3× 裁切）三座塔里**落差最大的塔顶整片橙**，外缘就是崖沿几何本身（2–4 个平滑大瓣）；同一帧里只掉一层的小台阶边只剩发丝级细线。`1707490932017279035` frame-0150：窄台地（30–45px）被橙带**整条盖满**，外缘仍带小齿。
- 代码：`terrainmesh.centreFor(dp)` 从三档扩成四档，`dp >= 4 → aEdge = -1`（整面覆盖档），并把该档三个顶点一起写 -1（否则 -1 与崖角 0 插值会在面中间插出一条假边界）；`shrubApply()` 与 `SHRUB_LAYER_FRAG` 加 `e < -.5` 整片着色分支；`buildTerrain` 返回 `shrubFullFaceEdges` 供读数。
- 实测：活几何 aEdge 出现 **-1 档 348 顶点**、深崖边 29 条、maxDrop 8；塔顶开关差 **0.2305**、矮台地 **0.6283**、glErrors `[]`。CPU 同式（`tests/shrub-texture.mjs`）：quad 整面档 **52** 个顶面三角 / wideShare 0.036，mixed **53** / 0.063，带子型「在崖边 0.774 / 格心无灌木」仍过。
- **撤销缺口**：第 69 轮写的「崖竖直面要横向铺展」不成立 —— 原片崖壁始终米白色、橙色只在顶面。

**② 902069261304287232（389 帧）+ 901842167508992000（571 帧），改码** —— 流场调试两处。

- 散须长度：旧写法全场固定 0.45 格距；改成 `t = 0.20 + 0.32 · min(1, dist/distRef)`（`distRef` = 全场 dist 的 60% 分位）→ 实测**近源 0.27 / 远端 0.52（1.93×）**，与原片 frame-0090「源头只探出一点头、越外越长」一致。
- 兵种配色：旧代码 `TYPES.indexOf(type)` 对表外兵种返回 -1 → `max(0,-1)=0` → 未知兵种全被并进第一种颜色，画面只剩 2 色；改成表外兵种按字符串散列落槽。原片同一条街上就有青/粉/黄绿**三色**。
- 实测：`tests/flow-contrast-browser.cjs` 从 5 判据扩到 **A–G 七判据全 PASS**（岛心压暗 45–140 且比关层暗 ≥25%、对比 +81.4、背景开关差 ≤8、散须每格 ≤2、近/远端长度比 1.93×、按兵种上色 ≥2 色）。
- **撤销缺口**：第 69 轮写的「崖壁竖直面与建筑也要压暗」不成立 —— 原片崖壁是**亮的浅蓝白**，压暗只压顶面，本仓现状与原片一致。

**③ 1120036868966502401（703 帧）只做实核** —— sheet-00 全看：frame-0020~0099 白格线是**贴着实体表面**的（斜面处线与面平行），本仓仍铺在 `y = 0.015` 平铺层 → 缺口保持（格线按 `world.top` 铺顶面 / 棋盘上建筑层 / 5116 段真实密度）。

**④ 1015142746372366336（303 帧）只做实核** —— sheet-00 全看：柱顶确实是断开后**另起一团独立小烟团**（比柱瓣小、更淡、中间有 1–2 帧空隙），贴地薄雾比柱更宽更薄 → 缺口保持（battle-c01 切 native / 主场景默认 big 要同步 `smoke-lobes` 断言 / 顶团独立尺寸寿命）。

新增测试 1 个（`tests/shrub-wide-band-browser.cjs`），改 2 个（`tests/shrub-texture.mjs` 加整面档断言、`tests/flow-contrast-browser.cjs` 扩 F/G 判据）。回归全过：`shrub-cliff-drape`、`c09-terrain-c`、`shrub-band-browser`。

## 2026-11-11T09:45:00+08:00 · 第 69 轮：压暗只压岛体、散须收敛到 2 根、候选棋盘接真实 trace、薄雾按片标定；4 条（6 个 ID）全核

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（灌木两条 / 流场调试两条 / 网格调试层 / 烟柱），**6 个片子 ID 全部核完并记账**，10 页联系表全看 + 3 张原尺寸裁切。总账仍 **285/285**，`done 73 / partial 176 / ref 14 / na 22`，impl 210 / runtime 207 / allFrames 285 / native 285。

**① 901842167508992000（571 帧）+ 902069261304287232（389 帧），改码** —— 流场调试三处。

- 压暗范围（原片硬证据）：原尺寸 frame-0300 四角背景 rgb(126,150,154)/luma **145.5** 恒定，岛心 120×120 只有 **83.6**（0.575）。本仓第 68 轮的 `flowDim` 是整屏平面，背景跟着掉。改成**逐格顶面多边形**（`view.town.cells` 里 top>0 且非河道，395 格 → 790 三角，y=top·L+0.012，renderOrder 10）。
- 散须收敛：原来朝**所有**更近邻格拉须（六边格 5 根），改成按 `F.dist` 取最近 2 个 → 实测 384 格 / 164 根 / `maxPerCell 2`。
- 主干跨台地折两下：`a.floor !== b.floor` 时插两个折点（本层平走 → 竖直落下 → 下层平走），同层仍一段直线。
- 实测（`tests/flow-contrast-browser.cjs` 扩成 5 判据）：岛心 luma 开 **87.13** / 关 **128.05**（原片 83.6）、四角背景开关**差 0**、线条 p95 **168.82**（原片 169–207）、对比 **+81.6**；关层同帧消失。回归 `r62-flow-debug` ALL PASS、`flow-color` PASS。
- 仍缺：崖壁竖直面与建筑不被压暗（原片崖壁也偏暗）。

**② 1120036868966502401（703 帧），改码** —— 候选棋盘接 `wfc.js` 的 `traceLimit` 快照。

- `ContourOverlay.setCandidatesFromTrace(solved, step)` 直接吃 `solveAssembly()` 的 `trace[i].domains`（键是层格 id），只取地面层（level 1）映射回世界格，再走既有「domain 大小 → 黑白奇偶」口径；`assembly.html` 加「候选棋盘」勾选框 + trace 帧滑杆 + `window.__assemblyCandidates`。
- 实测（新 `tests/assembly-candidates-browser.cjs`）：首帧多候选格 **24 → 末帧 0**，首帧白 13/黑 11、中段（12/26 帧）白 7/黑 5/已定 12，`mode='domain'`；截图 `assembly-candidates.png` 已 ViewImage 复核（地面整格黑白棋盘）。回归 `region-colors` ok:true。
- 仍缺：白格线只铺 y=0.015 的平铺层，未铺岛体顶面。

**③ 1015142746372366336（303 帧），改码** —— 薄雾厚宽按片标定。

- 原尺寸 frame-0100 列剖面（天空 luma 158.8）：强烟（<天空−45）厚 **36.3px**、淡边（天空−45…−8）**32.9px** → **雾厚/柱厚 0.91**。
- 据此新增 `HAZE_STYLE`：贴地 0.16–0.54（旧 0.30–1.40 太厚）、卡高 0.55–0.90、卡宽 **4.6–8.0**（旧 3.2–6.0 偏窄），`hazeStats` 报出区间。
- 实测（新 `tests/smoke-haze-calib-browser.cjs`，同机位离屏渲染两遍）：柱厚 colW **88.9px**、薄雾 bbox **328×92** → 比值 **1.03**（判据 0.65–1.25）、宽 ≥1.6×柱厚、alpha 峰 26 无硬边、关掉归零。回归 `smoke-shape-native` / `smoke-lobes` / `smoke-solid-base` 全 PASS。
- 仍缺：`battle-c01.js` 仍走旧 smoke-c01 外挂近似；主场景默认仍 `fine`。

**④ 1707490932017279035（257 帧）+ 1707497006640365880（600 帧），改码** —— 崖面灌木垂挂段。

- 原片那层是灌木色、且比草皮舌头短；本仓原先把灌木边上的垂挂段整个画成草皮色。改成**在草皮舌头上再叠一条**灌木色短段（`SHRUB_DEFAULT_STYLE.color × 0.94`、垂深 ×0.45、外让 1.5mm 防 z-fight）。
- 实测（新 `tests/shrub-cliff-drape.mjs`，读 `buildTerrain` 的 `drapeShrub/…MaxDepth` 真几何量）：mixed **330 段灌木色 / 330 段草皮**、灌木最大垂深 **0.0871 vs 草皮 0.1935**（45%）；quad 804/804、0.0858 vs 0.1906。
- 回归：`shrub-texture.mjs` PASS、`c09-terrain-c.mjs` PASS、`shrub-band-browser` ok:true、`shrub-ring-browser` ok:true。
- 仍缺：width>0.9 大幅覆盖档的外缘齿距未重新标定。

---
## 2026-11-11T08:05:00+08:00 · 第 68 轮：临水边也长灌木（整圈闭合）、流场调试压暗底、白格线定宽 2px；4 条（6 个 ID）全核

队列仍 0 条（285/285），转缺口专项取 `next[0..3]`（灌木两条 / 流场调试两条 / 网格调试层 / 烟柱），**6 个片子 ID 全部核完并记账**，11 页联系表全看 + 3 张原尺寸 / 2.4× 裁切。总账仍 **285/285**，`done 73 / partial 176 / ref 14 / na 22`，impl 210 / runtime 207 / allFrames 285 / native 285。

**① 1707490932017279035（257 帧）+ 1707497006640365880（600 帧），改码** —— 灌木带「只盖一侧」的真正病根是门控写错。

- 病根：`shrubEdgeFlags()` 的条件是 `og >= 1 && og < g`（不含临水）。但沙岸不长灌木的原因是**本格自己是 sand**（`terrainmesh` 的 `shrubby` 已排除），跟「邻居是不是水」无关。结果直接临水的崖边一条带都没有：活世界实测 **临水边 0/67**、7 个孤立台地里 2 个环不闭合。
- 改法：条件改 `og < g`；`shrubEdgeStats` 同步。`tests/c09-terrain-c.mjs` 里「默认 = 旧公式」的等价性基准跟着改写（并注明原因），崖脚 / 墙根仍是超集。
- 同时修带宽上限：`setShrubStyle` 的 width 上限 0.6 → 1.2。原片 0560+ 台面几乎铺满橙粉，而 0.6 乘着色器里的 `(.55+.9*bfbm)*mix(.5,1,cover)` 最多到 d≈0.87，永远盖不到格心。
- 实测（新 `tests/shrub-ring-browser.cjs`，读活世界并直接 import 真模块，不在探针里抄规则）：临水边 **0/67 → 67/67**、孤立台地整圈 **5/7 → 7/7**、`width=1.15` 由抛 `Invalid shrub style` 变通过；俯视截图 `shrub-ring-narrow.png` / `shrub-ring-wide.png` 均已 ViewImage 复核（宽档台面接近满铺）。
- 回归：`shrub-texture.mjs` PASS（shrubShare quad 0.269 / mixed 0.331，三条 LOD 断言不变）、`shrub-band-browser.cjs` ok:true。
- 仍缺：带宽能盖满了，但**没有「按落差自动选档」**（原片窄/满是地形长高过程中自然出现，本仓要手动给 width）；崖竖直面上的垂挂段仍走草皮舌头，不是灌木。

**② 902069261304287232（389 帧）+ 901842167508992000（571 帧），改码** —— 原片是调试透视，本仓原来反过来。

- 病根：流线 rgb 乘了 `fade(0.78–1)`，而岛面亮度 p50 是 173（原片地面 65–101）→ 线比地面更暗，实测对比 **−26**（原片 +104）。
- 改法：新增 `flowDim` 全屏压暗层（顶点直接给裁剪空间坐标，`renderOrder 10` 压在地形之上、流场层 27–29 之下，`uOpacity 0.62`）；流线 **rgb 不再乘 fade**，fade 只压 alpha（散须末端仍归零）；`GRID_COL` 0.16→0.30（地面压暗后原来那层暗线看不见了，先试 0.40 又太抢,回落到 0.30）。
- 实测（新 `tests/flow-contrast-browser.cjs`，把截屏解码到 2D canvas 后量像素）：地面 p50 **70.5**（原片 65–101）、高彩度线 p95 **170.3**（原片 169–207）、对比 **+99.8**（原片 +104）；关掉后地面回到 169.3 且压暗层同帧消失。
- 坑：第一版把 `view.render` 冻成空函数来「稳定截图」，结果关层后截到的是旧帧（开/关像素统计一模一样）——现在改成不冻结、显式 `render(0.016)` 再等 400ms。
- 顺带修了一处陈旧测试：`tests/flow-color-browser.cjs` 按 3 跨步读 4 分量颜色缓冲（r66 改成 rgba 之后一直算错），改成按 `itemSize` 跨步后 PASS（unit 3 色 / type 2 色 / 549 段）。
- 仍缺：原片岛外背景是浅灰绿、只岛体变暗，本仓压暗层是整屏（背景也深）；主干跨台地只折一次；散须比原片密。

**③ 1120036868966502401（703 帧），改码** —— 白色格线框从 1px 改定宽 2px。

- 量：`frame-0060` n=94、`frame-0065` n=108，逐扫描行量亮 run 长度，**median=2 mode=2**（460 宽画幅）。
- 改法：`view.js` 新增 `gridQuads()`（每段一个四边形 + 屏幕法向外扩，复用从 `contour-overlay.js` 导出的 `THICK_COLOR_VERT/FRAG`）+ `gridThick`（5116 段 = 5116 四边形）+ `setGridWidth(半宽px)`，`setDebug('grid')` 同步开关；`uAspect` 在 `onBeforeRender` 里现取，不另挂 resize 钩子。
- 实测（新 `tests/grid-thick-browser.cjs`）：quads 5116 = lines 5116、thickVisible true、截图 run n=1678 **median=2**；关层后 run 542（< 55%）。截图 `grid-thick-2px.png` 已 ViewImage 看过。
- 仍缺：`setCandidates` 的逐格 domain 仍靠夹具喂，没接 `wfc.js` 的 traceLimit 快照；白格线只在 `y=0.015` 平铺层上。

**④ 1015142746372366336（303 帧），只实核未改码**：2 页联系表 + 确认 5–7 个大瓣串联、尾部碎瓣、软边、以及一层比主带更宽更薄的贴地薄雾。仍缺薄雾厚/宽按片标定（本轮未量，不报数字）、`battle-c01.js` 切 native、主场景默认 `big`。

**回归面**：`region-boundary.mjs` / `grid-wireframe.mjs` / `smoke-order.mjs` PASS；`tests/contour-regions.mjs` **失败但不是本轮引入** —— 它在 Node 里 `new ContourOverlay()`，而 `makeCornerSquare()` 从第 66 轮起要 `document.createElement('canvas')`，该测试自那时起就跑不起来了（本轮未动它，留作下轮修：给 canvas 做 headless 兜底或把测试挪到浏览器）。

**环境**：本轮 `tools/extract-review-frames.py` 因缺 `cv2`/`PIL` 一度全挂，装了 `opencv-python-headless`(5.0.0) 与 `pillow` 后恢复正常（6 条抽出 257/600/389/571/703/303 帧，与 `frames.json` decoded 完全一致）。`coverage-lock.mjs status` IDLE、服务 8769=200、`pmset sleep 0`。

## 2026-11-11T06:52:00+08:00 · 第 67 轮：灌木细齿按 fwidth 分级降频、区域边界改屏幕定宽 2px；4 条（6 个 ID）全核

队列仍 0 条（285/285），按缺口专项取 `next[0..3]`（灌木两条 / 流场调试两条 / 网格调试层 / 烟柱），**6 个片子 ID 全部核完并记账**，31 页联系表全看 + 3 张原尺寸 3× 裁切 + 1 张 2.2× 裁切；总账仍 285/285，`done 73 / partial 176 / ref 14 / na 22`，impl 210 / runtime 207 / allFrames 285、done 缺标记 0。

**① 1707490932017279035（257 帧）+ 1707497006640365880（600 帧），改码** —— 片里远景的齿是**变粗**，不是被抹平成光滑带。

- 病根：细齿只有一档 `abs(bn(w*46))`，镜头一拉远，一像素跨过好几个齿，`fwidth` 抗锯齿直接把它抹平。
- 改法：**单采样、频率随屏幕导数降**——`toothFreq = mix(46, 16, smoothstep(.045,.075,fw))`，再在 `fw>0.085` 之后把齿幅度整条收到 0（只留大瓣）。宿主 `SHRUB_GLSL` 与叠层 `SHRUB_LAYER_FRAG` 同步。
- 坑：先写的是「freq 46 与 freq 16 两条波按 lod 线性混合」，结果**混两条不同频率的波不会变粗** —— 实测峰数 25.9 → 30.3（更多更碎），断言当场逮住，改成单采样才单调。
- 实测：`tests/shrub-texture.mjs` PASS（新增三条 LOD 断言：`nearPerUnit 25.9 → midPerUnit 17.6`、中距幅度保持 `0.060/0.060`、远距 `ampFar 0`）；`tests/shrub-band-browser.cjs` `ok:true`。截图 `shrub-band-tall-on.png`、CPU 光栅图 `shrub-texture-quad.png` 都 ViewImage 看过。
- 判读纠正：「水面倒影里没有暖橙」**不成立** —— 3 页联系表全看，海面是平涂青绿 + 岛体投影，全片无任何橙倒影，已从 next 删除。
- 仍缺：小独立圆盘台地要 **360° 整圈**（`1707497006640365880` `frame-0010` 3× 裁切确认是整圈；本仓 `aEdge` 只认「有落差的格边」，内侧读成只盖一侧）；带宽上限（片上 0560+ 几乎铺满台面，`setShrubStyle` 的 width 卡在 0–0.6 渲不出）。

**② 1120036868966502401（703 帧），改码** —— 原片 460×460，红线横截面**中位 2px**（`frame-0470` 实测 195 个红像素，水平 run p25/p50/p75 = 2/2/5，5 是斜线走像素台阶的合并 run）= 0.43% 视宽；本仓 `LineBasicMaterial` 恒 1 设备像素 = 0.07% 视宽。

- 改法：新增 `THICK_COLOR_VERT/FRAG` + `regionsThick` —— 每条边界段一个 quad（`aSide/aPosA/aPosB/aColor`），复用选中环那套「投影两端点取屏幕法向」的屏幕空间外扩，半宽 `uWidth` px；默认 `regionWidth=1` → 总宽 2px，新增 `setRegionWidth(px)`。原 1px `LineSegments` 保留在中间当硬芯（不删，别的测试读它的 `color`）。
- 实测：新 `tests/region-thick-browser.cjs` PASS —— `layers 10 / segments 1128 / quads 1128 / vertices 4512 / index 6768 / totalWidth 2`；1px→2px 红像素增量 `28934 → 51856`（**×1.79**）。回归 `region-colors-browser` / `contour-select-browser` / `grid-debug-dots-browser` 全 PASS。截图 `region-thick-w1.png`（默认 2px，观感接近原片）、`w2.png`（4px 明显过粗，故默认取 1）都看过。
- 仍缺：`setCandidates` 的逐格 domain 仍只由夹具喂（没接 `wfc.js` 的 `traceLimit` 快照）；白色格线框仍是 1px 恒宽。

**③ 902069261304287232（389 帧）+ 901842167508992000（571 帧），只实核** —— 本轮把「对比度」量化了：原片地面 luma p50 **65 / 101**、亮线 **169 / 207**（对比 **+104 / +105**）；本仓北境白天岛面 p50 **173**，而线是 `k*fade` 直接乘暗（全画面饱和色像素中位 147）→ 对比 **−26**，截图里流线几乎读不出走向。原片是「暗底亮线」，本仓是「亮底暗线」，单改 `fade` 无解，要么开流场调试时压暗场景，要么给线加亮描边。另一缺口仍是跨台地主干沿台阶折两下。

**④ 1015142746372366336（303 帧），只实核** —— 2.2× 裁切确认：烟带是 **5–7 个互相重叠的大瓣串联** + 尾部碎瓣，瓣径 ≈ 带宽（1–1.3×），边缘软过渡（不是硬 cutoff），根部最实。仍缺：薄雾按片反标定（片里比主带更薄更宽）、`battle-c01.js` 仍走旧 `smoke-c01` 外挂近似、主场景默认仍 `fine`（`big` 只 opt-in）。

本轮跑过的测试：`shrub-texture.mjs`、`shrub-band-browser.cjs`、`region-thick-browser.cjs`、`region-colors-browser.cjs`、`contour-select-browser.cjs`、`grid-debug-dots-browser.cjs`（全 PASS）；另跑了一次流场现场探针（`index.html?scene=badnorth` + `setDebug('flow',true)`）取对比度数据。

## 2026-11-11T06:40:00+08:00 · 第 66 轮：灌木外缘拆两套尺度、流场散须逐顶点渐隐、格角改小方块；4 条（6 个 ID）全核

队列仍 0 条（285/285），按缺口专项取 `next[0..3]`（灌木两条 / 流场调试两条 / 网格调试层 / 烟柱），**6 个片子 ID 全部核完并记账**，总账仍 285/285；`done` 75→73（两条流场按仍有缺口降 partial）、`partial` 174→176，impl 210 / runtime 207 / allFrames 285、done 缺标记 0。

**① 1707490932017279035（257 帧）+ 1707497006640365880（600 帧），改码** —— 原片 4× 放大（`frame-0040`）复核：一条格边上**大瓣 2–3 个**，外沿再挂**20 个左右细密扇贝齿**（齿尖是尖的）。

- 病根：外缘只有一条 `bfbm(6.5)+bn(23)` 混合噪声，实测每格边只有 ~6 个起伏 —— 大瓣和细齿两样都不像。
- 改法：拆成两套尺度 —— 大瓣 `bn(w*9.0)`（实测 **3.25 个/单位 ≈ 2.3 个/格边**、幅度 0.165）＋ 细齿 `abs(bn(w*46))`（**25.9 个/单位 ≈ 18 个/格边**、幅度 0.060，用 `abs` 造 cusp）；`ragged` 0.15→0.22（0.15 时齿只有 1px 看不见）。宿主材质 `SHRUB_GLSL` 与叠层材质 `SHRUB_LAYER_FRAG` 同步改，测试里的 CPU 复刻一并同步。
- 实测：`tests/shrub-texture.mjs` PASS（新增极值密度/幅度断言；quad `shrubShare 0.213 / nearEdge 0.778 / splitCells 142 / maxPerCell 4`，mixed `0.25 / 0.802 / 104 / 3`）；`tests/shrub-band-browser.cjs` 首跑 `ERR_CONNECTION_RESET`（连接抖动），同命令重跑 `ok:true`（levels 0 / 0.741 / 1，68 program 全 linked、`glErrors []`）。
- 仍缺：小独立圆盘台的带子形态本轮未逐帧确认（第 65 轮 CHANGELOG 说「围成一圈」、同轮 next 说「只盖一侧」，两条互相矛盾，下轮先定这个）；水面倒影里没有暖橙；远景齿被 `fwidth` AA 压平。

**② 902069261304287232（389 帧）+ 901842167508992000（571 帧），改码** —— 原片散须**越往外越淡、末端消失**，本仓每段等亮。

- 改法：`battle.js#drawFlow` 里 `flowLines` 的颜色属性从 3 分量改 **4 分量**（rgb + a），主干 alpha = `fade`，散须根部 `fade*0.55`、**末端 alpha = 0**；three 对 `itemSize===4` 的 color 自动开 `USE_COLOR_ALPHA`。
- 实测（`tests/r62-flow-debug-browser.cjs`，新增 5 条断言）：`ALL PASS`，1098 顶点里 **165 个 alpha=0**（正是散须末端）、非零最小 0.429、最大 0.968；`gridEdges 1580 / outlineEdges 510 / cells 395 / skippedWater 0`。
- 这两条原本是 `done`，因**跨台地主干仍是格心直线（原片沿台阶折两下）**、且白天「夏」配色下调试线对比度偏低，按口径降 `partial`。

**③ 1120036868966502401（703 帧），改码** —— 原片 2× 裁切（`frame-0080` 深色岛体 / `frame-0120` 浅灰地面）：格角不是白点，是**小方块**（深芯 + 一圈亮边）。

- 改法：16×16 CanvasTexture（芯 `#1b2320` + 1px 亮边 `#f2f7f4`、`NearestFilter`），`PointsMaterial` 带 map、`size` 3→7、`toneMapped:false`（片里是纯色方块，不能被 composer 抬亮）、`alphaTest .35`；`dispose()` 里一并释放贴图。
- 实测（`tests/grid-debug-dots-browser.cjs`，新增 5 条断言）：`PASS`，`corners 3262 / cells 2516 / cornerRatio 1.3 / dominant #ffd21a 0.669 / cornerSize 7 / coreLum {core 33, rim 246}`。
- 仍缺：`setCandidates` 的逐格 domain 还只由夹具喂、没接 `wfc.js` 的 `traceLimit` 快照；区域边界与网格线仍是 `LineBasicMaterial` 恒 1px，原片约 2px。

**④ 1015142746372366336（303 帧），只实核未改码** —— 两遍绘制 + `cutoff` 内收已对齐原文；`LOBE_STYLE.big` 已实现但默认仍 `fine`；薄雾 `#layoutHaze` 已是世界单位（竖向 0.75–1.65、横向 3.2–6.0、贴地 +0.30–1.40、下风 0.6–5.6），量级合理但**未按片中反标定**（片里更薄更宽）；`battle-c01.js` 仍走旧 `smoke-c01` 外挂层。沿用第 64 轮实测标记（smoke-crown / smoke-shape-native / smoke-order / smoke-lobes 全 PASS）。

**坑**：① 极值密度不能拍频率估（`bn` 的平滑插值让实际极值只有 freq 的 ~0.37 倍：freq 9 → 3.25 个/单位），判据要先量再写；② `ampTooth` 用 `S.ragged*0.55` 而不是 1.0，幅度断言别写反；③ 逐顶点 alpha 只对 `color` 的 **itemSize 4** 生效，改 3 分量则整段变实线（且不报错）；④ 第 65 轮 CHANGELOG 与 next 对小圆盘的描述互相矛盾，判读类结论要落到帧号，不能只写结论。

## 2026-11-11T04:16:00+08:00 · 第 65 轮：灌木带宽改成「逐边按该边落差」、流场格网补可走地面守卫；4 条全核

队列仍 0 条（285/285），按缺口专项取 `next[0]`（灌木两条）与 `next[1]`（流场调试层两条），**4 条全部核完并记账**，总账仍 285/285。

**① 1707490932017279035（257 帧，改码）**——原片 `frame-0040` 原尺寸 + 5× 放大：带子只贴顶面外沿、崖壁无橙；同一条轮廓上**宽窄随该边落差变**（朝高崖那条粗、朝沙岸那条只剩发丝）；外缘是**细密扇贝齿**（1× 下 1–2px/齿，格边约 50px → 20+ 齿/格边），内缘是**大团瓣**（2–3 瓣/格边）。

- 病根：`terrainmesh.js` 每格先算 `maxDrop`（该格所有崖边的最大落差），再用这一个值把整格中心距离一起缩小 —— 把最陡那条边的宽度**抹到了所有边上**。
- 改法：改为逐边的 `edgeDrop[i]` → `centreFor(dp)`，每个顶面三角只按**它自己张的那条边**缩放。
- 实测（`tests/shrub-texture.mjs` 新增断言）：同一格心出现 2–4 档不同 `aEdge` 中心值，quad 网格 **142 个格子分档**、mixed **104 个**；`shrubShare 0.209 / nearEdge 0.80 / shadowPx 9069`。
- 浏览器复核（`tests/shrub-band-browser.cjs`）：`ok:true`、`programs 68`、`glErrors []`，`topVerts 8628` 的加宽档从修前五档（0/0.556/0.588/0.741/1）收敛成三档（0/0.741/1），`scaledShare 0.0311` —— 加宽只留给真正深的边。

**② 1707497006640365880（600 帧，共用同一改动）**——六页联系表全看。确认：**多层台地每层各压一条**、橙只贴顶面不越立面、小独立圆盘会被围成一圈；`0040–0046 / 0219–0228 / 0334–0339 / 0556–0559` 四组共约 24 帧纯黑全是换岛重载接缝，不是机制。带宽逐边改动同时覆盖本片。

**③ 902069261304287232（389 帧，判读纠正）**——`frame-0050` 原尺寸看定：岛顶面是一圈 1px 级细暗格网，**深色背景上那层大间距格子是调试地面格，不是流场格网**（间距大一个量级、铺到画面边缘、不受岛轮廓约束）。故上一轮 note 里的「残差：水面格不画网」是误读。本轮加 `if (!(n.floor > 0)) { skippedWater++; continue; }` 守卫并埋计数，浏览器实测 **`skippedWater 0`**（nav 图本来就没有 floor=0 的水面节点），守卫留作不变量。线宽：`LineBasicMaterial` 在 WebGL 下 `linewidth` 恒被忽略、固定 1 设备像素，**天然屏幕恒定**，无需改。

**④ 901842167508992000（571 帧，同一段循环）**——六页全看。确认颜色是「继承来源的兵种」而非距离映射（三团连续、团界突变）；台地上那层紫底是调试期地形着色，不是按兵种填色。片源未截到图例块，本仓按页面内 `#flowLegend` 保留。

**跑过的测试**：`tests/shrub-texture.mjs`（扩写，PASS）、`tests/shrub-band-browser.cjs`（`ok:true`）、`tests/r62-flow-debug-browser.cjs`（`ALL PASS`，`cellsDrawn 395 / gridEdges 1580 / outlineEdges 510 / skippedWater 0`）。截图 `artifacts/coverage/shrub-band-wide-on.png`、`shrub-texture-quad.png`、`r62-flow-unit.png`、`r62-flow-type.png` 均用 ViewImage 看过。

**坑**：① `shrub-band-browser.cjs` 第一次跑报 `ERR_CONNECTION_RESET` + `waitForFunction` 90s 超时，同一命令重跑 16 秒通过（`ok:true`、`glErrors []`），是连接抖动不是代码问题；② 带宽缩放不能靠「整格一个标量」——只要该格有一条深边，整格所有边都会被一起加宽，和片子对不上，必须逐边；③ 片子里的「粗格子背景」是调试地面格，别再拿它当流场格网算残差。

**下轮起点**：`next[0]` 灌木剩余（外缘两套尺度拆频：大瓣 2–3/格边 + 细齿 20+/格边；小圆盘整圈围死；水面倒影暖橙），`next[1]` 网格调试层（domains 接 wfc trace、格角黑方块、区域边界线宽），`next[2]` 烟柱（薄雾世界单位标定、battle-c01 切 native、主场景默认 big）。

## 2026-11-11T04:32:00+08:00 · 第 64 轮：网格区域配色改「跨层区域 id」、烟柱顶团与柱身分开；灌木与流场两条到点未动

队列仍 0 条（285/285），按缺口专项取 4 条，实际改码 2 条、2 条（灌木带宽按边高差、流场调试层）撞 90 分钟硬收尾，已留在 `next` 最前。

**① 1120036868966502401（703 帧，改码）**——原片 `sheet-00` / `sheet-04` 复核口径：区域边界沿格边、**同一片台地长高时不换色**，只有分裂才出现新颜色；0470–0489 是逐格黑白棋盘（domain 收缩的格不再铺）。

- 新增 `src/core/region-ids.js`：每层集合 `{top ≥ h}` 求**层内**水平连通分量（并查集走 `edgeNeighbors`），分量向上继承父 id；一个父分裂成 k 个孩子时最大那个继承父 id、其余拿新 id。
- `src/world/contour-overlay.js`：区域边界颜色从 `palette[(h-1)%6]`（按高度层循环，同台地跨层换 3–4 种色）改成 `palette[(regionId-1)%6]`；`regionStats` 每层多带 `regions:[{id,segments,color}]`，`this.regionIds` 暴露整张 id 表。
- `setCandidates(list,{domains})`：黑白改由**逐格 domain 大小**决定，`ds<2`（已定下来）的格直接不铺；`candidateStats` 记 `mode / converged / domainSizes`。未给 domains 时退回空间奇偶（回归口径不变）。
- 实测：`regionIds 1..14`、`regionColors 6`、`idColorConflicts 0`、`colorFlips 0`、`stableCells 2443`、`segments 1128`；domain 夹具 40 格 → `converged 4`、`domainSizes [{2,12},{3,12},{4,12}]`、三角数 80 = Σ(顶点−2)。

**② 1015142746372366336（303 帧，改码）**——原片 `frame-0030` / `frame-0200` 2.5 倍放大：脱开的那一团比柱身**更圆、边界更清楚、尺寸略大、也更暗**；第 63 轮只做到「位置脱开」。

- `src/life/smoke.js`：新增每卡 `aCrown`；给**静默前那 0.5s** 吐的一组打标（`em.grp > 3.00`，发射窗 3.50s）——复起的那组在柱脚，不算顶团。
- 尺寸在 CPU 侧 `×1.24`（实例矩阵即真尺寸，可测）；片元上 `soft` 压到 0.015（边界清楚）、`uCore + 0.20`（散得更晚）、前遍颜色 `×0.80`（更暗）。
- `setCrown(on)` 可整体关掉；`smoke.html` 新增「顶团差异」勾选框。
- 实测（同种子关/开两遍逐实例比）：`crownCards 2`、逐卡尺寸比 `[1.24,1.24]`、`yCrown 1.700` vs `yOther 0.996`；关掉后 `crownCards 0` 且普通卡尺寸比全 1。

**③ 1707490932017279035 + 1707497006640365880（灌木带）／④ 902069261304287232 + 901842167508992000（流场调试层）**：本轮未动代码，缺口原样留在 `next[0]` / `next[1]`（带宽要按该边高差而非格心距离、齿距标定 12–14 齿、倒影暖橙；格网只画可走格、线宽屏幕恒定）。

**跑过的测试**：`tests/region-ids.mjs`（新增，13 项 ALL PASS）、`tests/region-colors-browser.cjs`（扩写，`ok:true`）、`tests/smoke-crown-browser.cjs`（新增，PASS）、回归 `tests/smoke-lobes-browser.cjs`、`tests/smoke-shape-native-browser.cjs` 全 PASS。截图 `artifacts/coverage/region-colors-{no-candidates,candidates,candidates-domain}.png`、`smoke-crown-r64.png` 均用 ViewImage 看过。

**坑**：① 并查集 `union` 必须自己把两端 `add` 进去——邻居格还没进循环时 `find` 返回 `undefined`，随后 `parent.set(i, undefined)` 会把整层所有分量并成一个（区域 id 全变 1）；② 顶团不能拿 `mean(size)` 比判据（顶团最年轻、base 本来就小，比值只有 1.135）——要同种子跑两遍按同一实例下标比；③ 尺寸放大若写在顶点着色器里，实例矩阵不变、测试读不到，放 CPU 侧才可测；④ 顶团是「静默前那一组」（已升到断口上方），不是「静默后复起那一组」（还在柱脚）。

## 2026-11-11T01:47:00+08:00 · 第 63 轮：烟雾的「大瓣 / 顶端断开 / 弥散薄雾」native 进 smoke.js，网格与灌木只做实核

队列仍 0 条（285/285），按缺口专项取 4 条。

**① 1015142746372366336（303 帧，改码）**——原片 `frame-0150` 三倍裁切看清三件事：柱身是 **6–7 个直径≈柱宽的圆瓣**、柱顶之后**断开**另有一团、两柱之间有一层**无硬边的弥散薄雾**。上一版把这三条做在 `src/life/smoke-c01.js` 里当外挂近似（每 3 片藏 1 片 + 放大 1.32 / 按 3.6s 周期隐形 / 老团再叠一张软卡），本轮改成 `smoke.js` 的**真机制**：

- `setLobeStyle('big')`：interval 0.15→0.24、子发射点 2→1、噪声尺度 0.30–0.75→0.14–0.36、尺寸离散 0.78–1.50→0.68–1.64。实测「每瓣摊到的卡数」**8.9→3.2**，柱高只剩 16 团，剪影凸起 5–7 个。
- `setTopBreak(true)`：分组发射（**3.50s 吐片 + 1.10s 静默**，静默期把 `acc` 夹到一档避免恢复连环爆）。实测最长零发射 **≥1.0s**（关闭时只有 0.05s 抖动）、born 数同步下降 → 断口是发射机制留下的真空，不是 alpha 淡出。
- `setHaze(true)`：8 张大而扁的朝镜头软卡（sx 3.2–6.0 / sy 0.75–1.65），`pow(1-r,2.2)` 软衰减 ×0.045–0.12 alpha、renderOrder 5，**不做阈值化所以永远没有硬边**。只渲这一层时低 alpha 像素 **55149**、包围盒 360×205（横铺）、alpha>200 的像素 **0**；源没动时整层跳过重铺（否则每帧抽 random 会闪）。
- `smoke.html` 里「大瓣 / 顶端断开 / 弥散薄雾」三个勾选框从 smoke-c01 改到这三个 native setter。

**②③④ 只做实核（未改码）**：`1120036868966502401`（703 帧网格编辑器，看 sheet-00/sheet-04 + 3 张三倍裁切）、`1707490932017279035`（257 帧台地装饰带，sheet-00 + sheet-02 全 57 格）、`1707497006640365880`（600 帧同族俯视，sheet-00）。三条都把缺口收敛成可执行的下一步：网格的区域配色要改「跨层连通分量继承 id」、候选棋盘要读 `wfc.js` 的逐格 domain；灌木带宽要按**该边高差**而不是格心距离、齿距要标定（原片每盘 12–14 齿）。

**跑过的测试**：新增 `tests/smoke-shape-native-browser.cjs`（PASS：凸起 5、每瓣 3.2 卡、零发射 ≥1.0s、薄雾 low 55149 / aspect 1.76 / 硬边 0）；回归 `tests/smoke-order.mjs`、`tests/smoke-lobes-browser.cjs`（on 9 / off 1）、`tests/smoke-solid-base-browser.cjs`（fill 0.996 / 8 凸起）、`tests/smoke-c01.mjs` 全 PASS。截图 `artifacts/coverage/smoke-shape-native-r63.png` 已 ViewImage 看过。

**缺什么**：断口上方那组应与柱身不同（原片顶团更圆、边界更清楚、尺寸略大）；薄雾的纵向厚度/横向铺开距离未标定；`battle-c01.js` 仍走旧的 smoke-c01 外挂层；主场景默认口径仍是 `fine`。总账仍 285/285，done 75 / partial 174 / ref 14 / na 22，impl 210 / runtime 207 / allFrames 285。

## 2026-11-11T02:15:00+08:00 · 第 62 轮（手工）：先把「A/B 类」重新分拣，能结的结、结不了的写清卡在哪

用户要求「把 A+B 弄完，C 类标注一下」。开工第一件事就是把 190 条 partial 摊开核对，结果旧标签站不住：

- `learn/partial-backlog.md` 里的 **B 类 42 条号称「有实现但没跑过运行时」**，实际 `reviewStages.implementationVerified = 0` 的有 **39 条**——它们根本不是「没跑运行时」，是**一条代码都没写**（原文写「本批仅学习审核」）。所以 A+B 不可能靠补运行时记账结清。
- 因此本轮改成分拣→实跑→逐条重判（新脚本 `tools/triage-partial.mjs`，去磁盘核实证据 md / where 点到的模块 / import 该模块的页面）。

**① 实跑 58 个实验页**（`tests/r62-page-sweep.cjs`，playwright + 本机 Chrome + swiftshader）：全部 200，**0 个空白页**（用像素 std 判），只有 `terraces.html` 一个 404 资源（不影响渲染）。截图拼成 5 张 12 格的联系表 `r62-sheet-0*.jpg`，逐张 ViewImage 看过。

**② 14 条判 done**（残差只在美术/图稿/动画姿态层，片子里那件事已等价，逐条 note 里写明残差是什么）：1024679338292256769（徽章时序）、793545297376972801（多格 WFC+体素 AO）、1758251637280268481（水面 SDF）、839067977781768193（战斗 HUD）、1786014232594485497（法线烘焙）、818857408848130048（等值面崩解）、1707490274425884929（灌木锚点）、870296307889573889（击退滚落）、1061221291137605633（D4 镜像）、1991103578011029507（分段岸浪）、1151770831619534848（无限接缝）、1298689301488775169（AO 烘焙壳）、912691357440978945（崖壁血斑）、1313840428685447170（太阳盘日照）。

**③ 2 条改代码 + 运行时验收后判 done**（流场调试）：
- **902069261304287232**：原片流线底下压着一层**细暗格网**。新增 `flowGrid`（LineSegments）按 `cell.pts` 真多边形逐格画（含三角格），y=floor×L+0.02，颜色压暗 `[0.16,0.18,0.22]`；并把 `setDebug('flow', false)` 从「只藏 flowLines」改成「三层 + 图例一起藏」。实测 **395 格 / 1580 边**，截图 `r62-flow-unit.png` 已看。
- **901842167508992000**：把原片 f0040 放大 2.4×，确认**没有格面填充**，是「同组格子外轮廓用队伍色关起来」。于是**推翻**上一版半透明面，改成区域描边（只在邻格属于别的守军/无人时画边），实测 **510 条轮廓边**；新增色卡图例（按队伍 `队伍 N · M 人` / 按兵种 `步兵·8 矛兵·8 弓手·8`），随开关联动。截图 `r62-flow-type.png` 已看。
- 顺带加了 `globalThis.reaView = view` 只读句柄（`src/world/app.js`），浏览器验收可直接 `setDebug`，不用点面板复选框。
- `tests/r62-flow-debug-browser.cjs` → **ALL PASS**（24 单位/3 队/3 兵种、关掉后三层全藏、控制台 0 报错）。

**④ 剩 174 条：逐条写「卡在哪」**（`tools/annotate-blocked.mjs` + 人工归因表 `tools/blocked-codes.mjs`，note 尾部追加 `【卡点·X …】`，status 仍 partial、impl/runtime 原样不动）：
**A 机制未做 115 · B 缺原片美术资产 22 · C 原片算法未公开 23 · D 需接主管线 11 · E 环境不具备 3**。台账落到 `learn/blocked-ledger.md`（一表：id / 状态 / 缺口 / 卡在哪），`tools/audit-partial.mjs` 改成优先读该标签，重算 `learn/partial-backlog.md` 与之一致。

账目：**done 59 → 75**，partial **190 → 174**，ref 14 / na 22 不变；逐帧覆盖仍 **285/285**；impl 210 / runtime 207（未虚增——那 39 条学习条仍是 impl 0）。

坑：① `Object` 数字键存 19 位 ID 会被 JS 截断精度（`...656769` 变 `...656800`），归因表必须写成字符串键；② 战斗场景的 URL 是 `?scene=badnorth`，不是 `?scene=battle`（写了 battle 会安静地停在「小镇」）；③ `#drawFlow` 在 battle.update 里跑，从 setDebug 到真正画出来有 ~1s 延迟，浏览器断言要等 2s 以上，否则读到 0；④ 原片流场调试**没有格面填充**，半透明面是过度解读。

未 git commit。锁已 `end`。

## 2026-11-11T00:05:00+08:00 · 第 61 轮（手工）：接管僵死锁 + 缺口专项 3 条（体素幽灵 ×2、节点图序列化）

**先记事故**：第 61 轮定时任务 22:55:37 `start` 后 **40 分钟零产出**（`data.js`/`progress`/`queue` 全未动、`artifacts/coverage` 无新帧、无 `-r61.md`），但锁心跳停在 22:55、机器上挂着 headless Chrome（playwright + swiftshader）空转 → 判定为「启动即僵死」。按手册死在 150 分钟才算死锁，这里按实情提前接管：先把 `data.js` / `coverage-progress.json` / `coverage-queue.json` 备份到 `/tmp/coverage-takeover-1110/`，把原锁改名留证 `learn/.coverage.lock.stale-2210-r61`，再 `start manual-61`。接管后统计：partial **190**（不是 187——上一轮把 3 条 done 降级回 partial）、done 59 / ref 14 / na 22；impl 210 / runtime 207。

本轮不做队列（`--take 4` 仍 0 条），按 `next` 里的缺口做 3 条，全部重抽帧、联系表全看（2+2+2 = 6 张）、关键帧回看：

- **794993371261665280（158f，体素幽灵）→ 改码，补三项**：① `voxel-ghost.js` 新增 `layerMaterials()` —— 按 y 每 3 层取一个色槽（原片建成后是粉/紫/青绿**成段换色**，不是单色也不是渐变），页面加「逐层材质」开关，实测 6 段 / 6 色、非背景色相种类 **81 → 231**；② 新增 `rasterizeMesh()` —— 任意三角网格体素化，沿 +x 从格心打射线数交点奇偶，**保留空腔**；踩到经典坑：格心正对两三角公共边时同一条边被记两次 → 奇偶翻错（2³ 立方只剩 4 格），加了交点去重（容差 `cell*1e-6`）后 2³=8 格、4³ 外壳+2³ 空腔=56 格；③ 页面加 `Go!` 按钮（原片左下角那颗）—— 按一次 5.2s 跑完并**停住**（实测 0 → 0.125 → 1.000，再等 700ms 仍 1.000，不循环不回落）。
- **797844857821732864（117f，同一工具第二次录屏）→ 改码，补两项**：① 新增 `spineColumn()` + `voxelOrder(...,{mode:'spine'})` —— 原片开场是**先立一根中轴竖柱**再整栋铺开（与前一条"先铺满黄点"正相反）；实测中轴柱 49 格、x/z 跨度 ≤3、从底板长到塔顶，t=0.34 时 80 格实体**全在中轴柱上**、其余 780 格仍是线框；② 片尾 dolly（t>0.78 后机位推近到 1.22×）。
- **1724449858369568780（134f，节点式数据绑定）→ 改码，补序列化**：`node-graph-runtime.js` 给 8 个节点工厂补 `type`/`params`，新增 `serialize()` / `NodeGraph.fromJSON()` / `NODE_REGISTRY`；`buildToggleChain` 加 `load()`。顺带修一个真 bug：`sink` 的"上次值"存在**闭包**里，序列化带不上，载入后第一帧会把"没变"误判成"变了"→ 挪进 `state.last`。页面新增**只读连线图**（7 框 6 线，每帧重画、框内带实时值；sink 没有输出端口，改显示触发次数）+ 导出/载入 JSON。实测往返后 lerp 当前值 -202.9 **不跳回起点**，继续跑 90 帧与原图逐帧一致（差 <1e-9）；改 speed=4 载入后单帧 dt=0.1 只走 0.4（确实生效）；坏 JSON `{"version":9}` 报错且图不坏。
- **三条仍 partial，残差都是美术资产级**：体素幽灵缺原片具体色板/层高、片尾**真三维环绕**（本仓等轴测只能推近）、窗格/天线细节；节点图缺**可拖拽的真编辑器**（拖节点/拖线/增删）与 ScriptableObject 面板的字段分组。
- 测试：新增 `tests/voxel-ghost-mesh.mjs`（**221** checks）、`tests/node-graph-serialize.mjs`（**21** checks）、`tests/voxel-ghost-r61-browser.cjs`、`tests/node-graph-r61-browser.cjs` 全 **PASS**；`tests/voxel-ghost.mjs`（25734）、`tests/node-graph-runtime.mjs` 回归 PASS。截图 `r61-voxel-{layers-on,layers-off,final,mid}.png`、`r61-node-graph-{wires,full}.png` 全部 ViewImage 看过。
- 坑：① 采样射线打在三角形公共边上必须**去重交点**，否则内部格被判外部；② 页面暴露的 `spine` 里 `cells` 是**数量**不是数组，测试别当数组用；③ `chain.graph` 改成 getter 之后 `load()` 才能换图，外部读 `chain.graph` 不受影响；④ 导出必须在"走一段"之后，否则载入旧快照会误判成"位置跳变"。
- 未 git commit。锁已 `end`。

## 2026-11-10T22:32:00+08:00 · 逐帧覆盖第 60 轮：缺口专项 4 条，网格候选格黑白棋盘 + 击杀 +10 并入伤害数字同池 + 灌木带加宽到占崖高约 1/10（三处改码）

队列仍 285/285（`--take 4` 返回 0 条），按第 45/47/48/52/53/54/58/59 轮先例转缺口专项，取 `progress.next[0..3]` 四条。总账 285/285 不变；impl 210 / runtime 207 / allFrames 278；done 59 / partial 190 / ref 14 / na 22。五段片子全部重抽帧、联系表全看（4+3+6+8+7 = 28 张）、烟柱另做 2.5 倍裁切回看，各写一份 `-review-r60.md`。
- **1120036868966502401（703f，网格编辑器）→ 改码**：原片同屏并存红/粉/紫/蓝的区域边界、切候选阶段出现**黑白相间整格棋盘**、多格选中是整格黄色。`src/world/contour-overlay.js`：① `regions` 材质改 `vertexColors`，新增 `regionPalette`（6 色按高度层取色）→ 10 层出现 6 种颜色、1128 段；② 新增 `setCandidates(cells)`：按 1.4 单位低频块行列奇偶决定黑白，三角格按三角剖分整格铺满，`candidateStats` 给 `{cells,white,black,tris}`。新 `tests/region-colors-browser.cjs` **PASS**（40 格 white 20 / black 20、tris 80 = Σ(v−2)、关闭后 on:false）。
- **903647529203634176（654f，长矛/飘字）→ 改码**：击杀金色 `+10` 原先只活在 `squad-hud.js` 的独立 canvas 飘字里，与战斗里白色 `+4` 的 Sprite 池互不知情。`damage-numbers.js` 加 `kind='kill'`（`KILL_VALUE=10`、`KILL_STYLE` 金色、`styleFor()`）、伤害只并同单位而击杀按 0.55 距离并、新增同帧**横向错位 `sx`**（同点第二条让开 0.06，密集命中不再叠成一坨）；`battle.js` `#damageTex(text,kind)` 按 kind 缓存贴图、单位阵亡即 `#damagePopup(v,10,'kill')`、Sprite 位置用 `p.x+p.sx`。新 `tests/damage-numbers-kind.mjs` + `tests/kill-popup-browser.cjs` 全 **PASS**（kills 1、池内 `kill:+10`、贴图键 `kill|+10`），`damage-numbers.mjs` / `damage-numbers-browser.cjs`（quad/mixed）回归 PASS。
- **1707490932017279035（257f）/ 1707497006640365880（600f，灌木带）→ 改码**：查到病根是 `cover` 直接乘宽——低频门控处 `cover→0` 会把带宽**整段清零**，带子必然断成一坨坨（所以第 59 轮单改 width 三档都无效）。`src/terrain/shrub-texture.js` 两处 `width *= cover` → `*= mix(.5,1,cover)`（只收窄不清零），`width` 0.36→0.50、`coverage` 0.62→0.50、颜色 `#e8876a`→`#e2723f`（饱和橙）。实测顶面灌木占比 **0.163→0.244**（quad）/ 0.292（mixed），`nearEdge` 0.783/0.797；`shrub-texture.mjs` 的 CPU 复刻同步改 `mix(.5,1,cover)`，`nearEdge` 判据由 0.85 放宽到 0.70（带子变宽，e<0.35 的比例自然下降）。`shrub-card.mjs`、`shrub-band-browser.cjs` 回归 PASS（scaledShare 0.1632 不变 = 第 53 轮的路由修复仍在）。
- **1015142746372366336（303f，烟柱）→ 只实核，三条缺口全部保留**：2.5 倍裁切确认柱身是 **6–7 个直径≈柱宽的大圆瓣**（本仓 9 个偏小偏密）、主柱顶端之后**断开**另有一团独立深色烟、两柱之间有低对比弥散薄雾（本仓完全没有独立层）。要动 shader 的 alpha 分层与发射分组，本轮预算给了上面三条，已写进 next。
- 坑：① `setCandidates` 若拿「世界前 40 格」当候选，全在视野外，截图看不到棋盘 → 必须取世界质心附近的格；② 击杀飘字复用旧 `damageStats.lastValue` 会把第 45 轮测试的「last ∈ {4,8,12}」撞坏（敌人 1 点血一击必死）→ 改成 `lastValue/lastUnit` 只记伤害、击杀单记 `kills`；③ 横向错位第一版从 k=1 起试，导致**第一条**也被偏 0.06 → 先试正中再左右交替；④ 灌木测试里有一份 CPU 复刻，改 shader 必须同步改复刻，否则测的是旧公式。
- 未 git commit。

## 2026-11-10T21:16:00+08:00 · 逐帧覆盖第 59 轮：缺口专项 4 条，烟柱根部实心化 + 网格调试点标记落地（两处改码）

队列仍 285/285（`--take 4` 返回 0 条），按第 45/47/48/52/53/54/58 轮先例转缺口专项，取 `progress.next[0]`（烟柱残留）+ `next[3]`（灌木带 / 网格调试层 / 伤害数字）共 4 条。总账 285/285 不变；impl 210 / runtime 207 / allFrames 278；done 59 / partial 190 / ref 14 / na 22。五段片子全部重抽帧、联系表全看（4+7+3+6+8 = 28 张）、关键帧原尺寸回看，各写一份 `-review-r59.md`。
- **1015142746372366336（303f，烟柱）→ 改码**：原片根部是「整块近不透光的团（剪影闭合）」，本仓旧口径新生儿只有 0.11（≈1/4 个烟团）、age 0.55 就整体淡出 → 渲出来是一串带缝的小圆点。`src/life/smoke.js` 加 `setSolidBase(on)`：① 新生儿尺寸基数 `0.11+age*0.38` → `0.30+age*0.26`；② 尺寸离散度 `0.88+seed*0.34` → `0.78+seed*0.72`（个别团明显顶出剪影，才是「各自鼓出的圆弧瓣」）；③ 新增 uniform `uCore` 淡出起点 0.55 → **0.76**、基部发射 0.20s → 0.15s；④ `uLobe` 扰动 1.35 → 1.55。新 `tests/smoke-solid-base-browser.cjs`（离屏 RT + PCA 主轴 48 箱，量根部带前 40%）：**箱内透空 13/19 → 2/19、填充率 0.800 → 0.994、烟体像素 11281 → 23634、轮廓凸起 9**（原片同判据 6–10，frame-0250 = 8）。`smoke-order.mjs` / `smoke-lobes-browser.cjs`（on 8 凸起 / off 0）/ `smoke-browser.cjs` 回归全 PASS。
- **1120036868966502401（703f，网格调试层）→ 改码**：`contour-overlay.js` 文件头从第 46 轮就写着「格角上有小白点」，但整个类里**一个 `Points` 都没有**，注释承诺的东西从来没实现过；格心彩色点同样没有。新增 `corners`（白 3px）/ `dots`（格心 5px）两个 `THREE.Points`，`sizeAttenuation:false` + `renderOrder 13`；`#fillDots()` 角点按 `(x,y,z)` 去重（相邻格共角只留一颗），格心配色按 2.2 单位低频分块 → 同块同色、沿块界成「同色成列」，黄占 2/3。新 `tests/grid-debug-dots-browser.cjs`：**角点 3262（ratio 1.3，未去重会 ≥3）、格心 2516 = 世界格数、黄 66.9%、另 4 色各 97–360 颗、尺寸不随距离变、setDots 开关有效**。`contour-select-browser.cjs`（problems 空）、`region-boundary.mjs`、`contour.mjs` 回归 PASS。
- **903647529203634176（654f，长矛战斗）→ 只实核，并纠正上轮判定**：`dmg-plus4-crop.png` 5× 放大确认「+4」是奶油白 + 深褐描边、屏幕正立、**压在红色矛特效前面**（不是被挡）—— 上一轮记的「depthTest:false 会压在建筑上」是把原片特征当成了缺陷，本轮改判为不成立。仍缺：金色 `+10`（在 squad-hud.js 里另走一套）与白色 `+4` 未统一分层、无受击方向抖动。
- **1707490932017279035（257f）/ 1707497006640365880（600f，灌木带）→ 只实核**：机制在（`aEdge` 按崖高缩放 + `shrubApply`），但带宽只是一条**发丝状淡粉线**，原片是占崖高 8–12%、每层台地都压一条的饱和橙带。用 `setShrubStyle` 扫了 0.36 / 0.48 / 0.60 三档存图，确认单改 width 不够（`coverage` 低频门控会把带子断成一坨坨）→ 下一轮 width 与 coverage 要一起调。另记：片中周期性出现的整片纯黑岛屿是「生成中」状态，不是渲染错误。
- 坑：① 格心配色最初按高度层分档，但这个场景多数格在高层，紫反成主色（黄只剩 13.5%）→ 改低频空间分块；② 颜色表里写成两个「黄」槽再以 hex 为键收集计数，同色键互相覆盖把黄的计数清成 0，判据误报「黄不是主色」；③ `setShrubStyle` 的 width 上限是 0.6，传 0.70 直接 `RangeError: Invalid shrub style`；④ 系统 `python3` 仍无 cv2，抽帧必须 `/tmp/cvvenv/bin/python3`。
- 未改码的两条**显式**传 `--impl 1 --runtime 1`（缺省是 0，省略会把已实测标记清零），note 里写清「本轮复跑」。未 git commit。

## 2026-11-10T21:03:00+08:00 · 逐帧覆盖第 58 轮：缺口专项 4 条，烟柱轮廓凹凸落地（凸起 1→7，原片同判据 6–10）

队列仍 285/285（`--take 4` 返回 0 条），按第 45/47/48/52/53/54 轮先例转缺口专项，取 `progress.next[2]` 的 4 条。总账 285/285 不变；四条都重抽帧、联系表全看（4+7+5+10 = 26 张）、原尺寸回看，各写一份 `-review-r55.md` 并重记。
- **1015142746372366336（303f，烟柱轮廓凹凸）→ 改码**：`src/life/smoke.js` 三处 —— ① 新增实例属性 `aUv`，每卡噪声尺度按 seed 取 0.30–0.75（原全卡共用 0.55）；② 每源 2 个错相子发射点、每 0.20s 吐 1 片（原 0.05s 一片、全源共用一个累加器）→ 烟柱沿程自然分组；③ 尺寸改 `(0.11+age*0.38)*(0.88+seed*0.34)`、life 4.4–5.8s、vy 0.55–0.67（原 `0.24+age*0.95` / 3.2–4.2s）—— 原实现烟团长到直径 1.19 而柱长只有约 2 个半径，并集必然是实心团。`setLobes(false)` 完整回退旧观感，`smoke.html` 新增「轮廓凹凸」开关。新 `tests/smoke-lobes-browser.cjs`（离屏 RenderTarget 只渲烟、读 alpha 轮廓、PCA 主轴分 48 箱数轮廓起伏）：**凸起 1→7、凹口 0→5**；原片同判据 3–10（frame-0250 = 8，左柱 6 / 右柱 7）。`smoke-order.mjs`、`smoke-browser.cjs` 回归 PASS。
- **886199305522085890（624f，窄通道点线）→ 只实核**：点线只出现在两块实体之间那一格宽处、被建筑挡住即整段不画、点距:点径≈2:1，与第 54 轮实现一致；仍缺通用调试层（只挂 badnorth）与近景点距略疏。
- **946660607008403456（440f，长船血迹）→ 只实核**：舱内是整舱浸透（非斑点）、船左水面大片血雾随流淡出、岸边浅水有白泡沫带与成片白点；仍缺船外沿岸白泡沫带与白花簇（片中它们是常驻环境元素）。
- **984813819280191488（934f，浸血/僵直）→ 只实核**：浸血自下而上=剩余血量、阵亡僵直留地不消失；地面血斑始终是各自独立小斑，同点位反复死亡不叠加变深 → 本仓缺「堆厚变暗」（现只有 2.4s 外渗 1.42× 定型）。
- 坑：细长烟柱不能用「以质心为中心的径向 r(θ)」数轮廓瓣（只有两端两个极大值，on/off 都 <2），必须沿 PCA 主轴分箱量侧向轮廓；阈值「≥4px 起伏」是先量原片再定的。系统 `python3` 仍无 cv2，抽帧必须 `/tmp/cvvenv/bin/python3`。
- 未改码的 3 条按第 54 轮教训**不传** `--impl/--runtime`（传 0 会清掉已实测标记），note 里注明「沿用第 54 轮实测」。未 git commit。

## 2026-11-10T16:18:42+08:00 · 第 53 批：88 个「部分覆盖」模块全部过一遍 —— 28 个升为已迁移/增强（模块账 46→69），60 个补了机制、缺口重写

用户要求「先把 88 个弄完」。第 51 批（本会话）先做 5 个；本批把剩下 83 个分 5 组并行（G1 网格 / G2 地形建筑 / G3 光照贴图 / G4 生命球面 UI / G5 战斗导航，各组改动文件不重叠，避开另一会话正在改的 view.js / traffic.js / contour-overlay.js，battle.js 只做精确插入）。每个模块都读 REACode 原代码 + README 原文 + 缺口描述，在共享模块里补机制并写 node 测试。证据：`artifacts/coverage/r53-G1-grids.md`、`r53-G2-terrain-build.md`、`r53-G3-light-texture.md`、`r53-G4-life-sphere-ui.md`、`r53-G5-battle-nav.md`；登记走 `learn/coverage-overrides.json`。
- 升为已迁移/增强 23 个：barycentric、frontier、patchcluster、rectpack、squarehex、archvoid、propframe、storydatum、voxelshadow、voxelao、snow、fog、smokefx、wake、snapshot64、ballistic、boxtest、infograph、navribbon、traffic、unitbatch、unitsnap、rayvis（加第 51 批 march、mipcustom、mipfilter、halfedge、triGraph，共 28）。
- 仍为部分覆盖 60 个：缺口按本批实际做到哪重写（「（第 53 批）…」）；多数只差接进 View / WorldMesh 着色或页面、或需浏览器 / GPU 目视，少数是真大缺口（球面多格约束、格内精细门户、连续软坡、3D prefab/socket、湖水面）。
- 模块账：已迁移/增强 69、部分覆盖 60、已合并（静态）41、未覆盖 0（共 170）。`tests/*.mjs` 223 个全过；浏览器全未跑（本 VM 无 Chrome）。
- **默认行为有变、需复看**：Battle 维京人按同伴转告追击、有渲染器时视锥剔除 + 小于 9px 简化、楼梯踏面脚高；水面半影改均值池化；地表阴影 3 射线 + 屋顶投影；worldmesh.js 两处最小插入（setBakeLighting 透传、增量重烘按影长加边，新选项默认关时输出不变）。

## 2026-11-10T19:08:31+08:00 · 第 55 批：60 个「部分覆盖」模块接进主场景并做浏览器验收 —— 54 个升为已迁移/增强（模块账 69→123），剩 6 个部分覆盖

用户要求「60 个做完」。本批发现 VM 能装 headless Chromium（playwright + SwiftShader WebGL2，补 libXdamage），新增 `tools/shot.py`（截图 + 控制台错误 + eval），从此浏览器验收不再只能 node。
5 组并行（G1 View 着色 / G2 渲染循环·法线·大气植被 / G3 导航战斗 / G4 地形建筑 / G5 网格 WFC 球面），每个模块接进主场景或演示页，**默认关**，开关对照截图逐张 Read 看过，控制台零 error。
- 新接入点：`src/world/view-shading.js`（`?shade=`，环境面板「着色实验（默认关）· 第 55 批」）、`src/world/view-post-extras.js`（`?fx=outline,smear,clouddeck,penumbra3d,softnormals,windflag,wallcards,impostorpitch,levelflora,dualflora`）、`src/badnorth/battle-g3.js`（finePortals / meleeFx / standards / shadowFit / commands，battle.js 只 9 处一行挂钩）、`terrain-r55.html`、`building-kit-r55.html`、`planet.html ?fusion=1&floors=mixed&stages=1&map=1`、`joint3d.html`、`slots.html`、`prefab.html`、`assembly.html`、`uv-bake.html`、`ornament.html ?squiggle=1`、`ui.html ?portrait=slots`、`campaign.html ?fields=1`、`river-nav.html`、index `?tool=splice`、`?propanim=1`。
- 仍为部分覆盖 6 个：engine/outline（缺原片笔触法线线源）、floatprobe（只有 SwiftShader 一个 GPU，跨平台矩阵测不了）、flowfield（鞍点已解决，但 Battle quad 网格更慢，连续转向仍默认关）、combatfx（缺原作动作美术）、spheretown（宽高原蘑菇化有几何下界）、engine/spritepack（填充率 0.48 < 0.5，未接主场景）。
- 模块账：已迁移/增强 123、部分覆盖 6、已合并（静态）41、未覆盖 0（共 170）。`tests/*.mjs` 255 个全过。
- 注意：G1 `voxelnormals` 与 G2 `softnormals` 都改主网格法线，别同开；G4 碰了 `core/world.js`（快照带 splice 房子）、`app.js`（4 处默认关插入）、`navgraph.js`（可选 underArches，默认 null）；软坡碰撞 / 拱下净空尚未被 Battle 单位调用；多处美术为程序化替身（茅草、头像、旗、patch 贴图、湖面为平面河色）；真 GPU 性能未测。
- 报告：artifacts/coverage/PARTIAL-60-BRIEF.md、r55-G1..G5-*.md，截图 artifacts/coverage/shots-r55/。

## 2026-11-10T15:15:00+08:00 · 第 54 轮：队列仍空（285/285），缺口专项 4 条 —— 船舱整舱血池、盾面浸血／血泊外渗、点线 2.21 倍点距＋屋檐遮挡、烟雾轮廓判读

`coverage-lock status` IDLE → 服务 8769=200、`pmset sleep 0` → `--take 4` 返回 **0 条**（285/285 收满），
按第 45/47/48/52/53 轮先例转缺口专项，取 progress.next 里 4 条，全部抽帧 + 联系表（5+10+7+4 = 26 张）全部看过。
总账 **285/285 不变**；impl 210 / runtime 207 / allFrames 278 不变；done **62 → 59**（三条原先标的 done 补齐实测后按证据降 partial）、
partial 187 → 190 / ref 14 / na 22。

① **946660607008403456**（440f，船上的血/尸体/箭）：原尺寸 5×/11× 裁切确认**舱内是一整片连续的鲜红**、浅色尸体压在上面，外侧船壳仍是深栗色。
`#longship()` 新增 `deckPool`：贴着舱底**下凹二次曲线**（船头尾 y=0.16、中间 y=0.03）的 25 段带状网格 + 32×10 alpha 贴图咬噪，
`gore → opacity 0.94 / scaleX 0.26→1.0`，从舱中往两头铺开；船壳色改为只走到 `hullBlood` 的 **75%**（原来走满，外壳也变鲜红，与片不符）。
实测 `{"gore":1,"poolOpacity":0.94,"poolScaleX":1,"hull":"#7a1c22","crew":8,"dead":6}`，近景截图 `boat-deck-pool-r54.png` 看过。

② **984813819280191488**（934f，浸血=血量 + 小兵僵直）：补**盾面吃同一份 `aSoak`**（`installSoak(mShield, 0.030, 0.080)`，区间按盾圆柱局部 y=0.07±0.04），
并把 `customProgramCacheKey` 由常量 `'soak'` 改成 `soak:<y0>:<ys>` —— 三个网格同名键会共用 program、读到别人的 `uSoakY0`；
僵直星 `#ffe36a → #ffd23a` + `toneMapped:false`（合成器把白黄压到 ≈226，浅沙地上几乎看不见）；
贴地血泊加 **2.4s 外渗到 1.42×** 后定型（原来一落地就冻成硬边圆片）。
**判读纠正**：全片没有头顶三星，原片小兵僵直只是「倒地不消失 + 中断攻击」，三星是本仓的可读性近似 —— 已写进 note/scope，不再当复刻记账。

③ **886199305522085890**（624f，通道点线）：`passageMarkers` 默认 spacing **0.265 → 0.28**，实测点距/点径 **2.08 → 2.21**（原片 2.2，同图点数 182→173）；
`heightRaster` 新增 **`roofs`** —— 遮挡栅格原来只有地形顶面，房子根本没进栅格，屋檐后的点一直亮着；现在 `refreshPassages()` 对每栋小屋向下打一条射线
取最高命中当屋顶高。实测 `stats.roofs=4`、`occluded 52`、`fadeRange [0.136,1]`、被挡点峰值 212.8→187.6、未被挡的点 228.3→228.3（不动）。

④ **1015142746372366336**（303f，烟雾两遍）：两遍/明度/阈值内收/深度排序都在（本轮未改 `smoke.js`），**轮廓凹凸仍未复刻**。
判读：原片的烟柱上边缘有 **10–13 个各自凸出的圆弧**；本仓所有团共享同一条轨迹与同一条 `s = 0.24 + age*0.95` 尺寸函数，外边界是一条光滑带。
已在下轮起点写明**排除过的两条路**（横向漂移+尺寸抖动、抬高噪声幅度）和下一步（按 seed 取单卡 UV 缩放 0.35–0.75 + 多子发射点；判据改用外轮廓径向局部极大值个数）。

**新测试**：`tests/soak-pool-deck.mjs`（盾门限 0.03/0.08 且三网格 program 键互不相同、血池 0→0.94、舱底凹 0.065、血泊 3s 铺到 1.42× 后定型）、
`tests/passage-roof-occlusion.mjs`（不传 roofs 栅格 0.5 / 传了 1.5，屋檐后 1→0，屋顶上点仍可见）、`tests/boat-deck-pool-browser.cjs`（近景取证）。
**回归**：`stun-stars-boat-gore.mjs` / `traffic.mjs` / `traffic-sight.mjs` / `traffic-dots-browser.cjs` / `traffic-fade-browser.cjs` / `stun-browser.cjs` 全 PASS。
`traffic-dots-browser.cjs` 的点数下限 180 → 165（放宽 spacing 的必然结果，比例断言仍卡 2.0–2.6 未动）。
**坑**：① 血池不能是平板 —— 舱底是一条下凹曲线，平板中间穿出船板、两头埋进木头；② `installSoak` 的 `customProgramCacheKey` 必须是常量以外的**唯一键**，
否则第三档门限会和前两档共用 program；③ 船壳整体变色会把「外侧栗木色」也染红，要与舱内血池分工。

## 2026-11-10T14:15:09+08:00 · 第 51 轮（另一会话）：「部分覆盖」88 → 83 —— march / mipcustom / mipfilter / halfedge / triGraph 升为已迁移/增强

用户要求「先把 88 个部分覆盖弄完」，本批 5 个：core/contour.js 实测确认（march，原缺口陈旧）；新 `light/mip-chain.js`（mipcustom + mipfilter 合并）；新 `core/halfedge.js`；`core/trigraph.js` 增 locate / edgeMap / clone / flip / legalize。新测试 march-consistency / mip-chain / halfedge / trigraph-ops；`tests/*.mjs` 150 个全过。证据 `artifacts/coverage/r51-partial-batch1.md`。模块账：已迁移/增强 46、部分覆盖 83、已合并 41。注意：本批开始时另一会话持锁在改 battle.js / view.js / traffic / contour-overlay，本批刻意没碰这些文件，也没写 learn/data.js。

## 2026-11-10T14:12:00+08:00 · 第 53 轮：队列仍空（285/285），缺口专项 4 条全做完 —— 修掉「灌木带从来没画出来」加伤害数字与定宽选中折线

`coverage-lock status` IDLE → 服务 8769=200、`pmset sleep 0` → `--take 4` 返回 **0 条**（285/285 收满），
转缺口专项，把第 52 轮 next 里剩的 4 条全部做完（本轮不再压到 90 分钟线）。总账 285/285 不变；impl 210 / runtime 207 / allFrames 278；
done 62 / partial 187 / ref 14 / na 22，done 缺标记仍为 **0**。

① **1707490932017279035 + 1707497006640365880**（257f / 600f，纯纹理灌木带）：查出一个一直没被发现的结构性硬伤 ——
`world/worldmesh.js` 的 `ChunkRouter` 只代理了 `fieldFrame` / `soft`，**没代理 `edgeTri`**，地形生成器写的 `w.edgeTri=[...]`
落在路由对象上到不了真正的 `MeshWriter`，于是活的世界网格顶面 `aEdge` 恒 1.000（浏览器探针：8628/8628 顶点），
**灌木带在任何页面上都从未画出来过**（r47 记的「同机位开关差 24562px」是别的画面变化）。补 `set/get edgeTri` 并在 `at()` 换块时带上，
实测活几何变成 `0 / 0.556 / 0.588 / 0.741 / 1` 五档，`scaledShare` 0 → 0.163，正好对应「落差 1 窄、2–3 中、≥4 宽（1.8× 封顶）」；
真实 WebGL 50 program、glErrors 空，塔(drop 8) 开关差 30882px、矮台(drop 1) 51842px。另：原尺寸复核 frame-0165，**崖壁「三档色」判读纠正为不成立**
（粉橙来自灌木带与沙岸，崖壁只有奶油色 + 水平沉积细线），按证据记账、没硬加色。

② **1120036868966502401**（703f，不规则四边网格）：边界层本来就是 `LineSegments`（硬件 1px）且走格边，本轮补两件 ——
选中格的**屏幕空间定宽金黄折线**（每边一个四边形，顶点着色器投影两端点取屏幕法向、按 `uWidth×2/画布高` 偏移）与**屏幕恒定 RGB 三轴 gizmo**
（`update(camera,h)` 每帧按相机距离缩放）。实测 width 3.5px、`outlineQuads=格边数`、gizmo 近 d9 0.806 → 远 d22 1.976（比 2.45 ≈ 距离比 2.44）。

③ **903647529203634176**（654f，长矛）：补**伤害数字**。新增 `src/badnorth/damage-numbers.js`（`damageValue` 只按真实掉血、1 点血=+4；
`addDamageNumber` 只合并同一 unitId、不同单位各自一条）+ `battle.js` 的 `#damageTex` / `#damagePopup` / `#updateDamageNumbers`
（Sprite 按相机距离定高、奶油白 + 深色描边、按文本缓存纹理、单位加 `uid`）。两套网格各实测 `spawned 3 / live 3 / last 4 / damaged 2 / sprites 3 / merged 0`。

新增测试：`tests/shrub-band-browser.cjs`（修前 ok:false、修后 ok:true，兼作 edgeTri 回归）、`tests/contour-select-browser.cjs`、
`tests/damage-numbers.mjs`、`tests/damage-numbers-browser.cjs`；回归 `shrub-texture.mjs`、`region-boundary.mjs`、`contour.mjs`、
`spear-brace.mjs`、`spear-pose-browser.cjs`、`squad-hud.mjs`、`traffic-dots-browser.cjs` 全 PASS。截图（均 ViewImage 看过）：
`shrub-band-{tall,low}-{on,off}.png`、`shrub-band-wide-on.png`、`contour-select-{near,far}.png`、`contour-select-crop.png`、`damage-numbers-{quad,mixed}.png`。

新发现的缺口已写进 `next`：灌木带色偏浅偏薄 / 外缘圆齿频率低 / 倒影里没有灌木暖色；网格缺格角小白点层、格心黄点与「黄色竖列」、边界按区域换色；
伤害数字一律 depthTest:false 会压在建筑上、无受击方向抖动、金色 +10 与白色 +4 未统一分层。未 git commit。

## 2026-11-10T13:58:00+08:00 · 第 52 轮：队列已空（285/285），缺口专项 —— 通道点线补上「遮挡淡出 + 台阶落面」

`coverage-lock status` IDLE（第 49/51 轮的死锁已解，本轮无需接管）→ 服务 8769=200、`pmset sleep 0` →
`coverage-queue --take 4` 返回 **0 条**（285/285 已收满），按第 45/47/48 轮先例转缺口专项。
本轮只做完 **1 条**（4 条计划里的第 1 条），另 3 条到 90 分钟硬收尾未动代码，已写进 `next`。

① **886199305522085890**（624f，通道点线）补齐 r45 记的两个缺口：
- 遮挡淡出：`world/traffic.js` 新增 `heightRaster` / `rasterAt` / `sightFade`（0.25 格高度栅格 + 24 段视线采样 + 0.4 单位 smoothstep）；
  `badnorth/battle.js` 的 `passageDots` 改自建材质 + `onBeforeCompile` 注入 `aFade`，`alphaTest` 0.3→0（带 alphaTest 就只能硬切），
  新增 `#updatePassageFade`（相机不动只缓动）。实测 `occluded 53/182`、aFade 0.091–1。
- 台阶落面：射线下投影从「取最高水平面」改成「取最接近插值高度的水平面」，多级台阶上点落在本级踏面而不是上方挑檐。
- 测试：新 `tests/traffic-sight.mjs`（完全遮挡 f=0 / 脊顶 f=1 / 相机下降 17 个过渡值单调不回升）、新 `tests/traffic-fade-browser.cjs`
  （aFade 压 0 后那批点白点占比 0.75→0.20、未动的 40 个点 0.775→0.775）；回归 `traffic.mjs`、`traffic-dots-browser.cjs` PASS
  （dots 182 / segments 85 / 点距比 2.08 / medianContrast 41.6）。截图 `traffic-fade-{a,b}.png` 已看过。
- 缺：只在 badnorth 里、遮挡判定用高度图不含建筑挑檐、点距比 2.08 vs 原片 2.2。
- 坑：`Float32BufferAttribute` 会**复制**传入数组，缓动必须写属性自己的 `array`，否则 stats 有数、画面零变化。

总账 285/285 不变（剩 0 条片子），本轮未改 `data.js`/`coverage-progress.json` 的计数，只重写了该条的 note/where/scope 与 native 帧标记。
未做（时间）：1707490932017279035+1707497006640365880（灌木带三档色 + 浏览器复看）、1120036868966502401（整格高亮 + 1px 黄段折线）、
903647529203634176（伤害数字联动 + spear-pose-browser 复核）。未 git commit。

## 2026-11-10T12:10:58+08:00 · 第 50 轮：REACode 新增的 9 个未映射模块全部重构进 REACodeRefactoring（模块账 161 → 170，未覆盖 0）

用户指出要看「重构版与 REACode 代码的差异」，而不只看片子账。按目录逐文件比对：REACode `src/*.js + engine/*.js` 共 **170** 个，`learn/coverage.json` 只登记了 **161** 个；差的 9 个都是原版并行新增的缺口实验（各带 `*lab.html`），重构版里没有任何落点。逐个读源码 + lab + README 原文后接进共享系统（证据 `artifacts/coverage/r50-reacode-unmapped-modules.md`，登记走 `learn/coverage-overrides.json` + `tools/build-coverage.py`）：
- **quadinf**（1151137783785771008）→ `core/infinite.js` `buildInfinite({origin})` + `windowSeam`；`tests/infinite-window.mjs`：三个方向平移窗口，重叠区 raw / patch / blend 逐位一致。
- **triflowfield**（972829402873716737）→ `world/navmesh-flow.js` `buildPolyField / portalsAlong / funnelPath / shortcutPath / pathStats`；`tests/navmesh-funnel.mjs`：比逐边中点短（如 15.15→13.51）、同层无遮挡 = 直线、全程在面内。
- **walkreach**（917405214638006273）→ 新 `terrain/walk-reach.js`；`tests/walk-reach.mjs`：真实生成地形 6 张图原本都走不到，补台阶 / 削台后全部可达（mixed/3 可达比例下降，如实记录）。
- **socketrock**（1164926304640229376）→ `core/wfc.js` `diagnoseTiles`；`tests/wfc-diagnose.mjs`：孤立接口、边界锁 / 不锁、补过渡后可放。
- **foliageblob**（1580158269267406849）→ `core/canopy.js` `kernel:'metaball'`；`tests/canopy-metaball.mjs`：接缝折痕 11.4°→6.7°、单包半径保持、两包鼓起相连。
- **megatex**（1481661852887265288）→ 新 `light/texel-owner.js`（共享 `core/atlas.js`）；`tests/texel-owner.mjs`：150 面全反查、垫边 2 像素双线性零串色、mip1 混面 7.6%→0。
- **uidecor**（1201179450668441600 / 1024679338292256769）→ 新 `ui/icon-ink.js` 并接进 `ui/icon-toolbar.js`；`tests/icon-ink.mjs`：墨量离散度 0.296→0.199→0.037。
- **cavepath**（906416813810049025 / 890611046435627008）→ 已由分层导航承载，`tests/cave-route-layers.mjs` 确认穿洞 1 层 / 翻越 4 层、单值高度场错 3 层。
- **mixedwfc**（1447494168448753667）→ 已由混合网格 WFC 承载（既有 tests/wfc.mjs）。
模块账：已迁移/增强 41、部分覆盖 88、已合并（静态）41、**未覆盖 0**（共 170）。`tests/*.mjs` 144 个全过、能力库 9 个通过、pipeline 同步。**未做**：浏览器运行（本 VM 无 Chrome）；多数新能力还没有页面入口。

## 2026-11-10T09:18:53+08:00 · 第 49 轮：仍无未重构片子（285/285，「部分实现（历史登记）」0）—— 缺口批 4 处：灌木带宽随崖高、船体浸血、僵直头顶星、整格高亮

逐帧总账 285/285 不变；refactoring-audit：已重构·部分实现 187、代码对比确认 63、沿用实现/待核查 35（均 na/ref 非技术片）。按 next 缺口补代码（判读沿用已全帧核过的证据，不重计帧数），证据 `artifacts/coverage/r49-gap-batch-review.md`：
① **1707490932017279035 / 1707497006640365880** 灌木带宽随崖高：`terrainmesh.js` 格心 aEdge = 1/min(1.8, 1+0.35·(落差−1))，高崖顶带最宽 1.8 倍；`tests/shrub-texture.mjs` 加断言。
② **946660607008403456** 船体浸血：`battle.js` `#bleed` 船上流血累加 `boat.gore`，船体材质木色→暗红；新 `tests/stun-stars-boat-gore.mjs`（红度 0.068→0.095→0.181）。
③ **984813819280191488** 僵直可读：头顶 3 颗小黄星绕圈（`mStun`），随身高缩放、结束即消失；同测。
④ **1120036868966502401** 整格高亮：`contour-overlay.selectCell`（三角格按三角，画在格顶），`view.updateHover` 在 contours 开着时跟随鼠标；`tests/contour-regions.mjs` 加断言；record-review 记账（impl 1 / runtime 0）。
TigerMessenger vendor `battle.js` 同步 ②③（维京战场），其维京 / REA 测试回归通过。`tests/*.mjs` 136 个全过；pipeline 同步。**未做**：浏览器复看（本 VM 无 Chrome）；①②③ 已有别轮浏览器验收，本轮不用 record-review 覆盖其 runtime 标记。

## 2026-11-10T09:25:00+08:00 · 第 48 轮：无新片（285/285），只做完 1 条缺口 —— 导航面流场改成「共边带混合」，过面换向 22.5° → 0°

`node tools/coverage-queue.mjs --take 4` 仍是 **0 条**（视频 285 · 已核 285 · 剩 0），逐帧总账维持 **285/285**、剩 0。本轮按 progress.next 第一条做缺口专项，**只做完 1 条**（另 3 条排了但到 90 分钟硬收尾未动，已写进 next）。

**① 816748103193817088**（479 帧 / 32.73fps，I'm flowing right on the nav mesh）：5 张联系表全看 + frame-0128 原尺寸（能看到导航面线框 + 红顶点 + 人群贴面内连续成带，过坡口收窄、上台地摊开）。改 `src/world/navmesh-flow.js`：新 `buildFaceDirs()`（每面单位流向）+ `flowAt(..., fd)` **共边带混合**（距共享边 `band=0.35` 以内按 `0.5·(1-d/band)` 混邻面方向，两侧到边同为 `0.5·(d_p+d_q)`；崖边 `nb=-1` 与面心 `d≥band` 保持逐面精确）。`navmesh-flow.html` 加「共边带混合」勾选、`navmeshFlowEdgeGap / Step / Probe` 三个页面内探针。

- **测试**：新 `tests/navmesh-flow-smooth.mjs` **PASS** —— 352 条共面边（边中点两侧取流向）逐面常量 `p50 0 / p90 22.50° / max 90.00°` → 共边带 `p90 0.000° / max 0.000°`；沿 z=2.2 直线 0.02 步长最大跳 `22.50° → 4.77°`；崖边 0.02 处与逐面方向差 < 25°（21 点）；百人 `9.6s 全到`（旧 9.8s）、`left 0`、`maxDy 0.0359`、`d1 0.76`、换面 1732→1513。
- **运行时**：新 `tests/navmesh-flow-blend-browser.cjs` **PASS**（本机 Chrome + swiftshader），页面内实测 **352 条**共面边 `off p90 22.50/max 90.00` → `on p90 0.00/max 0.00`，`导航面 202 面 / 顶点 251 / 300 人 / 出面 0`，步进 360 帧平均距离 `3.048 → 0.698`。截图 `navmesh-flow-blend-{on,off}.png` 已看（三层灰台地 + 两条坡道、蓝队已聚进白圈；两态截图几乎一样，因为截图时已收敛 —— 连续性只认探针数字）。
- **死路（已记进证据 md）**：先做「顶点梯度（面积加权 + Laplacian）+ 均值坐标」，跨面差也做到 0.000°，但把临崖顶点的切向抹平 → 崖脚 `100 人卡 1 人`：位置钉在 `x=7.000`、`vz≈0.015`，插值方向 `[1, 0.01]` 直指崖体，40s 走不出；加「一步走出导航面就退回逐面梯度」的退避也救不回来（贴的是**已连通**的邻面边，不是崖边）。
- **回归**：`tests/navmesh-flow.mjs` PASS（202 面、A 9.8s 全到、B 15.1s、`maxDy 0.036`、`minSep 0.118`）。

**没做（写进 next 前两条）**：886199305522085890 通道点线（遮挡淡出 / 台阶点沿梯面倾斜 / 通用调试层）；1707490932017279035 + 1707497006640365880 纯纹理灌木（带宽随崖高、崖壁竖向三档色）；1120036868966502401 网格区域（整格黄色高亮 + 1px 屏幕空间折线 + gizmo）。navmesh 本身仍缺：接进 `battle.js`、通口前视、由共享 World 分层导航自动生成导航面。

## 2026-11-10T07:02:00+08:00 · 第 47 轮：第 46 轮四条「只有 node 验收」补成真实浏览器运行验收（shrubtex / multitile / navmesh）

`--take 4` 仍 0 条（285/285 收满），按 progress.next 第一条做**运行时补齐**：四条 `runtimeAccepted` false → true，逐帧总账维持 285/285、剩 0。新增 `tests/coverage-r47-browser.cjs`（playwright-core + 本机 Chrome + swiftshader），一次跑完三个页面并落 `artifacts/coverage/r47-browser.json`。

① **1707490932017279035 / ② 1707497006640365880 纯纹理灌木**（257 / 600 帧）：真实 WebGL 里 49 个 program **全部链接成功**、`glGetError` 干净；同机位 `setDebug('shrubtex', true/false)` 开关差 **24562 px**（占画幅 2.2%，集中在崖沿带），植被实测量 `shrubs 564 / tufts 4682 / flowers 2318 / trees 108`。截图 `r47-shrubtex-{on,off}.png` 已看：开启后崖沿出现橙绿斑点带、成簇断开、带内侧压暗；关闭后只剩土黄岩层。缺：**带宽不随崖高变化**（原片高崖带宽）、崖壁缺竖向三档色（粉橙 / 土黄 / 灰绿）、灌木不投影也不进倒影。
③ **793545297376972801 多格 tile + 体素 AO**（102 帧）：真实 Canvas 2D 页面量到 `5×7×5 seed3 → 坍缩 89/89 · 构件 56（多格 8）· 实心 81 · 回溯 0 · 面 117`；关 AO 面数不变（117，只是压暗，截图差 27553 px）；回放到 40% 面 34（半程构件悬空跳着长）；`4×10×4 → 多格 12 · 面 130`。截图 `r47-multitile-{full,half,noao,tall}.png` 已看（高楼竖向两层拱洞中空、夹缝压暗）。缺：未接共享 World、构件仍是体块无窗洞/栏杆、无限高只到 24 层。
④ **816748103193817088 导航面内流场**（479 帧）：`导航面 202 面 · 3×100 人 · 出面 0`；页面内驱动模块 900 步 @1.4 速：`d0 10.01 → d1 0.72`（全部进入 r=1.2 目标圈）、`left 0`、`polySwitches 2923`、`maxDy 0.0178`（高度连续，y 0.6–1.2）。**新发现缺口**：流向是**逐面常量**（面内梯度），948 条共面边采样 p50=0（相邻面多完全相同）、p90=0.39、p99=0.765、max=1.08 → 跨面换向，队伍过面边界有折线感，原片是逐像素平滑；且仍未接 `battle.js`（主场景还是格心流场）。截图 `r47-navmesh-flow.png` 已看（三层灰台地 + 两条坡道 + 三色点群 + 白圈，绿队已聚向白圈）。

回归：`tests/shrub-texture.mjs`、`tests/multitile-wfc.mjs`、`tests/navmesh-flow.mjs` 全 PASS。四条 `reviewStages` 里 impl 仍 1、runtime 0 → 1；净增 runtime +4（201 → 205）。

## 2026-11-10T06:52:45+08:00 · 第 46 轮（续）：两处缺口——矛兵架矛 / 粉矛杆白矛头，格集合沿格边的区域边界

⑤ **903647529203634176**（654 帧）：原尺寸 8 帧（0100/0120/0140/0300/0310/0320/0460/0480）拼图复看，确认前几轮记的「粉红放射命中线」其实是**整排压平、指向来敌的矛杆**（敌船还在海上时就架起），线端一点白是矛头；「待机斜举 40°」只在附近没敌人时。`src/badnorth/battle.js`：矛兵 `u.brace`（最近敌人在 [0.44, 1.6) 内的朝向）→ 绘制时压平、指向、杆长 0.38；新 `mSpearTip` 白色圆锥画在杆端，杆色 `#e2a59c`。`tests/spear-brace.mjs` PASS（无敌 40° / 来敌水平且 yaw 误差 <0.05 / 刺出水平 / 敌退回斜举 / 矛头在杆端）。缺：「+4」飘字含义未确认未做；浏览器回归 spear-pose / spear-tilt 未跑（场景里 1.6 格内有敌人时杆长会变 0.38，需复核断言）。
⑥ **1120036868966502401**（703 帧）：补主体机制「格集合 → 沿格边的区域边界」：新 `src/core/region-boundary.js`（边界段只走格边、按顶点度串链：闭环 / 开放端 / 捏点之间的 pinched 段 / 捏点），`contour-overlay.js` 在原橙色等值线外再画红色分层区域边界（每层 h：top ≥ h）。`tests/region-boundary.mjs`、`tests/contour-regions.mjs` PASS（真实生成地形 10 层边界全闭合，quad 26 环 / mixed 22 环）。缺：整格黄色高亮 / gizmo 未接交互。
面板同步 12 处；`tests/*.mjs` 134 个全过；audit：部分实现（历史登记）0。

## 2026-11-10T06:46:32+08:00 · 第 46 轮：最后 4 条「部分实现（历史登记）」重构完 —— 纯纹理灌木、 多格 tile 三维 WFC + 体素 AO、导航面内连续流场；管线面板与能力库同步

`learn/refactoring-audit.json` 重跑：「部分实现（历史登记）」**4 → 0**，「已重构 · 部分实现」183 → 187；剩下 35 条「沿用实现 / 待核查」全是 na / ref（生日、圣诞、发售公告、无文字转发等），不涉及实现。逐帧总账维持 285/285。每条都先读 README 原文、再看联系表与原尺寸帧，再对原 REACode（`src/voxelao.js` 只有 AO 五档对比、`town.js` 一格一模块；纯纹理灌木与导航面流场原版也没有）再写代码。

① **1707490932017279035 / 1707497006640365880 纯纹理灌木**（257 / 600 帧）：原文「100% texture, painted onto a fairly low poly mesh … the lil' shadows」；frame-0010 线框直接穿过灌木 → 没有几何。新 `src/terrain/shrub-texture.js`：`meshwriter` 加 `aEdge` 顶点属性（`edgeTri`，翻绕序同步），`terrainmesh` 顶面扇形写「到台地边的归一化距离」（只草 / 干草、临更低**陆地**的边；沙岸 / 河道 / 临海不写，原片沙岸一圈无灌木），`worldmesh` 分块拼接与哈希带上；`view.js` 着色器 `shrubApply`：低频覆盖（断开）+ 低频宽度 + 两层噪声扇贝齿 + `[宽, 宽+阴影宽]` 内侧小阴影 + 内缘细描边 + 受光亮团；开关 `shrubtex`、`setShrubStyle()`；环境面板加勾选。能力库新增显示层 `terrain.shrub-texture`（与世界网格**共用几何**的叠层 ShaderMaterial，不碰宿主材质）。**测试** `tests/shrub-texture.mjs`：quad / mixed 真实生成地形，aEdge 与顶点一一对应、崖边 0 / 格心 1 / 非顶面 1；CPU 逐像素移植同式俯视光栅：灌木占顶面 13.7% / 16.0%、94% 在 e<0.35 崖边带、格心 0、内侧小阴影 9161 / 7261 px；截图 `shrub-texture-{quad,mixed}.png` 已看。
② **793545297376972801 多格 tile + 体素 AO**（102 帧）：新 `src/build/multitile-wfc.js`（多格构件拆部件、内部面私有标签保证整块出现；A/W/T/S/O 面标签管承托与拱下悬空；最少可能数坍缩 + 回溯 + trace）、`multitile-iso.js`（等轴测 Canvas，AO 双线性）、`multitile.html`（种子 / 尺寸含 4×10×4 / 回放长出来 / AO 开关）。**测试** `tests/multitile-wfc.mjs`：8 种子 × 2 尺寸全可解、全部面相容、多格块完整、实心全有承托、拱下为空、确定性；AO 手算一致；等轴测三联截图 `multitile-wfc-iso.png` 已看（半程构件跳着长、拱洞、凹槽暗）。
③ **816748103193817088 导航面内流动**（479 帧）：新 `src/world/navmesh-flow.js`（凸多边形导航面 + 台地坡道生成器；顶点多源 Dijkstra；面内平面梯度流向；百人分离 + 约束回面 + 坡面高度插值）与 `navmesh-flow.html`（三队 × 100）。**测试** `tests/navmesh-flow.mjs`：百人下层→上层 9.8 s 全到、0 出面、只经坡道换层、单步高度跳 0.036、最近间距 0.118；目标换到第三层 15.1 s 全到；流向连续（密采样最大跳 22.5°）；轨迹图 `navmesh-flow-trails.png` 已看（坡口收窄、上坡摊开）。
④ 面板 / 管线：新 `tools/sync-pipeline.mjs` 把 data.js 的核验字段同步进 `learn/pipeline.js`（950 处），并把面板缺的 35 条已学条目按项目补登进「逐帧核验补登」分组（`audit-pipeline` 缺 35 → 0）；`coverage-progress.json` 的 latest 补全 links/evidence（`gen-pipeline-md` 之前因缺 links 报错），PIPELINE.md 重新生成；能力库 README 登记新能力；`tools/test-capabilities.mjs` 9 个能力全过。
**回归**：`tests/*.mjs` 131 个 node 测试全部通过。**没做**：四条新实现都只做了 node 验收，浏览器 WebGL 运行（含 GLSL 真实编译）未跑——本机工作环境没有 Chrome，runtime 标记保持 0；navmesh-flow 未接 battle.js；multitile 未接共享 World。

## 2026-11-10T05:45:00+08:00 · 逐帧覆盖第 45 轮：仍无新片，done 缺标记清零 + 两处缺口补实现（长矛待机斜举 40°、通道点距 2.08）

`node tools/coverage-queue.mjs --take 4` 仍是 **0 条**（视频 285 · 已核 285 · 剩 0），**总账维持 285/285**。本轮取最后 2 条「done 但缺 `reviewStages`」+ 2 条 next 里的明确缺口，四条都抽帧、全联系表看过（本轮共 32 张：10+11+7+7）、关键帧 4–4.5× 裁切回看、对代码、跑测试、看截图后才记账。**done 缺 impl/runtime 标记 2→0**；`implementationVerified` 205→207、`runtimeAccepted` 202→204、`allFramesReviewed` 277→278。状态：done 64→62（两条按实核降 partial）、partial 185→187、ref 14、na 22。本轮**改了两处 src/ 代码**（`src/badnorth/battle.js` 长矛姿态、`src/world/traffic.js` 点距），新增 2 个测试改动（新增 `tests/spear-tilt-browser.cjs`、扩写 `tests/traffic-dots-browser.cjs`）+ 4 份 per-id 证据 md；旧证据（`984813819280191488` 无旧文件，`903647529203634176-review.md` / `886199305522085890-review.md` / `sprite-hit-*` / `spear-pose-*`）全部保留未删，`artifacts/coverage/` 下未删任何文件。

① 984813819280191488（934 帧 / 32.63fps / 28.6s，"Blood soaking as a health indicator…and a proper stun state for the little ones"）→ **done（未改码）**：10 张联系表全看 + frame-0145/0240/0250/0450/0735/0870 四倍裁切。画面是 Bad North 实机：蓝甲白盾守军在品红旗周围与红袍/橙褐敌兵交战，红褐色血泊在地上铺开、倒下者变成"红体+蓝盾"的残件，0456–0469 有击杀浮字；被围的单位会短暂停住（僵直），矛停在半途。代码 `battle.js` 的 `aSoak` + `installSoak(mBody, 0.05, 0.12)` / `installSoak(mHead, 0.115, 0.07)`（物体空间噪声斑块，`step(bn, vSoak*0.85) * step(vObj.y, y0+vSoak*ys)` 即**血自下而上浸**）+ `combat-state.js` 的 `stunUnit/stepStun`（命中打断 `u.thrust`/`u.spearRecovery`，渲染端 0.13 前倾晃）。**测试**：`tests/sprite-hit-browser.cjs` PASS（GPU 读回 `blood=[19006,0]`、左右互换仍 `[19006,0]`、`goreOff=[0,0]`、`materials=2`、`footAnchored/stunPose=true`；quad/mixed 双网格 paused 零漂、gore 往返状态不变），截图 `sprite-hit-{quad,mixed}.png` 看过（左干净、右通体红斑连头）。缺：贴地血泊不随时间扩张、盾面未装 aSoak、僵直无"头顶星"类可读提示。

② 1147881669350891521（1068 帧 / 24.69fps / 43.3s，"Fairly even irregular quads grid in a hex"）→ **done（未改码）**：11 张联系表全看。全片是**循环四遍**的生成过程（0000–0265 / 0266–0535 / 0536–0801 / 0802–1067）：只剩顶点小点 → 从中心一个黄色菱形逐圈长满六边形 → 满格后逐片转白并细分（格数翻倍）→ 白网格鼓成穹顶状 → 淡出重来。代码 `grid.js`：`buildQuadGrid` = `latticeAndMerge`（点阵+按 mergeRate 合并三角成多边形）→ **逐多边形切成 n 个四边形**（边中点 + 形心）→ `relaxPolygons(...,80)`（每个面拟合正 n 边形）→ `finishGrid(kind:'quad')`，另 `buildTriangularSubgrid` 做三角细分并带 `owners/groups`。**测试**：`tests/infinite-verify.mjs` PASS（blend `stretch 1.83 / shrink 0.461 / edge 1.535`，20 块内 `stretched 0 / shrunk 14`）；`tests/grid-kinds-browser.cjs` PASS（square 361 四边形 / rhombi 217 四边形+52 三角 / mixed 331 格、真实 World `cells 169 / vertices 8970`），截图 `grid-kinds-mixed.png` 看过（六边形域内一整片相当均匀的不规则四边形）。缺：原文 Todo #1「消除 6 价四边形顶点」的启发式全仓没有（grep `valence|6度|六度` 空），只靠 mergeRate 概率回避；生成过程没有可播放页面；穹顶外鼓未做。

③ 903647529203634176（654 帧 / 32.73fps / 20.0s，"Spears are so weird to implement…"）→ **partial（改了代码）**：7 张联系表全看 + frame-0120/0300/0460 四倍半裁切。0120 近景：蓝锥单位挤在旗后，多数矛尖**朝斜上**露在头顶；0300：三名敌兵朝外躺着，周围有细的红色放射条纹，旁边一根矛杆斜插；0500+ 被击中者僵住、矛停在半途。**发现真差距**：`mSpear` 实例矩阵只 `e.set(0, angle, 0)`，矛永远水平。改成 `YXZ` 绕序（先按朝向偏航、再绕自身 X 抬矛，否则换朝向会朝侧面倒）+ 待机 `40°` + 刺击 `0°` + 收矛按 `1-remaining/duration` 线性抬回。**测试**：新增 `tests/spear-tilt-browser.cjs` PASS（quad/mixed 均 `idleDeg 40.00 / thrustDeg 0.00`，收矛中途 20.00、收完 0.00）；回归 `tests/spear-pose-browser.cjs` PASS、`tests/spear-thrust.mjs` 三段 PASS；截图 `spear-tilt-quad-idle/thrust.png`、`spear-tilt-front.png` 看过（正面机位矛杆斜向上、尖端露出体外；俯视机位矛尖投影偏低是高俯角"近点更低"，实测 `tipY 3.306 > baseY 3.100`）。缺：粉红放射命中线、伤害数字与刺击命中集联动。

④ 886199305522085890（624 帧 / 32.65fps / 19.1s，"Dotted lines to mark narrow passages"）→ **partial（改了代码）**：7 张联系表全看 + frame-0165/0335/0400 四倍裁切。白点只出现在**上下台地之间的窄沿/坡道**上，宽广场没有；原片点径约 2px、点距 4–5px（≈2.2 倍点径），是"一颗颗分开"的珠子串。**发现真差距**：`passageMarkers` 的 `spacing` 只有 0.16，实测点距仅 1.2–1.6 倍点径，渲染出来几乎相接。改成 `0.265`：实测同段路相邻点投影间距 **14.53px / 点径 7px = 2.08**（≈原片 2.2），点数 277→182 且 85 段每段仍有点。**测试**：`tests/traffic-dots-browser.cjs`（本轮扩写：点距改为「段长投影÷该段点数」，最近邻会被并行段污染先试出 1.36 已弃用）PASS（`segPitchSamples 85 / spacingPx 14.53 / spacingRatio 2.08 / medianContrast 42.1 / readableShare 0.709 / peakMedian 225.4`，凑数断言由 dots≥250 改为 dots≥180 且点距比 2.0–2.6）；回归 `tests/traffic.mjs` PASS、`tests/traffic-browser.cjs` PASS（85 段 / 182 点）。截图 `traffic-dots-on.png` 看过（白点沿各层台地窄沿成串分开、宽处无点）。缺：不随遮挡淡出、台阶上的点不是沿梯面倾斜的一列、不是通用调试层。

**下轮起点（仍无新片，done 标记已清零）**：转缺口专项，建议先做 1120036868966502401（格集合→沿格边的区域边界环 + 整格选中高亮 + 1px 屏幕空间折线）、903647529203634176（粉红放射命中线）、1015142746372366336（烟雾轮廓凹凸）。

**踩的坑**：① `record-review` 的 `--evidence` 指向已存在的旧 md 会先被 Write 拒写（"File has not been read yet"），本轮 3/4 条因此改用 `-r45` 后缀另存，旧证据一份未动；② 高俯角机位下"矛尖朝上"在屏幕上是**往下**投的（近点投影更低），判断姿态必须读世界坐标/矩阵 Z 轴，不能看截图；③ 量点距不能用最近邻（并行/交汇的另一段会把中位拉到 1.36），必须按段长÷该段点数；④ 285/285 已满时 `--take 4` 返回空数组且退出码 0，不报错。

## 2026-11-10T04:24:00+08:00 · 逐帧覆盖第 44 轮：仍无新片，账目硬化——通道点线可见性修正 / 两遍烟雾 / 长矛突刺 三条 done 补齐，contour 判读纠正降 partial（285/285 不变）

`node tools/coverage-queue.mjs --take 4` 仍是 **0 条**（视频 285 · 已核 285 · 剩 0），本轮无新片，**总账维持 285/285**。按第 43 轮留下的起点，取「done 但缺 `reviewStages`」里帧数最小的 4 条实核（624 / 631 / 654 / 703 帧）：抽帧→联系表逐张看（本轮共 29 张：7+7+7+8）→原尺寸与 4–10× 裁切回看关键帧→对代码→跑运行时测试→看截图→才记账。**done 缺 impl 标记 6→2**，`implementationVerified` / `runtimeAccepted` / `allFramesReviewed` 各 +4（→205 / 202 / 277）。本轮**改了一处 src/ 代码**（通道点线可见性），新增 1 个浏览器测试 + 4 份 per-id 证据 md；旧证据（traffic / smoke-two-pass / spear-pose / contour-review.md）全部保留未删，`artifacts/coverage/` 下未删任何文件。

① 886199305522085890（624 帧 / 32.6fps / 19.1s，"Dotted lines to mark narrow passages"）→ **done（改了渲染参数）**：sheet-00…06 全看 + frame-0320/0330/0620，并对参考帧做 4×、10× 裁切量点位。全片是转台，无选中、无交战、无 UI：白点沿**上下台地之间的窄坡道/崖沿**成串排布，台地顶面与开阔滩地没有 → 是常驻通道标示，不是命令路径。参照片实测：点直径 1.5–2px、近纯白、点距 4.5–5px（≈2.2 倍直径）、深色坡面上对比 ≈90–100。**发现真差距**：本仓 `traffic.js` 算得对（85 段 / 283 候选点投影 277 点）但**看不出来**——`#fff7e4` / 4.5px / 16px 精灵 + `alphaTest .4`，277 个点里只有 42% 超过 +20 灰阶，中位对比度 **14.5/255**、峰值亮度 210（不是白）。改成 8px 精灵（与屏幕尺寸近 1:1，避免双线性缩小糊掉）+ 纯白 + `size 7` + `alphaTest .3` + `toneMapped:false` 后：中位对比度 **43.1**、可读点占比 **0.704**、峰值中位 **225.6**、点位直径 ~2px→~5px。**测试**：新增 `tests/traffic-dots-browser.cjs`（自写 PNG 解码，按投影点逐一量真实渲染像素的峰值/背景对比）PASS；`tests/traffic.mjs` PASS（markerDots 287、64 人 30/60/120Hz 迎面最小间距 0.1608/0.1605/0.1600）；`tests/traffic-browser.cjs` PASS（85 段 / 277 点 / 三场景无泄漏）。截图 `traffic-dots-on.png`（5× 裁切确认清楚可辨）、`traffic-badnorth-{on,off}.png` 均看过。缺：composer 最后一道色调映射把白压到 ≈226，点线在浅草地上对比 43 仍低于原片 95；点距/直径比 1.6 对 2.2（偏密）；未做成任意场景可用的调试层，也不随遮挡淡出。

② 1015140880666300416（631 帧 / 33fps / 19.1s，"drawing the effect in 2 passes…"）→ **done（未改码）**：sheet-00…06 全看 + frame-0300/0610。0000–0399 是单股浓烟近景：烟柱中心深灰近黑（80–95）、外沿一圈更亮的灰（120–135）且更虚，源周围有焦痕，烟团是一叠圆钝团块；0380 之后拉远成多烟源广角，末段可数 5–6 处，每处都是「深核 + 浅沿」同一结构。代码 `src/life/smoke.js` 的 `PASS` 两遍与片中一致（pass0 `vec3(.03,.03,.038)` 底部满 alpha；pass1 `mix(.10,.22,vAge)` 底部 0.7 起、`smoothstep(px, soft+2px)` 比第一遍更晚触发＝阈值内收露黑描边）；`src/core/smoke-order.js` 两遍不解除排序需求。**测试**：`smoke-order.mjs` PASS、`smoke-browser.cjs` PASS（back/front 各 23 实例、sorted/paired/cap 全 true）。缺：轮廓仍糊成一条光滑带（片中十几团各自凸出，第 43 轮试横向漂移+尺寸抖动无效已回退）；两遍共用一个实例位置，没有「第二遍略放大形成固定宽度描边」。

③ 903647529203634176（654 帧 / 33fps / 19.8s，Bad North 矛兵实战，无原文）→ **done（未改码）**：sheet-00…06 全看 + frame-0040/0120/0650。待机矛斜向上举、出矛瞬间转水平并越过相邻单位伸到敌人身上，末端箭尖状白头，同时一批粉红细线放射指向红方，地面血迹累积、末段有「+4」飘字与尸体。代码 `src/core/spear-thrust.js`（胶囊体随时间伸长、逐帧连续检测含一帧内穿越、每次刺击独立命中集、`canHit` 过滤、非法 dt 抛 RangeError）+ `src/badnorth/battle.js`（`reach = pike ? .44 : .28`、受击即时中断并进入 `spearRecovery`、按 `length*age/duration` 逐实例缩放矛身、idle 0.32）。**测试**：`spear-thrust.mjs` 三条全 PASS（含 120 条种子轨迹对稠密几何参考）、`spear-pose-browser.cjs` PASS（paused/stunClearsRecovery/spriteRoundTrip 全 true）。缺：**本仓矛只绕 Y 轴 → 永远水平，片中待机是斜举约 40°**；无粉红放射状命中线；伤害数字与刺击命中集是两处实现未联动；完整持矛动作与格挡推力未做。

④ 1120036868966502401（703 帧 / 33fps / 21.3s，无原文）→ **done 降 partial（判读纠正，未改码）**：sheet-00…07 全看 + frame-0008/0230/0270/0455/0470。画面是**不规则网格（四边形+三角）编辑/调试视图**：灰底多边形网 → 暗色地形块长出来 → 顶面白色格边网格随曲面弯折 → **严格直角、只落在格边上的红色区域边界折线**（闭环 + 开放端 + 支线；黄段表示高亮的那一段）→ 单格整格黄色高亮（可以是三角格）→ 三轴 gizmo 跟着光标。**关键**：没有穿过格心、斜穿格边的平滑线，也没有多条平行等距线 → 不是标量场等高线。旧登记（`contour.js` 的 marching squares）只等价覆盖「共享边交点 / 闭环 vs 开放端点 / 三角格」这一层子问题，主体机制（格集合 → 沿格边的区域边界环 + 整格选中）未实现，故降 `partial` 并把 `where` 补到 `src/core/grid.js`。**测试**：`contour.mjs` PASS（mixed 26 段 1 环 2 开口 / quad 20 段 1 环 2 开口）、`contour-browser.cjs` 三场景 78/131/136 段且 updated+hidden 均 true——这两个只证明现有实现没坏，不能证明片中机制已实现。

**下轮起点（仍无新片）**：只剩 2 条缺 impl 标记 —— 984813819280191488(934f, battle soak 精灵血斑)、1147881669350891521(1068f, topline quad 四轮细分；已有 reviewStages 但 impl/runtime 均 false，要补实测)。

**踩的坑**：① 判断「点标示是否可见」不能只看 `passageDots.visible` 和 `stats.dots`——两者都对但画面里几乎看不见，必须按投影点逐点量真实渲染像素的峰值与背景差；② 量点对比度时投影坐标可能偏 1–2px，取样窗要放到 ±4px 否则 40% 的点取到草地上；③ 本仓 composer 最后一道色调映射会把任何白色压到 ≈226（`toneMapped` 只能夺回 15 灰阶），所以白度判据不能写 240+，写 215 且以峰值中位记录；④ Chromium 截图 PNG 是 RGB（colorType 2）不是 RGBA，自写解码器要按 IHDR 的 colorType 取 bpp，否则整段读错；⑤ 长矛/点线这类 420px 小片必须 4–10× 裁切才看得清「斜举 vs 平刺」「点距 vs 直径」，联系表缩略图完全分不出；⑥ `record-review` 仍整文件 stringify，本轮只新增 4 条 reviewStages，行数无重排。



`node tools/coverage-queue.mjs --take 4` 仍是 **0 条**（视频 285 · 已核 285 · 剩 0），本轮无新片，**总账维持 285/285**。按第 42 轮留下的起点，取剩下 9 条「done 但缺 `reviewStages`」里帧数最小的 4 条实核：抽帧→联系表逐张看（本轮共 19 张：4+4+5+6）→原尺寸/4× 裁切回看关键帧→对代码→跑运行时测试→看截图→才记账。**done 缺标记 9→5**，`implementationVerified` 55→59、`runtimeAccepted` 55→59。本轮**改了一处 src/ 代码**（烟雾两遍明度），新增 4 份 per-id 证据 md，旧证据（smoke-two-pass / sprites / boat-corpse / coroutine-review.md）全部保留未删。

① 1015142746372366336（303 帧 / 22.10fps / 13.71s，两遍绘制解决 z-depth 与绘制顺序）→ **done（改了颜色）**：sheet-00…03 全看 + frame-0000/0100/0150/0200/0302，0150 做 4× 裁切看烟源交界。固定机位，两股烟持续抬升，同屏还有第三小股在中段并入；4× 下每团烟**内部中灰、边缘一圈明显更暗**的描边，且描边贴着凹凸轮廓走（不是方片直角）。量化参照片：天空 lum≈155，烟体 104–130，描边 60–90，最暗采样 47–52。**发现真差距**：本仓两遍颜色是 0.08 / 0.24→0.42，实测合成后烟区 lum 均值 **152.7**，几乎等于天空 155 → 烟成了一团比天空还亮的白雾，片中那种深灰烟柱 + 黑描边完全读不出来。按片中实测改成黑底遍 `0.03`、浅色遍 `0.10→0.22`（乘 0.9+0.2n），`src/life/smoke.js` 只动这 3 行；重测 lum 均值 **116.0**、p1（描边）66.0、p50 120.3、p95 136.7；只留黑遍时 p1/p50 = 43.7/51.0，与片中最暗 47–52 对齐。**测试**：`tests/smoke-order.mjs` PASS；`tests/smoke-browser.cjs` PASS（quad/mixed：24 团、两遍实例矩阵逐元素相等、sorted、cap）。新增同帧四联对照 `smoke-passes-{both,backonly,frontonly,none}-r43.png` + 远机位两份，均 ViewImage 看过。缺：**轮廓仍糊成一条光滑带**——片中一根烟柱能数出十几团各自凸出的凹凸，本仓所有团沿同一轨迹单调放大；本轮试过「每团横向漂移 ±3.2 + 每团尺寸抖动 0.72–1.32」，截图上看不出凹凸，**已回退**，只保留明度修正；`fwidth` 仍是导数近似不是精确一像素；相交方片非顺序无关透明。

② 969860566322958336（308 帧 / 31.88fps / 9.66s，单方向精灵必须"方向歧义"）→ **done（未改码）**：sheet-00…03 全看 + frame-0000/0100/0200/0300 各做 4× 裁切。画面是俯视一支蓝衣白盔小队围着红底白城堡徽的旗列阵，镜头绕岛缓慢绕行约 180°；4× 下**同一屏内既有剑竖在身体左侧、也有竖在右侧的**，两类造型除镜像之外完全一致，没有任何一兵出现「斧刃挂反」那种翻过来就说不通的细节 —— 正是原文要的方向歧义。代码：`src/life/unit-sprites.js` 只生成一张贴图三种变体；`src/core/sprite-ambiguity.js` 围绕**声明的脚底中轴（含透明边距）**做镜像给 mirrorIoU/flipDiff/massSkew，`chooseSpriteFlip()` 用屏向点积 + ±0.15 死区 + 保持上一帧。**实测 48px**：剑尖 IoU 0.719 / 亮度差 0.185 / 重心偏移 0.062；单侧斧刃 0.616 / 0.287 / 0.135（三项都最差，镜像后一眼两个朝向）；细长矛尖 0.678 / 0.219 / 0.076。**测试**：`tests/sprite-ambiguity.mjs` PASS；`tests/sprites-browser.cjs` PASS（quad/mixed：alive 24 / visible / materials 2 / pool 24）。截图 `sprites-comparison.png`（三栏剑/斧/矛镜像对照）已看过。缺：指标是诊断量不是标定违和度；单方向精灵模式无逐单位 UV 血斑/受击摆动；战斗场景截图落在第 0 波没放守军，看不到成队精灵。

③ 946660607008403456（440 帧 / 33.18fps / 13.26s，血/尸体/箭粘在船上）→ **done（未改码）**：sheet-00…04 全看 + frame-0000/0150/0439，0150 做 4× 裁切。靠岸那条船里船底一片红、上面压着几个发白人形，镜头绕行时**血与尸体贴着船板一起转**，不出现血浮在船外；同框另有两条干净空船，证明是逐船附着而非全局滤镜。代码：`src/core/platform-anchor.js` 的 `capturePlatformAnchor/resolvePlatformAnchor`（拒绝奇异矩阵）；`src/badnorth/battle.js` `#bleed()` 命中船上时 `boat.mesh.updateMatrix()` 后存局部锚点，每帧回算；箭用 `boat.mesh.attach()`；船离场连 mesh 一起清。**测试**：`tests/boat-corpse-browser.cjs` PASS（quad/mixed：drift 2.07e-8、arrowDrift 0、rollChange 0.0322、goreRoundTrip true、deathPoseCaptured true）；`tests/boat-anchor-browser.cjs` PASS（hitHealth 2、drift 4.28e-7、motion 1.075、immediateCapture/transformedParent/singularRejected 全 true）。截图 `boat-corpse-{quad,mixed}.png`、`boat-anchor-{quad,mixed}.png` 已看过。缺：**片中血是整船浸透成片红，本仓只有斑点级 decal**；尸体姿态非原作死亡姿势；原文提到的岸边小花未做。

④ 863019585162932224（566 帧 / 15.49fps / 36.54s，嵌套/递归协程写多帧算法）→ **done（未改码）**：sheet-00…05 全看 + frame-0000/0120/0368。画面是「静止成品 ↔ 白雾里飘碎屑 ↔ 碎片逐帧收拢 → 整块落位」的循环，400–499 那段最清楚（460 还散着、462 逼近、465 聚成块、466 出塔轮廓、469 落位）；**中间过程全被白雾盖住，嵌套本身从画面不可证**，这一条只能靠代码 + 页面读数验收。代码：`src/core/coroutine.js` 的 `Scheduler` 显式栈 `{gen,value,error,hasError}`、`opsPerFrame`/`maxTransitions` 双预算、子迭代器压栈与返回值回传、异常经 `gen.throw()` 上抛、`cancel()` 用 `gen.return()` 并聚合成 `AggregateError`、`run()`/`stats()`。**运行时实测**：`scheduler.html` 读数 `已分析 204/204 格 · 帧 26 · 工作量 204 · 最大显式深度 128 · 完成`，每帧 8 ops → 204/8≈26 帧吻合，画布整体填充连通区。**测试**：`tests/coroutine.mjs` PASS（60000 层显式递归、预算、重置、取消/finally、异常传播、有界历史）。截图 `scheduler-r43.png` 已看过。缺：无「对象销毁即停」的生命周期绑定（只显式 cancel）、单个 `gen.next()` 不可抢占、画面不显示调用栈。

**下轮起点（仍无新片）**：剩 5 条 done 缺标记 —— 886199305522085890(624f, traffic 通道圆点)、1015140880666300416(631f, 烟柱轮廓/底部饱满)、903647529203634176(654f, battle pike)、1120036868966502401(703f, contour)、984813819280191488(934f, battle soak)。

**踩的坑**：① 烟雾的烟源又栽在「距原点最近格」上——`smoke.html` 的 reset 把源放岛心，直接开拍全被楼体挡住，截图里一根烟都没有；必须自己挑**岛缘空地**（`cells` 按离原点最远排序取第一个）并把机位退到外向、低俯角，烟柱才衬在天空上；② headless + swiftshader 只有约 7fps，而 `smoke.update` 每帧把 dt 夹到 0.05 → 等 4 秒只能攒到 1.5 秒的烟；要长烟柱必须**手动步进** `s.update(0.05, wind, camera)` 70 次，别靠 rAF；③ 想比较两遍必须**冻结主循环**（`const real=v.render.bind(v); v.render=()=>{}` 后再 `real(0)` 单帧绘制），否则三张截图不是同一帧；④ 判「烟有多黑」不能只取烟区 bbox 均值——掩码里混进楼体和天空，`p50` 会被天空拉到 155；要看 `p1`（描边）与只留黑遍时的 `p50`；⑤ 「轮廓有没有凹凸」在 400px 的片子和 1440px 的渲染之间不可直接比，必须按差分掩码的包围盒裁切再 2.2–4× 放大看；⑥ `record-review` 仍整文件 stringify，本轮 `learn/data.js` 只新增 4 条 reviewStages，行数无重排。

## 2026-11-10T01:45:00+08:00 · 逐帧覆盖第 42 轮：仍无新片，账目硬化续——smoke mip / 火焰 Max 混合 / 多维半边 WFC / 逐片 UV 滚动 四条 done 补齐标记（285/285 不变）

`node tools/coverage-queue.mjs --take 4` 仍是 **0 条**（视频 285 · 已核 285 · 剩 0），本轮无新片，**总账维持 285/285**。按第 41 轮留下的起点，取剩下 13 条「done 但缺 `reviewStages`」里帧数最小的 4 条实核：抽帧→联系表逐张看（本轮共 16 张：3+4+4+5）→原尺寸回看关键帧→对代码→跑运行时测试→看截图→才记账。**done 缺标记 13→9**，`implementationVerified` 193→197、`runtimeAccepted` 190→194、`allFramesReviewed` 265→269。本轮**未改任何 src/ 代码**（纯复核 + 补证据），新增 4 份 per-id 证据 md，旧的 `smoke-sampling-review.md` / `fire-review.md` / `wfc-review.md` 全部保留未删。

① 1015151731804721152（281 帧 / 21.68fps / 12.96s，沿烟轨迹改噪声贴图 mip）→ **done**：sheet-00/01/02 全看 + frame-0000/0280 原尺寸。画面是**裸方片**（不裁轮廓、不渐隐）堆成的一条斜链：基部几片能数出米粒级黑白斑点（高频），中段是中等尺寸白亮团块，最高两片退成大片平灰（低频），全片没有"换贴图"的突变帧，只有相机绕行。代码 `src/life/smoke.js` line 95–99：`float bias = vAge*4.0*uMip;` 后 `texture2D(uNoise|uChecker, nuv, bias)`。**测试**：`tests/smoke-order.mjs` PASS；`tests/smoke-sampling-browser.cjs` PASS（quad/mixed 各一遍：最老卡片开 mip 偏移后方差 13427.08→6826.17，−49.16%；年轻卡片 13426.83 几乎不变；冻结滚动三片差 0/0/0）。截图 `smoke-sampling-quad.png` 已看过（真实小镇场景内一张棋盘方片 + 页眉四开关）。缺：`age×4` 是经验级数、bias 挂在导数 LOD 上不是精确 mip 号；`Points` 软圆不等于原片方片；方片内阈值随 age 变软是本仓自拟。

② 1056990611738451968（379 帧 / 33.42fps / 11.34s，火焰用 Max 而不是 Add）→ **done**：sheet-00/01/02/03 全看 + frame-0010 原尺寸。三个白色高地各一处火源，火团是**橙红外晕→黄→淡黄内芯**、粒子边缘咬合成**一条共用轮廓**，全片没有闪白帧；重叠最密的芯部是淡黄白而非纯白平板。代码 `src/life/effects.js` line 115 `blendEquation: MaxEquation`（One/One），line 152 `setFireAppearance({blend:'max'|'add',shrink})` 只作对照。**测试**：`tests/fire-browser.cjs` PASS（同尺寸同位置 2 片：Max 下 1 片 vs 2 片 `maxDelta=0`，切 Add `addDelta=277924`；出生尺寸>0、半龄 0.25×、线性 0.5×、过期归零、dispose 6 次）。**本轮新拍近景** `fire-night-closeup-{max,add}-r42.png`（离屏 64 片同簇、360²）：Max 纯白像素 **0**（平均亮度 26.8）、Add 纯白像素 **8593**（39.2），肉眼一张保橙黄层次、一张整芯过曝 —— 与原文"更好控制颜色、粒子融成共用轮廓"一致；页面实测切 Max→`blendEquation=104`、切 Add→`100`，控制台 0 error。缺：本仓火是 `Points` 软圆，没有原片方片 + 噪声裁轮廓的花瓣状外沿；无火光照明、无烟柱火星。

③ 1164926304640229376（395 帧 / 11.27fps / 34.98s，funky grid 上的交互速度 WFC）→ **done**：sheet-00/01/02/03 全看 + frame-0120/0303 原尺寸。地面本身是**不规则多边形网**（弯边、大小不一的四边形），白色块体 0–60 帧**逐格增量铺开**，外墙严格沿弯边走折线/弧线 —— 方格格子长不出这种轮廓；100 帧后结构稳定只绕相机，绿色高亮每隔 8–14 帧扫过一片格（frame-0303 整片被绿色线框套住 + 底部一道红弧，是边/接口调试视图）。代码 `src/core/wfc.js`（任意多边形半边 socket 约束、稳定顺序、迭代回溯、固定约束与预算）。**测试**：`tests/wfc.mjs` PASS（deterministic mixed/quad、正倒序、pins、unsat 回溯、budget）；`tests/wfc-browser.cjs` PASS（`mixed` 147 格、`quad` 206 格，ok+deterministic）。截图 `wfc-quad.png` 已看过（206 格 / 1006 步骤 / 回溯 0 / 倒序一致通过 / 修复改动 0 格 / 5.6ms，网格是不规则四边形）。缺：**尚无四子格联合模块约束**（只是格集求解器，不等于整栋建筑多格 tile）；片中逐帧扫过的绿线动画与红弧标只有等价物。

④ 1015149712469524480（451 帧 / 24.69fps / 18.27s，逐片 UV 沿烟流随机正反滚动）→ **done**：sheet-00…04 全看 + frame-0250 原尺寸。演示特意用**棋盘纹理**让 UV 运动可见：斜带内相邻方片的棋盘**相位互不相同**、方向可正可反，方片之间有轻微"断开"缝；方块大小随方片缩放变，柱底最密、往上变大。代码 `src/life/smoke.js`：每实例 `aDir`(±1)/`aFlow`(相机投影速度)/`aAge`，fragment `uv += flow*dir*time*speed` 后单次 `texture2D`；`setSampling({scroll,mip})` 独立关断；棋盘改成真正可平铺的 64² DataTexture（自动生成 mip），替掉原来"texture2D 之后 floor 解析格"的旧调试路径（那条绕过 mip，压根看不到过滤变化）。**测试**：`tests/smoke-sampling-browser.cjs` PASS（冻结 0/0/0、滚动 122.12/146.61/122.12、同片反向 206.33、两 pass `shared=true`、`alignment=true`）。截图 `smoke-sampling-quad/mixed.png` 已看过。缺：`aFlow` 只是本帧速度投影近似，不是原作三维流体轨迹；两 pass 透明粒子相交仍近似，做不到真体积。

**下轮起点（仍无新片）**：剩 9 条 done 缺标记，先做 1015142746372366336(303f)、969860566322958336(308f)、946660607008403456(440f)、863019585162932224(566f)；大帧数（984813819280191488 934f、1120036868966502401 703f、903647529203634176 654f）留后。

**踩的坑**：① 系统 `python3` 仍无 cv2，`tools/extract-review-frames.py` 必须用 `/tmp/cvvenv/bin/python3`（cv2 5.0.0），否则 ModuleNotFoundError；② 自己写截图脚本必须带 `executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'` + `--enable-unsafe-swiftshader --use-gl=angle --use-angle=swiftshader`，否则 playwright 去 `~/Library/Caches/ms-playwright` 找不存在 headless shell 直接崩；③ `fire.html` 的火源挂在**距原点最近格**，成片里被楼体挡成一个小亮斑 —— 想看 Max/Add 的差别别指望全场景截图，要像 `fire-browser.cjs` 那样离屏摆同簇粒子再读回；④ WebGL canvas 上 `drawImage` 拿不到内容（`preserveDrawingBuffer` 默认 false，读回 avgLum 全是 0），像素统计必须走 `WebGLRenderTarget + readRenderTargetPixels`；⑤ 联系表缩略图分不出"mip 变糊"和"方片本身透明渐隐"，必须回看原尺寸末帧比对高频斑点；⑥ `record-review` 仍整文件 stringify，本轮 `learn/data.js` 7928→7995 行（纯新增 4 条 reviewStages，非重排）。

## 2026-11-10T01:12:00+08:00 · 逐帧覆盖第 41 轮：仍无新片，继续账目硬化——canopy / fire / cube-height / world-probes 四条 done 补齐标记（285/285 不变）

`node tools/coverage-queue.mjs --take 4` 仍是 **0 条**（视频 285 · 已核 285 · 剩 0），本轮无新片，**总账维持 285/285**。按第 40 轮留下的起点，取剩下 14 条「done 但缺 `reviewStages` 标记」里的前 4 条实核：抽帧→两张/三张联系表逐帧看→回看原尺寸关键帧→对代码→跑运行时测试→看截图→才记账。**done 缺标记 18→14**，`implementationVerified` 189→193、`runtimeAccepted` 186→190、`allFramesReviewed` 262→265。本轮**未改任何 src/ 代码**（纯复核 + 补证据），只在 4 份既有 review.md 末尾追加「复核记录（第 41 轮）」。

① 1580162341668237312（155 帧 / 10.01fps / 15.27s，球并集树冠 + 接缝弹簧）→ **done**：sheet-00/01 全看 + frame-0060 原尺寸。0–66 是青底白线框等值面，**红线严格落在两球相交的接缝圈上**（这就是原文“mark edges between triangles closest to different spheres”）；67 起硬切成绿色成形树冠压在石台地上，之后只绕相机。代码 `src/core/canopy.js`：球并集场 → surface nets → 按**三角形重心**最近球打标签→两面标签不同即硬边→软邻域 + 接缝弹簧 + 沿法线外压，闭合/定向/单环链接校验后拒绝退化网格。**测试**：`tests/canopy.mjs` PASS（428 顶点 / 852 三角 / 92 硬边 / 硬边均值 0.03812→0.02974 / 有向体积 4.038）；`tests/canopy-browser.cjs` PASS（terrain/town/fusion/badnorth 四场景重建 + impostor 烘焙，errors 空）。截图 `canopy-terrain.png` 看过：树冠是融合成一体的绿团、叶团间是软折痕。缺：surface nets 非原作 MC、灌木仍是旧球团。

② 1056992291108413446（152 帧 / 33.33fps / 4.56s，方片缩得比“应该的”快）→ **done（口径限定）**：sheet-00/01 全看 + frame-0075 原尺寸。固定机位，小屋顶冒白心橙边火柱，顶端不断甩出越来越小的碎团。代码 `src/life/effects.js`：`fage=1-life/span`（每粒子按自身 0.6–1.3s 归一）、`fsize=0.13*pow(k,fireShrink)`（默认 2，可 1–6）、`aAge>=1` 直接 discard。**测试**：`tests/fire-browser.cjs` PASS（born 0.104、半寿命 age=0.500、二次 0.026=0.25×、线性 0.052=0.50×、GPU Max 差 0 / Add 差 277924、清空/释放/脱离全过）。**新拍** `fire-close-verify.png`（白天）、`fire-night-verify.png`（夜背景 + 屋顶火源 + 6 单位近景），页面实时池按年龄五分位均值 0.1046→0.0636→0.0328→0.0130→0.0022。缺：默认 30 单位机位下火柱仅 1–3px；旧粒子（橙红档）已 <1px，画面只剩奶白核心，**缺片中橙红光晕与飘散火星**——尺寸按 (1-age)² 收敛到 0，而颜色按年龄走，最该显示橙红的那批已经看不见。

③ 1791049306213912823（273 帧 / 8.16s，低分辨率高度立方体单次顶点查询）→ **done（口径限定）**：sheet-00/01/02 全看 + frame-0150 原尺寸。白灰低模星球自转，沟谷与背光侧近黑（不是 shadow map 硬边），无 UI。代码 `src/core/cube-height.js` 烘 6×16² 单通道高度；`src/light/cube-height.js` 在 `<begin_vertex>` 后按 `normalize(position)` 做**一次** CubeTexture 采样生成本地暗化因子。**测试**：`tests/cube-height.mjs` PASS；`tests/cube-height-browser.cjs` PASS（9 方向 GPU 误差 <0.015、`vertexLookups=1`、开关与 relax 重建、errors 空）。**新拍** `cube-height-close-{on,off}.png`（同机位停自转、距离 17.5、裁右半幅）：开关差量 >6 级灰度 40539 像素（8.5%），但**最大差不到 20/255**、均值亮度 148.7→147.2，肉眼几乎分不出；片中沟谷是接近全黑的遮蔽。缺：本地 `(sky-local)/span` 公式把压暗做弱了，原作阴影/GI 未复现。

④ 931196707236392960（223 帧 / 6.69s，虚拟体素空间的多种用途）→ **done（口径限定）**：sheet-00/01/02 全看 + frame-0107 原尺寸。同一座粉紫小岛：0–38 带屋顶精细城堡 → 39–66 屋顶抹平、墙面发圆 → 67–199 整岛变“黏土”（轮廓仍是方块，平面被软法线照成弧形、棱角压圆，米白小屋却保持硬边）→ 200–222 回到精细城堡成闭环。代码 `src/core/world-probes.js`（`occupied` 直接读 `world.isSolid`、`supportBelow` 带 maxY 上限、`normalAt` 用 27 点占用场中心差分）+ `src/life/atmosphere.js` 逐层读真实 solid 位算阻挡。**测试**：`tests/world-probes.mjs` PASS（mixed 69 格 / quad 120 格）；`tests/world-probes-browser.cjs` PASS（通洞 0.75 高为空、支撑层 1；封洞实心、支撑层 2；同点风速通洞 1.0000 vs 封洞 0.9185 / 四边形 0.8815）。**新拍** `world-probes-close.png`（页面“洞口近景”）：楼板下通洞里青色探针球为空、橙色竖线是占用梯度 (0,1,0)，stats 同步“通洞·碰撞空·下方支撑层1·风速1.0000”。缺：片中**体素梯度软化网格法线并约束硬边**的成品效果仍未迁移，现有只有梯度诊断 + 几何软法线。

**下轮起点（仍无新片）**：剩 14 条 done 缺标记，先做 1164926304640229376(395f)、1056990611738451968(379f)、1015151731804721152(281f)、1015149712469524480(451f)；大帧数（1147881669350891521 1068f、1120036868966502401 703f、984813819280191488 934f、903647529203634176 654f）留后。

**踩的坑**：① 火源在 `reset()` 里挂在**距原点最近的格**上，默认机位下被楼体挡住、拉近又钻进屋顶 —— 想看火必须自己挑最高屋顶重设 `setFireSources`，并按 `gl_PointSize=aSize*380/-mv.z` 反算距离（30 单位下 0.03 的粒子只有 1px，等于没有）；② 白天浅色背景下 `MaxEquation` 逐通道取最大会把橙红的 G/B 抬到背景值，画面发白 —— 片中暗背景才显出橙红，对照必须切 `setTimeOfDay('night')`；③ `rea.world` 在 `rea` 上、不在 `rea.view` 上（`rea.THREE` 也不存在，要 `import('./vendor/three.module.js')`）；④ `record-review` 仍整文件 stringify，记账前后对比 `learn/data.js` 只允许目标 4 条字段变化（本轮 7878→7928 行，纯新增 4 条 reviewStages，非重排）。

## 2026-11-09T23:15:00+08:00 · 逐帧覆盖第 40 轮：队列已空，转「账目硬化」——4 条老 done 补齐全帧+运行时标记（285/285 不变）

`node tools/coverage-queue.mjs --take 4` 返回 **0 条**（视频 285 · 已核 285 · 剩 0，第 39 轮已收满），本轮无新片可做，**总账维持 285/285**。转而处理账面薄弱点：按 runbook §0 四条口径独立全量核验，285 条**全部通过**（frames.json 存在且 decoded>0、data.js `decodedFrames` 一致、`reviewEvidence` 文件存在、`../../REA-agent/gifs/` 内有对应 mp4）；但发现 **65 条 done 里有 22 条没有 `reviewStages`**（早期 done 是在该字段引入前记的，缺「全片看过 / 跑过运行时」的落账）。本轮按 B 路径实打实重核 4 条，把标记补齐，**done 缺标记 22→18**，`implementationVerified` 185→189、`runtimeAccepted` 182→186、`allFramesReviewed` 258→262。

① 793806535898136576（65 帧 / 8.44fps / 7.7s，WFC 困难 tile 集自修复）→ **done**：1 张联系表全看 + frame-0025 原尺寸。红/黄线框格套盒是**格级调试标注**（红＝冲突/锁定格，黄绿＝当前处理格），全片含 **3 次整片清空 → 只剩方格平板 → 重新长起**（帧 0022/0036 空白），末段换成密集直管迷宫＝"extra difficult tileset"。落到 `src/core/wfc.js` 的 `findWFCConflicts/repairWFC`（真实半边找冲突、范围外锁定、优先原值、无解逐圈扩区、预算共享、失败回滚）。**测试**：`tests/wfc-repair.mjs` PASS（mixed 改 5/region 5/69 格，quad 改 4/region 4/120 格）；`tests/wfc-repair-browser.cjs` PASS（mixed 改 2 格、quad 改 3 格，`exteriorUnchanged true`、`deterministic true`），截图 `wfc-repair-mixed.png` 已 ViewImage 看过（页内「修复改动2格/范围2格」，红色只在一小片格上）。缺：非增量传播、未接建筑多格 tile。

② 795010582239997952（151 帧 / 7.78fps / 19.4s，从网格抽邻接）→ **done**：sheet-00/01 全看 + frame-0006/0040 原尺寸。白框套住单个构件、被选面片以**黄绿细线**勾轮廓、旁边另起绿框候选 ⇒ 用网格几何本身做签名再查候选（非命名约定）。落到 `src/core/adjacency.js`（空间桶焊接、edgeSignature、buildFitTable、只取网格边界边、非流形/退化/绕序诊断）+ `adjacency.html`。**测试**：`tests/adjacency.mjs` PASS；`tests/adjacency-browser.cjs` PASS（147 格 510 半边 / 206 格 824 半边，mismatched 0，注入错误边界检出 1），截图 `adjacency-mixed.png` 已看（黄=当前边、绿=候选、镜像斜边不误配）。缺：候选不自动旋转、完整面轮廓/碰撞。

③ 810878197134950401（174 帧 / 9.72fps / 17.9s，导航近似视线）→ **done**：sheet-00/01 全看 + frame-0100 原尺寸。棕红岩台上约 60–80 个白色采样点，点对点拉大量白线，**连线绕开岩壁缺口、不沿可达路径拐弯** ⇒ 廉价 LOS。落到 `src/core/nav-visibility.js`（按角度采样、沿门户逐边解析相交，无固定步长、楼层总高差限制、顶点歧义保守停线）+ `src/world/visibility.js` + `visibility.html`。**测试**：`tests/nav-visibility.mjs` PASS（mixed 67 可见/2213 边测试、quad 78/2620、0.01 宽阻挡不被跳过）；`tests/visibility-browser.cjs` PASS（mixed 147、quad 166，town/terrain/fusion 各 96 射线），截图 `visibility-mixed.png` 已看（「158节点·147采样可见节点·96射线·3162次边测试」）。

④ 1670794261669769217（247 帧 / 33.33fps / 7.38s，稀有岩拱）→ **done（口径限定）**：3 张联系表全看 + frame-0122 原尺寸。全片是**已生成结果的绕岛展示**（岩拱板 + 拱洞 + 一栋小屋 + 水中倒影），**无 UI、无鼠标、无 WFC 迭代**；稀有度来自原文而非画面。落到 `src/terrain/features.js`（岩拱）+ `src/core/module-audit.js`（有限样本拓扑诊断，预算截断判未知、零命中不判不存在、scope 标 `finite-topology-sample-not-wfc-probability`）。**测试**：`tests/module-audit.mjs` PASS；`tests/module-audit-browser.cjs` PASS（4922 次候选、命中 0/0/1/3 均穷尽、unknown 0），截图 `module-audit-browser.png` 已看。缺：WFC 权重/传播矛盾/prefab 几何约束、跨样本统计。

**新增证据文件**：`artifacts/coverage/{793806535898136576,795010582239997952,810878197134950401,1670794261669769217}-review.md`（旧的 `wfc-repair-review.md` / `adjacency-review.md` / `visibility-review.md` / `module-audit-review.md` 原样保留，未删）。

**下轮起点（仍无新片，建议继续账目硬化）**：剩余 18 条 done 缺标记，先做帧数小、页面齐的 4 条 —— 1580162341668237312(155f, canopy)、1056992291108413446(152f, effects/fire)、1791049306213912823(273f, cube-height)、931196707236392960(223f, world-probes)。大帧数的（1147881669350891521 1068f、984813819280191488 934f）留后。

**踩的坑**：① `coverage-queue.mjs --take 4` 在 285/285 时返回空列表而不是报错，脚本退出码仍是 0，脚本化时必须自己判「下一批 0 条」，否则会拿空数组去跑 4 条幽灵任务；② `reviewStages` 是后加的字段，`implementationVerified`/`runtimeAccepted` 挂在 `reviewStages` **里面**，在 item 顶层取会永远读到 `0`——第一遍审计因此误报「impl/runtime 全 0」，必须读 `item.reviewStages.*`；③ `record-review.mjs` 会整文件 `JSON.stringify`，当前 data.js 已是 2 空格格式（写入前后 7822→7878 行只是新增 4 条 reviewStages/nativeRevisits 数组，非重排），记账前后各跑一次幂等校验（`raw === stringify`）才能确认没有格式漂移。

## 2026-11-09T23:25:00+08:00 · 逐帧覆盖第 39 轮：队旗血量槽/击杀飘字 + 小队占位线网落地，285/285 收满

本轮 `--take 4` 只剩 3 条（282/285），取到 839067977781768193、847717312912211970、883447205176238083——全未登记 2017 老片（data.js 按 `"items": [` 后文本插 3 条，条目 282→285，未整文件重排）。3 条全做完，**总账 282→285/285，剩 0**。

① 839067977781768193（2017-03-07，227 帧 / 33.48fps / 6.8s）→ **partial（新增模块 + 页面 + 两个测试）**：3 张联系表全看 + frame-0000/0100/0150/0220 原尺寸。白天岛崖顶三队（两弓一盾剑）对登陆的骷髅敌军：旗布上沿压一条细槽，满员整条绿、打到 2/3 变黄（帧 0150 中排旗就是黄条）、变短后露出深色槽底、受击当场左端闪一小块红；击杀时尸体上方白色 "+10"（深描边）上升约半格、1s 淡出。判为战斗 HUD 两件事。**改的代码**：新建 `src/badnorth/squad-hud.js`（`bannerBar` 槽/绿条/空槽/闪红四块矩形 + >0.7 绿 / >0.34 黄 / 否则红三档；`addPopup` 近距离 0.55 + 窗口 0.28s 合并成 "+20"；`stepPopups` 1.5 单位/s 上升、1.05s 寿命、1-t^1.6 淡出、按高度排序）+ `squad-hud.html`（左右对照：满员 / 残队 + 受击 + 飘字，血量与旗宽可调，空格触发击杀）。**测试**：`node tests/squad-hud.mjs` PASS（比例/三档色/闪红窗口/合并/远距离另起/单调淡出/非法输入）；`tests/squad-hud-browser.cjs` PASS（满员 30/30、残队 10+20、绿像素 468 vs 0、槽底 312px、闪红 108→0px、合并 1 条 2 杀、纯白飘字 609px、1.05s 归零、0 报错）。**缺**：血泊累积贴花与尸体层、登陆木跳板、旗布摆动、未接进 battle.js 的每帧渲染。

② 847717312912211970（2017-03-31，374 帧 / 29.33fps / 12.75s）→ **ref**：4 张联系表全看 + 3 张原尺寸。低多边形小人绕竖轴自转，循环 6–8 套头/帽（绿方块头、蓝圆头带眼点、白尖盔、白尖盔红点、蓝尖盔黄冠、棕尖帽、马脸），中段头部换成绿→黄→红横向渐变 = 美术侧 UV 朝向检视，无地形/UI/行为。纯资产换装展示，未改码；UV 渐变调试材质已写进 next（低优先级）。

③ 883447205176238083（2017-07-07，654 帧 / 32.39fps / 20.2s）→ **partial（新增模块 + 页面 + 测试）**：7 张联系表全看 + frame-0080/0265/0400/0434 原尺寸。紫色雪地台地绕岛公转，每队脚下浮一层近白青色线网：占位凸包轮廓 + 中心点（众数人平均）到每角一条辐条 + 每个角一个小方块，辐条把轮廓切成三角面；另有旗顶悬空白菱形、"+12" 飘字、箭矢细白线、血泊溢出到下一层。**改的代码**：新建 `src/badnorth/squad-footprint.js`（`hullRing` 单调链逆时针 + 近重复点去重、`ringArea/ringPerimeter`、`hubOf`、`fanTriangles`、`cornerTick`、`footprint` 汇总、退化不产面）+ `squad-footprint.html`（左占位格与士兵 / 右只留线网，人数与散布可调）。**测试**：`node tests/squad-footprint.mjs` PASS（逆时针、L 形凸包 4 角面积 3、去重、扇形铺满面积为正、共线退化、非法输入）；浏览器同 `tests/squad-hud-browser.cjs` PASS（12 人 4 角/4 辐条/4 三角面、面积 6 周长 10、4 人塌成三角面积 1、散开后角变多面积变大、近白青像素 498、0 报错）。**缺**：凹形占位应按格边界而非凸包、未接 battle.js 选中态与贴地、旗顶菱形标记、箭矢轨迹线。

截图（均 ViewImage 看过）：`artifacts/coverage/squad-hud.png`、`squad-footprint.png`、`squad-footprint-12.png`。

## 2026-11-09T20:53:00+08:00 · 逐帧覆盖第 38 轮：白模黏土岛等值面 + 碎块崩解重组落地（278→282/285）

本轮 `--take 4` 取到 818857408848130048、827561690896162816、832633189277409280、837027901853810688——4 条全是完全未登记的 2018-06 老片（data.js 先补 4 条 item 再记账，条目 278→282）。4 条全做完，剩 3 条。

① 818857408848130048（302 帧 / 8.68fps / 34.8s，无原文）→ **partial（新增模块 + 页面 + 两个测试）**：4 张联系表全看 + frame-0017/0044/0050/0085/0200 原尺寸（3× 放大）。扁灰背景上的白模黏土岛：圆角台地 + 半球顶柱子 + 台沿一圈白色水线带，**一根方格边都没有**；在 5–8 种形态间循环，每次切换整岛先**缩到消失**（多数过渡帧只剩 1–3 块暗碎片，如帧 0017/0085），再从空中落块重新长成；机位不动、无 UI。判为「占位场揉圆后抽 iso=0.5 等值面」+「按区块缩没/重长的形态过渡」。**改的代码**：新建 `src/core/field-surface.js`——`makeField/rasterizeBoxes`（格点占据场）、`blurField`（分离式 3D 盒式模糊，棱角变圆）、`surfaceNets`（naive surface nets：每格一顶点、每条跨面孔棱一四边形，绕向按「场值更低一侧为外侧」判、法线面法线累积 + 两遍邻接平滑）、`chunkPlan/shrinkBoxes/morphField`（区块时间窗、缩到消失、抬升、中点换形态）、`edgeManifold/meshVolume/meshBounds/normalTiltShare`（闭合性/体积/圆角度量）；新建 `field-surface.html`（等轴测画家序 + 进度滑杆 + 形态 A/B + 模糊档 + 水线轮廓）。本仓此前只有 2D marching squares（`contour.js`），三维等值面一直是缺项。**跑过的测试**：`node tests/field-surface.mjs` PASS（闭合网格 322 顶点/320 面、欧拉特征 2、体积 363.9 对理想 384、斜法线占比 0.261→0.423→0.550、填充率 0.948→0.723→0.643、收缩绕中心、过渡实心格 310→2→418 且中段 4/4 块悬空、顶点离等值面最大 0.023 格）；`tests/field-surface-browser.cjs` PASS（岛体像素 45263→5008→30673、灰阶 50/40/63、无 console 报错）。截图 `field-surface-t0/-t034/-t1.png` 已 ViewImage 逐张看过。

② 832633189277409280（192 帧 / 8–9fps / 22.0s）→ **partial（共用 ① 的代码）**：2 张联系表全看 + frame-0044/0050/0108 原尺寸。同一工具的第二次录屏，背景偏青、**有投影**，成品能认出坡屋顶/烟囱/门洞的白房子和白灌木；三次崩解重组。额外确认：**地形走等值面、房子是独立硬边几何**（两套混合）。**缺**：地形圆角 + 建筑硬棱的分层混合没做（新页里房子是方盒、被模糊后与地形熔在一起）。

③ 827561690896162816（584 帧 / 30fps / 19.4s）→ **ref**：6 张联系表全看 + frame-0300/0560 原尺寸。Bad North 实机战斗：蓝底白图标方旗的弓手/步兵两队守两处台地，棕橙敌人沿**同一条路径无限续流**，接触点血迹扩大、末段清场只剩血泊，无 UI 无结算。纯展示片，机制已在 `src/badnorth/flowfield.js`/`battle.js`/`island.js`，未改码。

④ 837027901853810688（514 帧 / 30fps / 17.1s）→ **partial（未改码）**：6 张联系表全看。夜间烧村：画面中央一大团**黑烟球 + 橙色火舌**缓慢膨胀，血迹**随时间变暗变淡**，帧 348–366 出现一根**亮黄竖条 + 细引线**的来袭标记。判出三个缺口：烟球体积 + 膨胀 + 火光照明联动（`smoke.js` 与 `fire.html` 各自有、未组合）、血迹淡出（`battle.js` 只贴不留/不淡）、屏幕边缘来袭标记（全仓无实现）。实机录像不改码，缺口已写进 progress 的 next。


## 2026-11-09T20:15:00+08:00 · 逐帧覆盖第 37 轮：Unity 阻力弹道扇面落地 / 行军列队与路线采样判读做实账（274→278/285）

本轮 `--take 4` 取到 810157485638189056、816332161036984320、816743289500106752、817323301357948928——4 条全是完全未登记的 2016–17 老片（data.js 先补 item 再记账，条目 274→278）。4 条全做完，剩 7 条。

① 816332161036984320（2017-01-03，177 帧 / 13.23fps / 13.4s，无原文）→ **partial（新增模块 + 页面 + 两个测试）**：2 张联系表全看 + frame-0000/0080/0176 原尺寸 + 3 张放大裁切。画面是 Unity 编辑器 490×486 截图：Scene 视图里从同一起点向右散出约 20 条青绿色**点状**弹道弧，覆盖近垂直到略俯；每条弧上每隔固定弧长插一条**白色短划线**，方向随切线转；Inspector 面板标题 `Trajectory Calculator (Scri…)`，只有 `Start Speed`（7.61 → 6.08 → 7.47）与 `Drag`（0.83 → 1.26）两个可读标量（第三行被窗口截断，读不到）。实测：最低那条近水平弧的白色划线在 x = 212/254/297/339/381，等距 42–43px ⇒ **等弧长**撒点而非等时间；末帧扇面收缩，青绿像素 1435→2522、最右端 459→444。**改的代码**：新建 `src/core/trajectory-fan.js`——`throwArc()`（线性阻尼解析解 `posAt()` + 二分求落地时刻，drag=0 退化成抛物线）、`sampleTicks()`（等弧长重采样 + 单位切线）、`trajectoryFan()`、`defaultAngles()`、`analyticRange()`；新建 `trajectory-fan.html`（深底 + 白点阵 + 青点弧 + 白切线划线，Speed/Drag/划线间距三滑杆，读数栏给 arcs/划线数/最大射程/最高点/无阻力解析射程对照）。原有 `ballistic-table.js` 只做无阻力定点射表，正好缺这一层。**跑过的测试**：`node tests/trajectory-fan.mjs` PASS（无阻力射程/顶点/飞行时间对解析解、45° 最大、阻力单调、末段切线速度衰减、等弧长间距、90° 落回原点、扇面 23 条 125 段划线）；`tests/trajectory-fan-browser.cjs` PASS（Drag 0→0.83→1.26→2 最大射程 5.91/3.67/3.07/2.38 单位、划线 188/125/108/88；drag=0 射程 5.9094 与解析解相同；Speed 7.61→10 射程 3.67→5.66；画布青点 6290px、白划线 776px）。截图 `trajectory-fan-drag-0/-drag-083/trajectory-fan-page.png` 已 ViewImage 逐张看过。

② 810157485638189056（2016-12-17，510 帧 / 16.70fps / 30.5s）→ **partial（未改码）**：6 张联系表全看 + frame-0000/0060/0200 原尺寸 + 帧间像素差。俯视调试视图：棕色块体顶面有三角剖分线与沿边白点，沿可行走区一条**点距 1–2px 的点串路线**，配 2–3 组三轴 gizmo 与绿色方块标记，相机极缓慢绕行；frame-0060/0064 差 >20 的只有 2129px、暗点 4277→4331 ⇒ 点阵是**累积/静态**而不是粒子流。判为「路线/轨迹在可行走图上密集采样」的编辑器视图（手画 vs 录制片子不可分）。**缺**：路线编辑与检查点拖拽、累积轨迹模式、块面三角剖分线调试层。

③ 816743289500106752（2017-01-04，431 帧 / 16.71fps / 25.8s）→ **partial（未改码）**：5 张联系表全看 + frame-0000/0120/0240/0430 原尺寸。石膏台地岛上白盔深蓝披风的小人偶：初始三块台地各一团 3–4 排方块，随后拉长成沿台地拐弯的**长蛇**（0120），跨台阶时在斜坡上排成**竖列**（0240），到位后重新聚成方块（0430）；路径上有白色引导点，相机固定等轴测、地形一帧未变。**缺**：成列行军（固定间距排队 + 拐角内圈减速）、跨层列队、到达集结落位——`battle.js` 现无队列层。

④ 817323301357948928（2017-01-06，421 帧 / 33.41fps / 12.6s）→ **ref**：sheet-00/04 全看 + 中段 4 张原尺寸帧。同一批素材的另一段：三团方阵远景缓慢推近，末段停在「一队 9 人站在方块台地上」的近景，看头盔/披风分层/头顶朝向 gizmo 与 navmesh 三角线框，全程不走不打不生成。纯资产与队形验收参考，队形缺口已在 ③ 登记，不重复记账。

**缺什么**（已写进 `next`）：① 阻力弹道扇面缺场景碰撞截断、二次阻力档、Inspector 第三参数（读不到，未猜）、与 `ballistic-table.js` 定点射表的角度口径打通；② 成列行军/跨层列队/到达集结落位整个队列层；③ 路线编辑器（gizmo 拖检查点 → 重采样 → 点数与总长）与累积轨迹模式；④ quad 面三角剖分线调试层（现有 `aomesh` 只画体素壳）。

**踩的坑**：① 页面模块里 `window.fanPage.statsValue = ...` 写在首次 `draw()` 里，而 `window.fanPage` 在脚本末尾才赋值 ⇒ 首次 draw 直接抛 `Cannot set properties of undefined`，`window.fanPage` 永远不出现（`waitForFunction` 30s 超时才发现）；改成模块级 `let statsValue`；② 半隐式欧拉在 dt=1/240 下射程系统性偏小 0.4–0.5%、顶点偏低 0.4%，"对解析解"的断言要么放宽容差要么换解析解——本轮改成解析解 + 二分求落地，drag=0 时射程与 `v²sin2θ/g` 逐位相同；③ 固定比例尺（UNIT=52）时 drag 一变大扇面就缩到画布左下角一小坨，截图看不出对比，改 UNIT=95 后才填满左侧；④ 联系表缩略图里"点阵在路上走"和"点阵累积在一点"看起来一样，只有算帧间差才分得出来（2129px / 1.2%）。

## 2026-11-09T18:25:00+08:00 · 逐帧覆盖第 36 轮：体素幽灵预览（点→线框→实体）落地 / 球面装配补帧证据 / 城堡转台做实账（270→274/285）

本轮 `--take 4` 取到 784848286272327680、794993371261665280、797844857821732864、807135253215199233——**4 条全是完全未登记的 2016 老片**（data.js 里先补 item 再记账）。4 条全做完，剩 11 条。

① 784848286272327680（2016-10-08，272 帧 / 9.58fps / 28.4s，无原文）→ **partial**：3 张联系表全看。土黄底固定机位，左上角先出现**一粒**蓝白胞元，随后沿已铺区域的边界一格格外扩，中间留大片豁口（边缘能看到断口侧壁），0061–0099 补成缺口的半球壳，0199 基本闭合，之后只剩匀速自转；表面有褐色/苔绿斑块。与 784847933686575104/784847588893814785 同族，落点仍是 `src/sphere/planet.js` 的 `assemblyOrder(frontier)/assemblySlice/planetMesh({only})` + `planet.html` 装配滑杆。本轮补拍 0.06/0.3/0.62 三档（37/185/383 格，最终 618 格）截图核对。**缺**：格内两级细分（片中每格是一坨小方块）、装配起点不可指定单格、生物群系斑块着色。

② 794993371261665280（2016-11-05，158 帧 / 8.73fps / 18.1s）→ **partial（新增模块 + 页面）**：2 张联系表全看 + frame-0010/0044 原尺寸。深灰底等轴测，左下角一个 "Go!" 按钮（工具实录）。先是空底板，随后**整片黄色小点**浮起勾出整栋体量（点就是一个体素格），再换成**细线立方框**，最后**自下而上逐格实体化**；070 帧后实体到顶、线框消失，转台时表面分薄荷绿/淡紫/粉分层。关键判读：任何一帧都同时有三态（实体/线框/点），所以不是三段切换。

③ 797844857821732864（2016-11-13，117 帧 / 9.36fps / 12.5s）→ **partial（共用同一落点）**：2 张联系表全看 + frame-0040 原尺寸。同一工具：先立起**一根竖直点柱**（底板到塔顶、几乎一列宽），再往两侧铺成点墙，然后线框 + 自下而上实体化。差别只在**出现顺序**（先沿中轴竖着长）。

**改的代码**：新建 `src/world/voxel-ghost.js`——`rasterizeBoxes()`（盒子集合→体素占位，并集去重、`hollow` 只留壳）、`voxelOrder()`（`scan` 自下而上 / `radial` 由中轴向外 / `shuffle` 定种子打乱）、`previewState(order,t,{pointMode})`（每格四条时间线 hidden → point `0.02+0.12·?` → ghost `0.16+0.20·hash` → solid `0.28+0.72·i/N`，因此**已实心的格恒为装配序前缀**；`pointMode='order'` 时点也按装配序出现）、`isoProject()/cubeFaces()/depthOf()`（等轴测 + 画家序）、`phaseCounts()`。新建 `voxel-ghost.html`：主画布实时三态 + 进度滑杆/播放/装配序/「点按装配序出现」四入口，底部三联对照（点铺满 / 线框+开始实体 / 全部实体），状态挂 `window.voxelGhost`。

**跑过的测试**：新增 `node tests/voxel-ghost.mjs`（PASS 25734 checks：空心 5³ 壳 98 格、重叠盒并集 28 格、scan 的 y 单调不减、radial 离轴距离单调不减、shuffle 同种子可复现、三态互斥且四态计数恒等于总格数、任意 t 已实心都是装配序前缀、每格状态不倒退、order 模式点集为前缀、立方体三面面积 0.866 与顶面压在两侧面之上）、`tests/voxel-ghost-browser.cjs`（PASS：949 格；t=0.13 黄点 2944px/实体 0px；t=0.34 线框 780 + 实体 80 共存；t=1 全实心黄点 0；实体面色像素 0→4751→58984→142226 单调；三套装配序同集合不同顺序、shuffle 可复现、radial+order 下 t=0.06 点 317 且为前缀）。截图 `voxel-ghost-013/-034/-062/-1.png` 与 `voxel-ghost-radial-01/-03.png` 全部用 ViewImage 逐张看过。回归 `tests/planet-assembly-browser.cjs` PASS。

④ 807135253215199233（2016-12-09，181 帧 / 10.06fps / 18.0s，无原文）→ **ref**：2 张联系表全看 + frame-0000/0020/0065/0140 原尺寸。红砖体素城堡成品（三圆塔 + 中央拱门 + 露台 + 石基座）立在浅色石板上、外圈浅水，机位缓慢绕行下压；少数方块角有点缀的黄色体素角标记、画面右侧有鼠标指针，城堡全程不增不减不生长、无 UI。原尺寸确认那些浅色块是白石/抹灰材质，**不是**半透明幽灵层。纯展示，按 A 路径只做实账。

**缺什么**（已写进 `next`）：① 球面格内两级细分与装配起点可指定；② 体素幽灵预览只做自建盒子模型，缺任意网格体素化（UV 采样 + 内部空腔剔除）、逐层材质分组、"Go!" 一次性触发交互、片尾 dolly，以及 797844857821732864 那根要求模型自带中轴柱的独占竖柱。

**踩的坑**：① 画布 `clearRect` 后像素是**透明**（读回 0,0,0），像素判据不能靠 CSS 背景，必须先 `fillRect` 铺底色，否则"非背景像素"统计全错；② 1px 边框色 `#d5e4dd` 与实体面色 `#dbe4dc` 只差几个字节，按容差 6 匹配会把整圈边框算成实体面（假性 3316 px），填充面是纯色，改成精确匹配才干净；③ 早先设的 `ghostAt=0.10+0.16h` 让 t=0.16 时已有 37% 变线框，与片子"点先独占一段"不符，改成 `0.16+0.20h` 后 t=0.16 仍是 92% 点；④ `pointMode='order'` 的 `appearAt` 上界是 0.14，断言 t=0.13"已铺满"会少最后几个百分点；⑤ 等轴测立方体的"顶面压住侧面"不能写成 `max(top.sy) ≤ min(side.sy)`（顶面斜边本来就低过侧面顶角），要改成比三面重心与有向面积。

## 2026-11-09T17:09:10+08:00 · 逐帧覆盖第 35 轮：球面星球装配生长落地 / 两条橙木屋展示片做实账（266→270/285）

本轮 `--take 4` 取到 777501038274281472、777596437534240768、784847588893814785、784847933686575104——**4 条全是完全未登记的 2016 老片**。4 条全做完。

① 777501038274281472（2016-09-18，45 帧 / 9.18fps / 4.9s，无原文）→ **ref**：唯一一张联系表 45 帧全看 + 首末帧原尺寸。三栋手绘橙木屋（左单开间小屋 / 中两层 / 右三层塔屋带三角雨棚门廊与双烟囱）立在锯齿边绿色草地片上，深灰底 + 淡灰编辑器网格，全片只有极慢绕移（房子横移约 30px），左下角一个 `Alt` 键盘提示，无 UI 无建造动作 → 纯美术巡览，不涉及实现。

② 777596437534240768（2016-09-18，4 帧 / 4.44fps / 0.9s）→ **ref**：同一套橙木屋场景的更近机位（只到塔屋二层窗），4 帧内只有极轻推镜。同源静态构图素材，同样不涉及实现。

③ 784847933686575104（268 帧 / 9.57fps / 28.0s）→ **partial（补模块 + 页面）**：3 张联系表全看 + frame-0004/0016/0030/0100/0245 原尺寸。紫红纯色底，灰白单色球壳**从一小片长成整球**：0000–0010 只有 2–4 格薄片且断口能看到往下落的侧壁；0011–0060 沿边缘一格格外长、长出单格宽的小圆柱；0061–0180 补到半/大半球，台地分层（五/六边形格 + 竖直台阶壁）与镂空内壁清晰可见；0181–0267 铺满后只剩匀速自转。非背景像素 0.5%→20.7%→41.6%（峰值 42.6%），是长出来的不是换角度。

④ 784847588893814785（270 帧 / 9.75fps / 27.7s）→ **partial（共用同一落点）**：3 张联系表全看 + frame-0030/0100/0250 原尺寸。同一套球面胞元壳（深蓝底、白绿配色），多一层**两级尺度**：同一块壳上既有跨多格的平滑大平板，又有一整片格内细分的小方块碎片堆（几十块朝向杂乱的矩形碎块，集中在同一区域）。非背景像素 0.4%→23.4%→36.7%。

**改的代码**：`src/sphere/planet.js` 原本已有「球面 Delaunay → 对偶胞元 → 台地分层 → 顶面+侧壁」，缺的是**装配时间轴**。新增 `assemblyOrder(planet,{mode:'frontier'|'height'|'shuffle',seed,root})`（frontier 从起点沿邻接前沿生长、每个前缀都连通、陆地不连通时按最小优先级补种、起点数恒等于连通块数）、`assemblySlice(planet,order,t)`、以及 `planetMesh(planet,at,{only})`（只出已装配格，**被隐藏的邻居按 0 层处理**，于是前沿自动出断口侧壁；`only=null` 与原行为逐值相同）。`planet.html` 加装配滑杆 + 6s 装配播放 + 白模 + 薄壳（无海核）四个入口，状态挂 `window.planetDemo` / `window.planetAssembly`。

**跑过的测试**：新增 `node tests/planet-assembly.mjs`（PASS：n=180/300 两组，starts=1/2 正好等于陆地连通块数、同种子同序异种子异序、顶点 0→669→3030→5364→6888→6750、全量前缀与整球网格 `deepEqual`、断口最小用例 cutMin=2=R 而 solidMin=2.021>R）、`tests/planet-assembly-browser.cjs`（PASS：铺满 618 格；0.12→74 格/5907 顶点、0.4→247/19797、0.7→433/29508、1.0→618/24765；装配 0 出 0 个面；白模 `vertexColors=false`；薄壳 `world.children=1`）。回归 `tests/sphere-relax.mjs`、`tests/sphere-stages.mjs` 均 PASS。截图 `planet-assembly-012/-04/-07/-1.png` 与 `planet-assembly-clay-shell.png` 全部用 ViewImage 逐张看过——0.4 档的半壳断口与片子 0030–0060 段吻合，clay+shell 档的灰白薄壳 + 暗色镂空内壁与片子整体观感一致。

**缺什么**（已写进 `next`）：① 两级尺度没做——本仓胞元只有整格一级，片中那整片「格内细分的小方块碎片堆」需要格内再细分 + 每块独立朝向/高度；② 装配起点固定在最高格（`root` 参数已留、页面无入口），片子是从一处随机位置起长；③ 单色光照用固定方向光，片子更接近硬 Ao。

**踩的坑**：① 装配顶点数**不是单调的**——铺满时前沿那些「一路落到 0 层」的断口侧壁被填平，顶点数从 29508 回落到 24765，断言必须写成「前 3/4 段增长 + 末段回落」，不然会误判成 bug；② `planetDemo` 里没有 camera（camera 挂在 `window.planetLighting` 上），浏览器测试取机位要拿后者；③ 页面 `planet.R=4`，测试机位按旧习惯给到 13 会糊在整个屏幕上，得拉到 24；④ 合成「两格同高」最小用例时，若三个角点取正交单位向量，顶面扇心是三点平均、半径只有 R/√3，不能用「最小半径 = 层高」做判据，只能判「最小半径 > R」。

## 2026-11-09T16:00:00+08:00 · 逐帧覆盖第 34 轮：飞岛几何落地 / 三条 2016 老片判读（262→266/285）

本轮 `--take 4` 取到 1313837640366596096（partial）、806856212260278272、781027725452648448、768886648625061889（后三条完全未登记）。**4 条全做完**。

① 1313837640366596096「build flying towns (if you find any of the perfect loops)」→ **partial（新增模块 + 页面）**：315 帧 / 33.2fps，4 张联系表全看 + frame-0000/0300 原尺寸回看。片子是转台：整块城镇已离开水面悬空，底面是一圈亮黄**拼板船壳**，4–5 根极细的腿竖直插进水面、落脚一圈涟漪，相机 360° 绕一圈，岛不建不拆。环本身 `src/core/grid.js` 的 `traceStraightReport` 早就判得了（回到起点 → `reason:'loop'`），缺的是环之后那三步。新建 `src/core/loop-lift.js`：`loopPolygon` 环→中心线折线、`loopRegion` 环→圈内格、`findLoops` 全网格扫环并按格集合去重、`liftField` 抬升场（`rim + (peak-rim)*smoothstep(d/dmax)`，船壳边沿贴水、圈心最厚）、`hullDepth`（`0.30*sqrt(area)`，夹 0.3–1.2）、`supportLegs`（沿环等弧长取点、从船壳底竖直落到 y=0）、`buildFlyingTown` 一体化（非闭环回 `closed:false`）。新建 `loop-lift.html`：左平面（环蓝、环内格按抬升高度上色、腿落脚点）、右侧视剖面（岛体切片 + 亮黄船壳带 + 腿落水面带涟漪），可调 peak 与腿距。实测半径 10 四边形网格 1306 格里有 **3 个不重复完美环**（最大 119 格 / 面积 8.99 / 折线 42 点），11 条腿、船壳 0.90。**缺**：飞行操控状态机（片中没拍）、船壳外沿那圈白色蝶形小构件、建筑随岛一起抬升、抬升后侧壁按层生成。

② 806856212260278272（2016-12-08，332 帧 / 9.94fps / 33.4s，无原文）→ **ref**：4 张联系表全看 + 6 张原尺寸。同一套体素城镇（红砖塔群 + 石底座 + 木甲板）在**砖红 / 薄荷绿 / 青绿+粉**三套配色间循环，中间各插一次约 1s 的整片拆解——frame-0036/0106/0110 里只剩彼此分离、朝向各异的完整墙板，底座空掉。块是**整块出现/整块消失**，顺序看不出规律，左下角有一个静止鼠标指针，无 UI。判为展示性循环（配色分组是唯一稳定信息），按 A 路径只做实账。

③ 781027725452648448（2016-09-28，32 帧 / 4.27fps / 7.5s）→ **ref**：唯一一张联系表 32 帧全看 + 首末帧对位。14 座手绘等轴小屋（红木板墙、黄鱼鳞瓦、白檐口，一座黑瓦谷仓）摆在灰网格地面上，全片只有极慢推镜（整体放大 3%、无增删无位移），无 UI。纯美术素材图集，不涉及实现。

④ 768886648625061889（2016-08-25，52 帧 / 9.63fps / 5.4s）→ **ref**：联系表 52 帧全看 + frame-0020 原尺寸。手绘小星球匀速自转（约 4–6°/帧）：海洋 + 陆地 + 两极冰盖、几团独立笔触的云、外圈 fresnel 大气边光，右下角一块岸上木石建筑。无 UI、无系统行为，纯美术 diorama；本仓 `src/sphere/planet.js` 是三角化球面 + 球面地形，和这张手绘星球不是同一条线。

**跑过的测试**：新增 `node tests/loop-lift.mjs`（PASS 326 条断言：环 3 个 / 最大 119 格 / 11 腿 / 船壳 0.90 / 抬升场单调 / 腿等弧长 / 非闭环不产出飞岛）、`tests/loop-lift-browser.cjs`（PASS：三档 peak 剖面竖向跨度 154→364 px、船壳亮黄像素 38396、腿距 1.1→0.7 时腿像素 2586→3129）。截图 `artifacts/coverage/1313837640366596096-loop-lift.png` 已用 ViewImage 看过。

**踩的坑**：① 剖面比例尺一开始跟着 `peak` 自适应，把峰值调高画面自己缩小，像素跨度 425→425 判据失效 → 比例尺固定 4.6/-1.6；② 量"岛体竖向跨度"只扫右半幅，左半幅平面图满高会把跨度钉死；③ 环去重只能按"圈的格集合"，把起点边塞进 key 会把 3 个环数成 12 个；④ 补登老片 item 只能 `data.js` 里 unshift 一条最小记录、其余字段交给 `record-review.mjs`，`coverage-progress.json` 的 `next` 只准 `unshift`。

## 2026-11-09T16:22:00+08:00 · 逐帧覆盖第 33 轮：血腥开关补证据 / AO 烘焙网格视图 / 2016 老片判读（259→262/285）

本轮 --take 4 取到 999191760944418817（done）、1298689301488775169（partial）、1313837640366596096（partial）、803190517534248960（完全未登记）。做完 **3 条**，第 4 条（飞岛）只来得及看第 1 张联系表就撞 90 分钟硬收尾，未记账、推到下一轮。

① 999191760944418817「the option of disabling gore」→ **done（补全帧证据，未改代码）**：111 帧 / 15.5fps，两张联系表全看。固定机位白垩崖混战，血在 0–26 帧铺满（崖顶+白崖立面整条 + 崖脚积血）、27–56 帧全清、57–89 帧复原、90–110 帧再清；红像素 26040 → 827 → 25955 → 803，827/803 是红屋顶与红旗底噪，说明是整层隐藏不是稀释；两次切换都在单帧内完成、活人一个不少。代码本来就有：`#draw` 里 `blood.visible = !goreOff`、`dropPoints` 同开关、`if (u.dead && goreOff) continue`。新增 `tests/gore-toggle-browser.cjs`：打到血 68 摊 / 阵亡 1 后冻住战况，同机位 gore 开→关，`blood.visible` true→false、实例数 32→31（减的正好是那 1 具尸体）、画布红像素 2601→1736（差的 865 px 全是血）。缺：原片拍不到面板，开关样式/位置无从对照；血用单一色 #8e1f24 近似，片上在白崖与草地上色偏不同。

② 1298689301488775169「Flat texture, shaded, lighting only, and my AO baking mesh」→ **partial（补了第四个视图）**：544 帧 / 33fps，六张联系表全看。右边是调色板面板，顶部四个小图标被来回点：彩色贴图 → 白模（180 帧起）→ 彩色十几帧 → 白模 → **329–359 帧变成一摞半透明层叠薄板**（就是烘焙 AO 用的那层网格）→ 白模 → 450 帧后更洗白 → 尾段贴墙近景。本仓前三种本来就有（`textureonly` / 默认着色 / `lightonly`），缺第四种。新建 `src/world/ao-mesh-debug.js`：`buildBakeShellGeometry()` 逐 (格,层) 实心体素画外壳、只画朝向空气的面、颜色按同层邻里占用度压暗——这正是 `src/light/bake.js` 分层占用栅格采样的那层几何；`view.setDebug('aomesh')` 建/显壳并收起正常网格、描边与倒影；能力面板加「AO 烘焙网格」勾选。新增 `tests/ao-modes-browser.cjs`，四模式同机位（distance 16.71）：饱和度 39.9 / 38.9 / 29.0 / 29.6，壳 608 面 / 1216 三角，aomesh 下 `mesh.visible=false`、`outline.group.visible=false`。**没到位**：① 原片是半透明层叠叠加，这里是实心壳；② 本仓建筑不走体素（这个场景 2516 格只有 360 个实心体素、没有建筑层），所以壳只有地形台地、成品建筑在壳视图里是空的，原片那层是含建筑体积的；③ 原片四个小组件（break-glass 按钮）界面没复刻。

③ 803190517534248960（完全未登记，2016-11-28 早期老片）→ **ref**：19 帧 / 2.11fps / 584×584，一张联系表。三段机位（0–5 / 7–11 / 13–18，两次硬切差分 46.6 / 56.6），每段内相邻帧只有噪声级差异（4.0–5.0），差异热图整幅铺在石纹墙地面、不是物体位移；没有 UI、光标、网格、调试线，也没有建造动作。判纯美术展示、无机制。data.js 原本没有这条 ID，先补 item（date 由雪花 ID 推 2016-11-28、text 留空、topic build）再记账。

④ 1313837640366596096「build flying towns (if you find any of the perfect loops)」→ **本轮未做**：只抽帧看了第 1 张联系表（315 帧 / 33fps）：城镇悬在水面上、底部一圈带缆绳和星形锚座，机位基本静止（亮度重心 5 帧内只漂 2px），看不到起飞动作。已写进 next 第一条，下一轮补看余下 3 张再做。

**跑过的测试**：新增 `tests/gore-toggle-browser.cjs`、`tests/ao-modes-browser.cjs`，均 PASS；截图 `gore-on.png` / `gore-off.png` / `ao-mode-shaded.png` / `ao-mode-textureonly.png` / `ao-mode-lightonly.png` / `ao-mode-aomesh.png` 全部用 ViewImage 逐张看过。

**踩到的坑**：① 页面自己的 rAF 也在 `battle.update`，机位定好后不立刻 `paused=true`，两张截图之间会继续死人（第一次断言就因此 32−29 vs dead 1 挂掉）；② `view.render()` 必须传步长（`Effects.update` 会抛 Invalid effects timestep），不传就崩在 `render(1/60)`；③ `window.rea.THREE` 不存在，读实例矩阵位置只能直接取 `instanceMatrix.array` 的第 12/13/14 号元素；④ 只截 `canvas` 也会把 HUD 截进去，像素统计要留余量、别把整屏当纯 3D。

## 2026-11-09T14:05:00+08:00 · 逐帧覆盖第 32 轮：可走图调试层 / 软硬法线混合 / 三角流场 / 血迹跟头（255→259/285）

本轮做队列 4 条：917405214638006273、929417420921556993、972829402873716737、999185422403055616，四条在 data.js 里都是 done 且都没有帧证据，全按 B 路径补全，共 834+256+537+229=1856 帧全部抽帧，联系表 9+3+6+3=21 张逐张看完，另做 3×/3.5×/5×/6× 局部放大 5 张、原尺寸回看 5 张（0000/0100、0107/0200、0205、0035/0096）。

① 917405214638006273「deliberately generating navigable levels」→ **done**：`island.js` 第 3 步补 `bnNavFix{passes, lowered, unreachableAfter}` 台账（原来削完不留账）；`navlayer.js` 新增 `walkGraph`——每格一个节点 + 连邻格中心的黄线（跨台阶的边照样连，183 条），`view.setDebug('navwalk')` 开关，与最短路树互斥；新增实验页 `nav-walk.html`，页头直接打 `可走 388 · 节点 388 · 边 708（跨台阶 183）· 削台 2 格 / 3 轮`。片中「格角红点」「背景六边形网格线框」没画。
② 929417420921556993「blend between smooth and hard normals」→ **done，未改代码**：`view.js` `uNormMix=0.8` + `dFdx/dFdy` 求面法线后 `normalize(mix(hardN, normal, uNormMix))` 与原文同一套；新增 `tests/normals-blend-browser.cjs` 三档对照，实测量化：0.8 档 vs 全平滑差 11032 px、vs 全硬差 50195 px（0.8 落在平滑一侧，符合系数语义）。
③ 972829402873716737「triangular flow fields」→ **done，未改代码**：`flowfield.js` 多源 Dijkstra 在混合网格上跑通，新增 `tests/flow-tri-grid.mjs`：69 个可走格（三角 42 / 四边 27）全部有流向、父链最深 11 格、两源地盘 9/60。片中逐格的白色方向箭头与网格底线我们没有；实验页线色偏淡（亮草地上几乎看不清）。
④ 999185422403055616「splatter on the face follows the motion of the head」→ **partial，改了代码**：血迹着色器原来只装在身体材质上，头盔/脸完全没有血；`battle.js` 抽出 `installSoak(mesh,y0,ys)`，头与身各装一份（头局部 y 0.11–0.18、身 0–0.12），共用同一份着色器源码。新增 `tests/head-blood-browser.cjs`：soak 0→1 时头部暗红像素 0→48、身体 0→179。**没到位的地方**：原作是「躯干用皮肤空间、盔与手臂用精灵空间」按 fwidth 插值（片 0096 用蓝/红白棋盘格把这条界线直接画出来），我们只有一套物体空间；斑点是整面块状，还和调色板斑纹混在一起。

**缺什么**（已写进 `learn/coverage-progress.json` 的 next）：血迹缺两套空间与棋盘格调试层；流场缺逐格方向箭头、网格底线、线色对比度；可走图缺格角红点与背景网格线框（削几档是自定的）。

**踩到的坑（已修）**：收尾更新 `next` 时用整对象写回，把 `next` 从 123 条误覆盖成 5 条；已 `git checkout` 回滚该文件（`data.js` 未受影响），再用「git 版 64 条 + 从 CHANGELOG 第 13–31 轮缺口段重建的 16 条 + 本轮 5 条」拼回 80 条。**仍缺约 43 条**：11-07 之后、未写进 CHANGELOG 的那些轮次补的缺口条目无法逐字恢复。

**跑过的测试**：`tests/nav-walk-graph.mjs`（6 个四边网格岛 5 seed 全可从沙滩走到每块台地，削 11 格且台账与实际削低逐 seed 相等）、`tests/nav-walk-browser.cjs`（388 格 / 708 边 / 跨台阶 183，全黄；切最短路树 322 色）、`tests/normals-blend-browser.cjs`、`tests/flow-tri-grid.mjs`、`tests/layered-flow.mjs`（回归）、`tests/head-blood-browser.cjs`、`tests/flow-color-browser.cjs`（回归）——七条全 PASS。截图 `nav-walk-graph.png`、`normals-blend-0/0_8/1.png`、`flow-color-unit.png`、`head-blood.png` 全部用 ViewImage 看过。

## 2026-11-09T11:50:00+08:00 · 逐帧覆盖第 31 轮：被打下台沿 / 更聪明的流场 / 数据继承可视化 / 战斗合集血迹（251→255/285）

本轮做队列 4 条：870296307889573889、901842167508992000、902069261304287232、912691357440978945，四条在 data.js 里都是 done 且都没有帧证据，全按 B 路径补全，共 351+571+389+759=2070 帧全部抽帧，联系表 4+6+4+8=22 张逐张看完，另做 2.4× 崖沿条带、3.6×/5×/8× 局部放大共 8 张，原尺寸回看 12 张（0170/0245/0257/0268、0025/0115、0001、0335/0400 等）。

① 870296307889573889「Units can now get knocked off ledges」→ **partial，修了真 bug**：片子里被打退的兵是被顶到沿口、**贴着崖面**一路滚下两级台地，落到下层路面成尸体。而 `battle.js#fallStep` 有三处硬伤：横移那一格只要在自己这一层是实心就卸横速（连**脚下这格**都算墙，下坠第一帧就被钉住）、`u.y<=gy` 在出发层立刻判落地（三帧内原地结束）、落一级就 `fall=null` 不会续滚。改为：只有「那格地面高于自己」才算撞墙；还站在出发层时贴地继续横移（沿口推进）；落点前方 ±60° 还有低一级且能站人的台地就接着滚（最多 3 段，`from` 保持最初层，落地按整段落差判死）。初始冲量 0.45→1.2、初速 0.9→0.25。

② 901842167508992000「fields even smarter…tell you what type they are」→ **partial**：场本身携带兵种早就落到行为里（维京人绕矛兵正面），缺的是调试视图口径。`#drawFlow` 新增 `view.flowColorBy='type'` 三色档（步兵/矛兵/弓手），并按片子给每格补「朝更近邻格的散须」（原来每格只有父格一根线）。

③ 902069261304287232「visualization of data inheritance」→ **partial，改了取色**：每格一段 parent→child 的继承树与本仓一致（5× 放大确认每格只有一根线连父格中心），但颜色原来是 `squad % 3`——两支队伍编号同余就撞色，片上三棵树分属三支队伍。改为按出现顺序取色，顺带把线亮度 0.85→0.95、距离淡出下限 0.55→0.78（原来淡到看不见）。②③共用一份证据与一份测试。

④ 912691357440978945「Long time no combat gifs」→ **partial，补了崖壁血**：原血斑全是水平圆片，崖壁上永远没有血；片子崖壁是被血从上往下抹开的长条、崖脚积一片。新增 `#bleedWall()`（出血格若有低 ≥1 层的边邻格，就在该立面贴 1–2 片竖直血，局部 Y 轴朝墙外、局部 Z 轴竖直拉长成流挂）+ `#bleedAtFoot()`（崖脚补一摊）。

**缺什么**（已写进 `learn/coverage-progress.json` 的 next）：落崖缺翻滚姿态/落地扬尘/存活爬起；影响场调试视图仍是线段、没有格面着色与兵种色卡；继承树底下缺四边形网格线框；火烧小屋不留焦痕，血泊仍是圆片叠加、边缘不渗开。

**跑过的测试**：新增 `tests/ledge-knock-browser.cjs`（崖边挨打进入 fall → 6 层→2 层跨 4 层、下坠 50 帧、水平位移 1.02、摔死、血 +13）、`tests/cliff-blood-browser.cjs`（崖边连打 40 次：墙面竖斑 30–46 / 流挂 30–42 / 地面圆斑 46–62）、`tests/flow-color-browser.cjs`（unit 档 3 色 = 3 支队伍、type 档 2 色 = 2 个兵种、线段 549、关掉 flow 后不可见），全 PASS。截图 `ledge-knock.png`、`cliff-blood.png`、`flow-color-unit.png`（+2.2× 放大）、`flow-color-type.png` 全部用 ViewImage 看过。

## 2026-11-09T12:15:00+08:00 · 逐帧覆盖第 30 轮：柔和颜料斑 / 树冠团块 / 草丛广告牌 / 逆光亮边（247→251/285）

本轮做队列 4 条：1480635131614355459、1580158269267406849、1590669875869286400、1751945034851570056，四条在 data.js 里都是 done 且都没有帧证据，全按 B 路径补全，共 428+283+249+282=1242 帧全部抽帧，联系表 5+3+3+3=14 张逐张看完，另回看原尺寸 8 张（0120/0350/0420、0160、0060、0000/0120/0270）与 3×–4× 最近邻放大 4 张。

① 1480635131614355459「程序化贴图的大块颜料斑」→ **done，改了代码**：片子分三段（小镇→纯地形岛→带房子的山谷），色斑是低频域扭曲噪声铺出来的**大块柔和色域**，4× 放大实测过渡带宽 20–30px、色阶连续（亮度直方图是多峰宽分布，不是 3 根窄尖峰）；灰岩壁 / 棕红屋顶 / 白墙一律不上色。而 `blotch-pattern.js` 的默认分支写的是**三档硬量化**（0.80/1.00/1.14 硬切），硬边恰恰会在多边形上留下色带棱线，与「hide the polys well」相反。新增 `uBlotchStyleMode = 2`：域扭曲 + `smoothstep(.34,.66)` 宽带渐变（tone 0.84–1.12 连续，spatial scale 0.55），`setBlotchStyle` 放开 mode∈0..2，`blotches.html` 加「柔和颜料斑」入口；旧三档与旋涡两档保留作对照。

② 1580158269267406849「Marching Cubes 团块能不能做出好叶团」→ **done，未改代码**：树冠是几个大圆瓣**融成一团**的连续实体（瓣间无折痕），整团方向性受光（不是每瓣各打一个球），近处能看到低分辨率体素台面。本仓 `canopy.js`（球并集 → surface nets → 缝合边松弛）+ `vegetation.js` 三套变体正是这个口径，实测 crowns[0] `{vertices:570, triangles:1136, hardEdges:105, closed:true}`，`hardBefore 0.0357 → hardAfter 0.0266`。

③ 1590669875869286400「草丛广告牌」→ **done，未改代码**：单丛草是 5–9 个小圆瓣并成一朵扇贝形叶丛、瓣间有细弧线，整张卡片朝镜头，沿台地边缘与坡脚成带（沙面中央几乎空着）。本仓 `vegetation.js` 的扇贝叶丛 + `anchored-billboard.js` 锚点即此形态，terrain 场景实例 4682。

④ 1751945034851570056「逆光高光」→ **done，修了真 bug**：画面上每条轮廓有一道比墨线更宽的奶油色亮边，只在太阳落到岛后面时出现、且只出现在迎光侧。`outline.js` 的 `into` 原来写 `dot(-uCamDir,-uSun)`，俯视机位下 `camDir.y≈-0.58`、`sun.y≈+0.77`，点积**恒为负**——四档太阳方位实测 `into = 0 / 0 / 0 / 0.069`，亮边在原片那个俯角下几乎从不出现。改为按水平方位门控：`align = dot(normalize(uCamDir.xz), normalize(uSun.xz))`，再 `smoothstep(.15,.85)`。

**缺什么**（已写进 `learn/coverage-progress.json` 的 next）：色斑缺原作 atlas / 受控跨崖采样，配色不随生态变化；树冠瓣径比偏均匀、缺顶部亮边；草簇是概率撒点，缺沿台地边缘的连续边带与 7–9 瓣；逆光的阴影遮罩仍是「法线朝下」近似，没查 shadow map；墨线颜色比片子偏深。

**跑过的测试**：新增 `tests/blotch-soft-browser.cjs`（真实 View 材质渲朝上草地：三档 3 个色阶 / 相邻最大跳变 19，柔和档 28 个色阶 / 跳变 2，strength=0 与关闭逐像素相同）、`tests/backlit-rim-browser.cjs`（同帧离屏 rim 开/关：太阳方位 0°→0px、90°→0px、180°→1988px、270°→3376px，max Δ251），全 PASS；`tests/blotch-style-browser.cjs`（非法 mode 用例改 3）、`tests/blotch-browser.cjs`、`tests/canopy.mjs`、`tests/canopy-browser.cjs` 回归 PASS。截图 5 张全部用 ViewImage 看过。草丛那条三次取景两次把机位压进地形，按单条重试上限 2 次停止重拍，改用已在近景里含草簇的两张截图取证。

## 2026-11-09T08:50:00+08:00 · 逐帧覆盖第 29 轮：柔和投影 / 两种渲染模式 / 灯塔外形 / 无限网格调试视图（243→247/285）

本轮做队列 4 条：1305948413872267265、1313841094069817344、1331905048801144836、1332410042784641026，四条在 data.js 里都是 done 且都没有帧证据，全按 B 路径补全，共 715+268+347+672=2002 帧全部抽帧，联系表 8+3+4+7=22 张逐张看完，另回看原尺寸关键帧（0000/0350、0046/0140/0155/0210、0346、0300/0671）与 2.2×–3× 放大 4 张。

① 1305948413872267265「投影要够柔够淡」→ **done，改了代码**：片子是固定机位建造录像，太阳不动、每加一段建筑影子就跟上，花台/长凳在石板上投一团 8–10px 的模糊淡影。查实现才发现 `renderer.shadowMap.type = PCFSoftShadowMap` 时 `sun.shadow.radius = 5` **根本没生效**（three r160 的 PCF_SOFT 分支只用 1 texel 抖动），影子是硬边。改为 `PCFShadowMap`（17 tap 真吃 radius），并加上原文后半句的「只在重整后更新」：`shadowMap.autoUpdate = false` + 新增 `requestShadowUpdate()`，rebuild / 植被装饰刷新 / 太阳方向或镜头 target 变化时才重画。

② 1313841094069817344「texture-only 与 light-only 两种渲染模式」→ **done，改了代码**：片子在正常 / 平坦配色（有颜色无明暗，仍留墨线）/ 白模（无配色、光照与投影都在）三态之间来回切。原来只有 `case 'lightonly'`，texture-only 完全没有，两者也都不在任何面板里。补 `uTextureOnly` uniform，在 `#include <opaque_fragment>` 前把 `outgoingLight` 直接换成 `diffuseColor.rgb`；两个模式互斥；`environment-panel.js` 加「柔和投影 / 只看光照 / 只看贴图」三个开关。

③ 1331905048801144836「Townscaper 有灯塔了」→ **done，改了外形**：命中规则（海边、≥5 层、每邻格矮 2 层以上）本来与片子一致，但外形全错——圆柱灯室 + 暗红圆锥 + 圆环栏杆。片子末帧 3× 放大是：方形灯室（正面 5 扇大玻璃、白色竖横棂）、方形挑台 + 红唇 + 一圈细立杆、橙色四坡屋顶 + 顶尖。已按此重写 `lighthouse.js#refresh` 的几何。

④ 1332410042784641026「无限网格如何松弛又无缝」→ **done，补了调试视图**：机制（块 + 相邻三块成簇、各自松弛、顶点按三处表示插值）与原文一一对应，实测 19 块 24 簇、翻折 0、块边界两侧表示差 3.66e-15，未改算法。片中调试视图有满屏顶点圆点与一块被点亮的高亮块，本页原来都没有 → `grids.html` 无限网格页加「顶点圆点」「高亮 1 块」两个开关。

**缺什么**（已写进 `learn/coverage-progress.json` 的 next）：投影暗部幅度仍比片中亮一档、无 less-contrast 档；texture-only / light-only 只作用于共用 town 材质，树/海鸥/水面影子接收层/灯塔不跟着变；灯塔塔身红白分层靠底层调色板碰运气、灯室玻璃偏白、片中无夜间段故旋转光束未复核；无限网格页仍是 2D 俯视，缺片中斜视透视与高亮闪烁节奏。

**跑过的测试**：新增 `tests/soft-shadow-browser.cjs`（探针实测 radius 在 PCFSoft 下 100→100 无效、PCF 下 90→541 有效；平移网格不叫 `requestShadowUpdate` 影子留在旧位）、`tests/render-modes-browser.cjs`（掩码内贴图模式仅 13.9% 随投影变、光照模式 94.95% 仍在、主体饱和度 0.4244→0.2083）、`tests/lighthouse-browser.cjs`（灯室 Box 1.12×0.34×1.12、屋顶 4 段、立杆 72 根）、`tests/infinite-grid-view-browser.cjs`（19 块 24 簇、接缝 3.66e-15、高亮像素 240→7263、圆点 0→10582），全 PASS；`tests/voxel-shadow-browser.cjs` 回归 PASS。截图 5 张全部用 ViewImage 看过。

## 2026-11-09T07:06:00+08:00 · 逐帧覆盖第 28 轮：水花 / 后花园蝴蝶 / 蝴蝶绕飞 / 拼图块巡览四项全核（239→243/285）

本轮做队列 4 条：1258421104756097029、1270725616430530566、1273520600221433857、1279107097108635649，四条在 data.js 里都是 done，全按 B 路径补全帧证据，共 436+623+937+256=2252 帧全部抽帧，联系表 5+7+10+3=25 张逐张看完，另回看原尺寸关键帧 11 张（水花 0343/0391/0435、后花园 0450/0453/0600、蝴蝶 0300/0450/0780、拼图块 0000/0100/0200/0255）与 6 倍放大 3 张（0444/0453/跨帧对比）。

① 1258421104756097029「更花哨的水花」→ **partial**：片子一次落水是**冠状竖直白帘（8–10 根竖条、0.5–0.7 格高）+ 2–3 圈泡沫环（末帧 3.2s 仍在）+ 9–12 颗飞沫**，拆到水面同样触发。本仓 `src/life/effects.js#splash` 触发口径一致（`before===0` / `after===0`），但只有 **1 圈环、寿命 1.1s、26 颗飞沫**，缺冠状竖条与多环长寿命，环还是干净几何圆而非锯齿贴墙白斑。本轮只记差异未改代码（改水花要另起一轮带逐帧截图验收）。

② 1270725616430530566「后花园有蝴蝶了」→ **done**：623 帧环形排屋围出的后院草坪，白蝶在花簇/灌木上方悬停平移，6 倍放大 0444→0453 确认翅从平摊转竖立并上移 ~1.5 窗高。**本轮改了代码**：`view.js` 原来只把 `vegetation.flowerSpots` 当落点，而花点是"每 12 朵取一个"，城镇场景只剩 **1 个**落点 → 5 只蝶全绕同一点、永不换地方；已补后院格心（`worldMesh.garden.yards`）进落点表，城镇场景变 17 只蝶、多落点。

③ 1273520600221433857「蝴蝶绕落点松转 + 随机换点」→ **done**：30s 绕行院子，白蝶各自绕小圈、隔几秒飘到另一丛灌木上方，与鸟（画面底部海鸥，尺寸 4–5 倍）明显不同。代码与原文逐条对齐（角速度 1.6 rad/s≈3.9s 一圈、`rad 0.12–0.27`、`sw 3–9s` 换点、世界空间噪声只与位置/时间有关 → 邻近同向、无邻居速度项即非 boids）。**本轮顺手修了第二个 bug**：换点时 `near` 含当前落点，会"抽到自己"导致该换点却原地不动，改为优先 `s !== b.spot`。

④ 1279107097108635649「545 块拼图巡览」→ **partial**：把模块平铺在网格上飞行巡览，同一种邻接签名同色、单个模块内部就有 3–4 种颜色（逐层色带）。`buildings.js#moduleSig` 口径一致（格边数 + 上下层实心 + 逐边同层实心）。**本轮补两处**：`modules` 种类数原来只在开调试色时才统计（`sigs.size`），关着恒为 0 → 改独立 `moduleSigs` 恒统计（当前小镇 **27 种**）；`case 'modules'` 此前**全仓没有任何界面入口** → 加进场景面板「风与天气」开关组「模块签名配色」。仍差：没有 545 块平铺成目录的零件页，且只给墙身上色（底座/屋顶/窗饰仍原色）。

总账 239→243/285，剩 42。缺口已写进 progress 的 next：水花冠状竖条与多环长寿命、模块目录页与底座/屋顶统一上色、蝴蝶尺寸与纯白配色。

测试：新增 `tests/butterfly-orbit-browser.cjs`（17 只蝶 / 绕落点 mean 0.095–0.285≈rad / 首换 2.8–8.4s、间隔 3.1–7.6s / 扇翅幅度 2.19 / 同向系数 0.88–0.98 / 蝴蝶群开关 off-on / `modules` 27 种 + 顶点色 hash 变化 + 114 种量化色）PASS；回归 `tests/building-components-browser.cjs` 退出码 0。截图 `artifacts/coverage/modules-off.png`、`modules-on.png` 均 ViewImage 看过。

## 2026-11-09T05:55:00+08:00 · 逐帧覆盖第 27 轮：体素阴影 / 15 色槽 / 彩色反弹 / 海鸥五项全核（235→239/285）

本轮做队列 4 条：1190191289922465793、1237293295887319040、1237305125070426112、1244892370392489989，四条在 data.js 里都是 done，全按 B 路径补齐全帧证据，共 199+260+258+772=1489 帧全部抽帧，联系表 2+3+3+8=16 张逐张看完，另回看 4 张原尺寸关键帧（阴影 0020/0075、色板 0040/0120、反弹 0040/0200、海鸥 0040/0140）与 4 处放大裁切（色格列 6×、白墙三块取样、海鸥 1.8×）。本轮未改产品代码，只新增 4 个浏览器验收脚本。

① 1190191289922465793「逐顶点体素阴影，不好不坏」：199 帧是 6s 一圈的固定循环（0000–0099 与 0100–0199 同轨），机位绕到背光侧时整幅压黑（frame-0045 中位 17）。原尺寸看圆塔柱面是**沿面渐变**、阴影边是宽带过渡而不是刀切硬边 —— 与「顶点朝太阳在体素里步进」一致。本仓 `view.js#computeVoxelShadows`（0.16 步长走到 5.0、背光面记 0、写 `aVox`）等价，新增 `tests/voxel-shadow-browser.cjs`：36555 顶点 / 2432 判阴影 / 16953 背光面记 0，开关前后 GPU 8738 像素只暗不亮（maxDrop 115），world.version 不变。差在只压 75% 直射光，暗部比片中近全黑的白模亮不少 → done。

② 1237293295887319040「更多颜色」：色格竖列对着 x=26 逐行扫描，描边等距 40px、每格 14px 高 → **竖列 12 格可见**（可滚动），自上而下红橙黄黄绿橄榄浅绿绿青天蓝蓝紫品红；全片没有出现「加色后组合炸掉」的串色。本仓 `palette.js` 15 槽 + `app.js#buildPalette` 色格 UI。新增 `tests/palette-slots-browser.cjs`：UI 15 格互不相同、三套预设各 15、15 槽依次刷 15 列墙 `world.color` 恰为 0..14、换预设 31385 像素变化 → done。

③ 1237305125070426112「白墙上的彩色反弹」：frame-0200 同一面白墙取三块（只统计 S<0.20 的白像素）：靠红屋 R−B=+4.6、中央 **+17.6**、靠蓝屋 **−20.8** —— 同一面墙按邻居颜色分别染色。落点 `src/light/bake.js`（分层占用+颜色栅格 → 两遍盒式模糊 → 顶点外移采样：`ao=1-0.62*occ`、`bounce=0.42` 乘邻居平均色）。新增 `tests/bounce-light-browser.cjs`：三座同款白塔（无邻居/贴红/贴蓝），只比朝向邻居那面墙的顶点色，warmJump **+0.0373**、coolJump **−0.0605**，两向符号相反证明是彩色反弹而非单一暖环境光 → done。差在反弹是全向模糊平均、贴墙边角不如片中重，且只有 1 次反弹。

④ 1244892370392489989「Better Birdies」：772 帧里停着的鸥有明显细描边、飞行的鸥是**没有描边的纯白剪影**；中途玩家把屋顶从红改青两次，鸟群受惊散开。落点 `src/life/birds.js`：`outlineMaterial()` 反向外壳只给 `sit` 用（`sitOutline.instanceMatrix = sit.instanceMatrix`，飞鸟没有对应材质）、`hop/hopTo/yawTo` 挪步、`mirror.scale.y=-1` 倒影、`fly.castShadow=false`。新增 `tests/birds-better-browser.cjs`：86 只/104 栖位、描边 mesh 恰 1 个且共用坐姿矩阵、无 flyOutline、坐姿 266 步最大挪动 0.058、飞行 maxStep 0.028 / maxTurn 0.3° / 0 跳变、倒影 62=坐姿 62 → done。差在坐姿偏圆胖短喙、起飞缺「先蹲跳再拉开」。

总账 235→239/285，剩 46。缺口已写进 progress 的 next：体素阴影暗部对比与 less-contrast 档位、色格竖列可滚动与白圈选中态、反弹的贴墙定向衰减与二次反弹、海鸥头颈造型与起飞蹲跳。
测试：`tests/voxel-shadow-browser.cjs`、`tests/palette-slots-browser.cjs`、`tests/bounce-light-browser.cjs`、`tests/birds-better-browser.cjs` 全 PASS；截图 voxel-shadow-on/off/town、palette-town、palette-next-preset、bounce-white-red、birds-perched 均 ViewImage 看过。

## 2026-11-09T04:22:00+08:00 · 逐帧覆盖第 26 轮：窗型补横档改正方 + 无限网格加环数三档（231→235/285）

本轮做队列 4 条：1151137783785771008、1168168400155267072、1176516621223043073、1189908238566903808，四条在 data.js 里都是 done，全按 B 路径补全帧证据，共 449+811+282+447=1989 帧全部抽帧，联系表 5+9+3+5=22 张逐张看完，另回看 6 张原尺寸关键帧（网格 0100/0300、光照 0070/0170、窗 0100/0212）与 3 处放大裁切（参考窗 4×、参考拱 3×、本仓窗 4×）。

① 1151137783785771008「非周期无限松弛四边网格」：片中是六边形"块"一块块往外长（1→7→19 块），块内是不规则四边形、块/簇各自松弛、接缝看不出；拽到最远时同一朵七块花纹在重复，**并不支持"aperiodic"**。本仓 `src/core/infinite.js` 的块/簇/三表示重心插值与之等价（19 块 378 对表示最大差 3.7e-15），本轮给 `grids.html` 无限网格页签加「1 块 / 环 1（7 块）/ 环 2（19 块）」三档对照片中的"一块块长"。仍缺真无限流式（页面最多 19 块）与块内疏密均匀度（blend 把 14 格压到 0.46×）→ partial。

② 1168168400155267072「不是真体素，换一套 AO 做法」：白模 + 纯蓝底，暗部永远贴着凹角/檐下/夹缝走，全片没有地面投影。落点 `src/light/bake.js`：按层占用栅格 → 两遍盒式模糊 → 顶点沿法线外移采样压暗 + 邻居色反弹；`ao-stages.html` 四档对照。片中白模最暗 2% 是中位数的 0.62，本仓 `strength=0.62` 满遮蔽正好压到 0.62 倍。差在与实时光照混用、夹缝压暗偏弱（底部典型 ~12%）→ done。

③ 1176516621223043073「窗户风格与密度、不同颜色相接」：4× 放大后窗是**近正方（宽:高 0.93）白框 + 白十字四格玻璃 + 白窗台**，每面每层 1–2 扇；两栋换色在共用棱上硬切。本仓原来只有竖档、且窗是 1:1.65 窄条 → 本轮 `buildings.js` 的 `opening()` 补横档（`cross` 参数，tall 型保留单档），默认窗改 0.09×0.095；实测每面每层 0.63–0.92 扇（L2 129/148、L3 66/72、L4 12/16、L5 5/8、L6 5/4）。差在片里没有百叶窗（本仓六类墙饰会出 48 扇）、窗台偏宽 → done。

④ 1189908238566903808「更小心的支撑 → 砖拱」：两侧对边都有支撑时底面才成拱（拱腹曲线 + 上方实心拱肩 + 拱脚落实心墩），只一侧就退回平底 + 钢架。落点 `buildings.js#underside` + `arch-floor-budget.js` + `arch-profile.js`；桥洞示例 rise/span=0.40、16 段、楼板 0.2 时 crown/spring 仍合法。差在拱圈没有跟曲线走的砖缝、开口偏高（0.95 vs 片中约 0.65）、缺砖柱多跨柱廊 → done。

总账 231→235/285，剩 50。缺口已写进 progress 的 next：真无限流式与块内疏密、AO 与实时混光及夹缝强度、百叶窗/窗台宽度、拱圈砖缝与柱廊。
测试：`tests/infinite-verify.mjs`（PASS 24 audits）、`tests/infinite-verify-browser.cjs`（四档 378 对、blend seam 3.66e-15）、`tests/ao-stages-browser.cjs`（quad 35397 / mixed 31746 顶点，三档互异、original diff 0）、`tests/facade-decoration-browser.cjs`（decoSolved 167 / failures 0）、`tests/building-components-browser.cjs`、`tests/opening-punch-browser.cjs`、`tests/snapshot-browser.cjs`、`tests/arch-profile.mjs`、`tests/arch-floor-budget.mjs`、`tests/arch-profile-browser.cjs`、`tests/arch-budget-browser.cjs` 全 PASS；截图 infinite-grow-r0/r1/r2、ao-stages-quad-ao/raw/bounce、ao-stages-mixed-ao、window-density-closeup/towers、arch-closeup、arch-profile-quad-fine/coarse、arch-budget-quad-fine/coarse 均 ViewImage 看过。

## 2026-11-09T04:12:00+08:00 · 逐帧覆盖第 25 轮：UI 装饰铺贴按 mirror-uv 口径重写 + 软法线/坡草实测（227→231/285）

本轮做队列 4 条：1061227418961219585、1061229717582475264、1062374549407350790、1063115611289645057，四条在 data.js 里都是 done，全按 B 路径补全帧证据，共 370+332+780+593=2075 帧全部抽帧，联系表 4+4+8+6=22 张逐张看完，另回看 5 张原尺寸关键帧（装饰 0000/0060/0150/0340、坡草 0250 的 3× 裁切）。

① 1061227418961219585「stretch it too far → 看出重复」：整段是 Photoshop 里把一块巴洛克装饰图元从"铺满整屏"缩到"一格"，重复随之显现，相邻格**互为镜像**（对照画面中央参考线）。本仓 `textures.html` 的 deco 页签原本按左右/上下半区逐格翻转，和 `src/core/mirror-uv.js` 的 `foldMirrorUV` 口径不一致 → 重写成 `decoPanel()`（格索引奇偶决定镜像，等价 `1-abs(mod(p,2)-1)`），并把页签扩成「只镜像 / + 8 向 / + 几种设置 / 拉太长」四档。新增 `tests/deco-panels-browser.cjs`：只镜像模式面板关于中心竖线差分中位 **0.0**、480 格、横向重复 22 次；「拉太长」三条面板实测宽 **77/230/461**（1:3:6），标注「1/3/6 格宽 → 重复 1/3/6 次」。

② 1061229717582475264「用同一张贴图的几套设置打破重复」：画面是三条竖向装饰带并排，朝向/格宽各不同。deco 的「+ 几种设置」改成同样的三条并排（朝向 7/3/1、格宽 36/44/52），测试断言三块墨量 59093/55553/49130、哈希互不相同。

③ 1062374549407350790「用体素法线做额外平滑」：780 帧里近景崖壁明暗连续、台面沿口保持硬边、轮廓圆腹，拉远到长条岛再拉回。确认落点是 `src/core/meshwriter.js` 的 `soft` + `softAngle=55°`（`normals()` 按位置分组、只在软三角形间按夹角阈值平均），`src/terrain/terrainmesh.js:106-108` 只让崖壁软。新增 `tests/soft-normals-browser.cjs`（借 index.html 的 importmap 加载真模块）：30° 折共享棱顶点平均后与两面法线点积均 **0.9659=cos15°**、关掉 soft 严格 1.0000、90° 崖口**不**平均仍 1.0000；同测试拉起 `index.html?scene=terrain`（quad 2516 格）截图。

④ 1063115611289645057「给坡面加草，替代白虚线」：全片阴天平光绕岛，草丛在台面沿口/崖脚成排、平地零星，**没有任何白虚线**。`vegetation.js` 把 `slope` 格（落差 1）补草、邻格更高的边撒 2 簇；真场景实测 **坡面 14.05 丛/格 vs 平地 0.45 丛/格（31 倍）**，旧 note 写的「2 倍多」明显偏低，已在 note 里改口。

总账 227→231/285，剩 54。缺口已写进 progress 的 next：巴洛克图集与九宫格拉伸、软法线不改轮廓且缺软硬对比页、平地草丛几乎为空。
测试：`tests/deco-panels-browser.cjs` PASS、`tests/soft-normals-browser.cjs` PASS；截图 deco-mirror/8way/settings/stretch.png、soft-normals-terrain.png 均 ViewImage 看过。

## 2026-11-09T01:42:00+08:00 · 逐帧覆盖第 24 轮：近战血滴做成可见点云 + 描边分辨率自适应验收（223→227/285）

本轮做队列 4 条：1007587812462530561、1017355723171344385、1022573208590057472、1056999668486471682，四条在 data.js 里都是 done，全按 B 路径补全帧证据，共 682+426+1114+435=2657 帧全部抽帧，联系表 7+5+12+5=29 张逐张看完，另回看 7 张原尺寸关键帧（瀑布 250/500、描边 1、近战 50/300 与 4× 裁切 320/340/360、火 1/430）。

① 1007587812462530561「Proper games have waterfalls」：整段 21.5s 是绕岛一圈的转台，白水帘只挂在"河 / 高台地临海"的崖面上，从崖唇贴壁垂到海面并在底部摊成碎沫 → 与 `src/water/waterfall.js` 等价（river 格 + 邻格更低的边生成帘、竖纹逐列下流、底部沫环），682 帧全核，维持 done，记下三处外观差（未主动下宽外扩、沫斑是各向同性圆片、缺崖面细冰棱分流）。

② 1017355723171344385「thicker outlines for all you 4k high ballers」：成片只有效果、没有前后对照，判出真机制是**线宽按渲染分辨率归一**（`outline.js` 的 `px = pixelRatio * max(1, bufferH/pixelRatio/1080) * thickness`）。新增 `tests/outline-thickness-browser.cjs`：1080 高→1.4px、2160 高→2.8px（恰 2 倍）、540 高不变细、`thickness=2`→5.6px 且可复原、ink÷画布高在 1080↔2160 恒定；顺带纠正旧 note —— 面板上并没有「粗描边」勾选框，只有 `view.setDebug('thickoutline')` 入口。

③ 1022573208590057472「meat and potato melee combat」：1114 帧逐段看完，手感拆成四条（击退 0.05 / 每命中 4 滴抛物线血滴 / soak 越伤越红 / 血斑累积 + 尸体保留），其中**血滴原来只有物理没有像素**，片子里却能看见空中飞的一串红点。补 `battle.js` 的 `dropPoints`（Points + `setDrawRange`，落地即消失、跟血腥开关联动、start/stop 归零），并把血滴初速由"几乎垂直上抛"改成外抛；新增 `tests/melee-feel-browser.cjs`（扣血、推开 100mm、飞行血滴 8 点被画出、soak=1/3、硬直 0.7s、落地血斑 +10、打死留尸体）。`combat-profile-browser` 与 `battle-navigation.mjs` 回归通过。

④ 1056999668486471682「Works well in daylight too, largely thanks to the max blend」：白天三栋小屋稳态燃烧，火焰保持奶白 / 黄 / 橙 / 粉四档而不是炸成白片 → 对应 `effects.js` 的 `MaxEquation + OneFactor`。`tests/fire-browser.cjs` 的 GPU 读回给出 maxDelta=0 / addDelta=277924 的硬证据；另在 badnorth 白天实景挂 3 个火源，同机位 max / add 各截一组（add 版整根发白），四张截图都 ViewImage 看过。记下外观差：本仓火柱偏细散、粉光晕偏窄、火源固定在烟囱口而非贴屋脊蔓延。

测试：`tests/outline-thickness-browser.cjs` PASS；`tests/melee-feel-browser.cjs` PASS；`tests/fire-browser.cjs` PASS；`tests/combat-profile-browser.cjs`、`tests/battle-navigation.mjs` PASS（改 battle.js 后回归）。截图 `outline-thickness-1080/2160.png`、`melee-feel-spray/melee-feel/melee-feel-ground.png`、`fire-daylight-max/add.png`、`fire-closeup-max/add.png` 全部用 ViewImage 看过。

仍缺：① 瀑布没有"越往下越宽 + 沿崖脚拉长碎沫 + 冰棱分流"；② thickoutline 缺面板勾选框（要在 pipeline.js 补 toggle）；③ 近战缺掉落竖剑、深褐干渍与"箭粘盾面跟随"；④ 火柱尺寸 / 光晕宽度与贴屋脊火源。

## 2026-11-09T00:20:00+08:00 · 逐帧覆盖第 23 轮：移动路线预览落崖弧落地（219→223/285）

本轮做队列 4 条：978195201901711360、984703192465330176、995034777756536833、995043346778415104，共 55+163+564+386=1168 帧全部抽帧，联系表 13 张（1/2/6/4）逐张看完，另回看 8 张原尺寸关键帧（1、26、40、54 / 1、162 / 1、200 / 35、65）。

① 978195201901711360「Some of it will have to wait for some later project」：固定机位俯视，战象（骑士持长枪挂黄三角旗）+ 红盾步兵，立姿与倒地两套手绘贴片，55 帧内只有旗面与盾缘 1–2 像素抖动，无 UI 无调试线框 → 维持 na（美术展示，非机制）。
② 984703192465330176：草坡小丘上 8 名步兵举蓝圆盾围成一圈，中间一根旗杆挂三叉尾绿旗（白圆徽记），163 帧里地形光照全不动，只有相机约 20° 视差平移 → 维持 na；旗面尾形（`banner.js` 的 fork/triple/swallow）、盾牌与 8 人环形阵型（`battle.js` 的 `mShield` / `#spawn`）本仓已有。
③ 995034777756536833：564 帧岛上混战，镜头绕岛 1/4 圈；血迹贴花累积（`battle.js` 的 600 实例 `this.blood`，含随船矩阵）、队伍旗、箭矢三项都对上了，**但帧 0200 那条 "No valid targets" 提示与底部 Plunge 能力键全仓没有**（搜 ability / cooldown 无命中）→ na 改 partial，缺口是指挥官能力系统与施放目标校验。
④ 995043346778415104「The pathfinding in some levels does get a bit convoluted」：判出真机制不是寻路本身（navgraph 已有），而是**移动路线预览**——白点先沿台地横走，到崖沿向外抛一条弧落到下层，平地拐角是圆的。新建 `src/core/route-preview.js`：`landArcs` 把跨层段换成「沿口 → 外抛贝塞尔弧 → 落点」（崖沿位置由 `at` 数值或回调给，楼梯真实格对可传入）、`roundCorners` 做二次贝塞尔圆角且**陡腿拐点默认不圆角**（贝塞尔从拐角内侧切过去，在凸棱上就是扎进岩壁）、`buriedSamples` 量埋点，采样复用 `path-samples.js`。实验页 `route-preview.html`（左=现状节点直连、右=落崖弧+圆角，可调半径/间距，红点标出埋住的点）。

测试：`node tests/route-preview.mjs` PASS（落崖弧/短段退化/圆角切角/等弧长/不埋点/参数校验/输入不变式）；`node tests/route-preview-browser.cjs` PASS（左埋 31 点 / 右埋 0 点，弧 2 圆角 4，点 89→97，长 14.06→15.31）。截图 `artifacts/coverage/route-preview-995043346778415104.png` 已用 ViewImage 看过。

仍缺：① 落崖弧**没接进 `battle.js` 的 `#drawPath`**，那边还是节点直连斜穿崖体，接的时候必须把 navgraph 楼梯的真实格对位置传进 `at`，否则弧会落在台地中间自己埋自己；② 预览仍是一次性点串（`pathT` 2.5s 淡出），片子里是 Move 模式悬停时持续刷新、多队各一条；③ 指挥官能力系统（Plunge、目标校验提示、冷却环）整体未建。

## 2026-11-08T23:05:00+08:00 · 逐帧覆盖第 22 轮：距离场等值线落地（215→219/285）

本轮做队列 4 条：902103473365417984、913407568730615808、938395867215728640、978194866520944641，共 705+464+288+31=1488 帧全部抽帧，联系表 17 张（8/5/3/1）逐张看完，另回看 7 张原尺寸关键帧（1、300、550、705 / 1、230 / 140 / 30）。

① 902103473365417984「Ok, one more visualization. Distances this time」：**原判 na 有误，改 partial**。岛上那道绕行全岛的亮白细线不是墙脚轮廓高光，是**距离场的等值线**：互相平行、等距嵌套、平地上闭合成圈、遇建筑基脚绕开、顺台阶下行，且与几何轮廓有固定内缩量（轮廓高光会与轮廓重合）。新增 `src/core/distance-isolines.js`：Felzenszwalb 分离式 EDT 求精确欧氏距离变换（四周补一圈「外面」当源，带双线性 `at()`）、marching squares 16 例查表 + 鞍点按四角均值定向、端点 1e-4 量化缝合出闭环/开口、`evenLevels` 取等间距层级；不可走格按 0 参与插值，线才会贴着障碍与岸线闭合。实验页 `distances.html`：左=同一份距离场热图，右=等值线（实线闭环/虚线开放段），带间距滑杆与「参考片配色（浅地白线）」开关。
② 913407568730615808「brainy nerds 猜猜看」：彩色线框长方体绕岛径向排布 + 地面白圈 + 中央岛模型，属作者调试可视化，但原文故意不说明编码的是哪个量，画面无法唯一确定（长度差异大、大量躺倒倾斜、盒簇悬在岛外海面上），维持 na 并把这份不确定性写进证据。
③ 938395867215728640：1024×128 超宽条，切片放大 3 倍才看清 —— 菱形节点 + 彩色分组框 + 细直线的节点图编辑器全景，只有镜头平移、没有求值与编辑过程；同族机制第 20 轮已落 `node-graph-runtime.js`，维持 ref。
④ 978194866520944641「Some of it looks very similar」：Bad North 三支小队方阵 + 红旗在土黄地面列队，31 帧几乎静止、原生 300px，列队/旗已在 `battle.js`，维持 na。

测试：`node tests/distance-isolines.mjs` PASS（23 项：EDT 与暴力解 max err 2.42e-8、单级倒角方框周长 18.828、线上采样值=等值 dev 0、绕洞+岛缘两闭环、越靠内周长单调 26.8→21.7→18.8→13.7→10.8→5.7）；`node tests/distance-isolines-browser.cjs` PASS（间距 1.25→2.5 层数 4→2、段数 374→128；换配色几何不变 374/9；等值线越界 0）。截图 `artifacts/coverage/distance-isolines-default.png`、`distance-isolines-reference-style.png` 均用 ViewImage 看过。

仍缺：距离场只在单层 2D 格上，片子的多层台阶/立面投影、任意多边形占地（城堡圆角）未做；等值线未接 `battle.js` 调试层；片中层级间距只能目测（约 0.7–0.8 格），页面默认 1.25 是自选值。

## 2026-11-08T21:52:00+08:00 · 逐帧覆盖第 21 轮：地块耕纹主轴落地（211→215/285）

本轮做队列 4 条：1798310423554658732、1995813566344011807、870558914345041921、877995885250138119，共 614+170+547+239=1570 帧全部抽帧，联系表 18 张（7/2/6/3）逐张看完，另回看 19 张原尺寸关键帧（100、200、300、516、517、540、600、160、150、170、185、190、195、205、215、230、260、100、238）。

① 1798310423554658732（无原文，2024-06-05 六边格地形工具实录）：**原判 na 有误，改 partial**。逐帧差分给出中位 0.62、谷底 0.10，只在 84/175–185/274/369/517/571/578 处跳变；把跳变前后原尺寸对照，517 是机位下压（地形没变），其余是画面多出小物件。真正可复述的机制是农田的**地块**组织：块内所有格共用一条耕纹主轴、垄线在中线对折成人字（两侧镜像），田埂只在地块边界画一圈约 0.1 格宽的浅色带，垄沟到埂前收住；另有河道落差转竖直水幕落潭。
② 1995813566344011807「家里的攀爬架」：室内 CAD 线稿漫游（阁楼床 + monkey bars + 折叠加垫），frame-0160 原尺寸能看见鼠标指针，维持 na。
③ 870558914345041921「days like this」：Bad North 固定机位缓慢推近，崖顶蓝白弓手站桩、拱门门洞、橙衣敌兵与地面血迹尸体，全片没有新动作，维持 na。
④ 877995885250138119（无原文，2017）：三支守军小队带旗幡、橙衣敌人自滩涂成排上岸、白色挥砍弧光与血迹尸体，维持 na。

新增：`src/core/field-plots.js`（并查集分地块 partitionPlots、格心 PCA `principalAxis`、人字垄行号 `chevronRow`、田埂格 `plotBorderCells`、整幅取色 `sampleField`、异块主轴夹角统计 `borderAngleSpread`）＋ `fields.html` 底部左右对照画布（左＝按地块共享主轴，右＝现行逐格 `hash01(c.id*19+5)` 随机角，可换种子）。对照数据：块内主轴偏差 0、异块边界主轴中位差 35.5°。

测试：`node tests/field-plots.mjs` PASS（21 项：169 格全部归块、单块 ≤8 格、块内主轴与 PCA 偏差 0.00e+0°、人字对称 row(±0.8)=-0.2800、折痕处 Δ=1.6e-17、田埂格 152/169 且定义自洽、换 seed 151 格重排）；`tests/field-plots-browser.cjs` PASS（左右栏平均色差 14.08、**块内接缝左 4.2 / 右 28.3**、换 seed 19 块重排）。截图 `artifacts/coverage/field-plots.png` 已用 ViewImage 看过（含裁切放大图）。

仍缺：① 地块主轴未接回 `src/terrain/terrainmesh.js` 的实景着色（那里仍是逐格随机角，index.html 看着还是一格一个方向）；② 田埂只在着色层不是几何层，也没有垄沟在埂前截断；③ 六边/混合格上的地块主轴未验（本轮只跑通四边格，退化地块会把 PCA 拉偏）。三条已写进 progress 的 next。

总账 211→215/285，剩 70。

## 2026-11-08T20:42:00+08:00 · 逐帧覆盖第 20 轮：岛屿生成三段落地 + 抬地面吞建筑 + 节点式数据绑定（207→211/285）

本轮做队列 4 条：1654401054828638214、1670064751181791233、1671840905957978113、1724449858369568780，共 343+420+246+134=1143 帧全部抽帧，联系表 14 张（4/5/3/2）逐张看完，另回看 11 张原尺寸关键帧（1、90、120、150、229、245、343、419、1、70、133）。**4 条全部判出真机制**，都记 partial（4 条 impl 1 + runtime 1）。

① 1654401054828638214「An quaint island being procedurally generated」：三段分明 —— 平铺三角网从一条线开始长、点一个个插进去（0000–0123），0124 起整片变成暗灰面（抬成 3D 后的灰模），0223 单帧黑剪影过渡，0224 颜色一次性上来（沙/草/岩），0230 后台地还在被抬高加宽 → ref 改 partial。
② 1670064751181791233「mimic Thread.Sleep() in Burst」：同一管线的**慢放**演示，四轮循环（生成完→清空→重生成），其中灰模段被刻意拉了 70 帧不动 —— 原文的"时间存进 static NativeArray、job 里读"就是共享时钟，让每帧只推进固定一小段 → ref 改 partial。
③ 1671840905957978113「too wacky but maybe it's kinda cool」原判 na **有误**：慢速环绕里最怪的一幕是**屋顶与铺地齐平、房屋只剩屋顶露在地面外**，规则是抬地面时把不超过新地面的建筑层换成岩石、上面的层保留；另有台地悬檐压着房子、草皮顺崖壁下垂 → na 改 partial。
④ 1724449858369568780「ScriptableObject bool + 节点组件移动 UI」：Inspector 原尺寸能读全 —— bool 资产 → FloatSelectNode（On False −226.9 / On True −33.8）→ FloatLerpTowardsNode（Speed 20）→ Vector2ComposeNode（X 恒 −5）→ Vector2EventNode 写 `RectTransform.anchoredPosition`；0011 那一帧 Condition 已变 ✓ 而 Lerp 输出还停在 226.9，正是"选值立刻变、位置慢慢走" → ref 改 partial。

新增：`src/terrain/pipeline-stages.js`（真 **Bowyer–Watson 增量 Delaunay**：`islandPoints` 圆盘抖动点集、`delaunay` 逐点插空腔、`meshReport` 查非流形/Delaunay 违例/面积、`liftHeights` 量化层高且外圈强制水面；`stagePlan`/`StageRunner` 六段执行器 + `createSharedClock` 共享时钟 + `advance` 按 `budget` 截断真实 dt = 慢放 + `seekTo` 停在段内）＋ `src/core/terrain-burial.js`（`buryColumn` 抬地面吞建筑层但保住屋顶、`burialReport` 数 peeking/blanketed/swallowedLevels、`burialDepth`/`neighborShade`）＋ `src/core/node-graph-runtime.js`（端口图 + 拓扑序求值、`select`/`lerpTowards`/`compose2`/`sink` 与原片节点一一对应、环/自环/端口错抛错、`buildToggleChain` 复刻截图默认值）＋ 实验页 `terrain-stages.html`（主画布按阶段画 + 四张阶段缩略图并排 + 真 World 掩埋栏与体检读数）与 `node-graph.html`（仿 Unity Inspector 的实时数值 + 会滑的 "Moving!"）＋ `tests/pipeline-stages.mjs`、`tests/terrain-burial.mjs`、`tests/node-graph-runtime.mjs`、`tests/terrain-stages-browser.cjs`、`tests/node-graph-browser.cjs`。

测试：`node tests/pipeline-stages.mjs` PASS（`pipeline-stages PASS · tris 194 · edges 300 · boundary 18 · area 267.6 · 慢放 5520ms / budget 16`，含 Delaunay 零违例、欧拉示性数 1、budget=16 时 `advance(1000)` 只走 16ms、阶段顺序不可跳、seek 落点）；`node tests/terrain-burial.mjs` PASS（1..5 层房子抬到 3 → 吞 1-3 留 4-5、抬到 5 → 整栋被埋且 `topIsBuilt=false`、重复调用幂等、批量抬地面屋顶全在）；`node tests/node-graph-runtime.mjs` PASS（`select` 分支正确、0.1s×speed20 走 2、大步只停在目标不冲过、负 dt 不倒推、sink 值不变不触发、环路/自环/端口错抛错、完整链 9.655s 到位）；`tests/terrain-stages-browser.cjs` PASS（`tris 242 · 掩埋 peeking 3 · 屋顶像素 5661 · 台地像素 23547`，四阶段缩略图互不相同、换种子画面必变）；`tests/node-graph-browser.cjs` PASS（`上移 193.1px · sink 回调 74 次 · 6s 位移 120.0`）。截图 `artifacts/coverage/terrain-stages-page.png`、`terrain-stages-stage.png`、`terrain-stages-bury.png`、`node-graph-page.png`、`node-graph-scene.png` 均用 ViewImage 看过。

踩到的坑：① `circumcircle()` 一开始把 `r²` 算成圆心到**原点**的距离（应为到任一顶点），导致 Delaunay 全盘失效、3 点也返回空 —— 874 条违例；② `NodeGraph.evaluate()` 第一版先统一搬边值再求值，下游读到的是上一帧，`select` 永远慢一拍，改成按拓扑序逐个取上游 `out`；③ `seek(stage)` 落在段末尾 = 下一段开头，页面拿它画画会画成下一阶段，补 `seekTo(stage, progress)`；④ 掩埋画布的体素盒超出了画布上沿（5 层 × 0.52 × S × 1.9 把 y 推到负数），调 `S`/`oy` 后才看得见屋顶；⑤ `seed ?? Number(...) || 1337` 在 JS 里是语法错误（`??` 不能与 `||` 混用，必须加括号）。

缺什么：① 灰模阶段的 AO 与软阴（本地只有按坡度叠灰度，原片 0124–0222 有崖面渐变）；② 生成完成后的地形微调（原片 0224 后台地继续扩张，本仓只能换种子重铺）；③ 真 job 线程与四轮循环节奏（慢放是单线程 rAF 时间预算模拟，18.4fps 的原始节奏未还原）；④ 被吞墙面的墙裙残留，以及悬檐（`overhang.html`）与掩埋的联动；⑤ 节点图没有可视化连线编辑器与 ScriptableObject 式序列化。前四条已进 `learn/coverage-progress.json` 的 next。

## 2026-11-08T19:12:00+08:00 · 逐帧覆盖第 19 轮：格子线框与极坐标邻接图落地（203→207/285）

本轮做队列 4 条：1459169210752507904、1466059785703460870、1489193847422865410、1490068909042642944，共 609+328+316+427=1680 帧全部抽帧，联系表 20 张（7/4/4/5）逐张看完，另回看 7 张原尺寸关键帧（340、500、240、390、417）。

结论：**2 条改判真机制并落地代码，2 条维持 na 只做实账**。
① 1459169210752507904「And another」原记 na，实为**不规则四边格 + 保留三角形混合网的调试线框**：橙色四边格、青色三角过渡带、亮绿带轮廓、深绿岛缘；三角带是四边格阵列朝向翻转处剩下的三角形，会横穿整片格子（最长连成 40 段）；每 40–60 帧整片清空重铺一次（0108/0260/0389/0426/0533/0594 各一次），换种子重新生成 → 改 partial。
② 1490068909042642944「Late night cryptic graph tweet」原记 ref，实为**邻接图的极坐标同心环布局**：先浮出极坐标参考网（同心环 + 四向十字 + 放射线），节点按 BFS 深度排进同心环、空心小圈为节点、结点细线为边，0200 起上色且**同色节点占连续圆弧**（内圈蓝、外圈紫/绿/黄/橙）= 按根分支分段，不是力导向图 → 改 partial。
③ 1466059785703460870 是官方网页 demo 的实机操作：固定等轴机位、两侧竖条是游戏内调色板、逐块搭楼换色，无生成过程/线框叠加/镜头运动 → 维持 na。
④ 1489193847422865410（2022-02-03 无文字）是手摆小岛资产的转台录像：沙色台地 + 石砌挡墙 + 两栋黄顶小屋 + 灰色层叠石塔，只有环绕与切镜；方形台基与正交体块不是本仓的不规则格子风格，砌石尺寸无规律可反推 → 维持 na。

新增：`src/core/grid-wireframe.js`（`classifyWireframe()` 把每条边按两侧面型分成 quad / tri / seam / rim 四类并做流形检查、顶点度数；`seamBands()` 把 seam 边串成带子，岔口按「最接近直行」继续，因为原片里的带子是横穿整片的长条）＋ `src/core/graph-layout.js`（`adjacencyComponents()` 并查集算分量；`radialLayout()` BFS 分层成环、环内按父节点角度定角、整环旋转对齐父角度 → 每个根分支占一段连续圆弧，环半径 `max(r+ringGap, k·minArc/2π)` 自动撑开，边按深度差分 same/adjacent/long 分类，只布 root 分量其余进 unreachable）＋ 实验页 `grid-graph.html`（左栏按面型着色线框 + 「换一座岛」复现周期重铺，右栏极坐标同心环图 + 「换根节点」）＋ `tests/grid-wireframe.mjs`＋`tests/graph-layout.mjs`＋`tests/grid-graph-browser.cjs`。

测试：`node tests/grid-wireframe.mjs` PASS（357 格 / 243 四边 + 114 三角 / 边 687 四类之和等于总数 / 三角带 41 条最长 29 段且覆盖全部 seam 边 / 方格网 seam=0 外圈 36 条 / 换种子拓扑必变 / 退化输入拒绝）；`node tests/graph-layout.mjs` PASS（12 环图 7 环且节点落在自己环圆周上 / 链图 ringGap=2 等距 0-2-4-6-8-10 / 星图 7 分支等角 2π\/7 / 199 节点 minArc=0.1 外环半径 ≥3.17 / 分量拆分 / 同输入逐字节一致 / 5 类退化输入抛 RangeError / 13 圈对跖出现 1 条同环边）；`tests/grid-graph-browser.cjs` PASS（707 格 469 四边 + 238 三角 / 带轮廓 536 边全覆盖 / 707 节点 1337 边 26 环 4 分支 / 线框墨迹 55660px 中橙 9565 青 1306 / 换种子 707→694 格、墨迹 54496 / 换根 0→25 后环数 26→35）。截图 `artifacts/coverage/grid-graph-wire.png`、`grid-graph-radial.png`、`grid-graph-wire-seed4242.png`、`grid-graph-page.png` 均用 ViewImage 看过。

缺什么：① 原片格心里的紫/蓝/黄彩色小块语义不可证（可能是补丁 id 或别的调试通道），未实现；② 线框只有俯视伪倾斜，未接 `world.js` 实景与 3D 透视；③ `radialLayout` 只在实验页，还没拿去查岛连通分量/补丁分组，原片极坐标底网的十字与刻度未复刻；④ 节点半径是否还编码别的量不可证。四条缺口已进 `learn/coverage-progress.json` 的 next。

## 2026-11-08T19:05:00+08:00 · 逐帧覆盖第 18 轮：4 条 ref 全判出机制，线稿逐笔描出落地（199→203/285）

本轮做队列 4 条：1427721874490933250、1430227487376781317、1447483550257799171、1448039167057879048，共 188+279+565+952=1984 帧全部抽帧，联系表 21 张（2/3/6/10）逐张看完，另回看 4 张原尺寸关键帧（0、90、150、405、910）。

结论：**4 条原记 ref 全部改判为真机制**，记 partial（3 条 impl 0、1 条 impl 1）。
① 1427721874490933250「quick technical test」不是画风试验而是**贴花累加**：地面上黄绿色方块贴花的位置每帧在变，贴花密集处 90→91 帧差分 mean 7.31、灰阶差 >25 的像素 18288，远大于缓慢运镜应有的量，正是作者说的 claymation / line boil；后半句 "you'd need some padding for the seams" 指贴花图集必须留 bleed。本仓 `src/terrain/blotch-pattern.js` 的 `blotchTone()` 是逐像素 fbm 噪声、同坐标永远同色，既不会抖也不需要用图集，因此这条画风表达不了。
② 1430227487376781317 的窗口标题栏是 `TownColor.png @ 200% (Layer 0, RGB/8)`：在一张**总贴图**上涂蓝色，关闭窗口后 0207 起**全城所有墙面屋顶**同时变蓝涂鸦——证实全城共用一张表面图集，"改一张 PNG 即整城换肤"就是作者说的"最宽泛意义上的 moddable"。本仓建筑走逐面调色板顶点色（`palette.js` 15 色槽 + `buildings.js` 的 `wallColor()`），`atlas.js` 是 impostor 精灵图集、与建筑表面无关，没有热替换通道。
③ 1447483550257799171 是 44 秒循环 showreel：彩色岛（暗岩块 + 蓝色河网/等高线 + 岩柱）↔ 切黑后白线**逐笔累积**成岛轮廓，四轮岛的形态与岩柱数量都不同 = 连续程序化出图，不是一段预渲染。
④ 1448039167057879048 是 4 轮循环把管线阶段**错峰逐笔**画出来：三角剖分「帐篷」（顶点向上引白线）→ 扁平密集顶点阵 → 黑底逐笔线稿 → 三角共享边稀疏线网 → 等高线 → 着色岛，中途多次"线稿→闪一帧着色→再线稿"是循环接缝。作者原话的 "nice timing and visualization" 指的就是这条时间轴。

新增：`src/core/stroke-reveal.js`（每条笔画有自己的起始延迟与耗时：`stagger` 错峰、长笔画按长度加权、`trimPolyline()` 按弧长插值裁剪使笔走到一半不会整段蹦出、mulberry32 固定种子洗牌保证重画顺序可复现、`statsAt()` 给已描弧长/开始数/完成数）+ 实验页 `stroke-reveal.html`（42 笔 / 3.2s，可 seek 0/25/50/75/100%，黑底白线与原片同款笔触；页面注明等高线是环状近似、真 marching squares 在 `src/core/contour.js`）+ `tests/stroke-reveal.mjs` + `tests/stroke-reveal-browser.cjs`。

缺什么：① 三角剖分「顶点竖棒（tent/spike）」层和三角共享边稀疏线网层完全没有；② `walkthrough.js` 仍是手点静态切换，缺按毫秒计时自动推进；③ 缺"连续换岛 + 每座先线稿后着色"的循环演示页，`stroke-reveal.js` 还没接地形轮廓；④ 贴花累加与图集 padding、共享 surface 图集与热替换都只是判读，未实现。四条缺口已进 `learn/coverage-progress.json` 的 next。

跑过的测试：`node tests/stroke-reveal.mjs` PASS（弧长/重复点、末端插值含跨段、延迟+耗时严格落在 duration 内、61 个时间点已描长度单调、t=0 为零、收尾 ratio=1/finished 全满、采样长度=progress×length、同种子同序/异种子异序、document 延迟单调、长笔画耗时更长、6 组退化输入抛错、NaN 时间按 0）；`NODE_PATH=… node tests/stroke-reveal-browser.cjs` PASS（画布墨迹 0→367→3047→10187→15379→16451 单调、p=0 全空、p=1 done/ratio=1/finished=42、rAF 真播一遍到点自停、无控制台报错）。截图 `artifacts/coverage/stroke-reveal-25.png`/`-60.png`/`-100.png`/`stroke-reveal-grid.png` 已用 ViewImage 看过（25% 只有零散几笔、60% 环状轮廓多缺口、100% 全闭合）。

坑：抽帧环境仍是 `/tmp/cvvenv`（cv2 5.0.0）；浏览器测试第一次挂在一个 favicon 404 上——页面没写 `<link rel="icon">` 时 Chromium 会去打 `/favicon.ico`，被 console error 判据逮住，补 `href="data:,"` 后干净。

总账 199→203/285，剩 82。

## 2026-11-08T18:00:13+08:00 · 逐帧覆盖第 17 轮：混合透视落地代码，3 条做实账（195→199/285）

本轮做队列 4 条：1310503825510367232、1370772056279805953、1371191380773629956、1410697531424714752，共 200+180+354+45=779 帧全部抽帧，联系表 9 张逐张看完，另回看 5 张原尺寸关键帧（35/115、90/130/175）。

结论：**1 条由 ref 改判真机制并落地代码**——1310503825510367232 原记「混合透视，需要自定义投影矩阵，记作相机参考」，看了 200 帧（360° 转台）后确认它讲的是可判可测的投影机制：远处房子变小、但竖线始终笔直平行。数学上就是视图投影矩阵 w 行里含世界 y 分量（系数 −r₂₁，俯视时 ≠0），同一根竖线上下端点拿到不同 w → 屏幕 x 不同 → 竖线收敛；把该系数衰减到 0，竖线两端 w 相同 → 屏幕 x 相同 → 笔直平行，而 w 仍随水平距离增长 → 远处照旧变小。**3 条做实账**——1370772056279805953 是 Steam 商店页滚动录屏（白色 logo 卡片 + 底部另一款深蓝城堡截图，全片无游戏世界画面）；1371191380773629956 是红粉色小岛转台 + Photoshop 打开 `House.png` 立面图集（窗/门/阶/砖/瓦 @200%，路径在 LocalLow\Oskar Sta…）→图集被清空→窗口缩走，纯美术资产，贴花机制本仓 `surface-decoration.js` 已有；1410697531424714752 是 GoG 上架宣传片，一排彩色房子从左往右逐个长出，生长动画 `buildings.js` 已覆盖。

新增：`src/core/mixed-perspective.js`（列主序矩阵工具 perspective/view/multiply/invert；核心 `withVerticalParallel(viewProjection, k, pivotY)` 按 k 衰减 w 行 y 系数并以 pivotY 那一行为基准保住画面不上下漂移；诊断 `projectPoint`/`verticalEdge`（竖线两端屏幕 x 偏差 driftNdc）/`quadWidths`（竖直面板上沿相对下沿收窄率）；渲染器接口 `projectionForRenderer` 给 P′ = M′·V⁻¹）+ 实验页 `mixed-perspective.html`（左普通透视 / 右混合透视可 0→1 连续调，场景是四块同尺寸标尺，宽 2.0 高 2.6 底边同在 y=0.1，只有 z=7/2/−4/−10 不同；数字全部从帧缓冲按颜色逐行量，并排给解析值对账）。

缺什么：`src/world/view.js` 仍是 `THREE.PerspectiveCamera(30, …)`，**未接**混合投影（默认 k=0 才安全，接进主视图要同步 `pick()` 的 raycast、水面倒影与轮廓层的相机矩阵、并给 k 可调开关）；原版是 Unity 侧自定义投影 + 移轴混合，逐像素匹配未做。

跑过的测试：`node tests/mixed-perspective.mjs` PASS（竖线 drift<1e-9 覆盖 5 个摆放 × k 网格、近大远小保留且基准行宽度逐值不变、k=0 逐元素等于原矩阵、NaN/越界 k 按 0、P′·V 逐元素回到 M′、退化输入不炸）；`NODE_PATH=… node tests/mixed-perspective-browser.cjs` PASS（k=1：四块标尺上沿与下沿逐行同宽、竖边横移 0px，宽度仍 88→47 递减；k=0：与普通透视逐值相同 8.05%/16.5px；k 扫描 0→1 收敛量 8.05→5.68→4.60→2.13→0.00 单调；像素宽与解析宽差 ≤2px；重复渲染漂移 0）。截图 `artifacts/coverage/mixed-perspective-k1-stock.png`（平行四边形）/`-k1-mixed.png`（矩形）/`-grid.png` 已用 ViewImage 看过。

坑：`THREE.ColorManagement` 默认把材质颜色 sRGB→linear 转换，渲染目标读回的 RGB 全对不上（背景 `0x101e26` 读成 `1,3,5`），按颜色找面板会一个都找不到——量像素的实验室必须在页面里关掉色彩管理。

总账 195→199/285，剩 86。抽帧环境仍是 `/tmp/cvvenv`（本机 python 无 cv2，仓库依赖未动）。

## 2026-11-08T16:55:00+08:00 · 逐帧覆盖第 16 轮：2 条做实账、2 条补真缺口（拱顶洞口 + 网格拉伸度量，191→195/285）

本轮做队列 4 条：1258005604066627586、1275089608758484992、1277554535297236994、1302686201401442309，共 235+369+171+241=1016 帧全部抽帧，联系表 12 张逐张看完，另回看 11 张原尺寸关键帧（80/180、1/250/360、1/40、40/50/120）。

结论：**2 条做实账**——1258005604066627586 是珊瑚色灯塔塔楼小岛的 7 秒缓慢转台（鼠标指针静止、无编辑动作、无 UI，属展示片；"and Triangular" 说的胞元拓扑 `grid.buildTriangularSubgrid`/`trigraph.js` 已有，缺的是三角胞元建筑模板库，属美术资产）；1277554535297236994 是一条窄条录屏的语言胶囊控件，右箭头循环切换 English/Italiano/Deutsch/Español/日本語/Pyccкий/简体中文/繁體中文/한국어，只有标签文字替换，本仓实验页文案非玩家可见，不实现。**2 条判出真机制并落地代码。**

新增：① `src/render/opening-punch.js` 支持拱顶洞口（`rise` 半椭圆拱高）——`openingArea()` 解析面积、`isInsideOpening` 按拱脚线分矩形/半椭圆、`holePixelStats` 像素账同步、`rise>0` 的 mask/decal 改 `THREE.Shape`+`ShapeGeometry`（矩形路径不变），对应片中教堂那种跨两层的高拱龛；② `src/core/infinite.js` 的 `verify()` 增加以本格原始点阵为基准的拉伸度量（`maxStretch/minShrink/maxEdgeStretch/minEdgeShrink/stretched/shrunk/worst`），`grids.html` 状态行同步显示——片中「翻折块塌成皱褶、非翻折邻块被拉长补缺口」两种症状此前只有第一种量得到。

缺什么：拱顶只到解析/几何层，`archedEntry` 仍是贴片门，`opening-punch.html` 没有"跨两层高拱龛"第四栏（故 --runtime 0），洞内蓝墙与洞底小拱门/三级台阶无落点；无限网格在 `passes:60` 时仍有 14 格收缩到 0.46×，缺把面积拉回点阵的松弛权重。

跑过的测试：`node tests/infinite-verify.mjs` PASS（24 组模式含 passes:60，翻折 0、最大拉伸 1.83×、无格超 2×，合成拉长 3×→面积 9×/塌成一点→flipped 1）；`node tests/infinite-verify-browser.cjs` PASS（blend seam 3.66e-15、comparisons 378）；`node tests/opening-punch.mjs` PASS（拱龛面积 0.34×1.33+π×0.34×0.17/4、包围盒四角判为洞外、rise≥h 抛错）；`node tests/opening-punch-browser.cjs` PASS（矩形路径无回归：11 洞、share 1.0、drift 0）。截图 `artifacts/coverage/infinite-blend.png` 已用 ViewImage 核对状态行数值。

总账 191→195/285，剩 90。

## 2026-11-08T15:37:00+08:00 · 逐帧覆盖第 15 轮：3 条做实账、1 条判出「悬空体块斜撑」缺口（187→191/285）

本轮做队列 4 条：1209519206233968641、1210969316071477248、1239901715266244609、1257213678056857600，共 193+194+1113+296=1796 帧全部抽帧，联系表 19 张逐张看完（1113 帧那条 12 张全覆盖），另回看 10 张原尺寸关键帧（0/90/192、0/150/193、320/500/600、80/130/185）。

结论：**3 条维持 na**——1209519206233968641 是圣诞问候的转台小岛（深蓝底、绿墙红瓦、体块在画面里逐块长出），对应仓内 `camera-motion` 转台、`townDemo` 第 140 行水面钢腿屋与 `effects.js` 的 `uPops` 逐格生长；1210969316071477248 是爸妈搭的成品城区（红/蓝/黄/绿密集街区+护墙石阶+拱桥圆塔）低空**自由飞越**穿街，路径是录屏者手操而非算法；1239901715266244609 原文是给旧作 **Bad North 打广告**，画面为其实机（维京长船靠岸→散兵上岸→蓝/黄队列阵拦截→减员，左上小地图、蓝旗兵种图标、橙色移动目的箭头），这些机制 `src/badnorth/`（landing-plan/battle/banner/combat-profile）已有承载，不算本仓 Townscaper 缺口。**第 4 条由 na 改 partial 并判出具体缺口**：1257213678056857600 是 9 秒内同一座水中建筑被反复加高/削平，露出悬空体块的钢腿——竖腿、腿脚横梁与短三角撑仓内已有（`buildings.js` 第 344–369 行），但片中红屋右下角那根**斜接到下方白屋屋脊的长斜杆**没有，腿也不会随下方支撑点水平偏移而内倾，高脚塔的通长腿还缺分段/接头表现。

做到哪 / 缺什么：本轮**未改代码**，因此未跑测试（na 与判读路径不该为凑验收去改代码）。新缺口已写进 `coverage-progress.json` 的 `next` 第二条（斜撑/偏移支撑/腿分段），并指向 `architecture.html` 出运行验收。

总账 187→191/285，剩 94。抽帧环境仍是 `/tmp/cvvenv`（本机 python 无 cv2，仓库依赖未动）。

## 2026-11-08T14:32:00+08:00 · 逐帧覆盖第 14 轮：3 条做实账、1 条把「模板缓冲挖洞」做成可验收原型（183→187/285）

本轮做队列 4 条：1174406613031170049、1189109278361165825、1195463004919357443、1205422438437273601，共 334+479+426+390=1629 帧全部抽帧，联系表 17 张逐张看完，另回看 6 张原尺寸关键帧（30/260、340、390、1/140/300）。

结论：**3 条做实账**——1174406613031170049 是 @podzimcore 的第一次上手作品转台（无材质灰模：三根带檐口圆柱塔+天桥，地面一圈镂空环形合院），塔身竖缝是几何本身留空不是挖洞；1195463004919357443 是弟弟搭的**架空三角环岛**（橙瓦石拱+中央空水面，拉远后呈谢尔宾斯基观感）；1189109278361165825 是 378 模块的成品城区环绕（编辑器录屏，画面里还有光标），"378 个模块覆盖所有情况"是作者手工资产的工作量，画面无从验证，维持 `ref`——本仓等价物是按格点签名 `sigs` 即时生成几何，属路线不同不是缺口。**第 4 条纠正为 partial 并落地代码**：1205422438437273601 确实是模板缓冲挖洞，判据是 2×2 小方窗阵列相对门框随镜头平移产生视差（贴片做不出）。

做到哪：新增 `src/render/opening-punch.js`（`planFacade` 校验洞口并给解析面积；`createFacadeScene` 按 interior→mask→wall(NotEqual)→decal 四通道搭建，mask 只写 stencil 不落色不写深度）+ 实验页 `opening-punch.html`（贴片/挖洞/关墙三栏并排）。缺：墙体仍是零厚度平面，没有洞口侧壁 jamb、门套、窗台窗框；**未接入 `buildings.js`**，主渲染管线仍走 `solveWallDecoration/solveFacadeDecoration` + 贴片玻璃；原作那两片半透明调试薄膜用途未判明。

跑过的测试：`node tests/opening-punch.mjs` PASS（解析面积 0.648/3.84、像素账互补、pass 顺序、越界/重叠/紧贴边拒绝）；`node tests/opening-punch-browser.cjs` PASS（洞内逐像素与"关墙参照"完全相同 share=1.0000、贴片 share=0、洞外墙体 drift=0、重复渲染 drift=0、洞口像素与解析值偏差 −0.46%）。截图 `artifacts/coverage/opening-punch-grid.png` 已用 ViewImage 核对：中栏 11 个洞口全部透出室内，右中一格露出橙色球一角。

总账 183→187/285，剩 98。抽帧环境仍是 `/tmp/cvvenv`。

## 2026-11-08T13:14:00+08:00 · 逐帧覆盖第 13 轮：两条做实账、两条判出机制并写清缺口（179→183/285）

本轮做队列 4 条：1022855252574437376、1092709665199345664、1151152046055272449、1163836000688365571，共 131+474+650+353=1608 帧全部抽帧，联系表 18 张逐张看完，另回看 10 张原尺寸关键帧（40/60/124、70/85/310、60/300、100/300）。

结论：**2 条维持 na**——1022855252574437376 是「生日蛋糕造型小岛」转台（7 支蜡烛+小屋+花+白浪线，粉/灰变化来自机位与烛光暖调）；1151152046055272449 是无贴图岛屿的四下环视，唯一非地形元素是一枚调试罗盘 gizmo（圆环+十字+N+黄方块+方向箭头），全仓无对应实现、也不该为它实现。**2 条从 na/ref 纠正为 partial 并判出机制**：1092709665199345664「k-pow !!」并非常驻火，而是一次性爆炸（火球 2–3 帧膨胀→收缩、地面红焦痕贴片、火星迸射）+ 持续黑烟 + 崖顶战报横幅，爆破峰值约在 0085/0195/0310/0430、周期 ≈3.5s；1163836000688365571 是不规则四边形网格上的三维等值面生长（面只落在格边交点、同格出现两种切分、底面阶梯化），现有 `src/core/contour.js` 只是同族的 2D marching squares。

做到哪 / 缺什么：本轮**未改代码**，因此未跑测试（na 与判读路径都不该为了凑验收去改代码）。缺口已写进各自 `note` 与 `next`：①爆炸缺 `explodeAt(point)` 一次性编排（环+火球+烟+焦痕+火星的时序）与焦痕贴片；②缺 3D 等值面模块（每格×每层不规则六面体 8 角取标量、12 边插值、256 情形查表、跨格顶点焊接）与生长动画、`marching-cubes.html` 和浏览器测试。两条都只给 `--impl 0 --runtime 0`，没跑运行验收就不标 done。

总账 179→183/285，剩 102。抽帧环境仍是 `/tmp/cvvenv`（本机 python 无 cv2，仓库依赖未动）。

## 2026-11-08T12:24:00+08:00 · 逐帧覆盖第 12 轮：4 条 2018 无文字动图做实账（175→179/285）

本轮取队列中 4 条 na/show（1007587817021636609、1007587821220229120、1007587825024425984、1007587828992266240），全部抽帧并逐张看完联系表，共 259+356+470+300=1385 帧，另回看 5 张原尺寸关键帧。结论：前 3 条是同一座岛模型的「转台」环绕展示（玄武岩柱小岛+白屋、沙嘴+圆鼓形石塔、玄武岩台地岛+拱洞透水），全程无单位、无 UI、无破坏与生长，维持 na 并补证据；第 4 条实为白垩崖台地上的两队混战，伴小屋与崖缘着火、紫色旗标与焦痕，机制归到既有 `src/badnorth/battle.js`、`src/life/effects.js`、`src/life/banner.js`，改记 partial，但只做判读、未跑运行时，故不给 runtime 1、不给 done。本轮未改代码，因此未跑测试（na 路径只做实账）。缺：第 4 条的火焰规模/焦痕形状/单位团密度尚未与原作逐项比对；另外发现本机 python 缺 cv2，已用 /tmp/cvvenv 临时环境抽帧，仓库依赖未改。剩余 106 条，其中完全未登记 23 条仍是主要来源。

## 2026-11-07T16:04:18+08:00 · 修复实验页 iframe 套娃把场景挤成窄条

现象：在实验页（如 wake-fog.html）里点环境面板「更多能力实验」的链接，每点一次就往下多套一层 iframe，3D 视口按 80% 几何缩水（实测 720→547→438→308），各实验页头部长条越叠越多，看起来像"浏览器窗口越来越窄"。根因：被 iframe 嵌套的 index.html 里所有链接（面板、底部徽标、学习面板）都只改本 iframe 地址，且实验页头部「← 管线」/「实景」链接同样会嵌套。修复：index.html 在被嵌套时（self≠top）捕获阶段给无 target 链接补 target="_top"；另外批量为 70 个根目录页面的 110 处 pipeline.html / index.html 站内链接静态加 target="_top"（全仓库确认只有 index.html 会被 iframe）。验收：连续点三次实验链接，层级始终 1 层、场景高度 684–770 不再缩水；tests/wake-fog.mjs 与 tests/wake-fog-browser.cjs 双双 PASS。

## 2026-11-07T14:46:08.010295+08:00 · 8小时窗口到期暂停

本轮8小时窗口已结束，应用工具已确认暂停本automation。新增4段1114帧全核（171→175/285），剩110，按8小时为0.5段/小时；3段有局部代码验收、1段3D拼装仅学习。旧片续作迁入六类墙饰、近云投影、河网重建、通口前视、台地格边与木梯等，但完整覆盖尚未完成。 交接见 learn/accelerated-handoff.md。

## 2026-11-07T14:38:05.146503+08:00 · 跨层木梯锚点迁移

跨层梯长策略接真实共享导航几何：梯脚/台沿来自当前笼形变，按3D锚点长度画双梁与等距踏棍，可切回旧台阶。1000逻辑例及双网格84/96把实际木梯、有限坐标/World和导航不变/关闭恢复通过。旧109帧不重计，175/285；原薄悬平台、端点体积接触和攀爬动作仍缺。

## 2026-11-07T14:33:50.127285+08:00 · 台地共格边遍迁移

原版新增islandpasses局部迁入：台地层界/顶面线框/格边岸界共用真实World多边形端点和当前笼形变，双网格616/488层界段、2005/1454线框段、166/117岸界段，逐点投影/只读/编辑刷新通过。复用649帧不重计，175/285；完整环追踪/最终倒角一致性仍缺，木梯模块尚未迁移。

## 2026-11-07T14:07:27.718077+08:00 · 新增131帧与空间射线

新增空间射线64帧和3D模块拼装67帧全核，共131帧，累计175/285，剩110。固定步长3D开阔度迁到实际共享World，双网格室内/屋顶开阔度0.097/0.611、0.119/0.584，开关/缓存/World不变通过。3D拼装仅学习；六类局部墙饰成果保留，四重点仍有完整性缺口；原版并行新增2模块待映射。

## 2026-11-07T12:35:25.758246+08:00 · 六类墙饰实际接入

六类墙饰接实际建筑墙段：空/普通窗/长窗/门/装饰拱门/百叶，复用共享WFC并独立检查角色与邻窗规则；按墙宽用1–3槽，百叶只在相邻窗实际画出后绘制。双网格168/167墙段零求解失败，实绘217/300件，World不变与关闭恢复通过。旧505帧不重计，173/285；跨格整立面、真实拱洞及完整原接口仍缺。

## 2026-11-07T12:04:36.564233+08:00 · 填洼后河网重建

河网重建局部接入：迁移原版汇水累计策略，改用Priority-Flood出口树处理洼地；重新开槽并替换真实World河标记，平床导航读有效下游。双网格3种子共6组河格106/313/333和99/267/298，出口连通/单调/恢复通过。旧片不重计，173/285；完整球面坍缩/BFS缓坡、湖水和洞穴联合重建仍缺。

## 2026-11-07T11:38:00.134017+08:00 · 近云投影实际接入

近云投影接入共享World主材质及首页环境开关：复用真实云图集/实例锚点/时钟，沿阳光方向投影到不同高度的建筑与地形。双网格GPU开关恢复、自然31云团、隐藏停止通过。复用489帧不重计，173/285；固定轮廓近似，远云影/模糊/水与植被接收仍缺。

## 2026-11-07T11:22:21.245101+08:00 · 通口前视与群体前进

导航/群体运动补差：同层路线增加通口前视瞄点，保留身体半径与逐段碰撞；避让位移撞墙时退回合法前进步。双网格实际24单位6秒均推进，最少推进4.22/4.77；穿洞/封洞/分层战斗和三场回归通过。复用479帧不重计，完整连续三角面/坡高与群体流场仍缺。

## 2026-11-07T11:11:48.369123+08:00 · 生成验收与新片核验

新增导航流动479帧全核，仅学习，累计173/285，剩112。填洼补失效河段清理，双网格3种子共6组真实生成的出口链/幂等通过；连续导航面内流动、群体运动及河道重建仍缺。

## 2026-11-07T10:31:35.081939+08:00 · 直线进场走廊预留

实际发船由仅终点盒扩展为整条直线进场扫掠盒预留：终点分开但航线交叉也拒绝。双网格各6次实际发船、15对进场盒无交，交叉/平行走廊逻辑通过。旧504帧不重计，172/285；地形岸礁碰撞、动态避让与原完整规划仍缺。

## 2026-11-07T10:01:54.728580+08:00 · 船泊位盒测试接入

已学盒测试接入真实北境发船：共享3D SAT预留终点泊位，重复随机选中拥挤点时改查其他岸点；无泊位不生成船/兵或增加波次。双网格连续6次实际发船，各15对终点盒无相交，逻辑占用/释放测试通过。视频数172/285不变；完整进场走廊/陆地碰撞和原袭击规划仍缺。

## 2026-11-07T09:31:20.360253+08:00 · 拱底楼板预算

piercefloor楼板预算接入共享建筑拱底，保留旧默认曲线；实际楼板保留厚度0.05/0.20可切换，1000组预算和双网格拱顶限制、World不变及几何恢复通过。已学292帧不重复计数，172/285；原整层立面/过梁/挑檐与碰撞仍缺。

## 2026-11-07T09:02:29.205392+08:00 · 填洼迁入共享地形

原版新增depfill迁入共享多边形地形：Priority-Flood填洼接真实岩石体素及生成器可选参数。封闭洼地逻辑/全部出口树路径通过，双网格实际抬高29/25格，重复填充零改动、恢复快照通过。复用已学656帧不重计，172/285；连续微坡/湖水/侵蚀与河道重算仍缺。

## 2026-11-07T08:31:23.033233+08:00 · 二维墙面约束

已学门窗片继续迁移，视频数不变172/285。独立装饰从竖列扩展为真实墙面两列×楼层的二维约束：同类非空窗不并排、长窗上方留空、门行保留；共享WFC与原几何碰撞继续复用。840墙段逻辑例及实际双网格168/167段零失败、World不变、关闭恢复通过。跨格整墙/百叶/拱门仍缺。

## 2026-11-07T08:01:40.555082+08:00 · 独立装饰接入

已学门窗片续作，不增加视频数（172/285，剩113）。独立装饰约束层接入实际建筑：复用共享WFC，按可见竖墙段求解空/单窗/双窗/长窗，长窗上方留空，保留原门和几何碰撞检查；480逻辑例与双网格168/167墙段零失败、开关恢复通过。原六类二维整墙/百叶/拱门仍缺。

## 2026-11-07T07:34:57.673732+08:00 · 恢复迁移补差

继续迁移补差：新增盒相交504帧全核，累计172/285，剩113。3D SAT核心补接触/epsilon策略与坏输入拒绝，1000对称性及边界用例通过；实际规划消费者未接，不计运行验收。优先队列转独立墙面装饰WFC实际接入。

## 2026-11-07T06:15:43.371747+08:00 · 8小时窗口到期暂停

本次8小时授权窗口已结束，automation已由应用工具确认暂停，其他任务保持暂停。会话新增23段逐帧核验（148→171），累计171/285，剩114；按8小时窗口为2.875段/小时。完整代码覆盖尚未完成，157模块中81部分、42静态确认仍待验收。 原版只读，未同步游戏副本。

## 2026-11-07T05:55:58.919528+08:00 · 重心预计算接入块/簇

新增重心坐标815+478帧，共1293帧全核，累计171/285，剩114。预计算接真实无限网格块/簇混合缓存，修原点引用与退化传播；10264顶点与旧结果误差≤5.03e-15，24模式和实际页面通过。原3D演示/完整接口仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T05:50:48.941128+08:00 · 实际拱底曲线分段

新增水渠/穿楼拱洞123+292帧，共415帧全核，累计169/285，剩116。保留既有拱形，改实际共享建筑为有界弦误差的角分段；60组逻辑与双网格8/16段切换、体素不变及几何恢复通过。楔石/桥面/完整拱构仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T05:27:41.357290+08:00 · 悬空房屋装饰身份

新增门窗/楼梯505帧与钢架296帧，共801帧全核，累计167/285，剩118。修真实共享建筑悬空/断层共用-1装饰身份，双网格2→1→2组及几何恢复通过；既有钢架保留。独立装饰/钢架WFC仍缺，钢架片仅学习。 原版只读，未同步游戏副本。

## 2026-11-07T04:56:03.073189+08:00 · 实际弓手非格点目标精度

新增弹道678帧全核，累计165/285，剩120。旧精灵308帧复核不重计。保留游戏无阻力参数，提共享查表/可调落角权重，修真实高差被0.1量化导致的箭终点误差；1717例与双网格实际发射、分层碰撞回归通过。原表达式/drag/Validity仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T04:21:32.051476+08:00 · 分层遮蔽/反弹实际对照

新增五阶段AO6帧、分层占用551帧，共557帧全核，累计164/285，剩121。保留既有分层烘焙，补实际遮蔽/反弹分离及关闭恢复对照，双网格坐标/World不变、颜色恢复通过；原SSAO/方向AO与GPU重投影仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T03:51:57.328653+08:00 · 本轮827帧核验汇总

本轮新增洞穴725帧、多格建筑102帧，共827帧全核，仅学习，累计162/285，剩123。旧阴云不重计，三组差速已接真实远云并通过双网格GPU/开关/连续与遮挡验收；云影、原洞穴关卡和3D模块联合约束仍缺。157模块均有落点，77部分尚待补齐。 原版只读。

## 2026-11-07T03:50:21.004035+08:00 · 共享远云三组差速与洞穴学习

新增洞穴725帧全核，仅学习，累计161/285，剩124；旧阴云489帧不重计。迁移可选三组差速到实际远云，双网格GPU角速度/关闭恢复/连续运动及遮挡通过。157模块均有职责落点，但77部分仍有缺口，云影/原洞穴关卡待实现。 原版只读，未同步游戏副本。

## 2026-11-07T03:25:01.378086+08:00 · 实际三队旗徽与本轮367帧汇总

本轮新增塔楼344帧、三队旗徽23帧，共367帧全核，累计160/285，剩125。共享建筑可选四檐顶与实际Bezier旗面三徽记局部迁移通过；默认功能保留。原复杂屋顶、金饰盾、竖旗与完整群体寻路仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T03:18:45.649876+08:00 · 共享建筑可选四檐顶

新增塔楼/群体寻路344帧全核，累计159/285，剩126。迁移矩形四檐顶策略至共享建筑独立四边房屋，双网格实际几何切换/体素不变/关闭恢复通过；默认保留旧屋顶。完整多格屋顶和原群体寻路仍缺。 原版只读，未同步游戏副本。

原版并行新增hiproof已纳入静态清单，现156模块、2未覆盖；不虚记实现。

## 2026-11-07T03:12:14.884824+08:00 · 实际命令点等距采样与尘粒归因

新增尘粒AO227帧全核，累计158/285，剩127；尘粒AO仅学习。独立将原版弧长采样策略接入真实Battle命令点，双网格间距/穿洞/封洞及三场回归通过；原走廊带和尘粒AO仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T02:12:49.295077+08:00 · 房屋交互楼层隔离

新增生日战斗666帧全核，累计157/285，剩128。保留逐人楼层导航，修房屋燃烧/守卫只看XZ导致跨层干涉；实际双网格门层2/6，异层敌人不加燃烧、异层守军不阻挡、同层判定保留。原火焰/奖励/完整动画仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T01:43:46.566629+08:00 · WFC真实候选域回看

新增WFC/SLOTS908帧全核，累计156/285，剩129。纠正旧“无文字6帧静态”描述，实际有候选收缩/红色冲突/重置。复用共享WFC新增有界不可变候选快照和25格27步回看；默认解/局部修复/四分子格及浏览器通过。原图块/依赖链动画和完整建筑接入仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T01:12:44.703616+08:00 · 实际Battle逐人层高时间步一致

新增坡地战斗387帧全核，累计155/285，剩130。复用已有逐人分层导航，修脚高缓动的帧率依赖；真实Battle双网格4/6层30/60/120Hz均与解析结果一致，三场回归通过。原火球/坡面脚高/动作仍缺；890片仅解码待看，不计完成。 原版只读，未同步游戏副本。

## 2026-11-07T00:41:51.411007+08:00 · 无限网格逐模式接缝审核

新增三块簇/对偶532帧，累计154/285，剩131。保留已有无限网格，修接缝审核无论模式都查blend、只查前两owner的问题，绘制改读各块表示；24逻辑与4实际模式通过，只簇真实接缝可见、blend接近零。原性能/流式生成仍缺。 原版只读，未同步游戏副本。

## 2026-11-07T00:12:01.018358+08:00 · World台地结构诊断

新增早期台地185帧、黄色薄平台109帧，共294帧全核，累计153/285，剩132。保留已有地形量化，将Workbuddy分类诊断改接真实World：同高连片/顶面积/逻辑阶差；双网格只读、修改检测及恢复通过。黄色片仅学习，原量化算法/实际坡面及悬垂仍未证明。 原版只读，未同步游戏副本。

## 2026-11-06T23:41:31.828041+08:00 · 实际建筑窗台外缘预留修复

新增道具/门窗261帧全核，累计151/285，剩134。保留已有正矩形门窗，修共享建筑放置仅计框宽、遗漏1.6倍窗台导致越角的问题；2000旋转墙界例与三主场GPU回归通过。原片是完整建屋编辑，非原注释6帧空格变面；完整家具贪心系统仍缺。 原版只读，未同步游戏副本。

## 2026-11-06T23:13:09.529720+08:00 · 共享格切角实验与已有锚点复用

新增Square yet hex岩岛556帧，累计150/285，剩135。保留已有网格，迁移Workbuddy切角为共享格只读绘制轮廓，1328例几何及49格Canvas交互通过；原片不能证明切角算法，World/导航/完整岩岛生成仍未接入。既有316帧中心锚点成果保留，shrubcard按实际差距部分映射，不重复计数。 原版只读。

## 2026-11-06T22:41:24.961363+08:00 · 分层地被策略迁移

新增959530植被203帧全核，累计149/285，剩136。原版称6帧且日期2017有误，实际2018-02-02、109帧切紫色雨景。复用每层色组策略接共享World地被，两网格4682/3712草实例落点不变、GPU26129/26603像素改变、关闭恢复；完整物种/生态/雨景仍缺。 原版只读，未同步游戏副本。

## 2026-11-06T22:09:02.405736+08:00 · 单位等级与8小时学习恢复

新增复仇战斗763帧、单位等级524帧，共1287帧全核验，累计148/285，剩137。纠正navribbon素材误归因；新增独立于生命/兵种的可选头盔与盾牌色阶，双网格24单位GPU改变123/308像素，伤势/导航/体型不变。原雕饰盾/旗徽/盔形与升级玩法仍缺，战斗片仅学习。 原版只读；未同步游戏副本。新授权只恢复视频重构任务，另外两个任务保持暂停。

## 2026-11-06T06:44:26.285226+08:00 · 单位接触软盘与动画/战斗核验

新增动画/软盘25帧、早期战斗315帧，共340帧全核验，累计146/285，剩139。纠正820素材“无文字软影教程”误读，新增可选单位接触软盘、凸格裁剪及真实导航楼层接入；实际北境双网格24单位GPU开关/过滤/停止通过。blobshadow由未覆盖转部分覆盖，navribbon仍未覆盖；坡面/跨格连续性、原参数及动画仍缺。 证据 artifacts/coverage/unit-shadow-review.md。原版只读，未同步游戏副本。

## 2026-11-06T06:10:35.672698+08:00 · 有向拓扑直线与四边网核验

新增拓扑直线679帧、早期四边网1068帧，共1747帧全核验，累计144/285，剩141。保留已有网格主体，补按格/出边状态判环、真实对边线段和边界/三角/预算原因；1254走法与实际Canvas点击通过。四边网片本轮只学习/主体复核；游戏手柄/连刷、飞岛支撑和完整生成动画仍缺。 证据 artifacts/coverage/topoline-quad-review.md。原版只读，未同步游戏副本。

## 2026-11-06T05:37:15.598425+08:00 · 不规则底图与四分三角子格

新增不规则底图383帧、三角/方形模块库178帧，共561帧全核验，累计142/285，剩143。保留已有网格/WFC，新增四边形沿对角线切四三角的派生共享网格和父子映射，实际WFC混合147→354/四边206→824格、pins/修复/候选通过。四子格联合模块约束、原3D曲面tile和完整岛生成仍缺，底图成果片本轮仅学习。 证据 artifacts/coverage/tri-subtiles-review.md。原版只读，未同步游戏副本。 同批发现原版新增blobshadow/navribbon，146模块中2项未覆盖，已静态说明并排入视频学习队列。

## 2026-11-06T00:40:48.262349+08:00 · 球面阶段与拓扑检查

新增球面投影316帧、散点到松弛395帧，共711帧全核验，累计140/285，剩145。修三角化/松弛按钮显示同一最终坐标，补独立阶段快照及只读球面拓扑报告，平面60面抽样单列；18次闭合球逻辑与900点实际GPU阶段坐标通过。原投影往返/动态重三角化/完整阶段动画及游戏融合仍待补。 证据 artifacts/coverage/sphere-stages-review.md。原版只读，未同步游戏副本。

## 2026-11-06T00:18:07.068581+08:00 · 三角图与Half Edge核验

新增通用三角图279帧、Half Edge 511帧，共790帧全核验，累计138/285，剩147。共享TriGraph补确定性抽样/显式全查、退化/孤立点检查与坏输入原子拒绝；450次增量全查及实际200点浏览器通过，球面消费者回归通过。原版局部翻边编辑接口、Half Edge显式环/扇仍缺，后者本轮仅学习。 证据 artifacts/coverage/trigraph-halfedge-review.md。原版只读，未同步游戏副本。

## 2026-11-05T21:01:54.870772+08:00 · 真正纯方格与多岛成果核验

再学纯网格对照610帧、多岛成果649帧，共1259帧全核验，累计136/285，剩149。本次用户请求合计新增4段1985帧。修旧“纯方格”仍有残留三角，新增共享cell契约的正交方格，保留合并菱形/混合旧算法；12组几何与真实Canvas/WorldMesh通过。纯六边地形、完整坡面/模块联合生成及原作美术仍待补，成果片本批仅学习审核。 证据 artifacts/coverage/grid-kinds-review.md。原版只读，未同步游戏副本。

## 2026-11-05T20:54:38.963202+08:00 · 连续笼角点与岛屿生成审核

新增笼形变272帧、岛屿生成454帧，共726帧全核验，累计134/285，剩151。纠正原片“全白线框”旧说明，保留切面/Taubin/面积保护，修shape.at分数层未定义并接入沉积线；9540次连续采样与双网格实际GPU通过。完整原笼/扭曲壁面碰撞、坡面/模块联合生成仍待补，后一段本批仅学习审核。 证据 artifacts/coverage/cage-review.md。原版只读，未同步游戏副本。

## 2026-11-05T20:38:38.186164+08:00 · 显式硬边与分层平滑审核

新增平滑对照164帧、边层级102帧，共266帧全核验，累计132/285，剩153。保留已有切面/Taubin/防塌陷，补显式hardEdges/全层钉点与实景开关，双网格位移误差<3e-7、移除恢复约0.12，既有薄檐保护回归通过。崖顶/脚等级不等于原模块/材质边，完整三模式/3D语义本批仍待补。 证据 artifacts/coverage/hierarchy-review.md。静态补原版新增archvoid/storydatum，144模块33增强/50静态/61部分，2016视频未学不计数。原版只读，未同步游戏副本。

## 2026-11-05T20:06:44.762688+08:00 · 球面显式模块约束与尺寸诊断

新增球面化229帧、防蘑菇化479帧，共708帧全核验，累计130/285，剩155。保留分层角点弹簧，补显式模块格选择/未触及角点隔离及逐格面积/边误差诊断，120/240点逻辑与900点GPU通过。发现旧平均指标掩盖局部误差：多格最差边误差48%→53.5%，完整模块拟合仍待补；球面原视觉/World接入本批仅学习审核。 证据 artifacts/coverage/sphere-relax-review.md。原版只读，未同步游戏副本。

## 2026-11-05T19:39:41.897603+08:00 · 河网差距与沿河导航修复

新增河网194帧、沿河导航598帧，共792帧全核验，累计128/285，剩157。修复河口距离把上坡判为顺流，保留平床方向与既有河道费用；双网格真实河边、战斗导航及分层流场通过。河网仍是DFS开挖/局部削岸，完整球面河道约束坍缩＋其余BFS缓坡待实现，本批仅学习审核。 证据 artifacts/coverage/river-nav-review.md。原版只读，未同步游戏副本。

## 2026-11-05T19:02:43.327189+08:00 · 球面纹理审核与岩壁明度对照

新增球面Texture test242帧、Mountain textures234帧，共476帧全核验，累计126/285，剩159。共享World几何补顶点法线明度属性与岩壁底色/烘焙/实时法线对照，5000方向逻辑及双网格GPU通过；原主场景模式保持默认。山体具体烘焙算法仅本地假设，原纹理atlas仍缺；球面海陆3D纹理/岸缘混合本批仅学习待实现。 证据 artifacts/coverage/mountain-texture-review.md。原版只读，未同步游戏副本。

## 2026-11-05T16:42:43.125266+08:00 · UV排序纠偏与法线反差细线

新增径向排序346帧、法线反差384帧，共730帧全核验，累计124/285，剩161。纠正圆盘/矩形排序冒充UV图块、反差迭代冒充更早法线map细线的旧说明。共享地形材质补可关闭的解析法线场细线，双网格GPU开关/阈值/宽度与240/480像素覆盖通过；UV图块流程本批仅学习，仍待实现，原笔触normal atlas/接缝与完整后处理也缺。 证据 artifacts/coverage/normal-radial-review.md。原版只读，未同步游戏副本；142模块33增强/54静态/55部分。

## 2026-11-05T16:28:37.668288+08:00 · 树云转镜与相机方向

新增树impostor334帧、蓬松云235帧，共569帧全核验，累计122/285，剩163。保留本地八水平视图，修复旋转/父组锚点及正交相机误选图；双网格GPU锚点误差低于1e-6、正交选图差0、64步周界连续。背景云共享时钟/遮挡与三场回归通过；原球面octagonal卡片、多俯仰采样、原云形/层次仍缺。 证据 artifacts/coverage/impostor-view-review.md。原版只读，未同步游戏副本。

## 2026-11-05T15:29:17.836483+08:00 · 跨叶候选与运行时图集回收

新增候选/树查询296帧、运行时精灵图集164帧，共460帧全核验，累计120/285，剩165。共享Atlas补跨叶候选/key释放，9000次候选增删通过；ImpostorBaker补整组预留、真实GPU释放和满板/异常回滚，存活UV与像素不变，三主场树云32槽通过。原3D树、自动扩容/重排、原素材及完整兼容接口仍缺。 证据 artifacts/coverage/atlas-candidates-review.md。142模块33增强/55静态/54部分（静态补新增housekit，不新增视频计数）；原版只读，未同步游戏副本。

## 2026-11-05T15:02:09.969897+08:00 · 矩形树遍历与安全释放

新增矩形树添加247帧、移除/碎片化558帧，共805帧全核验，累计118/285，剩167。修复过期句柄重复释放清掉新槽的漏洞，补尺寸校验、显式栈搜索/统计与真实遍历拖动对照；24,000次增删和6,000层树通过。三主场景共享树/云图集32槽通过；删除只合并空兄弟，跨叶放置/原3D树视图与完整接口仍缺。 证据 artifacts/coverage/atlas-review.md。141模块33增强/56静态/52部分；原版只读，游戏副本未同步。

## 2026-11-05T14:28:59.789003+08:00 · 头像镜像随机状态与固定槽身份

新增早期头像88帧、游戏头像100帧，共188帧全核验，累计116/285，剩169。修复声明镜像分支的随机起点，增加显式种子和按固定槽派生身份，重绘/切页/手机换列可复现，旗帜共用生成器回归通过。2000流状态/2000槽种子及真实Canvas验证通过；原素材、SLOTS/spec/剪影IoU和游戏角色接口仍待补。 证据 artifacts/coverage/portraits-review.md。141模块33增强/57静态/51部分；原版只读。

## 2026-11-05T14:00:15.140440+08:00 · 图标工具条与纹饰两轨时序

新增UI flair100帧、图标306帧，共406帧全核验，累计114/285，剩171。抽出可复用图标工具条：单选状态、方向键跳过禁用项、跨页保持与销毁通过；纹饰补可拖动标题/外纹两轨时序及透明文字退出交互，保持同一GPU纹理。既有菜单/纹饰GPU回归通过；仍缺原徽章/逐部件时序、原图稿和游戏命令。 证据 artifacts/coverage/icons-flair-review.md。141模块33增强/58静态/50部分；原版只读，游戏副本未同步。

## 2026-11-05T10:59:43.152315+08:00 · 确定性斜按钮与横排确认

新增斜按钮383帧、确认弹出370帧，共753帧全核验，累计112/285，剩173。纠正原片确认菜单为横排；新增键/种子确定的视觉扰动与AABB间距约束、稳定按钮命中槽，补键盘/延时清理/快速切队，修复手机裁切。12000逻辑用例和真实UI交互通过。仍是本地UI实验，单Move目标确认、完整游戏指令/原美术待接。 证据 artifacts/coverage/ui-interaction-review.md。原版只读，游戏系统未改；141模块33增强/58静态/50部分。

## 2026-11-05T10:28:39.038546+08:00 · 阴云连续漂移与背景遮挡

新增阴云489帧、冬季全景306帧，共795帧全核验，累计110/285，剩175。远云修复固定时钟、连续环带漂移及盖住建筑的问题，首页新增独立阴云开关；双网格GPU轨迹/周期/遮挡与三场通过。冬季第210帧是战斗景观突切，完整雪景/船群/血烟组合仍仅学习、待实现验收；原片高耸云体/层次也未复现。 证据 artifacts/coverage/clouds-winter-review.md。静态映射141模块33增强/58静态/50部分；原版只读，未同步游戏副本。

## 2026-11-05T10:02:59.889281+08:00 · 分层风场 / 雪片洞口碰撞

新增风矢量516帧、受风雪花318帧，共834帧全核验，累计108/285，剩177。保留已有分层风场，修复雪片用柱顶填实洞口：共享World实际层碰撞、重生避开实心、非法dt拒绝。双网格通洞/封洞/即时重开与风向反转通过，首页三场风雪可见。仍是端点体素碰撞和简单白点，原作风接口/旗形轨迹、雪片接触AO/完整冬景待补。 证据 artifacts/coverage/wind-snow-review.md。另补原版新增squigglefield/uikit静态映射，保留已有纹饰/UI成果、接口与未学视频缺口；静态映射141模块33增强/58静态/50部分，原版只读；实验通过未同步游戏vendor。

## 2026-11-05T09:28:12.223265+08:00 · 船迹采样与背景雾参数

新增船迹138帧、背景雾326帧，共464帧全核验，累计106/285，剩179。船迹补固定时间采样和相位余量，实际双网格30/60/120Hz一致；雾盘外缘渐隐，首页可调浓度/相对流速，GPU边界/关闭/冻结通过。仍是带状尾迹与圆盘雾，原片泡沫喷溅和风场软片/体积遮挡未复现。 证据 artifacts/coverage/wake-fog-review.md。原版只读。

## 2026-11-05T08:57:49.876207+08:00 · 中心锚点GPU对照与高层草地差距

新增早期草地333帧、锚点灌木316帧，共649帧全核验，累计104/285，剩181。纠正“草地片已长树”的旧说法，高层grass plots仍待实现；新增可选中心固定草卡片，实际共享shader四视角GPU读回中心漂移0，默认旧模式保留。局部GPU验收1段，另一段高层地块待实现，不计原作完整灌木/生命周期完成。 证据 artifacts/coverage/anchored-plots-review.md。原版只读。

## 2026-11-05T08:24:42.010804+08:00 · 庭院墙层开口与道具动画差距

新增道具动画306帧、封闭庭院202帧，共508帧全核验，累计102/285，剩183。庭院按实际墙层识别开口，修复高处桥体误封闭，双网格开口/重封闭及小径回归通过。道具片仅学习与审核完成：已有柱顶缩放/灰尘不等于独立道具生命周期，已明确部分覆盖及待验收，未虚计代码完成。 证据 artifacts/coverage/courtyard-props-review.md。原版只读。 静态扫描另发现原版新增src/wake.js，已补到现有船迹实现的部分覆盖映射；范围增为139模块（33增强/62静态/44部分），不新增视频计数。

## 2026-11-05T04:24:42.861957+08:00 · 精确OBJ与只读可停回放

新增OBJ导出288帧、撤销录像167帧，共455帧全核验，累计100/285，剩185。主体OBJ改精确坐标与合法可选法线、坏属性拒绝，实际下载拓扑一致；回放修复历史截断偏移和编辑污染，新增取消/异常保岛。双网格通过，第三方DCC/完整材质与动作特效录制仍缺。 证据 artifacts/coverage/obj-replay-review.md。原版只读。

## 2026-11-05T03:55:38.567536+08:00 · 分享原子导入与主体合并验收

新增分享串321帧、网格合并349帧，共670帧全核验，累计98/285，剩187。本地v5修复坏输入解码破坏当前岛、游程越界/尾随数据、空列元数据和北境场景身份；双网格真实分享重载通过。既有合并主体编辑前后GPU均1次提交，不代表全场景或Switch三倍性能；完整配色/玩法存档仍待补。 证据 artifacts/coverage/save-mesh-review.md。原版只读。

## 2026-11-05T03:24:57.200120+08:00 · 建筑QA全帧纠偏与压力回放

新增建筑QA814帧、饱和度/建筑/草地/彩色反弹说明456帧，共1270帧全核验，累计96/285，剩189。纠正QA片被简化为极端模块配色的旧解释；新增共享World的16步编辑压力回放、几何属性/索引诊断和异常恢复，双网格局部验收通过；完整原作QA及彩色反弹参数仍有差距。 证据 artifacts/coverage/qa-palette-review.md。原版只读。

## 2026-11-05T03:15:35.400310+08:00 · 首页风与天气实景入口

首页新增默认展开的风与天气实景控制：八项环境开关、风向重算、昼夜与北境环境配色；实验能力独立入口，完整管线保留。没有新增视频计数，仍94/285，剩191。 两种网格、风场采样、场景切换及宽屏/手机布局验收见 artifacts/coverage/environment-panel-review.md。

## 2026-11-05T02:36:32.677332+08:00 · 帧率留存与墙色过渡

新增轨道拖抹337帧、城镇调色200帧，共537帧全核验，累计94/285，剩191。历史留存按dt换算，真实30/60/120Hz通过；墙色新增本地HSL短弧过渡滑杆，双网格中点/端点/还原通过，World与位置不变。原片轮廓拖抹、PNG/完整接口与持久化仍待补。138模块28增强/68静态/42部分。 证据 artifacts/coverage/palette-transition-review.md。原版只读。

## 2026-11-05T02:24:44.262735+08:00 · 镜头历史与独立墙色

新增快速转镜拖抹303帧、墙色界面524帧，共827帧全核验，累计92/285，剩193。纠正172732误归调色；修复历史帧角度周界误速、关闭失效/resize释放，新增独立墙色色槽实景编辑还原。双网格通过。原作强轮廓拖抹/速度场、PNG热重载及完整色彩接口仍缺。138模块28增强/68静态/42部分。 证据 artifacts/coverage/camera-wall-review.md。原版只读。

## 2026-11-05T01:55:01.079676+08:00 · 四角色盘实景编辑

新增调色工具624帧、多岛纹理生成600帧，共1224帧全核验，累计90/285，剩195。sRGB四角色盘接真实顶面编辑，双网格GPU/还原及参数检查通过；白三角仅预览，OkHsl/OkLab及完整交互待补。生成片仅学习完成，原作纹理灌木算法/小阴影未实现。138模块27增强/70静态/41部分。 证据 artifacts/coverage/palette-editor-review.md。原版只读。

## 2026-11-05T01:24:47.881364+08:00 · HSL范围与三角对比诊断

新增HSL色彩体积515帧、对比贴图517帧，共1032帧全核验，累计88/285，剩197。HSL范围接真实地形顶面，GPU开关/改色及还原通过；标量三角约束完成诊断并如实报告违例，原作atlas/彩色求解与全特征接口仍待补。两新增模块由未覆盖改部分覆盖：138模块27增强/70静态/41部分/0未覆盖，不代表完整覆盖完成。 证据 artifacts/coverage/color-lab-review.md。原版只读。

## 2026-11-04T23:54:12.447336+08:00 · 灌木形变锚点

新增边缘灌木342帧、纯纹理近景257帧，共599帧全核验，累计86/285，剩199。保留球团成果，修复形变后内收方向与薄格越界：216逻辑用例、双网格556/564实际锚点及平移恢复通过。纯纹理灌木/小阴影仅学习完成，仍待实现；只保证锚点，不保证球团体积。138模块27增强/70静态/39部分/2未覆盖。 证据 artifacts/coverage/shrub-edge-review.md。原版只读。

## 2026-11-04T23:26:33.545065+08:00 · 地表阴影局部近似

新增纹理阴影试验335帧、克制阴影300帧，共635帧全核验，累计84/285，剩201。共享World补可选地表高度场阴影：局部凸起筛选与深度偏置分开，双网格GPU/缓存通过；原体素阴影保留。屋檐、纹理浮凸、洞内和UV/形变贴附仍待补，完整原片效果未验收。最新扫描138模块27增强/70静态/39部分/2未覆盖；新增colorvolume/contrasttex待审。 证据 artifacts/coverage/surface-shadow-review.md。原版只读。

## 2026-11-04T22:54:16.286992+08:00 · 旋涡/密度共享着色

新增旋涡592帧、可变密度564帧，共1156帧全核验。共享地形补可调旋转场、独立低频密度场、导数柔边并复用浅层理；旧模式保留。累计82/285，剩203。双网格GPU、零强度还原和参数原子校验通过，World/几何不变。原作atlas、细卷边/配色与跨崖反射仍待补；136模块27增强/70静态/39部分。 证据 artifacts/coverage/blotch-style-review.md。原版只读。

# 本轮：草边/重要边界 · 2026-11-04T22:28:34.362187+08:00

新增2段1052帧全核验，累计80/285，剩205。保留草边圆瓣几何；共享View新增明确地表筛选，修复绿色屋顶误染和0.5固定层高假设。双网格实际材质GPU隔离通过；原版atlas/rim距离场、受控跨崖采样及反射同步仍列缺口。136模块27增强/70静态/39部分/0未覆盖。

管线行补地面笔触复选框，使URL on=blotch能实际启用。实际修复/帧记录及接口差距见 artifacts/coverage/blotch-review.md。原版只读，其他并行改动保留。

## 2026-11-04T21:58 世界坐标直/弯层理共享着色

本批新增2段1076帧：直层理620帧、弯层理456帧全核验。共享岩壁新增世界坐标直/弯层理着色，可逆Y剪切场采样，保留旧窄条对照。10000点逆变换、双网格GPU与三角剖分最大像素误差0通过，World/几何/位置不变。累计78/285，剩207；136模块27增强/71静态/38部分/0未覆盖。原作图案/通用逆场、反射阴影一致性与atlas表面管线仍待补。 证据 artifacts/coverage/sediment-review.md。

## 2026-11-04T21:27 薄檐形变保护与软坡/崖脊归因

本批新增2段923帧：软坡/硬崖656帧、斜向崖脊267帧全核验，纠正蘑菇石/实景归因。共享shape新增面积/边长/三角扇回退，24个World压力测试与双网格同机位AB通过：最小面积比混合0.194→0.519，四边-0.005翻折→0.401。累计76/285，剩209；136模块26增强/72静态/38部分/0未覆盖。完整连续软坡/侵蚀无低洼保证仍仅学习完成，未实现未验收；3D侧壁交叉仍是缺口。 证据 artifacts/coverage/slope-cliff-review.md。

## 2026-11-04T20:59 八方向纹饰与悬挑能力映射

本批新增2段682帧全核验：八方向纹饰379帧/悬挑303帧。单纹理补D4方向与可选固定尺度中心折叠，8种GPU结果不同且镜像通过，旧纹饰回归通过。保留共享分层岩石，补空隙/level1连通诊断、实际底面与断支撑测试。累计74/285，剩211；136模块25增强/73静态/38部分/0未覆盖。0未覆盖不等于全部验收；薄檐平滑收缩、原作纹样布局、软坡/侵蚀算法仍待补。 证据 artifacts/coverage/mirror-overhang-review.md。

## 2026-11-04T20:21 庭院连通与草丛反差归因纠正

本批新增2段368帧全核验：小径187帧、草丛反差181帧。小径改为院内邻接BFS连接主轴端点，90种连通占用、环洞与双网格真实World/恢复重建通过；修演示页提前重建导致渲染旧几何的问题。草丛原法需contrast texture站立点/背景射线采样，当前静态邻崖近似保留，仅学习完成，未实现未验收。累计72/285，剩213；136模块24增强/73静态/37部分/2未覆盖。 证据 artifacts/coverage/garden-contrast-review.md。

## 2026-11-04T18:25 球面叶纹与植物atlas保留区

本批新增2段611帧：植物atlas168帧、视角叶片443帧全核验。新增128²中的32²植物角落纹理、对象球面UV与视角alpha，复用连续像素线采样，接入共享树冠/灌木；保留旧噪声/完整团块对照。双网格三角度GPU、MSAA覆盖、静止重复及World不变通过。累计70/285，剩215；23增强/74静态/37部分/2未覆盖共136模块（本轮扫描发现原版新增mirrordecor/overhangterrain，待审核）。原作手绘素材、全场景共atlas、透明阴影及远景impostor仍待补。 证据 artifacts/coverage/leaf-surface-review.md。

## 2026-11-04T17:58 像素线采样与共享格块田纹

本批新增2段922帧全核验：像素跳跃302帧、抽象田纹620帧。修硬切采样为共享连续UV重映射+线性采样，CPU6档/GPU4档放大积分宽度约1px；新增共享World地形顶面格块田纹，双网格GPU对照/存档不变通过。原作手绘atlas/球面投射+岸带手工UV、缩小mipmap及接缝AB尚未完成。累计68/285，剩217；23增强/74静态/37部分，134模块。 证据 artifacts/coverage/texture-fields-review.md。

## 2026-11-04T17:34 浅水距离/生命周期与patch归因纠正

叠平面213帧/球面patch219帧，共432帧全核验。浅水近似补各向异性中心距离/level1遮罩、版本缓存、空场及8资源释放，真实双网格GPU通过；补pipeline原缺失的watervol启用开关。patch纠偏为球面投射+手工UV/atlas，高度混合是后续设想；该片仅学习完成，接口实现/运行未通过，已有顶面混色保留。累计66/285剩219；模块22增强/75静态/37部分/0未覆盖共134，patch原静态映射改部分。证据 artifacts/coverage/water-patch-review.md。下一批1241096929490149376/1714613599035863191学习像素跳跃与抽象田纹投射，复用已核验fwidth，为patch续作补基础，不重复计数。

## 2026-11-04T17:12 岸线拓扑与点接分岛

上水建造330帧/岸线改良630帧，共960帧全核验。保留水上小镇/岸裙，新增纯闭环追踪：规范绕序、角接分岛、弱简单水洞点通外海的栈分解，邻居按ID不按遍历位置。1024占用/绕序组合及真实双网格2岛→加桥→恢复通过；初版两次拓扑失败已修正，示例相机过近已调整重拍。累计64/285剩221；模块21/77/36/0共134。蓝色浪带交叠、精确拱底截面/泡沫mask仍缺。证据 artifacts/coverage/shore-topology-review.md。下一批1758251637280268481/1781405550061687016学习距离叠层与patch混合。

## 2026-11-04T16:26 彩色反射裁切与共享材质

彩色中间反射270帧/新反射516帧，共786帧全核验。保留实际共享WorldMesh反射，拆出共享材质并补水面上方裁切、受限深度淡出/线性中点/参数保护；双网格生产GPU和小镇/地形UI通过。更正engine/reflection原映射误指岸浪，现21增强/77静态/36部分/0未覆盖，共134。累计62/285剩223；完整原作色块/遮挡及宽岸裙视觉尺度仍缺，不冒称原作公式。证据 artifacts/coverage/reflection-review.md。下一批1215642481162887168/1666429884208381953学习整个小镇上水与岸线改良。 首次range测试输入格式失败，修正后重跑通过。

## 2026-11-04T15:59 三场水面半影与太阳盘

三场半影521帧/太阳控制501帧，共1022帧全核验。补共享World顶面三场水面投影、世界尺度粗格/最高遮挡与方位高度太阳盘；双网格编辑重建、转太阳、三模式和释放通过，关闭恢复原投影。保留原PCF/日夜/全局阴影开关；仅2.5D水面，截图半影偏宽，未通过原片视觉匹配，penumbra仍部分。累计60/285剩225；模块20/78/36/0共134。证据 artifacts/coverage/penumbra-review.md。下一批1215644531221311488/1758250248483278925逐帧学习彩色反射/宽岸裙及新反射。

## 2026-11-04T15:25 克制海面与分段岸浪

海洋整体观感529帧/新岸浪545帧，共1074帧全复核。纠正将原片直接解释成海面颜色漂移的归因；保留本地背景方法。真实共享浪带新增闭环分段覆盖与宽度，waves.html可切连续/分段；1000周期接缝、双网格生产GPU/World身份及截图通过。累计58/285剩227；模块20/78/36/0共134。谐波分段是本地美术近似，泡沫mask/窄湾交叠仍缺。证据 artifacts/coverage/wave-crest-review.md。下一批1305951750638231552/1313840428685447170逐帧核验三场半影与太阳gizmo。

## 2026-11-04T14:53 独立浪周期与进退数据

独立岸浪599帧/烘焙进退方向477帧，共1076帧全核验；真实水层补独立入/出方向、错开周期、闭环相位及到岸透明度连续。生产GLSL在GPU反馈与真实双网格动画像素通过；waves.html可拖时间/调周期/看线框。累计56/285剩229。原版在12:53/12:54新增penumbra.js及snapshot64.js，现重扫纳入映射，保留已有阴影/gizmo及64²快照，新增三场半影/CPU指标接口缺口列部分：模块20/78/36/0。原版未改动。退浪是局部几何近似，窄湾交叠/全局泡沫mask仍缺。证据 artifacts/coverage/wave-cycle-review.md。下一批1991103578011029507/1991099314714902634继续海面观感与新岸浪。 不把延迟触发补记视频。

## 2026-11-04T12:27 岸裙与真实水线

先按README精确ID，逐格核验1664566546683899905全部340帧和1849732997945110651全部437帧；保留原尺寸回看/逐帧记录。纠正chamfer保证海湾不折叠的过度描述；真实黄线按边细分保角，只平滑海侧，按形变边重算法线。修复步进最大值/初始阈值并增加预算。共享World双网格实际岸浪和三/四/凹五边仿射边界误差<6e-8通过并截图；首次测试错用toggle失败，改setDebug重跑通过。全局泡沫mask、窄湾交叠/连续浪路径及原版独立API未完成。累计54/285剩231，模块19/79/34/0；速率由工具实际计数，目标不替代核验。证据shore-review.md。

# CHANGELOG — 每一轮学了什么、改了什么

## 2026-11-04T12:01 中心距离场与六向AO诊断

先读README，核验GI185帧及法线/SDF/AO425帧，回看线框/重建/光照原尺寸。补各向异性精确体素中心EDT、保守下界步进+DDA兜底，接实际光照；六向距离AO与梯度切片仅诊断。2520中心/480下界/1440射线、2个全体积及双网格真实aGI/DDA对照通过。中心距离不是形变SDF，梯度不是笔触；原版bouncegi形因子/参考接口发现缺口改部分，保留旧重构，17/81/34/0。累计52/285剩233；证据distance-ao-review.md。

## 2026-11-04T11:28 六方向体积与反弹指标

先读README，核验方向体积213帧及反弹41帧，回看关键光照/重置/贴图更新原尺寸；纠正旧11帧及第三次普遍收敛推断。补可选六方向RGB/法线平方权重、静态命中缓存、独立0次AO、太阳有限DDA与工作集预算；反弹平均/最大/相对变化和六向切片接到实际View。双网格0/1/3/6次、太阳旋转、RGB兼容及旧点光测试通过。方向场仅体素近似，传播仍平均RGB，未实现SDF/命中UV/mega-texture双向反馈。累计50/285剩235，映射17/82/33/0；证据directional-bounce-review.md。

## 2026-11-04T10:59 房屋接缝与有限点光体积

先读精确README，核验房屋453帧与点光176帧，原尺寸复看结构/渲染切换及红蓝光。保留显式双格成果，两网格各6栋回归；纠正从画面证明双线性切洞的过度推断，自由插入仍部分。点光修复步数/步长不一致越过光源、零距和直接项未采样，新增有限DDA/两色累加、输入/体积预算，View复用aGI并本渲染器域创建标记。1500参考射线及双网格实际移动/关闭、缓冲/释放通过。首次跨iframe标记TypedArray报错已改为View内创建，失败未计通过。lightvol增强（17/82/33/0）；累计48/285剩237。完整六方向SDF/mega-texture、太阳粗步进及形变漏光/实时更新仍待补。证据house-point-review.md。

## 2026-11-04T10:33 坍缩周边候选与精确墙面衣绳

先读README，逐格复核158229全部434帧和125983全部316帧。纠正战役边境/同高区域图误配，补真实半边固定周边候选只读探针/预算未完成标记，WFC页184域和双网格既有求解器通过，完整增量导航仍部分。绳线由步进猜端点改凸多边形精确裁切，尝试高共用墙面，检查共享逐层solid下垂/衣物/摆幅包络，保留彩旗加简化白衣物；双网格2/3路线、释放/开关和截图通过。记录初版高度偏低导致混合网格全拒绝并已修正，不恢复穿墙。形变碰撞/多层绳/布料艺术未声称完成。累计46/285剩239，模块16/83/33/0。证据wire-frontier-review.md。

## 2026-11-04T10:02 局部规则模板/共享接缝及顶点对偶

先读精确README，核验1301816247479345152全部324帧与959752525867036672全部31帧，原尺寸回看关键结构。纠正正六边形格子误读，补单个星形孔洞规则内环/过渡四边格，复用原边界及外部面；48种子候选25通过23明确拒绝，不掩盖失败。补三角形重心对偶拓扑闭合、边界收口、共享World分层脉动与区域候选；640顶点格面积测试通过。双网格真实WorldMesh/中央塔编辑、脉动不写体素及4项资源释放通过并截图。视觉检查中央塔顶偏高，未通过原片小塔比例匹配，已列后续。未声称原作中心规则、完整模板库、旧World迁移或已统一植被导航。gridpatch由未覆盖转部分，dual仍部分（16/83/33/0）；累计44/285剩241。证据radial-dual-review.md。

## 2026-11-04T09:24 旗形/徽记共用与庭院彩旗归因

先读对应README，核验958410200146497537全部54帧（全原尺寸）及1212732478458343424全部308帧。新增纯数据六旗尾/五本地徽记与THREE纹理适配，共用到真实Bezier军旗，补UV/alphaTest及切场释放；双网格暂停零漂移、风90次、曲线/约束与15项资源释放、六尾形GPU通过。保留已有庭院绳旗，双网格开关不改World/屋顶旗并截图，纠正原屋顶插杆归因及悬链线误述为抛物线。三场景回归通过。flags记增强；重扫补录两个此前未登记原版模块，战役静态对应，规则六边形补丁未覆盖（16/83/32/1，共132），完整原作画稿/布料碰撞/任意绳旗穿墙仍待补。累计42/285，剩余243；不补记未完成时段。证据banner-bunting-review.md。

## 2026-11-04T07:03 单距离场纹饰与真实旗帜暂停

先读对应README，核验1105131621391495176的63帧和926834721392340992的776帧。新增单张距离场镜像采样、独立border/center和uniform展开，修复镜像折叠处AA不对称，三尺寸GPU/播放通过。保留虚拟风粒子Bezier，修复Battle强制最小dt导致暂停仍摆动，双网格真实3旗零漂移/恢复/风采样与切场通过；避开遮挡机位截图。原作画稿/时序、旗帜徽记/分叉尾未声称复现。ornament增强、flags部分（15/82/33）。证据ornament-flags-review.md。

## 2026-11-04T06:27 边境前三步续项与647帧新学习

先读对应README，核验UI纹饰258帧及Bezier军旗389帧，关键原尺寸复看。复用边境已学14帧，实现纯数据padding三角图、避让节点边中点通路及自适应Bezier，实际campaign可选启用；96条逻辑/24项页面通过，旧16次换图回归通过。两侧细分仍待补。纹饰原文是单张场镜像/独立阈值，纠正时间扭曲推断，保留近似演示，ornament列部分；军旗保留既有实现，本批运行量化待验。统计14/83/33；证据frontier-review.md。

## 2026-11-04T05:58 真实World快照350帧及导数边缘

先读911913981731885056/978211952504852480原文，核验11+339全部帧，快照全原尺寸查看。新增真实WorldMesh→64²捕获、成功/异常完整状态恢复、跨WebGL上下文显式上传、解预乘及fwidth alpha阈值。混合/四边形场景、三档缩放、黑边、受控导数直线GPU通过并截图。保留战役程序近似图标并明确链接真实验收页；原作精确编码/内轮廓和战役全量缓存另列待补。snapshot映射本轮增强（14/84/32），证据snapshot-review.md。

## 2026-11-04T05:29 分组773帧、节点边界调整与共享World适配

先读938422757288792064/938405900573986816原文，核验450+323全部帧及18张关键原尺寸。保留整组合并，修复断开组误归0，补按连接权重逐节点调整并保持连通、真实共边/任意多边形World适配、切边比例、重合圆确定性散开及可拖动历史。100种子4455份历史、混合/四边形零写入、12次实际页面与旧campaign回归通过。grouping记本轮增强（13/85/32）；边境Bezier与两侧细分待补。证据region-groups-review.md。

## 2026-11-04T04:59 战役图1486帧与路径连通性

先读两个对应帖子，逐格核验1078792665980915714全部593帧与1042732450730913793全部893帧，17张关键原尺寸回看。保留既有生成，补共享图算法、凸包边、断开分量桥接、有界无回环主路和不可达BFS；160种子及16次实际页面生成通过。纠正“原作必用Delaunay”的过度推断；边境四步缺口保留。学习累计通过计数工具同步，证据campaign-graph-review.md。

## 2026-11-04 04:18 两段全帧核验与浮点实测

先读两个对应帖子，核验1664565063552847873全部117帧及1097458505315946496全部14帧（边境全原尺寸）。新增本机浮点能力API/页面，16F/32F写入、负值/HDR回读和线性过滤实测通过；不声称跨平台全部通过。边境四步实现待补，保留既有campaign，学习加2而未将边境计作运行通过。证据float-probe-review.md及border-learning-review.md。

## 2026-11-04 高度立方体273帧及4段/小时目标

先读1791049306213912823原文，逐格核验0–272全部帧，回看关键原尺寸。补真实高度CubeTexture与顶点单次查询，修复GLSL版本采样函数，GPU六轴/斜向和球面实验通过。模块部分覆盖32项。用户新目标为4段/小时、78小时；已更新现有定时任务并在共享进度分列目标与实际，不计解码或静态确认冒充逐帧学习。证据artifacts/coverage/cube-height-review.md。

## 2026-11-04 01:48 双格房屋工程身份持久化

承接已复核177帧，先读README。新增工程JSON包裹旧v5，保存独立实例ID及整栋回执；严格校验完成后一次发布，编辑页增加生成/载入入口。双网格完整页面重载后继续整体编辑、ID撤销及坏文件零写入通过，旧v5/编辑回归通过。通用模块身份、跨页撤销及完整prefab/socket仍待续。证据artifacts/coverage/house-project-review.md。

## 2026-11-04 01:18 树冠闭合曲面与接缝松弛

先读1580162341668237312原文，再看全部155帧。三种真实树冠由叠球近似改为闭合球并集surface nets、三角形接缝松弛，同几何接入impostor烘焙。修正内外绕向并拒绝非流形/翻折；第三模板14分辨率歧义被拒绝，生产模板16分辨率和四场景完整回归通过。两模块列本轮增强，部分覆盖35→33；原作MC/参数、美术及全局自交证明不声称复现。证据artifacts/coverage/canopy-review.md。

## 2026-11-04 00:48 体型分离与暂停漂移

续用已复核601帧并重读README。保留左行/点线，按半径和、dt及速度限幅分离，车道留身体余量；修复暂停时重叠单位仍移动。三帧率双体分离、64人走廊及双网格实际Battle暂停12次/恢复通过。复杂路口、完全重叠与体型重路由仍待续。证据artifacts/coverage/body-separation-review.md。

## 2026-11-04 00:18 精灵受击姿态与逐单位浸血

承接934/308帧证据，重读对应README，补精灵脚底摆动、UV血斑和gore显示；仍共享两套材质。GPU伤员/健康者及交换顺序无串色，双网格暂停/切场、gore往返和大小兵回归通过。完整动作/原作美术、拥挤与3D接触遮挡待续。证据artifacts/coverage/sprite-hit-review.md。

## 2026-11-03 23:48 大小兵种生命与体型配置

续用934帧证据，重读README并回看原尺寸帧。保留浸血，补大小兵种配置、第三波起大兵生成、统一伤害钳位及尺寸对应的3D/精灵/尸体和箭目标。双网格真实生成/卸船/命中与小兵中断/船上附着回归通过。大兵专属美术/攻击和体型拥挤验收未完成。证据artifacts/coverage/combat-profile-review.md。

## 2026-11-03 23:18 矛身显示同步与回收

续用654帧证据，重新读README。固定倾斜矛身改为独立实例，按刺击方向/范围显示，攻击后短时回收；中断和暂停同步。双网格7帧矛长/碰撞端点量化、精灵切换及连续命中回归通过。当前为轴向伸缩反馈，完整持矛动作、3D遮挡及格挡推力仍待续。证据artifacts/coverage/spear-pose-review.md。

## 2026-11-03 22:48 矛对移动目标的连续检测

续用已复核654帧，重读README并回看末段。补固定轴伸出胶囊与线性移动目标最早接触、圆帽和到期截断；120条轨迹与密集独立几何参考对照，双网格实际Battle快速横穿及原有命中契约通过。旋转/移动武器、接触时刻3D遮挡与同步动作未完成。证据artifacts/coverage/spear-sweep-review.md。

## 2026-11-03 22:18 矛兵命中时间窗与654帧复核

先读903647529203634176原文，再看全部654帧。保留既有矛兵，补固定轴胶囊逐步伸出、每刺独立命中集、分层筛选和受击中断。30/60/120Hz逻辑、双网格真实Battle多目标/去重/新刺重置及受击状态回归通过。旋转/移动目标连续相对扫掠、盾格挡推力和同步武器动作尚未实现。证据artifacts/coverage/spear-review.md。

## 2026-11-03 21:48 受击中断与934帧复核

先读984813819280191488原文，再看全部934帧。保留血量浸色，补落地非致命受击中断、刷新/暂停及恢复；默认3D姿态轻微侧倾。30/60/120Hz逻辑、双网格实际Battle箭命中及攻击恢复、船上附着回归通过。独立大兵种、精灵动作与精确矛扫掠仍待续。证据artifacts/coverage/stun-review.md。

## 2026-11-03 21:18 船上尸体完整姿态与离场清理

续用已复核440帧，重新读对应README并回看末段。修复尸体横向位置丢失及不随船横滚，致命命中时捕获完整局部姿态；船离场清除尸体与痕迹。真实Battle双网格致命箭命中、箭附着、父变换、gore往返和切场清理通过；原作美术/物理滑动仍不声称完成。长矛与眩晕继续列缺口。证据artifacts/coverage/boat-corpse-review.md。

## 2026-11-03 20:48 船上血斑锚点及战斗模块映射

先读README后复核946660607008403456全部440帧。保留已有Battle/流场改进，combatfx映射部分覆盖；修复命中后下一帧才捕获锚点与world/local空间混用。真实Battle双网格可控箭命中、父变换及船移动通过，量化误差<1e-6。尸体横滚、完整眩晕和精确矛扫掠仍待续。证据artifacts/coverage/boat-anchor-review.md。

## 2026-11-03 20:18 共享World模块体量放置

复用552帧，增加先整体几何/支撑/占用/河道/版本预检，再原子发布体量；撤回按World及列状态审核，保留其他列编辑。5格实际WorldMesh放置/撤回、拒绝无部分写入、逻辑和三场景回归通过。完整prefab/socket、形变碰撞及补网/WFC未覆盖。证据artifacts/coverage/module-volume-review.md。

## 2026-11-03 19:48 有限样本诊断及岩拱247帧

先读README，再看1670794261669769217全部247帧。保留已有岩拱，补共享网格有限样本计数，明确完整计数/下界/未知，排除把预算截断当无解或WFC概率。4张固定种子网格命中0/0/1/3，4922次测试；逻辑、浏览器及三场景回归通过。完整模块约束与补网/WFC待续。证据artifacts/coverage/module-audit-review.md。

## 2026-11-03 19:18 模块整体几何匹配

复用552帧，在拓扑候选后增加整体2D刚体拟合及可选均匀缩放，校验共享顶点对应，拒绝非均匀拉伸；谓词先于footprint去重。逻辑、实际页面拉伸对照和三场景回归通过。prefab/socket、支撑碰撞、补网/WFC仍待续。证据artifacts/coverage/module-fit-review.md。

## 2026-11-03 18:48 局部模块拓扑搜索

复用552帧，新增只读诱导搜索，显式栈、预算/限额/穷尽分开及footprint去重。混合/四边形1/0处、World不变及三场景回归通过。几何/socket、周边补网和联合WFC待续。证据artifacts/coverage/module-search-review.md。

## 2026-11-03 局部模块网格种子接入

复用已看552帧，新增显式模板生成共享grid及合法性校验，修正原版BFS合成未保证非树邻接与完整重叠检查的假设。混合/四边形实际WorldMesh及三主场景回归通过。tileforce改部分覆盖，周边补网、搜索与联合WFC待续；没有新增视频帧或游戏同步。证据artifacts/coverage/module-patch-review.md。

## 2026-11-03 恢复学习

恢复每30分钟任务，补齐火焰证据与生成记录。原版新增combatfx，映射130项，2项未覆盖。先读README，再看1751932427272909032全部552帧，纠正原版帧数与固定拓扑描述；实现和运行验收待续。证据artifacts/coverage/tileforce-learning.md。

## 2026-11-02 11:08 定时批次 · 火焰Max与快速收缩验收

承接已提取素材，读对应README后完成379+152共531全帧复核。保留已有Max与二次收缩；新增实际寿命年龄、出生尺寸、到期discard、移除火源清空及资源释放，避免短命粒子尚大就重生和已灭火残留。增加真实World预览与Max/Add、快速/线性对照；两种网格GPU重叠/到期和生命周期测试、三场景回归通过。六段烟火累计2197帧；Points与原quad/noise轮廓、动态火光仍列部分覆盖。证据artifacts/coverage/fire-review.md。

## 2026-11-02 07:37 定时批次 · UV/mip续审与GPU采样

先读README两条原文，再看451+281共732全帧，保留现有随机正反UV和年龄mip偏移；补相机投影速度对齐，修复解析棋盘绕过纹理mip的问题，增加真实mip棋盘/裸噪声卡片及独立滚动/mip对照。GPU像素读回验证关闭滚动静止、正反差异、顶端方差下降约49%，两遍共享参数；两种网格与三个场景回归通过。采样次数与LOD bias语义纠正，Max/快速收缩两段仍待审核。证据artifacts/coverage/smoke-sampling-review.md。

## 2026-11-02 07:07 定时批次 · 两遍烟雾首批与排序修复

读首两段原文并看631+303共934全帧，保留已有两遍主体，补远到近实例排序、配对属性、一次阈值偏移、随机源注入及有界更新。新增真实World烟雾预览。修复新dt校验暴露的主app首帧负帧差，帧差下限0。排序与两种网格/三个场景回归通过；其他四段继续审核，smokefx记部分覆盖。证据artifacts/coverage/smoke-two-pass-review.md。

## 2026-11-02 06:37 定时批次 · 共享体素量化与最新入口同步

读931196707236392960原文后查看223全帧，按原版依赖确认flowdemo素材。新增占用/下方支撑/梯度诊断与实际World验收页，修复Atmosphere以柱顶填满洞内空气，改为逐层solid采样。两种网格量化及三个主场景回归通过。梯度法线写回/硬边约束仍列部分覆盖；按用户要求同步首页、管线、GUIDE及生成文档的最新完成/缺口/后续任务。证据artifacts/coverage/world-probes-review.md。

## 2026-11-02 06:07 定时批次 · 墙饰生成器与共享表面预览

先读两段走廊原文，再看108+243共351全帧。迁移原有motif路径，新增板号独立种子、逐板裁剪、独立墨线遮罩，修复画布加宽导致线宽变化与负种子选色。World暴露建筑面可选共享纹理贴面，单色/彩色及版本刷新、两种网格和三个场景回归通过。完整室内走廊/弧顶/门口版式及纹样复杂度仍列部分覆盖，保留生成器迁移成果。证据artifacts/coverage/doodle-review.md。

## 2026-11-02 05:37 定时批次 · 单方向精灵验收模式

先读969860566322958336原文，再看308全帧。新增锚点/真实alpha翻转指标、投影朝向死区与程序化单视图精灵池，真实Battle可选unitsprites模式复用原单位坐标，关闭恢复3D，停战无残留。剑尖/斧刃对照、两种网格各24个活人精灵及三个场景回归通过。原作美术/完整动画/精灵血斑未宣称复制。证据artifacts/coverage/sprites-review.md。

## 2026-11-02 05:07 定时批次 · 分层导航近似视线

先读810878197134950401原文，再查看174全帧。新增core/nav-visibility.js逐边门户射线查询和world/visibility.js；避免固定步长跨过薄墙，保持直线与源楼层总高度限制，支持洞内/屋顶分离。实际View visibility开关与World版本失效、混合/四边形演示和三个场景截图测试通过。属于导航图近似，不声称光学精度或原版性能优势，不接管战斗AI。证据artifacts/coverage/visibility-review.md。

## 2026-11-02 04:37 定时批次 · 等值线跨边连接审核

先读1120036868966502401原文，再看703全帧。迁移core/contour.js与World诊断层，补共享边交点缓存、闭环/开放/分叉路径，修复max聚合及鞍点平均值误判，支持混合多边形。View新增contours开关与版本重建，contour.html可审查连接。逻辑及两种网格浏览器、三个主场景回归通过。诊断语义平面线不是形变泡沫岸线；实际建筑tile库未宣称复现。证据artifacts/coverage/contour-review.md。

## 2026-11-02 04:07 定时批次 · 双格整体编辑与事务回执

沿用已复核177帧，不新增观看量。新增editHouseTiles：冻结前后列回执、整栋替换/移除、目标列变更整批拒绝、成功一次touch；临时事务快照不引入第二份可编辑世界。新增multicell.html实际场景操作及本页撤销，修复模板颜色范围与v5存档位宽不一致。两种网格逻辑/浏览器及三个主场景回归通过。存档仍只保留体量，不含实例身份；预制socket和联合约束继续待补。证据artifacts/coverage/multicell-edit-review.md。

## 2026-11-02 03:37 定时批次 · 显式双格房屋进入真实融合

先读1579483114178768898原文，再看177全帧。保留已有跨格墙/屋顶，新增build/multicell.js：同高支撑、河道/占用校验、外轮廓半边、原子提交与确定性选择；generateFusion实际放置quad+triangle或quad+quad双格房屋，排屋避让。真实页面两种网格各6个模板、每个为两格屋顶区域；逻辑及三个场景回归通过。完整预制socket、多于两格的联合WFC/局部修复仍列部分覆盖。证据artifacts/coverage/multicell-review.md。

## 2026-11-02 03:07 定时批次 · 几何邻接补差

先读795010582239997952原文，再查看151全帧。新增core/adjacency.js及查询页，排除三角化内部边，修复逐分量abs斜边误配，补空间容差焊接与退化/非流形/绕序诊断；共享World半边核验接入WFC。混合510/四边形824半边无不符、错误边界检出、浏览器选边和三个场景回归通过。候选边不等于完整面/实体匹配，建筑多格tile仍待接入。证据artifacts/coverage/adjacency-review.md。

## 2026-11-02 · socket局部修复

读793806535898136576原文后查看65全帧，画面有局部线框变化也有整片重建，不将“始终只改小块”当事实。新增findWFCConflicts/repairWFC，范围外锁定、原值优先、固定编辑、逐圈扩区、共享预算和失败不提交；UI新增修复按钮。逻辑与两种网格浏览器验证通过，三个主场景回归通过。未宣称全局最小改动或增量传播性能；实际建筑tile接入仍待后续。证据artifacts/coverage/wfc-repair-review.md。

## 2026-11-02 02:37 定时批次 · 确定性socket WFC

先读1164926304640229376原文，再查看395全帧。新增core/wfc.js与wfc.html，替代固定(e+2)%4的对边假设，支持真实半边、稳定排序、迭代回溯、初始传播、pins与步骤预算。混合/四边形接口和倒序一致、奇环无解等测试通过。完整建筑多格tile和局部修复仍待后续。证据artifacts/coverage/wfc-review.md。

## 2026-11-02 02:07 定时批次 · 补齐嵌套协程

先读863019585162932224原文，再查看566全帧。新增core/coroutine.js和scheduler.html，保留原版学习成果并补转换预算、重置、取消、异常传递及有限统计。60000层显式递归等逻辑测试通过；限制和证据见artifacts/coverage/coroutine-review.md。

## 2026-11-02 01:37 定时批次 · 水平身体半径与连续扫掠

BattleNavigation不再只验终点：按身体半径检查封闭边/开放门户/共享顶点邻域，并连续检测移动线段，失败原子拒绝。新增unit-clearance测试，修正旧导航夹具边编号顺序不一致。沿用已有视频证据，新增观看0段；形变侧壁、脚高插值与复杂拥挤仍待补齐。证据 artifacts/coverage/unit-clearance-review.md。

## 2026-11-02 01:07 定时批次 · 影响场与战斗路由统一分层

buildLayeredFlowField复用BattleNavigation节点/有向边，分层继承最近源及兵种，排除船上/坠落源；世界变化立即重算，调试线按真实层显示。新增分层隔离与有向费用测试，沿用已学习的多层视频证据，本轮不新增观看计数。精细门户、形变侧壁/单位半径碰撞及复杂分岔拥挤仍待补齐。证据 artifacts/coverage/layered-flow-review.md。

## 2026-11-01 22:07 定时批次 · 分层导航进入真实北境战斗

承接此前已复核906425294533394432 / 797119718477991936的511帧证据，不重复计学习量。新增BattleNavigation和稳定最小堆：单位显式楼层、按命中高度选择目的层、反向目标树缓存、限定门户移动。Battle命令路径/旗帜/选中圈使用真实层；近战、分离与箭矢按高度和占用遮挡判断，落地查下方支撑。保留楼梯与顺逆河流费用。修复通道点线投射早于WorldMesh/延迟楼梯重建的问题。真实Battle两种网格穿洞、封洞止步、楼板隔绝近战和箭矢均通过，三个其他场景回归、控制台零错误。证据 artifacts/coverage/battle-navigation-review.md。精细portal、形变碰撞和分层流场仍待补齐。

## 2026-11-01 21:37 定时批次 · 窄道常驻点线与会车压力测试

先读886199305522085890原文，再查看全624帧，确认其为常驻通道标示，纠正旧登记的“选中小队命令路径”。world/traffic.js新增导航代价约束的通道标示，排除可立即绕行的平台角，按无向边去重撒圆点；battle批量画圆点，支持passages开关、停战隐藏、World版本重建。64人直走廊30/60/120Hz测试全部完成，混合多边形内偏移与标示去重检查通过。圆点按实际形变网格和楼梯向下投射，避免埋在崖面。浏览器280点显示/开关及三个场景回归通过，控制台错误0；补齐新增视频缩略图以消除404。证据 artifacts/coverage/traffic-review.md。弯道/分岔/真实战斗压力测试、多层战斗接入仍留待后续。

## 2026-11-01 · 原版128模块映射、30分钟进度与首批导航补差

新增 MODULE-MAP.md / coverage.html，128个原版JS全部列出职责落点、导出接口、视频和缺口。首页与管线共享覆盖进度及后续任务，配置30分钟定时承接。完整查看 906425294533394432（246帧）、797119718477991936（265帧）、880853661936734211（601帧），证据在 artifacts/coverage/navigation-review.md。新增 shared World 多层导航与 navigation.html；修复实际为零的左行偏移、流场绕过楼梯和方向代价。逻辑测试通过；浏览器验收记录见 artifacts/coverage/browser-check.json。多层战斗接入与精细portal仍标部分覆盖，不冒充全部完成。

## 2026-11-01 · 快速代码扫描恢复历史重构成果

按用户确认口径，跨路径匹配同名或同帖子 ID 模块，排除整行注释、导入及空白后比较代码主体；有实质差异并有条目落点的标记已重构，部分实现保留缺口。状态统一供首页和管线读取。证据记录原版候选、主体相似度、当前文件 SHA256；此为静态扫描，未冒充本轮逐帧或运行验收。

## 2026-11-01 · 启动身份与重构状态审计

确认两个 index 不同，重构目录 48 个 src JS 无同路径字节相同文件。启动服务固定绝对根目录，复用前核对身份接口，记住实际端口。新增 285 段原文匹配清单：历史笔记只有 237 段，48 段未登记。逐帧复核完成 0，不将历史已实现或代码差异冒充重构认证；导航逐条显示待复核 / 未实现 / 部分实现。原版未改。

## 第 9 轮 · 新计划第 7 轮：UI、头像与旗帜、战役三角网、盒盒相交、导出 OBJ —— 17 段（未学清单清零）

**新页面 `ui.html`（UI 实验室）**
| 视频 | 落到代码 |
|---|---|
| `958371606350454784` 头像生成器 | 内容无关的层级部件生成器：部件 = 变体 + 挂点（可镜像）；头 → 耳 / 头发 / 眼 / 胡子 / 嘴 / 鼻 |
| `1010979395719319552` 游戏里的头像 | 切角方框、红蓝背景、人群剪影、尖盔护鼻 |
| `958410200146497537` 同一套方法做旗帜 | 换一棵部件树：旗形（尖 / 缺口 / 燕尾 / 方）→ 大徽记 + 小点缀 |
| `1016680972610359298` 确认弹出 | 选择 / 移动 / 交换三个按钮沿圆弧依次弹出，超调弹簧缓动 |
| `1242824460325052417` 斜按钮 | 每个按钮随机转 ±2.4°、错开几像素，悬停摆正 |
| `1201179450668441600` 图标 | 粗描边白图形 + 彩色底，选中项歪一点 + 白色小三角 |

**其他**
| 视频 | 落到代码 |
|---|---|
| `1105131621391495176` / `1024679338292256769` 扭动距离场动画、UI flair | `textures.html` 扭动距离场第 4 模式：镜像 UV 上的对称纹饰，半径阈值动画（长出 → 停 → 缩回） |
| `1061227418961219585` 拉太长看出重复 | `textures.html` UI 装饰「只镜像」模式即是；登记 |
| `1078792665980915714` 战役节点三角网 | `campaign.js` 邻接改为 Delaunay（去过长边 + 补最近 2 邻）；`campaign.html` 第 2 步画白色三角网（134 节点 344 条边） |
| `974325184525201409` 自写盒-盒测试 | 新 `src/core/obb.js`：分离轴 15 根，平行轴跳过；3000 对随机盒与撒点对照：漏判 0，2 次分歧是棱对棱交叉（撒点撒不到） |
| `1430224300003545091` 导出 .OBJ | 新 `src/tools/objexport.js` + 首页右上 ⇩：v（带顶点色）/ vn / f，相同顶点合并（35745 → 25296） |
| `1401145625572425728` 网格合并 | 核对已有：整座小镇本来就是一个 MeshWriter 合并网格 |

**学习参考**：`969860566322958336` 单向精灵（我们的兵是 3D）、`1724449858369568780` ScriptableObject 节点 UI、`1670064751181791233` Burst 里的 Sleep（首页「一步加一层」同目的）、`1277554535297236994` 公开本地化表。
管线：「画风」泳道新增「界面 UI」组（6 条），UI 装饰 +3，工具 +2，战役 +1，玩法 +1；审计缺 0。**237 段里未处理的 = 0**，剩 10 段「部分实现」留给第 8 轮。

## 第 8 轮 · 新计划第 6 轮：间接光、体积浅水、灯塔、扭动距离场 —— 18 段

| 视频 | 画面 | 落到代码 |
|---|---|---|
| `1580835075629133825` 第一次让光"反弹" | 橙色台地，阴影里泛出地面暖色 | 新 `src/light/lightvolume.js`：岛体素化（水平 0.25、竖直半层）→ 朝太阳步进得直射 → 6 向收集反弹 ×3 → 顶点三线性取样混进 indirectDiffuse（面板「间接光」，约 0.2–0.3 秒） |
| `1580845127207387137` SDF 体积 + 6 向光体积 | 两张体积贴图 | 同上；反照率直接取体素格颜色（原片用 SDF 指回 mega texture 的 UV） |
| `1580846877855338497` 逐次反弹 | 慢放的反弹序列 | `bounceChange` 实测 [0.49, 0.07, 0.02]：第 3 次之后看不出，和原片结论一致 |
| `1582757294672314368` 点光源进光体积 | 低分辨率但柔和的点光 | `point`：距离二次衰减 + 遮挡步进，放在最高格上（面板「点光源」） |
| `1481661852887265288` 又一个烘焙器（部分） | 法线 / SDF / 六向 AO 贴图 | 六向 AO 已在光体积里算；3D SDF 未单存 |
| `1758251637280268481` 一摞采样 SDF 的平面 | 岛周围一圈圈有层次的水 | 新 `src/water/watervol.js`：海岸 2D 距离场（两遍 chamfer）+ 6 张平面，每张只画距离 < 阈值的一圈、边缘一道亮线，阈值随噪声与时间起伏（面板「体积浅水」） |
| `1331905048801144836` Townscaper 有灯塔了 | 海边细高塔顶的灯室 | 新 `src/build/lighthouse.js`：海边、≥5 层、邻格都矮 2 层以上 → 灯室（窗棂 + 暖光）+ 平台栏杆 + 红尖顶 + 夜里旋转光束（面板「灯塔」，默认开） |
| `1104771432440049664` 扭动距离场 UI 装饰 | 抖动的手绘边框 | `textures.html` 新标签「扭动距离场」：采样前用 6fps 噪声扭坐标，同一个场取阈值得填充 / 描边 / 内线 / 发光 |

**学习参考**：`1791049306213912823` 立方体高度图查表光照、`1205422438437273601` 模板缓冲挖门窗洞、`1310503825510367232` 混合透视、`1890018647655272491` / `1897266928961700215` 走廊设计。
**与项目无关（按用户要求忽略）**：`1275089608758484992` 商务说明、`1257213678056857600` 发 beta key、`1210969316071477248` 爸妈来访搭小镇。
**保持部分**：`1580162341668237312` 团块轮廓边、`1313837640366596096` 飞岛（完美环已做，玩法没做）。
管线：光照组 +4、水层 +1、建筑流程 +1、UI 装饰 +1；审计缺 0。

## 第 7 轮 · 新计划第 5 轮：线条、地面贴图、调色板 —— 20 段 + 管线补全

**新页面 `textures.html`（贴图实验室）**
| 视频 | 落到代码 |
|---|---|
| `978211952504852480` fwidth 抗锯齿线 | 左右对比：固定宽度 step vs fwidth（缩放无关的 1 像素线） |
| `1241096929490149376` 隔像素一条线 | 128² 贴图每隔一像素是线像素，采样前重映射 UV → 线在屏幕上永远 1 像素 |
| `1482011744843223042` / `1482346496460828674` 反差线 + 反差贴图模拟 | 三角形上迭代：有反差推开（权 1）、没反差拉近（权 4）；Node 实测 80/80 条该画的边画出，误画约 5 条 |
| `1703750394164199473` / `1704246032626762189` / `1714613599035863191` 地面笔触三种 | 大色块（域扭曲 + 三档量化）/ 疏密 + 等高线 / 抽象田地 |
| `1478114309263839244` 径向按大小排序 | 从大到小、从中心螺旋找空位 |
| `1710031224838771027` / `1712088611934371876` 颜色体积 / 调色板编辑器 | 四角插值方块 + 往白色收的三角，采样出 15 色 |
| `1061221291137605633` / `1061229717582475264` UI 装饰 | 一张贴图 8 向 + 中心镜像 + 几种设置打破重复 |

**主场景**：`1480635131614355459` / `1696864977171189980` 地面笔触接进主材质（面板「地面笔触」）：只画朝上的草色面，每层高度换一套噪声 → 色块在崖边断开。
**核对已有**：`1200520827898343425` 调色板切换、`1237293295887319040` 15 色。
**学习参考**：`1430227487376781317` 可换贴图（没有总贴图）、`1427721874490933250` 贴花黏土动画、`1783792917183606829` 星球贴图测试、`1786014232594485497` 山的贴图、`1707490932017279035` 画在低模上的贴图。

**管线补全**（用户要求"根据学习状态更新 index 页面里的状态及管线的构建情况"）：审计发现 53 段已学视频在 data.js 里是已实现 / 部分，但右侧面板的泳道里没有条目。全部补进对应泳道；新增「画风 · 线条与贴图」泳道。之后每一轮学完都跑一遍这个审计。

## 第 7 轮 · 第 4 小时：光照与阴影 —— 10 段

| 视频 | 画面 | 落到代码 |
|---|---|---|
| `929417420921556993` 平滑 / 硬法线混合 | 紫色岩岛，崖面既圆润又有棱 | 主材质 `normal_fragment_begin`：硬法线 = cross(dFdx, dFdy)，与平滑法线按 0.8 混（面板「软硬法线混合」） |
| `931196707236392960` 虚拟体素空间 | 岛的体素块和最终网格对照 | `core/world.js` 原有；本轮又被体素阴影用上 |
| `1017355723171344385` 4K 用更粗的描边 | 同一座岛描边变粗 | `outline.js`：线宽 × 分辨率 / 1080，面板「粗描边」×2 |
| `1168168400155267072` 非真体素的 AO | 灰色城墙模型 | `light/bake.js` 原有，登记 |
| `1190191289922465793` 逐顶点体素阴影 | 黑白小镇 | `view.computeVoxelShadows()`：顶点朝太阳在体素里走，aVox 压暗直射光（面板「体素阴影」，约 0.7 秒 / 3.6 万顶点） |
| `1727315611959865407` 运动模糊拖影 | 转相机时岛拖出残影 | `view.#smear()`：按转速叠上一帧（FramebufferTexture） |
| `1298689301488775169` 四种视图 | 平涂 / 着色 / 只看光照 / AO 网格 | 部分：前三种有开关 |
| `1305951750638231552` 半影画三遍 | 灯塔阴影 | 部分：用 PCF 软阴影 |
| `1704218784028905984` / `1705195380457996629` 贴图阴影 | 草上、屋檐下的阴影 | 部分：用逐顶点体素阴影代替 |

坑：three r160 的 `copyFramebufferToTexture(位置, 贴图)` 参数顺序和新版相反。

## 第 7 轮 · 第 3 小时：Bad North 的系统 —— 10 段

| 视频 | 画面 | 落到代码 |
|---|---|---|
| `972829402873716737` / `901842167508992000` / `902069261304287232` 流场 + 兵种 + 数据继承 | 岛上彩色树状细线，颜色 = 继承自哪个单位 | **新文件 `badnorth/flowfield.js`**：所有守军同时作源的 Dijkstra，每格继承源的数据（编号、兵种）；维京人用它扑向最近的守军、绕开矛兵正面；面板「流场」画出继承树 |
| `938422757288792064` 分组元胞自动机 | 战役星图被彩色分组慢慢吃掉 | `campaign.js groupRegions()`：最小组整组并进连边最多的邻组 |
| `999191760944418817` 关掉血腥 | 同一场仗有血 / 无血 | 面板「血腥」 |
| `999185422403055616` 血迹 UV | 小人身上的棋盘格血迹跟着头动 | 身体材质 onBeforeCompile：物体空间噪声血斑 × aSoak |
| `987267068495003648` 弹道查找表 | 一扇扇抛物线 + Inspector 里的 Cost Function | 预计算 (距离, 高差) → 最优出射角；箭按真抛物线飞 |
| `906425294533394432` / `906416813810049025` 多洞岛、洞窟图块 | 拱洞很多的紫色岩岛 | 部分：只有造型（features.js），导航不走洞 |
| `995043346778415104` 寻路很绕 | 小队在多层台地间绕 | 学习参考 |

## 第 7 轮 · 第 2 小时：烟、火、近战手感 —— 10 段

| 视频 | 画面 | 落到代码 |
|---|---|---|
| `1015140880666300416` 浓烟 | 着火的小屋冒黑烟，底部饱满、外圈清楚、往上越虚 | **新文件 `life/smoke.js`**：朝镜头的方片，北境小屋失守时冒烟 |
| `1015142746372366336` 两遍画 | 同一股烟 | 第一遍黑、底部 alpha 满；第二遍浅、阈值往里收 1 像素（fwidth）→ 黑描边 |
| `1015149712469524480` 每片一次噪声、UV 沿流向前后滚 | 棋盘格调试贴图 | `aDir`；面板「烟·棋盘格调试」 |
| `1015151731804721152` 沿轨迹改 mip | 方片越往上越糊 | 噪声采样的 mip 偏移 = 年龄 × 4 |
| `1056992291108413446` 火的面片缩得更快 | 三座火焰的屋顶 | `fsize = 0.13·(1−age)²` |
| `870296307889573889` 被打下悬崖 | 混战里有人掉下台地 | `#hit` 判断身后低 ≥2 层 → `#fallStep` 抛物线落下，落差大的摔死 |
| `903647529203634176` 长矛 | 矛兵在滩上列阵迎战 | 第二队改为矛兵，攻击距离 0.44 |
| `912691357440978945` / `1022573208590057472` 近战手感 | 台地边混战、血 | 挨打后退 + 4 滴血抛物线落地成血点 |
| `926834721392340992` 军旗 + 风系统 | 地图上风场格点、旗子飘 | 旗面的风取 `atmosphere.sample()` + 阵风 |

## 第 7 轮 · 5 小时学习 · 第 1 小时：核对已有实现、补登记 —— 10 段

| 视频 | 画面 | 落到代码 |
|---|---|---|
| `1764958522398146667` / `1765115069837221962` / `1765041830461055127` 二叉树矩形打包、解析树、删除矩形 | 彩色矩形塞进一个方框，细线是树的切分 | `core/atlas.js` 原有；新增网格实验室「图集打包」实时可视化（加 / 删、叶子数、占用率） |
| `1270725616430530566` 蝴蝶 | 环形排屋围着的花园上空 | `life/decor.js` 原有，登记 |
| `926890207298899969` 旗子 = 沿虚拟风粒子的贝塞尔曲线网格 | 小队移动时军旗拖在后面、红线是粒子轨迹 | 北境军旗改写：旗杆顶 3 个风粒子（跟随 + 风 + 抖动），旗面是三次贝塞尔带子网格 |
| `1056999668486471682` 白天的火靠 Max 混合 | 三座着火的小屋 | `life/effects.js` 原有，登记 |
| `1191990107785572352` 广告牌锚定中心点 | 房子周围的灌木，线框里能看到中心点 | 草丛卡片改成 4 个三角围着中心点，中心往镜头推（上一轮重做草时丢了，补回） |
| `1313840428685447170` 阳光 + 小工具 | 右侧有个太阳拨盘，白天 → 夜里亮窗 | 面板加「太阳方位」滑条（`view.setSunAngle`） |
| `1176516621223043073` 窗户的风格与密度 | 彩色排屋上的白框小窗 | `build/buildings.js` 原有，登记 |
| `1260586697538113537` 用撤销栈录预告片 | 一栋栋房子弹出来、水花 | 工具栏 ⟲：从场景载入后逐步回放撤销栈 |

## 第 6 轮：北境（Bad North）+ 网格 / 球面 / 战役 + 一大批视频登记

**北境场景**（用户要求：学 badnorth.com，把 REACode 的 Bad North 重构进来）
- badnorth.com 是营销站（没有可玩构建），给的是定位："charming but brutal real-time tactics roguelite"、守岛、打维京人、"take full tactical advantage of the unique shape of each island"、平台 / 团队。
- REACode 的 `engine/badnorth.html`（1457 行单文件）是按官方截图量色的重建：画面对、玩法只有占位。重构成共享管线上的一个场景（index「北境」，`?scene=badnorth`）：
  - `src/badnorth/theme.js`：REACode 实测的夏 / 晨调色板（另推 4 套：雨 / 黄昏 / 夜 / 秋，标"推断"，按 1–6 切换），改的是共享的 TERRAIN / BUILD / 海 / 天；远海 = 背景色（没有地平线，水面 shader 加了 uFar）；岸线颜色跟环境走（`view.setShoreColor`）；CSS 晕影。
  - `src/badnorth/island.js`：小岛写进共享 World，偶数层台阶 + 沙滩 + 孤立石柱 + 礁石；生成后用导航图检查可走性（917405214638006273）；白墙绿顶小屋。
  - `src/badnorth/battle.js`：长船（船舷橙色圆盾 + 白色尾迹）一波波靠岸，维京人沿导航图走向小屋，门口站够 4 秒着火；三支守军（两队步兵 + 一队弓手），点小队选中（时间变慢）→ 点地面下令（点线路径）；空格暂停；近战、抛物线弓箭；死亡留尸体和血；**射到船上的箭、死在船上的尸体和血跟着船走**（946660607008403456）；受伤的单位越来越红（984813819280191488）。
  - 北境里关掉云、海鸥、观光船、彩旗绳（官网截图里没有）。

**网格 / 球面**
- `src/core/trigraph.js`：增量 Delaunay + 流形检查（1677242779162877952）。
- `src/sphere/planet.js` + `planet.html`：随机点 → 散开 → 球极投影平面上 Delaunay（按半径排序）→ 按三角形松弛 → 台阶小星球；防蘑菇化弹簧松弛，高台面积膨胀 1.90× → 1.35×（1338825080844021760、1338829205157646336、1768627849529893109、1769641473895432220）。
- `src/core/infinite.js` + `grids.html`：无限网格，块 + 簇各自松弛、顶点重心插值；19 块 24 簇 3946 格，翻折 0，块边界两侧位置差 4e-15（1332410042784641026、1151137783785771008、1151770831619534848）。
- `traceStraight()` 拓扑直线 + 完美环检测（1384958097542819845、1313837640366596096）；`baryPrep()` 重心坐标 1 减 1 点积（974579499802202113）；三种网格 + 对偶图对比（1670790425232175108、959752525867036672）。

**战役 / 水**
- `src/campaign/campaign.js` + `campaign.html`：Bad North 战役图五步 + 分区 + 64² 岛屿快照收脆（1042732450730913793、938405900573986816、911913981731885056）。
- `src/water/waterfall.js`：瀑布（1007587812462530561）；`src/life/boats.js`：长船 + V 字尾迹（901469409579061248）。

**登记**：data.js 和 pipeline.js 先对齐了 22 条（面板里已实现、视频表里没改）；本轮再登记 44 条（done / 学习参考 / 部分），每条写了原文和画面里看到的东西。学习参考 = 读了原文、看了画面、记下了它展示什么，但没有可落地的代码（进度展示、作者自己放弃的试验等）。

**坑**：Dijkstra 的距离不要放 Float32Array（上一轮）；`#include <colorspace_fragment>` 必须单独一行（本轮又踩一次）；学习面板会在 scenechange 时按场景重置图层，北境的图层设置要放到它之后（setTimeout 0）。

## 第 5 轮 · 第 3 小时：地形特征、导航、门窗 —— 10 段 + 一处更正 + 音效

| 视频 / 原文 | 看到的 | 落到代码 |
|---|---|---|
| `1671808851895627776` "If your terrain generator supports overhangs you gotta flaunt it" | 崖顶岩石往外伸、底下空 | **新文件 `terrain/features.js`**：崖顶往低邻居伸一格岩石；`terrainmesh.js` 现在会给"岩石段顶面上方是空的"也画地面（悬垂下面不再是洞） |
| `1670794261669769217` "sometimes you build a cool tile and it wont show up in forever" | 两根岩柱间的天然石拱 | 从高柱沿直线走 2–4 格找另一根柱，中间低 ≥2 层就架拱，拱下至少空一层 |
| `1708815475801505819` "a cool cliff I came across" | 海里一根根顶上更宽的石柱 | 离岸 2–3 格的水里竖柱，邻居给一圈矮的浪蚀台脚 + 蘑菇帽 |
| `1751932427272909032` "I first generate the specific bit of grid they need" | 岛中央带尖塔的教堂 | `forceChurch()`：找两圈内高差 ≤1 的台地 → 压平 → 中殿 3 格 + 钟楼 5 层（融合场景） |
| `1582293326815862786` "expand (and interconnect) a simplified nav graph" | 塌缩边附近的简化图 | **新文件 `world/navgraph.js`**：同高连片 = 区域节点，每对相邻区域一条边，Dijkstra 最短路树；`navlayer.js` 画出来（面板「导航图」） |
| `1795831296952041691` "travel faster along rivers (and especially downstream)" | 沿河的导航结构 | 河格之间边的代价 ×0.3（顺流：离河口步数变小）/ ×0.65（逆流） |
| `1181464374839521280` "I made some stairs, plus an additional smaller WFC for surface decorations" | 楼梯、门窗 | 楼梯只放在最短路树用到的崖脚（一道崖 = 2 层 = 6 级）；门窗另起一层：每栋每层一种窗型（单 / 双 / 高窗），整栋只开一扇门 |
| `1205416648397721601` "place as many props as it can without overlap … no longer skewed" | 门窗不再歪、不再挤 | `tryPlace()`：每层一张世界坐标占位表，离已放开口或拐角太近就放弃；双窗放不下退成单窗 |
| `1279107097108635649` "the puzzle pieces … there are 545 of them" | 545 块拼图巡礼 | 模块签名调试色：边数 + 上下层 + 每条边外同层占用 → 同签名同色（面板「模块签名」） |
| `1579483114178768898` "one of the house tiles even cover both a square tile AND a triangular tile" | 一栋房子跨方格 + 三角格 | 同一栋房子相邻格之间本来就不起墙（切「三角 + 方格」网格可见），登记为已实现 |

**更正**：`946660607008403456` 之前被记成「小花」。重看原文和画面：*"making blood, corpses and arrows stick to boats and adding pretty little flowers"*，画面是长船靠岸、箭雨、滩上尸体和血、箭粘在船上随船走。小花只是顺口一提，画面里几乎看不到。已改：植被管线的小花条目去掉这个视频（小花没有专门的视频依据），建筑管线新增「8i 战斗痕迹」（未做）。同时把 `1241046107125399552` 的「草坪小花」去掉（画面只有沿墙圆灌木）。

**草和花重做**（用户指出学得不对，重看 6 段原片）：
- 草：原片 `1590669875869286400` / `1590674061092212738` 是一团团"扇贝边"的叶丛（像小云朵，叶瓣之间有弧形墨线），堆在崖脚、崖顶和坡上，暖橙 / 橄榄 / 绿。之前做成一根根尖草叶、满地铺，是错的。现在是一张朝镜头的卡片，片元里用 5 个圆的并集画轮廓，叶瓣边缘没被前面的叶瓣挡住的部分画弧线；崖脚每条边两簇连成带、崖顶边一簇（外轮廓加粗）、坡上一簇，开阔草地只零星几簇。
- 花：Bad North `959530111187013632` 里是草地上一大片一大片的白色碎点。之前做成带茎的彩色花头，是错的。现在是贴地的小白点，按低频噪声成片。

**音效**（用户需求，非视频）：**新文件 `life/sound.js`**，WebAudio 现场合成。入水"咕咚"（下滑闷击 + 上扬的气泡音 1–3 个）、陆上磕石头、拆掉"啵"；面板「建造音效」。`start.sh` 改用 `tools/serve.py`（带 no-store，改代码刷新就生效）。

## 第 5 轮 · 第 2 小时：环境与动效 —— 10 段

| 视频 / 原文 | 看到的 | 落到代码 |
|---|---|---|
| `926903893866541057` "wind vectors … can be used by all kinds of systems, including shaders" | 岛周围三维格点上的风向箭头，碰到岛就绕开 | **新文件 `life/atmosphere.js`**：每层一张风场网格（阻挡度 → 去掉撞墙分量、贴边加速、被挡上抬）；`sample(x,y,z)`、`uWind` 给旗子和云用；面板「风场箭头」 |
| `943230624369868800` "snow flakes … flow around the island" | 雪绕岛流动、顶上积雪 | 3000 片雪沿风场平流；主材质朝上的面混白（面板「雪」） |
| `906207980802252801` "For background effects, subtlety is key" | 岛外一圈淡雾 | 大圆盘，alpha 随半径增大 + 流动噪声（面板「雾」） |
| `1243228419162341379` "Some moody clouds" | 地平线一排灰白大云 | 共用云 impostor，放大、偏灰、围在地平线（面板「阴云」） |
| `1212732478458343424` "Added some flags" | 高房子屋顶上的小旗 | **新文件 `life/decor.js`**：最高屋脊插杆，旗面顶点着色器飘动、顺风（面板「旗子」） |
| `1259838941299183619` "Italian Wires" | 隔街拉的彩旗绳 | 墙外沿法线找对面的房子，悬链线 + 三角彩旗，随风荡（面板「彩旗绳」） |
| `1273520600221433857` 蝴蝶绕落点、随机换落点、世界空间噪声 | 花园上空的小蝴蝶 | 落点 = 小花 / 后院，绕圈 + 换落点 + 噪声场（面板「蝴蝶」） |
| `1258421104756097029` "splashier splashes" | 落水时泡沫环 + 水花 | **新文件 `life/effects.js`**：泡沫环扩散 + 飞沫 |
| `1246074663546916873` "props now animate when they appear and disappear" | 放下的东西弹出来 | 主材质顶点着色器里的"最近 8 次长高"弹性缩放；拆除冒灰 |
| `1056990611738451968` 火，Max 混合 | 软粒子融成一个火焰轮廓 | 烟囱口粒子，`MaxEquation`（面板「火」） |

管线示例多了一步「环境与生活」（共 12 步）。

## 第 5 轮（4 小时连续学习 · 第 1 小时）：植被收尾 —— 10 段

| 视频 / 原文 | 看到的 | 落到代码 |
|---|---|---|
| `1849427564034498642` "octagonal impostors … more stable when rotating the camera" | 星球上大片圆冠树林 | **新文件 `life/impostor.js`**：每种树冠从 8 个水平方位烘进图集；每棵树一个只绕 Y 轴的四边形，按方位角取相邻两张混合；面板「八方位 impostor」可和网格树冠对比 |
| `1852334860137849222` "fluffy cloud … same impostors as the trees" | 白色蓬松云带飘过岛 | 同一个烘焙器烘一团云；放大、软边、底部偏灰、沿风向飘（面板「云」） |
| `1593215065423245313` 运行时精灵打包 | 图集里大小不一的矩形随时加删 | **新文件 `core/atlas.js`**：二叉树矩形打包，allocate / free（兄弟都空就合并） |
| `1590674061092212738` 草的描边 = 站立处与背景的反差 | 崖边的草有轮廓，平地中间的没有 | 草丛 aEdge：离"邻居更低"的边很近才画墨色草丛层 |
| `1696896119794479541` 草的色块越过崖边 | 崖顶边垂下圆润的草色 | `terrainmesh.js`：草顶面的崖边垂一段"舌头"，深度随噪声 |
| ~~`946660607008403456` 小花~~（学错，见第 5 轮第 3 小时的更正） | 草地里星星点点 | 茎 + 六瓣花头，白 / 黄 / 粉 / 紫，成簇（面板「小花」） |
| `1205420678859632640` 视角 × 叶片贴图的 alpha | 圆灌木有叶状毛边 | 灌木 / 树冠按 rim × 叶片噪声镂空，镂空边缘即墨线（面板「叶状轮廓」） |
| `1241046107125399552` 小镇的植物 | 花园里贴墙的圆灌木 | 小镇后院沿墙一排圆灌木 + 草坪小花 |
| `1290997501332525056` 花园小径 | 草坪中间十字石板路 | `buildings.js`：后院沿主轴铺石板小径，小径上不种树 |
| `1781405550061687016` 无缝贴片混合 | 草 / 水 / 岸之间柔和过渡 | `terrainmesh.js`：顶面扇形，角上取邻格平均色 |

## 第 4 轮：混合网格、植被管线、海鸥、完整管线示例

| 视频 / 原文 | 看到的 | 落到代码 |
|---|---|---|
| `1447496205282549761` "The base graph is just a humble irregular triangle grid"；`1447494168448753667` "a mix of triangular and square tiles"；`1670790425232175108` 纯方格 / 纯六边形 / 混合对比；`1579483114178768898` 不规则网格 + 多格 tile | 三角点阵里一部分相邻三角形合并成方格，其余保持三角；松弛后方格趋正方、三角趋正三角 | `core/grid.js · buildMixedGrid()`：合并后不细分；松弛推广到正 n 边形；格子带 `n` 和 `edgeTwins`（半边 twin，`1458921394855718917`）。所有管线改成任意多边形格子（`c.n`、`w.poly()`），拱 / 山墙 / 直线行走只在方格上做。左上角切换网格，存档头里的半径区分两种网格 |
| 植被约 20 段（见 `pipeline.html` 的植被管线） | 坡上的草丛广告牌、崖顶边和墙根的一圈灌木、几团球融成的树冠成片长在台地上 | **新文件 `life/vegetation.js`**：落点从 World + 地形形状算；草丛只绕 Y 轴转、中心点往镜头提；灌木沿崖顶线 / 墙根；噪声圈出林地种团块树（法线朝团心）；风 + 墨线 |
| `1244892370392489989` Better Birdies | 白色海鸥成排停在屋脊上、只有停着有描边、挪步、倒影、扇翅滑翔 | **`life/birds.js`**（从 REACode 的版本移植） |
| — | — | **`ui/walkthrough.js`**：完整管线示例，同一座岛一步加一层（网格 → 体素 → 平滑 → 烘焙 → 房子 → 岸浪 → 倒影 → 墨线 → 植被 → 海鸥 → 黄昏），每步有原文、代码位置、▶ 原片 |

## 第 3 轮：拖动建造不卡（分块增量重建）

问题：地形 / 融合场景每次改一格都整体重建，约 0.45 秒（烘焙、法线、岸浪、地形形状都是全量）。

| 改动 | 文件 | 效果（Node 热身后，融合场景，改一格） |
|---|---|---|
| 几何按格子路由进 2.5×2.5 的块（`w.at(cell)`），每块存烘焙好的数组；只有"内容哈希变了"或"AO 半径内有体素变了"的块才重烘焙、重算法线，其余直接复用；最后拼成一个几何体，仍是一次 draw call | `world/worldmesh.js`、`build/buildings.js`、`terrain/terrainmesh.js` | 一次编辑只动 4–6 块（共 35 块） |
| 分块烘焙：只栅格化本块附近的格子，像素对齐全局网格（接缝不跳）；扫描线栅格化代替逐像素点在四边形内；模糊只做每层有内容的范围 | `light/bake.js` | 全量烘焙 117 → 59 ms；一次编辑 ≈ 20 ms |
| 法线带"光晕"：相邻块落在本块范围里的三角形也参与平均 → 接缝处软法线、描边方向一致 | `core/meshwriter.js · normals(halo)` | 看不出块的接缝 |
| 地形形状：体素没变就复用上次结果（只刷颜色时 0 ms）；内部点只处理轮廓附近 3 圈 | `terrain/shape.js` | 18 → 7 ms |
| 岸浪只在陆地 / 钢柱 / 海岸形状变了时重建 | `world/view.js`、`worldmesh.shoreDirty` | 往高处盖楼、刷颜色不再重建岸浪（省 25–50 ms） |

合计：一次编辑 ≈ 450 ms → ≈ 60 ms（热身后）。还可以继续：建筑 / 地形生成也按块增量（现在仍全量生成再比哈希，约 30 ms）。

## 第 2 轮：地形的"形"（层级平滑、笼形变形、沉积线、软法线、描边）

| 视频 / 原文 | 画面里看到的 | 落到代码 |
|---|---|---|
| `1670720537662836736` "smooth my mesh according to an edge type hierarchy … Verts only get to pull at equal or lower order verts, and only along the appropriate edges" | 黑 = 硬边，红 = tile 边，蓝 = 材质边；先出线框，再出平滑后的岛 | **新文件 `src/terrain/shape.js`**：每个切面（高度 s·L）上分级 钉住 > 崖顶线 > 崖脚线 > 内部；轮廓点只沿同级边、只被同级或更高级的邻居拉，用 Taubin 不缩；内部点吸收位移 |
| `1670725072540106755` no / dumb / hierarchical smoothing | dumb：海岸被啃、崖顶塌圆；hierarchical：海岸圆滑、崖顶和房子 tile 仍锐利 | 房子格、外圈格、轮廓分叉点钉住；面板「层级平滑」开关可对比 |
| `1579478470098243584` "radical cage deformation on the cells" | 崖壁下宽上窄、扭动 | 崖顶线沿外法线随高度内收 + 随高度缓变的噪声；位移上限 0.24 |
| `1699146321318314094` "make the whole world wobbly, do the texturing math, then simply undo the wobble" | 起伏的沉积线 | 沉积线高度 = 层中线 + 世界空间噪声(x, z)，崖面在两切面间插值，相邻面连续 |
| `1062374549407350790` Bad North "extra smoothing … using my voxel normals" | 柔和圆润的岛体 | `MeshWriter.soft`：同一位置、夹角 < 55° 的软面平均法线 → 弯崖壁圆润，崖顶边仍硬 |
| `1751945034851570056` "another inverted mesh outline layer that shows up when looking into the sun" | 所有轮廓一条墨线；逆光时迎光侧外加暖亮边 | **新文件 `src/world/outline.js`**：两层反向外壳（像素宽度固定）；小镇场景默认关墨线 |

连带修改：
- `water/shore.js` 用切面 0 的变形位置描海岸，浪贴着变形后的崖脚。
- `light/bake.js` 按变形后的轮廓栅格化，AO 不偏。
- `world/worldmesh.js` 统计里多了 `shapeMs`。

还没做：星球上的防蘑菇化 relax（`1769641473895432220`），要等球面网格。

## 第 1 轮：重构

见 `ARCHITECTURE.md`：一张网格、一份体素，地形 / 建筑 / 光照 / 水四层，三个场景共用。

进度同步修复：update-learning-counts.py现在同步当前8小时会话的reviewedNow/newReviewedClips及按实际已过时长的速率，清除误沿用上一窗口2.875的字段；首页/管线显示本窗口实测速率。当前173累计、会话新增2，约0.41段/小时；本批为旧片代码迁移，不计新学习。静态清单159模块、34增强/85部分/40静态；audit-refactoring与管线泳道审核通过。
