# 门禁漂移清扫 · r310（按证据时间抽 done，串行重跑其引用的浏览器档）

- 背景：`coverage-queue --take 4` 返回 **0 条**（285/285）、`data.js` = {done 247, ref 15, na 22, partial 1}、TOP 18 路径列 `grep -c '| **A** |'` = **0 行**、附录 108 组表交叉核对后**无一条组的片还停在 partial**（唯一 partial `1459` 挂「等人拍板」，见 `learn/coverage-progress.json` next[4]）。
- 故本轮**不收口任何组**（A/B 均已吃干净，硬凑等于造假），按 r309 留在 `next` 的第 18 条做**对 247 条 done 的漂移门禁**：把浏览器档基线从 0 建起来。
- 问题背景：r301/r303 的「430/430 .mjs 全绿」只覆盖逻辑档，388 支 `-browser.cjs` 长期无人重跑（口径 139）；r309 试过一次 4 并发全量，80 分钟只推进约 20 支。

## 一、抽样口径

1. 从 `learn/data.js` 取 `status=done` 且有 `reviewEvidence` 的 246 条，按证据 md **mtime 升序**排（证据最老的 done = 最可能被后续重构悄悄打穿的那批）；
2. 跳过前 19 条（r304 已覆），取 **第 20–45 条共 26 片**（证据时间 2026-11-08 ~ 11-09）；
3. 从这 26 份证据里正则抽 `tests/*-browser.cjs` 引用 → 去重 **30 支**，占用本轮时间窗的 28 支（`ao-modes` / `ao-stages` 单支 139–236s，留给专门窗口）；
4. 串行（并发 1）+ 单支超时 240s，分两批跑完 28 支；合并结果归档 `artifacts/coverage/_sweep-browsercjs-r310.json`（`total 28 / bad 3`）。

**为什么必须串行（本轮实测）**：并发 2 时 `ao-modes-browser.cjs` 与 `adjacency-browser.cjs` **双双 300s 超时**；改为串行后 `adjacency` 单独跑 **66.4s PASS**。即并发 >1 时 swiftshader 的两个 WebGL 上下文互相饿死 → 红是**假红**。r309 记的「4 支 300s 超时属并发假红」由此得到定量确认。

## 二、结果（28 支全部跑完：25 PASS / 3 FAIL）

| 结果 | 支 |
|---|---|
| PASS 18 | adjacency 66 / arch-budget 28 / arch-profile 45 / backlit-rim 47 / blotch-style 48 / bounce-light 15 / building-components 46 / butterfly-orbit 16 / canopy 63 / facade-decoration 45 / gore-toggle 18 / head-blood 15 / infinite-grid-view 3 / lighthouse 10 / module-audit 2 / nav-walk 19 / normals-blend 46 / opening-punch 2（秒） |
| FAIL 3 | birds-better / blotch / blotch-soft |
| PASS 补跑 7 | palette-slots 19 / render-modes 26 / snapshot 31 / squad-hud 5 / visibility 54 / voxel-shadow 16 / wfc-repair（秒） |

## 三、三条红逐条归因

### ① `birds-better-browser.cjs` —— **负载下的假红，单跑即过**

- 清扫中（有另一支 WebGL 在跑）报 assert `operator: '==' / diff: 'simple'`；
- 单独复跑（空载）：`PASS better birdies {"count":86,"perches":104,states{fly 18,sit 62,land 5,takeoff 1},"maxHop":0.051,"maxStep":0.028,"maxTurnDeg":0.3,"jumps":0}`。
- 结论：**不是漂移**。鸟群的 count/states 是按时钟推进的随机种群，负载下采样点漂移 → 计数断言假红。
- 口径（本轮新增，第 148 条）：**判浏览器档红之前必须空载单跑一次**；清扫器并发 >1 时，含随机种群/时序采样的档一律不可信。

### ② `blotch-browser.cjs` —— `levelHeight phase drift 9`（稳定复现，**疑真漂移**）

- 断言：把 `view.blotchLevel` 从 0 抬到 1 再渲同一块「朝上绿地面」，两帧逐像素最大差必须 ≤1（即斑块图案与层高**相位锁定**）。
- 实测：**9**（0–255 通道差）。清扫 + 单跑两次一致 → 稳定红。
- 涉及机制：`src/terrain/blotch-pattern.js:18` `float level = floor(w.y / max(uBlotchLevel, 1e-5) + 0.01);` —— 层高参与 `floor()` 分档，`blotchLevel` 一变，档边界整体平移，图案必然换相位。测试写的是「相位锁定」，实现写的是「按层高分档」，两者对同一 uniform 的语义理解不同。

### ③ `blotch-soft-browser.cjs` —— `legacy three-band drift: 18 levels`（稳定复现，**疑真漂移**）

- 断言：地面色斑应是**宽带柔和连续色阶**；反向对照（强制 legacy 三档量化）必须只出 **3 档**。
- 实测：legacy 档出现 **18 个亮度级** → 三档量化路径已不生效（或已被统一成连续色阶），A/B 对照失去区分力。
- 该测试是 `1480635131614355459`（地面软色阶）证据链上的唯一像素判据，`artifacts/coverage/1480635131614355459-review.md` 引用它。

> ②③ 同属 blotch 着色一处，指向同一段代码（`blotch-pattern.js` / `view-shading.js` 的 `uShBR` 分支）。本轮时间窗不够做「改码 + 全帧复核 + 重建基线」，按红线**不擅自改判**：既不降级（降级要帧级证据 + `record-review`），也不改测试（改测试等于替漂移背书），原样进 `next` 作下一轮第一优先。

## 四、本轮实测读数（供下一轮直接续跑）

- 串行单支耗时分布：2s（module-audit / opening-punch / infinite-grid-view）… 66s（adjacency），中位 ≈ 18s；
- 26 支窗口 × 串行，21 支约 **11 分钟**；28 支全跑约 15 分钟 → **收尾前预留 15 分钟可整窗跑完**；
- 复跑入口：`node /tmp/run-browser-list-r310.mjs <list> <out> 240000`（清单 `/tmp/list-r310-a.txt`；串行是硬要求）。

## 五、验证

| 命令 | 结果 |
|---|---|
| `node tools/coverage-lock.mjs status` | IDLE |
| `curl :8769/index.html` | 200（serve.py 4h12m，未满 6h） |
| `node tools/coverage-queue.mjs --take 4` | 0 条 |
| `node -e` 交叉核对附录 108 组 | 未收口行 10 条，其中 8 条 B 行的片已全 done/ref、0 partial（账面标签过期，见下） |
| 串行清扫 28 支（全部完成） | **25 PASS / 3 FAIL**（其中 1 支空载复跑转 PASS） |
| `node tests/blotch-browser.cjs`（空载复跑） | ✗ `levelHeight phase drift 9` |
| `node tests/blotch-soft-browser.cjs`（空载复跑） | ✗ `legacy three-band drift: 18 levels` |
| `node tests/birds-better-browser.cjs`（空载复跑） | ✓ PASS（86 鸟 / 104 栖枝 / 0 跳变） |

## 六、顺带查出的账面问题（未改，留给下一轮拍板）

附录 108 组表里仍有 **8 行**路径列写 `B`/`缺口`，但组内片已全部 done 或 ref、`partial` 计数为 0：
`[012]` `[018]` `[020]` `[028]` `[032]` `[034]` `[036]` `[037]`（`[004]`/`[009]` 是 C 定案，不动）。
这些行的「缺口」描述是 r102 之前的口径，现在要么已随片转 done、要么退化成美术标定/本地扩展。
**没有本轮证据支撑之前不翻 `✔`**（r295 翻的三行是 TOP 表早已标 ✔ 的纯同步，性质不同）。

## 七、blotch 两条红的定性（本轮已勘到「语义分歧」这一层，改判留给下一轮）

- **实现侧**（`src/terrain/blotch-pattern.js:18` 起）：
  `level = floor(w.y / uBlotchLevel + 0.01)`，随后 `level` **直接进噪声域**
  （`q = vec2(bfbm(p*0.7 + level*1.7), bfbm(p*0.7 + 5.2 - level))`、`b = bfbm(p*1.1 + q*2.5 + level*3.1)`）。
  即**每档换一个噪声相位**，是刻意去相关（避免多层之间出现同相位色带）。
- **判据侧**（`tests/blotch-browser.cjs`）：把三块绿地面整体上移 1 单位、同时把 `blotchLevel` 0→1，
  然后要求两帧**逐像素差 ≤1**（"相位锁定"）。按上面的实现，这个补偿式**不成立**：
  几何平移后 `w.y` 变，`floor()` 的档确实对齐了，但 `level*1.7 / level*3.1` 的噪声偏移没有任何补偿项 → 图案必然换相位（实测最大差 **9/255**）。
- **由此定性**：这是**判据与实现语义分歧**，不是片 `1480635131614355459` 的视觉缺口 ——
  片内诉求是「地面色斑是 20–30px 宽带渐变、看不出硬台阶」，实现侧 `smoothstep(.34,.66)` 仍在、连续色阶仍在；
  测试自己额外发明了「换档不改图案」这条不变量，实现后来（`1fb22d2ca`/`a5a038045` 两次同步里就有 `level*1.7`）改成了「换档换相位」。
- **`blotch-soft` 的 `legacy three-band drift: 18 levels`** 同一性质但结论相反方向：反向对照要求 legacy 档只出 3 档，
  实测 18 级 → **对照已失去区分力**（legacy 路径大概也被统一成连续色阶），这条判据现在守不住任何东西。
- **为什么本轮不直接改**：改断言 = 替未定性的行为背书；改实现 = 动 blotch 视觉语言（要重跑 `blotch`/`blotch-style`/`blotch-soft` 三支 + 全帧复核）。
  两者都超出「先定性」的范围，按红线留给下一轮（`next` 已写明两条处置路）。
