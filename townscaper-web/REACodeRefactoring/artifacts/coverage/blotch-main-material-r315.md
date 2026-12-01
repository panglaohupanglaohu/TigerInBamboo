# blotch 主材质「coverage 从有跳零」根因定案（第 315 轮）

对应 `learn/coverage-progress.json` 的 `next[0]`（r314 自标最高优先），关联片 `1480635131614355459`（428 帧，status 仍 done，不涉及改账）。

## 一、r314 留下的问题

`tests/blotch-browser.cjs` 报 `surface isolation failed 0,0,0`。r314 的描述是「主材质这一路 blotch 同一段代码、相邻加载 coverage 从『有』跳到『零』（4 次加载 1 有 3 无）」，判为**产品侧**不确定性问题，建议查 `onBeforeCompile` / `defines` / `uniform` 是否被有条件跳过。

## 二、先证伪「产品侧」

1. **程序确实带补丁**：页内把 `view.material.customProgramCacheKey` 换成随机键 + `needsUpdate=true` 强制重建，在 `onBeforeCompile` 里捕获 —— `hasBlotch=true`、`hasColorFrag=true`、`uBlotch=true`、`fragLen=41143`。注入链（`view.js:228` 的 onBeforeCompile → `view-shading.js:234` 的链式追加）没有被跳过。
2. **真实世界网格有覆盖**：`index.html?scene=terrain&on=blotch&grid=mixed`，`view.render=()=>orig(0)` 冻时间轴，480×320 读回，开/关 `blotchOn` 差分 **8681 px**（max 99）。同一会话里连测两次读数一致。
3. 因此不是 program 复用、不是 defines、不是 uniform 条件跳过。

## 三、真因：夹具缺顶点属性 → 三块平面只进帧一块

用与夹具完全相同的构图做分区计量（384×128，按 x 分三区，`area` = 该区非黑像素数）：

| 夹具给的属性 | area（左/中/右） | 中部像素 | 结论 |
|---|---|---|---|
| 只给 `color/aField/aGI/aGlow/aVox/aBorn`（旧夹具） | **16384 / 0 / 0** | (0,0,0) | 只有第一块进帧 |
| 补齐 `aEdge/aBand/aMountainTone` | **16384 / 16384 / 16384** | (65,111,46) | 三块全进帧 |

主材质读 `aEdge`（`vEdge` → 灌木/等墨量）、`aBand`（`vBand`）、`aMountainTone`（`vMountainTone`）三个 `attribute`，缺省值 0 → 后两块平面的片元被裁掉/落成黑，而 `changes` 只在**中部（tag=1 地面）**上要求 ≥100：

- 旧夹具下 `changes` 恒为 `[0,0,0]` → 任何实现都过不了（r314 记的「1 有 3 无」是这块平面在不在帧里的运气，不是着色器行为）；
- 历史读数 `0/11727/35181` 也由此而来：`11727`（quad）/`35181`（mixed）是正常覆盖，`0` 是夹具坏掉的那一次。

## 四、改法（只动测试，`src/` 零改动）

`tests/blotch-browser.cjs` 的平面属性表补三项：`['aEdge',1,[1]],['aBand',1,[1]],['aMountainTone',1,[1]]`，并在原位写清为什么必须补。

## 五、验证

```bash
NODE_PATH=/tmp/pw-shim:…/node_modules node tests/blotch-browser.cjs   # EXIT=0
```

- 第一次：mixed `changes [0,11727,0]`（cap 5619 / other 32943）、quad `changes [0,11727,0]`（cap 8628 / other 41220），`errors []`；
- 复跑一次：两种格型同样 `[0,11727,0]` —— **可重复，不再三态**；
- 判据含义：地面（tag=1）11727 px 随 blotch 开合变化，顶面（tag=0）与崖面（tag=-1）各 0 px 不变，`World drift` 0；
- 回归：`node tests/blotch-tone.mjs` 20/20 PASS、`node tests/blotch-atlas.mjs` PASS、`tests/blotch-tone-gpu-browser.cjs` 10/10（r314 建，本轮未改）。

## 六、口径（写进下一轮）

**「同一段代码时好时坏」先分「实现不稳」与「夹具不稳」**：本轮的抖动全部来自夹具少给顶点属性导致平面间歇性不进帧，而不是着色器路径。判据应写成「补齐 `src/` 实际读到的全部 attribute」，而不是反复换 cacheKey/defines 去猜。
