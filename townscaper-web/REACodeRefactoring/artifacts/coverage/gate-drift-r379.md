# 反射投影判据口径复核（r379 · 表外 A 型 1 组）

- 归属片：`1215644531221311488`（270 帧 · 彩色中间倒影 + 更宽岸裙）、`1758250248483278925`（516 帧 · New water reflection）
- 出处：r378 腐化复核时抓到 `tests/reflection-projection-browser.cjs` quad 档两红（`mirror explained 2134/4323`=49.4% 对 >55%；`reflection on non-water 23/1096`=2.1% 对 <2%），同轮 mixed 档全过 ⇒ 记为「既有红灯待归因」。
- 结论：**③ 是真判据错（分母混进天空/云倒影），已改判并转绿；④ 是同一族的分母问题（23 px 绝对值恒定），未改判据，留给下一轮，测试仍红。**

## 一、复现（改前）

```
node tests/reflection-projection-browser.cjs
mixed: 全过（layerPx 8750，explained 6627，global .757）
quad : FAIL mirror explained 2107/4334 (48.6%) · FAIL reflection on non-water 23/1096 (2.10%)
```

## 二、为什么 quad 掉到 48.6%：三支探针

1. `tools/probe-reflection-mirror-r379.cjs`（换点源 / 换 y 门限 / 换 CELL 尺寸）
   - `worldMesh` 与 `mesh` 的 position 属性**逐值相同**（29271 / 42291 顶点）⇒ 不是「拿错几何」。
   - y 门限 0 / 0.15 / 0.5 × CELL 4 / 8 共 6 组：mixed 0.750–0.783、quad 0.478–0.536 ⇒ **判据对参数不敏感**，不是阈值太紧。
   - 未命中像素到最近镜像细胞的切比雪夫距离：mixed `{0:896, 1:5742, 2:89, 3:80, 4:98, far:1850}`、quad `{176, 1967, 147, 98, 78, far:1863}` ⇒ **两档的 far 绝对数几乎一样（1850 vs 1863）**，只是 quad 的水面总量小一半（8755 vs 4329 px）。
2. `tools/probe-reflection-overlay-r379.cjs`（掩膜 / 镜像细胞叠一张 640×480 图）
   - 截图 `artifacts/coverage/probe-reflection-overlay-quad-r379.png`（已 ViewImage 实看）：绿色（镜像细胞）铺满岛影，红色（命中）是沿岸细带，**黄色（未命中）是岛影外的几块椭圆斑**（左侧 x 20–100、y 180–360，右下 x≈548）。
3. `tools/probe-reflection-rt-r379.cjs`（把平面反射 RT 本身画出来）
   - 截图 `artifacts/coverage/probe-reflection-rt-quad-r379.png`（已 ViewImage 实看）：RT 里除镜像岛体植被外，**清清楚楚有白色云团**（左、右两侧各两团）⇒ 黄斑 = **云在天上的倒影**，本来就不该落在「岛体顶点镜像」的邻域里。
4. `tools/probe-reflection-class-r379.cjs`（按「反射射线打到什么」把差分像素二分）
   - mixed：total 8730 · island 6201（命中 **6198 = 1.000**）· sky 2529（命中 426 = 16.8%）· global .759
   - quad ：total 4329 · island 1800（命中 **1800 = 1.000**）· sky 2529（命中 343 = 13.6%）· global .495
   - **两档 sky 类像素都是 2529 个**（与被反射的世界无关，只跟这块天/云有关）⇒ 原判据 `explained/all > 55%` 的分母是「岛影 + 云影」，岛体本身两档都 100% 命中。

## 三、改法（只动测试，`src/` 零改动）

`tests/reflection-projection-browser.cjs`：

- 第 ④ 段原来只做「水面/非水面」二分，本轮在**同一趟射线**里顺带按反射方向打什么再分一次：水点沿 `reflect(视线)` 向上打 → 撞 `view.mesh` = `islandRefl`、打空 = `skyRefl`；
- 断言 ③ 由 `explained/layerPx > 0.55` 换成三条结构式：
  - `islandRate = islandExp/islandPx >= 0.95`（实测 mixed .9994 / quad .9955）
  - `islandPx / waterHit >= 0.30`（分母守卫：mixed .71 / quad .41，防止「全判成 sky」空转）
  - `islandPx + skyPx === waterHit`（分类不漏账）
- `globalRate` 降级为读数（写进 json，不参与断言）—— 它是「水面可见面积」的函数，不是产品承诺。

## 四、改后读数

```
mixed: layerPx 8750 · water 2181 · island 1558/1557 (.9994) · sky 623 · global .7582 · PASS
quad : layerPx 4329 · water 1077 · island  445/443  (.9955) · sky 632 · global .4853 · ③ 全过
```

## 五、仍红的一条（如实留红，未降阈值）

`quad: reflection on non-water pixels 23/1100 = 2.09%`（判据 <2%）。

- **mixed 也是 23 个**（23/2204 = 1.04% 过），r378 记录同样是 23（23/1096）⇒ **泄漏的绝对值恒定 23 px，与哪个世界无关**；
- 同一个 23 在 mixed 过、quad 不过，差别只在**分母（水面面积）**：quad 的水面只有 mixed 的一半。
- 这与 ③ 是同一个病：**比例判据的分母不是产品语义**。23 px 是沿岛影轮廓的一圈抗锯齿边（探针记录的 badPx 全在岸线：`[537,279] [303,285] [415,293] [589,313] [577,317] [577,319]`），属「周长量级」而判据按「面积」归一。
- 正确改法是改成按轮廓归一（`leak <= k × 岛影轮廓像素`）或「泄漏像素全在轮廓 1px 内」，需要先量轮廓长度作基线 —— 本轮时间到，**未改判据、未降阈值**，进 `next`。

## 六、验证

| 命令 | 结果 |
|---|---|
| `node tests/reflection-projection-browser.cjs`（改前） | mixed PASS / quad FAIL（③ 48.6% + ④ 2.10%） |
| `node tools/probe-reflection-mirror-r379.cjs` | 6×2 组参数扫描，见 §二.1 |
| `node tools/probe-reflection-overlay-r379.cjs quad` | 截图已 ViewImage：黄斑在岛影外 |
| `node tools/probe-reflection-rt-r379.cjs quad` | 截图已 ViewImage：RT 里有云团 |
| `node tools/probe-reflection-class-r379.cjs` | island 命中 1.000 / 1.000；sky 2529 / 2529 |
| `node tests/reflection-projection-browser.cjs`（改后） | ③ 转绿（.9994 / .9955）；④ 仍红 23/1100 |
