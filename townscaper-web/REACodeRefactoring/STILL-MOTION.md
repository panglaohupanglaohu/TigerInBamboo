# 先静后动（r65）

> 用户原话："看片子的时候，先观察不动的，再观察动的。REACode里面的代码就应该这么弄，重构的更加是这样"。

四段管线（视频 → 初学 REACode → 重构能力 → 能力树）都分两层：

- **静层**：地形、建筑、网格、构图、配色、光照、材质、布局。结果确定，与时间无关。
- **动层**：浪、云、单位、粒子、镜头、生长动画、交互。叠在静层上，只读静层的数据。

规则只有一份，在 `src/core/still-motion.js`，学习管线生成器 `TigerMessenger/tools/refactor/build-learning-pipeline.mjs` 和单测都引用它：

| 函数 | 作用 |
|---|---|
| `splitNote(text)` | 把一条视频笔记归为 `still` / `motion`；两边都没有词表依据时记为 `nobasis`，不靠猜 |
| `classifyCode(src)` | 按代码信号给文件归层。静的信号：geometry / mesh-grid / material / layout / light。动的信号：time-uniform / clock / dt / step / animation / interaction / timers |
| `capabilityPhase(cap)` | 能力归 `still` / `motion`，并记录依据（`phaseBy` / `phaseTerms`） |
| `orderStillFirst(list)` | 同一条能力线内静排在动前面，各层内部保持原顺序 |
| `stillPrereqs(caps, lineRequires, branchOf)` | 给每个动态能力找静态前置。候选范围逐级放宽：同模块或同原版文件 → 同能力线 → 前置能力线 → 同分支。候选按匹配分取前 3 |

## ① 视频：静 / 动两层笔记

285 个视频、2503 条笔记：

- 静 644 条，动 287 条；
- 无依据 542 条（只有标题或口号，没有静或动的词），放进逐个视频页的「未归类」折叠里，不编造归类；
- 学习过程日志 1030 条，只计数。

按视频统计：只有静 110 个，先静后动 127 个，只有动 40 个，笔记里两样都没有 8 个。

逐个视频页（`pipeline.html?learningView=video&video=<id>#learning`）的第 ① 步按「先看静 → 再看动」两栏展示。

## ② 初学 REACode：文件归层（只读，没有改 REACode）

REACode 405 个文件：静层 204，动层 37，静动混合 55，无信号 109。其中被视频引用到的 251 个文件：静 140，动 21，混合 26，无信号 64。

每个文件的信号明细在 `TigerMessenger/src/scene-authoring/catalog/reacode-still-motion.json`。混合文件共 55 个（括号外两列是静信号数和动信号数）：

| 文件 | 静 | 动 |
|---|---:|---:|
| `Townscaper.html` | 34 | 46 |
| `vendor/three.module.js` | 33 | 28 |
| `engine/world.html` | 35 | 24 |
| `src/fusion.js` | 26 | 21 |
| `engine/cavenav.html` | 19 | 21 |
| `combatlab.html` | 17 | 18 |
| `src/birds.js` | 27 | 17 |
| `src/scene.js` | 32 | 17 |
| `engine/triisland.html` | 23 | 15 |
| `engine/traffic.html` | 14 | 18 |
| `engine/splash.html` | 16 | 13 |
| `src/app.js` | 13 | 15 |
| `src/spherefusion.js` | 18 | 12 |
| `alivelab.html` | 22 | 11 |
| `engine/badnorth.html` | 29 | 11 |
| `src/ballisticlut.js` | 10 | 17 |
| `ballisticlab.html` | 9 | 10 |
| `bindchainlab.html` | 9 | 9 |
| `engine/blobs.html` | 16 | 9 |
| `engine/fog.js` | 9 | 10 |
| `engine/navflow.html` | 9 | 19 |
| `engine/tileplace.html` | 19 | 9 |
| `jobclocklab.html` | 9 | 12 |
| `learn/data.js` | 35 | 9 |
| `src/learnpanel.js` | 14 | 9 |
| `engine/navgrid.html` | 8 | 14 |
| `src/butterflyflock.js` | 14 | 8 |
| `engine/triflow.html` | 7 | 7 |
| `src/flowdemo.js` | 23 | 7 |
| `decolab.html` | 12 | 6 |
| `engine/snow.js` | 14 | 6 |
| `engine/waterfall.js` | 19 | 6 |
| `meshmergelab.html` | 22 | 6 |
| `src/grasscards.js` | 15 | 6 |
| `src/smokefx.js` | 22 | 6 |
| `decalboillab.html` | 8 | 5 |
| `engine/barycentric.html` | 21 | 5 |
| `engine/frontier.html` | 13 | 5 |
| `engine/hallway.html` | 13 | 5 |
| `engine/props.html` | 24 | 5 |
| `engine/rayvis.html` | 22 | 5 |
| `engine/sphere.html` | 5 | 7 |
| `learn.html` | 9 | 5 |
| `looptintlab.html` | 10 | 5 |
| `pipeline.html` | 16 | 5 |
| `smokelab.html` | 11 | 5 |
| `engine/birds.js` | 17 | 4 |
| `engine/butterflies.js` | 12 | 4 |
| `engine/mixedpersp.html` | 4 | 8 |
| `penumbralab.html` | 6 | 4 |
| `plantlab.html` | 14 | 4 |
| `textureslotlab.html` | 9 | 4 |
| `engine/splash.js` | 3 | 4 |
| `engine/undostacklab.html` | 8 | 3 |
| `engine/watervol.js` | 3 | 9 |

## ③ 重构：真实拆分（不是改目录名）

| 拆分 | 静层（dt=0，确定） | 动层（只读静层） | 合成器 |
|---|---|---|---|
| 水面与岸浪 | `src/water/shore-still.js`：岸裙带、黄线、蓝线、外圈账；交给动层的岸环全部冻结 | `src/water/shore-motion.js`：浪带几何、裙带时间项 | `src/water/shore.js` |
| 建筑与屋顶生长 | `src/build/build-plan.js`：实测常量、色板、模块清单（含屋顶）、分趟计划 `planBuild`；计划冻结 | `src/build/build-grow.js`：每帧配额反解、构建状态机 `createBuild`/`stepBuild`、敞口与泡沫、换色板插值 | `src/build/build-anim.js` 同时导出两层 |
| 战斗单位 | `src/badnorth/unit-kit.js`：小兵、武器、血、箭、水花、选中圈的几何，阵营配色，血浸透高度带；`buildUnitKit` 返回冻结的套件 | `src/badnorth/battle.js` 的 `update()`：只写实例矩阵、颜色、`aSoak`，不改套件几何（360 帧前后摘要不变） | `battle.js` |

**证据**

- 金样 `tests/fixtures/still-motion-golden.json` 在拆分前的 HEAD 上由 `tools/still-motion-golden.mjs` 生成，共 12 键：7 个岸线、3 个生长、2 个战斗。
- `tests/still-motion-split.mjs` 断言五件事：
  1. 拆分后合成输出与金样逐位相同（几何与数值摘要逐位相同；着色器没变，所以逐像素相同）；
  2. 静层单独构建（dt=0，不建动层）与金样的静态部分逐位相同；
  3. 动层构建和推进不改动静层（`deepDigest` 前后相等）；
  4. 静层构建两次结果逐位相同；
  5. 静层源码不出现 `uTime`、`performance.now`、`Date.now`、`requestAnimationFrame`、`dt`。
- `tests/still-motion.mjs` 覆盖规则单测。
- R 全套 580/580 通过。

**其余混合模块的拆分计划**（按影响排序，做法与上面三处相同：先生成金样，再拆，再逐位对齐）：

1. `src/fusion.js`、`src/spherefusion.js`：融合网格是静的，相机和过渡是动的。对应 R 的 `src/sphere/*`、`src/world/*` 合成。
2. `src/birds.js`、`src/butterflyflock.js`、`engine/birds.js`、`engine/butterflies.js`：栖点和航线是静的，群体模拟是动的。对应 `src/life/birds*.js`、`src/life/butterfly-*.js`。
3. `src/scene.js`、`src/app.js`：场景装配是静的，渲染循环是动的。对应 `src/build/scenes-r56.js` 和 `src/ui/scene-*`。
4. `src/ballisticlut.js`：查表是静的，飞行积分是动的。对应 `src/core/ballistic-lut.js`、`src/core/ballistic-table.js`。
5. `engine/fog.js`、`engine/snow.js`、`engine/waterfall.js`、`engine/watervol.js`、`engine/splash.js`、`src/smokefx.js`、`src/grasscards.js`：都是先发射场或几何（静），再推进粒子或飘动（动）。对应 `src/core/fog-envelope.js`、`src/water/waterfall*.js`、`src/water/watervol.js`、`src/life/splash-*.js`、`src/life/smoke*.js`、`src/*/grass-cards.js`。
6. `*.html` 实验页（例如 combatlab、ballisticlab、navflow）属于演示壳，只在对应模块拆完后跟着调整，不单独拆。

## ④ 能力树：静态在前，动态有静态前置

- 168 个可执行能力：静 124，动 44。180 个重构能力：静 143，动 37。
- 每条能力线的能力按 `orderStillFirst` 排序，静在前、动在后。浏览器测试逐条线断言。
- 44 个动态能力都有静态前置（`requires` 最多 3 个），没有孤儿。前置来自哪一级：同模块或同原版 14，同能力线 27，前置能力线 0，同分支 3。
- 系统工坊执行路径（`TigerMessenger/src/scene-authoring/still-first.js`）：
  - 「用这个目标」和「用这个组合」都先把步骤按 `stillFirstSteps` 排成先静后动，各层内部保持原顺序；
  - 提示里报告「静 n 步 → 动 m 步」，以及调整了几步的顺序。

## ⑤ 学习页

`pipeline.html#learning` 的全景页：

- 新增「先静后动」栏，可以切换 全部 / 静 / 动（URL 参数 `learningPhase`）；
- 节点带静或动徽章；
- 能力线标题显示「静 n → 动 m」；
- Sankey 新增「先静后动」列（只看到静 / 先静后动 / 只看到动 / 没写），筛选时按静或动着色，另一层的流淡化。

测试：

- `TigerMessenger/tests/learning-pipeline.test.mjs`：14 项，包括 5 项 r65 测试；
- `TigerMessenger/tests/learning-flow-browser.mjs`：8 项，新增「先静后动」浏览器检验。
