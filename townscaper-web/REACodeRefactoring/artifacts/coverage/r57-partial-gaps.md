# 第 57 批：部分覆盖缺口补完证据（2026-11-27）

| 原版模块 | 第 57 批补的内容 | 新落点 | 测试 / 页面 | 结论 |
|---|---|---|---|---|
| `engine/outline.js` | 笔触法线反差 / 亮度反差 / 深度差三种线源，一像素线宽；显示层 `strokelines`，能力 `render.stroke-lines` | `src/render/stroke-line-source.js` | `tests/stroke-line-source.mjs` · `stroke-lines.html` | 平地只用几何法线时 0 像素出线，接笔触法线图后出线，证明线源来自法线图而不是几何。原片笔触贴图没有出处，改用程序化法线图。→ 已验证 |
| `engine/spritepack.js` | 每个图块先转到最小外接矩形方向，再紧排；显示层 `uvtightbake` 接共享 View，能力 `asset.uv-tight-pack` | `src/core/chart-tight-pack.js` | `tests/chart-tight-pack.mjs` · `chart-tight-pack.html` | 填充率 0.48 → 0.538（测试）/ 0.575（页面），零重叠。这是工程上的补法，不是原作算法。→ 已验证 |
| `src/flowfield.js` | 锁定"主战斗默认开"，测流向采用率，并保留手动关闭 | `tests/r57-flowfield-default.mjs` | 同左 | 第 55 批写的"默认关"已经过时（第 115 轮起默认开）。实测流向采用率 quad 95.5%、mixed 83.8%；底层导航类单独构造时仍默认关，保持兼容。→ 已验证 |
| `src/islandpasses.js` | 完整环追踪：每层闭合环放到最终网格上，逐条核对环边是否命中最终倒角；能力 `terrain.final-rings` | `src/core/terrace-final-rings.js` | `tests/terrace-final-rings.mjs` · `terrace-final-rings.html` | quad 997/997、mixed soft tops 560/560，缺失 0；洞穴和拱的位置单独计数。→ 已验证 |
| `src/terraceladder.js` | 攀爬动作：右手→左脚→左手→右脚四拍，始终三点接触；能力 `world.ladder-climb` | `src/core/ladder-climb-pose.js` | `tests/ladder-climb-pose.mjs` · `ladder-climb.html` | 真实岛上 quad ≥3 架、mixed 68 架（含 2 架薄悬平台），落点误差 <1e-9。→ 已验证 |

## 仍为部分覆盖（3 项，结论：不可在本仓库内消除）

| 原版模块 | 原因 |
|---|---|
| `src/combatfx.js` | 缺的是原作的动作美术，属于版权资产，不补。6 个相关帖子已用程序化刃覆盖。 |
| `src/floatprobe.js` | 本机只有 SwiftShader 一种 GPU，跨 GPU 精度矩阵无法实测；32F/16F/8 位在 SwiftShader 上与 CPU 一致。 |
| `src/spheretown.js` | 球面上墙体沿径向发散是几何下界，改代码消除不了；原模块的目标形状也没有出处。 |
