# 1751932427272909032 · I can now force specific modules to appear.

- 帧数 / fps / 时长：552 帧 / 29.35 / 18.81s
- 联系表：sheet-00 … sheet-05（6 张全看）；另回看原尺寸 frame-0000 / 0135 / 0140 / 0144
- 原文：I can now force specific modules to appear. To do this I first generate the specific bit of grid they need. A large module like this would be highly unlikely to appear by chance on a random grid.

> 本文原为「指定模块 patch 事务层」的代码说明，缺帧级叙述。r292 补 `## 逐帧观察`（逐帧可复算的像素判据曲线）+ `## 判定`，并重跑验收；代码章节原样保留。

## 逐帧观察

判据（对 552 张 `frame-*.jpg` 逐帧算，640×640）：`cov` = 与左上角背景色差 >40 的像素占比（前景覆盖率）、`luma` = 前景平均亮度、`dark` = 前景中 luma<30 占比（纯黑剪影模式）、`clay` = 前景中去饱和偏蓝灰占比（灰泥模式）、`cyan` = 青蓝线像素数（patch 高亮）。

| 帧区间 | 秒 | cov | luma | 其它读数 | 画面 |
|---|---|---|---|---|---|
| 0000–0035 | 0.00–1.19 | 44.0→44.4 | 168.0→168.7 | clay 2.3% | 彩色，全岛 3/4 俯视，镜头极缓推 |
| 0036–0123 | 1.23–4.19 | 47.3→49.3 | 174.7→177.6 | clay 8.2→0.6 | 推近到岛占画面下 2/3；红瓦/黄锥顶白房 + 中央细高塔尖 |
| 0124–0147 | 4.22–5.01 | 0.6→11.6 | 170.4→155.0 | cyan 0→646 | **线框模式**：只剩黄绿线，线从「1 条」长到整岛；f0138 起青色高亮出现（147px→646px） |
| 0148–0150 | 5.04–5.11 | 0.0 | — | — | 全空，只剩背景色（切镜/淡出） |
| 0151 | 5.14 | 37.4 | 133.9 | dark 11.4% | 过渡帧（模式半切换） |
| 0152–0156 | 5.18–5.32 | 39.9 | 16.0 | dark 82.3% | **纯黑剪影** |
| 0157–0174 | 5.35–5.93 | 28.2→36.5 | 109.2→129.4 | clay 69.8→77.7% | **灰泥**（无贴图）；f0161 起拉近一档（cov 28.2→34.6） |
| 0175–0224 | 5.96–7.63 | 39.5→39.6 | 174.6→181.3 | clay 8.0→0.4 | 彩色；f0178–0224 三项读数逐帧相同 = 机位静止约 1.6s |
| 0225–0270 | 7.67–9.20 | 39.2→41.1 | 180.2→162.2 | clay 0.5→3.6 | 彩色，绕到背光面，亮度单调下降 |
| 0271–0357 | 9.23–12.16 | 41.0–41.1 | 162.2 | clay 3.5% | 完全静止 ≈2.9s（读数逐帧一致） |
| 0358–0380 | 12.20–12.95 | 0.6→10.3 | 170.8→154.6 | cyan 331→776 | **第二次线框**，青色高亮 f0372 起 |
| 0381–0383 | 12.98–13.05 | 0.0 | — | — | 空 |
| 0384–0388 | 13.08–13.22 | 46.2 | 16.5 | dark 81.7% | 纯黑剪影 |
| 0389–0406 | 13.25–13.83 | 43.6→40.2 | 119.6→122.4 | clay 70.0→75.7% | 灰泥 |
| 0407–0449 | 13.86–15.30 | 44.4→45.5 | 145.3→152.1 | clay 42.8→34.7 | 彩色，逆光低照；f0420–0449 几乎静止 |
| 0450–0471 | 15.33–16.05 | 45.5→41.7 | 153.4→171.0 | clay 33.9→11.2 | 转向亮面，亮度回升 |
| 0472–0551 | 16.09–18.78 | 42.4–43.7 | 170.5–171.2 | — | 收尾静止彩色，末帧 f0551 仍是同一机位 |

关键帧原尺寸（已看，不是只看联系表）：

- **frame-0000**：一座台地岛，左侧两层崖台（顶面近白绿），右侧一处小屋群（白墙 + 红瓦/黄锥顶），中央一根**细高塔尖**，比周围屋顶高约 2.5 倍；岛下方另有一座小塔单独建在崖柱上。
- **frame-0135**：线框刚长到岛的下半部；能看出「**中间一片规则小格、往外放射细长三角**」的结构，中央横约 5 列、纵 3 行，每格两个三角。
- **frame-0144**：青色高亮围出一块**不规则 5–6 格**（不是矩形）；边界完全走既有格边，没有切断任何三角；青色线里可见格对角线。

## 判定

**有机制，且与原文对得上**：先在既有不规则三角网格里生成/切出一小块规则格（patch），再把需要的大模块放进这块格 —— 片内可证的是「patch 足迹 = 5–6 格的不规则格集合、边界对齐既有格边、外围是放射过渡三角」。

片内**不能**证的是插入时序：塔从 f0000 就在，全片没有「先空后出现」的插入镜头；三段渲染模式（线框 / 纯黑剪影 / 灰泥，各出现两次）是作者给人看拓扑与体块用的展示手段，不是功能步骤。旧 note 里「复用 552 帧」成立，但「片内演示了强制出现的过程」不成立。

## 代码落点与差距

现有 `patch.html` 实测（截图见下）：「先生成模块需要的局部网格」→ 5 格局部网格 + 房屋模块，与原文这句对页。

- **差距 1（展示缺口，非算法缺口）**：片内那种「整岛线框拓扑 + 青色 patch 高亮」视图，重构版没有对页 —— `patch.html` 只有实体渲染，没有 wireframe / highlight 档。`spliceModulePatch` 已经能给出 patch 足迹，缺的是把它画出来。
- **差距 2**：整岛尺度的 patch 插入（拼进一个 100+ 格的已有岛）无页面；现有 `patch.html` 只从空种子起。

## 前几批已有落点（本文件不重复认领）

前几批已各有落点：几何接缝 spliceModulePatch、World 迁移 migrateWorldToPatch、
原子体量 placeModuleVolume/undoModuleVolume、3D prefab/socket 强制出现 solveWithPrefab（prefab-splice.mjs 验收过）、
工坊侧 prefab 库 + 联合 WFC（prefab-socket.js）。本批补的是把它们合成**一次事务**的那一层，及「形变碰撞」读数。

## src/build/module-patch-commit.js

`commitModulePatch(world, spec)` 六步，任一步失败 `{ok:false, reason, world}` 且原 World 原样：

1. 几何：splice 模式 pattern/patch → spliceModulePatch 缝进网格 → migrateWorldToPatch 出新 World（原对象不动）；
   fit 模式复用调用方给的现有足迹 mapping（同网格，写入先暂存列验完才落盘）。
2. 边缘 socket 约束收集：模块部件每条朝外边逐条登记 {part, cell, edge, neighbor, socket}。
3. 周围补网：solveWithPrefab 把周围格按 socket 解到一致，再独立 findWFCConflicts 复核，不一致判失败。
4. 体量：可选 placeModuleVolume（splice 用原 patch 网格做几何复核；fit 用足迹格本身恒等拟合）。
5. 形变碰撞：新旧列按 cell 对应（sourceCellOf，新格取最近被切格）逐格对比，输出
   gainedWalkable/lostWalkable/gainedBlocker/lostBlocker + resampled/topChanged/riverChanged 计数。
   可走面 = 顶面岩石的陆地格（无建筑压顶、非河道）；阻挡 = 顶面是建筑。
6. 回滚：splice 天然丢弃新网格/新 World；fit 只在全部校验后 copy 回。
   `withdrawModulePatch`：fit 就地 restore 快照；splice 返回补丁前 World 对象（priorVersion 核验，改过即 stale-prior）。

可选 `tileColumn(tileId, cell)` 钩子把 WFC 指派落成体素列（只作用非模块格，整数列先验后写）。

## 验收（tests/module-patch-commit.mjs，Node 单测，本轮红线未跑浏览器）

- splice 模式 × 两种网格（buildMixedGrid / buildQuadGrid）：补丁打入、半边闭合、模块诱导邻接 = 模式、
  边界清单 socket 正确（部件 0 = 门 2，其余 = 墙 0）、门对面那格孪生边真是 2、findWFCConflicts 为空、
  7 个模块格 gainedBlocker=7 / lostWalkable=7、撤回返回同一个原 World 对象。
- fit 模式（2×2 quad 足迹）：同 World 写入、撤回 restore 后快照逐字节复原；他 World 持回执拒用。
- 失败全保留原 World：stale-version / wfc-contradiction（socket 不在目录）/ support（掀地表）/
  occupied（上层占用）/ adjacency（足迹冒充模式）/ splice（洞够到边界）；快照逐字节相等、version 只增自测试自身写入。
- 确定性：同种子两次提交，补网指派 / 边界清单 / 碰撞清单完全一致。
- 回归：module-patch、module-volume、prefab-splice、module-fit、module-search、module-audit、multicell、
  multicell-edit、multicell-identity、wfc、wfc-bitset、wfc-repair、wfc-diagnose、wfc-weighted-3d、
  gridpatch-multi、gridpatch-templates、multitile-wfc、joint-subtiles、splice-save-undo 全 PASS。

## 消费者核对（如实）

TigerMessenger building 层（src/system-workshop/building/capabilities.js）消费的是 prefab-socket.js 的
高度场联合 WFC（building.joint-wfc），不是共享网格的模块 patch；meta.ideas 里只有 multicell/module-fit
的线索链接。共享 World 上这条 patch 事务链目前只被 REACodeRefactoring 自身演示页可接
（patch.html / prefab.html 尚未改），TigerMessenger 游戏运行时与 vendor 副本都没有调用方。
未声称游戏接入；浏览器验收本轮红线未跑。

## 边界

socket 语义由调用方目录决定；本层不做原版 prefab 美术/房型、不做竖向多层堆叠（stories 只是体量高度）、
WFC 指派不写体素（除显式 tileColumn 钩子）；形变碰撞是列级语义清单，不是逐面片 navmesh。

## 验证（r292 重跑）

- `node tests/module-patch-commit.mjs` → **PASS**（splice/fit 两种网格、边界 socket 收集、周围 WFC 补网一致、体量原子写入、形变碰撞清单、失败全回滚、撤回复原）。
- `NODE_PATH=/tmp/pw-shim:… node tests/module-patch-browser.cjs` → **PASS**：mixed 5 格 / 699 顶点、quad 4 格 / 612 顶点，`finite:true`、`sameWorld:true`，pageerror 0；同时写出 `patch-mixed.png` / `patch-quad.png`（已 ViewImage 看过：局部 5 格地形 + 房屋模块落在共享 World 上，页面明写「模板不是视频精确复刻」）。回归 town/terrain/fusion 三场景加载无异常。
- 逐帧判据：`python3`+PIL 对 552 张 `frame-*.jpg` 逐帧算 cov/luma/dark/clay/cyan（本轮内联脚本，未落盘），上表数字即其读数；模式切换边界（f0123/0124、f0147/0148、f0151、f0156/0157、f0357/0358、f0380/0381、f0383/0384）逐帧核实过。
