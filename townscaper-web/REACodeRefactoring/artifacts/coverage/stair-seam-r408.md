# r408 · 楼梯侧沿接缝（`next[11]`① 余项：`stairAt` 取最大踏面 ⇒ 梯脚交界瞬沉）

- 条目来源：`learn/coverage-progress.json` → `next[11]`① 的 r407 附记「新发现：梯脚交界瞬沉 -0.3197 / 12 帧（`stairAt` 取同格多条梯的最大踏面 ⇒ 脚高上跳 0.5），影响面 = 新地形 248 条梯」
- 队列：`coverage-queue.mjs --take 4` **0 条**（285/285，done 247 / ref 15 / na 22 / partial 1）⇒ 按 `next` 取工单
- 本轮不涉片子：`src/` 改 1 处、`tests/` 改 2 支 + 新增 2 支、新增探针 2 支

## 1. 先证（r407 的归因只对了一半）

r407 把「瞬沉」归因为「同格多条梯取最大踏面」。本轮探针把它量到根因上：

| 扫描口径 | 旧 `stairAt` | 新 `stairAt` |
|---|---|---|
| badnorth quad s7（126 梯 / 8 个多梯格）1 cm 网格最大相邻高差 | **1.0000**（cell 0，4.0000→5.0000） | **0.2335** |
| badnorth mixed s9（42 梯 / 3 个多梯格） | **1.0000**（cell 198，2.0000→1.0000） | **0.1924** |
| badnorth quad s13（127 梯） | 1.0000 | 0.2188 |

（`tools/probe-stair-seam-r408.mjs` + `/tmp/ab-seam-r408.mjs` 的 A/B：同一份扫描，只换 `stairAt` 实现。）

明细（`tools/probe-stair-cliff-detail-r408.mjs`）显示 cliff 的两侧点是**同一个格、相距 1 cm**，差别只在
`along` 是否越过 `width/2`：

- quad s7 cell 0（2 条梯 `0>2` rise1 / `0>204` rise2）：`along=0.119` vs `halfW=0.113` ⇒ 带外 base 4.0、带内 5.0（**一整层**）；
- mixed s9 cell 6：`along=0.186` vs `halfW=0.18` ⇒ 带外 1.0、带内 1.5；
- 另有单梯格也中招（mixed s9 cell 198：1 cm 内 2.0→1.0），所以**不是「多梯取 max」独有**，是侧沿硬边本身。

机制：`stairAt` 原来用 `along > width/2` 直接判「不在梯上」⇒ 带宽外立刻回 `base`，而带宽**内侧**同一位置的
踏面是 `base + rise·L·(steps-k)/steps`（k=0 时正好一整级）。单位贴着墙沿梯子侧面走过去，脚高一步跳一整级，
Battle 的 `easeUnitToHeight` 追不上 ⇒ `err = y - footHeight` 连续十几帧为负，就是 r407 读到的「瞬沉」。

## 2. 修法（只改高度场，不改画出来的台阶与导航图）

`src/world/battle-navigation.js#stairAt`：带宽外**一个踏面进深**（`STAIR_STEP_DEPTH = 0.11`）内把踏面线性收到 `base`：

```js
const half=width/2, SEAM=STAIR_STEP_DEPTH;
if(d<0||d>=steps*SEAM||along>half+SEAM)continue;
const k=Math.floor(d/SEAM), raw=base+rise*this.L*(steps-k)/steps;
const fade=along<=half?1:1-(along-half)/SEAM;
const tread=base+(raw-base)*fade;
```

- 带宽**内侧**（`along ≤ width/2`）取值一字未改 ⇒ 台阶剖面、`commandRibbon` 的换层判据、`unit-shadow-batch` 的贴地全部不受影响；
- `navlayer` 画的台阶盒子没动，nav graph 没动 ⇒「画出来的和走得通的是同一回事」这条不变；
- 返回值多一个 `fade` 字段（诊断用，`1` = 带内）。

**没做的事（如实记）**：真正的物理修法是禁止单位从梯子侧面进入梯带（`move`/`discFits` 加约束），但楼梯是唯一的
垂直通道，从侧面封住会把沿墙走的队列卡在梯脚外侧 —— 本轮不做，只保证脚高连续。侧沿外 11 cm 内脚高仍会被抬到
接近整级（斜角），所以「贴墙穿过梯子是幻影踏面」这件事**没有消失**，只是不再瞬跳。

## 3. 验收

| 命令 | 结果 |
|---|---|
| `node tests/stair-seam-r408.mjs`（新） | **PASS**：quad-s7 maxPair 0.227 / mixed-s9 0.1924 / quad-s13 0.2188（< 半层 0.25）；单梯格 109+36+109 条侧沿「带内 1 cm vs 带外 1 cm」最大 0.0758；`along = 带宽 + 一个踏面进深` 全部正好落回 base；带内踏面仍单调、≥3 级 |
| `node tests/unit-foot-stairs.mjs`（改 1 处选样） | **PASS**：quad treads 1028 / maxStep 0.14、mixed treads 10008 / maxStep 0.142，停下后 floating 0 / buried 0 |
| `node tests/battle-g3.mjs`（回归，也用 `stairAt`） | **PASS**：shadow maxErr 0.0061、climb maxStep 0.137、thinLadders 2/64 |
| `node tests/spire-supply-r408.mjs`（新，本轮第 2 项） | **PASS**（见 `spire-supply-r408.md`） |
| `NODE_PATH=/tmp/pw-shim:… node tests/house-fire-slope-browser.cjs`（真页面，同一夹具） | **25 checks PASS**，`梯脚交界瞬沉` 从 r407 的 **-0.3197 / 12 帧** 变成 **-0.0499 / 0 帧**；`下坡有位移 y 5→4.5（楼层 10→8）`、`落定后不沉进地形 0`、`settle|y-footHeight| 0`、`tread levels 8` |
| 回归 8 支 node（凡 import `stairAt`/`surfaceHeight`/`footHeight`/`commandRibbon` 的） | 全 PASS：`command-ribbon` / `path-samples-referee` / `surface-shadow-casters` / `unit-ground-height-battle` / `view-shading` / `nav-walk-graph` / `cave-light` / `bncaves-island-battle` |

截图实看（ViewImage）：`artifacts/coverage/house-fire-slope-on-r243.png` —— 北境真场景，岛体深色焦黑区 + 粉色外圈的
爆炸辉光、台地/斜坡/植被、火光旁的维京单位都在；页面右侧开关面板（瀑布/岸浪/柔和投影已勾）正常，无控制台报错。

判据收紧（`tests/house-fire-slope-browser.cjs`）：原 `dip > -0.6 && burialFrames <= 15`（r407 为了让 -0.3197/12 帧能过
而放宽的）改成 `dip > -0.12 && burialFrames === 0`，依据是**一个踏面 = 0.167**，不是照着实测值卡。同一夹具复跑 25/25 PASS。

## 4. 顺带修掉的隐含假设（`tests/unit-foot-stairs.mjs`）

原选样 `nav.stairs.find(t => rise===1 && world.top(low)===floor)`：隐含假设「低格只挂一条梯」。融合地形之后
fixture 岛的 0 号低格多出一条 rise-2 梯，取 max 后剖面变成「A 梯降 → B 梯升」的 V 形，`离墙越远越低（单调）` 必然红
（A/B 已证：旧实现同 fixture 也是 V 形 ⇒ **红不是本轮引入的**）。改成只挑单梯格，多梯格的重叠行为交给新的 1 cm 网格门禁。

## 5. 仍然缺的

1. 侧沿外侧 11 cm 是「斜角幻影踏面」（见 §2）：脚高连续但站的是空气；要不要把侧向进入封掉（会牵动 `move`/寻路）需拍板；
2. `#ladderAt`（梯子模式，默认关）的侧沿仍是 `along > width/2 + .02` 的硬边，没做收角；
3. `stairAt` 依旧「同格多梯取最大踏面」—— 本轮只证明它**不再产生整级硬边**，重叠时到底该听哪条梯（先到的？floor 匹配的？）仍是未拍板项。
