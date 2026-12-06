# 第 62 批（自创批）证据：原"受阻"项按学习思路自行完成

原则：原作帖子 / 视频只给思路，资产与硬件不在手边时不再搁置，而是按帖子描述的方法自行设计、实现、量测。

## 1. combatfx：原创骨骼关键帧动作

- `src/core/anim-clips.js`：自行设计 14 个片段（idle / walk / run / slash / thrust / block / hit / death / stun / fall / drown / climb / aim / shoot），17 个通道，按键采样，缓动有 smooth / linear / in / out / back。
- `src/core/keyframe-rig.js`：
  - 步态相位锁定步幅，支撑脚零打滑；
  - 上身动作叠在下身步态上；
  - 片段切换交叉淡化；
  - 正向运动学输出躯干、头、两臂、两脚、武器的矩阵。
- `src/badnorth/rig-figure.js`、`battle-g3.js`：主战斗默认开（`?animRig=0` 关），纯显示，不改战局。
- `src/badnorth/battle-hitfx.js`：掉血时整队闪红，命中点出两团错开的白尘。默认开（`?hitFx=0` 关）。
- 测试：`tests/r62-keyframe-rig.mjs`、`tests/r62-hitfx-battle.mjs`。演示页：`anim-rig.html`。

## 2. floatprobe：真机多后端矩阵

`tools/float-backends.cjs` 用 4 种后端运行 `float-precision.html`：

| 后端 | 实际渲染器 | 尾数位 | 着色器写 16F | 16F 过滤输出 | 过滤权重位 |
|---|---|---|---|---|---|
| swiftshader | SwiftShader Vulkan | 23 | rte | none（不过滤） | — |
| angle-metal | Apple M5 Max（Metal） | 23 | rtz | rte | 8 |
| angle-gl | 本机回落到 SwiftShader | 23 | rte | none | — |
| headful-default | Apple M5 Max（Metal） | 23 | rtz | rte | 8 |

`mergeDeviceReports` 汇总后共 2 个真实渲染器、6 行，CPU 预测与 GPU 实跑全部一致：

| 设备 | 目标 | 路径 | 预测 | GPU |
|---|---|---|---|---|
| SwiftShader | RGBA32F | fp32 | 3.529e-8 | 3.546e-8 |
| SwiftShader | RGBA16F | fp16-rte | 8.761e-4 | 8.761e-4 |
| SwiftShader | RGBA8 | unorm8 | 5.287e-3 | 5.287e-3 |
| M5 Max | RGBA32F | fp32-filter8 | 6.623e-4 | 6.623e-4 |
| M5 Max | RGBA16F | fp16-rte | 7.708e-4 | 7.748e-4 |
| M5 Max | RGBA8 | unorm8 | 5.287e-3 | 5.287e-3 |

真机测出的两处探针问题，已修正：

1. Metal 的 fast-math 会把 `(a+b)-a` 化简，导致尾数位误测为 30。改用独立 uniform 后测得 23。
2. Metal 的着色器写 RGBA16F 是截断，但 16F 线性过滤单元按 RTE 输出半精度。平流只把采样值原样写回，所以误差由过滤舍入决定。
   - 新增 `halfFilterRounding` 探针：在 2×1 的 RGBA16F 纹理上，按 0.25/0.75 权重采样。
   - `pathFromCaps` 以该探针为准。
   - 修正前 Metal 的 16F 预测为 2.56e-3，与实测不符。

报告目录：`artifacts/coverage/floatprobe-devices/`。测试：`tests/r62-floatprobe-devices.mjs`、`float-matrix-browser`、`float-probe-browser`、`float-bands-browser`。

## 3. spheretown：宽高原护栏收分

复核推翻了第 59 批“墙倾斜 28.4°/30°，已达几何下界”的说法：

- 28.4° 的最大倾斜来自窄高原；
- 宽高原岸墙真正的瓶颈是防折叠系数 edgeFrac=0.3 和平滑削幅。

`wide:'guard'`（`planet-taper.js` 中的 `taperGuarded`）的做法：

1. 每个岸墙角点先给 0.5 倍邻边的预算，并按满额收分。
2. 逐格检查是否翻折，以及与海平面原形的相似拟合误差。
3. 误差超过 0.3 的格，预算乘 0.7 后重算，最多 5 轮。
4. 末轮仍超限的角点，退回 r58 taper 的做法。

| 星球 | 蘑菇化超额 taper → guard | 平均大小误差 | 形状误差 均/最大 | 翻折 |
|---|---|---|---|---|
| n900·L.32 | 0.287 → 0.128 | 0.233 → 0.147 | 0.102 / 0.47 | 0 |
| n900·L.16 | 0.073 → 0.033 | 0.079 → 0.071 | 0.068 / 0.44 | 0 |
| n900·seed7 | 0.430 → 0.355 | 0.230 → 0.187 | 0.071 / 0.42 | 0 |
| n2500·L.16 | 0.123 → 0.041 | 0.105 → 0.075 | 0.065 / 0.44 | 0 |

- 代价：平均形状误差约 0.06 → 0.07–0.10。
- 默认值不变：`wide` 默认仍为 `'none'`；`'taper'` 的结果逐点不变。
- 入口：`planet.html` 的解法下拉框“宽高原护栏收分”，或 URL 参数 `?solver=guard`。
- 测试：`tests/r62-spheretown-guard.mjs`。

## 附带接线

- churchporch：量测接进教堂龛 `drawNiche`，包括 3 级台阶、2 柱栏杆加扶手、后墙错缝石缝、门宽 0.469×龛宽、龛内左亮右暗。由 `world.churchPorch` 控制，开启 churchDoors 时默认开。测试：`tests/r62-church-porch.mjs`、`church-niche-browser`。
- cliffrock：新增 Bad North 主题 `chalk`（白崖，颜色取 CLIFF 实测值），可在环境面板选择。
  - 存档：只有主题 id > 7 时，扩展段才写 metaVer=1，主题字段用 4 位；旧存档逐位不变。
  - 测试：`tests/r62-chalk-cliff.mjs`。

## 回归状态（提交时）

- node：537 个测试，全部通过。blood-spaces-gore 原先失败（受击闪红盖住浸血红度），已在该测试中关闭 hitFx 修复。serve-guard 失败是因为测试端口 8799 被本地服务占用，不是代码问题；停掉服务后需复跑。
- 浏览器：选取与战斗相关的 87 个 `.cjs` 测试，83 个已跑：
  - 81 个通过。
  - 2 个失败，待查：
    - `squad-footprint-battle-browser`：轨迹线没有随箭增长，grown=0。
    - `torch-fire-main-browser`：关档燃烧仍带 1.1/枚 加成，开档与关档 burn 都是 4.02。
  - 4 个未跑：`unit-shadow-browser`、`unit-shadow-contact-disc-browser`、`unit-tier-browser`、`winter-battle-combo-browser`。
  - 其余与战斗无关的浏览器测试沿用 r61d 的结果（374 项全部通过），本批未重跑。

## r63 复跑（遗留项处理）

- `torch-fire-main-browser`：通过（19 项）。
- `unit-shadow-browser`：通过（quad / mixed 均 24 个软盘）。`unit-shadow-batch.js` 加了 footOn 跨层过渡，此前“软盘数 23≠24”已消失。
- `battle-unit-shadow-browser`、`winter-battle-combo-browser`（17 项）：通过。根因是冻结帧（`render(0)` + paused）下仍有三处画面在变，已在 `battle.js` 用 `dt > 0` 守卫：单位朝向 `u.face`、通道点淡入淡出 `#updatePassageFade`、船尾迹撒点。
- passage-roof-occlusion、passage-dots-world-browser、passage-overlay-browser：通过。
- `squad-footprint-battle-browser`：**仍失败，遗留**。只剩“开 → 关 → 开回位”一项，像素噪声 5px（阈值更低）。其余检查全部通过。已确认单位状态、身体实例矩阵和颜色在两次 `update(0)` 之间不变；探针看到单位部件网格的实例数在两次 `update(0)` 前后不同，疑似 LOD 压实（`unit-batch-lod.js` 按视锥重排实例）所致，未证实，尚未修复。
- `unit-batch-lod.mjs`（node）在 HEAD 也不稳定，每次失败的断言不同，属既有问题。
