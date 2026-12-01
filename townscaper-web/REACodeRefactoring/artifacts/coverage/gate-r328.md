# r328 · 门禁两条红（house-char 300s / shrub-wide-band 有几何不上屏）定性

- 本轮时间：2026-11-29 06:06–07:3x（第 328 轮）
- 队列：`--take 4` → **0 条**（285/285）；按 `progress.next` 取未收口项，跳过需用户拍板的两条（`1459` 补丁缝、瀑布凹口几何）与要改排期的 8769 错峰。
- 依据：r326 留案「`house-char` 300s 超时未定性」「`shrub-wide-band` 有几何却上不了屏」。

---

## 一、`house-char-browser.cjs` 的 300s「超时」

### 现象
r326 门禁 B 批（`_sweep-browsercjs-r326-batchB.json`）里 `house-char-browser.cjs` 被 300s 杀掉；
脚本里唯一显眼的等待 `waitForFunction(fn, {timeout:60000})` 被怀疑（第二形参是 arg 不是 options）。

### 复现与读数
单跑（`NODE_PATH=/tmp/pw-shim:… node tests/house-char-browser.cjs`）：

| 次数 | 测试主体 | teardown | 结果 |
| --- | --- | --- | --- |
| 第 1 次（未计时版） | — | — | 12/12 PASS，进程 47s 才退出 |
| 第 2 次（加计时） | goto 8.4s · battle.running 12.3s · 首断言 13.9s · 差集 15.8s · 截图 19.6s | **close 20003ms（撞 20s 上限）** | 12/12 PASS |
| 第 3/4 次（先 page.close） | 同上 19.6s | page.close **4ms** / browser.close 撞 8s 上限 | 12/12 PASS |

⇒ **不是测试慢，是收尾挂死**：`page.close()` 4ms 返回，`browser.close()` 不返回（本轮两次都卡满上限）。
进程不退出 ⇒ 门禁 `execFile(timeout:300000)` 到点强杀 ⇒ 记成「300s 超时」。r326 猜的 `waitForFunction`
把 options 当 arg 确实是 bug（等于没设超时、用默认 30s），但**不是** 300s 的成因。

### 改法（`tests/house-char-browser.cjs`，`src/` 零改动）
1. `waitForFunction(fn, null, { timeout: 120000 })` —— 显式传 options；
2. 加阶段计时（goto / battle.running / 首断言 / 差集 / 截图）；
3. 收尾：`page.close()` 与 `browser.close()` 各 8s 上限，超时直接 `process.exit`，并把两段耗时打出来。

### 结论
`house-char` 是**夹具收尾缺陷（误红）**，不是产品漂移。改后 12/12 PASS、总耗时 27s（主体 19.6s + 收尾 8s 上限）。

---

## 二、`shrub-wide-band-browser.cjs` 的「有几何却上不了屏」

### 现象
r326：`tiers` 实读 `wideVerts 348 / deepEdges 29 / maxDrop 8`，但 tall 观测点开与关都量不到橙像素
（`diff.tall -0.0028`、`diff.low 0`）⇒ `tallCapPainted/lowBandPresent` 双双 false。

### 三段拆分（探针 `tools/probe-shrub-wide-r328.cjs` 与三次小探针）

**① 量测通道错了**：原夹具用 `page.screenshot()` 取像素。把相机摆到 tall 格正上方
（`target=(-6.58, 4, -2.70)` / `yaw=0.785` / `pitch=1.32` / `distance=4.5`，实测 `camera.position`
在截图前后都是 `(-5.79, 8.36, -1.91)` 不变）后截图，画面仍是**加载时的整岛默认机位**（HUD 还在画面里）
⇒ on/off 两张几乎逐像素相同。同一时刻 `gl.readPixels()` 读到的开关差分是 **44894px**、格心窗橙占比
**0.2696 vs 0.0376**。即 `page.screenshot()` 拿到的是合成器的陈旧帧。
（同 r316 第 157 条的教训：`preserveDrawingBuffer=false` 下不能靠 toDataURL；本轮补充：**改过相机后
连 page.screenshot 也不可信**，要么 readPixels，要么先把帧画进 2D canvas 再落盘。）

**② 观测窗选错（矮台地）**：`lowBandPresent` 在格心 100×100 窗里量。片内口径是「矮台地只有一条发丝宽的
橙线」，贴在**格沿**；窄视场（`fov 30`）下格心窗正好落在台面内部 ⇒ 开/关都是 0。改成同时量
**格心窗**与**格沿窗**（格沿窗取该格最深边的中点投影）。

**③ 加载间不稳定（新发现，未收口）**：同一机位、同一份代码，连开 6 次（false/true×3）橙像素
先是恒 12903（开=关，假同值）；换成 `on→off→on→off` 又稳定给出 52470 / 12952 / 52470 / 12981；
再做 4 次独立加载，出现「3 次不画、1 次画」。
`view.shrubOn.value` 每次都正确在 0/1 之间，`aEdge=-1` 顶点数恒 348，`renderer.info.programs` 不变
⇒ **开关与几何都没问题，是着色覆盖在部分加载里整个不生效**（与 r315 主材质 blotch「相邻加载 coverage
从有跳零」同型）。本轮把它记成 next 的第一条，没有找到根因。

### 改法（`tests/shrub-wide-band-browser.cjs`，`src/` 零改动）
1. 量测改 `gl.readPixels()`，证据图由**同一份 buffer** 翻 Y 后落 PNG（量的与看的是同一帧）；
2. on/off 三连拍放进**同一次 evaluate**（offA → on → offB → on2），要求 `offA==offB && on==on2`，
   否则等一帧重试（最多 40 帧）——不用固定 sleep；
3. 观测量拆成 `center`（格心窗）与 `edge`（格沿窗）两份；
4. 判据（口径不变，只换观测窗）：
   - `tallCapPainted`：格心窗开关差 >0.15 且关态 <0.10（整片橙档）；
   - `lowBandPresent`：格沿窗开关差 >0.05 且格心窗开关差 <0.15（有带子、但吃不满格宽）；
   - 新增 `offStateStable`（四张自证）；
5. 收尾同 house-char：两段 close 各 8s 上限。

### 结论
「有几何不上屏」**一半是夹具**：量测通道（陈旧合成帧）+ 观测窗（格心 vs 格沿）。改后
**画得上屏的那次加载**读数为：tall 格心 0.2692 vs 0.0372（差 0.2319）、格沿 0.0825 vs 0；
low 格沿 0.1602 vs 0（差 0.1602）、格心 0.6254 vs 0（差值超阈值 ⇒ 这一条仍红，见下）。
**残留**：部分加载里灌木着色整条不生效（3/4），当前判据会因此报红，已入 next。

### 跑过的命令
```
node tools/coverage-lock.mjs status                 # IDLE
node tools/coverage-lock.mjs start r328-…
node tools/coverage-queue.mjs --take 4              # 0 条（285/285）
NODE_PATH=/tmp/pw-shim:…/node_modules node tests/house-char-browser.cjs          # 12/12 PASS，27s
node tools/probe-shrub-wide-r328.cjs                # 通道/观测点/全岛差分
NODE_PATH=… node tests/shrub-wide-band-browser.cjs  # 见上：tall 通过、low 仍红、加载间不稳
```
