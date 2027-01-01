# 能力谱系：代际、到达位置与补学队列

> 本文件由 `tools/refactor/build-capability-lineage.mjs` 生成，不要手改；学习记录或源码变化后重跑。
> 源码快照 `sha256:f1e90d932fb9917c…` · 作者时间线指纹 `sha256:e868fc446066556d…`

作者先做出 A，再做出 A+。每条能力线按发布时间切成代际：有依据的「扩展 / 改进 / 替代 / 跨场景适配 / 再次探索」关系，或作者在新阶段再次处理同一问题，开新一代。
「代码到达」取原库 done 状态所在的最新一代；方向先向前（补到达位置之后的缺口），前面没有缺口才回补旧代。本文件不含浏览器本机的执行经验与当前管线需求，那两项在页面上实时加权。

## 闭环现状

| 环节 | 数量 |
|---|---|
| 来源材料 | 285 条视频来源；原版 REACode 文件 352/409 已归到能力线 |
| 学习工坊 | 27 条能力线，104 代；未补缺口 1（高优先级 0） |
| 实现与适配 | 补学队列 1 项；代码已有但不能执行的能力线 0 条 |
| 能力库 | 可执行能力 210 项（209 项能排进能力线，覆盖 27 条线）；源码模块 513/627 已归线（216 个按 import 推断） |
| 管线 | 27/27 个组合里本线已有可执行能力 |

层级：· 仅有来源 → ○ 已学习 · 无代码 → ◐ 部分实现 → ● 代码完成 → ⚙ 可执行能力 → ★ 执行并采用过

## 各能力线：到了哪一代，下一步

| 起始 | 能力线 | 代际（●完成 ◐部分 ○仅学习；!缺口数） | 代码到达 | 可执行 | 下一步 | 前置 |
|---|---|---|---|---|---|---|
| 2016 | 球面：早期装配实验与后期世界迁移 | A● A+● A++● A+++● | A+++ | 12 | 无缺口 | 光照 · 网格 · 地形 · 岸线 |
| 2016 | 地形：软坡硬崖 → 笼形变 → 分级平滑 | A● A+● A++● A+++● A+4● A+5● | A+5 | 32 | 无缺口 | 导航 |
| 2016 | 模块约束：相邻 → 多格 → 可导航 | A● A+● A++● A+++● A+4● A+5● A+6● A+7● A+8● A+9● | A+9 | 16 | 无缺口 | 网格 · 光照 |
| 2016 | 光照：体素 AO → 彩色反弹 → 光体积 | A● A+● A++● A+++● A+4● A+5● A+6● | A+6 | 27 | 无缺口 | 地形 · 配色 |
| 2016 | 配色：可调色板 → 颜色体积 | A● A+● A++● A+++● | A+++ | 11 | 无缺口 | — |
| 2016 | 导航：网面流动 → 避堵 → 类型影响场 | A● A+● A++● A+++● A+4● | A+4 | 83 | 无缺口 | 战斗反馈 · 光照 · 模块约束 · 建筑 |
| 2016 | 建筑：模块 → 独立装饰 → 庭院 → 地形拼接 | A● A+● A++● A+++● A+4● A+5● A+6● A+7● | A+7 | 22 | 无缺口 | 光照 · 模块约束 · 地形 · 网格 |
| 2016 | 网格：有限 → 无限 → 混合拓扑 | A● A+● A++● A+++● A+4● A+5● | A+5 | 20 | 无缺口 | 光照 |
| 2017 | 弹道：轨迹计算 → 查表与代价调节 | A● A+● | A+ | 3 | 无缺口 | — |
| 2017 | 战斗反馈：受击、附着、血量与资产 | A● | A | 20 | 无缺口 | 界面装饰 |
| 2017 | 烟火：爆炸反馈与两遍烟层 | A● | A | 4 | 无缺口 | — |
| 2017 | 工具：节点表达、批处理与存档 | A● A+● A++● A+++● | A+++ | 9 | 无缺口 | 光照 · 配色 · 建筑 · 网格 |
| 2017 | 水的消费者：船尾迹与瀑布 | A● | A | 2 | 无缺口 | — |
| 2017 | 共享风：旗帜 → 向量场 → 雪 | A◐!1 | A | 9 | 回补 A（队列 #1） | — |
| 2017 | 精灵表示：动态图集 → 回收 → 八角替身 | A● A+● A++● A+++● A+4● | A+4 | 10 | 无缺口 | 植被 |
| 2017 | 战役：岛屿图 → 分区 → 推进前线 | A● A+● A++● | A++ | 2 | 无缺口 | 网格 |
| 2018 | 植被：锚点卡片、草丛、纹理灌木 | A● A+● A++● A+++● | A+++ | 12 | 无缺口 | 描线与纹理 |
| 2018 | 描线与纹理：法线反差 → 专用反差图 | A● A+● A++● A+++● A+4● A+5● | A+5 | 16 | 无缺口 | 光照 · 配色 · 导航 · 地形 |
| 2018 | 界面装饰：镜像纹理 → SDF → 动画 | A● A+● A++● A+++● A+4● | A+4 | 5 | 无缺口 | — |
| 2018 | 火焰：Max 混合与形状修正 | A● A+● | A+ | 1 | 无缺口 | — |
| 2019 | 阴影：投影 → 半影 → 受控表面阴影 | A● A+● A++● A+++● A+4● | A+4 | 2 | 无缺口 | — |
| 2020 | 生物与装饰：鸟、蝴蝶、路径 | A● | A | 17 | 无缺口 | 光照 · 球面 |
| 2020 | 岸线：网裙 → 分岔实验 → 定向循环浪 | A● A+● A++● A+++● A+4● | A+4 | 9 | 无缺口 | 导航 |
| 2020 | 倒影：翻转网格 → 彩色 → SDF 层片 | A● A+● | A+ | 5 | 无缺口 | — |
| 2020 | 镜头：混合透视与轨道运动模糊 | A● A+● | A+ | 2 | 无缺口 | — |
| 2023 | 岩层：直线纹理 → 空间扭曲 | A● A+● | A+ | 1 | 无缺口 | — |
| 2025 | 建筑纹理：走廊设计迭代 | A● A+● | A+ | 1 | 无缺口 | 地形 |

## 每条线的方向与代际

### 球面：早期装配实验与后期世界迁移

代码已到 A+++（2024 · 后续未命名世界实验），其中 12 项已是可执行能力；4 代均无未补缺口。

问题：平面系统放到球面后如何控制形状？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-10-08 | 早期实验（原标签 Townscaper，归属待核） | 起点 | 完成 | 3 / 0 | [784847588893814785](http://localhost:8769/pipeline.html?evolutionClip=784847588893814785) 270帧全核；与 784847933686575104 共用同一落点（装配生长/断口侧壁/薄壳/白模）；片中多一层两级尺 |
| A+ | 2020-12-15 | Townscaper | 进入新阶段 | 完成 | 2 / 0 | [1338825080844021760](http://localhost:8769/pipeline.html?evolutionClip=1338825080844021760) 球面四阶段：三角化/松弛真实坐标对照；完整原动画待补 |
| A++ | 2024-03-15 | 后续未命名世界实验 | 再次探索 | 完成 | 1 / 0 | [1768627849529893109](http://localhost:8769/pipeline.html?evolutionClip=1768627849529893109) 球面化：已有对偶柱群；原模块/海岸与World接入待补 |
| A+++ ▲ | 2024-03-18 → 2024-05-29 | 后续未命名世界实验 | 改进 A → A+ | 完成 | 4 / 0 | [1769641473895432220](http://localhost:8769/pipeline.html?evolutionClip=1769641473895432220) 防蘑菇化：多格联合拟合+冲突诊断/消解；原模块目标无出处 |

▲ 代码到达 · ◎ 下一步。源码 12 个模块（3 个推断归线）· 原版文件 10 个 · 可执行：effects.planetatmo、world.cube-sphere、terrain.river-joint-rebuild、sphere.stereo-insert、planet.reseed、planet.surface-detail、planet.chart-split、planet.grid-subdivision、planet.light-ambient-bounce、relief.valley、relief.river、relief.rivernav

### 地形：软坡硬崖 → 笼形变 → 分级平滑

代码已到 A+5（2024 · 后续未命名世界实验），其中 32 项已是可执行能力；6 代均无未补缺口。

问题：如何既自然又保留模块边界？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-09-30 → 2017-01-10 | 其他/早期实验 | 起点 | 完成 | 2 / 0 | [781957658597269506](http://localhost:8769/pipeline.html?evolutionClip=781957658597269506) 109帧黄色薄平台，仅学习 |
| A+ | 2017-02-17 | 其他/早期实验 | 扩展 A → A+ | 完成 | 1 / 0 | [832633189277409280](http://localhost:8769/pipeline.html?evolutionClip=832633189277409280) 192帧全核（sheet-00/01 重抽全看；三次崩解 f0035-45/f0079-89/f0152-65，末段塔+ |
| A++ | 2017-09-09 | Bad North | 进入新阶段 | 完成 | 1 / 0 | [906416813810049025](http://localhost:8769/pipeline.html?evolutionClip=906416813810049025) 洞穴725帧仅学习：厚岩拱洞/多层战斗 |
| A+++ | 2021-10-11 → 2022-10-10 | 后续未命名世界实验 | 进入新阶段 | 完成 | 4 / 0 | [1447483550257799171](http://localhost:8769/pipeline.html?evolutionClip=1447483550257799171) I regret to inform you that I've relapsed into p… |
| A+4 | 2022-10-10 → 2023-10-02 | 后续未命名世界实验 | 再次探索 | 完成 | 7 / 0 | [1579478470098243584](http://localhost:8769/pipeline.html?evolutionClip=1579478470098243584) 笼形变：分数层连续角点/沉积线采样；3D碰撞待补 |
| A+5 ▲ | 2024-03-18 | 后续未命名世界实验 | 进入新阶段 | 完成 | 1 / 0 | [1769691526924292506](http://localhost:8769/pipeline.html?evolutionClip=1769691526924292506) 3 河网：填洼/汇水累计重建接共享World；原球面联合坍缩待补 |

▲ 代码到达 · ◎ 下一步。源码 39 个模块（9 个推断归线）· 原版文件 16 个 · 可执行：terrain.overhang、terrain.seastack、terrain.tunnel、terrain.ledge、build.buildanim、terrain.final-rings、world.ladder-climb、terrain.stepped-soft-slopes、terrain.river-joint-rebuild、terrain.field-surface、terrain.soft-normals、terrain.bent-strata、terrain.island-stages-viz、terrain.cage-deform、terrain.rockforms、terrain.island-caves、wfc.rare-feature、lines.uv-radial-atlas、mountain.massif、mountain.erode、mountain.rolling、mountain.talus、mountain.terrace、mountain.pathway、apostles.soft、relief.soft、relief.cliff、relief.valley、relief.overhang、relief.ledge、relief.passes、relief.river

### 模块约束：相邻 → 多格 → 可导航

代码已到 A+9（2024 · 后续未命名世界实验），其中 16 项已是可执行能力；10 代均无未补缺口。

问题：怎样保证 tile 拼得上，并生成可走的世界？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-10-15 | 其他/早期实验 | 起点 | 完成 | 1 / 0 | [787319655648100352](http://localhost:8769/pipeline.html?evolutionClip=787319655648100352) 67帧3D模块逐步拼装全核，仅学习 |
| A+ | 2016-11-01 → 2016-11-05 | Bad North | 扩展 A → A+ | 完成 | 3 / 0 | [793545297376972801](http://localhost:8769/pipeline.html?evolutionClip=793545297376972801) 多格 tile 三维 WFC + 顶点体素 AO（回放长出来） |
| A++ | 2017-05-18 | 其他/早期实验 | 进入新阶段 | 完成 | 1 / 0 | [865200072685912064](http://localhost:8769/pipeline.html?evolutionClip=865200072685912064) 真实候选域过程回看 |
| A+++ | 2017-10-09 | Bad North | 进入新阶段 | 完成 | 1 / 0 | [917405214638006273](http://localhost:8769/pipeline.html?evolutionClip=917405214638006273) 可走关卡：每块台地都能从沙滩走上去 |
| A+4 | 2019-08-20 | Townscaper | 进入新阶段 | 完成 | 1 / 0 | [1163836000688365571](http://localhost:8769/pipeline.html?evolutionClip=1163836000688365571) Basic marching cubes on my funky grid. Next up i… |
| A+5 | 2019-08-23 → 2019-10-29 | Townscaper | 扩展 A → A+ | 完成 | 2 / 0 | [1164926304640229376](http://localhost:8769/pipeline.html?evolutionClip=1164926304640229376) 确定性socket WFC：真实半边、固定约束与迭代回溯（独立实验） |
| A+6 | 2020-07-03 | Townscaper | 扩展 A → A+ | 完成 | 1 / 0 | [1279107097108635649](http://localhost:8769/pipeline.html?evolutionClip=1279107097108635649) 2 模块装配（原作 545 块，这里用规则生成）+ 模块签名调试色：同一种邻居占用 = 同一块拼图 = 同一种颜色 |
| A+7 | 2022-10-10 | 后续未命名世界实验 | 扩展 A → A+ | 完成 | 1 / 0 | [1579483114178768898](http://localhost:8769/pipeline.html?evolutionClip=1579483114178768898) 2 显式双格房屋：原子放置/整体替换/移除与撤销；实例身份、统一撤销与预制socket/联合WFC |
| A+8 | 2022-10-18 → 2023-06-19 | 后续未命名世界实验 | 再次探索 | 完成 | 2 / 0 | [1582293326815862786](http://localhost:8769/pipeline.html?evolutionClip=1582293326815862786) 坍缩边缘候选：434帧核验，真实半边只读枚举；增量导航互连待补 |
| A+9 ▲ | 2024-01-29 | 后续未命名世界实验 | 改进 A → A+ | 完成 | 1 / 0 | [1751932427272909032](http://localhost:8769/pipeline.html?evolutionClip=1751932427272909032) 指定模块patch：共享World事务落地（splice/fit·socket补网·形变碰撞·整体回滚） |

▲ 代码到达 · ◎ 下一步。源码 16 个模块（3 个推断归线）· 原版文件 17 个 · 可执行：terrain.arch、build.assembly、build.module-census、terrain.quad-surface-nets、build.multitile-tower、wfc.slot-trace、wfc.pipe-repair、wfc.prefab-force、wfc.mesh-adjacency、wfc.rare-feature、wfc.frontier-expand、planet.reseed、fx.campaign、building.sites、building.prefabs、building.joint-wfc

### 光照：体素 AO → 彩色反弹 → 光体积

代码已到 A+6（2024 · 后续未命名世界实验），其中 27 项已是可执行能力；7 代均无未补缺口。

问题：如何用共享空间承载多系统光照？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-11-01 → 2018-11-13 | Bad North | 起点 | 完成 | 5 / 0 | [793557992931266561](http://localhost:8769/pipeline.html?evolutionClip=793557992931266561) 6帧遮蔽核验，原完整算法仍缺 |
| A+ | 2019-09-01 → 2019-11-22 | Townscaper | 跨场景适配 | 完成 | 3 / 0 | [1168168400155267072](http://localhost:8769/pipeline.html?evolutionClip=1168168400155267072) 很基础的光照 + 非真体素的 AO 新做法（画面：灰色城墙模型），即分层 AO 烘焙 |
| A++ | 2020-03-10 → 2020-10-07 | Townscaper | 扩展 A → A+ | 完成 | 3 / 0 | [1237305125070426112](http://localhost:8769/pipeline.html?evolutionClip=1237305125070426112) 彩色反弹光 |
| A+++ | 2022-01-13 | 后续未命名世界实验 | 进入新阶段 | 完成 | 1 / 0 | [1481661852887265288](http://localhost:8769/pipeline.html?evolutionClip=1481661852887265288) 法线/SDF/六AO：425帧复核，中心EDT/保守步进/六AO诊断；笔触法线待补 |
| A+4 | 2022-10-14 | 后续未命名世界实验 | 改进 A → A+ | 完成 | 3 / 0 | [1580835075629133825](http://localhost:8769/pipeline.html?evolutionClip=1580835075629133825) GI峡谷：185帧复核，保留体素反弹；形因子/参考接口已核销（剩原片算法未公开永久卡点） |
| A+5 | 2022-10-19 → 2024-05-02 | 后续未命名世界实验 | 扩展 A → A+ | 完成 | 2 / 0 | [1582757294672314368](http://localhost:8769/pipeline.html?evolutionClip=1582757294672314368) 两色点光体积：176帧核验，有限DDA/直接项/移动关闭通过 |
| A+6 ▲ | 2024-05-16 | 后续未命名世界实验 | 进入新阶段 | 完成 | 1 / 0 | [1791049306213912823](http://localhost:8769/pipeline.html?evolutionClip=1791049306213912823) 球面高度立方体光照：低分辨率6面、顶点单次查询 |

▲ 代码到达 · ◎ 下一步。源码 24 个模块（1 个推断归线）· 原版文件 20 个 · 可执行：lines.view-modes、build.mesh-merge、render.stroke-lines、world.voxel-shell、terrain.soft-normals、terrain.bent-strata、build.town-growth、tools.save-string、tools.qa-monkey、combat.dust-puffs、light.megatexture-gi、light.surface-bounce、planet.weather-wind、planet.light-ambient-bounce、planet.light-ao、planet.light-ink-rim、planet.light-rock、planet.light-view-grade、object.path-spacing、battle.stage、mountain.lowpoly、scene.town-graph、light.voxel-ao、light.bounce、light.megatex、life.wind、scene.plateau-diag

### 配色：可调色板 → 颜色体积

代码已到 A+++（2023 · 后续未命名世界实验），其中 11 项已是可执行能力；4 代均无未补缺口。

问题：怎样定义整个系统允许的颜色空间？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-11-05 | 早期实验（原标签 Townscaper，归属待核） | 起点 | 完成 | 1 / 0 | [794993371261665280](http://localhost:8769/pipeline.html?evolutionClip=794993371261665280) 158帧全核（2张联系表+本轮回看原尺寸0060/0090/0120/0150）；核实纠正：树不在露台而在底板广场（r1 |
| A+ | 2019-11-29 | Townscaper | 进入新阶段 | 完成 | 1 / 0 | [1200520827898343425](http://localhost:8769/pipeline.html?evolutionClip=1200520827898343425) 墙色过渡：短弧HSL本地扩展，实景滑杆对照 |
| A++ | 2020-03-10 | Townscaper | 扩展 A → A+ | 完成 | 1 / 0 | [1237293295887319040](http://localhost:8769/pipeline.html?evolutionClip=1237293295887319040) 更多颜色：15 个色槽（画面左边一列 15 色） |
| A+++ ▲ | 2023-10-05 → 2023-10-18 | 后续未命名世界实验 | 进入新阶段 | 完成 | 3 / 0 | [1710031224838771027](http://localhost:8769/pipeline.html?evolutionClip=1710031224838771027) HSL色彩范围：三特征HSL域+离散采样+完整接口接入，实景验收过（卡点·B Unity面板） |

▲ 代码到达 · ◎ 下一步。源码 10 个模块（0 个推断归线）· 原版文件 6 个 · 可执行：world.occupancy-mask、build.palette-author、tools.qa-monkey、palette.contrast-field、palette.color-volume-panel、scene.oklab-contrast、scene.oklab-palette、scene.palette-unify、scene.tone、scene.style-pack、apostles.palette

### 导航：网面流动 → 避堵 → 类型影响场

代码已到 A+4（2024 · 后续未命名世界实验），其中 83 项已是可执行能力；5 代均无未补缺口。

问题：如何让单位走得通并协同战斗？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-11-11 → 2017-01-04 | Bad North | 起点 | 完成 | 6 / 0 | [797119718477991936](http://localhost:8769/pipeline.html?evolutionClip=797119718477991936) 洞内多层可站点、净空与门户边（已接入战斗，精细门户收口） |
| A+ | 2017-01-04 | Bad North | 再次探索 | 完成 | 1 / 0 | [816748103193817088](http://localhost:8769/pipeline.html?evolutionClip=816748103193817088) 导航面内连续流场 · 百人经坡道换层 |
| A++ | 2017-06-30 → 2017-07-15 | Bad North | 扩展 A → A+ | 完成 | 2 / 0 | [880853661936734211](http://localhost:8769/pipeline.html?evolutionClip=880853661936734211) 窄道会车（简化：互相让开） |
| A+++ | 2017-08-27 → 2018-05-11 | Bad North | 扩展 A → A+ | 完成 | 9 / 0 | [901842167508992000](http://localhost:8769/pipeline.html?evolutionClip=901842167508992000) 流场 / 影响场：除了到最近单位的距离和方向，还带着"那是什么兵种"；维京人看到矛兵正面会绕开去打小屋 |
| A+4 ▲ | 2024-05-29 | 后续未命名世界实验 | 进入新阶段 | 完成 | 1 / 0 | [1795831296952041691](http://localhost:8769/pipeline.html?evolutionClip=1795831296952041691) 8 沿河导航：高差优先/平床河口距离，战斗及流场共用费用 |

▲ 代码到达 · ◎ 下一步。源码 137 个模块（111 个推断归线）· 原版文件 70 个 · 可执行：terrain.tunnel、world.openness、combat.ballistic-lut、ui.bind-chain、debug.job-clock、ui.order-badge、effects.decal-boil、water.cascades、water.icefringe、water.tideflat、water.waterline、grid.distcontour、effects.planetatmo、effects.skyfilm、build.buildanim、build.candles、build.backyard、build.italian-wires、build.lightcap、build.stilts、build.timberframe、lines.dark-contour、lines.rim、lines.grass-edge、lines.grass-plot、lines.paint-blotch、lines.view-modes、lines.loop-tint、build.mesh-merge、build.module-census、world.occupancy-mask、terrain.quad-surface-nets、world.cube-sphere、build.texture-slots、effects.vox-debug、build.palette-author、render.stroke-lines、asset.uv-tight-pack、terrain.final-rings、world.ladder-climb、life.birds-orbit、life.butterflies-orbit、water.waterfall-ribbons、effects.splash-rings、life.grass-cards、build.loop-support、grid.straight-runs、grid.halfedge-arrows、grid.mixed-tri-quad、world.voxel-shell、terrain.stepped-soft-slopes、combat.crowd-fluid、combat.poly-flow、terrain.river-joint-rebuild、build.tower-crown、terrain.terrace-slabs、terrain.field-stripes、terrain.ground-patches、build.lighthouse-site、combat.keyframe-rig、navigation.vertex-dual、navigation.bary-gizmo、wfc.pipe-repair、navigation.visibility、combat.island-snapshot、combat.dust-puffs、ui.unit-confirm-ring、terrain.island-caves、wfc.prefab-force、lines.patch-blend、lines.uv-radial-atlas、light.megatexture-gi、light.surface-bounce、planet.chart-split、battle.stage、battle.navFinePortals、battle.navTraffic、battle.navFooting、fx.replay、light.voxel-ao、life.animals、relief.river、relief.rivernav

### 建筑：模块 → 独立装饰 → 庭院 → 地形拼接

代码已到 A+7（2022 · 后续未命名世界实验），其中 22 项已是可执行能力；8 代均无未补缺口。

问题：怎样增加复杂性而不让组合数量爆炸？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-11-13 → 2016-12-08 | 早期实验（原标签 Townscaper，归属待核） | 起点 | 完成 | 3 / 0 | [797844857821732864](http://localhost:8769/pipeline.html?evolutionClip=797844857821732864) 117帧全核（2张联系表+0116塔顶/拱洞4×裁切）；屋顶小件落地（天线12/栏杆齿320/圆盘2/露台小树2，逐件基 |
| A+ | 2019-09-24 → 2019-11-15 | Townscaper | 进入新阶段 | 完成 | 7 / 0 | [1176516621223043073](http://localhost:8769/pipeline.html?evolutionClip=1176516621223043073) 窗户的风格与密度（每层 1–2 扇白框小窗）、不同颜色的房子相接 |
| A++ | 2019-12-13 | Townscaper | 改进 A → A+ | 完成 | 2 / 0 | [1205416648397721601](http://localhost:8769/pipeline.html?evolutionClip=1205416648397721601) 道具/门窗：261帧；实际窗台全外缘预留，完整家具待补 |
| A+++ | 2020-03-13 | Townscaper | 扩展 A → A+ | 完成 | 1 / 0 | [1238474550511308800](http://localhost:8769/pipeline.html?evolutionClip=1238474550511308800) 6 围合庭院：按实际墙层识别开口，上层桥不再封院 |
| A+4 | 2020-04-03 | Townscaper | 扩展 A → A+ | 完成 | 1 / 0 | [1246074663546916873](http://localhost:8769/pipeline.html?evolutionClip=1246074663546916873) 8f 道具出现/消失：已逐帧，独立生命周期待接（现仅柱顶增长/灰尘） |
| A+5 | 2020-07-03 → 2020-11-26 | Townscaper | 扩展 A → A+ | 完成 | 2 / 0 | [1279107097108635649](http://localhost:8769/pipeline.html?evolutionClip=1279107097108635649) 2 模块装配（原作 545 块，这里用规则生成）+ 模块签名调试色：同一种邻居占用 = 同一块拼图 = 同一种颜色 |
| A+6 | 2022-10-10 | 后续未命名世界实验 | 扩展 A → A+ | 完成 | 1 / 0 | [1579483114178768898](http://localhost:8769/pipeline.html?evolutionClip=1579483114178768898) 2 显式双格房屋：原子放置/整体替换/移除与撤销；实例身份、统一撤销与预制socket/联合WFC |
| A+7 ▲ | 2022-10-24 → 2025-12-02 | 后续未命名世界实验 | 扩展 A → A+ | 完成 | 2 / 0 | [1584623053061099520](http://localhost:8769/pipeline.html?evolutionClip=1584623053061099520) 房屋插入地形：453帧核验，保留共享双格/整体编辑；任意轮廓重网格待补 |

▲ 代码到达 · ◎ 下一步。源码 30 个模块（7 个推断归线）· 原版文件 30 个 · 可执行：terrain.arch、build.lighthouse、build.lighthouse-light、build.buildanim、build.backyard、build.lightcap、build.timberframe、build.lsystem-dragon、lines.grass-plot、build.module-census、world.occupancy-mask、grid.halfedge-arrows、build.prop-anim、build.steel-reveal、terrain.rockforms、terrain.island-caves、wfc.rare-feature、object.spacing-relax、battle.navFinePortals、building.sites、building.prefabs、building.joint-wfc

### 网格：有限 → 无限 → 混合拓扑

代码已到 A+5（2022 · 后续未命名世界实验），其中 20 项已是可执行能力；6 代均无未补缺口。

问题：怎样得到可扩展、可编辑的自然网格？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2016-12-31 | Bad North | 起点 | 完成 | 1 / 0 | [815236105079398400](http://localhost:8769/pipeline.html?evolutionClip=815236105079398400) 185帧台地诊断 |
| A+ | 2019-04-21 → 2019-07-07 | Townscaper | 进入新阶段 | 完成 | 2 / 0 | [1120036868966502401](http://localhost:8769/pipeline.html?evolutionClip=1120036868966502401) 不规则网格等值线：共享跨边端点、双线性鞍点及闭环审核 |
| A++ | 2019-07-16 | Townscaper | 扩展 A → A+ | 完成 | 1 / 0 | [1151137783785771008](http://localhost:8769/pipeline.html?evolutionClip=1151137783785771008) 无限、确定、无缝的松弛四边形网格：一块块六边形冒出来 |
| A+++ | 2019-07-18 → 2021-04-21 | Townscaper | 改进 A → A+ | 完成 | 7 / 0 | [1151770831619534848](http://localhost:8769/pipeline.html?evolutionClip=1151770831619534848) 三块簇/对偶532帧：实际各模式全部owner接缝审计 |
| A+4 | 2021-10-11 → 2022-02-05 | 后续未命名世界实验 | 进入新阶段 | 完成 | 5 / 0 | [1447494168448753667](http://localhost:8769/pipeline.html?evolutionClip=1447494168448753667) 方形沿对角切四三角：父格追溯/实际WFC；联合模块待补 |
| A+5 ▲ | 2022-10-10 → 2023-07-07 | 后续未命名世界实验 | 扩展 A → A+ | 完成 | 3 / 0 | [1579483114178768898](http://localhost:8769/pipeline.html?evolutionClip=1579483114178768898) 2 显式双格房屋：原子放置/整体替换/移除与撤销；实例身份、统一撤销与预制socket/联合WFC |

▲ 代码到达 · ◎ 下一步。源码 16 个模块（0 个推断归线）· 原版文件 30 个 · 可执行：grid.contours、lines.loop-tint、build.loop-support、grid.straight-runs、grid.halfedge-arrows、grid.mixed-tri-quad、grid.trigraph-insert、grid.kinds、grid.infinite-relax、grid.radial-patch、grid.graph-bands、terrain.rock-island-stages、ui.game-hud、wfc.prefab-force、battle.stage、mountain.protect、scene.plateau-diag、building.sites、building.prefabs、building.joint-wfc

### 弹道：轨迹计算 → 查表与代价调节

代码已到 A+（2018 · Bad North），其中 3 项已是可执行能力；2 代均无未补缺口。

问题：怎样把抛射运动用于实际战斗？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2017-01-03 | Bad North | 起点 | 完成 | 1 / 0 | [816332161036984320](http://localhost:8769/pipeline.html?evolutionClip=816332161036984320) 177帧全核（sheet-00/01 两页 + 0040/0100/0160 原尺寸4×裁切）；旧note三条缺口逐条核 |
| A+ ▲ | 2018-04-20 | Bad North | 再次探索 | 完成 | 1 / 0 | [987267068495003648](http://localhost:8769/pipeline.html?evolutionClip=987267068495003648) 678帧弹道：共享查表/实际端点修复，表达式+Validity契约收口 |

▲ 代码到达 · ◎ 下一步。源码 4 个模块（2 个推断归线）· 原版文件 2 个 · 可执行：combat.ballistic-lut、combat.ballistic-candidates、fx.projectiles

### 战斗反馈：受击、附着、血量与资产

代码已到 A（2017 · Bad North），其中 20 项已是可执行能力；1 代均无未补缺口。

问题：怎样把动作反馈接到实际单位状态？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A ▲ | 2017-01-06 → 2018-07-26 | Bad North | 起点 | 完成 | 23 / 0 | [817323301357948928](http://localhost:8769/pipeline.html?evolutionClip=817323301357948928) 421帧全核；同一批素材的另一段：三团方阵远景缓慢推近到一队9人近景，看头盔/披风分层/头顶朝向gizmo与navmes |

▲ 代码到达 · ◎ 下一步。源码 49 个模块（23 个推断归线）· 原版文件 35 个 · 可执行：terrain.ledge、ui.order-badge、effects.blood-field、combat.crowd-fluid、combat.berth-schedule、combat.ballistic-candidates、combat.melee-poses、combat.keyframe-rig、ui.slot-portrait、combat.phalanx-formation、build.painted-cabin、terrain.jagged-grass、ui.lang-capsule、combat.unit-soft-shadow、planet.weather-wind、object.path-spacing、battle.stage、battle.garrison、battle.waves、battle.navFooting

### 烟火：爆炸反馈与两遍烟层

代码已到 A（2017 · Bad North），其中 4 项已是可执行能力；1 代均无未补缺口。

问题：怎样让烟轮廓、深度和渐隐协调？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A ▲ | 2017-03-01 → 2018-07-06 | Bad North | 起点 | 完成 | 5 / 0 | [837027901853810688](http://localhost:8769/pipeline.html?evolutionClip=837027901853810688) 514帧全核（6/6联系表，r100 看过 + 本轮复核 sheet-00/01/04）；爆燃团三组高度（base/sh |

▲ 代码到达 · ◎ 下一步。源码 5 个模块（2 个推断归线）· 原版文件 2 个 · 可执行：effects.smoke、lines.rim、fx.fire、life.smoke

### 工具：节点表达、批处理与存档

代码已到 A+++（2023 · 后续未命名世界实验），其中 9 项已是可执行能力；4 代均无未补缺口。

问题：工具如何服务生成、编辑和验证？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2017-05-12 → 2017-12-06 | Bad North | 起点 | 完成 | 2 / 0 | [863019585162932224](http://localhost:8769/pipeline.html?evolutionClip=863019585162932224) 跨帧嵌套协程：显式栈、预算、取消与错误传递 |
| A+ | 2019-11-25 → 2021-08-24 | Townscaper | 进入新阶段 | 完成 | 6 / 0 | [1198957499027795969](http://localhost:8769/pipeline.html?evolutionClip=1198957499027795969) 9 本地v5分享串：原子导入 / 坏输入保岛 / 北境身份（完整状态另补） |
| A++ | 2023-06-17 | 后续未命名世界实验 | 进入新阶段 | 完成 | 1 / 0 | [1670064751181791233](http://localhost:8769/pipeline.html?evolutionClip=1670064751181791233) I figured out how to mimic Thread.Sleep() in Bur… |
| A+++ ▲ | 2023-11-14 | 后续未命名世界实验 | 再次探索 | 完成 | 1 / 0 | [1724449858369568780](http://localhost:8769/pipeline.html?evolutionClip=1724449858369568780) Ok, here's a small example. The button toggles a… |

▲ 代码到达 · ◎ 下一步。源码 20 个模块（7 个推断归线）· 原版文件 16 个 · 可执行：ui.bind-chain、debug.job-clock、build.mesh-merge、build.multitile-tower、tools.save-string、tools.qa-monkey、tools.coroutine-budget、fx.replay、apostles.palette

### 水的消费者：船尾迹与瀑布

代码已到 A（2017 · Bad North），其中 2 项已是可执行能力；1 代均无未补缺口。

问题：如何让船和落水也参与水环境？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A ▲ | 2017-08-26 → 2018-06-15 | Bad North | 起点 | 完成 | 2 / 0 | [901469409579061248](http://localhost:8769/pipeline.html?evolutionClip=901469409579061248) 船迹：固定时间采样/世界轨迹，原片泡沫喷溅仍待补 |

▲ 代码到达 · ◎ 下一步。源码 5 个模块（2 个推断归线）· 原版文件 2 个 · 可执行：water.waterfall-ribbons、fx.wake

### 共享风：旗帜 → 向量场 → 雪

代码已到 A（2017 · Bad North），其中 9 项已是可执行能力，已是这条线的最新一代；剩余 1 处回补，先补 A（2017），队列第 1 位。

问题：怎样让多种效果服从同一个环境？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A ▲ ◎ | 2017-09-08 → 2017-12-19 | Bad North | 起点 | 部分实现 | 7 / 1 | [906207980802252801](http://localhost:8769/pipeline.html?evolutionClip=906207980802252801) 11 背景雾：外缘渐隐 / 浓度与相对流速（圆盘近似） |

▲ 代码到达 · ◎ 下一步。源码 8 个模块（2 个推断归线）· 原版文件 5 个 · 可执行：world.voxel-shell、planet.weather-kind、planet.weather-wind、planet.weather-snow-cover、planet.weather-fog、scene.town-graph、light.voxel-ao、life.wind、life.smoke

### 精灵表示：动态图集 → 回收 → 八角替身

代码已到 A+4（2024 · 后续未命名世界实验），其中 10 项已是可执行能力；5 代均无未补缺口。

问题：怎样降低绘制成本并避免转镜头露馅？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2017-09-24 | Bad North | 起点 | 完成 | 1 / 0 | [911913981731885056](http://localhost:8769/pipeline.html?evolutionClip=911913981731885056) 真实共享World几何→64²快照；双线性/导数阈值对照，主战役图标仍保留程序近似 |
| A+ | 2022-11-17 | 后续未命名世界实验 | 进入新阶段 | 完成 | 1 / 0 | [1593215065423245313](http://localhost:8769/pipeline.html?evolutionClip=1593215065423245313) 运行时精灵：GPU烘焙/释放/回滚+自动扩容重排；残影与原素材待补 |
| A++ | 2024-03-05 | 后续未命名世界实验 | 再次探索 | 完成 | 1 / 0 | [1764958522398146667](http://localhost:8769/pipeline.html?evolutionClip=1764958522398146667) 矩形候选/树剪枝：跨叶放置与key释放通过；3D树/完整接口待补 |
| A+++ | 2024-03-05 | 后续未命名世界实验 | 扩展 A → A+ | 完成 | 2 / 0 | [1765041830461055127](http://localhost:8769/pipeline.html?evolutionClip=1765041830461055127) 矩形删除：过期句柄修复、空兄弟合并；仍会残留碎片 |
| A+4 ▲ | 2024-10-24 → 2024-11-01 | 后续未命名世界实验 | 再次探索 | 完成 | 2 / 0 | [1849427564034498642](http://localhost:8769/pipeline.html?evolutionClip=1849427564034498642) 树转镜：旋转锚点/正交与透视/周界GPU通过；原octagonal卡片与俯仰仍缺 |

▲ 代码到达 · ◎ 下一步。源码 10 个模块（2 个推断归线）· 原版文件 10 个 · 可执行：build.texture-slots、asset.uv-tight-pack、combat.island-snapshot、atlas.tree-arm、atlas.rectbin-churn、atlas.allocator、planet.weather-clouds、object.spacing-relax、light.megatex、life.plant-atlas

### 战役：岛屿图 → 分区 → 推进前线

代码已到 A++（2019 · Bad North），其中 2 项已是可执行能力；3 代均无未补缺口。

问题：怎样把独立岛屿组织成可推进的战役？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2017-09-24 → 2017-12-06 | Bad North | 起点 | 完成 | 3 / 0 | [911913981731885056](http://localhost:8769/pipeline.html?evolutionClip=911913981731885056) 真实共享World几何→64²快照；双线性/导数阈值对照，主战役图标仍保留程序近似 |
| A+ | 2018-09-20 → 2018-12-28 | Bad North | 扩展 A → A+ | 完成 | 2 / 0 | [1042732450730913793](http://localhost:8769/pipeline.html?evolutionClip=1042732450730913793) 战役五步：散开→剔除→主路/支路/节点；连通补桥与有界无回环主路通过 |
| A++ ▲ | 2019-02-18 | Bad North | 扩展 A → A+ | 完成 | 1 / 0 | [1097458505315946496](http://localhost:8769/pipeline.html?evolutionClip=1097458505315946496) 边境：padding三角图→避让节点中点通路→自适应Bezier已验收；两侧细分待补 |

▲ 代码到达 · ◎ 下一步。源码 6 个模块（0 个推断归线）· 原版文件 4 个 · 可执行：combat.island-snapshot、fx.campaign

### 植被：锚点卡片、草丛、纹理灌木

代码已到 A+++（2022 · 后续未命名世界实验），其中 12 项已是可执行能力；4 代均无未补缺口。

问题：哪些轮廓需要几何，哪些可以靠纹理？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2018-02-02 → 2018-11-15 | Bad North | 起点 | 完成 | 2 / 0 | [959530111187013632](http://localhost:8769/pipeline.html?evolutionClip=959530111187013632) 每层地被：203帧全核，实际World分层色组；完整草型待补 |
| A+ | 2019-11-06 → 2020-03-20 | Townscaper | 进入新阶段 | 完成 | 3 / 0 | [1191990107785572352](http://localhost:8769/pipeline.html?evolutionClip=1191990107785572352) 3b 锚定中心：共享草卡片GPU对照通过，墙根灌木仍待接 |
| A++ | 2022-10-12 → 2022-11-10 | 后续未命名世界实验 | 进入新阶段 | 完成 | 3 / 0 | [1580158269267406849](http://localhost:8769/pipeline.html?evolutionClip=1580158269267406849) 4 Marching Cubes 团块做树冠 |
| A+++ ▲ | 2022-11-10 → 2023-09-28 | 后续未命名世界实验 | 扩展 A → A+ | 完成 | 4 / 0 | [1590674061092212738](http://localhost:8769/pipeline.html?evolutionClip=1590674061092212738) 草丛反差：181帧复核；原法为顶点shader采站立点/背景射线的纹理差，当前待实现 |

▲ 代码到达 · ◎ 下一步。源码 13 个模块（0 个推断归线）· 原版文件 15 个 · 可执行：terrain.shrub-texture、lines.dark-contour、lines.grass-edge、lines.paint-blotch、life.grass-cards、terrain.stepped-soft-slopes、planet.weather-kind、planet.light-rock、object.scale-variety、object.yaw-variety、battle.stage、life.plant-atlas

### 描线与纹理：法线反差 → 专用反差图

代码已到 A+5（2024 · 后续未命名世界实验），其中 16 项已是可执行能力；6 代均无未补缺口。

问题：怎样让程序纹理服从结构边界？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2018-03-26 → 2018-07-12 | Bad North | 起点 | 完成 | 2 / 0 | [978211952504852480](http://localhost:8769/pipeline.html?evolutionClip=978211952504852480) fwidth缩放抗锯齿：保留纹理实验，真实快照alpha阈值及受控1像素线GPU验收通过 |
| A+ | 2020-03-20 → 2021-08-24 | Townscaper | 进入新阶段 | 完成 | 4 / 0 | [1241046107125399552](http://localhost:8769/pipeline.html?evolutionClip=1241046107125399552) 3d 植物32²角落atlas：已接共享树冠/灌木；全场景共图与原作素材待补 |
| A++ | 2022-01-03 → 2022-01-14 | 后续未命名世界实验 | 进入新阶段 | 完成 | 3 / 0 | [1478114309263839244](http://localhost:8769/pipeline.html?evolutionClip=1478114309263839244) 径向大小排序：原片UV图块已学；旧圆块仅近似，UV流程未验 |
| A+++ | 2022-01-15 | 后续未命名世界实验 | 局部方案替代 | 完成 | 1 / 0 | [1482346496460828674](http://localhost:8769/pipeline.html?evolutionClip=1482346496460828674) 三角对比迭代：实景接入+整片验收已补，原作atlas资产卡点 |
| A+4 | 2023-08-30 → 2024-01-29 | 后续未命名世界实验 | 再次探索 | 完成 | 5 / 0 | [1696864977171189980](http://localhost:8769/pipeline.html?evolutionClip=1696864977171189980) 重要边界：显式地表标记隔离屋顶/岩壁，真实层高选噪声 |
| A+5 ▲ | 2024-04-19 → 2024-04-26 | 后续未命名世界实验 | 进入新阶段 | 完成 | 2 / 0 | [1781405550061687016](http://localhost:8769/pipeline.html?evolutionClip=1781405550061687016) 2g 顶面无缝混色（草 / 苔 / 沙之间柔和过渡） |

▲ 代码到达 · ◎ 下一步。源码 24 个模块（6 个推断归线）· 原版文件 15 个 · 可执行：effects.decal-boil、lines.paint-blotch、build.texture-slots、render.stroke-lines、asset.uv-tight-pack、effects.backlit-rim、lines.blotch-atlas、palette.contrast-field、lines.patch-blend、lines.uv-radial-atlas、scene.oklab-contrast、planet.sea-level、planet.sea-shore-field、planet.sea-tint、planet.light-ink-rim、planet.light-rock

### 界面装饰：镜像纹理 → SDF → 动画

代码已到 A+4（2019 · Townscaper），其中 5 项已是可执行能力；5 代均无未补缺口。

问题：如何用少量纹理做可缩放装饰？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2018-07-10 → 2018-11-10 | Bad North | 起点 | 完成 | 4 / 0 | [1016680972610359298](http://localhost:8769/pipeline.html?evolutionClip=1016680972610359298) 确认弹出：横排/地面标记/单Move接真下令/Swap互换/Esc已验；原钮图稿近似 |
| A+ | 2018-11-10 | Bad North | 改进 A → A+ | 完成 | 1 / 0 | [1061229717582475264](http://localhost:8769/pipeline.html?evolutionClip=1061229717582475264) 同一张装饰贴图的几种不同设置打破重复 |
| A++ | 2019-03-10 | Bad North | 扩展 A → A+ | 完成 | 1 / 0 | [1104771432440049664](http://localhost:8769/pipeline.html?evolutionClip=1104771432440049664) 单张距离场镜像 / 独立border与center / uniform展开播放：GPU三档尺寸通过；本地画稿/动画样例 |
| A+++ | 2019-03-11 | Bad North | 扩展 A → A+ | 完成 | 1 / 0 | [1105131621391495176](http://localhost:8769/pipeline.html?evolutionClip=1105131621391495176) 单张距离场镜像 / 独立border与center / uniform展开播放：GPU三档尺寸通过；本地画稿/动画样例 |
| A+4 ▲ | 2019-12-01 → 2020-06-29 | Townscaper | 进入新阶段 | 完成 | 3 / 0 | [1201179450668441600](http://localhost:8769/pipeline.html?evolutionClip=1201179450668441600) 图标：单选状态/方向键/禁用跳过/切页保持已验；图稿与游戏指令待接 |

▲ 代码到达 · ◎ 下一步。源码 10 个模块（0 个推断归线）· 原版文件 13 个 · 可执行：ui.game-hud、ui.unit-confirm-ring、ui.lang-capsule、ui.ornament-panel、fx.ornament

### 火焰：Max 混合与形状修正

代码已到 A+（2018 · Bad North），其中 1 项已是可执行能力；2 代均无未补缺口。

问题：如何让多个粒子形成统一火焰轮廓？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2018-10-29 | Bad North | 起点 | 完成 | 1 / 0 | [1056990611738451968](http://localhost:8769/pipeline.html?evolutionClip=1056990611738451968) Max保留颜色：新增Max/Add真实GPU对照，重叠不累加增亮 |
| A+ ▲ | 2018-10-29 | Bad North | 局部方案替代 | 完成 | 2 / 0 | [1056992291108413446](http://localhost:8769/pipeline.html?evolutionClip=1056992291108413446) 保留快速收缩，补实际寿命年龄/出生尺寸/到期丢弃；线性对照 |

▲ 代码到达 · ◎ 下一步。源码 1 个模块（0 个推断归线）· 原版文件 2 个 · 可执行：fx.fire

### 阴影：投影 → 半影 → 受控表面阴影

代码已到 A+4（2023 · 后续未命名世界实验），其中 2 项已是可执行能力；5 代均无未补缺口。

问题：怎样增加层次而不破坏画风？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2019-11-01 → 2020-09-15 | Townscaper | 起点 | 完成 | 2 / 0 | [1190191289922465793](http://localhost:8769/pipeline.html?evolutionClip=1190191289922465793) 逐顶点体素阴影（体素空间里朝太阳走） |
| A+ | 2020-09-15 | Townscaper | 改进 A → A+ | 完成 | 1 / 0 | [1305951750638231552](http://localhost:8769/pipeline.html?evolutionClip=1305951750638231552) 半影：阴影画三遍（正常、稍收、大体素）。重构版用 PCF 软阴影，没有三遍叠 |
| A++ | 2020-10-07 | Townscaper | 扩展 A → A+ | 完成 | 1 / 0 | [1313840428685447170](http://localhost:8769/pipeline.html?evolutionClip=1313840428685447170) 时段 / 夜里亮窗 + 太阳方位小工具 |
| A+++ | 2023-09-19 | 后续未命名世界实验 | 进入新阶段 | 完成 | 1 / 0 | [1704218784028905984](http://localhost:8769/pipeline.html?evolutionClip=1704218784028905984) 地表纹理阴影近似：投射资格与深度比较分开；屋檐/纹理浮凸待补 |
| A+4 ▲ | 2023-09-22 | 后续未命名世界实验 | 局部方案替代 | 完成 | 1 / 0 | [1705195380457996629](http://localhost:8769/pipeline.html?evolutionClip=1705195380457996629) 地表纹理阴影近似：投射资格与深度比较分开；屋檐/纹理浮凸待补 |

▲ 代码到达 · ◎ 下一步。源码 6 个模块（0 个推断归线）· 原版文件 5 个 · 可执行：planet.light-time、planet.light-sun-shadow

### 生物与装饰：鸟、蝴蝶、路径

代码已到 A（2020 · Townscaper），其中 17 项已是可执行能力；1 代均无未补缺口。

问题：如何用少量规则营造有生命的场景？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A ▲ | 2020-01-02 → 2020-08-05 | Townscaper | 起点 | 完成 | 9 / 0 | [1212732478458343424](http://localhost:8769/pipeline.html?evolutionClip=1212732478458343424) 8c 庭院/楼间彩旗绳：308帧复核，纠正屋顶旗归因；双网格开关/截图通过 |

▲ 代码到达 · ◎ 下一步。源码 38 个模块（27 个推断归线）· 原版文件 13 个 · 可执行：terrain.ledge、grid.contours、effects.skyfilm、build.italian-wires、world.ladder-climb、life.birds-orbit、life.butterflies-orbit、effects.splash-rings、effects.birds、life.butterfly-flock、planet.sea-reflection、planet.weather-clouds、planet.light-time、planet.light-view-grade、planet.weather-snow-cover、fx.fire、relief.fields

### 岸线：网裙 → 分岔实验 → 定向循环浪

代码已到 A+4（2025 · 后续未命名世界实验），其中 9 项已是可执行能力；5 代均无未补缺口。

问题：怎样让岸浪更有冲击感又可跨平台？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2020-01-10 | Townscaper | 起点 | 完成 | 1 / 0 | [1215642481162887168](http://localhost:8769/pipeline.html?evolutionClip=1215642481162887168) 整个项目放到水上：小镇场景就是水上码头 |
| A+ | 2023-06-02 | 后续未命名世界实验 | 进入新阶段 | 完成 | 2 / 0 | [1664565063552847873](http://localhost:8769/pipeline.html?evolutionClip=1664565063552847873) 浮点GPU能力探测 |
| A++ | 2023-06-07 | 后续未命名世界实验 | 改进 A → A+ | 完成 | 1 / 0 | [1666429884208381953](http://localhost:8769/pipeline.html?evolutionClip=1666429884208381953) 岸线渲染：Bad North / Townscaper 那套的改良版（距离场浪裙） |
| A+++ | 2024-10-25 | 后续未命名世界实验 | 再次探索 | 完成 | 2 / 0 | [1849730611964973481](http://localhost:8769/pipeline.html?evolutionClip=1849730611964973481) 岸浪：许多重叠的浪各走各的周期 |
| A+4 ▲ | 2025-11-19 | 后续未命名世界实验 | 再次探索 | 完成 | 3 / 0 | [1991099314714902634](http://localhost:8769/pipeline.html?evolutionClip=1991099314714902634) 新的岸浪 |

▲ 代码到达 · ◎ 下一步。源码 15 个模块（5 个推断归线）· 原版文件 6 个 · 可执行：water.tideflat、water.waterline、shore.float-bands、build.town-growth、lines.patch-blend、planet.sea-shore-field、planet.sea-tint、planet.sea-foam、planet.sea-waves

### 倒影：翻转网格 → 彩色 → SDF 层片

代码已到 A+（2024 · 后续未命名世界实验），其中 5 项已是可执行能力；2 代均无未补缺口。

问题：不同水面风格如何表达倒影？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2020-01-10 | Townscaper | 起点 | 完成 | 1 / 0 | [1215644531221311488](http://localhost:8769/pipeline.html?evolutionClip=1215644531221311488) 彩色中间倒影 / 更宽浪裙 |
| A+ ▲ | 2024-02-15 | 后续未命名世界实验 | 进入新阶段 | 完成 | 2 / 0 | [1758250248483278925](http://localhost:8769/pipeline.html?evolutionClip=1758250248483278925) 新水面反射：多组岛屿对照 |

▲ 代码到达 · ◎ 下一步。源码 5 个模块（2 个推断归线）· 原版文件 3 个 · 可执行：water.volume、planet.sea-shore-field、planet.sea-tint、planet.sea-foam、planet.sea-reflection

### 镜头：混合透视与轨道运动模糊

代码已到 A+（2023 · 后续未命名世界实验），其中 2 项已是可执行能力；2 代均无未补缺口。

问题：镜头技术是否适合当前游戏？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2020-09-28 | Townscaper | 起点 | 完成 | 1 / 0 | [1310503825510367232](http://localhost:8769/pipeline.html?evolutionClip=1310503825510367232) Ok, I tried the mixed perspective. Note how hous… |
| A+ ▲ | 2023-11-22 | 后续未命名世界实验 | 进入新阶段 | 完成 | 2 / 0 | [1727315611959865407](http://localhost:8769/pipeline.html?evolutionClip=1727315611959865407) 轨道拖影：历史留存按dt换算，轮廓拖抹待补 |

▲ 代码到达 · ◎ 下一步。源码 3 个模块（0 个推断归线）· 原版文件 2 个 · 可执行：camera.mixed-perspective、fx.camera

### 岩层：直线纹理 → 空间扭曲

代码已到 A+（2023 · 后续未命名世界实验），其中 1 项已是可执行能力；2 代均无未补缺口。

问题：怎样让层理自然又可读？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2023-09-05 | 后续未命名世界实验 | 起点 | 完成 | 1 / 0 | [1699038611125985317](http://localhost:8769/pipeline.html?evolutionClip=1699038611125985317) 岩壁宽窄层带：世界坐标着色与直/弯对照，旧窄条保留；原作外观/反射仍待补 |
| A+ ▲ | 2023-09-05 | 后续未命名世界实验 | 改进 A → A+ | 完成 | 1 / 0 | [1699146321318314094](http://localhost:8769/pipeline.html?evolutionClip=1699146321318314094) 弯层理：可逆Y剪切纹理场、几何保持原位；同位置相位/三角剖分GPU无缝 |

▲ 代码到达 · ◎ 下一步。源码 2 个模块（0 个推断归线）· 原版文件 1 个 · 可执行：fx.sediment

### 建筑纹理：走廊设计迭代

代码已到 A+（2025 · 后续未命名世界实验），其中 1 项已是可执行能力；2 代均无未补缺口。

问题：同一走廊主题如何反复试验？

| 代 | 时间 | 阶段 | 如何到这一代 | 状态 | 来源 / 缺口 | 起点 |
|---|---|---|---|---|---|---|
| A | 2025-02-13 | 后续未命名世界实验 | 起点 | 完成 | 1 / 0 | [1890018647655272491](http://localhost:8769/pipeline.html?evolutionClip=1890018647655272491) 黑白走廊研究：单色表面、稳定布局；弧顶/门口版式待补 |
| A+ ▲ | 2025-03-05 | 后续未命名世界实验 | 再次探索 | 完成 | 1 / 0 | [1897266928961700215](http://localhost:8769/pipeline.html?evolutionClip=1897266928961700215) 墙板底色/线稿/护墙板生成与World表面预览；完整走廊待补 |

▲ 代码到达 · ◎ 下一步。源码 5 个模块（2 个推断归线）· 原版文件 2 个 · 可执行：fx.hallway

## 补学队列（前 40）

得分 = 优先级(高30/中20/低10) + 本线向前的下一步(+6) − 已有更新一代完成代码的非高优先回补(−4) + 是后续版本的前身(每条+3，≤9) + 被其他能力线依赖(每条+2，≤10) + 本线已有可执行能力(+2) + 管线已放入但不能执行(+8) + 执行验证失败(每次+4，≤8)；被后续方案替代的缺口不进队列。

| # | 分 | 能力线 · 代 | 发布 | 优先级 | 来源 | 缺口 | 排序理由 |
|---|---|---|---|---|---|---|---|
| 1 | 18 | 共享风 · A | 2017-11-04 | 低 | [926834721392340992](http://localhost:8769/pipeline.html?evolutionClip=926834721392340992) | hoist 靠杆亮带在 420² 源帧读不出（旗布 20px、渐变 3–4px），属推测实现 | 优先级 低；本线只剩回补；本线已有可执行能力在用 |

其余 0 项在页面「能力成长与闭环 → 补学队列」查看。

## 适配队列：代码已有，尚无可执行能力

| 能力线 | 代码到达 | 完成来源 | 被依赖 | 主要模块 |
|---|---|---|---|---|

## 组合：能力线的前置顺序

| 组合 | 顺序 | 状态 | 已可执行的步骤 |
|---|---|---|---|
| 网格 | 地形 → 光照 → 导航 → 网格 | 可排入管线 | grid.contours、lines.loop-tint、build.loop-support、grid.straight-runs、grid.halfedge-arrows、grid.mixed-tri-quad、grid.trigraph-insert、grid.kinds、grid.infinite-relax、grid.radial-patch、grid.graph-bands、terrain.rock-island-stages、ui.game-hud、wfc.prefab-force、battle.stage、mountain.protect、scene.plateau-diag、building.sites、building.prefabs、building.joint-wfc |
| 模块约束 | 地形 → 光照 → 导航 → 网格 → 模块约束 | 可排入管线 | terrain.arch、build.assembly、build.module-census、terrain.quad-surface-nets、build.multitile-tower、wfc.slot-trace、wfc.pipe-repair、wfc.prefab-force、wfc.mesh-adjacency、wfc.rare-feature、wfc.frontier-expand、planet.reseed、fx.campaign、building.sites、building.prefabs、building.joint-wfc |
| 地形 | 模块约束 → 光照 → 导航 → 建筑 → 网格 → 战斗反馈 → 地形 | 可排入管线 | terrain.overhang、terrain.seastack、terrain.tunnel、terrain.ledge、build.buildanim、terrain.final-rings、world.ladder-climb、terrain.stepped-soft-slopes、terrain.river-joint-rebuild、terrain.field-surface、terrain.soft-normals、terrain.bent-strata、terrain.island-stages-viz、terrain.cage-deform、terrain.rockforms、terrain.island-caves、wfc.rare-feature、lines.uv-radial-atlas、mountain.massif、mountain.erode、mountain.rolling、mountain.talus、mountain.terrace、mountain.pathway、apostles.soft、relief.soft、relief.cliff、relief.valley、relief.overhang、relief.ledge、relief.passes、relief.river |
| 球面 | 地形 → 光照 → 导航 → 网格 → 岸线 → 球面 | 可排入管线 | effects.planetatmo、world.cube-sphere、terrain.river-joint-rebuild、sphere.stereo-insert、planet.reseed、planet.surface-detail、planet.chart-split、planet.grid-subdivision、planet.light-ambient-bounce、relief.valley、relief.river、relief.rivernav |
| 岸线 | 地形 → 模块约束 → 光照 → 导航 → 建筑 → 网格 → 战斗反馈 → 岸线 | 可排入管线 | water.tideflat、water.waterline、shore.float-bands、build.town-growth、lines.patch-blend、planet.sea-shore-field、planet.sea-tint、planet.sea-foam、planet.sea-waves |
| 光照 | 地形 → 模块约束 → 配色 → 导航 → 建筑 → 战斗反馈 → 光照 | 可排入管线 | lines.view-modes、build.mesh-merge、render.stroke-lines、world.voxel-shell、terrain.soft-normals、terrain.bent-strata、build.town-growth、tools.save-string、tools.qa-monkey、combat.dust-puffs、light.megatexture-gi、light.surface-bounce、planet.weather-wind、planet.light-ambient-bounce、planet.light-ao、planet.light-ink-rim、planet.light-rock、planet.light-view-grade、object.path-spacing、battle.stage、mountain.lowpoly、scene.town-graph、light.voxel-ao、light.bounce、light.megatex、life.wind、scene.plateau-diag |
| 描线与纹理 | 地形 → 光照 → 配色 → 导航 → 描线与纹理 | 可排入管线 | effects.decal-boil、lines.paint-blotch、build.texture-slots、render.stroke-lines、asset.uv-tight-pack、effects.backlit-rim、lines.blotch-atlas、palette.contrast-field、lines.patch-blend、lines.uv-radial-atlas、scene.oklab-contrast、planet.sea-level、planet.sea-shore-field、planet.sea-tint、planet.light-ink-rim、planet.light-rock |
| 植被 | 描线与纹理 → 植被 | 可排入管线 | terrain.shrub-texture、lines.dark-contour、lines.grass-edge、lines.paint-blotch、life.grass-cards、terrain.stepped-soft-slopes、planet.weather-kind、planet.light-rock、object.scale-variety、object.yaw-variety、battle.stage、life.plant-atlas |
| 精灵表示 | 植被 → 描线与纹理 → 精灵表示 | 可排入管线 | build.texture-slots、asset.uv-tight-pack、combat.island-snapshot、atlas.tree-arm、atlas.rectbin-churn、atlas.allocator、planet.weather-clouds、object.spacing-relax、light.megatex、life.plant-atlas |
| 导航 | 地形 → 模块约束 → 光照 → 建筑 → 网格 → 弹道 → 战斗反馈 → 工具 → 导航 | 可排入管线 | terrain.tunnel、world.openness、combat.ballistic-lut、ui.bind-chain、debug.job-clock、ui.order-badge、effects.decal-boil、water.cascades、water.icefringe、water.tideflat、water.waterline、grid.distcontour、effects.planetatmo、effects.skyfilm、build.buildanim、build.candles、build.backyard、build.italian-wires、build.lightcap、build.stilts、build.timberframe、lines.dark-contour、lines.rim、lines.grass-edge、lines.grass-plot、lines.paint-blotch、lines.view-modes、lines.loop-tint、build.mesh-merge、build.module-census、world.occupancy-mask、terrain.quad-surface-nets、world.cube-sphere、build.texture-slots、effects.vox-debug、build.palette-author、render.stroke-lines、asset.uv-tight-pack、terrain.final-rings、world.ladder-climb、life.birds-orbit、life.butterflies-orbit、water.waterfall-ribbons、effects.splash-rings、life.grass-cards、build.loop-support、grid.straight-runs、grid.halfedge-arrows、grid.mixed-tri-quad、world.voxel-shell、terrain.stepped-soft-slopes、combat.crowd-fluid、combat.poly-flow、terrain.river-joint-rebuild、build.tower-crown、terrain.terrace-slabs、terrain.field-stripes、terrain.ground-patches、build.lighthouse-site、combat.keyframe-rig、navigation.vertex-dual、navigation.bary-gizmo、wfc.pipe-repair、navigation.visibility、combat.island-snapshot、combat.dust-puffs、ui.unit-confirm-ring、terrain.island-caves、wfc.prefab-force、lines.patch-blend、lines.uv-radial-atlas、light.megatexture-gi、light.surface-bounce、planet.chart-split、battle.stage、battle.navFinePortals、battle.navTraffic、battle.navFooting、fx.replay、light.voxel-ao、life.animals、relief.river、relief.rivernav |
| 建筑 | 地形 → 模块约束 → 光照 → 导航 → 网格 → 建筑 | 可排入管线 | terrain.arch、build.lighthouse、build.lighthouse-light、build.buildanim、build.backyard、build.lightcap、build.timberframe、build.lsystem-dragon、lines.grass-plot、build.module-census、world.occupancy-mask、grid.halfedge-arrows、build.prop-anim、build.steel-reveal、terrain.rockforms、terrain.island-caves、wfc.rare-feature、object.spacing-relax、battle.navFinePortals、building.sites、building.prefabs、building.joint-wfc |
| 工具 | 地形 → 模块约束 → 光照 → 配色 → 导航 → 建筑 → 网格 → 工具 | 可排入管线 | ui.bind-chain、debug.job-clock、build.mesh-merge、build.multitile-tower、tools.save-string、tools.qa-monkey、tools.coroutine-budget、fx.replay、apostles.palette |
| 战役 | 网格 → 战役 | 可排入管线 | combat.island-snapshot、fx.campaign |
| 生物与装饰 | 球面 → 地形 → 光照 → 导航 → 生物与装饰 | 可排入管线 | terrain.ledge、grid.contours、effects.skyfilm、build.italian-wires、world.ladder-climb、life.birds-orbit、life.butterflies-orbit、effects.splash-rings、effects.birds、life.butterfly-flock、planet.sea-reflection、planet.weather-clouds、planet.light-time、planet.light-view-grade、planet.weather-snow-cover、fx.fire、relief.fields |
| 战斗反馈 | 界面装饰 → 战斗反馈 | 可排入管线 | terrain.ledge、ui.order-badge、effects.blood-field、combat.crowd-fluid、combat.berth-schedule、combat.ballistic-candidates、combat.melee-poses、combat.keyframe-rig、ui.slot-portrait、combat.phalanx-formation、build.painted-cabin、terrain.jagged-grass、ui.lang-capsule、combat.unit-soft-shadow、planet.weather-wind、object.path-spacing、battle.stage、battle.garrison、battle.waves、battle.navFooting |
| 建筑纹理 | 地形 → 模块约束 → 光照 → 导航 → 建筑 → 战斗反馈 → 建筑纹理 | 可排入管线 | fx.hallway |

## 场景诊断：每个场景在能力网上差在哪里

来自 `scan-scene-consumers.mjs` 的静态 import 清单。「旧副本」= 场景用的模块与最新库字节不同（版本分叉），不单独证明画面退化。查的顺序：① 旧副本与库现行版本的差异（同机位对照后再决定换不换）→ ② 库里已有而场景没用的代际 → ③ 库里也没学到位的缺口。

### 莫西斯湖

入口 `src/world/morrisMountain.js`、`src/world/morrisTownStage.js`、`src/world/morrisTownscaper.js`、`src/world/morrisTownscaperLegacy.js`、`src/world/morrisTownscaperMenu.js`；用到 305 个库模块，6 个是旧副本，涉及 26 条能力线。引导：同步 4 · 接入 24 · 补学 1。

> 对照结论 2026-11-24：Guide §10 R72 vendor 精换 A 批（11 文件，按 diff 逐文件定性，只跑 Node 单测、不跑浏览器）。已对齐（整文件 cp，与最新库逐字相同）：terrain/features.js（仅注释修正，1708815475801505819 剪辑注记改实）；world/outline.js（逆光 GLSL 修复：camDir/sun 改按水平方位判 + smoothstep，俯角 30–40° 下旧写法恒 0 亮边不出现；制服与 OutlineLayers API 不变，citadelInkOutline/morrisTownStage 直接受益—— rim 亮边在该俯角下会真的出现）；core/palette.js（仅注释 + 新增 withPaletteColors/blendWallPalettes 两个函数，未改任何已发配色值——配色零变化）；core/banner.js（纯加项：SQUAD_EMBLEMS/bakeEmblemAtlas/SQUAD_ROLES/hslToRgb/squadRolePalette/bannerBillboardYaw，依赖的 BANNER_EMBLEMS/inkAt vendor 已有；windBanners 用的 bakeBanner 未动）；core/meshwriter.js（纯加项：field/edge/band 三份逐顶点缓冲与 edgeTri/bandTri/fieldFrame 通道，tri/triC 签名不变、未设通道时写默认值，citadelVoxelMountain 不受影响）；core/spatial.js（纯加项：baryPrep/baryPrep3/baryCramer3 重心坐标工具，pointInQuad 等旧导出未动，8 处游戏侧引用全兼容）；world/worldmesh.js（edgeTri/bandTri 代理修复、setBakeLighting/shapeOptions/buildStats 扩展、新 aField/aEdge/aBand/aMountainTone 顶点属性——默认行为逐行核对不变：bakeLightingOptions 未设时 bakeLighting 参数与旧版相同）。带依赖一起换：life/decor.js（新电线走 planWire 精确多边形裁切可越矮屋顶、彩旗间隔挂白色衣物、蝴蝶换落点真换掉当前点——refresh/setLayer/update 签名不变，仅 morrisTownStage 消费）+ 新文件 core/wire-route.js（自包含，只引 vendor 已有的 grid.signedArea）；新文件 core/mountain-bake.js（只引 noise.js）+ light/bake.js 升最新（AO_MODES/normalizeSunShadow/sunShadow/keepField 全部默认关——aoMode='vertex' 且 sunShadow=null 时逐顶点路径与旧版同行同值，morrisTownStage 的 worldMesh.bake=on 开关不受影响）。保留定制（最小 patch）：ui/learnpanel.js 整体换新（新页目/DEFAULT_ON 新开关/太阳方位滑杆/审核状态链），仅把滑杆 handler 的 view.setSunAngle(…) 改为可选链 view.setSunAngle?.(…)——morrisTownscaperMenu 的 view 契约没有 setSunAngle（上游 View 才有），不补丁会在拖滑杆时 TypeError；面板仅 UI_DEV 开发模式挂载。没换（书面理由）：core/world.js——tests/nav-vendor-swap.test.mjs:48 断言 vendor 版不含 splicedHouses（该断言是 R33/R71 换件基线锚点），新版 snapshot/restore 的 spliced/house 字段还依赖未进 vendor 的 splice/multicell 登记链，换掉必红；world/scenes.js——新版静态 import ../build/multicell.js（红线：别的任务在改，vendor 无此文件）与 ../badnorth/island.js（vendor 无，且它还要 island-caves.js 等一串依赖），换入即模块解析失败、morrisTownscaperMenu 的 SCENES/buildScene 全挂，且 badnorth 场景项也不该进莫里斯湖菜单。验证：node --test nav-parity/battle-pipeline/building-joint-wfc/apostles-measure-pick 27/27、nav-vendor-swap/nav-fine-portals/nav-footing/nav-traffic 25/25、code-library-catalog/plateau-diag/lightlife-grafts/lightlife-parity 18/18 全绿；test_workshops.py --skip-browser 全步 PASS（artifacts/workshop-tests/20261124T084415374161Z）；未跑浏览器（红线）。（证据 `artifacts/workshop-tests/20261124T084415374161Z（skip-browser 全步 PASS）；node --test 70 项单测全绿（见 WORKSHOP_LOG R72 段）`）

> 对照结论 2026-11-24：Guide §10 R73 vendor 精换 B 批（6 个中风险文件，整文件与最新库逐字对齐 + 带入全部新依赖）。已对齐：life/effects.js（新 splash 水面粒子走 life/splash-c07.js、烟雾排序抽 core/smoke-order.js；makeSplashParticles/addSparkle/updateEffects API 不变）；life/atmosphere.js（雾包络 core/fog-envelope.js、风流场 core/wind-flow.js、云底探针 core/world-probes.js——后两者只需 World 的 MAX_LEVEL/isSolid/isRock/index.cellAt，vendor world.js 全有）；terrain/terrainmesh.js（屋顶拼合 build/splice.js+splice-polygon-c09.js+core/hip-roof.js+core/straight-skeleton.js 四件新依赖，软顶 terrain/soft-tops.js，排水链 terrain/drainage.js+core/depression-fill.js+terrain/river-network.js+core/river-network.js，灌木边 shrub-edges-c09.js/shrub-band.js/shrub-texture.js 三件套；splicedHouses 引用全部 ?. 守卫，vendor world.js 不加该字段、nav-vendor-swap 断言仍绿）；terrain/generate.js（同排水/河网链，drainage/riverNetwork/softSlopes/lakes/erosion/basins/ledges 等新选项全部默认关——同种子新旧生成体素逐格比对 IDENTICAL，实测非推断）；water/shore.js（岸线环 core/shore-loops.js+波浪周期 core/wave-cycle.js+剖面 core/shore-profile.js；新岸裙几何带 aArc/aIn/aOut/aCrest/aWidth/aPeriod 属性，makeSkirtMaterial 新增 uTime/uSkirtBreak/uSkirtDrift/uSkirtGap、makeWaveMaterial 新增 uCrestBreakup、裙材质改 DoubleSide）；life/vegetation.js（云深 core/cloud-depth.js+core/cloud-motion.js+light/cloud-shadow.js、分层植被 core/level-flora.js、新草丛=广告牌卡 core/anchored-billboard.js+core/edge-inset.js、新花=白色平贴六角点、叶表面 life/leaf-surface.js+core/leaf-atlas.js+core/texel-skip.js+core/canopy.js；新增 setCloudShadowUniforms 导出）。消费方适配（TM 侧非 vendor 红线）：world/morrisTownStage.js 补 skirtMaterial.uniforms.uTime 接线；world/apostlesReacode.js 更新裙/波 shader 字符串替换以匹配新着色器（vA*vA*vCover / -vA*vCover）；vendor world/view.js 同款 uTime 接线+skirtStats 助手（2 行扩 4 行）。保留定制：无——本批 6 文件全部整文件对齐，无 [TM] patch。有意未换并书面记录：core/world.js（R72 已记 splicedHouses 断言理由，本批 ?. 守卫兼容成立）、world/save.js/core/grid.js/badnorth/battle.js（C 批硬骨头）。已知边界：vendor world/view.js 未注入 SEDIMENT_GLSL/SHRUB_GLSL（上游在 view.js:235 经 core/sediment.js 注入），aEdge/aBand 属性已写出但着色消费取决于各消费方材质 onBeforeCompile——morrisTownStage 定制材质未带这两个注入，属后续独立能力项非本批回归。验收：Node --test 14 套件全绿（nav-parity 27/battle-pipeline 25/building-joint-wfc 32/apostles-measure-pick 33 等）、test_workshops --skip-browser 全步 PASS、apostles-look-views approved 实景 PASS（6 岩体稳定、4/4 机位有效、transparentRock 0、foamStray 0.0002）、build-scene-editor morris 实景编辑/保存/重载 PASS。（证据 `TigerMessenger/artifacts/workshop-tests/20261124T100731997674Z ; TigerMessenger/artifacts/apostles-look-views-e2e/run-1795514865996 ; TigerMessenger/artifacts/build-scene-editor-20261114/browser.json (2026-11-24 18:11 rerun)`）

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 战斗反馈 | 43 | — | A✓ |
| 生物与装饰 | 38 | — | A✓ |
| 导航 | 30 | — | A✓ A+✓ A++✓ A+++✓ A+4✓ |
| 建筑 | 25 | build/buildings.js | A✓ A+✓ A++✓ A+++✓ A+4✓ A+5✓ A+6✓ A+7✓ |
| 地形 | 21 | terrain/shape.js、terrain/terrainmesh.js | A✓ A+○ A++✓ A+++✓ A+4✓ A+5✓ |
| 光照 | 20 | light/bake.js、world/worldmesh.js | A✓ A+✓ A++✓ A+++✓ A+4✓ A+5✓ A+6○ |
| 描线与纹理 | 20 | — | A✓ A+✓ A++✓ A+++✓ A+4✓ A+5✓ |
| 岸线 | 13 | — | A✓ A+✓ A++✓ A+++✓ A+4✓ |
| 植被 | 13 | — | A✓ A+✓ A++✓ A+++✓ |
| 工具 | 12 | — | A○ A+✓ A++○ A+++○ |
| 共享风 | 8 | — | A✓ |
| 网格 | 7 | core/grid.js | A○ A+✓ A++○ A+++✓ A+4✓ A+5✓ |
| 精灵表示 | 7 | — | A○ A+✓ A++✓ A+++✓ A+4✓ |
| 阴影 | 6 | — | A✓ A+✓ A++✓ A+++✓ A+4✓ |
| 配色 | 6 | — | A○ A+✓ A++✓ A+++✓ |
| 倒影 | 5 | — | A✓ A+✓ |
| 烟火 | 5 | — | A✓ |
| 界面装饰 | 5 | — | A✓ A+○ A++○ A+++○ A+4✓ |
| 水的消费者 | 5 | — | A✓ |
| 弹道 | 3 | — | A○ A+✓ |
| 镜头 | 3 | — | A✓ A+✓ |
| 建筑纹理 | 3 | — | A✓ A+✓ |
| 模块约束 | 2 | — | A○ A+✓ A++✓ A+++✓ A+4○ A+5✓ A+6✓ A+7✓ A+8✓ A+9○ |
| 球面 | 2 | — | A○ A+○ A++✓ A+++✓ |
| 岩层 | 2 | — | A✓ A+✓ |
| 火焰 | 1 | — | A✓ A+✓ |

### 战斗场

入口 `src/world/rea/building-geom.js`、`src/world/rea/citadelFusion.js`、`src/world/rea/mountainSoftField.js`、`src/world/rea/mountainVoxel.js`、`src/world/rea/reaBattleStage.js`；用到 113 个库模块，10 个是旧副本，涉及 15 条能力线。引导：同步 6 · 接入 27 · 补学 0。

> 对照结论 2026-11-23：vendor 副本只换导航一小组为最新库（逐字拷贝）：world/battle-navigation.js、world/layerednav.js、world/navgraph.js、core/path-samples.js 换新；world/fine-portals.js、world/navmesh-flow.js、core/arch-floor-budget.js 新加。原因：Guide §9 D 组——游戏实际跑的 vendor 副本里没有精细门户（finePortals）、体型重路由（treeTo allow）、连通块统计（layerednav.stats）、脚高（footHeight / surfaceHeight / stairAt），导航能力进不了游戏。core/world.js 没换（最新库只多了 splicedHouses 撤销栈字段，导航不用）；badnorth/battle.js 与 world/traffic.js 没换。默认行为的变化：BattleNavigation 新默认 doorCost 1.35 只作用在洞道/拱下节点（实景采样是实心柱，默认没有这种节点）；换层时瞄准楼梯中线（原来瞄准下一格格心）；贴脚一挪只判终点。finePortals / continuousFlow 默认关，只由战役管线的导航能力按计划打开。回归测试 tests/nav-vendor-swap.test.mjs（旧件快照在 tests/fixtures/vendor-nav-legacy/）。（证据 `TigerMessenger/artifacts/r21-r70-backup/R33/swap-manifest.json`）

> 对照结论 2026-11-24：Guide §10 R71–R80 第一批：战斗导航组再同步。盘点发现 R33 换入的导航核心（world/battle-navigation.js、fine-portals.js、navgraph.js、navmesh-flow.js、layerednav.js、core/arch-floor-budget.js、path-samples.js、portal-aim.js、minheap.js）与最新库逐字相同，无需重换。本次换：world/traffic.js 升最新（battle.js 与 nav-lab 都在用的窄道会车模块；新增 heightRaster/sightFade/insideCell 为纯加项，唯一行为变化是 passageMarkers 默认点距 0.16→0.28，上游按原片点距≈2.2 倍点径调过）；world/navlayer.js 升最新（morrisTownStage 在用的导航调试层；新增木梯/可走图调试层默认关，楼梯几何改走共享 ladderAnchors，默认输出与旧版同参同形）+ 新依赖 core/ladder-profile.js（自包含纯数学）。没换：badnorth/battle.js（含 [TM] 击退落水/单位放大/装备外观定制，且最新版要再带 battle-g3/c01/c02/c03、point-floor、damage-numbers、info-graph、squad-footprint、unit-batch-lod 共 9 个新模块及其依赖链，finePortals 走 BattleNavigation 不需要它）；core/world.js（nav-vendor-swap 回归断言 vendor 不含 splicedHouses，导航用不到）；core/grid.js、core/spatial.js（新网格种类，舞台/实验台只用 quad 路径）；world/app.js、scenes.js、view.js、save.js、worldmesh.js、outline.js、townDemo.js（vendor 演示壳与渲染层，游戏不走 app.js；worldmesh 差异全是烘焙/灌木带/装饰统计等渲染特征）；core/ballistic-table.js、combat-state.js、unit-ground-height.js、obb.js、badnorth/landing-plan.js、life/unit-shadow-batch.js、core/unit-shadow.js（只被新版 battle.js 需要）；terrain/water/life/ui 各目录（与导航无关，红线）。启用：reaBattleStage.navDefaults={finePortals:true}，sceneBattle.applyNavigation 改为「计划显式 false 才关，否则本项目场景默认开」（unitHeight 缺省按 stage.unitHeightM/scale 换算）。验证：单元 40/40（nav-fine-portals/parity/vendor-swap/footing/traffic/battle-pipeline）；browser nav-fine-portals/parity/traffic/footing/battle-apostles 全 PASS；无计划开战 finePortals 真开（unitHeight 0.34）、计划显式 false 真关（nav-default-on 探针）。实景穿洞：apostles/citadel 各只有 1 列死角拱、moss/bookshop 无拱候选（unitHeight 修正后复测，nav-arch-through 探针），单位实穿 NOT_VERIFIED；穿拱行为由 nav-arch-demo 演示页实证（开 0 擦墙帧 / 关 7 帧）。（证据 `TigerMessenger/artifacts/nav-fine-portals-e2e/run-1795501588762、nav-parity-e2e/run-1795501600131、nav-arch-through-e2e/run-1795501846280、nav-default-on-e2e/run-1795502289464、nav-traffic-e2e/run-1795501949073、nav-footing-e2e/run-1795502059770、battle-apostles-e2e/run-1795502168961`）

> 对照结论 2026-11-24：补学队列 987267068495003648（弹道 Validity 契约）库层收口：REACodeRefactoring core/ballistic-table.js 新增 createShotContract（射程环/沿弧遮挡采样/落点地表容差）与 pickBallisticShot（候选逐条过滤，表达式表被墙挡自动换高抛弧），badnorth/battle.js 新增 opt-in shotContract + makeShotContract()（默认不装，射前拦，飞行 clearSegment/命中校验不动）。vendor 侧：core/ballistic-table.js 是旧快照（无表达式表/无契约），badnorth/battle.js 为 [TM] 定制副本（与库差 1024 行，R71 已书面记录不换理由：击退落水/单位放大/装备外观定制 + 新版拖 9 个新模块依赖链）。本轮有意不同步：契约在库层是纯加项、opt-in，游戏侧弓手行为与旧版一致；将来若换，路径无侵入 = 拷贝 core/ballistic-table.js 新版 + battle.shotContract = battle.makeShotContract({minRange,maxRange}) 一行接线，表达式表另带 projectileState 烘表 shot 兼容。验收=库层 node --test 7/7 + 24 相关套件回归 PASS，vendor 消费未声称。（证据 `undefined`）

> 对照结论 2026-11-24：Guide §10 C批收官：vendor badnorth/battle.js 从「r49 + 29 处 [TM] 补丁」整文件换成最新库版（821→1624 行），连同全部 9 扩展模块与依赖链逐字拷入，[TM] 定制全部上游化为 opt-in 接缝——今后同步 = cp + 测试，无 patch 漂移。上游接缝（REACodeRefactoring/src/badnorth/battle.js，全部默认行为不变）：core/knockoff-water.js 新模块（击退落水/溺水/水花，矛轴推 0.12）；view.knockoffWater 开关；view.unitScale/boatScale 构造参数；公开 spawnSquad/setSquadEmblems；u.tmGoal 外部导航目标（VIK 且 DEF 邻近度<0.6 时守军目标仍优先）；旗 userData.scale；view.boatOrigins() 母舰出发 + b.inDur 按距离计波次；view.visualOffset() 单位/旗子合成偏移；u.bodyColor 装备外观；#hit 第三参 thrust 透传 hitShove；resolveFallLanding 溺水结局 + #drown；splashes/splashGeo/drownStats。保平开关（reaBattleStage.js 逐项关，旧 vendor 行为不变）：g3.continuousFlow=false（转向只走 steerTarget）、infoSharing=false（维京人不读守军转告位置）、c01.houseChar/shoreFlowers=false、c02.scorch=false（画在 REA 导航面上有 visualOffset 位差）、footprint=false（旧版无脚印线）、unitShadows.enabled=false（旧版不画软盘影）。保留库版新默认：damage numbers/arrowTrail/mSpearTip/poolGrow/bleedWall/deckPool/boatCorpse/brace/footHeight/#step 斜滑自救（渲染与手感改进、不漂移导航）。TM 侧薄适配：reaBattleStage view 加 knockoffWater:true + smoke setFireCoupling/ignite no-op；test stubs 同步。core/world.js 仍不换（R72 splicedHouses 断言）。验证：Node——nav-vendor-swap 5/5（真实 vendor Battle 30s 无 NaN/朝小屋走）、test_rea_knockoff_water 全 TM 契约（spin/drowned/splashes/drownStats/无血/矛推/spawnSquad×2.36/母舰出发）、test_rea_stage_curved（boatOrigins+inDur）、nav-fine-portals/footing/parity/traffic 28/28、test_viking_moss_batian_attack（u.tmGoal 实战）PASS；上游 battle 全套件绿。浏览器——battle-apostles e2e PASS（run-1795519565162：probe 扫描、6 能力管线、preview 实景开战 40 人 wave1、finePortals 开、16 项检查全绿、adopt/revert）、nav-arch-through e2e PASS（run-1795519684390：deploySceneBattle 实景四场景 apostles/citadel/moss/bookshop 全部开战成功、零页错）。已知边界：404 资源缺为既有噪音；上游 learn/data.js 被并发 palette 子代理改动（partial 注记口径使 capability-evolution 单测暂红，与本换库无关）；单位阴影/岸花/焦痕等保平关闭项若要恢复需先解决 visualOffset 位差。（证据 `TigerMessenger/artifacts/battle-apostles-e2e/run-1795519565162、nav-arch-through-e2e/run-1795519684390、workshop-tests/20261124T112445652881Z`）

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 战斗反馈 | 34 | badnorth/battle.js、badnorth/landing-plan.js | A✓ |
| 建筑 | 20 | build/buildings.js | A✓ A+✓ A++✓ A+++✓ A+4○ A+5✗ A+6✓ A+7✓ |
| 地形 | 15 | terrain/shape.js、terrain/terrainmesh.js | A✓ A+○ A++✗ A+++✓ A+4✓ A+5✓ |
| 导航 | 15 | world/battle-navigation.js、world/layerednav.js | A✓ A+✓ A++✓ A+++✓ A+4✓ |
| 光照 | 6 | light/bake.js、world/worldmesh.js | A✓ A+✓ A++✗ A+++○ A+4○ A+5✓ A+6○ |
| 烟火 | 5 | — | A✓ |
| 生物与装饰 | 5 | — | A✓ |
| 弹道 | 3 | — | A○ A+✓ |
| 植被 | 2 | — | A○ A+○ A++○ A+++✓ |
| 界面装饰 | 2 | — | A✓ A+○ A++○ A+++○ A+4✓ |
| 网格 | 1 | core/grid.js | A○ A+✗ A++○ A+++✗ A+4✓ A+5✓ |
| 模块约束 | 1 | — | A○ A+✓ A++✓ A+++✓ A+4○ A+5✓ A+6✗ A+7✓ A+8✓ A+9○ |
| 球面 | 1 | — | A○ A+○ A++○ A+++✓ |
| 配色 | 1 | — | A○ A+✓ A++✓ A+++○ |
| 水的消费者 | 1 | — | A✓ |

### 十二门徒

入口 `src/world/apostlesReacode.js`、`src/world/apostlesTerrain.js`；用到 79 个库模块，6 个是旧副本，涉及 15 条能力线。引导：同步 4 · 接入 38 · 补学 0。

> 对照结论 2026-11-15：同机位对照（无存档的生成岩体）：整套换成最新库后崖壁折面更硬、崖顶多出橙色灌木带，不比认可的现状柔和；再打开缓坡省与连续软坡顶面，台地顶面几乎没有变化，并出现一处半透明破面。结论：直接同步不是改进；地形不柔和的主因是高度场本身（偶数层量化的平顶台地 + 竖直崖），以及地形线的软坡 / 分级平滑在库里也只是部分实现。（证据 `TigerMessenger/artifacts/apostles-soft-terrain-20261115/run-1794746305986`）

> 对照结论 2026-11-25：补学队列 clip 1708815475801505819 残差收口：REACodeRefactoring 新 src/terrain/mesa-field.js（裁判 engine/mesa.js 逐式移植：域扭曲fbm+脊线→偶数层台地→独立圆塔→去单格→脊线切峡谷→边界穿洞拱→平顶苔/崖面分级上色→平顶小屋；外置 grid+Town 使同一套公式能跑裁判 Town 逐位对拍也能跑共享 World 的 core/town-graph Town）。vendor 侧：terrain/mesa-field.js + terrain/rockforms-c09.js（r56 已有但此前未拷入）逐字新拷入；import 闭包自足（mesa-field 仅依赖 core/noise.js，vendor 已 SAME；rockforms-c09 无 import）。游戏侧当前无消费者（岩体走 apostlesReacode 内联 bend），如实登记；tests/mesa-referee.mjs 4/4：3 种子×6846 格×12 层体素+颜色 0 差异对拍、确定性重建、拱下空洞/柱群塔/苔只长平顶/屋间距同口径、共享 World buildQuadGrid 语义验收过。（证据 `undefined`）

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 建筑 | 19 | build/buildings.js | A✓ A+✓ A++✓ A+++✓ A+4○ A+5✗ A+6○ A+7✓ |
| 地形 | 15 | terrain/shape.js、terrain/terrainmesh.js | A✓ A+○ A++○ A+++✓ A+4✓ A+5✓ |
| 植被 | 11 | — | A✓ A+✓ A++✓ A+++✓ |
| 生物与装饰 | 7 | — | A✓ |
| 岸线 | 6 | — | A✓ A+✓ A++✓ A+++✓ A+4✓ |
| 光照 | 6 | light/bake.js、world/worldmesh.js | A✓ A+✓ A++✓ A+++○ A+4○ A+5✓ A+6○ |
| 精灵表示 | 4 | — | A○ A+✓ A++✓ A+++✓ A+4✓ |
| 导航 | 3 | — | A✗ A+○ A++○ A+++✓ A+4○ |
| 描线与纹理 | 2 | — | A○ A+✓ A++○ A+++○ A+4○ A+5○ |
| 网格 | 1 | core/grid.js | A○ A+✗ A++○ A+++✗ A+4✓ A+5✗ |
| 模块约束 | 1 | — | A○ A+✓ A++✓ A+++○ A+4○ A+5✓ A+6✗ A+7○ A+8✓ A+9○ |
| 球面 | 1 | — | A○ A+○ A++✓ A+++✓ |
| 工具 | 1 | — | A○ A+✓ A++○ A+++○ |
| 配色 | 1 | — | A○ A+✓ A++✓ A+++○ |
| 战斗反馈 | 1 | — | A○ |

### 高山圣城

入口 `src/world/citadel/citadelVoxelMountain.js`、`src/world/citadelInkOutline.js`；用到 23 个库模块，2 个是旧副本，涉及 9 条能力线。引导：同步 2 · 接入 38 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 地形 | 9 | terrain/terrainmesh.js | A○ A+○ A++○ A+++✓ A+4✗ A+5✓ |
| 建筑 | 3 | — | A○ A+○ A++○ A+++○ A+4○ A+5○ A+6○ A+7✓ |
| 光照 | 2 | — | A✓ A+✓ A++○ A+++○ A+4○ A+5○ A+6○ |
| 描线与纹理 | 2 | — | A✓ A+○ A++○ A+++○ A+4✓ A+5○ |
| 植被 | 2 | — | A○ A+○ A++○ A+++✓ |
| 导航 | 2 | — | A○ A+○ A++○ A+++✓ A+4○ |
| 网格 | 1 | core/grid.js | A○ A+✗ A++○ A+++✗ A+4✗ A+5✗ |
| 球面 | 1 | — | A○ A+○ A++○ A+++✓ |
| 配色 | 1 | — | A○ A+✓ A++✓ A+++○ |

### reaGullFlock

入口 `src/world/reaGullFlock.js`；用到 5 个库模块，0 个是旧副本，涉及 3 条能力线。引导：同步 0 · 接入 11 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 生物与装饰 | 3 | — | A✓ |
| 光照 | 1 | — | A○ A+○ A++✓ A+++○ A+4○ A+5○ A+6○ |
| 导航 | 1 | — | A○ A+○ A++○ A+++✓ A+4○ |

### saihojiClusterPine

入口 `src/assets/saihojiClusterPine.js`；用到 1 个库模块，0 个是旧副本，涉及 1 条能力线。引导：同步 0 · 接入 6 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 光照 | 1 | — | A✓ A+○ A++○ A+++○ A+4○ A+5○ A+6○ |

### column-adapter

入口 `src/procgen/landscape/column-adapter.js`；用到 1 个库模块，0 个是旧副本，涉及 1 条能力线。引导：同步 0 · 接入 4 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 导航 | 1 | — | A○ A+○ A++○ A+++✓ A+4○ |

### song-plan

入口 `src/procgen/landscape/song-plan.js`；用到 1 个库模块，0 个是旧副本，涉及 1 条能力线。引导：同步 0 · 接入 7 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 模块约束 | 1 | — | A○ A+✓ A++✓ A+++○ A+4○ A+5✓ A+6○ A+7○ A+8○ A+9○ |

### song-units

入口 `src/procgen/landscape/song-units.js`；用到 1 个库模块，0 个是旧副本，涉及 1 条能力线。引导：同步 0 · 接入 7 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 模块约束 | 1 | — | A○ A+✓ A++✓ A+++○ A+4○ A+5✓ A+6○ A+7○ A+8○ A+9○ |

### citadelBattle

入口 `src/world/vikings/citadelBattle.js`；用到 1 个库模块，0 个是旧副本，涉及 1 条能力线。引导：同步 0 · 接入 6 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 地形 | 1 | — | A○ A+○ A++○ A+++○ A+4○ A+5○ |

### windBanners

入口 `src/world/windBanners.js`；用到 1 个库模块，0 个是旧副本，涉及 1 条能力线。引导：同步 0 · 接入 0 · 补学 0。

| 能力线 | 用到模块 | 旧副本 | 各代在场景里的状态（✓一致 ✗旧副本 ○未接 ·无代码） |
|---|---|---|---|
| 战斗反馈 | 1 | — | A✓ |

## 尚未归线

源码模块 114 个、原版 REACode 文件 57 个没有来源记录，也没有被已归线模块 import。

<details><summary>源码模块</summary>

`src/badnorth/tri-flow.js` `src/badnorth/voxel-nav.js` `src/build/canal-scene-r56.js` `src/build/lsystem-dragon.js` `src/build/multitile-ao.js` `src/build/pipe-frame.js` `src/build/r57-build-lab.js` `src/build/roof-gable.js` `src/build/scenes-r56.js` `src/build/surfacedeco-api.js` `src/build/village.js` `src/build/wfc-bitset.js` `src/campaign/campaign-map.js` `src/capabilities/r57-build.js` `src/capabilities/r57-grid.js` `src/capabilities/r57-lines.js` `src/capabilities/r57-water-preview.js` `src/capabilities/r57-water.js` `src/capabilities/r58-approxa.js` `src/capabilities/r58-approxb.js` `src/capabilities/r58-c1.js` `src/capabilities/r58-c3.js` `src/capabilities/r58-terra.js` `src/capabilities/r62.js` `src/capabilities/registry.js` `src/capabilities/verify.js` `src/core/capability-evolution.js` `src/core/capability-lineage.js` `src/core/capability-maturity.js` `src/core/capability-tree.js` `src/core/cave-route.js` `src/core/cell-area-relax.js` `src/core/color-gamut.js` `src/core/color-volume-grid.js` `src/core/contrast-cells.js` `src/core/delaunay-2d.js` `src/core/df-grow.js` `src/core/float-precision.js` `src/core/graph-layout.js` `src/core/kite-grid.js` `src/core/mandala.js` `src/core/meshcheck.js` `src/core/mixed-wfc.js` `src/core/object-variety.js` `src/core/palette-ops.js` `src/core/palette15.js` `src/core/quad-tex.js` `src/core/repeat-break.js` `src/core/sprite-atlas.js` `src/core/still-motion.js` `src/core/story-datum.js` `src/core/swarm-maze.js` `src/core/terrain-burial.js` `src/core/town-graph.js` `src/core/video-cycle-metrics.js` `src/core/wall-props.js` `src/life/smoke-c01-motion.js` `src/life/smoke-c01-still.js` `src/life/smoke-c01.js` `src/life/sprite-pack-c09.js` `src/light/lighting-cache.js` `src/light/mega-atlas.js` `src/light/mip-ground.js` `src/light/texel-owner.js` `src/light/voxel-ao.js` `src/light/voxel-light.js` `src/render/opening-punch.js` `src/render/r57-grid-lab.js` `src/sphere/planet-relax-c08.js` `src/sphere/planet-relax-motion.js` `src/sphere/planet-relax-still.js` `src/sphere/planet-smooth-c08.js` `src/terrain/cliff-rock.js` `src/terrain/cliff-tex-shade.js` `src/terrain/depfill-grid.js` `src/terrain/edge-square-relax.js` `src/terrain/island-passes.js` `src/terrain/mesa-classic.js` `src/terrain/mushroom-c04.js` `src/terrain/overhang-terrain.js` `src/terrain/pipeline-job-worker-c08.js` `src/terrain/river-valley.js` `src/terrain/shore-foam.js` `src/terrain/terrace-classic.js` `src/terrain/terrace-field.js` `src/terrain/terrace-ladder.js` `src/terrain/tri-island.js` `src/tools/comparison-pages.js` `src/tools/mesh-audit.js` `src/tools/obj-parse-c06.js` `src/tools/obj-town-export.js` `src/tools/pixprobe-core.js` `src/tools/video-cycle-capture.js` `src/tools/video-cycle-worker.js` `src/ui/capability-evolution.js` `src/ui/capability-lineage.js` `src/ui/capability-map.js` `src/ui/capability-tree.js` `src/ui/code-library-panel.js` `src/ui/comparison-page.js` `src/ui/coverage-progress.js` `src/ui/flow-markers.js` `src/ui/navigation-review.js` `src/ui/part-sprites.js` `src/ui/passages-review.js` `src/ui/pipe-repair-draw.js` `src/ui/portrait-card.js` `src/ui/undo-stack.js` `src/ui/view-combinations.js` `src/water/refl-streak.js` `src/world/float-advect-gpu.js` `src/world/float-gpu-caps.js` `src/world/float-probe.js` `src/world/flow-compare.js`

</details>

<details><summary>原版 REACode 文件</summary>

`campaignmaplab.html` `cavepathlab.html` `cliffrocklab.html` `compare.html` `engine/mandala.html` `engine/mesa.js` `engine/mipfilter.html` `engine/multitilelab.html` `engine/navgrid.html` `engine/portraitlab.html` `engine/terrain.js` `engine/triflow.html` `engine/undostacklab.html` `fieldstripeslab.html` `game.html` `gentiminglab.html` `groundpatcheslab.html` `learn/data.js` `learn/learned.js` `learn/pipeline.js` `learn.html` `learned.html` `lsystemlab.html` `mixedwfclab.html` `objexportlab.html` `oldclips.html` `overview.html` `palette15lab.html` `pipeframelab.html` `pipeline.html` `shorefoamlab.html` `src/cliffrock.js` `src/multitile.js` `src/partsprites.js` `src/storydatum.js` `storydatumlab.html` `tmp/cap/bsheet.html` `tmp/cap/bsheet2.html` `tools/ab.mjs` `tools/abfresh.mjs` `tools/add.mjs` `tools/batch-ids.mjs` `tools/batch.mjs` `tools/contact-sheet.mjs` `tools/foamline.mjs` `tools/mark.mjs` `tools/measure.html` `tools/measure.mjs` `tools/pixprobe.mjs` `tools/player.html` `tools/posters.mjs` `tools/report.mjs` `tools/scanline.mjs` `tools/shot.mjs` `tools/shotfresh.mjs` `tools/video-frames.mjs` `vendor/three.module.js`

</details>

## 边界

- 代际按发布时间、阶段变化与已有依据的关系切分，是学习导航，不是作者唯一的思考路线。
- 模块归线来自来源记录或 import 推断；推断归线只用于归类，不代表该模块实现了这条能力线。
- 到达位置按原库 done / partial 状态计算；不重新验收，也不因日期更新自动升级。
- 组合前置来自源码 import 方向与已有关系，仍需各自的执行适配与独立验证。
