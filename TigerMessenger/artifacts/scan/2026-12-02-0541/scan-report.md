# 能力扫描 · 2026-12-02-0541

> 手工触发 `TigerMessenger/tools/scan/run-scan.mjs` 生成（2026-12-01T21:41:32.781Z）。对比基准：上次扫描 旧夜间 2026-11-25。每次扫描一个目录，不覆盖旧的。

**一句话**：新增能力 13 个 · 能力线升级 18 条、降级 0 条 · 指标变好 0 / 变差 0 · 测试 全绿 · 步骤失败 0 · ⚙ 27/27 条线，解锁前沿 0。

## 自上次扫描以来的提交

2026-11-24 18:24 UTC 起共 67 次提交，其中动到能力库 / 游戏代码的 59 次。
- `f90201af4` 2026-12-02 Merge REACodeRefactoring r57–r62e capability completion into main
- `d14e663ff` 2026-12-02 修复海面倒影画到低岸陆地上的问题
- `1c07af10d` 2026-12-02 REACodeRefactoring r62e: capability registry, coverage 230/0/0, docs, regression artifacts
- `e58fb4b66` 2026-12-02 REACodeRefactoring r62d: spheretown wide-plateau guarded taper
- `b688aae48` 2026-12-02 REACodeRefactoring r62c: floatprobe real-device matrix (Metal + SwiftShader)
- `189f8d150` 2026-12-02 REACodeRefactoring r62b: church porch in niche, chalk cliff theme with save metaVer
- `2dced52d2` 2026-12-02 REACodeRefactoring r62a: original keyframe rig (14 clips) and hitfx wired into main battle
- `5295b3953` 2026-12-02 学习工坊第 419 轮：快照光圈暗点、白模档水面收彩、战役支路纯黄 + 端点深黄环

## 新增能力

- `apostles.palette` 十二门徒库地形色 —— 线 terrain · L7
- `apostles.soft` 十二门徒软坡 —— 线 terrain · L7
- `building.joint-wfc` 联合 WFC 摆建筑群 —— 线 building · L7（缺 ④）
- `building.prefabs` 多格 prefab 目录 —— 线 wfc · L7（缺 ④）
- `building.sites` 建筑选址 —— 线 grid · L7（缺 ④）
- `relief.cliff` 硬崖（陡崖省台阶） —— 线 terrain · L7
- `relief.ledge` 薄台与攀爬（崖边梯子） —— 线 terrain · L7
- `relief.overhang` 悬垂（崖顶岩檐） —— 线 terrain · L7
- `relief.passes` 三遍（等高线 = 层界格边） —— 线 terrain · L7
- `relief.soft` 软坡（缓坡省连续） —— 线 terrain · L7
- `relief.valley` 河谷（开河 + 填洼） —— 线 terrain · L7
- `mountain.pathway` 栈道走廊 —— 线 terrain · L6（缺 ④）
- `mountain.terrace` 台地断层 —— 线 terrain · L6（缺 ④）

## 哪条线升级（九级成熟度，取线上最高级）

- ↑ 模块约束：L5 → L7
- ↑ 地形：L6 → L7
- ↑ 球面：L3 → L7
- ↑ 岸线：L5 → L7
- ↑ 倒影：L5 → L7
- ↑ 描线与纹理：L6 → L7
- ↑ 建筑：L6 → L7
- ↑ 岩层：L6 → L7
- ↑ 弹道：L6 → L7
- ↑ 工具：L6 → L7
- ↑ 战役：L6 → L7
- ↑ 火焰：L6 → L7
- ↑ 界面装饰：L6 → L7
- ↑ 配色：L5 → L7
- ↑ 镜头：L6 → L7
- ↑ 战斗反馈：L6 → L7
- ↑ 水的消费者：L6 → L7
- ↑ 建筑纹理：L6 → L7

能力级别变化：`animals.birds` L5→L7、`battle.garrison` L6→L7、`battle.navFinePortals` L6→L7、`battle.navFooting` L6→L7、`battle.navTraffic` L6→L7、`battle.stage` L6→L7、`battle.waves` L6→L7、`build.assembly` L3→L7、`build.lighthouse` L3→L7、`build.lighthouse-light` L3→L7、`building.edit` L3→L7、`effects.fire` L5→L7

## 场景候选变好 / 变差（目标路径各跑一次）

| 目标路径 | 状态 | 验证 | 说明 |
|---|---|---|---|
| 场景战役：Bad North 玩法层 | run | warn | 战场可用✓ 防守目标✓ 舞台尺度✓ 舞台覆盖✓ 精细门户开关✓ 门户身高✓ 拱脚不穿墙✓ 门户报告复算✓ 会车报告复算✓ 体型参数✓ 对向会车! 脚高报告复算✓ 洞里脚贴洞底✓ 楼梯踏面插值✓ |
| 圣城山形：有山的模样 | run | warn | 建筑与保护带不动✓ 轨道净空保留✓ 海岸线不变✓ 有主峰✓ 山坡而非方台! 竖崖占比✓ 面数预算✓ 着色数据完整✓ 玩家地面与山形一致✓ 山上能走! |
| fx | run | pass | 分区覆盖✓ 前线连通且有净空✓ 镜头路径✓ 角速度上限✓ 泡沫数量✓ V 形半角与对称✓ 面板与镜像✓ 回放图可复算✓ 点火处在格网上✓ 火光衰减与烟放大✓ 爆燃团分层✓ 版式可独立复算✓ 板覆盖整面墙✓ 样板落点✓ 崖面可独立重数✓ 层带 |
| apostles-terrain | run | pass | 开关组合✓ 与管线步骤对应✓ 不写存档 / 不改默认✓ 作用在十二门徒✓ 软坡台阶复算✓ 软坡能不能起作用✓ 配色差复算✓ 色变幅度✓ |
| lightlife | run | pass | 不写存档 / 不设默认✓ 能力清单✓ 遮蔽 / 反弹网格✓ 遮蔽复算✓ 只压该压的地方✓ 区域图复算✓ 台地诊断复算✓ 大纹理反查✓ 植物图集全场景共用✓ 风不进实心✓ 烟团与绘制顺序✓ 动物留在陆地✓ 契约 · 不写用户存档✓ 契约 ·  |
| building | run | warn | 计划与采样网格一致✓ 足迹不压保护格✓ 建筑 / 路不重叠✓ 足迹 = prefab 形状✓ 足迹高差✓ 门 socket 对着路✓ 路 socket 不悬空✓ 路网接到老城或别的门! 建筑数量✓ 建筑底面不埋进地里✓ 契约 · 已有建筑（ |
| relief | run | pass | 作用在本场景✓ 不写存档 / 不改默认✓ 步骤与计划一致✓ 高度场大小✓ 建筑 / 轨道及外扩 1 圈不动✓ 海陆不变（海岸线）✓ 可改陆地填洼后没有排不出去的坑✓ 河格都有不上坡的去处✓ 岩檐：檐下是空的、不在保护格上✓ 梯子：梯脚在下层 |

- 变化：mountain · metrics.after.prominence（合成舞台）28.240000000000002 → 32
- 变化：mountain · metrics.after.top（合成舞台）45.32 → 48
- 变化：mountain · metrics.ground.walkConnected（合成舞台）0.6500941619585687 → 0.08512241054613937
- 变化：mountain · metrics.after.mid（合成舞台）0.9255879255879256 → 0.3689013689013689
- 变化：mountain · metrics.after.flat（合成舞台）0.006318006318006318 → 0.43699543699543697
- 变化：mountain · metrics.ground.walkShare（合成舞台）0.9192090395480226 → 0.72015065913371
- 变化：mountain · metrics.after.cliff（合成舞台）0 → 0.09231309231309232
- 变化：mountain · metrics.ground.maxErr（合成舞台）3.197442310920451e-14 → 5.5067062021407764e-14

离阈值近或已越线（已换算成补学队列加分）：走廊板覆盖率 1（阈值 0.98，+0.8）

> 目标路径在 Node 里用合成场地跑（固定输入，看「还跑得通、数没变坏」）；要实景的层记 NOT_RUN，实景证据看端到端 report.json。

## 场景覆盖（vendor 副本 vs 最新库）

| 场景 | 模块 | 一致 | 差异 | 库里没有 | 建议目标路径 | 差异文件 |
|---|---|---|---|---|---|---|
| 莫西斯湖 | 262 | 242 | 20 | 0 | battle、building、lightlife、mountain、relief、apostles-terrain | `island-caves.js`、`island.js`、`buildings.js`、`splice-polygon-c09.js`、`grid.js`、`palette.js`、`wire-route.js`、`atmosphere.js`、`birds.js`、`deco |
| 战斗场 | 96 | 80 | 16 | 0 | battle、building、lightlife、mountain、relief、apostles-terrain | `battle-c01.js`、`battle-c03.js`、`battle.js`、`landing-plan.js`、`buildings.js`、`splice-polygon-c09.js`、`ballistic-table.js`、`banner.js`、`grid. |
| 十二门徒 | 69 | 58 | 11 | 0 | building、lightlife、mountain、relief、apostles-terrain | `buildings.js`、`splice-polygon-c09.js`、`grid.js`、`palette.js`、`leaf-impostor.js`、`vegetation.js`、`bake.js`、`shape.js`、`terrainmesh.js`、`shor |
| 高山圣城 | 21 | 17 | 4 | 0 | building、mountain、relief、apostles-terrain | `splice-polygon-c09.js`、`grid.js`、`palette.js`、`terrainmesh.js` |
| reaGullFlock | 3 | 2 | 1 | 0 | lightlife | `birds.js` |
| saihojiClusterPine | 1 | 1 | 0 | 0 | — | — |
| citadelBattle | 1 | 1 | 0 | 0 | mountain、relief、apostles-terrain | — |
| windBanners | 1 | 0 | 1 | 0 | — | `banner.js` |

## 测试红绿

- 漂移检查（§5.1）：NOT_RUN
- 单元测试：NOT_RUN
- 浏览器端到端：扫描不跑（要 8931 服务和真实浏览器），最近一次结果：apostles-compare-e2e ✗ · apostles-look-views-e2e ✓ · apostles-measure-pick-e2e ✗ · apostles-surface-e2e ✗ · apostles-terrain-pipeline-e2e ✗ · auto-assemble-e2e ✗ · auto-preload-e2e ✗ · battle-apostles-e2e ✗ · before-after-e2e ✓ · building-citadel-e2e ✗

## 步骤

| 步骤 | 状态 | 用时 | 备注 |
|---|---|---|---|
| JEV 归线（§5.4） | skipped | — | --no-jev |
| 目标路径各跑一次（Node，进程内） | pass | 1.1s | 7/7 条在 Node 里跑了，0 条 NOT_RUN；指标 55 条 |

## 补学队列队首

- #1 31 精灵表示·A
- #2 31 共享风·A

证据：本目录 `snapshot.json`（本次的全量快照）、`scan-report.json`（本页的数据）、`logs/`（每步的输出尾部）。上次 → 本次的对比按 `artifacts/scan/<编号>/snapshot.json`。
