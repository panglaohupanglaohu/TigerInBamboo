# r312 · 漂移门禁：spear 三支红 & fire maxDelta 的定性（判据错，不是实现坏）

- 轮次：第 312 轮（2026-11-28T17:31–…+08:00）
- 来源：r311 `next[2]`（漂移门禁第 2 批逮到的 3 支稳定红：`fire-browser` / `spear-browser` / `spear-sweep-browser`）
- 本轮性质：**A 型收口**（只动测试与判据，`src/` 零改动；账不动 done 247 / partial 1）
- 片子：`1047620091128938496`（矛）、`1290110258425745408`（火）—— 两条早已 done、285/285 已核，本轮只修「证据引用的测试重跑不过」

## 一、spear：`wrong spear targets 4,4,5,4`（期望 `[4,4,5,5]`）

### 复现
```
NODE_PATH=/tmp/pw-shim:...REA-agent/node_modules node tests/spear-browser.cjs
→ page.evaluate: Error: wrong spear targets 4,4,5,4   （quad 即红）
```

### 根因（探针逐帧读数，`/tmp/probe-spear.cjs`）
夹具里上层敌人是 `{...u, y:u.y+L*2}`，**`navFloor` 仍是本层**。而 `battle.js:1003` 每帧对每个接地单位做
`u.y = easeUnitToHeight(u.y, navigation.footHeight(u), dt)`，`footHeight` 读的是 `navFloor` →
这颗「上层敌人」被逐帧拉回本层：

| 帧 | u.y | above.y | Δy | 0.6L 判据 | above.hp |
|---|---|---|---|---|---|
| init | 3.000 | 4.000 | 1.000 | 0.300 | 5 |
| +0.05s | 3.000 | 3.430 | 0.430 | 0.300 | 5 |
| pause | 3.000 | 3.430 | 0.430 | 0.300 | 5 |
| f0–f2 | 3.000 | 3.174→3.082 | 0.174→0.082 | 0.300 | 5→**4** |

`canMelee(a,b) = |a.y−b.y| < L*0.6`（`battle-navigation.js:300`）→ Δy 掉到 0.082 后**本就该命中**。
所以红在**夹具**（「同层悬浮人」被地面缓动拉平），不在矛的楼层判据。

### 口径结论（本轮拍定）
`above` 是「上层敌人」就必须 **y 与 navFloor 一起抬**（`df=2`）。只抬 y 的写法不含信息量：
地面缓动每帧都把 y 重写成 `navFloor*L`，任何 y 偏移都会在 3 帧内消失。

### 第二处红（第一处修好后暴露）：`next attack failed {"hp":4,...}`
逐帧探针（`/tmp/probe-spear5.cjs`）读数：第二次攻击前
`foe = above, fd = 0.260, canMelee(u,above) = false`。
`battle.js:1028` 选「最近敌人」**只按 xz 距离**，把打不到的楼上单位选中 → `fd < reach` 成立但
`canMelee` 为假 → 矛兵原地不动、继续走位，最后转身去打侧翼（thrust 方向 `(0.55,0.83)` = 侧翼方向），
前排 `a` 因此没掉血。

### 真缺陷（本轮只记录，不改行为）
> 矛兵/近战会被「xz 更近但层不同、打不到」的敌人**抢走瞄准并僵住**，不会退而攻击本层可达敌人。
> 落点：`src/badnorth/battle.js:1028-1045`（foe 选择 + `fd < reach && canMelee` 闸门）。
> 修法（下一轮 B 型）：瞄准时优先取「最近的 canMelee 敌人」，无则退回最近敌人；`u.brace` / 弓手 4.5m
> 射击仍用原 `foe`。改动会影响多岔/多岔口混战，必须配回归（spear-* 四支 + flow-battle-rates + adjacency）。

本轮先把第二次攻击的夹具隔离成 `b.units=[u,a,far]`（只放本层两人），并**新增反向对照**：
把同一个 `above` 放回本层（y 与 navFloor 同时降回）→ 必须被打中（实测 hp 5→4）。
没有这条对照，「上层不挨打」对任何坏矛都成立（矛根本没刺到人也一样绿）。

## 二、fire：`maxDelta 2135`（要求 0）

### 根因（`/tmp/probe-fire.cjs` 读数）
`aRoll` 是**逐卡** UV 卷（`effects.js:142`，`((i*0.754877666)%1−.5)*2.2`，1015149712469524480 落的），
所以「同位置 / 同年龄 / 同尺寸」的两颗粒子轮廓本来就不同：

| 量 | 读数 |
|---|---|
| roll[0] / roll[1] | −1.1000 / +0.5607 |
| 一颗 vs 两颗（Max，roll 不同） | maxDelta **2135**、亮度 **643911 → 646046（+0.33%）** |
| 一颗 vs 两颗（Max，roll 对齐） | maxDelta **0**、亮度 643911 → 643911（**0**） |
| 两颗 Add（roll 不同） | addDelta **258034**、亮度 → 904080（**+40.4%**，被饱和压低，非 2×） |
| 峰值 | 三者均 255（单卡即已饱和） |

结论：`Max` 的语义「重叠不叠亮」**仍然成立**（+0.33% 只是轮廓并集变大）；红在「逐像素相同」这句
断言把「同状态」误解成了「同位置/同年龄/同尺寸」，忽略了逐卡 roll。

### 改法（判据重建，不改着色）
1. 先 `aRoll[1] = aRoll[0]` → 真正的同一张卡 → `maxDelta === 0`（原句意图保住）；
2. 再还原 roll，用**亮度增长量**验语义：`growthMax < 1.02`、`growthAdd > 1.2`（实测 1.0033 / 1.404）；
3. 峰值饱和导致的「Add 不到 2×」不写成断言（255 已是上限，写 2× 就是钉饱和）。

## 三、验证（真跑，非 exit code 单看）

```
NODE_PATH=/tmp/pw-shim:<REA-agent>/node_modules node tests/spear-browser.cjs
  → PASS quad/mixed：frontHealth 3（5→4→3，两次刺各命中一次）/ sideHealth 5 / otherFloorHealth 5 / sameFloorHit true
NODE_PATH=... node tests/spear-sweep-browser.cjs
  → PASS quad/mixed：frontHealth 2 / otherFloorHealth 5 / sameFloorHit true / fastCrossingHit true
NODE_PATH=... node tests/fire-browser.cjs
  → PASS：maxDelta 0、addDelta 259844、growthMax 1.00332、growthAdd 1.4040、disposed 6、detached true
node tests/spear-thrust.mjs   → PASS 120 seeded trajectories vs dense geometric reference
node tests/spear-brace.mjs    → PASS 架矛/刺出/退回 6 项
node tests/fire-cards.mjs     → PASS flame cards + firelight {baseWidth 95, tipWidth 61, light 1.695}
```

截图实看：`artifacts/coverage/spear-quad.png`（战斗场景正常渲染、三处 +4 飘字 = 命中发生）、
`artifacts/coverage/fire-quad.png`（fire.html 预览页、混合 Max / 收缩 快速、城镇正常出图、非黑屏）。

## 四、仍缺 / 下一轮

1. **新缺陷（B 型）**：近战被「xz 更近但打不到」的敌人抢瞄准 → 需改 `battle.js` foe 选择 + 混合战回归（半轮）。
2. `next[0]` blotch 两支量具重建（r311 已定性：coverage 在 0/11727/35181 间跳，判据未重建前不收口）。
3. `next[21]` `-browser.cjs` 漂移门禁只覆盖 54/393（14%），下一窗从第 72 老起（串行，约 15 分钟/26 片）。
4. `1459`（`1459169210752507904`）仍是唯一 partial，等「1 格带 vs 0° 正方」拍板，不自行推进。
