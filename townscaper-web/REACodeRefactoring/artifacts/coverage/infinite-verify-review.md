# 三块簇、黑白对偶与实际模式接缝审核

README 1151770831619534848（2019-07-18）明确三块取代七块使更早开始松弛、黑白网互为对偶。先原文再全532帧联系表00–05逐格复核，原尺寸0/38/110/300/430/531。前段圆界/变换轴拖动与白网分离、放大后黑白网及白色局部持续变形。3/7簇因配文成立，视频不提供实际生成耗时。原版patchcluster称6帧不符，本地四边形替代实验也不能当原版算法完全等价。

对照现有core/infinite：已按三两邻接块建簇、块/簇独立松弛和三份坐标插值，不从头替换。真实缺陷：verify(mode)翻折查mode，接缝却始终查blend；多owner点只查前两块，第三块不一致可被漏掉。页面又统一用首owner坐标画各块，把差异掩盖。

本批versionAt暴露每个owner/mode独立表示，verify按当前mode查每块quads，并查同点全部owner两两组合，单列非法数/翻折/比较数；页面逐块绘制真实表示。老versions/weights/blendAt保留。按块模式外圈钉住，实际接缝为零，不继续声称“按块必有缝”。只簇模式实际有缝，blend约4e-15。

逻辑infinite-verify.mjs：N2/3/4、rings1/2、四模式共24例，零翻折/非法；第三owner偏移2的回归和raw/blend不同统计通过。实际grids.html?t=infinite四模式Canvas：3946格、330共享点、378owner对；raw0/patch0/cluster0.3759592281/blend3.972e-15，截图infinite-raw/patch/cluster/blend.png逐张查看，无pageerror。

本地验证不是无限输入的数学证明，也不证明原作性能、动态按需加载、7对3计时优化或完整原对偶编辑动画。只是现有共享网格算法与审核修复，不同步游戏副本。532帧新增1段；133241旧片不重计。

## 第 56 批（C06）

### 1151770831619534848
- 做了什么：新建 core/infinite-c06.js streamWindow：焦点半径内的块按需最终化（白网），外一圈只生成未松弛拓扑（暗网），更远缓存丢弃（infinite.js 流式生成器加 evict/cached，默认不调用不影响旧行为）；windowDual 用共享 quadDual 画黑网；页面同时显示 3 块簇最终化一块需 7 块拓扑、7 块簇需 19 块（×2.71）
- 落点：src/core/infinite.js · src/core/infinite-c06.js · infinite-stream.html
- 测试：tests/infinite-c06.mjs、tests/infinite-stream.mjs（通过）
- 截图：artifacts/coverage/shots-r56/C06-inf-stream-0.png、artifacts/coverage/shots-r56/C06-inf-stream-far.png（已看）
- 对照：圆内白网、圈外暗色未松弛网、黄色焦点 gizmo，与 0200–0299 帧一致；块间接缝 3e-14
- 判定：done

---

# 1151770831619534848 · "I figured out how to make do with relaxation clusters of 3 instead of 7 … Note also that the black and the white grid are *dual* to each other"

- 帧数 / fps / 时长：532 帧 / 28.19 fps / 18.87 s
- 联系表：sheet-00、sheet-01、sheet-02、sheet-03、sheet-04、sheet-05（六张全看）
- 原尺寸回看：frame-0000 / 0050 / 0080 / 0100 / 0110 / 0150 / 0531；裁切放大 infinite-r294-gizmo-0030-4x.png、infinite-r294-dual-0150-4x.png、infinite-r294-dual-0531-6x.png
- 原文：见标题（2019-07-18）。配文只讲两件事：簇从 7 块降到 3 块所以能更早开始松弛；黑网与白网互为对偶。

## 逐帧观察（r294 补：本条此前只有散文，没有帧级叙述）

画面恒定三件东西：**白色四边形网**（松弛后的格）、**黑十字**（每格中心一枚，指向四邻边中点 = 对偶黑网）、**一圈白色圆环**（焦点/笔刷半径）。圈外是同一套四边形但只有暗灰线（未松弛）。读数口径：白 px = 纯白线（>195 ×3）；黄 px = 变换 gizmo（黄色方块 + 两根箭头）；暗 px = <70 的深色线像素；白网包围盒 = 白像素 bbox。

| 帧 | 白 px | 黄 px | 暗 px | 白 bbox w×h | 画面 |
|---|---|---|---|---|---|
| f0000 | 3820 | 0 | 31257 | 139×131 | 圆环压在左下一团白网上；圈内黑十字密布；蓝（上）/红（右）/绿斜轴三色 gizmo 在团心；圈外暗灰网格一直铺到画框 |
| f0024 | 3728 | 550 | 31306 | 139×137 | 黄色 gizmo 亮起（黄方块 + 两根黄箭头），鼠标压在方块上 → 开始拖动 |
| f0040 | 3909 | 605 | 31012 | 196×213 | 环被拖离白网右上（两处分离可见）；相机同步拉远 |
| f0050 | 3918 | 567 | 43291 | 241×273 | **决定性一帧**：圆环空着悬在右上方（环内只有暗灰网格），白网孤零零在左下 —— 环不是白网的轮廓，是可移动的 gizmo |
| f0080 | 3660 | 0 | 47547 | 139×138 | gizmo 熄灭；环回到白网外侧；相机推近，暗色背景占比升到最大 |
| f0100 | 5012 | 14 | 41350 | 192×189 | 白线数开始上升（5012→6291→8591，f0101–f0109），白 bbox 从 192 涨到 304 = 推近而不是「逐段点亮」 |
| f0110 | 8591 | 0 | 33430 | 304×307 | 铺满：白网占满画幅，黑十字满屏；环退到画框外 |
| f0150 | 8901 | 544 | 29220 | 306×305 | 第二轮拖动开始（黄 px 544），相机绕 gizmo 环绕；4× 裁切可见黄方块为**平面正方形**（不是立方体）+ 两根箭头 |
| f0200 | 8748 | 516 | 29458 | 306×308 | 持续环绕，白网/黑十字形态不变，只有视角在动 |
| f0260 | 9003 | 532 | 28642 | 302×304 | 同上；格密度全片一致，无「某块突然松弛」的突变 |
| f0340 | 8656 | 0 | 28663 | 252×305 | 第三段 gizmo 熄灭（f0339 起），只剩蓝/红小坐标轴；相机继续平移 |
| f0400 | 7988 | 516 | 29068 | 263×306 | 第三轮拖动（f0393 亮起）；环重新进入画框，白网在环内 |
| f0460 | 8620 | 522 | 29631 | 336×310 | 相机拉远，环外暗灰网格重新露出（圈内白 / 圈外暗的分界清楚） |
| f0531 | 8485 | 0 | 28765 | 305×305 | 末帧：环内白网 + 黑十字 + 绿半透明格高亮 + 蓝/红/绿坐标轴；圈外暗灰网格 |

对偶关系的像素级证据（infinite-r294-dual-0531-6x.png，6× 裁切）：**每一枚黑十字的四条臂都指向所在白色四边形的四条边中点**，臂被白线压住，跨过白边即接到邻格中心 —— 即「白网每个面 ↔ 黑网一个顶点，白网每条边 ↔ 黑网一条跨界边」。黑十字不是孤立圆点，是连线成网的（臂在格内可见、跨界处被白线遮住）。

gizmo 三段（黄 px > 100 的连续区间，逐帧扫描得出）：**f0024–f0057 / f0130–f0338 / f0393–f0516**，其余帧只有蓝/红小坐标轴 —— 全片是三次「拖 gizmo + 环绕观察」的循环，不是一次连续动画。

## 判定

**有机制。** 片内能证的三件事：
1. 松弛后的格是**白线网**，未松弛区是**暗灰同构网**（圈外），两者同一套四边形拓扑 —— 对应「先生成未松弛 patch 再松弛」；
2. **黑白对偶**可逐格验证（黑十字落在白面中心、臂指白边中点），不是装饰点阵；
3. 有一个**可拖动的圆形 gizmo** 定义松弛/显示范围（f0050 的「环空、白网在别处」证明环是独立对象）。

片内**不能**证的两件事（如实记录，不写进结论）：
- 「簇 = 3 块而不是 7 块」在画面里没有任何计数或分区读数，白网也没有按块/簇着色 —— 这是配文知识，不是画面知识；
- 片内看不出「更早开始松弛」的时序（全片格密度恒定，无逐块出现的生长过程）。

## 代码落点与差距

- `src/core/infinite.js`：`buildInfinite` 把相邻三块组成 `clusters`（`clusters.push({id, patches:[3 块], center})`），`relaxGroup` 分别对 patch 与 cluster 松弛，`interpolate` 按「所在块 + 最近两簇」三个版本做重心坐标插值；`quadDual` 生成对偶（一面对偶一顶点）；`verify(inf, mode)` 按 owner 逐模式比接缝。
- `src/core/infinite-c06.js`：`windowDual(win)` = `quadDual(win.finals.flatMap(P=>P.quads), 位置)`（对偶黑网）；`createInfiniteStream({clusterSize:3|7})` 只接受 3/7，其它值 `RangeError`；`clusterCost` 给出 3 块 vs 7 块的拓扑代价比 ×2.71。
- 实验页：`grids.html?t=infinite`（四模式：未松弛 / 只按块 / 只按簇 / 块+两簇插值，页面直接打印接缝与拉伸读数）；`infinite-stream.html`（`黑网（对偶）` 复选框 + 圆形焦点环 + 圈外未松弛块 + 逐帧计数器）。
- **差距（展示侧，如实列）**：① `grids.html` 默认视图只有主网格、且**按 patch 上色**（诊断色），片内一律白线 + 黑十字 —— **r294 已补**：加「白线（片内口径）」与「黑网（对偶）」两个开关（默认关，`?white=1&dual=1` 可直接进），白线口径下同时不画红块界线和簇虚线；② 对偶黑网原先只在 `infinite-stream.html` 有开关，`grids.html` 没有 —— **r294 已补**（复用 `quadDual`，一主格一个对偶顶点）；③ 片内的圆形 gizmo 在重构版是画布上的焦点环（不可拖），没有三轴拖拽手柄 —— **仍未做**。

## 验证

- `node tests/infinite-verify.mjs` → **PASS 24 real mode audits**（四模式 × N2/3/4 × rings1/2，含 stretch/shrink/collapse 探针）。
- `NODE_PATH=/tmp/pw-shim:…/REA-agent/node_modules node tests/infinite-verify-browser.cjs` → 通过，四模式各 `invalid 0 / flipped 0 / comparisons 378`；`seam`：raw 0、patch 0、**cluster 0.336**、**blend 3.97e-15**；3946 格 / 19 块 / 24 簇；拉伸 1.522、收缩 0.640。截图 `artifacts/coverage/infinite-{raw,patch,cluster,blend}.png` 四张均 ViewImage 实看（raw 是规整方格、blend 已松弛且块界红线上无错位）。
- `node tests/infinite-stream-browser.cjs` → **PASS infinite-stream-browser**（quads 3936、edgeP50 0.459）。截图 `infinite-stream-r135-full.png` / `-zoom.png` 实看：**全图与片子末帧同构** —— 圆环内白网 + 黑对偶网，圈外暗灰未松弛网格，中心黄色 gizmo。
- **r294 新增（对偶的硬判据，不靠肉眼）**：`node tests/infinite-dual.mjs` → **PASS**：`quads 3946 / dualVerts 3946（一主格一个对偶顶点）/ dualFaces 3827 = 内部主顶点 3827 / dualEdges 15268，**15268 条对偶边各自恰好穿过 1 条主边**（零穿越 0、多穿越 0）/ 对偶顶点距最近主顶点 0.1646 格（落在格内）/ 非凸对偶面 0`。
- `NODE_PATH=… node tests/infinite-dual-page-browser.cjs` → **PASS infinite-dual-page**：默认 `dual=false, faces=0`；打开「黑网（对偶）」→ `faces 3827`、暗像素 0→10049→（转白线后）25625（相对画布的采样读数）；再开「白线（片内口径）」亮线像素 601→12513；切「只按簇」后 `faces` 仍 3827（对偶面数只取决于主网格拓扑、与松弛模式无关）。截图 `infinite-dual-r294.png` + 高分辨率局部 `infinite-dual-r294-zoom.png`（dpr=3，每主格约 24 设备像素）均 ViewImage 实看；**密集网格在整页缩放下双网糊成一片，故对偶结论以 `infinite-dual.mjs` 的穿越计数为准，不拿缩略截图当证据**。
- 回归：`infinite-verify-browser.cjs` 四模式复跑不变（raw 0 / patch 0 / cluster 0.336 / blend 3.97e-15，comparisons 378）。
- 结论：机制在重构版有对页且跑得通；本条维持 `done`，展示侧只剩「可拖 gizmo」一处差异。
