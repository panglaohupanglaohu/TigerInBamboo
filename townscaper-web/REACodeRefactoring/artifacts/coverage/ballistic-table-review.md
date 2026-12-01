# 实际弹道查表与精确目标修复

987267068495003648（2018-04-20），先读README“Using inspector expressions, I can live tweak the cost function of my projectile trajectory lookup tables. Very handy.”。全678帧0–677、sheet00–06逐格看；原尺寸0/126/230/450/550/677回看。Inspector与扇形候选轨迹、Validity编辑、目标黄圈和黄色选中弧均可见。原版ballistic注释24帧/参数稳定不准确：最初Cost=1、Validity=true、MaxValidRadius6.5，后改minDist<0.2与5.5；末段代价可读为minDist+time+impactY，不是始终time*impactSpeed。保留原文件只读，不照抄这些误归因。

969860566322958336在旧sprites-review.md已全308帧学习/验收，本批误以缺逐帧JSON为未学习，再检查后识别旧记录，补索引不计新片。保留原有锚点/alpha/受击血斑成果，不重构第二套精灵。本批新增视频只有678帧；308为旧片复核。

现有Battle无阻力解析查表仍保留g=6、速度≤9、角10–80每2度、原代价时间+0.6落角偏差；原版drag2、g9.8、表达式和独立Validity未直接迁入游戏。抽共享core/ballistic-table.js，预表选角，提供数值落角权重0..4与实际Battle setter，ballistics.html可切换实际权重并绘制同接口结果；同权重复用，坏参数不替换旧表。

修复查表量化高度的实际错误：旧表按0.1高差返回速度/时间，但水平端点插到真实目标，垂直仍飞到量化高度。比如真实dy=.33、旧bin=.3，终点误差.03。现在只用bin选角，按真实dx/dy解速度/时间；选角不可行时精确扫描角集，拒绝越界目标而不夹到伪目标。返回解冻结。原箭碰撞/目标散布与物理重力保留。

1717个非格点目标端点测试最大误差3.11e-15；不可达/非有限/参数边界通过。真实Battle四边/混合网格实际弓手发射，0/.6/4三权重端点误差<1e-14，0到4出射角14→50度；非法权重原子保留。截图仅校准平场和同接口曲线，不以截图宣称原Inspector或原阻力轨迹恢复。穿洞/封洞、跨层近战与箭被楼板挡住、三主场景回归通过并查看截图。

原表达式语言、拖曳阻力、完整有效性函数、候选射线UI/性能仍缺；模块仅部分覆盖。原版/.workbuddy与游戏副本未写入。

---

## 逐帧观察（r305 逐帧复核 · 678 帧 / sheet-00…06 全看）

机位与内容：Unity 编辑器，全片不切场景：左侧 Scene 视图是**同一发射点的候选轨迹扇形**，右侧 `Trajectory Utility (Script)` Inspector 的字段现场改。没有 3D 地形/战斗画面——片子在讲「改代价函数 → 扇形里挑哪条弧」。

| 帧 | 读数（原尺寸/4× 裁切直接读） | 说明 |
|---|---------------------------|------|
| f0000 | Cost `1`、Valid `true`、MinSpeed 2 / MaxSpeed 12 / Drag 2 / Start Offset 0.1 / Gravity 9.8 / MaxValidRadius 6.5 | 初始态：代价恒 1 → 扇形里没有明确最优 |
| f0126 | Cost 已改为 `minDist`、Valid 正在输入 `minDi…` | 逐字敲表达式，验证白名单 |
| f0230 | Cost `minDist + time + impac\|`（自动补全弹 `impactSpeed / impactY`）、Valid `minDist < 0.2`、MaxValidRadius 6.5→**5.5** | 参数表里**确实有 impactY**，这是片内原式的关键标识符 |
| f0450 | Cost `minDist + time - impactY`、Valid `minDist < 0.2` | 加号弧被压暗，**一条黄色弧 + 黄色十字圈**被选中（最优） |
| f0500 | 同上，代价仍是 `- impactY` | 翻号前最后一档 |
| f0550 | Cost `minDist + time + impactY`（光标在 `impactY` 前） | **符号就在 f0500–f0550 之间翻成加号** |
| f0600 / f0650 / f0677 | 恒为 `+ impactY`，Valid `minDist < 0.2`，radius 5.5 | 末段稳定；黄色弧换成另一条（低平弧） |

关键纠正：旧证据只写「末段代价 = minDist+time+impactY」，漏了 **f0000–f0500 是 `- impactY`**、翻号点在 f0500–f0550 之间。片内同一个目标点用正负号各跑一次，正是「live tweak 代价函数」的演示本身。

## 判定

有机制，而且机制是**两段式**：① Cost / Valid 是两条可现场编辑的表达式字符串；② 改字符串立刻重排候选扇（黄色=最优）。不是「加权常数」那种简化。

## 代码落点与差距

- `src/core/ballistic-table.js`：`compileBallisticExpr`（白名单 → `new Function`）、`createExpressionBallisticTable`（预烘 323 弧、`closestOnBakedArc` 取最近点、`rank` 用 cost/valid 排序）、`candidates()` 给页面画扇子。
- **本轮补的真缺口**：`BALLISTIC_EXPR_PARAMS` 里没有 `impactY` → 片内原式 `minDist + time + impactY` 会被白名单拒成「不认识的标识符」，等于片内那条式子在本仓**根本无法复现**（r304 抽样复核只查了「有没有 tests/ 引用」，没查参数集，是这一轮抓出来的）。已加 `impactY`（= 最近点在弧上的高度，`closestOnBakedArc` 返回 `y`），`rank`/`lookup`/`candidates` 三处一致透传。
- `ballistics.html`：可用变量提示补 `impactY`；新增「片内式 +impactY / 片内式 -impactY」两个预设按钮（复刻片内两段）。
- 仍缺：原版 Inspector 的**拖拽 gizmo 与场景内实时反馈**（片子里黄圈是场景内 gizmo，本仓是 2D 扇子）；原 drag/g 组合是片内值（drag 2 / g 9.8 / speed 2–12），本仓默认仍是游戏口径（drag 0 / g 6 / 1–9）。

## 验证（可重跑）

```bash
node tests/ballistic-table.mjs          # 无阻力解析表 / 量化选角 + 精确解
node tests/ballistic-expression.mjs     # PASS（含本轮新增 impactY 断言：白名单放行、构造期不抛、cost(+)-cost(-)==2*impactY 逐弧对齐、共享候选 >=10）
node tests/ballistic-validity.mjs       # 7/7 pass
NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
  node tests/ballistic-table-browser.cjs            # 实际 Battle 双网格发射（quad/mixed，invalidAtomic true）
NODE_PATH=/tmp/pw-shim:/Users/panglaohu/Downloads/TigerInBamboo/REA-agent/node_modules \
  node tests/ballistic-impacty-page-browser.cjs     # PASS：两预设填入原式、扇子非空、目标网格 82/91、bestArcAt11 = 295 vs 314（符号真进排名）、errors 0
```

截图 `artifacts/coverage/ballistic-impacty-plus-r305.png` / `-minus-r305.png` 已用 ViewImage 看过：白色最优弧沿底部低平走，两版暗弧分布不同。

读数漂移备忘：同一支测试在本轮 13:10 与 13:20 两次分别读出 firstStep 0.1455 / 0.1391；用 `git show HEAD:` 的旧版 `ballistic-table.js` 与旧版测试各跑一遍，`lookup()` 逐字段相同（th/v/time/cost/arcId 全等）→ 该漂移**不是本轮改动引起**，不记为回归；但也说明 `firstStep` 这类一阶量不适合当判据（已并入口径「像素/一阶量只作量级」）。
