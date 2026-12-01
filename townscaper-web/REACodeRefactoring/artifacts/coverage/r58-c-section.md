# 第 58 批：C 节 41 个"静态确认"模块的实跑验证

第 57 批后 MODULE-REFACTOR-STATUS.md C 节仍有 41 个原版模块只按职责静态对应到重构落点、从未实跑。第 58 批分 c1（engine 14）、c2（src birds…mixedwfc 14）、c3（src navgrid…triisland 13）三组逐个做实：读原版全部导出，在 R 中找到/补齐实现，node 测试直接 import 原版 REACode 模块做逐值或逐位对照，实验页浏览器冒烟零报错，场景级效果登记为管线能力。

新增管线能力 13 个：effects.backlit-rim、life.birds-orbit、life.butterflies-orbit、water.waterfall-ribbons、effects.splash-rings（c1）；effects.birds、life.grass-cards、build.loop-support（c2）；grid.straight-runs、grid.halfedge-arrows、grid.mixed-tri-quad、world.voxel-shell、terrain.stepped-soft-slopes（c3）。

复现：`node tests/r58-<名>.mjs`（R 目录）；`node tools/test-capabilities.mjs`。

| 原版模块 | 重构落点 | 测试 | 相似度 | 说明 |
|---|---|---|---|---|
| `engine/backlit.js` | `src/core/backlit-rim.js`<br>`src/world/outline.js`<br>`classic-world.html` | `tests/r58-backlit.mjs` | 0.247 | （第 58 批，实跑验证）逆光外壳着色器原样移植 + JS backlitRimTerm 对照（正对 0.959/背向 1/掠射 0.011），convertSRGB 选项复原原版换色；能力 effects.backlit-rim。同原版无阴影图遮罩。 |
| `engine/birds.js` | `src/life/birds-orbit.js`<br>`classic-world.html` | `tests/r58-engine-birds.mjs` | 0.990 | （第 58 批，实跑验证）原版环绕海鸥移植，900 帧实例矩阵与原版逐位一致；能力 life.birds-orbit（与 life/birds.js 栖息鸟并存）。 |
| `engine/butterflies.js` | `src/life/butterflies-orbit.js`<br>`classic-world.html` | `tests/r58-butterflies.mjs` | 1.000 | （第 58 批，实跑验证）蝴蝶环绕 600 帧实例矩阵与原版逐位一致；能力 life.butterflies-orbit。 |
| `engine/islands.js` | `src/terrain/bn-island-field.js`<br>`src/badnorth/island.js`<br>`bn-island-field.html` | `tests/r58-islands.mjs`<br>`tests/bn-island-referee.mjs` | 0.916 | （第 58 批，实跑验证）bn-island-field.js 全部导出与原版 engine/islands.js 逐位对照（h/mat/slope/walkable/findPath/几何）。 |
| `engine/mesa.js` | `src/terrain/mesa-classic.js`<br>`classic-world.html` | `tests/r58-mesa.mjs` | 0.103 | （第 58 批，实跑验证）原版台地生成移植为 mesa-classic.js，数值与原版一致，classic-world.html 可切换；独立于主生成器 generate.js。 |
| `engine/meshcheck.js` | `src/core/meshcheck.js`<br>`grids.html` | `tests/r58-meshcheck.mjs` | 1.000 | （第 58 批，实跑验证）网格体检移植，报告格式与原版一致；实测 R 测试世界非流形边 106、边界边 40022（体检读数，非缺陷修复）。 |
| `engine/noise.js` | `src/core/noise.js` | `tests/r58-noise.mjs` | 0.825 | （第 58 批，实跑验证）R 噪声为原版超集，400 采样逐位一致。 |
| `engine/normalsmooth.js` | `src/core/normal-smooth.js`<br>`src/terrain/shape.js` | `tests/r58-normalsmooth.mjs` | 1.000 | （第 58 批，实跑验证）法线平滑移植：252 顶点平滑 248、焊接 1208，与原版一致。 |
| `engine/props.js` | `src/core/wall-props.js`<br>`src/build/buildings.js` | `tests/r58-props.mjs` | 0.993 | （第 58 批，实跑验证）墙面小物件移植，420/76 计数与原版一致。 |
| `engine/relax.js` | `src/core/cell-area-relax.js`<br>`classic-world.html` | `tests/r58-relax.mjs` | 1.000 | （第 58 批，实跑验证）格面积松弛移植，2 轮移动 20456 点与原版一致；classic-world.html 开关（未替换主网格松弛）。 |
| `engine/roofs.js` | `src/build/roof-gable.js`<br>`classic-world.html` | `tests/r58-roofs.mjs` | 0.992 | （第 58 批，实跑验证）两坡屋顶几何移植，8 项与原版一致。 |
| `engine/splash.js` | `src/life/splash-rings.js`<br>`classic-world.html` | `tests/r58-splash.mjs` | 1.000 | （第 58 批，实跑验证）落水水花环移植：外环峰值半径 2.325、泡沫冠 0.633 s 消失；能力 effects.splash-rings。 |
| `engine/terrain.js` | `src/terrain/terrace-classic.js`<br>`classic-world.html` | `tests/r58-terrain.mjs` | 0.114 | （第 58 批，实跑验证）原版梯田地形移植，数值与原版一致，classic-world.html 可切换。 |
| `engine/waterfall.js` | `src/water/waterfall-ribbons.js`<br>`classic-world.html` | `tests/r58-waterfall.mjs` | 0.994 | （第 58 批，实跑验证）瀑布带移植：原版经典世界 89 处位置与几何一致，R 世界 57 处；能力 water.waterfall-ribbons。 |
| `src/birds.js` | `src/life/birds.js`<br>`alive-c2.html` | `tests/r58-birds.mjs` | 0.968 | （第 58 批，实跑验证）屋脊栖息/受惊起飞/绕圈回落 17 条与原版对照；补 ridgeGeometryFromWorld，能力 effects.birds，实跑 96 只。 |
| `src/campaignmap.js` | `src/campaign/campaign-map.js`<br>`campaignmap.html` | `tests/r58-campaignmap.mjs` | 0.990 | （第 58 批，实跑验证）战役地图撒点/裁边/游走/支线逐行移植，26 条逐值一致；修原版 bandHalf 比例被当像素的崩溃。 |
| `src/cavepath.js` | `src/core/cave-route.js`<br>`cavepath.html` | `tests/r58-cavepath.mjs` | 1.000 | （第 58 批，实跑验证）洞穴路径 CFG/measure/routeThrough/routeOver/archHead 等逐行移植，984 条逐值一致。 |
| `src/colorgamut.js` | `src/core/color-gamut.js`<br>`colorgamut.html` | `tests/r58-colorgamut.mjs` | 1.000 | （第 58 批，实跑验证）textures.html 原未实现；补 HSV 盒、Lab ΔE、separation/flatPalette/audit，28 条逐值一致。 |
| `src/contrast.js` | `src/core/contrast-cells.js`<br>`contrast-cells.html` | `tests/r58-contrast.mjs` | 1.000 | （第 58 批，实跑验证）逐边 Gauss-Seidel 反差场，15 条逐值一致；分离度 ≈0→0.35（与 Jacobi 版 contrast-field.js 并存）。 |
| `src/demo.js` | `src/world/townDemo.js`<br>`demo.html` | `tests/r58-demo.mjs` | 0.938 | （第 58 批，实跑验证）补 generateDemo（legacy），5 种子 solid/colors 与原版逐格一致。 |
| `src/dfgrow.js` | `src/core/df-grow.js`<br>`dfgrow.html` | `tests/r58-dfgrow.mjs` | 1.000 | （第 58 批，实跑验证）SDF 逐层生长/擦除时间线移植，44 条逐值一致，墨量峰值 15.56%。 |
| `src/grasscards.js` | `src/core/grass-cards.js`<br>`alive-c2.html` | `tests/r58-grasscards.mjs` | 1.000 | （第 58 批，实跑验证）沿草地边插卡、视线夹角淡出（地板 0.22）、随风摆，21 条逐值一致；能力 life.grass-cards，实跑 3095 张。 |
| `src/grid.js` | `src/core/kite-grid.js`<br>`kitegrid.html` | `tests/r58-grid.mjs` | 1.000 | （第 58 批，实跑验证）风筝格网格生成与坏格体检/修复，21 条逐值一致（与主网格 buildQuadGrid 并存）。 |
| `src/learnpanel.js` | `src/ui/learnpanel.js`<br>`index.html` | `tests/r58-learnpanel.mjs` | 0.715 | （第 58 批，实跑验证）补 learnStats/statsHtml/findFeature，28 条与原版一致；首页恢复"学习进度（原版口径）"折叠区。 |
| `src/lightingcache.js` | `src/light/lighting-cache.js`<br>`lightingcache.html` | `tests/r58-lightingcache.mjs` | 0.847 | （第 58 批，实跑验证）多集合增量 LightingCache + reblurRect，restampNeighbours:false 时 80 条逐纹素一致；默认修复原版擦格清零邻格边界纹素缺陷（差 0.15/900 纹素→0）。 |
| `src/looptown.js` | `src/build/loop-support.js`<br>`alive-c2.html` | `tests/r58-looptown.mjs` | 0.976 | （第 58 批，实跑验证）空心环豁免支撑腿，27 条逐值一致；整圈 0 腿（关规则 47 腿）；能力 build.loop-support。 |
| `src/mandala.js` | `src/core/mandala.js`<br>`mandala.html` | `tests/r58-mandala.mjs` | 1.000 | （第 58 批，实跑验证）曼陀罗格移植，16 条逐值一致（ringRatio 实测 1.57，原注释 1.73 为原版偏差）。 |
| `src/mixedwfc.js` | `src/core/mixed-wfc.js`<br>`mixedwfc.html` | `tests/r58-mixedwfc.mjs` | 1.000 | （第 58 批，实跑验证）三角/方形混排 WFC，47 条逐值一致（保留原版 sqModuleOK=0）。 |
| `src/navgrid.js` | `src/badnorth/voxel-nav.js`<br>`voxel-nav.html` | `tests/r58-navgrid.mjs` | 1.000 | （第 58 批，实跑验证）VILLAGE/buildSolid/NavGrid/Squad 原样移植，寻路、可走面、小队推进逐值一致。 |
| `src/partsprites.js` | `src/ui/part-sprites.js`<br>`part-sprites.html` | `tests/r58-partsprites.mjs` | 1.000 | （第 58 批，实跑验证）128×96 图集组装 32 种变体，drawImage 调用日志与原版一致。 |
| `src/piperepair.js` | `src/core/pipe-repair.js`<br>`src/ui/pipe-repair-draw.js`<br>`pipe-repair.html` | `tests/r58-piperepair.mjs` | 0.744 | （第 58 批，实跑验证）管道修复算法与绘制拆分移植：5 种子漏口 11→0，generate/repair 逐值一致。 |
| `src/quadgrid.js` | `src/core/grid.js`<br>`src/core/trace-runs.js`<br>`grids.html` | `tests/r58-quadgrid.mjs` | 0.219 | （第 58 批，实跑验证）buildQuadGrid/buildMixedGrid 与原版四边形网格 31 条性质对照通过。 |
| `src/quadtex.js` | `src/core/quad-tex.js`<br>`quad-tex.html` | `tests/r58-quadtex.mjs` | 1.000 | （第 58 批，实跑验证）四边形贴图：两片相似度 uniform 1.00→offset/flow 0.023，R 网格上 offset 模式 85% 边撕开。 |
| `src/reflstreak.js` | `src/water/refl-streak.js`<br>`refl-streak.html` | `tests/r58-reflstreak.mjs` | 1.000 | （第 58 批，实跑验证）镜像降采样 + 竖向拉丝（核 33×5），竖向梯度 1.81→1.07；底图用 2D 合成岛（R 无 bouncegi 渲染器）。 |
| `src/repeatbreak.js` | `src/core/repeat-break.js`<br>`repeat-break.html` | `tests/r58-repeatbreak.mjs` | 0.984 | （第 58 批，实跑验证）四参混合去重复：自相关峰 1.000→0.315，低频结构保留。 |
| `src/scene.js` | `src/core/halfedge-debug.js`<br>`src/core/trace-runs.js`<br>`scene-overlays.html` | `tests/r58-scene.mjs`<br>`tests/r58-c3-layers.mjs` | 0.055 | （第 58 批，实跑验证）半边风车/边界环/混合线框/体素壳/直线追踪调试层，labIsland halfedge 337 条 ok；能力 grid.halfedge-arrows、grid.mixed-tri-quad、world.voxel-shell。 |
| `src/terrainmesh.js` | `src/terrain/stepped-terrain.js`<br>`src/world/stepped-terrain-mesh.js`<br>`stepped-terrain.html` | `tests/r58-terrainmesh.mjs` | 0.834 | （第 58 批，实跑验证）阶梯地形 position/color/aGlow/normal 与原版逐字节一致（软坡 1584 三角/179 坡/117 崖）；能力 terrain.stepped-soft-slopes（主地形仍为 soft-tops）。 |
| `src/town.js` | `src/core/town-graph.js`<br>`src/core/world.js`<br>`town-graph.html` | `tests/r58-town.mjs` | 0.282 | （第 58 批，实跑验证）Town 体素/颜色/区域/快照与原版一致，补 TOWN_TERRAIN/decorateCellsTown/buildCellIndexTown。 |
| `src/trace.js` | `src/core/trace-runs.js`<br>`scene-overlays.html` | `tests/r58-trace.mjs` | 0.958 | （第 58 批，实跑验证）不规则格直线贯通逐值一致，labIsland 112 条（平均 10.54、最长 34）；能力 grid.straight-runs。 |
| `src/triflow.js` | `src/badnorth/tri-flow.js`<br>`tri-flow.html` | `tests/r58-triflow.mjs` | 1.000 | （第 58 批，实跑验证）TriField/FlowField/Crowd 三角流场与人群移动逐值一致。 |
| `src/triisland.js` | `src/terrain/tri-island.js`<br>`src/core/delaunay-2d.js`<br>`tri-island.html` | `tests/r58-triisland.mjs` | 1.000 | （第 58 批，实跑验证）三角岛 152 点 278 三角、最小角中位 48.95°、14 塔，算法逐值一致（色板改用 R 墙色板）。 |

## 与原版的有意差异

- 原版自身缺陷已修：campaignmap bandHalf=0.17 被当像素致节点全裁（R 按高度比例）；lightingcache 擦格清零邻格边界纹素（R 默认补回，与全量重建逐纹素一致，restampNeighbours:false 可复现原版）。
- 原版注释偏差：mandala 环距比实测 1.57（注释 1.73）；partsprites 变体数 2^5=32（注释 2^6）。
- 并存而非替换主路径：mesa/terrain 经典地形（classic-world.html）、kite-grid、contrast-cells（Gauss-Seidel）、lighting-cache、stepped-terrain 软坡、cell-area-relax 均作为可切换实现并存，未替换 R 主生成器/主网格，以免改变默认场景。
- 渲染依赖：reflstreak 原版借 bouncegi 渲染底图，R 无该渲染器，实验页以 2D 合成岛作底图，算法本体逐值一致。
- meshcheck 实测：R 测试世界非流形边 106、边界边 40022；classic-world 台地非流形边 544——作为体检读数记录。
