# 第 61 批证据：原作 234fee3ab 新增能力迁入与接线

来源：REACode 提交 234fee3ab（第 44–51 轮学习；68 文件），本分支合并提交 d60080862。

## 原作在主管线里用到的（R 同样接进共享管线）

| 原作接线 | R 接线 | 默认 | 开关 |
|---|---|---|---|
| townmesh.js ← rooftileband + roofband3d | build/buildings.js buildRoofs ← build/roof-band.js | 开 | `?roofband=0` / world.roofBands=false |
| townmesh.js ← plazapatch（← groundpatches PATCH） | build/buildings.js 铺装 ← terrain/plaza-patch.js | 开 | world.plazaBlock=false |
| shore.js 暗色接触带（shorefoam 量测） | water/shore.js buildShore/makeSkirtMaterial contact 档 | 开 | `?shoreContact=0` |
| scene.js ← butterflyflock | world/view.js ButterflyFlock + 环境面板开关 | 关* | `?butterflyFlock=1` / setDebug('butterflyflock') |
| combatlab.html ← blooddecal/meleeblood | badnorth/battle.js 血迹贴图平面 | 关（原作主战斗同为圆片） | `?bloodTex=1` |

\* R 的 life/decor.js 已有同源（1273520600221433857）蝴蝶默认开，flock 默认开会数量翻倍。

## 原作只在 lab 里用的（R：模块 + 同名 lab；部分另加 r61 显示层）

towercrown / terracewall / fieldstripes / groundpatches / lighthouse → `src/capabilities/r61-layers.js` 显示层（`scene-overlays.html?group=r61`，计数 towercrown 8、terraceslabs 491、fieldstripes 1386、groundpatches 275、lighthousetower 1）。灯塔选址按 STUDY-INDEX 第 51 轮：岸线格 ∧ top≥3 中最高者，同分取离陆地质心最远。
churchporch / cliffrock / clifftexshade / pipeframe / palette15 / multitile(→multitile-ao) / objexport(→obj-town-export) / hitfx / langswitch / portraitcard / undostack → 模块 + lab（与原作同口径）。

## 验证

- node：`tests/r61-new-modules.mjs`、`tests/r61-roof-band.mjs`；能力自检 95/95。
- lab 对照：16 个移植 lab 与原作同页 ✓/✗ 数逐一相等。
- 浏览器回归修复：ButterflyFlock 点在格内判定写死 4 边，mixed 网格三角/五边格越界（"reading 'x'"，波及 13 个浏览器测试）→ 按实际边数；C07 quayyards 开关从未传进 classifyCourtyards → 接上并在 build 账里暴露 quaySealed / gardenC07 摘要。
- html 页对应：原作 150 个页 → R 页，见 lab-map.md。

## 仍与原作不同（如实）

- hitfx 未替换主战斗命中反馈；churchporch 未接 buildings 教堂门自动生成；cliffrock 未替换共享地形悬崖着色——原作同样只在 lab 用，非缺口但可作为后续增强。

## r61d 全量回归

- 浏览器 374 项全过（含单独复跑）；冒烟 232 页，2 页环境/资产原因（compare 跨服务根、learn 缺 42 张缩略图）；node 530 + serve-guard + 能力 95/95 全过。
- 修复真实缺口 4 个：garden C07 摘要/规则、gridpatch 编辑选最内圈、squad-hud 负 dt、rectbin-c08 churn 重名键。
- 剩余：受阻 3 项（combatfx 版权美术、floatprobe 真机多 GPU、spheretown 几何下界 95%）+ lab-only 增强 3 项（hitfx、churchporch、cliffrock）；无待重构批次。
