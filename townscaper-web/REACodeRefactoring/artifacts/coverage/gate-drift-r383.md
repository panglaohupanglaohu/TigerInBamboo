# r383 门禁洗账 · 浏览器侧判据普查（`next[0]` 积压 3 轮）

- 轮次：第 383 轮（2026-11-30T13:08–13:50+08:00）
- 组号：表外 A 型 2 组（组 1 = 门禁洗账；组 2 = 同病型第二例 `render-modes-props` 补 A/B）（无 clip 组可领：TOP 18 路径列 18/18 ✔、`| **A** |` 0 行、队列 0 条、唯一 partial `1459169210752507904` 属定案 C）
- `src/`：**零改动**（本轮所有落点都在 `tests/`）

## 一、先核实 `next[0]` 的原话（r102 教训）

`next[0]` 写的是「**406 支 `tests/*-browser.cjs` 一支没跑**，S 类 177 处多在其内」，并已连挂 r380/r381/r382 三轮。

实测（`artifacts/coverage/_sweep-browsercjs-r3*.json` 全部批次台账求和）：

| 量 | 值 |
|---|---|
| `tests/*-browser.cjs` 全量 | 406 |
| 台账里跑过 | 399 |
| 其中 PASS | 399 |
| 台账里记录红 | 3（`blotch-soft` 300s 强杀 / `boat-corpse` / `navmesh-flow-blend`） |
| 从未跑 | **7** |

⇒ `next[0]` 的「一支没跑」是**过期账**：r324–r331 的九批清扫已经把 399 支跑过并洗成全绿，r331 收尾明确记过「门禁首次全绿 399/399」。真正欠的只有：① 3 支记录红是**旧批次快照**（r331 已修好、但台账里留着红记录）；② r367–r382 新写的 7 支还没进台账。

这 3 支记录红经复跑**全部 PASS**，与 r331 的结论一致：

```
PASS blotch-soft-browser.cjs 29s      （r331 的收尾挂死修法仍有效，300s 强杀不再复现）
PASS boat-corpse-browser.cjs 28s      （r331 的 unitLodEnabled=false 量法仍有效）
PASS navmesh-flow-blend-browser.cjs 2s
```

## 二、7 支从未跑的复跑结果

```
PASS butterfly-closeup-r376-browser.cjs 47s
PASS canopy-render-mode-browser.cjs 16s
PASS climb-ledge-browser.cjs 20s
PASS render-modes-props-r372-browser.cjs 46s
FAIL render-modes-veg-browser.cjs 15s     ← 本轮唯一红，见下
PASS terrain-strata-surface-browser.cjs 17s
PASS waterfall-notch-browser.cjs 14s
```

## 三、唯一红牌的根因：A/B 掐错了载体（判据腐化，不是机制漂移）

`tests/render-modes-veg-browser.cjs` 报 `A/B 失效：停掉 setRenderMode 后植被照样变白（sat 0.6529 → 0.1166）`。

**核实顺序**（先问「机制还在不在」，再问「量具对不对」）：

1. 机制本身在 —— 白模档确实把植被压成米白：`normal sat .6529 / mean .1217` → `white sat .1166 / mean .7159`，两张 solo 截图（黑底只显植被层）轮廓完全同形、颜色由绿变骨白，已用 ViewImage 实看。
2. 红的是 **A/B 自证通道**。r370 写的 A/B 是「把 `vegetation.setRenderMode` 换成空函数」。查 `src/world/view.js`：

```js
case 'lightonly':
  this.lightOnlyOn = on;
  ...
  setSharedRenderMode(on ? 'white' : null);            // ← 先写共享 uniform
  this.vegetation?.setRenderMode(on ? 'white' : null); // ← 再写同一个值（冗余确认）
  break;
```

r372/r375 把两档扩到鸟 / 旗 / 电线 / 船 / 灯室时，把 `lightonly` / `textureonly` 两个分支改成**两处都写**（`src/world/view.js:1343`、`:1375`）。`vegetation.setRenderMode` 只是把同一个 `RENDER_MODE.white` 再写一遍，**已不是机制的必经之路** —— 停掉它，`setSharedRenderMode` 照样把 uniform 置 1，于是画面照白。A/B 通道自 r372 起就已失效，只是因为这支测试一直待在「从未跑」名单里，两轮没人发现。

⇒ 属**判据腐化**（口径 225：量具必须掐住真正驱动像素的那个量；口径 216：证据/验收的落点必须是那条真链路），产品没有缺口。

## 四、改法（只动测试）

1. **A/B 重写**：档位保持 `lightonly=on` 不动，只把共享系综量 `RENDER_MODE.white.value` 归零再出图 —— 植被必须回绿。这既不依赖哪个包装函数被调，也正好证明「白来自这一对 uniform，而不是某个常量或材质色」，r372 之后再怎么加重写处都不会失效。
2. **新增结构判据 ⑥**：随档各层挂的必须是**同一个 uniform 对象**（`===` 身份），不是各拷一份 `{value}`：
   - ShaderMaterial 侧（草丛 / 墙卡 / 树冠）直接比对象身份；
   - Lambert 侧（灌木 / 树干 / 树冠，uniform 在 `swayMaterial` 的 `onBeforeCompile` 里塞）按打补丁的源码判「共享赋值 + `uWhiteModel>.5` 白色分支都还在」，行为覆盖交给 ①。
3. **前提断言**：A/B 前先确认 `renderModeState()` 与 `lightOnlyOn` 同时为真，避免「档都没开就测 A/B」的空跑。

## 五、验证

```
NODE_PATH=… node tests/render-modes-veg-browser.cjs
normal       {"n":1639,"sat":0.6536,"mean":0.1217}
white        {"n":1640,"sat":0.1166,"mean":0.7159}   ← ② 白模：sat 掉到 1/5.6、亮度 ×5.9
A/B(归零)     {"n":1639,"sat":0.6531,"mean":0.1217}   ← ⑤ 只归零共享 uniform：回绿（判据量的是机制）
uLight.4     {"n":1640,"sat":0.6267,"mean":0.0705}   ← ③ 对照：正常档跟着压暗
uLight.4+albedo{"n":1640,"sat":0.6303,"mean":0.1504} ← ③ 直出档不吃 uLight（×2.13）、色相保住
back         {"n":1639,"sat":0.6525,"mean":0.1216}   ← ④ 回位
⑥ linkage    tuftShared/wallCardShared/crownShared/lambertPatched 全 true，lightOnlyOn=true white=true
PASS 14.5s
```

截图（ViewImage 实看）：`render-modes-veg-r370-normal.png`（绿）/ `-white.png`（骨白）/ `-albedo.png`。

## 五之二、组 2 · 同病型第二例：`render-modes-props-r372-browser`（船 / 鸟 / 旗 / 灯室）补 A/B

这支 PASS，但 `grep` 全文**没有任何 A/B 自证**（无 `setRenderMode` / `R369_AB`）：它只证明「档开时这些层变白」，不证明「判据量的是机制」。而它盖的层（鸟 / 旗 / 电线 / 船 / 灯室）正是 r372 把 `lightonly` 分支改成两处写入时**一起接上去**的那批 —— 与组 1 同一病型。

补法（同取景、同 solo 集，三张图只差 uniform 一个值）：白模（应白）→ 只把 `RENDER_MODE.white.value` 归零（应回色）→ 恢复。

```
PASS town/A/B decor    : 归零后 sat 0.066→0.510（正常 0.472）· mean 0.874→0.519（正常 0.538）
PASS badnorth/A/B boats: 归零后 sat 0.086→0.780（正常 0.780）· mean 0.612→0.060（正常 0.060）
ALL PASS 30.0s
```

船的读数与正常档**逐位相同**（`.780 / .060`），说明回色是完整的、不是部分回色。

## 六、账

- 无 clip status 变更 ⇒ **不调 `record-review`**（`learn/data.js` 未动），账仍 **285/285（done 247 / ref 15 / na 22 / partial 1）**。
- `src/` 零改动；`tests/` 改动 2 支（`render-modes-veg-browser.cjs` 重写 A/B + 加结构判据；`render-modes-props-r372-browser.cjs` 补 A/B）。
- 门禁现况：406 支 `-browser.cjs` **406/406 全部有 PASS 记录，0 记录红、0 从未跑**（本轮首跑 10 支，其余 396 支取历次批次台账；两支改后已重跑入 `_sweep-browsercjs-r383b-regrade.json`）。

## 七、留给下一轮

1. `next[0]` 的浏览器侧**可以结案**：不是「406 支没跑」，而是「台账漏了 7 支新测 + 3 支旧红记录」。台账已在本轮补齐（`_sweep-browsercjs-r383-gate.json`）。
2. `next[1]` 病型 X（期望式手抄相加）：`grep` 全仓只有 `c09-terrain-c.mjs:167` 一处是字面相加，r381 已修；同型更隐蔽的是「期望值按旧形状字段取值」（r319 的 garden 三支）—— 建议下一轮按 data 形状漂移查，而不是按 `expect =` 查。
3. `render-modes-props-r372-browser.cjs`（船/鸟/旗/灯室那半场）PASS，但 `grep` 全文**没有任何 A/B 自证**（无 `setRenderMode` / `R369_AB` 字样）—— 它只证明「档开时这些层变白」，不证明「判据量的是机制」。建议下一轮按本轮的 ⑤ 口径给它补一条「只归零共享 uniform 必须回色」的对照。
