# 第 331 轮 · 门禁「25 支记录红」整批复跑洗账（＋2 支根因修复）→ 399/399 全绿

- 取组依据：`lock status` **IDLE**（0）→ `?:8769/index.html` **200**（serve.py etime 4h29m，未满 6h，未重启）→ `sleep 0` → `lock start 2026-11-29T08:05`；`--take 4` **0 条**（285/285）、`{done 247, ref 15, na 22, partial 1}`；TOP 18 路径列 `| **A** |` **0 行**（18/18 已 ✔）⇒ **A 类空**；唯一 B 类 `1459` 已定案「只剩生成期、需拍板」⇒ **B 类无组**。按 r317 起的既有做法取 **表外 A 型 2 组**：
  - **组 1（A 型，约 0.5 轮）**：r330 留在 `next[9]` 的「25 支记录红」—— 先复跑洗掉「已收口但没复跑」的幽灵红，再对剩下的定性。
  - **组 2（A 型，约 0.5 轮）**：组 1 复跑后**仍红的 2 支**当作第二组，逐支把「红」落到根因（不跨轮拖）。
- 本轮**未动任何片子的 `status` / `where` / 帧证据**：285/285 已核不变，**done 247 / partial 1 / ref 15 / na 22**，故**不调用 `record-review.mjs`**（没有记账对象）。`src/` 零改动，只改 2 支测试 + 3 支探针。

## 一、组 1：25 支记录红整批复跑（串行，23 PASS / 2 FAIL，23m09s）

名单口径：`tests/*-browser.cjs` 全 399 支，把 `artifacts/coverage/_sweep-browsercjs-r3*.json` 所有批次的 `results` 并起来 —— **tried 399 / passed 374 / red 25 / never 0**（r330 收工状态）。红的定义是「跑过、但从未有一次 code 0」，因此含大量「已收口却再没复跑」的老条目。

命令（`--names` 点名，**串行**，单支 300s 上限）：

```bash
node tools/sweep-browsercjs-r324-neverrun.mjs --names "$(cat /tmp/r331-reds.txt)" artifacts/coverage/_sweep-browsercjs-r331-reds.json
# 结果：25 支 / 23 PASS / 2 FAIL / 23m09s（DONE 23 / 25）
```

| # | 测试 | 结果 | 耗时 | 判定 |
|---|---|---|---|---|
| 1 | `atlas-browser` | PASS | 68s | 幽灵红（r317 已把 `slots===32` 改成从模块反推槽表） |
| 2 | `birds-better` | PASS | 16s | 幽灵红（r302 前记录；并发假红已排除） |
| 3 | `blotch-browser` | PASS | 46s | 幽灵红（r315 定位为夹具缺 `aEdge/aBand/aMountainTone`） |
| 4 | `blotch-soft` | **FAIL 300s** | 300s | **收尾挂死** → 组 2 修 |
| 5 | `boat-corpse` | **FAIL 14s** | 14s | **判据量到 LOD 剔除后的 count** → 组 2 修 |
| 6 | `cloud-receiver` | PASS | 44s | 幽灵红 |
| 7 | `fire` | PASS | 102s | 幽灵红（r312 把 `aRoll` 对齐后已绿） |
| 8 | `grid-patch-square` | PASS | 3s | 幽灵红（r325 换 5 项结构读数） |
| 9 | `mixed-persp-main` | PASS | 48s | 幽灵红（r317 ④ 改判 RTT 承载） |
| 10 | `orbit-smear` | PASS | 68s | 幽灵红 |
| 11 | `radial-dual` | PASS | 46s | 幽灵红（r326 页面死按钮已修） |
| 12 | `shrub-wide-band` | PASS | 51s | 幽灵红（r329 夹具改差分判据） |
| 13 | `spear` | PASS | 46s | 幽灵红（r312 抬 navFloor） |
| 14 | `spear-sweep` | PASS | 33s | 幽灵红（同上） |
| 15 | `squad-footprint-battle` | PASS | 30s | 幽灵红（r316 并发假红，r317 单跑已证） |
| 16 | `whip-smear` | PASS | 26s | 幽灵红 |
| 17 | `color-volume-features` | PASS | 63s | 幽灵红（r324 根因为 c11 改写主开关） |
| 18 | `courtyard-grass` | PASS | 19s | 幽灵红（r324 单跑 17.5s 已证） |
| 19 | `dust-ao` | PASS | 46s | 幽灵红（r321 `fx.update(0,…)` 全量刷新） |
| 20 | `dust-trail-form` | PASS | 53s | 幽灵红 |
| 21 | `garden-big-plot` | PASS | 47s | 幽灵红（r320 已按 `planGardenC07` 新形状重写） |
| 22 | `garden-paths-door-first` | PASS | 61s | 幽灵红（同上） |
| 23 | `quay-yards-plots` | PASS | 54s | 幽灵红（r319 改三处判据） |
| 24 | `reflection-projection` | PASS | 55s | 幽灵红（r317 ⑥ 改三条不变量） |
| 25 | `snow-windaround` | PASS | 49s | 幽灵红（r320 已按噪声倍率重标） |

**23 条一次转绿**，无一条需要改码 → 「记录红」账面里 92% 是**没复跑的旧账**，不是漂移。

## 二、组 2：剩下的 2 支，逐支把红落到根因

### 2.1 `boat-corpse-browser`（14s FAIL，`gore off failed`）

**先证伪「产品不隐藏船上尸体」**（`tools/probe-boat-corpse-r331.cjs`，两档各一次）：

```
quad : before{body:24,blood:true} → afterDeath{25} → goreOff{24, blood:false, bodyΔdeath:-1} → restore{25,true}
mixed: before{body:24,blood:true} → afterDeath{25} → goreOff{24, blood:false, bodyΔdeath:-1} → restore{25,true}
0 pageerror
```

⇒ **语义是对的**（`battle.js:1712` 的 `if (u.dead && view.goreOff && !u.drown) continue` 确实把船上尸体从 body 批里摘掉、`blood.visible=false`、开回来恢复）。那为什么原测红？按**原测时序**（含「漏箭挂到船」+ 24 步推进）复刻（`probe-boat-corpse-r331b`）：

```
quad : after24 body=32 → goreOff 31 (= before-1) ✓
mixed: after24 body=24 → goreOff 24 (= before   ) ✗  ← 原测就是死在这一档
```

第三支探针（`probe-boat-corpse-r331c`）在页面里**复算 `#draw` 的三条过滤**：

```
quad / mixed 同读数：before{n:32, count:24, corpseIdx:24}  after{n:31, count:24, corpseIdx:-1}
flags: dead:true drownT:null onBoat:true hasAnchor:true spriteBatch:false units:32 deadUnits:1 sunkUnits:0
```

⇒ **真的绘制集 32 → 31（−1，正确）**，而 `mBody.count` 停在 **24** —— 差值来自 **LOD 剔除**：`src/badnorth/unit-batch-lod.js:60-68` 的 `compactInstances(body, keep)` 在每次 `#draw()` 之后把 `body.count` 改写成**剔除/缩小后的保留数**（`this.stats.kept`）。船上尸体在多数机位下被视锥或像素尺寸剔掉，于是「goreOff 前 count=24、goreOff 后 count=24」——判据量的从来不是「#draw 画了几个」，而是「LOD 之后还剩几个」，随视角/画幅假红（同机位两次跑也不一样）。

**改法（只动测试，`src/` 零改动）**：量之前临时 `b.unitLodEnabled=false`（`battle.js:1206` 的开关，关掉就不 apply），让 `mBody.count` 回到「#draw 真画了几个」的语义；量完还原。断言顺带把三个读数写进报错文本，下次红就能直接看出是哪一段。

**验收**：`node tests/boat-corpse-browser.cjs` → **PASS 32s**（quad/mixed 双档 `goreRoundTrip:true`、`deathPoseCaptured:true`、`drift 4.2e-7`、`arrowDrift 0`、`rollChange 0.0322`）；门禁点名复跑 **PASS 34s**。截图 `boat-corpse-quad.png` 用 ViewImage 实看：船甲板左舷一具近白尸体、身下暗红血污、8 名船员立于甲板。

### 2.2 `blotch-soft-browser`（300s，门禁里被 execFile 强杀）

**先证伪「测试慢」**：同一份代码单跑 **46s PASS**、输出末尾已打印 `changed 79902 / zeroError 0 / levelHeight 0.5` ⇒ 卡在断言之后的 `browser.close()`，与 r328 `house-char`、r330 `sphere-wrap` **同型**（门禁连跑时 Chrome 退出偶发不返回）。核对 r330 的修法后照抄：两段 close 各 8s 上限 + 显式 `process.exit`。

**验收**：单跑两次 **31s / 31s PASS**（现打印 `TEARDOWN close done`）；门禁点名复跑 **PASS 30s**。截图 `blotch-soft-terrain.png` ViewImage 实看：地面斑块是宽带连续的绿-褐过渡、无硬台阶；岛体草坡/树/灌木/梯田边仍正常。

## 三、门禁账面（本轮终点）

```bash
# 复跑后重算（tried = 所有批次 results 并集）
all 399 · tried 399 · passed 399 · red 0 · never 0
```

| 指标 | r329 开工 | r330 收工 | **r331 收工** |
|---|---|---|---|
| 唯一 PASS | 348 | 374 | **399 / 399（100%）** |
| 从未跑 | 25 | 0 | **0** |
| 记录红 | 25 | 25 | **0** |

这是门禁**第一次全绿**（r323 的第 9 批 25/25 只是单批全绿，累计当时 243/397）。

## 四、验证清单

| 命令 | 结果 |
|---|---|
| `node tools/sweep-browsercjs-r324-neverrun.mjs --names <25 支> …r331-reds.json` | 25 支 / **23 PASS / 2 FAIL** / 23m09s |
| `node tools/probe-boat-corpse-r331{,b,c}.cjs` | 语义正确（Δ=−1、blood false、restore 25/true）；真绘制集 32→31；`mBody.count` 被 LOD 改写 |
| `node --check tests/boat-corpse-browser.cjs` / `blotch-soft-browser.cjs` | 通过 |
| `node tests/boat-corpse-browser.cjs` | **PASS 32s**（改前 14s FAIL） |
| `node tests/blotch-soft-browser.cjs` ×2 | **PASS 31s / 31s** + `TEARDOWN close done` |
| `node tools/sweep-browsercjs-r324-neverrun.mjs --names blotch-soft,boat-corpse …r331-fix.json` | **2/2 PASS**（30s / 34s） |
| `node tools/coverage-audit.mjs` | 285 条 / 285 mp4 / `{done 247, ref 15, na 22, partial 1}` / 四口径+证据结构全过 / **账实相符** |
| `python3 tools/update-learning-counts.py` | `reviewedClips 285 / remainingClips 0`（`measuredAt 2026-11-29T08:29:13`） |

`src/` 零改动；`learn/data.js` 与 `learn/coverage-progress.json` 的 per-clip 字段未动（只按收尾流程写 `latest`/`next`）。

## 五、两条新口径

- **第 184 条 · 门禁「记录红」先问「上一次跑的是不是同一份代码」**。25 支里 23 支一次转绿，全靠 r314–r330 已经改过的判据 —— 红名单是**历史并集**，不是当下状态；不洗账就把「旧账」当「新缺陷」排期，会把整轮预算花在已修好的东西上。洗账成本 ≈ 23 分钟（串行），远低于随便挑一条去查。
- **第 185 条 · 实例批的 `count` 不是「画了几个」**。`UnitBatchLod.apply()` 在 `#draw()` 之后用 `compactInstances` 把 `mBody.count` 改写成视锥/像素剔除后的保留数（`stats.kept`），所以「goreOff 必须让 count −1」这类判据会跟着相机走。凡是对**实例批条数**下断言，先确认量的是 draw 之前还是 LOD 之后；要量前者就显式 `unitLodEnabled=false`（或在断言里直接复算过滤条件）。
