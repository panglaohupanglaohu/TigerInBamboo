# r313 缺陷闸门 · 近战/矛兵被「更近但打不到」的敌人抢走瞄准（battle.js `foe` → `mFoe`）

- 轮次：第 313 轮（2026-11-28T17:52–18:4x+08:00，lock `r313-2026-11-28T17:52`）
- 口径来源：`903647529203634176`（654 帧 · "Spears are so weird to implement"，status **done**，证据 `903647529203634176-review-r104.md`）
- 本条**不是**对某个片子的重新逐帧核验（285/285 已核完、该片 r104 已全核），而是 r312 写在 `next[3]` 的**真缺陷**收口：
  `battle.js:1028` 的「最近敌人」只按 xz 距离选，`1033` 的闸门是 `fd < reach && canMelee` → 最近者不可达时整段攻击被跳过。
- 复现基线：r312 的 `tests/spear-browser.cjs` 第二次攻击实测 —— 矛兵僵住走位、`u.face` 转向侧翼、0.27 处可打的敌人 0 掉血。

## 判定

有机制，且**是实现缺陷不是夹具问题**（r312 已把「上层敌人只抬 y」那条夹具错误单独修掉，剩下这条是真行为错）：

| 场景 | 修前 | 修后 |
|---|---|---|
| 上层敌人 xz 0.20（不可近战）/ 本层敌人 0.34（在 reach .44 内） | 矛兵**不起手**（`cd` 一路 −0.05，`thrust` null），`cmFront=true` 却用不上 | 开手刺向本层敌人，朝向 = 本层敌人方位（1.5708），上层敌人 hp 5 不掉 |
| 只有上层敌人够得着（都在 reach 内但全不可近战） | 空挥/僵住 | 不产生 `thrust`，退回走位（实测位移 0.31 格） |
| 反向对照：同一敌人放回本层 | — | 必被打中（hp 5→4），证明「不挨打」是楼层判据而非矛没刺到 |

## 代码落点与差距

`src/badnorth/battle.js`（唯一改动点，`src/` 其余零改动）：

- 保留 `foe`/`fd`（最近敌人）不动 —— 架矛 `u.brace`、弓手 4.5m 射击、维京人 `fd < 0.6` 扑守军、`tmGoal` 覆盖这几处语义保持原样；
- 新增一次筛选 `mFoe`/`md`：**最近的、`d < reach` 且 `navigation.canMelee(u,v)` 为真**的敌人（跳过 `v.fall`）；
- 近战分支改由 `mFoe` 驱动（朝向、矛刺方向、`g3.melee`/`#hit`），选不到时整段跳过 → 与修前「够不着就走位」一致；
- 成本：每单位每帧多一次「reach 内敌人」的 `canMelee`（`|Δy| < 0.6L` 先短路，再 `clearSegment`），`flow-battle-rates-browser` 30/60/120Hz 三档全 PASS，无帧率退化。

**仍缺 / 未做**（如实记账，不影响本条判定）：

1. `u.brace` 仍指向「最近敌人」，站上层的敌人会让整排矛朝它压平 —— 视觉语义可疑，但改它要动 `spear-brace.mjs` 的口径，本轮不改；
2. 新测尚未挂进 `903647529203634176` 的 `where`（record-review 会整条重写 note，需先复看 654 帧再动，留专门一轮）；
3. 弓手 `#shoot` 仍打最近敌人（穿层射击在原片里是允许的），未做遮挡/楼层判据。

## 验证

```
node tests/melee-target-priority-browser.cjs                     PASS（quad / mixed 两套网格）
  quad : pikeOpened true · facing 1.5708 == 本层方位 · above 方位 0 · front 5→4 · above 5→5
         same-floor 对照 5→4 · lone-only 不空挥（thrust false, moved 0.3148）
         sword(.28): facing 1.5708、front 5→4、above 5→5
  mixed: 同上（loneMoved 0.3145，cell top 4）
负向对照（把分支临时还原成 `if (foe && fd < reach && canMelee(u,foe))`）：
         FAIL "pike did not open a thrust: {cd:-0.05, cmFront:true, cmAbove:false}"  ← 正是 r312 记的缺陷
回归（全 PASS）：
  node tests/spear-thrust.mjs · tests/spear-brace.mjs · tests/battle-g3.mjs · tests/battle-navigation.mjs
  tests/unit-ground-height-battle.mjs · tests/battle-c01.mjs · tests/c03-battle.mjs · tests/door-queue-battle.mjs
  tests/bncaves-island-battle.mjs · tests/ground-tint-battle.mjs
  -browser: tests/spear-browser.cjs · tests/spear-sweep-browser.cjs · tests/melee-feel-browser.cjs
            tests/flow-battle-rates-browser.cjs（30/60/120Hz）
截图（ViewImage 实看）：artifacts/coverage/melee-target-priority-quad.png（蓝方持矛单位刺向右侧红方、+4 飘字、平坦草地）
                        artifacts/coverage/melee-target-priority-mixed.png（同上，混合网格）
```

## 新口径

- **第 152 条**：判「朝向对不对」必须在**开手那一帧**取 `u.face` —— 命中会沿矛轴把目标顶出 reach（`#hit` 的 knock 段），几帧后单位已开始走位，末帧朝向指向小队目标，拿末帧比朝向会把对的实现判成错（本轮实测差 1.32 rad）。
- **第 153 条**：方位类断言要**换方位放靶**（上层敌人放 +z、本层放 +x）；两个敌人共线时两个方位角相等，朝向断言对被测量不敏感 —— 第一版就踩了这个坑（两个 `atan2` 都 = π/2）。
- **第 154 条**：期望方位必须用**推进前**的坐标反算；单位间有推挤（分离力），推一帧后位置差千分之几格，1e-3 rad 的容差会假红。
