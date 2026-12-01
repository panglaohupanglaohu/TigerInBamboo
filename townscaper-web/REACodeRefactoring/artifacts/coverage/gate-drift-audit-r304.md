# done 抽样复核（r304）· 验收最老的 19 条：24 支测试 → 23 PASS / 1 红（硬编码常数腐化，已改成结构性判据）

- 本轮性质：A 类（页面入口/运行验收）无可取组 —— TOP 18 路径列 18/18 ✔、`--take 4` 0 条、`coverage-queue.mjs` 0 条；
  全仓唯一 partial `1459169210752507904` 仍挂「等人拍板（1 格带 vs 0° 正方）」，r268/r278 已明令拍板前不排。
- 于是按 r303 下轮建议 ① 做**账面保护**：对 `done` 里**验收时间最老**的一批重跑其运行验收，查「账面 done 但实现已漂移」。
- 抽样口径（可复算）：`learn/data.js` 取 `status=done`，按 `reviewEvidence` 文件 mtime 升序取前 19 条（证据落在 2026-11-03 ~ 11-09，
  距今 19–25 天），再按证据 md 的「验证」节提取其验收命令，**逐支重跑**。

## 一、抽样清单与结果

### 批 A · 证据 11-03 / 11-04（10 条片 / 11 支测试）

| # | 条目 | 证据 md | 重跑命令 | 结果 |
|---|---|---|---|---|
| 1 | `1078792665980915714` / `1042732450730913793` | campaign-graph-review.md | `tests/campaign-graph.mjs` | PASS 3s（160 种子 / 11476 节点 / 100 桥） |
| 2 | 同上 | 同上 | `tests/campaign-browser.cjs` | PASS 6s（五阶段、16 次种子） |
| 3 | `938422757288792064` / `938405900573986816` | region-groups-review.md | `tests/region-groups.mjs` | PASS 9s（128 次转移 / 4455 快照） |
| 4 | 同上 | 同上 | `tests/region-groups-browser.cjs` | PASS 4s |
| 5 | `1105131621391495176` / `1104771432440049664` | ornament-flags-review.md | `tests/ornament-browser.cjs` | PASS 5s（三档纹理、镜像 alpha） |
| 6 | `926890207298899969` / `926834721392340992` | ornament-flags-review.md | `tests/flag-pause-browser.cjs` | **FAIL 17s → 已修 → PASS** |
| 7 | `1582757294672314368` | house-point-review.md | `tests/lightvolume-point.mjs` | PASS 0s（1500 条 DDA/slab） |
| 8 | 同上 | 同上 | `tests/lightvolume-point-browser.cjs` | PASS 60s |
| 9 | 同上 | 同上 | `tests/multicell-browser.cjs` | PASS 79s（混合/四边各 6 栋全 2 格同区） |
| 10 | `1991103578011029507` | wave-crest-review.md | `tests/wave-cycle.mjs` | PASS 0s（720 反射方向 + 1000 覆盖区间） |
| 11 | 同上 | 同上 | `tests/wave-crest-browser.cjs` | PASS 67s |

### 批 B · 证据 11-06 ~ 11-09（9 条片 / 13 支测试）

| # | 条目 | 重跑命令 | 结果 |
|---|---|---|---|
| 1 | `902103473365417984` | `distance-isolines.mjs` / `-browser.cjs` | PASS 0s（43 checks）/ PASS 2s（352 段 / 9 闭环 / 岛外 0） |
| 2 | `1022573208590057472` | `melee-feel-browser.cjs` | PASS 45s（扣血+推开 100mm / 血滴 8 点 / 落地血斑 +10） |
| 3 | `1176516621223043073` | `facade-decoration-browser.cjs` | PASS 49s（painted 300） |
| 4 | `1189908238566903808` | `arch-floor-budget.mjs` / `arch-profile.mjs` / `-budget-browser` / `-profile-browser` | PASS 0s（1000 slab/headroom）/ 0s（60 椭圆弦界，最大误差 0.0238）/ 45s / 47s |
| 5 | `1237305125070426112` | `bounce-light-browser.cjs` | PASS 17s（近红 RB 0.2264 vs 对照 0.1891，近蓝 0.1286） |
| 6 | `1190191289922465793` | `voxel-shadow-browser.cjs` | PASS 18s（36555 顶点 / 100ms / 更暗 12235 / World 未变） |
| 7 | `1313841094069817344` | `render-modes-browser.cjs` | PASS 27s |
| 8 | `917405214638006273` | `nav-walk-graph.mjs` / `nav-walk-browser.cjs` | PASS 0s（6 岛全通）/ 47s（388 可走格 / 708 边，跨台阶 183） |
| 9 | `987267068495003648` | 证据 md 内无 `tests/` 引用（只有库层数学叙述） | **不可重跑** → 记入 next，下一轮按其 `where` 反查测试 |

## 二、唯一红灯：`tests/flag-pause-browser.cjs`

**症状**：`page.evaluate: Error: banner resource cleanup 21`（`tests/flag-pause-browser.cjs:24`）。

**先证后动**（不猜）：写 `probe` 在真实页面里逐对象记账 ——

- `battle.squads` **3 支**、alive 3、军旗 3 面（与证据 md「各 3 面军旗」一致，**不是**旗数变了）；
- 每面旗可释放资源 **7 个**：`CylinderGeometry`（旗杆）+ `PlaneGeometry`（旗面）+ `BufferGeometry`（布）+ 3×`MeshBasicMaterial` + 1×`Texture`；
- 释放事件 **21**，按 uuid 计数：**重复 0、漏释 0**，即 3 旗 × 7 资源**各恰好一次**；
- 因此 21 **不是泄漏**，而是旧断言里的常数 `15`（= 旧版 3 旗 × 5 资源）过期。

**判定**：测试腐化（r301 口径第 133 条那类），机制零漂移 —— 同一次运行里暂停冻结、共享风恢复、Bezier/约束四组读数**全部照旧通过**：

| 网格 | 旗数 | pauseDrift | motion | windSamples | curveError | constraintError |
|---|---|---|---|---|---|---|
| mixed | 3 | **0** | 0.0502 | 90 | 1.62e-7 | 9.7e-17 |
| quad | 3 | **0** | 0.0493 | 90 | 2.10e-7 | 9.7e-17 |

**改法**（只动测试，`src/` 零改动）：把「绝对常数」换成**结构性判据**，断言比原来更强 ——

1. 按 uuid 注册每个可释放资源，**每个恰好释放一次**（`tally` 里不存在 `n>1`，且 `tally.length === reg`）；
2. 每面旗至少 3 个可释放资源（`perFlagRes` 下限，防止「旗面丢了 map/几何」也算过）；
3. 不再出现任何魔法数字。

**复跑**：`node tests/flag-pause-browser.cjs` → **PASS**（exit 0，`artifacts/coverage/flag-pause-browser.json` 重写，`errors: []`，两网格读数同上表）。
截图 `artifacts/coverage/flag-pause-{mixed,quad}.png` 由测试自身重出。

## 三、结论

- 24 支测试 → **23 PASS + 1 红（已修，修后 PASS）**；19 条 done 条目的运行验收**仍然成立**，无一条需要降级；
- 唯一的稳定性问题在**测试侧**：浏览器档没有被全量清扫过（r301/r303 扫的是 `tests/*.mjs` 430 支），常量类断言会随实现自然演进静默失效；
- `src/` 零改动，`learn/data.js` 状态零改动（done 247 / partial 1 / ref 15 / na 22），故本轮不调用 `record-review`（无状态与证据变更）。

## 四、验证命令汇总

```
node tests/campaign-graph.mjs          PASS 3s
node tests/campaign-browser.cjs        PASS 6s
node tests/region-groups.mjs           PASS 9s
node tests/region-groups-browser.cjs   PASS 4s
node tests/ornament-browser.cjs        PASS 5s
node tests/flag-pause-browser.cjs      FAIL 17s (常量 15) → 修断言 → PASS
node tests/lightvolume-point.mjs       PASS 0s
node tests/lightvolume-point-browser.cjs PASS 60s
node tests/multicell-browser.cjs       PASS 79s
node tests/wave-cycle.mjs              PASS 0s
node tests/wave-crest-browser.cjs      PASS 67s
node tests/distance-isolines.mjs       PASS 0s      node tests/distance-isolines-browser.cjs PASS 2s
node tests/melee-feel-browser.cjs      PASS 45s
node tests/facade-decoration-browser.cjs PASS 49s
node tests/arch-floor-budget.mjs       PASS 0s      node tests/arch-profile.mjs PASS 0s
node tests/arch-budget-browser.cjs     PASS 45s     node tests/arch-profile-browser.cjs PASS 47s
node tests/bounce-light-browser.cjs    PASS 17s
node tests/voxel-shadow-browser.cjs    PASS 18s
node tests/render-modes-browser.cjs    PASS 27s
node tests/nav-walk-graph.mjs          PASS 0s      node tests/nav-walk-browser.cjs PASS 47s
```
