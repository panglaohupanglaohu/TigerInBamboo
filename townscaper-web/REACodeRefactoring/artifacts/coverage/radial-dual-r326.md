# r326 · `tests/radial-dual-browser.cjs` #edit 空选（fixture + 页面死按钮）

## 现象

r325 记「`radial-dual-browser.cjs` 15s FAIL `edit not reflected in same mesh/dual`，三条判据未定位」。本轮复跑稳定复现：

```
Error: edit not reflected in same mesh/dual     (10.6s, quad 档即失败)
```

## 三读数（r325 要求先打印，未改断言前）

诊断脚本（临时，不入仓）在点按前后各取三项：

| 档 | worldVersion 前→后 | dual.version 前→后 | meshVertices 前→后 | 补丁内 `<1` 选中的格数 |
|---|---|---|---|---|
| quad | 997 → **997** | 997 → **997** | 25284 → **25284** | **0** |
| mixed | 382 → **382** | 382 → **382** | 12252 → **12252** | **0** |

三项**同时**不动 ⇒ 不是「网格没重建」也不是「对偶没跟版本」，而是**世界一次都没被改**。

## 根因

`gridpatch.html` 的「切换中央塔」按 `Math.hypot(c.cx,c.cz)<1`（**绝对原点 + 硬编码半径 1**）选格，而现世界补丁中心虽在 (0,0)，最内环格心距中心：

- quad：**1.091**（`innerRadius` 1.4604）
- mixed：**1.011**（`innerRadius` 1.3751）

⇒ 半径 1 的圆**圈不住任何一格**，`for` 循环空转，`world.fill` 一次没调，`view.changed()`/`dual.refresh()` 之后世界版本不变 → 按钮静默无效。

这是 r318 那类**死开关**的同族（页面控件与几何脱节），另叠一层 r150 类的夹具风险：原测试点按后固定等 500ms 再读数，即使按钮有效，`view.changed()` 的重建也只发生在下一帧（SwiftShader ~3fps）。

## 改法

1. `gridpatch.html`：新增 `towerIds()` —— 以**补丁中心** `grid.patch.x/z` 为心、按实测最近环半径 `rMin*1.08` 取内环（不写死常数），`#edit` 改用它；`report()` 增 `towerCells` 读数字段，让「选区是否为空」变成页面可读事实而不是黑箱。
2. `tests/radial-dual-browser.cjs` 重写（不再单行压缩）：
   - 前置断言 `towerCells > 0` 且 `towerCells <= seams`（选区非空 + 不越界）；
   - 点按后 `waitForFunction` 轮询**网格顶点数变化**（20s 上限），不再固定 sleep；
   - 版本增量必须**恰好等于** `towerCells`（一次 fill 一个版本）；
   - 对偶层版本 == 世界版本；
   - 再点一次：版本再涨 `towerCells`、顶点数**回落到起点**（回位对照）；
   - 保留原有 pulse 不变式、World/WorldMesh 同一对象、overlay dispose 计数 4 项。

## 验证

```
NODE_PATH=/tmp/pw-shim:…/REA-agent/node_modules node tests/radial-dual-browser.cjs
PASS real World/WorldMesh + dual on both grids, pulse, edit(+/-) and cleanup
```

| 档 | towerCells | version 前 → 塔 → 撤 | meshVertices 前 → 塔 → 撤 | sites |
|---|---|---|---|---|
| quad | 28 | 997 → 1025 → 1053 | 25284 → 28764 → 25284 | 879 |
| mixed | 13 | 382 → 395 → 408 | 12252 → 16704 → 12252 | 266 |

耗时 47s（改前 10.6s FAIL）。截图 `artifacts/coverage/radial-dual-quad.png` / `-edit.png` 已用 ViewImage 实看：点按前环带中央是空凹地，点按后中央立起一块明显抬高的塔体（橙面 + 蓝色侧面），页面 report 的 `worldVersion` 同步 997→1025、`towerCells` 28。

## 残留

- 「中央塔」仍是**演示级**控件（只抬高度、不切岩性之外的分层），不需更细机制；
- 同页 `#toggle` 未做同类选区检查（它是纯 visible 开关，无选区）。

## 口径（新增第 173 条）

**页面控件的选区半径不许写死绝对值**，必须由几何现量（补丁中心 / 最近环半径）；且「选区可能为空」要作为可读读数字段暴露（本轮 `towerCells`），否则空选会伪装成「产品没实现」——这正是 r325 三条判据无法定位的原因。
