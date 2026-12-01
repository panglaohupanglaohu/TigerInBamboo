# blotch 家族 · 分通道口径复跑（r345）

对应 next 条目：r337 新立「门禁过期」——`blotch-atlas-matrix-browser` / `blotch-judge-style` / `blotch-soft-browser`
需按 r337 改过的「顶面分通道」口径复跑一遍，确认亮度口径的病没有留在其它支。

## 跑了什么

| 档 | 结果 | 关键读数 |
|---|---|---|
| `tests/blotch-atlas.mjs` | PASS | cover 0.41 / crossings 6；rim 场 249 格；编辑→重建 |
| `tests/blotch-judge-style.mjs` | PASS | 三族盐 (.86,1.02,.74 / 1.16,.88,.70)；dens `mix(1-d,1+d*.45)`；wobble 与 `blotchWobble` 逐字相同；双面 238 点逐位相同 |
| `tests/blotch-tone.mjs` | PASS 20/20 | mode 1（fwidth/旋涡）显式拒绝移植 |
| `tests/blotch-atlas-matrix-browser.cjs` | PASS | 跨 quad/mixed × far/mid/near：振幅不随距离衰减、屏幕梯度单调变缓、世界间距同量级；`nearRatio 0.42`、`backDiff 0`、每像素 0.0130 世界单位 |
| `tests/blotch-soft-browser.cjs` | PASS | `changed 79892`、`zeroError 0`、`levelHeight 0.5` |
| `tests/blotch-style-browser.cjs` | PASS | 共享 shader AB、零强度档、bounds、几何不可变；`rejected 5`、`vertices 40113`、`kind quad` |

截图（ViewImage 已看）：`artifacts/coverage/blotch-dist-quad-near-r267.png` / `blotch-soft-terrain.png` / `blotch-style-quad.png`
（后者是融合场景主页面，崖壁、花簇、台地斑块均在，无 HUD 报错）。

## 判定

三支（外加 `blotch-style-browser`）在**当前 src** 下全绿 ⇒ r337 记的「门禁过期」这一格**已洗账**，
「顶面分通道」口径没有把别的支弄红。`src/` 本轮零改动（只复跑）。

## 未做

- r334 记的「399 支整批重跑」仍未做（串行约 4h，须拆 2–3 轮）；本轮只覆盖 blotch 家族 6 支。
- `blotch-atlas-rim-browser` 本轮未重跑（r343 刚改过判据并 PASS），归入下一批抽样。
