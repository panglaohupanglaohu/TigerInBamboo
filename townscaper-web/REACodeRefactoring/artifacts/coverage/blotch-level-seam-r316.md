# 1480635131614355459 · "More experiments in procedural texturing of procedural islands. Still very early, but I do like these big paint blotches…"

- 帧数 / fps / 时长：428 帧 / 30fps / 约 14.3s
- 联系表：sheet-00.jpg（f0000–0099）、sheet-04.jpg（f0400–0427）本轮重看；sheet-01–03 沿用 r314 首看
- 原尺寸回看：frame-0180.jpg（本轮）、frame-0300/0420（r314）
- 原文：见上（2022-01-10，procedural texturing 实验期）

## 逐帧观察

| 帧段 | 画面 |
|---|---|
| f0000–0099（sheet-00） | 单机位缓慢环绕；岛面先是灰白裸地，f0060 起大面积草绿铺开（青绿→黄绿两块），顶面出现**大块连续色斑**，边界 20–30px 宽渐变、无硬台阶 |
| f0180（原尺寸） | 石板广场 + 三栋赭红屋顶小屋；草面上的色斑是「大块低对比色差」（黄绿/橄榄/浅卡其），斑块**跨过多条多边形棱线仍连续**，只在 UV 相邻面之间断 |
| f0400–0427（sheet-04） | 转成俯视，全岛收口；色斑呈不规则大团，无沿等高线的横向色带 |

**关键：片内没有一条「同一面连续上升、跨过 y = k·0.5」的样本** —— 岛是台阶状低模，板边界（0.5 单位）正好落在台地沿上，所以从片子里永远看不出换板接缝。这一点与 r314 的判定一致，也是 `next[1]` 挂了三轮的原因。

## 判定

**有机制，且机制里带一个片内证不到的缺陷**：`blotchTone()` 的 `level = floor(w.y / uBlotchLevel + .01)`，而场只吃 `w.xz`，`y` 仅通过 `level` 进入 → 同一块板内沿 y **恒等**，跨板整条换花纹。台阶地形把它藏在台沿上；**连续坡面**上就是一道硬横带。

合成连续坡（(x,y) 切片，480×480，YSPAN=2，L=0.5）实测量化现场：

| 档 | 板内相邻行最大一阶差分 | 换板处一阶差分 | 备注 |
|---|---|---|---|
| mode 0（旧三档） | **0** | 18.3/255 | 板内 0 = 沿 y 完全没有变化 |
| mode 1（旋涡） | 1.28 | 1.38（ratio 1.08×） | **不成带**：该档 tint 振幅本身就窄（`width=max(fwidth(b),.002)` 拉宽 smoothstep、细颗粒按 `fwidth(w.xz)` 淡出） |
| mode 2（柔斑/可变密度） | **0** | 29.3/255 | 本轮片内口径的默认档 |

换板行按着色器自己的公式算出来是 f-row 119/239/359/479 → y = 0.496/0.996/1.496/1.996（那个 `+0.01` 把换板线**提前** 0.01·L = 0.005 单位，第一版探针按 y=k·L 取行时整批漏掉 —— 第 156 条口径）。

截图证据：`blotch-seam-seam-m2.png`（fade=0：四条横向硬带，每条带内上下完全一致）、`blotch-seam-seam-m2-fade.png`（fade=0.25：硬带消失，过渡成软渐变）。

## 代码落点与差距

- `src/terrain/blotch-pattern.js`：body 抽成 `blotchToneAt(w, level)`，新增 `blotchTone(w)` 只负责选/混 board；新增 uniform `uBlotchFade`（0 = 旧口径，默认）。
  修法：只在板边界 ±(fade·L) 内把相邻两块板的花纹线性互插，边界处各占一半 → 两侧连续。
- `src/world/view.js`：`blotchFade` uniform + `?blotchfade=` + `setBlotchFade()` + `setDebug('blotchfade')`。
- `src/capabilities/layers.js`：灌木叠层的同一份 GLSL 补 `uBlotchFade: 0`。
- `tests/blotch-level-seam-browser.cjs`（新）：合成坡探针 11 checks，含「fade=0 与 `git HEAD` 的旧 GLSL 逐像素相同」。
- 差距（如实）：**台地世界本身看不见这条缝** —— 页面近景 A/B（`index.html?scene=terrain&shade=blotch`，mode 2）差分 21.9% 像素，但同状态连拍的动画噪声基线就有 6.4%（云影/水面/雪粒），肉眼在两张裁切图上看不出「带」的消失。所以这个旋钮的价值在**连续坡面**（未来的平滑地形 / 球面档），不是给当前 voxel 岛救火。fade 上限 0.499，取 0.25 时边界处对比减半（互插各半），不是免费午餐。

## 验证

| 命令 | 结果 |
|---|---|
| `node tests/blotch-level-seam-browser.cjs` | **18/18 PASS**：换板行 4 次、板内一阶差分 0、换板 18.3/29.3、fade 0.25 后板内 0.58/0.61 且 ratio 0.72×/0.92×、fade=0 与 git HEAD 旧 GLSL 逐像素相同（mode 0 / mode 2 各一条）；mode 1 单独按「无带」判（见上表）；接线三条：默认 `blotchFade=0`、`setBlotchFade(0.6)` 抛 RangeError、0.25→0 可回位 |
| `node tests/blotch-tone.mjs` | 20/20 PASS |
| `node tests/blotch-atlas.mjs` | PASS（cover 0.41 / crossings 6 / rim 249） |
| `node tests/blotch-tongue.mjs` | PASS |
| `node tests/blotch-judge-style.mjs` | PASS（原「uniform 只能 3 个」改成白名单 4 个，理由见下） |
| 页面 A/B（一次性脚本，产物 `artifacts/coverage/blotch-page-r316-*.png`） | noise 基线 6.39% / fade 差分 21.91% / 回零 9.92%；截图已 ViewImage 实看 |

**改了一条旧断言**：`blotch-judge-style.mjs` 原来钉 `BLOTCH_GLSL` 的 uniform 个数 = 3，新增 `uBlotchFade` 后必红。该断言的真意图是「没有 uTime/随机项 → 同一世界位置恒得同一 tint」，个数是代理指标；已改为**白名单**（4 个名字逐一列出），语义不变且下次加旋钮不再假红。

---

# §r332 · 腐化复核（428 帧重看 sheet-00 + 重跑接缝探针）

- 片内复核：sheet-00（0000–0099）仍是「大块柔斑铺在台地与坡面上」，斑块边界柔、无台阶式换板线，
  与 r316 记的「片内是台阶地貌、换板处永远无样本」一致，判定不改。
- 运行时复核：`node tests/blotch-level-seam-browser.cjs` → **18/18 PASS**（含 fade=0 与 git HEAD 旧 GLSL
  逐像素相同 two-mode 断言、`view.blotchFade` 默认 0、`setBlotchFade(0.6)` 抛 RangeError、0.25→0 回位）。
  r316 的读数没有漂移，不需要重记数字。
