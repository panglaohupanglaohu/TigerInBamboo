# r324 · `setDebug('shrubtex', false)` 粘不住：灌木带在加载竞态里改写主开关

- 关联条目：`1710031224838771027`（color-volume-features 的跨重载残差）、`1707490932017279035`（纯纹理灌木 / c11 shrubband）
- 本轮口径：不改任何片子的 status（仍 done），只把「跨重载 5585px 残差」这条 8 轮未定位的尾巴查到底。
- 验收脚本：`tests/shrubtex-hold-browser.cjs`（新）、`tests/color-volume-features-browser.cjs`（夹具补齐）、`tests/courtyard-grass-browser.cjs`（收尾加时限）

## 症状

`tests/color-volume-features-browser.cjs` 的「跨重载确定性」一条长期红：
同一 URL 两次加载、同机位、同参数渲染，`diffPx=5585`（box 419×306，样本 `a=[12,85,8]` vs `b=[71,85,16]`，只差 R/B 两支）。
r322 记「残差来自单页长序列的某个冻结态，未定位」，且**两次跑出的 5585 完全一致**，说明不是渲染抖动。

## 二分（`tools/diag-color-volume-r324.cjs` / `…r324b.cjs`）

同一页先取「裸态基准像素」，再把主测试的每一步逐级施加，每级与基准做成对差：

```
     0 a20686132504 00-base
     0 a20686132504 01-onBeforeCompile-recompiled
     0 a20686132504 02-mask-sweep
     0 a20686132504 03-textureonly-roundtrip
     0 a20686132504 04a-rs-set-strength+receivers=all
     0 a20686132504 04b-shrubtex-restored
     0 a20686132504 04c-cloudshadow-restored
     0 a20686132504 04d-all-restored-settled
     0 a20686132504 05a-surfaceshadow-off
  4815 6b47aa5b1f8c 05b-shrubtex-off        ← 只有这一步把 hash 永久改掉
  4815 6b47aa5b1f8c 05c-cloudshadow-off
  4815 6b47aa5b1f8c 05d-neutral-settled
```

刷新页对同一基准 `diffVsPageA = 0` ⇒ 「刷新噪声」本身是 0，残差只可能来自某一步留下的状态。
4815px 与主测 5585px 同量级、同位置（岛缘岛内一带），足够对上。

## 根因（用属性陷阱抓到调用栈）

`view.shrubOn` 是主材质的 `uShrub`（「纯纹理灌木」总开关）。在默认页上给它装 setter 陷阱后：

```
SHRUBW   3ms -> 0   View.setDebug (src/world/view.js:1318)          ← 夹具刚关掉
SHRUBW 281ms -> 1   Object.set (src/world/view-c11-shrubband.js:93)
                    Object.set (src/world/view-c11.js:35)
                    async src/ui/scene-enhancement.js:21
                    async run (src/ui/scene-enhancement.js:31)
final {"shrubOn":1,"dbg":false}
```

`mountSceneEnhancement` 在 `?enhance!=='0'` 时**默认应用**「场景组合 6 项」（`scene-enhancement.js:39`），
其中包含 `shrubband`；而 `view-c11-shrubband.js` 的 `set(true)` 做的是：

```js
if (on && shrubPrev === null) { shrubPrev = view.shrubOn.value; view.shrubOn.value = 1; }
```

即**为了让自己的带子可见，直接改写别人的总开关**，并只留一个 `shrubPrev` 快照。
组合是在 `~281ms` 异步应用的，于是「谁先谁后」决定画面：先关就白关，先应用就关得住。
同一条片子两次加载因此可能落在「灌木带在 / 不在」两个状态 —— 这正是跨重载残差。

复现（`tools/diag-shrubtex-r324.cjs`，两个场景都一样）：

```
?scene=fusion  open 0 → after-false 0 → t+0.2 0 → t+1.0 **1** → t+3.0 1 → 再关一次才粘住
?scene=town    同形
```

## 修法

`view-c11-shrubband.js` 是 `shrubApply` 的**修饰器**（只改带宽随崖高缩放 + 高崖壁台阶线那条带），
没有资格点亮整条灌木着色。因此删掉 `shrubOn` 的两处写入与 `shrubPrev` 快照，`set(on)` 只动自己的 `uC11SB`。

中途试过「着色器里并联 `(uShrub > 0.5 || uC11SB > 0.5)`」的版本，**已撤回**：
那会让带子自己点亮灌木，等于把默认页一半加载的假象固化成新默认，
且破坏「`shrubOn = 0` ⇒ 屏幕上没有灌木」这条被多条测试依赖的隔离口径
（实测 `shrub-layer-band-browser` 的对照项立刻从 1369px 噪声底抬到 5989px）。

## 验证

| 命令 | 结果 |
| --- | --- |
| `tests/shrubtex-hold-browser.cjs`（新，8 checks） | PASS：关掉后 1.5s 仍 0；带子开+主开关关 **0px**（不越权）；主开关开 5324px；双关回基准 0；重渲 0 |
| `tests/color-volume-features-browser.cjs` | **PASS，跨页 0 px**（原 5585）；`uniq4per` ground 2481→12（带子关掉后铝基色量化恢复）；`uniq12` 216 |
| `tests/shrub-layer-band-browser.cjs` | ALL PASS 11/11（并联版曾是 FAIL 1/11） |
| `tests/shrub-band-peredge-browser.cjs` / `-scale-` / `-browser` / `-edge-` / `shrub-wall-band-browser` | 全 PASS |
| `c11-grass-shrub.mjs` / `shrub-band-peredge.mjs` / `shrub-layer-band.mjs` / `shrub-texture.mjs` / `shrub-card.mjs` / `shrub-cliff-drape.mjs` | exit 0 |

## 教训（本轮第 170/171 条）

170. **「A 的开关写 B 的 uniform」是最难查的一类竞态**：写的人有快照能"恢复"，读的人却分不清
「我关了」和「别人替我开回来」。用属性 setter 打栈是唯一 30 秒定位法（`Object.defineProperty` 包 `value`），
比读代码猜快一个数量级。
171. **修饰器不许拥有被修饰对象的开关权**。让带子并联点亮灌木，看似"更直观"，实际是把一个加载竞态
固化成新默认，还会连带打破全仓依赖「主开关=0 ⇒ 该物不画」的隔离口径；改完必须先跑一遍那些
「直接写 `view.xxxOn.value = 0` 做对照」的测试。
