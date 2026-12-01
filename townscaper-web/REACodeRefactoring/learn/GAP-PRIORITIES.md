# 缺口优先级表（108 组 → 按主题与「能否一次收口」排序）

- 生成时间：2026-11-16T02:40+08:00（第 102 轮）
- 数据源：`learn/coverage-progress.json` 的 `next`（108 组）+ `learn/data.js` 的 status
- 总账：285/285 已核；done 71 / partial 177 / ref 15 / na 22（已核 ≠ 已做完）

## 口径：`done` 要多难

`update-learning-counts.py` 只认「有帧证据」，所以 285/285 是**账面**。要把一条 partial 变成 done，必须同时满足：

1. 该片里被记成缺口的**所有**机制都实现（不是只实现一条）；
2. 有测试（逻辑 或 浏览器）且跑过；
3. 全片联系表核过（历史轮次已核的可复用）；
4. 记录里不再写「仍缺 …」。

因此本表的「收口路径」分三类：**A** 只缺验收/接线（改码小，1 组≈0.5 轮）、**B** 缺机制（1 组≈1.5 轮）、**C** 定案或素材上限（**永远不会变 done**，别再排期）。

## 一、主题分布

| 主题 | 组数 | 涉及 partial 条 | A 可验收 | B 缺机制 | C 不排期 | 涉及片数 |
|---|---|---|---|---|---|---|
| 网格/拓扑/生成 | 30 | 41 | 1 | 29 | 0 | 53 |
| 体素/光照/材质 | 24 | 29 | 1 | 21 | 2 | 40 |
| 植被/灌木/天气 | 15 | 26 | 0 | 15 | 0 | 31 |
| 其他 | 14 | 17 | 1 | 12 | 1 | 23 |
| 烟火/战斗表现 | 15 | 13 | 0 | 13 | 2 | 18 |
| 导航/流场 | 6 | 13 | 0 | 5 | 1 | 14 |
| 建筑/模块 | 2 | 4 | 0 | 2 | 0 | 6 |
| UI/HUD/存档 | 1 | 2 | 0 | 1 | 0 | 2 |
| 天光柱 | 1 | 1 | 0 | 0 | 1 | 1 |
| **合计** | **108** | **146** | **3** | **98** | **7** | — |

## 二、TOP 18（按「可收口的 partial 条数 ÷ 轮次成本」排序）

| # | 组 | 主题 | 涉及片（status） | 缺口 | 路径 | 核实 | 收口动作 | 分 |
|---|---|---|---|---|---|---|---|---|
| 1 | [010] | 网格/拓扑/生成 | `1151137783785771008`(done), `972829402873716737`(done), `917405214638006273`(done), `1164926304640229376`(done), `1481661852887265288`(done), `1201179450668441600`(done) | 续项 | **✔ 已收口（第 135 轮 · 6/6 片）** | ✔ 已核实 | 页面入口 4 条已做并出运行验收（grids 平移窗口 / wfc 存活诊断 / navmesh 漏斗 / ui 等墨量）；**r133：`1201179450668441600`（Icons!）→ done** —— 旧 note 的「撤销/重做/退出要接主管线」核实为过期账（真命令早接），真缺的是没从页面点过 + 第三格被做成「清空城镇」；本轮补真实栈可用态、选中态形制、退出=摘 UI，新测 `tests/game-ui-icon-commands-browser.cjs`；仍剩 `1481661852887265288`（体素光照烘焙：笔触法线贴图 + SDF 命中 UV，美术资产为主）与 1481 的 navmesh/walk-reach/texel-owner 三条接线（r134 未动，仍挂 B）；**r134：`1481661852887265288`（425 帧·Yet another light baker）→ done** —— 旧 note 两条「仍缺」（笔触法线贴图 / SDF 命中 UV·mega 反馈）核实为**过期账**：`paint-normal.js` + `view-shading.js ?shade=paintnormal` 早接主材质、`megatexture-gi.js` 早跑 SDF-RG=UV 往返，缺的是运行验收 → 新测 `tests/lightbaker-textures-browser.cjs`（噪声 0 / 差分 233109px / 回位 0；uvMatchRate 82.5%；反弹 122.9%→5.50%→0.97%）；**r135：`1151137783785771008`（449 帧·不规则四边形无限网）→ done** —— 旧 note 的「真流式加载（页面一次最多 19 块）」是**过期账**（`createInfiniteStream`/`streamWindow(evict)`/`infinite-stream.html` r56 就在，缺的只是浏览器验收），「块内疏密均匀度指标」是真缺口 → 新增 `densityStats` + 页面读数 + 新测 `tests/infinite-stream-browser.cjs`（拖焦点 7→45 块、走 0→200 累计 57→224 块而缓存恒 30–37/丢弃 194、接缝 ≤2.8e-14、翻折 0；面积比 p10/p50/p90 0.80/1.00/1.19、CV 0.141、块均值 CV 0.006 vs 块内 0.141）；组内 6/6 片全 done | 6.0 |
| 2 | [051] | 导航/流场 | `820977247083528192`(done), `821321422140309504`(done), `821680056514781186`(done), `827215002448846848`(partial), `823848950553780226`(partial) | 续项 | **✔ 已收口（第 131 轮 · 3/5 片；余下 2 片定案 C）** | ✔ | 8209 单位接触软盘 → done（r114）；`821321422140309504`/`821680056514781186` **r131 → done**：r130 已修的真缺口是 wiring（`UnitShadowBatch.enabled` 默认 false → 默认战斗不画软影，已默认开 + `?unitShadows=0` 关档），本轮把 r130 剩下的「没在画面上看见盘子」收掉 —— 120ms 定时器钉 `target/distance/pitch`（r127 做法）+ 冻时间轴 + 改取**楼层最高**的单位俯视（`dist 4.0/pitch 1.25`），像素 A/B 噪声 **0**、开/关差分 **9228 px**、压暗中位 **21.07 级**（最暗 38.1 = 22%）、开→关→开回位差分 **0**；24 片盘面最低点全 **0.008** → 排掉「实心台地把盘埋掉」的疑点；0.36·h=0.162 / 1÷cos20°=1.06418 / 面积比 1 / alpha 0.13125 全对；8272 卡美术资产（C）、8238 卡尘粒 AO（C），各是一整件事，不排期；**r255：8238 的命令路径换层判据已从折线段改成逐点 navFloor 序列（`climbAt` ±4 样本窗口，新增 `climbSamples`/`climbWin`），`command-ribbon.mjs`/`path-samples-browser.cjs` 双 PASS；片内核缺口（尘粒 AO）仍为卡点 C，故仍 partial** | 3.33 |
| 3 | [040] | 网格/拓扑/生成 | `1654401054828638214`(done), `1670064751181791233`(done), `1671840905957978113`(done), `1724449858369568780`(done) | 续项 | **✔ 已收口（第 146 轮 · 4/4 片）** | ✔ | 1724（可拖拽节点编辑器）r111 → done：机制早在 `node-editor.html` + `src/core/node-graph-editor.js`，只缺真鼠标验收；**r146：`1670064751181791233`（420 帧·job 里的 Thread.Sleep）→ done** —— 机制（module Worker + `SharedArrayBuffer` 时钟 + `Atomics.wait` 睡眠 + 7 段节奏）r56 就落码、node 测试一直绿，真缺口是**页面根本没跑共享内存**：`tools/serve.py` 没发 COOP/COEP → `crossOriginIsolated=false`、`SharedArrayBuffer` 不存在 → 退成 `copied-busywait`（暂停键是死键、倍率只在启动读一次），原 note 记的「卡点·E 环境不具备」实为服务器少两个响应头；改法：只给 `/job-c08.html` 与 `/src/terrain/pipeline-job*` 发 COOP/COEP（不全局），新测 `tests/pipeline-job-shared-clock-browser.cjs`（coi true / 真 Worker 实例 / job 睡觉时主线程 400ms 内 rAF 24 帧 / 阶段顺序全对 / **运行时主线程 setScale(0.02) 让 clay 2771→145ms = 19.1×** / 暂停后消息 155→155 不动 / ?rounds=2 出现 2 次 clear）；片内实测 = **一轮** 22.83s（非四轮，原 note 的「四轮节奏」为过期账），triangulate 7.41/7.07、silhouette 0.38/0.40、一轮 22.0/22.83 | 2.67 |
| 4 | [042] | 植被/灌木/天气 | `1427721874490933250`(done), `1430227487376781317`(done), `1447483550257799171`(done), `1448039167057879048`(done) | 续项 | **✔ 已收口（第 108 轮 · 4/4 片）** | ✔ | 剩的两条同样是「已实现缺验收」：`island-stages-c09.html?mode=talk`（帐篷竖棒/顶点阵/逐笔线稿/共享边线网/等高线/着色六层 + 4 轮换岛 + 自动推进）与 `island-build-c09.html?mode=reel`（4 轮 4 岛循环 showreel），本轮各补一支浏览器验收 | 2.67 |
| 5 | [048] | 植被/灌木/天气 | `816748103193817088`(done), `1181464374839521280`(done), `1243228419162341379`(done), `1769691526924292506`(done) | 续项 | **✔ 已收口（第 138 轮 · 4/4 片全 done）** | ✔ 已核实 | 110 轮 8167 导航面接真实 Battle；112 轮 1243 云影四类接收端（植被差分 0 查明为夹具口径错）；113 轮 1181 **→ done**：跨格整墙/真洞口核实为 r55 已实现（facadeRuns 163 条全多跨、跨边界违例 51→0；archCutout+wallStrip 真不画拱形墙条并补洞壁），补 `archCuts` 面积账（误差 1.98e-5）+ 新测 `tests/facade-arch-cutout-browser.cjs` + `building-components.html` 两个开关；**138 轮 `1769` → done**：完整球面 WFC/BFS 核实为过期账（`river-collapse-c09.js` r56 C09-B 就实现了「河道 DFS 坍缩 → 其余 BFS 缓坡」，球面/平面两条路都在跑），真缺的是运行验收 + 河面画在河床顶面被自己的沟壁挡成干沟 → 河面改画在岸高 + 新测 `tests/planet-rivers-c09-browser.cjs`（DFS 定律 409/409、单宽 782 对 0 并排、BFS 1298 格 0 违例、陡边 3.22%、?river A/B 多 94278 蓝像素）；组内 4/4 片全 done | 2.67 |
| 6 | [045] | 其他 | `1209519206233968641`(na), `1210969316071477248`(na), `1239901715266244609`(na), `1257213678056857600`(done) | 续项 | **✔ 已收口（第 103 轮）** | ✔ | 钢架三缺口（长斜杆/内倾/分段接头）实为 r56 `steel-r56.js` 已实现 → 补浏览器逐腿断言 + 截图，片转 done | 2.0 |
| 7 | [047] | 体素/光照/材质 | `1174406613031170049`(na), `1189109278361165825`(ref), `1195463004919357443`(na), `1205422438437273601`(done) | 续项 | **✔ 已收口（第 132 轮 · 组内唯一 partial → done）** | ✔ 已核实 | r104 补的跨两层高拱龛页面入口 + GPU 断言（下层 1.0000/上层 0.9999/拱肩 2838px 泄漏 0）保留；r132 收掉最后一层：旧 note 的「墙体厚度与洞口侧壁、近景无洞深」核实为**过期账**（`punchGeometry` 的凹洞盒=后墙+两侧壁+窗台+窗楣、depth 0.06 就是洞深），真缺口是「接 buildings.js 主管线」的**默认不接**（`app.js` 原来 `if (params.get('punch'))`，全岛门窗默认是深色贴片）→ 改主场景默认开 + `?punch=0` 关档；新测 `tests/opening-punch-main-browser.cjs`：240 洞=236窗+4门 对齐 openingLog、整岛 A/B 6402px、其中 **83.5% 落在洞口投影矩形并集内**、噪声 0、近景窗内深色 2244→0px、斜看侧壁 1423→1975 单调、暗缝质心横移 31.2px（关档 1.1px） | 2.0 |
| 8 | [000] | 植被/灌木/天气 | `1707497006640365880`(done), `1707490932017279035`(done) | 缺口 | **✔ 已收口（第 105 轮；r333 标定读数重定）** | ✔ | 建同机位标定（`tests/shrub-band-scale-browser.cjs`，apothem 对齐 130px）：本仓 P90/apothem 0.154 vs 原片 0.138 → **常数不改**（r101 的「P90 60%」是机位假象）；`splitCells` 查出是过期名词。**r333 复核**：0.154 是**组合落地前瞬时态**（code default `w=.50`）的读数；交付默认档（`w=.12`/`#b7a16a`）带体 R **0.0770** vs 片内 **0.1385**（同「带体」语义，`tools/shrub-band-thickness-r333.py`），两点拟合 `R≈0.0462+0.257·w` ⇒ 打平需 `w≈0.36`，属美术标定待拍板（进 `next`）；测试 3→6 断言（含「0 像素不许 PASS」） | 1.33 |
| 9 | [007] | 网格/拓扑/生成 | `902069261304287232`(done), `901842167508992000`(done) | 缺口 | **✔ 已收口（第 115 轮 · 2/2 片）** | ✔ 已核实 | 两条都是「已实现缺验收」：三项数据继承（距离/方向/兵种，386 节点 nearest 386/386）+ 流场调试可视化（395 格格网/3160 边/按兵种 3 色）；`continuousFlow` 已进主战斗默认，30/60/120Hz 三档成套跑过（新测 tests/flow-battle-rates-browser.cjs）。LOD 维持不适用。 | 1.33 |
| 10 | [041] | 网格/拓扑/生成 | `1459169210752507904`(partial), `1466059785703460870`(na), `1489193847422865410`(na), `1490068909042642944`(done) | 续项 | **✔ 已收口（第 125 轮 · 可收的 2/2 片，1459 定案 C）** | ✔ 已核实 | 1459 三条「缺口」r116 核实为**误读**（无格心彩色小块=补丁缝+三角带小三角边/X 对角线；无透视；无 world 实景），补丁着色层已实现并出运行验收（`?mode=patch` + `patchLayout`，新测 `tests/grid-patch-families-browser.cjs`）；1490 r125 **→ done**：「颜色=根分支还是连通分量不可证」改用**同一口径量两边**破题 —— 终帧蓝带命中 36/36 个 10° 扇区、半径分桶 27.6% vs 角度 18.6%（颜色跟半径不跟角度），新测 `tests/graph-bands-c08-browser.cjs`；1459 的 **补丁级刚性**（153 块 vs 原片约 8 块、抖动 14.99° vs 0°）要动生成器且族向 relax 已试错反升 45°，仍在排（r229–r244 一直收：补丁内已成精确正方，剩「独立过渡顶点表」，见 `三·244`）；**r268 把「带宽」结清**：默认口径（mergeRate .55）`edge=0.5` 时带宽 1.198→0.788 格、缝带三角 −33%、翻面 0；大补丁口径（.95）2.598 与「正方」互斥（收窄要 54 格翻面）→ 定案不再排期，**只剩针状度 p90 36 → 缝链 strip 化 + 修边**；**r270 把病根定量**：针状三角全部来自四边裂口，且那些四边是「长 1 格 / 厚 0.07 格」的**扭结平行四边形**（端帽 1.556 格 vs 缝长 0.994 格），不插点必出细三角；焊接改按距离聚类后穿缝 123→99、带 1608→1558、p90 35.68→34.47，仍 partial（详见 `三·270`） | 1.33 |
| 11 | [044] | 网格/拓扑/生成 | `1258005604066627586`(ref), `1275089608758484992`(done), `1277554535297236994`(ref), `1302686201401442309`(done) | 续项 | **✔ 已收口（第 117 轮 · 2/2 partial 片）** | ✔ 已核实 | 1275 教堂高拱龛 → done（note 四条「仍缺」核实全在，本轮补后墙形制 + `tests/church-niche-browser.cjs`）；1302 无限网格 → done（`relaxPolygons` 加 areaPull 面积拉回，收缩格 27→0、最小 0.450→0.640、拉伸 1.83→1.52，新测 `tests/infinite-area-pull.mjs`）；组内已无 partial | 1.33 |
| 12 | [046] | 烟火/战斗表现 | `1022855252574437376`(na), `1092709665199345664`(done), `1151152046055272449`(na), `1163836000688365571`(done) | 续项 | **✔ 已收口（第 124 轮 · 2/2 partial 片）** | ✔ 已核实 | 1092「k-pow」r119 → done（explodeAt 编排全在）；1163「marching cubes」r124 → done：`where` 说「缺 3D 等值面模块」是**过期账**，`src/core/marching-cubes.js`（r56 C06，文件头署本片 ID）用「每格×每层当棱柱、按面走一圈（进/出）」替代 256 情形查表 + 交点按顶点 id+层焊接，只缺浏览器验收 → 新测 `tests/marching-cubes-browser.cjs`（3716 三角/1832 顶点 verts÷tris 0.493、闭合边界边 0、体积 +47.885、交点 1106 全在格边 604+502 偏离 0、V−E+F=−26 → genus 14 拱洞、底面 13 个层高、生长六档单调 104→3716、像素 A/B 0→152226 噪声 0、slab 斜面 0 板厚 0.45）；页面补 `mesh()` 探针与表面三角边线层、模块补 `vertexKinds/fanCenters`（零行为变化）。组内已无 partial | 1.33 |
| 13 | [050] | 网格/拓扑/生成 | `1447496205282549761`(done), `1447494168448753667`(done) | 续项 | **✔ 已收口（第 126 轮 · 2/2 片）** | ✔ 已核实 | 14474941「对角四分 + 混合 tile WFC」→ done：联合约束（`jointSubtileCatalog`/`layeredJointCatalog`）与三层 3D tile 都在，页面 `joint3d.html` 早已有，本轮补运行验收 `tests/joint3d-layered-browser.cjs`（69 父格 / 150 子格 = 69+3×27、3 层、conflicts 0、同父格不一致 0、两层塔 5；反向对照 `?joint=0` 不一致 81）；`14474962` r126 **→ done**：原文只讲「底图就是一张不规则三角网」，note 挂的「预制 tile」在本片不存在（0349+ 全岛只有地形与植被）→ `grids.html` 补 `?kind=` / `?wire=1` / `?tri2=1`（四边格沿一条对角线切两片）+ `gridLab.kindsReport`，`terrain-r55.html` 补 `grid=tri|hex`（原来只透传 quad/mixed）；新测 `tests/tri-base-graph-browser.cjs` 19/19（mixed 三角化 331→486 三角、对角线 155==四边 155、面积 CV 0.4165、Euler 1；`?grid=tri` 陆地 576/10 层/河道 27；r55 三角底图软坡面 36.4 vs 墙面 211.8、河道 52 格 7 口、湖 6 个 51 格、陡边 118→91） | 1.33 |
| 14 | [052] | 体素/光照/材质 | `1338829205157646336`(done), `1338825080844021760`(done) | 续项 | **✔ 已收口（第 118 轮 · 2/2 片）** | ✔ 已核实 | 两条共用一条缺口清单：投影往返 / 动态重三角化 / 完整视觉**早已实现并有测试**（`liftToSphere.roundTrip` 1.06e-15、`relaxRetriangulate` 改边 18→4→1→2→0、`planet.html?stages=1` 四阶段真快照）；真缺的只有**极点鲁棒性** → 新增 `poleGuard`（极点选点 + 真旋转 det=+1 + 重合点合并），旧路径极点重合 RangeError、次北点 1e-4 rad 时 r=2.00e4 → 6.53（3.06e3×）；新测 `tests/sphere-pole-guard.mjs` + `tests/sphere-insert-guard-browser.cjs` | 1.33 |
| 15 | [053] | 网格/拓扑/生成 | `1677242779162877952`(done), `1458921394855718917`(done) | 续项 | **✔ 已收口（第 120 轮 · 2/2 片）** | ✔ 已核实 | 两条 note 里的「局部编辑接口 / 显式半边环·扇及编辑接口待补」**全是过期项**：`trigraph-edit-c08.js`（addTracked 边差分 / removeVertex 星形环耳切+Lawson / moveVertex 回滚）与 `halfedge.js`（next/prev/twin + boundaryLoops + vertexFan + splitQuads）都在，缺的是页面运行验收 → 补 `halfedge-c08.html`「切四边形」入口 + `tests/trigraph-c08-browser.cjs` / `tests/halfedge-c08-browser.cjs`，两条并 done | 1.33 |
| 16 | [054] | 网格/拓扑/生成 | `1670790425232175108`(done), `1669315384619540487`(done) | 续项 | **✔ 已收口（第 121 轮 · 2/2 片）** | ✔ 已核实 | 两条都是「机制在、只缺运行验收」：1670 的纯六边/方/三角岛在 `grid-kinds-c08.js` + `app.js?grid=` 挂钩里（`tests/grid-kinds-hex-island-browser.cjs`：每格 6/4/3 边、顶点 3/4/6 格共用、V−E+F=1、格线段/陆地格 8.284/4.126/2.821）；1669 的「每种子都出好岛」在 `island-quality-c09.js` + `islands-c09.html`（`tests/island-quality-consistent-browser.cjs`：连播 4 座全 cool、关体检 2/8 不合格、四阶段换画面）；组内已无 partial | 1.33 |
| 17 | [055] | 网格/拓扑/生成 | `1579478470098243584`(done), `1579474420749725696`(done) | 续项 | **✔ 已收口（第 273 轮 · 2/2 片全 done）** | ✔ 已核实 | 1579「cage deformation」的 note 挂了几十轮「完整原cage/3D碰撞仍缺」，核实是过期账：`cage-c09.js` 的 `cageWallPoint/cageSlice/insideCage/cageCollider` r56 C09-D 就落了（文件头署本片 ID），但只有 node 测试、`cage.html` 提示语还写着「未实现」→ 补「笼碰撞探针」入口 + `tests/cage-deform-browser.cjs`，片转 done；**r273：`1579474420749725696` → done** —— 旧记的「完整坡面/模块联合生成（C，不排期）」中「模块联合生成」早已在（`placeIslandHouses` 与小屋同场同种子），真正的可执行差额是 r272 新定的**搭出顺序**（片内多起点同时生长：f0001 两簇→f0005 四到五片→f0026 连片；本仓 `drawRange` 是行序）→ 新增 `frontSeeds`/`frontOrder`/`applyTriangleOrder`（FPS 8 起点 + 错峰出场时刻，三角零改动）+ 页面默认档与 `?order=row` A/B + 屋模改双坡屋顶+烟囱；新测 `tests/bn-island-front-growth.mjs`（串片 2→3→4→5→8→8→8→7→1）与 `tests/bn-island-front-order-browser.cjs`（@9% 多起点 4 片 480×234 vs 行序 1 片 214×53），回归 `bn-island-field-browser` PASS；剩台地高差/崖壁分层/色板属美术标定差 + 原生成器算法不可考（C），单列不计机制缺口 | 1.33 |
| 18 | [056] | 建筑/模块 | `806904557502464000`(done), `802496920790777856`(done), `803190517534248960`(ref), `806856212260278272`(ref) | 续项 | **✔ 已收口（第 123 轮 · 2/2 partial 片）** | ✔ 已核实 | 两条 note 同句「楔石/完整桥构仍缺」**全是过期账**：`canal-bridge-r56.js`（文件头署本片 ID）的桥台/拱上三角墙/压顶/`archVoussoirs` 楔石环+键石/拱腹 r56 就落码，`buildings.js:117` 接管该面基座；穿楼拱洞走 `underside()`+`archFloorBudget`（任意塔基 crown=base−slab）。缺的只是运行验收 → `openings-r56.html` 补 `r56bridgeProbe`（数真实三角 + 射线），新测 `tests/canal-bridge-keystone-browser.cjs`：每面 9 块楔石（16 浅色三角+键石 2 三角）、键石 s=0.478、拱下首交 0.75–1.81 vs 压顶下 0.348、关开关 ringTotal 0 / 首交 0.3327、像素 A/B 61480px 噪声 0；fusion 3 座拱落在 base 1.5/2.5 两个塔基、crown=base−0.05（<1e-9）、6 面 54 块楔石每面 1 键石 | 1.33 |

> 表外收口（瀑布形制 · 单条自成一组）：`1007587812462530561`（682 帧·"Proper games have waterfalls"）
> **✔ 已收口（第 368 轮）→ done（note 里的「仍缺」已清空）** —— r362 收掉「龛顶压到崖唇下」后仍挂着四条：
> ① 水头起于崖唇 → **改码**：新增 `HEAD_DROP = 0.15`，水头 = **龛顶下 0.15 落差**（片内 f0460：第一个近白像素在拱顶下 22px / 面高 116px）；
> ② 帘/龛宽 0.63 → **改码**：`CURTAIN_W` 0.44 → **0.595**（= 0.85 × `NOTCH_W` 0.70），片内白水几乎占满拱口、两侧只剩一线暗墙；
> ③「无跨级长帘」→ **口径错**：`badnorth-falls-browser` 实测 8 道帘里 **4 道是 2 级落差**（6→4 / 4→2 / 4→2 / 6→4），机制一直在；
> ④「窄槽无几何深度」→ **取舍**：三块 7× 裁切里窄槽宽度一致、420px 原片下无透视视差，贴片压暗等价，真挖槽要改体素（与 r307 取舍相悖）。
> 顺带修掉 `waterfall-curtain-browser` ⑦ 的**假绿**（帘缘写死 0.28/0.72 字面量，改从 `CURTAIN_W` 投影 + 与常数对账 0.591）。
> 体素零改动；`waterfall-curtain` 5/5 · `-curtain-browser` 10/10 · `-notch-browser` 7/7 · `badnorth-falls-browser` 10/10 · `badnorth-falls-scene` 258 checks 全 PASS。
> 证据 `artifacts/coverage/1007587812462530561-review-r368.md`。详见 `三·368`。

> 表外收口：GI 续项组（`1580845127207387137` / `1580846877855338497` / `1580835075629133825`）不在 TOP 18 内。
> 第 136 轮把 `1580846877855338497`（慢放反弹序列）**✔ 已收口 → done**（证据 `artifacts/coverage/1580846877855338497-review-r136.md`，新测 `tests/megatexture-bounce-browser.cjs`）；
> 第 137 轮把 `1580845127207387137`（三张图：SDF-UV / 六向光体积 / 被照亮的 mega texture）**✔ 已收口 → done**
> （证据 `artifacts/coverage/1580845127207387137-review-r137.md`，新测 `tests/megatexture-six-directional.mjs` + `tests/directional-volume-mega-browser.cjs`）——
> 旧 note 的「反弹反馈仍使用平均 RGB」核实为**过期账**（那是旧页 `lightvolume.js` 的口径，本片落的 `megatexture-gi.js` 一直逐命中读纹素）；
> 故本组记为「3 done + 0 C」—— **`1580835075629133825` 第 289 轮转 done**（卡的是「原作近似不可反推」这一取证问题，不是机制缺口；
> 2.5D 场看不见拱顶内腔属固有边界，3D 侧由 `voxelfield` 体素场路承载，见 `三·289`）。

> 表外收口（拼接组 · 第 350 轮）：`1584623053061099520`（453f · splice houses into the terrain）是 r348 从 done **降级**回来的那条
> （不是 TOP 18 的成员，故在此记），r350 **✔ 已收口 → done**：证据 `artifacts/coverage/1584623053061099520-review-r350.md`，
> 改 `splice-c09.html`（fixture 自造硬顶台地 `?pad`）+ `src/build/splice-polygon-c09.js`（屋脊白烟囱）+ `src/terrain/terrainmesh.js`（拼接房 `roofColor` 换 `BUILD.roofSplice`）
> + `src/core/palette.js`（新增 `roofSplice: '#fbe96b'`，0340 取样）；验收 `tests/splice-polygon-c09-browser.cjs` 双网格 PASS。详见 `三·350`。

> 表外收口（沿河导航组）：`1795831296952041691`（598 帧·沿河更快）**✔ 已收口（第 139 轮）→ done** ——
> 旧 note 的「原球面 / 复杂汇流与完整接口仍缺」= 过期账（第 18 次同型）：`metric=弦长` + `riverNetwork.parent`/`riverFlow.flowTo` + `findNavPath`/`riverRouteStats`/`simplifyNav` 全在，
> 缺的只是球面页面上的运行断言 → 新测 `tests/river-nav-sphere-browser.cjs`（391/391、398/398 河格边全判顺流、0 中性 0 上坡顺流、汇流支流 58/58 与 62/62 全部汇入更便宜、
> 主干顺流 0.725 < 逆流 1.090 < 沿路步行 2.533、speedup ×3.49 / ×3.33、detour 0.524 / 0.456、平床 352 对价格比精确 0.3/0.65）。
> 证据 `artifacts/coverage/1795831296952041691-review-r139.md`。

> 表外收口（frontier-candidates 续项组 · 单条自成一组）：`1582293326815862786`（434 帧·只在坍缩边缘评估候选 → 增量放置 → 简化导航图扩展并互连）
> **✔ 已收口（第 141 轮）→ done** —— 旧 note 的「尚未实现增量生成与简化导航互连」= 过期账（第 20 次同型）：
> `src/core/frontier-candidates.js` 的 `expandFrontier()`（文件头署本片 ID）一直是「只对最后放置格的邻居重算候选 + 最小候选优先 + 前向一步校验 + 可走共享边压进 `nav` + 并查集报互连点」，
> 页面却只接了只读 `frontierCandidates` 探针（提示语还写「不是完整导航生成」）→ 本轮补 `wfc.html` 的 `#expand`/回放/导航图视图/`window.frontierExpand`，
> 并给模块加默认关闭的 `twoFronts`（两粒种子轮流推进 = 原片两条锋面同时长）。新测 `tests/frontier-expand-browser.cjs`：
> 混合 147 格/放置 145/死格 0、每步只看 **17.24** 格 vs 剩余 **73** 格、每格候选 **3.72/24**、导航边 **236**、两锋面 37/37 → 互连于第 **133** 步；
> 四边 206/204/0、导航 388、互连 191；逐步只读回放 8 档候选数逐位复现；像素黄 447→23972 单调增、绿 699→10526→**0**（并入）。
> 反向对照：关 `twoFronts` 时 50% 处两组 **73/1**、绿线像素 **0**、互连点 116 → 「两条锋面」由推进顺序决定，不是配色。证据 `artifacts/coverage/1582293326815862786-review-r141.md`。

> 表外收口（拓扑续项组）：`1384958097542819845`（679 帧·拓扑直线 / 手柄 / 连刷）**✔ 已收口（第 147 轮）→ done** ——
> 旧 note 的「游戏手柄/连刷仍未接入」= 过期账（第 26 次同型）：`src/ui/game-ui-c06.js` 早就有 `straightLineThrough`/`stepCursor`/`paintLine`/指针连刷/`navigator.getGamepads` 轮询（`padPrev` 去抖），
> 缺的只是主场景浏览器验收；本轮另补三处真形制差（线由虚线改**实线**、补**历史轨迹层**最多 5 条以对上原片一屏 4–5 条、对象命名 + `clearTraces()`）。
> 新测 `tests/topoline-pad-drag-browser.cjs`：闭环 46 格末点回起点出口边中点 gap 0、**对边穿出 89732 对违例 0**、折线转角 p50 8.2°/p90 21.8°、多线 9→5、
> 像素开/关差 3545px 噪声 0、合成手柄上/下/换边与 A 去抖（按住 1.3s 只 1 次、+189 格）、真指针拖动连刷 +841 格且撤销 8 步回基线。
> 同组 `1147881669350891521` 早已 done → **该组已清，无剩余**。证据 `artifacts/coverage/1384958097542819845-review-r147.md`。

> 表外收口（mesh merger / merge-bench 单条自成一组）：`1401145625572425728`（349 帧·"meshes are kept small … wrote a mesh merger … tripling the rendering speed"）
> **✔ 已收口（第 148 轮）→ done** —— 旧 note 的「【卡点·E 环境不具备】」是**假标签**（r146/r147 已两次证明这类标签多为缺入口/缺响应头）：
> 机制 `src/tools/merge-bench-c06.js#splitGeometry/benchMerge`（文件头署本片 ID）+ node 测试 `tests/merge-bench-c06.mjs` 从 r56 就在，
> 但 **`benchMerge` 全仓零页面引用**（`grep -n "benchMerge" *.html` 无命中），`save-mesh.html` 只有「测量主体提交」一个按钮（只报合并后 1 次提交，没有小网格对照）。
> 本轮补：① 页面 `#bench`「合并对照」按钮 —— 小网格 vs 合并的提交次数、逐帧耗时、整片重建耗时一次吐出（`window.saveMesh.bench`）；
> ② 新模块 `src/tools/mesh-wire-overlay.js` —— 片 0036–0078 的线框是「白线**叠在着色面上**」，而 `view.setDebug('wire')` 是 `material.wireframe`（把面挖空），形制不同，故按 `WireframeGeometry` 边叠一层 `LineSegments`。
> 新测 `tests/merge-bench-browser.cjs`：mixed 17224 三角/35 块 **270 次提交 → 1**（270×）、quad 21092 三角/36 块 **330 → 1**（330×）、三角逐数一致；
> 8×8 视口 1.05–1.07×、全视口 0.99–1.01×（填充主导，**不复现三倍**）；6 点扫描得**边际成本 5.1–6.4 µs/提交**；整片重建 59–72ms；
> 线框叠加 34392 段（2.0×三角，共享边去重）、开/关差 8718/9065px、关掉回位 0；0 console error。回归 `merge-bench-c06.mjs` / `save-mesh-browser.cjs` PASS。
> 证据 `artifacts/coverage/1401145625572425728-review-r148.md`。该条自成一组，**无剩余**。

> 表外收口（边境四步 / campaign 墨层 · 单条自成一组）：`1097458505315946496`（14 帧·"Triangulate (with some added padding) → Walk on triangle edges → Bezier sample → Tessellate the fields on either side"）
> **✔ 已收口（第 149 轮）→ done** —— 旧 note 的「两侧细分未实现」= 过期账（第 28 次同型）：`src/core/frontier.js#frontierFields`（padding 矩形被 path 切成 below/above → ear-clip → 每岛按侧分带）
> 与 `buildFrontiers`（多条前线 + 交叉报错）r55 G3 就落码，node 测试一直绿；真缺口是**第 5 步的墨**（片中终帧的地名 / 小数字 / 航路箭头 / 墨色虚线多条前线 / 场内波纹）本仓一条都没有。
> 本轮补 `src/campaign/map-ink.js`（`islandName` 按 id 索引 38×20 组合、`drawPlaceNames`、`drawStageMarks`、`drawRouteArrows`、`drawFrontierInk`、
> `drawFieldPattern`）+ `frontier-overlay.js` 两个可选参数（`palette` 低饱和海色、`curves` 交给墨层画虚线）+ `campaign.html` 的 `?ink=0` A/B。
> 新测 `tests/frontier-fields-campaign-browser.cjs`：3 条前线 3/3、交叉 0、面积误差 0/0/2.34e-16、分带 0:34 1:21 2:48 3:31（和 == 134）、
> 每带三角 == 采样点数（732 总）；地名 45==已用岛、箭头 63==航路边、阶段号 25==主路；地名锚点差分 784/518/1071 px、箭头 217 px、前线数字 282 px；
> 墨层 A/B **47887 px**、两侧场 A/B **208654 px**、同 URL 重载噪声 **0**、四带重心色差 **11.71**；0 console error。
> 证据 `artifacts/coverage/1097458505315946496-review-r149.md`。该条自成一组，**无剩余**。

> 表外收口（草丛反差描边 · 单条自成一组）：`1590674061092212738`（181 帧·"In the vertex shader, my grass gets to sample that contrast texture both where they stand,
> and also raycast into the background. The outline strength is determined by the difference between these two samples"）
> **✔ 已收口（第 150 轮）→ done** —— 旧 note 的「只静态邻崖距离 aEdge、未实现该 GPU 采样/背景射线」= 过期账（第 29 次同型）：
> `src/world/view-c11-grassline.js`（文件头署本片 ID，`vEdge = glOutline(origin, TH*scale*.8)`）+ `src/core/c11-maps.js#bakeContrastHeightMap`
> / `grassOutlineStrength`（GLSL 与 JS 孪生同口径）+ `?c11=grassline` 入口 + `tests/c11-grass-shrub.mjs` 从 r56 就在，**缺的只是页面运行验收**。
> 新测 `tests/grassline-contrast-browser.cjs`：4491 丛草卡、强度 p50 0.0122 / p90 1.0（>0.5 有 1684 丛、<0.08 有 2525 丛）；
> 与静态 `aEdge` 判定不一致 **43.0%**；绕 target 转 180° 有 **63.6%** 的卡强度变化 >0.2（相邻 45° 中位 0、p90 0.91 = 局部的、不闪）；
> **单卡隔离渲染 48 丛 GPU 回读 vs JS 孪生最大差 0.003**；描边 A/B（`aEdge=1` 但两采样同色，vEdge 0.001）轮廓环暗占比 **0.855→0.575**、环亮度 51.7→77.6；
> B（`aEdge=0` 但背景差大，vEdge 0.998）墨像素 **438→593（+35%）**、环亮度 47.8→42.2；同状态噪声 0、0 console error。
> 证据 `artifacts/coverage/1590674061092212738-review-r150.md`。该条自成一组，**无剩余**。

> 表外收口（软坡续作 · 单条自成一组）：`1447488323845509121`（656 帧·"Properly combine seamless soft slopes with distinct sharp cliffs /
> Erosion valid terrain with no local minimums / Get the best of both square tiles and triangular tiles"）
> **✔ 已收口（第 151 轮）→ done** —— 旧 note 的「【卡点·C 算法未公开】现有 XZ 层级形变不等于完整连续坡面/排水算法」= 过期账（第 30 次同型）：
> `src/terrain/soft-tops.js#softCorners`（文件头署本片 ID）+ `src/terrain/terrainmesh.js:60` 的 `altered()`（两角焊死则整条墙不画、只焊一角把墙拉成梯形）
> + `src/world/terrace-edges.js#seamless` + `src/terrain/generate.js#slopeMask/limitSoftSlopes` + `src/core/depression-fill.js#erodeHeights`
> + `src/terrain/drainage.js#fillTerrainDepressions` 全部 r55 就位，5 支 node 测试一直绿，**缺的只是页面运行验收与量具**。
> 本轮只加只读探针（`terrain-r55.html` 的 `__r55.soft/walls/water`）。同一 World 只切 `tops=0/1`：
> mixed 缓坡台阶 163 条焊死 135（82.8%）、1 层墙 350→250（−100 == seamless 100）、**≥2 层崖墙 157/39/17 三档一字不差**、`cliffHorizontal 0`、
> 台地线 547→447、斜面 0→24.9 m²、像素 A/B 21332 px 噪声 0；quad 210 条焊死 205（97.6%）、1 层墙 470→284、崖墙 215/47/28 不变；
> 方/三角同岛 `{3:1142, 4:881}` 且四种格型配对都有焊死；侵蚀 lowered 165、局部低洼 2→0→0、drained 1.0。
> 证据 `artifacts/coverage/1447488323845509121-review-r151.md`。该条自成一组。

> **⚠️ 第 352 轮复核：本组从 done 降回 partial（腐化续批查出真漂移，不是判据过期）**
> 触发：r350 19:51 改了 `src/terrain/terrainmesh.js`，`tools/evidence-rot-r351.mjs` 把本片排到榜单第二。
> 读数：`tests/soft-slope-cliff-browser.cjs` **FAIL 4**（r151 全绿）—— mixed 2 层崖墙 120→118、quad 3/4+ 档 49→51 · 28→29、
> 侵蚀档 `cliffHorizontal 0→4`、quad 焊死率 0.976→0.851。新探针 `tools/probe-cliff-drift-r352.cjs` 抓到确凿一条：
> mixed/7 边 `419:1`（lv 4/2）两角被焊成同高 1.917，**2 层墙 2→0** ⇒ 那道 2 层崖被熔成陡坡。
> 仍缺：**≥2 层崖边不被熔**。候选路 ①「同高」判定按「同组」而非「数值相同」 ②组均值改定向取值；
> 「组内层高极差 ≤1」已试、**更差**（cliffHorizontal 0→12 + 2 处裂缝）已回退。基线位移（缓坡台阶 163→270、台地线 547→603）不算缺口。
> 证据 `artifacts/coverage/1447488323845509121-review-r352.md`。

> **✔ 第 353 轮修机制、第 354 轮收口 → done（本组路径列 = ✔ 已收口）**
> r353：`softCorners` 加「扇内组层高极差 ≤1」+ 先并 Δ=0 再并 Δ=1 ⇒ 侵蚀档 `cliffHorizontal 4→0`，缺口收窄到 2 条墙体分档差。
> r354：那 2 条差同源 —— **软坡支路丢了陡崖支路的曝光判据**（`terrainmesh.js#altered`）：
> ① `og>=g` 早退前不画洞口墙（邻格实心只到 3 层、4/5 层是洞时 2 块→0 块，里侧开口）；② 拉伸层不看 `isRock`（本格该层是洞腔时白补 1 块，quad `2→3`/`2→4`）。
> 改后 mixed `120/32/24`、quad `147/49/28` 逐档一字不差，1 层墙 448→358 / 621→468（= seamless−fill），`cliffHorizontal` 双档 0；
> quad 焊死率 0.851 = 「一扇一高 + 扇内极差 ≤1」的上界（r151 的 0.976 是崖正被熔掉时的读数），判据改为 0.8 地板 + `cliffHorizontal 0` 成对；
> quad 1 层墙算式补上 `−fill`（与 mixed 同式，三年恒差 3~5 的假缺口）。`soft-slope-cliff-browser` **ALL PASS 45 条**，6 支回归全 PASS。
> 证据 `artifacts/coverage/1447488323845509121-review-r354.md`。

> 表外收口（悬挑续作 · 单条自成一组）：`1671808851895627776`（303 帧·"If your terrain generator supports overhangs you gotta flaunt it"）
> **✔ 已收口（第 152 轮）→ done** —— 旧 note 的「【卡点·A 机制未做】原版软坡/侵蚀有效生成与完整接口待补」= 过期账（第 31 次同型）：
> `src/terrain/generate.js#softSlopes/drainage` + `src/terrain/soft-tops.js#softCorners` + `src/core/depression-fill.js#erodeHeights`
> + `src/terrain/drainage.js#fillTerrainDepressions` 全在 r55，`tests/soft-slopes-overhang.mjs` 一直把「软坡 + 侵蚀 0 局部极小 + 悬挑 measure」一起跑；
> 岩檐本身由 `terrainmesh` 画朝下底面、`rock-topology.js#measureOverhang` 数洞内空气，**`measureOverhang` 自 r55 起零页面引用**、浏览器验收只数
> 「y=2 处 6 个朝下顶点」——缺的是「这些面真的在画面里、真的是暗的、空洞真的透气」。
> 本轮补：`overhang.html` 加 `#nocap`（去檐像素 A/B）+ `window.__overhangProbe()`（朝下面三角投影/遮挡、空洞三层水平射线、柱剖面）+ `#status` 出 `measureOverhang` 四项；
> 并把夹具从「四周邻格也填到 5 层」改成「单柱 + 单格外伸帽檐」（旧「低机位仍受视角遮挡」的真因就是帽檐被埋在同高度台面里）。
> 新测 `tests/overhang-soffit-browser.cjs`：mixed/quad 朝下面 2 片**入画 2 / 未遮挡 2**、柱剖面 `RR .R .R .R RR`（3 层空气）、
> 檐下投影框 **P10 36/38 vs 去檐后 101/95**、暗像素占比 **1.000/0.915 vs 0**、整帧 A/B **8583/15732 px**、同状态噪声 **0**、
> 空洞 2/3/4 层射线**全穿空气并打到岩柱内壁**（余量 0.14–0.21 m）、薄檐 `#skinny` guard 开/关/格状参照 **0.2413/0.1391/0.3436**（quad 0.1603/0.0453/0.2032）。
> 回归 `mirror-rock.mjs`、`soft-slopes-overhang.mjs`、`mirror-overhang-browser.cjs`、`soft-tops-collide-r55.mjs`（overhangWalls 27）全 PASS。
> 证据 `artifacts/coverage/1671808851895627776-review-r152.md`。该条自成一组，**无剩余**（如实口径见证据末节）。

> 表外收口（环绕相机运动模糊拖影 · 单条自成一组）：`1727315611959865407`（337 帧·"I've shipped two whole games with orbital cameras and not once have I previously
> though about adding motion blur smear. What a fool I am."）**✔ 已收口（第 153 轮）→ done** ——
> 旧 note 的「方向性轮廓拖抹 / 速度场与全指标接口仍待补」「【卡点·C 算法未公开】」= 过期账（第 32 次同型）：
> `src/world/view-post-extras.js` 的 `?fx=smear`（`orbitSmearAt`：v = ω×(p−c)·dt、6 次三角权重、圆心取 target 投影）+ `screenOmegaDt`（ω·sin俯角·固定快门 1/60）
> 与 CPU 孪生 `src/core/camera-motion.js#smearImage/orbitVelocity/smearLengthPx` 全在，`tests/view-post-extras.mjs` 一直验证 GLSL==CPU 逐像素，**缺的只是页面运行验收**。
> 本轮还查出并修掉一个真缺陷：拖影合成通道同时带 `tonemapping_fragment` + `colorspace_fragment`，而场景渲进 `smearRT` 时 TONE_MAPPING 已生效一次 → 开拖影整帧被二次 ACES 提亮
> （`omegaDt=0` 时全屏亮度 130.14→143.75、平色样本 +13 级）；并补 `stats.smear` 的 `screenOmega/shutter/taps/maxPx`。
> 新测 `tests/orbit-smear-browser.cjs`：同机位开/关 A/B（冻结动画）lap95 **34.49→9.64（−72%）**、0.5×/1×/2× = 13.15/9.64/9.84（2× 已在 maxPx 24 截断）、
> 各向异性 左 1.017→0.749 / 右 1.381→0.890（左右带切向≈竖直）、中部 1.216→1.280（切向≈水平，不降）、岛内 0–0.15R 差分 10.00 < 0.15–0.3R 12.98、
> `outerPx = |omegaDt|·min(w,h)/2` 实测 4.26/8.52/17.04、同机位 omegaDt=0 恒等 4.04（MSAA 解析差）/ 再渲一帧 0 / 关掉回位 0、实时 `?spin=6` outerPx 23.24、0 console error。
> 证据 `artifacts/coverage/1727315611959865407-review-r153.md`，截图 `orbit-smear-{off,on}-r153.png`（均 ViewImage 看过）。该条自成一组，**无剩余**。

> 表外收口（球面岸缘贴图「Texture test!」· 单条自成一组）：`1783792917183606829`（242 帧·"Texture test!"）
> **✔ 已收口（第 154 轮）→ done** —— 旧 note 的「3D 纹理 / 岸缘混合未实现验收」+「【卡点·C 算法未公开】」= 过期账（第 33 次同型）：
> `src/sphere/worldmap-shore.js`（文件头署本片 ID）就是原片近景那三件事 —— `shoreDistance` 球面度量有向距离场（经向 ×cos(lat)、双向 chamfer、经度回绕）
> + `worldMapShoreColors`（陆侧 rim 暗带 / 3 道平行 wave / 海湾 sand 月牙 / grass·grass2 两色草）；`worldmap.js` 的 `buildWorldMap` 按 **3D 单位方向**采 fbm3
> （`mode:'uv'` 是仓内自带 2D 反例），`attachWorldMap` 按片元方向查表 → 极点不撕裂、经度无接缝。页面入口 `planet.html?map=1&stage=maptest&shore=1` 早就在，
> **缺的只是运行验收**。本轮真修 1 处：`worldMapTexture` 的 DataTexture 漏标 `colorSpace`（r160 默认线性 + 输出 sRGB → 整颗星球被提亮一次，海灰蓝草粉绿），
> 补 `SRGBColorSpace` 后渲染色回到色板作者值。新测 `tests/worldmap-shore-browser.cjs`：浪线三簇 **0.0213/0.0438/0.0633 rad**（=1×/2×/3×gap，幅度 24.89→12.83→4.81）、
> 暗带谷 **0.0131 < rim 0.035** 深 **57.1 级**、沙滩只占 **25.9%** 岸线且离岸 ≤0.03、两色草双峰 **171/194**、极点行 std **0** vs 赤道 **26.43**（`mode:'uv'` 反向 34.72 vs 13.24）、
> 屏幕 A/B 宽景 **128756 px**（陆侧 −25.5~−41.1、海侧 +8.4/+3.9/+4.8）、近景 **272202 px** 且浪线峰 **5/15/26/32 px**、噪声 **0**、0 error。
> 回归 `worldmap-shore.mjs` / `planet-assembly-browser.cjs` PASS。证据 `artifacts/coverage/1783792917183606829-review-r154.md`。该条自成一组，**无剩余**。

> 表外收口（矩形树续项组 · 2 条一并 done）：`1765115069837221962`（247 帧·"visualizing the recursive tree parsing as it adds new rects…
> when the board is more fragmented the arm tends to have more fingers"）+ `1765041830461055127`（558 帧·"Now supports removing rects too…
> Still packs tight though!"）**✔ 已收口（第 155 轮 · 2/2 片全 done）** ——
> 旧 note 的「原 3D 树 / 跨叶候选待补」「跨叶放置及完整 RectBin 接口仍缺」= 过期账（第 34、35 次同型）：
> `src/core/atlas.js`（文件头署这两片 ID）的 `allocateAt`（跨叶放置，`#handles` 记住一次槽对应的多片叶）+ `recursiveFill` +
> `src/core/atlas-c09.js` 的 `armFromTrace`（父中心→子中心直角折线 + 指尖）/ `placeBottomLeft` / `treeLayers` / `project3D` 全在，
> 页面 `atlas-tree-c09.html` 早就有 2D 手臂与 3D 展开两态，**缺的只是页面运行验收**。
> 新测 `tests/atlas-tree-arm-browser.cjs`：150 步逐步断言 `arm.fingers == trace 里 free+used 叶数`、`pruned == outside 数`、parent 递增、段全轴对齐；
> 「板子越碎手指越多」实测早 20 次 **1.00 手指 / 11.5 空闲叶 / 12.75 候选** → 末 20 次 **2.40 / 32.75 / 379.2**（29.7×）；
> 跨叶槽 **71/150**（最多吃掉 6 片叶，逐槽面积精确）、旧槽零移动；3D 展开 243 节点 **27 层**（根在最上、`project3D` 对 z 单调）；`arm=0` 青色像素 1286→0 且同一块板。
> 新测 `tests/atlas-remove-frag-browser.cjs`：删 25/加 35 的混合段后 `freeLeaves` 33→64、小孔 1→24；纯删 30 块后 `freeLeaves` **118**、小孔 **45**、
> 最大空闲块只占空闲面积 **2.33%**、画面空白 0.382→0.425；碎了再加 40 块 **40/40 全进**、占用 53.8%→**71.4%**；
> 只在两子全空时向上合并（2→2→1、非兄弟连锁 **3→3→2→1**、`freeArea` 4096）；重复/伪造/跨实例释放 `[true,false]/false/false` 且存活块逐字不动。
> 回归 `atlas.mjs` / `atlas-crossleaf.mjs` / `atlas-browser.cjs` 全 PASS。证据 `artifacts/coverage/1765115069837221962-review-r155.md`、`1765041830461055127-review-r155.md`。
> 该组 **2/2 片全 done，无剩余**。

> 表外收口（patch 续作 · 单条自成一组）：`1781405550061687016`（219 帧·"I've got seamless patch blending! Some of the patches are projected
> (like the grass and the water) and some are manually UV-mapped (like the shoreline)"）**✔ 已收口（第 156 轮）→ done** ——
> 旧 note 的「投射/手工UV与 atlas/接缝指标接口尚未迁移」「【卡点·A 机制未做】」= 过期账（第 36 次同型）：
> `src/terrain/patch-blend.js`（文件头署本片 ID）早就是 `buildPatchField`（SD 有符号距离 / U 沿岸弧长 / loop / ground 栅格）
> + `makePatches`（water/land = `project`，shore = `uv`）+ `renderPatches`（hard/alpha/height 三种合成）+ `seamStats/edgeJump/abModes`，
> 且 `src/world/view-shading.js` 的 `?shade=patchblend` 早把 `shPatchBlend/shShore` 接进 View 主材质 —— **缺的只是页面入口与运行验收**。
> 本轮另补两处真形制差（片里图集一眼可数）：① 岸带**白浪线**一条都没有 → 模块与 GLSL 各补两道与岸平行的白线（v .34/.58）；
> ② 白点原来是**竖条**（只按 u 判、v 整带染色）→ 改 `hypot(du·spacing,(v−.16)·.9) < .075` 的圆点。
> 新页 `patch-blend.html`：整岛三种合成切换 + 世界空间近景窗 + **岸带 UV 展开条**（横 u 纵 v，即原片那扇 `Planet.psd @175%` 窗展示的图集）。
> 新测 `tests/patch-blend-browser.cjs`：白点 16 颗间距 **0.400–0.405**、UV 条像素读数**白浪线 2 道**（中心 v .58/.34）+ 白点行 21 颗、
> **跨格边差分 p95 0.1336 vs 同格 0.1184**（无 per-cell 硬缝）、jump **hard 0.2543 → height 0.094**（alpha 0.0198）、细节 100%/61%/76%、
> `softMeanPx` 0→1.5、covHist 1/2/3 = 13207/3713/0；实景 `?shade=patchblend` 开/关 **24919 px**、噪声 **0**、开档噪声 **0**、回位 **0**。
> 回归 `patch-blend.mjs` / `surface-pattern.mjs` PASS。证据 `artifacts/coverage/1781405550061687016-review-r156.md`。
> 如实口径：场景只画**陆侧半幅**岸带（水侧由水面片承担），世界空间岸带仅 9 纹素宽 → 实景读作断续小斑；本仓 World XZ 投影、原片球面 UV；纹理为程序化替身。该条自成一组，**无剩余**。

> 表外收口（squad-footprint 单条自成一组）：`883447205176238083`（654 帧·无原文；选中队伍脚下的浅色线网 / 旗顶白菱形 / 箭矢细白轨迹线）
> **✔ 已收口（第 157 轮）→ done** —— 旧 note 的四条缺口本轮**逐条核实后都是真的**（少见的不是过期账）：
> ① 线网原来只在 `src/badnorth/squad-footprint.js` 里做**凸包**，L 形占位把凹口一刀切掉，主战场还用 32 段圆环 `this.ring`；
> ② 模块**零页面/主场景引用**（`grep -n footprint src/badnorth/battle.js` 无命中），也没贴 `world.top`；
> ③ 旗顶白菱形没有；④ 箭只有小箭头没有轨迹线（血泊溢出下一层是过期账：r54 `#bleedWall`/`#bleedAtFoot` 早就在）。
> 本轮：`unionOutline`（真实格多边形并集边界，共享边按邻格占用抵消）+ `earClip` + `footprintBoundary`（主战场用）+ `cellOutline`/`footprintCells`（整数格，实验页用）；
> `battle.js` 补 `#updateFootprint()`（实占格去重 → 轮廓/辐条/角标 LineSegments，逐顶点 `#groundY+0.03`）+ `?footprint=0` 关档 + `footprintStats` 探针；
> `#flag()` 补白色菱形（lift 0.74、每帧 copy 相机四元数）；`#shoot()` 给每支箭配 0.62 不透明度近白 `Line` 轨迹（落定即收，随 mesh 一起清理）。
> 新测 `tests/squad-footprint-cells.mjs`（矩形/L/U/环形 + 耳切 + 多岛）、`tests/squad-footprint-battle-browser.cjs`（17 项）、`squad-hud-browser.cjs` 口径改格边界（16 项）；
> 读数：3 格 L 面积 **0.538 < 凸包 0.695**（凹口 0.157）、面积 == 格面积和、贴地偏差 **2.9e-8 m**、开/关整帧差分 **1100 px**（包围盒占屏 8.3%）、回位噪声 **0**、
> 菱形 lift 0.74 / 相机点积 **1.0**、箭轨迹飞行生长 **0.0927** 落定收掉、`?footprint=0` 关档后目标圈仍在。该条自成一组，**无剩余**。

> 表外收口（烧屋火光续作 · 单条自成一组）：`837027901853810688`（514 帧·无原文，2018 badnorth 战斗特效 GIF）
> **✔ 已收口（第 162 轮）→ done** —— 旧 note 只剩一项「爆燃三层高度在曲线上测不到」，本轮核实**是真缺口**（不是过期账）：
> 机制（`FIRE_COUPLING.burst.layers` = base/shaft/roll 三组、`smoke.js#burstPuff()` 逐组吐卡）r90–r91 就落码，
> 但点火当刻只有 `burstStats.layers`/`burstY` 两个**静态快照**，两条联合曲线（`stain-joint` / `smoke-fire-joint`）都只数整屏像素 → 分层上不了时间轴。
> 本轮补 **`smoke.tierStats()`**（只读探针：逐帧给三组世界高度 `yMin/yMax/yMean`、卡片数、组间净空、整体 span）+ 新测
> `tests/fire-burst-tiers-browser.cjs`（12 点曲线）：0.18s 净空 **+0.4089 / +0.3148**、各组卡片 **7/5/4**、
> 0.18→0.39s 各组 `yMax` 增量 **+0.0588/+0.0670/+0.0910**（顶层 1.55× 底层）、点火后 **12/12 档都能读到 3 组**；
> 画面后果：分层版烟团上沿 168→**134**→123px，单层对照（`layers:null`，同种子同相机）只 −19px 且只有 1 层。
> 回归 `fire-coupling.mjs` / `fire-coupling-browser.cjs` / `stain-joint-curve-browser.cjs` 13/13 / `battle-c01.mjs` / `smoke-fire-joint-curve-browser.cjs` 12/12 全 PASS。
> 如实口径：三组在**世界高度**上分离，画面上仍是连续一团（与原片 0084「一团、内部亮心分开」同形），不声称能数出三个独立团。
> 证据 `artifacts/coverage/837027901853810688-review-r162.md`。该条自成一组，**无剩余**。

> 表外收口（任意凹轮廓拼进地形 · 单条自成一组）：`1584623053061099520`（453 帧·"I wrote a thing to splice houses into the terrain …
> the yellow lines are rotating around the verts"）**✔ 已收口（第 163 轮）→ done** ——
> 旧 note 的「任意轮廓插入 / 地形周边重新网格化仍缺」+「【卡点·A 机制未做】」= 过期账（第 39 次同型）：
> `src/build/splice-polygon-c09.js#spliceFootprint`（文件头署本片 ID）r56 就是「受影响三角外扩到单环 → 带洞桥接 + 耳切不丢共线点 + 约束 Lawson」，
> `prepareFootprintSplices` 落到真实地形顶面扇形、`terrainmesh.js:105/230/314` 三处挂钩齐，node 测试 `tests/c09-terrain-c.mjs` 一直绿，
> 页面 `splice-c09.html` 早在 —— 缺的只是从没跑过页面。新测 `tests/splice-polygon-c09-browser.cjs`（mixed/quad + 实体 A/B）：
> 面积账 1.11e-15 / 6.66e-16、半边问题拼接前后 1==1 与 0==0、边界环 = 底 + 1 个占地洞（3=2+1 / 2=1+1）、Euler 0、
> 占地 6 点 1 凹口横跨 **14/17 格**、半边扇 164/162 步且内点扇角合 **360°**、房子 12 屋顶三角 + 6 面墙、
> 实体中心裁切屋顶色 **75821 vs 7482 px**、墙色 **8075 vs 0 px**（关档那块是草/沙）。
> 页面只补 `?on=0` / `__c09ctr` / 24 字段探针，渲染一行未改。如实口径：最小角 0.68°（约束边上的薄三角、肉眼不可见）；
> 房子是直骨架四坡顶替身，原片多段屋顶/烟囱属预建 tile。证据 `artifacts/coverage/1584623053061099520-review-r163.md`。该条自成一组，**无剩余**。

> 表外收口（mixed perspective 单条自成一组）：`1310503825510367232`（200 帧·"Note how houses further away are smaller,
> yet the vertical lines stay straight and parallel"）**✔ 已收口（第 171 轮）→ done** ——
> 旧 note 的「主视图 view.js 未接（k=0 默认）、pick/倒影相机矩阵未同步」= 过期账（第 46 次同型）：
> `src/core/mixed-perspective.js#withVerticalParallel`（w 行世界 y 系数按 k 衰减 + `projectionForRenderer` 折回 P'=M'·V⁻¹）
> 与 `src/world/view-mixed-persp.js`（换 `camera.updateProjectionMatrix`、改深度行、`fixRay` 反投影重设拾取射线）
> 早接 `index.html?mixedPersp=`（`view.js:311` + `pick` 前 `view.js:1270`），倒影是同相机下 `scale.y=-1` 的镜像网格自动同步，
> **缺的只是主场景运行验收**。新测 `tests/mixed-persp-main-browser.cjs`（18 项全 ok）：
> k=1 时 12 根真实世界竖柱屏幕横移 **5.6e−14 px**（k=0 对照 max **27.66 px**、11/12 根 >1px）、
> 同 1 层高柱在 4 段距离 **40.6→37.87→34.43→30.96 px** 逐段变小（−23.7%，k=0 同向 −10%）、
> 镜像竖线横移 **0**、拾取 **24/24** 命中实心格且命中自身 k=1 **14/24** = k=0 **14/24**（未掉档）、
> `fixRay` 关档后同一批 NDC **24/24** 改判、像素 k0→k1 差分 **53256/172800**（严格 44420）噪声 **0/0**、
> 不带参数页 `mixedPersp === null` 且竖线横移 **27.659** 与 k=0 档逐位相同。另把 `fixRay` 起点从「z=−1 反投影点」
> （实测离眼点 **8.36** 世界单位，可能落在近处柱内）改成「线上离相机最近点」（0.10），本夹具 **diff 0**，属消除隐患的稳健性修补。
> 如实口径：原版 Unity 自定义投影 + 镜头移轴的逐像素对齐不可证（片内只有一种投影、无对照帧），
> k=1 时自动取景（按原生投影算）会让岛底略出画 —— 混合投影的必然后果，不改取景。
> 证据 `artifacts/coverage/1310503825510367232-review-r171.md`。该条自成一组，**无剩余**。

> 表外收口（笔触图集 / 受控跨崖渗漏 · 组内 2 条一并 done）：`1696896119794479541`（550 帧·"Look how neat and controlled the grass blotches bleed over the cliff edges."）
> + `1696864977171189980`（502 帧·"…much bigger blotches without the blotches bleeding across and messing up important edges."）
> **✔ 已收口（第 172 轮 · 2/2 片全 done）** —— r169/r170 两轮一直卡在「等深带读不出」，本轮查明**不是夹具的锅，是着色器**：
> `BLOTCH_RIM_GLSL` 的 `bleedMask` 少了「bleed>0」闸门 —— `smoothstep(x, x*.35, below)` 在 bleed=0 时退化成 `smoothstep(0,0,below)`
> （`e1−e0=0` 除零区间，GPU 钳成 1）→ **bleed=0 在 GPU 上等于「无限深」**，与 CPU 的 `bleed>0 ? … : 0` 正好相反；
> 这一个缺陷同时解释了 r170 的两个怪现象（「bleed=0 仍在给崖面上色」与「bleed=0 与 bleed=20 逐像素相同」）。
> 修法：`…*step(1e-4, uBlotchRimQ.x)`；`tests/blotch-atlas.mjs` 加一条 GLSL 文本断言防回归。
> 夹具另修三处口径：① 探针从「格心→下格 0.85（rimDist≈0.15 > 0.10 收边窗）」挪到扫描出的崖肩线（rimDist 0）；
> ② `readRenderTargetPixels` 第 0 行在**下**（`H−1−py`）；③ NDC `y=+1` 在屏幕**顶部**（`py=(0.5−v.y*0.5)*H`）—— r170 的 wallBand 全 0 就是 ②③ 叠加。
> 读数：**bleed=0 全深归零**；.14 等深带 **0.10 世界米**（CPU 解析式 0.125，.18 以下 `drop<0.015`）、.30 → **0.20**（2.0×，.30 以下归零）；
> 逐态 uniform 回读 `[0→0]`/`[0→0.14]`/`[0→0.30]` 全对（排除「参数没落位」）；主场景 0→.14 **2110 px**、0→20 **68780 px**、strength 归零 **3301 px**、噪声 **0**；
> 近景 1430/7748 px 噪声 0；顶面着色 **10.0%**、`?scale .09→.045` 扫描线色块边界 **6→0**、舌头 **26728 px**；图集关/开 3444 px。
> 如实口径：真实地形上 0.14 世界单位在 480×360 全景里约 2px，逐点采样读不出可信带宽（测试里只作读数、记 `closeNote`、不进断言）；
> 等深带的世界米读数由「合成崖肩窄条（真 uniform + 真距离场 + CPU 孪生对照）」给出，真实地形用整帧阶梯与近景 A/B 作证；原片配色/反射未对，图集为程序化替身。
> 证据 `artifacts/coverage/1696896119794479541-review-r172.md`、`1696864977171189980-review-r172.md`。该组 **2/2 片全 done，无剩余**。

> 表外收口（移动路线预览 · 单条自成一组）：`995043346778415104`（386 帧·"The pathfinding in some levels does get a bit convoluted"）
> **✔ 已收口（第 175 轮）→ done** —— 旧 note 的「`battle.js #drawPath` 尚未接入」「预览仍是 2.5s 淡出的一次性点串」= 过期账（第 51 次同型）：
> `src/core/route-preview.js`（文件头署本片 ID）+ `battle-c01.js#route/#routeStep`（覆写 `b.path.geometry`、走完前 `pathT ≥ 1.2`、
> 按领头人逐段 `slice` 裁切）+ `battle.js#applyC01Param`（r173 的 `?c01=routePreview`）全在，**缺的只是从没在主战场跑过**。
> 本轮查出的**真缺口**：接上了但没生效 —— `landArcs()` 的 `land` 默认 0.55 是死值，真实导航图相邻节点只有 **0.42–0.47** 世界单位（一格宽），
> 落点必然越过终点 → 命中「段太短退化成斜落」的 early-return → **arcs=0、跨层仍是斜插、2 处跨崖 6 个点埋在崖体里**
> （单页 `route-preview-browser.cjs` 与 node 测试一直绿，因为 demo 的合成崖段长 ≥1，不会越界）。
> 改法（只动几何模块一处）：`land` 由死值改为**上限**，按崖沿之后剩余水平余量收边 `reach = min(land, 剩余段×0.85)`，贝塞尔控制点同收边；
> 只有余量 < 5% 段长才退化成斜落。`tests/route-preview.mjs` 同步改「0.4 短段 → arcs 1 且落点在段内」，另加 `at:0.95` 退化用例。
> 新测 `tests/route-preview-battle-browser.cjs`（19 项）：`?c01=routePreview` 入口、几何接管（126 点 == geometry.count）、
> 间距 p50 **0.1199**、**弧 2 == 跨层跳数 2**（最陡段斜率 1.000）、圆角 **26**、**埋点 0/126**（直线连点 7/143）、
> 路线长 14.962 vs 直线 9.286（×1.611）、下令后 2.5–4.5s 仍常驻（`pathT ≥ 1.183`，对照档 2.6s 已清空而小队仍在走）、
> 裁切 126→4 单调、像素 A/B **5880 px**、噪声 **0**、开→关→开回位 **0**。回归 `route-preview.mjs` / `route-preview-browser.cjs` /
> `battle-c01.mjs` / `column-march-browser.cjs`（16/16，引导点读数 126 点 + 弧 2 + 圆角 26）全 PASS。
> 如实口径：片里可同时看到两条路线（两队各一条），本仓仍只有当前下令那一队一条；点距 0.12 与点径 5px 未按片重标。
> 证据 `artifacts/coverage/995043346778415104-review-r175.md`。该条自成一组，**无剩余**。

> 表外收口（岸浪泡沫 / 窄湾防穿岸 · 组内 2 条一并 done）：`1849730611964973481`（599 帧·"loads of overlapping waves that each go through their own cycle"）
> + `1666429884208381953`（630 帧·"a refined version of what I did for Bad North and Townscaper"）**✔ 已收口（第 178 轮 · 2/2 片全 done）** ——
> 两条的遗留句都是同一对：「泡沫mask / 蓝线窄湾交叠仍缺」。核实为**缺运行验收，不是缺机制**：`src/water/foam-mask.js#buildFoamMask`（触水柱栅格化 → chamfer 距离 → 只在 falloff 0.4/radius 1.4 内出 foam）
> + `clampWavePaths`/`auditWavePaths`（碰陆顶点收回、`aIn/aOut` 同比缩放、只读审计）与 `src/world/view-c10.js` 的 `?c10=foammask,shoreclamp` 入口（`app.js:523`）r56 就在，
> 但**全仓没有一条浏览器测试跑过这两层**。本轮补 `tests/foam-mask-shore-c10-browser.cjs`：
> mixed 岸浪 1612 顶点穿岸 **8.44% → 2.23%**（收回 136）、quad 1744 顶点 **11.70% → 0.92%**（收回 204）；
> 泡沫遮罩 mixed 350×320 / quad 337×371，带内覆盖 21.8% / 19.8%、**带内孔洞 >50%**（碎斑不是实心白圈）、meanFoam 0.246/0.248、构建 8–9ms；
> 屏幕 A/B（离屏 512²）**5251 / 5594 px** 全为变亮（最大 +169/+183）、同状态噪声 **0**、World version 不变、几何无 NaN。
> 如实口径：残余穿岸 2.2%/0.9% 是 0.04 栅格边界余量（另 8 个顶点的蓝线点本身落在栅格陆格内，沿同一射线收不回来）；泡沫为单通道遮罩近似，冷白/浪形未按片重标。
> 证据 `artifacts/coverage/1849730611964973481-review-r178.md`、`1666429884208381953-review-r178.md`。该组 **2/2 片全 done，无剩余**。

> 表外收口（岸浪黄/蓝线 + 循环顶点着色器 · 组内 2 条一并 done）：`1849732997945110651`（437 帧·"the waves travel from the blue line to the yellow (and back a little) …
> a global water mask texture that adds extra foam around rocks"）+ `1991101097818403263`（477 帧·"looping vertex shader … baked at generation-time … in-direction, an out-direction and a time offset"）
> **✔ 已收口（第 179 轮 · 2/2 片全 done）** —— 两条 note 的遗留句（「全局岩石泡沫mask、折叠消解与浪带全路径防穿岸仍缺」/「完整浪形/碰撞仍部分」）核实为**缺运行验收，不是缺机制**：
> `water/shore.js#buildShore`（文件头署这两条 ID）的黄线岸脚 + 蓝线外推（`field.march` 后 **6 遍邻域平滑**、每遍拒绝落回栅格陆地）+ `aIn/aOut`（`bakeWaveMotion` 镜面回弹）
> / `aPeriod 0.90+0.22·hash` / `aCrest·aWidth`（`waveCrest` 整数谐波 7/13）/ `waveCycleGLSL`（t<0.68 进浪 f:1→0，t>0.68 退浪 0.22·sin，两端 alpha 归零所以回绕无缝）
> + `water/foam-mask.js#buildFoamMask` / `clampWavePaths` + `world/view-c10.js` 的 `?c10=foammask,shoreclamp`（`app.js:523`）全在；
> **「折叠消解」核实为原作现象**（r56 已记，本片 0140+ 窄湾蓝线本就交叠），不列缺。
> 本轮零改码，新测 `tests/shore-wave-cycle-browser.cjs`（真 View，mixed/quad，离屏 512² 读回）：
> t=0 **落蓝线** 9.0e-6 / 6.5e-6（相对）、t=0.68 **落黄线** 0、退浪位移**精确等于 `aOut·cycle.y`** 2.8e-17 / 5.6e-17、峰值 **0.2197**；
> `|aOut|==|aIn|` 到 float32 底（8.5e-8 / 1.05e-7）、回弹朝岸内插 **0** 条；
> 同一 uTime 下 **进/退顶点 59.8%/40.2%**（quad 58.3%/41.7%）、t 跨度 0.062–0.978、row-0 **482/515 种相位** → 不是齐步走；
> `waveCrest` 绕一圈**接缝误差 0**、峰 11；**穿岸 8.44%→2.23% / 11.70%→0.92%**（收回 136/204）；泡沫带内纹素 24383/24765、**孔洞 78.6%/80.5%**；
> 同 uTime 复现噪声 **0**、换时钟整帧差分 **13558/14472 px**。截图 `artifacts/coverage/shore-cycle-{mixed,quad}-{t0,hit}.png` + 2× 裁切（均 ViewImage 看过）。
> 回归 `tests/foam-mask-c10.mjs` / `tests/shore-profile.mjs` PASS。如实口径：片内着色视图浪带很细，整页截图只到「岸脚白边」，位移靠离屏 A/B；
> 泡沫为单通道遮罩替身、原片红三角是作者线框调试层（本仓 `view.setDebug('wavewire')`）未按红重标。
> 证据 `artifacts/coverage/1849732997945110651-review-r179.md`、`1991101097818403263-review-r179.md`。该组 **2/2 片全 done，无剩余**。

> 表外收口（岸线白带分段 · 单条自成一组）：`1991099314714902634`（545 帧 / 33.3333fps / 16.35s·"Got some pretty sweet new shore waves going"）
> **✔ 已收口（第 180 轮）→ done** —— 旧 note 的「遮罩/拓扑碰撞仍缺」核实为**过期账**（`foam-mask.js` 的 `buildFoamMask`/`clampWavePaths` r56 就在，
> 本页只是没接），真缺口是**形制**：片内岸线白带是**分段**的（有浪的岸段实心白、段间水体直接贴岩脚，白块沿岸滑移且宽度来回胀缩），
> 而本仓静态裙带沿全岸 100% 常亮、把浪带的分段盖住。本轮给裙带烘 `aArc` + `skirtCoverage`（整数谐波 3u/7u、`amp` 呼吸、相位漂移，
> `uSkirtBreak` 可混回常亮），并修 `FrontSide` 背面剔除（同机位单面 2170px vs 双面 35481px —— 裙带原来只画出零星几段）。
> 新测 `tests/shore-skirt-breakup-browser.cjs`：接缝 2.33e-15、亮段 9/12 段、缝隙 42.9%↔27.8%（呼吸）、缝隙沿岸移 28.4%/37.5%、
> GPU 分桶亮度 **32.6 vs 98.8**、关档 128.6/115.8（≈常亮）、差分 21675/28144px、噪声 0。证据 `artifacts/coverage/1991099314714902634-review-r180.md`。
> 该条自成一组，**无剩余**。

> 表外续项（反射组 · 2 条）→ **✔ 已收口（第 182 轮 · 2/2 片全 done）**：`1758250248483278925`（516 帧·"New water reflection I'm quite happy with"）
> + `1215644531221311488`（270 帧·彩色中间色倒影 + 更宽岸裙）。r181 核实为**真缺口**（少见的真账）：镜像双网格躺在岛体正下方被自身深度挡死，主场景倒影层 0px；
> r182 用 RTT 平面反射收口（`src/water/planar-reflection.js`：镜像相机 + 斜近平面 + world→uv，RT alpha=0；水面片元取样后朝水色拉 45% = 1215 的 flat coloured mid point），
> 并加 `shore.js#buildShore(skirtWidth)` + `view.setSkirtWidth()`。验收 `tests/reflection-projection-browser.cjs` PASS（mixed/quad 倒影层 5902/11281px、镜像命中 69.9%/92.1%、
> 差分像素 98.8%/98.5% 落在真水面、水线泄漏 0、噪声 0、裙宽 1→1.6 精确 1.6×）。证据见 `三·182`。
>
> **r181 记的真缺口（历史留档）**：旧"镜像双网格"（`view.js` 的 `Mesh(worldMesh.geometry)` + `scale.y=-1` + `reflection.js` 片元 `vDepth<0 discard`）
> 整体躺在岛体**正下方**、水平范围与岛完全重合，从水面之上的相机看几乎整块被岛体深度挡住，画不到岛外的水面上
> → 固定机位实测主场景倒影层 **0 px**（隐藏岛体才 1664px / 256²）。r182 已用 RTT 平面反射替换，主场景不再画这块网格（常隐，只留 `reflection.html` 实验室）。
> 另：r181 记的 `tests/reflection-browser.cjs` 红是**真 bug** —— `reflection.js` 只在传 cloud uniform 时才注入 `cloudShadowTone`，没传就整支 shader 编译失败；r182 已修（按有无 cloud 分两版），该测现 PASS。

> 表外收口（船上血迹/尸体/箭贴附 + 岸上小花 · 单条自成一组）：`946660607008403456`（440 帧·"…making blood, corpses and arrows stick to boats and adding pretty little flowers"）
> **✔ 已收口（第 185 轮）→ done** —— r183 判的三条缺口里，**「桨叶阵列」是误读**（0430 的 8× 裁切：白物长短倾角都不规则、散布甲板中部；
> **停泊的空船无船员也有 2 支**；同帧空中还有飞行箭线；原文只点名 blood/corpses/arrows/flowers）→ 该条撤销；
> 真缺口是**花的形制/接线**（花与「沿岸白泡沫带」共用默认关的 `shoreFoam`，而该片水面干净 → 页面上无法表达「只有花」）与**船上尸体的颜色**（队伍色→灰，暗红血池上读不出来）。
> 本轮改码：`battle-c01.js` 新增 `shoreFlowers`（默认开）+ `#buildFlowers()` 独立着色/几何 + `flowerProbe()`；`battle.js` 新增 `COL.boatCorpse`。
> 验收 `tests/battle-c01-shore-flowers-browser.cjs` 18 项：20 簇/110 朵/每簇 4–7/离地 0、花层开关差分 494px **100% 落在花点 ±10px 内**、噪声 0、回位 0；
> 尸体船横摇 Δ0.0322 后位姿误差 <1e-6、射空箭 parent=boat.mesh 漂移 0、血池 24 段 opacity 0→0.384。
> 如实：原片是整片米白花毯、本仓 20 个散簇；近景白尸体被血斑盖住 → 记美术差。证据 `artifacts/coverage/946660607008403456-review-r185.md`。该条**无剩余机制缺口**。

> 表外收口（体素屋顶小件 + 室内光进深渐变 · 单条自成一组）：`797844857821732864`（117 帧 / 9.36fps / 12.5s·无原文）
> **✔ 已收口（第 186 轮）→ done** —— r183 收口「正交环绕 + 逐格窗槽 + 内腔玫瑰墙」后，note 只剩两句，本轮核实**都是真缺口**：
> ① 屋顶小件一件都没有（天线/圆盘/栏杆/露台小树）；② 内墙是单色，没有原片那种「洞口浅、往里压暗」的进深渐变。
> 片内依据：0116 的 4× 塔顶裁切 = 屋脊 6–8 根细竖杆（最长 ~1.3 格、有的成对）+ 左塔上部外墙一个正圆盘 + 每段沿口密排小竖齿 +
> 中层露台一棵「三球叠起来」的小树（脚下方形花池）；4× 拱洞裁切 = 内墙粉玫瑰、洞口偏浅往里压成暗玫瑰。
> 改码：`voxel-ghost.js` 新增 `roofProps()`（四类小件全部落在屋顶格/朝外立面，定种子可复现）、`propStats()`（件数 + `floating`）、
> `airDepths()`（从包围盒边界空气泛洪，depth = 到外部空气步数）、`interiorTone(depth,{ref:9})`（`#f2e4e9 → #b891a3`，`1−exp(−depth/9)`）；
> `interiorFaces()` 的值由 `true` 改成**进深数字**（`has/size` 语义不变）；页面加 `#props` / `#grad` 两开关与 `?props=0` / `?grad=0`，
> 小件与格子共用 painter 序（depth +0.35），HUD 出件数与进深区间，只读 `props / propList(kind) / gradient / interiorProbe()`。
> 验收 `tests/voxel-ghost-roof-props.mjs` 46 checks + `tests/voxel-ghost-roof-props-browser.cjs` PASS：小件 **336**（天线 12 / 栏杆 320 / 圆盘 2 / 树 2）、
> 屋顶格 305、`floating 0`；开/关差分 **30903 px**（包围盒正是屋顶带）、关→开→关截图逐字节幂等、重载噪声 0；
> 室内渐变粉色像素亮度跨度 **10.4 → 21.4**、最暗 **156.6 → 134.1**；浅/中/深 depth **4/11/16** → 亮度 **206 / 180.3 / 171.3**。
> 回归 `voxel-ghost-orbit.mjs` 58 / `voxel-ghost.mjs` 25734 / `voxel-ghost-orbit-browser.cjs` 全 PASS。
> 如实：小件为体素替身、齿密度低于原片；演示塔可见内墙多在同一进深档 → 记美术差/机位差。证据 `artifacts/coverage/797844857821732864-review-r186.md`。该条**无剩余机制缺口**。

> 表外收口（白垩崖两队混战 · 单条自成一组）：`1007587828992266240`（300 帧 / 31.348fps / 9.57s·无原文 2018-06-15 Bad North 宣传动图）
> **✔ 已收口（第 188 轮）→ done** —— 旧 note 的 `【卡点·A 机制未做】` 是过期标签（本片 ID 署在 `house-char.js` / `battle-c03.js` 文件头，r56 已落 houseFx）；
> 真缺口是**焦痕默认关**：`charHouseVerts` 只压屋体顶点、不铺地，焦痕贴片在 C02（`scorch`）与 C03（`houseFx`）各有一份、两处默认都关 → 主战场「黑屋有了、屋周焦痕没有」。
> 本轮照 C01 `houseChar` 先例加 `C02_DEFAULT_ON = ['scorch']`（`?c02=-scorch` 关档）。新测 `tests/battle-chalk-scorch-browser.cjs` 20 项：
> 失守后 `housesCharred 1 / charredVerts 206 / fireSources 2 / smokeSources 1 / scorched 1 / decals 4 / embers 45`（旧默认 0/0/0）；
> 两队混战 12s → hp `5/6/0`、场亡、新增血渍 **76**；两队旗齐（浅蓝/橙/薄荷 `[128,189,211]/[221,157,100]/[152,213,193]`）；
> `?c02=-scorch` 同岛同夹具全 0 而屋体仍焦黑 → 开/关差分 **52473 px**、包围盒覆盖屋格投影点、同状态噪声 **0**。
> 回归 `c02-bn-fx-b.mjs` / `c03-battle.mjs` PASS。如实：紫旗配色不在色板（美术差）、焦痕是屋基+门口两片斑而非沿崖缘一条带。
> 证据 `artifacts/coverage/1007587828992266240-review-r188.md`。该条**无剩余机制缺口**。

> 表外收口（指挥官能力键 / Plunge · 单条自成一组）：`995034777756536833`（564 帧 / 29.2379fps / 19.29s·无原文）
> **✔ 已收口（第 195 轮）→ done** —— 旧 note 的「能力系统（Plunge 本体/冷却环/非法目标提示）仍空白」= 过期账（第 52 次同型）：
> `src/badnorth/battle-c03.js`（文件头署本片 ID，`C03_FLAGS` 的 `plunge`）r56 就有三键 HUD（`#ensureHud` 的 58px SVG 圆钮 + `.cd` 冷却弧 + `arm()`）、
> `castPlunge()`（`range 3.6` 目标校验 → 无目标 `#toast('No valid targets')` 且不进冷却 → 全队 `c03Leap` 跃起 → 落地白环 `ringGeo` + `applyHit` 范围伤害 → 冷却 10s），
> 页面入口是环境面板「c03 · 北境·玩法与演示 → 指挥官跃击」勾选框（`?plunge=1` 同效），**缺的只是运行验收**。
> 本轮另补三处**真形制差**（片内一眼可数）：① 名牌改挂亮键**上方**并带朝下小三角（原来常驻钮下方）；② 亮键补**黄高亮环** `.hl`（原来只靠冷却弧变白暗示选中）；③ 「No valid targets」改成**点亮那一刻**就出（原来只在地面点击时提示，片里黄圈与黑条同帧）。
> 另加容器 `pointer-events:none`（不再吞页脚点击）、`bottom 18→72px`（本仓页脚有既有白色工具条）。
> 新测 `tests/ability-bar-plunge-browser.cjs` 31 项 PASS：面板勾选即出三钮 / 仅 plunge 可点（另两颗 0.45 灰）/ 钮径 **5.18%** 画幅 / 居中留白 72px；
> 无目标 `hlOpacity 1` + 牌在钮上方且居中 + 黑条 `No valid targets` + `cooldown 0`；有目标 `arm()` 不出条 → **真 `mouse.click` 打地面** `plunges 1 / plungeHits 1（hp 2→1）/ shocks 1 / cooldown 9.283`（10s 档，跃起 0.72s 里已在走）；
> 冷却弧 `12.15 → 54.55 → 96.95`（= `169.6·(1−cd/10)`，差 <0.05）归零可再 arm；关档差分 **6861 px** 全在条带、噪声 **0**、0 error。
> 回归 `c03-battle.mjs` / `battle-c01.mjs` PASS。如实：钮径比片内小 1.8 个点（5.18% vs 7%）、图标为近似、另两钮灰占位、**落地过程片内未拍**（按本仓口径实现）。
> 证据 `artifacts/coverage/995034777756536833-review-r195.md`。该条**无剩余机制缺口**。

> 表外收口（shader 平流场假彩色铺面 · 单条自成一组）：`1664565063552847873`（117 帧 / 16.67fps / 7.02s·
> "I'm trying out using a shader based fluid simulation … needs 32 bit float render targets") **✔ 已收口（第 202 轮）→ done** ——
> 旧 note 的缺口只剩一条、而且是**形制**：`float.html` 是数值读数表，全仓没有一张「把平流场按色带铺到真实 World 几何上」的页面。
> 本轮新建 `src/world/float-bands.js`（克隆 `view.worldMesh.geometry` 12854 三角 + 片元按**世界 xz** 采样 + RGBA **float** `DataTexture`
> + 四抽头手算双线性 + 5 段 plasma 的 GLSL/JS 孪生）+ `float-bands.html`（量化档 / 冻结 / `isolate` / `probeGrid` 探针）。
> 新测 `tests/float-bands-browser.cjs` **11/11**：色带占 76% 而天空不着色（= 非全屏 quad）、色相 18 档、相邻 >25° 跳变 **0.36%**（中位 0.39°）、
> 120 步变化 **63.6% / 平均 18.55 级**、GPU 与 CPU 孪生 **76/77 点 Δhue<12°（中位 0.00°）**、8 级量化 A/B 把色相档打到 10 / 离散色 2583→441、同状态噪声 **0**。
> 回归 `float-advect.mjs` PASS。如实：仍**不是流体求解器**（固定涡旋、无散度投影）；跨平台信任不可验；机位比片内近。证据 `artifacts/coverage/1664565063552847873-review-r202.md`。

> 表外收口（火团抛射续作 · 单条自成一组）：`890611046435627008`（666 帧·"Just a birthday gif from yours truly"）
> **✔ 已收口（第 246 轮）→ done** —— 旧 note「原火焰/抛射/奖励动画仍缺」= 过期账（第 27 次同型）：`battle-c03.js#torchStep` r56 就落码，
> 真缺口是 `torches` **默认关**（主战场只有失守后爆一次火球）；奖励飘字走 `KILL_VALUE` 金色同池，不是缺口。
> 改 `C03_DEFAULT_ON = ['houseFx','torches']` + `?torches=0`；新测 `tests/torch-fire-main-browser.cjs` 16 项（quad/mixed 各 2 枚、`maxSlack 0.5439`、
> burn 5.05 vs 4.02、屋周橙色像素 299 vs 0、噪声 0）。证据 `artifacts/coverage/890611046435627008-review-r246.md`。该条自成一组，**无剩余机制缺口**。

> 表外收口（快速转镜拖抹续作 · 单条自成一组）：`1727324352264474664`（303 帧·"Yeah that actually looks pretty good. I did not expect that."）
> **✔ 已收口（第 228 轮）→ done** —— 旧 note 的「剩余残差=原片精确轮廓算法未公开（卡点·C，永久）」= 过期口径（速度场/审计/轮廓加权 r220 已落），
> 真正可测的形制差只有一条：**拖尾长度被常数 32px 钉死**（片内甩镜帧切向拖影 250–300px ≈ 39–47% 画幅，本仓只到 5%）。
> 收口：`WHIP_SMEAR_GLSL` 的 `maxPx` 改 `cap` 形参 + 新增 `whipCapPx`（下界 32 / k=1.6 / 夹 0.35×短边）+ `view.smearCap` + 页面 `?whiplen=auto|<px>`；
> 新测 `tests/whip-smear-long-browser.cjs`：上限 32/60.38/280 单调、GPU 拖尾 **31→199px**、**GPU==CPU maxDiff 0**、实景 maxPx 280 vs 32、停转 0、开关 alpha 0；
> r220 回归逐位不变。残差=切片质感比片内软一档（单历史纹理 4-tap vs 几何级子帧）。证据 `artifacts/coverage/1727324352264474664-review-r228.md`。该条自成一组，**无剩余机制缺口**。

> 表外收口（色容体作者面板 · 单条自成一组）：`1710031224838771027`（515 帧·"author color volumes … define the whole color possibility space for each feature"）
> **✔ 已收口（第 247 轮）→ done** —— 片内**全为 Unity Inspector**（无 3D 场景）：五特征各一条 H/S/L 三段范围 + **逐轴格数**（Grass `H5/S3/L3`、Cliff `H4/S3/L3`）+ 12 格色带。
> 旧 note 的「Unity 编辑面板交互本仓不可运行」= 半条过期账（8 角点取色器面板 r55 就在）：真缺的是**逐轴不同格数**（`sampleColorVolume` 只收单数字 steps）+
> 该形制**没有页面入口** + 从未运行验收。收口：`steps` 支持 `[h,s,l]`（单数字逐位不变）+ 新增 `colorVolumeTerrainHSL`（同分类器/逐特征格数/逐像素掩膜）+
> 新页 `color-volume-lab.html`（5 行 × 9 控件 + 每行 12 格色带 + 300² 预览，Cliff 默认 H4 对齐片内）；
> 新测 `tests/color-volume-hsl-panel.mjs` / `tests/color-volume-author-browser.cjs`：掩膜 66558/10272/7056/6114=90000、改 Grass 变 66558px 全在 Grass 掩膜、
> 改 Cliff 变 7624px 全在 Cliff 掩膜、格数改连续唯一色 70→29395 零泄漏、改 Roof 画布差 0（色带变）、复位差 0、重载 SHA 一致、0 error。
> 证据 `artifacts/coverage/1710031224838771027-review-r247.md`。该条自成一组，**无剩余机制缺口**（形制差异：色带固定 12 格、无 3D 场景、3D 侧仍走 8 角点 + 3 桶 HSL 另有 GPU 验收）。

> 表外收口（球面多格联合最差边 · 单条自成一组）：`1769641473895432220`（479 帧·"all module-containing cells try to achieve their desired shape and size"）
> **✔ 已收口（第 251 轮）→ done** —— r250 新记的两条残差本轮查清并闭环：
> ① 「joint 最差边 0.568 反比 spring 0.297 差」的真因**不是**拟合算法也不是 `edgeTol`，而是页面协商时**跨单元共享角点无条件取平均**（单元内同一 prev 链最差边只有 **0.0393**、`capPenalty=0`）→ 改 `modulePriority` 加权协商（默认 w=3），
> 六层最差边 0.2361 下限压到 spring 之下且全在 0.35 线内（页面 `groupReport.worst` **0.57458 → 0.2361**）；
> ② 「edgeTol 压不住」不是缺陷而是语义错：现在**拒收不得把结果变差**（split 更差时保留联合解并记 `edgeTolMissed`），可达上限由 `boundWorst/freeWorst` 给出。
> 另新增 `worstEdgeDescent`（minimax，单元内首迭代即 stalled = 已是极小极大解）。新测 `tests/planet-joint-minimax-browser.cjs` PASS + 5 条回归全绿。
> 如实：邻居让步代价真实（全局最差 0.65 → 0.95），根因是共享顶点表 —— 与 `1459169210752507904` 的独立过渡顶点表是同一个病，已写进下一轮建议。
> 证据 `artifacts/coverage/1769641473895432220-review-r251.md`。该条自成一组，**无剩余机制缺口**。

> 表外收口（风场口径 · 单条自成一组）：`926903893866541057`（516 帧·"Here is what my wind vectors look like. They can be used by all kinds of systems, including shaders"）
> **✔ 已收口（第 261 轮）→ done** —— r260 的方向决策本轮定了：**按原作对齐**。
> 片内只有一条机制（统一向量场驱动粒子、场不做局部扰动、雪迹穿建筑不剔除；红折线是据点 gizmo），
> 而本仓只有「按层避障 + 绕流」一档，画面与片内不同 → 补 **原作口径档** `uniformWind`（`src/life/atmosphere.js`：
> 每层每格点 `vx/vz = uWind`、`vy = 0`；雪不查 World 占用；雪层 `depthTest = false`）+ `windStats()` 读数 +
> 页面入口 `?snow=1`（新）/ `?winduniform=1`。新测 `tests/wind-uniform-snow-browser.cjs` PASS：
> 方向离散 **87.967° vs 0**、速度比 **1.000**、雪在实心内 **0 vs 72**、实心格内走一步 **12.664 vs 0.017**、
> 雪像素 735/923、开合差分 10558px、两档差分 1611px、冻时间轴噪声 **0**。默认档保留为超集。
> 证据 `artifacts/coverage/926903893866541057-review-r261.md`。该条自成一组，**无剩余机制缺口**。

> 表外收口（水上小镇逐块生长 · 单条自成一组）：`1215642481162887168`（330 帧 / 9.94fps·"Ok I went ahead and put this whole project on water"）
> **✔ 已收口（第 263 轮）→ done** —— 旧 note 的两条「仍缺」逐条核：
> ① **岸线生长动画**是真缺口（全仓 `grep grow` 在 townDemo/scenes/app 零命中，`generateTown` 一次算完）→
> `generateTown(..., opts.record)` 记录真实写入顺序 + 新增 `src/world/town-growth.js`（`interleaveGrowth` 按格重排，
> 某格首次出现时把它后面的填高/上色一起落下 = 片内「整块带屋顶带色出现」）+ `app.js` 的 `?grow=<ms/步>`（默认 120ms ≈ 片内 1–3 帧一块）。
> ② **「倒影强度曲线未做定量对照」= 过期账**（第 36 次同型）：同页四档 `?refl=0/0.18/0.36/0.72`（冻时间轴、噪声 max **0**）
> 实测平均变暗 **3.94 / 6.49 / 11.19**、p95 **6.04 / 11.58 / 24.03**；原片（0060/0150/0320）近岸 0–8px 比远水暗 **17.2 级**、
> 8–20px **7.0 级** → 默认 0.72 与片内**同量级、不倒强**，默认值不改；另补 `?refl=` 中间档入口（原来只有 0.72/0 两档）。
> 新测 `tests/town-growth.mjs`（quad/mixed × seed 7/12345，422/422/437/78 步、码头 **243/245/241/33 格全部共边或共角**长出、
> 凭空出现 0、按格重排后每格写入连续、回放终态与一次性生成**逐体素相同**）+ `tests/town-growth-browser.cjs`
> （空水面起播 36 → 54 → 245 格单调、cursor 61 → 91 → 422、相机位移 **0**、终态 == 同页一次性生成）。
> 回归 `water-town.mjs` / `shore-loops.mjs` / `surface-bounce.mjs` PASS。截图 `town-growth-mid-r263.png` / `town-growth-final-r263.png`、
> 倒影档位 `refl-strength-r263-{0,0.18,0.36,0.72}.png`（均 ViewImage 实看）。证据 `artifacts/coverage/1215642481162887168-review-r263.md`。
> 差额（不计缺口）：生长顺序来自本仓生成器 BFS 前沿、非原片逐帧顺序；房屋造型是程序化替身。该条自成一组，**无剩余机制缺口**。

> 表外收口（尘团形制 · 单条自成一组）：`823848950553780226`（227 帧 / 33.19fps·"O yes, I do have AO on my dust particles O yes, it does work on mobile"）
> **✔ 已收口（第 265 轮）→ done** —— r264 已把「尘粒带 AO」验到页面（occ 1→13 单调 0.770→0.233），留的**唯一**残差是形制：
> 片内 puff 是「按行走距离落颗、随生命期长大、相邻叠住连成一条带」，本仓是「按概率撒点、尺寸 0.05–0.21」。
> 本轮按画幅宽归一重测（410px 原片 vs 1280px 视口可比）：片内 puff 直径 3.7–6.6%（崖脚大团）/ 1.2–2.0%（脚边小团），
> 旧档只有 **0.81%**（p50）/ 1.11%（p90）→ 改 `battle-c04.js`：发射改**按行走距离累积**（每 0.7 世界单位一颗）、
> 尺寸曲线 `.30+.80√age`（世界直径 0.30→1.10）、alpha `.5(1−age)min(1,6age)`、横向抖动 0.16、寿命 1.3–2.1s；旧档留 `?dustdense=0`。
> 新测 `tests/dust-trail-form-browser.cjs` PASS：dense 直径 p10/p50/p90 **33.2/58.4/73.9px = 2.59/4.56/5.77% 画幅宽**、
> 成带 21/21、最近邻/直径 p50 **0.083**；sparse（旧档）p50 **0.81%**、0.21（同页 A/B 证明改的是形制）；像素开/关 **7249px**、噪声 **121px**。
> 回归 `c04-bn-world.mjs` PASS（AO 三点定值未变）、`dust-ao-browser.cjs` PASS（分档仍单调、A/B 3393→65485px）。
> 如实：出生尺寸比片内脚边小团大一档（p10 2.59% vs 1.2–2.0%）；近景截图机位没能对准尘团（页面 render 会拉回自己的轨道相机），
> 形制判据以读数为准。证据 `artifacts/coverage/823848950553780226-review-r265.md`。该条自成一组，**无剩余机制缺口**。

> 表外收口（台地剖面「实际网格」量具 · 单条自成一组）：`815236105079398400`（185 帧 / 10fps·"Irregular is the new hex"）
> **✔ 已收口（第 275 轮）→ done** —— 旧 note 残差「原算法未公开，未含变形坡面/洞内/悬垂面积」本轮**拆成两半核实**：
> 「原算法未公开」是定案·C（本仓只做可观察行为诊断，不恢复原算法）；「未含变形坡面/洞内/悬垂面积」的真实含义是
> **缺「已画网格」那半套量具与页面接线**，不是缺算法 —— `meshSlopeProfile`（r55）早能按真实三角倾角分 flat/soft/steep，
> 但页面 `terraces.html` 只印逻辑列四个数，`<small>` 自己写着「不是实际网格坡度、洞内/悬垂面积」。
> 本轮新增 `src/core/terrace-profile.js#wallFacingProfile`（墙四边形按朝向分 side/under/up，under = 悬垂底面/洞顶、up = 挑檐顶面/洞底，
> 出 total/underShare/overhangFaces）+ 页面「实际网格剖面（terrainCollide 记录）」开关，勾上才打开记录并同屏出读数。
> 读数（真页面）：quad 736 格 / 90 片 / 逻辑顶 151.04 / 网格顶 138.62（flat 全占、soft 0、最大倾角 0.0°）/ 墙 222.24 全侧向 / 悬垂面 **0**；
> mixed 592 / 106 / 144.90 / 131.10 / 232.95 全侧向 / 悬垂面 **0**。**under/up 恒 0 是高度柱地形的构造结果**（片内也没有洞窟/悬垂/斜顶），
> 属「无对象可测」而非缺量具，已写进页面说明；量具本身用解析面校验（斜顶 26.565° 落 soft、side/under/up = 2/1/1、overhangFaces = 1）。
> 新测 `tests/terrace-facing.mjs` + `tests/terrace-mesh-coverage-browser.cjs`（含关掉开关后读数归 null 的可逆性）；回归 `terrace-profile.mjs` /
> `terrace-profile-browser.cjs` PASS（736/90/151.04/256.23、592/106/144.90/262.41、untouched+restored true 未变）。
> 截图 `artifacts/coverage/terrace-mesh-{quad,mixed}-r275.png` 两张 ViewImage 实看。证据 `artifacts/coverage/815236105079398400-review-r275.md`。该条自成一组，**无剩余机制缺口**。

> 表外收口（第 277 轮）：`865200072685912064`（WFC 槽位演示，908 帧）**✔ 已收口 → done** ——
> 该条不在 TOP 18 内，按 A 类（模块早已存在、只缺运行验收）处理：`slots.html` 的 8×8 槽位求解 / 逐帧候选快照 + 红线依赖链 /
> 单槽「同列原地放大」（`expandedBox` 1.25 格宽 × 6 行高）/ 底部 `RESET`·`SOLVE`·细白竖条·暗色空按钮（`#ghost disabled`）逐件核对在页；
> 运行验收读数：未定 52→0、决定 46、快照 48 帧、悬停 col3/row4 放大框 93×360px、播放 12/48、`ghost.disabled=true` 底色 `rgb(74,67,87)`、caret 11px 纯白、0 console error；
> 三测 PASS（`slot-playback` / `slots-expand-browser` / `slots-catalog-browser`）。残差仅「原图块美术（卡点·B 素材）+ 暗按钮语义片内不可证（定案）」，均非机制缺口。
> 证据 `artifacts/coverage/865200072685912064-review-r277.md`，读数 `artifacts/coverage/slots-8652-r277.json`。

> 表外收口（第 279 轮）：`827216768783495168`（三队竖旗 + 前排盾墙，23 帧）**✔ 已收口 → done** ——
> 23 帧全片（sheet-00 一张即全片 + frame-0000/0022 原尺寸）实看：三队各一面**浅蓝旗面 / 金边 / 白徽**竖旗，徽记分别为
> **骷髅 / 剑 / 三叉戟**，前排是金饰圆盾盾墙 + 头盔列，首末帧只有旗面偏航与风摆的微差、无 HUD。
> 核实（先 grep 再信 note）：`src/core/banner.js#SQUAD_EMBLEMS=['skull','sword','trident']`（与片内三件逐项同名）、
> `squad-standard.js`（`ARMY_HUE=205`、GOLD、`bakeStandardImage` 金边+燕尾缺口+白徽、`bakeShieldImage` 金外圈+内金线+徽记、
> `buildStandardMesh`、`orientStandard` 偏航夹 ±40° + 风摆、`ShieldFaces`）、`battle-g3.js:180/187` 每队一旗并逐帧摆向 →
> **机制四件全在**。验收：`squad-standards-browser.cjs` PASS（quad/mixed 各 standards 3 / shieldFaces 24 / restored true）、
> `squad-emblem-atlas.mjs` PASS（三格图集墨量 0.085/0.025/0.049、四角色派生、偏航夹 ±40°）。
> 残差仅「旗面织物 / 盾上手绘雕饰的原图集」（素材上限，程序化近似结构等价），按 r277 口径单列、不计机制缺口。
> 证据 `artifacts/coverage/827216768783495168-review-r279.md`。

> 表外收口（树 impostor 俯仰自适应 · 单条自成一组）：`1849427564034498642`（334 帧·"Made some octagonal impostors for these trees …"）
> **✔ 已收口（第 283 轮）→ done** —— r282 只做掉「手点俯视档才切多俯仰」，留下的残差是**默认档不覆盖俯视角度**：
> 片内是一条连续航拍（f0000 近垂直俯视 pitch≈1.4 → 一路压低到贴海面），默认单仰角柱面卡在俯视端把树冠压成细线。
> 本轮把切档接到俯仰上：`view-post-extras.js` 新增 `pitchTick()`（`PITCH_IN=1.05` / `PITCH_OUT=0.95` 迟滞，
> 切换放进 `setTimeout(0)` 在渲染帧外执行 —— `buildPitch()` 要烘 8×3 帧图集，不能在外层 `renderer.render` 里重入）
> + `api.autoPitch`（默认开）+ `stats.impostorAuto`；`stats.impostorpitch` 补 `on` 与 `visible:{pitch,single}`
> （旧口径只回答「图集建过没有」，切回单仰角后仍返回对象，读不出当前用哪一档）；`impostors.html` 加自适应勾选 + 俯仰滑块 + 实时读数。
> 新测 `tests/impostor-pitch-auto-browser.cjs`：0.62 单仰角 / 1.4 自动 3×8 / 1.0 保持（迟滞）/ 0.9 退回 / 关自适应后 1.4 仍单仰角 / 重开自动切回，
> 同机位暗冠绿 **4909 → 16722（3.41×）**、0 error；回归 `impostor-topdown-browser`（7239→16690，2.31×）/ `impostor-pitch` / `impostor-bend` / `impostor-view` 全绿。
> 残差：八方位数目与卡片几何（卡点 C）、树冠素材程序近似（卡点 B）、首次切到俯视的一次 rebake 卡顿（取舍）→ 单列不拦 done。
> 证据 `artifacts/coverage/1849427564034498642-review-r283.md`，读数 `artifacts/coverage/impostor-pitch-auto-r283.json`。

> 表外收口（岩石岛 · 单条自成一组）：`1471817524148940807`（556 帧·"Some rocky islands … Square, yet hex."）
> **✔ 已收口（第 281 轮）→ done** —— 旧 note 的「原作噪声参数 + 白点标记口径（卡点B）」是**两处判读误读遮蔽的真账**（第 105 条同型）：
> 片内 f0553 的「彩色噪点热图」实为**切角调试图**（平灰岛 + 方格线 + 格角上的青/黄「V」两支切边，即 `cornerCutPlan` 的那一对对角）；
> f0345 的「顶上十余个白点」实为**白色小立方块**；全片也没有「逐块着色」（4 轮配色同一套：灰绿顶 / 粉蓝墙）。
> 真缺口是**页面只出终态、且用的是通用 `generateTerrain`** —— 本片自己的 `rockIslandGenerate` 零页面消费，
> 「空 → 白线框 → 平灰 → 切角标记 → 成品（+墙面竖缝 + 台地白块）→ 环绕换岛」这套 4 轮循环一条都没接。
> 本轮补 `rockIslandStage()`（solid 与 `rockIslandMesh` 逐字节相同）+ `ROCK_ISLAND_STAGES` + 统一线性调色板，
> 页面改成 5 阶段自动循环（节拍按 7.5fps 折算）并暴露 `window.rockIsland`；新测 `tests/rock-island-stages.mjs`
> （quad 8091 三角 / 切角 1556 / 竖缝 4606 / 标记 511×2 / 白块 18）与 `tests/rock-island-stages-browser.cjs`
> （阶段 0 非海面 **0 px**、阶段 1 亮线 37387 且平灰 0、阶段 3 青 1453 + 黄 1709 px、阶段 4 顶 20923 / 墙 24415 / 白块 4154、
> 4 轮 seed 4→7 三角 8091/9561/9593/7863 且每轮回 stage 0、0 console error）；
> 回归 `rock-island-c08.mjs`（顶面积比 0.837）/ `rock-island-gen.mjs`（3072 点裁判逐位）全 PASS。
> 残差：原作噪声参数（卡点 C）+ 白块与青黄两色原语义不可考 → 只复现形制与落点，不拦 done。证据 `artifacts/coverage/1471817524148940807-review-r281.md`。

> 表外收口（球面附属层 · 接 r285 的同一组，单条自成一组）：`1768627849529893109`（229 帧·"For reasons I will not be explaining at this point I've gone and put this on a sphere"）
> **✔ 已收口（第 286 轮）→ done** —— r285 自己记下的残差「植被/装饰/鸟/船/灯塔这些按平面 xz 摆位的附属层没有贴球（悬空）」本轮收口：
> 先核后动（note 说的是真的，不是过期账：`Vegetation`/`Decor`/`Lighthouses`/`Birds`/`Boats` 全部 `setMatrixAt` 或 `group.add` 写平面世界坐标，`sphereProp*` 全仓零符号）。
> 全片复核（sheet-00/01/02 三张 + frame-0060/0210 原尺寸 4×）：**片内是一颗只有地形+水的球**，无树/屋/船/鸟/旗杆/灯塔，也没有任何物体脱球 —— 故本片缺口纯是本仓自建的附属层要跟着弯。
> 改码：新 `src/sphere/sphere-props.js`（`bendInstanceMatrices` 平移 mapPoint + 3×3 换基、缩放不动；`wrapAnchored` 灯塔这类锚点刚体子树；
> 幂等靠**平面快照**而不是反复弯 live；`wrapProps/restoreProps` 按 instanceMatrix/geometry 去重）+ `view.js#applySphereProps`
> （静态层重摆 / 逐帧改矩阵的 birds·boats·butterflies·smoke·effects·navLayer 贴球时隐藏并记名）+ 几何重建后 `resnapshot` + `?props=0` 对照档 + 页面勾选与读数。
> 读数（真页面 R=8）：**7108 实例**径向残差 **3.55e-15**、tufts 3712 maxΔ **4.24e-7**/姿态 **5.96e-8**、shrubs 556、crowns 36；
> 贴球 vs 不贴球 **17427 px**、同状态噪声 **0**、开↔关回位 **0 px / 矩阵 0**；关贴球后矩阵与平面快照逐位相同、6 个动态层复现。
> 新测 `tests/sphere-props.mjs` 5/5 + `tests/sphere-props-browser.cjs` PASS；回归 `sphere-sea-wrap-browser.cjs` PASS（seaOff 48697px、noise 0）。
> 残差单列不计：灯塔锚点路径本页 **anchored=0**（裸地形无「细高+临海」塔位，只用纯逻辑验）、云贴球后仍浮在陆上（云该有的样子）、
> 平面→球面本身是**保距反射**（e1×e2=−up）故实例矩阵不可当四元数读（本轮测试第一版即因此读出 0.83 rad 假差）。
> 证据 `artifacts/coverage/1768627849529893109-review-r286.md`，读数 `artifacts/coverage/sphere-props-browser.json`。该条自成一组，**无剩余机制缺口**。

> 表外收口（沉积层理 · 单条自成一组）：`1699038611125985317`（620 帧·"Looking att sedimentation lines again. Helps make large cliffs more interesting."）
> **✔ 已收口（第 287 轮）→ done** —— 旧 note 的「残差=原作真实噪声场/调色板（卡点·B 美术）」属实，但漏了另一半：片内 620 帧里 **约 156 帧（25%）是调试视图**（单通道红/黑 f0205–0209、f0470–0475；族群假彩色红/黄俯视 f0211–0269、f0476–0500；无光贴图 f0305–0359），
> 而 `sediment.html` 只有成品一档 → 这是「只缺页面入口」的 A 型缺口，不是美术。
> 本轮补 `uStrataDebug`（1 = 崖壁红·按层理相位明暗／其余近黑；2 = 崖壁红／地面黄／其余暗，复用同一条 `aField.z∈(-1.5,-.5)` 掩码）+ `view.js#setStrataDebug` + 页面 `#view` 四档与 `#cam=top`（pitch 1.45）。
> 新测 `tests/sediment-views-browser.cjs`：channel red **3701**/black **13623**、family red **7329**/yellow **9669**、档间差分 26662~26665、俯视↔斜视 **72681**、噪声 **0**、回 lit 逐位 **0**、`world.version` 672 不变、0 error；
> 回归 `sediment.mjs` 5/5 + `sediment-browser.cjs` PASS + `sediment-pages.cjs` PASS。
> 残差单列不计：原作真实位移场/调色板（卡点 B/C）、调试视图两色**原语义不可反推**（本仓按族群自定，形制对齐）、海拔色偏未迁。证据 `artifacts/coverage/1699038611125985317-review-r287.md`。**该条无剩余机制缺口。**

> 表外收口（证据形制 backlog 第一批 4 条 · `next[3]`）：`798580832906739712` / `787319655648100352` / `1241046107125399552` / `1579483114178768898`
> **✔ 已收口（第 291 轮 · 4/10 条）** —— r290 审计立的是「证据形制」缺口而非机制缺口：这 4 条的 `reviewEvidence` 里**没有一句帧级叙述**（`逐帧|帧序|全帧|帧号|frame-\d{3}` 全不命中），写的是代码与测试清单，
> 账不假但**证据本身证不了「看过画面」**。本轮每条的 `artifact` 各新增一份 `-review-r291.md`（自包含：帧数/fps/时长、联系表页码、原文、逐帧观察、判定、落点差距、验证），
> 并把「逐帧」写成**可复算的量具曲线**而不是形容词：7985 用 64×64 灰度均值（41↔17 四个暗谷 f8/f25/f42/f52 = 受光面转出）；7873 用奶白模块占比（0.0%→2.6% 平台→f0041 一跳→13.2%）；1241 用植被占比（29→41→26 三段）；1579 用亮黄占比（10.9→6.8→16.1 峰值 = 抬到近正俯视）。
> 四条的机制部分**逐件对页重核**后与旧 note 一致，无一例「note 说做过了其实没做」，也无一例「note 说缺其实早做了」——所以 status 全部维持 done，只补证据不补码。
> 运行侧按 runbook 重跑：`space-visibility-browser` PASS（quad 0.0974/0.6112·392 样本；mixed 0.1186/0.5838·477）、`assembly-sequence.mjs` 10/10（含 build.assembly runPlan 内院/廊桥两条）+ `assembly.html` 加载 0 error、
> `leaf-atlas-shared-browser` PASS（128²/角 alpha 255/skinned 28752/60 槽/mismatch 0）、`house-project.mjs` 2 PASS + `house-project-browser` mixed/quad 五项全 true。截图 `space-visibility-quad.png`、`787319655648100352-assembly-r291.png` 均 ViewImage 实看。
> 残差全部按「卡点·B/C 单列、不计机制缺口」处理（步长法漏薄墙 / 原版模块美术 / 手绘植物素材 / prefab socket 类型 / 多格体素游戏侧未接）。**这 4 条已无证据形制缺口**，余 6 条见 `三·291`。

> 表外收口（证据形制 backlog 第三批 · `next[3]` 余量 2 条 + `next[4]` 判定节 2 条）：`1430224300003545091` / `1061221291137605633` / `978211952504852480` / `911913981731885056`
> **✔ 已收口（第 293 轮 · 4 条）** —— 与前两批同型：账不假，缺的是**证据形制**（无帧级叙述，或有叙述但无判定节）。
> 本轮两条各新立自包含 `-review-r293.md`（1430224 三张联系表 / 1061221 四张）：
> 1430224 用 `sat%`（彩色占比）做判据 —— 80.4（彩色小镇）→ **28.5 + 奶白 55.3**（f0079–0117 导出面板升起，原尺寸读出 `Screenshot / 2048×2048 / Set screenshot folder / Export .OBJ` 四件，指针压在 Export .OBJ）→ 0.2（f0155 切 3D 视口，只剩方格地）→ 0.1 但奶白 8.4–11.0（灰白三角化壳体）；
> **f0275/f0277 两帧闪三角线框**（蓝像素 44.0→56.22→44.0，f0276 实体对照 2× 裁切证实是叠加层而非过曝），2.8× 裁切可数出「四边面被一条对角线切两片 + 屋顶转角扇形三角」。
> 1061221 改用**纹样矩形宽高比**（先去掉底部 Inspector 条再取亮纹包围盒）—— 1.07（方）→ **2.44**（f0156–0168 横条）→ 穿回 1.00（f0224）→ **0.43**（f0260 起竖条）→ 0.85→1.03（f0347 闭环）；Inspector 只有一条 `Orientation`，4× 裁切读出 **0 / 7** 两档，f0240 见四角蓝色选择柄 + 右下旋转柄（= 拖矩形改尺寸，不是固定面板）。
> 另外 `next[4]` 的 2 条共用 `snapshot-review.md`，该文件有逐帧表但**没有任何判定词** → 补一节 `## 判定`（两条各写「有机制 / 边界 / 差距」，并标机制落点 `island-snapshot.js` 的 `fwidth`·0.75 与解预乘）。四条 status **全部维持 done**，只补证据不补码。
> 运行按 runbook 重跑：`obj-scene-export.mjs` PASS + `obj-scene-browser.cjs` PASS（mixed 11,762,810 B / town 10916 面 / water 2 / flowers 24 / shrubs 13200；quad 11,544,408 B / 12185 / 2 / 30 / 12000）、`mirror-rock.mjs` PASS + `mirror-overhang-browser.cjs` PASS（8 方向哈希互异、seam 全 0、oneTexture true）、`snapshot-metrics.mjs` PASS + `snapshot-browser.cjs` PASS（64²、occupied 1451/1493、version 354→354 与 406→406、stateRestored/failureRestored true）。
> `coverage-audit.mjs` 复跑：`evidenceNoFrameSection 6 → 2`、`evidenceNoVerdict 2 → 0`。**这 4 条已无证据形制缺口**，余 2 条见 `三·293`。

> 表外收口（门禁漂移 · 第 301 轮，**不是 clip 级收口**）：`tests/bary-prep.mjs` + `tests/sphere-wrap.mjs` **修红转绿**，
> `tests/grid-patch-axis-honest.mjs` 判为测试腐化（留 next），`tests/module-parts-color.mjs` 查出真漂移（→ `1279107097108635649` 降级 partial）。
> 背景：TOP 18 路径列 18/18 ✔、队列 0 条、唯一 partial 待拍板，本轮改查「247 条 done 是否还站在绿测试上」——430 支 `tests/*.mjs` 全量跑，
> 4 红全部归因。修法：① bary-prep 改双档（legacy 基线锁 `areaPull:0` = 5.02e-15，默认档新冻基线 drift 0，阈值未放松）；
> ② sphere-wrap 的整行字面断言改锚点正则（r285/r286 合法扩参把它打红、判据停摆）。全文与读数 `artifacts/coverage/gate-drift-audit-r301.md`。

> 表外收口（彩旗绳档距组 · 第 413 轮）：`1212732478458343424`（308f 节庆旗绳）/ `1259838941299183619`（316f "Italian Wires"）**✔ 已收口 → 两条仍 done（残差清空）**
> —— r412 留的三条「仍差」逐条落地：② 档距 **整一层 → 0.69 层**（`planWire` 新增 `tierGap`，decor 传 0.69 = 0.345 wu；浏览器从真实锚点反算 Δy 锁住，r412 的整一层粗 31%）；
> ③ 档位 **3 → 4 档**、`want` 2–4；④ **`?wiresPerPair=1`** 切出 1259 的一跨一条（quad 8 条 / 5 对（3 对成对）→ 5 条 / 5 对每对 1、顶点 876 → 558）。
> ①（下绳偶有第三色）保持「两色交替」的简化取舍，不计机制缺口。**如实记**：town 实景只出到 2 条 —— 低档被沿线二层实心墙挡净空，属场景跨径供给差。
> 证据 `artifacts/coverage/1212732478458343424-review-r413.md` / `…1259838941299183619-review-r413.md`。详见 `三·413`。

## 三·415、第 415 轮（TOP 18 路径列 **18/18 ✔**（本轮无行可改）、表内 `| **A** |` **0 行**、队列 `--take 4` **0 条**、唯一 partial `1459169210752507904` 仍定案 C 待拍板 → 按规则取 **B 类 1 组** = `next[14]`「r414 新记的旁支残差 3 条」）→ **✔ 已收口（3/3 条落地）；账不动 285/285，done 247 / ref 15 / na 22 / partial 1；`src/` 改 2 文件、页面改 2 个、`tests/` 新增 4 支**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `lock start 2026-12-01T09:11+08:00`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；`next` 里未收口的只剩**拍板项**（`next[3]` 四项标定 / `next[11]`②③ / `next[12]` 帧差三选一）⇒ 取 r414 自己写下的「全部可直接做、不需拍板」那三条（`next[14]`）。
- **核实（先看片再动手）**：原尺寸复看 `911913981731885056` 的 f0006 / f0008 —— f0006 是**粗黑描边（4–6 px）**、没有黑菱形底板（r404 记的底板属 f0001–f0003）；f0008 黑边变**细** + 亮外缘 + **轮廓外 10–15 px 的模糊光圈**。复看 `1078792665980915714` 的 f0569 / f0575 / f0592 —— **f0569 上图仍是白色候选网格**（r414 的「一帧转绿」是误读），f0575 右半已绿、**左端一整段仍白**，f0592 几乎全绿但左端仍留几段淡白。
- **① 粗描边档（`edgeWidth`）**：双线性放大的 alpha 每纹素正好走 1.0 ⇒ `|raw-0.5|` 就是离边的**纹素**距离，用它取同心带即得整数纹素宽的黑线；三带按 `(0.5-edgeWidth)` 剩余空间等比缩放（alpha 只跨 1 纹素，不缩放必有一条被挤空）。默认 0 ⇒ r414 旧档逐位不变。
- **② 外发光（新 `blurAlphaField` + `snapshotGlowMaterial`）**：64² 的 alpha 是硬 0/1，单遍 fragment 拿不到「贴片外」邻域 ⇒ 先在 CPU 做**可分离 box-blur**（clamp 边界、1–4 遍、保能量），再把模糊场贴成**大 1.7 倍**的加色层，本体压在上面。真机读数：轮廓外 **1030 px（25.1%）**、能量 200.5；**负对照** 不模糊 **366 px（<2%）**。
- **③ 绿毯残留（新 `carpetResidue`）**：取「两端都不在 used 子图」的候选边里、靠左端窗口内的几段，`alpha=1-frame/frames`、窗口随帧收窄；`drawCarpet` 让绿毯**跳过**残留段（片内是「左端白 + 右侧已绿」，不是两色叠画）。帧序条数 `10,7,5,5,5,4,3,0,0`、白像素 `514→129→0`、绿 `6486→6461→6447`（残留转绿而非整图淡出）。
- **测试**：新增 `tests/snapshot-glow-r415.mjs`、`tests/snapshot-glow-r415-browser.cjs`、`tests/campaign-carpet-fade-r415.mjs`、`tests/campaign-carpet-fade-r415-browser.cjs`；回归 `snapshot-layers-r414`（node+browser）、`snapshot-browser`、`campaign-dual-r414`、`campaign-browser` **全 PASS**；截图 4 张 ViewImage 实看。
- **如实记**：假彩色**通道语义**仍不可反推、航路连 5 岛属战役层、黄色支路配色、邻接规则为本地近似 —— 四条都是 C，不排期；残留是「窗口 + 淡出」的形制复刻，原作逐边点亮还是整段淡出**看不出**。
- **口径 276（新增）**：凡「贴片外的东西」都不能用同一张贴图的单遍 shader 做 —— alpha 在轮廓外恒为 0，量出来的永远是 0；必须**先 blur 存成另一张场**再叠，且判据要落在「原始 alpha<.01 而模糊场>.02」这个交集上，否则「外晕」只是贴边带的别名。

>
> 表外收口（显示层旁支 · 第 415 轮）：`911913981731885056`（11f 快照）/ `1078792665980915714`（593f 战役图）**✔ 已收口 → 两条仍 done（r414 自记的「没做到」全部落地）**
> —— ① f0006 **粗黑描边**：新 `snapshotMaterial({edgeWidth})`，靠「双线性 alpha 每纹素走 1.0 ⇒ `|raw-.5|` 即纹素距离」取同心带，半宽按**源纹素**给；真机 `thin 1292 → thick 3732 px`、行宽 `2 → 7 px`；
> ② f0008 **贴片外模糊光圈**：新 `blurAlphaField`（可分离 box-blur，保能量、纯函数）+ `snapshotGlowMaterial`（加色、1.7 倍大层）⇒ 真机轮廓外 **1030 px / 占比 25.1%**，不模糊时 366 px（<2%）；
> ③ 绿毯**左端白线残留 + 逐帧淡出**：新 `carpetResidue`（纯数据）+ `drawCarpet` 让绿毯**跳过**残留段，`?carpetFrame=0..8`；真机白 `514→129→0`、绿 `6486→6461→6447`。
> **口径修正**：r414 记「f0569 一帧之内上图从灰转绿」为误读 —— f0569 上图仍是**白色**候选网格，转绿是 f0575→f0592 **从右往左渐进**。证据 `artifacts/coverage/911913981731885056-review-r415.md` / `…1078792665980915714-review-r415.md`。详见 `三·415`。

## 三·416、第 416 轮（TOP 18 路径列 **18/18 ✔**（无行可改）、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `1459169210752507904` 定案 C 待拍板 → 按规则取 **B 类 1 组** = `latest.remaining`④「表外显示层旁支」三项）→ **✔ 已收口（3/3 项落地，4 条 done 的账做实）；账不动 285/285，done 247 / ref 15 / na 22 / partial 1；`src/` 改 5 文件、`campaign.html` / `snapshot.html` / `banners.html` 各加一个入口、`tests/` 新增 7 支（本轮补 2 支：绿毯逐边）**

- **开局**：`lock status` **IDLE**（0，心跳 270 分钟前 ⇒ 判死锁可接管）→ `:8769/index.html` **200**（serve.py etime 05:55，未重启）→ `sleep 0` → `lock start 2026-12-01T14:40`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径 18/18 ✔、表内 A 行 0 ⇒ A 吃完，B 取 1 组。
- **本轮特殊**：上一编号（416）在 09:35–10:19 已把「旗面角标记 / 旗面高度 / 快照菱形底板」三项改码 + 写证据，但在跑完测试、记账之前被中断（`CHANGELOG` 停在 09:26 r415、`progress.latest` 仍是 r415、锁心跳停在 10:10）。本轮**同编号续跑**：逐支复跑门禁、重看截图与关键原尺寸帧，再记账；并把第 3 项（绿毯逐条整边点亮）做完。
- **核实（先看片再动手）**：原尺寸复看 `958410200146497537` f0000 —— 四角**左上/右下空心圆环、右上/左下实心方块**、下缘 1–2px 深色描边、深燕尾；`911913981731885056` f0002 —— 每块贴片是**带黑框的菱形**（黑框均匀、贴片压在中间）；`1078792665980915714` f0575/f0583/f0592 —— 上带**大部分已绿**、中偏左留一片**灰白候选网格**并在两帧内整段减少、f0592 全绿；灰白与绿的边界**落在边与边之间**（看不到半绿半白的边）。`926834721392340992` f0700 —— 420×420 俯视下旗面/兵高比只能读到 ±0.1。
- **① 旗面形制**：`bakeBanner` 新增 `cornerMarks`（`BANNER_CORNER_MARKS{inset .18,size .072,ringInner .60}`，标记落在**矩形旗身**四角，燕尾旗身 u≤1−notch）与 `edgeInk 1–4px`（按纹素步长判边）；`battle.js` 默认开 `?marks=0` 关档；`banners.html` 按 `?marks=`/`?edge=` 出档。
- **② 旗面高度**：新 `src/badnorth/flag-metrics.js`（纯数据：`UNIT_TOP .18` / `BANNER_H_RATIO .65` / `bannerHeight` / `bannerBottomY`）；`updateFlag` 的 `H` 与调试风矢长度都改吃它。
- **③ 快照黑菱形底板**：`SNAPSHOT_PLATE` + `snapshotPlateGeometry(size,{inset})`（纯函数）+ `createSnapshotPlate`（转 45°、renderOrder −1）；`snapshot.html` 第 6 格预览、`window.snapshotPlate` 探针。
- **④ 绿毯逐条整边点亮**：新 `carpetSweep(C,{frame,frames,from})` —— 按边**靠右端点**降序排，`litCount=round(total·(frame+1)/(frames+1))`，返回 `lit/unlit` 键表（**不重不漏**）、`front`、`litNodes`、`done`；页面 `?sweep=1` + 第 6 步复选框，未亮的边画成白候选网格、节点环跟着点亮；默认档仍走 r415 窗口档（`residueEdges 10`）逐位不变。
- **门禁**：`banner-cornermarks-r416.mjs` / `snapshot-plate-r416.mjs` / `flag-height-r416.mjs` / `campaign-carpet-sweep-r416.mjs` 四支 node PASS；`banner-cornermarks-r416-browser.cjs`（48 面 48/48、白 0→142、描边 688→1958）、`snapshot-plate-r416-browser.cjs`（底板 11772px、244×244 vs 190×190、负对照 18240px）、`campaign-carpet-sweep-r416-browser.cjs`（litCount 39/194/349==tri、绿 1939→6447、白 5505→0、负对照 `?sweep=0` 仍报 residue 10）三支浏览器 PASS；回归 `banner.mjs` / `bncaves-island-battle.mjs` / `campaign-carpet-fade-r415.mjs` / `campaign-carpet-fade-r415-browser.cjs` / `campaign-dual-r414.cjs` / `campaign-browser.cjs` 全 PASS；截图 5 张 ViewImage 实看。
- **口径 277（新增）**：「逐帧渐进」要分清**空间线**与**整单位批**两类量具 —— 前者的边界会把一个单位切成两半，用它证「整单位点亮」永远证不出（r415 的窗口档就是这样，量到的是渐变）；后者必须给「本帧集合 ∪ 补集 == 全集」的闭合断言 + 前沿单调，否则「批」只是换了名字的淡出。
- **如实记（C 定案，不排期）**：旗面徽记种类（片内远超 8 种）、旗底织物纹理、旗宽、f0001/f0003 粗黑线的归属、快照通道语义、绿毯**批次顺序**（灰白块不单向单调，本次取右→左排序作近似）。
- **收尾**：`record-review` 四条 `--status done`（285/285 不变，账做实）；`coverage-audit.mjs`「账实相符」`{done 247, ref 15, na 22, partial 1}`；`coverage-queue.mjs --write` 0 条；未 commit。

> 表外收口（显示层旁支第二批 · 第 416 轮）：`958410200146497537`（54f 旗面目录）/ `926834721392340992`（776f 旗+风）/ `911913981731885056`（11f 快照）/ `1078792665980915714`（593f 战役图）**✔ 已收口 → 四条仍 done（全部 done 的账做实，无状态变更）**
> —— ① 旗面**四角圈方标记**（左上/右下空心圆环、右上/左下实心方块，8×8px 于 289px 旗面）+ **描边像素宽** `edgeInk 1–4px`：`bakeBanner({cornerMarks,edgeInk})`，画廊 48/48 面带标记、四角白像素 `0→142`、描边 `688→1958`，默认关档与 r400 逐位相同；
> ② **旗面高度标定**：片内 ≈0.6–0.7 兵高（精度 ±0.1），旧档 `H=0.10` = 0.556 落在带外 ⇒ 新 `src/badnorth/flag-metrics.js`（`BANNER_H_RATIO .65`）+ `battle.js#updateFlag` 改吃它（0.10k → 0.117k），真实 Battle 读数 0.1175 / 兵高 0.653 / 尾 0.75H；
> ③ 快照 f0002 的**黑菱形底板**：`SNAPSHOT_PLATE{inset .113}` + `snapshotPlateGeometry/createSnapshotPlate`（转 45°、renderOrder −1），原尺寸量 141/109 = **1.2936** vs 实现 1.2920；
> ④ 绿毯**逐条整边点亮**：`carpetSweep`（按边靠右端点降序分批、`lit∪unlit` 不重不漏、front 单调左移、末帧 done）+ `campaign.html` 第 6 步 `?sweep=1`，像素 绿 `1939→4538→6447` / 白 `5505→2447→0`。
> **如实记（C 定案，不排期）**：片内徽记远超本仓 8 种、旗底织物纹理、旗宽未标定、f0001/f0003「粗黑线」是底板收窄还是描边加粗分不出、快照通道语义不可反推、绿毯**批次顺序/分批大小**不可反推（灰白块不单向单调）。
> 证据 `artifacts/coverage/{958410200146497537,926834721392340992,911913981731885056,1078792665980915714}-review-r416.md`。详见 `三·416`。

## 三·413、第 413 轮（TOP 18 路径列 **18/18 ✔**（本轮无行可改）、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `828984794407170048` 仍定案 C（帧差三选一需人拍）→ 按规则取 **B 类 1 组** = `next[13]`「r412 新立的彩旗绳余项」）→ **✔ 已收口（档距 0.69 层 + 4 档 + 一跨一条档）；账不动 285/285，done 247 / ref 15 / na 22 / partial 1；`src/` 改 3 文件、`tests/` 新增 2 支、改 1 支**

- **开局**：`lock status` **IDLE**（退出 0）→ `:8769/index.html` **200**（serve.py etime 5h03m，未满 6h，未重启）→ `sleep 0 (sleep prevented by UURemote, Electron)` → `lock start 2026-12-01T07:48`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ **A 类早已吃干净**，唯一 partial 是定案 C，故取 B 类 1 组。
- **取组**：`next[13]` 里唯一写着「可不拍板、按片内读数继续对齐」的一组（另三条 next 全卡人拍板：`next[3]` 四项标定 / `next[11]`②③ / `next[12]` 帧差三选一）。
- **先核实**（不凭 r412 转述）：① `planWire` 的 `tier` 确为整数层数（`y=(minTop-.2+tier)*L`，tier∈[-3,0]）；② `grep -rn wiresPerPair` 全仓 **0 命中**；③ `want=2+((rndWire()*2)|0)` 只到 3；④ 重看 f0110 原尺寸 + 自做 3× 庭院裁切 —— 同一对墙实为 **3 条**绳、档距约 0.69 层（60 px vs 檐下→地 350 px / 4 层），与 r412 读数一致。
- **改法**：`wire-route.js` 新增 `tierGap`（默认 1 = 旧口径逐位不变；0<tierGap≤1，非法抛），route 里如实记 `tierGap` 供重放；`decor.js` 加 `WIRE_TIER_GAP 0.69` + `WIRE_TIERS [0,-1,-2,-3]` + `want` 2–4 + `Decor({wiresPerPair})`；`view.js` 读 `?wiresPerPair=1..4`。
- **验收**：新测 `tests/wire-pair-tier-gap-r413.mjs` PASS（444 基绳 / 673 条同目标低档 / 96 段 0 穿实体 / tier=0 两档距几何逐位相同 / 非法档距 6 档全抛）；新测 `tests/wire-per-pair-r413-browser.cjs` PASS（四档页面，档距从 route 反算 **0.345 wu**、重放逐位一致、世界版本未变、采样 0 穿实体；quad 默认 8 条 5 对 3 对成对 → 单条档 5 条 5 对）；回归 `wire-span-r412.mjs` / `wire-route-browser.cjs` PASS（后者把重放补上 `tierGap:r.tierGap||1`，否则低档 route 会被误判不可复现）。
- **未拿到（如实记）**：town 实景最多只出到 **2 条**（mixed 2 对全 1 条；quad 5 对里 3 对 2 条）—— 第二档之后沿线 **二层实心墙**落在净空窗口 `[lowest, y]` 内被判挡；片内 3–4 条出现在更宽的跨上，属**场景跨径供给差**，不是档位没开。两条绳在本仓恒平行，片内两侧收拢（两侧锚点高度不同）。
- **口径 271（新增）**：把「档距」从整数层数抽成可量参数时，**默认值必须逐位复现旧行为**（`tierGap=1`），新档位只改变「第几条」——否则「只改了档距」这句话本身就无法被证伪。
- 证据 `artifacts/coverage/1212732478458343424-review-r413.md` / `1259838941299183619-review-r413.md`；截图 `wire-per-pair-r413-{mixed,quad}-{default,single}.png` 均 ViewImage 实看（含 2× 裁切）。

## 三·411、第 411 轮（TOP 18 路径列 **18/18 ✔**（本轮无行可改）、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `828984794407170048` 仍定案 C（帧差三选一需人拍）→ 按规则取 **B 类 1 组** = `next[6]`「`rec.walls.q` 与绘制曲面不再同形」）→ **✔ 已收口（两套语义分开命名 + 面积账改吃真画出去的面）；账不动 285/285，done 247 / ref 15 / na 22 / partial 1；`src/` 改 2 文件、`tests/` 新增 1 支、探针 1 支**

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 3h43m，未满 6h，未重启）→ `sleep 0` → `lock start 2026-12-01T06:32`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行。
- **核实**：陡崖支路同一层两个出口形状不同 —— 发出去是 4 个沿 `shape.edgeAt` 弯的 quad（2 列 × 2 行），记录的 `q = [r0[0], r0[2], r1[2], r1[0]]` 只是四角**弦**；`terrain-collide#cut/pushOut` 与 `terrace-profile` 面积账都吃 `q`。⇒ 就是 next[6] 说的「两套」。
- **量清**（`tools/probe-walls-q-drawn-r411.mjs`，8 世界 586–1170 面）：整世界 −0.09%…−0.23%；Σ|Δ|/Σ弦 0.158–0.306%；逐面 max 2.35%–**8.65%**；弓形 p50 0.0032 / p90 0.0084–0.0094 / max 0.0216 wu。
- **改法**：`terrainmesh.js` 新增 `quadStat`，4 处记录全补 `a`/`ny`（陡崖按 4 个真 quad 求和），`q` 一字未动；`terrace-profile.js` 面积账吃 `a`/`ny`（`w.a ?? 弦`），新增 `wallAreaChord` 留弦读数；碰撞侧零改动。
- **验收**：新测 `tests/walls-drawn-area-r411.mjs` **8 世界 PASS**（`a` 与从 `rq`+`edgeAt` 独立重建逐位相等 **maxDiff 0**、`wallArea==Σa`、`wallAreaChord==Σ弦`、Σ|Δ|/Σ弦<2%、侧墙占比 ≥0.9976、**切段端点全在 q 侧棱违例 0**）；回归 `soft-tops-collide-r55`（236.3/153.0/267.6/160.3，maxPen ≤9.9e-10）/ `terrace-facing`（合成面 2/1/1 不变）/ `c09-terrain-b` / `terrace-final-bevel-r55`（24 组合 maxErr 0）/ `terrace-profile-browser.cjs` 全 PASS；页面读数 quad 墙 **165.554**（弦 165.684，−0.078%）、mixed **176.195**（弦 176.317，−0.069%），截图 `walls-drawn-area-r411-terraces.png` 已 ViewImage 实看。
- **未拿到**：`q` 仍不贴合弯边（碰撞要平面四角）；`rq` 仍只有两行、中行靠 `edgeAt` 重建。
- **口径 270（新增）**：同一份几何有两条消费路径时，别用「差不多」合并 —— 给每条一个名字和一个量（`q` 弦 / `a`·`ny` 绘制面 / `wallAreaChord` 对账），差多少由账自己说。证据 `artifacts/coverage/walls-q-drawn-r411.md`。

## 三·409、第 409 轮（TOP 18 路径列 **18/18 ✔**（本轮无行可改）、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 仍定案 C → 按规则取 **B 类 1 组** = `next[11]`① 余项「侧沿外 11 cm 斜角幻影踏面」）→ **补法被自建判据否掉、整块回滚；账不动 285/285，done 247 / ref 15 / na 22 / partial 1；`src/` 净零改动，`tests/` 净零改动**

- **开局**：`lock status` **IDLE**（退出 0）→ `:8769/index.html` **200**（serve.py etime 2h34m，未满 6h，未重启）→ `sleep 0 (sleep prevented by UURemote, apsd, Electron)` → `lock start r409-0519`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；`sed -n '37,54p' | grep -c '| **A** |'` = **0**、18 行路径列全 ✔ ⇒ **A 类已吃干净**，唯一 partial 是定案 C，故取 B 类 1 组。
- **取组**：r408 自己留的余项「侧沿外 11 cm 是斜角幻影踏面（脚高连续但站在空气上）」。r408 把它挂在「要不要封侧向进入会牵动 `move`/寻路」上，本轮走**不动寻路**的那条路：按同一条 `fade` 斜率给带宽两侧各补一片楔面（`navlayer.refresh` 每级每侧 2 三角），让「画出来的面 = 高度场」。
- **先核实**：`stairAt` 的 `fade` 在 `along ∈ (half, half+.11]` 区间给 `base + (raw-base)·fade`（r408 代码），`navlayer` 的台阶盒子只到 `±width/2` ⇒ **带外那 11 cm 确实「脚高有值、画面上无面」**，缺口成立（不是过期账）。
- **试做**：`src/world/navlayer.js` 加 `sideSkirt`（默认 true）+ 每级每侧楔面；顶点增量与「两侧×级数×2三角×3顶点」逐架相等（断言通过）。
- **被自己的判据否掉**：新写 `tests/stair-side-skirt-r409.mjs`（只读 `BufferGeometry` 顶点 + 重心插值求面高，与 `stairAt` 对账）——
  带内 60 档 **0 违例**、开/关两档面高逐档相同（裙只加在带外，这点对），但**侧沿 200 档里 190 档「没有面 / 面高比踏面低 2 cm 以上」，最低 −0.6364**；
  单点复算（quad s7 `low=2`，`hw 0.158`）：高度场 `tread 4.6818` vs 几何命中 `4.5411`，差 **−0.1407（28% 层高）**，同点还命中一片来源未定的 `ny≈0.94` 面。
- **回滚**：无法证明「裙面 = 高度场」⇒ 整块撤掉，试验测试同时删除；`git status --porcelain src/world/navlayer.js` **空**（净零改动），未把未验收的几何塞进主场景。
- **根因（本轮定位到的，未定案）**：台阶几何是**一架梯一簇三角、全部并进同一个 `BufferGeometry`**，没有逐梯索引 ⇒ 取样时「哪些三角属于这架梯」只能靠局部包围盒猜，多梯格/多层梯互相盖住（同一梯的局部顶点 `al ∈ [−0.274, +0.214]` 而 `hw = 0.158`，框把邻梯顶点卷进来了）。**要收这条，前置工作是给 navlayer 的台阶几何按梯建顶点区间索引**（`stairBuckets`），否则任何「几何 = 高度场」的判据都不可信 —— 已写进 `next`。
- **回归**（回滚后跑）：`tests/stair-seam-r408.mjs` **PASS**（quad-s7 126 架 / seamChecked 109 / taperZero 109 / maxSeamDelta 0.0758；mixed-s9 42/36/36；quad-s13 127/109/109）；`tests/unit-foot-stairs.mjs` **PASS**（quad 128 架 / 1028 踏面 / settled 24 人 0 悬空 0 埋入；mixed 61/10008）。
- 证据 `artifacts/coverage/828984794407170048-review-r409.md`。**本轮未 record-review**（`src` 净零改动、片 status 未变、无新帧判读；全帧证据仍指 r407）。
- **口径 267（新增）**：判「画面上有没有面」不能扫整块合并几何取 `max y` —— 同格多梯的盒子会互相盖住，读数会指到别人家的台阶上；**先要求几何带逐对象索引**，再谈「几何 = 高度场」。

## 三·407、第 407 轮（TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 仍定案 C → 按规则取 **B 类 1 组** = `next[11]`① 余项「北境基线 houses 族逐条复判」）→ **门禁红牌 1 支收口（`house-fire-slope-browser` 19→25 checks PASS）；账不动 285/285，done 247 / ref 15 / na 22 / partial 1；`src/` 零改动，只改测试判据**

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 1h20m）→ `sleep 0` → `lock start r404-0406`；`--take 4` **0 条**；账面 `{done 247, ref 15, na 22, partial 1}`。
- **核实（不是过期账）**：houses 族 9 支（6 node + 3 browser）先全跑，**唯一红** = `house-fire-slope-browser.cjs` 第 13 项 `FAIL 下坡有位移: y 5→5 (楼层 10→9)`；同 json 里 `sink 0 / treadLevels 1 / maxErr 0`（单元根本没动）。石柱/礁石族 4 支（`rock-island-stages` / `rock-island-c08` / `rock-island-gen` / `mirror-rock`）全 PASS。
- **归因（两档同码对照）**：同一份 `battle.js`+`battle-navigation.js`，默认（融合）地形 **248 条梯**、选中的 hi10→lo9 梯格宽 **0.456**、梯深 **rise×3×0.11=0.33**、格心到梯脚 **0.268** ⇒ 格心落在**梯级顶面**，单元按到达半径停在梯顶（距心 0.174），脚高恒 5.0；`?bnsoft=0` 旧椭圆地形 **23 条梯**、同一选择得 hi6→lo4 rise2，`y 3.0→2.0` 落定 foot 2.0 ✓。⇒ **不是下坡机制回退，是判据依赖格子尺寸**（口径 264 同型）。
- **改判据（不放松）**：B1 目标改成「低位格的更低邻格」（BFS 1 跳 floor 8）—— 必须走过梯脚；新增 6 条断言：`低位格有更低邻格`、`下坡有位移 y 5→4.5（降 0.5）`、`落定后不沉进地形 0`、`梯脚交界瞬沉 ≤一格且 ≤0.25s（-0.3197 / 12 帧）`、`落定后脚高贴踏面 0`、`下坡经过中间踏面 3 档`；B2 保留原单层夹具只读形制 `单层落点在梯顶踏面（格宽 0.456 / 梯深 0.33 / 格心到梯脚 0.268 ⇒ y 恒 5）`。断言总数 **19 → 25**。
- **新口径 266**：`nav.stairs` 是「哪两条格边可以用楼梯连起来」的**拓扑表**，不是「这条梯一定会改变高度」的保证 —— 用它的第一条当夹具以前要先量 `格宽 / 梯深(=rise·3·0.11) / 格心到梯脚`；`梯深 ≥ 格心到梯脚` 时该格的格心本身就在梯级顶面，任何「走到格心应该落到下层地面」的断言都不成立。
- **新发现（记 `next`，本轮未改码）**：梯脚交界**瞬沉 0.32 / 12 帧** —— `stairAt` 在同一格多条梯之间取**最大踏面**（`if(!best||tread>best.tread)`），交界处脚高上跳 0.5，缓动追平前单元埋进踏面。影响面 = 新地形 248 条梯（旧地形 23 条）。
- **漂移如实记**：`nav.stairs` 23→**248**（地形换代 + `setback 2`/`softSlopes` 让格宽变窄、相邻层出现大量 1 层小梯），是地形换代所致不是回归。
- 证据 `artifacts/coverage/828984794407170048-review-r407.md`（387 帧 / 4 张联系表本轮全看）；`record-review` 1 条（status 维持 done，runtime 1）；houses 族回归 `house-char 36s` / `house-door 45s` / `house-project 142s` 全 PASS；`coverage-audit` **账实相符**；`src/` 零改动，未 commit。

## 三·405、第 405 轮（TOP 18 路径列 **18/18 ✔**（本轮无行可改）、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 仍定案 C → 按规则取 **B 类 1 组** = `next[10]` 余下的**最后一组共享证据** `region-groups-review.md`（`938422757288792064` 450f + `938405900573986816` 323f））→ **✔ 已收口（共享证据 7 组 14 条 → 0；账不动 285/285，done 247 / ref 15 / na 22 / partial 1，两条本就是 done，本轮是把 done 的账做实）**

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 5m22s，r404 收尾刚重启）→ `sleep 0` → `lock start r405-2026-12-01T0246`；`--take 4` **0 条**；`{done 247, ref 15, na 22, partial 1}`。**标签纠错**：先用 r404 起锁，发现 r404 已于 02:39 收尾 ⇒ `end` 后按 r405 重起（重起后 `status` 报 BUSY 是自持锁，不是并发）。
- **核实不是过期账**：模块/页面/测试四件都在 —— `src/core/region-groups.js`、`src/campaign/campaign.js:62`（`groupRegions(..., { relaxPasses: 8 })`）、`campaign.html:104–111`（`#group-frame` 滑杆 + 逐组 `strokeRect`）、`tests/region-groups.mjs` + `-browser.cjs`。
- **① `938422757288792064`（450f / 19.430fps / 23.159s）**：5 张联系表（00–04，f0000–0449）全看 + 原尺寸 f0000/0139/0449。色块由碎到整、**三轮慢放**；时间戳大间隔只有 f0137 0.75s / **f0141 1.80s** / **f0312 1.80s** / f0446 0.84s，而这几处 **dGray 全 <1** ⇒ 同机位拼接、「重置」只是颜色重来，机位没动。f0139 读出 9 个组框 + 六色 + 左右白菱形起终点；f0449 7 个组框、色块明显比首帧大。
- **② `938405900573986816`（323f / 10.702fps / 30.179s）**：4 张联系表（00–03，f0000–0322）全看 + 原尺寸 f0000/0142/0322。**硬切帧恰为 {1,37,72,107,142,171,207,236,274}**（dGray 6.16–7.93），与 frames.json 时间戳跳变（1.41/1.29/1.92/1.47/1.77/2.07/1.41/1.77/1.41s）一一对应 ⇒ **9 段独立拍摄**、同机位剪辑，段内连续生长。f0322 蛇形链 6 组 + 组框 + 底端白菱形。
- **新口径 264（量具）**：判「是不是同一场连续拍摄」不能只看联系表 —— 用逐帧 dGray（240×240 灰度 L1）找硬切，再与 `frames.json` 的**时间戳跳变**对账：两者重合 = 拼接点；时间戳跳而 dGray 不动 = 同机位另一段。本片 450f 那支正是后者（联系表上像「重置」，其实没换机位），323f 那支 9 个切点全重合。
- **形制差（如实记，C 类不排期，不算机制缺口）**：① 片内起终点是**两个白色菱形**，本仓第 4 步是青/红实心圆点（`campaign.html:127`，`#3fd6d0` / `#d6503c`）；② 片内节点菱形 vs 本仓圆环 + 灰散开圆；③ 带 padding 前线 / Bezier / 两侧场细分仍为页面可选未接。
- **门禁**：`tests/region-groups.mjs` **PASS ×2**（100 seeds → moves 128 / snapshots 4455）；`tests/region-groups-browser.cjs` **EXIT 0**（12 次换图 `actual 6/6`、`cutAfter≤cutBefore`、滑杆首中末、切第 5 步隐藏组控件、errors 0）。截图 `region-groups-initial.png`（0/41）/ `region-groups-final.png`（41/41）本次重跑生成并 ViewImage 实看。
- 证据 `artifacts/coverage/938422757288792064-review-r405.md`、`artifacts/coverage/938405900573986816-review-r405.md`；收尾 `queue --write` 0 条、audit 账实相符、`lock end` IDLE；`src/` 零改动，未 commit。

## 三·403、第 403 轮（TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 仍定案 C → 按规则取 **B 类 1 组** = r402 新记的「调试叠加层 / 每队独立徽记 / 旗面尺寸」= 两条同模块军旗片 `926890207298899969`(389f) + `926834721392340992`(776f)）→ **✔ 已收口（「调试叠加层」这一条真缺口；账不动 285/285，done 247 / ref 15 / na 22 / partial 1，两条本就是 done，本轮是把 done 的账做实）**

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 4h47m）→ `sleep 0` → `lock start r398-0133`（标签沿用开跑时填的号，正文记第 403 轮）；`--take 4` **0 条**；`{done 247, ref 15, na 22, partial 1}`。
- **核实（这次不是过期账）**：`grep -rn "flagdebug|windDebug|flagDebug"` 全仓**零命中** ⇒ 「调试叠加层本仓无入口」是真缺口；两片 note 末句都写着「仍缺调试叠加层」。
- **改码**：新增 `src/badnorth/flag-debug.js`（`FlagDebugOverlay`：`wire` 每面旗 11 竖 + 20 走线 = 31 段、`dots` 3 个白点、`wind` 杆顶红矢、`setField` 14×14 风场格点 196 点 / 364 边 / 196 红短矢，格点按 `#groundY+0.03` 贴地）；`src/badnorth/battle.js` 加 `?flagdebug=1`（缺省 `flagDebug === null`）、`#flag` 挂、`#updateFlag` 逐帧更新。**旗面几何 / 风场取值 / 碰撞零改动**。
- **关键判据（新）**：线框**每帧从 cloth.geometry 抄顶点** ⇒ 「线框 == 当前旗面顶点 maxDiff **0**」+「手推 0.3s 后线框位移 **0.02411**」两条合起来才能否掉「烘焙一份静态线框」的假绿。
- **门禁**：新测 `tests/flag-debug-overlay-browser.cjs` **ALL PASS 14 项**（段数 31 / 竖线成对 11 / 白点 3 / 红矢 1 `#e8563f` / 三面旗 / maxDiff 0 / 位移 0.02411 / 196·364·196 / 冻 `render(0)` 噪声 **0 px** / 开/关 **3908 px** / 关档 null + 场景 0 个 `flagDebug`）；回归 `banner-browser.cjs` EXIT 0。
- **逐帧**：`926890` f0130 侧视时白线被透视压成**竖缝** ⇒ 线贴在几何上；三次白色体块硬切（0020–0029 / 0104–0116 / 0277–0287）。`926834` **f0460 起**才出现黑点网格 + 红曲线；f0700 三旗鼓包相位互不相同；4× 裁切量出「白底蓝记 / 绿底浅纹」两种底纹、旗面 ≈ **0.6–0.7 兵高**。
- **仍缺（进 `next[10]`）**：① 每队独立**底纹**（本仓无「底纹」层，只有纯色底 + 单徽记）；② 旗面高度标定（`H=0.10` ≈ 0.55 兵高 vs 片内 0.6–0.7）；③ 尾齿齿距 / 顶部折角；④ 白色体块地形入口。
- 证据 `artifacts/coverage/926890207298899969-review-r403.md`、`926834721392340992-review-r403.md`；截图 4 张 ViewImage 实看。

## 三·401、第 401 轮（TOP 18 路径列 **18/18 ✔**、表内 `| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 仍定案 C → 按规则取 **B 类 1 组** = `next[9]` 阈值判据普查的**残差 2 支**）→ **✔ 已收口（`noPairTests` 2→0、严格档 23→22）；账不动（285/285，done 247 / ref 15 / na 22 / partial 1），`src/` 零改动、`tests/` 改 2 支**

**先核实再动手**：这两支不是 r395/r397 那种「PAIR 正则漏认」的误报，是真缺口 —— 共同病型是**空跑假绿**。
① `corner-footprint-browser` 唯一的数值判据是 `pixels>10000`，而**完全不做切角**也有 276 676 px（`#cut=0` + 勾切四角，面积比 1），
判据对「切角是否生效」零判别力，只证明「画布被画过」（口径 255 同型第 3 例）；
② `ui-interaction-browser` 的「弹出条 y 离散 <1」本身量得出两态（菜单 324.917 vs 弹出条 0），但**空集代入 `Math.max(...[])-Math.min(...[]) = -Infinity`，`-Infinity<1` 为真** ⇒ 0 颗按钮时自动通过，且没有「同一把尺子量已知竖向容器」的负对照。

**改法（只动测试，页面本来就给了 `#cut`/`#all`，不需要新入口）**：
`corner-footprint` 抽出 `read(cut,all)` 一次读齐 px/边数/面积比，新增 `area==1`（cut=0）、同态两次 `noise 0/0`、
`uncut > 200000`、**`drop = uncut − cut > 100000`（实测 131 608）**，原 `pixels>10000` 降级为「切角后仍须有绘制」；
`ui-interaction` 加 `slots.length>=6`、`menuSpreadY>100`、`rects.length===3`（堵 `-Infinity`）、`menuSpreadY−popSpreadY>200`、
`popSpreadX>100 且 >popSpreadY*10`、`distinctY===1`。

**注入反证（防「新判据又一层假绿」）**：摘掉 `#cut`/`#all` 的 `oninput` 让切角永不重绘 ⇒ 读数 px 262 870 / 面积比 .9375，
**旧判据 `262870>10000` 通过**，新判据 `drop>100000` 与 `area==.5` 双红；`#menu{display:none}` ⇒ `spreadY 0`，`menuSpreadY>100` 红；
空集代回 ⇒ `rects.length===3` 红。正常态两条新判据 PASS，即「该过的过、该红的一定红」。

**验证**：`tests/corner-footprint-browser.cjs` PASS（px 145068 / uncut 276676 / drop 131608 / noise 0 0）；
`tests/ui-interaction-browser.cjs` PASS（menuSpreadY 324.9 / popSpreadY 0 / popSpreadX 172）。
截图 ViewImage 实看 3 张：`corner-cuts.png`（49 格 6 边 面积比 0.750，单角斜切、交替方向）、`ui-menu.png`（8 颗竖排斜按钮、无重叠、槽位不转）、
`ui-confirm-mobile.png`（390×844 三颗横向并排全在屏内）。证据 `artifacts/coverage/threshold-judge-residual-r401.md`。

**余项如实**：`ui-interaction` 仍在严格档（布局几何没有「关档」可开，负对照只能是同页竖向菜单），属工具口径上界，不再排轮次。

## 三·399、第 399 轮（TOP 18 路径列 **18/18 ✔**、表内 `**A**` 行 **0**、队列 0 条、唯一 partial `1459` 仍定案 C → 按规则取 **B 类 1 组** = r398 新立的 `next[11]` badnorth 基线重核里的**真红一条** `tests/bncaves-island-battle.mjs`，归到片子 `906416813810049025`（725f，cave tileset））→ **✔ 已收口（门禁由红转绿；账不动 285/285，done 247 / ref 15 / na 22 / partial 1）**

**先归因（没凭 next 的话动手）**：`probe-caves-r399.mjs` 打洞格逐层实心位 ⇒ quad/seed7 的洞格 8/9「顶 4 = f+3」被削成「顶 2 的实心列」（`solidFromF` `10010`→`11000`）。洞格顶岩也是 rock ⇒ `ground == top`，r398 那条「房子格 `top > ground` 别动」的护栏**结构上挡不住** `world.fill(c, t-2)`（整列重写）。第二件事用 `probe-nav23` 定位：quad/seed23 的 164/450 唯一通道是 452，452 被小屋抬成 6 ⇒ walk=0 ⇒ 桥断；r398 把账记在**远处台地**头上（削平 164/450），而那两格正是带洞塔顶（`bits 11001`）⇒ 削平 = 删洞。

**改法（3 处，都在 r398 那一步上）**：① 列内实心位不连续（有内部空洞）的格**不进削平**，单记 `unreachableVoid`；② 断桥先摘**挡路的小屋**（撤销抬升、墙色回默认，记 `postHouseRemoved`），摘不动才回退削台地；③ 终态用真实 nav 复算 `unreachableAfter`（拆房那一支走 `continue` 会留旧账）。

**判据改成供给驱动**：新增只读 `caveSupply(world)` / `world.bnCaveSupply`（不消耗 rng）⇒ 测试分两句「洞必须挖出来」「地形给了穿山候选就必须成拱」。misleading 的旧句是「quad/mixed 都必须有穿山隧道」—— **供给是世界常数**（口径 190/221 类），不是产品回归。

**读数**：quad tunnels 2/through 2/supply{4,4}/unreachableAfter 0/unreachableVoid 2/postHouseRemoved 1/throughRoutes 2/landed 1；mixed tunnels 1/through 0/supply{1,0}/unreachableAfter 0/landed 1。`nav-walk-graph` 削台 607→**601**（少掉的 6 格 = 不再被削平的洞格），6 个 quad seed stuck 0。

**仍缺（如实）**：`island.js` 换 `generateTerrain`（softSlopes + setback 2）后小岛（mixed r9）成单调阶梯 ⇒ 低层厚岩供给 0（f=1 起点 0、f=2 起点 1 且 4 步内无第二洞口），mixed 只能挖死巷。把洞底抬到 4 层能凑出穿山，但片中 frame-0650 洞口都在**底部**（沙滩/低台），形制不对，不采用；「无厚岩时人工堆岩包」属生成期取舍，进 `next` 待拍板。

**验证**：`bncaves-island-battle` / `c02-bn-fx-b` / `nav-walk-graph` / `cave-light` / `battle-navigation` 五支全 PASS。`tests/cave-light.mjs` 另修两处**老假设**（单格薄岩墙 `poly` 退化成一点：沿轴采样与「内壁面朝向」整段无定义）；`tests/bncaves-island-battle.mjs` 补死巷分支。证据 `artifacts/coverage/906416813810049025-review-r399.md`（8 张联系表 + frame-0650/0300 原尺寸实看）。未 commit。

## 三·397、第 397 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 复算后仍定案 C → 按规则取 **B 类 1 组** = `next[9]` 阈值判据普查第 4 批 + 量具 v2）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）；积压 37 → 2 支（严格档 23）；抓到 1 条不区分的判据并补上 A/B，`src/` 零改动、`tests/` 改 2 支、页面改 1 处、`tools/` 改 1 支**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `sleep 0 (sleep prevented by Chrome/Electron/UURemote)` → `lock start 2026-11-30T21:50`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、A 行 **0** ⇒ A 类已吃干净，按分数往下取 B 类 1 组。
- **先复算唯一 partial（不凭记忆）**：`tests/patch-seam-fill-bound.mjs` **PASS 11/11** —— 684 条有面积裂口、**217 条两种对角都必出针**、实际可见针 66；`phase` 1/2/4 反向（带宽 1.255→1.43→1.694→1.711、针 66→61→74→82）⇒ 填法层尽头，仍定案 C，本轮不吃。
- **核实 `noPairTests` 到底真不真**：复扫 **37 支**（不是 34，测试在动），逐支全文读 4 支 + 抽读 3 支，**7/7 都实质有负对照**，全是**判定工具的写法盲区**：`courtyard-grass` 用三态跑法 `plan('closed'/'elevated'/'open')`、`loop-lift` 用 `measure(1.0,1.1)/(3.6,1.1)/(3.6,0.7)`、`node-graph` 用 start→mid→done→**back 回位**、`palette-slots` 用两次渲染差分、`slots-expand` 用 before/after 同点探针。
- **真缺 2 支，已补**：① `terrain-burial-skirt` 像素层只有绝对下界 —— 页面加 `?skirt=0` 关档后**实测** `skirt 313→13 / shadow 433→27 / rows 9→4`、噪声 0、规则层 faces/bands/notches 不动 ⇒ 顺带抓出 **`pix.rows >= 3` 在关档时仍成立（4 行）＝不区分判据**，改成 A/B 比值 + rows 差 + 回位；`painted.eaveNotches` 从规则数改成**真绘制计数**。② `lighthouse` 只有 `postCount>=20` 一条绝对计数 —— 同构造器补五种「不该有塔」的世界：`short 0 / rock 0 / inland 0 / notch 0 / repeat [1,1] / goodPosts 72`。
- **量具 v2**（`tools/threshold-judge-audit-r392.mjs`，自证 **14/14**）：r393 的 `PAIR` 是字样表，改按**结构**分五型 `cmpTwo / deltaName / zeroInv / multiState / roundtrip`（后者认 `assert.equal(量, 量)` 往返）。两级并列报：字样 93 → **结构 2** / 严格档（真跑过第二个状态）**23**，不许混用。
- **口径（第 255 条）**：「画布上出现某色像素」不是机制证据，只有「关掉这一层掉多少」才是；设界前必须先量关档读数（本轮 13 px / 4 行残差是别层混色），否则会把一条关档仍成立的下界当判据写进验收。
- **验证**：量具 `--selftest` 14/14；`terrain-burial-skirt` / `lighthouse` / `terrain-stages`（同页回归）/ `node-graph` / `loop-lift` 五支浏览器测试全 PASS；`patch-seam-fill-bound.mjs` PASS 11/11。截图 `terrain-burial-skirt-r106.png`（开档：屋顶下有檐下暗带）与 `terrain-burial-skirt-off-r397.png`（关档：暗带消失）均 ViewImage 实看。
- **仍缺**：① 残差 2 支（`corner-footprint` / `ui-interaction`）待读、严格档 23 支待核；② `1459` 等拍板；③ 四项美术标定；④ `rec.walls.q` 语义对账；⑤ 共享证据 6 组 12 条。
- 证据：`artifacts/coverage/threshold-judge-batch4-r397.md`、`artifacts/coverage/threshold-judges-r397.json`；未 commit。

## 三·395、第 395 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 复算后仍定案 C → 按规则取 **B 类 1 组** = `next[9]②`「`noPairTests` 余支」的第 2–5 支：`river-nav-sphere` 12 / `atlas-tree-phases` 10 / `grid-patch-families` 10 / `mixed-perspective` 10）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）；4 支全部判为 `PAIR` 正则漏认（无一支真缺负对照），`src/` 零改动、`tests/` 改 1 支（只加读数不加判据）**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 5h42m，未满 6h）→ `sleep 0 (sleep prevented by apsd…)` → `lock start r395-2028`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、A 行 0 ⇒ A 类已吃干净，按分数往下取 B 类 1 组。
- **先复算 1459 的卡点（不凭记忆）**：`tests/patch-seam-fill-bound.mjs` **PASS 11/11** —— 有面积裂口 684 条、其中 **217 条两种对角都必出针**（厚度 p50 0.17 格、最优 aspect p50 20.03）、实际可见针 66 < 217；`phase` 1/2/4 → 带宽 p50 1.255→1.43→1.694→1.711、针 66→61→74→82（反向）。⇒ 填法层（选对角/翻转/细分/焊死/相位）已尽头，唯一出口是**生成期切补丁相位**（要重排 grid-patch-rigid 全部基线）⇒ 维持 partial，**本轮不吃它**，不硬凑 done。
- **① `river-nav-sphere-browser.cjs`（12 条）= 误报**：配对态 6 处（L63 tDown<tUp、L64 tUp<walk、L66 upDownRatio>1.2、L67 detour<1、L71 **47/47** 条主干全满足、L122 ratio∈0.3–0.85）。本轮想再补一条二态对照（假设「有高差河格边不得命中 0.3/0.65」）——**前提被实测证伪**：39 对高差边**偏离 0 对**，即价差是**流向价**、与高差无关。故按口径 248/252 只留 `steepPairs/steepOff` 读数、不设界（否则就是一条必红的假门禁）。复跑 **PASS**：seed3 391 边/58 汇流/tDown .725/TUp 1.090/speedup 3.49/detour .524；seed5 398/62/.646/1.105/3.33/.456；`priceBad 0`、`directed 782`、`ratio .665`。L50/L56/L112 三条供给绝对数属**口径 221 类**（不是缺负对照），已单列进 `next`。
- **② `atlas-tree-phases-browser.cjs`（10 条）= 误报**：三段机位同板互证（L102 nodes 相等、L103 spanRatio<0.45、L104 halfInk<38°×0.6 ↔ L105 >8000、L106 color>38°×0.7）+ L114 同 URL 重开逐位相同（噪声 0）+ 三条结构恒等式（branches==nodes−1、layers==maxDepth+1、leaves==report().leaves）。
- **③ `grid-patch-families-browser.cjs`（10 条）= 误报**：两条逐数对账（L35 族和==四边格、L49 五类边和==边数）+ L87 换种子必须变 + L103 按面型着色两色齐。
- **④ `mixed-perspective-browser.cjs`（10 条）= 误报**：stock↔mixed 两条互反（L33/L34、L35/L36）+ k=0 与普通透视逐值相同（L56）+ k 单调 0→1（L53–L57）+ `repeatDriftPx` 必须 0（L26）。
- **口径 253（本轮新增）**：给「某值精确等于 X」补负对照前，先量「另一个状态是 X 还是 Y」。本轮假如硬留 `assert.equal(steepOff, steepPairs)` 就是按机制想象写判据、必红的假门禁。
- **仍缺**：① `noPairTests` 余 **34 支**（4 支/轮）；若连续两批全误报，应把 `PAIR` 正则换成「同量二态」的结构判定而不是继续人工逐支读；② `1459` 等拍板（0 针 vs 精确正方）；③ 四项美术标定（灌木 w≈0.36 / u.brace / 瀑布帘·龛宽比 / 彩旗每跨条数）。
- 证据：`artifacts/coverage/threshold-judge-batch3-r395.md`；`src/` 未动，未 commit。

## 三·393、第 393 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 `next[9] ①`「阈值判据普查第一批」= 表外 1 组）→ **✔ 已收口（量具口径修正，「无负对照」名单 97 → 39）；账不动（285/285，done 247 / ref 15 / na 22 / partial 1），`src/` 零改动、`tests/` 零改动，只改 `tools/threshold-judge-audit-r392.mjs`**

- **开局**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 4h37m，未满 6h）→ `sleep 0` → `lock start r393-1922`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 类已吃干净。
- **为什么不动 1459（先核实再决定）**：读 `src/core/grid.js:414–1013` 确认 `snapCap / edge / slitWeld / stripSub / flipMaxEdge / phase` 六旋钮全在，`stripSub` 的拉链带子带细分（811–860）也在；r336 已钉死默认档 1558 格带 / 1.255 格 / 66 针，r385 把「带宽 ↔ 正方 ↔ 针」量成 7 档并证死无第三组参数，r327 已把 `phase` 整格对齐**实现并证伪**（带宽 1.255→1.43/1.69/1.71、针 66→61/74/82）⇒ 残差是生成期取舍（牵动 `grid-patch-rigid` 全部基线），属拍板项，不重复撞击。
- **① 核心结论（可复用）**：「97 支测试没有负对照」**数的是关键词不是结构**。抽样 5 支逐行读，5/5 都实质有，写法是二态配对：`cage` 的 `continuous` 对 `legacy` 两档各渲一次 + 残差双向夹；`anchored-billboard` 的 `for(const mode of [0,1])` 两趟（mode 1 漂移 `<3e-5`、mode 0 漂移 `>.01`，互为反向）+ GPU/CPU 交叉对账；`icons-flair` 的非法值/已释放 toolbar 必须 `rejected` + 装饰时间轴 t=.4 为 0 / t=3.2 `>0` 的正反相；`sprite-hit` 的 `reversed` 换边 + `goreOff` 关档两半屏必须 0；`wind-snow` 的 `reverse(180°)` 要求 `wind[0]<0` 与 `forward(0°)` 要求 `>0`。
- **改法（只改量具）**：`tools/threshold-judge-audit-r392.mjs` 新增 `PAIR` 判定（字样 ∨ 结构配对，补 `回位/restore/unchanged/identical/roundtrip/reversed/legacy/rejected/snapshot/paused/goreOff/mode 0|1/setDebug(...false)/=== 0`），行里加 `hasPairedState`、报告加 `testsWithoutPairedState` + `noPairTests`，两个数并列出并标明口径。分类器一字未改。
- **验证**：`--selftest` **7/7**；复扫 **408 支 → 272 支含判据 / 1716 条**、`{ratio 700, pixel 945, bright 69, factor 2}`（与 r392 逐数相同）；「无负对照」**97 → 39**；`tests/cage-browser.cjs` **PASS**（mixed 0.0167 / quad 0.0170）。证据 `artifacts/coverage/threshold-judge-pair-r393.md`、清单 `artifacts/coverage/threshold-judges-r393.json`。
- **口径（第 248 条，口径 125 的同型第 2 例）**：审计类脚本的「有/无 X」判据**必须先定 X 的**结构形态**再写正则** —— 本仓的负对照普遍写成二态（两趟渲染 / 换边 / 关档 / try-catch 拒绝 / 回位），只认 "negative control" 字样会把 60% 的测试误判成缺失，进而把积压量估大 2.5×。修法是把「配对形态」也写进判定，并让报告同时给上界与下界。
- **如实边界**：39 是**下界**（`=== 0` 等偏松，可能仍多算）；余 7 支只做关键词扫描、未逐行核；只跑了 1 支回归（`cage-browser`），另 4 支「有配对」是**读码**结论不是运行结论。
- **下一轮**：① 把 39 支（`noPairTests` 名单）逐支读过，真缺的按「结构量 + 上界 + 负对照」三条件补齐（建议 4 支/轮）；② 1459 仍等一句拍板（0 针 vs 精确正方）；③ 共享证据文件余 6 组 12 条（`next[10]`）；④ rot 续批 `901842167508992000` / `943230624369868800` / `1579478470098243584` / `1707497006640365880`。

## 三·391、第 391 轮（TOP 18 路径列 **18/18 ✔**、表内 `**A**` 行 **0**、队列 `--take 4` **0 条**、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = r389 立的 `next[5]`「球面页 `crowns 36→10` 待查」）→ **✔ 已收口：结案为口径错（变体 0 被当成树总数）+ 真实供给侧下降；账不动（285/285，done 247 / ref 15 / na 22 / partial 1），`src/` 零改动，`tests/` 改 1 支**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py 未满 6h，照跑）→ `lock start r391-1810`；`--take 4` **0 条**（285/285、`{done 247, ref 15, na 22, partial 1}`）；TOP 18 路径列 18/18 ✔、表内 A 行 0 ⇒ 按规则落到 B 类，一次 1 组。
- **取组依据**：TOP 18 已清空，B 类里**不依赖人拍板**的只剩 `next[5]`（球面 crowns 归因，r389 新立）/ `next[6]`（`rec.walls.q` 语义，牵动碰撞与面积账，需整轮）/ `next[9]`（阈值判据普查，整批）。按「一组 ≈ 0.5 轮、能当场结案」取 `next[5]`，**未凑第二组**（A 类为 0，B 类规则上限 1 组）。
- **先核实再动手**：`grep crowns` 打到两处 —— `vegetation.js:479` `this.crowns = CROWNS.map(...)`（**3 个变体各一个 InstancedMesh**）与 `tests/sphere-props-browser.cjs:67` `scan(veg.crowns[0].m, veg.crowns[0].m.count)`（**只扫第 1 个变体**）。⇒ r386/r389 台账里的「crowns 36 / 10」是**变体 0 的实例数**，不是树总数，两轮并列比较不成立。
- **页面真跑读数**（只读探针 `/tmp/probe-crowns-r391b.cjs`，`sphere-runtime.html` 默认档 R=8）：三变体 **[10, 10, 9]**、和 **29** == `veg.stats.trees` **29** == `crownPlacements` **29** == `trunks` **29**（四路自洽；`max.crowns 400` 远未顶，`meshCounts` 同为 [10,10,9]）。
- **真缺口在哪（供给侧，不是过滤）**：同探针读到 `totalCells 2023` / `byKind` grass **65** · slope **360** · dry **71**，树/草格 = 29/65 = **0.446**（正常量级：`k = 1 + (hash<0.35)`）；`capKind` 那 12 行 `git diff` **一字未改** ⇒「草地被重分类成坡面」证伪。世界形态确实变了（同页 `tufts 3712→6059`、`shrubs 556→776`、贴球实例 `7108→11060`），即 r350–r352 软坡/台地改动后**坡多台少**，平地草格只剩 3.2% ⇒ 树 ~104（按变体均分推断）→ 29。
- **改法（只改判据，不改产品）**：`tests/sphere-props-browser.cjs` ① `crowns` 改为**三变体全扫**并输出 `{n, perVariant, meshCounts, treesFromStats, trunks}`；② 新增 **4 条口径锁** —— `ΣperVariant == n`、`n == stats.trees`、`n == trunks.count`、`meshCounts[i] >= perVariant[i]`，任一不成立即红；③ `tufts`/`shrubs` 原两条残差断言原样保留（没顺手放宽）。
- **验证**：`sphere-props-browser` **PASS**（R=8、实例 **11060**、径向残差 **3.55e-15**、换基 1.33e-15、tufts 6059 / shrubs 776 / **crowns n 29** maxRadial 1.50e-7 / `flat` 22418px / 回位 0 / 噪声 0 / 隐藏 6 层全 true / offMode 0）；`sphere-props.mjs` **5/5 ALL PASS**；`sphere-sea-wrap-browser` **PASS**（海壳 8385v / 16128tri、岸带 maxRadial 3.30e-7、seaOff 49259px、noise 0）。截图 `artifacts/coverage/sphere-props-crowns-r391.png` 已 ViewImage 实看；联系表 `sheet-01.jpg` 本轮实看（sheet-00/02 沿用 r389 同日全看）。
- **口径（第 247 条）**：一个模块有**多个子网格/变体**时，台账里的「XX 实例数」必须给**总数 + 变体明细**，并与模块自报的 `stats` 对账；只报 `list[0]` 的计数，跨轮一比较就会凭空长出「3.6× 掉落」这种假缺口。判据侧的修法是把「总数 == stats == 从属实例数」写成断言，而不是靠人记住口径。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方，r385 已量化）；② 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）；③ `rec.walls.q` 语义对账；④ 树总数下降只能给方向 —— 要逐格对账得先钉一个固定 seed 的球面夹具（无 r286 世界快照）；⑤ 阈值类判据普查（口径 221/222）积压 12 轮。
- **下一轮**：① `next[9]` 阈值判据普查可独占一轮（从证据最老批次起）；② 若拍板 1459 → 按 r385 曲线二选一，一轮可落；③ rot 续批 `1699038611125985317` / `1215642481162887168` / `1580162341668237312` / `1707490274425884929`。

## 三·389、第 389 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = r388 排定的 rot 现算续批 4 条 `926903893866541057` 516f / `1768627849529893109` 229f / `1580158269267406849` 283f / `1191990107785572352` 316f）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）；四支测试全 GREEN，其中 `1580` 的旧 note 末句「缺片内瓣径差异与顶部亮边」被**证伪为过期账**，补了一支把两条都量出来的浏览器断言；`src/` 零改动**

- **开局**：`lock status` **IDLE**（0）→ `:8769/index.html` **200** → `sleep 0` → `lock start r388-1656`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ B 类 1 组。取组依据 `evidence-rot-r351 --since=72` 现算：128 候选 / 近 72h 75 条，`view.js` 与 `vegetation.js` 均 **1.1h 前改**（r387）⇒ 按口径 229 分散取 view×2 / vegetation×2。
- **① `926903893866541057`（516f · 风向量/雪）**：6 张联系表全看。俯视绕岛（0000–0219）→ 低机位近侧视（0220–0379，雪柱直接压在建筑立面前、不被裁）→ 回俯视（0380–0515）。片内只有一条机制：全域统一向量场 + 场不做局部扰动 + 粒子不遮挡。`wind-uniform-snow-browser` **PASS**：方向离散 默认档 max 87.967° vs 原作档 **0°**、速度比 1.000、雪在实心内 **0 vs 57**、穿建筑一步位移 **0.017 vs 9.814**、雪像素 902/690、噪声 0、开合差分 1832。与 r261 逐项一位没动，只有像素计数随世界重建漂。
- **② `1768627849529893109`（229f · 球面）**：3 张联系表全看。整片是**只有地形 + 水的球**，水面沿球面包满无直边，全程无树/屋/船/鸟/旗/灯塔 ⇒ 附属层只能靠页面验。`sphere-props.mjs` **5/5** + `sphere-props-browser` **PASS**（20 个 InstancedMesh / **11060** 实例 / 径向残差 **3.55e-15** / 换基 1.33e-15 / tufts 6059 maxRadial 3.38e-7 / shrubs 776 / crowns 10 / 6 层逐帧层隐藏并记名 / 贴球 vs 不贴球 22435px / 关档还原 0px·0 矩阵 / 噪声 0）+ `sphere-sea-wrap-browser` **PASS**（海壳 8385v/16128tri、岸带 maxRadial 3.30e-7、upFlip 径向 6162 vs 世界 3512）。**漂移如实记**：实例 7108→11060、tufts 3712→**6059**（= r387 抬上限后本页需求数）、shrubs 556→776、**crowns 36→10**、贴球差分 17427→22435px；径向残差一位没变 ⇒ 机制站得住，`crowns 36→10` 的原因**本轮未定**（r286 后世界/落位多轮改过，无法归到单一改动），已进 `next`。
- **③ `1580158269267406849`（283f · 行进的立方体团块植被）**：3 张联系表全看。树冠是整坨融合圆包、包间平滑无折痕、**同一冠能数出大小不一的瓣**、**上表面比下半部亮**、0208 起一只白鸟掠过。旧 note 末句挂着「缺片内瓣径差异与顶部亮边」——按红线（note 里有「缺」就不该只写 done）本轮**先核后判**：① `vegetation.js` 三个 `CROWNS` 的包半径 **0.09–0.19**（同冠内 2.11×）；② 冠体着色 `diffuseColor.rgb *= 0.72 + 0.28 * vTip`（顶 1.00 / 底 0.72）⇒ **两条都在，旧 note 是过期账**。补 `tests/canopy-lobe-rim-r389-browser.cjs`：瓣径 spread **1.467/1.439/1.450**、方位峰 **3/3/3**、负对照球 spread **1.0000** 峰 **0**、顶部亮边 10825px 上 0.1165 / 下 0.0876 = **1.331×**；`canopy.mjs` PASS（428v/852tri/hardEdges 92/hardBefore .0381→.0297）+ `canopy-browser` 四场景 PASS。
- **④ `1191990107785572352`（316f · 灌木锚定卡片）**：4 张联系表全看。单栋小屋转台，灌木在正/侧视有厚度、**俯视段（0030–0049 / 0170–0189 / 0250–0274）仍是立体圆丘**、全片无一帧塌成纸片或翻面 ⇒ anchored center vert 成立。`anchored-billboard-browser` **PASS**：mixed 6059 drifts `[0.11062, 0]`、quad 8263 `[0.09154, 0]`、锚定档中心恒等 **0**、legacy 档 0.09–0.11；与 r377 差 7e-5（摆叶相位）。`tufts 6059/8263` 同时是 r387 改动的锚定桩（丢 0）。
- **口径（第 248 条）**：「顶端 vs 底端」这类**比值判据**必须先保证两端落在**同一个物体**上。第一版量具把整岛三冠实例一起框进去，上下两带落到不同距离的树上（远处被雾压暗），读出 **0.739**（上反而更暗）—— 与实现无关。改成「只留一棵 + `count=1` + 拉到 3× 包围球」后读出 1.331×。与口径 230（回位要先冻时间轴）同族：**量具框错了，读数是负的也不会报错**。
- **新增视频 0 条**；`src/` **零改动**、`tests/` 新增 1 支；`record-review` 4 条（共 **1344 帧**，联系表实看 **16 张**、运行截图 1 张已 ViewImage）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1），audit「账实相符」。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方，r385 已量化）；② 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）；③ `rec.walls.q` 语义对账；④ 球面页 `crowns 36→10` 原因未定；⑤ 阈值类判据普查（口径 221/222）积压 10 轮。

## 三·387、第 387 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = r386 抓出的 `max.tufts = 5000` 饱和缺口，片子 `959530111187013632` 203f）→ **✔ 已收口（缺口 1 → 0，账不动 done 247 / partial 1，因为该片本来就是 done）**：地被丛改「计划表 + 等距抽稀」、上限 5000 → 9200（量测无可测代价）；quad 8263/8263 丢 0、mixed 6059/6059 丢 0

- **开局**：`lock status` **IDLE** → `:8769` **200**（serve.py 未满 6h）→ `sleep 0` → `lock start r386-1545`；`--take 4` **0 条**（285/285）；`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ B 类 1 组，取 r386 排第一的「植被上限饱和」。
- **先核实再动手**：`vegetation.js:786` 旧码 `for (let t = 0; t < n && nT < this.max.tufts; t++)` —— 顶满后**按 cell 遍历序中途 break**，不是「均匀变稀」；`grep` 确认全仓只有这一处写 tuft 实例。r386 的 8263/6059 用只读探针复现：quad 需求 **8263**、mixed **6059**（与 r386 逐位一致）。
- **量代价（先量后改）**：新探针 `tools/probe-tuft-budget-r387.cjs` 四档 × 两网格。quad：cap 5000 → drawn 5000 / stride 1.6526 / 丢 **3263**；8000 → 8000 / 1.0329 / 丢 263；12000 → 8263 / 1 / 丢 0。草层自己的一帧成本（全开 − 藏草层，1280×900 swiftshader，12 帧均值）：5000 档 **0.07ms** vs 8263 档 **0.08ms** —— 无可测差；单实例 84B ⇒ +0.27MB。⇒ **抬上限**而不是「按重要度抽稀」。
- **改法**（`src/life/vegetation.js`）：① `addClump` 不再直接写实例，改成往 `tuftPlan`（10 float/丛）里记计划，**RNG 消耗顺序 a/r/s/pick 与旧版逐 token 相同** ⇒ 不触顶时输出逐字节一致；② 收尾统一写实例，`demand > cap` 时按 **i·stride 等距抽稀**（每格保留率相同，偏差消失），`stride===1` 走原样分支；③ 上限默认 **9200**（`?tuftMax=` 可回落标定，`src/world/view.js` 新增透传）；④ `stats` 增 `tuftDemand/tuftDrawn/tuftStride/tuftDropped`，注释写清「密度判据看 demand、像素判据看 drawn」；⑤ `byKind` 改成记**计划**丛数（`nPlan` 差值），否则抽稀后会被读成密度下降。
- **补门禁**：新测 `tests/tuft-cap-uniformity-r387-browser.cjs` **15 checks ALL PASS** —— 默认档 quad 8263/8263 丢 0、15/16 箱有丛 CV 0.495；mixed 6059/6059、15/16 CV 0.545；**故意把上限压到 1000** 制造溢出：drawn 1000 / stride 8.198 / 16-16 箱非空 CV 0.475 / **tail-head 比 2.17**（砍尾实现此值≈0）/ 草层像素差分 5845。判据是「丢得均不均匀」，不是「有没有草」。另给 `level-flora-browser` 补三条密度断言（`dropped===0`、`stride===1`、`drawn>6000`）—— 它原来只查 changedPixels/positions/colors，对上限截断完全盲。
- **回归**：`level-flora.mjs` / `level-flora-layers.mjs` / `level-flora-species.mjs` / `flora-species.mjs` / `c11-grass-shrub.mjs` 全 PASS；`level-flora-browser` PASS（mixed 6059）；`slope-grass-density-browser` 8 checks PASS（slope 2.4812 丛/格 vs grass 0.049 = 50.64×、账面自洽、同 seed 确定）。截图 `tuft-cap-default-r387.png` / `tuft-cap-1000-r387.png` 已 ViewImage 实看（默认档全岛均匀、抽稀档更稀但无秃侧）。
- **画面**：sheet-00/01/02 三张本轮全看 —— f0000–0108 绿台地三种草型分层撒点、**f0109 硬切**雨天守岛、f0110–0202 保持、f0200–0202 三帧一致；片内草是**按地形均匀撒**、没有「某一侧秃掉」，正是本轮判据的依据。
- **口径（第 246 条）**：判「上限/预算类缺口」先分清**总量**与**分布** —— 抬上限解决总量，抽稀策略解决分布；只抬上限不查丢弃顺序，世界一变密就复发；只抽稀不抬上限，片内密度永远差 40%。本轮的顺序是「先量代价 → 抬上限消总量 → 抽稀兜底保分布 → 门禁专门断言分布」。
- **仍缺**：① 唯一 partial `1459169210752507904` 等拍板（0 针 vs 精确正方）；② 四项美术标定（灌木 `w≈0.36` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）；③ hi 密度世界的实例池预算（本轮 9200 只覆盖当前两套网格，叶片/花共用同一上限，花 demand 3774 < 9200 仍安全）。
- **下一轮**：① rot 续批 `1260586697538113537`（view 81.5）/ `1664566546683899905`（view 72.7）/ `1590669875869286400`（vegetation 41）/ `1063115611289645057`（vegetation 4.3）；② 拍板项仍挂；③ 可选：`level-flora-browser` 再补一条「花 demand 也未被截」断言（花与丛共用上限）。

> 补记：**r386** 只写了 CHANGELOG 与 progress、未进本节 —— 内容为 `next[3]` rot 现算续批 4 条（`1727324352264474664` 303f / `793557992931266561` 6f / `959530111187013632` 203f / `1241046107125399552` 168f），四组测试全 PASS、`src/` 零改动，并把连挂五轮的 `next[1]` 形状漂移对账做成静态对账器 `tools/shape-audit-r386.mjs`（全仓 1281 文件 0 条 + 4/4 植入病型自证）；本轮要收的缺口就是 r386 在 203f 上抓出来的。

## 三·385、第 385 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条 → 按规则取 **B 类唯一项** = `1459169210752507904` 补丁缝，不另排表外组）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）；把「带宽 ↔ 正方 ↔ 针」三重锁定量成 7 档曲线（补上历轮缺的补丁内角偏差轴），证死「无第三组参数」；`src/` 零改动**

- **开局**：`lock status` **IDLE** → `:8769` **200**（serve.py etime 5h44m，未满 6h）→ `sleep 0` → `lock start r385-1430`；`--take 4` **0 条**（285/285）；`{done 247, ref 15, na 22, partial 1}`；TOP 18 `| **A** |` 0 行 ⇒ B 类唯一可收项就是 1459。
- **核实（不凭 `next` 的话）**：note/历轮证据一致 —— 缺口只剩「带宽 p50 1.255 格（片内 1）+ 可见针 66 片（片内 0）」；r327 五条填法（选对角/Lawson/横档/退化焊死/整格相位）、r336 全岛统一基都已判死；唯一出路仍是生成期，而生成期改动牵动 `grid-patch-rigid` 全部基线（8 块/959 格/边界口径）。
- **本轮不重复撞击，补拍板用的量具**：新增只读探针 `/tmp/probe-angle.mjs`，7 档同时读**带宽 / 可见针 / 补丁内角偏差 / 翻面 / 带格** —— 默认 `.55`：`1.255 / 66 / 0.00°`；`.95`：`2.746 / 118 / 0.00°`；`align=1`：`2.652 / 64 / 0.00°`；`+snapCap 1.0`：**`0.617 / 12 / 22.32°`**；`cap .5`：**`0.361 / 11 / 24.78°`**；`cap .25`：`无带 / 0 / 25.79°`；默认档 `align1+cap.5`：`0.363 / 4 / 17.22°`。
- **结论（可复算）**：带宽与针能一路压到 0，代价全部落在**补丁内精确 90°**（片内精确正方，联系表一眼可见）；一保正方，带宽就锁 2.65 格、针 64。r268 只有「带宽 vs 翻面」两轴时说「互斥」，补上第三轴后才成为**可拍板的二选一**：① 要 0 针 → 接受 17–26° 方格歪斜；② 要精确正方 → 接受 66 针（现状）。
- **`snapCap` 不是解法**：块级等比回拉（`kBlk`）把顶点拉回松弛后的非方格位置，「窄缝」是**没挪动**造成的假窄 —— 明确写进 note，防下一轮当成「带宽还能调」。
- **画面**：`sheet-00.jpg` 实看（0.000–3.990s 全段）—— 8 块红格补丁内部严格行列对齐、缝带恒 1 格、带内三角近等边、**全片 0 长针**；与 `grid-patch-rigid` 的「8 块」对上。
- **验证**：`patch-seam-stitch` **48/0**（1558 格 / weld 246 / 1.255 / 66，与 r270 逐位同）、`patch-seam-fill-bound` **11/0**、`grid-patch-rigid` **17/0**、`patch-seam-needle-browser` **9/0**（页面真跑：flip0 174 → flip8 46、p90 24.28 → 6.92、宽 1.739 不变、四边格 488 未动、0 page error）。
- **口径 244**：判「取舍还能不能调」至少三根轴（收益 / 主要代价 / 被悄悄牺牲的那根）；两轴时的「互斥」只是猜测。
- **证据**：`artifacts/coverage/1459169210752507904-review-r385.md`；`record-review` 1 条（609 帧，`--impl 1 --runtime 1`）→ 账 285/285 不变。
- **仍缺**：① 生成期切补丁相位（需拍板）；② 四项美术标定；③ `next[1]` 形状漂移（连挂五轮）。**下一轮**：先要拍板结论（本轮这张表就是选项清单），拿不到就转 `next[1]` 独占一轮。

## 三·383、第 383 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 表外 A 型 1 组 = `next[0]`「浏览器侧判据普查」积压 3 轮）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）；`next[0]` 的「406 支一支没跑」被证伪（实际只欠 7 支新测 + 3 支旧红快照），10 支复跑 9 PASS / 1 FAIL，红牌查明为 A/B 掐错载体，已按共享 uniform 重写并给同型第二例补上 A/B；`src/` 零改动**

- **开局**：`lock status` **IDLE** → `:8769` **200**（serve.py etime 4h22m，未满 6h）→ `sleep 0` → `lock start r382-1308`；`--take 4` **0 条**；`{done 247, ref 15, na 22, partial 1}`；TOP 18 A 行 0（`grep '| \*\*A\*\* |'` 零命中）。
- **核实（不凭 `next` 的话）**：按 `artifacts/coverage/_sweep-browsercjs-r3*.json` 全部批次求和 —— 406 支里**跑过 399 / PASS 399 / 记录红 3 / 从未跑 7**。r324–r331 九批清扫已洗成全绿（r331 记「门禁首次全绿 399/399」）。3 支记录红复跑 **全 PASS**（`blotch-soft` 29s / `boat-corpse` 28s / `navmesh-flow-blend` 2s）＝台账留的是旧批次快照。
- **唯一红牌 = 判据腐化，不是机制漂移**：`render-modes-veg-browser` 报「停掉 `vegetation.setRenderMode` 后植被照样变白（sat .6529 → .1166）」。查 `src/world/view.js:1343`/`:1375`：r372/r375 扩两档到鸟/旗/电线/船/灯室时，把 `lightonly`/`textureonly` 改成**两处都写**（`setSharedRenderMode(...)` + `vegetation.setRenderMode(...)` 写同一个 `RENDER_MODE`），r370 那条 A/B 自 r372 起就已失效 —— 只因这支测试一直在「从未跑」名单里，两轮没人撞见。
- **改法（只动 `tests/`，2 支）**：① A/B 改为「档位保持开、只把 `RENDER_MODE.white.value` 归零」→ 植被回绿（`.6531/.1217`）；② 新增结构判据 ⑥：草丛/墙卡/树冠 `uniforms.uWhiteModel === RENDER_MODE.white`（对象身份，不是拷值），Lambert 侧按 `swayMaterial` 补丁源码判白色分支仍在；③ 前提断言 `renderModeState()` + `lightOnlyOn` 同时为真；④ `render-modes-props-r372-browser` 原本**零 A/B**，补「同取景同 solo 集，只差 uniform 一个值」对照（装饰 `sat .066→.510` vs 正常 `.472`；船 `sat .086→.780`/`mean .612→.060` 与正常档逐位相同）。
- **口径 242**：同一机制有**两处写入**时，A/B 只能掐**载体**（共享 uniform 对象本身），掐包装函数是假 A/B —— 重构后静默失效，且假绿假红两头都骗人。
- **台账**：`_sweep-browsercjs-r383-gate.json`（10 支首跑）+ `_sweep-browsercjs-r383b-regrade.json`（2 支改后重跑）⇒ 406 支现况 **406/406 全部有 PASS 记录（0 记录红、0 从未跑）**。
- **仍缺**：① `1459` 定案 C 待拍板；② `next[1]` 病型 X 真实形态是「按旧 data 形状取值」，`grep expect =` 已查不出东西（唯一一处 `c09-terrain-c:167` r381 已修）；③ 四项美术标定仍挂（灌木 `w` / `u.brace` / 瀑布帘·龛宽比 / 彩旗每跨条数）。
- **下一轮**：① `next[3]` rot 续批 4 条（`1120036868966502401` / `1205420678859632640` / `890611046435627008` / `1699146321318314094`）；② `next[0]` 可视作结案，改盯「台账里 PASS 的 mtime 是否落后于 src 改动」；③ 拍板四项。

## 三·381、第 381 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 `next[0]`「阈值类判据普查」**独占一整轮**（积压 9 轮），**表外 A 型 1 组**）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）；439 支逻辑测试全量清扫 = 436 PASS + 3 红，三支红一次归因到三种病并全部修好复跑通过 ⇒ 439/439 绿，`src/` 零改动**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h12m，未满 6h 未重启）→ `sleep 0`（被 Chrome/Electron/UURemote 持有）→ `lock start r381-1159`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行**；B 唯一 `1459169210752507904` 属定案 C ⇒ 按 `next[0]`（口径 221/222/238 普查，已积压 9 轮）开一整组。
- **① `tests/c09-terrain-c.mjs`（+10 三角）→ 判据腐化，非漂移**：`27764 !== 27754`。插桩读数 `baseTri 27750 / skip 49 / fresh 29 / walls 12 / roofTris 12 → expect 27754`；根因是 `splice-polygon-c09.js#emitFootprintSplices` 在 r350 加了**屋脊白烟囱**（5 个 quad = 10 三角）单记在 `chimney` 字段、没并进 `roofTris`，而期望式只统计「墙 + 屋顶」。改法：期望式补 `+ chimney*2`，烟囱升成结构断言 `=== 5`（4 侧 + 1 顶盖）。复跑 PASS，`splice-quad {removed 49, fresh 29, minAngleDeg 1.02}`、`splice-mixed {32, 26, 0.25}` 与 r350 逐位一致。
- **② `tests/opening-pierce.mjs`（`arches >= 10`）→ W 类，r366 同族复发**：核实 12 个世界 `archBudgets.length` **全 0**；扫种子 1..12 得 `quad s2=1 / s5=2`、`mixed s4/s9/s10/s12=1`，其余 0 ⇒ `>=10` 永远不可能满足（r366 修 `arch-voussoirs` 时供给还有 4，漏了这一支）。改法（不降阈值）：种子扫满 1..12 × 两网格 × 两板厚，每个拱自验不变量 + 新增 `rawCuts === arches`（机会 == 实现）+ 「两种网格都要见到拱」防空跑。复跑 PASS 1.7s，`arches 14 / rawCuts 14`。
- **③ `tests/megatexture-gi.mjs`（单世界 Pearson > .75）→ W/S 混合**：`r=0.738` 差 0.012。先排除采样不足（参考射线 64→128→256→512，`pr` 只 .7384→.7482，收敛值贴线）；再排除单世界偶然（同口径种子 7/11/23 = `.7437/.7659/.7351`，seed 11 过、7 与 23 红 ⇒ 线横跨世界差异）。改法：保留全局总量比 `ratio ∈ (.75,1.25)`，新增 **Spearman > .70** + **10 个分位带各自比值 ±25%**（逐段对账比单一 Pearson 更严），Pearson 降为读数。复跑 PASS：`spearman .767`、分带 `.78–1.01`、`tracerAgree 1241/1241`、`uvMatch .815`。
- **新病型 X「期望式漏统计新出口通道」+ 新口径 240**：期望式按通道手抄相加（`+ walls + roofTris`）会随模块新增出口静默漂移，且偏差量恰好等于新通道的大小；必须逐通道字段化对账，新增出口在同一次改动里并进期望式。
- **静态普查工具**：新增 `tools/census-thresholds-r381.mjs`（扫 867 个 js，抓 6466 处「比较 + 字面量」，分 W 2516 / G 185 / S 177 / A 3588）。**置信度已如实写明**：6466 里绝大多数是正常判据，只能定位候审名单；本轮 3 支红里 2 支根本不在「自归一化」名单上，是靠真跑跑出来的。两跳检测 16 命中里 12 是 luma 系数假阳性。
- **仍未做（进 `next`）**：① 406 支 `-browser.cjs` 一支没跑（需 `:8769` + shim，全量 3–4 小时），S 类 177 处多在其内 ⇒ 浏览器侧另起一轮；② `arches` 供给已低到「12 个种子 0–2 个」，所有依赖拱数量的浏览器验收要查是不是空跑（`splice-polygon-c09-browser`/`arch-voussoirs`/`canal-bridge-keystone-browser`）；③ 「区间夹逼」判据（`ratio > .04 && ratio < .075`）未审。
- **证据**：`artifacts/coverage/gate-drift-census-r381.md`。**未做 `record-review`**（四条相关片 status 无变更，本轮也没重看帧，不改写它们的 note）。

## 三·379、第 379 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 表外 A 型 **1 组** = r378 抓到的 `tests/reflection-projection-browser.cjs` quad 红）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）；③「镜像投影 ≥55%」判据错已改判转绿（.9994 / .9955），④ 23px 查出同族分母问题、如实留红**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h01m）→ `sleep 0` → `lock start 2026-11-30T10:47`；`--take 4` **0 条**（285/285）；TOP 18 `| **A** |` **0 行**、18 行全 ✔；B 唯一 `1459169210752507904`（`next[1]①`）仍是 `patchLatticeBlocks` 生成期切补丁相位 = 定案 C，不替用户选视觉语言 ⇒ 取 `next[0]`。收工 `queue --write`（0 条）+ `coverage-lock end`（IDLE）。
- **核实（先核后动）**：`src/water/planar-reflection.js` 自 11-23 未改、两条判据未改、`worldMesh` 与 `mesh` 的 position 属性逐值相同 ⇒ 先排「代码漂移」与「拿错几何」。
- **三支探针 + 一张 RT 截图定位**：参数扫描（y 门限 0/0.15/0.5 × CELL 4/8）mixed .750–.783、quad .478–.536，判据对参数不敏感；未命中像素的 far 绝对数两档几乎相同（1850 / 1863）；叠加图黄斑在岛影外；把反射 RT 画出来能看见白色云团；按反射射线二分后 island 类两档都是 **1.000**、sky 类两档都是 **2529** 个 ⇒ 原判据分母 = 岛影 + 云影。
- **改判据（`src/` 零改动）**：`islandRate ≥ 0.95` + `islandPx/waterHit ≥ 0.30` + `islandPx+skyPx === waterHit`，`globalRate` 降为读数。改后 mixed .9994 / quad .9955 ⇒ ③ 转绿。
- **仍红**：`quad: reflection on non-water 23/1100 = 2.09%`（<2%）；mixed 同为 23 个却 1.04% 过、r378 也是 23 ⇒ 绝对值恒定、只差分母 ⇒ 应按岛影轮廓归一（需先量轮廓基线），**本轮未改判据、未降阈值**。
- **口径 237**：同一个绝对量跨世界恒定、只在一个世界红 ⇒ 分母问题，不是产品退化。
- **仍缺**：① `1459` 拍板；② ④ 按轮廓归一（半轮）；③ 阈值类判据普查（口径 221/222）第 8 轮未动；④ 四项美术标定。
- 证据：`artifacts/coverage/gate-drift-r379.md` + `probe-reflection-{mirror,rt,overlay}-*-r379.png`。未 commit。

## 三·377、第 377 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C → B 类 1 组 = 按口径 229「二级模块分散」从 `evidence-rot --since=72` 现算取 4 条：`1270725616430530566`（623f 蝴蝶·`life/decor`）/ `1191990107785572352`（316f 锚定卡片·`life/vegetation`）/ `1310503825510367232`（200f 混合透视·`world/view`）/ `943230624369868800`（318f 风雪绕岛·`life/atmosphere`）+ 表外 A 型 1 条 `1259838941299183619`（316f 意大利晾衣绳：证据仍挂在共享文件 `wire-frontier-review.md`）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）**；五条机制一条没腐化，另把 `1259` 的两条旧「待补」按量具结案

- 开局：`lock IDLE` → `:8769/index.html` **200**（serve.py 40m）→ `sleep 0` → `start 2026-11-30T09:26`；`--take 4` **0 条**；`| **A** |` **0 行**（TOP 表 18 行全 ✔）。
- ① `1270725616430530566`（623f 后院蝶群）：7 张联系表全看 + 草坪 4× 放大 6 连拼。`butterfly-orbit-browser` **PASS**：17 只 / instanced 17、rad 0.141–0.263、首换 2.883–8.4s、同向 0.988、扇翅 2.2、图层开关 true/true —— 与 r376 对 `1273520600221433857` 的读数逐项对应。新量具 `tools/probe-butterfly-r377.py`（r376 量法改 ID）：623 帧白点 7–20 个/帧、均值 13.52、全局平移中位 0.01px/帧；**本片相机是绕行旋转，相位相关只报平移**，残差 p90 3.78px 里旋转与蝶位移混在一起 ⇒ 只作旁证，不标定角速度（口径 232 的边界写清）。
- ② `1191990107785572352`（316f 卡片全角度）：4 表全看。`anchored-billboard-browser` **PASS**：mixed `tufts 5000 drifts [0.11069, 0]`、quad `[0.09154, 0]` —— 第二位恒 0 = 锚定档中心不动。漂移如实记（旧账 0.10621/0.10783 → 0.11069/0.09154）。
- ③ `1310503825510367232`（200f 混合透视）：2 表 + 原生 0060/0170。`mixed-persp-main-browser` **PASS**：k1 十二根竖柱横移 **5.55e-14px**（k0 27.66）、同层柱四段 40.6→30.96px（−23.7%，k0 −10%）、拾取 24/24、`fixRay` 改判 24、整帧差分 57938px、同档噪声 **0/0**、不带参数页 `mixedPersp=null` 且横移 27.659 = k0。
- ④ `943230624369868800`（318f 风雪）：4 表 + 4 处原尺寸。`snow-windaround-browser` **PASS**：near 0.2374 < mid 0.3622 < high 0.5518、内 0.4862 > 外 0.4252、cv 0.1934、`inSolidNow 0`、along −0.774、PIX ratioMin 4.82 / 噪声 44、white 255337→803658。漂移如实记（near 0.2433→0.2374、cv 0.2598→0.1934，粒子重抽）。
- ⑤（表外 A 型）`1259838941299183619`（316f 晾衣绳）：**证据此前挂在共享文件** `wire-frontier-review.md`（与 `1582293326815862786` 合写，全仓唯一一条 shared-evidence）→ 本轮补本片独立 `-review-r377.md`（共享文件按红线不删）。6 格 4× 放大 + `wire-route.mjs` / `wire-route-browser` 双 PASS（mixed 2线/303顶/66白衣物顶、quad 3线/489/114，**与 r56 逐位一致**）。两条旧「待补」结案：**「同楼对多高度绳线」是误读** —— 6 个放大跨距全部每对一条，高度差在**跨对之间**（附着按较高共用墙面，天然可变）；**「形变屋顶精确碰撞」** 是 `planWire` 的凸体素保守包络，属已声明近似，不计机制缺口。
- 口径（第 234 条）：**绕行/旋转机位不能靠 `phaseCorrelate` 分「静态白点」与「自飞白点」。** 它只报平移，绕岛旋转在图像上近似零平移，于是把所有静止物都算成"在动"。要判蝶/鸟/雪这类小目标，必须先用旋转补偿（或钉死相机）再算残差；本轮的 p90 3.78px 只能当"有目标在动"的旁证，不能标角速度。
- 口径（第 235 条）：**证据必须逐片独立**。共享 `*-review.md` 会让 `evidence-rot` 的 `drift` 永远指向最早那条片，且审计查不出"这一条到底核了什么"。`1259` 是 247 条 done 里唯一一条 shared-evidence，已在 `coverage-audit` 之外单独扫过（`grep -c` data.js 里 `wire-frontier-review` = 1）。
- 新增视频 0 条；`src/` **零改动**；`record-review` 5 条（共 1773 帧）→ 账 **285/285** 不变（done 247 / ref 15 / na 22 / partial 1）；`coverage-audit`「账实相符」。
- 仍缺：① `1459` 等拍板（唯一 partial，C：生成期切补丁相位）；② 阈值类判据普查（口径 221/222）**第 6 轮未动**；③ 蝶配色 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比 四项美术标定待拍板。

## 三·375、第 375 轮（TOP 18 路径列 **18/18 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C → B 类 1 组 = r370 改过 `vegetation.js`/`view.js` 的直接依赖片 2 条：`1580162341668237312`（155f 球并集树冠）/ `929417420921556993`（256f 软硬法线混合）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）**；两条未腐化，另补了一支**树冠链默认档恒等**的像素断言

- **取组依据**：`lock status` **IDLE** → `:8769/index.html` **200** → `sleep 0` → `lock start r374-0757`（标签沿用开跑时填的号，本轮正文记第 375 轮）；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行**；`evidence-rot-r351 --since=72` 榜首全因 `src/world/view.js` 与 `src/life/{decor,vegetation}.js` **1.4h 前被 r370/r372 改过**（r374 已按口径 229 分散复核了 `lightvolume`/`shore`/`birds`/`lighthouse` 四条），本轮接 `next` 续批 `vegetation` 与 `view` 两条。
- **① `1580162341668237312`（155f · 球并集树冠）**：2 张联系表 + 原尺寸 f0060 实看。f0000–0066 = 暗底白三角线框的球并集，**红缝只落在两球交线**上（原尺寸可见每条红弧都沿交线绕成闭环，扇面三角仍是白线），球数 f0000→0010 递增后进稳态；f0067 硬切成品——米白台地上深绿多球瓣状树冠、相机静止、无字幕。`canopy.mjs` PASS（428 v / 852 tri / hardEdges 92 / hardBefore 0.03812→hardAfter 0.02974 = −22.0% / closed / surface-nets）、`canopy-metaball.mjs` PASS、`canopy-browser` PASS（四场景各 3 份共享树冠：570/560/566 v、105/79/123 硬边、hard 0.03574→0.02663 等、impostor 场 3）。
- **② `929417420921556993`（256f · 软硬法线混合）**：3 张联系表 + 原尺寸 f0200 实看。俯视微缩岛匀速环行 40–50°，**岩柱折角是锐利硬边、同一面内是连续渐变**（二者共存才需要混合）、无对照无字幕 ⇒ 比例不可反推。`normals-blend-browser` PASS：`defaultMix 0.8`、折边跃变 全硬 64925 / 0.8 64284 / 全平滑 64266、`diffHardSmooth 32513`、`diffBlendSmooth 7270 < diffBlendHard 27755`（0.8 落平滑侧），与历史读数逐项一致。
- **本轮唯一改码（补断言，不动 `src/`）**：新建 `tests/canopy-render-mode-browser.cjs` —— r370 给 `vegetation.js` 加了两档，但 `canopy-browser` **不看像素**，而 268f 片（`1313841094069817344`）的 done 里「树冠跟着白模变米白」正压在树冠链上；r372 的量具只量了鸟/装饰/船/灯塔，**树冠一条没量**。读数：只显树冠黑底（口径 226）`crown n 9583px sat 0.6539→0.1127 mean 0.1284→0.6720`、太阳压到 0.15 后直出 **2.14×**、**关档逐像素 maxDiff 0**；截图 `canopy-render-mode-r375-{normal,white}.png` 两张实看（同一批 16 簇，正常档深绿 / 白模档米白，位置逐簇对应）。
- **新口径 230（本轮踩到）**：**「回位逐像素 0」必须先冻时间轴。** 首跑 `returnMaxDiff 255` 看着像 r370 注入污染了默认档，真因是 `v.render(0.016)` 推进 `view.time`、植被摆叶让同状态两帧差分上万像素（与 r373 口径 228 同型：判据先怀疑夹具）。改 `v.render(0)` 后 maxDiff **0**。凡量「带摆动/粒子/云的链」，夹具第一句就该是 `render(0)`。
- **仍缺**：① `1459` 补丁缝等拍板（唯一 partial，定案 C）；② `1273520600221433857`（937f 蝴蝶，`decor.js` 同批被 r372 挂档）本轮**没做** —— 俯视院子的蝴蝶在联系表缩略图下不可见，必须先定「原生帧放大读白飞点」的量法再排，已进 `next`；③ 拍板四项仍挂（`1459` 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）。
- 证据：`artifacts/coverage/1580162341668237312-review-r375.md`、`artifacts/coverage/929417420921556993-review-r375.md`、`artifacts/coverage/canopy-render-mode-r375.json`。`src/` 零改动，未 commit。

## 三·373、第 373 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 r372 硬收尾时**顺延**的 B 类 1 组 = `995034777756536833`（564f 跃击 HUD）/ `974325184525201409`（504f OBB 掠夺盒）/ `901842167508992000`（571f 流场按兵种）→ **账不动（285/285，done 247 / ref 15 / na 22 / partial 1）**，三条全是 done、本轮只补全帧证据 + 复跑引用测试

- **取组依据**：`lock status` IDLE → `:8769/index.html` 200 → `pmset` sleep 0 → `lock start r373-0648`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 类已吃干净，唯一 partial `1459` 属定案 C（出路在生成期切补丁相位，需拍板）⇒ 按规则取 B 类 1 组，接 r372 没做完的三条（r372 只看过 sheet-00/01 就硬收尾，按红线「没全片看过不许 done」必须补完）。
- **18 张联系表全看 + 5 张原尺寸实看**（9950 frame-0010/0150/0205/0490、9743 frame-0250、9018 frame-0025/0300、页面截图 r62-flow-type.png / raid-boxes-quad.png）。
- **① `995034777756536833`（564f · 指挥官跃击）**：f0200–0219 是全片唯一一段能力条完整入画 —— 顶部黑条 `No valid targets` + 左下 `Plunge` 圆钮（白/黄高亮环 + 键外冷却弧 + 键上方带指针名牌），另两键灰占位；其余时段底部裁切边缘无钮。`ability-bar-plunge-browser` **31 项 PASS**（钮径 5.18%、`tagBottom 664 < svgTop 670` 同 x、真 click → `plunges=1 cooldown 9.283/10`、冷却弧 9.2833→6.7833→4.2833 与 `169.6(1−cd/10)` 差 <0.05、关档差分 6865px 全在底部条带、噪声 0），与 r195 逐项一致。
- **② `974325184525201409`（504f · OBB 掠夺盒）**：圈短泊位盒 + 每泊位一条同色长车道盒、7–8 个色族、被拒压暗、全片无船。`raid-boxes-c01-browser` **EXIT 0**（quad 64/192/30/ok96/rej96/顶点 5424==expect/调色 108/相交 0；mixed 58/174/37/113/61/5160==5160/119/0）。**真漂移如实记**：quad `ok 114→96`、长盒 `39→30`、顶点 `5640→5424`（−216 = 9×24，与长盒 −9 精确对上）、调色 `126→108`；mixed 顶点 5160 与长盒 37 **一位没动** ⇒ 世界重建后泊位供给变了，机制没漂。
- **③ `901842167508992000`（571f · 流场按兵种）**：三簇同形不同色弧须各对一支兵种小队；**白亮格网态实测 6 段**（`f0025–0039 / 0110–0120 / 0186–0211 / 0266–0277 / 0367–0380 / 0451–0464`，起点间隔 85/76/80/101/84 帧，每段 11–26 帧，灰度均值 130.9 vs 暗态 115）—— **补正 r115 记的「两段」**。`r62-flow-debug-browser` **ALL PASS**（`flowunit` 档 `byType=true`、图例切「按兵种 步兵8/矛兵8/弓手8」、`cells 395 / gridEdges 1580 / outlineEdges 510`、散须 4 分量 `zeroAlpha 164(13.8%) / minLit 0.495 / max 0.968`、关档三支全灭 0 error）。
- **本轮口径（第 228 条）**：**「周期性闪出的调试档」要用逐帧亮度分段量，不能靠目视联系表点数。** 571 帧里 6 段白格网在缩略图上看只像 2 段（段短、间隔不规则），用灰度均值（中位数×1.06 + 段长 ≥5 帧）切段才拿到真段界 —— 旧 note 的「两段」就是这么产生的。
- **产出**：`995034777756536833-review-r373.md` / `974325184525201409-review-r373.md` / `901842167508992000-review-r373.md`；`record-review` 3 条（564 / 504 / 571 帧）；`coverage-audit` 账实相符。
- **下一轮**：① `1459` 仍等拍板（唯一 partial，C）；② r372 顺延的 `next` 里三条已清，改从 `next` 取拍板清单四项（1459 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比）；③ 腐化续批下一批按 `evidence-rot` 现算，先核模块归属（口径 219）。

## 三·370、第 370 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = `1313841094069817344`（268f，texture-only / light-only 的**植被链**）→ **账动（如实降级）：done 247 → 246 / partial 1 → 2**；片子仍未 done —— 植被层已接两档并出像素验收，海鸥/长椅栏杆/灯塔灯室/船/水面接收层未接

- **取组依据**：`lock status` **IDLE** → `:8769/index.html` **200** → `pmset` sleep **0** → `lock start 2026-11-30T06:12+0800`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；`sed -n '37,54p' | grep -c '| **A** |'` = **0**、18 行路径列全 `✔ 已收口` ⇒ **A 类已吃干净**，取 r369 在 `next[0]①` 明写的「整组开工：四条链路各加白模/直出档，先做 vegetation 两档」。
- **先核实再动手**：r369 的定位（颜色不在材质）逐条落地 —— `view.js:1336` `textureonly` 只写 `textureOnlyOn`、`view.js:1361` `lightonly` 只改 `this.material.vertexColors/color`（主网格）；`vegetation.js` 的 `swayMaterial`（灌木/树冠/树干，Lambert + instanceColor）、`tuftMaterial`（草/花，ShaderMaterial + `aColor`）、`wallCardMaterial`（墙卡）、`leaf-impostor.js`（`vCol = instanceColor`）四条链路，一条都没读那两个开关 ⇒ 属实。
- **改码**：新增 `RENDER_MODE{uWhiteModel,uAlbedoOnly}` 共享 uniform + `setVegetationRenderMode()` + `Vegetation#setRenderMode()`；Lambert 链在 `#include <color_fragment>` 后置白（同时杀掉 instanceColor 色相与墨线）、在 `#include <opaque_fragment>` 前 `outgoingLight = diffuseColor`；草/花与墙卡走 `renderModeTone(lit, base, ink, h)`；云影 `cloudShadowTone()` 按直出档旁路；impostor 经 `mode` 选项挂同一对 uniform；`view.js` 两个 case 各加一行写值（两档互斥逻辑不变）。白模白取 `vec3(0.949,0.937,0.910)` = 主网格 `0xf2efe8`，两处必须同档。
- **踩到的真实耦合（本轮唯一返工）**：`src/world/view-c11-grassline.js#patchTuftShader` 按**字面 token** 打补丁（`c = mix(c, vCol * 0.38 * uLight, ink);` / `float ink = uInk * max(1.0 - smoothstep(wOut * 0.6, wOut, -d),`）。第一版把 MIXC 行合进函数 → 页面抛 `grassline: tuft shader tokens`、整页白屏。改法：**原 token 一字不动**，档位换算追加在颜色算完之后。
- **验收** `tests/render-modes-veg-browser.cjs` **PASS 16.4s**：只显植被实体层、黑底读像素 —— normal sat 0.6535 / mean 0.1217（1639px）；白模 **0.1165 / 0.7158**（−82% / 5.9×）；A/B（把 `setRenderMode` 换空函数）**0.6529 不跟**；太阳压 0.15 的暗光下正常 0.0705、直出档 **0.1504（2.13×）**、sat 0.6303（色保 96.5%）；回位 0.6527 / 0.1217。截图 `render-modes-veg-r370-{normal,white,albedo}.png` ViewImage 实看：绿团 → 米白团。
- **回归**：`render-modes-browser` **PASS**；`grassline-contrast-browser` **红**（`case A: silhouette ink collapses once it samples the background`）—— `git stash` 回 HEAD 三文件复跑**同样红** ⇒ **既有红，非本轮引入**（本轮只确认补丁链 token 未断、页面不再白屏）。该红进 `next`。
- **账**：note 本轮之后仍写「仍缺 5 条链路」⇒ 按红线 `--status partial`，**done 247 → 246 / partial 1 → 2**。不虚增，与 r348 同型。
- **口径（第 226 条）**：量「某层跟不跟某个档」时，掩码要能**黑底 + 只显该层**独立渲出来；用「层开/关差分」读整帧会把叶状 alpha 间隙里的背景算进去 —— 白模时背景一起变白，读数掉的是背景不是该层（本轮 A/B 自证当场抓住，第一版读数 0.4447→0.1947 全是背景）。
- **仍缺**：① 海鸥 `src/life/birds.js`（顶层 group 顶点色）、长椅/栏杆 `decor`、灯塔灯室 `src/build/lighthouse.js`、船 `boats`、水面接收层 —— 五条链路（下一轮续「整组」）；② `grassline-contrast-browser` 的既有红 `case A` 待查；③ `1459` 补丁缝（C，等拍板）；④ 拍板三项（1459 相位 / 灌木带宽 `w≈0.24` / `u.brace`）；⑤ 腐化续批 scenes 族 `995034777756536833` / `974325184525201409`。
- 证据：`artifacts/coverage/1313841094069817344-review-r370.md`。未 commit（按红线不 git commit / push）。

## 三·369、第 369 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = `1313841094069817344`（268f，texture-only / light-only 两个渲染档）→ **账不动（done 247 / ref 15 / na 22 / partial 1）；缺口成立、我的补丁被 A/B 证伪并整块回滚，`src/` 净零改动，收益是「根因从材质挪到 shader/instanceColor」**

- **取组依据**：`lock status` IDLE → `:8769` 200 → `sleep 0` → `lock start r369-0556`；`--take 4` **0 条**；TOP 18 路径列 18/18 ✔、A 行 0 ⇒ A 空。这条 done 的 note 末句仍挂着「仍缺：树/海鸥/水面接收层不跟白模，灯塔灯室也不变白」，属 r368 同型的**账实不符**，优先。
- **先核后动**：268 帧 sheet-00/01/02 全看 + f0046 / f0155 / f0205 / f0212 原尺寸 2× —— 0043–0059 是 texture-only（墙身失去明暗、塔影消失、灌木仍绿）、0148–0163 与 0177–0192 与 0207–0219 三次切白模（**灌木球 / 长椅 / 栏杆一起变白**）⇒ 片内这两档确实盖住附属层。
- **量具**：`tools/probe-render-modes-props-r369.cjs` —— 主网格隐藏的画面 + 「只关 69 个自带 Lambert/Standard 材质的道具网格」的差分掩码（≈1.46 万 px）。正常 sat 0.5058 / 吃投影 16371px；light-only sat **0.5025**（−0.7%）、texture-only **仍吃 11586px** 投影。
- **证伪**：`R369_AB=1`（把 `setPropRenderMode` 设成空函数）与有补丁两跑逐项相同（0.5062/0.5350 vs 0.5058/0.5025）⇒ 改 `material.color/vertexColors` + 摘 `instanceColor` 对绘制像素零作用；53 行整块回滚，`src/` 净零。
- **真根因**：颜色不在材质上 —— 植被草/灌木是自写 `ShaderMaterial`、树 impostor 与草丛在 `InstancedMesh.instanceColor`、海鸥与长椅在顶层 group 顶点色。要两档盖住，需给四条链路各加 `uWhiteModel`/直出 uniform（`vegetation.js` / `impostor.js` / `birds.js` / `lighthouse.js`），**一整组**。
- **口径 225**：道具层的颜色先问「在哪 —— 材质 / 实例属性 / 自写 shader」再动手；量具必须能分辨「材质变了」与「画出来变了」。
- **仍缺**：① 上述四条 shader 的白模/直出档（下一轮一整组，先 `vegetation.js` 两档）；② `1459` 补丁缝等拍板（唯一 partial）；③ 拍板三项（1459 相位 / 灌木带宽 `w` / `u.brace`）；④ 腐化续批 scenes 族 `995034777756536833` / `974325184525201409`。
- 证据：`artifacts/coverage/1313841094069817344-review-r369.md`。未 commit。

## 三·368、第 368 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组**。本轮不从 `next` 的腐化续批取，改抓一条**账实不符**：`1007587812462530561`（682f 瀑布）status=`done`，note 末句却写着「仍缺 …」四条 —— 按红线该片不该算 done）→ **两条形制差改码收掉、两条定案，片子仍是 done（note 里的「仍缺」清空）；账不动（done 247 / partial 1）**

- **取组依据**：`lock status` **IDLE** → `?:8769` **200**（serve.py 2h52m）→ `sleep 0` → `lock start r368-0538`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 空。B 类候选里腐化续批（scenes 族/terrainmesh 族）全是 `loose×0.1` 弱关联，而这条是**真记账矛盾**，优先。
- **核实（先看画面再动手）**：frame-0460 原尺寸 + 新做 arch / left / right 三块 7× 裁切（ViewImage 实看）。逐条对 r362 的三条「仍缺」：① 水头起于崖唇 —— **真差**（拱口内顶端露出一小段偏蓝龛壁，白水在其下方才起）；② 帘/龛宽 0.63 —— **真差**（白水几乎占满拱口，两侧只剩一线暗墙）；③「无跨级长帘」—— **口径错**（`badnorth-falls-browser` 实测 8 道帘里 4 道是 2 级落差 6→4 / 4→2 / 4→2 / 6→4，`H` 本就跨任意级差）；④ 窄槽无几何深度 —— **取舍**（三块裁切里窄槽宽度一致、420px 原片下无透视视差，贴片压暗等价；真挖槽要改体素，与 r307 取舍相悖）。
- **改码**（`src/water/waterfall.js`，体素零改动）：`CURTAIN_W` 0.44 → **0.595**（= 0.85 × `NOTCH_W` 0.70）；新增 `HEAD_DROP = 0.15`，`sTop = g + NOTCH_UP − HEAD_DROP`、`yTopW = sTop·L − 0.06`，水帘网格行从 `sTop` 起、`H = yTopW − yBot`；`ePt()` 的层位映射不动（水头自动向内收一点）。
- **顺带修掉一支假绿**：`tests/waterfall-curtain-browser.cjs` ⑦ 的帘缘投影写死 `px(0.28)/px(0.72)`（= 0.44 宽的字面量），`CURTAIN_W` 改到 0.595 后它照样报 0.436 —— 一直在量常量、与模块无关。改从 `CURTAIN_W` 投影，并加「投影比 == 模块常数」对账（实测 0.591 vs 0.595）。
- **验证**：`waterfall-curtain.mjs` PASS 5/5（上沿 1.275 水头 / 帘宽 0.595 / 沫带 1.10）；`waterfall-curtain-browser` PASS 10/10（白 12478px、差分 24457、噪声 0、⑦ 0.591 = CURTAIN_W、像素帘身 57px 旧 42px）；`waterfall-notch-browser` PASS 7/7（⑥ 帘/龛 0.596/0.701 = 0.85×、水头 1.275 低于龛顶 1.350 = 0.15 落差）；`badnorth-falls-browser` ALL PASS 10（8 帘，4 道 2 级落差）；`badnorth-falls-scene.mjs` ALL PASS 258（5 seeds、体素零改动）。真页近景 `waterfall-scene-r368-close.png` 已按口径 189 隐去右侧面板与进度条并 ViewImage 实看。
- **新口径 224**：**「假绿」优先查「断言里写死的字面量」**。本轮 ⑦ 的量具把 `CURTAIN_W` 的数字抄进了测试（0.28/0.72），常数一改，测试照样报旧值 —— 凡是「投影比 / 几何比例」类判据，缘点必须从模块导出的常数算，另加一条「量出的比 == 该常数」的自洽对账。
- **仍缺**：① `1459` 补丁缝仍等拍板（唯一 partial）；② 拍板四项（1459 相位 / 灌木 w / u.brace / 瀑布龛宽比已由本轮定 0.85，剩前三条）；③ 腐化续批 scenes 族 `995034777756536833` / `974325184525201409`（`loose×0.1`，按口径 219 先核归属）。
- 证据：`artifacts/coverage/1007587812462530561-review-r368.md`。未 commit。

## 三·366、第 366 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**（本轮无行可改）、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = `evidence-rot-r351 --since=72` 里 `buildings.js` 族最老三条：`1189908238566903808`（447f 曲线砖拱）/ `1176516621223043073`（282f 窗的样式与密度）/ `1189109278361165825`（479f 378 modules，`ref`））→ **账不动（done 247 / ref 15 / na 22 / partial 1）；三条机制一条没腐化，另抓出并修掉一支红了很久的判据腐化 `tests/arch-voussoirs.mjs`**

- **取组依据**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 1h41m）→ `lock start r366-0426`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 表 A 行 0 ⇒ 取 B 类 1 组。三条的 `drift` 是榜单前十里的**最老未巡**（489.5 / 475.6 / 475.5h，证据都还停在无轮次的 `-review.md`），且同属 `src/build/buildings.js` → 一组。
- **先核实再动手**：`grep -n` 落点全在 —— `buildings.js:16/20/22` 的文件头就署这三条片号（每格一栋窄房 / 两侧都有支撑时出现拱 / 白框小窗），`underside` 485–545、窗候选 440–447、横档 229 行号未变；`git diff HEAD` 里 buildings.js 的 72+/23− 全是 r189/r303/r319/r320 的部位分色与死开关，**没碰拱与窗的判据**。
- **① `1189908238566903808`（447f）**：5 张联系表 + 原尺寸 f0129。f0000–0044 单栋三层；f0050–0074 拱出现（green 0.125→0.156 / orange 0.049→0.077）；f0125–0149 拱最清楚（两实心拱脚墩 + 曲线拱腹 + 拱上两层）；f0300–0399 补第二三道拱成多跨；全程无 UI。`arch-profile` 60 PASS / `arch-floor-budget` 1000 PASS / `arch-voussoirs` PASS（18/216/24）/ 两支浏览器 PASS。
- **② `1176516621223043073`（282f）**：3 张联系表 + 原尺寸 f0134（近景墙面：白框 + 十字横档、近正方）。量具 quad town/7 **236 窗 / 4 门**、宽高比 **p50 0.863 / p90 0.895**（竖窗 0.577 占一成），与常数 0.947 同序；`building-components-browser` PASS（2520 顶点 / 135 drawCalls / 回位 true）。
- **③ `1189109278361165825`（479f · ref）**：5 张联系表。成品城区环绕 + 录制侧光标，无计数/无目录/无生长 ⇒ 378 不可从画面证；本仓等价物 `moduleSig` 同岛只出 **27（quad）/ 39（mixed）** 个签名，口径不同，**维持 ref**。
- **判据腐化（本轮唯一代码改动）**：`tests/arch-voussoirs.mjs` 的 `arches>=10` 已红（12 世界只剩 3 拱）。核实：**不是拱坏了、是世界变了** —— 机会供给 10+→4，实际 3，漏的那 1 例是「实心但是岩石」的格（`buildings.js` 用 `isBuilt` 早退）。**不降阈值**：种子 3→8（18 拱）+ 两条结构判据「机会 == 拱数」「开口面数 × 9 == 楔石数」。另纠两处口径：机会必须 `isBuilt` 不是 `isSolid`；两面都被墙堵住的内腔拱腹楔石 0 块、顶点 0 增量（quad/town/19）。
- **口径 221**：阈值类断言挂世界生成器 = 把随机供给当常数；判据要按结构（机会 == 结果、面数 × 楔石）或固定必出拱的夹具，扩样本可以、降阈值不行。**222**：`isSolid ⊃ isBuilt`，跨文件对账必须逐字同式，否则差的就是岩石格。
- **仍缺**：① `1459` 补丁缝（C，等拍板）；② `rec.walls.q` 内收 0.0252 wu（等拍板）；③ 四项拍板（`1459` 相位 / 灌木 `w≈0.24` / `u.brace` / 瀑布帘·龛宽比 0.63→0.85）；④ **阈值类判据普查**（本轮这支是 r301 430 支全量清扫漏掉的）；⑤ 腐化下批 `1384958097542819845`（grid.js 220.3h）/ `1215642481162887168`（view.js 31.4h）/ `1257213678056857600`・`1092709665199345664`（scenes 族 loose，先核归属）。
- 证据：`artifacts/coverage/1189908238566903808-review-r366.md`、`1176516621223043073-review-r366.md`、`1189109278361165825-review-r366.md`；截图 `arch-profile-quad-fine.png`、`arch-budget-*`、`building-components-*` 均 ViewImage 实看。`src/` 零改动（只动 `tests/arch-voussoirs.mjs`），未 commit。

## 三·363、第 363 轮（TOP 18 路径列 **18 行全 ✔**（本轮无行需改：`| **A** |` **0 行**）、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = `next[0]⑤` 腐化续批的三条：`943230620242796544`（battle.js 族）/ `1482011744843223042`（view-c11 族）/ `797119718477991936`（battle-navigation 族））→ **账不动（done 247 / partial 1）；三条 done 引用测试全绿，机制一条没腐化，且查出一处「同名前缀误挂」的假嫌疑**

- **取组依据**：`lock status` **IDLE** → `pmset` sleep **0** → `:8769/index.html` **200**（serve.py etime 34m，未满 6h，未重启）→ `lock start r363-0319`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；`sed -n '37,54p' | grep -c '| **A** |'` = **0**、18 行路径列全 `✔ 已收口` ⇒ **A 类已吃干净**，按规则取 B 类 1 组。组源 `tools/evidence-rot-r351.mjs --since=72`（候选 143 / 近期 99，本组取第 7–9 位这三条）。
- **先核实再动手**：三处 `where` 都先 `grep`/`ls -lT` 落地核对 —— `battle.js`（2026-11-28 17:56，`git diff --stat HEAD` **+106/−?** 未提交）、`atmosphere.js`（+60）、`view-c11-normalline.js`（2026-11-24 21:43）、`door-occupancy.js` / `battle-navigation.js` 均在；再跑引用测试，最后才写证据。
- **① `943230620242796544`（306f · 冬季宣传全景）**：4 张联系表全看 + 原生 0250 —— 0–209 安静雪岛（白台面/紫灰崖/飘雪），**f0210 硬切**满船围岸、蓝旗队列、粉红血迹向崖面下淌、台顶小屋烧黑。`winter-battle-combo-browser` **17 项 PASS**：t=81.1 第 4 波、船 2/靠岸 1、岸上维京 12+船上 12、守军 18、旗 3、血迹 600/24 杀、失守屋 2/烟源 4/烟卡 211、火光开、挂霜 5/5→`#a7adb5`、雪差分 163358px、噪声 **0**、回位 **0**、血像素 5735、烟柱带中位 119（冬空 199）；`c03-battle.mjs` PASS。**漂移已记**：所有读数随冻结时刻 55.1→81.1s 后移单调变化（血 221→600、烟 110→211），机制未漂。
- **② `1482011744843223042`（384f · 法线反差细线）**：4 张联系表全看 + 原生 0125/0144/0146 + 本轮新做 4× 草面·崖面裁切 —— 草面多边形块与崖面竖向板条交界各一条深绿灰细线、**原生约 1px**、断续且端点有小结，天空/海面线 0、剪影不另描。**片序更正**：`f0000` 灰模 / `f0001` 灰模+线框 / `f0002` 起着色岛环绕 / **约 f0144 换岛**（中腰红顶白墙小亭）/ `f0229` 灰模 + `f0230` 线框 / `f0231` 第三座岛到末帧（r144 把 002–228 记成「一整段」，本轮补上两处切点）。`view-c11-normalline.mjs` PASS + `normal-line-scope-browser` PASS：开 **155.65‰** / 关 **68.86‰** / 基线 **69.38‰**（2.26×）、背景线 0、线宽 p50 2 p90 3 对片内 2/3、幂等 156.0/69.04。
- **③ `797119718477991936`（265f · 基础导航）**：3 张联系表全看 + 原生 0140 —— 空底板 → f0006–0016 方块逐块弹出 → f0018 院落与底层拱洞 → 3–6 个白球在台地边缘/连廊口往返。`door-occupancy.mjs` / `door-queue-battle.mjs` / `door-queue-browser` 三支 PASS：mouths **136** / narrow 0 / minWidth **0.29188**、宽口 **32.80s**、大体型档 maxHolders **1** / waits **10** / **33.47s**、关档 32.60s —— **六个读数与 r245 逐位一致**。另补记片内左下角 `Go!` 标签为录制侧叠加（r245 未记，不属机制）。
- **口径（第 219 条）**：腐化巡检的 `loose×0.4` 关联会按**文件名前缀**误挂 —— ② `1482011744843223042` 的 drift 87.4 挂在 `view-c11-shrubband.js`，而本片走的是 `view-c11-normalline.js`（同前缀、无调用关系）。**判假阳性之前先看权重标记**（`path×1` 才值得先查，`loose` 先核对模块归属），再复跑引用测试定罪。
- **仍缺**：① `1459` 补丁缝（C，等拍板：唯一出路是生成期切补丁先对齐边再换基）；② 碰撞面 `rec.walls.q` 内收 0.0252 wu（等拍板）；③ 四项拍板（`1459` 相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布帘·龛宽比 0.63→0.85）；④ 腐化续批下一批：`902103473365417984` / `1017355723171344385`（scenes.js 族，loose 权重，先核模块归属）。
- 证据：`artifacts/coverage/943230620242796544-review-r363.md`、`1482011744843223042-review-r363.md`、`797119718477991936-review-r363.md`；新增裁切 `1482011744843223042-r363-crop-grass4x.png` / `-crop-cliff4x.png`（ViewImage 实看）。`src/` 本轮**零改动**，未 commit。

## 三·362、第 362 轮（补记：r362 只写了 CHANGELOG 与 progress，没进本节）→ **账不动（done 247 / partial 1）**：瀑布凹口拱顶压到崖唇下方 0.18（`NOTCH_UP` 改有符号 +0.12→−0.18，本轮唯一 src 改动）+ battle.js 族腐化复核 3 条；顺带收口口径 213 第 2 次复发的两支过期断言（`waterfall-curtain.mjs` 判 `count===6`、`badnorth-falls-browser` 判 `count*6`，实测每帘 72/24 顶点）

## 三·361、第 361 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 按规则取 **B 类 1 组** = `next[0]④` 腐化续批四条：`1063115611289645057`（vegetation）/ `821321422140309504` + `821680056514781186`（battle.js 单位软影）/ `816743289500106752`（battle-navigation 列队））→ **账不动（done 247 / partial 1）；四条 done 的引用测试全部复跑，机制一条没腐化，漂移逐条落数字**

- **取组依据**：`lock status` **IDLE** → `:8769/index.html` **200**（serve.py etime 5h30m，未满 6h，未重启）→ `lock start r361-0210`；队列 **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、A 行 0 ⇒ **A 类已吃干净**，按规则取 B 类 1 组。组源 `tools/evidence-rot-r351.mjs --since=72`（候选 150 / 近期 106，榜首即这四条）。
- **先核实再动手**：四条 `where` 指向的模块均用 `grep -n` 落地核对（`vegetation.js#refresh` 617 / `capKind` 629 / `stats.byKind` 951 行号未变；`unit-shadow.js` / `unit-shadow-batch.js` / `battle.js:70` 仍在；`battle-navigation.js#move` / `battle.js#step` / `battle-c01.js#columnStats` 仍在），再跑引用测试，最后才写证据。
- **① `1063115611289645057`（593f · 坡面草）**：6 张联系表全看。片内一镜到底：台面中央空、草只在台地过渡带与沿口一线成簇，f0230 下压到近俯视后能读到「坡面下缘更密」。`slope-grass-pixels-browser` **11/11 PASS**（坡面 cover 3.13/8.35/19.64/23.57%，中位 14.00%；平地 4 格全 0；计数 2.4812 vs 0.049），`slope-grass-layer-split-browser` **14/14 PASS**（重叠 0/0.008、团/千像素 39.0×、只关灌木坡面仍 3.52/9.92%）。与 r308/r318 差 ≤1%（中位 13.49→14.00、9.67→9.63）⇒ **未腐化**。
- **② `821321422140309504`（315f）+ ③ `821680056514781186`（763f）（同一套单位接触软影）**：4 张 + 8 张联系表全看。片内灰白体素地形两队对撞，人群下方是**随队形移动、相邻两团并成一片**的软暗区（8216 还可见暗带贴着踏面折成阶梯）。`battle-unit-shadow-browser` **PASS**：`count 24 = live 24`、`pieces 52 / multiCell 19`、`drawRange 1083`、开/关差分 **8520px**、压暗 **21.14 级**、噪声 **0**、回位 **0**、`?unitShadows=0` → `count 0`；`unit-shadow.mjs` / `unit-shadow-continuity.mjs` PASS（quad 跨格 9537 帧 / 楼梯 187、mixed 10150 / 444）。与 r131（9228px / 21.07 级 / drawRange 1077）差 ≤8% ⇒ **读数抖动，机制未腐化**。
- **④ `816743289500106752`（431f · 成列行进）**：5 张联系表全看（长蛇队形、拐角收紧、跨层竖列、末尾补成队列）。`column-march-browser` **16/16**：gap p50 0.196 / p90 0.23（2046 样本）、跨层竖列 **62** 对、拐角均速 **0.816** vs 直段 1.000、到位 4×2 **8/8 maxErr 0.030**、`slides 3113 / crawls 0 / stuck 0`；`battle-c01.mjs`、`navigation.mjs` PASS。**唯一漂移**：引导点 123→**126**、拐角 21→**26**（生成参数演化，判据 n>12 / p50 0.10–0.20 / p90<0.26 全过）。
- **方法记一条（口径 217）**：腐化巡检的「模块 mtime 漂移」只是**嫌疑**，定罪必须复跑引用测试；本轮四条全是**假阳性**（mtime 都指向 `src/core/grid.js` / `src/badnorth/battle.js` 的大改，但四条片子走的是这些文件里**没被动过的那几个函数**）。反过来，真腐化（r330/r357/r360 那三例）症状都是**引用测试变红**，不是模块变新。
- **仍缺**：① `1459` 补丁缝（C，等拍板：唯一出路是生成期切补丁先对齐边再换基）；② 碰撞面 `rec.walls.q` 内收 0.0252 wu（等拍板）；③ 四项拍板（`1459` 相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布凹口几何）；④ 腐化续批下一批：`946660607008403456`（battle.js 125h）/ `1007587828992266240`（battle.js 118h）/ `1022573208590057472` 之外的 battle 族尚未复跑者。
- 证据：`artifacts/coverage/1063115611289645057-review-r361.md`、`821321422140309504-review-r361.md`、`821680056514781186-review-r361.md`、`816743289500106752-review-r361.md`；截图 `battle-unit-shadow-r361-crop-on2.png` / `-crop-off.png`（2× 裁切 A/B，ViewImage 实看）、`column-arrive-r174.png`、`column-march-r174.png`、`slope-grass-pixels-r308-{slope,grass}.png`。`src/` 本轮**零改动**，未 commit。

## 三·359、第 359 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 **B 类 1 组** = `next[0]④` 腐化续批三条：`1384958097542819845` / `1022573208590057472` / `781957658597269506`）→ **账不动（done 247 / partial 1）；但一条 done 挂着的「不可复核的运行验收」被换成了真能跑的**

- **取组依据**：`lock status` **IDLE** → `:8769` **200**（serve.py 4h04m，未满 6h）→ `sleep 0` → `lock start 2026-11-30T00:50`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `grep -c '| **A** |'` = 35（全是叙述文字）⇒ **A 行 0**。收工 `queue --write`（0 条）+ audit「账实相符」+ `lock end`（IDLE）。
- **组 1（腐化续批 · 3 条）**：
  - `1384958097542819845`（679f 拓扑直线/手柄/连刷）：`topoline.mjs` 1254 走法、`game-ui-c06.mjs` lines 1200/loops 28、`topoline-pad-drag-browser` **ALL PASS 22 条**；**读数漂移** 直线层开/关差分 3545 → **7144px**（网格参数累计演化，判据未触发）⇒ 机制未漂，维持 done。
  - `1022573208590057472`（1114f 近战手感）：`melee-feel-browser` **PASS**（100mm 扣血压开 / 血滴 8 点 / soak 0.33 / 血斑 +10 / 尸体 ok）⇒ 未漂。
  - `781957658597269506`（109f 黄色薄台/柱/梯）：**查出真缺口 = 可复核性**。旧 note 写「浏览器端到端 `TigerMessenger/tests/thin-platform-climb-browser.mjs`（run-1795511210830）」，但该文件与 `artifacts/thin-platform-climb-e2e/` **全仓已不存在**（`simulateWalk` 零命中）；全仓扫 285 条 reviewEvidence 引用的 `tests/` 路径，**只此一条缺失**。且 `climb-route`/`thin-platform` **零页面入口** ⇒ 这句话此前无法复核。
    - 补 **`climb-ledge.html`**（共享 World + 1 层走廊 + 4 层台地 + 壁腰第 3 层悬空檐；轨迹按场景相机投影到页面 2D 层，勾选框做薄檐 A/B）+ **重写 `tests/climb-ledge-browser.cjs`**：薄檐 1 格/檐片 1/挂壁 2、路线 51 点 `cost 15.111`、**首梯 rise2 thin=true supportDepth=1** + 二梯 rise1 实壁、`y 0.5→2.0`、攀爬 18 点、覆盖层墨 1754px 且重画噪声 0、同夹具重建读数一字不差、**关薄檐 `reason=no-route`/`points=0`**。
    - 口径 **216**：`record-review` 只校验证据文件**存在**，不校验证据里**引用**的测试还在 —— 「运行验收」这句话的落点是 `tests/` 下的文件，文件没了那句话就是空头承诺。已把判据并进 `coverage-audit.mjs`（`testRefMissing`，同处 ±90 字符内明写「不存在/已消失/不可复核」的豁免，否则纠错稿会被二次误报）。
- **仍缺**：① `1459` 补丁缝（C，等拍板）；② 碰撞面 `rec.walls.q` 内收 0.0252 wu（等拍板）；③ 四项拍板（1459 相位 / 灌木 w / `u.brace` / 瀑布凹口）；④ 下一批腐化：`959752525867036672` / `1007587812462530561` / `816748103193817088`。
- 证据：`artifacts/coverage/781957658597269506-review-r359.md`、截图 `climb-ledge-route-r359.png` / `climb-ledge-route-off-r359.png`（均 ViewImage 实看）。未 commit。

## 三·357、第 357 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 **B 类 1 组** = `next[0]④` 腐化续批的 `shape.js` 两条 `1670725072540106755` / `1670720537662836736`）→ **账不动（done 247 / partial 1）；但一条 done 挂着的红灯被收掉：`hierarchy-edge-classes` 近景蓝像素 0 → 33**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h17m）→ `pmset` sleep **0** → `lock start 00:03`；队列 **0 条**（285/285），账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、A 行 0 ⇒ 按规则取 B 类 1 组（本轮只做 1 组）。选的是 `tools/evidence-rot-r351.mjs --since=72` 里 `shape.js` 两条（drift 185.2h / 184.1h，模块 8.8h 前改）。
- **先核实（复跑引用测试）**：`hierarchy-edge-classes-browser.cjs` **变红** —— `AssertionError: 近景里蓝色材质边界像素 0`（前面的逐类重算、rank 不变量、整岛 A/B 全过）。⇒ 这不是「缺证据」，是**判据腐化**。
- **病根（只读探针 `tools/probe-mat-border-r357.cjs`）**：`focusMat()` 拿「第一个 rank=material 的顶点」当相机 target（id 661，−3.796/−4.838），而**画出来的**蓝段在 (4.972,0.54,2.030)–(5.128,0.54,1.633)，相距 **11.4 wu**、投影 NDC y **16.07/16.70** 完全出框。原因是 `edgeClass` 优先级 钉住 > 崖顶/崖脚 > 材质：顶点 661/793 虽 rank=material，所在边被判成硬边/模块边界，蓝色没画在那儿。**机制没坏，取点坏了。**
- **改法（`src/` 零改动）**：① `hierarchy.html` 由画出的蓝段缓冲取**最长一段中点**作 `matAnchor`，`focusMat()` 优先推过去（dist 5 / pitch .8），无蓝段退回旧口径；暴露 `window.hierarchyClasses.matAnchor()`。② `tests/hierarchy-edge-classes-browser.cjs` D 段加结构判据「相机 target 必须逐位等于蓝段中点」—— 以后不会再靠「碰巧有 material 顶点在视野里」过关。
- **验收**：`hierarchy-edge-classes-browser` **PASS**（matAb blue **0 → 33px**、整岛 ink 黑 2790/红 8675/蓝 7、noise 0/0、结构判据过）；`hierarchy-three-modes-browser` **exit 0**（kink 73.14/77.93/65.65、drift 0/13.85/9.90、samples 16709）；`hierarchy-browser` **exit 0**；`island-build-reel-browser` **PASS**（4 轮 6943/5176/5603/3861，与 r356 一字不差）。截图 `artifacts/coverage/hierarchy-edge-classes-r167-mat-on.png` ViewImage 实看（近景落在蓝段所在岸线，红/黑同屏）。
- **读数腐化如实记**：本页现在**蓝段 1 条 / 材质输入 17 对**（r167 记 5 条 / 11 对），三档转角 **73.14/77.93/65.65 · 漂移 0/13.85/9.90**（r166 记 71.80→61.03、0/12.84/12.24）。证据之后改过的模块是 `src/core/grid.js`（12.2h）与 `src/terrain/shape.js`（8.8h）⇒ 岛与分级重算，不是机制丢失（17 对里 6 对 free/free、3 对 cliff/cliff、6 对一端 cliff 一端 material，全被更高的 `ord` 优先吞掉）。两条保持 `done`，note 写清「不声称与原片三角网等价、蓝段强度弱于 r167」。
- **口径 215**：**近景/取点类判据必须绑在「画出来的几何」上，不许绑在「分类结果里的第一个对象」上** —— 分类与绘制之间隔着优先级（钉住 > 崖顶 > 崖脚 > 材质）与只取顶面边的过滤，第一个 rank=X 的点完全可能离 X 的可见几何十几世界单位。凡「把相机推到 X」的入口，锚点一律从**绘制缓冲**取。
- **账**：`record-review` 两条（102 帧、164 帧，`done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`queue --write` 0 条；`lock end` → IDLE。
- **下一轮建议**：① 拍板四项不变（`1459` 相位 / 灌木带宽 `w≈0.24` / `u.brace` / 瀑布凹口）；② 碰撞记录面内收 0.0252 wu（需拍板）；③ 腐化续批继续 `--since=72`：下一条真候选换成 `src/core/grid.js`（12.2h）下的 `1147881669350891521`（drift 462h）/ `1302686201401442309`（288h）/ `1447494168448753667`（284h）；④ 门禁按本轮改动的 `hierarchy.html` 筛子集复跑。

## 三·356、第 356 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 **B 类 1 组** = `next[0]④`「`rec.walls.q` 是直棱、墙面是弯」+ `next[0]②`「`soft-shadow-browser` 漏跑」，同一模块合一）→ **账不动（done 247 / partial 1）；但线稿层的真差额被补掉：弦-弯差 max 0.026072 wu → 0**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h46m，未满 6h）→ `pmset` sleep **0** → `lock start 23:32`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 吃完，按规则取 B 类 1 组（本轮只做 1 组）。
- **先核实（`tools/probe-walls-chord-r356.cjs`，只读，mixed/quad）**：`q` 四角与 `shape.at(a/b, lv-1/lv)` **逐位相等**（888/888、1198/1198，worst 0）⇒ 不是边号/记录错位。弦-弯差 mixed p50 **0.002256** / p90 **0.016068** / max **0.028870**、quad p50 **0.001607** / max **0.028018** wu（最坏 **5.8% 层高**）；记录 quad 中心 vs 画出曲面中点最坏 **0.025213 / 0.021298**；面积账 chord **高 0.19–0.20%**。
- **r355 的推断一半被证伪**：**竖棱不需要中点** —— `edgeAt(…, t=0/1)` 层间线性，角列笔直（层中点偏差 **0**，< 1e-6）。若照 r355 写「竖棱也浮在曲面外」去补中点，等于把线性角列掰成曲线（口径 214）。
- **改法（2 个 src 文件）**：① `terrainmesh.js` 陡崖支路 `rec.walls.push({…, rq:[r0,r1]})`（与 `w.quad` 同批数组）；`q` 一字不动（碰撞 `cut()`/面积账零影响，口径 212/213）。② `terrain-strokes-c09.js#surfaceSegments` 默认按 `rq` 每行两段，`chord:true` 旧口径 A/B；软坡/填充墙无 `rq` ⇒ 落四角。
- **验收**：新测 `tests/terrain-strata-surface-browser.cjs` **PASS**（875 曲面墙全有 rq；3635 vs 2236 段；offBent **0** / offChord **0** 对世界网格顶点缓冲；sag p50 0.001197/max 0.026072；colSagMax **0**；0 console error）；`c09-terrain-d` **PASS**（判据收进 rq 点、未放松）、`terrain-rim-bend` **PASS**（沿口 2578/1900 段一字不变）、`island-build-reel-browser` **PASS**（线段 6943/5176/5603/3861、累积 52→1485→3763→5176）、`soft-slope-cliff-browser` **ALL PASS 45 条**、`soft-shadow-browser` **PASS**（r355 漏跑支；pcf midPx 90→541）。截图 `artifacts/coverage/strata-curve-r356-reel.png` 实看。
- **账**：`record-review` 一条（`1579474420749725696` 454f `done --impl 1 --runtime 1`）→ **285/285**、`{done 247, ref 15, na 22, partial 1}`；`queue --write` 0 条；`lock end` → IDLE。
- **下一轮建议**：① 拍板四项不变（`1459` 相位 / 灌木带宽 `w≈0.24` / `u.brace` / 瀑布凹口）；② 新量到：碰撞记录面比曲面**内收** 0.0252 wu（>r344 的 1.5cm 容差）—— 让 `cut()` 也走弯行属**碰撞语义改动，需拍板**；③ 腐化续批按 `--since=72`（真候选是 8.3h 前改的 `shape.js` 两条 `1670725072540106755` / `1670720537662836736`，榜首 `1707497006640365880` drift 0.2h 属噪声）。

## 三·354、第 354 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 A/B 类可收口项 = r352 降级、r353 修了一半的 `1447488323845509121` 656f 软坡崖 → 取 **B 类 1 组**）→ **✔ 已收口（partial 1 → done）**：账 done 246→247 / partial 2→1

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 1h28m，未满 6h）→ `pmset` sleep **0** → `lock start 22:15`；`--take 4` **0 条**（285/285）、账面 `{done 246, ref 15, na 22, partial 2}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 类吃干净，按规则取 **B 类 1 组**。
- **先核实（口径「先量再动手」）**：r353 说「quad 侧另有来源」但没量出是谁，且它留的「mixed 2 条 = 只焊一角把最低层带拉成零高」是**推断**。新探针 `tools/probe-cliff-walls-r354.cjs` 导出同一 World 两档的**完整 `cell:edge → 块数` 表**逐键相减（第一版按 `c.id<o.id` 枚举，块数记到下方格 ⇒ 假差异，已修正），得 mixed `{0→1:5, 1→0:95(=seamless), 2→0:2}`、quad `{0→1:5, 1→0:158, 1→2:2, 2→3:2, 2→4:1}`；再用 `probe-cliff-cells-r354b.cjs` 把 7 条换档边逐 lv 复算 ⇒ **零高层带不是原因，两个方向都出在软坡支路丢了曝光判据**：`1930:1`(g6/og6)、`372:2`(g5/og6) 邻格 4/5 层是洞 → `og>=g` 直接 `continue` 把洞口墙吞掉（2→0，里侧开口）；`1059:0`/`2513:1`/`51:0` 等本格该层不是岩（洞腔）→ 拉伸层不看 `isRock` 白补一块（升档）。
- **改法（`src/terrain/terrainmesh.js#altered`，两处）**：① `og>=g` 早退前补洞口墙循环 `lv=1..min(og,g)`，判据与陡崖支路逐字同（`isRock(c,lv) && !solid(o,lv)`）；② 拉伸层加 `lv<g && !isRock(c,lv) → continue`（顶层不套，顶面材质可以是沙/土）。判据侧只动量具：quad 的 1 层墙算式补 `−fill`（mixed 一直有、quad 漏了），焊死率 0.9 标量换成 `≥0.8 且 cliffHorizontal===0` 成对（0.976 是 r151 崖正被熔掉时量的，两者互斥；0.851 是一扇一高的上界）。
- **读数**：mixed `120/32/24 → 120/32/24`、quad `147/49/28 → 147/49/28`（**≥2 层崖墙逐档一字不差**）；1 层墙 448→358（=95−5）、621→468（=158−5）；`cliffHorizontal` 双档 0；斜面 0→65.5 m²、墙面 237.9→213.1 m²、台地线 603→508。
- **验收**：`tests/soft-slope-cliff-browser.cjs` **ALL PASS 45 条**（r354 前 FAIL 4）、0 console/page error、像素 A/B 41504px、噪声 0；回归 `terrain-burial-skirt` / `terrace-edges` / `terrain-burial` / `cage-sample` / `terrain-burial-skirt-browser` / `terrace-edges-browser` **6/6 PASS**（`terrace-edges-browser` 自 r351 换判据后首次全绿）。
- **口径 210**：**软坡支路必须在「洞口/洞腔」上退化成陡崖支路** —— 顶点一旦被焊就整条边切到 `og+1..g` 那套层范围，它隐含「邻格实心到 og」；凡按邻格层号决定画几层的分支，都要再问一句「邻格这一层真是实心的吗」。**口径 211**：同一支测试里两个网格的同一判据必须逐字同式（quad 漏 `−fill` 让「假缺口」活了三年）。
- **账**：`record-review` 一条 `--status done --impl 1 --runtime 1 --native 0,160,510,655` → **285/285**、`{done 247, ref 15, na 22, partial 1}`；`queue --write` 0 条；`lock end` → IDLE。未 commit、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮建议**：① 全仓只剩 `1459169210752507904`（补丁缝，定案 C：唯一出路是改 `patchLatticeBlocks` 分组前提，**需拍板**）；② 腐化续批按 `tools/evidence-rot-r351.mjs --since=72` 重排后取榜首（本轮改了 `terrainmesh.js`，terrainmesh 系旧片会再上榜首，建议先跑 `terrain-burial-*` / `terrace-*` 之外的 `soft-normals` / `soft-shadow` 两支）；③ `1459` 生成期相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布凹口几何 四条拍板项；④ r353 记的 `terrain-strokes-c09.js:25` 沿口线顶点 id 化。



## 三·350、第 350 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 **B 类 1 组** = r348 降级、r349 钉到函数级的 `1584623053061099520` 453f 拼接）→ **✔ 已收口（partial 1 → done）**：账 done 246→247 / partial 2→1

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 4h22m，未满 6h）→ `pmset` sleep **0** → `lock start 19:45`；`--take 4` **0 条**（285/285）、账面 `{done 246, ref 15, na 22, partial 2}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行 ⇒ A 类吃干净，按规则取 **B 类 1 组**（本轮只做 1 组）。
- **先核实（口径「先量再动手」）**：r349 说「页面世界没有一块装得下 R 的平地」只有单点证据。新建只读探针 `tools/probe-splice-flatdisk-r350.cjs` 对 `?scene=terrain&grid=mixed` **2023 格全量**扫「同层平顶圆」：最大 **1.26 格**（次 1.11 / 1.07 / 1.05 / 0.98），而 `prepareFootprintSplices` 的收集半径 `R = 半对角 0.97 + 3 = 3.97` ⇒ **整片世界不存在能装下这个圆的位置**，「loop 32 touches poly」是世界的账，不是算法的账。
- **组 1 `1584623053061099520`（453f · splice houses into the terrain … yellow lines rotating around the verts）→ done**。5 张联系表 + 原尺寸 0340（另 3× 裁切看烟囱）全看。两处改法：
  - ① `splice-c09.html` 新增 fixture **`makePad()` 自造硬顶台地**（`?pad=0` 关 / `?padR=` 调半径）：台地心 = 四邻皆陆地里「最高 + 离岛心最近」的一格，半径 4.6 内 `world.fill(cell,G,{rock:true})` 到同层并清河道/墙色；之后仍是**同一条** `spliceFootprintsC09 → terrainmesh → prepare → spliceFootprint → emit` 管线（无短路），`w.softTops=false`（r348）保留。mixed：277 格 @ 第 8 层（抬 248 / 削 3 / 吞水 0）；quad：322 格 @ 第 6 层（169 / 56 / 0）。
  - ② **「黄屋顶」旧账是口径错，不是美术残差**：旧 note/证据连写「黄屋顶」，实现却是 `BUILD.roof='#e07a52'`（暖橙，属另一条片子 1197909675443916803）。frame-0340 取样主屋面 **(251,233,107)=#fbe96b**、侧屋面 (255,228,105) ⇒ 新增 `BUILD.roofSplice` 只给拼接房用；并按 0340 放大确认的形制补**屋脊白烟囱**（骨架屋顶最高顶点落位，4 侧 + 1 顶盖，底面埋 0.10、高出脊 0.17，`it.chimney===false` 可关），`emit` 回执加 `chimney/ridgeY/chimneyTop`。
- **验收（`src/` 改 3 个文件：splice-polygon-c09.js / terrainmesh.js / palette.js）**：`tests/splice-polygon-c09-browser.cjs` **REAL_EXIT 0 双网格 PASS** —— mixed removed 43 / fresh 23 / kept 703 / areaCheck 0 / halfedgeErrors 0（= 底 0）/ euler 0 / boundaryLoops 2（= 底 1 + 占地洞）/ walk 150 / fanFull 17 / cellsHit 14 / ridgeY 4.6888 / chimneyTop 4.8588；quad removed 44 / fresh 26 / kept 956 / walk 154 / fanFull 20；A/B 中心裁切 **屋顶 66134 vs 0、墙 10011 vs 0**（关档同一机位只有草）。回归：`splice-polygon-c09-flat.mjs` PASS（kept 353 / removed 47 / areaCheck −2.2e-16）、`prefab-splice.mjs` EXIT 0、`terrain-burial-skirt-browser` PASS。`terrace-edges-browser` 红在 `cage projection mismatch` ⇒ **既有红**（r344/r345 cage 家族；本轮 palette 新键与 terrainmesh 的 `if (fpSpl)` 分支在该路径上走不到，`cage-c09.js`/`terrace-edges.js` 未动）。
- **口径 204（判据用）**：**像素族判据会跟着产品色号一起腐化**。旧 `isRoof` 写的是 `g < r-10`（暖橙族 r≫g），换成本片柠檬黄 #fbe96b 后亮面 r/g 都顶到 250 以上 ⇒ 屋顶像素**归零**、测试红在产品没坏的情况下。凡「按颜色族数像素」，判据要按**通道序关系**写（本片：`b < r-60 且 b < g-55`），并注明色号取样帧；换色号时先跑一次量具看计数是否归零。
- **口径 205（fixture 用）**：**fixture 只能改世界，不能改管线**。给实验页造平地时，允许 `world.fill()` 改地形（页面局部、可 `?pad=0` 关掉、读数进探针），但不许绕开 `prepare/splice/emit` 任何一段；判定仍由「同一支浏览器验收 + A/B 差分为 0 的关档」给。
- **账**：`record-review` 一条 `--status done --impl 1 --runtime 1 --native 0,80,160,300,340,392,452` → **285/285**、`{done 247, ref 15, na 22, partial 1}`；`queue --write` 0 条；`lock end` → IDLE。未 commit、未删 `artifacts/coverage/` 任何文件、未动 `REA-agent/` `REACode/` `.workbuddy/` `PIPELINE.md`。
- **下一轮建议**：① 全仓只剩 `1459169210752507904`（补丁缝，定案 C：填法/旋钮层已量死，唯一出路是改 `patchLatticeBlocks` 分组前提，**需拍板**）；② 拍板项清单：`1459` 生成期切补丁相位 / 灌木带宽 `w≈0.24` / `u.brace` 架矛朝向 / 瀑布凹口几何；③ 腐化续批按 `where` 二级路径重排（`next[51]` 起）；④ 门禁「按本轮 src 改动筛子集」（本轮改了 3 个 src 文件，建议只跑 splice + terrainmesh + palette 相关 6–8 支）。

## 三·348、第 348 轮（TOP 18 路径列 **18 行全 ✔**、`| **A** |` **0 行**、队列 0 条、`1459` 定案 C 待拍板 → 取 **表外 2 组**：`1584623053061099520`(453f 拼接) **查出真回归并降级**、`1696864977171189980`(502f blotch) 机制未漂）→ **账动了：done 247→246 / partial 1→2**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 3h11m，未满 6h）→ `pmset` sleep **0** → `lock start 2026-11-29T18:34`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行；全仓 partial 只有 `1459`（C，需拍板）⇒ 无组可收口，按 r338/r342/r346/r347 先例取 **腐化续批**（`next[10]` 点名的两条）。
- **组 1 `1584623053061099520`（453f·splice houses into the terrain）→ 从 done 降回 partial（真回归，两段链条）**：5 张联系表全看 + 原尺寸 `frame-0155/0240`。片中三件事（白框 = 6 点 1 凹口跨 4 格的占地轮廓、黄线绕顶点扇遍历、f0303 起黄顶房子）机制都在 `splice-polygon-c09.js`（文件自 11-11 未改）。但实测已不可达：① `src/world/scenes.js` **今天 09:11** 把 `scene=terrain` 改成 `softSlopes+softRelax+setback2+shoreSoft4+riverRelax+gateSteps2+steepen1.5` 且 `world.softTops=true`（未提交），而 `prepareFootprintSplices` 的前提是「同层平顶」（文件头第 19 行）→ 软顶档 `return null`，实验页**静默**变成 `{off:true}`（无 items / 无 errors / `#stats` 只写 grid）；② 页面显式关软顶后 prepare 开始跑，但报 `footprint not enclosed by mesh (off plateau / mesh hole)` —— 新探针 `tools/probe-splice-plateau-r348.cjs` 统计：mixed 全岛仅 **4 个** 2 环同层平台（`cover` 24–65 格、`bad` 143–177 格）、quad **12 个**（`bad` 153–212 格），占地半径 +3 的收集圈（R=3.97）在任何候选上都压到别层 ⇒ 1.6×1.1 的凹多边形**无处可落**。
- **组 1 改法（`src/` 零改动）**：`splice-c09.html` 的 `apply()` 显式 `w.softTops=false`（片内就是方块台地；`?soft=1` 保留软顶以演示「软顶档不工作」），并把 `softTops`/`reason` 写进 `window.__c09splice`，**消灭静默 null**；新增只读探针 `tools/probe-splice-r348.cjs`（打印探针对象 + `footprintSplicesC09` 形状 + 层高直方图）与 `tools/probe-splice-plateau-r348.cjs`（逐平台算 R 覆盖账）。验收：`tests/splice-polygon-c09-browser.cjs` **仍红**（改前红在 `ok=undefined`、改后红在 prepare errors）⇒ 按口径「没跑过运行验收不许 done」**降级 partial**。
- **组 2 `1696864977171189980`（502f·blotch 崖肩停色）→ 机制未漂，维持 done**：6 张联系表全看（sheet-05 只有 f0500–0501）。顶面米黄/淡绿大斑「更大更少」、到崖肩**整齐停住**、凹角不越界、崖壁纯米白不渗色、裙边与沉积线两层独立色；两段纯黑（0059–0062 / 0283–0287）= 换版本黑场（与 r172 记的 0284–0287 同段）。复跑 `blotch-atlas.mjs`（cover .41 / crossings 6 / rim 249）、`blotch-judge-style.mjs`（两路移植 + 共享 World 两侧 238 点逐位同）、`blotch-tongue.mjs`（rim 147/285）、`blotch-tone.mjs`（**20/20**）、`blotch-atlas-rim-browser`（**PASS**）全绿。
- **新口径 201（记账/回归用）**：**「模块在」≠「场景里还能用」** —— `world.softTops` 这类全局档位会让按设计返回 `null` 的模块**静默失效**，而页面探针若只写 `{off:true}` 就再也看不出原因。凡「模块自带前置闸门」的实验页，探针必须输出**闸门名 + reason**；凡「场景档默认值」被改（`scenes.js`），当天就要跑一遍依赖整数层硬顶的实验页。
- **账**：`record-review` 两条 → **285/285**、`{done 246, ref 15, na 22, partial 2}`（`1584623053061099520` 降级、`1696864977171189980` 重记 evidence/note 仍 done）；`coverage-audit` 账实相符；`queue --write` 0 条；`lock end` → IDLE。未 commit。
- **下一轮建议**：① `1584623053061099520` 的出路二选一（**拍板**）：给实验页换「大平台硬顶世界」（新建 scene 或页面自造一块平地，半轮）/ 让 splice 支持软顶（逐顶点 y，机制级 1 轮）；② `next[10]` 腐化续批只剩 `1246074663546916873`（+1.1h）；③ `scenes.js` 09:11 那批改动还牵动别的「整数层」实验页，建议按口径 201 扫一遍 `?scene=terrain` 的页面入口；④ `1459` / `u.brace` / 灌木带宽 `w≈0.24` 三条仍等拍板。

## 三·346、第 346 轮（TOP 18 路径列 **18 行全 ✔ 已收口**、`| **A** |` **0 行**、队列 0 条、唯一 partial `1459` 定案 C 待拍板 → 取 **表外 A 型 2 组**：`next[59]` `cage-browser.cjs` 过期判据 + `next[60]` 沿口线「两段半条边」）→ **账不动（done 247 / partial 1）；两条都是「判据 vs 记录语义」问题，`src/` 零改动**

- **取组依据**：`lock status` **IDLE**（0）→ `:8769/index.html` **200**（serve.py etime 2h02m）→ `pmset` sleep **0** → `lock start 2026-11-29T17:26`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` 0 行；B 唯一 `1459` 已在 r336 量死（填法五条路耗尽、全岛统一基证伪、唯一出路是改 `patchLatticeBlocks` 分组前提 = 整轮级需拍板）⇒ 按 r338/r342/r344 先例取表外 A 型。
- **组 1 先核实（只读探针 `tools/probe-cage-at-r346.cjs`）**：`shape.at` 分数层线性残差 mixed **0.016225** / quad **0.016979**（最大处在 lv 8.7 vid 428 / lv 4.7 vid 1476）；`continuous` vs `legacy` 顶点差 **0.088782 / 0.074583**，差值**全落在 X 分量**（水平收分），y 分量 << 1e-9；两档顶点数 26904/26904、40113/40113 相同。⇒ 旧断言（`error<1e-9` + `geometryError<1e-6`）在测「产品从没承诺过的事」。
- **组 1 改法**（只改 `tests/cage-browser.cjs`）：拆成 ①`linearResidual ∈ (0.01, 0.05)` ②`fractionalCalls > 0` ③`vertexCountEqual` ④`geometryError ∈ (0.01, 0.5)`，并在断言前写明旧判据为何是过期前提。**改前 AssertionError（15s）→ 改后 EXIT 0**（0.016225/0.088782/true；quad 0.016979/0.074583/true；scrub error 0、拖高度不重建地形、snapshot 逐字节不变）；同族回归 `c09-terrain-d` **PASS**。
- **组 2 先核实（新测 `tests/terrain-rim-bend.mjs`，双网格夹具）**：`terrainmesh.js:289-290` 弯边推**两条**记录 `[ctr, J, M]` / `[ctr, M, K]`、直边一条 `[ctr, J, K]` ⇒ `t[1]→t[2]` 语义统一；quad tops **3512** → 沿口 **2578** 段（去重吸收 934 段，全是跨格同层共边的**整条**边）、弯边 **568**（各 2 段）、直边 2376（各 1 段）、**半段合计 3512 = 记录数**、缺口 **0.00e+0**、重复 0、端点不在实际顶点 0；mixed 2484 → 1900、弯边 435、缺口 0、重复 0。正对照：按弦画会差 **0.003154 / 0.002763**。⇒ **r343/r345 挂的「疑似重复/缺口」证伪，`src/` 不改**。
- **新口径 198**：**「线性插值误差 < ε」判据在连续档上必红**。判「层间有没有弯」要用「残差 > 下限」；判「两档是不是同一张网」先问「两档的取样层是不是同一层」（`shape.continuous` 只换取样层、不换插值）。同族第三次（197 = 注释断言上游线性 / 198 = 判据断言上游线性）。
- **账**：无 status 变更 ⇒ 未调 `record-review`；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` 账实相符。未 commit。
- **下一轮建议**：① `1459` 仍等拍板（整仓最后 1 条 partial，**定案 C**：填法/旋钮层已量死，唯一出路改生成期分组前提）；② 同型像素判据待查 `next[58]`（`shrub-wide-band` / `slope-grass-pixels` / `grid-thick`）；③ 腐化续批 `1178731576982724611`(+18.8h) / `1246074663546916873` / `1670790425232175108`(+229h)。

## 三·344、第 344 轮（TOP 18 路径列 **18 行全 ✔ 已收口**、`| **A** |` 0 行、队列 0 条、唯一 partial `1459` 挂拍板 → 按规则取 **B 类 1 组** = `next[1]` r343 留的最后一支既有红 `c09-terrain-d`）→ **账不动（done 247 / partial 1）；红是真几何差：`cage-c09` 的墙口径还是「at() 层间 Catmull-Rom」，而画出来/被切的墙层间线性，差 2.1 cm ⇒ 修后 maxDev 0.01557 → 4.44e-16**

- **取组依据**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 54m）→ `pmset` sleep **0** → `lock start 2026-11-29T16:18`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 空；B 唯一 `1459` 仍挂拍板 ⇒ 落到 `next[1]`（r343 自己写的「只剩 `c09-terrain-d`」）。
- **先核实再动手（探针 `tools/probe-cage-wall-r344{,b}.mjs`，只读）**：整数切面上 `at()` 与 `edgeAt(…,0)` **逐位相同**（差 0）⇒ 不是角点错、不是 EM 错槽；差全在**层间** —— `at()` 用 `shape.js:162-166` 的 Catmull-Rom，墙每层用 `edgeAt` 的 s 线性，纯竖向项 quad **0.01768** / mixed **0.02100**。`cage-c09.js` 文件头那句「at 是相邻切面线性插值」是过期前提（与 r343 三条同源，第二次撞同一族）。
- **改法（`src/terrain/cage-c09.js`，本轮唯一改动源文件）**：新增 `cornerAt()`（角点走 `edgeAt(…,0)`、无则退回 `at()`）；`cageWallPoint` 用「角点线性 + 平面内取弦」；`cageSlice`、`cageCollider.wallsAt` 的 p/q 同步。平面内**仍取弦**：画出来的墙在层肩按 M 横分两片，`terrain-collide.cut()` 只按四角取弦（差 ≤1.5 cm），先按 `edgeAt(t=u)` 过 M 时 mixed 反而红到 0.01670，已回退 —— 碰撞必须和 `cut()` 同一张面。
- **读数**：`tests/c09-terrain-d.mjs` **FAIL 0.01557287 → PASS**（quad/mixed `maxDev 4.44e-16`、`cageWallMatch 360/360`、`pushOut 60/60`、`agree 60/60`）。A/B（临时换 HEAD 版跑完原样恢复）：HEAD 下 `cage-deform-browser` 本来就**红**在 `mixed maxDev 0.01547`；本轮该断言 **→ 0 通过**，红往下走一层到 `quad: terrain-collide 认为推出位置仍在岩石内`。
- **新查出的缺口（下一轮第一条，B 类）**：页面探针 `window.cageProbe` 原始读数 quad = `contacts 0 / clearance 0.23751 / agreeClearance 0.07955 / agreeInside true` ⇒ `pushOut` 空转。真因：`cageCollider.wallsAt` 只按 `isRock(c,lv) && !isRock(o,lv)` 出墙，**不建模 `terrainmesh.js:122-151` 的 `altered` 软坡拉伸墙**（那种墙的 y 跨 `og·L → soft.y`、`fill` 为 undefined，在 `surf.walls` 里与普通墙同形）⇒ 软坡格「有画出来的墙、没有 cage 墙」。
- **新口径 197**：模块文件头写的「上游函数是线性插值」这类**前提声明会单独腐化** —— 上游改插值（CR/样条）后，调用方注释仍写着旧前提、读数悄悄漂 2 cm，且下游判据（`maxDev < 1e-9`）只在**换口径那一轮**才红。改 `shape.at`/`edgeAt` 一类基础插值时，先 grep 谁在注释里断言它们是线性。
- **账**：无 status 变更 ⇒ 未调 `record-review`；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**。未 commit。
- **下一轮建议**：① 软坡墙进 `cageCollider`（两条候选：墙集改由 `surf.walls` 供给 / 导出 `altered`+`soft.y` 复刻 `span()`），修完 `cage-deform-browser` 应转绿；② `1459` 仍等拍板；③ 顺带复查其它「注释里断言上游线性」的模块（`cage-c09` 已中一次）。

## 三·342、第 342 轮（TOP 18 路径列 **18 行全 ✔ 已收口**、`| **A** |` 0 行、队列 0 条、唯一 partial `1459` 挂拍板 → 按规则取 **B 类 1 组** = `next[0]` r341 定位到函数级的门禁红 `overhang-soffit`）→ **账不动（done 247 / partial 1）；但门禁红被真正收掉了：真因是「EM 在 maxShift 钳制与 guard 之后才该写」，不是边号错位**

- **取组依据**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py 未满 6h 未重启）→ `pmset` sleep **0** → `lock start 2026-11-29T15:06`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 空；B 唯一 `1459` 仍挂「生成期切补丁相位需拍板」⇒ 按「A 空取 B、一次 1 组」落到 `next[0]`（r341 自己写的「先写最小用例再改」）。
- **先核实再动手（r341 的结论被部分推翻）**：r341 记「`shape.edgeAt(a,b,3,t)` 四条边全部返回**对面边**的中点」。本轮新写 `tests/shape-edgeat-mid.mjs`（混合岛 9 切面 241 条弯边，判「M 在 A→B 弦上的投影参数 ∈[0.35,0.65]」+「端点钉死」+「边表自洽」）后读数是 **112/241 条中点落在弦外**（最差 proj 偏离 0.605、垂距到 0.588 弦长）——**不是干净的 k→k+2 旋转**，而是「中量还停在旧位置」。逐条对表：`EM[0]` 落在对面边弦中点附近但残差 0.017–0.061（不是逐位相等）⇒ 边号没错位。
- **`tools/probe-edgeat-r342b.cjs` / `-node-r342{,c,d,e,f,g}.mjs` 七支只读探针换档**：单关 `guardCells` 112→83、单关 `contourAreaFloor` 112→112、形变全关 112→59、`guard+4c+形变` 全关仍 **29**；再用临时写入记录（已删）证明**写入时用的 a/b/u/w 全对**、但用 `at()` 复算 265/288 对不上 ⇒ 坐标在写 EM **之后**又变了。把 `X/Z` 全部写入点过一遍，只有两处：`shape.js:513` 的 `maxShift` 钳制与 `guardDeformation`。
- **改法（4d · `src/terrain/shape.js`）**：EM 的写入从 4b **整体挪到第 6 步之后**（新 `splineSlice` 标志保证只有跑过 4b 的切面才写），4c 里那段「提前重算 EM」删除；公式/邻居来源/`topSpline` 关档行为一律不变。新增只读读数 `api.edgeTable = {A,B,E,cellEdge,off}`。
- **读数**：`tests/shape-edgeat-mid.mjs` **badProj 112→0 / badPerp 12→0 / badEnd 0**（241 条弯边）；`overhang.html` 运行侧 6 切面 18 条弯边 `bad 0 / worstProjDev 0`。
- **门禁红收掉**：`overhang-soffit-browser`（r336–r341 连续记录红 `mixed slot blocked at level 3`）**PASS**，mixed/quad 双档 `tris 2 / area .2406/.1597 / inFrame 2 / darkUnder 1/.919 / diff 16385/16006 / noise 0`；柱槽 level3 正面首命中 **d 3.581/3.587 对柱心 3.772**（近壁在柱心**之前** 0.185–0.191），修前是 hit 3.858 = **越过柱心 0.086**。
- **回归**：引用 `shape.js` 的 21 支 node 测试全跑 = 17 PASS / 4 红，**4 红全用「EM 写回旧位置」A/B 判为既有红**（c09-terrain-d 0.01557287 新旧逐位相同、cage-sample 断言「边中点=直线插值」、soft-tops-collide 只断 X、terrace-final-bevel 0.524→**0.335** 本轮变好但仍超阈），判据一条没松。另：`soft-slopes-overhang` / `mirror-rock` / `terrace-profile` / `grid-patch-rigid(17)` / `grid-patch-square(20)` / `patch-seam-stitch(48)` / `gridpatch-multi` / `grid-patch-square-browser(22)` / `grid-patch-families-browser`（153 块 / 288 缝 / 抖动 14.99° 与 r341 逐值相同）/ `mirror-overhang-browser`（49s）全 PASS。
- **新口径 194**：**同一批坐标被「定稿后又改」时，由它派生的中间量（中点/法线/包围盒）必须放在最后一次写入之后算**；判据不许只看半径/距离（正多边形四条边中点半径逐位相同），要看方位角或「在 A→B 弦上的投影参数」——本轮 112 条中点半径全"正确"、位置全错。
- **账**：无 status 变更（`1671808851895627776` 维持 done）⇒ 仍走 `record-review` 重写 note/证据（303 帧校验过）；`update-learning-counts` **285/285**、`{done 247, ref 15, na 22, partial 1}` 不变；`coverage-audit` **账实相符**。新增 `tests/shape-edgeat-mid.mjs`、`tools/probe-edgeat-r342b.cjs`、`tools/probe-edgeat-node-r342{,c,d,e,f,g}.mjs`、`tools/shot-overhang-r342.cjs`、证据 `1671808851895627776-review-r342.md` + 截图 `overhang-pillar-r342.png`（ViewImage 实看）。
- **下一轮建议**：① 4 支既有红收口（`cage-sample` 的「直线插值」判据要改成「弯边端点+中点走廊」，`terrace-final-bevel` 0.335 已接近阈）；② 门禁在 `shape.js` 改动后要按「引用 shape 的支」复跑（别再整批 399 支）；③ `1459` 仍等拍板。

## 三·340、第 340 轮（TOP 18 路径列 **18 行全 ✔ 已收口**、`| **A** |` 0 行、队列 0 条、唯一 partial `1459` 挂拍板 → 按规则取 **B 类 1 组** = `next[0]` 门禁红 `overhang-soffit` `mixed slot blocked at level 3`）→ **账不动（done 247 / partial 1）；加了 4c 简单闭环面积下限（真缺陷，minRatio 0.0203 → 0.55），但门禁红仍在且**主因被推翻**：射线穿的那族薄片不是轮廓收缩出来的**

- **取组依据**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 04:13，未满 6h）→ `pmset` sleep **0** → `lock start 2026-11-29T13:40`；`--take 4` **0 条**（285/285）、账面 `{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、`| **A** |` **0 行** ⇒ A 空；队列 0 条 ⇒ 按「A 空取 B、一次 1 组」落到 `next[0]`（r339 自己写的「下一轮第一条」）。
- **先核实再动手**：r339 的根因是「`shape.js` 轮廓 Taubin 对孤立方柱无下限收缩 + 翻面」。读码确认该 slabs 的轮廓点确实只被**同级邻居**拉、闭环保留 → 一个 4 角闭环的 4 个角都被邻居质心（= 中心方向）拉，**没有任何下限**；`maxShift 0.24` 是**绝对**上限，与特征尺寸无关（0.57 宽的柱与 20 格宽的海岸拿同一个额度）。⇒ 假设成立，值得动码。
- **改法（4c · `src/terrain/shape.js`，新增 `contourAreaFloor`，默认 0.55）**：只对「每顶点恰好 2 个同级轮廓邻居」的**简单闭环**按面积钳底 —— 放回系数 `sqrt(floor·A0/A1)` 绕质心等比放回，有向面积**变号先镜像**；放回后把该环的 B 样条中点 `EM` 用新 `J` 重算（否则墙面会从新角点再凹回平滑位置）；分叉/带凹口的大轮廓（岛缘、半岛崖线）**不进此口径**，行为逐位不变。读数 `api.contourFloor = {loops, restored, minRatio, floor}`。
- **实测（`tools/probe-contour-floor-r340.cjs`，只读）**：`loops 7 / restored 5 / minRatio **0.0203**`（有一个简单闭环平滑后只剩 **2% 面积**，比 r339 估的更极端）；柱轮廓在 slice 2/3/4 由**半边 0.045–0.10** 回到 **整格 0.566**（= 关平滑档 0.57）；`edgeAt` 角点半径 0.334 / 边中 0.20–0.23。
- **门禁仍红，且主因被推翻**：`overhang-soffit-browser` 仍 `mixed slot blocked at level 3`，首命中 **3.858（clear −0.085）**；L3 近壁在 DoubleSide 下**仍在 r 0.093–0.145 而且法线朝内**。⇒ 射线穿的那族薄片**不是** contour 收缩产生的（轮廓已经整格宽），来自柱体内部另一条几何通路（`terrainmesh` 墙条/emission 细分）。已排除：容差（差 4.5–8.5cm 且反号）、轮廓收缩（已回整格）、材质 side（两个读数都留档）。**不涂绿、不改容差。**
- **回归**：`soft-slopes-overhang.mjs` / `mirror-rock.mjs` / `terrace-profile.mjs` 全 PASS；`mirror-overhang-browser` **PASS 50s**（8 方向镜像 seam 0、真 World 悬挑底面与连通性）；`waterfall-notch-browser` **FAIL ①（count=1 notchVerts=72）经 A/B 判为既有红** —— 把 `contourAreaFloor` 设 0 复跑**同一条红、读数逐位相同**（13904px / 716px / 1.10×），与本轮改动无关。主场景截图 `overhang-pillar-r340.png` ViewImage 实看：岛缘连续、无针状塌陷、无破面。
- **新口径 192**：改形变类代码前先问「这个上限是不是**绝对量**」——`maxShift` 这类绝对钳制对 1 格柱与 20 格海岸是同一个额度，等于对小特征不设防；下限要按**相对量**（面积比 / 特征尺寸）给。**193**：一处读数（轮廓已整格宽）与另一处读数（射线穿的是 0.09 薄片）**同时成立**就说明「这两件事不是同一条链路」，别再顺着同一个根因往下改；先用两条独立量具把链路切开。
- **下一轮建议**：① 查「柱体积内 r 0.09–0.145 那族朝内薄片」的出处（候选：`terrainmesh` 的墙条 `eP/at2` 与 `edgeMid` 两条通路对同一侧壁各画一次，一条走 J/M、一条走 lerp；或 `wallStrip` 的 `e` 外扩在不同 slice 上取错）；② 4c 收口后跑一次「简单闭环面积」的全场景审计（岛上应再无 <0.55 的环）；③ 队列仍 0 条，`1459` 仍挂拍板。

## 三·338、第 338 轮（TOP 18 路径列 **18 行全 ✔ 已收口**、`| **A** |` 0 行、队列 0 条、唯一 partial `1459` 已挂「切补丁相位需拍板」→ 表外 **A 型 2 组**：blotch 门禁家族 3 支复跑 + 腐化复核 2 条）→ **账不动（done 247 / partial 1）；查出 1 处真漂移（三角底图格线层 +165 段），不抬阈值、不降级**

- **取组依据**：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 3h05m）→ `lock start 2026-11-29T12:28`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 18/18 ✔、A 行 **0** ⇒ A 空；B 唯一 `1459` r336 已把「全岛共用正交基」证伪、只剩「切补丁相位」需拍板 ⇒ **本表内无可收口对象**（故路径列无改动、本节按惯例记明）。
- **组 1（A 型）· blotch 家族 3 支**：`blotch-atlas-matrix-browser` PASS 57.8s（r334 的 4 红为当次快照，世界在 r335 之后又重建过，同码复跑即绿、`noise 0`）；`blotch-judge-style.mjs` PASS（JS↔GLSL 同源未漂）。`blotch-soft-browser` 初跑红 0.59%：探针查明 `hardFrac`（相邻 >10/255 占比）**不尺度无关** —— soft 幅度 ±14%（43 级）、最细八度周期 ≈17px，排边框 8/16/32px 后仍 0.58% ⇒ 不是 AA 也不是退带；legacy 跳变少但成 **59px 平台**。改判据（`src/` 零改动）：`bandFrac`（平—跳—平）**1.83% vs 0.14%**、`runP90` **59 vs 9px** ⇒ PASS 29.9s。
- **组 2（A 型）· 腐化复核 2 条** `1670790425232175108` / `1447496205282549761`：腐化源 `grid.js +703` + `grid-wireframe.js +21` 都不改格线层；复跑 5 支，**两条独立测试同一判据同读数 `1893/576 = 3.286`（上限 3.1）**。算术判真假：576 陆地格边入射总量 **1728 < 1893**，越界 9.6% ⇒ **真漂移**，格线层至少多画 165 段。机制项全 PASS ⇒ 两片维持 done，根因未定位，**不抬阈值**（3.1→3.4 就是拿阈值换绿）。
- **落地**：`tests/blotch-soft-browser.cjs`（判据换结构量，原 5 条未松）、`tools/probe-blotch-soft-r338.cjs`（新量具）；证据 `artifacts/coverage/gate-drift-r338.md`、`evidence-rot-r338.md`，两条老片证据各追加 §r338。`src/` 零改动、`learn/data.js` 未动、未调 `record-review`（无 status 变更）。
- **新口径 190/191**：190 形态类判据不许用**单像素绝对跳变率**（随世界尺度合法变化），用「平—跳—平 占比 + 平台长度」并同时留绝对上限与判别力；191 腐化复核遇「两条片同判据同读数」先用**算术可行性**（`唯一段 ≤ 3×陆地格`）判真假，比反复重跑便宜、比调阈值诚实。
- **下一轮建议**：① 先定位三角底图格线层多出的 ≥165 段（两个候选：陆地格判定 `w.top(c)>0` 与格线取格集合不同源 / `setGridSurface(true)` 后端点 y 不同破坏去重键）；② `blotch-judge-style` 之外剩余 3 支按 r338 结构口径复跑（`blotch-tone-gpu-browser` 的绝对 hardFrac=0 口径是唯一还按单像素量的）；③ 腐化续批复核 `1482011744843223042` / `1246074663546916873`。

## 三·336、第 336 轮（TOP 18 路径列 **18 行全 ✔ 已收口**、`| **A** |` 0 行、队列 0 条 → 按规则取 **B 类 1 组** = 唯一 partial `1459169210752507904`：试「全岛共用一套正交基」**证伪**；另把 `overhang-soffit` 的假红按量测口径收掉）→ **账不动（done 247 / partial 1）**

- **A 类已吃干净**：本表 18 组路径列全部 `✔ 已收口`（最近一次是 r333 的 `[000]` 标定重定），故按「A 空则取 B、一次 1 组」落到唯一 partial。
- **`1459` 补丁缝**：r327 已量出「不动顶点时 217 条裂口的最优剖分 aspect 中位 20.03 / 厚度 0.17 格」⇒ 66 片针是区域形状必然、填法层无剩余。本轮只试生成期那条路里最便宜的一刀：`patchLatticeBlocks` 全岛共用最大块正交基 —— 块间朝向差 **65.39°**（四边族跨 0/30/60），硬统一后翻面 **685 格**、带宽 p50 **2.746→5.047**、针 **118→336** ⇒ **证伪并回滚**（`basis` 残留 0，`patch-seam-stitch` 48/0 逐值不变）。**结论**：补丁朝向是必需的，「片里朝向一致」只是取景只框到同族，不能推广成全局基；真出路在**切补丁相位**（同一族格线上切 / 切完约束相位），改 `patchLatticeBlocks` 分组前提、牵动 `grid-patch-rigid` 全部基线，需拍板。
- **表外 A 型 · `overhang-soffit-browser`**：r335 挂的「第三片来源未查明」结案 —— 是**柱肩 32° 斜三角**（面积 0.0048 格²、ny -0.53、距柱心 0.089），不是檐底；探针原判据 `ny > -0.5` 太松 + `unoccluded===count` 绑世界常数。收紧为「ny ≤ -0.85 且 ≥0.02 格²」并留下 `skippedSlope` 读数，断言未改，`count/inFrame/unoccluded = 2/2/2` 通过。
- **新暴露（留账）**：门禁推进到 `mixed slot blocked at level 3`（越过柱心 0.048m 才命中，柱近侧壁被肩角平滑吃掉），与第三片同源；本轮不改，否则是拿一条红换另一条红。

## 三·335、第 335 轮（TOP 18 全 18/18 ✔、`| **A** |` 0 行、队列 0 条、唯一 partial `1459` 仍挂拍板 → 取 **B 类 1 组** = `next[42]` r334 立的「证据腐化续批」：3 条 done 重看 + 复跑 citing 测试）→ **账不动（done 247 / partial 1），但门禁新增 2 条红（不是本轮改出来的，是今天世界重建后暴露的）**

- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py etime 未满 6h）→ `sleep 0`（Electron 防睡）→ `lock start 2026-11-29T11:18`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 A 类 **0 行**、18 行全 ✔ ⇒ A 空；B 唯一 `1459` 仍挂「只剩生成期、待拍板」⇒ 取 r334 按陈旧度排好的腐化续批，**3 条**（未凑满 4 条，把时间留给根因定位）。
- **取哪三条**：`1703750394164199473`（592f blotch，19.4h 陈旧）、`1696896119794479541`（550f blotch 跨崖，152.7h）、`1671808851895627776`（303f 岩檐，206.9h，where 点名的 `terrainmesh.js` 今天 10:21 改过）。
- **先核实环境疑点（r334 的 `next[44]`）**：`src/terrain/{generate,shape,terrainmesh,walk-reach}.js`、`src/water/waterfall.js`、`src/world/scenes.js` 的 mtime 集中在 **09:11–10:22**，且 `git diff --stat HEAD` 显示 generate +149 / shape +150 / terrainmesh +77 / waterfall +204 —— 是**本仓自己的未提交改动**（红线不 commit，属常态），不是 vendor 回写；`TigerMessenger/src/vendor/townscaper-rea-refactoring/` 这个路径**不存在**（r334 的怀疑证伪，`md5` 对比时三项都是 NA）。结论：世界确实被重建过 ⇒ 像素级读数要重取，机制类断言不受影响。
- **三条片子全部重看**（6+6+4 张联系表全看 + frame-0300/0340/0250 原尺寸）：片内叙事与 r152/r172/r282 的记录**逐条对得上**，没有发现「说缺其实早做了」也没有「假 done」：592f 的 4 项斑块行为（不规则块+窄暗描边 / 沿坡旋涡苔带 / 沙面弱调制 / 世界空间无接缝）在 f0000–0591 三段循环里都在；550f 的「受控跨崖渗出」在 f0140–0249 崖壁段最可读（崖肩窄描边收住→短距渗出→深部干净）；303f 的檐底/空洞/压暗在 f0200–0260 与 f0250 原尺寸都成立。
- **复跑暴露 2 条真红 + 1 条形制差**（都不是改码改出来的）：
  - `blotch-atlas-rim-browser` ①`top.tintedPct` **10.0% → 1%**（`topAbs onMean 0.21 == offMean 0.21`，合成 6×6 顶面夹具上图集开关逐行均值相同）②`main.bleedAB.b0_b14` **2110 → 464 px**。同轮**通过**：`b0_b20 7694`、`b14_strength0 1295`、`main.offOn 3062`、`noise 0`、`depth.bleed14 0.10 / bleed30 0.20`、`clean.*` 全 true、崖肩剖面 drop 1.9/5.3/7.6% 单调。已排除 `uBlotchFade` 默认值（`view.js:217`/`layers.js:21` 都是 0 ⇒ 走旧分支）与夹具缺属性（`quad()` 九个属性全给）；**未定位**，故**不改判据**。
  - `overhang-soffit-browser`：`soffits.count 2→3`、`inFrame 2→3`、`unoccluded 2→2` ⇒ 断言 `unoccluded===count` 假红。多出的是 y=2.247 的第三片（同机位被檐口挡住），**前两片 y=2.0 逐值与 r152 相同** ⇒ 「檐底面入画且未埋」这件事仍成立；断言把「可见数」绑死了「半径 1.15 内朝下面总数」这个世界常数（r326 `median===2`、r332 `aBand>45000` 同型）。第三片来源未查明，不改。
  - 附带发现（口径 189）：`blotch-atlas-rim-browser` 写出的对比 PNG 走 `page.screenshot()`，**含右侧整块场景能力面板与底部进度条**（本次两张 on/off 图上两者几乎逐像素相同，就是被浮层与选题取景同时稀释），与 r334 的第 186 条同型，应改 readPixels 落图。
- 证据：`artifacts/coverage/1703750394164199473-review-r335.md`、`1696896119794479541-review-r335.md`、`1671808851895627776-review-r335.md`（各含帧级叙述/判定/落点与差距/验证）。`coverage-audit` 账实相符，`update-learning-counts` **285/285**。未改 `src/`、未改任何阈值。

## 三·333、第 333 轮（TOP 18 全 18/18 ✔、`| **A** |` 0 行、队列 0 条、唯一 partial `1459` 仍挂拍板 → 取 **B 类 1 组** = `next[40]` r332 自立的「`shrub-band-scale` 90s 超时」：[000] 灌木边带标定组，**先证伪再动手**）→ **账不动（done 247 / partial 1），标定读数从「瞬时态」改成「交付默认档」：带体 R 0.154 → 0.0770（片内 0.1385）**

- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py etime 27m，未满 6h）→ `sleep 0` → `lock start 2026-11-29T09:52`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `grep -c '| **A** |'` 的 12 处命中全是叙述文字（**0 行**）⇒ A 类空；B 唯一 `1459` 仍「只剩生成期、待拍板」⇒ 取 `next[40]` 作 B 类 1 组，未凑第二组。
- **先证伪**：r332 记的「90s 不等页面就绪」**不复现** —— `node tests/shrub-band-scale-browser.cjs 130` 直接 **6/6 PASS（45s）**，r332 的 `aBand>45000 → >30000 && a===p` 修法有效（现世界 13371 三角）。
- **真缺陷（量具单边失效，r105 的读数已不可复现）**：`tools/shrub-salmon-metric.py` 的鲑橙门限 `R>=190 & R-G>=45 & R-B>=55` 对 r330 后的默认带色 `#b7a16a`（r-g=22）**全部不命中** ⇒ 本仓侧 `salmonPx=0`、厚度一个像素都量不出；原片侧读数没变（13.42% / 8 / 18 / 36）。**该量具只出报告、没有断言，所以测试照样 PASS**（→ 口径第 174 条）。第二处：测试只藏 `#hud`，底部 `#coverage-progress` 与 `[data-progress-badge]` 盖在近景崖脚上（y≈555–625）。
- 改法（`src/` 零改动）：`tests/shrub-band-scale-browser.cjs` ①藏浮层 33 个（`#hud`/进度面板/角标/`details`/`#legend`）②钉档（设完 420ms 复读，两次同值）③加**开/关差分断言** `bandPx>2000`（0 像素不许 PASS）④支持 `argv[3]=width` / `argv[4]=color` 做两点标定；新量具 `tools/shrub-band-thickness-r333.py`（`diff` / `salmon` 双模 + `--split` 拆带体/内阴影 + **0 像素 exit 1** 守卫）。
- **读数重定**（同「带体」语义，apothem 两边都取 130px 档）：片内 frame-0150 **18px / 130 = 0.1385**；本仓**交付默认档**（`w=.12` · `#b7a16a`）**10px / 129.81 = 0.0770**；`w=.18` 对照 **0.0924** ⇒ 两点拟合 `R_body ≈ 0.0462 + 0.257·w`，打平片内需 **w≈0.36**。同模型回推 `w=.50` 得 0.1747，与 r105 在**组合落地前瞬时态**（code default `.50`/`#e2723f`）量到的 0.154 同量级（掩膜差 13%）—— 即 r105 的「本仓偏厚 11%、常数不改」量的是瞬时态，不是用户看到的默认页。
- **不改码不改账**：`width` 是美术标定常量，改到 0.36 会让全站默认带宽变 3×，属视觉语言决策（与 r330 `next[1]②` 同型待拍板）；机制/入口/测试都在位且全片核过，故两条片子维持 `done`，差额进 `next`。
- 证据：`artifacts/coverage/shrub-band-calib-r333.md`（+ 两条片子原证据文件各追加 §r333）。截图 ViewImage 实看：`shrub-band-scale-on.png`、`/tmp/f0150-band3x.png`、`1707497006640365880/sheet-00.jpg`。未 commit。

## 三·331、第 331 轮（TOP 18 全 18/18 ✔、`| **A** |` 0 行、队列 0 条、唯一 B 类 `1459` 定案待拍板 → 表外 **A 型 2 组**：门禁「25 支记录红」整批洗账 + 剩下 2 支逐支落根因）→ **账不动（done 247 / partial 1），门禁首次全绿 399/399（100%、0 红 0 从未跑）**

- 取组依据：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 4h29m，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-29T08:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` = **0 行**（18/18 已 ✔）⇒ A 空；B 唯一 `1459` 已「只剩生成期、需拍板」⇒ B 无组。故取表外 A 型 2 组（**本轮收口对象不在 TOP 表内，故「路径列改 ✔」无对象**，已按惯例在本节记明）。
- **组 1（A 型）· 25 支记录红整批复跑**：名单从「所有批次 `results` 并集」现算（tried 399 / passed 374 / red 25 / never 0），`--names` 串行点名跑 → **23 PASS / 2 FAIL / 23m09s**。转绿者全是 r314–r330 已经改过判据的老条目（atlas / blotch / mixed-persp / radial-dual / garden-big-plot / garden-paths-door-first / quay-yards / reflection-projection / snow-windaround / color-volume / dust-ao / courtyard-grass / squad-footprint / spear / spear-sweep / shrub-wide-band / grid-patch-square / fire / orbit / whip / cloud-receiver / birds-better / dust-trail-form）⇒ **记录红 92% 是「没复跑的旧账」**。
- **组 2（A 型）· 剩下 2 支逐支落根因**（`src/` 零改动，只改 2 支测试 + 3 支探针）：
  - `boat-corpse`（14s FAIL `gore off failed`）—— **先证伪产品**：三支探针（`tools/probe-boat-corpse-r331{,b,c}.cjs`）显示 `battle.js:1712` 的 goreOff 语义完全正确（Δ=−1、`blood.visible=false`、开回 25/true、0 pageerror、真绘制集 **32→31**）；红是判据量错了量 —— `src/badnorth/unit-batch-lod.js:60-68` 的 `compactInstances` 在 `#draw()` 之后把 `mBody.count` 改写成**剔除后保留数**，船上尸体在多数机位被视锥/像素尺寸剔掉 ⇒「goreOff 前后都 24」，随视角假红（quad 过 mixed 不过）。改法：量前 `b.unitLodEnabled=false`、量完还原，报错文本带三读数 → **PASS 32s**（`drift 4.2e-7`、`arrowDrift 0`、`rollChange 0.0322`）。
  - `blotch-soft`（300s 被强杀）—— 单跑 **46s PASS**（报告已打印完）= **收尾挂死**，与 r328 `house-char` / r330 `sphere-wrap` 同型；照抄 r330 修法（两段 close 各 8s 上限 + 显式 `process.exit`）→ 单跑 **31s / 31s**、门禁 **30s** PASS，现打印 `TEARDOWN close done`。
- **门禁账面**：唯一 PASS **374 → 399 / 399（100%）**、记录红 **25 → 0**、从未跑 **0** —— 门禁第一次全绿（r323 的 25/25 只是单批）。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无 status 变更 → **不调 `record-review`**；`coverage-audit.mjs` 账实相符）。
- 收尾：证据 `artifacts/coverage/gate-reds-r331.md`、本 CHANGELOG 顶部、progress `latest` 重写 + `next[9]` 换 399/399、`queue --write`（0 条）、`lock end`。未 commit。
- 仍缺（下一轮）：① `1459` 补丁缝只剩**生成期**改法（1 格带 0 针 vs 66 针 1.255 格），需拍板；② 瀑布凹口几何（体素零改动是否放开）、`u.brace` 口径、`boat-corpse` 外的 `boat` 系列无；③ 8769 触发错峰需改自动化排期（仓内改不了）。
- 新口径 **184**：门禁「记录红」先问「上一次跑的是不是同一份代码」—— 红名单是历史并集，不洗账会把旧账当新缺陷排期。**185**：实例批的 `count` 不是「画了几个」，`UnitBatchLod.apply` 会把 `count` 改写成保留数，对实例批条数下断言要先分清 draw 之前/之后。

## 三·329、第 329 轮（TOP 18 全 18/18 ✔、`| **A** |` 0 行、队列 0 条 → 按规则取 **B 类 1 组** = `next[0]` r328 自立的「灌木着色加载间不着色」：**先证伪再动手** —— 6/6 次加载都画了，红是夹具在场景组合落地前后取样）→ **账不动（done 247 / partial 1），门禁 `shrub-wide-band` 转绿 8/8**

- **取组依据**：`lock status` **IDLE**（0）→ `?:8769` **200**（serve.py 3h04m，未满 6h）→ `sleep 0` → `lock start 06:35`；`--take 4` **0 条**、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` = **0 行**、18 行全 ✔ ⇒ A 类吃干净；B 唯一 `1459` 仍在 `next[17]` 的「只剩生成期、需拍板」⇒ 不替用户选视觉语言，取 `next[0]` 作 B 类 1 组（未凑第二组）。
- **证伪（先证后动）**：`tools/probe-shrub-load-r329.cjs` 连开 **6 次独立加载**：开/关差分 19033×3 / 19038 / 6672 / 6674，**关态自差全 0**、`aEdge` 直方图逐次相同（-1:87、0..0.999:1932、顶面 <0.999 共 2019-of-8628）、`uShrub` 每次都被改到 1 ⇒ **着色一次都没失效**，r328 的「整条 `shrubApply` 在部分加载里不生效」不成立。
- **真因**：`src/ui/scene-enhancement.js:21` 的组合落地后把 `shrubStyle` 0.5/0.22/1/0.5 → **0.12/0.035/0.16/0.6**、`shrubColor` **#e2723f → #b7a16a**；落地时刻 200–800ms 浮动（4 次重载里 1 次 200ms 前已落地、3 次还在「正在接入」）。橙判据 `r−g>45` 对 `#b7a16a`（r−g=22）恒假 ⇒ 「先拍的画了、后拍的不画」。未改判据时该测试四条差值**全 0**。
- **定标**：两种状态各 2 次独立加载（`_probe-shrub-calib-r329.json`）—— 预设态 tall 格心 0.2158/0.2159、low 格沿 0.0614/0.0614；`?enhance=0` 态 0.2618/0.2618、0.1651/0.1651 ⇒ **钉住状态后逐值相同**。另：预设档带宽 0.12 才符合片内「矮台地一条发丝带」（默认档 0.5 会铺掉 67% 格心），本片口径以预设态为准。
- **改法（`tests/shrub-wide-band-browser.cjs`，`src/` 零改动）**：① 量前 `await view.sceneEnhancement.settled()` 并把 `enabled()/c11/shrubHex/shrubStyle` 写进报告（新断言 `presetSettled`）；② 主判据由「色相占比」换成「同窗口 on/off **差分**占比」；③ 矮台地改**跨档对比**（`dE>0.015 && dC<0.15 && dC(tall)>4·dC(low)`，实测 9.3×）；④ 新增 `loadDeterminism`（重载一次重测，`|Δ|≤0.02`）。
- **验证**：改前 `tallCapPainted/lowBandPresent` 双 false；改后 **8/8 PASS**，两次连跑 `0.2158 / 0.0911 / 0.0229 / 0.0256 / drift 0.0001` 逐值相同；回归 `shrub-band-browser`、`shrub-wall-band-browser`、`shrub-layer-band-browser`、`shrub-texture.mjs` 全绿。截图 `artifacts/coverage/shrub-wide-{tall,low}-{on,off}.png` 本轮 ViewImage 实看（橙叶片状元素是植被、两档都在；开关差是顶面暖色覆盖）。证据 `artifacts/coverage/shrub-load-paint-r329.md`。
- **仍缺（不粉饰）**：① **页面侧真缺陷未改** —— 默认页灌木观感取决于组合何时落地（0.5 鲑橙 → 0.12 褐黄的中途换色），处置需拍板（首帧前落地 = 半轮；组合不再改 `shrubColor` = 改视觉语言）；② 门禁仍剩 25 支从未跑 + 25 支记录红（r328 基线 347/398 = 87%）；③ `1459` / `boat-corpse` / 瀑布凹口 / `u.brace` 仍等拍板。
- **新口径 182/183**：182（「同代码同 URL 两次加载不同」先按**取样时刻**分：异步构景会改的视觉属性，测前必须 `await …settled()` 并把活值写进报告）；183（判据不硬编码片内色值，取页面活色；活色与地面撞色时改用**开关差分**这个单一原因）。

## 三·327、第 327 轮（TOP 18 全 18/18 ✔、`| **A** |` 0 行、队列 0 条 → 按规则取 **B 类 1 组** = TOP #10 的 `1459` 补丁缝：把「66 片针」定成**几何必然**，并把 r267 留的「缝上相位」实现后**证伪**）→ **账不动（done 247 / partial 1），填法层封顶**

- **取组依据**：`lock status` **IDLE**（0）→ `?:8769` **200**（serve.py 1h36m，未满 6h）→ `sleep 0` → `lock start 2026-11-29T05:07`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列全 ✔、A 行 0 ⇒ 唯一可动的就是这 1 条 partial。
- **核实（先证后动）**：`learn/data.js` 该条 `where` 指 `src/core/grid.js#stitchPatchSeams`，读码确认 r258–r323 的 `snapCap`/`edge`/`slitWeld`/`stripSub`/`flipMaxEdge`/缝带 Lawson 全在（`grid.js:414–909`），**默认档读数 1558 格带 / 1.255 格 / 66 针可复现** ⇒ 不是「模块不存在」的误判，是真残差。
- **本轮读数 ①（填法上界）**：新测 `tests/patch-seam-fill-bound.mjs`（**11/11 PASS**）。顶点一格不动、枚举全部剖分：有面积裂口 **684** 条里 **217 条两种对角都 aspect>8**（32%），必然针**厚度 p50 0.17 格**、**最优 aspect p50 20.03**（p90 78.66）；而本仓只交 **66** 片可见针 < 217 ⇒ 选对角 + 内部 Lawson 翻转已在必然集里捞回一大半，**填法层没有剩余空间**。
- **本轮读数 ②（相位对齐，证伪）**：r267 注释留的「缝上相位」实现为整格平移对齐（`grid.js` 新增 `phase`，整格平移不改角度 ⇒ 正方不受损）：phase=1/2/4 → 带宽 **1.255 → 1.43 / 1.694 / 1.711**、可见针 **66 → 61 / 74 / 82**，**反向**；焊接 246 → 117 说明贴合裂口变多。病根是「一块补丁同时贴 3–4 个邻居，对齐一边就把另一边推远」。`phase` 保留对照档、**默认 0，几何一字节未改**。
- **验证**：`patch-seam-stitch` 48/0、`grid-patch-square` 20/0（角 0.00°）、`grid-patch-rigid` 17/0、`patch-seam-cap-pareto` 11/0、`patch-seam-needle-browser` 9/0（页面 flips 341、针 174→46、带宽 1.739 一格不变）。证据 `artifacts/coverage/1459169210752507904-review-r327.md`（sheet-00 + frame-0200 原尺寸本轮实看）。
- **剩余（仍 partial，不粉饰）**：66 片可见针 + 带宽 1.255 格（片内 1 格 / 0 针）。三条路全堵（调参损正方 / 填法到上界 / 相位反向）⇒ **只剩生成期**：切补丁时不让同一条缝两侧滑开 2.8–3.7 格，整轮级且会牵动 `grid-patch-rigid` 全部基线，排期前需拍板。

## 三·325、第 325 轮（TOP 18 全 18/18 ✔、`| **A** |` 0 行、队列 0 条、唯一 partial `1459` 仍挂拍板 → 表外 A 型 1 组：门禁里「判据过期」的一支 + 从未跑名单三批）→ **账不动（done 247 / partial 1），`grid-patch-square` 22 项 PASS、门禁 255 → 300/398（75%）**

- **取组依据**：`lock status` **IDLE**（0）→ `?:8769` **200**（旧 serve.py 已跑 5h20m，按 runbook kill 后由 serve-guard 拉起并复验 200）→ `sleep 0` → `lock start 2026-11-29T03:33`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；`sed -n '37,54p' | grep -c '| **A** |'` = **0**、18 行全 `✔ 已收口` ⇒ A 空；B 唯一 `1459` 仍是 `next[15]` 的「拍板前不排轮次」⇒ 不自作主张替用户选视觉语言。「组」的落点取 `next[33]`（r324 自己立的 `grid-patch-square` 红）。
- **`tests/grid-patch-square-browser.cjs` 两条判据都过期（不是产品漂移）**：r324 记「`squareInfo` 不在 `src/`」是**半句错** —— 它在 `grid-graph.html:291` 恒存在，缺的是**新路不产出的子字段**。`buildMixedGrid` 的方形档自 r258 起默认走 `stitchPatchSeams`（`grid.js:414`，独立过渡顶点表 + 整数吸附 + 裂口焊死 + 位移封顶），只有 `stitch=0` 才退回 `unshearPatches`（`grid.js:309/388`，**6×0.98 → 0.886 等比收缩**）。⇒ ① `scale≈0.886` 属旧路；② 「三角/格子与关档逐项相同」与新路**设计相反**（`grid.js:411` 明写「拓扑会变…这是正解」）。
- **改法（不删断言，搬到该在的路上）**：新路判据换成结构事实 `patchedQuads>0 / splitVerts>0 / cellSize>0 且 bandWidth.p50>0 / roundErr=0`（**刻意不用 `alignDeg/alignScale`** —— 它们只在 `align>0` 时赋值，默认档恒 0 是假读数）；拓扑改写为「quads 与关档必等 + tris 增量 == bandCells 且 cells == quads+tris」；页面新增 **`?stitch=0` 对照**（3 行），把 0.886 搬回旧路。
- **读数**（seed 1337 / `mode=patch&rigid=20`）：关档 688 格（488 四边 / 200 三角）、补丁 4 组、抖动 23.79°；开档 1288 格（488 / **800**）、补丁 5 组、抖动 37.31°、`bandCells 600` == 三角增量 **+600**（一字不差）、`patchedQuads 485`、`splitVerts 665`、`weldVerts 56 / 40 边`、`bandWidth p50 1.739 / p90 3.51 / max 5.009`、`needleVisible 46 / needleSlit 5`、`flips 0`；旧路 `?stitch=0`：`scale 0.886`、三角/格子 200/688 **与关档相同**、无 `bandCells` 账。→ **PASS 22 项**（改前 1.9s FAIL @ `scale=undefined`）。截图 `grid-patch-square-{on,off}-r325.png` 均 ViewImage 实看（开档可见成块橙色正方 + 青色缝带轮廓）。
- **1459 仍 partial，本轮不动**：页面读数照实显示缺口（补丁 5 组 vs 片内约 8 组、轴向抖动 37.31° vs 0°、`needleVisible 46`）；`record-review` 未调用（改 note 需先复看 654 帧）。
- **门禁三批**：第 3 批 `[24,36)` **12/12 PASS**（9m00s）、第 4 批 `[36,48)` **11/12**（红 `radial-dual` 15s）、**补洞批 12 支**（`--names`）**11/12** —— 其中 **1459 链条的 `patch-seam-band` / `patch-seam-needle` 双双 PASS**；`navmesh-flow-blend` 由红转绿（见下）。汇总 **唯一 PASS 300/398（75%）/ 记录红 25 / 从未跑 73**（r324 收尾 255/22/121）。
- **`navmesh-flow-blend` 判据过期（已修）**：`on.d1 <= on.d0` 把「混合后仍在收敛底」写成「第二步必须更挤」；该量**确定性**（两次跑逐位同：`d0 .689 / d1 .695 / dOff 3.09 / dOff2 .689`）⇒ +0.006 是 300 agent 再走 60 步的自然漂移。「混合有效」由 cross 段证（跨缝方向差 **p90 22.5°→0°、max 90°→0°**）⇒ 改判 `d1 ≤ dOff2×1.05 且 < dOff×0.5` → PASS。另记 `navmeshFlowReview.blend` 是过期读数字段（打印 false 但实际已在混合），勿当开关。
- **三条新口径**：**173** 判据红先分「字段没了」与「这个字段只属于另一条路」（后者搬到那条路断言，配反向开关）；**174** 默认档恒为 0 的读数不能当证据（`alignDeg` 类）；**175** 门禁切片不能对**会变短的名单**按位取（`never.slice(A,B)` 连续两批会跳洞，本轮实测跳过 12 支）；**176** 跨采样不等式先问这条量确定性还是随机 —— 确定性则 0.9% 的差是模型行为，改语义不要加容差。
- **仍缺**：① `1459` 拍板二选一（A 保正方认 46–66 针 / B `cap≈0.3` 换 0 针、角 20.39°）；② 从未跑门禁剩 **73 支**；③ `radial-dual-browser` 点 `#edit` 后三选一失败待打印 `version / overlayVersion / meshVertices` 定性；④ `boat-corpse`、`u.brace`、瀑布凹口几何 三条仍等拍板。

## 三·323、第 323 轮（A 类 TOP 表 18/18 ✔、`| **A** |` 0 行、队列 0 条 → 按规则取 **B 类 1 组** = TOP #10 的 `1459`；不做第 11 次隧道式调参，把「拍板」缺的中间档补成曲线）+ 门禁第 9 批 → **账不动（done 247 / partial 1），门禁 220→243/397 全绿批次**

- 取组依据：`lock status` **IDLE**（退出 0）→ `?:8769/index.html` **200**（serve.py 已跑 3h41m，未满 6h）→ `sleep 0` → `lock start 2026-11-29T01:50`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 `路径` 列 **18/18 ✔**、`grep -c '| \*\*A\*\* |'` = **0 行** ⇒ A 类吃干净；B 类只剩 `1459`（r268/r278 挂「等人拍板」）⇒ 按「一次只取 1 组」收 `1459`，未凑第二组。**TOP 表本轮无行可翻（0 行 A、B 组未收口），故「路径列改 ✔」无对象。**
- **先核后动（r102 教训）**：`frame-0200` 原尺寸 + `patch-seam-default-r278.png` 两张 ViewImage 实看 —— 片内「补丁最外一圈仍是方格 + 带恒 1 格 + 带内近等边 0 针」；本仓「补丁内 0.00° 正方 + 带 1.255 格 + 66 片可见针」。缺口**成立**（不是过期账），且只在「带形」这一项。
- **本轮做的事**：r274/r278 的取舍表只有 4 个**粗点**（cap 0 / 1.0 / 1.2 × weld 0.5 / 1.5），所以「要 1 格带还是要 0° 正方」一直只能凭感觉拍。新测 `tests/patch-seam-cap-pareto.mjs`（**11/11 PASS**）在账本口径（radius22 · mergeRate .55 · **relax90** · rigid20 · square1 —— 先对齐到 note 的 66 针 / 1.255 格，别用 relax70 的 56 针）把 `snapCap` 全扫 8 档，并给出 4 组结论断言。
- **读数**：cap 0 → 补丁内角 p50 **0.00°** / 可见针 **66** / 带 1558 / 宽 **1.255**；cap **0.15** → **21.19°** / 针 **0** / 带 **0**；cap 0.3/0.45/0.6 → 20.39/19.57/18.75°、针 0、宽 **0.30/0.37/0.56**；cap 0.8/1.0/1.2 → 针 23/23/42、宽 0.62/0.68/0.78。带宽单调、翻面恒 0。
- **结论（悬崖，不是旋钮）**：`snapCap` 是**块级等比收**（`kBlk = k·cap/maxFull`），一块补丁最深点超限（worst **3.72 格**）就**整块**退回原位比例 ⇒ cap=0.15 就把 **24 块全部**封顶、正方形一步全丢、缝带同时消失。8 档里**没有**「针 0 + 补丁内角 <5° + 带宽 0.8–1.4 格」的点 ⇒ **拍板只剩二选一**：A 保留 0.00° 正方、接受 66 针 + 1.255 格带；B `cap≈0.3` 换 0 针 + 0.30 格带、代价补丁内角 20.39°。两者都要只能改生成期（切补丁时先对齐再换基），属整轮级。
- **门禁第 9 批**：`node tools/sweep-browsercjs-r316.mjs 228 254 artifacts/coverage/_sweep-browsercjs-r323-228-254.json` —— 19 片 / 引用 31 支 / 去重后跑 **25** 支（跳历史 PASS 6），串行 **15m32s**，**25 PASS / 0 FAIL**（首个全绿批次）。累计唯一 PASS **243 / 397（61%）**。
- **回归**（全 PASS）：`patch-seam-stitch` 48/0、`grid-patch-square` 20/0（0.00°）、`grid-patch-rigid` 17/0；`src/` **零改动**，默认档一字节未改。
- **总账**：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无 status 变更 → 不调 `record-review`；`coverage-audit.mjs` 账实相符）。
- **收尾**：本节 + CHANGELOG 顶部 + `progress.latest` + `next[6]`（门禁第 10 批窗口 254–280）/ `next[7]`（1459 二选一，写清 A/B 两档读数）+ `queue --write`（0 条）+ `lock end`。未 commit。证据 `artifacts/coverage/1459169210752507904-review-r323.md`。
- **仍缺**：① `1459` 等拍板（A/B 见上，第三档不存在）；② 门禁到 **243/397（61%）**，第 10 批（第 254–280 条 done）未跑；③ `boat-corpse`（溺水尸体算不算 gore）仍需拍板。
- **新口径第 170 条**：**取舍类残差先把曲线扫出来再谈拍板** —— 粗点扫描会把「开关」误读成「旋钮」（cap 0 与 0.15 之间没有第三档，四个粗点却像有条连续曲线）。8 档 node 侧全扫 6 分钟，比再来一轮隧道式调参便宜一个数量级。

## 三·321、第 321 轮（TOP 表 18/18 ✔、A 行 0、队列 0 条、唯一 partial `1459` 仍挂拍板 → 表外 A 型 1 组：门禁第 7 批的 `dust-ao`）→ **账不动（done 247 / partial 1），门禁真红 4→3（`dust-ao` 转 PASS，且判据收紧）**

- 取组依据：`lock status` **IDLE**（退出 0）→ `?:8769/index.html` **200** → `sleep 0` → `lock start 2026-11-29T00:15`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 `路径` 列 18/18 ✔、`grep -c '| \*\*A\*\* |'` = **0 行** → A 类吃干净；B 类只剩 `1459`（r268/r278 明令拍板前不排）→ 按「一次只取 1 组」取 `next[31]` 里 A 型的一条，未凑第二条。**TOP 表本轮无行可翻**，本组属表外。
- **r320 给的改法是反的**：r320 记「判据过严，改跨粒子秩相关 + 桶内 n≥2 加容差」。核实后真因是**夹具拿两个时刻的量互比** —— `battle-c04.js:126` 每帧只重算 1/4 粒子（`(i+emitted)%4`，性能设计），旧写法却在「此刻位置」算 `occ`、拿「最多 3 帧前位置」的 `aShade` 比：19 粒里 **7 粒**差 >2e-3（.719/.568、.266/.316、.568/.417），比例与「每帧刷 1/4」吻合；`occ=3` 那桶只有 1 粒，旧亮度一偏整桶就翻到 .367 → 全段反转。
- **模型算术（说明严格单调是站得住的）**：上向 9 方向 × 两圈权重 `tot=27`，每 occ 斜率 `0.85×1.6/27 = 0.05037`，接触项 ∈ {0,.06,.12,.18}；实测 18 粒 **contact 全为 .18**（贴地），`shade = clamp(1−.05037·occ−.18)`：occ1→.770、occ13→.165 被 `minAO .2` 夹住（实测 .200）。同一接触档下 occ↑ 必暗 ⇒ **判据一字未松**。
- **改法（只动 `tests/dust-ao-browser.cjs`，`src/` 零改动）**：读样前 `fx.update(0, rea.battle)` 走模块自带的 `dt===0` 全量刷新分支（不动位置、只重算 AO），且读样与刷新在同一次 `page.evaluate` 内（RAF 插不进来）；`mismatch` 容差由「≤25% 粒子」**收紧到 0**（float32 留 1e-5）；读数补 `pairs`（逐粒 occ/contact/shade）与 `contacts` 分布。
- **验收**：`node tests/dust-ao-browser.cjs` **PASS** —— live 18，10 个桶**逐桶严格单调** .770→.719→.619→.568→.518→.467→.417→.367→.316→**.200**（max/min 比 **0.26 < 0.65**，判据原值）；`mismatch 7→0`；`contacts {0.18: 18}`；关档全 1 / 重开 18 粒全暗；像素开/关 **43473px**、噪声 **0**。回归 `tests/c04-bn-world.mjs` **PASS**（cave .417 / nearWall .467 / open .82 未变）。
- **`color-volume-features` 未收口（真红 4→3，不是 4→2）**：`diffPx=5585` 两次独立运行**完全相同**（确定性）；新加差分诊断得 bbox `{137,555,17,322}`（419×306）+ 掩膜 `artifacts/coverage/color-volume-crossdiff-mask.png`（ViewImage 实看：**沿地形棱线的 1px 细线**，非成块、非 HUD；样本 `a=[12,85,8]` vs `b=[71,85,22]`，G 相同 R/B 变 = 同一处表面的着色差）；**「先排除 HUD」已有答案：不是 HUD**。三条干净对照全为 0 —— ① 干净页 vs 另一次重载 ② 同页按原序列跑完回 base ③ +`needsUpdate` 重编译 ④ 五变体（裸/+重编译/+`shot(null)`/+marker+steps/+连渲）逐一对裸 ⑤ 两页相机位姿逐位相同 ⑥ 两页 `version 888 / position.count 52368` 相同 ⇒ 残差来自该测试**单页长序列**留下的某个冻结态，未定位到具体哪一步，留 `next`。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无 status 变更 → 不调 `record-review`；`coverage-audit.mjs` 账实相符）。证据 `artifacts/coverage/gate-red-r321.md`。
- 收尾：本节 + CHANGELOG 顶部 + progress `latest`/`next[31]`（`dust-ao` 标收口、`color-volume-features` 记新诊断、`house-fire-slope`/`torch-fire-main` 留）+ `queue --write`（0 条）+ `lock end`。未 commit。
- 仍缺：① `house-fire-slope`（`火 3s / 球 2.3s` 次序反）与 `torch-fire-main`（`off burn=4.02 vs on 4.02`，火把数量对燃烧速率零贡献）两条 **B 型真缺陷**未动；② `color-volume-features` 的冻结态二分；③ `1459` 仍等人拍板；④ 门禁只到 **226/397（57%）**，第 8 批（第 203–228 条 done）未跑。
- 新口径 **第 167 条**：**「两个时刻的量不能互比」**—— 带抽帧刷新的数组（AO 每 1/4 帧、阴影隔帧、粒子分批）先问「这个数是哪一帧算的」；模块若留了 `dt===0` 之类的全量刷新档，先刷新再读，别急着把判据改松（改松会把真缺陷一起盖掉）。


## 三·319、第 319 轮（A 类 TOP 表仍空 18/18 ✔、队列 0 条、唯一 partial `1459` 仍挂「等人拍板」→ B 型 1 组：门禁第 6 批的**死开关**与**幽灵字段**两条根因）→ **账不动（done 247 / partial 1），门禁红 6→4（⑤ 转 PASS，③④ 超时根因消除）**

- 取组依据：`lock status` **IDLE**（退出 0）→ `?:8769/index.html` **200**（serve.py 已跑 39m，未满 6h）→ `sleep 0` → `lock start 2026-11-28T22:49`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 表 18/18 ✔ → **A 类吃干净、B 类无组**（唯一 B 是 `1459`，r268/r278 已明令「拍板前不排」）→ 按「B 类一次只取 1 组」取 `next[7]`（r318 新立的六条门禁红）。**TOP 表本轮无行可翻（0 行 A、18/18 已 ✔），故「路径列改 ✔」无对象；本组属表外。**
- **先核实再动手**（r102 教训）：`grep -rn "quayYards\|quayWalls\|quaySealed" src/` → `view-c07.js:176` 是**唯一写入口**、全仓**零读取**（`courtyards.js` 的 `quayWalls/quaySealed` 参数与计数 r193 就落码，但没有调用方传它）→ `?c07=quayyards` 是**死开关**；`grep -rn "gardenC07" src/` → 只有在 `buildings.js` 里的本地变量与消费点，**`build` 返回从来没有 `gardenC07` 这个字段** → 三条浏览器档（`quay-yards-plots` 的 garden 块、`garden-big-plot`、`garden-paths-door-first`）全部测不到东西 / 条件永不成立。
- **改码（只加读数与接线，默认档零变化）**：`buildings.js:119` 的 `classifyCourtyards(world,{tops})` → `{tops, quayWalls: !!world.quayYards}`；build 返回补 `quaySealed/quayWalls` + `gardenC07`（计划本体）+ `gardenSummary`（stats/plots/plotCells/plotsOutsideYard/pathCells/pathsOutsideYard/doors/hubs）；`worldmesh.js` 的 `this.garden`/`this.stats` 透出 `quaySealed`；`tests/quay-yards-plots-browser.cjs` 改三处**判据**（等 `view.c07Ready` 而不是固定 600ms —— `?c07=` 是动态 import，慢页上等不到；断言前 `invalidate()+render×2`；「草格+小径==院格」换成「地块格/小径格**溢出院格 0 格** + `plotCells ≤ 院格` + `plotCells ≥ 地块数`」）。
- **读数**（`artifacts/coverage/quay-yards-plots-browser.json` 重写）：plain 院格 12 / 开口 8 / sealed 0；`?c07=gardenplots` 12 / 8 / **0** / 地块 2 块 9 格；`+quayyards` **36 / 2 / 89 / 10 块 25 格**，地块格与小径格**溢出院格 0 格**。回归全 PASS：`courtyards` / `garden-paths` / `garden-big-plot`（ratio 0.5）/ `yard-props-r56`（25 块 25 门 126 墙）/ `field-plots`。截图 `garden-quay-{plain,garden,quay}.png` ViewImage 实看（quay 档岛缘出现贴水的绿院格与石板小径；plain 档同机位无草格）。
- **六红处置**：⑤ → **PASS**；③④ 超时根因消除（两条从 90/120s 超时变成 16s 内跑完并给出确定报错），但它们的读数代码按**旧形状**取值（`g.paths/g.doors/g.hubs` 数组、`g.plots` 数字），而 `planGardenC07` 给的是 `links(Map)/hubs(Set)/doorCells(Map)/plotOf(Map)/plots(array)` ⇒ **形状漂移**，要按现形状重写期望（半轮），本轮不动；① `boat-corpse`（溺水尸体算不算 gore，产品取舍）、② `field-plots-main`（`dirDeg` 10° 分桶 argmax 量具不可信，要结构张量加权）、⑥ `snow-windaround`（179 vs 噪声 40，按噪声倍率重标）三条如实留 `next`，**没有一条被标 PASS**。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无 status 变更 → 不调 `record-review`）。
- 收尾：本节 + CHANGELOG 顶部 + progress `latest`/`next[7]`（⑤ 标收口、③④ 记形状漂移、①②⑥ 留）+ `queue --write`（0 条）+ `lock end`。未 commit。
- 仍缺：① 三条 garden/field-plots 判据按现模块形状重写；② `boat-corpse` 需拍板「溺水尸体是否算 gore」；③ `snow-windaround` 阈值重标（半轮）；④ 门禁仍停在 **204/393（52%）**，第 7 批（第 177 条 done 起 26 片）未跑。
- 新口径 **第 164 条**：判据里读到 `undefined` 时先问「**这个字段到底存在吗**」—— `build.gardenC07` 从来不在返回里，于是 `===0` 恒真、`>0` 恒假、`waitForFunction` 恒超时；三条浏览器档挂了两百多个轮次都没人发现，因为「超时」看起来像慢。死开关同理：`grep` 写入点很容易，**要 grep 读取点**。

## 三·317、第 317 轮（A 类 TOP 表仍空 0 行、队列 0 条、唯一 partial `1459` 仍挂「等人拍板」→ 收 r316 门禁留下的 **3 条真漂移**：atlas 槽位表 / 平面反射裙宽 / 混合透视倒影 ④）→ **账不动（done 247 / partial 1），漂移红 3→0**

- 取组依据：`lock status` **IDLE**（退出 0）→ `?:8769/index.html` **200**（serve.py 已跑 1h57m，未满 6h）→ `sleep 0` → `lock start 2026-11-28T21:09`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 表内 `grep -c '| \*\*A\*\* |'`（第 35–56 行）= **0 行**，18/18 已 ✔ → A 类吃干净、B 类无组 → 按「一次只取 1 组」取 `next[0..2]`（r316 门禁第 4/5 批标「单跑复现」的三条真漂移），未凑第二组。**TOP 表本轮无行可翻**，故「路径列改 ✔」无对象；本条属表外。
- **三条红的共同性质**：都是**判据过期**，`src/` 零改动 —— ① `atlas-browser.cjs` 把槽位写死 32（24×144+8×272），r214 加近云蓬松烘焙后实况 **40**（24×144+**16**×272，usedArea 1681408 自洽）；先抛 slots 那条，所以紧随其后的 usedArea 断言从没执行（r316 记「usedArea 仍通过」是假象）。② `reflection-projection-browser.cjs` ⑥ 把「名义 1.6」当「实测 1.6」（band 1.55–1.65），而 halo 外缘自 r166 改「场 march + 次序约束」后逐点被 `min(·,haloTarget)` 与 `0.6 收缩/0.35L 下限` 压住，**结构上只能 ≤ 名义**：六档扫 1→1.193→**1.540**→1.899→2.319→2.572（quad 同形 1.204/1.522/1.853/2.215/2.621），每档 `halo.max` 恰等于 `haloTarget`（<1e-9）＝cap 真的是设计距离。③ `mixed-persp-main-browser.cjs` ④ 判 `reflection.visible===true`，但主场景自 **r182** 改 RTT 平面反射后旧双网格**按设计常隐**（`view.js:330`/`1355` 注释明写），镜像 `scale.y=-1` 与共享几何一直在。
- **改法（都在 `tests/`，结构性换判据、不删不软）**：① 槽表从模块实况反推 —— `8×impostorFields.length` 张 144 + `8×(1+nearCloudBaked?1:0)` 张 272，另加「无第三种尺寸 / overlap 0 / 不越界 / `usedArea===Σ槽面积` / `usedArea+freeArea===2048²` / 三场景尺寸表逐字相同」六条；② ⑥ 换成三条不变量 —— 四档严格单调、1.6 档比值 ∈ `[0.90×1.6, 1.6]`、每档 `max===haloTarget` 且 `mean≤haloTarget`；③ ④ 换成「镜像矩阵正确（scale.y=-1 且与主网格共享几何）+ **承载倒影的那条路真在跑**（`planarReflection.enabled` 且 `rt` 非空）」，RTT 关时退回看 `visible`。
- **验收**：三支**改前全 FAIL**（r316 `_sweep-browsercjs-r316-123-150.json`），改后串行全 PASS —— `atlas-browser`（PASS shared atlas…three real GPU scenes）、`reflection-projection-browser`（PASS；sweep 读数进 `planar-reflection-browser.json`，1.54/1.522 仍在但三条不变量过）、`mixed-persp-main-browser`（**17/17**，④ 读数 `{visible:false, scaleY:-1, drift:0, mirrorSharesGeo:true, rtt:{enabled:true,w:500,h:380}}`）。另单跑 `squad-footprint-battle-browser` **17/17 PASS** → r316 记的「并发假红」落实，不再排。
- 看图：`planar-reflection-mixed-on.png` 用 ViewImage 实看 —— 水面有倒影、沿岸白裙带连续、凹岸无翻面断带。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无状态变更 → 不调 `record-review`；`coverage-audit.mjs` 账实相符）。
- 收尾：本节 + 3 条新口径（158–160） + CHANGELOG 顶部 + progress `latest`/`next`（`next[0..2]` 标收口、留第 6 批）+ `queue --write`（0 条）+ `lock end`。未 commit。证据 `artifacts/coverage/gate-drift-r317.md`。
- 仍缺（如实记账）：① 漂移门禁只爬到 **173/393（44%）**，第 6 批（第 151 条 done 起 26 片）未跑；② `1459` 补丁缝「1 格带 vs 0° 正方」仍等人拍板；③ `u.brace` 架矛朝向口径与弓手穿层判据仍待拍板/片内依据（r313 尾巴）。

## 三·313、第 313 轮（A 类 TOP 表仍空 0 行、队列 0 条、唯一 partial `1459` 仍挂「等人拍板」→ 收 `next[3]` 的 B 型真缺陷：近战/矛兵被「更近但打不到」的敌人抢走瞄准）→ **账不动（done 247 / partial 1），r312 记录的真缺陷 1→0**

- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py 45 分钟，未满 6h）→ `sleep 0` → `lock start r313-2026-11-28T17:52`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` = **0 行**（两处命中都是叙述文字，不是表格行）、附录 108 组 r310 已逐行交叉核对过「无组还有可收的 partial」→ **A 类吃干净、B 类无组**，按「一次只取 1 组」取 `next[3]`（r312 自己新立的 B 型真缺陷），未凑第二组。
- **缺陷（r312 只记录未改）**：`battle.js:1028` 的「最近敌人」只按 xz 距离，`1033` 的闸门是 `fd < reach && navigation.canMelee(u,foe)`。站上层（或隔墙）的敌人在 xz 上更近时抢走瞄准 → `canMelee` 判 false → **整段攻击被跳过**，单位既不打也不刺、继续走位（r312 实测：矛兵僵住、转身去打侧翼，0.27 处可打的敌人 0 掉血）。
- **改法（`src/` 只动 `battle.js` 一处）**：保留 `foe`/`fd`（架矛 `u.brace`、弓手 4.5m 射击、维京人 `fd<0.6` 扑守军、`tmGoal` 覆盖四处语义不动），**另起 `mFoe`/`md`** —— 最近的、`d < reach` 且 `canMelee` 为真的敌人；近战分支（朝向 / 矛刺方向 / `g3.melee`·`#hit`）改由 `mFoe` 驱动，选不到时仍整段跳过 → 与修前「够不着就走位」一致。
- **验收**：新测 `tests/melee-target-priority-browser.cjs` **quad / mixed 双 PASS** —— 矛兵（reach .44）：上层敌人在 **+z 0.20**、本层敌人在 **+x 0.34** → 开手那一帧 `face=1.5708`（指向本层）/ 上层方位 0（**两个靶换方位放，共线时两个方位角相等，朝向断言对被测不敏感**）、`front 5→4`、`above 5→5`；近战口径（reach .28）同样 front 5→4 / above 5→5；反向对照「同一敌人放回本层」5→4；**只够得着不可近战目标时不空挥**（`thrust false`，退回走位位移 0.3148 格）。
- **负向对照（证明测得住）**：把分支临时还原成 `if (foe && fd < reach && canMelee(u,foe))` → 同一支测试 **FAIL `pike did not open a thrust: {cd:-0.05, cmFront:true, cmAbove:false}`**，正是 r312 记的缺陷；已还原。
- **回归**（全 PASS）：逻辑 `spear-thrust` / `spear-brace` / `battle-g3` / `battle-navigation` / `unit-ground-height-battle` / `battle-c01` / `c03-battle` / `door-queue-battle` / `bncaves-island-battle` / `ground-tint-battle`；浏览器 `spear-browser`（quad+mixed）/ `spear-sweep-browser` / `melee-feel-browser` / **`flow-battle-rates-browser`（30/60/120Hz —— 本轮每帧多一遍 reach 内 `canMelee`，帧率未退化）**。截图 `melee-target-priority-{quad,mixed}.png` 用 ViewImage 实看（蓝方持矛单位刺向右侧红方、+4 飘字、平地无遮挡）。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**（无状态变更 → 不调 `record-review`；`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」）。
- 收尾：本节 + CHANGELOG 顶部 + progress `latest`/`next`（`next[3]` 标收口、新立 3 条尾巴）+ `queue --write`（0 条）+ `lock end`。未 commit。**TOP 18 路径列本轮无行可翻（0 行 A、B 已吃完）；本条属 `next` 表外项。**
- 仍缺（如实记账）：① `u.brace` 仍指向「最近敌人」，站上层的敌人会让整排矛朝它压平（视觉语义可疑，动它要改 `spear-brace.mjs` 口径）；② 新测尚未挂进 `903647529203634176` 的 `where`（`record-review` 会整条重写 note，需先复看 654 帧）；③ 弓手穿层射击未加遮挡判据。

## 三·308、第 308 轮（A 类 TOP 表仍空 18/18 ✔、队列 0 条、唯一 partial `1459` 仍挂「等人拍板」→ A 型 1 组：坡面草补**像素级**密度；另把 r307 写进 `next[14]` 的「台地河段水面」按帧**证伪**）→ **账不动（done 247 / partial 1），像素级缺口 1→0 / 假缺口 1→0**

- 取组依据：`lock status` **IDLE** → `?:8769` **200** → `sleep 0` → `lock start r308-2026-11-28T14:52`；TOP 18 路径列 `grep -c '| \*\*A\*\* |'` = **0**（A 类空）、`--take 4` **0 条**、`{done 247, ref 15, na 22, partial 1}`。唯一 B 类 `1459` 在 r278/r295 已定「拍板前不排」→ 按 **A 型 1 组**取 `next[16]`，未凑第二组。
- **`1063115611289645057`（593f 坡面草）**：片内口径是「草长在坡面上、平地空着，用来读可走面」（原文 "added grass to slopes to make navigability easier to read … ditch the previous white dotted lines"）。r307 只做到计数级（`stats.byKind`：slope 2.4812 vs grass 0.049 丛/格 = **50.6×**），本轮补像素级：新测 `tests/slope-grass-pixels-browser.cjs` **11 checks PASS** —— 只数**该格顶面多边形投影内**（含 4px 膨胀）的像素、草像素取 `vegetation.tufts` 层开/关**差分**、分母 = 该格可见像素。坡面 4 格 **3.11% / 8.41% / 18.56% / 23.51%**（中位 **13.49%**），平地 4 格 **0/0/0/0**，同状态复读噪声 **0px**。截图 `slope-grass-pixels-r308-{slope,grass}.png` 实看。
- **量具首版的坑（已废）**：先数整屏中央窗口，邻格草全算进来 → 平地 cover 虚高 **0.11**、坡/平只差 1.7×；改格多边形掩膜后平地归 0。新口径第 145 条。
- **`1007587812462530561`（682f 瀑布）**：复核 r307 写的 `next[14]`「台地河段水面本身不画 → 片子里有『台地细流走到崖唇再落下』的头半段」，**按帧证伪**：sheet-00/03/04/06 + f0010/0060/0444/0455/0470/0610 原尺寸 + 3–4× 裁切，台地草面干燥（只有屋与灌木），水帘一律从**崖壁缺口/拱形凹口**出水、顶端低于顶缘且贴壁，**台地与海之间没有溪流**。→ 不补台地水面（补了是加戏）；残余三条是形制差（凹口内壁起挂 / 白色描边 / 沿崖沫带）属美术标定（卡点 C）。回归 `waterfall-curtain-browser.cjs` PASS 7 checks。**`src/` 零改动**。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- 收尾：本节 + CHANGELOG 顶部 + progress `latest`/`next`（`next[14]` 摘账、`next[16]` 收口、`next[15]` 标 C）+ `queue --write`（0 条）+ `lock end`。未 commit。**TOP 18 路径列本轮无行可翻（18/18 早已 ✔）；两条都属表外（不在 TOP 18 内），故无「路径」格可改。**
- **补记**：r307 只写了 CHANGELOG 与 `progress`，**没进本节**（同 r302 那次）；其内容见 `CHANGELOG.md` 第 307 轮条（瀑布默认档入口 8 帘 + 草密度 `stats.byKind`）。

## 三·306、第 306 轮（A 类 TOP 表仍空 18/18 ✔、队列 0 条、唯一 partial `1459` 仍挂「等人拍板」→ 把 r305 剩下的 3 条「done 但证据一条 tests/ 引用都没有」一次清完）→ **账不动（done 247 / partial 1），可复核性缺口 3→0**

- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py `01:30`，未满 6h，未重启）→ `sleep 0` → `lock start r306-2026-11-28T13:23`；TOP 18 路径列 `grep -c '| \*\*A\*\* |'` = **0**（A 类空）、`--take 4` **0 条**、`{done 247, ref 15, na 22, partial 1}`。A 类吃干净、B 类唯一一条待拍板 → 按 **A 型 1 组**收 `next[6]`（r305 留的 3 条尾巴），未凑第二组。
- **`1590669875869286400`（249f 草丛广告牌）**：sheet-00/01/02 本轮重看。判定=朝镜头的**锚定广告牌**（绕固定中心），沿崖顶边/崖脚/坡成簇、沙面中央空着 —— 与 `vegetation.js` 的 `edgeContrast()+addClump()` 分布口径、`anchored-billboard.js#billboardPoint` 朝向口径逐件对上。验收：`anchored-billboard.mjs` PASS、`c11-grass-shrub.mjs` PASS、`anchored-billboard-browser.cjs` PASS（GPU 回读 vs CPU 孪生 <3e-5；锚定档绕 4 方位角漂移 **0**、legacy **0.107**；quad **4682** / mixed **3712** 丛）。残余=边带不连续 + 单卡 5 瓣 vs 片内 5–9 瓣（美术标定）。
- **`1007587812462530561`（682f 瀑布）**：7 张联系表全看。原先只有手拍截图 → **新建两支测试**：`tests/waterfall-curtain.mjs`（5 checks：帘宽 70%、uv 起点 `(id%7)*0.37`、白沫半径 50% 落 `yBot+0.012`、高位干地 0 片而下一段河 1 片、梯度+α 0.78→0.95）与 `tests/waterfall-curtain-browser.cjs`（真页面真 WebGL：`count=1`、近白 **20733px**、关层归零、差分 **27646px**、噪声 **0**、回位 **0**）。截图 `artifacts/coverage/waterfall-curtain-r306.png` 实看。
- **顺带查出的页面口径边界**：默认 `index.html?scene=badnorth` 三个种子 `view.waterfalls.count` **恒 0** —— 该世界 **2516** 个河格全部同层，无一条「河格 → 更低且是河/海」的边；旧证据的 `count=7` 是**手拉河**之后才有的。即「模块能画、默认档看不到」→ 记进 `next`（要演示得加场景入口，不是机制缺口）。
- **`912691357440978945`（759f 天光柱单位版）**：sheet-02 本轮重看（与 r101 两窗一致：0275–0294 柱心 315→266、宽 16–17px）。`sky-beam-unit.mjs` **9 项全过**（0.18 vs 0.30、life 0.60s 覆盖 20/18 帧、#e6e4c5 ≠ #f0fa90、包络 0.38→满亮→0、单调性、死亡即收柱、两版并存、无残留）+ `sky-beam-unit-browser.cjs` **ALL PASS**（diff 14786px、柱底=单位 y+1.0、0→499px 捅破上缘、色 [224,223,195]、0.60s 自灭、可逆）。残余=场景内 gizmo 形制 + 烧焦痕/血泊不规则扩散（卡点 C）。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**。本轮收的是**可复核性**：`done` 里证据无 `tests/` 引用的条数 **3 → 0**（r305 的 7 → 3 → 0 走完）。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- 新口径：**第 142 条**：**「模块有测试」不等于「页面有这景」** —— 瀑布 5 项断言全绿、`count` 也量得出来，但默认世界没有可落崖的河，页面默认档一帧都看不到；判「已覆盖」必须同时读 `count > 0` 与像素，不能只看 `group.visible` 与模块测试。
- 收尾：本节 + CHANGELOG 顶部 + progress `latest`/`next` + `queue --write`（0 条）+ `lock end`。未 commit。**TOP 18 路径列本轮无行可翻（18/18 早已 ✔）；本轮三条属表外（不在 TOP 18 内），故无「路径」格可改。**

## 三·304、第 304 轮（A 类 TOP 表仍空 18/18 ✔、队列 0 条、唯一 partial `1459` 仍挂「等人拍板」→ 按 r303 建议做**账面保护**：验收最老的 19 条 done 重跑 24 支验收，1 支红 = 硬编码常数腐化，改成结构性判据）→ **账不动（done 247 / partial 1），浏览器档腐化 1→0**

- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py `44:58`，未满 6h）→ `sleep 0` → `lock start r304-2026-11-28T12:37`；TOP 18 路径列 `grep -c '| \*\*A\*\* |'` = **0**（A 类空）、`--take 4` **0 条**、`{done 247, ref 15, na 22, partial 1}` → A 类吃干净，向下只剩 B 类唯一一条 `1459`，而 r268/r278 已明令「拍板前不排」→ 不硬凑，转做 r303 下轮建议 ①（对 done 做运行验收抽样复核）。
- 抽样口径（可复算、不挑好看的）：`status=done` 按 `reviewEvidence` mtime **升序取前 19 条**（证据落在 2026-11-03 ~ 11-09，距今 19–25 天），从各证据 md 的「验证」节提命令逐支重跑 → **24 支（11 逻辑 + 13 浏览器）**，覆盖 `campaign-graph` / `region-groups` / `ornament-flags` / `house-point` / `wave-crest` / `distance-isolines` / `melee-feel` / `facade-decoration` / `arch-budget` / `arch-profile` / `bounce-light` / `voxel-shadow` / `render-modes` / `nav-walk`。
- 结果：**23 PASS + 1 红**。唯一红 = `tests/flag-pause-browser.cjs`（`banner resource cleanup 21`）。
- **先证后动**（不把红一律当泄漏）：页面内逐对象记账 —— `battle.squads` **3 支**、旗 3 面（与证据「各 3 面军旗」一致，**旗数没变**）；每面旗可释放资源 **7 个**（`CylinderGeometry` 旗杆 + `PlaneGeometry` 旗面 + `BufferGeometry` 布 + 3×`MeshBasicMaterial` + 1×`Texture`）；释放事件 **21**，按 uuid 计 **重复 0 / 漏释 0** = 3×7 各恰好一次 → **不是泄漏**，是旧断言常数 `15`（= 旧版 3 旗 × 5 资源）过期。
- 机制零漂移的正面读数（同一次运行内全过）：`pauseDrift` **0 / 0**、`motion` 0.0502 / 0.0493、`windSamples` **90**、`curveError` 1.62e-7 / 2.10e-7、`constraintError` 9.7e-17；`errors: []`。
- 改法（**只动测试，`src/` 零改动**）：把绝对常数换成**更强**的结构判据 —— 按 uuid 注册每个可释放资源，断言 ①每个恰好释放一次（`tally` 无 `n>1` 且 `tally.length===reg`）、②每面旗至少 3 个可释放资源（防「旗面丢了 map/几何」被算过）、③不再出现魔法数字。复跑 **PASS**（`flag-pause-browser.json` 重写，两网格读数同上）。
- **不可重跑 1 条**：`987267068495003648`（ballistic-table）的证据 md 内只有库层数学叙述、无 `tests/` 引用 → 已写进 `next`，下一轮按 `where` 反查测试再补。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**，无一条 done 需要降级，故本轮**不调用 `record-review`**（状态与证据均无变更，证据落 `artifacts/coverage/gate-drift-audit-r304.md`）。收尾：本节 + CHANGELOG + progress `latest`/`next` + `queue --write`（0 条）+ `lock end`。未 commit。
- 新口径：**第 139 条**：门禁只扫 `tests/*.mjs` 会整块漏掉**浏览器档**（本仓 388 支 `-browser.cjs` vs 430 支 `.mjs`）—— r301/r303 两次「430/430 全绿」期间浏览器档里一直有一支红的。长跑仓要把两侧分开扫，浏览器档按证据时间抽样。
- 新口径：**第 140 条**：资源释放判据不能只数「释放事件总数」—— 21 既可能是 3×7（各一次）也可能是「5×4 多算一次漏一个」（无法区分）。必须**按 uuid 记账**：无重复、无漏释，再顺带给定每单位下限；顺手把魔法常数换成「每面旗 ≥3 个」这种不会随部件增加而失效的下限。

## 三·303、第 303 轮（A 类 TOP 表仍空 18/18 ✔、队列 0 条、唯一 partial `1459` 仍挂「等人拍板」→ 把 r302 只手拍截图的**整岛口径**补成页面入口 + 读数 + 14 条断言，并修掉跨族撞色）→ **账不动（done 247 / partial 1），整岛口径缺口 1→0**
- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py `22:23`，未满 6h，未重启）→ `lock start r303-2026-11-28T12:16`；TOP 18 路径列 `grep '| \*\*A\*\* |'` = **0 行**（A 类空）；`--take 4` **0 条**（285/285，`data.js` 状态 {done 247, ref 15, na 22, partial 1}）；`next` 里非 done 的三项分别是 `1459`（拍板前不排）、8769 触发错峰（仓内改不了）、记账口径 → 按「**A 型：机制已在、只缺页面入口与断言**」取 **1 组**，未凑第二组。
- **先核后动**：r302 恢复的部位分色只在目录页（单块悬空摆放）有断言，片内决定性的一段 f0146–0168 是**整岛/广场**视角（青平台群 = 基座族独立成形）——单块视角下基座只在底缘露几像素，目录页断言覆盖不到；且 `?modules=` 原来**没有 URL 入口**（只能点环境面板复选框），`worldMesh.build.moduleParts` 虽有对象但页面无读数。→ 确认是「入口 + 断言」缺口，不是机制缺口。
- 改码（4 处，均零行为变化，默认档一像素未动）：`buildings.js` 新增 `partCols`（三族实际色值）随返回值出 `partColors`；`worldmesh.js` 加 `debugParts=true` 并透传；`view.js` 加 `setDebug('moduleparts')`；`app.js` 加 `?modules=1` / `?parts=0`。
- **顺带修一处真缺陷**：色相原为 1° 无相位量化，整岛 27 墙 + 16 屋顶 + 20 基座 = 63 个签名里实测 **墙 ∩ 基座 = 1 对撞色**（540 对跨族组合里 1 对，360×18 色桶的生日碰撞期望 ~30%）→ 改**族相位量化**（`((hash*120)|0)*3 + PHASE[kind]`，wall 0 / roof 1 / base 2），三族色相集合按构造互不相交，3° 步长不可辨。这也让 `module-parts-color.mjs` 注释里写着、代码从没断言过的「互不撞墙色」第一次成立。
- 读数（真页面 `index.html` 默认 town / seed 7，冻时间轴）：默认档 wall/roof/base **0/0/0**、三张色表全空；`?modules=1` → **wall 27（= 27 签名）/ roof 16（632 片）/ base 20（798 面）**、三族色值交集 **0/0/0**、同状态噪声 **0 px**、整岛开/关差分 **259213 px**；`?modules=1&parts=0` → roof/base 归 0 而墙 27 不变、与全档差 **170943 px**。三张截图 ViewImage 实看（on 档岛缘码头基座逐段异彩 / off 档回正常调色板 / wallonly 档屋顶统一陶土）。
- 新测 `tests/module-parts-island-browser.cjs` **PASS 14 checks**；回归 `module-parts-color` / `module-catalog-r56` / `hip-roof` / `house-kit` / `building-components` / `voxel-ghost-roof-props` 全 PASS、`module-catalog-parts-browser` **PASS 12 checks**（开/关差分 5368px，r302 为 5369 —— 只差相位量化后的 1px）。
- **漂移门禁复跑**（r302 动过 `buildings.js` 核心，故全量再扫一遍）：`tests/*.mjs` **430 支 → 430/430 PASS**，无红。`coverage-audit.mjs` 四条口径 + 证据结构「账实相符」。
- 总账：285/285 已核不变；**done 247 / partial 1（仅 `1459`）/ ref 15 / na 22**。收尾：本节 + `三·302` 补记 + CHANGELOG 顶部 + progress `latest`/`next` + `queue --write`（0 条）+ `lock end`。未 commit。
- 新口径：**第 136 条**：多族签名配色要断言「**跨族色值不相交**」，不能只数每族色数 —— 1° 无相位量化在 63 个签名下几乎必撞（实测 540 对里 1 对）；给族留**色相相位**（步长 × 族余数）比事后去重更稳，且保持同签名同色。
- 新口径：**第 137 条**：主页面（带水体/云/鸟）的「同状态两截图噪声」必须先把 `render` 钉成 `r(0)` —— 本轮不钉时同状态差分 **57208 px**，钉完 **0 px**；这两步是同一条规矩的两面。
- 新口径：**第 138 条**：macOS 的 `xargs -I` 会因 body 过长报 `command line cannot be assembled, too long`，而且**静默不执行**（日志里只剩最后的 DONE，看起来像"跑完了"）→ 批量跑测试要把循环体落成独立脚本，用 `xargs -n 1 zsh /tmp/one.sh <file>`。本轮两次全量清扫就是这样空跑的。

## 三·302、第 302 轮（补记：r302 只写了 CHANGELOG 与 progress，没进本节）→ **✔ 已收口（done 246 → 247 / partial 2 → 1）**
- 两件 r301 留的活做完：① 按 r189 规格恢复被重构吃掉的部位分色生产者链（`sigColorFor` 三族盐 → `plinth()` 基座四带 → `buildRoofs/skeleton/flat` 的 `roofColor` + 山墙 `gableColor` → `buildStats.moduleParts`），`1279107097108635649` partial → done；② 重取 `tests/grid-patch-axis-honest.mjs` 的腐化读数（12 块/636 格/40.694°/翻面 0）→ PASS 19/19。全文见 `CHANGELOG.md` 第 302 轮条与 `artifacts/coverage/1279107097108635649-review-r302.md`。

## 三·301、第 301 轮（A 类 TOP 表仍空 18/18 ✔、队列 0 条、唯一 partial `1459` 挂「等人拍板」→ 本轮不收口，转做**对 247 条 done 的漂移门禁**：430 支逻辑测试全量清扫，4 红全归因、2 支修好、1 条真漂移如实降级）→ **done 247 → 246 / partial 1 → 2**
- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py `04:15:58`，未满 6h，未重启）→ `sleep 0` → `lock start r301-2026-11-28T11:10`；TOP 18 路径列 `grep '\| \*\*A\*\* \|'` = **0 行**（A 类空）；`--take 4` **0 条**；`next` 唯一未收项 `1459` 在 r278 已定「三条填法路全否，只剩位移，代价是 12.6°/10.7° 内角 → 产品取舍，定时任务不自行推进」。按此，本轮去查一件更该查的事：**账面 done 是否还站在绿测试上**。
- 做法：`tests/*.mjs` **430 支**逐条独立进程跑（`/tmp/run-mjs-sweep.sh`，记录退出码与末行）→ **PASS 426 / FAIL 4**；四条逐条复跑 + grep/git 双证归因，写入 `artifacts/coverage/gate-drift-audit-r301.md`。
- **① `tests/bary-prep.mjs` 修好**：`maxError 0.03657294719447808` 对 `1e-11`。两档实测把漂移钉死为 `areaPull`：`areaPull:0` → **5.02e-15**、默认 → **0.03657**，即 100% 来自 r117 给 `relaxPolygons` 加的面积拉回（收缩格 27→0 那次）→ 冻结基线（11-07 取）自此一直红，**等于没在守**。改**双档**：legacy 基线只在 `areaPull:0` 下断言（历史锚点，10264 顶点），默认档另冻 `tests/fixtures/infinite-bary-baseline-default.json`（`--freeze` 6 组，drift **0**）。阈值未放松。
- **② `tests/sphere-wrap.mjs` 修好**：判据挂 `setSphereWrap({ on = true, R = 12, mode = 'sphere' } = {})` 整行字面，而 r285/r286 追加了 `sea/radialUp/props` 三选项、导入追加 `upClassDiff` → 假红，接线判据自 r286 停摆。改锚点判据（签名正则 + 命名导入正则），其余四条接线片段仍字面比 → **7/7 PASS**。
- **③ `tests/grid-patch-axis-honest.mjs` 判定为测试腐化，留 next**：9 passed / 9 failed 全在「① 旧读数一字不动」组 —— 期望 8 块 / 959 格 / `maxSpreadDeg 43.46°` / 翻面 35，实测 12 块 / 636 格 / `40.694°` / 翻面 **0**（翻面归零是变好）；这些数字是 r233 立的存根冻结，被 r238–r245 的补丁划分/合并正常改写。②③ 的新口径（几何轴圆均值、周期 90°、`∈[0,90)`、极差 <45°）本身仍 PASS，只是「反例如实」的 324 格对照组已不存在 → 要重取三档读数 + 重挑反例，半轮活。
- **④ `tests/module-parts-color.mjs` 查出真漂移 → `1279107097108635649`（256f）如实降级 partial**：`TypeError … reading 'wall'`（`full.r.moduleParts === undefined`）。核实：`buildings.js` 现签名 `{ L, debugModules = false }`、第 626 行返回体无 `moduleParts`；`grep -rn "debugParts|moduleParts" src/` 只剩消费者 `module-catalog-r56.js:65/77/88`；`git grep … HEAD` 同样只有消费者 → r189 落的「部位分色」（`plinth()` 基座四带 / `buildRoofs`·`skeletonRegionRoof` 的 `dbg.roofColor·gableColor` / `buildStats.moduleParts`）被后续 `buildings.js` 重构**整段丢失**。片内形制本轮抽看 sheet-00/02 复核（绿顶/品红/蓝/米墙 + 白细边，与 r189 一致）→ 缺口是「恢复实现」不是美术上限，故 `--status partial`、`--impl 0 --runtime 0`，证据 `artifacts/coverage/1279107097108635649-review-r301.md`。
- 总账：285/285 已核不变；**done 247 → 246 / partial 1 → 2 / ref 15 / na 22**；`coverage-audit.mjs` 四条口径 + 证据结构全过。收尾：本节 + 表外块 + CHANGELOG 顶部 + progress `latest`/`next`（新增两条半轮活）+ `queue --write`（0 条）+ `lock end`。未 commit。
- 新口径：**第 133 条**：`coverage-audit.mjs` 只查「证据在不在」，**查不出「实现还在不在」** —— 长跑仓要定期跑一次 `tests/*.mjs` 全量，红的那条先分清「代码漂移」还是「测试腐化」再动手（本轮 4 红里 2 腐化、1 过期基线、1 真漂移）。
- 新口径：**第 134 条**：冻结基线类测试（`*-baseline.json`）必须写明**取基线时的口径参数**；默认参数一改，基线就从「守门」变成「恒红」，比没有测试更危险（bary-prep 自 r117 红了 180+ 轮没人发现）。

## 三·297、第 297 轮（A 类 TOP 表仍空、队列 0 条 → 收 r296 自己降级的那条 `972829402873716737`：白亮栅格根因是**顶点色色彩空间**，不是格网也不是压暗层漏缝）→ **✔ 已收口（done 246 → 247 / partial 2 → 1）**
- 取组依据：`lock status` **IDLE** → `?:8769` 200（serve.py 2h20m，未满 6h，未重启）→ `lock start r297-2026-11-28T09:40`；TOP 18 路径列 **18/18 ✔ → A 类空**；`--take 4` **0 条** → 按规则取 **B 类 1 组** = r296 降级的 9728（next[0] 里那一项）。
- 先证伪再动手（三轮实验，全部落图/落数）：① 只翻 `flowGrid.visible`（1580 边）→ 近中性亮像素 39.41% vs 39.51%，**否**；② 逐对象隐藏 24 个可见线框对象（冻时间，噪声 0）→ 最大差分的是 flowGrid 12275 px / flowFaces 10849 / flowLines 10480，但白网**仍在**；③ 关阴影（疑 shadow acne）→ 仍在；④ 关 `flowDim` → 白网**消失**；⑤ 关 `flowLines` → 白网**消失**。两条合起来的解释：白网 = 流线本身（被洗白）+ 压暗层没盖住的部分。
- 真病根（本轮新发现，r296 完全没看到）：`flowLines` 的 `color` 属性按 **sRGB 0–1** 写（0.62/0.84/1.00），而 `LineBasicMaterial` 没有色彩空间标记，three 把这份数值当**线性色**送进着色器 → 粉彩被抬到近白。反证：`vertexColors=false` + `color=0xff00ff` → 线立刻变洋红；把 color 改成 itemSize 3 → 仍白（不是 alpha 通道问题）。
- 改码（`src/badnorth/battle.js` + `view.js` + 面板三处）：`toLin/kLin` 把调色板 sRGB → 线性（主干/散须/区域轮廓）；白格网拆成 `view.flowGridOn` 默认关（`?flowgrid=1` / 面板「流场白格网（原作短暂调试档）」）；压暗层从「逐格顶面扇形」改成**复用主网格几何 + polygonOffset**（消除逐格缝隙，`?flowdim=cell` 留旧档对照）。
- 读数：`flow-grid-default-browser.cjs` **PASS A–F** —— 默认档 `flowGrid.visible=false`（几何仍在 1580 边）/ 同帧手动开格网差分 **10999 px**、亮像素 26460→29530（+11.6%）/ 线 chroma p95 **95**、p99 100 / 重复截图噪声 **0** / 岛心 p50 **64.92** vs 关流场 **119.76**（暗 45.8%）/ `?flowgrid=1` 29526。回归 `flow-contrast` PASS A–G、`flow-color` PASS、`r62-flow-debug` ALL PASS、`flow-tri-grid.mjs` PASS、`c02-bn-fx-b.mjs` PASS。
- 三条新口径：**第 130 条**：顶点色/材质色走 three 时默认按**线性**解释，sRGB 数值写进 attribute 一定被抬亮 —— 判「偏淡/发白」先查色彩空间，别先调色板；**第 131 条**：判「某层是叠加对象」不能只看平均差（1px 线在整屏平均差只有 0.38–1.19），要**逐对象隐藏 + 冻时间 + 差分像素数**（噪声必须先量成 0）；**第 132 条**：`view.render` 换成 no-op 是假冻结（截图会字节相同），正确冻法是 `render = () => r(0)` + `battle.paused = true`。
- 收尾：本节、附录 [035] 行、CHANGELOG 顶部、progress latest/next、queue `--write`（0 条）、lock `end`。未 commit。

## 三·295、第 295 轮（A 类 TOP 表仍空、队列 0 条 → 把 `next[0]` 里明写的「展示侧小事」单独立项做成 A 型一口：`prefab.html ?island=1` 整岛线框 + 青色足迹）→ **账不动（done 247 / partial 1），展示侧缺口 1→0**
- 取组依据：`lock status` **IDLE** → `?:8769` 200（serve.py 1h15m，未满 6h，未重启）→ `sleep 0`（Electron 阻止）→ `lock start r295-2026-11-28T08:10`。TOP 18 路径列 **18/18 ✔ → A 类空**；`--take 4` **0 条**（285/285）；`next[0]`（1459）明写「拍板前不要再排轮次」，但同一条里挂着 r292 发现的**不需拍板**的展示侧小事（整岛线框 + 青色 patch 高亮「只差画出来」）→ 按 A 型取 **1 组**，未凑第二组。
- 先核后动：`spliceModulePatch` 的 `patchCellIds/seamCellIds/removedCells` 一直在，`prefab.html` 三个面板（原网格 / 缝进后按块填色 / 3 层 WFC iso）**全是填色口径**，片内是「只有线、没有面」→ 确认是页面入口缺口，不是机制缺口。
- 片内口径（f0144 / f0376 原尺寸 + 2.6× 裁切，sheet-00 实看）：土黄线 **rgb(212,215,88)**、青 ≈(105,191,177)、底平涂 **rgb(100,140,113)**、无面填充；f0138–0147 是一簇 ~5–6 格、f0372–0380 是一条跨岛 1 格宽的链 → 青色 = **模块需要的那一小块网格的边集**，形状随模块变。
- 改码（只动页面，`src/` 零改动）：`?island=1` 面板 ④ —— `buildQuadGrid({radius:6})` 420 格 → `spliceModulePatch(CLIP)` 切掉 40 格/缝 59 三角 → 3+7+11 次谐波遮罩留 284 格；边按端点位去重（1078 → 583 条）；足迹 7 格 **18 条边**（外轮廓 11 条粗 2.8px、内部共享边 2.0px、其余 1.5px 土黄）；`?cyan=0` / `?cut=0` 两个对照档。
- 读数：`prefab-island-wire-browser.cjs` **PASS** —— 青 **2603 px**、土黄 18399、底 833684（94.5%）；`?cyan=0` 青 **0**、土黄 **+1083**、背景漂移 0.13%；取色 `khakiMean (199.9,206.9,90.7)` vs 片内 (212,215,88) 差 ≤12；默认档 `__prefab.island === null`（三面板版式不变）。node 回归 `prefab-splice.mjs` PASS。
- **第 128 条**：canvas 像素坐标 ≠ 页面坐标 —— 截图 `clip` 用的是**页面**坐标，用 `getImageData` 量出来的 bbox 必须先加 `getBoundingClientRect()` 的偏移，否则裁出来的「足迹近景」会整块偏到左上（本轮第一版就是这样，裁到了空网格）。
- **第 129 条**：A/B 不能要求「背景像素逐个相等」—— 青线比土黄线粗（2.8/2.0 vs 1.5），关掉青色后覆盖的像素必然少一点，背景会**多**出几百 px。判据要写成「青归零 + 土黄按青边数补上 + 背景漂移 < 0.2%」，写等号只会把自己逼成改断言。
- 如实边界：岛缘的谐波遮罩是**显示侧**对页手段（本仓底网按六边形外框造），不能拿它当「岛形生成」的证据；青色几何是 CLIP 的 7 格，片内是 5–6 格且形状随模块变 —— 对页的是形制不是逐格复刻；线宽无辉光。
- 收尾：表外/本节、CHANGELOG 顶部、progress latest/next、queue `--write`、lock `end`。未 commit。附录 108 组表里 [010]/[045]/[047] 三行的路径列仍是旧的 `A`（TOP 表早标 ✔），本轮一并翻成 `✔ 已收口`。

## 三·293、第 293 轮（A 类 TOP 表仍空、队列 0 条 → 证据形制 backlog 第三批：`next[3]` 余量里**联系表最少的两条**补帧级叙述 + `next[4]` 的共享证据补判定节）→ **账不动（done 247 / partial 1），形制缺口 6→2 / 2→0**
- 取组依据：`lock status` **IDLE** → `?:8769` 200（serve.py 已跑 5h25m，**按 `next[1]` 的预告先 kill 重启**，`serve-guard` 自动拉起新进程 5s，复验 200）→ `sleep 0`（Electron 阻止）→ `lock start r293`。TOP 18 路径列 **18/18 ✔ → A 类空**；`--take 4` **0 条**（285/285）；`next[0]`（1459）明写「拍板前不排」、`next[1]` 只剩触发错峰（仓内改不了）、`next[2]` 口径类 → 唯一可执行的是 `next[3]` 的 4 条（建议 2 条/轮）+ `next[4]` 的 2 条（同一份共享证据，半轮内可清）。共 **2 组**，未超上限。
- **组内挑选口径（沿用 r291/r292）**：`next[3]` 余 4 条按**联系表张数**从少到多，本轮取 3 张的 `1430224` 与 4 张的 `1061221`；7 张的 `8808` 与 6 张的 `1151` 留下一轮。
- **两条的判据不同（同一批里也要按片内叙事换量具）**：
  - 1430224（OBJ 导出）用 `sat%`（彩色占比）+ `clay%`（奶白占比）+ `blue%`（蓝灰地/深蓝线），因为这条片是**四段异质场景**（游戏 → 面板 → 空视口 → 导入网格），单一指标不够；
  - 1061221（八方向纹饰）用**纹样矩形宽高比**，且必须先**去掉底部 Inspector 条**再取亮纹包围盒 —— 不去掉的话包围盒恒等于整幅（400×400），宽高比永远是 1.00，读数完全失效（第一版就是这个错）。
- 两处「片内其实没展示，是本仓多做」的如实记录：1430224 的视口里**没有水面片、没有植被、没有 .mtl**（方格地一直通到壳体脚下），本仓多导的 water 2 面 + 植被六组 + 近似 Kd 只能算扩展，**不能拿这条片当原作格式的证据**；1061221 的 `Orientation` 与尺寸在片内**同时**被改，只能读出 0 / 7 两档，不能逐档分离 8 个方向各自的形制。
- **一条可复用判据**（第 126 条）：**「线框/叠加层」类现象必须用同机位相邻实体帧做负对照** —— 1430224 的 f0275 看着像「导出时高亮」，但它只在 f0275/f0277 两帧出现、f0276 立刻回到纯实体（2× 裁切零细线），所以它是**叠加层闪帧**而不是持续状态；只信单帧会把它写成「导出器带线框预览」。
- **另一条**（第 127 条）：**包围盒类判据要先排除界面边框** —— 1061221 的底部 Inspector 白边比我量的纹样亮得多，把它算进去就把所有帧的包围盒锁死成整幅；同理，1430224 的右侧 UI 面板在 f0084 之后一直参与 `clay%`，所以 54% 的奶白是**面板**不是模型（原尺寸 f0100 已确证）。
- 验证：`coverage-audit.mjs` 复跑 → `evidenceNoFrameSection 6 → 2`、`evidenceNoVerdict 2 → 0`。
- 收尾：表外块 + 三·293、CHANGELOG 顶部、progress latest/next、queue `--write`、lock `end`。未 commit。**TOP 18 路径列本轮无行可翻（18/18 早已 ✔），故未改任何路径格。**

## 三·291、第 291 轮（A 类 TOP 表仍空、队列 0 条、唯一 partial 待拍板 → 按 `next[3]` 做**证据形制 backlog**：4 条 done 补帧级叙述 + 复跑运行验收）→ **账不动（done 247 / partial 1），但证据形制缺口 10 → 6**
- 取组依据：`lock status` IDLE、`:8769` 200（serve.py 已 4h1x，未满 6h）、`sleep 0`；TOP 18 路径列 **18/18 ✔** → A 类空；`--take 4` 0 条（285/285）；`next[0]`（1459）明写「拍板前不要再排轮次」、`next[1]` 是 8769 触发错峰（仓内改不了）、`next[2]` 是口径类 → 唯一可执行的是 `next[3]` 的 10 条证据 backlog，按 **B 类 1 组**取其中 4 条（`next[3]` 自己写的建议节奏是 4 条/轮）。
- 组内挑选口径：不按列表序，按**联系表张数**从少到多（1 张的 7985/7873 先做，2 张的 1241/1579 后做），把「必须真的看完联系表」这件事留在 60 分钟预算内；6–7 张的 1751/8808/1151 留给下一轮整块时间。
- **写法定型（本轮最有价值的一条）**：帧级叙述不要写「画面在动」，要写**能复算的量具**——每条先挑一个与片内叙事直接对应的像素判据（灰度均值 / 模块占比 / 植被占比 / 亮黄占比），按 12 帧一格列表，再在「关键帧原尺寸」里补形制细节（射线扇、空中零件、逐三角边线、格线跨格）。这样叙述本身是账，不是形容词。
- 四条的判读要点：① 7985 的暗谷周期性（4 个谷、间隔 17/17/11 帧）坐实「单镜头环绕 + 单向光」；② 7873 的 **f0040→f0041 一次 +2.3 个百分点**坐实「成批提交」而不是匀速长；③ 1241 的**谷在 f0124–0133**（低机位正对墙+窗洞）说明这条片是「近景清晰度」的演示而不是「岛」的演示，正好对上原文；④ 1579 的黄占比峰值落在 **f0101–0136**，与联系表里那段近正俯视一一对应，格线（四边+三角楔）与「石基座压格线两侧」都在这段才看得清。
- 如实边界：① 1579 只能断到「有跨格的多格房屋」——片内无逐格高亮，**不能逐格断言**「恰好一栋同占一四边格+一三角格」（原文如此写，画面只支持同类形制）；② 7873 的 `assembly.html` 截图是**共享场景的 4/12 块回放**，不是片内「空底板逐块长」，这一层仍只在数据层（`assembly-sequence.mjs` 的 runPlan 两条）可证，已写进差距。
- 验证：`coverage-audit.mjs` 复跑 → `evidenceNoFrameSection 10 → 6`、`evidenceNoVerdict 5 → 4`（1241 同时被两条命中，本轮一并清掉）。
- 收尾：表外块 + 三·291、CHANGELOG 顶部、progress latest/next（`next[3]` 改写为余 6 条）、queue `--write`（0 条）、lock `end`。未 commit。

## 三·289、第 289 轮（A 类 TOP 表仍空 → 把剩下的 2 条 partial 一次收口：`1198957499027795969` 分享串叠加层「形制」+ `1580835075629133825` 表面反弹「取证收尾」）→ **✔ 已收口（done 245 → 247 / partial 3 → 1）**
- 取组依据：`coverage-lock status` IDLE、`:8769` 已 200（serve.py 3h03m，未满 6h）、`sleep 0`；TOP 18 路径列 **18/18 ✔** → A 类空；队列 0 条（285/285）；3 条 partial 里 `1459169210752507904` 仍挂「等人拍板」不排 → 取 `next[0]`、`next[1]` 两条 **A 型**（机制已在、只缺页面形制/运行验收），符合「A 类最多 2 组」上限。
- **`1198957499027795969`（321f · 分享串）**：先核后动查出真缺口在**页面形制**不在编解码 —— 原 `.gsave` 是 `10px 白字 + nowrap + 省略号 + left:64px + 「场景 Nch ·」前缀`，片内是 `8.00px 字格 / 62 列换行 / x=8 / 浅蓝 (129,167,216) / 只有串本身 / 压在场景上`；且 `#scenes` 场景条正好压在 y=8 把串盖住。改：CSS `pre-wrap + break-all + max-width:62ch + rgba(129,167,216,.92)`；新增 `layoutSave()`（字格 `min(8, W/64)`、左右上边距一格、字号 = 字格×1.65、resize 重算）；`textContent` 只放串（`data-scene/data-len/title` 承载元信息）；`?gameui=1` 时 `hide('scenes')`（退出由既有 restores 复原，回归里 `exitRestored:"flex"` 佐证）。新测 `tests/save-share-string-page-browser.cjs`：1064 字折 **19 行 = ceil(1064/62)**、字格 **7.92px**、left/top **8**、字色 **rgb(129,167,216)**、`decode→encode` 逐字节相同且格数 245 不变、加建 12 格 1064→1137 实时、截图档 108 字 2 行、0 error；回归 `save-ui` / `save-meta` / `save-atomic` / `game-ui-icon-commands-browser` 全 PASS。
- **订正 r284**：r284 记「末段折成 **3** 行」，本轮原尺寸 `frame-0300` 复核是 **2 行（62 + 20）**，第二行下方是建筑轮廓；r278 的 62+20 才对。
- **`1580835075629133825`（185f · 表面反弹）**：两张联系表本轮全看，片内凹腔内壁始终冷灰蓝、紧邻受光崖壁暖沙 → 间接光弱、天空项主导，全片无一帧被染暖。机制逐件对页四件全在（`surfaceFieldFromWorld` 2.5D 场 / `bounce()` gather + `visible()` 遮挡 / `directLight` 给 E0 / `view-shading.js:143` `indirectDiffuse += diffuseColor*shBounce*uShSB.x`）。重跑 `tests/surface-bounce-live-browser.cjs` **PASS**：贴图 70×78、gather 114ms、`maxGathered 0.560`、`gain 0.4813`、噪声 **0/0/0**、暗部陆地 17228px **+R2.126/+G2.687/+B1.902**（G>R>B 用来证伪灰阶 AO 与天空冷色）、整幅亮 257719 vs 暗 75233、关回 0.092/0.034。
- 残差单列（均非机制缺口）：分享串的位布局与「字符增量↔格数」曲线片内无对象可数（卡点 C）；反弹的**原作近似**不可反推（卡点 C）+ 2.5D 场看不见拱顶内腔（固有边界，3D 侧由 `voxelfield` 体素场路承载）。
- **第 121 条**：判「页面已经把这事做了」之前先比**形制读数**（字格/列数/起点/颜色/有无前缀）—— 串在上、串对，但字格 10 vs 8、列数 ∞（省略号）vs 62、前缀有 vs 无，这就是 A 型入口缺口，不是「已实现」。
- **第 122 条**：叠加层被自己的 HUD 条盖住（`#scenes` 压 y=8）时，先判「片内有没有这条 HUD」——没有就进 `hide()` 列表随 gameui 一起摘掉，别为了避让去改叠加层的坐标（那样读数就不对页了）。

## 三·287、第 287 轮（A 类 TOP 表仍空 → 表外一条 `1699038611125985317` 沉积层理：先把「调试视图」从美术残差里摘出来当页面入口补齐）→ **✔ 已收口（done 240 → 241 / partial 8 → 7）**
- 取组依据：`coverage-lock status` IDLE、`:8769` 已 200（serve.py 已跑 2h+，未满 6h）、`sleep 0`；TOP 18 路径列 **18/18 ✔** → A 类空；队列 0 条（285/285）；8 条 partial 中 `1459169210752507904` 仍标「等人拍板」、`1580835075629133825` 低频残差优先级最低 → 按规则取 **B 类 1 组**，选本条（三支测试已在，缺的是入口与形制核对）。
- 先核后动（不是过期账，也不是「note 说缺就真缺」）：`sedimentColor` 的相位只读 `p.y`（所以条纹不随坡倾）、`view.js` 注入 `vField.z<-.5` 才套层理（所以只长陡壁）、`uStrata.x`=levelHeight、奇偶 ±0.08 全在 → 五件机制逐件对页全中；**但页面 `#mode` 只有 弯/直/旧窄条 三档**，片内那三类调试视图一档都没有。
- 全片复核：sheet-00…06 七张全看 + `frame-0205/0240/0320` 原尺寸。片内结构 = 成品 3D 与调试视图交替，空帧切镜在 f0204/0270/0468；`frame-0240` 里红白条纹只落在结构上、黄是地面族剪影；`frame-0320` 无光档里崖拱与洞仍在，只是不吃光照。
- 改码要点：① 取色必须挂在注入链**末端**，否则会被 surfaceShadow / snow / blotch / shrub 二次染色（第一版挂在 strata 后面，地面黄被灌木压成绿）；② 调试档不该触发 `< -1.5` 的 ribbon 丢弃（否则岸带整圈先被删掉，读数是「红块缺口」而非取色问题）；③ 俯视用 `pitch=1.45` 并记住旧值回位，`updateCamera()` 必须显式调（改 pitch 不会自动重算）；④ 片中调试段是裸地形 → 非成品档关植被/云/船/鸟。
- 坑：假彩色两色的**原语义**不可反推（红既可能读成岩体也可能读成某个场），所以页头与证据都写明「形制对齐、语义按本仓族群自定」，不假装还原了原作的工具。
- 收尾：表外块 + 三·287、CHANGELOG 顶部、progress latest/next、queue `--write`、lock `end`。未 commit。

## 三·286、第 286 轮（A 类 TOP 表仍空 → B 一组 `1768627849529893109` 球面**附属层**：实例矩阵按 mapPoint 重摆 + 换基，逐帧层隐藏记名）→ **✔ 已收口（done 239 → 240 / partial 9 → 8）**
- 取组依据：`coverage-lock status` IDLE、`:8769` 已 200（serve.py 已跑 1h36m，未满 6h）、`sleep 0`；TOP 18 路径列 18/18 ✔、队列 0 条（285/285）→ A 类空；`next[1]` 正是本片且只剩一条可执行的机制残差（`next[3]` 1459 仍标「等人拍板」、`next[6]` 低频残差优先级低）→ 按规则取 **B 类 1 组**。
- 先核后动：老 note 未过期（四类附属层确实全按平面 xz 摆、`?sphere=` 完全没管它们），r285 截图里球左沿的树冠与白云卡片悬空为实证。
- 全片复核：229 帧三张联系表 + frame-0060/0210 原尺寸 4× —— **片内那颗球只有地形 + 水**（连录制鼠标指针都在画面里），无任何附属层，故「隐藏动态层」不损失片内形制。
- 改码要点：① `sphere-props.js` 只弯「实例矩阵」与「无自身 transform 的合并几何」，带自身 transform 的普通 Mesh 记成 skipped 不硬弯；② 幂等必须从**平面快照**弯（纯测试 B 量化：拿弯过的结果再弯一次漂 9.5）；③ 附属层 refresh 之后要 `resnapshot`，否则弯的是上一版落点；④ 逐帧改矩阵的层不贴球而是隐藏（与自己 update 打架）。
- 坑：① 平面→球面是**保距反射**，用 `setFromRotationMatrix` 读实例姿态会得到 0.83 rad 的假差，必须直接读矩阵第 2 列（改后 5.96e-8）；② 径向残差必须减掉实例自身高度（`|r−(R+y)|`），拿 `|r−R|` 比会读出 5.0 的假失败；③ `birds.sit/sitOutline/sitRef` 共享同一份 instanceMatrix，遍历不按 identity 去重就会弯两次。
- 收尾：表外块 + 三·286、CHANGELOG 顶部、progress latest/next、queue `--write`、lock `end`。未 commit。

## 三·285、第 285 轮（A 类 TOP 表仍空 → B 一组 `1768627849529893109` 球面：把 r284 的两条「已知边界」收掉 —— **海面换成球壳** + 岸带同 patch 弯 + `vUp` 改径向）→ **仍 partial（账不动：done 239 / partial 9）**
- 取组：TOP 18 路径列 18/18 ✔ → A 类空；按规则 B 类 **1 组**，取 `next[1]`（r284 唯一还有两条机制残差的片子）。
- 先核后动（全中，不是过期账）：`view.js` 顶点注入里 `vUp = normalize(objectNormal).y` 原样在；`water` 是 `PlaneGeometry(400,400,1,1)` 单段平板；`buildShore` 三份几何全按平面坐标建；`?sphere=` 这个参数**全仓没有一行代码读**（注释写着有入口，实际没接）→ 顺手补上。
- 片内口径（sheet-00/02 + frame-0210 原尺寸 4×）：整颗球 = 水壳 + 球面上的陆，球底到剪影都是水，沙带沿球面走弧，**没有任何一帧是平板水面把球切开** → 「贴球」必须四件一起：地形顶点 + 海面壳 + 岸带 + 朝上判据。
- 改码：`#applySphereSea`（球壳 R + 岸带四件按 patch 弯、关档按原件放回）/ `#setShore`（岸带统一入口，记住 `shoreFlat` 供反复重弯）/ 顶点注入 `uSphereUp`+`uSphereCenter`（`vUp=dot(世界法线,径向)`，`uSphereUp=0` 逐字节回旧口径）/ `sphere-wrap.js` 的 `radialUp`+`upClassDiff` / `app.js` 的 `?sphere= & ?sea= & ?radialup=` / `sphere-runtime.html` 两个勾选 + 读数条。
- 读数：R=8 海面壳 **8385 顶点/16128 三角**、水面径向残差 **6.27e-7**、y **0→-16**（整颗球）；岸带（裙带/岸浪/线各 1612v）径向残差 **3.49e-7**；vUp 径向>0.8 **6195** vs 世界>0.8 **3939**、翻类 **2635+379**；海面贴球↔不贴球 **45097 px**、噪声 **0**；遮罩全开时口径差 **5114 px**（默认档只开表面阴影 ⇒ 4 px，如实记）。
- 测试：新测 `tests/sphere-sea-wrap.mjs` **5/5**、`tests/sphere-sea-wrap-browser.cjs` **PASS**；回位 `?sphere=8`（8385/up=1/0 error）与默认档（water 4 顶点/up=0/0 error）。
- **仍缺（这才是它没转 done 的原因）**：植被/装饰/鸟/船/灯塔这些**平面摆位的附属层**没贴球（贴球后它们浮在空中，截图里一眼可见）；海面噪声仍按世界 xz 取（极点附近无漂移）；平面反射 RTT 仍平面口径；vendor 旧快照 + 模块美术 = 卡点 B。

## 三·283、第 283 轮（A 类 TOP 表仍空 → 表外一条 `1849427564034498642` 树 impostor：把「多俯仰档」从手点按钮改成**跟着 pitch 自适应**）→ **✔ 已收口（done 237 → 238 / partial 11 → 10）**
- 取组依据：`coverage-lock status` IDLE、`:8769` 已 200（serve.py 已跑 2h+，未满 6h）、`sleep 0`（被 Electron 防止）；TOP 18 路径列 18/18 ✔、`--take 4` 0 条（285/285）→ A 类空；`next[0]` 正是本片、`next[1]` 两条要各占半轮以上、`next[3]`（1459）等人拍板 → 按规则取 **B 类 1 组**，选 `next[0]`（页面与测试已就位、只剩一个开关档）。
- 先核后动：重看 sheet-00 / sheet-02 + frame-0000 原尺寸 —— 全片一条连续航拍（f0000 近垂直俯视 → f0080 地平线入画 → f0250 贴海面 → 拉远），俯视段树冠是**有明暗两色的圆团**（可数分瓣），不是细线。
- 改码：`view-post-extras.js` 加 `pitchTick()`（1.05 进 / 0.95 出，迟滞 0.10）+ `api.autoPitch` + `stats.impostorAuto`，切换走 `setTimeout(0)` 避开 `buildPitch` 的烘图集重入；`stats.impostorpitch` 补 `on/visible`；`impostors.html` 加勾选 + 俯仰滑块 + 读数。
- 坑：① `stats.impostorpitch` 原来只要图集建过就一直返回对象 → 测试第一版把「切回单仰角」误判成没切，必须用 `on`/`visible` 判当前档；② r282 的 A/B 手切测试要先把 `autoPitch` 关掉，否则自适应会在两次取图之间把 off 档切回去（不是改断言，是隔离被测量）。
- 收尾：表外块 + 三·283、CHANGELOG 顶部、progress latest/next、queue `--write`、lock `end`。未 commit。

## 三·281、第 281 轮（A 类 TOP 表仍空 → 表外一条 `1471817524148940807` 岩岛：**先证伪旧 note 再动手** —— 页面上的是通用地形、本片自己的生成器零消费）→ **✔ 已收口（done 233 → 234 / partial 15 → 14）**
- 取组依据：`coverage-lock status` IDLE、`:8769` 已 200（serve.py 已跑 4h06m，未满 6h）、`sleep 0`；TOP 18 路径列 18/18 ✔、`--take 4` 0 条（285/285）→ A 类空；`next[0]` 是 r280 列的 B 类四条批（都是「机制已在、残差=美术」），`next[1]` 两条要各占半轮以上、`next[3]`（1459）等人拍板 → 按规则取 **B 类 1 组**，选该批里**唯一还带着 `runtimeAccepted=false`** 的一条（其余三条历史轮次已出过浏览器验收）。
- 先核后动：sheet-00/01/02/03/05 五张联系表 + 原尺寸 frame-0551/0552/0553/0345。**三处判读纠正**：f0553 不是彩色噪点热图而是切角调试图（青/黄 V 落在格角）；f0345 的白点是白色小方块；全片没有逐格换色（4 轮同一套配色）。第 105 条规律追加：把「缩略图里看不清」当成「原作不可知」，会把页面接口的真实缺口（只用终态、生成器未接）整片遮住。
- 改码（只加层，几何零改动）：`src/core/rock-island-c08.js` 新增 `ROCK_ISLAND_PALETTE`（线性色：顶/墙/青/黄）、`ROCK_ISLAND_STAGES`、`rockIslandStage()`（solid + lines + seams + cuts + blocks），`rockIslandMesh` 改为共用同一调色板常量；页面 `rock-island-c08.html` 换成本片生成器 + 5 阶段自动循环（250/650/200/220/4800ms）+ 换轮换 seed + `window.rockIsland` 探针。
- 关键读数：顶点色按**线性直传**（three 不对 color attribute 做色彩空间转换）→ 原先出来是 (200,214,194)，比片内 (158,184,148) 亮一档；改成线性值后顶灰绿/墙粉蓝与片内同档。切角标记只画**顶层**切角（全层 1556、顶层 511），否则墙上的副本会在俯视里叠成一片。
- 坑：① renderTarget 回读是线性色（0x3c5a5e 读成 9,24,26），判色前必须自己转 sRGB，否则「非海面像素」恒等于全画幅；② 青色判据不能只看 `b−r`，粉蓝墙 (128,141,183) 会被误计成青 → 加 `|b−g|<25`（青的 g≈b）；③ 白块直接取「台地内部格」会连成一整片白台面（85 个相邻格）→ 必须按 ≥1.6 格边长贪心抽稀到十几个。
- 收尾：CHANGELOG 一条；progress latest 重写 + next 更新；queue `--write`；lock `end`。未 commit、未改 src 之外任何他人目录。

## 三·279、第 279 轮（A 类 TOP 表仍空 → 表外一条 `827216768783495168` 三队竖旗：三徽记同名核对 + 盾墙/风摆运行验收）→ **✔ 已收口（done 228 → 229 / partial 20 → 19）**
- 取组依据：`coverage-lock status` IDLE、`:8769` 已 200；TOP 18 路径列全 ✔、`--take 4` 0 条（285/285）；`next[0]`（1459）仍标「等人拍板，不再排几何轮」、`next[1]`（1198 分享串）只剩「字符增量 vs 加建格数」一条不可数曲线 → 取表外「机制已在、只差逐件核对与运行验收」的一条，按 A 类走。
- 先核后动：23 帧即全片，sheet-00 一张看完 + 首末两帧原尺寸。三面旗的徽记在 1× 下可读：骷髅（圆颅+眼窝+齿列）/ 剑（竖刃+横护手）/ 三叉戟（三齿+横档）——正好是本仓 `SQUAD_EMBLEMS` 的三项。
- 落在代码侧逐项对上：旗形（金边 + 燕尾缺口 + 白徽 + 木质杆 + 金球）、盾（金外圈 `r>.8` + 内金线 `.66–.7` + 中心徽记）、队形（前排盾墙 + 头盔列）、动态（`orientStandard` 偏航夹 ±40° + wind 摆）→ 无「缺机制」项。
- 差距（非机制）：片中旗面织物与盾上手绘雕饰是原图集（不可得），本仓是程序化近似；片中三队站位/人数与原作关卡数据无关，不做复刻。
- 收尾：CHANGELOG 一条；progress latest 重写 + next 摘掉该条；queue `--write`（0 条）；lock `end`（IDLE）；未 commit。


## 三·277、第 277 轮（A 类 TOP 表仍空 → 表外一条 `865200072685912064` WFC 槽位演示：四件可观察机制逐件对页 + 运行验收）→ **✔ 已收口（done 227 → 228 / partial 21 → 20）**
- 取组依据：TOP 18 路径列全 ✔、`--take 4` 0 条（285/285）；`next[0]`（1459）仍要求独占整轮，60 分钟硬上限装不下 → 取表外「机制已在、只差运行验收」的一条，按 A 类走，不写新算法。
- 先核后动（不凭 note）：本轮复看 **sheet-00 / sheet-05 / sheet-09** + **原尺寸 frame-0550** + 4× 按钮行裁切。片内可观察到四件：8×8=64 槽位表；f0017 起已定格连片出现（候选逐帧收缩）；红线依赖链带黄点链源；某列一枚约 6 行高/1.25 格宽/白描边的放大框盖住邻格而网格不重排；底部 `RESET / SOLVE / 细白竖条 / 暗色空按钮`。
- 核实（r102 教训：先 grep 再信 note）：`slots.html` 的 `expandedBox/drawExpanded/chainAt/draw` 与 `#ghost`（`disabled` + `title` 写「行为不可证」）全在；`src/core/wfc.js` 的 `cornerSlots/solveWFC(explain)/dependencyChain` 全在 → **note 里「仍缺原图块美术与暗按钮语义」两条都不是机制**（美术资产 / 片内不可证），按 r273 先例单列。
- 验收：新增运行验收脚本读数 `artifacts/coverage/slots-8652-r277.json`（未定 52→0、决定 46、快照 48、放大框 93×360=1.25 格×6 行、钉住后链长 1、播放 12/48 未定 40、按钮顺序 `reset,solve,caret,ghost,play,conflict`、`ghost.disabled=true`、caret 11px 白、0 error）；三测 PASS；两张截图 ViewImage 实看（`slots-8652-solved-r277.png` / `slots-8652-pin-r277.png`），放大框形制与 frame-0550 一致。
- 差距（非机制，不排期）：缩略图为程序化近似非原 PNG；暗按钮在原片从未被点、无悬停/快捷键，行为不可反推。

## 三·275、第 275 轮（A 类仍空 → B 一组 `815236105079398400` 台地剖面：把「实际网格」量具接线 —— 墙面朝向剖面 + 页面开关）→ **✔ 已收口（done 226 → 227 / partial 22 → 21）**
- 取组依据：TOP 18 路径列全 ✔（A 类无组可吃）、`--take 4` 0 条（285/285）→ 按规则只取 B 类 1 组；`next[0]` 的 1459 明确要独占整轮，60 分钟装不下，故取表外单条。
- 先核后动：两张联系表全看 + 原尺寸 frame-0000 → 片内是**多级台地 + 近垂直阶差 + 台地/岸线白折线描边 + 圆塔/拱门/蓝白单位**，无洞窟、无悬垂、无斜顶；`terraces.html` 的 `<small>` 自己写着「不是实际网格坡度、洞内/悬垂面积」→ 残差 = 缺量具与接线。
- 改码：`terrace-profile.js` 新增 `wallFacingProfile`；`terraces.html` 加 `#mesh` 开关（打开 `world.terrainCollide` 记录、渲染后出 `#meshStats` 一行），说明文字改成「实测 under/up 为 0 是构造结果，不是缺量具」。
- **第 102 条规律**：判「某面积量不出来」先分「没量具」和「没对象」—— 高度柱地形里 under/up 恒 0，加再多算法也还是 0；先量朝向再决定要不要写。
- 读数见上块。**逻辑顶面积 > 网格顶面积**（151.04 vs 138.62 / 144.90 vs 131.10）是口径差（柱顶含墙占的那圈与建筑占位），不是错账。
- 收尾：本块 + CHANGELOG 一条 + progress latest/next + `queue --write`（0 条）+ `lock end`。未 commit。
- 下一轮建议：① `1459169210752507904` 缝链 Steiner 插点（须独占整轮）；② 余 21 条 partial 里 20 条为卡点 B/C，可按「是没量具还是没对象」抽审（本轮新法）。

## 三·273、第 273 轮（A 类仍空 → B 一组 `1579474420749725696` 岛线框**搭出顺序**：多起点同时生长补上 + 屋模改双坡屋顶）→ **✔ 已收口（done 225 → 226 / partial 23 → 22）**
- 取组依据：TOP 18 路径列全 ✔（A 类无 2 组可吃）、`--take 4` 0 条 → 按规则只取 B 类 1 组；`next[0]` 的 1459 明确要求独占整轮 ≥110 分钟，超本轮 60 分钟硬收尾上限，故取 `next[1]`（r272 新定、标注「半轮可做」）。
- 先核后动：`grep setDrawRange bn-island-field.html` 两处都是 `(0,count)` 顺序展开、`frontOrder` 全仓不存在 → 「行序」是真缺口（非过期账）；原尺寸 f0120 实看确认屋是**双坡屋顶+屋脊+烟囱**，本仓此前是四棱锥。
- 改码：`src/terrain/bn-island-field.js` 新增 `frontSeeds`（陆地格最远点采样 8 起点）/ `frontOrder`（`key = min_s(d_s/Dmax + s·stagger)` 归一化 + 稳定排序，返回 order/keys/cellOf/seeds）/ `applyTriangleOrder`（重排 pos/col，内容零改动）；页面默认 front 档、`?order=row` 与下拉退回旧档、读数加起点数；屋模改 `ExtrudeGeometry` 双坡屋顶 + 烟囱。
- 读数：串片 2→3→4→5→8→8→8→7→1→1（生长段单调增、末尾合并）；@9% 多起点 4 片 51×64 格 vs 行序 1 片 39×13 格；像素 @9% 3530px 480×234/探格 27 vs 2009px 214×53/探格 7，噪声 0，两档终态白线差 <2%。
- 验收：新测 `tests/bn-island-front-growth.mjs` + `tests/bn-island-front-order-browser.cjs`；回归 `tests/bn-island-field-browser.cjs`；5 张截图 ViewImage 实看（多起点 5%/12%/100%、行序 12%、低机位着色）。
- 仍差（不计机制缺口）：台地高差比片内浅、崖壁无水平分层纹理、色板本地近似（美术标定差）；原生成器/真屋模算法未公开（卡点·C，不可考）。
- 下一轮建议：`1459169210752507904` 缝链 Steiner 插点 + 修边（须独占整轮）；余 22 条 partial 里 21 条为卡点 B/C，可按「读数能否复算」抽审。



## 三·270、第 270 轮（A 类仍空 → B 一组 `1459169210752507904` 只做「针状度」残差：先核实再动手 —— r268 的「薄楔子」判据被推翻，真病根是**扭结薄四边**；焊接改按距离聚类）→ **仍 partial（账不动：done 225 / partial 23）**
- 开工：`coverage-lock status` IDLE → `?:8769` 已 200 → `lock start`；收工 `queue --write` + `lock end`。未 commit。
- 取组：`--take 4` 0 条（285/285）→ A 类（TOP 18 路径列全 ✔）空 → 按规则取 **B 类 1 组**，收 `next[1]` 挂的唯一一件：缝链 strip 化 / 针状度。
- **先核后动（r102 教训）**：sheet-01 复看 + `frame-0200` 原尺寸 —— 片内补丁最外一圈**仍是方格**、三角带整条沿缝、带内是格级三角，**没有长针**；本仓页面截图（`patch-seam-band-on-r267.png`）里针成片 → 缺口成立，不是过期账。
- **判据翻案（第 102 条规律）**：r267/r268 把针记成「一端 0、一端 1 格的薄楔子」。本轮加三个只读账（`seamCross` / `needleByTag` / `weldGroups`）后读数很清楚：针状三角 **461/1608 全部来自四边裂口**（tri 裂口只 21 片），典型样本里**端帽 1.556 格、缝长 0.994 格**、鞋带面积 0.071 格² 却拆出 0.13 格² 两片 → 那是「长 1 格、厚 0.07 格」的**扭结平行四边形**。薄四边形**不插点就没有任何三角剖分不含细三角**，所以「换对角线」「绕形心扇出」都是死路。
- 本轮改码：`stitchPatchSeams` 的焊接从「全体两两最大间距 ≤ tol 才整组焊」改成**按距离聚类**（并查集 + 组直径校验，`weldCluster` 旋钮，默认 1；0 = r267 口径可复现）。读数：穿缝 **123 → 99**、缝带 **1608 → 1558**、weldEdges 203→246 / weldVerts 301→327、针状度 p50 3.36→3.28 / p90 **35.68 → 34.47**、翻面恒 0、非流形 0。
- **否掉的路径（量完回滚）**：针状裂口**绕形心扇 4 片** → p90 35.68 → **50.72**、max 2747 → **38387**、带 1608 → 1730（薄四边形的形心正落在「腰」上）。代码已回滚，函数里留注释。
- 仍缺：真解只能在**两侧边上插投影点（Steiner）把扭结四边拆成 3 条子带**，插点在对方格边上必生 **T 字接头**，须连**修边**（邻格按插入点重三角化）一起做 —— 1.5–2 整轮，本轮不切半件。带宽维持 r268 定案（默认口径 1.255 格，大补丁口径与「正方」互斥）。
- 验收：`patch-seam-stitch.mjs` **PASS 43/0**（新增 ⑥ 段 3 条 + `weldCluster=0` 旧口径回归锁）、`grid-patch-square.mjs` 20/0、`grid-patch-rigid.mjs` 17/0、`patch-seam-band-browser.cjs` **PASS 8/0**（页面 bandCells 600 / p50 1.739 / aspect p90 24.28 / seamCross 15 / flips 0 / 0 error）。截图两张 ViewImage 实看：针仍成片。
- 证据 `artifacts/coverage/1459169210752507904-review-r270.md`。

## 三·268、第 268 轮（A 类仍空 → B 一组 `1459169210752507904` 只做「带宽」残差：两个补丁尺度口径分开量，默认口径已到 0.788 格且不翻面；大补丁口径与「补丁内精确正方」互斥 → 定案）→ **仍 partial（账不动：done 225 / partial 23）**

- 取组：`coverage-lock` IDLE → :8769 已 200（serve.py 已跑 3h18m）→ lock start；`--take 4` **0 条**（285/285）→ A 类（TOP 18 路径列全 ✔）连续多轮为空 → 按规则取 **B 类 1 组**（TOP #10 的 1459，收 r267 挂的第 1 条残差）。
- **先核后动**：r267 的 `bandWidth p50 2.598` 是**大补丁口径**（mergeRate .95）的数，前几轮把两个口径混着和片内「1 格」比。本轮把口径拆开量，结论分两条。
- 本轮动作：`stitchPatchSeams` 加 `edge` 旋钮（边界顶点只挪 `1-edge`；边界判据 = 块内被 <4 格用到或被块外格共用，`occIn` vs `globalOcc`）。**默认 0，r267 行为一行不变**；浏览器默认档读数与 r267 逐项一致（bandCells 610 / flips 0 / bandWidth p50 1.73）。
- 读数（radius22/rigid20）：默认口径 1.198 → **1.02（edge .2）→ 0.788（edge .5）**，缝带三角 1608→**1084（−33%）**，翻面 **0/0/0**；大补丁口径 2.598 → 2.204 → 1.451，但翻面 **0/5/54**。`edge=1` 时缝带整体消失（bandCells 0）而补丁翻面 14 → 折中到顶等于不要补丁。
- **定案**：大补丁口径下「带宽 1 格」与「补丁内精确正方」互斥（位移是整块重排的累积，单点最多 4.53 世界单位 ≈ 8 格，按住边界就砸在第一圈格子上）。这条不再排期，旋钮留作对照档；要真到 1 格只能改生成期。
- 仍缺：针状度 p90 **35.68 未动**（截图 `patch-seam-band-on-r267.png` 复看仍见细长针）→ 下一轮只剩「整条缝链 strip 化 + 长边细分 + 修边（T 字接头）」。
- 测试：`patch-seam-stitch.mjs` **39/0**、`grid-patch-square.mjs` 20/0、`grid-patch-rigid.mjs` 17/0、`patch-seam-band-browser.cjs` 8/0。证据 `artifacts/coverage/1459169210752507904-review-r268.md`。

## 三·267、第 267 轮（A 类仍空 → 表外一组 `1704246032626762189` 变密度斑块：跨地形 × 跨距离整组对照补上，「近景距离衰减档」证伪）→ **✔ 已收口（done 224 → 225 / partial 24 → 23）**

- 取组：`coverage-lock` IDLE → :8769 已 200 → lock start；`--take 4` **0 条**（285/285）→ A 类（TOP 18 路径列全 ✔）连续多轮为空 → 按规则取 **B 类 1 组**（收 r260 给这条留的两条残差）。
- **先核后动**：sheet-00 重看 + 原尺寸 `frame-0100`（远）/`frame-0200`（第 2 镜近）/`frame-0450`（第 4 镜）。第 2 镜的近景**斑块并没有消失**，草地上仍是同一套疏密不均的暗绿斑，只是边缘摊到更多像素。
- 本轮把 r260 的 ②「近景距离衰减档」量成数：同一口径（640²、草地掩膜、25px 高斯带通、亮度振幅 SD）下远镜 frame-0100/0450 = **19.41 / 17.89**，近镜 frame-0180/0200/0260 = **20.55 / 20.70 / 22.15** → **近/远 1.07–1.25×，振幅不随距离衰减**；消失的是**边缘锐度**，不是振幅。该残差**证伪**，不新增档位。
- ①「跨地形 × 跨距离整组对照」→ 新测 `tests/blotch-atlas-matrix-browser.cjs`：同一套参数（scale .09 / density .55 / strength 1 / bleed .14 / swirl 2.3 / segments .12）在 **quad 与 mixed × 全岛/中景/近景** 跑满 6 格。岛上上色占比 0.150–0.234、ΔL p90 3.9–5.0（>12 级仅 409–711 px）、25px 带通振幅 16.27/13.63（全岛）、屏幕梯度 p90 9.22→1.89（mixed）/ 8.16→1.45（quad，随距离单调变缓）、同状态噪声全 0；世界空间斑块间距 CPU 孪生 mixed **0.901** vs quad **0.985** 次/单位（比值 1.09，同一 world 尺度）。
- 页面入口：`blotches.html` 补「取景 全岛/中景/近景」三档（`#view`，写 `view.distance = base·k` 并出「每像素多少世界单位」读数）；验收 base 26.006 / 中景 16.124（0.62）/ 近景 10.922（0.42）/ 回位差 **0**。
- 差额（不计缺口）：总振幅 0.7–0.9× 片内（16.27 vs 17.89–19.41）；本仓 `scene=terrain` 是阶梯台地 + 砂色裸顶，片内是整块草岛（基色/生物群系属 `rock-island` / `town-visual` 的账）；噪声谱形无参数面板可反推，维持不可证。
- 坑（第 101 条）：**「近距离细节消失」先量振幅再下结论** —— 25px 带通这种固定窗在放大后会同时读小（斑块胀到窗外）与读大（边缘摊开），单看一个窗的 SD 会把「变糊」误判成「变淡」；要判「有没有距离衰减」用**上色量 ΔL（尺度无关）**或**多口径**，别只信一个带宽。

## 三·265、第 265 轮（A 类仍空 → B 一组 `823848950553780226` 尘团形制：发射改按行走距离、尺寸 4.3×、实测落进片内画幅宽区间）→ **✔ 已收口（done 223 → 224 / partial 25 → 24）**

- 取组：`coverage-lock` IDLE → :8769 已 200（`python3 tools/serve.py 8769` 已跑 31 分钟）→ lock start；`--take 4` 0 条（285/285）→ A 类（TOP 18 路径列全 ✔）连续多轮为空 → 按规则取 **B 类 1 组**（表外单条，收 r264 留的形制残差）。
- 先核后动：sheet-00/01/02 重看 + `frame-0100` 原尺寸 + 两处 4× 裁切 —— 片内 puff 大团 15–27px（3.7–6.6% 画幅宽）、脚边小团 5–8px（1.2–2.0%），相邻叠住成带。
- 病根（本轮定案）：**不是「密度不够」而是「尺寸差了 4.3 倍 + 落点按概率而非按距离」**。r264 note 写的「4–8px 稀疏点」是按近距机位量的，按画幅宽归一后旧档是 0.81%，片内是 3.7–6.6% —— 量口径错了才一直以为改密度就行。
- 读数：dense p50 **4.56%** / p90 **5.77%**（落进片内区间）、p10 2.59%；最近邻/直径 p50 0.083（叠住但不同心）；AO 分档 0.266–0.82 仍单调。
- 坑（第 100 条）：**「粒子的像素大小」不谈机位就没有意义** —— 必须按画幅宽（或单位身高）归一，否则近景 4–8px / 远景 12–16px 会被当成两个结论。

## 三·263、第 263 轮（A 类仍空 → 表外一组 `1215642481162887168` 水上小镇：补「逐块生长」时序 + 倒影强度四档定量对照）→ **✔ 已收口（done 222 → 223 / partial 26 → 25）**

- 取组：`coverage-lock` IDLE → 8769 起（起前 `curl` 000，`python3 tools/serve.py 8769` 后台拉起，1s 后 200）→ lock start；TOP 18 路径列全 ✔、`--take 4` 0 条 → 按规则只取 **B 类 1 组**（表外单条）。
- 先核后动：原尺寸重看 `frame-0150`/`frame-0320` + sheet-00 重看 —— 片内块是**整块带屋顶带色**出现，从中心塔楼往两侧接；水面下只有很淡的暗影，不是清晰镜子。
- 改码：`src/world/townDemo.js` 三处写入点改走 `write/solid/ink` 记录器（不传 `record` 行为零变化）；新增 `src/world/town-growth.js`；`src/world/app.js` 末尾 `?grow=` 入口；`src/world/view.js` 支持 `?refl=<0..1>`。
- 坑：① swiftshader 下同轮开第二个 page 必超时（r253 已记）→「终态 == 一次性生成」改**同页** `import generateTown` 后 snapshot/restore 对照；② 采样不能太密：`?grow=8` 时首个 read 已到 305/422 步，判据改成「相对终态比例」而不是绝对值。
- 收尾：本文件表外 + 三·263、`CHANGELOG.md` 顶部、progress `latest`/`next`、`coverage-queue --write`、`lock end` 全做；未 commit。

## 三·261、第 261 轮（A 类仍空 → B 一组 `926903893866541057` 风场：补「原作口径档」均匀场 + 雪穿建筑不遮挡）→ **✔ 已收口（done 221 → 222 / partial 27 → 26）**

- 取组：`coverage-lock` IDLE、8769 起（起前 `curl` 000）、`pmset sleep 0`；TOP 18 路径列全 ✔（A 类连续多轮为空）→ 按规则只取 **B 类 1 组**，收 r260 留在 `next[5]` 的方向决策。
- **先核后动**：r260 已判「片内均匀场、雪穿建筑不遮挡、红折线非风轨迹」，本轮原尺寸回看 `frame-0100`/`frame-0300` 复核一致 → 片内**只有一条机制**。
- 改码：`atmosphere.js` 新增 `uniformWind`/`setUniformWind()`/`windStats()`（避障层跳过、雪不查占用、`snowAlpha` 恒 0.6、雪层不做深度剔除）；`view.js` `setDebug('winduniform')`；`app.js` `?snow=1`（此前无此入口）+ `?winduniform=1`；头部注释把旧记「三维箭头阵 + 沿崖绕流」按 r260 结论改正。
- 读数：见上表外收口段。如实：同机位单帧静画两档差别很小，差异靠 `windStats()`（方向离散 0 vs 87.967°、实心内雪粒 0 vs 72）区分，不靠静画；片内雪迹长度/间距/密度未给参数、原文「可用于 shader」片内不可验，记为差额不计缺口。
- 验收：`tests/wind-uniform-snow-browser.cjs` PASS + `wind-trajectory.mjs` / `wind-flow.mjs` / `wind-snow-browser.cjs`（EXIT=0，默认档 `seededInSolid 0` 未回归）。
- 证据：`artifacts/coverage/926903893866541057-review-r261.md`。

## 三·259、第 259 轮（A 类仍空 → B 一组 `1459169210752507904` 补丁缝：把「带宽」量到格、非流形归零、补丁计数修口径；**病根翻案：带宽不是参数问题，是剪切正交化的固有位移**）→ **仍 partial（账不动：done 221 / partial 27）**

- 取组：TOP 18 路径列全 ✔、`--take 4` 0 条、其余 26 条 partial 的残余全是卡点 B（美术）/C（算法未公开）→ 唯一可执行的 B 只有本条的 `next[0]`。
- **先核后动**：原尺寸重看 `frame-0200` 判据帧 —— 片内是「6 块大补丁（最大约 10×12 格，内部严格正方）+ **宽 1 格**的三角带，交汇处 2–3 格」，没有长针区。
- 改码（`src/core/grid.js#stitchPatchSeams`）：① 新增按格计的 **缝带宽度读数**（每条裂口两侧对应点间距 ÷ `cellSize`，出 p50/p90/max）+ 针状度（最长边÷该边上的高）；② **非流形守卫**：补三角前查边已用面数，满 2 就丢并记 `bandDrop`；③ 生成期块号写进 `cell.patchBlock`、`patchLayout` 优先用它 + 新 `majorPatchCount`。
- 读数：`bandWidth p50 2.47 / p90 5.55 / max 7.94 格（cellSize 0.5699）`、`针状度 p50 5.28 / p90 36.97 / max 745`、非流形 **7 → 0**（丢 13 片）、`成块 6 / 全部 12`、flips 仍 0、四边 1331 一格未动。页面 `?square=1&rigid=20`：`p50 1.612 / p90 3.449 / max 5.009`、`bandDrop 24`、格 688+712=1400、0 error。
- **翻案（第 99 条规律）**：r258 把带宽当「补丁位移」记（`maxMove 4.53`），暗示调小位移即可。实测病根是**剪切本身的固有位移**——10×12 格补丁从 60° 菱形换到正交基，边上顶点必挪 ≈0.26×跨度×格距 ≈4.5 单位，任何整体平移/旋转都改不掉（`align=1` 只到 3.10，代价偏轴 14.11°）。片内 1 格带的成立前提是**两侧补丁共用同一条缝折线**（各自方格被这条线切掉最后一圈，切剩的碎块就是那条带）。→ 正解是「按缝折线裁剪 + 碎块三角化」，别再调收缩系数/锚点（这是第 4 次同型试错了）。
- 代价如实：被丢的 13/24 片三角是亚像素退化片 —— 页面截图丢前丢后 **md5 逐字节相同**，流形修好没付可见代价。
- 验收：`patch-seam-stitch.mjs` **PASS 29/0**（新增 ②b 段 4 条断言、超用边从「<0.5%」收紧成 **0 条**）、`grid-patch-square.mjs` **PASS 20/0**、`grid-patch-rigid.mjs` **PASS 17/0**、`patch-seam-band-browser.cjs` **PASS 8/0**；两张截图 ViewImage 实看。
- 证据：`artifacts/coverage/1459169210752507904-review-r259.md`。

## 三·255、第 255 轮（A 类仍空 → B 一组 `823848950553780226` 收 `next[2]`：命令路径换层判据从折线段改成逐点 navFloor 序列；另把 `next[0]` 的第 9 条路径实测否掉）→ **仍 partial（账不动：done 221 / partial 27）**

- 取组：`coverage-lock status` → IDLE；8769 起服务 200；`coverage-queue --take 4` 仍 **0 条**（285/285）；TOP 18 路径列全 ✔（A 类连续多轮为空）→ 按规则取 B 类一组：`823848950553780226`（227 帧 / 33.187fps / 6.84s，`next[2]`）。
- 先核实（r102 教训）：① 片子本体是**尘粒 AO**——sheet-00 全 100 帧实看：灰模崖壁一个方形凹口持续喷蓝色尘团，全程无路径线/旗标/HUD，故本片核缺口≠命令路径；② `next[0]` 的 `1459169210752507904` 试了第 9 条路径：`unshearPatches` 里的 `smoothSeam` 是**死代码**（`smooth` 恒 0、末尾从不调用），本轮接上并搜 `scale×smooth`（0/2/4/8/12），mixed 反向 **35→35**、`smooth` 仍取 0 → 「三角侧柔性层」不成立（翻转格第 3 点也在四边格里）；验证完**立即回滚**，`git diff src/core/grid.js` 为空、`square` 读数与 r244 逐项相同。→ 1459 仍挂 B（须整轮做独立过渡顶点表），本轮不再写折中。
- 改码：`src/world/battle-navigation.js#commandRibbon` 换层判据 `segClimb`（最近折线段两端 y 不同，全局）→ `climbAt`（逐点 navFloor 序列，±4 样本窗口）：窗口内有楼层变化=正踩楼梯→踏面；恒定=同层路过→钉 `floor*L`。修掉「爬升段起点被提前抬」与「两段楼梯间平走被误判成换层」；新增只读读数 `climbSamples` / `climbWin`。
- 验收：`tests/command-ribbon.mjs` PASS（quad 165 点 treads 5 / mixed 152 点 treads 4；同层穿洞 51 点、`maxY 0.550`、踏面 0）；`tests/path-samples-browser.cjs` PASS（两网格 `pathMaxY 0.5500`、mixed `tunnelSamples 194`、`closedTunnel {0,0.5}`）。
- 如实：尘粒 AO 仍为本地近似（卡点·C）；多点过渡专用夹具（两段楼梯+中间平走）未写 → 已并入下一轮 `next[0]`。
- 证据 `artifacts/coverage/823848950553780226-review-r255.md`。

## 三·253、第 253 轮（A 类仍空 → 表外一组 `1664566546683899905` 距离场裙带：查明外圈其实是等比外推、凹岸自交 3.72%）→ **✔ 已收口（done 220 → 221 / partial 28 → 27）**

- 取组：A 类仍空（TOP 18 路径列全 ✔）；`next[0]` 的 `1459169210752507904` 仍须整轮，不切半轮；取表外单条 `1664566546683899905`（340 帧 / 33.33fps / 10.2s）。
- 核实（不是抄 note）：note 末句写「无可执行迁移项」——查证后发现**有**：`buildShore` 的 halo 外圈是 `s + (b-s)*1.35`（等比外推），而 `b` 只是「march 到 0.775 再平滑 6 遍」的蓝线；片里配文那句「offsetting along normals breaks down in bays」正是这个失败的描述。真页面实测 mixed 外圈 **30/806 = 3.72% 三角绕序反向**，外推距离 min 0.568 / p50 0.922 / **max 2.835**（设计距离 1.046）/ CV 0.474。
- 改码：`src/water/shore.js` 外圈改为沿平滑方向在场上 `march` 到固定**设计距离** `(reach+foot)×1.35×skirtWidth`，走不到/撞栅格 99 时退回等比点并统一 `min(hd, haloTarget)`；再加一道**次序约束**（外圈每边走向须与岸线同向 cos≥0.35，否则两端 ×0.6，下限 0.35×设计距离，最多 32 遍）。`?skirtField=0` 留旧档做 A/B；`view.shoreRings` 出逐点外推距离账。
- 读数：mixed 反向 **30→2**（3.72%→0.25%）、max **2.835→1.046**、CV **0.474→0.204**、march 命中 354/403；quad 反向 **45→15**（5.16%→1.72%）、max **2.871→1.046**、CV **0.508→0.227**。
- 验收：新测 `tests/shore-skirt-field-browser.cjs` PASS（双网格、同页 A/B）；回归 `tests/shore-skirt-breakup-browser.cjs` PASS（分段 9→12 / 12→13、缝隙 0.4293→0.2779、常亮档 gapShare 0、像素差 18636/17601px、噪声 0、seamErr 2.33e-15）。`tests/shore-browser.cjs` 本轮红（30s 等 `window.rea` 超时，该用例走 `localhost`；同服务器 `127.0.0.1` 用例正常 → 用例自身取数路径问题，未计入验收）。
- 如实：quad 仍有 1.72% 反向三角 —— 夹缝里场本身到不了设计距离、退回等比点后被次序约束压到最短，不是缺机制；原作精确场公式与手绘晕色调未公开（定案）。
- 证据 `artifacts/coverage/1664566546683899905-review-r253.md`。该条自成一组，**无剩余机制缺口**。

## 三·252、第 252 轮（A 类仍空 → 表外一组 `1205420678859632640` 冠 alpha：把 r250 挂的「随视角的定量曲线」做成可复算的读数）→ **✔ 已收口（done 219 → 220 / partial 29 → 28）**

- 取组：A 类仍空（TOP 18 路径列全 ✔）；`next[0]` 的 `1459169210752507904`（独立过渡顶点表，须 1.5–2 整轮）仍不切半轮；取 `next[2]` 单条 `1205420678859632640`（443 帧 / 28.13fps / 15.75s，B 类）。
- 全片核：sheet-00 / sheet-02 / sheet-04 本轮 ViewImage 实看（sheet-01/03 沿用 r250），另回看原尺寸 frame-0200 / frame-0255。片内：墙脚盆栽圆冠的轮廓始终是叶簇状；0249→0250 一帧内整幅套三角网并保留到 0442，**冠在三角网下只有十来片三角** → 叶簇边只能来自 alpha 镂空而非几何。
- 核实（机制侧）：`leaf-surface.js#leafPattern`（球面 uv `atan/asin` 读共享 128² 图集右下 32² 角）+ `#leafCoverage`、`vegetation.js:242-258`（`rim=1-|N·V|` → `leafCoverage(1-rim,pattern)` → discard + 切口墨带）、`leaf-depth.js`（阴影同源）、`leaf-impostor.js`（远冠替身）全部在位；页面入口 r250 已补。
- 本轮闭合的唯一缺口 = **冠 alpha 随视角的定量曲线**：新测 `tests/leaf-crown-alpha-pitch-browser.cjs`（只留树冠 + 藏墨线外壳 + 洋红底，用「非洋红」判掩膜），六档俯仰 0.55/0.70/0.85/1.00/1.15/1.30 → 覆盖比 **0.936/0.935/0.936/0.936/0.921/0.952**，被叶片 alpha 咬掉 **6.4/6.5/6.4/6.4/7.9/4.8 %**；解析式 (0.08+0.35·p̄)²（p̄=0.5）= **6.50%** / 覆盖 0.935，逐档都在 ±3.5% 内。
- 咬边形状：被咬像素到冠轮廓的深度 **p50 = 0、p90 ≤ 2px**（六档一致）→ 缺口是沿掠射轮廓一圈，不在冠内挖洞；这就是「alpha 被视角调制」的可验证形制。
- 如实：① |N·V| 径向分箱存活率曲线很平（0.904→0.956），因为切口只有 0–2px 宽，径向分箱分辨不出亚像素环 —— 别把这条当强曲线，能定的是面积比 + 咬边深度；② 原作手绘叶簇纹样无源，本地为程序叶纹近似，记「如实（美术近似）」不记机制缺口（同 r243 / r251 记法）。
- 试错（都量完回退，src 零改动）：单株隔离（另建只含目标株的 `InstancedMesh`）→ 整片被 discard（比 0.059/0.000），因冠材质 `uLeafCenter` 按原实例写死；亮度阈值判掩膜 → solid 档反向外壳把冠缘画暗，solid 反而比 atlas 小 7%，方向判反；相邻档 XOR 翻转量 → 被机位平移主导（4.6 万 px）。
- 规律（第 97 条）：**「半透/alpha 类机制」的掩膜不能用亮度阈值判** —— 反向外壳墨线、暗部都会把边缘压到亮度阈值以下，必须先藏掉外壳并换成「与纯色底不同即前景」；否则会得出「开了 discard 反而更大」的反向结论。
- 证据 `artifacts/coverage/1205420678859632640-review-r252.md`，截图 `leaf-crown-alpha-pitch-low.png` / `-high.png`（ViewImage 实看）。该条自成一组，**无剩余机制缺口**。
- 下一轮建议：① `1459169210752507904` 独立过渡顶点表（整轮预算，唯一纯工程残差）；② 余 28 条 partial 全 runtimeAccepted，残差为 B 资产 / C 算法，再提 done 只能按「片里到底有没有那东西」逐条证伪标签；③ 若继续做 B 类，优先挑「残差写在 note 末句、但已无模块级落点」的条目先 grep 复核，别再按标签排队。

## 三·251、第 251 轮（A 类仍空 → B 一组 `1769641473895432220` 球面多格联合「最差边」：病根查明为跨单元共享角点无条件平均，改加权协商）→ **✔ 已收口（done 218 → 219 / partial 30 → 29）**

- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取 `next[1]`（479 帧 / 19.35fps / 24.7s）。`next[0]` 的 `1459169210752507904` 仍是 30 条 partial 里唯一「纯工程残差、无 B/C 卡点」的一条，但它是**独立过渡顶点表**（动拓扑：469 个边界顶点按两侧各留一份 + 512 条 seam 边补三角带，且 `edgeNeighbors/edgeTwins` 可逆、外圈钉点不动），r248/r249/r250 三次都判「须 1.5–2 整轮」，本轮 60 分钟上限装不下 → 不切半轮，继续挂 `next[0]`。
- 全片核：sheet-01（0100–0199）、sheet-03（0300–0399）本轮 ViewImage 实看；sheet-00/02/04 沿用 r250。片里：线框球 → 黑球（0105–0111）→ 素球出米色方格（0112–0140）→ 绿陆扩散（0141–0199）→ 地形视图（0200–0399）；格墙始终**径向**、高层不变大、无翻折。0105–0139 是上色序，与 relax 无关。
- 核实（推翻 r250 归因，关键）：r250 记的两条是「joint 最差边第 6 层 0.568 反比 spring 0.297 差」「edgeTol=0.2 压不住（0.554）→ 没有绝对上限」。本轮把同一 prev 链拆成三段量：**单元内**最差边只有 **0.0393**，`capPenalty=0`（放开墙倾斜上限仍是 0.0393）→ 差额既不是 lean 上限，也不是 fit 算法没到底；真因是页面 `jointGroupLevel` 在跨单元共享角点上**无条件取平均**，声明模块（3 格，`f` 收紧）与邻居大组件（`far` 大、`f` 被顶在 1）折中后，模块的边被拉长约 30% → 0.5746。
- 改码：① `module-group-fit.js#worstEdgeDescent`（`minimax`，只动最差边两端、只在全局最差严格下降时接受）+ 上限口径 `jacobiWorst / freeWorst / capPenalty / boundWorst`；② `edgeTol` 补不变量「**拒收不得把结果变差**」→ 分格拟合更差时保留联合解并记 `edgeTolMissed`；③ `planet.js#jointGroupLevel` 改为 `modulePriority` 加权协商（模块提案计 w 票、其他单元各 1 票），默认 **w=3**。
- 取舍曲线（同一页面同一链，模块最差 / 全局最差）：w=1 `0.5746/0.6502` → w=2 `0.3351/0.8781` → **w=3 `0.2361/0.9500`** → w=5 `0.1483/1.0185` → ∞ `0.00003/1.0725`（绝对优先试过后否掉：邻居独自吃掉全部差额，全局最差破 1）。
- 验收：新测 `tests/planet-joint-minimax-browser.cjs` PASS —— 页面 `groupReport.worst` **0.57458 → 0.2361**，六层 0.0241/0.0457/0.1575/0.1135/0.2200/0.2361 **全部 < spring**（0.0984/0.1779/0.2015/0.2689/0.2398/0.2971）、且都在既有 0.35 线内；`lean 28.44°≤30`、`folded 0`、0 error。回归 `module-group-fit.mjs` 7/7（含改写用例）/ `module-group-conflict.mjs` 9/9 / `sphere-relax.mjs` / `planet-joint-groups-browser.cjs` / `sphere-joint-solver-browser.cjs` 全 PASS。
- 如实：**邻居让步代价真实** —— 全局最差边长差 0.65 → **0.95**（页面「最差边长差 95.0%」读数即此项），根因是共享顶点表；要两侧各自保形须上独立过渡顶点表（与 1459 同类，未做）。`minimax` 在协商后不再单调（L2 +0.005 / L4 +0.012 / L6 +0.001，L3 反降）。原片无模块分组语义与数值。
- 规律（第 96 条）：**「最差边没有上限」要先拆开量「单元内」与「协商后」两段** —— 单元内已到极小极大解（0.039）、cap 也没顶死（`capPenalty 0`）时，问题必然在单元之间的**共享角点协商策略**，而不是拟合算法或几何约束；直接去调 `edgeTol` 或加迭代只会白忙（r229–r250 在这条上反复试的是拟合侧）。
- 证据 `artifacts/coverage/1769641473895432220-review-r251.md`。该条自成一组，**无剩余机制缺口**。
- 下一轮建议：① `1459169210752507904` 独立过渡顶点表，给整轮（≤90 分钟）预算；② 若不动拓扑，可把本轮 w=3 的邻居让步当入口，先量「独立过渡顶点表能不能把 0.95 拿回 0.39」再决定要不要动 1459 —— 两条其实是同一个病（共享顶点表）；③ 余下 28 条 partial 已全部 runtimeAccepted，残差是 B 资产 / C 算法未公开，再提 done 只能靠证伪标签。

## 三·249、第 249 轮（A 类仍空 → 表外一组 `1260586697538113537` 编辑特效错拍：主场景运行验收补齐）→ **✔ 已收口（done 217 → 218 / partial 31 → 30）**

- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取表外单条 `1260586697538113537`（167 帧 / 33.333fps / 5.01s）。开工 `lock status` IDLE → `?:8769` 000 → 起 `python3 tools/serve.py 8769` → 200 → `lock start`；收工 `queue --write` + `lock end`。未 commit。
- 全片核：sheet-00（0000–0099）+ sheet-01（0100–0166）两张全看 + 0030/0062/0150 原尺寸。片里四件：① 慢推的**固定临水机位**（全片零剪辑点）；② 楼体**逐块**长出（两座粉圆塔 0080–0150 逐层长高）；③ 落水块脚下**白冠水花 + 两圈白环 + 水滴**（0062 原尺寸最清楚）；④ 同段内既盖也拆（原文点明由 undo/redo 栈驱动）。
- 核实（关键）：机制全在 —— `worldmesh.js:161` 差分出 `edits`（>40 格静默丢，回放期放宽 600）→ `view.js:1524` `editFx.push` 排程（`edit-fx-schedule.js` 变心径向波 + 0.045s，maxSpan 1.4s）→ `view.js:1566` render 里到期 `effects.onEdit`（`effects.js:219` 弹出 / `splash-c07` crown 水花 / 灰尘）。旧 note 的残差「导演镜头轨迹 / 剪辑节奏 / 逐动作元数据」**不是片中机制**（相机是一台慢推的固定机位、没有一个剪辑点）→ 属演示/机位差；真缺的是**主场景运行验收**：此前只有 node 纯数据层测试，r56 的浏览器证据是 `/tmp` 一次性脚本、仓内不可复跑。
- 验收：新测 `tests/edit-fx-main-browser.cjs` **11/11 PASS** —— 默认开档 `splashStyle=crown`；12 格批真 rebuild 后 12 条全排队、`due` 相邻差**中位 0.045s**；逐帧（1/60）推时钟 drain **每帧恰 1 条**、间隔中位 0.05s、全批跨度 **0.4999s**（11×0.045=0.495 理论）、12 条全到期；`effects.crown.n` **+12**；拆除 8 格 8 条错拍 + **灰尘 8 次**；真渲染 4s（swiftshader 1–2 fps）内真帧发 4 条排空 → `view.js:1566` 那条 drain 真在跑；`?editfx=0` `enabled=false / pending=0 / dropped=12 / onEdit 0`；0 console error。截图 `edit-fx-stagger-r249.png`（ViewImage 实看：岛左下水线白冠水花、塔与墙在改形中）。
- 回归：`edit-fx-schedule.mjs` / `snapshot-replay-fx-r56.mjs`（14 帧回放 → 弹出 12 / 水花 8 / 灰尘 5）/ `obj-replay.mjs` 全 PASS。
- 如实：不录镜头轨迹（片内为演示机位，要复现只能外部录屏）；步长固定 0.045s 近似原片 2–4 帧/块；单笔内拖动顺序原片快照亦不可恢复（本仓用径向波确定序近似）；音效默认关。
- 规律（第 95 条）：**「导演镜头/剪辑节奏」这类残差要先问「片里到底有没有剪辑点」** —— 本片 167 帧零切点、只有一台慢推相机，把它记成机制缺口会让一条已实现并有 node 测试的片子永远卡在 partial；正确做法是把演示差写进如实口径，再补一条真页面验收。
- 证据 `artifacts/coverage/1260586697538113537-review-r249.md`。该条自成一组，**无剩余机制缺口**。

## 三·248、第 248 轮（A 类耗尽复核 → 队列尾审计，零收口：done 217 / partial 31 账面不动）

- 开工：`lock status` **IDLE** → `?:8769` 返回 **000**（serve.py 未起）→ `python3 tools/serve.py 8769` 后台起 → 200 → `lock start`；`coverage-queue.mjs` 输出「视频 285 · 已核 285 · 剩 0 / 有笔记 TODO·PARTIAL 0 / 完全未登记 0 / 下一批 0 条」——**队列本身已空**，只能从 `progress.next` 取组。
- A 类复核：TOP 18 的「路径」列全为 **✔ 已收口**（无一行 A）；`一、主题分布` 记的「A 可验收 3」已在 r103–r247 全部吃完 → A 类确认为空，本轮按「A 吃完取 B、一次 1 组」应取 B。
- 31 条 partial 逐条核卡点（读 `learn/data.js` 的 note + `where` 落点）：30 条已标 **卡点·B/C**——美术资产 14（云形/图集/手绘轮廓/雕饰/贴花）、原片算法未公开 11（岩岛生成/距离场/反弹/风场/QA/地形位移）、源证据缺失 1（存档位流）、换批运行时接入 2（球面 World 运行时）、形制+美术 2；**唯一有可执行残差的是 `1459169210752507904`（独立过渡顶点表，r244 已量到边级，须 1.5–2 整轮）**，`906416813810049025` 只剩「洞口硬边形制 + 机位」。
- 本轮**未取组、未改码、未记任何 clip**：60 分钟窗口内没有一组能走完「核实 → 改码 → 测试 → 像素/运行验收 → 证据」；按红线「不许把 1.5–2 轮的事切成半轮反复试错」「没全片看过不许 done、仍有仍缺就保持 partial」，宁可零收口也不打虚账。
- 旁证（机械筛查 `where` 模块 × 根目录 `*.html` 引用）：6 个模块**无页面入口**——`cloud-motion.js`（1852334860137849222）、`mesa-field.js`（1708815475801505819）、`bn-island-field.js`（1579474420749725696）、`edit-fx-schedule.js`（1260586697538113537）、`leaf-depth.js`（1205420678859632640）、`town-visual.js` + `courtyard-grass.js`（1197909675443916803）。**但这 6 条记录里写着的缺口都不是「没入口」**（补页面不会让任何一条转 done），只列进下一轮候选，不当 A 类冒充收口。
- 仅读核参照仓：`find ../REACode -iname '*.png' -o -iname '*atlas*'` 在本工作树下**无输出**（该相对路径取不到内容），所以「拿旧仓原始图集证伪卡点·B」这条路本轮没走通，需先确认参照仓真实路径。
- 下一轮建议：① `1459169210752507904` 独立过渡顶点表，给整轮（≤90 分钟）预算，别再切半；② 若要继续提 done，唯一有杠杆的是**证伪卡点标签**（r146–r152/r208 只读裁判对拍），先定位参照仓；③ 6 个 NO-PAGE 模块只做入口不会转 done，别当 A 类。

## 三·247、第 247 轮（A 类仍空 → 表外一组 `1710031224838771027` 五特征 H/S/L 色容体面板：逐轴格数 + 页面入口 + 运行验收）→ **✔ 已收口（done 216 → 217 / partial 32 → 31）**

- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取表外单条 `1710031224838771027`（515 帧 · 16.55fps · 31.08s）。开工 `lock status` IDLE → `?:8769` 000 → 起 `python3 tools/serve.py 8769` → `lock start`；收工 `queue --write` + `lock end`。未 commit。
- 全片核：sheet-00..05 六张 + 0000/0060/0300/0440/0514 原尺寸。片里四段：① 五行折叠 + 五条色带（0000–0055）；② Grass 展开 `H 5 0.51–0.90 / S 3 0.31–0.63 / L 3 0.44–0.59`，下方 5 块小色格 + 色带（0056–0115）；③ 鼠标在行标题上移动/折叠，色带不动（0116–0399）；④ Cliff 展开 `H 4 0.06–0.25 / S 3 0–0.52 / L 3 0.47–0.79`（0400–0450）→ 末帧 Roof 色带整条变紫、Grass 首格紫灰（0451–0514）。
- 核实（关键）：片里**没有**地形三轴/八角点色容体、也没有 3D 场景 —— 全片就是面板；而本仓 `src/ui/shading-panel.js` 的 8 角点取色器面板 r55 G1 就在，`view.shading.setCorner` 只改 `uShCVC` uniform 不重烘 → 旧 note 的「不可运行」不成立；真缺口三条：逐轴格数做不出（`sampleColorVolume` 的 `steps` 只能一个数）、五行 HSL 面板无页面入口（`color-lab.html` 只有 ground 一条 H 起/止）、无运行验收。
- 改码：`sampleColorVolume` 收 `[h,s,l]`（`axisSteps` 逐轴校验，`n===1`/非整数/长度≠3 抛 RangeError；单数字路径逐位不变，`color-volume-features.mjs` 46–48 行三条例外仍过）；新增 `colorVolumeTerrainHSL`（同一分类器 Beach/Cliff/Flowers/Grass、按特征各给格数、返回逐像素 `feature` 掩膜）；新页 `color-volume-lab.html`；Cliff 默认 `H4` 对齐片内。
- 验收：`tests/color-volume-hsl-panel.mjs` PASS（u/v/w 沿轴 5/3/3 档、掩膜和 = 像素数、Roof 不进预览、单特征改动零泄漏、12 格色带）；`tests/color-volume-author-browser.cjs` **PASS 全项**（5 行 × 9 控件、色带 60 格、改 Grass H 变 66558px 全在 Grass 掩膜、改 Cliff L 变 7624px 全在 Cliff 掩膜、格数连续档唯一色 70→29395、改 Roof 画布 0 差而色带变、复位 0、重载 SHA 一致、0 error）；回归 `color-volume-features.mjs`/`color-volume-corners.mjs` PASS；截图 `color-volume-author-{baseline,grass}.png` 均 ViewImage 实看。
- 如实：色带固定 12 格（片内更密）；片里无 3D 场景，左侧 300² 预览为本仓自加；3D 侧仍是 8 角点 OKLab + 3 桶 HSL 两条路径（`color-volume-features-browser.cjs` 的 GPU 验收），面板不直接改 3D uniform。
- 规律（第 94 条）：**「原作工具不可运行」这类标签要先看片里到底在操作什么** —— 本条片内只有 Inspector，机制就是面板本身，把面板做成可运行 + 逐特征零泄漏，比去复现 Unity 的面板控件更接近原片；顺带发现「逐轴格数」这层形制原先根本没做（单数字 steps 抹平了 H4 与 H5 的差别）。
- 下一轮建议：① `1459169210752507904` 独立过渡顶点表（唯一还有可执行残差的 partial，需整轮 1.5–2 轮预算）；② 余下 31 条 partial 里 30 条标 卡点·B/C，再收仍按 r146–r152/r247 的办法先证伪标签（本轮第 31 次同型）；③ `906416813810049025` 的硬边按面二值化（纯形制）。

## 三·246、第 246 轮（A 类仍空 → 表外一组 `890611046435627008` 火团抛射：`torches` 接进主场景默认档）→ **✔ 已收口（done 215 → 216 / partial 33 → 32）**

- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」取表外单条 `890611046435627008`（666 帧 · 30.6fps · 22.2s，"Just a birthday gif from yours truly"）。开工 `lock status` IDLE → `?:8769` 000→起 `python3 tools/serve.py 8769` → `lock start`；收工 `queue --write` + `lock end`。未 commit。
- 全片核：sheet-00..06 七张 + 0060/0115/0240/0610/0660 原尺寸。片里四件：三层台地混战、金色「Move」命令牌（0045/0305/0392）、**橙色火团从画外抛物弧飞向屋顶 + 命中后屋顶持续燃烧**（0115 原尺寸）、击杀飘字 +6/+6/+12/+192（0610 原尺寸）。
- 核实（关键）：旧 note「原火焰/抛射/奖励动画仍缺」→ ① 火团抛射 r56 就落码（`battle-c03.js#torchStep`：贴屋 1.3 内 + 层差 ≤1、2–2.8s 一枚、内核 `#ffb340` + 加法辉光 `#ff7a30` + 火星、命中 `burn += 1.1`），**但 `torches` 一直默认关** → 主战场开打期间屋顶不烧，只有失守后 `houseFx` 爆一次（第 2 次同型于 r243 的 houseFx）；② 奖励飘字 `KILL_VALUE` 金色走同一池（`battle.js:1500 #damagePopup kind='kill'`，`kill-popup-browser` / `damage-numbers-kind` 已覆盖）→ 不是缺口；③「Move」牌属 1016680972610359298，本片不复核。
- 改码：`C03_DEFAULT_ON = ['houseFx', 'torches']`，`?torches=0` 关档；`tests/c03-battle.mjs` 默认档断言同步（并在用例里 `set('torches', false)` 复位，其余用例不动）。
- 验收：新测 `tests/torch-fire-main-browser.cjs` **16 项 PASS** —— 默认开 / 真抛（quad 9s **2 枚**、mixed **2 枚**，屋 4s 失守后停抛）/ 抛物线 `maxSlack 0.5439`（= `sin(πt)·0.55`，19 采样）/ 命中 burn **5.05 vs 关档 4.02（差 1.03）** / 屋周橙色像素 **299 vs 0** / 整帧差分 121859px 其中 79.0% 落屋格 / 噪声 0–2px（首跑 2px、次跑 1px，swiftshader 加法辉光 AA 抖动，记录未隐去）/ 0 console error。回归 `c03-battle.mjs` PASS。
- 如实：片中火团是带火焰贴图的精灵，本仓是球体 + 加法辉光；片中失守后仍有零星火团，本仓 `h.lost` 守卫即停抛；关档截图那片深灰是失守屋烟柱近景，放大了整帧差分 → 火团证据只认「橙色像素 299 vs 0」与 `maxSlack`。
- 证据：`artifacts/coverage/890611046435627008-review-r246.md`。该条自成一组，**无剩余机制缺口**。

## 三·245、第 245 轮（A 类仍空 → 表外一组「洞口占用互斥」两片 `797119718477991936` + `906425294533394432`）：占用表按**净宽**定价，窄口单列、宽拱并行 → **✔ 已收口（2/2 片 done，done 213 → 215）**

- 取组：`next[1]`「洞口占用互斥：多单位同抢一个洞口的让行/排队」。两片同一条缺口，一次 1 组 B。
- 核实：r238 已把门价计价单位判清（跨几个洞口、洞身平价），剩下的「谁在洞口」确实没有 —— `battle-navigation.js`
  全文只有代价函数，没有任何跨单位状态；`traffic-stress` 只做软分离，不做闸口。**判 B 成立**。
- 片内事实（本轮重看）：797 的拱洞净宽 **5–6 个球径**（frame-0050 原尺寸），全片**没有**排队帧；
  906 全片**没有单位**，只提供「一条洞道两个洞口、洞口远宽于体径」两条几何判据
  → 所以容量只能按净宽算，**不许**把「所有洞口都单列」当默认（那会发明片里没有的拥堵）。
- 改码：新 `src/world/door-occupancy.js`（占用表 + FIFO 队列 + ttl + `capacity(width,radius)`）；
  `battle-navigation.js` 加 `mouth(a,b)`（同层、一侧 covered 的格边，key 双向同值）/`mouthStats()`；
  `battle.js` 走路分支过洞口前 `claim`，被拒停在洞前，占着挪不动 >0.3s 主动放行，离开即 `release`，
  每帧 `sweep` 清死者；`battle.doorReport()` 只读账；`?doors=0` 关档。
- 读数（真页面同世界 136 洞口、最小净宽 0.292）：宽口 6 人 `waits 4 / insideMax 4 / 32.80s`；
  大体型（体径 0.25）在 0.29 窄口 `maxHolders 1 / waits 10 / 33.47s`；关档 `waits 0 / 32.60s`（负对照）。
  定点夹具：窄口 0.34 → 成批 2/2/2、waits 4、8.27s；宽口 1.0 → 六人同一拍、waits 0、6.10s；
  宽口+半径 .25（容量 1）→ 单列 6 次、waits 10、12.90s；关档窄口 insideMax 6、6.13s。
- 验收：新测 `tests/door-occupancy.mjs`（模块 7 组断言）、`tests/door-queue-battle.mjs`（4 档 A/B）、
  `tests/door-queue-browser.cjs`（真页面 3 档，截图两张 ViewImage 实看）；回归 `layered-nav-holes` /
  `battle-navigation` / `traffic-stress` / `unit-clearance` 全 exit 0。
- 如实：片内不显示排队 → 时序证据只能来自夹具；容量公式是物理推断；门价常数 1.35 仍无片内依据（未动）。
- 证据：`artifacts/coverage/797119718477991936-review-r245.md`、`artifacts/coverage/906425294533394432-review-r245.md`。

## 三·244、第 244 轮（A 类仍空 → 续收 `next[0]`）：`1459169210752507904` 补丁缝残差量到**边级** + 再否掉两条折中 → **仍 partial（账不动：done 215 / partial 33）**

- 取组：A 类仍空（TOP 18 路径列全 ✔）→ 按「A 吃完取 B、一次 1 组」续收 1459。开工 `lock status` IDLE → `?:8769` 200 → `lock start`；收工 `queue --write` + `lock end`。未 commit。
- **边级归属（本轮唯一新读数）**：反向 35 格（18 四边 + 17 三角）的 116 条边里 **74 条是 quad↔tri 的 `seam`**、`patchRim`（四边↔四边跨补丁）7 条、inner 34、tri 6、rim 2；
  全网格 `seam 512 / patchRim 28 / tri 78 / rim 132 / inner 2341`，跨边界顶点 **469/1519（30.9%）**。
  → 以前都以为「缝 = 两块补丁之间」，实测**反向发生在补丁与三角过渡带的交界**：补丁↔补丁只有 28 条边，根本不是主战场。
- **否掉第 7 条折中（补丁私有点）**：只搬「≥3 面共点且全是本补丁四边格」的顶点、边界点冻结 → 反向 **35→87**、四边格角偏差 p90 **0.00°→69.81°**、`maxMove 3.4021`。
  原因：边界点留在松弛位、邻点跳到精确格点，形变全挤到第一圈（比现在更歪）。已回滚。
- **否掉第 8 条折中（加大等比收缩）**：收缩上限 6 步放开到 30 步，整条曲线 `scale 1.000/0.886/0.785/0.695/0.603/0.545` → `反向 71/35/15/3/2/3`。
  **缩到 0.545（补丁内缩 45%，画面已不可用）仍有 3 格反向，且 0.603 之后反弹** → 「缩一缩就压下去」定量证伪（第 78 条规律的定量版）。已回滚。
- 现档与 r233 逐位相同：`{patches:6, applied:1, flips:35, scale:0.886, maxMove:3.9295, roundErr:0}`；`git status` 里 `src/core/grid.js` 无改动。
- 验收：`tests/grid-patch-square.mjs` 20/20、`tests/grid-patch-rigid.mjs` 17/17、`tests/grid-patch-square-browser.cjs` 15 项 PASS（页面 `squareInfo {patches:3, flips:8, scale:0.886}`、688 格 = 488+200、补丁 4 块、`seam 367 / patchRim 6`、0 error）、`tests/grid-patch-families-browser.cjs` PASS；截图 `grid-patch-square-{off,page}-r244.png`（均 ViewImage 看过：关档斜菱形阵、开档补丁内成行列正交 + 绿三角带）。
- 顺带复核 r237 挂下的门禁：`tests/layered-nav-holes.mjs` **PASS**（`{covered:1, components:2, route:7, gapRoute:9}`；③b「一条洞道只算两个洞口」段已在位）→ **该红已不复现**，`next` 里那一条摘掉，无需再排半轮。
- 证据 `artifacts/coverage/1459169210752507904-review-r244.md`。
- 规律（第 93 条）：**判「缺口在谁和谁之间」要看反向格的边类型，不要看补丁数** —— 本轮之前一直假设缝在补丁↔补丁（只有 28 条边），实测 74/116 落在补丁↔三角带；量错交界，救的就不是那个地方。
- 下一轮建议：① 1459 独立过渡顶点表（唯一还有可执行残差的 partial，需**整轮 1.5–2 轮**预算，别再切成半轮反复试错）；② 余下 32 条 partial 里 30+ 已标 卡点·B/C，再收要先按 r146–r152 的办法证伪卡点标签；③ 洞口占用互斥（排队）。

## 三·243、第 243 轮（A 类仍空 → 表外一组 `828984794407170048` 失守小屋火球/炭黑：`houseFx` 接进主场景默认档 + 坡面下坡验收）→ **✔ 已收口（done 214 → 215）**

**一组、一条转 done**：`828984794407170048`（387 帧 / 30.641fps / 12.63s，"PRO TIP: Protect your real estate investments by keeping vikings off your homelands"）。

- **全片核**：sheet-00..03 四张全看 + 0012（接敌）/0200（起火）/0240（火球）/0300（炭黑）原尺寸回看。片内：白垩岛，维京人从坡脚爬上台地接敌（脚踩台地/斜坡中段）→ 屋旁起火（4.1s 处有光晕与火星）→ 白芯粉辉大火球（约 0238–0262，先胀后缩，带块状碎片）→ 屋顶转炭黑、余烬与淡烟，单位继续在坡上移动。
- **核实（不是过期账，是真接线差）**：旧 note 三条「原火球/动作/坡面未复现」逐条查码 —— 火球与屋体焦黑 r56 就在 `src/badnorth/battle-c03.js#houseStep/#charHouse`（文件头署本片 ID），坡面接敌靠 `src/core/unit-ground-height.js` + `BattleNavigation.footHeight`；「动作」属 `battle-c02` 的 `swingArc/dmgKick`（820977 / 821321 两组已 done）。**真缺口只有一条：`houseFx` 一直默认关**（`C03_FLAGS` 全 false，只认 `?houseFx=1`）→ 主场景里小屋失守只被 C01 压黑顶点，不爆火球、没有辉光。
- **改码**：`battle-c03.js` 增 `C03_DEFAULT_ON = ['houseFx']`（照 C01 `houseChar`、C02 `scorch` 先例）+ `?houseFx=0` / `c03.set('houseFx', false)` 关档；其余 C03 开关仍默认关。文件头口径同步改。
- **验收**：新测 `tests/house-fire-slope-browser.cjs` **20 项 PASS** —— 起火 4.1s → 失守 burn 4.02s → 2.2s 后爆（glow 层 8 组、scale 0.409→**0.617**→0.362 先胀后缩、`maxFireball` 0.618、`charredVerts` 206、烟源 2、同状态噪声 **0 px**）；坡面楼梯 rise 2 下坡 y 3.000→2.0001、**min(y−footHeight)=0**、落定误差 0.001、过 4 档踏面；关档同夹具 **0 球 0 焦黑**；开/关差分 **71144 px**、其中 **99.3%** 落在屋投影 ±40 px 内；控制台 0 error。回归 `unit-ground-height-battle` / `unit-ground-height` / `c03-battle`（断言改成「只开 houseFx」）/ `house-char` 全 PASS。
- **如实**：片内是平滑白垩斜面，本仓是分级台地 + 楼梯（2 层落差时缓动滞后 max 0.79 格，落定即 0）；火球 `r=0.62` 比片内「两倍屋高」保守、无块状碎片。证据 `artifacts/coverage/828984794407170048-review-r243.md`。

## 三·242、第 242 轮（A 类仍空 → 表外一组 `974325184525201409` 维京登陆规划盒子：候选车道盒补长盒 + 分色，出运行验收）→ **✔ 已收口（done 213 → 214）**

**一组、一条转 done**：`974325184525201409`（504 帧 / 30.601fps / 16.47s，"…making our own box-box test… Behold, our beautiful viking raid planner"）。
证据 `artifacts/coverage/974325184525201409-review-r242.md`；新测 `tests/raid-boxes-c01-browser.cjs`（quad+mixed 全 PASS）；
回归 `raid-planner-terrain.mjs` / `battle-c01.mjs` / `landing-plan.mjs` / `landing-traffic.mjs` / `obb-policy.mjs` 全 PASS。
不在 TOP 18 内，**表内无行可改**（TOP 18 路径列仍全 ✔；附录该条在 [051] 之外、无独立行）。

- **全片核**（6 张联系表 + frame-0250 原尺寸）：全片唯一运动是相机；岛周一圈**短泊位盒**，每个泊位牵一条**贯到远处的长车道盒**，按泊位分色，
  盒子一次性算完（不逐帧求解、不出现消失），**没有船体**。
- **核实先于动手**：旧 note 的「按到达时间的动态避让仍没做」是 **r56 口径**的过期账 —— `steerBoat` 已做让行/侧让（unload > out > in 障碍序 + 侧偏表 + 全堵 hold）；
  且片内无船，按本仓纪律（片中没拍到的机制不记缺口）不计。
- **真形制差**：候选只画泊位小盒，**没有长车道盒** → 屏上读不出「一个泊位 → 一条车道」的成对关系（这是片内画面的主体）。
- 改法（只动调试视图，不动规划/判定）：候选补 `seawayBox` 长车道盒，**只给首选（正对岸）且判定可用**的那些（192 条全画 + `depthTest:false` 会糊成一片）；
  配色由「可用白 / 被拒暗红」改成**按泊位哈希分色**、被拒压暗 42%；出 `stats.raidBerths/raidLanes/raidLaneBoxes`。
- 读数：quad 船 2 / 泊位 64 / 车道 192（=64×3）/ 可用 114 / 被拒 78 / 长盒 39；mixed 2 / 58 / 174 / 110 / 64 / 37；
  顶点数 == (船×2 + 车道 + 长盒)×24（5640 / 5160 逐项相等）、颜色种数 126 / 120、可用泊位相交 0、
  **同状态噪声 0 px**、开→关差分 427945 px（29.7%）/ 397925 px（27.6%）、关档 raid 层不可见、0 console error。
- 残留（非机制）：片内是 Unity 编辑器俯视 + 棋盘格地面，本仓是游戏相机；raid 层 `depthTest:false` 会把岛后车道透出来；调色板是哈希非原片固定色。
- 坑（第 89 条）：**模块里一处 `let` 与既有 `const` 重名，整页静默死** —— 报错只见 `Private field '#x' must be declared in an enclosing class`
  （类体解析失败 → 所有私有字段“未声明”），playwright 侧只表现为 `waitForFunction` 超时；改完模块先看 `pageerror` 第一条，别先怀疑环境。
- 坑（第 90 条）：调试层 `depthTest:false` 时，「盒子穿岛」是投影错觉不是几何错 —— 判「车道压陆地」要用 SAT/射线，别看截图。

## 三·241、第 241 轮（A 类仍空 → 收 r240 的 `next[0]`：`906416813810049025` 洞内光照的**面朝向判据**）→ **✔ 已收口（done 212 → 213）**

**一组、一条转 done**：`906416813810049025`（725 帧）。证据 `artifacts/coverage/906416813810049025-review-r241.md`；
新测 `tests/cave-light-pixel-browser.cjs` 重写为三层（几何 / 像素 / 外立面回归，15/15 PASS）；回归 `tests/cave-light.mjs`（四座真岛 PASS）+ 默认场景冒烟（12185 三角、法线全单位、0 报错）。
不在 TOP 18 内，**表内无行可改**（TOP 18 路径列仍全 ✔）。

- **核实先于动手**：r240 的「148839 px 是一整面朝外岩壁被压暗」被本轮射线分类**部分推翻** ——
  那台机位 37 条命中里 17 条三顶点全在洞内、18 条跨洞口、**只有 2 条全在洞外**，那片面积主要是洞身内壁/洞底。
- **r240 抓到的另一半是真的**：几何颜色差分（开/关两次重建比顶点色）实测修前 **230** 个顶点被压暗，
  其中 **24 个在洞体格之外**，样例 `(0.02, 2.00, 1.88) n=(0,1,0) f=0.332`、`(0.33, 2.00, 2.10) f=0.527`
  —— 全是 **y=(floor+2)·L 的洞顶上表面**（法线朝上，即洞顶那块岩体的地面）。片 f0280 那块顶面是亮的 → 真缺口。
- 改法：`planCaveLight` 存 `rects` + 新增 `insideTunnel(plan,x,z,y,margin)`（矩形 ∧ 洞高区间）；
  `facesCave()` 沿**三维**法线探 0.12 格，落进空腔才算洞内面（侧壁/地板/洞顶内表面命中，洞顶上表面与外立面落空）；
  `caveShadeAt(...,n)` 可选法线，不给法线退回 r239 柱体口径；`applyCaveLight(...,normals,stats)` 出 `rejected`；
  `worldmesh.js` 把乘色挪到**算法线之后**并传法线（顺序反了就没法线可用）。
- 读数：被压暗 **230 → 157**、格外的 **24 → 0**、朝向挡掉 **73**、`f` 收敛到 **0.540–0.949**、
  面分布 地板朝上 34 / 洞顶朝下 24 / 侧壁 99、格隙 `maxGap 0.078`（地形平滑位移）、再开 `idemMismatch 0`。
  像素：洞内机位差分 **99974 px（32.5%）**、mean|Δ| **7.65**、回位 **0**；外立面回归：全洞外 2 点 **0 changed**、全洞内 17 点 16 变。
- 残留（非机制）：压暗边缘因顶点着色外溢约一格（软过渡）；洞身 0.39–1.14 格长，最暗段在拐弯后，拍不到「整条洞由亮到暗」全景。
- 教训（第 87 条）：**「差分很大多半在洞里」不能靠肉眼认面** —— 同一张无光照渲染里，近处洞壁能占半屏；
  判「压暗跑到洞外」要拿射线把命中三角形按顶点归属分类，别按命中点。

## 三·240、第 240 轮（A 类仍空 → 收 r239 的 `next[0]`：`906416813810049025` 洞内光照的**像素级开/关**）→ **仍 partial（账不动：done 212 / partial 36）**

**本轮一组、未转 done**：`906416813810049025`（725 帧）。证据 `artifacts/coverage/906416813810049025-review-r240.md`；
新测 `tests/cave-light-pixel-browser.cjs`；回归 `tests/cave-light.mjs`（四组 PASS）。
不在 TOP 18 内，**表内无行可改**（TOP 18 仍全 ✔）。

- **做成的部分**：r239 撤掉的浏览器验收用另一条路补回来了 —— 不开第二个 WebGL 上下文，
  同页同 renderer 把 worldMesh 按无光照顶点色渲，相机贴洞口内侧沿洞轴看，开→关→再开三张。
  读数：压暗顶点 230/0/230、开/关差分 **148839 px（48.4%）**、mean|Δ| 14.37、**回位 0 px**、
  均亮 147.95 / 157.27。→ 「换档真的改画面」这条账现在有像素证据了。
- **像素账反而证实了一条缺陷**：ViewImage 实看两张图 —— 相机站在洞口外台地，挡住视线的是一整面**朝外岩壁**，
  开档时这面墙整片变暗。`caveShadeAt` 的判据只有「y 落在 (floor·L,(floor+2)·L) + 到洞轴横向 ≤ 半宽」，
  **不看面朝向、也不看是否被洞顶遮住** → 洞外朝外的岩壁只要落进这条带就被一起压暗。
  这正是 r239 `next[1]`（遮挡可见性）预判的那一条，本轮用像素账把它从「口径不够细」升级成「挡着 done 的真缺口」。
- **坑（第 85 条）**：同页渲完立刻 `page.screenshot` 会被 rAF 主循环覆盖回主场景（本轮前两版探针拍到的都是整岛远景）——
  必须**在同一 JS 任务内 `canvas.toDataURL`** 取图。
- **坑（第 86 条）**：`Partial` 近似里「y 带 + 横向距离」是柱体判据，任何贴洞口的**外部立面**都会命中；
  要判「洞内」还得加一条法线/遮蔽判据（朝外的面不算洞内）。
- 下一轮：`caveShadeAt` 加面朝向判据（只压法线朝洞轴/朝上的面），重跑本测，三带应呈「近洞口亮、深处暗」，
  差分像素落在洞内而不是整面外墙 → 即可 done。

## 三·239、第 239 轮（A 类仍空 → 表外一组 `906416813810049025` 洞穴岛：洞内暗一档 + 洞口渐变）→ **仍 partial（账未虚增：done 212 / partial 36）**

**本轮一组、未转 done**：`906416813810049025`（725 帧 / 32.84fps / 22.08s，"New cave tileset. These levels really challenge your spacial skills"）。
证据 `artifacts/coverage/906416813810049025-review-r239.md`；新测 `tests/cave-light.mjs`；回归 `bncaves-island-battle.mjs` / `battle-navigation.mjs`。
不在 TOP 18 内，**表内无行可改**（TOP 18 仍全 ✔）。

- **核实（先核再动手）**：旧 note 三条「仍缺」→ ② 船只靠岸与上下船联动 = **过期账**（第 36 次同型）：
  `#launchWave` 的 planLanding → 靠泊 → crew 逐个 `onBoat=null` → `state='out'` 全链在，本轮真岛回归复跑 `landed:1`（quad/mixed）；
  ③ 门价常数 = 片内无「洞口二选一」对称场景，属本地取值；只有 ① **洞内光照**是真缺口。
- **真缺口**：r56 起只有体素 AO —— 洞身中段与洞口差不出「一档」，洞口是一条硬边（片内 f0230：洞口留一圈天光、往里一步即沉）。
- **落地**：新建 `src/light/cave-light.js`（`planCaveLight`/`caveShadeAt`/`applyCaveLight`/`caveLightReport`），
  `island.js` 生成后挂 `world.caveLight`（默认开、`?cavelight=0` 关档），`worldmesh.js` 在 bake 之后对坏块调它并记 `caveShadeVerts`。
- **读数**：3 条隧道 / 7 洞格 / 全 `mouths=2`；洞口 **1.000** / 洞身 **0.540** / 洞顶上方 **1.0**；
  真页面同世界切档重建（顶点亮度比）洞口桶 **1.000** / 第二档 **0.714** / 最深 **0.769**，压暗 **234** 顶点。
- **口径纠错（自记）**：报告里的「中点」最初取首尾连线中点 —— 隧道拐弯时它会落到洞口附近（读到 atMid 0.85 的假值），
  改按**沿轴弧长**取即回到 0.54；测试采样同理，否则会读到「0.41 的硬边」（其实是采样点跑出洞轴胶囊）。
- **仍缺**：像素级开/关截图（swiftshader 第二上下文/同页重载 150s+ 超时，`tests/cave-light-browser.cjs` 已撤除，读数改走单页切档脚本）。

## 三·237、第 237 轮（A 类仍空 → 收 `next[0]`：修自 r174 起挂红的 `tests/battle-navigation-browser.cjs` 穿洞用例）→ **✔ 门禁已绿（无 clip 级收口，账不变：done 212 / partial 36）**

**本轮一组、未转 done**：修的是运行门禁（守 `906425294533394432` 瑞士奶酪 / `797119718477991936` 的多层穿洞验收），
两条片子本来就是 done，`status / note / reviewEvidence` 一字未动。证据 `artifacts/coverage/906425294533394432-review-r237.md`。
不在 TOP 18 内，**表内无行可改**（TOP 18 仍全 ✔）。

- **根因：夹具口径错，不是导航错。** 旧夹具 `w.setSolid(c,3,true,{rock:true})` 把桥面同时写成 **rock**，
  `world.ground()` 取最高岩石层 → `top=3 / ground=3` → `buildNav` 的 `walk` 判据 `t===g` 成立 → **桥顶被当成裸露台地**，
  `stairs` 里多出两道 `rise:2` 的边（`(-1.67,-0.12)→(-1.38,-0.53)`、`(1.68,-0.25)→(1.29,-0.06)`）→ 走屋顶与穿洞同价。
- **轨迹实读（旧夹具）**：k=50 平地 floor1 → **k=60 plan 换层（next.floor 1→3）** → k=100 顺楼梯登上 1.457/floor3 →
  k=130 桥顶 y=1.5 → k=350 下桥 → k=450 到达。`maxY 1.50 / pathMaxY 1.55 / tunnelSamples 0 / remaining 0.14`：
  「到达」是对的，路线被换成了屋顶。
- **否掉一个错误假设（已回滚）**：按 `next` 的字面怀疑「`stairAt` 踏步矩形把路过的队伍吸上桥」，落了一版
  `unit.navToFloor` 闸门（Battle 每帧把 plan 落脚层交给 `footHeight`，同层行进不许踩踏面）→ **三次运行读数逐位不变**
  （`remaining 0.14021524394482063`）→ 抬脚不是「吸」是 plan 自己换的。`src/` 全部回滚，`grep "第 237 轮" src/` 无命中。
- **落地**：夹具去 `{rock:true}`（桥面改回建筑：`top=3/ground=1`、`walk=0`、无 `rise:2` 边，洞道成唯一通路）；
  并修三处 **`waitForFunction(fn,{timeout})` 签名错**（第二参是 arg，60s 实际一直是默认 30s，负载高时随机假红）→ `(fn,null,{timeout:120000})`。
- **读数（新）**：quad `remaining 0.1460 / floor 1 / maxY 0.500 / tunnelSamples 185 / pathMaxY 0.550`；
  mixed `0.1418 / 1 / 0.500 / 194 / 0.550`；`resolved 24/24`、跨层近战 `[3,3]`、箭被楼板挡 `t=0.2917/targetHP 3`、
  封洞 `distance 0 / height 0.5`（不瞬移）；`errors []`。两张截图 ViewImage 实看，叠字与表一致。
- **既有红（非本轮引入）**：`tests/layered-nav-holes.mjs:43` `门价 2.5：拱洞 9 > 绕行 8` 仍红，已挂下一轮定性。

## 三·236、第 236 轮（A 类仍空 → 续收 `793557992931266561` AO 五阶段：⑤ 的方向色从「遮挡侧」改挂到「面朝向」，量级按片内像素账重标）→ **✔ 已收口（转 done）**

**本轮一组、已转 done**：`793557992931266561`（6 帧 / 1.2fps / 4.999s，"flat -> up normal -> vertex voxel AO -> SSAO -> directional AO"）。
证据 `artifacts/coverage/793557992931266561-review-r236.md`；新测 `tests/ao-directional-tint-browser.cjs`（PASS）+ 回归 `ao-stages-five-baked-browser.cjs` / `voxel-ao-stages.mjs` / `ao-split-channels.mjs` / `ao-field-cache.mjs`。
账：done **211 → 212** / partial **37 → 36**。不在 TOP 18 内，**表内无行可改**（TOP 18 仍全 ✔）。

- **根因不是量级、是着色项挂错对象**：旧实现只按「遮挡来自哪一侧」着色且 `mix=min(1,occl*1.5)`，开空墙面 `occl=0` → 色偏被压成 0，只剩凹处一点颜色；片内 ⑤ 是**整面墙**按朝向分冷暖（0002 整片灰 / 0004 整片粉紫）。
- 改法：主项 = 法线朝向色 `FACE_TINT`（±36%），次项 = 遮挡侧 `DIR_TINT × OCCL_TINT_W(0.35)`（只在真有遮挡时叠），AO 仍 `1−strength·occl`。轴符号按本页机位标定（相机在 +X+Z 侧：法线朝屏幕左 = **−X / +Z** → 暖，朝右 = **+X / −Z** → 冷）；标定用「把单轴临时染蓝」的截图目视两次定出左右。
- 片内量级（0003→0004 逐像素，512px）：Δ(R−B) 均值 **−5.42**、p10/p90 **−33 / +19**、mean|Δ| **16.29 级 = 11.5% 亮度**、|Δ|≥8 占 **71.9%**。本仓 ±36% 标称下：mean|Δ| **14.31 级 = 10.7%**、|Δ|≥8 占 **76.2%**。
- 读数：负对照 ③ 档 ±X **−0.78** / ±Z **−0.75**；⑤ 档 ±X **+38.02** / ±Z **−34.05**；逐轴 R−B +X **0.0** / −X **38.0** / +Y **28.1** / +Z **35.5** / −Z **1.5**；灰夹具（墙色 `#cfcabf`）同向 **+39.75 / −34.74**；阶梯 flat→up 160075 / up→voxel 186404 / voxel→directional **224058** px。
- **两处口径纠错**：① r235 的像素账没摘 `#hud`（143 个面板 + 底部条压在画布上），摘后阶梯差 484295 → **224058** px；② r235 计划的「左半 R−B − 右半 R−B」在本仓**不可用** —— ③ 档左右基线就差 **17.3 级**（左半屏橙屋顶多、右半屏铺地多），把墙染灰后仍 17.3 级，是构图差不是色偏 → 冷暖账改走**逐轴顶点口径**（`aoTintAxisReport`）。
- 仍属本地选择（不构成缺口）：`OCCL_TINT_W` 与 `+Y` 顶面冷色幅度是本地定的；彩色小镇里色偏被自身调色板掩住，观感比片内灰楼弱，量级读数一致。

## 三·235、第 235 轮（A 类仍空 → 续收 `793557992931266561` AO 五阶段：r234 的「换档不出画面」被查明是测量口径错，补无光照档后 ①–④ 出可见阶梯，⑤ 仍重合）→ **仍 partial（账未虚增）** → **第 236 轮已收口（见上）**

**本轮一组、未转 done**：`793557992931266561`（6 帧 / 1.2fps / 4.999s，"flat -> up normal -> vertex voxel AO -> SSAO -> directional AO"）。
证据 `artifacts/coverage/793557992931266561-review-r235.md`；新测 `tests/ao-stages-five-baked-browser.cjs`（PASS）+ 回归 `voxel-ao-stages.mjs` / `ao-split-channels.mjs`。
账：done **211 → 211** / partial **37 → 37**。不在 TOP 18 内，**表内无行可改**。

- **纠 r234 两处误判**：① 「换档不出画面 / 成品不读顶点色 / 缓存不失效」全部来自**手动调 `rebuild()`** —— 重挂几何在 `view.render()` 里，手动 rebuild 把标志吃掉后 `mesh.geometry` 仍指旧几何（`geoAttached=false`、四档 colorHash 相同），读到的是旧顶点色；正确口径是切档后只等 `builtVersion===world.version && mesh.geometry===worldMesh.geometry`。实测四档哈希互不相同，`invalidate()` 本就会 `full=true → cache.clear()`。② 真缺口不是「读哪份 col」，而是**缺「只看烘焙」的无光照档**（`lightonly` 是白模＋实时光照，方向相反）。
- 落地：`view.js` `setDebug('bakedonly')`（`MeshBasicMaterial` 铺烘焙色，默认关）；`ao-stages.html` 加勾选 + `?baked=1` + `aoStageReport()` 探针；验收时隔离动画层（与原片一致：画面里只有建筑）。
- 读数：噪声 **0**；相邻档差分 flat→up **138529** / up→voxel **154717** / voxel→ssao **485365** / ssao→directional **484295** px；darkFrac flat **0.062** < voxel **0.069**，sd **56.61 → 58.81**，ssao 高频 **32.93** > **27.24**。
- **仍缺（下一轮可收）**：⑤ `directional` 与 ③ `voxel` 几乎重合（同机位对比 **n=41px**、mean 173.7 vs 173.8、sd 58.91 vs 58.81）——`bake.js` 的 `DIR_TINT` 只有 ±3–6%，`mix=min(1,occl*1.5)` 后在 8bit／ACES 下被抹平；片内⑤是整面墙按朝向分冷暖。改法：按片内量级重标（±15% 量级、按 ±轴遮挡占比分配），读数改成「左半 R−B 与右半 R−B 之差」并与片内同向。

## 三·234、第 234 轮（A 类仍空 → 表外一组 `793557992931266561` AO 五阶段：模块齐、页面换档不出画面）→ **仍 partial（账未虚增）**

**本轮一组、未转 done**：`793557992931266561`（6 帧 / 1.2fps / 4.999s，配文 "flat -> up normal -> vertex voxel AO -> SSAO -> directional AO"）。
证据 `artifacts/coverage/793557992931266561-review-r234.md`；账：done **211 → 211** / partial **37 → 37**（账面 285/285）。

- 取组：TOP 18「路径」列全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条单条组（6 帧，成本最低的 A 候选）。不在 TOP 18 内，**表内无行可改**。
- 全片核验：sheet-00 + 六帧原尺寸 —— ① 全平色剪影 ② 只上向法线提亮（洞内与墙同亮）③ 凹处成片暗 + 砖缝线 ④ 细密屏幕空间颗粒 ⑤ 暖（左/前）/冷（顶/右）方向色偏，尾帧保持。五级阶梯**逐级可分辨**。
- 核实（先核再动手）：模块侧确实齐 —— `bake.js` 的 `AO_MODES=flat|up|vertex|directional`（文件头署本片 ID）、`worldmesh.setBakeLighting`、`view-c04` 的 `SSAOPass`、`ao-stages.html` 五个 `option` 都在 → 判 A（只缺运行验收）。
- **跑出来的真差距（本轮新增，不是过期账）**：换档**不出可见阶梯**。
  ① `?white=1` 走 `lightonly`，它只丢顶点色，**实时光照/投影/AO 全保留** → 片①的纯平色剪影无档可出；
  ② 原型加 `unlit`（`MeshBasicMaterial`，无 map）+ `whiteModel`（烘焙 `colorOf` 恒白）后，读顶点色确变中性（chroma 0.12 / lum 0.19–0.24），但**画布截图仍是整片调色板色 + 实时光照**；五档截图 `voxel↔directional` 差分 **0 px** → 成品着色不读这份 `col`，且块缓存只按几何 hash 命中、换档不失效。
- 试改并**全部回滚**：`src/world/view.js` 的 `unlit` 分支、`src/world/worldmesh.js` 的 `whiteModel` 形参与换档 `cache.clear()`、`ao-stages.html` 的 film 档接线；三文件已复原（`git diff` 只剩前几轮未提交改动）。自写红测 `tests/ao-stages-five-browser.cjs` 已删除，读数留档 `artifacts/coverage/ao-stages-five-browser.json` 与五张 `ao-stages-five-*-r234.png`。
- 规律（第 80 条）：**「模块有档」≠「换档看得见」**——先做一次「只换材质、画面变不变」的对照，就能立刻分出「着色读的不是这份顶点色」；本轮 `voxel↔directional` 差分 0 比任何代码阅读都省时间。

## 三·233、第 233 轮（A 类仍空 → 续收 `1459169210752507904` 补丁缝：两条便宜路被读数否掉 + 轴向读数改成诚实口径）→ **仍 partial（账未虚增）**

- 本轮取组：TOP 18 的路径栏全部 ✔（A 类已吃干净）→ 按「一次 1 组 B」续收 1459。开工 `lock status` IDLE → `?:8769` 200 → `lock start`；收工 `queue --write` + `lock end`。未 commit。
- **① 剥壳归属（否掉）**：把顶点归属从逐顶点改成「整壳取同值」——一块补丁里只要有一格碰到别块顶点，这一格就整格放弃、留在松弛形。看着最合直觉，但四边格是**边相邻**的：放弃一格的顶点必须冻结，共边邻格也就不能动 → 整块级联。实测 patches 6→**1**、shell 丢 693 格、flips 35→**18**。已回滚。
- **② 缝上翻面格一拆二（否掉）**：18 个（0.886 档）翻面四边格逐格试两条对角线，**没有任何一条能让两片同时为正** —— 它们是「整体镜像的简单四边格」而不是 bowtie；镜像格只有把绕序翻过来才会「变正」，那是改判据（r232 已拒）。实测 `split 0 / unsplit 18`，另有 17 个三角格同样反向。已回滚；`grid.js` 与开工前**逐字节相同**。
- **③ 唯一落地（只读口径）**：`patchLayout` 新增 `geomAxisDeg` / `spreadGeomDeg` / `maxSpreadGeomDeg`。原因：`cell.family` 是**换基前**的轴向存根（0/30/60），拿它比换基后的轴线，旧 `maxSpreadDeg` 把「换基」读成「抖动」（页读 42.68°）。新读数：最大块 40.60°→**36.01°**、块内逐格偏离 p50 **6.63°**/p90 **20.44°**、**99.6%（955/959）**的格偏离族向块均值 >5° —— 一个族向连通块里本就含多个互不平行的正交点阵（换基分块更严：同族+同整数方向对），是实况。反例如实记：324 格块 27.96°→34.92°，圆均值不是 minimax 中心。
- 结论（写进下一轮）：缝只能靠**独立过渡顶点表**收口 —— 沿两侧边界折线各插一圈新顶点，缝格全部退化成以新顶点为第三点的三角，两条正交基各自完整。这必须动拓扑（顶点数、格数、`edgeNeighbors` 一起变），约 1.5–2 轮，**别再在共享顶点表上做折中**（累计已否掉：平摊 50／退三角 63／合用 73／不收缩 89／剥壳 18／一拆二 0）。
- 验收：新测 `tests/grid-patch-axis-honest.mjs` 18/18；回归 `grid-patch-square.mjs` 20/20、`grid-patch-rigid.mjs` 17/17、`grid-patch-square-browser.cjs` 15 项 PASS。证据 `artifacts/coverage/1459169210752507904-review-r233.md`。

## 三·232、第 232 轮（A 类仍空 → 续收 `1459169210752507904` 补丁缝：三条替代路径被读数全部否掉）→ **仍 partial（账未虚增）**

- **核实**：片内 frame-0160 原尺寸复核 —— 补丁内部每格 90°、行列共线；补丁之间是**两块共用的折线边界**（绿/青/品红描边），
  只在 6 处出现 1–2 个三角格，**缝上一格反号的都没有**。这推翻了上一轮 next 里"缝 = 整圈三角过渡带"的前提。
- **试错（三条，全部回滚）**：① 共用顶点两侧平摊（各补丁提案取均值，替代"大补丁独占"）→ 反向 **35→50**；
  ② 换基前把"带共用顶点的四边格"沿对角线退化成三角 → **35→63**（四边格 1331→1140、三角 242→624）；
  ③ ①②合用 → **73**；②且不做整块等比收缩 → **89**。
- **结论**：缺口不在格形，而在**共享顶点表本身无解** —— 两条正交基不一致时，同一个顶点不能同时属于两块的方格。
  收口只剩两条真路：(a) 缝上顶点**不属于任一块的方格**（独立过渡顶点表 / 按补丁边界重排顶点），约 1.5–2 轮；
  (b) 承认缝格是"略歪四边格"并改判据（口径放宽，不走）。
- **验收**：`tests/grid-patch-square.mjs` 20/20、`tests/grid-patch-rigid.mjs` 17/17、
  `tests/grid-patch-square-browser.cjs` 15 项全 PASS（488 四边格 / 200 三角格 / seam 367 / ?square=0 干净 / 0 error）。
- **现档与 r231 逐位相同**：`{patches:6, applied:1, flips:35, scale:0.886, maxMove:3.9295, roundErr:0}`。
- 证据 `artifacts/coverage/1459169210752507904-review-r232.md`；试错账写进 `src/core/grid.js` 文件末。

## 三·231、第 231 轮（A 类仍空 → 续收 `1459169210752507904`：先量「缝区能不能一轮收掉」，三条捷径全被读数否掉）→ **仍 partial（账未虚增）**

**本轮一组、未转 done**：`1459169210752507904`（609 帧 / 24.4578fps / 24.9s，配文只有 "And another"）。
证据 `artifacts/coverage/1459169210752507904-review-r231.md`；新测 `tests/grid-patch-square-browser.cjs`（15 项 PASS）+ 回归 `grid-patch-square.mjs` / `grid-patch-rigid.mjs` / `grid-hex-stats.mjs` / `grid-kinds-c08.mjs`。
账：done **211 → 211** / partial **37 → 37**（`update-learning-counts.py` 账面 285/285）。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」续收该条。不在 TOP 18 内，**表内无行可改**。
- 全片复核：sheet-01（0100–0199）、sheet-05（0500–0599）+ `frame-0300` 原尺寸 —— 补丁内部**纯方格**、补丁外缘**全是三角**；本仓「缝上一圈仍是四边格」正是 35 格翻面的来源。
- 三条捷径的读数（写完即回滚，不留半成品）：
  ① **只动刚性核心 + 缝带拆三角**：核心只剩 **711/1331**（大补丁 959 格里 368 格合格）—— 大补丁内部本就有 242 个三角格、835/3836 个顶点槽被三角占用，挖不出干净核心；
  ② **跨补丁共享顶点取平均位移 + 只摊平翻面格**：翻面 **35 → 68**，补丁数 8 → 12（两侧都成「半方」）；
  ③ **`cell.family` 逐格按几何重算**：补丁数 **8 → 70**（浮点尾差切碎，r229 同款坑），只能按整块补丁取同值。
- 本轮唯一实收：**方形档首次出运行读数**（r230 `--runtime 0`）—— 页面 `squareInfo {patches:3, applied:1, flips:8, scale:0.886, maxMove:2.5652, roundErr:0}`、补丁 4 块 / seam 367 / 三角 200、换基前后 488-200-688 逐项相同、`?square=0` 时 `squareInfo=null`、画布 ink 1.0000、0 error；截图两张均 ViewImage 看过。
- **仍未 done（如实）**：补丁缝 35 格反向（真解=给每条缝重划三角过渡带，需按补丁边界重分顶点，1–1.5 轮）；`cell.family` 仍是换基前存根（`maxSpreadDeg` 42.68° 失真，改法只能是 patchLayout 按几何拟合族向）；偏离三族 >5° 占 5.6%。
- 规律（第 79 条）：**「缩一缩就压下去」的翻面是几何病，不是参数病** —— 连缩 6 次仍 35 格，说明翻面格与补丁核心**共享顶点**；这时先量「共享顶点的分布」（这里 835/3836 槽被三角占），再决定是重划带还是重分顶点。另：**顶点归属类改动一律按「整块补丁取同值」**，逐格重算必被浮点尾差切成碎片（r229/r231 两次同型）。

## 三·230、第 230 轮（A 类仍空 → 续收 r229 挂下的同一条 `1459169210752507904`：补丁内 60° 菱形 → 正方形）→ **仍 partial（缝区未干净，账未虚增）**

**本轮一组、未转 done**：`1459169210752507904`（609 帧 / 24.4578fps / 24.9s，配文 "And another"）。
证据 `artifacts/coverage/1459169210752507904-review-r230.md`；新测 `tests/grid-patch-square.mjs`（**20/20 PASS**）+ 回归 `grid-patch-rigid.mjs` / `grid-hex-stats.mjs` / `grid-kinds-c08.mjs`。
账：done **211 → 211** / partial **37 → 37**（`update-learning-counts.py` 账面 285/285）。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」续收该条。不在 TOP 18 内，**表内无行可改**。
- 全片复核：R229 的 7 张联系表 + 本轮 `frame-0200`（1.6× 裁切）与 `frame-0300`（整帧 1.6×）—— 补丁内**成行成列的正方、四角 90°**，行距=列距；补丁之间绿/青**三角带**，边界是沿方格走的折线台阶；不同补丁**行向不同**（约差 30°）。r229 记的 26.55° 是**本仓生成器**的形制差，不是片子如此。
- 核实（先核再动手）：旧账"另起方形子点阵"方向对，但难点被说窄了 —— ①整体乘一个仿射 shear 会把松弛后的"局部半方"格子过冲成 120°（首版 44 处翻面）；②合并菱形的两条边可能落在点阵**任意两个方向**上（(1,0)/(0,1) 或 (1,0)/(1,-1)…），混在一个 familyDeg 连通块里换基会把一族切成 45° 菱形（首版 p75 = 45.00°）。
- 收口动作：`latticeAndMerge` 给点阵顶点记整数坐标 `v.q/v.r`；`unshearPatches()` ①补丁连通条件加"方向对" ②`det=±1` 单模反解 (i,j)（`roundErr=0`）③正交等长基 + `L=√(单格平均面积)` 面积守恒 + 绕形心落位 + 仍有翻面则等比收缩；页面 `grid-graph.html?mode=patch&rigid=20&square=1` + `stats.squareInfo`。
- 读数：补丁内角偏差 p50/p90 **26.55°/29.68° → 0.00°/0.00°**；拓扑一条没动（1519 顶点 / 1331 四边格 / 242 三角格 / 512 缝边）；换种子仍 0.00°；`square=0` 与不传逐项相同；默认档 451 块 / 12.11° 不变。
- **未转 done 的理由（如实）**：①补丁缝仍有 **35 格反向**（1573 的 2.2%，三角 17 + 四边 18），缩到 scale 0.886 也压不到 0 → 真解是给补丁间**重划三角过渡带**（约束三角化/撕裂缝合），约 1–1.5 轮；②`cell.family` 仍是**换基前**轴向存根，`patchLayout` 的 `maxSpreadDeg` 失真（读数 43.46°）；③偏离三族轴向 >5° 的四边格 5.6%（跨方向对子块残留）；④浏览器探针未跑（页面只静态接线）→ `--runtime 0`。
- 规律（第 78 条）：**"补丁太碎/朝向乱"先查"坐标是不是同一套"** —— 菱形单胞的边可以落在点阵任意两个方向上，`(q,r)` 不是天然的方格坐标；不先统一方向对就换基，会把一半格子切成 45°。

## 三·229、第 229 轮（A 类仍空 → 表外一组 `1459169210752507904` 补丁级刚性：合并方向按补丁块族约束）→ **仍 partial（形制未收，账未虚增）**

**本轮一组、未转 done**：`1459169210752507904`（609 帧 / 24.4578fps / 24.9s，配文只有 "And another"）。
证据 `artifacts/coverage/1459169210752507904-review-r229.md`；新测 `tests/grid-patch-rigid.mjs`（17/17 PASS）+ 回归 `tests/grid-patch-families-browser.cjs`。
账：done **211 → 211** / partial **37 → 37**（`update-learning-counts.py` 账面 285/285）。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（`where` 有模块 + 调试页，缺的是生成器形制）。该条不在 TOP 18 内，**表内无行可改**。
- 全片核验：7 张联系表 + 原尺寸 0200 全看 —— 约 **8 块**大补丁，块内方格同朝向、块间绿三角过渡带、平面正视无透视、全程只有格子调试视图。
- 核实（先核再动手）：旧 note 的「153 块 / 抖动 14.99°」属实，但根因不止「族向没约束」：**三角形逐格随机跨任意边合并** → 对角方向随机；且 `cellAxisDeg` 取首边方向，**同一个对角方向也会因起笔端点不同读成相差 30° 的两种轴向**。两条都要治，只治第一条会停在中途。
- 收口动作：`latticeAndMerge({rigid})` 按补丁块哈希取对角方向族、合并只跨该方向的边（其余留成三角过渡带，族用哈希→不消耗随机流）；刚性档四边格起点统一到最小 id 角；`familyDeg` 取 3 位小数写 `cell.family`（浮点尾差会把 101 块炸成 276 块）；页面 `grid-graph.html?mode=patch&rigid=N`。
- 读数：默认 451 块 / 最大 24 格 / 285 单格碎片 / 邻格轴向差 p50 **12.71°** → `rigid=20, mergeRate=0.95` **8 块 / 最大 959 格（72.1%）/ 单格碎片 3 / 补丁内边 98.8% / 轴向偏差 p50 1.73° / 邻格 0.78° / 三角 242**。
- **未转 done 的理由（如实）**：补丁内角偏差 p50 **26.55°**（默认档 12.11°）—— 三角点阵上单向合并只能得到 60° 菱形，松弛后 ~64°/116°，而片内是**正方**；补丁边界本仓是世界坐标方块分块，片内是折线三角带。要真对上，得给每块补丁另起一套方形子点阵（下一轮的量级）。
- 环境：浏览器探针没跑成（playwright 启动 Chromium 报缺可执行文件）→ `--runtime 0`，页面入口只做了静态接线。
- 规律（第 77 条）：**「补丁太碎」先看"轴向"是不是被两套口径读的** —— 同一块补丁里方格都同向，仍可能因为"从哪个端点起笔"被读成 30° 与 60° 两族；把起点规范化再谈"族向约束"，否则会误判成"约束没生效"。

## 三·228、第 228 轮（A 类仍空 → 一组 `1727324352264474664` 快速转镜拖抹：拖尾上限从常数 32px 改成按帧位移自适应）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1727324352264474664`（303 帧 / 33.3333fps / 9.09s）。
证据 `artifacts/coverage/1727324352264474664-review-r228.md`；新测 `tests/whip-smear-long-browser.cjs`（PASS）+ 回归 `tests/whip-smear-browser.cjs` / `tests/whip-smear.mjs`。
账：done **210 → 211** / partial **38 → 37**（`update-learning-counts.py` 账面 285/285）。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（模块/页面开关/两支测试都在，缺全片核验与拖尾长度形制）。该条不在 TOP 18 内，**表内无行可改**。
- 全片核验：303 帧四张联系表 + 原尺寸 0095 全看 —— 岛在绿底上节奏性自转，每 12–18 帧一次快甩；甩镜帧拉成 3–6 层**硬切片**、沿切向、长度 ∝ 半径、最猛一次 250–300px；慢转/停转帧干净；绿底不被拖。
- 核实（先核再动手）：旧 note 的「卡点·C（算法未公开）」为过期口径；真差距是**上限常数 32px**（片内 39–47% 画幅 vs 本仓 5%）。
- 收口与读数见上（表外块）；如实记「切片质感仍软一档」。
- 规律（第 76 条）：**「卡点·C 算法未公开」里混着「参数取成了常数」** —— 归档前先量画面量级，再把常数改形参跑一遍，才判是不是真 C。

## 三·227、第 227 轮（A 类仍空 → 一组 `1371460793032716290` 墙色：Palette.png 多行贴图补页面入口）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1371460793032716290`（524 帧 / 33.3333fps / 15.72s，"I got it working within the duration of exactly 1 kid nap"，Photoshop 里改 Palette.png）。
证据 `artifacts/coverage/1371460793032716290-review-r227.md`；新测 `tests/palette-rows-browser.cjs`（PASS）+ 回归 `tests/palette-png-r56.mjs` / `tests/palette-store.mjs`。
账：done **209 → 210** / partial **39 → 38**（账簿仍 285/285）。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（`where` 有模块 + 自己的页面，缺的是页面层入口）。该条不在 TOP 18 内，**表内无行可改**。
- 核实（先核再动手）：旧 note 的三条「仍待补」逐条对账 ——
  ① **PNG 热重载 = 过期账**（r168 就在本页跑通，本轮页面读数 `热更新：v1 · 2 次轮询 · 无错 · 改槽 0…14` 复验）；
  ② **多行贴图 = 真缺口，但只在页面层**：`palette-image.js` 有 `wallRow`/`imageRows`、`app.js:607` 收 `?paletteRow=`，可 `wall-palette.html` **从不传行号、也从不显示图有几行** → 站着看像「只支持下行」；
  ③ **完整渐变/色彩接口 = 不属本片**：524 帧里没有任何渐变/色彩空间面板，调色全发生在 Photoshop（那套接口属 `1712088611934371876` palette-editor / colvol 线）。
- 收口（渲染路径零改动）：`wall-palette.html` 增「墙色取」行选择器 + `#pngRows` 两条 16 格色块带（当前行高亮）+ 行数读数，`load()` 把 `&paletteRow=` 拼进 iframe；`tools/palette-png.py` 加 `rows` 模式（上行=一族错位鲜艳色、下行=全浅）供对照。
- 读数：测试图 166B / **16×2**（两行 16 格逐格不同）；页面 `rows=2`、**16+16** 格、默认高亮第 2 条；下行墙色 `#f5d5d2`族且**页面槽 == World**；换上行后 iframe 带 `paletteRow=0`、`world.palette` = `#ecdfc4`族、两行 **15/15 槽全不同**；顶点色 32748 中**只属上行 23521（71.8%）、只属下行 21944（67.0%）**，共有键仅 2411 → 换行是整墙换色。
- 画面：`palette-rows-page-r227.png`（两条色块带 + 行数读数）、`palette-rows-town-r227.png`（`paletteRow=0` 实景：墙为上行米白/灰蓝/砖红一族、**屋顶橙瓦不变**，与片内「只换墙」一致），两张均 ViewImage 看过。
- 如实：本仓不把上行渲染成「参考色条」UI（片中那是 Photoshop 的图）；上行只是可选墙色行。环境：本机负载 13–23（另有实例跑 QA 探针），swiftshader 三次把同进程第二个 WebGL 上下文的导航拖到 90–180s，已改「先关页再开新页」并把首帧重试写进测试。
- 规律（第 75 条）：**「多行没支持」先看页面传没传参** —— 模块按行取色、`app.js` 也收 `?paletteRow=`，唯独自己的页面固定不传，账面就成了「只支持下行」。判这类缺口先 `grep` 页面有没有那个参数名，别急着改模块。

## 三·212、第 212 轮（A 类仍空 → 表外一组 `1798310423554658732` 地块耕纹接回 View 主材质：真缺口是「主着色器没有世界坐标/地块/行号」）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1798310423554658732`（614 帧 / 33.3333fps / 18.42s，无原文，六边格地形工具实录）。
证据 `artifacts/coverage/1798310423554658732-review-r212.md`；新测 `tests/field-plot-map.mjs` + `tests/field-plots-main-browser.cjs`（11/11 PASS）。
账：done **201 → 202** / partial **47 → 46**；另把账面 hole 修回 **285/285**（见下「账务」）。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（`where` 有模块 + 画布页，缺的是主管线接线）。该条不在 TOP 18 内，**表内无行可改**。
- 核实（先核再动手）：「尚未接回 terrainmesh 实际着色」**属实**，且比 note 写的更具体 ——
  `terrainmesh.js:187` 仍是 `hash01(c.id*19+5)*PI`（**逐格**取角）；`field-pattern.js` 的 `fieldTone(vec3 p)` 只拿到 `aField=[cos,sin,遮罩]`，
  **没有世界坐标/地块/行号** → 格内是常数色，主场景根本画不出条带；`grep field-plots` 除院落草地（`garden-plots-c07.js`）外零命中。
- 收口：新建 `src/world/field-plot-map.js`（`partitionPlots` → 世界 XZ **浮点**图：R=人字行号 / G=田埂 / B=地块色调 / A=有效，配 CPU 孪生）
  + `view-shading.js` 的 `?shade=fieldplots`（手写四抽头双线性、宽软带、田埂压暗、地块色调）；`terrainmesh` 旧口径默认不动（零行为变化）。
- 读数（真 World 169×151 纹素 / texel 0.1 / 可种格 **541** / 地块 **195** / 主轴最大夹角 **89.97°**）：
  开/关整帧 **18367 px**、噪声 **0/0**；主轴差最大的两块地（23°/113°）画面上条带方向 **95° vs 5°（差 90°）**，
  与各自主轴投影偏差 **9.4° / 6.2°**；CPU 孪生 861 点 tone **0.650–1.223**；合成 World 上块内行号最大跳变 **0.145 条垄**，
  对照「逐格 hash 取角」同一批纹素断裂 **200 处 / 最大 10.05 条**。差分图（×6 增益）里条带只铺地形顶面、每片一个方向、多处见人字折线。
- 如实：条带对比度比片内淡（程序化世界图 vs 烘焙贴图）；地块参数按片内「3–8 格一片、一屏 4–6 条带」定，未逐帧反推原作参数；片内白色 `[ ]` 标记层未复刻。
- **账务（本轮顺带修）**：`update-learning-counts.py` 报 **281/285** —— 不是文件丢了，是 4 条记录的 `reviewEvidence` 被写成**多路径拼接**
  （`a.md · b.md · …`），而校验只认单文件。已用 `record-review` 按原 status/note/stages 重记为**单路径**（`sediment-review.md` / `-r209.md` / `-r207.md` / `-shorefield-r211.md`），账面回 **285/285**。
- 规律（第 74 条）：**「aField 只有方向、没有坐标」这一型看着像缺美术，其实是缺一张世界图** —— 判断「着色没接」时先看片元函数拿到了什么：
  只有逐格常量就永远画不出条纹，补参数没用，要补的是「世界坐标 → 地块 → 连续行号」这条链。

## 三·210、第 210 轮（A 类仍空 → 表外一组 `943230624369868800` 雪点被风场带着绕岛流：运行验收补齐，机制无缺口）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`943230624369868800`（318 帧 / 33.3333fps / 9.54s，"the snow flakes are affected by the wind system and thus flow around the island"）。
证据 `artifacts/coverage/943230624369868800-review-r210.md`；新测 `tests/snow-windaround-browser.cjs`。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（模块在 `src/life/atmosphere.js`、入口在 `flow.html` 与场景能力面板，只缺运行验收）。该条不在 TOP 18 内，**表内无行可改**。
- 核实（先核再动手）：旧 note 的「Points 方点 / 统一大小与亮度 / 软片、接触 AO 仍未复现」= 过期账（第 31 次同型）—— 软圆片（`gl_PointCoord` 半径 discard + `smoothstep`）、逐粒 `aSize`（0.55–1.4499 / 901 种 / CV 0.2598）、`particleContactAlpha`（贴地更淡、离岛越远越淡）都在。
- 机制：`rebuild` 逐层占用（`world.isSolid(cell, lv+1)` → 有顶不等于下方实心）→ 两遍盒式模糊 → 按占用梯度把「撞向障碍」的法向分量减掉 + 贴边加速 + `vy=b*0.55` 上抬；`update` 逐粒积分风场、端点体素碰撞、撞到即从上风边重生。
- 改码（零行为变化）：`atmosphere.field` 增只读 `res`（世界跨度 = 格数 × res，测试不必再猜常量）。
- 读数：环上 216 采样 —— 自由流沿风 0.9996 → 最低 0.5105、55 点被压 >15%、切向 0.2179、上抬 0.275；39 个种子「直线 vs 风场」对照 —— 直线 7 条撞进岛体、风场路径 **0 步进入实心**、15 条被抬升/推偏（maxDev 0.938 / maxLift 0.365）；接触衰减 近 0.2433 < 中 0.3673 < 高 0.5509、内 0.4964 > 外 0.4286；实心体内粒子 0；反向风 ±0.774 翻转。
- 画面：纯天空带提亮 ≥30 级像素 雪开 **309** vs 噪声 **90** vs 关雪 **130**；整幅白像素 254424→**760010**（`uSnow` 混白）。
- 回归 `tests/wind-snow-browser.cjs` PASS（mixed/quad + town/terrain/fusion 三场景）。
- 如实：残差 = 美术/口径（片中雪帽为几何厚帽，本仓只有朝上面薄层混白、不上立面；雪点密度/尺寸档比片内小；1–2px@33fps 无法逐粒追踪）。
- 账务发现：`update-learning-counts.py` 报 **282/285** —— `1699038611125985317` / `1768627849529893109` / `1769641473895432220` 三条 `reviewEvidence` 指向的文件在盘上不存在，已写进 `next`。
- 规律（第 73 条）：天空带里飘云也在动 —— 雪开/关原始差分（~1.0e3 px）与同状态噪声（~5e2 px）同量级，直接比会假红；按「提亮 ≥30 级」数点才分得开；整幅白像素增量来自表面混白而非雪点，必须分开记。

## 三·206、第 206 轮（A 类仍空 → 表外一组 `906207980802252801` 岛周薄雾：流速档作用到雾片 + 页面旧口径纠正）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`906207980802252801`（326 帧 / 33.3333fps / 9.779s，"new fog (sped up)"）。
证据 `artifacts/coverage/906207980802252801-review-r206.md`；新测 `tests/fog-wisps.mjs` + `tests/fog-wisps-browser.cjs`。
账：done **192 → 193** / partial **56 → 55**（285/285 账面不变）。

- 取组：TOP 18「路径」列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取这条（`where` 有模块+页面，只缺雾片层运行验收）。该条不在 TOP 18 内，**表内无行可改**。
- 核实（先核再动手）：旧 note 的「仍是圆盘近似，未迁移原 FogLayer 软片/风场平流与体积/遮挡」= 过期账：`makeFogWisps`（定种子环带布点 + 风场平流 + `probes.occupied` 侧绕/停等/回卷）与 `atmosphere.fogSheets`（12 片扁卡、软边 `1-smoothstep`、三倍频 wisp、`band=1.35` 高度带、近距淡出）r56 就在，`index.html` 场景能力面板「岛周薄雾」+ 雾参数滑杆是入口。
- 真缺口（都在页面/滑杆侧）：① **流速滑杆对雾片层无效**（`step()` 只乘每片自带 speed、片元噪声直接用 `uTime`）→ 加 `rate` 形参与片元 `uTime*uSpeed`，默认 1 逐像素等价；② `wake-fog.html` 页头仍写「雾是淡色圆盘近似…未复现体积雾」→ 改写两层实况 + 实时读数条；③ 补 `fogStats()`/`wispStats()` 只读账。
- 读数：12 片/实例 12/体内 0/长宽比 0.365/y 带 0.342–1.289；流速 0 推进 1s 位移 **0**、流速 1 **0.910**、风向余弦 **1.000**、流速 2 = **2.000×**；只雾片层开/关 **10304/9610 px**、两层 **27488/25984 px**、最大 **27/25 级**、噪声 **0**、流速 0 下时间轴 1.2s **0 px**。
- 回归 `wind-flow.mjs`、`wake-fog-browser.cjs` PASS。
- 如实：雾斑比片内小且更碎（alpha 上限 ≈0.042）、平面卡片不是体积雾、原片加速 gif 速度不反推；1s 内 detours/blocked/wraps 运行读数 0（雾片在岛外环带，由 node 侧构造遮挡覆盖），深度遮挡未做逐像素隔离测量。
- 流程：开工时另一实例在 17:59–18:25 写 r204/r205 证据且未持锁 → 本轮取编号 206 避撞号，并把该并发写账提示记进 CHANGELOG。

## 三·203、第 203 轮（A 类仍空 → 表外一组「地表纹理阴影」两档 `1704218784028905984` + `1705195380457996629`：投射高度与 z 测试解耦 + 页面落点入口）→ **✔ 已收口（2/2 片转 done）**

- 取组：TOP 18「路径」列全 `✔`，无裸 A；按「A 吃完再取 B、一次 1 组」取同一模块的上下两档（335 帧「太 3D」版、300 帧「只剩草崖边与屋檐」版），**表内无行可改**。
- 核实：旧 note 的「仅地面 2.5D 近似，屋檐/洞内/UV 接缝未复现」= 过期账：`bakeSurfaceShadow` 的 `castHeight` 与 `zBias` 早已独立，`surfaceHeightsFromWorld(roofRise)` 让屋檐投影、`bakeFloorShadow` 给洞/悬挑地面烘第二张图、`surfaceShadowStats` 出崖缘/檐下/别处份额。真缺口只在页面：`surface-shadows.html` 缺瓦檐抬升、接收面（顶面/＋洞内）与落点统计，提示语还是旧句。
- 收口：页面补三处入口（零改渲染）；新测 `tests/surface-shadow-landing-browser.cjs`：门槛 0 覆盖 14.28%/12.65% → .6 覆盖 5.46%、崖缘 99.8%、别处 1px、洞内 143/65px、GPU 差分 12325/8325px、噪声 0；回归 `surface-shadow-casters.mjs` / `view-shading.mjs` PASS。
- 如实：地形场景无建筑顶面 → 本页檐下份额 0，「屋檐」由 `surface-shadow-casters.mjs` 夹具断言；纹理浮凸与 UV 接缝仍不覆盖。
- 规律（第 72 条）：**「已实现但页面只有一半旋钮」这一型，读数会骗人** —— 页面把 receivers 钉在 `top`，于是「洞内未覆盖」看起来像机制缺口，其实是下拉框少一项。

## 三·202、第 202 轮（A 类仍空 → 表外一组 `1664565063552847873`：平流场假彩色铺面 —— 真实 World 几何 + 浮点纹理 + CPU 孪生）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1664565063552847873`（117 帧 / 16.67fps / 7.02s）。
证据 `artifacts/coverage/1664565063552847873-review-r202.md`；新测 `tests/float-bands-browser.cjs`（11/11）。
账：done **179 → 180** / partial **69 → 68**（285/285 账面不变）。

- 取组：TOP 18 路径列仍全 `✔`（A 类空）→ 按「A 吃完再取 B、一次 1 组」取 r198 挂下的 `1664565063552847873`（r198 已判「只剩形制、无算法缺口」，正好一组）。
- 核实：旧 note 的「平流待补」确实是过期账（`float-advect.js` 全在、`float.html` 有 16F/32F 真读数）；真缺口就是**没有一张把场铺到几何上的页面** —— `grep -n "palette\|falseColor" *.html` 零命中。
- 改码：新建 `src/world/float-bands.js` + `float-bands.html`（页面走 `overhang.html` 同款 iframe 拿 `rea`，不碰 `view.js` / `worldmesh.js`）。
- 读数：几何来源 `worldMesh.geometry.clone()` **12854 三角 / 38562 顶点**（与真实网格逐数一致）；色带占画幅 **76.0%**；色相档 **18**；相邻色相 >25° 只 **0.36%**（中位 0.39°、p90 1.18°）。
- 动：0 → 120 步变化 **63.6%** 像素、平均 **18.55 级**（同一判据在正圆盘初值下只有 4.3% / 1.38 级 —— 见下条坑）。
- 对表：`probeGrid(10)` 撒射线命中点 **76/77** 点 GPU 与 CPU 孪生 Δhue<12°，**中位 0.00° / p90 0.49°**（着色系数逐点单独复算）。
- A/B：8 级量化 → 色相档 **18→10**、离散色 **2583→441**、跳变 0.36%→1.04%（证明连续性判据有分辨力）。
- 截图：`artifacts/coverage/float-bands-step0-r202.png` / `-step40-r202.png` / `-quant8-r202.png`，三张均 ViewImage 看过（连续档色带随台地/崖壁弯折、天空露青；量化档是一圈圈硬台阶）。

> 规律（第 202 轮补两条）：
> ① **初值对称会让「在动」的验收假红** —— `seedBlob` 是同心圆盘，绕中心旋转是旋转不变量，120 步只差 4.3%；把初值换成 正圆盘 + 两个偏心斑 + 一道斜脊 后同口径差 63.6%。凡「场/纹理在动」的判据，先确认**被测变换对该初值不是不变量**。
> ② **对表别拿格心当采样点，要拿射线真正命中的世界点** —— 第一版用「格顶中心」投影对色，只有 29/60 对得上（前方高格的侧墙挡在点上，读到的根本不是那个 xz）；改 `Raycaster.intersectObject(bands.mesh)` 取 `hit.point` 后 76/77、中位 0°。另外量色带前必须把 `view.scene` 其余 23 个子对象隐掉（水面按真实 dt 在动 → 「同状态噪声」永远不为 0）。

## 三·201、第 201 轮（A 类仍空 → 续收 r200 挂下的同一条 `807256278154301441`：平顶平台档 → done）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`807256278154301441`（344 帧 / 16.6184fps / 20.70s）。
证据 `artifacts/coverage/807256278154301441-review-r201.md`；新测 `tests/flat-terraces.mjs` + `tests/flat-terraces-browser.cjs`。
账：done **178 → 179** / partial **70 → 69**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」续取 r200 自己挂下的首选（表外单条自成一组），**表内无行可改**，故本小节记收口。
- **核实（先核再动手，口径被修正）**：r200 判的「平挑台 + 逐层临空栏杆」成立，但形态要改口径 —— 4 张联系表 344/344 帧 + frame-0030/0300 的 4× 裁切逐层看：**每层顶面是平台**（同一暖橙面、无脊线、无两面明暗差），临空边一圈**矮护墙 + 浅色压顶**，护墙下**白色腰线**外挑，平台面上直接坐烟囱，**全片没有一处坡顶/山墙** → 这不是「给坡顶补栏杆」，是**整套平顶平台档**。
- 本轮改码（默认关）：`buildings.js` 新增 `flatRegionRoof()`（平台板 + 沿临空边的护墙/压顶 + 檐下白腰线 + 坐地烟囱，`gables` 恒 0，只读账 `roofStats.flat*` 与逐区 `flatTerraces[{minId,h,cells,base,deckArea,rimSegments,rimLength,chimneys,minY,maxY}]`）；`buildRoofs` 里 `world.flatRoofs` 分支先于坡顶/直骨架；`app.js` 加 `?flatroof=1`。
- 关键手法：护墙与腰线走 `w.beam`（闭合棱柱）而不是手写四边形 —— 第 56 条「薄条单面被自身绕序吃掉」的反面用法，侧视俯视都稳。
- 读数：多层塔夹具（`?multitile=3&mth=6`）关档 `flatRegions 0 / verts 8427` → 开档 **11 区 / 16 格 / 39 护墙段 / rimLength 22.91 / deckArea 4.7869 / 6 烟囱 / verts 10173**，`hMax 0.310`；像素 A/B **70216 px**、同状态噪声 **0**、开→关→开顶点哈希 `463932703 → 1488906183 → 463932703`（逐顶点复原）；`?flatroof=1` 单开同样 11 区。
- node 侧：6 组 quad/mixed 世界共 **148 区 / 455 格 / 953 护墙段 / 149 烟囱**；每格「恰在 h·L 上的水平面面积」== 格多边形面积（<1e-6），默认档该量 **<0.5**（坡顶没有水平整板）；护墙段数/长度 == 独立重算露边（1e-9）。
- 回归 `hip-skeleton.mjs` / `house-village.mjs` / `courtyards.mjs` / `building-components-browser.cjs` 全 PASS。
- 新坑（累积第 72 条）：**「缺栏杆」这类判断要先分清是补配件还是要补整套档位** —— 本片顶上根本没有坡顶，补栏杆等于给不存在的坡顶挂配件（r200 试改 0px 就是证据）；先把「顶面是什么形状」按帧定死（水平整板 / 起脊 / 拱顶），再决定动哪个函数。
- 如实（美术/口径差，不是机制缺口）：护墙为方棱柱（片内圆角倒角）、白腰线是平带（片内雕花线脚）、烟囱按 34% 概率落（片内更密）、平台档是整岛全局档（片内每层都是平台，故不做逐格判定）。**无剩余机制缺口。**

## 三·200、第 200 轮（A 类仍空 → 表外一组 `807256278154301441`：红砖多层塔 —— 「群体寻路」前提撤销，缺口收窄到多层平挑台栏杆）→ **仍 partial（账未虚增，done 不变）** → **第 201 轮已收口（见上）**

**本轮（1 条，partial → partial）**：`807256278154301441`（344 帧 / 16.6184fps / 20.70s，"Looking at cheap swarm pathfinding. These dots could possibly be crabs …"）。
证据 `artifacts/coverage/807256278154301441-review-r200.md`；账：done **178 → 178** / partial **70 → 70**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。该条不在 TOP 18 内，**表内无行可改**。
- **核实（先核再动手）**：旧 note 的「群体寻路及多格完整规则未验收」里，**「群体寻路」前提撤销** —— 4 张联系表 344/344 帧 + 4× 裁切确认：片中紫色球簇有树干、叶簇分层、随楼体增删、整段不位移，是**树冠**；原文 "could possibly be crabs" 是作者自己的猜测。r56 据此建的 `life/crab-swarm.js` 属本仓扩展，不再记作该片缺口。
- **真实机制**：多层砖塔的**平挑台 + 逐层临空栏杆** + 外挂石阶 + 拱洞门 + 三色附属体块。
- **差距（真缺口）**：`src/build/buildings.js` 的栏杆只在 `h === 1` 地面院落收集、绘制段 `y = L` 恒定；屋顶系统只出坡顶/山墙，**没有平屋顶平台档** → 片内「每层砖塔顶面平挑台 + 临空栏杆」本仓无法表达。
- **试过一条改法并回滚**：在 `runTop && lv < h` 的挑台处按 `tops[nb] < lv` 补栏杆 + 只读 `railings` 账 → `?multitile=3&mth=6` 塔夹具只出 **1** 条（level 2），开/关像 **0 px**（塔柱实心、几乎无挑台），覆盖面量不出来 → 改码与临时测试一并回滚，仓库默认行为未变。
- **下一轮**：要做这条就得先给屋顶系统加「平顶平台」档（`world.flatTerraces` + `buildRoofs` 跳过该格 + 顶面铺砖 + 临空边栏杆），再回来验；否则维持 partial。
- **新坑（累积第 71 条）**：「像生物群的小球簇」先找树干/位移/生命周期三条证据再定性 —— 三条都不满足才是群；否则原文的 "could be" 只是作者猜测，不能当机制。

## 三·199、第 199 轮（A 类仍空 → 表外一组 `1242824460325052417`：倾斜菜单接主场景 —— 几何/配色/深度计数按片内重标）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1242824460325052417`（383 帧 / 29.8287fps / 12.84s，"Finally making some proper UI. Turns out you can make a boring list of buttons playful by just tilting them slightly."）。
证据 `artifacts/coverage/1242824460325052417-review-r199.md`；新测 `tests/playful-menu-main-browser.cjs`（30 项 PASS）。
账：done **177 → 178** / partial **71 → 70**（285/285 账面不变）。

- 核实：旧 note 的「【卡点·D 需接主管线】原布局/图标API及游戏菜单尚未完整接入」= 过期账（第 63 次同型）——
  `src/core/playful-layout.js`（文件头署本片 ID，`playfulJitter` 的 gap·0.45 二分回退 + `layoutList`/`GLYPHS`）在，
  菜单本体（真实 `pushUndo`/`world.reset`/`encodeWorld`/`undo`/`redo`/`setDebug` 命令、✕↔≡ 开合、双联）早在
  `src/ui/game-ui-c06.js`，`app.js:520` 用 `?gameui=1` 挂到主场景。
- 片内三段（右带奶油底色逐帧判，383 帧全判）：0–77 关 / 78–332 开 / 333–358 关 / 359–382 开。
- 三处真形制差（本轮改）：① 行高一律 34、宽写死 200 → 主行动 60 / 次级 36 / 双联 74×65 / Grid 45、面板宽 32.6vw、行宽 = 面板 91%；
  ② 颜色原为 `colorFor()` 色相坡 → 片内是**按功能固定**四色（绿 198,240,181 / 红粉 241,181,175 / 奶油 241,223,192 / 浅蓝 180,201,225）；
  ③ 补 Undo/Redo **深度数字**（读真实栈）与 Grid **第二枚圆**（单独开 `gridregular`），✕ 打开时左移为面板让位。
- 验收读数（主场景 512×512 与片内 1:1）：面板宽/视口 0.326 / 行宽/面板 0.912 / 行高 60·60·36·36·36·65·65·45（±4）/
  倾角 −2.28…+1.67° 有正有负且重载逐字复现 / 未旋转命中槽 minSep 0.00 overlaps 0 / 开合差分 72681px **100% 在面板内** /
  同状态 704px（0.27%）全在面板内（旋转文字光栅抖动）/ 0 真实 error。回归 `game-ui-icon-commands-browser` PASS。
- 如实：本仓另有 learn/环境/进度浮层会与菜单叠在一起（片内无此 chrome）；图标为字形近似；倾角逐行落点与片内不同（只保证区间与变号）。

## 三·197、第 197 轮（A 类仍空 → 表外一组 `1712088611934371876`：节点式调色图 —— 画布定尺 / 12 段色带 / 无损导出）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1712088611934371876`（624 帧 / 21.4802fps / 29.05s，"Another take on a palette authoring tool"）。
证据 `artifacts/coverage/1712088611934371876-review-r197.md`；新测 `tests/palette-graph-editor-browser.cjs`（PASS）。
账：done **176 → 177** / partial **72 → 71**（285/285 账面不变）。

- 核实：旧 note 的「OkHsl/OkLab、自由拖点/导出仍待补」= 过期账（第 54 次同型）—— `palette-editor.html` 第 56 批 `#pg` 段
  + `src/core/palette-graph.js`（163 行，`facets/quadFacetAt/moveNode/addNode/addTriangle/addGradient/exportGraph/importGraph/colorWorldByGraph`）
  + `src/core/okhsl.js` / `oklab.js` + `src/world/ground-palette-map.js` 全在，node 测试 `palette-graph.mjs` 一直绿。
- 片中三段（0050 窄矩形+三档滑条 / 0300 三块样本+右键三项菜单 / 0520–0560 完整图形+12 段色带+OkHsl·OkLab·Srgb 菜单）；
  **全片无 3D 场景** → 「全材质接入」按 r127 先例不记缺口。
- 三处真形制差（本轮改）：① 画布被 flex 拉到 1213×1434、面片发虚且 `offsetX`(CSS px) 与命中(属性 px) 差 2.76× → 定 440×520；
  ② 色带条原为 156 色 palette strip 挤 1px 再拉伸 → 改 12 段 12px + 2px 缝隙；③ `exportGraph` 只写 8bit hex → 往返调色板 142/156（91.0%）
  → 增写浮点 `rgb`、`importGraph` 优先取浮点，往返 `maxNodeErr 4.7e-7` / 156-156。
- 验收读数：画布 1:1（440×520，scale 1）/ paintedPx 228451 / 144 面片色两两不同 / facets↔quadFacetAt 质心 0 处不一致 /
  拖点 dx0.4033·dy0.2000 / 三档滑条 3 行（RGB·LAB·HSL）/ 右键三项 → 9 节点·2 三角·160 面片 / 三档面片空间中点色互异 /
  `#pgApply` 后 `gpm.facetsUsed 104`、World version 672 不变 / 0 console error。
- 如实：色带空间在本仓是下拉框（片里是右键弹菜单，选项同名同序）；细分步长可选 1–16（片内固定 8/4）。
- 另：本轮开工时锁被批次 `2026-11-24T05:26:19` 抢占且心跳停在那一刻、无进程在跑；本轮未 `start`（疏漏，只写自己那一条），收尾按陈旧锁 `end`。

## 三·196、第 196 轮（A 类仍空 → 表外一组 `1764958522398146667`：二叉树矩形打包器 —— 2D 树线可见性 + 三段镜头运行验收）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1764958522398146667`（296 帧 / 13.3333fps / 22.20s）。
证据 `artifacts/coverage/1764958522398146667-review-r196.md`；新测 `tests/atlas-tree-phases-browser.cjs`（PASS）。
账：done **172 → 173** / partial **76 → 75**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；该条不在 TOP 18 内（表外单条自成一组），**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：旧 note 的「原 3D 树和完整 RectBin/shelfPack 接口仍缺」**= 过期账（第 53 次同型）** ——
  `src/core/atlas-c09.js#treeLayers/#project3D`（r56 落码）+ 页面 `atlas-tree-c09.html?view=3d&pitch=&yaw=&spin=1`；
  `src/core/rectbin-c08.js`（leaves/canPlace/place/remove/recursiveFill/report/churn/treeNodes）+ `atlas.js#shelfPack`；
  `tests/rectbin-c08.mjs` / `rectpack-compat.mjs` / `c09-life.mjs` / `atlas-tree-arm-browser.cjs` 一直绿，缺的只是「按片子三段镜头量一遍」的运行验收。
- 片子三段（联系表 3 张全看 + 原尺寸 0000/0030 裁切/0140/0222/0276）：① 0018–0049 从**板子左下角**逐块堆、板内是**浅色**树线、落位处黄框 + 青色直角手臂；② 0050–0269 倾成 3D，每深度一层节点框叠在板面上方、根最上、白树枝只连相邻层；③ 0270–0295 回**近俯视**，层叠压成「梳齿」贴在板面上，彩块全满 + 黄框。
- **真形制差（1 处，本轮改码）**：片内 2D 段的树线是浅色（0030 原尺寸可见空间怎么被切开），本仓 2D 用 `#121118` 深色描叶框 → 在 `#3d3b4a` 底上看不见 →「树把空间切成叶」这层读不出来。改：整板一圈深色细框（片里就是深框）+ 叶框 `rgba(240,246,244,.55)`。3D 分支不动。
- 验收读数（900×900，`getImageData`）：2D 18 块 minX=minY=0、浅线 **5898px**、黄框 362px、青臂 896px；
  3D 38° 节点 243=2×122−1、树枝 242、层 28=树深+1、根层最高、跨度 **243.3px**、上半部墨量 50104px、白树枝 13349px、彩块 37479px；
  近俯视 86° 跨度 **69.4px = 38° 的 0.285**、上半部墨量 15991（31.9%，仍在画）、彩块 30313（80.9%）；同 URL 重开噪声 **0**、0 error。
- 回归：`rectbin-c08.mjs` / `rectpack-compat.mjs` / `c09-life.mjs` / `atlas-tree-arm-browser.cjs` / `atlas-remove-frag-browser.cjs`（浅色树线不影响洞占比口径）全 PASS。
- 如实：本仓树深 27 层 vs 片内约 15 层（guillotine 长链）→ 3D 塔更高更密；3D 是 2D canvas 正交投影不是 WebGL；片内倾倒是连续动画、本页 2D/3D 瞬时切换（绕转靠 `?spin=1`）；手形光标是录屏 artifact。
- **下一轮建议（第 197 轮）**：① 先收 `tests/battle-navigation-browser.cjs` 穿洞用例（r174 起红，已挂 6 轮）；
  ② `1242824460325052417`（383 帧·倾斜菜单叠在真实小镇上，本轮抽帧已看过：0070 起白面板 7 行 + X，`ui.html` 仍是「未绑定游戏操作」的本地 demo，判 B：要接真游戏菜单）；
  ③ 或 `1712088611934371876`（palette-patch 自由拖点/导出/全材质接入）。
  维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·195、第 195 轮（A 类仍空 → 表外一组 `995034777756536833`：指挥官能力键 / Plunge 形制 + 运行验收）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`995034777756536833`（564 帧 / 29.2379fps / 19.29s·无原文）。
证据 `artifacts/coverage/995034777756536833-review-r195.md`；新测 `tests/ability-bar-plunge-browser.cjs`（31 项 PASS）。
账：done **171 → 172** / partial **77 → 76**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；该条不在 TOP 18 内（表外单条自成一组），**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：旧 note 三件「空白」全在 —— 三键 HUD / `castPlunge` 校验+跃起+白环+伤害 / `#toast` 黑条；入口是环境面板勾选框。判 **A（只缺运行验收）**，另补三处真形制差（名牌位置上移带指针、黄高亮环、亮键即校验）。
- 读图依据：`sheet-00`（0000–0199 底部无任何圆钮、顶部无黑条）、`sheet-02`（0200 起黑条常驻）、
  `995034777756536833-ui-crop.png` 4× 裁切（三钮只露上半、中间被黄圈套住、上方 `Plunge` 名牌带朝下三角、左右两颗明显更暗）。
- 验收要点：`arm()` 无目标 → 黑条同帧 + 不进冷却；有目标 → 真鼠标点地面 `plunges 1 / hits 1 / shocks 1 / cooldown 9.283`；冷却弧与 `169.6·(1−cd/10)` 差 <0.05；关档差分 6861px 全在条带、噪声 0。
- 如实：片里能力键贴画幅下沿，本仓为让开页脚工具条抬到 `bottom:72px`；钮径 5.18% vs 片内 7%；另两钮灰占位（片里功能从未展示）；落地过程片内未拍。
- **下一轮建议（第 196 轮）**：① 先收 `tests/battle-navigation-browser.cjs` 穿洞用例（r174 起红：`tunnelSamples=0` / `pathMaxY=1.55`，已挂 5 轮，先判真回归还是夹具口径）；
  ② 表外 B 一组 `1764958522398146667`（atlas 3D 树/RectBin）→ **第 196 轮已收口（判 A：过期账，只补 2D 浅色树线 + 三段镜头验收）**；
  ③ 或 `1712088611934371876`（palette-patch 自由拖点/导出/全材质接入）。
  维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·194、第 194 轮（A 类仍空 → 续收 r193 挂下的同一条 `1178731576982724611`：地块尺度 —— 大田判据）→ **✔ 已收口（转 done）**

**本轮实收口（1 条，partial → done）**：`1178731576982724611`（333 帧 / 16.6667fps / 19.92s·"I made some grassy plots… Eventually, they'll grow some trees and the like."）。
证据 `artifacts/coverage/1178731576982724611-review-r194.md`；新测 `tests/garden-big-plot.mjs` + `tests/garden-big-plot-browser.cjs`。账：done **170 → 171** / partial **78 → 77**（285/285 账面不变）。

- **A 类仍空**：TOP 18 的「路径」列已全 ✔、无裸 A；该条不在 TOP 18 内（r193 挂下的首选，单条自成一组），**表内无行可改**，故本小节记收口。
- **先核再动手（本轮又抓到一处过期/误判）**：r193 记的另一半缺口「0260–0332 的部位分色视图不含草地分区」**不是缺口** —— 4 张联系表全看 + 0280 的 8× 裁切确认：原片整个分色视图**只给建筑部位上色，草地/地面始终是同一种橄榄绿**（靠浅色石沿区分），本仓 `debugParts` 也不给草地上色，形制本来就一致。故本轮**不**加「按草地块分色」，免造一个原片没有的东西。
- **真缺口（只剩这一条）**：`partitionPlots` 一律 `maxPlot=5`，而片 0095/0250 中央是一整片**内部无石带**的不规则大田，目测 ≈4–5 格见方（10+ 格）→ 形制偏碎。
- **判据（片内只给形状、不给算法，按可量的事定）**：① 草格 ≥ 2×9=18 才切大田（切完还剩 ≥9 格能再分小块 = 片里「大田 + 小块共存」）；② 大田 = 草格 ×0.55，夹在 [9,16]；③ 生长规则 `growBigField`：从「邻居最多的草格」起，每步吃「与本区域共边最多」的候选（并列取 id 小），**纯确定无随机**；④ 余下仍按 2–5 格切；⑤ **单格地块保留**（片 0095 右上确有单格圆角草台，8× 裁切里石沿内确有草 —— 上一版草拟的「最小 2 格」是错的，已删）。
- 改码：`build/garden-plots-c07.js` 新增 `growBigField` + `planGardenC07(…,{maxPlot,bigField,bigMin,bigMax})` + `stats.bigPlots/bigCells/plotSizes`、地块带 `big` 标；`build/buildings.js` 透传 `world.gardenRules` 并暴露 `gardenC07.plotSizes/bigPlots/cellsOfPlot`；`world/view-c07.js` 加 `?bigplot=0` A/B 档（默认 0.55 出大田）。
- 读数（`index.html?scene=town&grid=quad&c07=gardenplots,quayyards`）：真实小镇 院格36 / 地块10 / 草格25 / 尺寸 `5,4,3,2,2,2,2,2,2,1` / **大田 0**（最大院子草格只 9 < 18，判据有下限）；人工院子（清空世界后铺「一圈 3 层楼围住、内 42 格空地」）院格42 / 地块8 / 草格37 / 尺寸 `16,5,5,4,3,2,1,1` / **大田 1（16 格 = 上限）**；同院 `bigField:0` → 11 块 `5,5,5,5,5,4,4,1,1,1,1`、无大田。守恒：草格+小径格==院格（25+11=36 / 37+5=42）、地块之和==草格。
- 验收：`garden-big-plot-browser.cjs` PASS（A/B 差分 **80617 px**、同状态噪声 **0**、`?bigplot=0` 确写进 `world.gardenRules`、0 页面错误）；回归 `quay-yards-plots-browser`（默认 12/8、quay 36/2/89 一字不变）/`garden-paths-door-first-browser`/`garden-browser`/`courtyards.mjs`/`field-plots.mjs`/`garden-paths.mjs`/`c07-look.mjs` 全 PASS；另顺手修 `c07-look.mjs` 两条陈旧断言（「每块≤5」→「除至多一块大田外≤5」；`C07_KEYS.length` 7→8，sungizmo 进 C07_KEYS 后这条一直是红的）。
- 如实：草色比原片亮（原片橄榄绿、本仓草色更鲜）、院内树与小径会盖住一部分草坪 → 形制判定靠近景 + 差分 + 读数，不靠截图观感；此两条属美术差，非机制缺口。

## 三·193、第 193 轮（A 类仍空 → B 一组 `1178731576982724611`：临水空地也算院子 → 草地块铺到岸线）→ **仍 partial（地块尺度未收）** → **第 194 轮已全部收口（见下）**

- 核实（先是纠错）：第 190 轮记的「高层台地 grassPlot 未实现」是**误判** —— 本仓 `h>=2` 的格子是**房屋**（顶面走 `buildRoofs`），
  片子里并不存在"楼上一层草坪"；4 张联系表 + 0000/0095/0250 原尺寸重看后，草地全在**码头层（tops=1）空地**上，
  真正与片不符的是**「围合」的定义**：片子里贴岸那片大草地，靠水一侧只有码头护墙 + 栏杆，而 `classifyCourtyards` 把水侧当"缺墙层"，
  整块地进 `openComponents` → 一格草都不铺（实测默认小镇：院格 12、开口组件 8，最大一块 117 格、55 条边朝水）。
- 改码：`core/courtyards.js` 加 `quayWalls`（水侧 `tops===0` 与网格外按码头护墙算封边，并回报 `quaySealed`；街道缺口仍算开口不做放松）；
  `build/buildings.js` 透传 `world.quayYards` 并暴露 `buildStats.quaySealed`；`world/view-c07.js` 新增 `?c07=gardenplots,quayyards`。默认档不动。
- 读数：院格 **12→36**、开口组件 **8→2**、quaySealed **89**、地块 **2→10**、草格 **9→25**、小径格 **3→11**、中心圆台 1→2；
  新测 `tests/quay-yards-plots-browser.cjs` PASS（草格+小径格 == 院格，无溢出）；`tests/courtyards.mjs` / `tests/garden-paths-door-first-browser.cjs` 回归 PASS（默认档 12/2/9 一字不变，A/B 158459px 噪声 0）。
- 仍缺（所以保持 partial）：**地块尺度** —— 片子中央是一整片 10+ 格的大田，本仓 `partitionPlots` 上限 5 格（`maxPlot`）→ 形制偏碎；
  且片尾 0260–0332 的部位分色视图不含草地分区。下一轮先定「大田 vs 小块」判据再动 `maxPlot`。
- 证据：`artifacts/coverage/1178731576982724611-review-r193.md`；截图 `artifacts/coverage/garden-quay-{plain,garden,quay}.png`。

## 三·192、第 192 轮（A 类仍空 → 表外一组 `1246074663546916873`：道具出现/消失的时间曲线按片内读数重标）→ **✔ 已收口**

- 组：表外单条自成一组（TOP 18 的「路径」列全 ✔，A 类仍空）；306 帧 / 33.0097 fps / 9.24s；`partial → done`。
- 核实（先核再动手）：r190 记的「代码仍缺稳定道具键 / 保留消失几何 / 逐道具缩没 / 原 CPU 接口」**全是过期账** —— `src/core/prop-anim.js`（`PropLifecycle`：稳定 key、重建不重放、消失期留槽位几何、每槽 `(x,y,z,scale)` 记录表）与 `src/world/prop-anim-layer.js`（合并网格 + `aPropSlot` + 记录 DataTexture + `propScaleGLSL` 绕根点缩放）r55 就落码，`prop-anim-yard-r56.js` 又把后院真树接进来，文件头都署本片 ID。
- 真缺口两条：① **曲线不对** —— 默认走 r53 弹簧（ζ=.6 → 9.5% 过冲、0.35s 收），片内是 **1.372× / 0.121s**、消失 **1 帧**；② **没有运行验收**（`runtimeAccepted` 一直 false，`prop-anim-browser.py` 要 python playwright，本机跑不了）。
- 片内读数（本轮重看 4 张联系表 + 原尺寸 0223/0224/0225/0260/0261/0265）：0223 草皮+绿篱+灌木 → 0224 石板+十来丛小灌木，绿像素 7077→86→25→11→9，**可见塌陷只 1 帧**；0260 庭院全灰 → 0261 回填到 9717 = 稳定 7085 的 **1.372×** → 9423/8563/7870/7085，4 帧 0.121s 单调回落。**错峰片内证不出**（每次整组同帧切换）。
- 改码：`prop-anim.js` 加 `PROP_TIMING`（`appearPeak 1.372 / appearRise 1 帧 / appearSettle 0.121 / vanish 1 帧 / slotHold 3 帧`）+ `appearAt/vanishAt/timelineScale`，`PropLifecycle` 加 `timing`/`curve:'clip'|'spring'`（**默认 clip**，`outLife` 默认 0.091s 槽位保留期；旧 `springValue/scaleAt` 原样保留可回退）；`prop-anim-layer.js` 透传并加 `probe()`；三个既有测试的「+0.05s 仍收缩」采样点改到半帧。
- 验收：`tests/prop-anim-clip-timing.mjs` PASS（peak 1.372 / 半帧 0.75 / spring 1.095 对照）+ `tests/prop-anim-clip-browser.cjs` PASS（默认档 `clip`；静置全 1；删格后 1→0.75→0；槽位 27→27→-1；整页差分 3854px；回填 +1 帧 **1.371999979**、+0.6s 归 1；峰值 vs 稳态差分 418px、噪声 **0**、控制台 0 错误）；回归 `prop-anim.mjs` / `prop-anim-layer.mjs` / `yard-props-r56.mjs` 全 PASS。
- 口径：页面开档 `index.html?scene=town&yardanim=1`（后院真树）/`?propanim=1`（派生木箱/系缆桩）；**默认档仍为关** —— 默认开会让 162 支按静态像素基线的浏览器测试整体位移，属口径选择不是机制缺口；错峰为本仓扩展。
- 证据：`artifacts/coverage/1246074663546916873-review-r192.md`；截图 `artifacts/coverage/propanim-clip-{settled,vanished,appear,after}.png` + `-appear-zoom/-settled-zoom`（ViewImage 看过；如实记：小件在主机位只有几十像素，37% 冠幅差靠读数与 418px 差分，不靠截图讲故事）。

## 三·190、第 190 轮（A 类仍空 → 一组 `816332161036984320`：阻力弹道扇面的二次阻力档 + 碰撞截断撤销 + 第三参数）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`816332161036984320`（177 帧 / 13.2287fps / 13.38s·无配文）。
证据 `artifacts/coverage/816332161036984320-review-r190.md`；新测 `tests/trajectory-drag-model.mjs` + `tests/trajectory-fan-drag-model-browser.cjs`（10 项 PASS）。
三条旧缺口逐条核实：① **「场景碰撞截断」撤销** —— 两页联系表 + 0040 右半 3× 裁切里全片没有任何实体块，弧线只被地面线与视口边界截断（按「片中没拍到的机制不记缺口」，r127 先例）；
② **「二次阻力档」是真缺口，本轮落地**：`throwArc/heightAtX/solveLaunch/launchGrid` 全线 `dragModel: linear|quadratic`（RK4 + 落地 y 回插 + `quadMaxReach` 带缓存先否掉够不着的格点），页面 `#model` 档位 + `?model=quadratic` + 射程上界读数；
③ **「Inspector 第三行读不到」过期** —— 4× 裁切确认第三行存在但被面板下沿裁掉只剩字符顶部（`G…`），`Gravity` 滑杆 r56 就在。
片内可判性已量化（不是猜）：把二次档 k 拟合到与线性档同 45° 射程（7.99/0.83 ↔ 7.99/0.15，射程 3.870 对 3.870）后，两条轨迹最大高度差 **0.0731 单位 = 1.89% 射程**（顶点 1.244 vs 1.197），片中 1 单位 ≈ 43px → **≈2px**，小于 25px 划线长度且低于 JPEG 噪声，故页面给两档切换、不硬选一种。
读数：linear maxRange 5.1223 / 查找表 100 solved、76 unreachable；quadratic 2.1699 / 34、142（射程上界 1.59）、青点 12134→10053；同档重绘噪声 0、linear→quad→linear 像素回位。
顺手修 `tests/trajectory-fan-browser.cjs` 的口径错（旧断言按平地 45° 解析射程比 drag=0 射程，但页面地面画在画布下沿 `groundY=−2.4737` → 应为 `(v/g)√(v²+2g|groundY|)`；改后 PASS，读数 8.004 对 8.004）。
账：done **167 → 168** / partial **81 → 80**（285/285 账面不变）。

## 三·189、第 189 轮（A 类仍空 → 一组 `1279107097108635649`：拼图块目录的部位分色 —— 基座/屋顶两族签名色）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1279107097108635649`（256 帧 / 10.2318fps / 25.02s·"a tour of the puzzle pieces … 545 of them"）。
证据 `artifacts/coverage/1279107097108635649-review-r189.md`；新测 `tests/module-parts-color.mjs` + `tests/module-catalog-parts-browser.cjs`（12 项 PASS）。
账：done **166 → 167** / partial **82 → 81**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；该条不在 TOP 18 内（r188 挂下的首选，表外单条自成一组），**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：旧 note 两条——「没有零件目录页」= **过期账**（`module-catalog-r56.html` + `src/build/module-catalog-r56.js` r56 就在，含 `?mode=used|all` / 飞行巡览 / `window.r56cat`）；「只给墙身上色（底座/屋顶/窗饰仍原色）」= **真缺口**（`buildings.js` 只有 `wc = debugModules ? sigColor(sig) : wall` 一处吃调试色，基座走 `K.stone/K.band`、屋顶走 `K.roof/K.roofAlt`）。
- 形制（片内实测）：平铺块按**部位 × 邻接签名**分色 —— 墙身（蓝/紫/绿）、屋顶（绿/暗红/浅褐）、基座/铺地（绿/棕/青）三族；**白细边（框条/檐口）不上色**。
- 改码：`buildings.js` 加 `partSigs{wall,roof,base}` + `sigColorFor(kind,sig)`（SALT 11/977/613、同签名同色）+ `debugParts` 开关；`plinth()` 四段石带与三道压顶/铺地改基座族色；`buildRoofs`/`skeletonRegionRoof` 屋顶改屋顶族色、山墙归墙族；`buildStats.moduleParts` 出族色数与屋顶片/基座面计数。`module-catalog-r56.js#buildPiece` 透传 `debugParts`；页面 `?parts=0` 关档 + `window.r56cat` 增 `partsOn/scenePartColors/piecePartColors`。
- 读数：场景级 `wall 28 / roof 16 / base 20`（`quads roof 79 / base 798`）、每块 `8/4/4`、`sigMismatch 0`、27 块 1386 三角；同状态两张截图 **0 px**；`?parts=0` → roof 0 / base 0 而 wall 27；开/关差分 **5369 px**（bbox 154,198–1083,685）；0 页面错误。
- 回归：`module-catalog-r56.mjs`（148 块）、`hip-roof.mjs`、`house-kit.mjs`、`building-components.mjs`、`voxel-ghost-roof-props.mjs` 全 PASS（默认档 `debugModules=false` 时 `dbg=null`/`dbgBase=null`，顶点逐字节不动）。
- 如实：545 块与原作单位不同（本仓按「格 × 层」：本场景 27 种 / 理论 quad 60 / mixed 88），已在模块头注明**不冒充 545**；白细边按片保持不上色；目录页只摆单格构件，整岛拉远景由 `index.html?modules=1` 那一路覆盖。
- **下一轮建议（第 190 轮）**：A 仍空 → 一组。次选从 81 条 partial 里按分数取 B，先 `grep -rln <片ID> src/ tests/` + `ls tests | grep browser` 两下判 A/B；另 `tests/battle-navigation-browser.cjs` 穿洞用例自 r174 起红（`tunnelSamples=0` / `pathMaxY=1.55`），别再拖。
  维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·188、第 188 轮（A 类仍空 → 一组 `1007587828992266240`：白垩崖两队混战 + 失守焦痕默认接线）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1007587828992266240`（300 帧 / 31.348fps / 9.57s）。
证据 `artifacts/coverage/1007587828992266240-review-r188.md`；新测 `tests/battle-chalk-scorch-browser.cjs`（20 项 PASS）。
账：done **165 → 166** / partial **83 → 82**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；该条不在 TOP 18 内（r187 挂下的首选），**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：片内四件事逐条落到模块 —— 近战 `battle.js#hit/#bleed`、失守火/烟 `fireSources+smoke`、炭黑 `house-char.js`、焦痕 `battle-c02#scorch`、旗 `battle.js#flag + life/banner.js`。**机制全在**，旧标签过期。
- 真缺口：焦痕**默认关**（C02 `scorch` 与 C03 `houseFx` 都关），`charHouseVerts` 只压顶点 → 主场景只有黑屋没有地面焦痕，与片 0060/0299 的暗红焦痕带不符。
- 改码：`battle-c02.js` 加 `C02_DEFAULT_ON = ['scorch']` + 构造时先开后解析 URL + `?c02=-scorch` 关档；`tests/c02-bn-fx-b.mjs` 的「默认全关」不变式改为「只有 DEFAULT_ON 里的开」。
- 读数：见上方表外块（`charredVerts 206` / `decals 4` / `embers 45` / 血渍 76 / 差分 52473 px / 噪声 0）。
- 回归：`c02-bn-fx-b.mjs`、`c03-battle.mjs` 全 PASS。
- 探针陷阱（累积第 64 条）：`effects.showFire` 只有 setter（`life/effects.js:197`），读回永远 `undefined` → 判「火有没有开」要读 `effects.fire.visible` 或 `fireSources.length`，别读 setter。
- 如实：紫旗（带白徽）不在色板内（浅蓝/橙/薄荷三色），r56 已判属美术；焦痕是屋基 + 门口两片斑（r 0.55/0.38 格），不是沿崖缘拉成的一条带；烟柱在本轮宽机位被炭黑塔体挡在后面。

**下一轮建议（第 189 轮）**：A 仍空 → 一组。首选 r187 的次选 `1279107097108635649`（256 帧·邻接签名同色，只剩「底座/屋顶/窗饰也上色 + 零件目录页」，先 grep `adjacen*`/`module-catalog` 判 A/B）；
次选从 82 条 partial 里按分数取 B（先 `grep -rln <片ID> src/ tests/` + `ls tests | grep browser` 两下判 A/B）；
另：`tests/battle-navigation-browser.cjs` 穿洞用例自 r174 起红（`tunnelSamples=0` / `pathMaxY=1.55`），别忘。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·187、第 187 轮（A 类仍空 → 一组 `794993371261665280`：基座广场树列 + 小件半径换算）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`794993371261665280`（158 帧 / 8.729fps / 18.10s）。
证据 `artifacts/coverage/794993371261665280-review-r187.md`；新测 `tests/voxel-ghost-ground-plants.mjs`（29 checks）+ `tests/voxel-ghost-ground-plants-browser.cjs`（PASS）。
账：done **164 → 165** / partial **84 → 83**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；该条不在 TOP 18 内（体素屋族，r186 挂下），**表内无行可改**，故本小节记收口。
- 核实（先核再动手，**纠了一条误判**）：r183 记的「仍缺露台植被」在 0060 / 0090 / 0120 / 0150 四张原尺寸上不成立 —— 露台与屋顶一棵都没有；树是**沿塔基在底板广场排成一列**（0060 数出 7 棵、0150 换面同一列、每棵脚下方形花池、花池之间草地带）。「室内光进深渐变」由 r186 的 `airDepths/interiorTone` 覆盖 → 该片真缺口只剩「基座树列没有模块」。
- 改码：`groundPlants()`（底板格 + 上方空 + 离塔身 ≥1.45 格；定种子、间距 ≥1.7 格、`s` 1.55–1.85≈1.5–2 格高、花池）+ `plantStats()`（`buried`/`floating`）；页面 `#plants` + `?plants=0` + `plants/plantList()/plantSpots()/setPlants()`；**修小件屏幕半径少乘 `PROJ.scale` 的 11 倍 bug**（圆盘成针尖、树成「细针顶三个小点」）。
- 读数：9 棵、`buried 0` / `floating 0` / 底板可用格 161、两棵最近 **50.4px**、开/关差分 **3003 px** 其中 **98.0%** 落在树投影矩形、噪声 **0**、开→关→开像素 **0** 且截图逐字节相同、屋顶件解耦 32465 / 2916px。
- 回归：`voxel-ghost.mjs` 25734 / `voxel-ghost-orbit.mjs` 58 / `voxel-ghost-roof-props.mjs` 46 / `voxel-ghost-roof-props-browser.cjs` 全 PASS（进深渐变 21.4 vs 10.4、探针 4/11/16 → 206/180.3/171.3）。
- 新坑（累积第 63 条）：**GPU 后端 2D canvas 的 `getImageData` 在 draw 之后同一 JS turn 也可能读回上一版**（开→关→开 三次读数 back 与 on 稳定差 29731px，三张截图却逐字节相同）→ 像素账一律**从截图 PNG 解**（`decodePng`），`getImageData` 只做同帧相对比较。
- 另一条：`plantSpots()` 的 `zoom` 必须跟 `render` 的 `dollyAt(t)` 一致（t=1 → 1.22×），否则落点整档偏移。
- 如实：树是程序化替身（三球 + 花池环）、树冠不如原片圆实；底板后排树被塔身遮挡；`bandHeight` 片内不可测，按 r97 标定保持 3 层（标定差非机制缺口）。

**下一轮建议（第 188 轮）**：A 仍空 → 一组。首选 `1007587828992266240`（300 帧·白垩崖两队混战 + 小屋/崖缘着火 + 紫旗标，note 明写「机制归到既有 battle/effects/banner，**仅判读未做运行时对齐**」→ 大概率 A：用 `rea.battle` 探针squads/flags/houses.burn 出运行验收；但「崖缘着火 + 焦痕」疑在 C02/C03 且默认全关，动手前先核，若需接线就只做这一条）；次选 `1279107097108635649`（256 帧·邻接签名同色，只剩「底座/屋顶/窗饰也上色 + 零件目录页」）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。
另：`tests/battle-navigation-browser.cjs` 穿洞用例自 r174 起红（`tunnelSamples=0` / `pathMaxY=1.55`），别忘。

## 三·186、第 186 轮（A 类仍空 → B 一组 `797844857821732864`：体素屋顶小件 + 室内光进深渐变）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`797844857821732864`（117 帧 / 9.36fps / 12.5s）。
证据 `artifacts/coverage/797844857821732864-review-r186.md`；新测 `tests/voxel-ghost-roof-props.mjs` + `tests/voxel-ghost-roof-props-browser.cjs`。
账：done **163 → 164** / partial **85 → 84**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（体素屋族，r185 挂下），**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：r183 已收口环绕/窗槽/内腔玫瑰墙，note 只剩两句；本轮两处都按片核过 —— 0116 的 4× 塔顶裁切能逐个数出天线/圆盘/竖齿/小树，4× 拱洞裁切能看出「洞口浅、往里暗」，**两条都是真缺口**（少见的真账，不是过期账）。
- 改码：`roofProps()`（天线 0.55–1.35 格细杆、圆盘只挂上部朝外墙面、栏杆每 0.25 格一根 0.13–0.19 短齿、小树只长 8 邻全屋顶的露台）+ `propStats()` + `airDepths()` + `interiorTone(ref 9)`；`interiorFaces()` 值改进深数字；页面 `#props`/`#grad` 两开关 + `?props=0`/`?grad=0` + 四个只读探针。
- 读数：小件 336（12/320/2/2）、屋顶格 305、`floating 0`、开/关 **30903 px**、重载噪声 **0**、幂等逐字节；渐变跨度 **10.4→21.4**、最暗 **156.6→134.1**、探针 4/11/16 → **206/180.3/171.3**。
- 回归：`voxel-ghost-orbit.mjs` / `voxel-ghost.mjs` / `voxel-ghost-orbit-browser.cjs` 全 PASS。
- 新坑（累积第 62 条）：**页面 `P()` 吃已投影坐标** —— 世界坐标直接喂进去会画到画布外，探针却一切正常（`props 256 / floating 0`），只有「开关像素差」能抓到；同轮复现 r177 第 53 条（GPU canvas 的 `getImageData` 半更新缓冲，两次渲染差 2.9 万 px）→ 身份比较一律用截图字节。
- 如实：小件是体素替身、齿密度低于原片（305 屋顶格 → 320 齿）；演示塔可见内墙基本在同一进深档，色带靠离屏读数而非单张截图 → 记美术差/机位差。

**下一轮建议（第 187 轮）**：A 仍空 → B 一组。首选 `794993371261665280`（158 帧·同族体素屋：室内进深渐变与露台植被已被本轮机制覆盖，只剩 bandHeight 片内量不出，先 grep + 对页面口径判 A/B）；
次选 `foamClusters` 接页面（r183 附带产物，模块有、页面无 → 判 A 的可能性大）；再有余力修 `tests/battle-navigation-browser.cjs` 的穿洞用例（r174 起红：`tunnelSamples=0` / `pathMaxY=1.55`）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。
（`794993371261665280` 从 C 名单里移出：它只剩 bandHeight 一项量不出，按 A/B 取，候选见上。）幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·185、第 185 轮（A 类仍空 → B 一组 `946660607008403456`：岸上小花拆层 + 船上白尸体）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`946660607008403456`（440 帧 / 33.1825fps / 13.26s）。
证据 `artifacts/coverage/946660607008403456-review-r185.md`；新测 `tests/battle-c01-shore-flowers-browser.cjs`。
账：done **162 → 163** / partial **86 → 85**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组），**表内无行可改**。
- **先纠误读（r183 的 ①不成立）**：r183 把船侧白色细物读成「每船 4–7 支外张白桨」，据此记了「桨叶阵列缺失」。
  本轮 0430 的 8× + 0150 的 5× 裁切否掉它：白物**长短与倾角都不规则、散布在甲板中部**（不是沿舷等距）、
  **停泊的空船（无船员）船体上也有 2 支**、同一帧空中还有几条飞行中的箭线 —— 那是**插在船上的箭 + 压在上面的白尸体**，原文也只点名 blood/corpses/arrows/flowers。
- 核实（真缺口两条）：① 岸上小花机制在（`battle-c01.js#buildShore` 内的花簇），但和「沿岸白泡沫带」共用 `shoreFoam`，**默认关且该片水面干净** → 页面上无法表达「只有花没有泡沫带」；
  ② 船上尸体贴附机制在（`capturePlatformAnchor`），颜色只按队伍色 `lerp(corpse,.45)`，在暗红血池上读不出来，而原片是「暗红舱底 + 压一片近白尸体」。
- 改码：`battle-c01.js` 新增 flag `shoreFlowers`（进 `C01_FLAGS` + `C01_DEFAULT_ON`，默认开）；`#buildFlowers()` 从 `#buildShore()` 拆出（独立种子，泡沫带逐位不回归）、`#apply()` 两层各管 visible；
  颜色改米白为主（`#f6efdd` .7 / 浅粉 .3）、点径 .032→.05、簇内散布 .16→.10；新增只读 `flowerProbe()` 与 `stats.flowerClusters`；`battle.js` 加 `COL.boatCorpse=#efe9dd`（`onBoat` 尸体再 `lerp .58`）。
- 读数：20 簇 / 110 朵 / 每簇 4–7 / 离地 0 朵 / 贴顶 |Δy| 0 / 米白 64.5%；像素 噪声 **0**、开/关 **494 px（100% 落在 110 个花点 ±10px 内）**、开→关→开回位 **0**；
  尸体：船横摇 Δ**0.0322** 后位姿误差 **<1e-6**；箭：`parent===boat.mesh`、漂移 **0**；甲板：血池 **24 段**、opacity **0→0.384**、scale.x **0.26→0.522**。
- 回归：`battle-c01.mjs` / `foam-clusters.mjs`(19 checks) / `boat-deck-pool-browser`(0.94 / #762d33) / `gore-toggle-browser` / `ground-stain-browser`(173195) / `column-march-browser` 全 PASS。
- **预存在红（如实证）**：`tests/boat-corpse-browser.cjs` 的 `gore off failed` —— 把 `battle-c01.js` 换回 `HEAD` 版本后同样红（本轮只动花/尸体颜色，与 `view.goreOff` 的 `blood.visible` 无关）；本条的身份断言由新测第 ④ 组（矩阵级）承担。
- 新坑（累积第 61 条）：**与错误形制共用一个开关，会把正确的那一半一起关掉** —— 花和泡沫带同挂 `shoreFoam`，「水面干净 + 岸上有花」这个组合在页面上无法表达；
  判据要落到「页面能不能同时表达片里的开关组合」，不能只看单个 flag 存在（与第 60 条「模块有档 ≠ 页面在跑」同族）。
- 如实：原片是**一整片连着的米白花毯**，本仓 20 个散簇（全岛 110 朵），密度/团块仍差一档；近景里船上白尸体被血斑盖住，只读到「贴船姿位正确」→ 两条记**美术差**，不记缺口。

**下一轮建议（第 186 轮）**：A 仍空 → B 一组。首选体素屋顶小件（天线/圆盘/栏杆/露台小树）与室内光进深渐变（`797844857821732864` 与同族另一条体素屋仍 partial，先 grep 判 A/B）；
次选 `foamClusters` 接页面（r183 附带产物，模块有、页面无 → 判 A 的可能性大）；再有余力修 `tests/battle-navigation-browser.cjs` 的穿洞用例（r174 起红：`tunnelSamples=0` / `pathMaxY=1.55`）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·184、第 184 轮（A 类仍空 → B 一组 `901469409579061248`：船迹切 corridor 档 + 按船长标定的远端淡出）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`901469409579061248`（138 帧 / 33.5766fps / 4.11s·"Working on nicer ship wakes"）。
证据 `artifacts/coverage/901469409579061248-review-r184.md`；新测 `tests/boats-wake-corridor.mjs` + `tests/boats-wake-corridor-browser.cjs`（mixed + quad + UI 切档）。
账：done **161 → 162** / partial **87 → 86**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔；该条不在 TOP 18 内（船尾/长船族，r183 挂下的续项），**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：r183 把 `corridor` 档写进 `wake-sampling.js` 并出 24 checks，但 `src/life/boats.js` 仍旧 `makeWakeParticles({rate:70,sprayRate:6,life:3.2})` + `advanceWake(...,{max:70})` —— 模块有档、**页面没跑**；三条缺口（切档 / 远端淡出 / 船头泡沫尺寸）核实为真账。
- 本轮改码：`advanceWake` 增 `{corridor,latOffset}`（固定横偏不外推，V 档逐位不变）；粒子带 `power`（边线 .85 / 泡沫行 1.75）；新导出 `wakeLife(len,speed,hulls)`（**寿命按船长标定**，夹 1.2–6.4s）与 `profile(ship,{bins})`；`boats.js` 默认 corridor（rowStep .12 / rowFill .6 / bowSize .14）+ 带状 alpha 与粒子共用 `wakeFade` + `FX_MAX` 1600→2600 + `wakeProbe()`；`view.js ?wake=v`、`wake-fog.html` 加档位下拉并把页脚「现有 V 形尾迹」的过期句改掉。
- 读数：mixed/quad 间距 **0.5440 逐段 CV<1e-9**（= 2·latOffset，= 3.4 beam）、reach 边线 **3.76 / 3.65** 船长 vs 泡沫行 1.10、泡沫点 1040 / 1122（未截断）、压陆地 0 粒、同页 new V 档 Boats 对照同夹具张开 **5.99×**、下拉换档后 `boats.mode==='v'`、0 console error。
- 新坑（累积第 60 条）：「模块有档」≠「页面在跑」—— 判据要落到渲染路径读的是哪个档（`boats.mode` + `wakeProbe().span`），不能只看模块测试绿。
- 如实：原片内部泡沫是**连通环蜂窝**，本仓是离散方块点阵（5 格/行、填充率 ~0.6）→ 美术差，不记缺口。该条**无剩余**。

## 三·182、第 182 轮（A 类仍空 → B 续收 r181 挂下的「水反射」组 2 条）→ **✔ 已收口（2/2 片转 done）**

**本轮实收口（2 条同组，partial → done）**：`1758250248483278925`（516 帧 / 33.2689fps / 15.51s）、`1215644531221311488`（270 帧 / 16.6667fps / 16.20s）。
证据 `artifacts/coverage/1758250248483278925-review-r182.md`、`1215644531221311488-review-r182.md`；
验收 `tests/reflection-projection-browser.cjs` **PASS**（mixed + quad，倒影层/水线/镜像投影/真水面占比/裙宽同一支夹具）。
账：done 159 → **161** / partial 89 → **87**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔。本轮取的是 r181 已核实的**真缺口**续项（`next` 首条），不是过期账。
- 先核 ID：两条都在 `learn/data.js` 与 `../../REA-agent/gifs/`；抽帧 516 / 270 与账面一致；`sheet-00`（1758）/ `sheet-02`（1215）本轮复看。
- 改码：新 `src/water/planar-reflection.js`（镜像相机 + oblique 裁剪 + `bias·P·V`，RT alpha=0）；`view.js` 水面 uniform/片元取样（`uReflTint=0.45` 做中间色、边界羽化防硬直线）+ `render()` 前画反射图 + `?refl=0`；`shore.js#buildShore(skirtWidth)` + `view.setSkirtWidth()`；`reflection.js` shader 分版修编译失败。
- 读数：倒影层 mixed **5902px** / quad **11281px**；镜像投影邻域命中 69.9% / 92.1%；差分像素落在真水面 98.8% / 98.5%（非水面 1.2% / 1.45% 全在岸线抗锯齿边）；水线以上 0；噪声 0、关→开→关回位 0；RT 640×410 覆盖 34.7% / 29.8%、0.7ms/帧；裙宽 1→1.6 外扩精确 **1.600×**；`World.version` 不变。
- 回归：`tests/reflection-browser.cjs` PASS（旧合成夹具 + `reflection.html`）、`tests/shore-skirt-breakup-browser.cjs` PASS（r180 亮段/缝隙账未回退）。
- 新坑（累积第 58 条）：**"倒影有没有"不能只靠"隐藏岛体后有多少像素"判** —— 那量的是网格本身；要判平面反射必须（a）开/关整帧差分 >0、（b）差分像素逐像素反投影落在 y=0 平面而不是岛体上。本轮 1.2–1.45% 的"非水面"像素就是岸线抗锯齿边，阈值按 2% 收。
- 本组**无剩余**；`uReflTint 0.45 / strength 0.72` 只是风格常数，不是缺口。


## 三·181、第 181 轮（A 类仍空 → B 一组「水反射」2 条）→ **仍未收口（两条 partial，缺口已从"泛泛未做"收窄到一条可实施路径）**

**本轮实收口 0 条**：`1758250248483278925`（516 帧 / 33.2689fps / 15.51s）、`1215644531221311488`（270 帧 / 16.6667fps / 16.20s）保持 partial。
证据 `artifacts/coverage/1758250248483278925-review-r181.md`、`1215644531221311488-review-r181.md`；
新测 `tests/reflection-projection-browser.cjs`（本轮红：倒影层 0 px）。
账：done 159 → **159** / partial 89 → **89**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔；本轮取的是表外续项组（`next` 里 r179 记的次选 ②），**TOP 表内无行可改**，故本小节记。
- 先核 ID：`grep -c 1758250248483278925 learn/data.js` = 1、`1215644531221311488` = 1；两个 mp4 在 `../../REA-agent/gifs/`；抽帧 516 / 270 与账面一致。
- 核实（先核再动手）：`src/water/reflection.js` 只有 44 行（一个 flat-colour 双网格着色器），`view.js:277-281` 用**同一份 geometry** 加 `scale.y=-1`；
  真正缺的是「投影到水面」这一步 —— 双网格的倒影位置在岛体下方，不在水面上。
- 量法（可复用）：离屏渲染两次，唯一变量 `view.reflection.visible`，整帧差分即"倒影层"；再单独隐藏 `view.mesh` 看这块倒影本来该有多少像素。
- 新坑（累积第 57 条）：**"镜像双网格"不等于平面反射** —— 它在几何上只在岸脚"露一条边"，因为镜像体与岛体在水平面上完全重合、被岛体深度吃掉；
  判据：主场景差分 0 px 而"隐藏岛体"后有上千 px，就说明倒影被自己挡死了，别再拿共享 geometry + `scale.y=-1` 当验收通过。
- 另记：`readRenderTargetPixels` 第 0 行在**下**（`H−1−sy`）；`R.setClearColor(0x000000, 1)` 会把整帧 alpha 铺成 255，量 alpha 必须传 0。

## 三·180、第 180 轮（A 类仍空 → 一组 `1991099314714902634`：岸线白带分段 / 缝隙漂移与胀缩）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`1991099314714902634`（545 帧 / 33.3333fps / 16.35s）。
证据 `artifacts/coverage/1991099314714902634-review-r180.md`；新测 `tests/shore-skirt-breakup-browser.cjs` **PASS**（mixed + quad，含只画裙带的离屏图与差分图）；
截图 `shore-skirt-breakup-mixed{,|-plain}.png`、`-mixed-crop.png`、`-mixed-skirt-{on,off,diff}.png`、`waves-page-r180{,|-plain,|-c10}.png`（均 ViewImage 看过）。
账：done 158 → **159** / partial 90 → **89**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔；该条不在 TOP 18 内（单条自成一组，`next` 里也没有它），**表内无行可改**，故本小节记收口。
- 先核 ID：`grep -c 1991099314714902634 learn/data.js` = 1、`../../REA-agent/gifs/1991099314714902634.mp4` 在（611586 B）；抽帧 545 与账面一致。
- 核实（先核再动手）：`grep -rln` 命中 `waves.html`（页脚「全局岩石泡沫遮罩、窄湾浪带交叠与全路径防穿岸仍待补」）与 `refactoring-audit.html`；
  `foam-mask.js`/`clampWavePaths`/`view-c10.js ?c10=foammask,shoreclamp` 全在 → 「遮罩/碰撞」是页面入口缺，不是机制缺。
- 片内（sheet-00/02 复看 + f0180/f0300 原尺寸）：白带被切成 3–6 段，段间水体直接贴岩脚，块外缘有淡晕；0244 之后白块沿岸滑移、宽度胀缩。
- 本轮改码：`shore.js`（aArc 烘入 + `skirtCoverage`/`skirtBreakGLSL` + `skirtStats` + **DoubleSide** 修背面剔除）、`view.js`（裙带共享水时钟 + `skirtStats` 探针）、
  `app.js`（`?skirt=plain` 回旧档）、`waves.html`（「裙带分段」「泡沫遮罩＋防穿岸」两开关 + 逐帧读数，页脚过期句改掉）。
- 回归：`tests/shore-wave-cycle-browser.cjs`（r179）、`tests/foam-mask-shore-c10-browser.cjs`（r178）、`tests/shore-browser.cjs` 全 **PASS**。
- 新坑（累积第 56 条）：**薄条单面材质会被自己的绕序吃掉** —— 沿闭合岸线铺的水平薄条，绕序让法线朝下，`FrontSide` 从上往下几乎全剔除；
  症状是「机制写了、页面上只有零星几段」。量法：同一机位只画该层，比 `FrontSide` / `DoubleSide` 的可读像素（本轮 2170 vs 35481）。
- 另记：`scene.background` 会把整帧铺成天色（黑底上天色 lum≈82，与白带同量级），量单层前必须摘掉；`readRenderTargetPixels` 第 0 行仍在**下**。

## 三·179、第 179 轮（A 类仍空 → 一组「岸浪黄/蓝线 + 循环顶点着色器」2 条一并收口）→ **✔ 已收口**

**本轮实收口（2 条同组，partial → done）**：`1849732997945110651`（437 帧 / 32.9563fps / 13.26s）与 `1991101097818403263`（477 帧 / 33.125fps / 14.40s）。
证据 `artifacts/coverage/1849732997945110651-review-r179.md`、`1991101097818403263-review-r179.md`；新测 `tests/shore-wave-cycle-browser.cjs` **PASS**（mixed + quad）；
截图 `artifacts/coverage/shore-cycle-{mixed,quad}-{t0,hit}.png`（+ `-crop.png`，均 ViewImage 看过）。
账：done 156 → **158** / partial 92 → **90**（285/285 账面不变）。

- **A 类仍空**：TOP 18「路径」列全 ✔，本轮无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组，且该组不在 TOP 18 内（表外续项），**表内无行可改**，故本小节记收口。
- 同族余项：`1991099314714902634`（545 帧·遮罩/拓扑碰撞 + 完整原作形态）与 `1849732997945110651` 同一对机制，本轮已具备同一支验收，**下轮可直接用同一夹具收**。

## 三·178、第 178 轮（A 类仍空 → 一组「岸浪泡沫 / 窄湾防穿岸」2 条一并收口）→ **✔ 已收口**

**本轮实收口（2 条同组，partial → done）**：`1849730611964973481`（599 帧 / 33.2224fps / 18.03s）与 `1666429884208381953`（630 帧 / 33.3333fps / 18.90s）。
证据 `artifacts/coverage/1849730611964973481-review-r178.md`、`1666429884208381953-review-r178.md`；新测 `tests/foam-mask-shore-c10-browser.cjs` **PASS**（mixed + quad 两档）；
截图 `artifacts/coverage/foam-shore-c10-{mixed,quad}-{on,off,back}.png`（均 ViewImage 看过）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该组不在 TOP 18 内（表外续项），**表内无行可改**，故本小节记收口。
- 先核 ID：两条都在 `learn/data.js` 与 `../../REA-agent/gifs/` 里（非幻觉 ID）；抽帧 `599/630 decoded` 与账面一致。
- 核实（先核再动手）：`grep` 到 `foam-mask.js` 的 `buildFoamMask`/`clampWavePaths`/`auditWavePaths` 与 `view-c10.js` 的 `installC10`、`app.js:523` 的 `?c10=` 装载全在；只差运行验收 → 判 A（页面入口 + 运行断言 + 截图）。
- 片内（1849：sheet-00/02/04 + f0480 原尺寸；1666：sheet-02/05 + f0500 原尺寸）：1849 的 408 起红线正是岸浪三角带线框，窄湾处两段带互相穿过同一片水并压到对岸陆缘；1666 的白裙是从岸脚放射的细三角带（水面可见 spokes）+ 外圈虚线，窄水道中间两侧裙边几乎接上。
- 新坑（累积第 54 条）：**「缺口句」里的两部分可能各自都已实现，缺的是同一支量具** —— 本组两条 note 挂了 10 轮的「泡沫mask / 窄湾交叠」，其实一个模块两件都做了，
  只是没有一条测试同时给出「碎斑结构」与「穿岸比例」两个数；以后遇到并列两缺口的 note，先 grep 两个词再判 A/B/C。
- 账：**done 154→156 / partial 94→92**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 179 轮）**：A 仍空 → 一组。① 首选同族的 `1991099314714902634` + `1991101097818403263`（545/477 帧，note 里是「遮罩/拓扑碰撞」「完整浪形/碰撞仍部分」—— 与 r178 同一条 `foam-mask`/`clampWavePaths` 链，可能一次收两条）；② 次选 `1758250248483278925` + `1215644531221311488`（516/270 帧，`src/water/reflection.js`，缺口是「完整反射投影/遮挡」）；③ 仍可从 92 条 partial 里按分数取 B。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`、`1664566546683899905`（buildShoreDistance API）。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·177、第 177 轮（A 类仍空 → 一组 `958371606350454784`：槽位表头像的 spec 数据接口 + 剪影 IoU 补运行断言）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`958371606350454784`（88 帧 / 2.1836fps / 40.3s）。
证据 `artifacts/coverage/958371606350454784-review-r177.md`；新测 `tests/part-random-slots.mjs` + `tests/part-random-browser.cjs` 全 **PASS**；
截图 `part-random-slots-r177.png`、`part-random-slots-mobile-r177.png`、`part-random-slots-seed{7,4242}-r177.png`（均 ViewImage 看过）。

- **A 类仍空**：TOP 18「路径」列全 ✔；该条不在 TOP 18 内（单条自成一组、`next` 里也无该 ID），**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：旧 note 的「完整 spec / 数据接口 / 剪影 IoU 仍缺」= **过期账（第 53 次同型）**：`src/core/part-random.js` 的 `PORTRAIT_SLOTS`（9 槽 + `needs/provides`）、`sampleSlots(seed, slots)`（换表 = 内容无关）、`portraitSilhouette`、`silhouetteDiversity`（成对 IoU）、`partSeed`（格位身份与列数无关），与 `src/ui/slot-portrait.js#slotGeometry`（与掩码同一套几何）、`ui.html?t=face&portrait=slots` 的 `slotStats().canvasMaskIoU` r55 全在；`tests/part-random.mjs` 只测了 `withRandomState/mirroredRandom/partSeed`。**真缺口**是这套数据接口与 IoU 从没在真页面被数值化验收。
- 本轮零改码（机制、页面均不动），只补两支测试：纯逻辑 `tests/part-random-slots.mjs`（2000 spec 结构/合法变体/JSON 往返/参数区间、同 seed 逐字段复现、换表换内容、依赖顺序与非法输入、剪影面积单调 1188/1375/1756 与 1188/1410、1136/1188、IoU 恒等 1/0 与无关 0/1）；运行 `tests/part-random-browser.cjs`（页面读数 + spec 重算 + 画布身份 + 窄屏）。
- 读数：24 张剪影差异 **0.269**（均 IoU **0.731**、276 对）、**画布剪影 vs 掩码 IoU 0.994**、8 张 spec 与 `partSeed` 重算**逐字段一致**、同 seed 两次元素截图**逐字节相同**（63170 B PNG）、换 seed 整屏换脸、切回回位；窄屏 390 列数 4→3 → 6 张、id 序列 `0,1,2,4,5,6` 身份不变、画布 350px 不溢出、0 console error。
- 新坑（累积第 53 条）：**GPU 后端 canvas 的 `getImageData` 会读到半更新缓冲** —— 同一帧连拍 4 张 element screenshot 逐字节相同，而同一帧两次 `getImageData` 能差 **6.8 万像素**（单通道最大 128）。画布身份断言一律用 `locator.screenshot()` 的 PNG 字节比，别用 `getImageData`。
- 账：**done 153→154 / partial 95→94**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。



**本轮实收口（1 条，partial → done）**：`1241096929490149376`（302 帧 / 16.6667fps / 18.12s）。
证据 `artifacts/coverage/1241096929490149376-review-r176.md`；新测 `tests/texel-skip-atlas-browser.cjs` **PASS**；
截图 `texel-skip-three-columns-r176.png`、`texel-skip-minified-r176.png`、`townskin-scene-r176.png`（均 ViewImage 看过）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组，`next` 里也没有它），**表内无行可改**，故本小节记收口。
- 先核 ID：`grep "\"1241096929490149376\"" learn/data.js` 1 命中、`../../REA-agent/gifs/1241096929490149376.mp4` 在。
- 核实（先核再动手）：旧 note 两条「仍缺」**一半是过期账** —— 「建筑/植被 atlas 未全面接入」「缩小仍缺 mipmap」对主场景都不成立：`core/town-skin.js`（`buildSkinAtlas` 8×8 色格 + 右下 32² 植物角；`buildSkinMips` 四级 box mip 打包在同一张 128²）+ `world/town-skin-layer.js#c07Level`（k<0.5 `skipTexel`、k≥0.5 两级插值）r56 就位，`tests/c07-skin-decal-browser.cjs` 一直在跑。**真缺口**是本片自己的页面入口：`textures.html` 的「隔像素一条线」页签只吃玩具贴图、只有两列、无 mip 档与量具。
- 本轮补（机制零改动）：页签吃真实图集、三列（最近邻 / 仅重映射 / +打包 mip）；`window.texelSkip.atlas()/measure()`；URL 钉 `?zoom/?mip/?show/?cell`。
- 读数：图集 60 槽 + 植物角 std **0.2495**、第 4 级 mip vs 盒滤波误差 **1.06 级**；放大 mag 8/4 mip 开/关四项**逐项相同**；线宽 mag 12 **12px → 2px**（暗面积 0.3323 → 0.0508）；缩小 mag .35 `mad` **.01136→.00564**、暗缝 **.284→0**，mag .12 **.00631→0**；主场景 **36555/36555 顶点换肤**、26 槽、mismatch 0、植被共用同图、A/B **6595 px**、回位 0、0 error。
- 新坑（累积第 52 条）：默认帧缓冲合成后被清 → `readPixels` 恒 0，量具要画进离屏 FBO；探针要挑**真填过的色格**（空格 alpha=255/RGB=0，读出来像「着色器全黑」）。
- 账：**done 152→153 / partial 96→95**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 三·175、第 175 轮（A 类仍空 → B 一组 `995043346778415104`：移动路线预览接主战场）→ **✔ 已收口**

**本轮实收口（1 条，partial → done）**：`995043346778415104`（386 帧 / 30.7815fps / 12.54s）。
证据 `artifacts/coverage/995043346778415104-review-r175.md`；新测 `tests/route-preview-battle-browser.cjs` **19/19 PASS**；
截图 `route-preview-battle-r175-{on,on2,off,back}.png`（均 ViewImage 看过）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组），**表内无行可改**，故本小节记收口。
- 先核 ID：`grep "\"995043346778415104\"" learn/data.js` 1 命中、`../../REA-agent/gifs/995043346778415104.mp4` 在。
- 核实（先核再动手）：旧 note 两条「未接主管线 / 仍是一次性点串」= 过期账；`#route` 覆写几何、`#routeStep` 走完前 `pathT≥1.2` 并逐段裁切全在。
- **真缺口**：`landArcs` 的 `land=0.55` 在真实一格 0.42–0.47 宽上必然越界 → 弧整段被放弃（arcs=0、6 点埋崖）；单页/node 测试都测不到（demo 段长 ≥1）。
- 账：**done 151→152 / partial 97→96**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。
- 新坑（累积第 51 条）：**「模块测试绿 + 单页 A/B 绿」不等于「参数在真实数据尺度上成立」** —— 凡带世界尺度常数（`land`/`spacing`/`radius`）的几何，
  都要拿主战场的真实节点间距回测一次；本片的单页合成崖段长 ≥1，恰好把「短段就退化」这条 early-return 藏了一年。

## 三·174、第 174 轮（A 类仍空 → 续收 r173 挂下的同一条 `816743289500106752`：到位方块 6/8 → 8/8）→ **✔ 已收口（转 done）**

**本轮（1 条，partial → done）**：`816743289500106752`（431 帧 / 16.7054fps / 25.80s · 无原文 2017 badnorth GIF）。
证据 `artifacts/coverage/816743289500106752-review-r174.md`；测试 `tests/column-march-browser.cjs` **16/16 PASS**；
截图 `column-march-r174.png`、`column-arrive-r174.png`（均 ViewImage 看过：到位帧是规整 4×2 方块、无人站块外）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」续收 r173 的唯一未成立项。该组仍不在 TOP 18 内，**表内无行可改**，故本小节记收口。
- 核实（先核再动手）：**r173 的根因假设是错的** —— 「槽位越出目标格可走区」不成立，逐槽 `discFits` **全部 true**。真因在推进层：
  `BattleNavigation.move()` 是「整步全有或全无」（按 1/2 半径采样，任一中间点 `discFits` 不过就整步 `false`），
  队伍走到格子拐角时身体圆盘压进顶点 0.055 内的斜向缺格 → **朝目标的每一步都被拒**。
  实测：3 人（r0/r1/r6）钉在同一坐标 **120 帧不动**，离各自落位 0.309 / 0.351 / 0.374。
  且 `steer()` 只在 `plan.arrived` 后才对落位槽开，之前给的是门户瞄点 —— 瞄点方向与槽不同，所以「朝槽」能走、朝瞄点走不动。
- 本轮补：① `battle-navigation#move()` 的**贴脚一挪**规则（步长 ≤ 2×半径 时只判终点：起终点都属 `plan.from/next`、终点 `discFits` 为真才放行；原采样一行未删）；② `battle#step()` 推进链 —— 整步+分离 → 整步 → **±45°/±90° 侧滑** → 逐级缩步 1/2…1/16 → 全败才记 stuck；③ `columnStats()` 暴露 `crawls/slides/stuck` 只读计数。
- 读数：到位 **8/8**、最大偏差 **0.030**（逐人 0.017/0.006/0.006/0.012/0.017/0.015/0.012/0.030）、到位脚贴地 0、
  块跨度 x 0.164 / z 0.379；侧滑 **3113** 次、缩步 0 次、缩到 1/16 仍被拒 **0 帧**（r173 同夹具是 3 人 120 帧不动）；
  其余四项与 r173 同量级（gap p50 0.196 / 异层水平 p50 0.199 / 直线 1.000 vs 拐角 0.816 / 引导点 123 点 0.12）。
- 回归：`battle-c01.mjs` PASS（`arrived=6`、nearest 0.117–0.131 = 0.13 槽距未被压、`toGoal 0.023`）、`navigation.mjs` PASS、`nav-walk-browser.cjs` PASS。
- **未通过（如实记账，与本轮改动无关）**：`battle-navigation-browser.cjs` 穿洞用例红 —— `tunnelSamples=0`、`pathMaxY=1.55 > 0.56`；
  这两个判据都取自**单位移动之前**的 `b.path`（plan 节点楼层），本轮只改 `move()` 采样与 `#step()` 推进，不碰 planner。留作下一轮单独排查。
- 新坑（累积第 50 条）：**队形量对不上时，先分辨是「目标不可达」还是「推进被拒」** —— 本轮两者都像（都表现为停在离槽 0.06–0.37），
  用 `discFits(slot)` 一个布尔量就能分开：槽本身合法 ⇒ 问题在 move 的整步采样，不在布局。
- 账：**done 150→151 / partial 98→97**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 三·173、第 173 轮（A 类仍空 → B 一组 `816743289500106752`：成列行军 / 跨层竖列 / 到位方块）→ **仍 partial（到位方块只落 6/8）** → **第 174 轮已全部收口（见上）**

**本轮（1 条，保持 partial）**：`816743289500106752`（431 帧 / 16.7054fps / 25.80s · 无原文 2017 badnorth GIF）。
证据 `artifacts/coverage/816743289500106752-review-r173.md`；新测 `tests/column-march-browser.cjs`（9/10 PASS）；截图 `column-march-r173.png`、`column-arrive-r173.png`（均 ViewImage 看过）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该组不在 TOP 18 内（`next[40]`：`816743289500106752` + `817323301357948928`，后者是 `ref`），**表内无行可改**。
- 先核 ID：`grep "\"816743289500106752\"" learn/data.js` 1 命中、`../../REA-agent/gifs/816743289500106752.mp4` 在。
- 核实（先核再动手）：旧 note「缺成列行军/跨层列队/到达集结落位，均未实现」= **过期账（第 49 次同型）** —— `battle-c01.js` 的 `column`（`#orderColumn` 排序 + `spacing 0.15` 等人 + `blockSlot` 4 列 N 排）与 `routePreview`（落崖弧 + 圆角 + 等距点）r56 就在。**真缺口两条**：① 文件头写着 `?c01=…` URL 入口，但**全仓没有一处解析**（只能从控制台开）→ 页面入口等于不存在；② 拐角减速（片子长蛇在拐角收拢）确实没有。
- 本轮补：`battle.js#applyC01Param()`（`?c01=column` / `all` / `none` / `-x`，认不出忽略、默认档不动）+ `battle-c01.js` 的 `CORNER_SLOW`（turn .35 / near .45 / drop .60）、`#cornerSpeed()`（倍率 = 1 − drop·sharp·(0.35+0.65·prox)）、`columnStats()` 只读探针 + `battle.js` 行军循环乘倍率。
- 读数：同层相邻名次 gap p50 **0.196**（spacing 0.15）；异层相邻 62 对，水平 p50 **0.191**（俯视一条线）、y 差只在下落几帧 ≤0.094；直线段速度倍率均值 **1.000**（3837 样本）、拐角段 **0.813**（最小 0.676，56 样本）、小转角 0.884 vs 大转角 0.722（单调）；`cornerTurns 134 / waits 763 / slotted 26070`；引导点 **123** 点间距 p50 **0.12**、圆角 21 处。
- **未成立（保持 partial 的唯一理由）**：到位方块只落 **6/8**，两人分别差 **0.344 / 0.371**（其余 ≤0.017），终帧截图里直接可见两人立在块外 —— 根因是 `blockSlot` 的槽位落在目标格可走区之外、`navigation.move()` 拒绝后单位不再尝试。下一步：槽位按目标格内切半径收边，或 `move` 失败时退回格心重试。
- 新坑（累积第 49 条）：**「等距/落位」这类队形量的判据不能只看账面槽位** —— `blockSlot` 给的偏移是几何理想值，是否可达要另测（本轮账面 4×2 全对、实际只到 6/8）。
- 账：**done 150→150 / partial 98→98**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 174 轮）**：A 仍空 → 一组。① 首选把本条的「到位方块」收掉（半轮：槽位内切收边 + `move` 失败退格心），收掉即 done；② 次选 `995043346778415104`（386 帧·路线的落崖弧/圆角，同 `route-preview` 一族，`?c01=routePreview` 本轮已能开）；③ 仍可从 98 条 partial 里按分数取 B。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。幻觉 ID 别再排：`1804240021131083778` / `1809197832898433024` / `1189795466936320000`。

## 三·172、第 172 轮（A 类仍空 → B 续取 r170 挂下的同组两条：笔触图集 / 受控跨崖渗漏）→ **✔ 两条一并收口**

**本轮实收口（2 条同组）**：`1696896119794479541`（550 帧 / 32.9144fps / 16.71s）与 `1696864977171189980`（502 帧 / 31.5723fps / 15.90s）**→ done**。
证据 `artifacts/coverage/1696896119794479541-review-r172.md`、`1696864977171189980-review-r172.md`；测试 `tests/blotch-atlas-rim-browser.cjs`（+`tests/blotch-atlas.mjs` 新增 GLSL 闸门断言）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；该组不在 TOP 18 内（表外续项），表内无行可改。
- 先核 ID：两条都在 `learn/data.js` 与 `../../REA-agent/gifs/` 里（非幻觉 ID）。
- 核实（先核再动手）：r170 把缺口收到「夹具逐态 uniform 没落位」，本轮先用**回读**排掉这个怀疑（`blotchParams().bleed` 逐态正确），
  再逐层拆：读数为 0 且 `bleed=20` 与 `bleed=0` 逐像素相同 → 只可能是「0 没被当成关档」→ 在 GLSL 里抓到 `smoothstep(0,0,·)` 除零退化。
- 读数：见上「表外收口」栏。
- 新坑（累积第 47 条）：**「参数关档值」在 GPU 上未必是关档** —— `smoothstep(e0,e1,x)` 在 `e0==e1` 时是除零区间（钳 1），
  凡是 `bleed/strength/…` 这类「0 = 关」的参数进了 smoothstep，都要单独写 `step(ε, p)` 闸门，并给 GLSL 加文本级回归断言（CPU 断言抓不到）。
- 新坑（第 48 条）：读渲染目标像素时**两个坐标都要换算** —— `readPixels` 第 0 行在**下**，而 `project()` 的 NDC `y=+1` 在屏幕**顶部**；
  只修一处会成为「双重翻转」，读出来仍是 0（r170 的 wallBand 全 0 就是这么来的）。
- 账：**done 148→150 / partial 100→98**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 173 轮）**：A 仍空 → 一组。首选从 98 条 partial 里筛「`where` 有模块 + 页面、但全仓无对应 `-browser.cjs`」的（先 `grep` 核 ID 真实存在再判 A/B）；
次选把 r170 记过的 `tests/blotch-browser.cjs`（旧 `blotch-pattern` 夹具报 `surface isolation failed 0,0,0`）用本轮同一套坐标口径（行翻转 + NDC y）修一遍 —— 那条旧测是**同一片**的另一个入口，修好可给这两条再加一层回归。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` / `1809197832898433024` / `1189795466936320000` 是幻觉 ID，别再排。

## 三·171、第 171 轮（A 类仍空 → A 类单条组 `1310503825510367232`：混合透视接主视图）→ **✔ 已收口**

**本轮实收口（1 条）**：`1310503825510367232`（200 帧 / 32.8407fps / 6.06s）**→ done**。
证据 `artifacts/coverage/1310503825510367232-review-r171.md`；新测 `tests/mixed-persp-main-browser.cjs`；模块只改 `fixRay` 起点（行为零变化）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- 先核 ID：`grep "\"1310503825510367232\"" learn/data.js` 1 命中、`../../REA-agent/gifs/1310503825510367232.mp4` 在。
- 核实（先核再动手）：旧 note 的三条「仍缺」逐条 grep——`?mixedPersp=` 在 `view.js:311`、`fixRay` 在 `view.js:1270`、倒影靠 `scale.y=-1` 同相机镜像（`view.js:278`）→ **接线早就有，不是缺机制**；判 A（页面入口 + 运行断言 + 截图）。
- 片内（2 张联系表全看 + 0060 原尺寸）：绕岛旋转的正常透视角，塔身四方竖棱**逐帧平行**、前景屋顶高约 110px 而远处房子约 60px；全片**没有 UI / 对照标签 / 开关**，只有一种投影在跑 → 判据只能落在「竖线横移 0 + 近大远小仍在」两条画面事实上。
- 读数：见上「表外收口」栏（k=1 横移 5.6e−14px vs k=0 27.66px；四段高度逐段变小；拾取未掉档；像素差分 53256 噪声 0/0；默认关档逐位相同）。
- 新坑：① `tools/serve.py` 长跑后起页 `ERR_CONNECTION_RESET`（本轮首个页面挂了两次）→ 测试要带「失败不记页面报错」的重试；② `index.at(x,z)` 一次回 4 个候选格，且本仓存在**重叠格 id**（183 与 1962 的四边形在塔角互相压着）→ 「网格三角所属格 == pick 命中格」只能当读数（13/24），不能当断言。
- 账：**done 147→148 / partial 101→100**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 172 轮）**：A 仍空 → 一组。首选续 `1696896119794479541` + `1696864977171189980`（r170 已把缺口收到「夹具逐态 uniform 没落位」：每条状态 clone 一份材质 + 每帧回读 `uBlotchRimQ`，半轮内读出来两条直接 done；这是同组第 3 次，若再读不出就当场改判 C）；
次选从 100 条 partial 里筛「`where` 有模块 + 页面、但全仓无对应 `-browser.cjs`」的（先 `grep` 核 ID 真实存在再判 A/B）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` / `1809197832898433024` / `1189795466936320000` 是幻觉 ID，别再排。

## 三·170、第 170 轮（A 类仍空 → B 续取 r169 挂下的同组两条：草斑受控跨崖渗漏）→ **仍 partial（等深带的世界深度仍缺可信读数，缺口已定位到夹具）**

**本轮（2 条同组，均保持 partial）**：`1696896119794479541`（550 帧 / 32.914fps / 16.71s）与 `1696864977171189980`（502 帧 / 31.572fps / 15.90s）。
证据 `artifacts/coverage/1696896119794479541-review-r170.md`、`1696864977171189980-review-r170.md`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；该组不在 TOP 18 内（表外续项），**表内无行可改**。
- **r169 三条 FAIL 的两个真因（本轮查实）**：
  1. **量具错（r169 自己的锅）**：竖直探针是 0.3×0.3 面片 + 取「最亮像素」，而渗漏是**乘性压暗** → 面片上未上色那半截永远更亮，`max` 恒等于未上色亮度 → drop 恒 0。改成窄条 0.06 + 清屏 `alpha=0` 认画到的像素（lit≈110）+ 取**均值**。
  2. **真机制缺陷**：`below = G(本纹素顶面) − y` 在崖面必然错 —— 崖面片元的 XZ 压在台地边界上，纹素≈0.21 世界单位，双线性把**下格**掺进来；实测 15 个崖肩 below = **−0.06 … −1.95（11 个为负）** → `bleedMask` 恒 0。
- **改法**：`src/terrain/blotch-atlas.js` 的 rim 场新增 **B 通道 = 崖肩顶面**（G 的 (2·2+1)² 邻域 max，`shoulder` 可传、0=旧口径）；`blotchRimTint` 与 `BLOTCH_RIM_GLSL` 的 below 改用 B；`sample()` 返回 `[rimDist, top, shoulderTop]`；`blotch-tongue-c09.js` 舌头去掉「向墙内偏 0.18 取 G」的近似、同样用 B。R/G 语义不变（「G=本格顶」逐纹素仍相等）。修后 CPU≡GPU 在 **15/15** 个崖肩对上。
- **已成立**：主场景渗漏隔离 A/B —— 同机位只改 bleed 0→.14 = **3931 px**、`strength 0` = **5662 px**、同状态重渲噪声 **0**；顶面着色 10.0%、尺度 .09→.045 边界 6→0、图集关/开 3990 px、舌头 18543 px、噪声 0。
- **未成立（保持 partial 的唯一理由）**：12 档「drop vs 深度」仍恒 0，且 **`bleed=20` 与 `bleed=0` 逐像素相同（0 px）**。已排除渲染滞后（同状态噪声 0）与状态粘连（`strength` 按全量参数重写）→ 定位到**夹具的逐态 uniform 没落到位**；测试里这部分标 `PENDING`，不进断言。
- 回归：`blotch-atlas.mjs` / `blotch-tongue.mjs` / `view-shading.mjs` 全 PASS。旧测 `blotch-browser.cjs` 仍是 r169 的 `surface isolation failed 0,0,0`（旧 `blotch-pattern` 档，未动该路径）。
- 账：**done 147→147 / partial 101→101**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 171 轮）**：A 仍空 → B 一组。两条路：① 花半轮把这条的夹具换成「每条状态 clone 一份材质 + 每帧回读 `uBlotchRimQ` 断言 uniform 真的变了」，若 `bleed=20` 仍等于 `bleed=0`，就该用「同一材质只渲一张、每状态重建 RenderTarget」再试；读出来这两条直接 done。② 若半轮内读不出，换一组 B：从 101 条 partial 里筛「`where` 有模块、但全仓没有对应 `-browser.cjs`」的，先 `grep` 核 ID 真实存在再判 A/B。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` / `1809197832898433024` / `1189795466936320000` 是幻觉 ID，别再排。

## 三·169、第 169 轮（A 类仍空 → 取 next[94] 「笔触图集 / 受控跨崖渗漏 / 翻崖舌头」整组两条）→ **仍 partial（缺口收窄到「等深带的 GPU 读数」）**

**本轮（2 条同组，均保持 partial）**：`1696896119794479541`（550 帧 / 32.914fps / 16.71s · "Look how neat and controlled the grass blotches bleed over the cliff edges."）与 `1696864977171189980`（502 帧 / 31.572fps / 15.90s · "…much bigger blotches without the blotches bleeding across and messing up important edges."）。
证据 `artifacts/coverage/1696896119794479541-review-r169.md`、`1696864977171189980-review-r169.md`；新测 `tests/blotch-tongue.mjs`（PASS）、`tests/blotch-atlas-rim-browser.cjs`（**FAIL 三条等深断言**）；页面 `blotches.html` 补入口，`view-shading` 补 `setBlotchRim` / `blotchParams`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该组不在 TOP 18 内（`next[94]`），**表内无行可改**。
- 先核 ID：`grep "\"1696896119794479541\"" learn/data.js` 1 命中、`1696864977171189980` 1 命中，两个 mp4 都在。
- 核实（先核再动手）：旧 note 的「未迁移原版 rim 距离场 / atlas 受控跨崖采样及可调 bleed，本片实现/运行验收仍待完成」+「卡点·A 机制未做」**是过期账（第 45 次同型）** —— 见上「收口动作」栏的模块清单，机制齐、`?shade=blotchatlas`/`?tongue=1` 早接主材质；真缺口是 `blotches.html` 页脚还写「原作 atlas、受控跨崖采样…尚未复现」、页面上一次都没切过。
- 片内：A 片 0000–0139 固定机位环绕（顶面大块圆角色块、崖面米白只有层理），0140–0253 抽色只留几何，0300–0469 **近景崖肩**（桃色斑越过崖肩垂成一小段、外缘细深描边、深部崖壁干净），0455 的 3× 裁切里草绿斑沿崖肩成「舌头」；B 片前后**两版对照**（0059–0062、0284–0287 各四帧黑剪影切换），前版超大米黄/桃色块到崖肩整齐收住、崖壁纯米白。
- 读数：`blotch-tongue.mjs`（强度 0..1、`reach==depth·amt` ±0.02、`topReach/depth 0.58`、**147/285 崖肩格有舌头**、内部格 0）；`blotch-atlas.mjs` 回归 PASS；浏览器主场景同机位 A/B **18168 px**、舌头 **19222 px**、噪声 **0**、顶面 6×6 面片着色 **10.0%**、尺度 `.09 → .045` 扫描线边界 **6 → 0**。
- **未成立**：竖直探针 8 档（dy .03/.08/.13/.18/.25/.40/.60/.90）在 bleed 0/0.14/0.30 下亮度差恒 **0**（CPU 孪生同位置 0.115 / 0.265）。已定位两个口径坑：① rim 场 128² 覆盖全岛（纹素≈0.4 世界单位），同一 (x,z) 上 `G=2.5` 而本格顶 `3.0` → `below=-0.45`，`bleedMask` 天然 0；② `segments`（沿世界 Y 的层理带）与 `streak`（陡面压暗）是**与 bleed 无关的常驻项**，不先关掉会把 10% 带纹读成渗漏（第一版读出 0.9 深度的假带就是这么来的）。
- 另：旧测 `tests/blotch-browser.cjs` 报 `surface isolation failed 0,0,0` —— 旧 `blotch-pattern` 档夹具，疑默认 `uBlotchStyle.w=0` 使 `blotchTone` 恒等 1；本轮只新增只读方法、未动该路径，列入下轮核查。
- 账：**done 147→147 / partial 101→101**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 170 轮）**：A 仍空 → 先花半轮把这组的等深带读出来（打印 shader 侧 uniform 与 `rim.sample` 的 G，必要时把 rim 场 res 提到 256 或改成「按格中心栅格化」），能读出来这两条就直接 done；否则换一组 B，首选从 101 条 partial 里筛「`where` 有模块、全仓无对应 `-browser.cjs`」的（先 `grep` 核 ID 存在再判 A/B）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` / `1809197832898433024` / `1189795466936320000` 是幻觉 ID，别再排。

## 三·168、第 168 轮（A 类仍空 → B 一组 `1200520827898343425`：墙色槽后端补 PNG 热更新 + 常用配色存档）→ **✔ 已收口**

**本轮实收口（1 条）**：`1200520827898343425`（200 帧 / 10fps / 20.0s · "DnD hopefulls needn't fear no more, for I've now made the backend of letting you tune your town to your favorite palette."）**→ done**。
证据 `artifacts/coverage/1200520827898343425-review-r168.md`；新模块 `src/core/palette-store.js`；新测 `tests/palette-store.mjs`、`tests/wall-palette-backend-browser.cjs`；`wall-palette.html` 补 PNG 热更新 / 导出 PNG / localStorage 存档（`#grid/#preset/#blend/#slots/#restore/#status` 与 `wallPalette.api/apply/blend` 一字未改，旧测照跑）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组），**表内无行可改**。
- 先核 ID 真实存在（r160/r165 两次幻觉 ID 的教训）：`grep "\"1200520827898343425\"" learn/data.js` **1 命中**、`../../REA-agent/gifs/1200520827898343425.mp4` 在。
- 核实（先核再动手）：旧 note「PNG/完整原接口与持久化仍待补」拆开看 —— **PNG 半句是过期账**（`core/palette-image.js` + `world/palette-png.js` + `?palettePng=` 全在，`palettes/Palette.png` 16×2/121B），**但本片页面从没接过且页脚写着「尚未实现」**；**持久化半句是真的**（全仓 0 处 `localStorage`，存档串只写 5 bit 槽下标）→ 判「页面入口 + 一处真缺口」，不是缺整套机制。
- 片内：四步**单帧硬切**（f33 红 s0.61→0.07、f52 绿 s0.63→0.06、f78 浅蓝 s0.70→0.36、f112 暖黄 s0.41→0.33），一步只动「用该槽的体素」，屋顶橙与未改槽逐像素不变，无渐变、无 UI。
- 读数：32748 顶点、槽分布 `[14,6,23,15,0,0,0,31,0…]`；「设纯黑 → 整组归零」判据下槽 7/2/3 = **828/660/360** 顶点整组换色（`hardOther 0`），像素差 17430/10432/7679 px，回位 **0 float / 0 px**、噪声 **0**；导出 16×2/167B 下行 == 15 槽逐字；存档 207B 刷新恢复「World 346 · 已恢复存档配色」、坏存档「存档被拒：wall palette slots」；外部改图 hot v1→v2 改槽 `[0,2,…,14]`、关档回预设。
- 新坑：① **换 palette 对象即整岛重建，自带 4692 px 像素地板**（同色新对象也 4692px，连画两帧是 0）→ A/B 必须先吃掉；② 顶点色是乘性，判「只动该槽」只能用「设纯黑 → 归零计数」（下标法被重建换序打翻、比值法被烘焙 tint 打翻）；③ `bounce 0.42` 让单槽改色对邻近几何最大影响 0.326/0.253/0.198，不能断言「其余全等」。
- 账：**done 146→147 / partial 102→101**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 169 轮）**：A 仍空 → B 一组。首选 `1696896119794479541`（550 帧·"the grass blotches bleed over the cliff edges" —— 旧 note 的「rim 距离场/atlas 跨崖采样与可调 bleed」要**先 grep 判 A/B**：`src/terrain/blotch*` / `terrainmesh` 的圆瓣草边可能只差页面与量具）；次选：从 101 条 partial 里筛「`where` 有模块、但全仓没有对应 `-browser.cjs`」的（先 `grep` 核 ID 真实存在再判 A/B）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` / `1809197832898433024` / `1189795466936320000` 是幻觉 ID，别再排。

## 三·167、第 167 轮（A 类仍空 → A 类单条组 `1670720537662836736`：三类边分级着色）→ **✔ 已收口**

**本轮实收口（1 条）**：`1670720537662836736`（102 帧 / 9.2896fps / 10.98s）**→ done**。
证据 `artifacts/coverage/1670720537662836736-review-r167.md`；新测 `tests/hierarchy-edge-classes-browser.cjs`；`hierarchy.html` 加 `#clsOn` / `#clsSlice` / `#clsOut` / `#focusMat` / `window.hierarchyClasses`（主网格渲染零改动）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- 核实（先核再动手）：`src/terrain/shape.js` 文件头第 5–7 行署本片 ID 与原文，`rank()` 五档（pinned > cliff-top > cliff-foot > material > free）、`curveStep` 只沿同级边取两邻居、`matStep` 只沿材质边且只被材质或更硬点拉，`tests/edge-hierarchy-modes.mjs` 一直绿；旧 note 的「原模块/材质三角网语义仍缺」+「卡点·A 机制未做」= **过期账（第 43 次同型）**，真缺口是页面从没画过三类边 → **判 A**（页面入口 + 运行验收），不是缺机制。
- 片内：0000–0014 彩色低多边形岛；0015–0031 转灰白，红折线沿平坦台地的格边界走、剪影黑、左侧池岸一小段蓝弧；0032–0045 整岛填纯黑、红线位置不变；0046–0101 回彩色近景基本静止。
- 读数：切面 1 **黑 648 / 红 514 / 蓝 5**（共 1167 条格边、蓝色输入 11 对）；逐切面 1:648/514/5 … 9:642/24/0、10:633/22/0（蓝只在最低切面）；独立重算逐类相等；三档 rank **15190 采样 0 差异**、`pinned` 位移 **0**、不给 `materials` 时 material 类 **0**；整岛开/关 **27960px**（黑 2878 / 红 8476 / 蓝 61）、噪声 **0/0**、近景蓝色 **316px**；0 console error。回归 `hierarchy-three-modes-browser` / `hierarchy-browser` / `hierarchy.mjs` / `edge-hierarchy-modes.mjs` 全 PASS。
- 新坑：① 同页 checkbox 与 output 不能共用 `id="classes"`（`$('#classes')` 命中 input，读数卡在「待加载」）→ 拆 `#clsOn` / `#clsOut`；② 探针把 `pair` 展开成 `[...pair]` 会把一对顶点变成两个数，`shapeTerrain` 抛 `hardEdges must reference adjacent vertices`；③ 跨档比 rank 必须连 `hardEdges` 一起对齐，否则显式硬边那 2 个顶点会报成「分类随平滑档变」（20 个假差异）。
- 账：**done 145→146 / partial 103→102**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 168 轮）**：A 仍空 → B 一组。首选 `1200520827898343425`（200 帧·墙色调色板，note 只剩 PNG/完整接口与持久化，先 grep 判 A/B）；
次选 `1696896119794479541`（550 帧·草斑跨崖 rim 距离场/atlas 采样）、`1482011744843223042` 已 r144 done 别再排。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` / `1809197832898433024` / `1189795466936320000` 是幻觉 ID，别再排。

## 三·166、第 166 轮（A 类仍空 → B 一组 `1670725072540106755`：三档平滑补页面入口）→ **✔ 已收口**

**本轮实收口（1 条）**：`1670725072540106755`（164 帧 / 10.698fps / 15.39s）**→ done**。
证据 `artifacts/coverage/1670725072540106755-review-r166.md`；新测 `tests/hierarchy-three-modes-browser.cjs`；`hierarchy.html` 加 `#mode` / `#modes` / `window.hierarchyModes`（渲染零改动）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- 核实（先核再动手）：`src/terrain/shape.js` 文件头第 5–10 行署本片 ID 与原文，`shapeTerrain(world,{mode})` 三值齐（none 直接跳过平滑 / dumb 无视 rank 全拉 / hierarchical 按 rank 只被同级或更硬邻点拉），`smoothingMetrics` 出 kink·areaDrift·regularity，`tests/edge-hierarchy-modes.mjs` 一直绿；真缺口是 `hierarchy.html` 只有硬边控件、页脚还写着「完整无/普通/分层三模式仍待补」→ **判 A**（页面入口 + 运行验收），不是缺机制。
- 片内：左上角标签做模板匹配**逐帧**判档 → `no` 0–64 / `dumb` 65–119 / `hierarchical` 120–163，切点 64→65、119→120；底岸线最大单步跳变 **14 / 47 / 19 px**；同机位同裁切三段对比图 `hierarchy-modes-montage-r166.png`。
- 读数：崖顶转角 **71.80° → (dumb 71.63°) → 61.03°**、面积漂移 **0 / 12.84% / 12.24%**、位移采样 **0 / 4680 / 4682**（共 16709）、最大位移 **0 / 0.21 / 0.12**、钉住违例三档全 **0**；像素 A/B **82869 / 80832 / 80333 px**、噪声 **0**、0 console error。回归 `hierarchy-browser.cjs` / `edge-hierarchy-modes.mjs` PASS。
- 新坑：① 同档两帧差分的「噪声」= 主循环真 dt + 切档后 `birdTimer`/`decor.refresh` 补件 → `render=()=>o(0)` + `onFrame=null` 后归 0；② `shape.at()` 是 Float32、原坐标 Float64，1e-9 阈值会把 none 档误判成「全在动」（改 1e-5，并用 `maxMove===0` 复核）。
- 账：**done 144→145 / partial 104→103**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 167 轮）**：A 仍空 → B 一组。首选同页同机制的 `1670720537662836736`（102 帧·黑=硬边 / 红=格边界 / 蓝=材质边界）；
`shapeTerrain` 的 `materials` 类已在（node 测试覆盖），缺的是把「红=格边界、蓝=材质边界」从 World 真取出来画在页面上，先 grep 判 A/B。
次选 `1200520827898343425`（200 帧·墙色调色板，note 只剩 PNG/完整接口与持久化）、`1696896119794479541`（550 帧·草斑跨崖 rim 距离场/atlas 采样）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` / `1809197832898433024` / `1189795466936320000` 是幻觉 ID，别再排。

## 三·165、第 165 轮（A 类仍空 → A 类单条组 `1258421104756097029`：水花默认档改冠状水帘）→ **✔ 已收口**

**本轮实收口（1 条）**：`1258421104756097029`（436 帧 / 33.18fps / 13.1s）**→ done**。
证据 `artifacts/coverage/1258421104756097029-review-r165.md`；新测 `tests/splash-crown-browser.cjs`；`splash-c07.js` 补 `stats()` 探针。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- **先纠假账**：r164 建议的 `1809197832898433024` / `1189795466936320000` **在 `data.js` 与 gifs 里都不存在**（gif 0、data.js 0 命中）= 幻觉 ID（r160 的 `1804240021131083778` 同型，第 2 次）。
- 核实（先核再动手）：旧 note 的「缺冠状竖条 / 缺多环长寿命」+「卡点·A 机制未做」= **过期账（第 41 次同型）**——
  `src/life/splash-c07.js`（署本片 ID，r56 C07）已有 10 条冠状竖条 + 3 圈（delays 0/0.22/0.5，life 3.8s）+ 10–12 颗竖直飞沫，
  `tests/c07-look.mjs` 一直绿；真缺口是**只挂 `?c07=splash`、默认场景仍是一圈 1.1s + 26 颗**，且没跑过页面 → **判 A**（不是 B）。
- 本轮（机制零改动）：`effects.js` 默认 `splashStyle='crown'` + `?splash=plain` 对照 + `setSplashStyle()/splashStats()`；
  `view-c07.js` 的 `?c07=splash` 改为切档（不再自己 spawn/update，避免双份）。
- 读数：10 条 / 0.34s h=0.3243 / 1.05s 塌完；3.2s 仍 3 圈 r=0.638/0.726/0.809、alpha≈0.21/0.18/0.22，3.9s 首圈到寿；飞沫 11（10–12）；
  水帘窗 723→362→0→0；对照档 3.2s 差分 0；噪声 0、0 error。回归 `c07-look.mjs` PASS、本测连跑两次 PASS。
- 新姿势（累积第 40 条）：**「数白像素」在有岸沫/浪花的水面上不成立** —— 水花与岸沫共用 `uTime`，直接数白像素会把岸沫算进来
  （第一版 887→5201 全在涨）；而整帧开/关差分又会被倒影与淡环的低幅变化放大到 4 万 px，包围盒高度根本读不出水帘。
  正解 = **水线以上 8–70px 的窄窗 + thr225**（723→362→0），环则交给「探针半径/alpha + 3.2s 截图目视」。
- 账：**done 143→144 / partial 105→104**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 三·164、第 164 轮（A 类仍空 → B 续收 r160 挂下的 `886199305522085890` 北境默认点径）→ **✔ 已收口**

**本轮实收口（1 条）**：`886199305522085890`（624 帧 / 32.6531fps / 19.11s）**→ done**。
证据 `artifacts/coverage/886199305522085890-review-r164.md`；新模块 `src/world/point-floor.js`；新测 `tests/passage-dots-world-browser.cjs`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- 核实（先核再动手）：r160 记的「翻默认后可读性掉档（40.3→21.1）」**不是机制不行，是量具错** ——
  `#passagePx()` 按 `px = size·(H/2)·fovK/depth`（`fovK=1/tan(fov/2)`≈2.14）反算 size，
  而 three 的 `sizeAttenuation` 实为 `gl_PointSize = size·pixelRatio·(H_css/2)/depth`（**无 fov 因子**）→ 点被缩到 1/2.14。
  另一个真限制：`PointsMaterial` 只有一个全局 size，抬 size 会把近端点钉死，做不到「近大 + 远保底」。
- 本轮补：① `installPointFloor()` 在顶点着色器末尾逐点 `gl_PointSize = max(gl_PointSize, uPointFloor)`，下限按**物理像素**（`minPx×devicePixelRatio`），并串上 `customProgramCacheKey`；
  ② `battle.js` 默认 `sizeAttenuation:true + size 0.13`（= 点距 0.28 的 1/2.15）+ 下限 7 CSS px，新增 `setPassageDots()` / `passageDotPx()`（逐点 near/far/托底比例/深度范围），`passageStats` 每帧带；
  ③ `battle-c02` 的 `passageWorld` 反转为对照开关 `passageScreen`（`?c02=passageScreen` = 旧固定 7px），`#passagePx()` 改读模块口径、不再自己反算；
  ④ `passage-overlay` 同装真下限、`dotPx/measure` 去掉 fovK、`dotWorld` 0.09→0.13；⑤ 能力面板标签改「窄道点线（旧·固定 7px 对照）」。
- 读数（真实像素，冻时间轴后 开/关 差分取连通块）：全岛 173 点/76 块、直径中位 **5.97px** = 旧 7px 档 **5.97px**（逐位相同）、
  可读性 **40.0 / 0.682** 与旧档一致；点距/点径 **2.21**；近景直径中位 **8.67px（1.45×）**、逐点 10.93 vs 7.0；
  **DPR2 下限 14 物理 px**、远端点径 **1.89×**。回归 c02-bn-fx-b / traffic-dots / passage-overlay / traffic-fade / traffic-browser 全 PASS。
- 教训（新）：**「按像素反算参数」前先核对渲染器公式的因子** —— three 的点尺寸里没有 `1/tan(fov/2)`；
  多乘这一项就足以让上一轮的「机制不行」结论整个作废（本轮 r160 的 21.1 就是这么来的）。
- 账：**done 142→143 / partial 106→105**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

## 三·163、第 163 轮（A 类仍空 → B 取「任意凹轮廓拼进地形」单条组 1584623053061099520）→ **✔ 已收口**

**本轮实收口（1 条）**：`1584623053061099520`（453 帧 / 30fps / 21.57s）**→ done**。
证据 `artifacts/coverage/1584623053061099520-review-r163.md`；新测 `tests/splice-polygon-c09-browser.cjs`；页面补 `?on=0` / `__c09ctr` / 24 字段探针（无渲染改动）。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- 核实（先核再动手）：note 的两句「任意轮廓插入 / 地形周边重新网格化仍缺」**是过期账**（第 39 次同型）—— 机制 r56 就在，且 `terrainmesh` 三处挂钩、node 测试、页面都齐，从没跑过页面而已。
- 片内（5 张联系表全看）：线框段 = 深青底 + **深色**三角网 + 白色 6 点带凹口占地 + 黄色半边扇绕顶点；实体段 = 黄橙屋顶 + 近白墙的房子坐在台地上，凹口留在屋顶；末段拉远成整岛（其余房子是预建 tile）。
- 新姿势（累积第 39 条）：**同一场景开/关两档的整帧亮度会整体差一档**（本例开档连天光都亮 ~20 级），
  所以「开/关整帧差分」在这种场景里**不能当判据**（第一版 64.6% 全屏差异，一度以为相机飘）；改用「相机 target 那块中心裁切里的材质色计数」才稳。
  另：噪声源要逐层试（本例 `vegetation` → 13px，云/烟/影/船/旗各关仍 4000+）。
- 账：**done 141→142 / partial 107→106**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 165 轮）**：A 仍空 → B 一组。`886199305522085890` 已于第 164 轮 done；
建议从 `next` 里挑一条**先 grep 再判 A/B** 的（`1809197832898433024` / `1189795466936320000`），判不动就标 C。
`1482011744843223042` 已于第 144 轮 done，不要再排。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` 是幻觉 ID，别再排。

## 三·162、第 162 轮（A 类仍空 → B 取「烧屋火光」单条组 837027901853810688）→ **✔ 已收口**

**本轮实收口（1 条）**：`837027901853810688`（514 帧 / 32.885fps / 15.63s）**→ done**。
证据 `artifacts/coverage/837027901853810688-review-r162.md`；新测 `tests/fire-burst-tiers-browser.cjs`；模块新增 `smoke.tierStats()`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- 核实（先核再动手）：note 的「爆燃三层高度在曲线上测不到」**是真缺口**——机制三组早在 `fire-coupling.js#burstPlan`，
  缺的是把分层读到时间轴上的量具（两条曲线都只数整屏像素）。
- 片内实测（本轮新量）：0083 火球 bbox 71×69px、0084 69×67、0086 68×63，红火像素 6584→4586（0090）——火球只变亮再缩；
  **4× 裁切 + 亮度峰检测**得 0083 四个亮心 `(332,44)/(317,41)/(311,56)/(333,60)` = 高度上两组亮心 + 下沿第三团，即「三组高度」。
- 本轮补：`smoke.tierStats()`（只读，不改渲染）+ 12 点曲线测试（A 三组齐备 / B 世界高度分离 / C 上升速度不同 / D 上沿抬升 / E 单层对照 / F 全程不断层）。
- 账：**done 140→141 / partial 108→107**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 163 轮）**：A 仍空 → B 一组。首选 `1584623053061099520`（453 帧·房屋切入地形：任意轮廓插入 + 周边重网格，note 标「卡点·A 机制未做」，先 grep `multicell` 判 A/B）；
次选 `886199305522085890`（北境默认档：把 `#passagePx()` 下限改到等效物理像素后再翻默认）、`1482011744843223042`（384 帧·normal 反差细线，找不到「同一口径量两边」的量具就定案 C）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` 是幻觉 ID，别再排。

## 三·161、第 161 轮（A 类仍空 → B 取「网格编辑器选中态」单条组 1120036868966502401）→ **✔ 已收口**

**本轮实收口（1 条）**：`1120036868966502401`（703 帧 / 14.6275fps / 48.06s）**→ done**。
证据 `artifacts/coverage/1120036868966502401-review-r161.md`；新模块 `src/core/cell-selection.js`；新测 `tests/cell-selection.mjs` + `tests/grid-window-editor-browser.cjs`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。该条不在 TOP 18 内（单条自成一组），表内无行可改。
- 核实（先核再动手）：主场景有真撤销栈，但**全仓没有选中态**（`app.js` 里 `sel|selection|多选` 零命中；`grid-debug.html` 的选中是另一页、靠 NDC 反投影）→ note 挂了 15 轮的「仍缺与真编辑器撤销/多选联动」**不是过期账**。
- 顺带查出入口是假的：HUD 工具按钮只有 title 没有 onclick；左下角被「重构版·最新进度」条（z-index 100）与 `#coverage-progress`（z-index 7）压住，原有撤销/重做也点不到。
- 本轮补：① `CellSelection`（有序去重 id / `prune(Set|数组|谓词)` / `toSelection` / snapshot-restore，非法输入抛错）；② `app.js` 选择工具（`S`）+ 点选 + `Shift/⌘` 加减多选 + `Esc` 取消 + `pointermove` 不出建造幽灵块；③ 撤销栈**平行账本** `undoSel/redoSel`（`world.snapshot()` 格式不动，`game-ui.undoDepth`/replay 口径不变），undo/redo 逐条回位选中态；④ `endStroke / loadScene / 清空 / undo / redo` 后先 prune 再算窗口（`selectionStats.prunes/prunedCells/undoRestores`）；⑤ `?gridwin=1` 开等距格+窗口补丁（须在面板挂载后，否则被 `setDebug` 重放改回 false）；⑥ `index.html` 加「▣ 选择」格、信息条 `pointer-events:none`；`hud.css` 把 `#tools` 挪到底部居中。
- 读数（真实指针/键盘）：点选 `[1109]` → 窗口 `kept 10 / total 281`、含该格；Shift 点第二格（间距 2.999 格）→ 窗口变大且两格都在内；Esc → 窗口 null、格线 10→281；建造 top 1→2 → Esc → `Z` 撤销（top 回 1、选中 [1109] 回位、窗口回位）→ `Y` 重做（选中回到撤销那刻的空态）；`C` 清空 → prune 1 格。纯逻辑 31 条全过；回归 `topoline-pad-drag-browser` ALL PASS。
- 截图 `artifacts/coverage/grid-window-editor.png` / `-closeup.png` 均 ViewImage 看过（工具条无遮挡、补丁只覆盖一片 + 外缘回字环）。
- 账：**done 139→140 / partial 109→108**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 162 轮）**：A 仍空 → B 一组。首选 `837027901853810688`（514 帧·火光，note 只剩「爆燃三层高度在曲线上测不到」）；次选 `1584623053061099520`（453 帧·房屋切入地形，任意轮廓插入 + 周边重网格）、`886199305522085890`（r160 挂下的北境默认档，先把 `#passagePx()` 下限改到等效物理像素再翻默认）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。`1804240021131083778` 是幻觉 ID，别再排。

## 三·160、第 160 轮（A 类仍空 → 取「窄道点线」单条组 886199305522085890）→ **仍 partial（缺口收窄到北境默认档）**

**本轮不动 done 数**：`886199305522085890`（624 帧 / 32.6531fps / 19.11s）**status 保持 partial**。
证据 `artifacts/coverage/886199305522085890-review-r160.md`；新模块 `src/world/passage-overlay.js`；新页 `passages.html`（+ `src/ui/passages-review.js`）；新测 `tests/passage-overlay-browser.cjs`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。
- **先纠正一条假账**：`next` 连排 4 轮的首选 `1804240021131083778` **在 `learn/data.js` 与 `../../REA-agent/gifs/` 里都不存在**（`grep` 只在 `coverage-progress.json` / 本文件 / 记忆里命中）—— 与 r102 同型（`next` 指到的 ID 是幻觉）。本轮改用真实存在的 partial 条。
- 核实（先核再动手）：note 的两问「通用调试层（只挂 badnorth）」「近景点距略疏」**都是真的**（不是过期账）：`passageMarkers/heightRaster/sightFade` 齐，但只有 `battle.js#refreshPassages()` 一个调用点，全仓无第二个页面入口。
- 本轮补：① 把那段逻辑抽成 `PassageOverlay`（`refresh` 建点阵 + 栅格、`update` 逐点淡出、`measure` 出同深度「点距/点径」比值、世界尺寸 / 屏幕两档点径）；② 新页 `passages.html` 用**非北境**的两套 World（混合格 / 四方格）作通用入口，`?dots=0` / `?size=screen` / `?spacing=` 可切；③ 新测 `tests/passage-overlay-browser.cjs`。
- 新测读数：混合格 71 格 / 可走 56 / **窄道 17 格 29 段 84 点**、段段至少一端是窄格、每点都在格顶（≤1e-3）；世界尺寸点近景 **13.5px** / 远景 **7.0px**、同批段比值 **2.09 vs 2.49**；屏幕 7px 档近景比值 **3.33** vs 远景 **2.26**（反证「点不随距离长大」）；遮挡低机位 **33 颗** vs 高机位 **0 颗**；开/关 **97768px**（新增白点 67932）；四方格 49 点同样成立。
- 剩余（未做）：北境战斗默认仍是**固定 7px 屏幕点**。本轮试翻默认（世界尺寸 0.09 + 7px 下限）→ `traffic-dots-browser` 的**可读性直接掉档**（中位对比度 **40.3→21.1** < 阈值 35、可判读占比 0.676→0.514），故回退、不虚报；下一步要么另标点径，要么在 `#passagePx()` 里把下限抬到与旧口径等效的**物理像素**上。
- 账：**done 139→139 / partial 109→109**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 161 轮）**：A 仍空 → B 一组。首选 `1120036868966502401`（703 帧·marching squares 窗口接选中态，note 只剩「与真编辑器撤销/多选联动」，先 grep 编辑器撤销栈再判 A/B）；
次选 `837027901853810688`（514 帧·火光，note 只剩「爆燃三层高度在曲线上测不到」）、`1584623053061099520`（453 帧·房屋切入地形，任意轮廓插入 + 周边重网格）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238、`794993371261665280`。

## 三·159、第 159 轮（A 类仍空 → B 续收 r158 挂下的同一条：「抽象田野贴图」三条形制差）→ **✔ 已收口**

**本轮实收口（1 条）**：`1714613599035863191`（620 帧 / 29.3144fps / 21.12s）**→ done**。
证据 `artifacts/coverage/1714613599035863191-review-r159.md`；新测 `tests/field-pattern-bands.mjs` + `tests/field-pattern-bands-browser.cjs`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（r158 明确建议先收本条 ③ 再换组）。
- 核实（先核再动手）：r158 挂的三条**都是真缺口**（不是过期账）——模块/`uFields`/`aField` 都在，缺的是**页面入口 + 形制**。
- 本轮补：① `field-pattern.js` 新增 `uFields >= 3` 的 `fieldToneBands`（软方波宽软带：占空比 0.5、软肩、幅度 0.28、每块田 ±5% 色调差），
  **`uFields==1/2` 逐字节未动**；② `fields.html?stage=shape` 改走 `scene.overrideMaterial`（+藏海面/倒影/鸟 +藏半径>100 的天空罩与接影平面，
  否则整帧会被刷成一块黑），剪影里树/灌丛/瀑布一起黑；③ `?veg=0` 关植被/瀑布/云/船/鸟 + 关进度徽标 → 顶面回到裸浅色；
  ④ `window.fieldReview.cells()` 逐三角给出 (格心, u 轴, 内切半径, 三顶点)，取样**不出格**。
- 新测读数：node —— 占空比 **0.499 vs 0.441**、高频 sd **0.1235 vs 0.0894**、边沿过渡 **0.064 vs 0**、周期 0.2000、albedo 0.866–1.157；
  浏览器 —— 岛掩码 **290597 px（33.1%）**、掩码内亮度 **0.0**、光照段岛内绿像素 **20015 个在剪影段全 <24（0 残留）**、
  绿像素占比 **13.8%→6.9%**、植被开关差分 **80361 px**；近景 6 格 × 2 档：占空比 **0.480 vs 0.424**、配对比度 **5/6 格** 带上（均值 8.48 vs 7.81）。
- 新姿势（累积第 38 条）：**`scene.overrideMaterial` 不是「整场景」那么简单** —— 天空罩与接影平面（半径 >100）一起被刷黑 → 整帧一块黑，
  「剪影 vs 光照」差分连海面都圈进来（第一版 `darkShare 0.992`）；正解 = override 前先藏「背景类大网格 + 海面」，让 `scene.background` 露出来，
  剪影才是「黑岛 + 平底色」（=片 0140 的形制）。
- 坑：① 相机 `pitch` 逼近 π/2 时 `lookAt` 退化 → 相机矩阵 NaN（报在 `smoke-order.js` 的 "Invalid camera matrix"），近景俯视要留到 1.35；
  ② 近景取样的安全长度是**三角内切半径**而不是「格子的一半」（内切半径只有 0.09–0.13，正好一个周期），所以读数用「重心掩码内的 240² 补丁」而不是一条线；
  ③ 旧 `field-pattern-browser.cjs` 的岛掩码口径必须跟着改（原来是「剪影 vs 光照差分」，剪影藏海面后会把背景圈进来）。
- 账：**done 138→139 / partial 110→109**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 160 轮）**：A 仍空 → B 一组。按分数取 `1804240021131083778`（先核 `where` 是否过期，r155/r158 两次提到都没动）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·158、第 158 轮（A 类仍空 → B 取「抽象田野贴图」单条组）→ **仍 partial（缺口已收窄到形制差）** → **第 159 轮已全部收口（见上）**

**本轮不动 done 数**：`1714613599035863191`（620 帧 / 29.3144fps / 21.12s）**status 保持 partial**。
证据 `artifacts/coverage/1714613599035863191-review-r158.md`；新测 `tests/field-pattern-browser.cjs`。

- **A 类仍空**：TOP 18「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。
- 核实（先核再动手）：note 的「原作手绘纹样 + 投射 atlas」= **第 37 次同型过期账** —— 原文末句 `In the end I probably want a mix…` 是作者的**后续打算**，
  7 张联系表（0–619 全帧）+ 2× 最近邻裁切里只有等间距程序化条纹，无手绘笔触；机制 `field-pattern.js`（署本片 ID）+ `aField`/`fieldFrame`
  + `terrainmesh.js:187` 逐格 `hash01(c.id*19+5)*π` + `view.js` 的 `uFields` 从 r56 就在，缺页面入口与运行验收。
- 片内结构：四处换岛（0135/0258/0474/0570）同构 —— **空屏 → 纯黑剪影 → 碎块 → 无光灰白 → 光照 → 田纹**；顶面裸浅黄无树无灌丛；条纹周期/岛宽 ≈ 3%。
- 本轮补：`fields.html` 的 `?stage=fields|lit|unlit|shape`（四段顺序第一次能逐段摆出来）+ 关 HUD/灌丛 + 修 `#plots` id 冲突；`window.fieldReview.report()`
  逐三角反解每格田纹坐标系（131 格方向 / 18 档全占 / 跨度 356° / 同机位周期 7.98px）。
- 新测读数：岛掩码内亮度 剪影 **18.03（88.2% 纯黑）** → 无光 **165.86** → 光照 **141.79** → 田纹 141.24；`unlit↔lit` **196548px**、`lit↔fields` **44045px**、噪声 **0**。
- **仍缺（本轮实测，写进 next）**：① 实景带树/灌丛/河、顶面多为草绿 → 开田纹信号幅度只升 **1.14×**、主频占比 **2%**（量具跨格，按观感记）；
  ② 片中宽软边带（占空比≈1:1）vs 本仓 0.18 幅度细线（改默认值会破 `uFields==1` 逐字节兼容，需新开一档）；
  ③ 剪影段只换地形材质，树/瀑布仍原色（`islands-c09.html?stage=silhouette` 的 `scene.overrideMaterial` 那层没搬过来）。
- 账：**done 138→138 / partial 110→110**。

**下一轮建议（第 159 轮）**：A 仍空 → B 一组。先把本条 ③ 收掉（纯页面、最便宜：`?stage=shape` 改走 `scene.overrideMaterial`，树/灌丛/瀑布一起黑），
再按分数取 `1804240021131083778`（先核 where 是否过期）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·157、第 157 轮（A 类仍空 → B 取「squad-footprint 单条组」）→ **✔ 已收口**

**本轮实收口（1 条）**：`883447205176238083`（654 帧 / 32.3923fps / 20.19s）**→ done**。
证据 `artifacts/coverage/883447205176238083-review-r157.md`；新测 `tests/squad-footprint-cells.mjs` + `tests/squad-footprint-battle-browser.cjs`。

- **A 类仍空**：TOP 18 的「路径」列全 ✔，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。
- 核实（先核再动手）：本组四问**全是真缺口**（不是过期账）—— 模块只有凸包、主战场零引用、菱形与轨迹线都没有。
  r102 的教训（`next` 说未覆盖、其实模块不存在）在这里反过来用：`next` 说未接，实测确实未接。
- 片内结构（sheet-00 / sheet-03 本轮复看 + 首核 7 张全看）：紫雪台地、两支蓝队、青绿旗；脚下近白青色线网 = 格边界轮廓 + 中心辐条 + 角上小方块；
  0260–0290「+12」飘字；0430 前后一道细白线横穿（箭轨迹）；旗顶白菱形全片都在；无 UI/无结算。
- 同一口径量两边：片里能判「线沿格走（凹口保留）」「线贴台面」「菱形正对相机」「箭有细白尾巴」四句，
  本仓把四句变成可数量（面积 vs 格面积和 vs 凸包、顶点高度 vs `world.top`、四元数点积、轨迹端点位移 + 落定隐藏）。
- 新姿势（累积第 37 条）：**「抖性格网」上的「格边界」不能拿整数格去套** —— 本仓格是四边形但顶点抖动（面积 0.14–0.26），
  整数 `±0.5` 盒子的共享边根本不重合，必须用格自己的 `edges` + `edgeNeighbors`（邻格占用则抵消）才拼得出并集边界。
- 坑：① `cell.size` **不是**多边形面积（0.188 vs shoelace 0.141），面积口径要用 shoelace；
  ② 选中态切换的 0.1s 节流会把 `_fpSel` 留成旧队 → 取消选中时必须一起清 `_fpSel`，否则再选回来线网不刷新；
  ③ 主场景在 swiftshader 下首帧偶发 60s+，`goto` 要带重试；④ `#squadY`/暂停时 `dt=0`，箭不会前进，量"飞行中"必须短暂放开暂停。
- 账：**done 137→138 / partial 111→110**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 158 轮）**：A 类仍空 → B 一组。首选 `1714613599035863191`（620 帧·field-pattern，先 grep `src/terrain/field-pattern.js` 是否零页面引用）、
次选 `1804240021131083778`（先核 where 是否过期）、`1677242779162877952` 已在 r120 收口（勿重排）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。



## 三·156、第 156 轮（A 类仍空 → B 取「patch 续作」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1781405550061687016`（219 帧 / 14.4554fps / 15.15s）**→ done**。
证据 `artifacts/coverage/1781405550061687016-review-r156.md`；新页 `patch-blend.html`；新测 `tests/patch-blend-browser.cjs`；模块补白浪线 + 圆点。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本条是「A 性质、组分数归 B」：模块 + node 测试 + `?shade=` 入口都在，缺页面入口与运行验收）。
- 核实（先核再动手）：note 的「接口尚未迁移 / 机制未做」两问都假 —— 第 36 次同型过期账；`view-shading.js:25` 早就 `import { buildPatchField }`，`:286` 就是烘图。
- 片内结构（3 张联系表全看 + 原尺寸 0120/0135 + 3× 裁切）：球体自转 → **0120 起推近 + 右侧 PS 窗口移入**（`Planet.psd @ 175%`，
  窗内 UV 块自上而下 = 绿 → 浅绿草缘 → 暗紫岸缘 → 橙沙滩 → **白横线** → 蓝水 → **白横线** → 泡沫点 → 绿圆点）→ 0154 窗口移出 → 末帧静止。全片无 UI/帧率/建造。
- 同一口径量两边：片里只能判「花纹跨格不断」「白点沿弧长等距」「白线与岸平行」「过渡无硬边」；本仓把四句变成可数的量
  （跨格边 vs 同格内部差分、白点间距 0.4、UV 条上整行白的行段数、hard/alpha/height 的 jump 与 softMeanPx）。
- 新姿势（累积第 36 条）：**「图集/贴图类」缺口要把 UV 空间单独摊开画一条** —— 世界空间里 9 纹素宽的岸带在截图上永远读不出「几点几线」，
  按 (u,v) 铺成 520×140 的展开条后，白点的颗数与白线的道数当场可数（这也是原片那扇窗在做的事）。
- 坑：① `dotSpacing: 1e9` 不是「关掉白点」—— `dot = |u/1e9 − round(·)|` 恒 ≈ 0，等于**全带白**（第一版浪线扫描把点带读成第三条线）→ 关档要传 0 并在模块里判 `dotSpacing > 0`；
  ② 世界空间窗口要 clamp 源矩形，否则越界部分整块黑；③ 白点用 `dot < .2` 只判 u 会在 v 方向铺满整带 → 条纹像"栅栏"，必须用 u/v 两个方向的圆判据。
- 如实口径（不计缺口）：场景只画陆侧半幅岸带（`sd ≥ 0`），水侧归水面片；岸带 9 纹素宽 → 实景断续小斑；本仓 World XZ 投影 vs 原片球面 UV；无手绘草缘/暗紫岸缘。
- 账：**done 136→137 / partial 112→111**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 157 轮）**：A 类仍空 → B 一组。首选 `883447205176238083`（654 帧·squad-footprint，页面已在，先 grep 判是否只缺运行验收）、
次选 `1714613599035863191`（620 帧·field-pattern，`src/terrain/field-pattern.js` 需先核是否已接页面）、`1804240021131083778`（先核 where 是否过期）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·155、第 155 轮（TOP 18 全 ✔ → B 取「矩形树续项」组，2 条一并收口）→ **✔ 已收口**

**本轮实收口（2 条）**：`1765115069837221962`（247 帧 / 9.5403fps / 25.89s）**→ done**、`1765041830461055127`（558 帧 / 19.4019fps / 28.76s）**→ done**。
路径：A 性质（机制全在、只缺页面运行验收），分数归 B 组。
证据 `artifacts/coverage/1765115069837221962-review-r155.md`、`artifacts/coverage/1765041830461055127-review-r155.md`；
新测 `tests/atlas-tree-arm-browser.cjs`、`tests/atlas-remove-frag-browser.cjs`；页面只补 `?arm=0` 关档 + `window.atlasTree` 三个只读探针（机制零改动）。

## 三·154、第 154 轮（A 类仍空，B 取「球面岸缘贴图」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1783792917183606829`（242 帧 / 33.3333fps / 7.26s）**→ done**。
证据 `artifacts/coverage/1783792917183606829-review-r154.md`，新测 `tests/worldmap-shore-browser.cjs`（真修 1 处：贴图 DataTexture 缺 sRGB 标记）。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本条是「A 性质、组分数归 B」：模块 + node 测试 + `?shore=1` 入口都在，缺运行验收）。
- 核实（先核再动手）：「算法未公开」是假 —— `shoreDistance` 的球面度量与 `worldMapShoreColors` 的四层配色都是明写的；原片近景的三件东西（暗带/浪线/沙滩）逐项对得上。
- 片内结构（3 张联系表逐格 + 原尺寸 0000/0155/0220 + 4× 裁切 0220/0155）：深蓝底光滑贴图星球自转约 0.9 圈 → f0140 起推近到半球尺度 → 末帧静止；无 UI、无帧率、无建造。
- 同一口径量两边：片内只能判「暗带在陆侧、浪线平行且越外越淡、沙滩只在部分海湾、草成块斑驳」；本仓把四句变成可数的量（离岸距离剖面的峰/谷、暗带深度与位置、沙滩占岸线比、绿通道双峰与游程 P50）。
- **新姿势（累积第 33 条）**：**「贴图类」缺口先量 DataTexture 的 colorSpace** —— 看着「有点淡」不代表原片更艳；本仓 `view-c07`/`view-c10`/`doodle-overlay` 都显式标了 sRGB，唯独世界贴图漏了 → 整颗星球被线性→sRGB 提亮一次。
- 坑：① 贴图是经 `attachWorldMap` 走 uniform 挂的，`material.map` 为 `null`，取 texture 得自己 import 模块重建；② 判浪线不能按颜色阈值（沙 237,235,219 与浪 204,229,227 在 `r>180&&g>200` 下重叠，第一版把 2685 个沙滩像素数成浪线）→ 用「海侧亮度-离岸距离剖面去基线后的峰」并按 0.006 rad 聚簇；③ 沙滩只占 26% 岸线 → 近景机位要扫 yaw（第一版 yaw=0.6 整屏是海、沙 0 像素）。
- 如实口径（不计缺口）：贴图 1024×512（近景 4–5 屏幕像素/纹素；2048×1024 烘焙 2.1s 未采）；沙滩覆盖 25.9% vs 原片更像 60%+ 连续细带、无卵石点；暗带比原片窄且硬。
- 账：**done 133→134 / partial 115→114**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 155 轮）**：A 类仍空 → B 一组。首选 `1765115069837221962`（atlas 续项，`atlas-browser.cjs`/`atlas-live-browser.cjs` 已存在，要先对口径再判 A/B）；
次选 `1804240021131083778`（若仍 partial，先核 `where` 是否过期）、`1781405550061687016`（seamless patch blending：投射 grass/water 与手工 UV 岸带，src 已有 `terrainmesh.js` 混色，先 grep 判是否只缺运行验收）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·153、第 153 轮（A 类仍空，B 取「环绕相机运动模糊拖影」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1727315611959865407`（337 帧 / 33.2347fps / 10.14s）**→ done**。
证据 `artifacts/coverage/1727315611959865407-review-r153.md`，新测 `tests/orbit-smear-browser.cjs`（真修 1 处：拖影通道二次色调映射）。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本条是「A 性质、组分数归 B」：模块 + GLSL 孪生 + node 测试 + `?fx=smear&spin=` 入口都在，缺运行验收）。
- 核实（先核再动手）：note 的两条「方向性轮廓拖抹 / 速度场与全指标接口仍待补」+「算法未公开」全假 —— 切向速度场 `orbitVelocity`、单帧 6 抽样 `smearImage`/`orbitSmearAt`、长度 `smearLengthPx`、指标 `sharpnessBand` 全在；且「环绕相机每个像素的位移是解析的（v = ω×(p−c)·dt）」本身就是算法。
- 片内结构（4 张联系表逐格 + 原尺寸 0000/0044/0118/0130/0336 + 4×/6× 裁切 0041/0118/0311 与 0039–0042 四连帧）：studio 绿底单岛环绕；0038/0069/0118/0180/0227 为快转段（帧间差分峰 18.1/17.7/17.9），岛内 lap95 由 69 掉到 47–51；0150–0169、0300–0336 为停镜段（差分 0.02–0.13、lap95 61–62、轮廓 1px 硬边，**停镜后无残留副本**）。全片无 UI/无帧率/无建造。
- 同一口径量两边：片内只能判「快转段变软 + 停镜即恢复 + 抹开方向随位置变」，本仓把这三句变成 lap95 / 各向异性 dy÷dx / 岛内环形差分 / omegaDt=0 恒等 + 实时 outerPx。
- 新姿势（累积第 32 条）：**「合成通道」类缺口要先量同输入下的平色样本** —— 拖影开着的画面看着只是「糊」，但 RT 往返把色调映射做了两遍，`omegaDt=0` 时平色就 +13 级；只要在 A/B 里放 5 个平色取样点，画质回归当场露头（本轮之前没人量过，挂在墙上 97 轮）。
- 坑：① 主场景自己 rAF → `v.__orig=v.render.bind(v); v.render=()=>{}` 冻帧，且渲染必须 `__orig(0)`（dt=0）否则动画推进把同状态噪声抬到 15+；② **A/B 的参照帧必须同机位**（第一版拿 yaw₀ 的干净帧去比 yaw₀+0.22 的拖影帧，读出 22.8 级假差异）；③ `pe.stats()` 在每次 render 后刷新 —— `step()` 里若末尾再 `grab()` 一次（omegaDt=0）就把刚测到的 stats 覆盖成 0，必须把「回读」和「重渲」拆开；④ 2× 角速度已在 `maxPx 24` 截断 → lap95 不再降（9.84 vs 9.64），断言要留饱和说明，不能写成「必须单调」。
- 如实口径（不计缺口）：实时路径用固定快门 1/60 + `maxPx 24` 截断，原片快门角度无法从 640² 反推；`View` 原有的 `setDebug('motionblur')` 历史叠加通路保留未动（两者各自开关）。
- 账：**done 132→133 / partial 116→115**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 154 轮）**：A 类仍空 → B 一组。首选 `1783792917183606829`（`worldmap-shore.js`/`worldmap.js`，先 grep 判「只缺运行验收」还是真缺机制）；
次选 `1765115069837221962`（atlas 续项，注意 `atlas-browser.cjs` 已存在，要先看是否同口径）、`1804240021131083778`（若仍 partial，先核 `where` 是否过期）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·152、第 152 轮（A 类仍空，B 取「支持悬挑的地形要炫出来」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1671808851895627776`（303 帧 / 30.7927fps / 9.81s）**→ done**。
证据 `artifacts/coverage/1671808851895627776-review-r152.md`，新测 `tests/overhang-soffit-browser.cjs`（机制零改动，只加页面只读探针与 `#nocap`）。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本条是「A 性质、组分数归 B」：模块 + 4 支回归在，缺运行验收与量具）。
- 核实（先核再动手）：note 的两问都假 —— ①「软坡/侵蚀机制未做」过期（`minimaAfter` 0、0 局部极小、台阶/崖面 245/645→353/558）；②「没看见朝下底面」是**夹具自己把帽檐埋了**：原 `support` 把中心格以外的邻格也填到 5 层，帽檐与周围同高，画面上根本读不出外伸。
- 片内结构（4 张联系表逐格 + 原尺寸 0000/0130/0250/0302）：0000 纯黑剪影首帧（岛轮廓仍在黑里可辨）→ 0006 起环绕黄沙台地岛 + 浅灰岩体 → 0090–0149 蘑菇岩成形（宽帽岩压细柱、帽檐底下一圈暗面、帽与邻壁之间可看穿的缝）→ 150–229 镜头抬高回落 → 230–302 低机位复现，帽檐底面成一条暗带、柱子两侧透背景。全片无 UI、无帧率、无建造。
- 同一口径量两边：片中只能判「帽檐底面在画面里且暗 / 缝能看穿 / 底下是空气」；本仓把三句变成「朝下面三角入画与遮挡数 / 檐下投影框 P10 与暗占比 / 空洞射线命中柱壁的余量」。
- 新姿势（累积第 31 条）：**悬挑类缺口要把「朝下面」和「空洞」分开数，且夹具周围不能有同高度台面** —— 只报「World 里有 1 个底面」会被「那它画出来了没、暗不暗、缝通不通」三问接连问倒；而夹具一旦把帽檐埋进同层台面，量具再准也只能读出「视角遮挡」。
- 坑：① 主场景自己 rAF（`setAnimationLoop(null)` 管不到）→ 必须 `v.__origRender??=v.render.bind(v); v.render=()=>{}`，否则同状态噪声 1 万 px；② 冻帧后 `worldMesh.invalidate()` 不会自己重建（重建在 render 里）→ 每次切开关都要手动 `__origRender(0)` 再探针；③ 「檐下一条带」在仰视时会落到帽檐**前壁**上（quad 首次读数 110 vs 101，判成「有檐更亮」）→ 改成量朝下面**自身投影框**（P10 36 vs 101 一判就开）；④ 量朝下面要按「3 个法线均值 < −0.5 且质心距帽檐列 < 1.15 格」筛，否则整岛所有向下台阶都进来。
- 如实口径（不计缺口）：夹具是 1 格外伸唇口 + 3 层空腔，原片是整格帽岩压细柱，**比例未对齐**；薄檐平滑后仍留 **70.2%（mixed）/78.9%（quad）** 格状面积（`guardDeformation` 的 `minAreaRatio .3` 容差，不是缺机制，保护开/关差 1.7×/3.5×）；跨切面 3D 侧壁交叉未在本片单独量化（碰撞由 `terrain-collide.js` 承担，`soft-tops-collide-r55` 回归 overhangWalls 27、maxPen ~1e-10）。
- 账：**done 131→132 / partial 117→116**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 153 轮）**：A 类仍空 → B 一组。首选 `1727315611959865407`（`src/**/camera-motion.js` 署该片 ID，全仓无对应 `-browser.cjs`，先 grep 判「只缺运行验收」还是真缺机制）；
次选 `1783792917183606829`（`worldmap-shore.js`/`worldmap.js`）、`1765115069837221962`（atlas 续项，注意 `atlas-browser.cjs` 已存在，要先看是否同口径）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·151、第 151 轮（A 类仍空，B 取「无缝缓坡 + 锐利崖 / 侵蚀无低洼 / 方三角同岛」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1447488323845509121`（656 帧 / 11.6934fps / 56.04s）**→ done**。
证据 `artifacts/coverage/1447488323845509121-review-r151.md`，新测 `tests/soft-slope-cliff-browser.cjs`（机制零改动，只加页面只读探针）。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本条同属「A 性质、组分数归 B」：模块 + 5 支 node 测试 + 页面四开关都在，缺的只是运行验收与量具）。
- 核实（先核再动手）：note 的「算法未公开 / XZ 形变不等于连续坡面」两问都假 —— `softCorners` 就是「并查集把 1 层台阶分组、组内共用角高」，`terrainmesh` 在两角焊死时**整条墙跳过**；`erodeHeights` 是整级 stream-power + 填洼，返回 `minimaAfterFill`。
- 片内结构（7 张联系表全看 + 原尺寸 0000/0160/0444/0510 + 3× 裁切）：全片是「着色 ≈20 帧 ↔ 白线态 ≈20–25 帧」的循环、重复 8 次以上；白线只画台地沿口折线与逐级短竖线，无底图、无 UI、无建造。
- 同一口径量两边：片中只能判「左侧斜面 + 右侧竖直崖同框、白线处是台阶/无线处是坡」；本仓把这三句变成可数的量（焊死率 / 1 层墙减少量 / 崖墙三档不变 / 台地线 seamless 数 / 侵蚀后的低洼数）。
- 新姿势（累积第 30 条）：**「焊了几条」与「崖动没动」要分开数，墙按层分档是最硬的量具** —— 1 层墙减少量 == seamless 数、≥2 层墙三档数量一字不差，两个数一起才叫「合流」；只报「斜面面积涨了」会被「那崖是不是也被磨平了」问倒。
- 坑：① **A/B 必须用 `?tops=0` 对照**，`?soft=0` 会换掉 `softSlopes` 的高度量化（两座不同的岛）；② 不冻帧噪声 3637 px（比信号大），冻 `v.render` 后噪声 0；③ `{ off: await load(a), on: await load(b) }` 会先跑完两次导航再取图 → 两张都来自第二个 URL。
- 如实口径（不计缺口）：坡面是逐格折线连续，不是跨多格平滑曲面；斜面占顶面 18.8%，原片该比例量不出来。
- 账：**done 130→131 / partial 118→117**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 152 轮）**：A 类仍空 → B 一组。首选 `1671808851895627776`（303 帧·悬挑/岩檐续作，`src/terrain/*` 7 个模块 + 3 个 node 测试、无 `-browser.cjs`）；
次选按「模块在 + node 测试绿 + 无 `-browser.cjs`」继续筛（`ls tests | grep -v browser` + `grep -rln <片ID> src/`）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·150、第 150 轮（A 类仍空，B 取「草丛两次采样反差纹理 → 描边强度」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1590674061092212738`（181 帧 / 26.93fps / 6.72s）**→ done**。
证据 `artifacts/coverage/1590674061092212738-review-r150.md`，新测 `tests/grassline-contrast-browser.cjs`（无源码改动：模块与页面入口 r56 就在）。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本组是「A 性质、组分数归 B」：机制 + node 测试 + 页面入口都在，缺运行验收）。
- 核实（先核再动手）：note 的两条「只静态 aEdge / 未实现 GPU 采样与背景射线」两问都假 —— `glOutline()` 顶点着色器里就是两次采样（`glSample(o.xz)` 与沿 `normalize(o-cameraPosition)` 步进到高度场命中处的采样），JS 孪生 `grassOutlineStrength` 同一套常量（steps 28 / t0 .06 / growth 1.12 / maxT 9 / gain 2.2）。
- 片子结构（181 帧 / 2 张联系表逐格 + 原尺寸 0000·0090·0150·0180）：全片只有「诊断配色的多层岛 + 沿口/崖脚的草卡带 + 环绕镜头」，无 UI、无建造、无第二机位。
- 同一口径量两边：片子里只能判「贴着不同色背景的草卡有深色外轮廓、落在同色区里的几乎没有，且随镜头转」；本仓把这句话全变成可读量（强度分布 / 与 aEdge 的分歧率 / 转镜头的逐卡变化 / GPU 回读 / 贴白底那圈的墨占比）。
- 新姿势（累积第 29 条）：**「着色器里的二次采样」要证，必须做「单卡隔离渲染」** —— 整岛 4491 丛互相遮挡，按屏幕坐标取样读到的是挡在前面的另一丛（第一版 48 个样本 vGpu 全 ≈1、vCpu 0.04，差点写成「着色器没按公式走」）；
  正解是临时 Scene + 同 geometry/material 的 1 实例 InstancedMesh，GPU 与 JS 孪生随即对齐到 8bit 量化级（0.003）。
- 坑：① RT 宽高比不等于 `camera.aspect` 时 NDC→像素整体缩 1.03，±3 窗必然读到邻卡；② `v.render` 冻住后 `shading.update()` 不再自动跑；
  ③ 判「轮廓有无」不能数整窗暗像素 —— `ink = max(外轮廓, 0.8×叶瓣弧线)` 里那条 0.8 弧线两态都在，必须只看**贴背景的那一圈（ring）**。
- 如实口径（不计缺口）：原作反差纹理在 mesh UV 上，本仓是 XZ 平面图 + 顶高的 2.5D 近似；两张整岛图用默认地面配色（地面诊断色走 r55 `?shade=contrasttex`，不在本轮口径）。
- 账：**done 129→130 / partial 119→118**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 151 轮）**：A 类仍空 → B 一组。首选 `1447488323845509121`（656 帧·软坡续作，`src/terrain/*` 6 个模块 + 6 个 node 测试、无 `-browser.cjs`；
先 grep `softSlopes/erode` 判「模块在只缺验收」还是真缺侵蚀保证）；次选 `1671808851895627776`（303 帧·悬挑/岩檐续作，src7/tests3）。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·149、第 149 轮（A 类仍空，B 取「边境四步 + campaign 墨层」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1097458505315946496`（14 帧 / 2.4138fps / 5.80s）**→ done**。
证据 `artifacts/coverage/1097458505315946496-review-r149.md`，新测 `tests/frontier-fields-campaign-browser.cjs`，新模块 `src/campaign/map-ink.js`。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本组同样是「A 性质、组分数归 B」：四步机制与 node 测试都在，缺页面成品形制）。
- 核实（先核再动手）：note 的「两侧细分未实现」是过期账（第 28 次同型）—— `frontierFields` + `buildFrontiers` r55 G3 就在，`tests/frontier-fields(.mjs)` / `frontier-fields-campaign.mjs` 一直绿。
- 片子结构（联系表逐格 + 原尺寸 10 帧 2× 放大）：0000 只有岛图标 → 0001 黑三角网（外圈 padding 扇形）→ 0002 三角网变淡 → 0003 第一条墨色前线 → 0004 三条虚线墨线 → 0005/0006 padding 扇形 + 左侧转纸质底 →
  0008 两侧场分色 + 海面波纹 → 0013 终帧地名 / 航路箭头 / 墨色虚线前线 / 小数字 7–13 / 场内等高线。
- 同一口径量两边：片中只能判「多条虚线 + 数字 + 地名 + 箭头 + 两侧场分色」这套形制；本仓把每件事都变成可数的量（45 地名 / 63 箭头 / 25 阶段号 / 3 条虚线 / 84 条波纹 / 4 个带色差 11.71）。
- 新姿势（累积第 28 条）：**「整幅 ImageData 别过 CDP」** —— 1440×900×4 的两个数组传回 Node 会被截断，`total` 看着正常但局部框恒 0（NaN 比较），差点把「画了」写成「没画」；
  正解是在页面内 `createImageBitmap` 解码两张 PNG、只把小结果（差分计数 / 取样均值）传回。本条与「噪声底 + 开/关差 + 反向对照」三件套一起用。
- 坑：① 地名按哈希取会重名（45 岛 1 对），必须按 id 索引；② `drawFrontierFields` 的 `wire` 在第 5 步要关，ear-clip 的 padding 长条三角会拉出一大束扇形线糊掉成品；③ 片中小数字语义在 560×420 下不可证 → 本仓写「主航路阶段号 + 前线步序」并在证据里注明。
- 如实口径（不计缺口）：手绘地名 → 程序化音节 + 斜体；手绘等高线 → 正弦波纹；片里 3 条并行前线对应本仓 `fieldPos=-6,0,6`。
- 账：**done 128→129 / partial 120→119**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 150 轮）**：A 类仍空 → B 一组。「`tests/*.mjs` 在跑但无 `-browser.cjs`」这条筛子本轮已把最便宜的一批吃掉，下一批首选
`1590674061092212738`（草丛顶点采样 contrast texture，src4/tests1 无 browser）与 `1447488323845509121`（软坡续作，src6/tests6 无 browser）；
次选 `1671808851895627776`（悬挑续作，src7/tests3 无 browser）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·148、第 148 轮（A 类仍空，B 取「mesh merger / merge-bench」单条组）→ **✔ 已收口**

**本轮实收口（1 条）**：`1401145625572425728`（349 帧 / 32.8625fps / 10.37s，"Meshes in Townscaper are kept small … wrote a mesh merger … tripling the rendering speed"）**→ done**。
证据 `artifacts/coverage/1401145625572425728-review-r148.md`，新测 `tests/merge-bench-browser.cjs`。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（本条实为「A 性质、组分数归 B」：模块与 node 测试都在，只缺页面入口）。
- 核实（先核再动手）：`benchMerge` 全仓**零页面引用**，`save-mesh.html` 只有 `measureWorldSurface` 一个读数；原 note 的「卡点·E 环境不具备」= 第 27 次同型假标签。
- 片子结构（4 张联系表逐格全看 + 原尺寸 0000/0036/0050/0348）：0000–0035 全彩城镇环绕；**0036–0078 白线三角网叠在着色面上**（每个四边面一条对角线）；
  0079–0259 关线框继续环绕并拉近/拉开；0260–0299 只有局部（植被/地面）细线网；0300–0348 收敛到与 0000 近似机位。**片中无任何帧率/提交数读数、无建造过程**。
- 同一口径量两边：原片只能判「线框是叠加层、每个四边面 1 条对角线」；本仓补的叠加层 17224 三角 → 34392 段（2.0×，共享边去重）、开/关差 8718px @300²、回位 0。
- 新姿势（累积第 27 条）：**「性能类缺口」先把「提交次数」和「耗时」拆成两个数** —— 提交次数是可以硬证的（270/330 → 1，且逐数一致），耗时在软件光栅上只能给**边际成本**（5.1–6.4 µs/提交）与量级，
  否则要么拿「三倍」当结论（原作在 Switch 上、本机不复现），要么因为「复现不了三倍」把整条永久挂 partial。
- 坑：① `view.setDebug('wire')` 是 `material.wireframe=true`，**面会被挖空**（第一版截图整屏看穿，与原片「白线+实心色块」完全不像）→ 形制差要另建叠加层；
  ② `WireframeGeometry` 会去重共享边，段数 ≈ 2.0×三角（闭合流形 1.5×，本仓地形有开边故偏高），断言不能写 `=== 3×三角`；
  ③ 页面 `#status` 会被脚本里每次 `saveMesh.bench()` 改写，**点按钮那条断言必须先清空状态再点**，否则读到的是上一次 evaluate 的读数（本轮第一版就假通过）；
  ④ `world.cells` 的格心是 `cx/cz`（不是 `x/z`），写错会让相机矩阵变 NaN，报错点在 `smoke-order.js` 的 "Invalid camera matrix"，离现场很远。
- 如实口径（不计缺口）：SwiftShader/ANGLE 软件光栅上「三倍」不复现（8×8 视口 1.05–1.07×、全视口 0.99–1.01×）；本仓城镇是程序化配色，线框叠加层在亮橙屋面上对比偏低；
  1px 是 WebGL `linewidth` 上限；主体只含地形+建筑，不含水/植被/阴影。
- 账：**done 127→128 / partial 121→120**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 149 轮）**：A 类仍空 → B 一组。首选按「`tests/*.mjs` 在跑但无 `-browser.cjs`」筛一批（`ls tests | grep -v browser` + `grep -rln <片ID> src/`）；
次选 [041] 1459 之外的「模块在 + 默认值/接线没接上」同型项（r132 punch、r144 normalline 两次命中）。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·147、第 147 轮（A 类仍空，B 取「拓扑续项」组：拓扑直线 / 手柄 / 连刷）→ **✔ 已收口**

**本轮实收口（1 条）**：`1384958097542819845`（679 帧 / 31.392fps / 21.60s，"I wrote a script to trace topologically straight lines across the Townscaper grid … for the gamepad controls and possibly some drag-to-paint mode"）**→ done**；
同组 `1147881669350891521` 早已 done → **该组 2/2 片全清**。证据 `artifacts/coverage/1384958097542819845-review-r147.md`。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。
- 核实（先核再动手）：note 从 r56 挂到 r146 的「游戏手柄/连刷仍未接入」是**第 26 次同型过期账** —— `src/ui/game-ui-c06.js`（文件头署本片 ID）早就有
  `straightLineThrough`（向前 `traceStraightReport` + 向后 `(e+2)%n` 拼整条线，闭环走单枝）、`stepCursor`（十字键上/下沿直线走一格且退出边=入口边对边、左/右换向）、
  `paintLine`（整条线每格 +1 层，进主场景真撤销栈）、`pointermove+pointerdown` 连刷（`state.tool==='line'`）、`navigator.getGamepads` 轮询（按钮 12–15 + A=0，`padPrev` 去抖），
  入口 `index.html?gameui=1&topoline=1`；`tests/topoline.mjs` / `tests/topoline-browser.cjs` / `tests/game-ui-c06.mjs` 一直绿，**唯独没有主场景的浏览器验收**。
- 片中结构（7 张联系表全看 + 原尺寸 0020/0300/0650 + 0300 做 4× 最近邻裁切）：细白线从光标向**两侧**延伸、在**每个格边界上折**（f0020）；
  f0060–0199 起多条线交叉 + 小闭环；f0280–0299 出现绕岛的一整圈闭环；f0300–0399 闭环稳定；**f0650 一屏 4–5 条**（大闭环 + 小闭环 + 两条长线，交叉共格）；
  f0600–0615 几乎无线；f0670–0678 收敛到 1–2 条。片中**没有**手柄操作、没有按下拖动连刷（作者原话是「打算用」），也没有建筑被沿线生成。
- 本轮补的三处真差距（机制主线一字未动）：
  ① **线型**：原片是**连续 1px 白线**（4× 裁切可数），本仓用 `LineDashedMaterial`（dash .12/gap .09）→ 改 `LineBasicMaterial` 实线；
  ② **条数**：原片一屏 4–5 条，本仓只画当前光标这一条 → 补历史轨迹层 `topoline-trails`（`LineSegments`，最近 **5** 条、opacity .5、renderOrder 19，同「格+出口边」不重复入栈）；
  ③ 线/轨迹对象加 `name`、句柄加 `clearTraces()`，验收不再靠材质类型猜。
- 新测 `tests/topoline-pad-drag-browser.cjs` **ALL PASS**（合成 gamepad 走页面真实轮询分支）：
  闭环 **46 格** / `reason=loop` / 末点落回**起点格出口边中点** `gap=0.00e+0`；**对边穿出 89732 对、违例 0**；
  折线转角 p50 **8.2°** / p90 **21.8°**（>3° 的拐点 36/44，拓扑直 ≠ 世界空间直线）；画 9 条 → 当前 1 + 历史 **5** 条（1548 段）；
  像素 46/46 格入画（dist 14.2）、开/关差 **3545 px**、再开回位 **0**、同状态噪声 **0**；
  手柄「右」换边 3→0（格不变）、「上」走进邻居 2097 且出口=**对边 3**、「下」退回 2098、A 一次 = 1 条 `paintline` 且 **+189** 格、**按住 1.3s（≈5 帧）只 1 次**；
  真指针拖过 4 格连刷：体素 734→1575（**+841**）、8 次 `paintline`、撤销 8 步回 **356**；闭环单次连刷 46/46 格全 +1 层；0 console error。
- 回归 `tests/game-ui-c06.mjs` PASS（lines 1200 / loops 28）、`tests/topoline-browser.cjs` exit 0。
- 新姿势（累积第 26 条）：**「1px 线的虚实 / 一屏几条」这种形制差，要放大到同一口径去数** —— f0300 4× 最近邻裁切数连续像素（判实线）、f0650 数条数（判多线），
  两个数就把「虚线」「只画一条」两个旧假设否掉；整帧缩略图上根本判不了 1px 线的虚实。
- 坑：① 主场景冻帧（`v.render=()=>{}`）后 `updateCamera()` **必须自己调**（相机更新不在 `render()` 里），否则 46 格只有 17 格在画面内；
  ② `project()` 的 NDC z 在 dist 26 时约 **0.991**，`z<0.98` 会把整屏判成不可见；③ `actState.depth` 只在 rAF 刷新，同步撤销循环里每步都要调页面自己的 `refreshActs()`。
- 如实口径（不计缺口）：手柄是**合成 gamepad**（本机无设备）但走真实轮询分支；原片多条线同亮度、本仓历史轨迹压暗到 .5（取舍，不是机制差）；
  本仓是四边格、原片是不规则四边/六边混合网（三角格上「对边穿出」退化为 `nonquad` 终止）；片中连刷/手柄是作者自述的计划用途，本仓按此实现并验收。
- 账：**done 126→127 / partial 122→121**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 148 轮）**：A 类仍空 → B 一组。首选 `1401145625572425728`（merge-bench / mesh merger：note 的「【卡点·E 环境不具备】」已被 r146/r147 两次证明是假标签，
先量 `drawcall / 提交次数 / merge 耗时` 三个数再判 A/B/C）；次选继续按「`tests/*.mjs` 在跑但无 `-browser.cjs`」筛一批。
维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·146、第 146 轮（A 类仍空，B 取 [040] 余项：job 里的 Thread.Sleep / 共享时钟慢放）→ **✔ 已收口**

**本轮实收口（1 条）**：`1670064751181791233`（420 帧 / 18.397fps / 22.80s，"mimic Thread.Sleep() in Burst! … write to it from the main thread and read it from inside a job"）**→ done**；[040] 组 4/4 片全清，组已收口。证据 `artifacts/coverage/1670064751181791233-review-r146.md`。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。
- 核实（两件事都核）：① 机制早就在 —— `src/terrain/pipeline-job-c08.js`（文件头署本片 ID）的 `runJob`（7 段节奏 + 多轮循环）/`createJobControl`（= static NativeArray 同构：`SharedArrayBuffer` 的 SCALE/PAUSED/ROUND/PARK 四槽）/`makeJobSleep`（每片 ≤16ms 重读、`Atomics.wait` 阻塞）/`startJob`（`new Worker(module)`）+ `pipeline-job-worker-c08.js` 真 Worker，`tests/pipeline-job-c08.mjs` 一直绿。
  ② **原 note 的两句都过期**：「卡点·E 环境不具备」= 页面实测 `coi:false / sab:'undefined' / mode:'copied-busywait'`，根因是 `tools/serve.py`（r56 时代就有了）从不发 COOP/COEP；「四轮节奏」= 片内 420 帧只有**一轮** 22.83s + 片头 0.84s 上一轮尾巴，没有第二轮。
- 片子结构（5 张联系表全看 + 6 帧原尺寸）：f0000–0022 上一轮水彩成品 → f0023 清空（边缘密度 0）→ f0024–0149 三角网逐点生长（7.41s）→ f0150–0157 抬墙 → f0158–0224 灰模（yellowFrac 0）→ **f0225–0231 纯黑剪影 7 帧 0.38s**（黑像素 30.3%）→ f0232–0329 上色 → f0330–0419 静止。
- 改动（机制主线一字未动）：`tools/serve.py` 加 `COI_PREFIXES = ('/job-c08.html', '/src/terrain/pipeline-job')`，只给这条链路发 `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`（**不全局**，COEP 会牵连所有子资源；已核实 `/index.html` 不带）；`job-c08.html` 暴露 `frames/crossOriginIsolated/sharedBuffer/workerIsReal/rhythm/setScale/pause/resume`、把 `第 x/4 轮` 的硬编码 4 改成实际 `ROUNDS`、提示语补「原片只有一轮 + 需 COI」。
- 新测 `tests/pipeline-job-shared-clock-browser.cjs` **PASS**（连跑 3 次稳定）：`mode=shared-atomics` + `SharedArrayBuffer` 可用 + `worker instanceof Worker`；job 睡觉期间 400ms 内主线程 rAF **24 帧**（睡眠确实在另一个线程）；阶段顺序 `clear>triangulate>lift>clay>silhouette>color>hold>done`；倍数 ×0.25 时各段 2535/1426/138/2148/1777 vs 7070/4000/400/6000/4950；**恒定 ×0.5 时 clay 2771ms，运行中主线程 `setScale(0.02)` 后 clay 只剩 145ms（19.1×，墙钟与页面时间线同值）**；暂停后 700ms 消息 `155→155` 不动（同期间主线程仍画 42 帧），恢复后进 silhouette；`?rounds=2` 时间线出现 2 次 `clear`；三角化 3→41 逐点长；0 console error。回归 `pipeline-job-c08.mjs` / `pipeline-stages.mjs` / `terrain-stages-browser.cjs` 全 PASS（serve.py 改动未牵连姊妹页）。
- 新姿势（累积第 25 条）：**「环境不具备」这个标签要先当假账查** —— 本条挂了 90 轮「本机无 job/线程环境」，实测只差两个响应头；判断「环境」之前先量一次运行时能力（`crossOriginIsolated` / `typeof SharedArrayBuffer`），能让指标从 false 变 true 的就不是环境限制。
- 坑：① 页面提示语 `第 x/4 轮` 是硬编码，`?rounds=1` 时读数骗人（r114 同型「提示语变假账」）；② `silhouette` 只有 400ms，倍率 0.02 后只剩 2ms，**靠轮询 `stage` 抓不到** → 判据一律改成「页面时间线里是否出现过该阶段」+ 用时间线差值量段长；③ 逐点 `postMessage` + rAF 重绘的固定开销让每个阶段稳定偏长 1.4×（比例 0.35–0.37 而非 0.25），所以整轮只判「同量级」，精确比例交给 clay 单阶段 A/B。
- 如实口径：片子是水彩手绘成岛（建筑/灰岩柱/水波），本页是 2D 调试画布，只复现「分阶段慢放」；`clay` 段片内实测 5.34s（表 4.0s）、`color+hold` 合并 8.07s（表 10.95s）—— 这两段在画面上没有可分辨边界，只报合并值。
- 账：**done 125→126 / partial 123→122**（`update-learning-counts.py` 仍报 285/285、剩 0，只算账面）。

**下一轮建议（第 147 轮）**：A 类仍空 → B 一组。首选 `1384958097542819845`（grid 游戏手柄/连刷：模块署名该片 ID + 只有 node 测试）与 `1401145625572425728`（merge-bench 部分上传）两条，先 `grep -rln <片ID> src/ tests/` + `ls tests | grep browser` 两下判 A/B；
次选继续按「`tests/*.mjs` 在跑但无 `-browser.cjs`」筛。维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·145、第 145 轮（A 类仍空，B 取 [105] 整组：走廊墙饰 —— 弧顶/门口版式/纹样密度 + 共享 World 贴面）→ **✔ 已收口**

**本轮实收口（2 条，同一句话的缺口）**：`1897266928961700215`（108 帧 / 11.111fps / 9.72s，"Yet another hallway design"）+
`1890018647655272491`（243 帧 / 27.458fps / 8.79s，"Further iterations on hallway design"）**→ 两条都 done**，[105] 组 2/2 片全清。

核实（先核再动手）：note 从 r56 挂到 r144 的四条「仍待补」—— 完整室内/弧顶、门口版式、参考纹样复杂度、真实 World 可选贴面 —— 逐条 grep + Read 后**全是已有实现**：
`src/core/doodle-hallway-layout.js`（文件头署这两条片 ID）把走廊展开成 (s,v) 纸面，s 跨转角连续、v 是表面弧长（竖墙 → 1/4 圆 cove → 天花），转角强制断板、门位独占一跨（跨中线=门中线、门上方板从拱带之上起）、纹样只在左半布置右半镜像；`src/build/doodle-hallway.js` 画一张跨转角/跨 cove 连续的贴图 + `buildDoor`（两块门芯 + 扇窗放射格 + 门把）+ `buildStairs`（6 级 + 两个平台）；`src/world/doodle-overlay.js` 就是「共享 World 可选贴面」（`view.setDebug('doodlewall'/'doodlegray')`）。r56 只出了 `tests/doodle-hallway.mjs`，**没有浏览器验收** → 第 22 次同型过期账。

本轮新增（机制主线零改动，只补验收与两处读数）：
- 新测 `tests/doodle-hallway-browser.cjs`（ALL PASS）：展开贴图**逐像素**数分区底色（7 种，无单色 >60%）、墨线覆盖（彩色 12.38% / 黑白 13.48%，原片 0060 同判据 12.93%）、门位内墨点 0px；**护墙板顶线逐列找「色板→护墙板」边界做线性回归**，斜率 0.3914 vs `rise/(s1−s0)=0.3913`、残差 0.0025m（锯齿会到台阶高 0.15m）、平段 0.96；逐板 mask alpha 镜像差 0.0026（**关镜像反向对照 0.6576**，证明量具有分辨力）；黑白版与彩色版 plan 逐字段相同、几何同为 17700 顶点、彩色底 0 种；`?t=0` 钉相机后同状态噪声 0px、彩色↔黑白整帧差 479986px；共享 World 贴面 248 面/1488 顶点（=faces×6）、开关差 62318px。
- `doodle-hallway.html`：补 `<link rel="icon" href="data:,">`（favicon 404 会顶掉 0-error 断言）、`window.hallwayReview` 增 `canvas/mask/panelList/ppu`（量具要读真像素，不读 stats 自证）。
- `src/world/doodle-overlay.js`：外偏 offset 做成参数（默认仍 0.004，与地形墙同）。**反向核实**：原打算改成 0.012 以避开「与地形墙共面 → 看不见」，实测 0.004 本来就看得很清楚（开关差 62318px），0.004→0.012 的 12636px 是 8mm 位移不是深度打架 → **不改默认值**，只把参数留下来。

新姿势（累积第 24 条）：**「有几何 / 有贴图」不等于「画面上看得见」，但也不等于「看不见」** —— 本轮第一版诊断据「整帧截图没看到花纹」就要改 offset，被同一量具的反向对照（0.004 也差 6 万 px）当场否掉；判定可见性必须**先定窗口 + 冻帧 + 同状态噪声 0**，再谈差多少。

坑：① 主场景的循环是 `app.js` 自己的 `requestAnimationFrame`，`renderer.setAnimationLoop(null)` 管不到 → 水/鸟/相机继续按真实 dt 动，整帧噪声 2 万 px；正解是 `v.__origRender = v.render.bind(v)` 后把 `v.render` 换成空转，截图统一走 `__origRender(0)`（噪声降到 0）。② `?t=0` 已经把相机钉住，所以走廊页本身不需要冻帧。③ 贴图底色是**极淡的粉彩**（饱和度 2–16%），量「分区底色」不能按「饱和度阈值」筛，要按 8bit 量化后的众数占比筛，否则读到 0 种。

如实口径：纹样是程序化替身（鱼/花/虫/面具 + 图腾脸/太阳/卷草/眼/点圈豆），原片是具体手绘动物（三条鱼横排、大狗、蝴蝶结）；黑白版「更密」是同一纹样库的密度乘子（1.35）而非另一套图样；墨线覆盖两侧判据不完全同构（本仓取展开贴图上 v>2.0 区域、原片取原尺寸帧的一块板 crop），只作量级对照。
证据 `artifacts/coverage/1897266928961700215-review-r145.md` 与 `artifacts/coverage/1890018647655272491-review-r145.md`。

## 三·144、第 144 轮（A 类仍空，B 取 [061] 余项：程序化法线反差细线）→ **✔ 已收口**

**本轮实收口（1 条）**：`1482011744843223042`（384 帧 / 22.145fps / 17.34s，"pixel thin lines from contrasts in my procedural normal map"）**→ done**；
[061] 组 2/2 片全 done，组已清。证据 `artifacts/coverage/1482011744843223042-review-r144.md`。

- 核实：旧 note 的【卡点·B 美术资产】是**误标** —— 原文自己写的是 **procedural** normal map（姊妹片 `1481661852887265288` 原文亦写 "Normals (procedurally painted in big chunky strokes)"），
  两侧都是程序化生成、不需要手绘 atlas。落点 `src/world/view-c11-normalline.js`（`?c11=normalline`）就是「线源 = 程序化笔触法线图的反差 + uDepthMix 0」。
- 本轮核出并修掉三个真缺陷：
  ① **开关已经坏了**：`outline-pass.js` 把硬编码阈值 `smoothstep(0.55,0.98,nd)` 换成了 `uNormalThreshold` uniform，本开关仍按旧字符串 patch 合成着色器 → `?c11=normalline` 抛 `composite token missing`，
     抛错点在「已把 outline 打开」之后 → **几何描边留在天上**（首次实拍：云边与天空整片锯齿折线，原片一条都没有）。改法：直接设 `pass.uniforms.uNormalThreshold=(0.025,0.09)`，不碰着色器源码；关档还原 (0.55,0.98)。
  ② **off→on 二次 patch 必抛**（`prevFrag` 第二次已是 patch 后源码）→ 原始源码只存一次 `st.origFrag ??=`，且不再改源码。
  ③ **线源没限定**：法线遍只排除「无 normal / 透明不写深度」的网格，云、天空、远景、树卡都进法线遍 → 改成限定共享地形材质 `pass.c11NormalOnly`（留 `material.userData.c11LineSource` 退出阀）。
- 同口径量两边（新量具 `inkStats`：脊线检测「两侧距离 2 都亮 12 级」+ 线宽 = min(水平 run, 垂直 run)），同一函数量本仓渲染与原片原生帧：

  | 口径 | 基线 | 开档 | 关档 | 再开 | 再关 | 原片 0100 / 0125 / 0300 |
  |---|---|---|---|---|---|---|
  | 线密度 ‰ 表面像素 | 91.45 | **172.11** | 91.52 | 171.92 | 91.84 | 72.81 / 63.98 / 73.67 |
  | 天空·海面线密度 ‰ | 0 | **0** | 0 | 0 | 0 | 0 / 0 / 0 |
  | 线宽 p50 / p90 | 2 / 3 | **2 / 3** | 2 / 3 | 2 / 3 | 2 / 3 | 2 / 3 |

- 新测 `tests/normal-line-scope-browser.cjs` **PASS**（开档 > 基线×1.3、关档回基线 ±2‰、再开 ±3‰、再关回基线 = 幂等；天空/海面线 0 与原片同口径；线宽 2/3 两边一致；`uDepthMix=0`/`scopeSize=1`；0 console error）。
  回归 `tests/view-c11-normalline.mjs` **PASS**（旧断言依赖 `ND_TOKEN` 还在 outline-pass 源码里 —— 已同步改成断言 `uNormalThreshold` uniform 路径 + `c11NormalOnly`）。
- 新姿势（累积第 23 条）：**「配色/风格类 partial」先跑一遍开关本身** —— 本条挂了几十轮「美术资产」，实情是一个 `outline-pass.js` 的阈值重构把字符串 token 打掉了，开关抛错后
  只留下「几何描边开着」的半截状态；打开就报错的功能，别去比像不像。
- 坑：① 法线遍里**任何有 normal 属性的网格都会画线**（云、天空球、远景），「剪影/天空没有线」必须靠**限定材质**，不是靠 uDepthMix；
  ② 界「一像素线」的实线判据必须是**脊线**（两侧都亮），单侧亮的台阶edge会让基线也读出 366‰（第一版量具直接废）；
  ③ `off→on` 重进要把**原始源码**存一次，不能把「上次 patch 的结果」当原始源码。
- 如实口径（不计缺口）：线密度 172‰ vs 原片 64–74‰（本仓逐格台地每条台阶都是几何折痕）、笔触为周期平铺非手绘块形、世界轴三向投影换轴接缝未单独量化（视觉未见直缝）。
- 账：**done 122→123 / partial 126→125**；`update-learning-counts.py` 仍报 285/285、剩 0（只算账面）。

**下一轮建议（第 145 轮）**：A 类仍空 → B 一组。优先按「`tests/*.mjs` 在跑但没有 `-browser.cjs`」筛一批（`ls tests | grep browser` + `grep -rln <片ID> src/` 两下判 A/B），
  次选 `next` 里带「接线/默认值」字样的条目（r132/r144 两次都证明「模块在 + 测试绿 + 页面能开」与「默认接上」之间还隔着一个开关）。
  维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·143、第 143 轮（A 类仍空，B 续取 r142 挂下的同一条：手工规则模板补丁的环院格形）→ **✔ 已收口**

**本轮实收口（1 条）**：`1301816247479345152`（324 帧 / 23.736fps / 13.65s，"random patches of hand crafted grid … little gems"）**→ done**；
该组（单条自成一组）清空，r142 挂下的「环院细楔」这条已消。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B（r142 明确建议先收这一条）。
- 核实先于动手：r142 的诊断只对了一半 —— 它说细楔来自「星形外边界**逐点径向投影**」，实测**主因是过细分**：
  `R=holeR+(minR−holeR)·innerRatio` 把 `rings` 条带挤进环带厚度的 45%，剩下 55% 再被「拉链带 + 洞环四边格」切成两条
  → radius 1.9 / hole .8 / rings 5 时每条带径向厚只有 **0.05**，而弦长 0.45（长宽比 0.12）。
- 改法（只在 courtyard 的环带路径上，radial/block/rhombus 与接缝一字未动）：`s=(minR−holeR)/(rings+2)`、`R=holeR+2s`
  —— rings 条环带各厚 s，剩下 2s 给「拉链带 R→R0」与「洞环四边格 R0→洞边界」各一条；`patch` 加 `ringSpacing/minRingRadius/holeRingRadius`。
- **试过并回退**：按 r142 的建议把 courtyard 目标环改成 radial 那条严格等角环（`phase+i·2π/N`）→ 不规则四边形边界上第一圈带
  会**翻折**（`grid radius 12 / seed 5 / x4.5 / radius 2.7 与 3.1` 直接抛 `unsafe patch geometry`），而长宽比只从 0.595 抬到 0.620；
  「目标角夹紧到半扇区 + 极坐标插值」也仍有 2 例翻折。收益 4%、代价是原实现能过的配置开始拒绝 → 不采纳，因果判断一并纠正。
- 页面：原片口径深链改 `?template=courtyard&rings=5&radius=2.6&hole=.6`（r1.9+hole.8 的环带只有 1.2 格厚，装不下 5 条方格带，是自相矛盾的口径），
  `#report` 增 `ringSpacing/ringInner/ringMin/ringHole/outerCells/outerEdgeRatioP50/outerSlivers`（外环带与中心过渡带分开报）。
- 同一口径量两边（补丁格 min 边/max 边）：原片 0106 像素射线 21–27 辐条 / ≈5 环 / 中心是小多边形；
  本仓旧口径 **eP50 0.257、细长 151/197** → 新口径 **eP50 0.595、细长 32/268**，其中**外环带 230 格只 9 个**（全在星形边界拐角），
  中心过渡带 23 格偏宽（洞边界 10 顶点 vs 外环 46 顶点拉链的固有结果，原片 0135 同位置也是放射梯形砖的收敛区）。
- 新测 `tests/gridpatch-rings-browser.cjs` **ALL PASS**（五配置几何 + `R==holeR+2s` + `s·(rings+2)==minR−holeR` + 外环带门槛
  + 主场景 `?gems=0|4` 像素 A/B **563710px** + 0 console error）；4 个 node 回归全 PASS（templates/multi/gems-c06/radial-dual）。
- 如实口径：本仓 46 辐条 vs 原片 21–27（辐条数由源网格密度决定，不是补丁参数）；原片环院的围墙/地块/塔是玩家建出来的，本页只铺 rock 台地 + 色环。
- 账：**done 121→122 / partial 127→126**；`update-learning-counts.py` 仍报 285/285、剩 0（只算账面）。

**下一轮建议（第 144 轮）**：A 类仍空 → B 一组。首选 `1482011744843223042`（384 帧·程序化 normal map 反差细线：
  页面与 `normal-contrast-browser.cjs` 都在跑，先 grep `paint-normal|normalContrast` 判「模块在只缺同口径量具」；找不到「同一口径量两边」的量具就**定案 C**，
  别再排第二遍）；备选按分数往下取网格/拓扑组剩余 partial（`1642…`/`1612…` 之外先看 `next` 里带「node 测试在、无 -browser.cjs」的批次）。
  维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·142、第 142 轮（A 类仍空，B 取 radial-patch 组 `1301816247479345152`：手工规则模板补丁）

**本轮未收成 done（1 条仍 partial，但缺口被收窄到一条）**：`1301816247479345152`（324 帧 / 23.736fps / 13.65s，
"random patches of hand crafted grid, like little gems to find and build your tempels upon"）。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。
- 核实先于动手：note 的两条「待补」= **一条过期 + 一条真缺口（但缺口在入口层）**：
  ① 「多补丁 / 完整手工库 / 填充世界迁移」→ **过期账（第 21 次同型）**：`insertRadialPatches`（多补丁，重叠即拒）、
     `PATCH_TEMPLATES = radial/block/rhombus/courtyard`（r55 手工模板库）、`migrateWorldToPatch`（已有 World 逐列照搬 + 补丁格最近源格重采样）
     全在，`tests/gridpatch-templates.mjs` / `gridpatch-multi.mjs` / `grid-gems-c06.mjs` 一直绿；主场景 `?gems=N` 也早接（r56 C06）。
  ② 真缺口在**页面入口**：`gridpatch.html` 把 `radius:3 / rings:2 / holeRadius:1.3` 写死 —— 原片那块补丁是「约 5 环 + 中心留一小片原格」，
     页面上根本到不了这个口径，于是「中央放射细长格 / 塔顶偏高」这条视觉账挂了十几轮。
- 片子结构（324 帧全核 + 4 张联系表 + 6 帧原尺寸 + 0035 中心 3×）：0–39 不规则四边形网格里长出规则同心环块（与外部共用边界顶点）；
  40–99 贴面推移；100–109 选中态（青色高亮 + 蓝/红操纵轴 + 黄手柄）；110–137 环院俯视（中央阶梯圆台 + 8 个扇形地块）；
  138–189 中央阶梯成形；190–323 三维：外圈两层圆墙 → 阶梯屋顶内收 → 中央白色圆柱塔 + 橙色攒尖顶。
- 本轮补的入口 + 量具（机制主线一字未动）：`gridpatch.html` 支持 `?rings= ?radius= ?hole= ?inner=`，`#report` 增
  `rings / boundaryN / holeBoundary / edgeRatioP50 / slivers / minEdgeRatio`，并加「原片口径」深链（环院 5 环 + 中心留原格）。
- 同一口径量两边（辐条数 / 环数 / 补丁格长宽比）：原片 0035/0106 像素射线计数 **21–27 辐条 / ≈5 环 / 中心是小多边形**；
  本仓旧默认 **56 辐条 / 3 环 / eP50 0.366（细长 90/196）**；改口径后 radial-5 **32 辐条 / 5 环 / eP50 0.544（细长 31/176）** → 环数与辐条密度已对上；
  courtyard-5 的**洞内 7 格原格原样保留** = 原片中心那簇小多边形（不是单点扇）。
- 新测 `tests/gridpatch-rings-browser.cjs`（**ALL PASS**）：五种配置逐个断言环数 / 全四边格 / 无翻折 / 补丁内无开边 / 半边互逆 / 面积守恒 /
  邻接自检 0 / 接缝边数 == 外边界+洞边界顶点数 / 长宽比中位；主场景 `?gems=0|4`：4 块四种模板、最近间距 6.65、补丁格上叠层 top=2（World 版本 344→347）、
  像素 A/B 564656px、0 console error；4 个 node 回归全 PASS。
- ~~**仍缺（只剩一条）**~~ → **✔ 已收口（第 143 轮）**：courtyard 把星形外边界**逐点径向投影**到每一条环，尖角处压成细楔（eP50 0.257、细长 151/197）。
  r143 核实主因其实**是过细分**（rings 条带只铺 45% 的环带厚度），改成 `s=(minR−holeR)/(rings+2)` 均分后 eP50 **0.595**、细长 **32/268**（外环带只 9 个）；
  r142 建议的「改等角目标环」实测会让不规则边界第一圈翻折（2 配置直接抛错）且只抬到 0.620，已回退。见「三·143」。
- 如实口径（造型差，不计缺口）：原片神庙的围墙/阶梯/地块装饰是玩家建出来的，本仓页面只铺 rock 台地 + 一圈色环；0106 的三色 gizmo 本仓无。
- 账：**done 121→121 / partial 127→127**；`update-learning-counts.py` 仍报 285/285、剩 0（只算账面）。

**下一轮建议（第 143 轮）**：A 类仍空 → 先把上条那**一条**收掉（改 `insertTemplatePatch` 的 courtyard 目标环为等角 + radial 中心留洞，
  两种模板共用一条环生成路径，`tests/gridpatch-templates.mjs` 的「全四边格 / 面积守恒 / 接缝共用」断言应继续成立）→ 可 0.5 轮翻 done；
  其后按分数取 `1482011744843223042`（384 帧·normal 反差细线；页面与 `-browser.cjs` 都在跑，卡手绘笔刷 atlas → 建议定案 C 候选）；
  维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·141、第 141 轮（A 类仍空，B 取 frontier-candidates 续项组单条）

**本轮实收口（1 条）**：`1582293326815862786`（434 帧 / 24.273fps / 17.88s，
"I thought it would be too expensive to properly evaluate each tile placement. But! … it is actually quite small around the collapsed edge! Thus, my algorithm now tries to expand (and interconnect) a simplified nav graph."）**→ done**；该组（单条自成一组）已清。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列全为 `✔ 已收口`，无裸 A；按「A 吃完再取 B、一次 1 组」取 1 组 B。
- 核实先于动手：旧 note 的唯一缺口「增量生成与简化导航互连」= **过期账** —— `expandFrontier`（r56 建，文件头第一行署本片 ID）就是原文那三件事；
  页面 `wfc.html` 只接了 `frontierCandidates`（只读探针）并写明「不是完整导航生成」→ 又是「模块在 + node 测试绿（`tests/frontier-expand.mjs`）+ 页面从没量过」。
- 片子结构（434 帧全核 + 5 张联系表 + 11 帧原尺寸/3–4× 裁切）：**0–190 二维导航图生长，191–433 结果岛三维转台**；
  生长段是两片**不同颜色**的网络（北绿/南黄）同时变长，绿在 f100–110 塌到 0（两组并成一张），f155 后整屏静止；无参数面板、无第二种装箱演示。
- 本轮补的东西：`wfc.html` 加 `#expand`（增量扩边入口）/`#expandPlay`（回放）/`#twofronts`/`#navview`（原片那种深青底只画图）+
  `window.frontierExpand`（`cells/placed/dead/nav/width/mergeAt/groups(k)/draw(k)/replay(k)`）+ `#expand-stats` 读数；
  模块加 `twoFronts`（**默认 false**，两粒种子区域轮流推进）；机制主线（候选枚举范围、前向校验、并查集）一字未动。
- 实测（混合 147 格 / 四边 206 格，两粒最远种子）：每步要看的格数 **17.24**（峰 25）vs 剩余未放格 **73**、每格可行候选 **3.72/24**、
  导航边 **236/388**（页面重算 == 模块）、两锋面 37/37 与 52/51、互连点 **133/191**；逐步只读回放 8 档「待评估格数 == 坍缩边缘格数」且候选数逐位一致；
  像素黄 447→23972 单调增、绿 699→10526→0；0 console error。回归 `tests/frontier-expand.mjs` 仍 PASS（默认关，旧账逐位不变）。
- **新姿势（累积第 20 条）**：**「两条锋面」这种画面差异要查推进顺序，不要当配色** —— 关掉 `twoFronts` 后 50% 处第二组只剩 1 格、绿线像素 0，
  说明原片的两片网络是**交替取格**长出来的；先量「50% 处两组人数」这一个数就能判，不必去调色板。
- 坑：① 想把两次独立扩展拼成双锋面不行 —— 混合 16 格 / 四边 43 格冲突，`expandFrontier` 直接抛 `placement broke a collapsed edge`；
  ② 复算导航边时 twin 索引必须是**本格**的 `c.edgeTwins[e]`（写成邻居的 `b.edgeTwins[e]` 会少 106 条边，页面画的图和模块账对不上，
  第一版就踩了，靠「页面重算 == 模块 nav」这条断言抓住）；③ 颜色要按「第 k 步当时的连通块」算，用最终并查集会把早期绿色全画成黄色（第二版踩）。
- 如实口径：本仓 tile 目录是二进制 socket（3 边 8 + 4 边 16），原片是带高度的 edge tile；本仓互连点更晚（90%/93% vs 原片 ≈66%）；图块边界由格网决定。
- 账：**done 120→121 / partial 128→127**；`update-learning-counts.py` 仍报 285/285、剩 0（只算账面）。

**下一轮建议（第 142 轮）**：A 类仍空 → 继续按分数往下取 **B 一组**。候选：
① `1301816247479345152`（324 帧·radial-patch 放射补丁）—— note 的「多补丁/完整手工库、填充世界迁移待补」+「中央放射细长格塔顶偏高」；
   `src/core/radial-patch.js` + `gridpatch.html` 都在，先 grep 判「模块在只缺页面验收（A 性质）」还是真缺多补丁库；
② `1482011744843223042`（384 帧·程序化 normal map 反差细线）—— 页面/测试都在跑，卡手绘 normal atlas 与投影接缝（美术资产），
   找不到「同一口径量两边」的量具就定案 C；
③ 维持 C 不排：[041] 1459、[055] 1579474420749725696、GI `1580835075629133825`、[051] 8272/8238。

## 三·140、第 140 轮（A 类仍空，B 取 [061]：径向大小排序 UV 图集）

**本轮实收口（1 条）**：`1478114309263839244`（346 帧 / 10.610fps / 29.94s，
"I quite like how the radial (instead of directional) size-sorting looks … big coherent chunk in the middle"）**→ done**；
[061] 组转「1 done + 1 partial」。

- ⚠️ **A 类仍空**：TOP 18 表「路径」列已全为 `✔ 已收口`，无裸 A；本轮按分数往下取 1 组 B，符合「A 吃完再取 B、一次 1 组」。
- 核实先于动手：旧 note 的「原UV流程未实现，圆块/矩形演示不计验收」= **过期账（第 19 次同型）** ——
  `src/core/uv-radial-atlas.js`（r56 C11，文件头第一行署本片 ID）就是片子那三件事：`topMergeCharts`（朝上面合并 + 竖直 XZ 投影 + 崖柱脚印成洞）、
  `radialChartPack`（按面积从环 0 向外找位）、`clipIsland`（底板 + 3 崖柱 + 拱洞的同构测试岛）；页面 `uv-radial.html` 与 node 测试都在，
  **唯独没有 `-browser.cjs`** —— 又是「模块在 + node 测试绿 + 页面没量过」。
- 片子结构（346 帧全核 + 4 张联系表 + 5 帧原尺寸）：只有三种状态反复切换 —— ① 上 UV 页 + 下同一座岛（先灰白线框、后贴棋盘格）；
  ② 整屏青/绿/黄三角线框（沿表面连续过渡）；③ 纯灰转场空帧。**没有第二种装箱演示、没有 UI/参数面板**。
- 新测 `tests/uv-radial-atlas-browser.cjs`（真页面 + 真像素；`page.tri` 逐像素三角号做 4 邻域连通块 = 在页面上数分片）：
  1551 三角 / **268 片（朝上合并 66）**、中心片占面积 **30.7%** 且带 **1** 个崖柱+拱洞脚印洞、重叠 **0**、填充 0.343（像素覆盖 0.380）；
  **面积名次~离页心距离 Spearman −0.634**（像素口径 −0.425，裂块稀释）；像素连通块 322、最大块占已覆盖像素 29.6%、块心离页心 **0.004**；
  逐片放置前 6 片墨量 16807 px < 全部 43341 px；棋盘两色各半、染色占页 38%，线框↔棋盘 3D 视图差 **67773 px**；
  反差色对比边 ΔE **18.13** vs 同类边 **0.27**（67×，随机初值 32.70/31.76）、最小对比边 13.72、iter=40 同类边 1.27 > 220 轮 0.27（可逐轮回放）；0 console error。
- 如实口径：① 同构测试岛（110 格陆地 + 3 崖柱 h=3/5/4 + 拱洞 62）≠ 原片真岛；② 原片图块边界手绘不规则，本仓由格网三角决定、外围更细碎
  （322 连通块 vs 268 片，个别顶面片在投影夹点处被压成零宽而裂成两块）；③ 原片彩色线框只给边着色、面留底色，本仓反差模式为面填色 + 边压暗；
  ④ `?charting=angle` 在这座小岛上最大片份额同样是 30.7% —— r56 注释「夹角分片中心片只占 4%」是实景岛读数，不适用（两模式真正差别是分片身份：topCharts 66 vs 0、最大片 chart 2 vs 20）。
- 回归：`tests/uv-radial-atlas.mjs` PASS（tris 1551 / charts 268 / center 0.307 / holes 1 / spearman −0.63 / fill 0.343 / minContrastDE 13.7）。
- 账：**done 119→120 / partial 129→128**；`update-learning-counts.py` 仍报 285/285、剩 0（只算账面）。

**下一轮建议（第 141 轮）**：A 类仍空 → 继续按分数往下取 **B 一组**。候选（按「模块在 + 只有 node 测试」优先）：
① 同组余项 `1482011744843223042`（384 帧·程序化 normal map 反差细线）—— `normal-contrast.js` + 页面 + `tests/normal-contrast-browser.cjs` 都在跑，
   卡的是原片手绘笔触 normal atlas 与投影接缝（美术资产），除非找到「同一口径量两边」的量具，否则建议定案 C；
② `1582293326815862786`（frontier-candidates / 动态候选缓存 + 增量 tile 选择，B 真活）；
③ `1301816247479345152`（radial-patch 中央放射格过细 → 塔顶比例，视觉口径，需先判 A/B）；
④ 维持 C 不排：[041] 1459、[055] 1579474420749725696、GI 组 `1580835075629133825`。

## 三·139、第 139 轮（A 类仍空，B 取 r138 挂下的「沿河更快」球面 + 复杂汇流那一层）

**本轮实收口（1 条）**：`1795831296952041691`（598 帧 / 33.333fps / 17.94s，
"I'm putting together a navigation structure that lets you travel faster along rivers (and especially downstream)"）**→ done**。

- ⚠️ **A 类仍空**：TOP 18 表的「路径」列已全部是 `✔ 已收口`，没有裸 A 组可拿；本轮按分数往下取 1 组 B（单条），符合「A 吃完再取 B、一次 1 组」。
- 核实先于动手：旧 note 的三项「仍缺」逐项 grep 后全是**过期账**（第 18 次同型）——
  ① 球面：`buildNav(pw, { metric: chord, slopeStep: 1 })` 在 `planet-rivers-c09.html` 主路径上跑了 60 多轮（r56 C09-B 的参数）；
  ② 复杂汇流：方向有两个来源 `riverNetwork.parent`（汇流/平床）与 `riverFlow.flowTo`（DFS 开挖顺序），`tests/river-network.mjs`、`tests/c09-terrain-b.mjs` 一直在断「汇流支流按树方向判顺流」；
  ③ 完整接口：`findNavPath` / `riverRouteStats` / `simplifyNav` 都在 `src/world/navgraph.js` 尾部，`tests/river-carve-flow.mjs` 一直在跑（平面 speedup 1.63–5.07）。
  真缺的只有一件事：**没人从球面页面把「更快」量出来**（r138 只测 `flowSource=carve` / 沿河树边 334 / 可达 1667，没测速度）。
- 本轮补的量具（机制主线一字未动）：`planet-rivers-c09.html` 加 `window.__c09routeProbe(pathIdx)` —— 每条主干量 `tDown / tUp / walk（沿路弦长和）/ walkOptimal（纯步行 Dijkstra：平 1、缓坡 1.25、台阶 1.8，无河流优惠）`，
  并逐边审计「顺流边是否朝上坡」「汇流支点是否判出方向且汇入更便宜」；另暴露 `__c09navHandle` / `__c09world` 只读句柄。`river-nav.html` 两句页面假账改真（「完整河道约束坍缩未完成」「本页非原球面」均与 r138/r139 结论冲突）。
- 新测 `tests/river-nav-sphere-browser.cjs`（真球面 World + 真页面 + seed 3/5 各一遍）：
  河格有向边 **391/391、398/398 全判顺流**、中性 **0**、上坡顺流 **0**；汇流支流 **58/58、62/62** 判出方向且汇入更便宜；
  主干 **0.7249 < 1.0896 < 2.5328**（seed5 0.6462/1.1054/2.1539）、speedup **×3.49 / ×3.33**、upDown **1.50 / 1.71**、detour **0.524 / 0.456**；
  47/47 与 50/50 条主干全部顺流最快；`findNavPath` 代价 0.724873 == 树上时间；简化图压缩 0.988（球面缓坡让绝大多数格度数≠2，属口径不是缺口）。
- 最硬的反向对照：平床河格边 **352 对，顺/逆价格比全部精确 = 0.3/0.65**（坏 0/352）—— 优惠若没生效，这个比值与 speedup 会同时塌到 1。
- 如实口径：边价 `0.3/0.65/1.25/1.8` 是本仓本地参数、不是原作速度；原片无角色往返 → 倍率不可反推；原片是平面连续高度场单河谷，本仓球面页逐格台地且水系更密（409 河格 / 29 汇流格）；球面树线按到达时间着绿→黄→橙，不按顺/逆分色。
- 回归：`tests/river-nav.mjs`、`tests/river-carve-flow.mjs`、`tests/river-network.mjs`、`tests/river-nav-browser.cjs` 全 PASS（mixed 106 条有向河边 53 顺流 / quad 28 条 14 顺流、分层流场 576/723 格一致、往返后 World 版本不变）。
- 账：**done 118→119 / partial 130→129**；`update-learning-counts.py` 仍报 285/285、剩 0（只算账面）。

**下一轮建议（第 140 轮）**：A 类仍空 → 继续按分数往下取 **B 一组**。候选：
① **[041] 1459**（格子补丁着色·补丁级刚性）与 **[055] 1579474420749725696**（完整坡面/模块联合生成）—— 两条都已被判 C（原片算法未公开 / 族向 relax 已试错反升 45°），**除非找到新的可测量具，不排**；
② 优先在 `learn/coverage-progress.json` 的 `next` 里挑「模块在、只有 node 测试、没有 -browser.cjs」的批次（r120–r125 五次命中的便宜 done 规律），先 `ls tests | grep -c browser` 与 `grep -rln "<片 ID>" src/` 两下判 A/B；
③ 若 B 无可取，考虑把「沿河导航」扩成**同口径双边量**：原片 f0597 的树线像素 vs 本仓球面树线像素（宽度/密度），只作造型差记录，不计缺口。

## 三·138、第 138 轮（A 类仍空，B 取 [048] 组内最后一条：球面巨型河网 DFS→BFS 坍缩）

- `1769691526924292506`（194 帧）**→ done**，[048] 组 4/4 片全清；done 117→118 / partial 131→130。
- 核实：note 挂了几十轮的「完整球面 WFC/BFS 仍缺」= **第 17 次同型过期账** —— `src/terrain/river-collapse-c09.js`（文件头第一行署本片 ID，r56 C09-B）就是原文那句话：入海口显式栈 **DFS** 坍缩河道（回溯点长出支流，河床 `1+floor(depth/run)`），再以「海+全部河格」为种子 **FIFO BFS** 坍缩其余陆地（父格 +0/+1，`cliffChance` 才 +2/+3）；写回共享 World 的 `riverFlow`，`navgraph` 据此判顺流/逆流。页面 `planet-rivers-c09.html` 早能开、node 测试 `c09-terrain-b.mjs` 一直绿。
- 真缺口两件：① 运行验收（从来没有 `-browser.cjs`）；② **绘制口径错** —— 河格顶面画在**河床**高度，1 格深的沟把自己的蓝色顶面挡在沟壁后面，斜视时整条河读成一条干沟（原片的河是齐岸蓝带）。改成画在岸高（河床+1，墙循环上限同步抬），河才成为连续蓝带。
- 新测 `tests/planet-rivers-c09-browser.cjs`（页面加 `?lines=0`/`?river=0`/`?sea=0`/`?focus=` 与只读探针 `window.__c09river`/`__c09view`）：
  409 河格 / 1707 陆地 / 18 河口 / 29 汇流（叶 47=paths 47）/ 主干 32 格 / 曲率 2.42–2.45；
  **DFS 定律逐格成立 409/409**（`ground == min(maxLevel-1, 1+floor(depth/9))`）、**单宽 782 对 0 并排**、391 条 flowTo 边 0 爬升、断流 0 成环 0；
  **BFS 1298 格父链全不降**、断链 0、漏格 0、零局部洼地 0、不排水 0（同一口径从 ground+nb 重算）；陡边 **154/4777=3.22%**（`cliffsChosen 5`，偶发陡崖真的发生）；
  n=4000 同结论（654 格 / 45 汇流 / 陡边 6.2%）；`?river=1` 比 `?river=0` 多 **94278** 蓝像素；`?nav=auto` → `flowSource='carve'`、沿河树边 334、可达 1667/1707；0 console error。
- 如实口径：密度高一档（默认 `rivers=18&share=0.24` 蓝占星球 21.55% vs 原片 0.92–1.66%；`?rivers=5&share=0.10` 降到 8.62%，再低会把河压成 6 格短枝）；原片是连续高度场、本仓是逐格台地 + 硬侧壁（块感）；海岸崖面比原片粗一档。
- 新姿势（累积第 17 条）：**「机制在 + 页面能开」还要问一句「画出来的东西对不对」** —— 本轮唯一真 bug 是展示层把水面画在河床而不是岸高，一行改动就让「干沟」变「蓝带」；判 C/缺机制之前先看截图里那条河到底长什么样。
- 坑：① `?focus=` 不设时默认按 `rot/tilt` 转，换 seed/参数后原 focus 的格可能已不是河 → 密度对照要按当次 `path0` 重新取格；② `at(corner, l)` 是**逐层数组下标**，`l` 超过 `maxH` 直接 undefined（抬水面必须 `Math.min(maxH, h+1)`）；③ 页面底色 #6f8f97 与海面蓝接近，像素口径必须先按底色掩码剔掉背景，否则「蓝占比」量到的是背景。
- 沿用下轮建议（**已被第 139 轮执行**）：A 类仍空 → 首选 **[048] 已清**，按分数往下取 **`1795831296952041691`（598 帧·沿河更快）→ ✔ 已收口（第 139 轮 · 球面 + 复杂汇流运行验收）**；次选 [045]/[047] 已清，[041] 1459 / [055] 1579 维持 C。

## 三·137、第 137 轮（A 类仍空，B 取 GI 续项组最后一条待收的：三张图 / 六向光体积）

**本轮实收口（1 组 / 1 条）**：`1580845127207387137`（213 帧 / 29.098fps / 7.32s，
"1st texture here is an sdf volume… 2nd is a baked 6 directional light volume… 3rd is the lit mega texture"）**→ done**；
GI 组转「2 done + 1 C」（`1580835075629133825` 维持 C）。

- 核实先于动手：旧 note 的「反弹反馈仍使用平均RGB与逐格反照率，不等同原作 SDF/UV/mega-texture 反馈」= **过期账（第 17 次同型）**，
  而且 **`where` 指错了模块**：写的是 `lightvolume.js`（旧体素光体积页，自己声明「各轮内部传播继续使用平均 RGB」），
  本片真正的落点是 `src/light/megatexture-gi.js`（文件头第 6–8 行就署本片 ID）。那句「平均 RGB」描述的是旧页，不是本片。
- 片子本身（213 帧全核）：顶部三张调试图 + 下方白色素坯岛转台缓慢环绕一圈；**三张图里没有第四件事**，
  也**没有慢放/逐轮演示**（那是姊妹片 1580846877855338497，r136 已 done）。4× 裁切看清：
  ① SDF 是 4×4 共 16 张 y 切片、紫/品红族 UV + 青斑；② 六向图是 **3×2 六个面板**、**上排中格最亮、下排中格最暗**；③ mega 是不规则 chart 装箱的图集。
- **同一量具量两边**（三块区域逐像素差 >20 灰阶占比）：原片 **SDF 图全程 0.000%**、六向图 f90 峰值 **7.06%**、mega 图 f90 峰值 **47.75%** 且 f180 回位 3.15%
  → 「几何/UV 烘死不随光变、光体积与被照亮的贴图随光变并回位」。本仓换太阳 40°→130° 的 A/B 同形：**SDF 图逐字节未变 / 六向图变 / mega 图变**。
- 本轮补的量具（判据全为数值，源码零改动）：
  1. `tests/megatexture-six-directional.mjs`：逐 lobe 平均能量 `[0.579, 0.629, 1.899, 1.090, 0.580, 0.634]`（**+Y 1.899 vs −Y 1.090**、三轴向对都不对称）；
     换太阳 az20→az110 的 lobe 能量矢量水平分量对**背光方向**对齐 **0.997 / 0.960**（射线朝太阳走撞的是背光面，这是符号反直觉但正确的一处）；
     **两色反照率世界**（x<0 红 / x>0 蓝、关天光）红侧间接光色相 **+0.371** vs 蓝侧 **−0.126**、逐纹素相关 0.488、色相空间 sd **0.542**（p10–p90 −0.767/+0.847）
     → 若真用全局平均 RGB，这三项都会≈0；`sampleIndirect` 与 `indirect` 最大差 **2.98e-8**、`反照率×(直射+间接)` 与 `exitance` 最大差 **2.98e-8**。
  2. `tests/directional-volume-mega-browser.cjs`（真页面 / 真滑杆 / 真 canvas）：光体积 12146/14652 空格 × 6 lobe × 5 射线、9256 纹素（984 片，172×164）、
     **SDF-UV 命中 82.5%**；六面板亮度 `88.3/91.3/138.1/87.6/88.4/90.9`；换太阳后对齐度 **0.984 / 1.000**；
     反弹 0→3 时 mega 图已变（相对变化 123.00%→5.38%→0.94%）；第 3 张图四种读出（出射光/反照率/直射/间接）**4/4 种画面**。
- 回归：`tests/megatexture-gi.mjs` PASS（tracer 1251/1251、uvMatch 0.829、refPearson 0.806）、`tests/megatexture-bounce-browser.cjs` PASS。
- 截图（均 ViewImage 看过）：`directional-volume-r137-page.png`（页头读数 + 三张图）、`directional-volume-r137-six-lobes.png` 与 `-3x.png`
  （3× 放大与原片 4× 裁切同形：上排中格近白、下排中格褐黑）。
- **四项如实口径（造型差，不计缺口）**：① 本仓纹素 = 体素面、SDF = 体素中心 EDT，不是三角网 UV 展开/连续 SDF；
  ② 原片 SDF 图偏紫/青（RG=UV 直接当色），本仓 B 通道还混 `0.35+d/max`，观感偏红/蓝；③ 图集填充率本仓 0.324（空隙多），原片那张更满；
  ④ 原片 16 张 y 切片（ny=16），本仓 terrain 场景 25 张（5×5）。
- 账：**done 116→117 / partial 132→131**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮新姿势（累积第 16 条）：**「六向/多方向体积」不要用「看着挺亮」交差** —— 报三件事就够：逐 lobe 能量表、
  换光源后能量矢量的**对齐方向与对齐度**、以及「两色反照率世界的两侧间接光色相差 + 色相空间 sd」（这三项在平均 RGB 实现里必然塌成 0）。

**下一轮建议（第 138 轮）**：A 类仍空（TOP 表已无裸 A）。GI 组已无待收（余 1 条定案 C）→ 按分数往下取 **B 一组**：
首选 **[048] `1769691526924292506`**（194 帧·球面 WFC/BFS 河网，「完整球面河道约束坍缩 + 其余 BFS 缓坡」是一整件事，B 一整轮；
先 grep `riverFlow/DFS/BFS/carveRivers` 判是否又是「模块在只缺验收」）；次选 [040] `1670064751181791233` 与 [051] `827215002448846848`/`823848950553780226` 维持 C 不排期。

## 三·136、第 136 轮（A 类仍空，B 取 GI 续项组里唯一待收的：慢放反弹序列）

**本轮实收口（1 组 / 1 条）**：`1580846877855338497`（41 帧 / 4.179fps / 9.56s，
"Here's the slowed down bounce sequence…"）**→ done**；同组 `1580845127207387137`（213 帧）维持 C（平均 RGB 口径），本组转「1 done + 1 C」。

- 核实先于动手：旧 note 的「完整贴图/体积往返反馈仍缺 · 卡点 A 机制未做」= **过期账（第 16 次同型）**。
  `src/light/megatexture-gi.js#bakeMegaTextureGI` 的循环就是原文的 back and forth：`gatherVolume()`（SDF 的 RG 反查 mega texture 纹素）
  → `relightTexture()`（`sampleLV` 按法线取体积写回 exitance），`view-c11-megagi.js` 接管 `view.bakeGI`（`?c11=megagi`），
  `megatexture-gi.html` 早有三张贴图 + 「慢放反弹序列」入口，`tests/megatexture-gi.mjs` 一直绿 → 缺的只是**没人从页面把这条序列放出来量过**。
- 片子本身（本轮 41 帧重核，同一量具 = 主场景平均亮度 / 暗像素占比）：f0–6 = 99.66/0% · f7–9 = 48.39/**39.6%**（reset 剪影）
  · f10–17 = 84.79/**9.48%**（只有直射、阴影纯黑）· f18–25 = 98.35/0%（体积反弹填进阴影）· f26–40 = 99.16→99.29（**全程只差 0.13 级**）。
- 本轮修**两处展示层真缺口**（机制主线一字未动）：
  1. `showStage` 只关 `ambient/hemi`，漏了 `view.fill` 这盏补光（`setTimeOfDay` 的 `P.fill=0.45`）→ direct 阶段「阴影纯黑」不成立
     （暗像素 0.63%，原片 9.48%）；补关后 **1.91%**、reset 18.0%→**35.9%**（原片 39.6%），序列前半段才与片子对上。
  2. 「结束慢放」不打断播放循环：旧 `play()` 是无令牌的 `for` + 900ms `setTimeout`，点结束后仍每 900ms 覆写 stage
     （本轮测试第一版就抓到 reset 阶段拿到上一阶段画面）；加 `playToken` 令牌，`#end` 里 `playToken++`。
- 新测 `tests/megatexture-bounce-browser.cjs`（真实页面 / 真实 View / 真实 canvas 像素）：
  - 14 步快照；**volume k 只改光体积**（206025/105369/74991/73197/71399/68909 项）而 **mega texture 改 0 项**；
    **texture k 只改贴图**（26877/20420/19785/19412/18999/17056 项）而 **光体积改 0 项** → 两个方向各自成立且交替。
  - 慢放按钮：reset → index 1；点「结束慢放」1.4s 后 stage 恒 `null`。
  - 净场景像素（只留城镇网格 + 灯光，噪声 **0px**，1280×748）：99.43/35.88% → 137.91/1.91% → 149.28/0.01% → 150.44 → 150.61 → 150.66，
    台阶 **+10.2 / +1.16 / +0.17 / +0.04 / +0.01 级**；差分 333227 → 345925 → 169264 → 11689 → 957 → **tex3→tex6 仅 3142px（0.3%，最大 5.6 级）**；
    `bounceStats` 相对变化 **122.87% → 5.50% → 0.97% → 0.25% → 0.08% → 0.03%**；SDF-UV 命中精确穿越面 **82.5%**。
- 回归：`tests/megatexture-gi.mjs` PASS、`tests/lightbaker-textures-browser.cjs` PASS（同页族，噪声 0 / 差分 233145px）。
- 截图（均 ViewImage 看过）：`megatexture-bounce-r136-clean-reset.png`（纯黑剪影）/`-clean-direct.png`（只有直射、暗面纯黑）/
  `-clean-texture3.png`（阴影填满）/`-full-*`（水云鸟齐全实景）/`-maps.png`（页头读数 + 三张调试图）。
- **三项如实口径（不计缺口）**：① 原片是白色素坯建筑群，本仓是地形岛（同一套 GI，不同 World）；② 本仓 reset 仍留极细高光描边；
  ③ 原片 direct 9.48% 暗像素 vs 本仓 1.91%，因本仓台地是逐层实心体素、投影阴影面积小一档。
- 账：**done 115→116 / partial 133→132**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮新姿势（累积第 15 条）：**「慢放/分阶段演示」类页面的验收，要按「状态空间 + 像素台阶」两问分开量** ——
  状态空间证「两个方向各自成立且交替」（每次只动一个数组：贴图改 N 项 / 体积改 0 项），像素台阶证「第 k 轮之后看不出」
  （+10.2 → +0.04 级、tex3→tex6 3142px）。只报「相对变化递减」会被一句「那画面上看得出来吗」问倒。

**下一轮建议（第 137 轮）**：A 类仍空（TOP 表已无裸 A）。首选同组姊妹片 **`1580845127207387137`**（213 帧，"SDF distance in RGB…"），
本轮 82.5% 的 SDF-UV 命中已间接证明「SDF 的 RG=UV」在跑 → 先抽帧判是 A 还是仍卡平均 RGB 口径；
次选 [048] `1769691526924292506`（球面 WFC/BFS 河网整条管线，B 一整轮）；`1580835075629133825`（2.5D 形因子口径）维持 C 不排期。

## 三·135、第 135 轮（A 类仍空，B 取 [010] 组内最后一条：真流式加载 + 块内疏密均匀度）

**本轮实收口（1 组 / 1 条）**：`1151137783785771008`（449 帧 / 18.19fps / 24.7s，
"As promised: an aperiodic infinite deterministic irregular relaxed quadrilateral grid."）**→ done**；
**[010] 组 6/6 片全 done，组已清。**

- 核实先于动手：旧 note 两条「仍缺」= **一条过期 + 一条真缺口**：
  1. 「真流式加载（页面一次最多 19 块）」→ **过期账**（第 15 次同型）：`src/core/infinite.js#createInfiniteStream`（按需 `finalPatch` + `evict`）+
     `infinite-c06.js#streamWindow`（焦点窗口/圈外只生成未松弛拓扑/丢弃远处缓存）+ 页面 `infinite-stream.html`（指针拖焦点、半径滑杆、自动巡游、黑网对偶）
     r56 C06 就落了，`tests/infinite-stream.mjs` / `infinite-c06.mjs` 一直绿 —— 缺的只是**没人从页面上拖过一遍**。
     旧 note 的「19 块」说的是 `grids.html?t=infinite`（`buildInfinite({rings:2})` 窗口版），不是流式页 → `where` 已改指流式页。
  2. 「块内疏密均匀度指标」→ **真缺口**（没有量具），本轮补 `infinite-c06.js#densityStats`。
- 片子本身：`0000–0044` 全空（只有一个十字准星）；`0045` 中央冒出**一块**网格团；`0045–0286` 按块向外长（一次鼓出一整块，块界无折痕），
  黄色焦点方块 + 绿上/红右 gizmo 轴在画面里**游走**，新块总在焦点附近，圈外一圈更暗的细斜对角线（未松弛拓扑）；`0287–0299` 铺满整个视口；
  `0300–0430` 全屏不规则四边形、大小相近朝向各异、**看不出块边界**；`0431–0448` 镜头连续放大，形状与疏密关系不变。
- 本轮补的量具（`densityStats`，只读 `P.pos`，不动任何几何）：面积比 p10/p50/p90、p90÷p10、CV、边长 p50/CV，以及
  **块均值离散 vs 块内平均离散** —— 「块间≈块内」就是「看不出块边界」的可读量。
- 实测（新测 `tests/infinite-stream-browser.cjs`，判据全来自页面读数与真实 canvas 像素）：
  - 首帧 7 块 / 1458 格、接缝 **1.78e-15**、翻折 0、面积比 0.799/0.999/1.189（**1.49×**、CV **0.143**）、边长 CV 0.156。
  - **真指针拖动**焦点 → **(9.24, −3.96)**，累计块拓扑 7 → **45 块**（拖到哪长到哪，不是一次开窗）。
  - 沿 x 走 0→200（每 40 一步）：累计拓扑 **57 / 87 / 119 / 159 / 192 / 224**，缓存恒 **30–37**、丢弃 **20→194**、每步接缝 ≤2.8e-14、翻折 0、
    面积 p90÷p10 1.43–1.49、CV 0.138–0.143 → **缓存不随路程增长**。
  - 半径 4：**1 块 / 210 格**（cached.patches 19）；焦点移到 x=200 仍 1 块，拓扑 129→147、丢弃 129、缓存 18。
  - 半径 14：**19 块 / 3936 格**、面积比 0.67–1.46、p10/p50/p90 **0.80/1.00/1.19（1.48×、CV 0.141）**、边长 CV 0.155、
    **块均值 CV 0.006 vs 块内 0.141**；浅色网格像素 30052–82019；0 console error。
  - **同一口径量两边**（洪水填充「白线围出的格心」，面积中位对齐 ≈156 px²）：原片 0448 **589 格、1.83×、CV 0.216**；
    本仓 **2622 格、2.14×、CV 0.272**。
- 回归：`infinite-c06.mjs` / `infinite-stream.mjs` / `infinite-window.mjs` / `infinite-area-pull.mjs` PASS；
  `tests/r50-page-entries-browser.cjs` **ALL PASS**（grids 平移接缝 781/771/771，max ≤ 7.3e-15）。
- 截图（均 ViewImage 看过）：`infinite-stream-r135-page.png`（面板：19 块/3936 格 + 均匀度三行）、`infinite-stream-r135-full.png`（半径 20 铺满，圈内白网/圈外暗网）、
  `infinite-stream-r135-zoom.png`（放大对齐格子尺寸）、`infinite-r135-native2x.png`（10 关键帧 2×）、`infinite-r135-orig-0448-3x.png` / `infinite-r135-ours-3x.png`。
- **三项如实口径（造型差，不计缺口）**：① 原片彩色记号是三维 gizmo 轴（绿上/红右/另有蓝），本仓只画黄方块 + 两根轴；
  ② 原片圈外未松弛网画成更暗的细斜对角线，本仓画 raws 轮廓；③ 本仓格子大小差比原片大一档（同口径 CV 0.272 vs 0.216、2.14× vs 1.83×，几何口径是 1.48×）。
- 账：**done 114→115 / partial 134→133**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮新姿势（累积第 14 条）：**「块/lod 类机制」的均匀度别用「看着挺均匀」结论** —— 把「块均值离散 ÷ 块内离散」当一个数报出来：
  块均值 CV 0.006 vs 块内 0.141 一句就证明「块边界看不出来」，而「格子大小差多少」再交给 p90÷p10 + 洪水填充同口径量两边。

**下一轮建议（第 136 轮）**：A 类仍空（TOP 表已无裸 A）。首选 **`1580846877855338497`**（41 帧，note 写「完整贴图/体积往返反馈仍缺 · 卡点 A」，
但 `megatexture-gi.js` 已在跑同一往返 → 大概率过期账，0.5 轮可翻）；次选 **[011] 类「模块在只缺 `-browser.cjs`」的组**（先 `grep tests/ 有无 *-browser.cjs`）；
`1579474420749725696`（坡面/模块联合生成）与 `1580845127207387137` / `1580835075629133825`（平均 RGB、2.5D 形因子口径）维持 C 不排期。

## 三·134、第 134 轮（A 类仍空，B 取 [010] 组内最后一条贵的：三张贴图与 mega 往返）

**本轮实收口（1 组 / 1 条）**：`1481661852887265288`（425 帧 / 22.38fps / 18.81s，"Yet another light baker"）**→ done**；
[010] 组内只剩 `1151137783785771008`（真流式加载）一条 partial。

- 核实先于动手：旧 note 两条「仍缺」= **全是过期账**（第 14 次同型）：
  1. 「笔触法线/切线贴图」→ `src/core/paint-normal.js`（r56 迁原版 paintnormal.js：抖动 Voronoi 块、一块一个随机倾角、1–2px 软边、切线空间 RGB）
     + `view-shading.js` 的 `?shade=paintnormal` 早已按主轴平面投影采样并扰动**着色**法线（顶点不动）。
  2. 「SDF 命中 UV / mega 反馈」→ `src/light/megatexture-gi.js`（SDF 的 RG = 最近表面在 mega texture 的 UV、B = 距离；六向光体积对 SDF 球步进、命中按 RG 取纹素，逐轮反弹）+ `megatexture-gi.html` 早已有。
- 片子本身值得记一笔：**三张图像只在顶部 144px 调试条里**，全片没有放大展示 —— 所以「像不像」只能靠条里那点像素，主体（白色素坯岛转台）只能证明「图被用上了」，不能证明算法细节。
- 同一口径量两边（面板按背景色分割后逐像素量）：
  - ① 法线：色桶 ≥100px 的 25 个占 55%、最大块 3442px（20.5%）→ **块宽/图宽 0.15**；本仓 25 块 → **0.20**（1.3×）。块内倾角离散本仓 **1.1°**（一块一倾角）；原片 RGB 反解倾角 p50 88°（比本仓上限 26° 猛得多）。
  - ② SDF：原片 **4 列 × 4 行 = 16 张 y 切片**、纯灰软斑；本仓同形（4 列 y 切片、RG=UV 着色），tile 均值 177–211 / std 18–37 等价非空。
  - ③ 六向 AO：原片是 8×4 左右的**小格图集**（每片 chart 一格），本仓是可切的六向体积 + 六切片（`distance-volume-mixed-ao.png`）。
- 新测 `tests/lightbaker-textures-browser.cjs`（真实 View + 真实页面，判据全来自像素/读数）：
  - ① 冻时间轴后同状态两帧 **噪声 0px**；开/关 `?shade=paintnormal` **差分 233109px（占画面 18%）**、平均 **9.85 级**、最大 45.7 级；关回 **0px**；顶点 49848 与哈希不变。
  - ②③ `megatexture-gi.html`：984 片 chart / 9256 纹素 / 图集 172×164；**SDF-UV 命中精确穿越面 82.5%（69094/83777）**；反弹相对变化 **122.87% → 5.50% → 0.97%**；三张画布 54034 / 7350 / 2737 色，不是空白。
- 回归：`tests/paint-normal.mjs` PASS（sameInChunk 0.937）、`tests/megatexture-gi.mjs` PASS（uvMatch 0.829、relChange 0.9886→0.0428→0.0073→…）、`tests/lightvolume-distance-browser.cjs` PASS（mixed/quad 双网格 SDF 与纯 DDA 最大差 0、ao/sdf/normals 切片 257/592/59074 色、errors []）。
- 截图（均 ViewImage 看过）：`lightbaker-r134-paintnormal-on/-off.png`、`lightbaker-r134-paintnormal-compare.png`（3× 并排：右图墙面出现成片柔和块状朝向变化）、`lightbaker-r134-mega-three-maps.png`、`distance-volume-mixed-ao.png`。
- **页面假账修正**：`lightvolume.html` 顶部原写「尚未复现形变 SDF/mega-texture 反馈」，实际 `megatexture-gi.html` 早在跑 → 改为指向该页（r114/r122 同型：页面提示语本身是过期账）。
- **三项如实口径（形态/近似差，不计缺口）**：① 原片法线图是**网面 UV 图集**（块形跟着 UV 展开走），本仓是世界平面**周期平铺** Voronoi；② SDF 是**体素中心** EDT，不是连续三角网表面 SDF（原片那 16 张切片同为体素体积）；③ AO 是单轴距离近似，不是多射线半球积分。
- 账：**done 113→114 / partial 135→134**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮新姿势（累积第 13 条）：**「片子里的调试图只有几厘米高」时，别去比渲染观感，直接量那张图本身** —— 把调试条按背景色切出来，块数/块宽/图宽比/倾角分布都是可数的数，
  「像不像」立刻变成「0.15 vs 0.20」这种可判的差；主体画面只用来证明「图确实被用上了」。

**下一轮建议（第 135 轮）**：A 类仍空。首选 **[010] 的 `1151137783785771008`**（真流式加载；先 grep `createInfiniteStream` / `infinite-stream.html`，
大概率又是「模块在 + node 测试绿 + 页面没验收」）；次选 **`1580846877855338497`**（41 帧，note 写「完整贴图/体积往返反馈仍缺 · 卡点 A」，但 megatexture-gi 已在跑同一往返 → 很可能也是过期账，0.5 轮可翻）；
`1580845127207387137` / `1580835075629133825` 卡平均 RGB 与 2.5D 形因子口径，维持 C。

## 三·133、第 133 轮（A 类仍空，B 取 [010] 组内最便宜的 `1201179450668441600`：图标工具条接真实命令）

**本轮实收口（1 组 / 1 条）**：`1201179450668441600`（306 帧 / 33.33fps / 9.2s，"Icons!"）**→ done**；
[010] 组内还剩 `1481661852887265288`（体素光照烘焙，美术资产为主）一条 partial。

- 核实先于动手：旧 note 两条「仍缺」= **一条过期 + 一条语义错**：
  1. 「撤销/重做/退出三项的游戏语义要接主管线，单页实验验收不了」→ **过期账**：`game-ui-c06.js`（文件头署本片 ID）里的撤销/重做走的就是
     `app.js` 的真 `undo()/redo()`，工具切换走真 `setTool`；缺的只是**没人从页面上点过一遍**。
  2. **语义错**：第三个灰格被做成「清空城镇」（`pushUndo + world.reset()`），而片中的叉是**退出**（片中三项恒灰 = 不可用）。
- 本轮只改 UI 层（世界/渲染机制一行未动）：`app.js` 挂钩多传 `undoDepth/redoDepth` 两个读数；工具格每格自带底色 + 同色系浅色图形 + 轻微倾斜，
  选中格图形转**纯白**（原先只换底色）；下方三项用 `icon-ink` 的 `DEFAULT_ICONS.undo/redo/close` 描边路径、灰底白图形，**可用态每帧同步真实栈深度**；
  第三格改为**退出**：摘 `#gameui-c06` 并把隐藏的 `#tools/#topright` 还原。
- 实测（`tests/game-ui-icon-commands-browser.cjs`）：3 个工具格底色互不相同、倾斜 -4°(选中)/1.8°/-1.4°、线宽逐个反解 2.012/1.796/2.242；
  选中格图形 `rgb(255,255,255)` + `::after` 三角 10px、未选中无三角且仍有色；三项标签 撤销/重做/退出 全为灰底白描边；
  **初始 `depth 0` → 撤销/重做 disabled=true**（与片中灰一致）；真指针点地：体素 **356→357**、`depth 1`、撤销格亮；点撤销 **357→356**、`depth 0/redo 1`；
  点重做 **356→357**；点工具格 erase → `state.tool=erase`；点叉 → `#gameui-c06` 摘除、`#tools` 回到 `flex`。
- 回归：`tests/game-ui-c06.mjs` PASS（1200 直线 / 28 闭环）、`tests/r50-page-entries-browser.cjs` ALL PASS（等墨量 8 按钮 · 线宽 1.55–2.45 · cv 0.2956→0.1987→0.0369）。
- 截图（均 ViewImage 看过）：`game-ui-icon-r133-page.png`（整页：3 彩格 + 3 灰格 + 白三角 + 右侧倾斜菜单）、`game-ui-icon-r133-bar.png`（工具条近景）、
  `game-ui-icon-r133-compare.png`（原片 0060 左列 3× vs 本仓 3× 并排）。
- **五项如实口径（造型差，不计缺口）**：① 原片图稿（指针/滚筒/漆桶/调色盘+笔，4 个工具格）无源素材，本仓是折线几何 + 3 个工具；
  ② 原片灰格图形是浅灰描边，本仓纯白；③ 倾斜角档位不同；④ 片中"灰"只说明不可用，本仓把不可用绑到真实栈深度；
  ⑤ 工具条**默认仍 `?gameui=1`** —— 默认 HUD `#tools` 有同一套命令（建造/拆除/刷色 + 撤销/重做/回放），换皮肤会连带隐藏 `#topright` 与回放按钮，
  那是 `1260586697538113537` 的取舍，不在本片范围。
- 账：**done 112→113 / partial 136→135**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮新姿势（累积第 12 条）：**「片中灰着的按钮」是最便宜的验收入口** —— 它的灰不是配色，
  而是「不可用」这个状态；把它接到真实栈深度，一条断言就同时证明了「命令是真的」和「形制是对的」。

**下一轮建议（第 134 轮）**：A 类仍空。首选接着吃 **[010] 的 `1481661852887265288`**（425 帧·体素光照烘焙：normals/SDF/六向 AO 都在，
旧 note 只剩「笔触法线贴图 + SDF 命中 UV/mega 反馈」，先 grep `voxel-distance/lightvolume` 判是「入口没量」还是「真美术资产」）；
次选 **[055] `1579474420749725696`** 与 **[040] `1670064751181791233`** 维持 C，不排期。

## 三·132、第 132 轮（A 类仍空，B 取 [047] 组内唯一 partial：门窗 stencil 挖 z-buffer）

**本轮实收口（1 组 / 1 条）**：`1205422438437273601`（390 帧 / 22.727fps / 17.16s，
"For doors and windows, I use som stencil buffer shenanigans to punch holes in the zbuffer."）**→ done**；[047] 组内已无 partial。

- 核实先于动手：旧 note 的两条「仍缺」是**一过期 + 一半过期半真缺口**
  1. 「墙体厚度与洞口侧壁（墙是无限薄的面，近景无洞深）」→ **过期账**：`punchGeometry` 每个洞都出一只**凹洞盒**
     （后墙 + 左右侧壁 + 窗台 + 窗楣，`depth` 默认 0.06）。本仓墙确实是零厚度壳，但洞深由这只盒子提供，不是靠墙本身厚。
  2. 「接 buildings.js 主管线（门窗仍走 archedEntry 贴片）」→ `openingLog` 早在 r56 就由 `buildings.js:198` 产出（240 条 = 236 窗 + 4 门，带 cell/edge/t/y0/y1/width 与墙边 a/b、外法线），
     `attachOpeningPunch` 读的也是 `view.worldMesh.build.openings`；**但 `app.js` 是 `if (params.get('punch'))` —— 默认不接**。
     默认场景里全岛门窗都还是「白十字 + 一整片深蓝」的贴片 → 这是真缺口，且与 r130 的 `UnitShadowBatch.enabled` 同型（wiring 默认关）。
- 本轮只改这一层（机制主线一字未动）：`app.js` 主场景**默认开**、`?punch=0` 关档；顺带把注释里「默认全关」的假账改成实际口径（churchDoors / canalBridges 仍默认关）。
- 实测（新测 `tests/opening-punch-main-browser.cjs`，判据全部来自 GPU **默认帧缓冲** `readPixels`，不看代码「应该有」）：
  - 接线：`stats()` → `openings 240 / doors 4 / depth 0.06`，与 `build.openings` 240（236 窗 + 4 门）逐条对齐；`?punch=0` 时 `rea.punch` 不存在。
  - 整岛 A/B（d=9 / pitch .45）：开/关差分 **6402 px**，其中 **5347 px（83.5%）落在 240 个洞口的投影矩形并集内**、矩形外 1055 px 是洞边 1px 抗锯齿与斜视退化的窗；**同状态两帧噪声 0 px**。
  - 近景单个窗（cell 183 / edge 0，d=2.2，窗投影 53×60 px）：关档窗内 **2244/3158 = 71% 深色**（玻璃板）；开档深色 **0 px**、亮灰侧壁 **1312 px（42%）** —— 窗从「暗贴片」变成「亮着的洞内侧壁」。
  - 视差/洞深：斜看 dy .10/.22/.40，灰侧壁 **1423 → 1711 → 1975**（单调）；洞内残余暗缝质心横移 **31.2 px**，关档同一量只有 **1.1 px**（透视漂移）。
    理论 `depth·tanθ·scale` ≈ 12.6 px，实测 31.2 px ≈ 2.5×，因为暗缝本身只有 10–23 px 宽、随视角被侧壁挤到一侧 → **只作方向性证据，不当精确标定**。
- 回归：`tests/opening-punch-browser.cjs` PASS（punch 透出 1 / decal 0、holePixelsError −0.46%、wallDrift 0、repeatDrift 0）；
  `tests/opening-punch-arch-browser.cjs` PASS（arches 1 / archFloors 2 / lower 1.0000 / upper 0.9999 / shoulder 2838 / leak 0 / areaErr 0.1%）。
- 截图（均 ViewImage 看过）：`opening-punch-main-r132-wide-on/-off.png`（同机位整岛 d=4.0）与 3× 裁切 `-wide-on-zoom.png` / `-wide-off-zoom.png`
  —— **关档窗是白十字 + 一整片深蓝玻璃板；开档窗里是灰蓝色内壁、白十字悬在洞前**；另有 `-near-on/-near-off.png`（d=2.6 近景）。
- **三项如实口径（不计缺口）**：① 洞深固定 0.06 世界单位（≈1/3 格距），原片洞深无可测量口径，属造型参数；
  ② **原片相机始终大致正对立面，全片没有任何强斜视角**，「洞深」在原片像素上只有窗角那一小块灰斜面为证 —— 本轮的视差证据来自本仓渲染，不是原片；
  ③ 凹洞侧壁是纯色（0.62/0.57/0.50 ×0.8–0.9），比原片受主光的侧壁暗一档。
- 账：**done 111→112 / partial 137→136**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮新姿势（累积第 11 条）：**「机制在、测试绿、页面能开」还要再问一句「默认开着吗」** —— 本仓 r56 那批 opt-in 挂钩（`?punch=1`/`?steelFrame=1`/…）
  让「代码里有」与「片子里看得见」之间隔着一个默认值；r130 的 `UnitShadowBatch.enabled=false` 与本轮 `if (params.get('punch'))` 是同一个坑。

**下一轮建议（第 133 轮）**：A 类仍空，按分数往下取 B 一组。首选 **[010] 的续项**（组内还剩 `1481661852887265288`/`1201179450668441600` 两条 partial，
最早记的五条 B 里 ①1551 真流式加载、②navmesh 漏斗接 battle.js、③walk-reach 接生成器默认流程、④texel-owner 接 impostor 烘焙、⑤1201 三项游戏语义；
先按本轮姿势查「opt-in 挂钩 vs 默认值」，②③④ 很可能同样只是默认值/入口问题）；
次选 **[055] `1579474420749725696`** 仍维持 C、**[040] `1670064751181791233`** 建议降 C。

## 三·131、第 131 轮（A 类仍空，B 续取 [051] 组内那两条：北境软影补「盘子在画面上可见」）

**本轮实收口（1 组 / 2 条）**：`821321422140309504`（315 帧 / 33.33fps / 9.45s，无原文）
+ `821680056514781186`（763 帧 / 33.38fps / 22.86s，"By popular demand: Revenge of the Blues!"）**→ 均 done**。

- 两条是同一场北境灰模战斗、同一句缺口，按「一条缺口 → 两条 done」算（第 8 条便宜 done 规律）。
- 本轮只做一件事：把 r130 挂的最后一层「没在画面上确认盘子可见」收掉。r130 的两次机位是**选错了被测对象**——
  它取「周围同伴最多」的单位，那家伙在台地**中段**，相机 dist 5 正好塞进实心柱侧壁；加上没冻时间轴，同状态两帧差分就有 2 万 px。
- 三条一起改（`tests/battle-unit-shadow-browser.cjs`，机制主线一字未动）：
  ① 120ms 定时器钉 `view.target/distance/pitch`（r127 做法：app 会在世界异步生成后再 fit 一次相机）；
  ② 冻时间轴 `v.render = () => orig(0)`，噪声从 2 万 px → **0**；
  ③ 目标改取**楼层最高**的单位（台地顶层上方没有植被/侧壁），`distance 4.0 / pitch 1.25` 俯视；
  另加一支**节点自带的 PNG 差分**（把两张截图 base64 塞回页面用 `OffscreenCanvas` 解码，不引第三方包）。
- 实测：24 片盘面 `minAboveFloor` **min=p50=max=0.008**（排掉「台地实心柱渲染面高于 `floor*L+0.008` 把盘埋掉」的疑点）；
  开/关差分 **9228 px**（bbox 446,397–615,609 正好罩住单位群）、差分处亮度 **144.66 vs 165.73 = 压暗 21.07 级**、最暗点 **38.1 级（22%）**、
  同状态噪声 **0**、开→关→开回到同一画面 **0**；`pieces 52 / multiCell 19`、`drawRange 1077`。
- 截图（均 ViewImage 看过）：`battle-unit-shadow-r131-on/-off/-on2/-on-back.png`、`battle-unit-shadow-r131-compare.png`（左右并排）、
  `battle-unit-shadow-r131-dropmap.png`（压暗热图：**每个单位脚下各一团圆形暗区、相邻两团并成一片**）。
- 看帧补的两处原片事实（3–4× 原尺寸）：frame-0300（8213）残局只剩 4 个橙兵、**没有尸体**，脚下暗区仍比 4 人合起来宽一圈 → 暗斑是单位自带接触影，不是尸体贴片；
  frame-0465（8216）混战区下方台地比同层右侧空地暗，**没人倒下的那半边同样有**；0450–0530 站位在台阶交界的单位，暗区只贴自己那一级踏面。
- 如实口径（造型差，不计缺口）：原片是**纯灰无贴图**灰模，暗斑对比更硬；本仓浅绿地面 + 光照下同 alpha 读数 12%–22%，观感更淡；
  本仓每盘直径 0.24 世界单位（≈ 半个格距），原片暗区约 1.5 倍单位身宽，比例接近但人数多、盘更大更容易一眼看出。
- 回归：`node tests/unit-shadow.mjs` PASS、`node tests/unit-shadow-continuity.mjs` PASS（跨格 468/480 片、楼梯 5/13 片口径不变）。
- 账：**done 109→111 / partial 139→137**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮新姿势（累积第 10 条）：**「拍不到」先怀疑被测对象的落点，不是怀疑机制** —— 同一套机位参数，换一个「楼层最高、上方无遮挡」的单位就从「一片墙」变成「一眼看见盘子」；
  另外**像素 A/B 前必须先把时间轴冻住**（r119 在 k-pow 上踩过，本轮第二次），否则 2 万 px 的植被摆动底噪会把几百 px 的暗盘信号吃掉。

## 三·130、第 130 轮（A 类仍空，B 取 [051] 组内两条同句缺口的片子：北境软影）

**本轮未能收成 done（2 条仍 partial）**：`821321422140309504`（315 帧 / 33.33fps / 9.45s，无原文）
+ `821680056514781186`（763 帧 / 33.38fps / 22.86s，"By popular demand: Revenge of the Blues!"）。

- 两条是同一场北境灰模战斗，旧 note 同一句「暗斑不能单独证明原阴影方法 / 不能认证软影高度或坡面算法」+【卡点·C 算法未公开】。
- 核实（第 10 次命中「note 过期」）：`core/unit-shadow.js`（0.36·h 光向偏移 / 1÷cosθ 坡向拉长 / groundAt 贴地 / measure 表）、
  `life/unit-shadow-batch.js`（跨格拼片 / 楼梯踏面 / groundSampler 射线拟合）、`battle.js:70` 接线全在，r114 还出过整页浏览器验收。
- **真缺口是 wiring**：`UnitShadowBatch.enabled` 默认 `false`，全仓只有 `battle-g3.js:54`（`shadowFit` 调试开关）会置 true
  → 默认战斗一片软盘都不画（探针：24 个活单位 `count=0 / drawRange=0`）。片子里的暗斑是常态存在的。
- 本轮改：`battle.js` 构造里 `unitShadows.enabled` 默认开，`?unitShadows=0` 关档；新测 `tests/battle-unit-shadow-browser.cjs` **PASS**：
  `count 24 = 活单位 24`、盘面全在「自己楼层平面 + 0.008」、离地 0.45 时**光向偏移 0.162 = 0.36·h**（整圆盘 bbox 圆心，方向 cos 对齐）、
  `alpha 0.3 → 0.13125`、20° 人工坡长轴比 **1.06426 ≈ 1/cos20°**、面积比 **1**、`ySpread>0.01` 随坡起伏、`shadowFit` 24/24 走拟合、`?unitShadows=0` → count 0。
  回归 `tests/unit-shadow.mjs` / `tests/unit-shadow-continuity.mjs` 全 PASS。
- **为什么没给 done**：两次机位尝试（`dist 3/pitch 1.0` 钻进云层、`dist 5/pitch 0.42` 钻进台地侧壁）都没把相机钉住
  —— app 每帧重摆相机，`enabled` 开/关两帧截图只差 **8 px**，等于没在画面上亲眼看见盘子。另留一个真实风险：
  台地是实心柱，软盘贴 `floor*L + 0.008`，**形变后的渲染面可能高于该值把盘埋掉**。下轮第一件事是钉机位（120ms 定时器，r127 做法）+ 干净 A/B。
- 账：**done 109→109 / partial 139→139**（两条都没升级，不做假账）；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- 本轮两个新坑（写进 note 也算账）：
  1. **扇三角化把 poly[0] 复用了 n 次 → 直接平均顶点当圆心会偏 r/7 ≈ 0.004**；被格边裁过的盘连面积重心也会偏向留下那块。
     判「整圆盘」要用**包围盒 == 直径**，不是 `pieces==1`（裁过仍可能是 1 块）。
  2. `#draw` 每帧把 `mesh.visible` 重写成 `count>0` → 只翻 `visible` 截 A/B 图，下一帧就被冲回去（第一版两张图只差 26 px 就是这个骗的）。
     要切就切 `enabled`。

## 三·129、第 129 轮（A 类仍空，按分数往后取两组各一片：后院道具 / 庭院小径）

**本轮实收口（2 组 / 2 条）**：`1205416648397721601`（261 帧 / 10.0fps / 26.1s，"New prop placement system! …"）
+ `1290997501332525056`（187 帧 / 29.82fps / 6.27s，"… I added some garden paths."）**→ 均 done**。

- 两条都不在 TOP 1–18 里（TOP 全 ✔ 后按分数往后取），且都是 r56 那批「新建模块 + node 测试 + 留了页面」留下的旧账：
  **note 里的最后一句「仍缺」都是过期账**（r121–r128 同型，第 9 次命中）。
- `1205` 核实：`core/opening-footprint.js#placeProps`（凸格贪心 + SAT 不重叠 + std 刚性正框 + 障碍预占）早在 r53，
  `buildings.js:589–604` 用 `world.yardProps` 接到**真实后院格**、`yard-prop-art-r56.js` 按同一 footprint 画桌/箱/盆；
  note 记的「完整家具贪心摆放仍缺」是把「机制在、页面没量过」写成了缺机制。
- `1290` 核实：`build/garden-plots-c07.js` 的 `planGardenC07`（门表 → 院子门格 → 中心 hub → BFS 树）+ `drawGardenCellC07`
  （条宽 `0.18·rc` 双层窄石板、hub 双层圆环 + 石台 + 装饰、草地块 `partitionPlots` + 石沿）正是 note 记的三件「仍待补」。
- 本轮补的（机制主线都没动，只补页面上可量的东西）：
  ① `openings-r56.html` 加只读探针 `window.r56propProbe()` —— 不读 build 日志，直接拿 placeProps 的 footprint 逐对 SAT、
  逐角量到格边余量、量格歪斜角与框直角偏差，并**只改 `yardPropTries` 重跑同一 World** 量饱和曲线，门窗另量「框水平边与墙边夹角」+ 两个反向对照；
  ② `buildings.js` 的 build 结果加 `gardenC07` 只读台账（stats/hubs/doors/plots/links/paths，零行为变化）；
  ③ `garden.html` 顶部提示语里「未复现…石板宽度和中心雕塑」是假账（r114 教训），换成 C07 的真实口径。
- 实测：
  - 道具（`?scene=town&grid=mixed&seed=3&flags=yardProps,yardPropArt`）：5 格后院 **32 件 / 123 对逐对 SAT 重叠 0**、与树冠障碍重叠 0、角到格边余量 **0.02158**；
    饱和曲线（tries 20/60/120/300）**12 / 24 / 32 / 39**，覆盖率 **0.094 / 0.177 / 0.213 / 0.255**，**每个预算下重叠都是 0**；
    后院 5 格全斜（最大内角偏差 **45.49°**）而每个框 **frameDevMax = 0**；**263 道门窗全在斜格上**（最大 47.12°），框水平边与墙边夹角 **0°**、直角偏差 **0°**，
    反向对照 89.84°（按格子首边斜基）/ 21.801°（横向错切 40% 高）；道具三种都在 `{crate 13, table 4, planter 15}`；
    像素 A/B 噪声 **0**、关道具 12246px、关美术 11609px。
  - 小径（`index.html?scene=town&grid=quad&c07=gardenplots`）：`doorPaths 1 / fallbackPaths 0 / plots 2`；门格 1/1 落在小径上且**各有石板条出到门外**；
    从 hub 走满 **3/3** 小径格；`build.pathCells` 就是门优先路径；条宽 **0.36·rc**（rc 0.1567–0.2589）；草地块 2 块 9 格；
    关开关退回 PCA 端点方案 **7 格**（**4 格只在旧方案**）、噪声 **0**、差分 814px（近景 158415px）；
    混合网格无门院子：`fallbackPaths 1`、回退 **8 格**不消失。
- 新测：`tests/prop-placement-greedy-browser.cjs`、`tests/garden-paths-door-first-browser.cjs`；回归 `prop-frame.mjs` / `opening-footprint.mjs` /
  `openings-c05c-r56.mjs` / `c07-look.mjs` / `garden-browser.cjs` / `garden-paths.mjs` 全 PASS；0 console error。
- 截图（均 ViewImage 看过）：`prop-placement-r129-yards.png`（草坪块内木箱 + 白桌面桌 + 盆栽，互不叠压）、`prop-placement-r129-town.png`（斜墙窗仍是正框）、
  `garden-c07-r129-quad.png`（中心圆台 + 装饰 + 窄石板条 + 石沿草坪）、`garden-c07-r129-mixed.png`（回退）、两张 `-off` 对照。
- **如实口径（造型差，不计缺口）**：道具本仓是木箱/桌/盆栽（原片是长凳/椅/灯/花盆，原版道具美术未迁），院子只有 5 格、没有「沿墙一长排长凳」；
  中心装饰是石台 + 圆冠灌木（原片是石球），town 场景只 1 个院子 3 格小径。
- 账：**done 107→109 / partial 141→139**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 130 轮）**：A 类仍空，继续按分数往后取 B 一组。
首选 **[051] 的 `821321422140309504` / `821680056514781186`**（先 `ls src/** | grep -i ribbon` —— 本轮再次确认本仓仍**没有任何 `*ribbon*` 模块**，r102 的判法是对的；
两条 note 都是「卡点·C 算法未公开」，要动就是新建整组，先判值不值得）；
次选 **[047] `1205422438437273601`**（高拱龛墙厚侧壁 + 接 buildings.js，D 性质）；
**[055] `1579474420749725696`** 维持 C。
本轮新姿势（可复用第 9 条）：**note 的最后一句「仍缺 X」隔了几十轮还没动，先 grep「X 的关键词」而不是 grep 片 ID 的模块名** ——
两轮都是靠 `placeProps` / `planGardenC07` 这两个**函数名**在 5 分钟内翻掉的。

## 三·128、第 128 轮（A 类仍空，B 按分数取重心坐标组：9745 两片一并收口）

**本轮实收口（1 组 / 2 条）**：`974564862729838592`（478 帧 / 32.19fps / 14.85s，"pedagogical gizmos for my GDC microtalk … Barycentric Coordinates"）
+ `974579499802202113`（815 帧 / 29.24fps / 27.87s，"1 subtraction and 1 dot product (if you've precalculated some nice vectors)"）**→ 均 done**。

- 这一组不在 TOP 1–18 里（TOP 全 ✔ 后按分数往后取）。两条片子**共用一句话的缺口**「3D 原 gizmo 未完整迁移」（挂自 r56），按"一条缺口 → 两条 done"算收益。
- 核实先于动手：`src/core/spatial.js#baryPrep3` 早就是**任意朝向平面**的三维版（对偶向量 + `normal` / `distance()` / `ops{1 减,1 点积/坐标}` / 退化 flag），
  `src/world/bary-gizmo.js` + `bary-gizmo.html` r56 C04 就已经在真实 World 的一格扇三角上叠了 gizmo，node 测试 `tests/barycentric-3d.mjs` 也是绿的
  —— 又是「模块在 + node 测试绿 + 页面能开，没人从页面量过」（r121–r127 同型），判 A 性质、组分数归 B。
- 本轮看帧补出来的三件事（原片 3× 原尺寸看的）：① 光标**一直压在白球上** → 是实时拖拽，不是预演动画；② 球能**被拖离三角面悬在空中**（815 那条 0445 帧最典型）；
  ③ 三角形本身会被拖**拉窄/张开**；三角形三条边是**白色加粗**的（周围是黑细线三角网）。
- 本轮补的（机制主线没动）：`bary-gizmo.js` 加 `attach(canvas)` 真指针拖拽（抓球反解 (u,v) / 抓第三顶点改 spread / **Shift+拖球沿法线抬 h**，
  轴向拖拽用"射线—轴线最近点"，拿"垂直视线的平面"截会得到位移恒 0）、`params()/state()/triArea()` 只读面 + `dragStats` 台账、
  三角形边改**细长盒子**画（WebGL 里 linewidth 恒 1px，原片白边更粗）、`pickGizmoCell` 按"周边 2 圈最高点最低"选空旷格；
  `bary-gizmo.html` 补背景三角网（按真实格扇三角画，`?wire=0` 关）、机位钉住（世界异步生成后 app 会再 fit 相机）、`?hud=0` 清屏、iframe 缓存命中时的启动竞态修复。
- 实测（新测 `tests/bary-gizmo-3d-browser.cjs`，**27/27 PASS**）：Σw=1（1.1e-16）、与 Cramer 差 **1.1e-16**、`|P−平面| = h`、投影点 Q 到平面 **0**；
  真拖球到 (0.72,0.14) → u=**0.72** v=**0.14**（7 次 move）；拖到三角形外 → `inside=false`、w=[0.87,**−0.22**,0.35]；
  拖第三顶点 → spread **1→1.400**、面积比 **1.39996**（**线性**，顶点沿 A–B 中线走，与 AB 平行那段不贡献面积 —— 不是平方）；Shift 抬升 h +>0.1 且 u/v 不变；
  像素 A/B（gizmo 开/关，同帧两次渲染）噪声 **0**、差分 **2969px**；0 console error。回归 `barycentric-3d.mjs` / `c04-bn-world.mjs` PASS。
- 截图（均 ViewImage 看过）：`bary-gizmo-r128-inside.png`（球在三角形内）、`-outside.png`（越界 + 红顶点球变大）、`-vertex.png`（三角形张开）、`-lifted.png`（球悬空 + 长白竖线连到投影点）。
- **三项如实口径（造型差，不计缺口）**：① 本仓地形是彩色（草地/沙滩）+ 旁边有建筑，原片是无贴图灰模；② 本仓只让第三个顶点沿中线拖（另两顶点钉在网格顶点上），原片三顶点自由拖；
  ③ 背景三角网只画同高格半径 6.5 内的扇三角，不是全岛全量。
- 账：**done 105→107 / partial 143→141**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 129 轮）**：TOP 1–18 已全 ✔，继续按分数往后取 B 一组。首选 **[051] 的 `821321422140309504` / `821680056514781186`**
（先 `ls src/** | grep -i ribbon` 核 navribbon —— r102 判"模块不存在"、本仓至今确实没有 `*ribbon*`，要新建就是整组一轮；两条 note 又都写着"卡点·C 算法未公开"，先判值不值得动）；
次选 **[047] `1205422438437273601`**（模板挖洞已实现并有 `tests/opening-punch-arch-browser.cjs`，残留是"墙厚侧壁 + 接 buildings.js 主管线"，是 D 性质）；
**[055] `1579474420749725696`** 维持 C。
本轮新姿势（可复用第 8 条）：**"一条缺口挂两片"的组，成本按一条算** —— 本轮 1293 帧两条片子只花了"给一个已有页面补真指针 + 一支浏览器验收"的钱。

## 三·127、第 127 轮（A 类仍空，B 按分数取 [029]：飞岛飞行镇）

**本轮实收口（1 组 / 1 条 = [029] 组内唯一 partial）**：`1313837640366596096`（315 帧 / 33.23fps / 9.48s）"You can now build flying towns (if you find any of the perfect loops…)" **→ done**。

- 核实先于动手：旧 note 三条「仍缺」→ 一条**过期**（建筑随岛抬升：`liftColumns` 本来就是整列抬）、
  一条**形制错**（「白色蝶形小构件」是把 4 片桨叶误读成两片小方板）、一条**本片不存在**（飞行操控：315 帧纯转台，无起飞/平移/悬停，也无操控轨迹）。
  这就是 r117 的「有没有 / 像不像」两问：前两问 grep 就有，第三问必须把关键帧放大到数得清笔画。
- 3× 裁切看到的三件原片事实（本轮据此改形制）：
  1. **腿不是细杆**：frame-0060 是**锥形柱 + 逐柱两条 45° 斜杆**（树根/马凳形），柱脚水面各一圈白涟漪（直径≈船壳宽 1/8）；
  2. **船壳三层**：亮黄鼓边带（带一排深色小方窗）+ 上沿一条**红舷缘** + 深灰楔形底，底部还套一圈**深灰格构桁架**（摇篮）；
  3. **外沿构件**：frame-0300 是**黄色短舱 + 4 片白色桨叶十字张开**（像小螺旋桨），沿船壳等弧长布点，同侧可见 3 个。
- 本轮改的四处（`src/world/flying-town-c06.js`，机制主线未动）：
  `hullSkin(poly,{y0,bandH,rimH,portholeEvery})` 沿环生成鼓边带/舷缘/舷窗（舷窗按**整圈弧长**布点 —— 逐边取模在 0.27 长的短边上一个都不出，第一版就踩了这个坑）；
  `propSlots(legs,2)` 每两根腿一个桨位（黄锥短舱 + 4 片桨叶，全 `InstancedMesh`）；`legBraces` 每腿两条斜撑；相邻腿之间一榀摇篮（下弦+上弦+斜撑）。
  另加可读面：`liftColumns(...,out)` 台账 `{columns,blocks,rocks}`、`parts{...}`、`propPositions/legPositions`、`setParts()` 做像素 A/B。
- 实测（新测 `tests/flying-town-c06-browser.cjs`，主场景 `index.html?flying=1`，不读日志）：
  环内 **474** 格、`moved 516 = 建筑 116 + 岩石 400`；腿 **56** / 斜撑 **112**（2×）/ 桨位 **28** / 桨叶 **112**（4×）/ 舷窗 **99** /
  鼓边带 **268** 三角 + 舷缘 **268** 三角 / 摇篮 56 榀 168 杆；鼓边带高 **0.42 = min(0.42, 0.45×船壳厚 1.2)**；
  整列抬升数据面：1–3 层全空、最低实心层 **4 = lift+1**、建筑体素全在 ≥6 层；
  像素 A/B（冻时间轴）：同状态噪声 **0 px**、关桨叶白像素 **2103 → 503**、黄短舱像素同步减少、开/关差分 **11670 px**；0 console error。
- 截图（均 ViewImage 看过）：`flying-town-r127-hull.png`（船壳近景：黄带 + 红舷缘 + 舷窗 + 白桨叶黄短舱 + 带斜撑腿）、
  `flying-town-r127-props-off.png`（同机位关桨叶对照）、`flying-town-r127-wide.png`（全景：左半片悬空带腿群涟漪、右半片仍在原位）。
- **两项如实口径（造型差，不计缺口）**：① 船壳黄带上原片有横向板缝 + 一圈小铆钉，本仓没做；② 抬升后环边露出一圈岩层侧壁，比原片「草地直接压到黄带」厚一档。
- 回归：`node tests/flying-town-c06.mjs` **PASS**（11 腿 / 22 撑 / 6 桨位 / 24 桨叶 / 19 舷窗）；`node tests/loop-lift.mjs` PASS（326 断言不变）。
- 账：**done 104→105 / partial 144→143**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 128 轮）**：TOP 1–18 已全 ✔，继续按分数往后取 B 一组。
首选 **[051] 的 `821321422140309504` / `827215002448846848` 前先核 navribbon**（r102 判「模块不存在」，但 r124/r127 两次证明 `where` 会写假账，先 `ls src/** | grep -i ribbon` 再定）；
次选 **[047] 剩 `1205422438437273601`**（高拱龛墙厚侧壁 + 接 buildings.js）、**[055] `1579474420749725696`** 维持 C。
本轮新姿势（可复用）：**判「缺件」前先量两边的「件数」** —— 原片同侧 3 个桨位、4 片桨叶，本仓旧实现是「每腿一组两片小方板」；
把「构件是什么形状」拆成可数的量（桨叶数/斜撑数/舷窗数/带三角数）之后，形制差当场变成可改的清单，而不是一句「看不清」。

## 三·126、第 126 轮（A 类仍空，B 取 [050] 最后一条 partial：不规则三角底图）

**本轮实收口（1 组 / 1 条 = [050] 2/2 片全清）**：`1447496205282549761`（383 帧 / 9.506fps / 40.29s）"The base graph is just a humble irregular triangle grid" **→ done**。

- 核实先于动手：note 从第 56 批挂到 r125 都是同一句「完整软坡/河道/预制 tile 生成仍未覆盖，本批仅学习审核」。
  四张联系表逐格看过，画面只有三种状态反复切换：**完成岛 ↔ 纯白线底图 ↔ 带高度的线框**；
  0349–0382 的全岛长镜里白格线**越过岛体范围继续画在深色底上** —— 「岛长在这张网上」的硬证据。
  **本片没有房子、没有模块、没有预制 tile**（0349+ 全岛只有地形与植被）→ note 里那半句「预制 tile」在这条片子里根本不存在。
- 底图口径（0020 原尺寸 + 3× 裁切）：整张网**只有三角格**，但**大小不一**（同一行里既有小三角，也有拼掉一条横边后的大三角），
  左上有 1 格是四边格**被一条对角线切成两片**，轮廓是七/八边锯齿，顶点不在水平线上。
- 本轮补的是**页面入口**（真缺的那一层）：
  1. `grids.html` 新增 `?kind=tri|square|rhombi|mixed`、`?wire=1`（只画格线，深底白线 = 原片那种底图）、
     `?tri2=1`（四边格沿 pts[0]–pts[2] 一条对角线切两片）+ `gridLab.kindsReport`（格型 / 顶点共用 / Euler / 面积离散度 / 对角线数 / 切完的三角数）；
     两个开关也做成可点按钮。原来这页只能看填色格、也无法深链到某一种底图。
  2. `terrain-r55.html` 的 `grid` 参数原来只透传 `quad|mixed` → **三角底图上根本跑不了软坡/河道**；现在接受 `tri|hex`，
     `__r55` 台账加 `gridSides/cells/riverCells/riverReaches/riverMouths/land/levelCount/softTops`。
- 实测（新测 `tests/tri-base-graph-browser.cjs`，**19/19 PASS**）：mixed 三角化 331 格 = 176 三角 + 155 四边 → **486 三角**、
  **对角线 155 == 四边格 155**、面积 CV **0.4165**（0.2416–1.3988，5.79×）、V−E+F=1；纯三角对照组 486 格全 3 边、面积 CV **0**；
  `?grid=tri` 1944 格全三角、陆地 **576** 格 / **10** 层、河道 27 格 2 条、格线段 1625 / 576 陆地格 = **2.821**（与 r121 同口径）；
  r55 三角底图：软坡面 **36.4** vs 墙面 **211.8**（关软坡 0 / 215.4）、河道 **52** 格 2 条 **7** 口、湖 **6** 个 51 格、缓坡陡边 **118→91**、0 console error。
- **同一口径量两边**（洪水填充把格线围出的封闭区域当格，量面积与 P²/A）：原片 0020 = **136 格全三角**、面积 p10/p90 **287/592px（2.06×）**、
  P²/A p10–p90 **35.6–39.7**；本仓 mixed+tri2 = 311 格全三角、p10–p90 **35.1–66.8**（有细长三角）；本仓纯 tri = 254 格、**35.2–36.6**。
- **两项如实口径（不计缺口）**：① 本仓不规则底图的格子比原片更瘦长（P²/A 上到 66.8，原片只到 39.7）；
  ② 本仓大小差更大（CV 0.4165 / 5.79× vs 原片 2.06×，原片那份还含透视）—— 同是「不规则三角网」，造型差一档。
- 回归：`tests/grid-kinds-c08.mjs` **PASS**（hex 271 / square 961 / tri 1944 全 3 边、land 576）；`tests/grid-kinds-browser.cjs` **EXIT 0**。
- 截图（均 ViewImage 看过）：`tri-base-graph-mixed.png`（不规则底图三角化：深底白线、全三角、大小不一、锯齿轮廓）、
  `tri-base-graph-tri.png`（规则三角格对照组）、`tri-island-r126.png`（`?grid=tri` 的岛，白格线越出岛体）、
  `tri-soft-river-r126.png`（三角底图 + 连续软坡 + 河道分叉 + 跌水 + 6 个湖）。
- 账：**done 103→104 / partial 145→144**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 127 轮）**：TOP 1–18 全部 ✔，从第 19 名往后按分数取 B。首选 **[046]/[048]/[052] 已清**，
按 `next` 顺序挑 **`1313837640366596096`（飞岛：飞行操控状态机 + 船壳蝶形构件 + 抬升后侧壁分层）** —— 先
`grep -rn "island-flight\|flying\|liftIsland" src/ *.html` 判 A/B（`src/world/flying-town-c06.js` 已在，大概率又是「模块在只缺页面验收」）。
第 126 轮新姿势可复用：**判「note 里的缺口」前先把片子里的三种状态分开数** —— 本片 note 挂了几十轮的「预制 tile」，
全片 0349–0382 一个 tile 都没有；「软坡/河道」是真存在但不是缺（模块 + 页面入口都能跑），缺的只是入口那一层。

## 三·125、第 125 轮（A 类仍空，B 按分数取 [041] 最后一条 partial：环带邻接图）

**本轮实收口（1 组 / 1 条 = [041] 可收的 2/2 片全清，剩 1459 定案 C）**：`1490068909042642944`（427 帧 / 24.37fps / 17.5s）"Late night cryptic graph tweet" **→ done**。

- 核实先于动手：这条从第 116 轮起被写成「C 性质、别再排期」，理由是「颜色到底是根分支还是连通分量无法证」。
  实际机制早在 `src/core/graph-bands-c08.js`（r56 C08，**文件头署本片 ID**：`findBridges` 迭代 Tarjan / `twoEdgeComponents` / `bandedGraph` / `bfsLayers`）
  与 `graph-bands-c08.html`（极坐标网 + 12 放射线 + 72 刻度 + 中心外扩搜索 + 按环带上色）里，**只出了 node 测试 `tests/graph-bands-c08.mjs`，没有 `-browser.cjs`**
  —— 与 r121/r122/r123/r124 同型：不是 C，是「模块在 + node 测试绿 + 页面能开，没人从页面量过」。
- 本轮的办法不是继续猜语义，而是**同一口径量两边**（片子终帧 + 本仓渲染）：
  1. 终帧 0426 按色相分桶再做极坐标统计（掩码 s>0.35、v>0.42、1457px、质心 319.3/323.0）：
     蓝（色相 210–225°）**n=891，半径 p10 67 / p50 83 / p90 100px，命中 36/36 个 10° 扇区**；
     分桶一致率 **按半径 27.6% vs 按角度 18.6%** → 颜色是**半径（环带）**的函数，不是**角度（根分支扇区）**的函数。
     「颜色=根的第几个分支」当场否掉；「=连通分量」也不对（带间 4 根辐条彼此并行，单根不是真桥）。
  2. 3× 裁切东向带间缝：蓝带与品红带之间**只有 1 根边**跨越，该边两端点（橄榄色）空心圈**明显大于带内节点**；北向辐条顶端悬挂点同样放大
     → 节点半径编码「辐条端点/高度数」，本仓已按同规则两档（4.6 / 2.6）。
  3. 外圈短刻度线 ↔ 页面 12 放射线 + 72 刻度。
- 本轮只加读数/几何、不动机制：`window.graphBandsC08` 增 `geom{ox,oy,sc,R}` / `ticks` / `radialLines` / `hues` / `regionBands` / `bandMeans`
  （要按半径/角度分开量色相，先得知道圆心与尺度）。新测 `tests/graph-bands-c08-browser.cjs`。
- 实测（`tests/graph-bands-c08-browser.cjs`）：与模块真值**独立重算逐项一致** —— 节点 **462** / 边 **606** / 辐条 **16**（3 个带间 × 4 + 4 悬挂）/
  Tarjan 桥 **31** / 区域 **180·154·101·23 + 4×1** / BFS **22** 层；外伸悬挂 4 根全是单边桥、带间 12 根都不是桥（并行）；
  四条带均半径 **0.91 / 2.82 / 5.00 / 6.89**（悬挂带 8.13）递增、`regionBands=[2,3,1,0]` 区域→带单值；
  本仓渲染色相 青 1079（r 16–54）/ 蓝 5220（r 102–146）/ 品红 8713（r 191–241）**各 36/36 扇区**、蓝与品红径向量程不交叠（p10 191 > p90 146）；
  搜索态（`?t=0.45`）`searchK 10/22` 层 < 定稿 23 层、红 **1350** + 黄 **1695**px、冷色 **19**；换种子（`?seed=7`）462→**466** 节点仍 4 带；**0 console error**。
- 回归：`tests/graph-bands-c08.mjs` PASS（462 节点 / 区域 180·154·101·23 / 桥 31 / 22 层）、`tests/graph-layout.mjs` PASS（七项口径不变）。
- 截图（均 ViewImage 看过）：`graph-bands-c08-final.png`（青中心 + 蓝 + 品红 + 黄外环、4 根辐条带悬挂、极坐标网与刻度）、
  `graph-bands-c08-search.png`（10/22 层：黄环前沿 + 4 根辐条外端红段、其余浅灰）。
- **三项如实口径（不计缺口）**：① 原片每条环带是 **2–3 格厚**的三角化条带，本仓按半径分数切、**1 格厚**（带内 r 跨度 2.10–3.46）—— 造型差；
  ② 原片搜索前沿是贴中心的紧凑环，本仓 BFS 沿 4 根长辐条会「一步跳一层」，红色因此落在辐条外端；
  ③ 颜色口径**不要**写成「2-边连通分量」（全图 31 根真桥里只有 4 根是外伸悬挂边），页面写的是「切掉带间辐条后的区域」，与原片观感一致。
- 账：**done 102→103 / partial 146→145**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 126 轮）**：

1. TOP 表 1–18 现在**全部 ✔**（[041] 是最后一个部分收口），下一轮从第 19 名往后按分数取 B。首选 **[050] `1447496205282549761`**（完整软坡/河道/预制 tile，生成器级，整一轮）——
   先 `grep -rn "softSlope\|riverChannel\|prefabTile" src/ *.html` 判「模块在只缺验收」还是真缺。
2. **本轮新姿势（第五条便宜 done 规律）**：被判成「语义不可证 → C」的条目，先做一次**同一口径量两边**（片子终帧像素 + 本仓渲染），
   能用数说清就别标 C。r116 那次「3× 放大仍无法区分分支/分量」是**只看画面**，本轮加了「按半径/角度分桶的一致率」就一句话破了。
3. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码；判 A/B 时顺手 `grep tests/ -l "<批次>"` 看有没有 `-browser.cjs`。

## 三·124、第 124 轮（A 类仍空，B 按分数取 [046] 唯一剩余 partial：不规则网格 3D 等值面）

**本轮实收口（1 组 / 1 条 = 组内 2/2 partial 片全清）**：`1163836000688365571`（353 帧 / 9.68fps / 35.52s）"Basic marching cubes on my funky grid" **→ done**。

- 核实先于动手：`where` 写着「src/core/contour.js（2D marching squares）· contour.html；**缺 src/core/ 下 3D 等值面模块**」，
  note 连着记了几轮「缺 3D 256 情形查表 + 顶点焊接 + 生长动画」。实际情况是**过期账**：
  `src/core/marching-cubes.js` 是第 56 批 C06 建的，**文件头第一行就署了本片 ID** ——
  做法是「每格 × 每层当不规则棱柱，对每个面从体外看逆时针走一圈，外→内记『进』、内→外记『出』，每段连续内部角点出一条进→出线段」，
  等价于带面歧义规则的 marching cubes，**不需要 256 表**；交点按「顶点 id + 层」做边键**全局焊接**，插值走规范顺序 → 相邻格算出同一个点。
  `marching-cubes.html?mode=cubes|slab` 与 node 测试 `tests/marching-cubes-c06.mjs` 也都在，**只缺浏览器验收**（与 r111/r120/r121/r122/r123 同型）。
- 本轮真改的三处（都不改机制）：
  1. 页面加 `window.marchReview.mesh()` 几何探针（等值面顶点/索引 + 本网格格角 xz + 各层 y）：原来只吐三角数/体积，测试没法逐点对账「面只在格边上」；
  2. 页面加**表面三角剖分边线层**（`?edges=0` 关）：片子实体表面一直叠着更深的剖分线，原来页面只有平色块 —— 这是「像不像」那问（r117 的两问法）；
  3. 模块返 `vertexKinds`（1=格边真实交点 / 0=环扇形三角化补的中心点）与 `fanCenters`：长环扇形三角化会补一个内部中心点，它本来就不在格边上。
     第一版没区分 → 726 个顶点被判成「偏离格边，最大 0.385」，补上类别后偏离归零、node 测试前后同一结果（零行为变化）。
- 实测（`tests/marching-cubes-browser.cjs`）：cubes 634 格 × 5 层 / 实心角点 420 → **3716 三角 / 1832 顶点**（verts÷tris **0.493**，
  非索引口径本该 11148 → 共享交点确实焊成一个点）、涉及 1038 个格层；`closed` / 边界边 **0** / 非流形 **0** / 有符号体积 **+47.885**（法向朝外）；
  **交点 1106 个全部落在格边**（604 落到层高平面 + 502 落到竖边，偏离 **0**）；
  闭合壳 **V−E+F = −26 → genus 14**，即整块实体上有 14 条可穿透隧道 —— 片子里那些能看穿的拱洞；
  朝下（n_y<−0.85）的面落在 **13 个不同层高** → 底面是阶梯，不是一块平底；
  生长 t=0.02/0.15/0.35/0.60/0.85/1 → k 8/63/147/252/357/420、三角 **104→656→1316→2264→3164→3716**、体积 **0.362→47.885**，每档闭合、单调不减；
  像素 A/B：空场（420 角点全灭）**红 0 px** → 满场 **152226 px**，同状态两帧噪声 **0 px**；
  slab：72 格 / 672 三角 / **竖墙 120 + 水平盖 552 + 斜面 0** / 板厚 0.46−0.01 = **0.45 = levelHeight** / 体积 30.342 / 0 console error。
- 回归（模块只加字段）：`tests/marching-cubes-c06.mjs` **PASS**，前后同结果 `{"frames":12,"slabTris":776,"slabVol":18.634}`。
- 截图（均 ViewImage 看过）：`march-cubes-cubes-t1.png`（红实体 + 表面剖分线 + 底网不规则四边格 + 多处拱洞，读数 3716 三角/1832 顶点/体积 47.89）、
  `march-cubes-cubes-t035.png`（147/420 只长出右半边，1316 三角/体积 15.37，对应片中 0100 附近中途态）、
  `march-cubes-empty.png`（0/420、0 三角、只剩裸网格，A/B 对照帧）、`march-cubes-slab-t1.png`（深蓝灰厚板：侧壁竖直、顶面平、边缘顺区域四边格切）。
- **两项如实口径（不计缺口）**：① 原片左侧有个**编辑器光标 gizmo**（0100 帧左中红方框 + 绿箭头），本仓页面没有，属编辑器交互；
  ② 本仓生长场 `growthOrder` 是本地确定性程序，团块比原片更胖，原片生长手法未公开 —— 造型差，不是机制缺。
- 账：**done 101→102 / partial 147→146**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 125 轮）**：

1. **[041] 只剩 `1490068909042642944`**（`graph-layout.js` 的 `radialLayout/adjacencyComponents` 已在，note 卡「颜色=根分支还是连通分量」「极坐标刻度」）—— 先 grep + 看帧再判 A/B/C，
   很可能同型：机制在、只缺页面读数；判不动就直接标 C（r116 的教训：挂三轮的"不可证"先放大帧再定）。
2. **[050] `1447496205282549761`** 完整软坡/河道/预制 tile 是生成器级，整一轮；[041] `1459169210752507904`（补丁级刚性，族向 relax 已试错，别重试）与 [055] `1579474420749725696` 维持 C。
3. 便宜 done 的通用姿势：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。**本轮新加两条**：
   `data.js` 的 `where` 写「缺 src/x 模块」时先 `ls src/**` 再信它（r56 那批「新建模块 + node 测试 + 留页面」的活儿留了大量这种假账）；
   **`?still` 这类布尔参数必须写值**（`&still=1`）—— `&still` 是空串 → falsy，相机仍在转，同状态两帧差分 3.8 万 px 的"噪声"其实是转镜。

> 规律（第 124 轮补一条）：**`where`/`note` 是账，不是事实** —— 本轮 `where` 直接写「缺 src/core/ 下 3D 等值面模块」，而那个模块就是 r56 为本片建的、
> 文件头还署了本片 ID。判 A/B 的第一步永远是 `ls src/**` + `grep 片 ID`，不要照着 note 去"新建"一遍已经有了的东西。

## 三·123、第 123 轮（A 类仍空，B 按分数取 [056]：拱券楔石/净空 + 任意塔基全局楼层线）

**本轮实收口（1 组 / 2 条 = 组内全清）**：`806904557502464000`（123 帧 / 10.08fps / 12.20s）与 `802496920790777856`（292 帧 / 7.09fps / 41.20s）**两条一并 → done**。

- 核实先于动手：两条的 `note` 是**同一句话**「楔石/完整桥构仍缺」，从 r56 挂到 r122。grep + Read 下来机制都在：
  - `src/build/canal-bridge-r56.js`（r56 C05·C，**文件头直接署了两条片子的 ID**）：`canalBridgeAxis`（桥格判定）/`canalArchParams`（矢高 ≤ 压顶下沿 − 一圈楔石）/`quayProfile`（与 plinth 同一组外鼓 rows）/`canalBridgeFace`（桥台 + 拱上三角墙 + 压顶红带 + `archVoussoirs` 楔石环 + 键石 + 拱腹条带 + 拱下净空），`buildings.js:117` 一句话接管该面基座，`app.js ?canalBridges=1` 是入口。
  - 拱券本体在 `src/core/arch-profile.js`：`archVoussoirs`（等椭圆参数角布楔石、法向外推、奇数块才有居中键石）+ `measureArch`（接缝间隙/重叠/长宽比/净空）。
  - 「任意塔基的全局楼层线」在 `src/core/arch-floor-budget.js`：`archFloorBudget({base,floor,storey})` 从**实际楼层**算 crown=base−slab、spring=floor，`buildings.js:474` 每个悬空段都走它，`fine-portals.js`/`navgraph.js` 同源。
  - 缺的只是**页面运行验收**（与 r111/r120/r121/r122 同型：只出 node 测试 `openings-c05c-r56.mjs`，没有 `-browser.cjs`）。
- 本轮补的两件：
  1. `openings-r56.html` 新增 `window.r56bridgeProbe(k)`：**不读日志**，直接遍历 `worldMesh.geometry` 的 position/color，把三角重心换算成开口面的 (s, y, 出面距) 后分类 —— 楔石环（`K.frame` 近白，色和 >1.8）、键石（`K.stoneDark`，色和 <0.62）、拱腹（两面对穿、拱顶以下的 stoneDark 条带）；再沿水流轴从本面外 0.35 打一条 Möller–Trumbore 射线量「拱下通不通」。关掉开关后 `recs` 为空，用上一次记下的同一格同一面继续量 → 真正的 A/B。
  2. 新测 `tests/canal-bridge-keystone-browser.cjs`（运河 + fusion 两遍加载）。
- 实测（运河，quad，两座桥）：每面 **wedges 9 / vault 12**（仅迎水面）；按真实三角数 **ringTris 16（8 块浅色楔石）+ keyTris 2（键石）= 18 = 9 块**，
  键石重心 **s = 0.478**（拱顶）、keyY = crown+0.012…0.024、环脚 s **0.064–0.089 与 0.889–0.929** 两端都到、环顶 **0.2075/0.2582/0.3154/0.385 < 压顶下沿 0.445**；
  拱下首交 **0.7491 / 1.1378 / 1.6773 / 1.8084**，同一射线抬到压顶下 0.085 处必被桥体挡住 **0.348**（下通上实）；
  关开关同一格同一面：**ringTotal 0 / keyTris 0 / 首交 0.3327 ≈ 墙体 0.3494**（实心码头）；
  像素 A/B **61480px / 同状态噪声 0 / 变化重心 (444.9, 215.2) 且 nearShare 1**。
- 「任意塔基楼层线」实测：fusion 3 座拱落在 **level 4（base 1.5 / floor 1）与 level 6（base 2.5 / floor 2）**，`crown = base − slab` 误差 <1e-9、`spring ≥ floor`、`corniceContinuous` 全 true、
  **6 个开口面 × 9 = 54 块楔石、每面恰好 1 块键石、环顶 ≤ base**；运河场景悬空楼体拱 cell 560 / level 4 / **floor 0（真悬空，不靠下层楼板）** → crown 1.45 / spring 1.05 / rise 0.4、2 面 18 块楔石 2 块键石。
- 回归（未改 `src/`，只改页面 + 新测）：`openings-c05c-r56.mjs`（canal bridges 2 / niches 4 / openings 121）、`arch-voussoirs.mjs`（arches 18 / wedges 216 / keys 24）、`arch-profile.mjs`、`arch-floor-budget.mjs`、`opening-pierce.mjs`、`pierce-lintel.mjs`（arches 17 / lintel 1534）、`church-niche-browser.cjs`（同页面回归未被本轮改动打断）全 PASS。
- 截图（均 ViewImage 看过）：`canal-bridge-keystone-quad.png`（+`-bright.png` 3× 提亮裁切：渠内隧道正对桥拱，两面拱圈/拱腹/水面）、`canal-bridge-keystone-quad-off.png`（+`-off-bright.png`：同机位关开关，拱洞整块消失）、`canal-arch-keystone-canal.png`（跨渠悬空楼体大拱：浅色楔石环 + 顶部更深键石 + 拱下净空，洞后还是水渠那座小拱）。
- **一项如实口径（不计缺口）**：① 原片拱跨约 1.5–2 格、桥面更厚，本仓按 `k=0.38·面宽` 出拱（span 0.27–0.52），压顶下沿固定留 0.055 给楔石圈；原片拱圈是灰石配深缝、本仓用近白环 + 深灰键石 —— 尺度/配色差。② `underside` 只在「本格对边都有下层支撑」时出拱，**跨两格同时架空会退化为平底 + 钢架**（本片能数清的拱洞都是一格宽 + 两侧墩，与现有判定一致）—— 机制边界单列，不记在本条。
- 账：**done 99→101 / partial 149→147**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 124 轮）**：

1. TOP 表 1–18 现在**全是「已收口 / 部分收口」**，没有裸 A 组了；剩下的都是组内个别片。按「一条缺口 → 多条 done」的性价比，先吃 `[041]` 的 `1490068909042642944`（颜色=分支还是分量不可证）—— 但先按老规矩 grep 一遍再判 A/B/C，很可能又是「模块在只缺验收」。
2. ~~`[046]` 只剩 `1163836000688365571`（3D marching cubes，本仓只有 2D marching squares，要新建 256 情形查表 + 顶点焊接 + 页面入口，一整轮）~~ —— **第 124 轮已收口**：模块 r56 C06 就在（`src/core/marching-cubes.js`，文件头署本片 ID）、页面与 node 测试都在，缺的只是浏览器验收；
   `[050]` 只剩 `1447496205282549761`（完整软坡/河道/预制 tile，生成器级）；`[055]` 的 `1579474420749725696` 与 `[041]` 的 `1459169210752507904`（补丁级刚性）建议维持 C，不再排。
3. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。**本轮第四次命中「页面提示语就是假账」的反向版**：两条片子的 note 是同一句、同批只出 node 测试，
   → 以后看到「同一批 `<批次>.mjs` 但没有 `-browser.cjs`」，先当 0.5 轮能翻的便宜 done 排。

## 三·122、第 122 轮（A 类仍空，B 按分数取 [055]：笼形变 —— 壁面内部插值 + 形变后 3D 碰撞）

**本轮实收口（1 组 / 2 条里的 1 条）**：`1579478470098243584`（272 帧 / 16.575fps / 16.41s）"radical cage deformation on the cells" **→ done**；同组 `1579474420749725696` 维持 partial（C）。

- 核实先于动手：这条的 `note` 从 r55 起就挂着「完整原cage/3D碰撞仍缺」，`where` 指向 `shape.js / terrainmesh.js / cage.html`。grep 下来**机制全在**：
  `src/terrain/cage-c09.js`（r56 C09-D，**文件头就署了本片 ID**）里有 `cageWallPoint`（壁面内部任意 (u,v) 点）、
  `cageSlice`（连续层截面）、`insideCage`（3D 包含）、`cageCollider`（`wallsAt/cellAt/solid/wallDistance/pushOut`——形变后的精确碰撞）。
  但 `tests/` 里只有 `c09-terrain-d.mjs` 这一支 node 测试，**没有任何浏览器验收**；`cage.html` 的提示语还写着
  「未实现任意扭曲壁面内部插值/形变后精确碰撞」——**页面提示语又变成假账**（r114 同型，本轮第二次踩到）。
- 本轮补的两件：
  1. `cage.html` 新增「笼碰撞探针」：把 `cageWallPoint` 的采样点与 terrainmesh **实际发出的墙四边形**在 5×3 网格上逐点对账，
     并把塞进岩石 0.08 的探针用 `cageCollider.pushOut` 推出来（红=原位置陷在岩里、绿=推出位置、青点=壁面采样），
     读数进 `#probeStatus` 与 `window.cageProbe`。层高不是猜的：从 `world.terrainSurface.walls` 里取**本格真实存在的暴露层**再按滑杆挑一段
     （第一版按 `ground×(0.25+0.5f)` 猜层号 → 高崖顶格那一层根本没有暴露墙，当场报「该格在层 6 没有暴露墙」）。
  2. 新测 `tests/cage-deform-browser.cjs`（mixed/quad 双网格 + 成片时间结构）。
- 实测：`[mixed]` 格 1310 层 10 y=4.75 · 暴露墙 3 · 壁面点 45 **最大偏差 0** · 截面 3 角 · 弯曲 **0.0664**；
  探针 笼内=true → 推出后 `inside=false` 余量 **0.15 = r** 接触 1 · terrain-collide 认同（inside=false 余量 0.15）。
  `[quad]` 格 1306 同层、4 角、弯曲 0.0661，其余一致。
- `?mode=cage` 的时间结构对上了片子：阶段 **wire → hold → color**，线框累积 **153 → 4755 → 11235 → 12970**（稀疏长满、单调），
  刚着色时 `overlay=true`（笼线还叠着）→ 末尾 `overlay=false`（线退掉），转镜 yaw **0.9148 → 1.7596 → 2.5516**。
  对照原片：0000–0070 线框（0021 重置一次）→ 0071 着色叠线 → 0200+ 线退掉只剩着色岛转镜。
- 回归：`tests/c09-terrain-d.mjs` PASS（C 段 360/360 壁面点、maxDev 4.44e-16、pushOut 60/60、agree 60/60、弯曲角点 1352/1254）；
  `tests/cage-browser.cjs` PASS（count 404 / error 3.9e-16 / geometryError 0 / 滑杆不重建地形）。
- 截图（均 ViewImage 看过）：`cage-deform-mixed-probe.png` / `-quad-probe.png`（近景：笼线明显弯、青点沿墙排一行、红球在崖壁里绿球被推到墙外）、
  `cage-deform-mixed-page.png`（页面读数）、`cage-deform-reel-wire-mid.png`（只有格笼线框、地形藏掉）、`-color-overlay.png`（着色叠线）、`-color-end.png`（线已退）。
- **一项如实口径（不计缺口）**：原片说 "pretty radical"，本仓 `shape.js` 的形变顶点水平位移量级只有 **0.066**，视觉上比原片保守；
  原片没公布公式（README 第 77 行只有那一句），强度只能由现有分层平滑/崖顶收分给 —— 属美术强度差，不记机制缺口。
- 账：**done 98→99 / partial 150→149**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 123 轮）**：

1. **[056]（1.33，2 条 partial + 2 条 ref）**：拱券楔石/净空与「任意塔基的全局楼层线」，`where` 写「静态部分映射」—— 先 grep `keystone` / `floorLine` / `arch` 再判 A/B，大概率又是「模块在、只缺页面验收」。
2. **[041] 剩两条**：`1459` 补丁级族向约束（要动生成器，r116 试过族向 relax 反而升到 45°，别再重试同一想法）；`1490` 建议直接标成定案。
3. `[055]` 只剩 `1579474420749725696`（两座岛生成），原片只写 "I'm back on the island generation"、算法未公开 → **C，不排**。
4. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。**新加一条（本轮第三次命中）**：判 A/B 前先读一遍目标页面的提示语 ——
   写着「未实现 X」的，很可能 X 早就在，只是没人从页面点过（r114 单位软影、r117 教堂龛、r122 笼碰撞都是这句）。

> 规律（第 122 轮补一条）：**「同一批只出了 node 测试」是旧账的稳定来源** —— [054] 的 C08/C09、[053] 的半边、本轮的 C09-D 全是
> 「新建模块 + node 测试 + 留了页面」却没有 `-browser.cjs`，于是 data.js 一直 partial。所以 `tests/` 里有 `<批次>.mjs` 而无
> 对应 `-browser.cjs` 的，基本就是 0.5 轮能翻的便宜 done，优先吃。

## 三·121、第 121 轮（A 类仍空，B 按分数取 [054]：三档纯格型岛 + 每种子都出好岛）

**本轮实收口（1 组 / 2 条 = 组内全清）**：`1670790425232175108`（610 帧 / 21.63fps）与 `1669315384619540487`（649 帧 / 21.21fps）**两条一并 → done**。

- 核实先于动手，两条 note 的「仍缺」都被 grep 推翻：
  - `1670`「独立六边地形/原模块仍缺」→ `src/core/grid-kinds-c08.js`（r56 C08，文件头署本片 ID）已有 `PURE_GRIDS`（**共享** `buildHexGrid` / `buildSquareGrid` / `buildMixedGrid mergeRate 0`，不是第二份生成器）+ `src/world/app.js:40` 一行挂钩 `?grid=hex|square|tri`，`buildSceneBar()` 把 `GRIDS` 全表铺成网格按钮 → 页面入口就是主场景页。
  - `1669`「完整软坡/模块联合生成和原美术质量仍待补」→ `src/terrain/island-quality-c09.js`（r56 C09-C，文件头署本片 ID：`islandReport` 六组量 / `ISLAND_RULES` / `consistentIsland` 派生种子重生 / `pruneIslets`）+ 连播页 `islands-c09.html`（sea → shore → silhouette → full → 自动转台）。
  - **两条的共同病因**：那两批（C08 / C09）只出了 node 级测试，**没有一支从页面跑出来的运行验收**，所以 data.js 一直停在旧账。这与 r111/r113/r117/r119/r120 是同一型，只是这次一次撞上两条。
- 新测 `tests/grid-kinds-hex-island-browser.cjs`（15 项）：晶格类型用**几何判据**而不是名字 —— 顶点最多被 **3（六边）/ 4（方）/ 6（三角）** 格共用，V−E+F 全 = 1，半边互反违例 0/1512·0/3720·0/5724；
  同一地形管线出岛：陆地 95/271 + **6 层台地**、372/961 + 8 层、576/1944 + 10 层，渲染 tris 27.9–40.1 万；
  **格线层跟着晶格走**：唯一格线段 ÷ 陆地格 = **8.284 / 4.126 / 2.821**（三档互不相同，这条能一句话否掉「格线画的是同一套方格」）；页面内点「纯方格」换网格后 `scene=terrain` 不丢。
- 新测 `tests/island-quality-consistent-browser.cjs`（7 项）：默认开体检连播 4 座 **每座 cool=true / failed=[]**、tries 2,1,1,2（派生种子只在必要时介入）；
  **反向对照**：关掉体检（`?consistent=0`）扫 8 个种子 → **2/8 不合格**（seed1 `landFrac,mainFrac,cliffs`、seed4 `mainFrac`）—— 否则「consistently」只是句话；shoreSegments 152/180/138/152；
  四阶段可见对象 **5（只留海面，mesh 1）→ 6（+岸线）→ 18（`overrideMaterial=黑`）→ 22（mesh 6）**。
- 回归（未改 `src/`）：`grid-kinds-c08.mjs`、`grid-hex-stats.mjs`、`grid-kinds-browser.cjs`、`c09-terrain-c.mjs` 全 PASS（islands quad/mixed 各 16 种子 rawCool 13→cool 16、avgTries 1.19）。
- **一项如实口径（不计缺口）**：原片六边岛是**软坡 + 六棱柱体素**，本仓走**台地阶 + 白色格线**；岛型也普遍比原片**宽平**、没有美术级小屋群。两片原文的主张分别是「生成器也输出纯三角/六边/方格」与「consistently 出好岛」，都不含美术 —— 机制侧由上面的可读量钉住，美术差单列不记缺口。
- 账：**done 96→98 / partial 152→150**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 122 轮）**：

1. **[055]（1.33，2 条）**：`1579478470098243584` 笼形变（`src/terrain/cage-c09.js` + `cage.html` 都在，先按「扭曲壁面内部 / 形变后碰撞」逐条 grep 再判 A/B）；`1579474420749725696` 原片算法未公开，大概率只能挂 C。
2. **[056]（1.33，2 条 partial + 2 条 ref）**：拱券楔石/净空与任意塔基全局楼层线，`where` 写「静态部分映射」—— 先核 `keystone`/`floorLine` 是否又是过期 note。
3. **[041] 剩两条**：`1459` 要动生成器（补丁级族向约束，r116 已试过一种错法，别再重试）；`1490` 建议直接标定案。
4. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。**新加一条：先看那批的收尾文档（`artifacts/coverage/r56-*.md`）里有没有「判定 done」的记录** —— 有判定却没记账的，就是纯运行验收活。

> 规律（第 121 轮补一条）：**「模块在 + node 测试绿 + 页面能开」仍然不等于 done** —— [054] 两条都栽在同一处：C08/C09 两批各自写了模块、写了 node 测试、留了页面，
> 但都没写**浏览器验收**，于是 `data.js` 里这两条挂了 60 多轮「仍缺」。所以判 A/B 时除了 grep 模块名，还要 grep `tests/` 里有没有 `-browser.cjs`；
> 没有的，先补齐运行验收再谈收口。另一条：**「consistently」这类质量话术必须配反向对照** —— 只有证明了「不当心的时候确实会出烂岛」（本轮 2/8），
> 前面的「每座都好」才有意义。

## 三·120、第 120 轮（A 类仍空，B 按分数取 [053]：三角图局部编辑 + 显式半边环/扇）

**本轮实收口（1 组 / 2 条 = 组内全清）**：`1677242779162877952`（279 帧 / 9.92fps）与 `1458921394855718917`（511 帧 / 6.92fps）**两条一并 → done**。

- 核实先于动手：两条 note 的缺口都是同一个说法 —— 「局部编辑接口待补」/「显式半边环、扇及编辑接口待补」。grep 下来两件**全在**：
  `src/core/trigraph-edit-c08.js`（文件头署 1677 本片 ID：`addTracked` 插点返回新增/删除边差分、`removeVertex` 星形环耳切重三角 + Lawson、`moveVertex` 删+插失败用 `clone` 回滚、`checkLive` 排除已删点的同口径体检）、
  `src/core/halfedge.js`（`buildHalfEdge` 的 next/prev/twin、`boundaryLoops`、`vertexFan`、`euler`、`splitQuads` 面分割编辑）+ `halfedge-patch-c08.js`（文件头署 1458 本片 ID：撒方块组 → 间隙三角半边追边界环 → 填充 → 合成网格）。
  缺的不是机制，是**页面运行验收**：`trigraph-c08.html` / `halfedge-c08.html` 都在，但 `data.js` 里前者仍是 r60 旧账、后者 `implementationVerified/runtimeAccepted` 一直是 false。
- 本轮真改的一处：`halfedge-c08.html` 之前只有「播放 / 换种子」，**编辑接口在页面上无处可点** → 加「切四边形」按钮 + `?split=<share>`：
  `splitQuads` 把四边格沿对角线切两三角 → 重建半边 → 报 半边数 / 边界环 / Euler / 一致性错误 / **面积 Δ**，切出的三角染橙；`window.halfedgeC08` 一并暴露 `splitCells/splitEdges/splitEuler/splitLoops/splitErrors/splitAreaDelta`。
- 新测 `tests/halfedge-c08-browser.cjs`：`?t=1.9` → `groups 13 / quads 51 / tris 386 / loops 14 / errors 0`（阶段「追环」真画出来）；
  `?t=3.2` → `euler 1 / fullLoops 1 / missing 0`；点「切四边形」→ **四边格 51 → 切出三角 46 = 2×23 条切缝**、`splitEuler 1 / splitLoops 1 / splitErrors 0 / 面积 Δ 0`；
  换种子 → seed 2、`quads 42 / splitEdges 17`、编辑状态跟着重建；0 console error。
- 新测 `tests/trigraph-c08-browser.cjs`：200 步增量插点 → `verts 200 / tris 385 / 本步染色边 33`、**全查 401 面** `流形 ✓ / Delaunay ✓ / 退化 0 / full true`；
  「删 5 点」→ `tris 375` 仍 ✓（孤立点已排除）；「移 5 点」→ 活跃点 195 仍 ✓；0 console error。
- 回归（未改 `src/`，只确认旧口径没破）：`trigraph.mjs` PASS（450 次增量全查 + 坏输入不改对象）、`trigraph-ops.mjs` PASS（`{tris:222, legalizeFlips:1}`）、
  `trigraph-edit-c08.mjs` PASS（`{verts:330, removed:90, tris:466, avgNewEdgesPerInsert:5.96}`）、`halfedge.mjs` PASS（`quad {V:503,E:968,F:466,split:234}` / `mixed {V:217,E:483,F:267,split:55}`）、`halfedge-patch-c08.mjs` PASS。
- 截图 `artifacts/coverage/halfedge-c08-loops.png` / `-mesh.png` / `-split.png`、`trigraph-c08-insert.png` / `-delete.png` 均 ViewImage 核过（切四边形那张能直接看到对角线把方格切成两个橙三角）。
- 一项如实口径：原片把相邻方块组的轮廓并进同一条环、按剩余区域配色；本仓 `gapLoops` 追的是间隙三角网的边界 → **圆 1 + 各块轮廓 13 = 14 环**，颜色按环序号轮转。
  语义相同（每个未被占住区域一圈），合并粒度/配色不同，不作为缺口。
- 账：**done 94→96 / partial 154→152**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 121 轮）**：

1. **[054]（1.33，2 条）**：`1670790425232175108` 只差「独立纯六边地形/原模块」（本仓 `grids.html?t=kinds` 已有纯三角/纯方/混合三档），先 grep `hexOnly|pureHex` 判是「缺一档输出」还是「缺整套 World」；`1669315384619540487` 是完整软坡/模块联合生成，同 [050] 那条一个量级。
2. **[055]（1.33）**：`1579478470098243584` 笼形变（`src/terrain/cage-c09.js` + `cage.html` 都在）值得先核；`1579474420749725696` 挂 C（原片算法未公开），大概率吃不动。
3. **[056]（1.33，2 条）**：拱券楔石/净空与任意塔基全局楼层线，`where` 写的是「静态部分映射」，先核实是否又是过期 note。
4. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。

> 规律（第 120 轮补一条）：**同一句缺口会在同一组的几条片子里复写** —— [053] 两条 790 帧挂的是同一件「局部编辑接口」，
> 而它已经在 r56 C08 落过码、只是没人从页面点过一次。所以「组内几条 note 说法雷同时，先当一条缺口处理」，收益是 2 条 done。

## 三·118、第 118 轮（A 类仍空，B 按分数取 [052]：球面极点鲁棒性）

**本轮实收口（1 组 / 2 条 = 组内全清）**：`1338829205157646336`（316 帧 / 28.86fps）与 `1338825080844021760`（395 帧 / 24.94fps）**两条一并 → done**。

- 核实先于动手：这一组两条共用**同一句 note**（711 帧两片合核），缺口写的是「原投影往返 / 动态重三角化与完整视觉仍待补」。
  逐条 grep 下来 —— 三项**全都已实现**：`liftToSphere` 返回 `roundTrip`（实测 1.06e-15）、`relaxRetriangulate` 每轮整体重三角化并报改边数（18→4→1→2→0…）、
  `planet.html?stages=1` 用 `buildSphere({history:true})` 的**真快照**走完 1–4 阶段、`sphere-insert.html` 把平面插入过程连超级三角/半径/往返/改边一起读出来。
- **真缺的是组标题里的第三件：极点鲁棒性。** 旧路径把极点固定成「最北点」、不做任何角距检查：
  极点上有重合点时 `stereoProject` 直接 `RangeError`（1−p.y<1e-12）；次北点离极点 1e-4 rad 时 r=cot(θ/2)≈**2.00e4**，超级三角 bound 跟着到 2.30e4，
  Bowyer–Watson 的「坏三角」判定退化成巨型薄三角。
- 本轮新增 `stereo-insert-c06.js#poleGuard(points,{minSin,topK,mergeSin,maxTilt})`：① 极点仍优先取最北点，最小角距 sinθ<1e-3 时在次北 topK 点里挑**角距最大的**当极点
  （限 tilt≤0.7 rad，保住「vertical ≈ radial」的排序语义）；② `basisFor()` 用 `z=x×axis` 造坐标架，**det(R)=+1 是真旋转不镜像**（镜像会翻三角朝向、外接圆判据直接反）；
  ③ 落在极点方向上的、互相重合的点合并、不参与三角化（否则退化成零面积三角），`merged[]` 记 into/why；④ `liftToSphere` 用 `Rᵀ` 反旋后再比原点，`roundTrip` 仍是同一个几何量。
- 实测：极点重合 → 旧路径 `RangeError`、守卫合并 1 点后参与三角化 118、maxR 6.532、F=234=2·119−4、Euler 2、孤点=被合并那个、往返 1.06e-15；
  次北点 1e-4 rad → `rotated=true`、maxR **6.53**（收敛 **3.06e3×**）、minSin 0.2283、det(R)=**1.000000000000**、R·极点=(0,1,0)、F=236、闭合、往返 1.06e-15；
  **良态点集零影响**：`rotated=false / merged=0 / R=I`，`projectionOrder` 新旧**逐位一致**（前 100 多轮的旧账不受影响）。
- 新测 `tests/sphere-pole-guard.mjs`（三档夹具）+ `tests/sphere-insert-guard-browser.cjs`（运行验收）：良态 `?n=200&t=0.35` 抬回 **396 面 = 2n−4**、closed、Euler 2、
  往返 **1.17e-15**、插入进度 k **0→20→100→199**；`?n=200&t=1&fat=1`（次北点搬到最北点上）**合并 1**、198 点、**394 面**、Euler 2、`closedEff` true、孤点 1、bound **10.1** 不再爆、0 console error。
  截图 `artifacts/coverage/sphere-insert-guard-good.png` / `-fat.png` 均 ViewImage 核过（面板读数与画布一致：中心密/外圈连超级三角的长薄三角）。
- 回归：`sphere-insert-c06` PASS、`sphere-stages` PASS（18 项闭环审计 + 半径序映射）、`planet-town` PASS、`sphere-stages-browser` PASS（`?stage=tri|relaxed` 闭合 / faces 1796 / geometryError 0 / 平面抽查 60/60）。
- 一项如实纠错：本条片 0110–0290 那段「中心暗面 + 规则点阵 + 长扁三角」在缩略图里像个**空洞**（会被误判成「极点处网格塌陷/未三角化」）；
  按 3–4× 放大裁切数笔画后确认是**球体实体的遮挡**（暗面上没有三角连线、边界是直边+一段弧边），正是 `planet.html?stages=1` 那种「暗球 + 点 + 线框」的叠加。
- 账：**done 90→92 / partial 158→156**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 119 轮）**：

1. **[046]（1.33，2 条 partial）**：`1092709665199345664`（一次性爆炸编排 `explodeAt` + 焦痕贴片）、`1163836000688365571`（3D 等值面 marching cubes）——
   两条都是**真缺模块**，别当 A 吃；先 grep `effects.js` 的粒子池与 `contour.js` 的 2D 版，估一次「编排 vs 3D 查表」哪个能一轮做完，做不完就只吃 `1092`。
2. **[050]（1.33，2 条）**：`1447494168448753667` 只差「四子格联合模块约束 + 原 3Dtile」（对角四分/父格映射/共享 WFC 已在 `wfc.html?subtiles=1`）；
   `1447496205282549761` 差「完整软坡/河道/预制 tile」—— 后者是生成器级，建议只吃前者。
3. **[053]/[054]/[055]（各 1.33）**：都要动生成器（显式半边环 / 独立六边 World / 笼形变），成组排、别单条吃。
4. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。

> 规律（第 118 轮补一条）：**一组多条片子共用同一句 note 时，先按「一条缺口 → 多条 done」算收益** —— [052] 两条 711 帧只挂一份缺口清单，
> 补一件小事（极点守卫）就翻两条，单条成本是 [046] 那类「真缺两个模块」的四分之一。另一条：**「缩略图里的空洞」要放大后再判** ——
> 中心那块暗面在 100 帧缩略图里完全像个网格塌陷，3–4× 裁切后才发现它是球体实体的遮挡（r116 的教训在球面片上同样成立）。

## 三·117、第 117 轮（A 类仍空，B 按分数取 [044]：教堂高拱龛 + 无限网格面积拉回）

**本轮实收口（1 组 / 2 条 = 组内全清）**：`1275089608758484992`（369 帧 / 30.83fps）与 `1302686201401442309`（241 帧 / 9.53fps）**两条一并 → done**。

- 核实先于动手：note 挂了轮的四条「仍缺」—— **接进 buildings.js / 页面第四栏 / 洞内墙面 / 台阶 —— 全在**：
  `src/build/church-niche-r56.js`（`nicheShape` 跨 2·3 层、`depth 0.12`、后墙 `NICHE_INNER=#5b86c4`、两级台阶落 `L+0.006`）、
  `buildings.js:330` `world.churchDoors ? churchNiches(...)` + 两层墙体走 `wallStrip(hole)`、`openings-r56.html?flags=churchDoors&focus=church`。
  竖梯同轮核实：`src/core/ladder-profile.js` → `navlayer.js:59` / `steel-r56.js:171` 早已在画，本片那条长竖梯即此口径。
- **本轮真改的是形制**：旧版后墙是「小拱门 + 圆窗」，与 3× 放大帧（0120/0160）对不上 → 重画成 **底部双开门+半圆扇窗（8 段玻璃 + 7 道辐射档）/ 中部四格方窗 + 十字档 + 窗台 / 顶部菱形窗（外白框 + 内玻璃）**，
  并在 `drawNiche` 返回 `backWall{doorFrom,doorTo,doorHalf,fanRadius,squareY,squareHalf,diamondY,diamondHalf}` 与 `steps{count,rise,run,top,base,halfWidth}` 作可观测量，`openings-r56.html` 的 `stats().church` 一并吐出来。
- 新测 `tests/church-niche-browser.cjs`：跨两层 `0.56→1.42`（深 0.12）、三处开口自下而上不重叠且都在龛内（`doorTo 0.77 < squareY−squareHalf`、`diamondY+diamondHalf ≤ top`）、扇窗半径==门半宽、台阶 2 级 `base=L+0.006`；
  同机位 A/B 关 `churchDoors`：**蓝色后墙像素 34505 → 0**、差分 **72256 px**、同状态噪声底 **2336**、0 console error。
  截图 `artifacts/coverage/church-niche-on.png` / `-off.png` 均 ViewImage 核过（开=跨两层拱龛+蓝后墙+三处开口+两级石阶；关=普通红墙+棕色方门）。
- 回归 `tests/openings-c05c-r56.mjs` PASS（canal bridges 2 / church niches 4 / openings 121，射线穿洞与「洞内无门窗」不破）。
- **一项如实纠错**：0300+ 联系表缩略图里那道「很高的尖拱」放大后是**高脚房的支撑腿**围出的空当，不是「龛被拉到 4–5 层」—— 本片龛就是跨两层，不存在「龛高跟墙高」。
- **第二条 `1302686201401442309`（无限网格松弛）同轮 → done**：上一轮记的唯一缺口是「把面积拉回点阵的松弛权重（14 格收缩到 0.46×）」。
  根因在 `grid.js#relaxPolygons`：拟合半径取「当前偏移的均值」，格一旦被邻格/边界挤小就**照着更小的半径继续拟合，面积只丢不还** —— 正是原片第二症状（邻格被拉长去补缺口）的对偶面。
  本轮加 `areaPull`（默认 **0.85**）：目标半径朝「与本格原始点阵面积相等的正 n 边形」拉 `R_want=√(2A_raw/(n·sin(2π/n)))`；外圈仍钉住 → 接缝不变。
  `areaPull:0` 逐位复现旧行为；`bugPatches` 演示块不施加（那是故意复现原片翻折 bug 的）；`createInfiniteStream` 同口径透传（**第一版漏传 → `infinite-stream.mjs` 当场报 0.0516 偏差**，已修）。
- 实测：收缩格 **27→0**、最小收缩比 **0.450→0.640**、最大拉伸 **1.83→1.52**、翻折 0、接缝 4e-15、块内面积守恒（patch 档）1e-15、blend 插值漂移 1.1–3.1%。
  新测 `tests/infinite-area-pull.mjs`；回归 `infinite-verify / infinite-window / infinite-stream / infinite-c06 / infinite-verify-browser / infinite-grid-view-browser` 全 PASS；
  页面 `grids.html?t=infinite` 读数 3946 格 / 翻折 0 / 1.52× / 0.64× / 378 组对照最大差 4.0e-15（改前 1.83× / 0.46×），截图 `artifacts/coverage/infinite-blend.png` 已 ViewImage 核过。
- 账：**done 88→90 / partial 160→158**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 118 轮）**：

1. **[046] / [050] / [052]（1.33）**：先 grep 落点再判 A/B —— 尤其 `explodeAt(point)`、四子格联合约束，很可能又是「已实现只缺验收」。
2. **[051] 剩 4 条**：2 条卡原片算法未公开、2 条卡 `navribbon` 模块不存在（要新建模块，整组一整轮）。
3. **[053] / [054] / [055]（1.33）**：都要动生成器（显式半边环 / 独立六边 World / 笼形变），成组排。
4. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。

> 规律（第 117 轮补一条）：**note 里的「仍缺」连挂几轮后，往往一半已实现、另一半是「形制不对」而不是「机制没有」** ——
> 本轮四条缺口全是已实现，真正要改的是后墙开口的**形制**（圆窗→菱形窗、小拱门→双开门+扇窗）。判缺口时把「有没有」和「像不像」分开记，
> 前者靠 grep，后者只能靠把关键帧放大到能数清笔画（沿用 r116 的教训）。另一条：联系表缩略图会把**支撑腿围出的负空间**看成「更高的拱」，
> 任何「结构变高了」的结论都要回原尺寸确认一次。


## 三·116、第 116 轮（A 类仍空，B 按分数取 [041]：格子补丁着色）

**本轮结果：`1459169210752507904`「And another」仍 partial，但缺口清单被重写**（done 88→88，partial 160 未变）。

- 核实先于动手（这一轮核出的全是 note 自己的错）：r19 挂了三轮的三条「缺口」用 3× 放大裁切一帧帧看下来全不成立 ——
  ① 「格心彩色小块语义不可证」→ 格心**没有**色块，所谓紫/蓝/黄小方块是**补丁缝折线 + 三角带里的小三角边**；
  ② 「3D 透视视角」→ 全片各格尺寸一致、无遮挡，是**平面正视**（补丁各自转 0°/30°/60°）；
  ③ 「接 world 实景」→ 609 帧里没有任何建筑/地形/水面，原片根本没有这件事。
  **但真有一层一直没画**：每个四边格内部都画了两条**对角线 X**（原尺寸 0200 帧一眼可见），本轮补上。
- 本轮新增（真机制，非糊）`patchLayout(grid)`：四边格轴向吸附晶格三族 {0°,30°,60°}（松弛前实测正是 144/164/161 格三个方向）、
  补丁 = 同族共边连通块、补丁缝 = 两块补丁之间的边；`grid-graph.html?mode=patch` 按补丁着色 + 品红缝 + 绿填三角格 + 对角线，
  统计面暴露 `patchCount / largestPatch / maxSpreadDeg / families / patchEdgeKinds / triangleCells / diagonals`。
- **仍缺（所以不翻 done）**：原片每块补丁是一整片**朝向完全一致的刚性方格**（约 8 块、每块几十上百格），本仓聚出 **153 块（最大 34 格）**、
  逐格轴向抖动 max **14.99°**。根因：`latticeAndMerge` 的三族在 hex 拓扑里**按格交错**，逐格松弛又各自拟合正方形 →
  补丁级刚性是**生成器层的约束**，不是画法。本轮试过给 `relaxPolygons` 加族向约束（临时开关），抖动反而升到 45°（相邻格目标冲突），
  已回退、未留在代码里 —— 这条如实记下来，省得下轮重试同一个想法。
- 新测 `tests/grid-patch-families-browser.cjs`：469 四边格 = 60°:185 + 30°:154 + 0°:130、五类边之和 = 边总数、补丁 153/最大 34、
  缝 288 边、画布 品红 7698 px / 绿三角 2636 px / 色桶 157、换种子补丁 178 块、切回按面型仍橙>800 青>300。
  回归 `grid-wireframe.mjs`（357 格/41 条带）、`graph-layout.mjs`、`grid-graph-browser.cjs`（707 格/65 条带/26 环）全 PASS。
- 截图 `artifacts/coverage/grid-patch-families.png` 用 ViewImage 看过：颜色**逐格散布**而非成片，正是「补丁刚性缺失」的可视证据。

**下一轮建议（第 117 轮）**：

1. **[041] 只剩两条**：`1459169210752507904` 想吃就动生成器（补丁级族向约束，得一次改对，否则又是 45°）；
   `1490068909042642944` 卡「颜色=根分支还是连通分量不可证」，属 C 性质，建议直接标定案、别再排。
2. **[044] / [046] / [050] / [052]（1.33）**：先 grep 落点再判 A/B，别按 note 直接改码。
3. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。

> 规律（第 116 轮补一条）：**「语义不可证」有时不是算法没公开，而是看帧的分辨率不够** —— 本轮把 640×640 帧裁到 3× 才看清
> 格心根本没有色块、那些颜色属于补丁缝与三角带。判「不可证」之前先把关键帧放大到能数清笔画，再决定要不要挂 C。
> 反过来说：`next` 里挂了三轮的"缺口"如果一直没人验，很可能**三句话都是错的**，而真缺口是第四件没人写的小事（本轮=格内对角线）。

## 三·115、第 115 轮（A 类仍空，B 按分数取 [007] 整组：流场数据继承 + 主战斗连续流）

**本轮实收口（1 组 / 2 条）**：`902069261304287232`（389 帧）与 `901842167508992000`（571 帧）**两条一并 → done**。

- 核实先于动手：`where` 写的 `src/motion 流场` **目录根本不存在**（同 r102/r105 的过期名词型），真实落点是
  `src/badnorth/flowfield.js`（`buildLayeredFlowField`：`src` 沿父格继承 = 最近单位的兵种）+ `src/badnorth/battle.js`
  的 `#drawFlow`（`flowGrid` / `flowFaces` / `flowLines` / 散须 / `flowDim` / 图例）。`note` 里挂了几轮的三条「仍缺」里，
  「水面不画网」「崖壁要压暗」是 r68/r70 已撤销的误读，「每格代价色阶」r78 已否证 → 真正的缺口只剩 **continuousFlow 没进主战斗**。
- r76 的判定「`battle.js:190` 未传 `continuousFlow`」本轮复核**成立**（当时确实只挂在 g3 面板上）。本轮把它接成默认：
  `start()` 里 `new BattleNavigation(...,{levelHeight,continuousFlow:true})`；同时 `battle-g3.js` 的 `continuousFlow` 缺省**继承 nav 现值**
  （否则 g3 在 `start()` 的 `#apply()` 会把默认冲回 false），并支持 `?continuousFlow=0`（A/B 不需要改码）。
- 按 r76 的要求「成套跑 30/60/120Hz」：新测 `tests/flow-battle-rates-browser.cjs`，同样 18s 模拟时长三档跑同一批 8 人 14 跳：
  arrived **7 / 7 / 6**（逐面常量对照 **7**）、steer **1650 / 3349 / 8179**、adopted 0.707 / 0.701 / 0.558、关档 steer **0**、
  全员留在导航图上、离目标楼层 ≤2 人。120Hz 掉的 1 人来自群体分离在 1/4 步长下的推挤（流向本身是位置的纯函数，与 dt 无关）。
- **三项继承逐节点对账**（此前只到「代码里有 type 字段」）：386 节点里「继承源 = 三源独立 BFS 的最近源」**386/386**、
  继承兵种 **386/386**、继承方向（parent 更靠近该源）**382/386 = 98.96%**、dist 全有限非负。
- **三色不再靠场景凑**：场景本来就是步兵 8 / 矛兵 8 / 弓手 8 三支守军 → `flowColorBy='type'` 下 `flowTypeColors = 3`，
  图例「流场配色 · 按兵种 步兵·8 矛兵·8 弓手·8」；r70 记的「第三色要等矛兵上场才量得到」由此关闭。
- 可视化量：`cellsDrawn 395`（= nav 图 395 面）/ `gridEdges 3160` / 散须 near 0.273 · far 0.52（1.9×）/ 图例 3 行。
- 回归：`layered-continuous-flow.mjs`（quad p90 0.2831 vs 逐面 1.1885、mixed 0.1449 vs 1.0003、24 人 22 到）、
  `navmesh-battle-flow-browser.cjs`（polys 395、adopted 0.446、到达 7/8=7/8）、`battle-navigation.mjs`、`battle-g3.mjs` 全 PASS。
- **如实报告一条既有红**：`tests/battle-navigation-browser.cjs` 的隧道段 `maxY 1.4999 > 0.51`、`tunnelSamples 0`；
  用 `?continuousFlow=0` 关掉连续流跑同一支测试**结果逐字段相同** → 与本轮默认改动无关，属既有失败，留待下轮单查。
- 账：**done 86→88 / partial 162→160**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。

**下一轮建议（第 116 轮）**：

1. **先查那条既有红**：`battle-navigation-browser.cjs` 隧道段（`maxY` 冲到 1.5、`tunnelSamples 0`）—— 关/开连续流都一样红，
   说明是**路径规划**而不是流向；它挡着「穿洞」这条口径，修好能顺带抬一批 partial 的 runtime 证据。
2. **[041]（1.33，2 条 partial）**：格心彩色小块语义、线框接 world.js 实景 3D 透视、`radialLayout` 连通分量、极坐标底网十字刻度 —— 先 grep `radialLayout` 是否还在（很可能又是过期名词）。
3. **[050] / [053] / [054] / [055]（1.33）**：都要动生成器（四子格联合约束 / 显式半边环 / 六边 World / 笼形变），成组排，别单条吃。
4. **[051] 剩 4 条**：2 条卡「原片算法未公开」、2 条卡 `navribbon` 模块不存在 → 想吃就先新建模块，整组一整轮。
5. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。

> 规律（第 115 轮补一条）：**「没接」有时候不是没接线，而是接线挂在一个默认关的开关后面** —— 本组两条片子挂了 5 轮的
> 「continuousFlow 未接 battle」其实早就接好了（g3 面板一条 `nav.continuousFlow = this.on[k]`），缺的是「默认值」这一层。
> 判这类缺口时先问一句「这个机制有没有可达的开关」，再看默认值该不该改；改默认值的前提是把**行为回归**（速率档 + 既有场景）
> 一起跑掉，本轮就是靠 `?continuousFlow=0` 的逐字段对照，才把「既有红」和「自己改坏」分开。

## 三·113、第 113 轮（A 类仍空，B 按分数取 [048] 的第四条：跨格整墙 + 真洞口）

**本轮实收口（1 组 / 1 条）**：`1181464374839521280` "楼梯 + 门窗小 WFC" → **done**（505 帧 / 16.67fps / 30.3s）。

- 核实先于动手：`note` 连记两轮「跨格整墙/真正洞口仍缺」，grep 后**两条机制都在**（`src/build/buildings.js`，
  文件里直接署名本片 ID）：`facadeRuns` 把共线且共顶点的墙段串成一条 run 一次解 WFC；`archCutout + wallStrip`
  在拱形位置**真的不画墙条**并补洞壁（`wallColor*0.62`）/拱腹/门槛/内立面（`K.door*0.45`），洞深 `archCutDepth=0.07`。
  缺的是**页面入口 + 量具 + 运行验收**（同 r104/r107/r108/r111 的过期 note 型）。
- 新增可观测量 `archCuts`：每条被挖的墙条记 `wallArea / drawn / missing / depth`。硬判据 = 逐墙边
  `整墙面积 − 实画面积` 必须等于拱形折线面积 `2r(h−r)+6r²sin(π/12)=0.024790` → 实测最差相对误差 **1.98e-5**
  （这是「真洞口」区别于贴片拱门的唯一几何证据）。
- 页面入口：`building-components.html`（`where` 指向的那张）此前只有两个勾、提示还写着「仍待迁移」→ 补
  「跨格长立面」「拱门挖洞（真洞口）」两个开关并改写提示；`building-kit-r55.html` 的 `?flags=…&focus=auto&focusArch=N` 机位直达复用。
- 新测 `tests/facade-arch-cutout-browser.cjs`：`holes 2 == decoDrawn.arch 2`、洞深全 `0.07`、28 条 run / 68 段 / 50 格
  且 `multiSpanRuns == runs`、`violations 0`；同机位关掉 `archCutout` 后洞口外包矩形内 **changed 33488px**（同状态两帧噪声 **0**），
  洞内平均亮度 **39.0 → 26.5**。A/B 截图 `facade-arch-cutout-on/off.png` 用 ViewImage 核过：
  开 = 凹洞（左侧洞壁 + 门槛石 + 深色内立面），关 = **平贴深棕门板**填满整圈框。
- 回归：`facade-runs.mjs`（163 条 run 全多跨、`crossDrawn 119`、跨边界违例 51→0）、`facade-doors-corners.mjs`（doorRuns 23 / cornerRuns 152 / holes 16）。
- 账：**done 84→85 / partial 164→163**；`update-learning-counts.py` 仍报 285/285、remaining 0（只算账面）。
- [048] 只剩 `1769691526924292506`（球面 WFC/BFS 河网，整条管线级）。

**下一轮建议（第 114 轮）**：

1. **[048] 最后一条** `1769691526924292506`：先 grep `generate.js` 的 DFS 开挖与 BFS 缓坡分界，判「缺量具」还是「缺算法」再动手（整组只剩它，做完 [048] 全清）。
2. **[040] `1670064751181791233`**（真 job 线程）：本机无 Burst/Job 环境，**建议直接降 C**，别再排。
3. **[051]（3.33，但 5 条里 2 条卡「算法未公开」、1 条卡美术资产）**：只值得吃 `820977247083528192`（单位接触软盘，`src/core/unit-shadow.js` + `unit-shadows.html` 都在）——注意它 `where` 已指向现存模块，属「A 性质、组分数归 B」。
4. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。

> 规律（第 113 轮补一条）：**「墙做成有厚度再开洞」这种描述会把人骗去做几何重写，其实原片里的洞是"墙面不画那块"** ——
> 本仓墙本来就是零厚度壳（原片转角也是两面直接相交、看不到墙顶厚度），所以「真洞口」= 墙条按拱形切分 + 补洞壁/内立面，
> 不是给墙加实体厚度。**判缺口前先看原片里那件东西到底有没有厚度**，否则会为一个不存在的需求排一整轮。
> 另：面积账（整墙面积 − 实画面积 = 洞口多边形面积）是零厚度壳体系里最便宜、最难糊弄的「真洞口」判据，误差能压到 1e-5。


## 三·112、第 112 轮（A 类仍空，B 按分数取 [048] 的第三条：云影接收端收尾）

**本轮实收口（1 组 / 1 条）**：`1243228419162341379` "Some moody clouds" → **done**（489 帧 / 16.67fps / 29.3s）。

- 核实先于动手：r109 记的两条「仍缺」里，`reflection`/`unit-shadow-batch` 模块**都在**（`src/water/reflection.js`、`src/life/unit-shadow-batch.js`），
  不是模块缺失，是倒影材质没接这份 uniform、单位影子属遮挡贴片不该接 → 判 A 性质（组分数归 B）。
- **r109「植被已注入但差分恒 0」是本轮查出的夹具口径错，不是机制缺**：`cloudShadowTone` 取样点 = `p.xz + sunXZ*((c.y-p.y)/sun.y)`，
  云片放在 deck 高度（y≈30 / 宽 90）时取样点沿太阳射线平移 ~36 世界单位、落点跑出云片 uv → `cover` 恒 0。
  改成「云片压被测物体正上方」（y=+6 / 宽 80）后植被立刻吃到影子：quad **11838/11919 px**、mixed **12300/12470 px**，tone **0.333/0.327**（=strength 0.35）。
  测试里保留**反向对照**（挪回 y=30/宽 90 → 变暗 0），把这条口径钉死在代码里。
- 新接**倒影接收**：`makeReflectionMaterial({…, cloud})` → `Object.assign(uniforms, cloudShadow.uniforms)` + 注入 `CLOUD_SHADOW_GLSL`；
  镜像网格 `scale.y=-1`，取样点写 `vec3(w.x,-w.y,w.z)` 还原原几何高度（否则恒在水平面下方取错高度）。`view.js` 传 `cloudShadow.uniforms`。
  实测倒影 dark **19223 / 20158 px**、tone **0.175**，restore 0。
- 单位影子**不接**并写明理由：`UnitShadowBatch` 画 alpha 暗盘（遮挡贴片，不是受光面），且本片 489 帧无任何单位。
- 回归：`cloud-shadow-browser.cjs`（主材质 darker 55909 / restore 0 / sharedAtlas）、`cloud-receiver-browser.cjs`（水面 near/far 未破）。
- 账：**done 83→84 / partial 165→164**；`update-learning-counts.py` 仍报 285/285、remaining 0（它只算账面）。

**下一轮建议（第 113 轮）**：

1. **[048] 只剩 2 条**：`1181464374839521280`（跨格整墙/真洞口，得先把墙做成有厚度再开洞）、`1769691526924292506`（球面 WFC/BFS 河网，整条管线级）。
2. **[040] `1670064751181791233`**（真 job 线程）：本机无 Burst/Job 环境，**建议直接降 C**，别再排。
3. **[051]（3.33 但最贵）** blobshadow/navribbon 模块确实不存在（r102 核实），要排就整组一整轮。
4. 便宜 done 的通用姿势仍是：`grep -rn "<机制名>" src/ *.html` → 模块在就写断言，不在才写码。

> 规律（第 112 轮补一条）：**「注入了但量不出」要先怀疑量具，再怀疑机制** —— 本轮植被着色器、uniform、cacheKey 三样全对，
> 唯一错的是夹具把云片放在 30 单位高的位置，取样点被太阳射线推出了云片。**验收夹具的几何约束（云的 xz/高度/尺寸 vs 取样点的投影落点）
> 和被测机制一样要写进断言**，否则下一轮还会把同一个 0 读成"没接上"。

## 三·111、第 111 轮（A 类仍空，B 按分数取 [040] 里最便宜的一条）

**本轮实收口（1 组 / 1 条）**：`1724449858369568780` → **done**（134 帧 / 23.14fps / 5.79s）。

- 核实先于动手：`note` 与 `next` 都写「仍缺可拖拽的真实节点编辑器」，grep 后**机制早在**：`node-editor.html`（2025-11-12）
  + `src/core/node-graph-editor.js`（`move/connect/disconnect/add/remove/parameter/undo/redo`，事务式「快照→校验→整体重载」）
  + `src/ui/node-graph-editor.js`（`pointerdown` 抓标题移动、抓输出圆点拉线、点连线删除），模型层还有 `tests/node-graph-editor.mjs`。
  **缺的不是机制，是「真的用鼠标拖过一遍」** —— 此前没有任何测试驱动过指针事件。
- 新测 `tests/node-editor-drag-browser.cjs`（真鼠标事件）：拖 compose (480,240)→**(520,300)** 且拖动中读得到 `translate(…)`（跟手）；
  undo/redo 回位；点 `[data-edge="5"]` 的 `getPointAtLength(len/2)` 把 6 边删成 **5**（`via:mouse`，3px 描边真点中）；
  从 `compose:out` 拖到 `sink:in` 出现 pending 线并接回 **6** 边；bool→number 接线被拒（「未修改：端口类型不匹配」，快照逐字节不变）；
  `speed 20→40` 后一次 `tick(0.25)` 走 **10.0**、`tick(100)` 停在 **−33.8**，sink 回调 5 次、预览块 `transform` 有位移；
  导出/载入含布局（改 `layout.button=(60,40)` 后回放）；7 节点 / 6 边 / 13 端口 = 各节点 in+out 之和，页面 0 console 错误。
- 回归（本轮未改 `src/`，只确认旧口径没破）：`node-graph-editor.mjs`、`node-graph-runtime.mjs`、`node-graph-serialize.mjs`（21 checks）、
  `node-graph-browser.cjs`（上移 193.1px · sink 74 次）全 PASS。
- 账：**done 82→83 / partial 166→165**；`update-learning-counts.py` 仍报 285/285、remaining 0（它只算账面）。
- 口径说明：原片的节点画面是 Unity Inspector（组件卡 + 弧形端口线），本地画布外观是自定设计，**不冒充面板复刻**；
  框选/多选/对齐吸附属本地扩展、原片未展示，不计缺口。

**下一轮建议（第 112 轮）**：

1. **[048] 剩 3 条**（本组分数最高）：`1243228419162341379`（植被接收换密林再验 + 反射/单位影子）、`1181464374839521280`（跨格整墙/真洞口，先给墙加厚度）、`1769691526924292506`（球面 WFC/BFS 河网，整条管线）。
2. **[040] 只剩 1 条**：`1670064751181791233` 真 job 线程与四轮节奏 —— 本机无 Burst/Job 环境，**建议直接降 C**，别再排。
3. **[051]（3.33 但最贵）**：blobshadow/navribbon 模块确实不存在（r102 核实），5 条 partial，要排就整组一整轮。
4. 想再捡「已实现缺验收」型：先 `grep -rn "<机制名>" src/ *.html`，再决定写码还是写断言。

> 规律（第 111 轮补一条）：**同一句「仍缺 X」会在 `note`、`next`、附录三处各存一份，收口时要三处一起改** ——
> 本轮 1724 同时挂在 [008] 与 [040] 两个组的 `next` 里，只改一处下周就会被重新排期。
> 另：**「模块在」和「人用过」之间隔着指针事件** —— 模型层单测全绿不代表画布能拖，`pointerdown/move/up` 必须真跑一次。

## 三·110、第 110 轮（A 类仍空，B 最高分 [048] 第二轮）

**本轮实收口（1 组 / 1 条）**：`816748103193817088` → **done**（479 帧 / 16.70fps）。

- 核实先于动手：note 写「仍缺接进 battle.js、通口前视、共享 World 自动生成导航面」，grep 后三条**全已实现**
  （`steerTarget` 里 `continuousFlow → flowAim`、`portalAim` 默认在路径上、`navMeshFromLayeredGraph(this.graph)`），
  缺的是「从真实战斗里跑一遍并量出来」→ 判 A 性质，但组分数归 B（前几轮同类）。
- 本轮只加可观测量、没改转向逻辑：`BattleNavigation.flowStats{steer,used,rejected}` + `flowSummary()`（polys/verts/links/goals/graphNodes/portals/adopted），共 3 处小改。
- 新测 `tests/navmesh-battle-flow-browser.cjs`：导航面 poly **395 = graphNode 395** / 682 顶点 / 92 links（共享 World 分层图自动生成，非手搓）；
  c02 调试层实画 navPolys 395 / navEdges 1447；真实 Battle 8 人 16 跳 **steer 4941 / used 2205 / rejected 2736（adopted 0.446）**，关掉开关 steer 0；
  到达 on 7/8 = off 7/8。回归 `layered-continuous-flow.mjs`：过边连续 p90 **0.2831 vs 逐面 1.1885**（quad）、**0.1449 vs 1.0003**（mixed），24 人 22/23 到达。
- **一项如实不认**：本岛地面层有 1 人从起点不动（maxRemain 4.928），但**关掉连续流也卡同一个人** → 记成既有 `move()/sep` 瓶颈，不写进「本片机制缺口」。
- 另一项口径纠正：逐帧转向角 p90 在开/关之间**两个方向都测到过**（受间距分离支配），已从判据降为诊断量，不再拿它当"连续"的证据。

**下一轮建议（第 111 轮）**：

1. **[048] 剩 3 条**：`1243228419162341379`（植被接收换密林场景再验 + 反射/单位影子）、`1181464374839521280`（跨格整墙/真洞口，要给墙做成有厚度再开洞）、`1769691526924292506`（球面 WFC/BFS 河网，整条管线）。
2. **[040] `1724449858369568780`**（可拖拽节点编辑器，纯前端）仍是**最便宜的 done**，建议下一轮直接吃这一条。
3. **[051]（3.33）** blobshadow/navribbon 模块确实不存在（r102 核实），要排就整组一整轮。
4. 想再捡「已实现缺验收」型：先跑 `grep -rn "<机制名>" src/`，再决定写码还是写断言。

> 规律（第 110 轮补一条）：**把「接上了」变成「量出来了」，靠的是加计数器而不是加代码路径** —— 本轮转向逻辑一行没改，
> 只是让 `flowAim` 自己报数（steer/used/rejected），才第一次能说「真实战斗里走了 4941 次、采纳 2205 次」。
> 反过来说：**没有计数器的机制，在 done 门槛前等于没实现**，因为只能靠嘴说。

## 三·109、第 109 轮（历史 · A 类已空，转 B 最高分）

**A 类已吃干净**：TOP 表里路径还是裸 `A` 的组已不存在（[010]/[045]/[047] 均标「部分收口」），按规则转 B，最高分 **[048]（2.67）**，一轮只取 1 组。

**本轮实收口（1 组里 1 条）**：`1243228419162341379`（"Some moody clouds"，489 帧）——**仍 partial**，但缺口清单缩了一半。

- 核实先于动手：note 写「水/植被/远云影/模糊未完成」。grep 后确认 —— deck 三层的 `uBlur ∝ depth` 早就在（第 55 批），
  水与植被**确实没接**云影 → 这次是真 B，不是过期 note（与前几轮判法不同，也说明「先 grep 再判」能双向纠错）。
- 新增 ① 水面接收：`#setupWater` 片元 `col *= cloudShadowTone(vWorld)` + `Object.assign(this.waterUniforms, this.cloudShadow.uniforms)`（同一批 uniform 对象）；
  ② 远层单独弱档：`uCloudPuffsFar[24]` / `uCloudCountFar` / `uCloudFarRatio=0.42`，远层宽 ramp（`smoothstep(.02,.92)`）+ 半径 ×1.6 做软边，与近/中层相乘独立退化；
  `CloudDeckLayer.update()` 按层喂 (`feed(2…)+feed(1…)` 近/中，`feed(0, …, 1.6)` 远)。
- 新测 `tests/cloud-receiver-browser.cjs`（quad + mixed）：deck 实喂 `shadowPuffs 64 / farPuffs 24`、`farRatio 0.42`；
  quad 水面 near dark **8057**（平均变暗 1.0%）/ far **7887**（0.4%），mixed **18033**（2.28%）/ **17823**（0.94%）；关影逐像素恢复 **0**。
- 回归：`tests/cloud-deck-layer.mjs` PASS（测试桩补齐新 uniform）、`tests/cloud-shadow-browser.cjs` PASS（darker 52359 / restore 0 / natural 13941 / 无 console error）。
- **一项如实不认**：植被（`swayMaterial` 注入 `cloudShadowTone(vCldW)`，uniform 同一批对象，`customProgramCacheKey` 带 `-true`）在本场景
  只有 133px 植被、掩码内差分恒 **0** → 不写「植被已接」，测试里也只记录 `proven:false` 不断言。

**下一轮建议（第 110 轮）**：

1. **[048] 还剩三条 + 植被**：`1181464374839521280`（跨格整墙/真洞口，`buildings.js` 有 `crossCell` 可接）与 `816748103193817088`（导航面接 battle.js）都属「一个入口 + 一条回归」型；
   植被接收换**密林场景**（`?scene=forest` 或把实例放大到 ~1.2 单位）再验一次，若能出像素就顺手带 done。
2. **[040] 的 `1724449858369568780`**（可拖拽节点编辑器，纯前端）仍是最便宜的 done；`1670064751185978113`… 即 `1670064751181791233` 建议降 C。
3. **[041] / [044] / [050] / [053]–[055]（1.33）**：都要动生成器，成组排。
4. **[051]（3.33）** blobshadow/navribbon 确不存在（r102 核实），要排就整组一整轮。

> 规律（第 109 轮补一条）：**「接了线」和「证明了」必须分开记账** —— 本轮植被的着色器注入、uniform 共享、cacheKey 全对，
> 但像素差分 0，就是没接上。判 B 判 A 之外还要判第三条：**能不能观测**；观测不到就先别写进 note 的「已做」，否则下一轮会被自己骗。

> 表外收口（球面树冠总数口径 · `next[5]` 归因 · 单条自成一组）：`1768627849529893109`（229 帧·"...put this on a sphere"）
> **✔ 已收口（第 391 轮）** —— r389 立的「`sphere-runtime.html` 的 `crowns` 实例数 36 → 10 待查」**结案为口径错**：
> `CROWNS` 有 **3 个变体**各一个 `InstancedMesh`（`vegetation.js:479`），而 `tests/sphere-props-browser.cjs` 只扫 `crowns[0].m`
> ⇒ 台账里「36 → 10」是两轮的**变体 0 实例数**，被当成「树的总数」并列比较。
> 页面真跑读数：三变体 **[10,10,9] / 和 29 == `stats.trees` 29 == `crownPlacements` 29 == `trunks` 29**（四路自洽，`max.crowns 400` 远未顶）。
> 真实下降是**供给侧**：平地草格 **65 / 2023**（坡面 360、干燥 71），树/草格 0.446；`capKind` 那 12 行 `git diff` **一字未改**（树林过滤未腐化），
> 世界形态随 r350–r352 软坡/台地改动变成「坡多台少」（同页 `tufts 3712→6059`、`shrubs 556→776`）⇒ 树 ~104（推断）→ 29。
> 本轮**只改判据**：`crowns` 三变体全扫 + 新增 4 条**口径锁**（`ΣperVariant == n == stats.trees == trunks.count`、`meshCounts[i] >= perVariant[i]`），
> 今后「拿某一变体当总数」的比法会被门禁直接挡红。`sphere-props-browser` PASS（flat 22418px / noise 0 / restored 0）、
> `sphere-props.mjs` 5 组 ALL PASS、`sphere-sea-wrap-browser` PASS（shell 8385 v / 岸带 3.30e-7）。证据 `artifacts/coverage/1768627849529893109-review-r391.md`。
> 如实边界：没有 r286 的世界快照，「~104 → 29」只能给方向、不能逐格对账 —— 要逐格得先钉固定 seed 夹具（已进 `next`）。


## 三、第 108 轮已收口（历史 · 当时的第 109 轮建议已被本轮取代）

**第 119 轮补收两条（都是「机制在、只缺运行验收」）**：`1092709665199345664`（[046] k-pow 爆炸编排）与
`1447494168448753667`（[050] 方格对角四分 + 三层联合约束）→ 都判 done。两条 note 里的「仍缺」加起来挂了 6 轮以上，
grep 后发现 `explodeAt` / `jointSubtileCatalog` / `joint3d.html` 全在，且前者文件头就署了本片 ID。
规律再确认一次：**note 里的「缺某机制」先 grep，再分「有没有」与「像不像」两问**。done 93→94。

**第 108 轮实收口（1 组 / 2 条 `[042]` 剩余两条，都会「已实现缺验收」→ 组内 4/4 全 done）**：

- `1448039167057879048` **→ done**：第 65 轮记的「顶点竖棒层 / 共享边线网层 / walkthrough 自动计时 / 每轮换岛」四条**在 r56 C09 批次早已实现**，
  就是 `island-stages-c09.html?mode=talk`：六层 `tent → lattice → strokes → net → contour → color`，单轮 17.5s、4 轮共 70s。
  新测 `tests/island-stages-talk-browser.cjs`：4 轮 4 种子 55447/60185/64923/69661；帐篷层超级三角形竖棒边 29/25/24/27（平板层 0）；
  共享边线网 114 笔、画出比例 0.12→0.57→0.99→1.00、墨迹 4083→18970→32346→32758；逐笔线稿墨迹 395→11352→27642→33217 单调；
  不点按钮 4.4s 内自动 `lattice → strokes`（`createLayerTimeline`）；`walkthrough.auto()` 的 4200ms 计时推进早就在。
- `1447483550257799171` **→ done**：「连续换岛 + 先线稿后着色循环页」在 r56 C09 的 `island-build-c09.html?mode=reel` + `src/world/build-reel-c09.js` 里。
  新测 `tests/island-build-reel-browser.cjs`：阶段序 `color→wire→hold`（`colorFirst`）、4 轮种子 5/9/17/31 线段数 4513/3634/3940/2850 全不同、
  着色段 `worldVisible && drawn==0`、线稿段 `!worldVisible && 47→1125→2665→3634` 段逐笔累积、第 5 轮回卷 seed 5、自动播放 5.65s→6.84s 跨进线稿段。
- 组内已无剩余：`[042]` 4 条（1427 / 1430 / 1447 / 1448）全部 done。

**下一轮建议（第 109 轮）**：

1. **[048]（2.67，B 里最高）**：连续面内导航/坡高、跨格整墙、云影软化/水植被接收 —— 先按 `where` 的**机制名** grep（云影/墙裙/坡高），再判 A/B；r107 之后的规律是这类很可能已实现只缺验收。
2. **[040] 的 `1724449858369568780`**（可拖拽节点编辑器 + ScriptableObject 字段分组）：纯前端活，一个人能做完；`1670064751181791233` 建议**降 C**（真 job 线程，本机验不了）。
3. **[041] / [044] / [050] / [053]–[055]（1.33）**：每条都要动生成器，成组排，别单条吃。
4. **[051]（3.33 但最贵）**：blobshadow/navribbon 两个模块**确实不存在**（r102 核实），5 条 partial，要么整组排一整轮，要么继续放着。

> 规律（第 108 轮补一条）：**「机制未做」与「机制做了但没人跑过」在 note 里长得一模一样**。本轮两条又被记成"还差一层没写的机制"，
> 实际都在 r56 C09 批次里，只需要一支浏览器断言。判 B 之前先 `grep -rn "<机制名>" src/ *.html`，再决定是"写码"还是"写断言"。

## 三·107、第 107 轮已收口（历史）

**第 107 轮实收口（1 组 / 2 条 `[042]`，两条都是「已实现、只是没人从页面跑过」）**：

- `1427721874490933250` **→ done**：贴花累加 → line boil 与图集 padding **r56 的 `src/core/decal-accum.js` 已实现**
  （`DecalAtlas.stamp` 每帧盖轴对齐方块、环面绕回、`fillPadding` 复制对边、`seamBleed` 给度量），
  `src/world/view-c07.js` 的 `DecalBoil` 每帧 `step()` 并注入片元着色器（草顶/岩壁两张 chart）。
  新测 `tests/c07-skin-decal-browser.cjs`：关贴花两帧差分 **0**、开贴花相邻帧 changed **20395/31149**、
  每帧改图 499px、黄绿覆盖 **3717→11862→18706** 单调铺开、`pad=2` 且 `seamBleed(0/1)=0`。
- `1430227487376781317` **→ done**：全城一张总贴图 + 运行时热替换 **r56 的 `src/core/town-skin.js` + `src/world/town-skin-layer.js` 已实现**
  （128² 图集 / 60 色格 / 格均色=底板 / mip 不跨格 / `aC07Cell`+`aC07Ratio` / `scribble`/`paint`/`loadImage`/`toPNG` / 植物读同图）。
  同一支测试：36555 顶点全 skinned、26 色格、mismatch 0；写一笔差分 **12184px**、热替换整张 PNG **58909px**、
  平均色 [47.9,70.6,73.1]→[69.2,58.9,89.3]（偏洋红）、`sharedLeafTexture: true`。
- 组内剩两条：`1447483550257799171`（连续换岛 + 先线稿后着色循环页）、`1448039167057879048`（顶点竖棒层 / 共享边线网层 / walkthrough 自动计时 / 每轮换岛）。

**下一轮建议（第 108 轮）**：

1. **[042] 剩下两条一起做（B，1 组）**：`1448039167057879048` 的 `stroke-reveal.js/html` 已在，只缺「顶点竖棒层 + 共享边线网层 + 自动计时推进 + 每轮换岛」；
   `1447483550257799171` 的缺口就是「连续换岛循环页」——两个缺口其实是**同一张页面的两半**，合成一页最省。
2. **[048]（2.67）**：连续面内导航/坡高、跨格整墙、云影软化/水植被接收 —— 先 grep `where` 落点再判 A/B。
3. **[041] / [044] / [050] / [053]–[055]（1.33）**：每条都要动生成器，成组排。
4. **[040] 的 `1724449858369568780`**（可拖拽节点编辑器）仍值一吃；`1670064751181791233` 建议**降 C**。

> 规律（第 107 轮补一条）：**「卡点」标签自己也会过期** —— 本轮两条都被写成"无对应实现"，实际都是 r56 C07 批次就写好的模块，
> 只因当时没从页面跑过。判 A/B 前先按 `where` 里的**机制名**（贴花图集 / 总贴图 / 热替换）而不是文件名 grep 一遍。

## 三·106、第 106 轮已收口（历史）

**第 106 轮实收口（1 组 / 2 条 `[040]`）**：

- `1671840905957978113` **→ done**：墙裙残留 `cliffSkirt()`（掩埋台账 × 只剩屋顶 × 露在崖上，`ground-0.34` 内缩 `0.08`）+ 悬檐联动
  （同面 `ground..ground+0.45`、再缩进 `0.17`，**bands 与 notches 一一对应**）；页面按深度顺序画 `#7a705f` 墙裙与 24% 黑暗带。
  新测 `tests/terrain-burial-skirt.mjs` + `tests/terrain-burial-skirt-browser.cjs`（墙裙像素 313 · 带行 9 · 檐影 433）。
- `1654401054828638214` **→ done**：灰模 AO 与软阴（新模块 `src/terrain/clay-ao.js`：`vertexAO` 距离加权遮蔽、`sunShadow` 返回**被挡比例**做渐变、
  `shadeFactor` 合成 + 0.34 下限）+ 生成后地形微调（`tweakTerrain` 余弦 falloff 只改高度、不重铺拓扑 + `terraceArea`）。
  A/B 验收：灰模暗像素 2594→16334、亮度 167.3→159.0；台地 202.1→210.1（两次单调）。**口径纠正**：原片灰模的 AO 是**弱信号**（灰底+线框+白岸线，
  灰度只差一两档），本地实现比原片强，只对"凹处暗/背光面暗一档/边缘渐变"三条定性关系，不追像素等价。
- 组内剩两条：`1670064751181791233`（真 job 线程 + 四轮节奏，**卡环境**，本机验不了）、`1724449858369568780`（可拖拽节点编辑器 + ScriptableObject 字段分组）。

**下一轮建议（第 107 轮）**：

1. **[042] / [048]（各 2.67，B）**：三角剖分顶点竖棒层 / 共享边稀疏线网层、walkthrough 手点切换、连续换岛循环页 —— 都是「新建小页面 + 浏览器断言」型，比 [040] 便宜，一组约半天。
2. **[041] / [044] / [050] / [053]–[055]（1.33，B）**：拱顶接 `archedEntry`、无限网格收缩、四子格联合约束 —— 每条都要动生成器，成组排。
3. **[040] 的剩余两条**：若还想吃，只有 `1724449858369568780` 值得排（可拖拽编辑器是纯前端活）；`1670064751181791233` 建议**降 C**（环境不具备，别再来回排）。
4. **[047] 的 B/D 尾巴**仍是「整条立面管线」级，别单独排。

> 规律（第 106 轮补一条）：**同一份「缺口」描述里往往混着"原片强信号"与"原片弱信号"** —— 灰模 AO 在片子里只差一两档，
> 先按原尺寸帧量一次对比度，再决定实现强度；否则会把"比原片更对"当成"等价"，也会为了对上弱信号把整片压灰。

## 三·105、第 105 轮已收口（历史）

**第 105 轮实收口（1 组 / 2 条）**：

- [000] 灌木逐三角带宽：`1707497006640365880` + `1707490932017279035` **两条一并 → done**。
  「同机位」这一条卡了两轮，本轮用无量纲量解决：`R = 带厚像素 / 格心→该边的像素距离`（分子分母沿同一条
  面内方向被同一透视压缩，R 对机位不变）。新建 `tests/shrub-band-scale-browser.cjs`：640×640、把所选格子
  的 apothem 投到 130.1px（与原片 frame-0150 的 6× 线框量测 ≈130px 对齐），截图交给同一个
  `tools/shrub-salmon-metric.py`。结果 **原片 P90 18px / 本仓 20px，R 0.138 vs 0.154** —— 差 11% 且本仓偏厚，
  落在原片自身帧间跨度（P90 14–26px）内 → **`SHRUB_BAND.max` 维持 1.36，不改**。r101 记的「P90 只有 60%」
  是 1100×760 全景绝对像素 vs 640 特写绝对像素的口径错。
  另一条 `splitCells` 经全仓 grep **零命中**（同 r102 blobshadow、r103 architecture.html 的教训），真实三角化是
  `triC` 扇 + `edgeTri`；线框渲染 `artifacts/coverage/shrub-band-wire-r105.png` 已核对带子外沿落在外圈顶点。
- 回归：`shrub-band-peredge-browser` 13/13、`shrub-layer-band-browser` 11/11、`shrub-band-browser` 无 glError。

**下一轮建议（A 类已空，B 类按分数往下）**：

1. **[040]（分数 2.67，B 里最高，4 条 partial）**：四片各差一层机制 —— 灰模 AO 与软阴、真 job 线程（**卡在环境，本机验不了，这条要么降 C 要么只做慢放等价**）、墙裙残留与悬檐联动、可拖拽节点编辑器。建议排**整轮**，先做 `terrain-burial` 墙裙残留（落点最清楚）。
2. **[042] / [048]（各 2.67）**：三角剖分顶点竖棒层 / 共享边稀疏线网层、walkthrough 手点切换、连续换岛循环页 —— 都是「新建小页面 + 浏览器断言」型，比 [040] 便宜。
3. **[047] 的 B/D 尾巴** 仍是「整条立面管线」级，别单独排。

> 规律（第 105 轮补一条）：**「机位/缩放不可比」这种卡点，解法往往不是改常数，而是换一个无量纲量**。
> 本期把「像素厚度」换成「厚度 ÷ 同一帧的格心到边距离」，两轮的争论一次消失，而且结论是"不用改"。

## 三之一、第 104 轮已收口（历史）

**第 104 轮实收口**：

- [014] 903647529203634176 **→ done**：三条缺口**没有一条是"没实现"**，全是"没验收"——
  ① 待机斜举 40°/刺出压平/收矛抬回：`battle.js` 的矛矩阵早就是 `e.set(-pitch, angle, 0, 'YXZ')`，`spear-tilt-browser` 直接读实例 Z 轴：40.00 / 0.00 / 收矛中途 20.00→0.00；
  ② 「粉红放射状命中线」：原尺寸裁切复看确认是**整排压平的偏粉矛杆 + 白锥矛头**（`u.brace`，杆长前探 0.38），不是独立命中特效；
  ③ 伤害飘字 ↔ 刺击命中集：代码已同源（thrust 分支先取 `stepSpearThrust` 的 hits 再逐个 `#hit`），但**没有可观测的联动度量**，
  验收无法对数。本轮补 `damageStats.{hitSet, thrustFrames, lastThrustHits, lastThrustPopups, lastThrustKills}`（`lastThrust*` 每帧重写、没命中为 0）
  + 新测 `tests/spear-hit-popup-browser.cjs`：一刺穿两人 totalHits 2 = hitSet 2 = popups 2、两敌各只掉 1 血、每帧 popups==hits、
  飘字 unitId 就是被打中的那两个、致命一刺 popups 2 = hits 1 + kills 1 且 `damage:4` 与 `kill:10` 各一条。
- [047] **A 部分收口**：`opening-punch.html` 加第二排立面（跨两层高拱龛，龛高 1.0 = 2×楼层高 0.5、`rise=.30`），
  洞内/洞外掩码从"矩形近似"换成模块的 `isInsideOpening`；`tests/opening-punch-arch-browser.cjs`：下层透出 1.0000 / 上层 0.9999 /
  拱肩 2838px 泄漏 0 / 面积误差 0.1%，方洞那排（11 洞口 / 2 门）回归不破。**但该片剩余缺口是墙厚侧壁 + 接 buildings.js（D），维持 partial。**

**下一轮建议（A 类已吃干净，只剩 B）**：

1. **[000] 灌木 `SHRUB_BAND.max` 同机位重标定（B，1 轮）**：r101 已量出 P90 只有原片 ~60%，只差机位对齐这一步；该组 2 条 partial，可能一次带两条。
2. **[040]（分数 2.67，B 里最高）**：灰模 AO 与软阴、生成后地形微调、真 job 线程与四轮循环节奏、被吞墙面的墙裙残留与悬檐联动 —— 4 条 partial，但每条都要改机制。
3. **[047] 的 B/D 尾巴**：墙做成有厚度的体（前后两面 + 洞口四周侧壁）后模板在两侧都成立，再接 `buildings.js` 立面生成 —— 这条是"单页验收永远到不了 done"的典型，要排就先排整条管线。
4. 想吃"便宜 done"就先查 `next` 里**只剩一项且已实现**的组（[012]/[030]/[032] 类是素材上限，别再排）。

> 规律（第 104 轮补一条）：**`next` 里"未做/未联动"的描述会过期** —— [014] 三条被记成"没做/两处实现"，实际代码早就做了，只是没人量。
> 判 B 之前先 grep 落点，再决定是"写码"还是"写断言"；后者往往半小时就够，前者要一整轮。

## 三之二、第 103 轮已收口（历史）

**第 103 轮实收口**：

- [045] 1257213678056857600 **→ done**：片里要求的三件事（腿落到下方真正支撑、支撑点水平错开时折斜杆内倾、高腿通长杆分段+接头）**r56 的 `src/build/steel-r56.js` 已全部实现**（`legLanding` / `crank.foot=mix(p,支撑格心,.24)` / `solveTieLevels` + `joint()`），缺的只是运行验收 → 新增 `tests/steel-frame-browser.cjs`（腿 14 / 曲柄 6 / 内倾 0.1037 / 系杆 8 / 接头 18 / 关档 `steel=null`），页面 `build-r56.html?scene=steel` 两视角截图核过。**旧 `where` 写的 `architecture.html` 是文档页、不承载钢架**（同 r102 的教训）。
- [010] **A 部分收口**：四条页面入口都补上并出运行验收 —— `grids.html` 平移窗口（origin 6 方向 + `windowSeam`，最大差 ≤7.9e-15）、`wfc.html` tile 存活诊断（147 格 / 24 tile 全活 / 窄册对照把唯一 tile 判死）、`navmesh-flow.html` 漏斗路径（逐边中点 14.84 → 漏斗 13.37 → 捷径 13.10，折角 7→3→2）、`ui.html` 等墨量图标（8 个路径图标线宽 1.55–2.45，墨量离散度 0.296→0.199→0.037）。**但该组三条 partial 的剩余缺口是 B**（真流式/疏密均匀度、漏斗接 battle.js、walk-reach 接生成器、texel-owner 接烘焙、图稿与游戏语义），页面入口做完**不翻 done**。

**下一轮建议（A 类只剩 [047] 一组）**：

1. **[047] `opening-punch.html`（A 的一半，0.5 轮）**：`opening-punch.js` 的 `rise>0` 跨两层高拱龛已在，缺运行断言；但片子的剩余缺口是 **墙体厚度/洞口侧壁 + 接 buildings.js**（D），所以**就算补了拱龛断言也仍是 partial** —— 若只想拿 done，跳过它。
2. **[014] 长矛 40°（B 但小，1 轮）**：它同时挡住 903647529203634176 的 done，是当前"单个缺口挡住一条 done"里最便宜的一条。
3. **[000] 灌木 `SHRUB_BAND.max` 同机位重标定（B，1 轮）**：r101 已量出 P90 只有原片 ~60%，只差机位对齐这一步。
4. 想吃 A 的惯性收益就先做 **[010] 剩下的 B 接线**中的 `walk-reach`（接生成器默认流程，会影响可达比例，必须在同轮跑 3 条回归）。

> 规律（第 103 轮补一条）：**A 判据要连带看"这条片子还有没有别的 B/C 缺口"** —— [010] 的页面入口是真 A，但片子本身的 done 门槛在 B 上，所以 A 做完只能提高 `acceptanceScope`，不能翻状态。判 A 时先看 `note` 末尾的「仍缺 …」，再看 `where` 的模块是否存在。

## 三之三、第 102 轮已收口（历史）

**本轮已收口（表内路径改成 C，不再排期）**：

- [009] 903647529203634176 伤害飘字：r60 记成「未做」的两项其实已实现 → 补 `damage-numbers-kick.mjs` 19/19 + `damage-kick-browser.cjs` 9/9；该片仍 partial，只剩长矛 40°（[014]）。

- [001] 837 火光探针：`battle-c01#fireGlow` 暴露 `fireStats`，`stain-joint-curve` 13/13（火 0s / 地面 0.017s）；该片只剩「爆燃三层高度」。

- [051] 纠错：blobshadow/navribbon **模块不存在**，从 A 降 B（别再把「未覆盖」当「只缺验收」）。

**下一轮建议（A 类只剩 3 组）**：

1. **[010] 9 个模块的页面入口**（A，0.5 轮）：`grids.html` 平移窗口、`wfc.html` 诊断面板、`navmesh-flow.html` 漏斗路径、`ui.html` 等墨量图标 —— 模块已有 node 验收，缺页面入口与运行截图；这组一次能带动 3 条 partial。

2. **[045] `architecture.html`**（A）：文件在，悬空体块缺斜撑/偏移支撑/腿分段，且未出运行验收。

3. **[047] `opening-punch.html`**（A）：`opening-punch.js` 已在，缺跨两层高拱龛的运行验收与断言。

4. 若 A 类吃干净：转 **[014]（长矛 40°，B 但小）** —— 它同时挡住 903647529203634176 的 done。

> 规律：**A 类的共性是「模块已存在、只是没人从页面上跑过」**。这类每组成本最低、对 done 的增量最直接，应该先扫干净再碰 B。

### 第 315 轮 · 表内无可收组（A 0 行 / B 只剩 1459 待拍板）→ 收 `next[0]` 的 blotch 主材质 coverage 不稳（定案为夹具缺陷）

- **取组依据**：`lock status` **IDLE** → `?:8769` **200**（serve.py `01:57`，未满 6h）→ `sleep 0` → `lock start r315-2026-11-28T19:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。
- **本轮重做一次逐行核对（不凭记忆）**：TOP 18 路径列 `grep -c '| **A** |'` 的 3 处命中全是叙述文字（0 行）；附录 108 组按「行内 18 位 ID → `data.js` status」逐行重算 → 未标 ✔ 的 **7 行**（`[009] [018] [020] [032] [034] [036] [037]`）片全部 done/ref、0 partial；全仓 partial 仅 `1459169210752507904`（等人拍板）。→ **A 类吃干净、B 类无组**，按「一次只取 1 组」取 `next[0]`。
- **结论**：`tests/blotch-browser.cjs` 的 `surface isolation failed 0,0,0` **不是产品缺陷**——强制重建程序的捕获显示 `hasBlotch/hasColorFrag/uBlotch` 全 true，真实世界网格冻时间轴 A/B 差分 8681px；真因是夹具少给 `aEdge/aBand/aMountainTone`（缺省 0）导致三块平面**只第一块进帧**（分区面积 **16384/0/0**，补齐后 **16384/16384/16384**）。r314 的「1 有 3 无」与 r311 的 `0/11727/35181` 三态同源。
- **改法**：只改测试属性表，`src/` 零改动；`tests/blotch-browser.cjs` **PASS**，mixed/quad 均 `[0,11727,0]` 且**复跑同值**；回归 `blotch-tone.mjs` 20/20、`blotch-atlas.mjs` PASS、`blotch-tone-gpu-browser.cjs` 10/10。证据 `artifacts/coverage/blotch-main-material-r315.md`。
- **账**：285/285 不变，done 247 / partial 1 / ref 15 / na 22（本轮不改任何片）。
- **规律（第 155 条）**：「同一段代码时好时坏」先分**实现不稳**与**夹具不稳**：夹具要补齐 `src/` 实际读的全部 `attribute`（缺省 0 会静默裁片元），别急着换 cacheKey/defines 猜着色器。
- **规律（第 158 条）**：**判据里写死的槽位数/尺寸常数是定时炸弹** —— 凡是「模块实况能反推」的数（图集槽表 = 烘焙次数×8、槽尺寸 = CELL+16）必须从模块反推，并配一条「跨场景尺寸表逐字相同」；否则加一张烘焙（r214 近云）就红，而红因常被误读成产品回退。
- **规律（第 159 条）**：**「某物存在」的判据要跟着当前渲染路径走**。同一件事换过实现（r182 镜像双网格 → RTT 平面反射）后，旧 `visible===true` 必红；正确写法是点名新路径的实账（`enabled` + `rt` 尺寸 + 镜像矩阵/共享几何），不是删断言图绿。
- **规律（第 160 条）**：**名义值 ≠ 实测量**。带「场 march + 次序约束」的几何参数（岸裙 halo）实测恒被压到名义的 0.88–0.92、且 ≥2.5 档起次线性；判据要写成「相对名义的比例区间 + 四档单调 + cap 恰好生效（`max===haloTarget`）」三条，钉死名义值 ±0.05 是假精确。

## 四、附录：108 组全表

| 组 | 主题 | 类型 | 路径 | partial | 涉及片 | 标题 |
|---|---|---|---|---|---|---|
| [000] | 植被/灌木/天气 | 缺口 | ✔ 已收口（第 105 轮） | 0 | 2 | 缺口（第 101 轮 · 灌木 600+257）：同口径重测后 **P50 对上（本仓 4px vs 原片 4–6px），P90 只有原片 ~60%（本仓 10px vs 原片 1 |
| [001] | 烟火/战斗表现 | 续项 | C | 1 | 1 | 已收口（第 102 轮 · 837 火光探针）：`battle-c01#fireGlow` 末尾暴露 `fireStats={t,houses,lit,intensity,disc |
| [002] | 其他 | 定案 | C | 1 | 1 | 定案（第 101 轮 · 912）：绝对 α 已到素材上限 —— 400×400 / JPEG q≈88 下柱内残余 11.98 与平坦区噪声底 5.12 只差 2.3×，任何 α |
| [003] | 天光柱 | 纪律 | C | 1 | 1 | 纪律（第 101 轮 · 已落地并关闭）：`tests/worldmesh-setter-guard.mjs` 8/8，含**突变测试**（删 `set bandTri` 立刻红） |
| [004] | 体素/光照/材质 | 定案 | C | 2 | 2 | 定案（第 97 轮·体素 794993371261665280）：色板已按实测换成灰青族（H 156–204°/S 12–16%），页面抄的第二份旧色板已删（改 `import L |
| [005] | 体素/光照/材质 | 定案 | C | 1 | 1 | 定案（第 93 轮·天光柱）：触发源**永久降级**（同 r91），列在此仅为提醒别再排期。寿命 0.46s 已按两窗各 15 帧标定。 |
| [006] | 导航/流场 | 纪律 | C | 2 | 2 | 纪律（第 93 轮·流场）：389 帧只有格边骨架线 + 色块，无箭头/流线/图例 → `continuousFlow` 接 battle.js 无原片依据，维持「本仓扩展、不排队 |
| [007] | 网格/拓扑/生成 | 缺口 | ✔ 已收口（第 115 轮） | 0 | 2 | 缺口（第 83 轮结论·流场）：LOD 第 9 次测不出 → 永久维持「不适用」（两条片子都是固定等轴 + 整岛入画 + 无图例，r75 已在 badnorth 实景页给出透视解释 |
| [008] | 体素/光照/材质 | 缺口 | ✔ 已收口（第 111 轮） | 0 | 1 | 已收口（第 111 轮 · 节点图 1724449858369568780 → done）：serialize/fromJSON/NODE_REGISTRY + 只读连线图早在第 61 轮落地；本轮核出「仍缺可拖拽的真节点编辑」是过期 note —— `node-editor.html` + `src/core/node-graph-editor.js` 早已实现拖动/拖线/点线删除/参数/撤销重做/导出含布局，缺的是真鼠标验收 → 新测 `tests/node-editor-drag-browser.cjs` 补齐。该组已无剩余 partial。 |
| [009] | 烟火/战斗表现 | 续项 | C | 1 | 1 | 已收口（第 102 轮 · 伤害飘字 903647529203634176）：r60 记成「机制未做」的两项其实 56 批 C02 已实现，本轮补验收 `tests/damage- |
| [010] | 网格/拓扑/生成 | 续项 | ✔ 已收口（第 135 轮） | 3 | 6 | 第 50 轮迁入的 9 个模块大多只有 node 验收：页面入口（grids.html 平移窗口、wfc.html 诊断面板、navmesh-flow.html 漏斗路径、ui.h |
| [011] | 网格/拓扑/生成 | 缺口 | B | 1 | 1 | 缺口（第 48 轮实测·导航面流场）：共边带混合已把跨面差压到 0°，但流向仍是「面内线性」，面上到崖边那一格方向仍偏直（沿 z=2.2 直线 0.02 步长最大跳 4.77°）； |
| [012] | 网格/拓扑/生成 | 缺口 | B | 0 | 1 | 缺口（第 47 轮新发现·多格 tile）：未接共享 World；构件是体块，缺原片带窗洞/栏杆的美术模块；无限高只到 24 层上限（793545297376972801） |
| [013] | 网格/拓扑/生成 | 续项 | B | 1 | 2 | navmesh-flow 接进 battle.js（替换格心流场 + 通口前视），导航面从共享 World 分层导航自动生成；multitile WFC 接进共享 World（多格 |
| [014] | 烟火/战斗表现 | 缺口 | ✔ 已收口（第 104 轮） | 0 | 1 | 已收口（第 104 轮 · 长矛 903647529203634176 → done）：三条全是「已实现缺验收」——斜举 40°/刺出压平/收矛抬回（spear-tilt 40.00→0.00→20.00）、「粉红放射线」实为整排压平矛杆+白锥矛头（spear-brace）、伤害飘字与命中集同源（新增 linkage 度量 + `tests/spear-hit-popup-browser.cjs`：totalHits=hitSet=popups=2）。 |
| [015] | 烟火/战斗表现 | 缺口 | B | 0 | 1 | 缺口（第 43 轮新发现·精灵）：方向歧义度量不是标定过的违和度，小尺寸仍要目视；单方向精灵模式无逐单位 UV 血斑/受击摆动，战斗场景第 0 波无守军导致截图看不到成队精灵（96 |
| [016] | 烟火/战斗表现 | 缺口 | B | 0 | 1 | 缺口：火焰粒子颜色与尺寸解耦——旧粒子（橙红档）尺寸已 <1px，画面只剩奶白核心；要么给色带加可见下限，要么把橙红档放到更大/更长寿的独立粒子层，补片中光晕与飘散火星（10569 |
| [017] | 网格/拓扑/生成 | 续项 | B | 0 | 2 | 体素梯度软化网格并约束硬边、形变碰撞及表面光照剩余缺口 |
| [018] | 体素/光照/材质 | 缺口 | B | 0 | 1 | 缺口（低优先）：角色外观分件与 UV 渐变调试材质（v 方向色带看 UV 朝向/翻转）（847717312912211970） |
| [019] | 导航/流场 | 缺口 | B | 1 | 1 | 缺口：小队占位线网——凹形占位应沿格边界而非凸包、接进 battle.js 选中态并随 world.top 贴地、旗顶悬空白菱形标记、箭矢细白轨迹线（883447205176238 |
| [020] | 植被/灌木/天气 | 缺口 | B | 0 | 1 | 缺口：战斗 HUD 层——血泊贴地累积贴花与尸体层、登陆木跳板、旗布摆动相位、飘字数值取自击杀还是伤害（839067977781768193） |
| [021] | 体素/光照/材质 | 缺口 | B | 1 | 2 | 缺口：等值面渲染层——水面只有浅色椭圆没有真平面倒影；过渡中的碎片应当是暗色（背光/内翻），现在是亮色；水线是落地边折线而不是沿等值面等距外扩的带状轮廓（8188574088481 |
| [022] | 烟火/战斗表现 | 缺口 | ✔ 已收口（r56 C04 + 本轮核账） | 0 | 1 | 已收口（`832633189277409280` → done）：分层混合 r56 已在 `field-surface-c04.js`（layeredPlan 房子不进场 / housesAt 同时窗 / houseTriangles 硬边几何）+ `field-surface-3d.html`「房子硬边分层」开关；本轮补 `houseSupport` 足印着座检查并实测修两栋房（A 细柱顶房悬空 1.25 格、B 靠塔房被塔缘埋 1.5 格），新测 `tests/field-surface-layered.mjs` 6 项 PASS |
| [023] | 烟火/战斗表现 | 缺口 | ✔ 已收口（第 190 轮） | 0 | 1 | 第 190 轮：`816332161036984320`（177 帧·Unity Trajectory Calculator）→ done —— 三条缺口逐条核：①「场景碰撞截断」**撤销**（全片无实体块，弧线只被地面线/视口截断）；②「二次阻力档」真缺口 → `dragModel: linear / quadratic`（RK4 + 落地回插 + `quadMaxReach` 缓存）全线透传，页面 `#model`/`?model=quadratic`；③「第三行读不到」过期（4× 裁切只露字符顶部，Gravity 滑杆 r56 已有）。片内不可判已量化：同 45° 射程匹配后两档最大差 **1.89% 射程**（≈2px < 25px 划线）。 |
| [024] | 导航/流场 | 缺口 | B | 1 | 2 | 缺口：整个队列层缺失——成列行军（沿同一路径固定间距排队、拐角内圈减速）、跨层列队（上台阶拉成竖列、脚贴地）、到达后展开成 3–4 排方块的落位；片中有等弧长白色引导点可作调试视图 |
| [025] | 体素/光照/材质 | 缺口 | B | 1 | 1 | 缺口：路线/轨迹编辑器——gizmo 拖检查点后重采样并显示点数与总长、累积轨迹模式（点只增不减）、quad 面三角剖分线调试层（现有 aomesh 只画体素壳）(81015748 |
| [026] | 体素/光照/材质 | 缺口 | B | 1 | 1 | 缺口：球面胞元壳还是只有整格一级——片子里每格内部是一坨多层小方块（两级尺度），另外装配起点只能取默认根、不能指定从哪一格起长，表面也没有生物群系斑块着色（784848286272 |
| [027] | 网格/拓扑/生成 | 缺口 | B | 1 | 1 | 缺口：球面星球的两级尺度没做——片中同一块壳上既有跨多格的平滑大平板，又有一整片格内细分的小方块碎片堆（每块独立朝向/高度），本仓胞元只有整格一级，格内无细分（7848475888 |
| [028] | 其他 | 缺口 | B | 1 | 1 | 缺口：装配起点固定在最高格，片子是从一处随机位置起长；planet.js 的 root 参数已留但页面没入口；片中同层还有细碎凹坑没做（784847933686575104） |
| [029] | 网格/拓扑/生成 | 缺口 | ✔ 已收口（第 127 轮） | 1 | 1 | 已收口（第 127 轮 · `1313837640366596096` → done）：四条「都没有」核实后是**两过期 + 一条本片不存在** —— ①建筑随岛抬升本来就在（`liftColumns` 整列抬，本轮量出建筑体素 **116** 个全在 ≥6 层、环内最低实心层 = **4 = lift+1**、1–3 层全空、环外仍有 >50 格贴地）；②「白色蝶形小构件」是把 **4 片桨叶**误读成两片小方板，按 3× 裁切重做为**黄短舱 + 4 片白桨叶**（28 桨位/112 桨叶）+ **船壳皮**（黄鼓边带 268 三角 + 红舷缘 + 99 舷窗）+ **带斜撑的锥形腿**（56 腿/112 撑）+ 56 榀桁架摇篮；③「飞行操控状态机」本片 315 帧纯转台、无起飞/平移/悬停镜头，按「片中没拍到的机制不记缺口」不计；新测 `tests/flying-town-c06-browser.cjs`（桨叶像素 A/B **2103→503**、噪声 0、差分 11670）；抬升侧壁仍是岩层带、船壳无板缝铆钉属造型差 |
| [030] | 其他 | 缺口 | B | 0 | 1 | 缺口：2016 早期演示片里整片拆解/重建的时序定不下来（9.94fps 下块整块出现消失、顺序无规律），要复刻建造动画得另找 2018+ 带逐块过程的素材（80685621226 |
| [031] | 烟火/战斗表现 | 缺口 | B | 0 | 1 | 缺口：血腥开关只做了后果（血迹/血滴/尸体整层消失），原片拍不到面板，开关样式与 break-glass 部件无从对照；血在深浅底材上的色差用单一色近似（9991917609444 |
| [032] | 网格/拓扑/生成 | 缺口 | B | 0 | 1 | 缺口：AO 烘焙网格视图是实心体素壳、不是原片那摞半透明层叠薄板；且本仓建筑不走体素，壳里只有地形台地、没有建筑体积（1298689301488775169 第 329–359 帧 |
| [033] | 网格/拓扑/生成 | 续项 | ✔ 已收口（第 127 轮） | 1 | 1 | 已收口（第 127 轮 · `1313837640366596096` → done，4 张联系表全看 + 3 张 3× 裁切）：核实与收口动作见 [029] 行 |
| [034] | 烟火/战斗表现 | 缺口 | B | 1 | 1 | 缺口：血迹只有一套空间，原作躯干走皮肤空间、盔与手臂走精灵空间（片 999185422403055616 的 0096 用棋盘格画出这条界线）；斑块是整面块状，与 PALETTE_ |
| [035] | 植被/灌木/天气 | 续项 | ✔ 已收口（第 297 轮） | 0 | 1 | 已收口（第 297 轮 · `972829402873716737` → done）：①「线配色偏淡」真病根是**顶点色色彩空间**（sRGB 数值被 three 当线性色 → 粉彩抬成近白），改 `kLin()` 转线性后 chroma p95=95；②「网格底线」核实为片内**不存在**的白格网层（9728 全 537 帧零出现、9018 只在两段 15 帧短暂出现）→ 拆成 `view.flowGridOn`（默认关，`?flowgrid=1`）；③「逐格白色方向箭头」r296 已证伪（白标记=窄道白点链 + 植被小花）。证据 `artifacts/coverage/972829402873716737-review-r297.md`，新测 `tests/flow-grid-default-browser.cjs` |
| [036] | 网格/拓扑/生成 | 缺口 | B | 0 | 1 | 缺口：可走图缺格角红点与背景六边形网格线框；削台档数（2 档）是自定的，片子里看不出原作者削几档，也没有「削之前」的对照（917405214638006273） |
| [037] | 烟火/战斗表现 | 缺口 | B | 1 | 1 | 缺口：片中的血流飞溅是贴图/精灵，我们的血滴 Points 只做可见化不参与命中；崖壁流挂宽度/长度仍是随机（912691357440978945） |
| [038] | 植被/灌木/天气 | 续项 | B | 0 | 4 | 第 30 轮缺口：色斑缺原作 atlas / 受控跨崖采样，配色不随生态变化；树冠瓣径比偏均匀、缺顶部亮边；草簇是概率撒点，缺沿台地边缘的连续边带与 7–9 瓣；逆光的阴影遮罩仍是 |
| [039] | 网格/拓扑/生成 | 续项 | B | 0 | 4 | 第 29 轮缺口：投影暗部幅度仍比片中亮一档、无 less-contrast 档；texture-only / light-only 只作用于共用 town 材质；灯塔塔身红白分层 |
| [040] | 网格/拓扑/生成 | 续项 | B | 4 | 4 | 第 20 轮缺口：灰模阶段的 AO 与软阴、生成后地形微调、真 job 线程与四轮循环节奏、被吞墙面的墙裙残留与悬檐联动、节点图缺可视化连线编辑器与 ScriptableObjec |
| [041] | 网格/拓扑/生成 | 续项 | ✔ 部分收口（第 116 轮 · 1/4 片） | 2 | 4 | 第 116 轮：`1459169210752507904` 三条缺口核实为误读（格心无彩色小块=补丁缝+三角带小三角边，格心只有对角线 X；全片无透视；无 world 实景），补丁着色层（三族吸附 + 补丁连通块 + 品红缝 + 绿填三角格 + 对角线）落 `src/core/grid-wireframe.js#patchLayout` + `grid-graph.html?mode=patch`，新测 `tests/grid-patch-families-browser.cjs`；仍缺补丁级刚性（153 块/抖动 14.99° vs 原片约 8 块/0°），片维持 partial |
| [042] | 植被/灌木/天气 | 续项 | ✔ 已收口（第 108 轮） | 0 | 4 | 已收口（第 108 轮 · 4/4 片全 done）：第 18 轮记的四条缺口（顶点竖棒/共享边线网/自动计时/换岛、连续换岛循环页、贴花累加、总贴图热替换）**全是 r56 已实现只缺验收**；本轮补 `tests/island-stages-talk-browser.cjs`（六层 4 轮换岛 + 自动推进）与 `tests/island-build-reel-browser.cjs`（4 轮 4 岛循环 showreel）。 |
| [043] | 其他 | 续项 | B | 1 | 4 | 第 17 轮缺口：view.js 仍是透视相机，未接混合投影（要同步 pick() 的 raycast、水面倒影、轮廓层相机矩阵与 k 开关），逐像素匹配未做 |
| [044] | 网格/拓扑/生成 | 续项 | ✔ 已收口（第 117 轮 · 2/2） | 0 | 4 | 第 117 轮两条一并 done：1275089608758484992（教堂高拱龛，补后墙形制 + `backWall`/`steps` 量具 + tests/church-niche-browser.cjs，蓝后墙像素 34505→关档 0）；1302686201401442309（无限网格松弛，`relaxPolygons` 加 areaPull=0.85 面积拉回，收缩格 27→0、最小 0.450→0.640、最大拉伸 1.83→1.52、翻折 0、接缝 4e-15，新测 tests/infinite-area-pull.mjs）|
| [045] | 其他 | 续项 | ✔ 已收口（第 103 轮） | 1 | 4 | 第 15 轮缺口：悬空体块缺斜撑/偏移支撑/腿分段（architecture.html 未出运行验收） |
| [046] | 烟火/战斗表现 | 续项 | B | 2 | 4 | 第 13 轮缺口：爆炸缺 explodeAt(point) 一次性编排（环+火球+烟+焦痕+火星时序）与焦痕贴片；缺 3D 等值面模块（marching cubes）与生长动画、m |
| [047] | 体素/光照/材质 | 续项 | ✔ 已收口（第 132 轮） | 1 | 4 | 第 14 轮缺口（由 CHANGELOG 重建）：做到哪：新增 `src/render/opening-punch.js`（`planFacade` 校验洞口并给解析面积；`cre |
| [048] | 植被/灌木/天气 | 续项 | ✔ 已收口（第 138 轮 · 4/4 片全 done） | 0 | 4 | 第 113 轮：`1181464374839521280` → done —— 跨格整墙/真洞口核实为 r55 已实现（`facadeRuns` 163 条全多跨、跨边界违例 51→0；`archCutout` + `wallStrip` 真不画拱形墙条并补洞壁/拱腹/内立面），补 `archCuts` 面积账（误差 1.98e-5）+ 新测 `tests/facade-arch-cutout-browser.cjs` + `building-components.html` 补两个开关；第 138 轮 `1769` → done（球面 DFS/BFS 河网核实为过期账，缺的是运行验收 + 河面画在河床被沟壁挡成干沟，改画岸高；新测 tests/planet-rivers-c09-browser.cjs）。组内 4/4 片全 done |
| [049] | 网格/拓扑/生成 | 续项 | B | 1 | 2 | 拓扑续项：游戏手柄/连刷适配、完整高度段/飞岛支撑；1747帧不重计 |
| [050] | 网格/拓扑/生成 | 续项 | B | 2 | 2 | 子格续项：四子格联合模块约束、3Dtile/共享World生成适配；本批561帧不重复计数 |
| [051] | 导航/流场 | 续项 | ✔ 部分收口（第 114 轮 · 1/5 片） | 4 | 5 | 第 114 轮：820977247083528192 → done（接触软盘/跨格/光偏/坡面拟合/measure 全在 53 批 G5 + 55 批 G3，只缺页面入口与运行验收，新测 tests/unit-shadow-contact-disc-browser.cjs）。仍剩 4：2 条卡原片算法未公开、2 条卡 navribbon 模块不存在 |
| [052] | 体素/光照/材质 | 续项 | ✔ 已收口（第 118 轮 · 2/2） | 0 | 2 | 第 118 轮两条一并 done：投影往返（`liftToSphere.roundTrip` 1.06e-15）、动态重三角化（`relaxRetriangulate` 每轮改边 18→4→1→2→0）、完整视觉（`planet.html?stages=1` 四阶段真快照 + `sphere-insert.html` 插入回放）核实早就实现；真缺的是**极点鲁棒性** → `stereo-insert-c06.js#poleGuard`（极点选点 + det=+1 真旋转 + 重合点合并；旧路径极点重合 RangeError、次北点 1e-4 rad r=2.00e4→6.53，收敛 3.06e3×），新测 `tests/sphere-pole-guard.mjs` + `tests/sphere-insert-guard-browser.cjs`（396 面=2n−4、Euler 2、往返 1.17e-15）|
| [053] | 网格/拓扑/生成 | 续项 | ✔ 已收口（第 120 轮 · 2/2 片） | 0 | 2 | 第 120 轮两条一并 done：`1677242779162877952`（三角图压力测试）—— 增量插点 + `flip/legalize/check(Infinity)` + `trigraph-edit-c08.js` 局部编辑（addTracked 边差分 / removeVertex 星形环耳切+Lawson / moveVertex 回滚），新测 `tests/trigraph-c08-browser.cjs`（200 步 verts200/tris385/染色边33、全查 401 面 流形✓ Delaunay✓ 退化0；删5点/移5点仍✓）；`1458921394855718917`（Half Edge 探索）—— `halfedge.js` 显式 next/prev/twin + boundaryLoops + vertexFan + splitQuads，`halfedge-patch-c08.js` 复现「方块组→剩余区域环→间隙三角→合成网格」，本轮补 `halfedge-c08.html`「切四边形」入口，新测 `tests/halfedge-c08-browser.cjs`（loops 14/errors 0、euler 1/fullLoops 1、切 51 格出 46 三角=2×23 缝 Euler1 环1 错误0 面积Δ0） |
| [054] | 网格/拓扑/生成 | 续项 | ✔ 已收口（第 121 轮 · 2/2 片） | 0 | 2 | 第 121 轮两条一并 done：`1670790425232175108`（三档纯格型岛）—— `grid-kinds-c08.js` PURE_GRIDS + `app.js:40` 的 `?grid=hex|square|tri` 挂钩早已在（r56 C08，只出过 node 测试），本轮补运行验收 `tests/grid-kinds-hex-island-browser.cjs`（每格恒 6/4/3 边、顶点最多 3/4/6 格共用、V−E+F=1、互反违例 0、陆地 95/6层·372/8层·576/10层、格线段÷陆地格 8.284/4.126/2.821）；`1669315384619540487`（每种子都出好岛）—— `island-quality-c09.js`（islandReport/ISLAND_RULES/consistentIsland/pruneIslets）+ `islands-c09.html` 连播页，补 `tests/island-quality-consistent-browser.cjs`（连播 4 座全 cool、tries 2,1,1,2；关体检扫 8 种子 2 座不合格；shore 152/180/138/152；四阶段 5→6→18(override黑)→22）。口径差：原片软坡/六棱柱/美术级小屋群 ≠ 本仓台地阶与宽平岛型，属美术差、不计缺口 |
| [055] | 网格/拓扑/生成 | 续项 | ✔ 部分收口（第 122 轮 · 1/2 片） | 1 | 2 | 第 122 轮：`1579478470098243584` → done —— 「完整原cage/3D碰撞仍缺」是过期账（`src/terrain/cage-c09.js` 的 cageWallPoint/cageSlice/insideCage/cageCollider 在 r56 C09-D，文件头署本片 ID；只有 node 测试、没有页面运行验收，cage.html 提示语还写「未实现」），补「笼碰撞探针」+ 新测 `tests/cage-deform-browser.cjs`（壁面点 45 最大偏差 0、弯曲 0.0664/0.0661、pushOut inside=false 余量=r、terrain-collide 认同、`?mode=cage` wire→hold→color）。仍剩 `1579474420749725696` 完整坡面/模块联合生成（原片算法未公开，C） |
| [056] | 建筑/模块 | 续项 | B | 2 | 4 | 原版新增模块后续：拱券楔石/净空与任意塔基全局楼层线；当前仅静态部分映射，先配文/逐帧再优化 |
| [057] | 其他 | 续项 | B | 2 | 2 | 层级平滑续项：原模块/材质三角边语义与完整三模式、3D保形/侧壁自交；266帧已学不重计 |
| [058] | 网格/拓扑/生成 | 续项 | B | 2 | 2 | 球面续项：模块目标形状/多格冲突和侧壁穿插、原海陆/河网及World融合；708帧已学不重计 |
| [059] | 导航/流场 | 续项 | B | 2 | 2 | 河网续项：完整约束坍缩/BFS缓坡、开凿历史与复杂汇流/球面导航；792帧已学不重计 |
| [060] | 体素/光照/材质 | 续项 | B | 1 | 2 | 球面海陆纹理/岸缘混合仍待实现，242帧已学；山体原atlas/混合成本/完整接口待补，234帧已学不重计 |
| [061] | 体素/光照/材质 | 续项 | ✔ 已收口（第 144 轮 · 2/2 片） | 0 | 2 | 第 144 轮：`1482011744843223042`（384 帧·程序化法线反差细线）→ done —— 旧 note【卡点·B 美术资产】误标（原文就是 procedural normal map），真缺陷是 `outline-pass.js` 阈值重构后本开关按旧字符串 patch 合成着色器抛 `composite token missing`（且抛在 outline 已开之后 → 几何描边留在天上）+ off→on 二次 patch + 线源未限定（云/天空进法线遍）；改法=直接设 `uNormalThreshold` uniform、原始源码只存一次、线源限定共享地形材质（`c11NormalOnly`），新测 `tests/normal-line-scope-browser.cjs`（线密度 91→172→91‰ 幂等、天空/海面线 0、线宽 p50 2 p90 3 = 原片同口径）。  第 140 轮：`1478114309263839244`（346 帧·径向大小排序 UV 图集）→ done —— 旧 note「原UV流程未实现」核实为过期账（`uv-radial-atlas.js` r56 C11 署本片 ID：topMergeCharts 朝上合并+竖直投影+崖柱脚印成洞、radialChartPack 按面积从页心向外、clipIsland 同构测试岛），缺的只是浏览器验收；新测 `tests/uv-radial-atlas-browser.cjs`（中心片 30.7% 带 1 洞、重叠 0、面积~距离 Spearman −0.634、像素连通块 322/最大块 29.6%/块心距页心 0.004、逐片放置 16807→43341px、线框↔棋盘视图差 67773px、反差 ΔE 18.13 vs 0.27、0 console error）。仍剩 `1482011744843223042`（程序化 normal map 反差细线；页面与 `tests/normal-contrast-browser.cjs` 都在跑，卡原片手绘笔触 atlas 与投影接缝） |
| [062] | 植被/灌木/天气 | 续项 | B | 2 | 2 | 树云续项：原球面octagonal卡片/多俯仰、蓬松云形和前景层次；569帧已学不重复计数，方向修复已验 |
| [063] | 植被/灌木/天气 | 续项 | B | 2 | 2 | 图集续项：自动扩容/重排、原3D树/完整兼容接口与原素材；460帧已学不重复计数 |
| [064] | 植被/灌木/天气 | 续项 | B | 2 | 2 | 矩形树续项：原3D树展开和完整兼容接口；805帧已学；整数跨叶候选/key已在本轮补齐 |
| [065] | 体素/光照/材质 | 续项 | B | 2 | 2 | 头像续项：可序列化SLOTS/spec、原素材/兜帽锁甲、剪影IoU与游戏角色身份；188帧已学不重复计数 |
| [066] | 体素/光照/材质 | 续项 | B | 1 | 2 | UI图标/纹饰续项：原画稿/中心徽章、逐部件显隐/材质色变和真实游戏工具命令；406帧已学不重复计数 |
| [067] | UI/HUD/存档 | 续项 | B | 2 | 2 | UI续项：单Move目标确认/地面标记、游戏Move/Swap语义与原布局/图标接口；753帧已学不重复计数 |
| [068] | 植被/灌木/天气 | 续项 | B | 2 | 2 | 云/冬景续项：高耸云体/灰蓝层次、统一风采样与完整冬季美术/船群战斗组合；795帧已学不重复计数 |
| [069] | 植被/灌木/天气 | 续项 | B | 2 | 2 | 风雪续项：原作风轨迹接口/局部场shader采样、雪片软形与接触AO、形变表面扫掠；834帧已学不重复计数 |
| [070] | 其他 | 续项 | B | 2 | 2 | 船迹/雾续项：间断泡沫/舷侧喷溅与靠岸船；风场平流软片及遮挡，464帧已学不重复计数 |
| [071] | 其他 | 续项 | B | 1 | 1 | 道具动画优先补差：稳定道具键、保留消失几何、出现/移除错峰及跨重建身份；306帧已学，不重复计数 |
| [072] | 其他 | 续项 | B | 1 | 1 | 新原版模块wake.js：先精确配文/全帧核验船迹，再补粒子/舷侧喷溅、角度与轨迹接口；目前仅静态映射部分覆盖 |
| [073] | 植被/灌木/天气 | 续项 | B | 2 | 2 | 导出/录像续项：第三方DCC导入、实例植被/水/材质，回放逐动作动画/水花/音效及镜头轨迹；已学455帧不重复计数 |
| [074] | 网格/拓扑/生成 | 续项 | B | 2 | 2 | 存档/合并续项：palette与天气/玩法持久化、跨平台拓扑身份；原作动态合批/合并基准与局部上传，已学670帧不重复计数 |
| [075] | 体素/光照/材质 | 续项 | B | 2 | 2 | QA与彩色反弹续项：复杂悬空孔洞/模块连接/自交与原作视觉、校准和完整彩色反弹参数；已学1270帧不重复计数 |
| [076] | 体素/光照/材质 | 续项 | B | 2 | 2 | 已学537帧续项：轮廓方向速度场与拖抹，PNG/多行palette、配色持久化；短弧过渡为本地扩展，非原作公式证明 |
| [077] | 体素/光照/材质 | 续项 | B | 2 | 2 | 已学827帧续项：原片轮廓方向拖抹/速度场、PNG palette热重载和贴图色槽；保留历史帧及独立色槽成果 |
| [078] | 体素/光照/材质 | 续项 | B | 2 | 2 | 已学色彩/对比续项：五特征HSL离散预览、彩色约束与atlas输出/接缝；标量诊断违例和原版完整接口待补 |
| [079] | 其他 | 续项 | B | 2 | 2 | 原版新增待覆盖模块：src/colorvolume.js、src/contrasttex.js，先核接口与精确ID配文再学习，不凭同名页面冒充覆盖 |
| [080] | 体素/光照/材质 | 续项 | B | 2 | 2 | 已学635帧续项：纹理浮凸的投射高度与深度高度分别储存，接屋檐/墙面、形变表面与UV缝验收；现有2.5D地表近似不能替代 |
| [081] | 植被/灌木/天气 | 续项 | B | 2 | 2 | 已学草边/笔触续项：共享atlas/rim距离场、连续受控跨崖采样、完整参数与反射一致性；1052帧不重复计数 |
| [082] | 网格/拓扑/生成 | 续项 | B | 1 | 1 | 软坡续作：连续坡面/排水无局部低洼的可检验生成算法与World适配；已学656帧不重复记数 |
| [083] | 其他 | 续项 | B | 1 | 1 | 悬挑续作：切面面积/边长保护已补；剩余跨切面3D侧壁交叉、碰撞和原作视觉，303帧不重复计数 |
| [084] | 植被/灌木/天气 | 续项 | B | 1 | 1 | 已学习草丛续作：顶点采站立点contrast texture与背景射线差值，视角变化稳定性；不重复计数 |
| [085] | 体素/光照/材质 | 续项 | B | 1 | 1 | 已学习patch续作：球面投射/岸带手工UV、atlas采样及接缝AB指标，保留原顶面混色；不重复记视频数 |
| [086] | 烟火/战斗表现 | 续项 | B | 2 | 2 | SDF/法线续项：形变表面距离、程序笔触/切线贴图、命中UV和mega-texture反馈；不把诊断梯度当原作笔触 |
| [087] | 体素/光照/材质 | 续项 | B | 1 | 1 | 反弹模块映射补差：原版2.5D形因子gather与暴力参考接口，保留已有3D体素反弹并明确不同模型 |
| [088] | 烟火/战斗表现 | 续项 | B | 2 | 2 | GI续项：SDF距离+命中UV、mega-texture表面与体积双向反馈；方向入射可选，内部传播仍平均RGB |
| [089] | 体素/光照/材质 | 续项 | B | 0 | 1 | 低分辨率漏光/形变遮挡与实时增量更新；太阳DDA已补，旧计划不再把它列未实现 |
| [090] | 体素/光照/材质 | 续项 | B | 0 | 1 | 点光续项：太阳有限DDA、低分辨率漏光、形变遮挡与增量更新；当前CPU重烘105–111ms为本机样本，不是实时保证 |
| [091] | 网格/拓扑/生成 | 续项 | B | 1 | 1 | 房屋续项：任意轮廓切入、地形周边重网格及统一实例编辑；不重做已有双格/工程身份成果 |
| [092] | 网格/拓扑/生成 | 续项 | B | 1 | 1 | 158229续项：动态候选缓存、真正增量tile选择与简化导航扩展/互连；当前仅固定边缘候选探针 |
| [093] | 体素/光照/材质 | 续项 | B | 0 | 1 | 125983续项：同楼对多高度衣绳、形变墙面/屋顶精确避让与完整衣物造型；当前共享体素保守包络 |
| [094] | 网格/拓扑/生成 | 缺口 | B | 1 | 1 | 视觉缺口：中央放射格过细，塔顶比例偏高；改中心四边格模板并审核屋顶适配，不把运行通过当作原片视觉通过 |
| [095] | 网格/拓扑/生成 | 续项 | B | 1 | 1 | 规则补丁续项：更接近原作的四边格/八向放射模板库、复杂孔洞、多补丁和过渡重网格；先保留拒绝机制，不降低几何门槛 |
| [096] | 植被/灌木/天气 | 续项 | B | 1 | 1 | 顶点对偶续项：统一植被区域采样、完整可走导航输入及悬崖/形变贴附，当前候选点仅诊断 |
| [097] | 其他 | 续项 | B | 1 | 1 | 边境四步剩余：Bezier与原三角图联合细分两侧场，多个前线相交/缝合、纹样和地名；旧14帧不重复学 |
| [098] | 网格/拓扑/生成 | 续项 | B | 2 | 3 | 多格后续：通用模块身份及统一撤销栈，完整轮廓socket/旋转和联合WFC |
| [099] | 建筑/模块 | 续项 | B | 2 | 2 | 后续拥挤：体型窄道重路由、弯道/多岔口与完全重叠；其余建筑/地形模块继续按映射推进 |
| [100] | 网格/拓扑/生成 | 续项 | B | 2 | 3 | 局部网格续项：完整prefab/socket、形变碰撞、周边补网/接缝与联合WFC |
| [101] | 烟火/战斗表现 | 续项 | B | 0 | 2 | 火焰剩余视觉差距：Points与quad/noise轮廓、动态火光；不重复已完成全帧学习 |
| [102] | 其他 | 续项 | B | 2 | 2 | 形变侧壁/斜坡脚高插值与精细模块portal |
| [103] | 其他 | 续项 | B | 1 | 1 | 弯道、多岔口与真实北境单位的拥挤/碰撞压力测试 |
| [104] | 网格/拓扑/生成 | 续项 | B | 1 | 2 | 多格实例身份持久化与统一撤销/存档，再补预制轮廓socket和联合WFC |
| [105] | 导航/流场 | 续项 | ✔ 已收口（第 145 轮 · 2/2 片） | 0 | 2 | 第 145 轮：`1897266928961700215`（108 帧·彩色版）+ `1890018647655272491`（243 帧·黑白镜像版）**两条一并 done** —— note 挂的「完整室内/弧顶、门口版式、参考纹样复杂度、真实World可选贴面」核实**全部已有实现**（`doodle-hallway-layout.js` 展开面 (s,v) + 转角断板 + 门位独占一跨 + density/mirror，`doodle-hallway.js` 一张贴图跨转角/跨 cove 连续 + `buildDoor` 扇窗 + `buildStairs` 6 级，`doodle-overlay.js` 共享 World 贴面走 `setDebug('doodlewall'/'doodlegray')`），r56 只出了 node 测试 → 本轮补 `tests/doodle-hallway-browser.cjs`：展开贴图逐像素 **7 种分区底色**、墨线 12.38%（黑白 13.48%，原片 0060 同判据 12.93%）、门位内墨点 **0px**；护墙板顶线回归斜率 **0.3914** vs `rise/(s1−s0)=0.3913`、残差 0.0025m（非锯齿）、平段 0.96；逐板镜像差 **0.0026**（关镜像反向对照 0.6576）；黑白版 plan 逐字段同、顶点同 17700、彩色底 0 种；`?t=0` 钉相机后同状态噪声 **0px**、彩色↔黑白 479986px；共享 World 贴面 **248 面/1488 顶点**、开关差 62318px（offset 抬到 0.012 对照 66189px → 可见性非假象）。美术差：纹样为程序化替身，非原作手绘鱼群/大狗/蝴蝶结；黑白「更密」是同一纹样库乘子。 |
| [106] | 体素/光照/材质 | 续项 | B | 1 | 3 | 新增原版模块补差：三场半影/CPU快照指标；保留已验收GPU快照与太阳gizmo |
| [107] | 烟火/战斗表现 | 续项 | B | 0 | 1 | 原版新增housekit：保留既有房屋管线，后续读README/逐帧再核原层高/坡度/烟囱约束与接口；目前仅静态对应 |

---

维护约定：每轮收口后只改两处 —— 本表对应行的**路径**（A/B→✔ 已收口）与 `coverage-progress.json` 的 `next`。不要把本表当唯一事实源，真正的事实源仍是 `learn/data.js` 的 status 与 `artifacts/coverage/<id>-review*.md`。

## 三·309、第 309 轮（队列 0 条、`next` 非 done 只剩 `1459` 等拍板 / 8769 排期 / 口径 → 只做 1 条真活 + 1 项全量巡检，不凑 4）→ **账不动（done 247 / partial 1），瀑布形制 3 条差距收 2 条，另抓到 1 条「假已画」**

- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py `03:57`，未满 6h）→ `sleep 0` → `lock start r309-2026-11-28T15:55`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`。
- **`1007587812462530561`（682f 瀑布）**：8× 裁切（frame-0470）重读形制 —— **窄舌**（约 3 成边宽）/ **贴崖唇的半圆圆头**（≈1/6 帘高）/ 圆头下面那条**暗竖缝是拱形凹口内壁** / 帘面**无竖向粗条纹**（平滑渐变）/ 脚口白是**顺墙根的带子**。改 `src/water/waterfall.js`（`CURTAIN_W 0.44` + `aX` + `halfW(t)` 圆头遮罩 + 去按列量化 + 沫带改带子）；`tests/waterfall-curtain.mjs` 5 checks PASS、`waterfall-curtain-browser.cjs` 10 checks PASS（帘/崖边投影宽 **0.436**）、`badnorth-falls-browser.cjs` 10 checks ALL PASS。
- **真 bug（r306–r308 三轮都记「底部一圈白沫」）**：旧沫片绕序法线 **-Y** + 默认 `FrontSide` → 俯视时**整块被剔除**；探针读数 `FrontSide 0 / DoubleSide 720 / BackSide 720`。→ 新口径 **第 146 条**：透明贴片先算绕序法线再定 `side`，「有白像素」不能反推是它画的。**第 147 条**：`floor(vUv.x*N)` + `fract(vUv.y*k)` 这类列 × 行量化在斜视/放大下会贴成**棋盘格**（本轮 44 列中间版即栽）。
- **巡检**：`.mjs` **432/432 全绿**（`artifacts/coverage/_sweep-mjs.json`）；`-browser.cjs` **393 支未跑完** —— 4 并发下 swiftshader 互相饿死（4 支卡 300s 超时属**并发假红**：`ao-stages` 139s / `ao-modes` 183s / `ao-stages-five-baked` 236s），80 分钟只推进字母序前 ~20 支。→ 进 `next`：分批 / 串行（1–2 并发）+ 单支超时 ≥240s。
- 仍缺：① **凹口几何**（拱形开口 + 内壁暗缝，本仓墙面是平的，放开体素零改动要拍板）；② 跨级「一泻到底的长帘」vs 本仓逐级短帘；③ 沫带外沿碎度只 3 个八度。

## 三·310、第 310 轮（A 类 0 行、B 类已吃完、唯一 partial `1459` 等拍板 → 不收口任何组，改做浏览器档漂移门禁，28 支串行 25 PASS / 3 FAIL）→ **账不动（done 247 / partial 1）**

- 取组依据：`lock status` **IDLE** → `?:8769` **200**（serve.py `04:12`，未满 6h）→ `sleep 0` → `lock start r310-2026-11-28T16:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `grep -c '| **A** |'` = **0**。**另做了一次逐行交叉核对**（附录 108 组表每行的 18–19 位 ID → `data.js` status）：未收口行 10 条，其中 8 条 B 行的片已全 done/ref、0 条 partial，`[004]`/`[009]` 是 C 定案 → **没有任何一组还有可收的片**。
- 结论：**A 类空、B 类吃完**。唯一 partial `1459`（补丁缝「1 格带 vs 0° 正方」）按 `next[4]` 明令「拍板前不排轮次」。**本轮不硬凑组**——凑出来只能是重复记账或给已完成的模块加戏。
- **改做漂移门禁**（r309 `next[18]` 的遗留）：按证据 mtime 升序取第 20–45 老的 26 条 done，抽其证据里引用的 28 支 `-browser.cjs` **串行**跑完 → **25 PASS / 3 FAIL**。
- **口径第 148 条（并发假红定量）**：并发 2 时 `ao-modes` + `adjacency` **双双 300s 超时**；串行后 `adjacency` **66.4s PASS**。浏览器档 ≥2 并发即互相饿死（swiftshader 两个 WebGL 上下文），含随机种群/时钟采样的档（`birds-better`）负载下也会假红、空载单跑 PASS。→ **判红之前必须空载单跑一次**。
- **口径第 149 条（判据与实现语义分歧 ≠ 片内缺口）**：`blotch-browser` 的「换档图案不变」与 `blotch-pattern.js:18` 的「每档换噪声相位」是两个相反的语义承诺；`blotch-soft` 的 legacy 三档对照则已退化成 18 级、守不住任何东西。两条**都没改**——改断言等于替未定性的行为背书，改实现等于动色斑视觉语言；处置路进 `next` 前两条（各约半轮）。
- 仍缺：① 393 支浏览器档只覆盖 28 支（7%），下一窗口从第 46 老起；② blotch 两条处置未拍（判据改结构断言 / 实现补相位补偿 / legacy 独立量化分支）；③ `1459` 等人拍板。
- 证据：`artifacts/coverage/gate-drift-sweep-r310.md`（含第七节 blotch 定性）、`artifacts/coverage/_sweep-browsercjs-r310.json`（28 支逐支读数）。未 commit。

## 三·312、第 312 轮（A 类 0 行、B 类吃完、`1459` 待拍板 → 不凑组，收 r311 自己在 `next` 里标「A 型」的三支红）→ **账不动（done 247 / partial 1），三支全绿 + 抓出 1 条真缺陷（近战抢瞄准）**

- **取组依据**：`lock status` **IDLE** → `?:8769` **200**（serve.py 25 分钟，未满 6h）→ `lock start r312-2026-11-28T17:31`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` = **0 行**、附录 108 组里已无可收的 partial（r310 逐行交叉核对过）→ 本轮不动表内任何行（没有可翻 ✔ 的组），只收 `next[2]`。
- **组 1（A 型·战斗）：`tests/spear-browser.cjs` + `tests/spear-sweep-browser.cjs` —— `wrong spear targets 4,4,5,4` → 绿**
  - 核实：夹具「上层敌人」= `{...u, y:u.y+L*2}`，`navFloor` 仍是本层 → `battle.js:1003` 每帧按 `navFloor` 做 ground-ease，探针逐帧读数 Δy **1.000 → 0.430 → 0.082**（3 帧），`canMelee` 的 `0.6L=0.300` 一过就命中 → **红在夹具不在实现**。
  - 改法：`above` 的 **y 与 navFloor 一起抬（df=2）**；新增**反向对照**（同一敌人放回本层必须被打中，实测 5→4），否则该断言对「矛根本没刺到人」同样成立。
  - 修完暴露第二处红：探针 `foe=above, fd=0.260, canMelee=false` —— 最近敌人只按 xz 距离（`battle.js:1028`），选中打不到的楼上单位后 `1033` 的闸门整段跳过 → 矛兵僵住走位、最后转身打侧翼（thrust 方向 `(0.55,0.83)`，前排 0.27 处 0 掉血）。第二次攻击夹具先隔离成本层两人，**缺陷本身另立 `next` B 型一条**（改瞄准优先级 + 混合战回归）。
- **组 2（A 型·特效）：`tests/fire-browser.cjs` —— `maxDelta 2135` → 绿**
  - 核实：`aRoll` 是**逐卡** UV 卷（`effects.js:142`，`((i*0.754877666)%1−.5)*2.2`），两颗粒子即使位置/年龄/尺寸相同，轮廓也不同（roll −1.1000 vs +0.5607）→ Max 下逐像素相同是不可能事件。
  - 改法：先 `aRoll[1]=aRoll[0]` 再比逐像素（**maxDelta=0**，原句意图保住）；再还原 roll 用**亮度增长**验语义：Max 643911→646046（**+0.33%**，仅轮廓并集）、Add →904080（**+40.4%**，255 饱和压低，不写 2×）。阈值 `1.02` / `1.2`。
- **验证**：三支浏览器档 PASS（`spear` frontHealth 3 / otherFloorHealth 5 / sameFloorHit true；`spear-sweep` frontHealth 2 / fastCrossingHit true；`fire` maxDelta 0 / addDelta 259844 / growthMax 1.0033 / growthAdd 1.4040 / disposed 6 / detached true）；逻辑回归 `spear-thrust.mjs`（120 条弹道）、`spear-brace.mjs`（6 项）、`fire-cards.mjs` 全 PASS；截图实看 `spear-quad.png`、`fire-quad.png`。`coverage-audit.mjs` → 285 条 / 285 mp4 / `{"done":247,"ref":15,"na":22,"partial":1}` / 四条口径 + 证据结构全通过。
- **两条新口径**：第 150 条（**「抬高」类夹具必须同时抬语义字段**：只抬 `y` 而不同步 `navFloor`，任何逐帧 ground-ease 都会 3 帧内抹平，测的变成「夹具漂回来了」）；第 151 条（**「逐像素相同」的前提要连逐实例随机属性一起对齐**：逐卡 roll/seed 是合法视觉语言，不是漂移；判语义要换成亮度/面积增长量，不要拿逐像素当唯一判据）。
- **仍缺**：① 近战抢瞄准（B 型，真缺陷，见 `next`）；② `next[0]` blotch 两支量具重建；③ 浏览器档门禁 54/393（14%），下一窗从第 72 老起；④ `1459` 等拍板。
- 证据：`artifacts/coverage/gate-drift-r312.md`。未 commit。

## 三·352、第 352 轮（A 类 0 行 / 队列 0 条 → 腐化续批 4 条：3 条未漂维持 done、1 条查出真漂移降回 partial）→ **账动：done 247→246 / partial 1→2**

- **取组依据**：`lock status` **IDLE** → `?:8769` **200**（serve.py etime 12m，未满 6h）→ `sleep 0` → `lock start 2026-11-29T20:58`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` = **0 行**、唯一 partial `1459169210752507904` 仍等拍板 ⇒ A 空，取 B 类 1 组 = `next[64]`（r351 按「模块最近改动时间」重排后的榜首四条）。收工 `queue --write`（0 条）+ audit「账实相符」+ `lock end`（IDLE）。未 commit。
- **组 1（腐化续批 · 4 条）**：`1237293295887319040`(260f 色槽) / `1200520827898343425`(200f 单槽热改) / `1197909675443916803`(456f 屋顶暖橙) / `1447488323845509121`(656f 软坡崖)。
  - 17 张联系表**全部 ViewImage 实看**（3 + 2 + 5 + 7），未复用历史观感。
  - **r350 串色专项**（三条 palette 片共用）：`BUILD.roofSplice='#fbe96b'` 只出现在 `terrainmesh.js:382` 的 `if (fpSpl)` 分支，主路径 256 行仍 `BUILD.roof='#e07a52'`；456 帧里无一颗柠檬黄屋顶 ⇒ **两条片子的屋顶色没串**。
  - `1197909675443916803` / `1237293295887319040` / `1200520827898343425`：机制未漂，**维持 done**（重记证据与读数）。
  - `1447488323845509121`：**降 partial**（见上「⚠️ 第 352 轮复核」块）。
- **验证**：`palette-slots-browser` / `wall-palette-backend-browser` / `courtyard-grass-browser` 三支 PASS；`soft-slope-cliff-browser` **FAIL 4**；7 支 node 回归（town-visual-referee / palace-store→palette-store / soft-continuous / depfill-lakes / lakes-erosion-r55 / soft-slopes-overhang / soft-tops-collide-r55）全 PASS。
- **新口径 207**：**「成对判据 + 并查集」是两个语义**。`linked()` 判的是「这一对差 0/1 层」，并查集求的是传递闭包 ⇒ 组内极差可以 >1；而把所有组都收紧成极差 ≤1 又会**拆散本来该合并的同层邻格**（本轮实测 cliffHorizontal 0→12 + 2 处无墙裂缝）。写这类判据时，不变量必须同时声明「组内极差」与「顶点扇内同层格必须同组」，缺一条就会在另一头漏。
- **仍缺**：① `1447488323845509121` 的 2 层崖被熔（两条候选路见 `next[0]`）；② `1459169210752507904` 补丁缝仍等拍板（唯一剩下的 C 类）；③ 腐化续批次席 `1707497006640365880` / `1699146321318314094`（terrainmesh，drift 9.1h）。
- 证据：`artifacts/coverage/{1237293295887319040,1200520827898343425,1197909675443916803,1447488323845509121}-review-r352.md` + `artifacts/coverage/probe-cliff-drift-r352.json`；新探针 `tools/probe-cliff-drift-r352.cjs`。未 commit。
