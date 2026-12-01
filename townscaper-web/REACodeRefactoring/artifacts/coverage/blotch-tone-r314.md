# r314 · blotch 量具重建（两条红测试的判据重立）

- 关联片：`1480635131614355459`（428 帧 / 17.11fps / 25.0s，草地大块柔和色斑）
- 起因：r310 把 `tests/blotch-browser.cjs`（`levelHeight phase drift`）与 `tests/blotch-soft-browser.cjs`（`legacy three-band drift`）判为「判据 vs 实现语义分歧」；r311 复核后**否决了任何一边改动**，因为两支测试都借 `view.material` 自建平面，实测同一段代码在不同页面加载里 coverage 在 **0 / 11727 / 35181** 之间跳，读数不能当证据。r311 留的口径是：先重建量具、判据改成**平台质量占比**。

## 一、旧量具为什么不可用

两个事实（r311 已量，本轮复述并沿用）：

1. `view.material` 是共享的主材质，程序复用与 defines/uniform 状态不可控 → 同一夹具在不同加载里「有覆盖 / 零覆盖」摇摆；
2. `legacy.levels`（不同字节值个数）在**关闭态也有 32 种值**（抗锯齿 + 量化噪声），计数必假阳 —— r310 记的 `18 levels`、r311 记的 `44 levels` 都是这个缺陷，不是「三档失效」。

## 二、新量具（两套互不依赖的实现，同口径判形态）

| | 文件 | 做法 |
|---|---|---|
| 纯逻辑 | `tests/blotch-tone.mjs` + `tests/blotch-tone-port.mjs` | 把 `blotchTone()` 原式移植到 Node，不掺渲染器；mode 1（依赖 `fwidth`）**显式拒绝移植**，不造第二套假量具 |
| GPU | `tests/blotch-tone-gpu-browser.cjs` | 最小 `ShaderMaterial` **直接编译 `BLOTCH_GLSL`**，只把 `blotchTone()` 输出画成灰度；不借用 `view.material`，只借渲染器取回读 |

判据（两条路完全一致）：

- **量化 vs 连续**：前 3 档平台质量占比（8bit 直方图）—— legacy ≥0.95；soft <0.6；
- **软边 vs 硬边**：相邻像素跳变 >10/255 的**占比**（不是 `levels` 计数）—— legacy ≥3%；soft = 0；
- **覆盖度前置**：distinct ≥3，空白帧不许通过（否则「量化占比 1.0」是假绿）。

## 三、读数（两套实现各自独立量，结论一致）

| 读数 | Node 移植 | GPU（直编 BLOTCH_GLSL） |
|---|---|---|
| legacy distinct | **3** | **3** |
| legacy 前 3 档质量 | **1.0000** | **1.0000** |
| legacy 硬边占比 | 6.37% | 3.10%（maxStep 32） |
| soft distinct | **45** | **45** |
| soft 前 3 档质量 | 0.3401 | 0.4151 |
| soft 硬边占比 | **0.00%** | **0.00%**（maxStep 5） |
| 板内（y=0.05 vs 0.45） | 逐样本相同 | **逐像素相同** |
| 跨板（0.05 → 0.55） | 69.0% 样本不同 | **75.5% 像素不同** |
| strength 0 | 恒等 1.0 | 与关闭态逐像素相同 |

两套实现的 `distinct` 完全相同（3 / 45）、质量占比与硬边占比同向同量级 —— 这是「量具可信」的证据，
而**不是**逐像素比对（`bh()` 的 `fract(sin(dot(p,·))*4.4e4)` 对 float32/float64 极度敏感，逐像素比必假红）。

截图（ViewImage 实看）：`artifacts/coverage/blotch-tone-legacy.png`（三档硬边块）、`blotch-tone-soft.png`（连续柔和过渡，无硬边）。

## 四、`levelHeight phase drift` 这条断言为什么必须作废

`blotchTone()` 里 `level = floor(w.y / max(uBlotchLevel,1e-5) + 0.01)`，默认 `uBlotchLevel = 0.5`（`view.js` 的 `DEFAULT_LEVEL`）。

- 档位是**高 L 的厚板**：板内色调恒定，跨板换 `level`（换噪声域，故意做去相关）；
- 旧断言「几何抬 **1** 单位 + 把 `uBlotchLevel` 从 0 抬到 1，两边应同相位」在默认档下**抬 1 单位跨了 2 块板**
  （`levelOf(1.2)-levelOf(0.2)=2`）→ 本来就要变色，**任何实现都过不了**；
- 且旧夹具的 `on` 是在 `uBlotchLevel=0.5` 下渲的，补偿式按 1 算 —— 连它自己假设的算术前提都不成立。

可断言的正确不变量（新量具已断言）：① 板内（y 与 y+0.8L）色调相同；② 跨板变色；③ 板高随 L 缩放
（L=1 / L=2 时「板内恒定」的高度区间同步变大）。

## 五、判定与残余

- 判定：**legacy = 三档硬量化、mode 2 = 连续软色阶**，与片内形态一致（片内是宽带渐变，见 `1480635131614355459-review-r314.md`）；
- 因此 `blotch-soft-browser.cjs` 里「legacy 应 ≤6 levels」这一条**方向对、判据错**（`levels` 计数）；
  `blotch-browser.cjs` 的相位断言**前提错**。两支旧测试的这两条断言按本节作废，不再作为形态证据；
  它们的其余断言（surface isolation / World drift / strength 0）仍有效，继续留在原文件里跑。
- 残余（非本轮引入）：片内色斑跨崖连续、原作是手写图集通道，这里是本地 fbm；`uBlotchLevel` 换板处是否在地形上留下可见横带，
  片内未找到可判读的样本（地形是台阶状，板边界与台地边沿重合），留作下一轮的口径问题。

## 六、验证命令

```
node tests/blotch-tone.mjs                 → 20/20 checks PASS
NODE_PATH=/tmp/pw-shim:…/node_modules \
  node tests/blotch-tone-gpu-browser.cjs   → 10/10 checks PASS
```

## 七、两支旧测试的最终处置（本轮实测）

| 测试 | 处置 | 结果 |
|---|---|---|
| `tests/blotch-soft-browser.cjs` | 判据从 `levels` 计数换成「前 3 档质量占比 + 硬边占比」；因主材质会叠光照/AA/dither，绝对形态权交给新量具，本支只做**相对**断言（legacy 比 soft 更量化、更硬）| **PASS**（legacy top3 0.9967 / hardFrac 2.03%；soft top3 0.1657 / hardFrac 0.047%）|
| `tests/blotch-browser.cjs` | 撤除 `levelHeight phase drift` 断言（算术前提不成立，见第四节），只保留 surface isolation + World drift | **仍红**：`surface isolation failed 0,0,0` —— 主材质这一路**同一段代码、相邻两次加载，coverage 从「有」跳到「零」** |

`blotch-browser.cjs` 的新读数（本轮 4 次加载）：

- 加载 A：抬 0.8（同一块板内）差 **7/255**；抬到跨板仍 0 → 有覆盖；
- 加载 B/C/D：抬 0.8 差 **53/255**，`changes=[0,0,0]`（完全没画上）。

**53 = 一个色阶台阶**（0.8→1.14 乘草色基色后约 53/255），但它在「同一块板内」也出现，说明这套夹具里还有别的按**世界高度**变化的项
（`surfaceShadowTone` / `cloudShadowTone` 等）在动 —— 也就是说这个夹具**无法把色斑档位从其它着色项里隔出来**，这正是它必须让位给
「直编 `BLOTCH_GLSL`」的原因。**下一轮的真正缺口不是判据，而是这个「同一段代码不同加载 coverage 0」的根因**（主材质 program 复用 / defines 状态）。
