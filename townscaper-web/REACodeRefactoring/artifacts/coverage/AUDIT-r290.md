# 全账审计 · 第 290 轮（2026-11-28T05:25+08:00）

工具：`node tools/coverage-audit.mjs`（本轮新增，只读）
口径：runbook §0 的四条硬条件 + §3 的证据结构化要求，逐条重算，不读任何缓存、不信 note 自述。

## 一、账实核对结果

| 检查项 | 结果 |
| --- | --- |
| `learn/data.js` 条数 | 285 |
| `../../REA-agent/gifs/*.mp4` 个数 | 285 |
| mp4 未登记进 data.js（孤儿） | **0** |
| data.js 有、mp4 没有 | **0** |
| `frames.json` 缺失 / 解析失败 | **0** |
| `frames.json.decoded` 与 `decodedFrames` 不等 | **0** |
| `decoded === 0` | **0** |
| `reviewEvidence` 为空或指向不存在的文件 | **0** |
| 证据文件 < 400B（疑空壳） | **0** |
| 联系表 `sheet-*.jpg` 缺失 | **0** |
| 重复登记同一 id | **0** |
| 状态分布 | done 247 / partial 1 / ref 15 / na 22 = 285 |

四条硬条件**全部通过**：这 285 条的「帧记录 + 计数 + 证据文件 + 片源」是齐的。

## 二、本轮查出的两类形制缺口

### 1. done 但从未跑过运行时（1 组 2 条，本轮已补）

audit 规则：`status==='done' && reviewStages.runtimeAccepted!==true && topic!=='static'`。

| id | topic | 旧状 | 本轮处置 |
| --- | --- | --- | --- |
| `1189902695303458816` | build | done / impl 1 / **runtime 0**，`steel-frame-edit.js` 全仓无任何页面接线 | `build-r56.html` 补 `r56steelReveal` 两档 + `r56look`；新测 `steel-reveal-page-browser` 全 PASS → runtime 1 |
| `959530111187013632` | life | done / impl 1 / **runtime 0**，只跑过 Node | 复用既有 `level-flora-browser`（quad 3712 丛 / changedPixels 26627）+ 三条 Node 测 → runtime 1 |

补完后 `doneWithoutRuntime` 降为 **0**。

### 2. 证据文件缺「逐帧叙述」（10 条，本轮不动，列下一轮 backlog）

判据：证据 md 里**完全没有**帧级叙述（正则 `逐帧|帧序|全帧|帧号|frame-\d{3}` 全不命中）。这些文件写的是代码落点与测试，不是画面：

- `1751932427272909032` → `module-patch-commit-review.md`
- `1707490274425884929` → `shrub-edge-review.md`
- `1579483114178768898` → `house-project-review.md`
- `1430224300003545091` → `…-review-r223.md`
- `1241046107125399552` → `…-review-shared-atlas.md`
- `1151770831619534848` → `infinite-verify-review.md`
- `1061221291137605633` → `mirror-overhang-review.md`
- `880853661936734211` → `body-separation-review.md`
- `798580832906739712` → `space-visibility-review.md`
- `787319655648100352` → `787319655648100352-review.md`

这 10 条**不是**说账是假的（frames.json 与联系表都在，计数也对），而是说**证据文件本身**证不了「看过画面」。要坐实只能按 B 类重做：抽帧 → ViewImage 看联系表 → 在证据里补 `## 逐帧观察` 段 → 重新记账（status 维持 done 或按实际降 partial）。

### 3. 证据缺判定词（5 条，口径类）

`1241046107125399552` / `1212732478458343424` / `978211952504852480` / `958410200146497537` / `911913981731885056`：连「判定 / 结论 / 边界 / 差距 / 剩余 / 限制」任一都不出现。抽查两条是**散文式收尾**（结论写在正文里），不是缺结论，属形制不统一，不需要改账。

## 三、工具口径的两条教训

1. **证据标题不能逐字比。** 全仓 285 份证据共 **192 种** `##` 标题：`验证` 247、`判定` 244、`代码落点与差距` 241、`逐帧观察` 214，其余是老格式的同义标题（`先读原文与全帧`、`文字理解及全帧复核`、`判定结论`、`验收与边界` …）。第一版按字面比 `## 逐帧观察` 直接误报 43 条 —— 判据要按「有没有讲到这件事」定，不按标题字面。
2. **`## 判定` 缺失 ≠ 没判定。** 老证据把结论写在 `## 未完成` / `## 边界` 里；判定词集合必须包含这些。

## 四、复跑

```bash
node tools/coverage-audit.mjs             # 文本摘要，有违规退出码 1（可当收尾门禁）
node tools/coverage-audit.mjs --json      # 机器可读（含全部违规明细）
node tools/coverage-audit.mjs --limit 50  # 每类多列几条
```

**这个工具证不了的事**：它只查「账的结构」，不查画面。联系表有没有真的被 ViewImage 看过、note 里的判定对不对，仍然只能靠每轮抽帧实看 —— 本轮 10 条形制缺口的教训就在这里。
