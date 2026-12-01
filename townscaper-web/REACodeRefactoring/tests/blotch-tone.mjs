// r314 · blotch 量具重建（纯逻辑侧，不启浏览器）
//
// 目标：把「legacy 三档硬量化 / mode2 连续软色阶」这两条形态判据，从「借 view.material 自建平面」
// 换成可复算的 Node 侧读数，并用**平台质量占比**（前 3 档占比）代替旧的 `levels` 计数
// （关闭态也有几十种字节值，计数必假阳）。
//
// 同时把 r310/r311 那条 `levelHeight phase drift` 的算术前提摆平：
//   `level = floor(w.y / uBlotchLevel + 0.01)`，默认 uBlotchLevel = 0.5。
//   → 档位是高度为 L 的**厚板**：同一块板内色调恒定，跨过板边界就换 level（换噪声域，故意去相关）。
//   → 所以「几何抬 1 单位、把 level 从 0 推到 1，两边应同相位」这条断言**没有任何成立的余地**：
//     抬 1 单位在默认档下换了 2 块板（levelOf(1.2)-levelOf(0.2)=2），本来就要变色。
//   真正可断言的不变量是：① 板内（y 与 y+0.8L）色调逐样本相同；② 跨板变色；③ 板高随 L 缩放。
import { blotchTone, levelOf } from './blotch-tone-port.mjs';

const checks = [];
const ok = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${detail ?? ''}`); };

// 渲染里 blotchTone 是乘到 diffuseColor 上的。legacy 的 1.14 直接量化会被 clamp 到 1.0、与 1.0 档合并 →
// 这里按真实口径乘一个草面基色（0.62），三种档位才可分辨（0.496 / 0.620 / 0.707）。
const BASE = 0.62;
const N = 240, SPAN = 8;
const grid = (y, levelHeight, mode, style) => {
  const out = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -SPAN / 2 + (SPAN * (i + 0.5)) / N;
    const z = -SPAN / 2 + (SPAN * (j + 0.5)) / N;
    out.push(blotchTone({ x, y, z }, { levelHeight, mode, style }).g * BASE);
  }
  return out;
};
// 形态读数（全部 8bit 口径）
const stats = (v) => {
  const hist = new Map();
  for (const x of v) { const q = Math.round(x * 255); hist.set(q, (hist.get(q) || 0) + 1); }
  const top = [...hist.values()].sort((a, b) => b - a);
  const steps = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N - 1; i++) steps.push(Math.abs(v[j * N + i + 1] - v[j * N + i]) * 255);
  steps.sort((a, b) => a - b);
  return {
    top3: (top.slice(0, 3).reduce((a, b) => a + b, 0)) / v.length,
    distinct: hist.size,
    maxStep: steps.at(-1),
    hardFrac: steps.filter((s) => s > 10).length / steps.length,
    range: (Math.max(...v) - Math.min(...v)) * 255,
  };
};

// ---- 1. 档位算术（旧相位断言为何不成立）----
{
  const L = 0.5;
  ok('levelOf: 默认 L=0.5，1 单位 = 2 块板', levelOf(0.2, L) === 0 && levelOf(0.7, L) === 1 && levelOf(1.2, L) === 2,
    `y=0.2→${levelOf(0.2, L)}, 0.7→${levelOf(0.7, L)}, 1.2→${levelOf(1.2, L)}`);
  ok('levelOf: L=1 每 1 单位一块板', levelOf(0.05, 1) === 0 && levelOf(0.95, 1) === 0 && levelOf(1.05, 1) === 1);
  ok('levelOf: L=2 每 2 单位一块板', levelOf(1.95, 2) === 0 && levelOf(2.05, 2) === 1);
}

// ---- 2. legacy 三档硬量化 ----
const L0 = stats(grid(0.25, 0.5, 0));
ok('legacy: 前 3 档质量占比 ≥ 0.95（量化）', L0.top3 >= 0.95, `top3=${L0.top3.toFixed(4)} distinct=${L0.distinct}`);
ok('legacy: 恰好 3 个平台', L0.distinct === 3, `distinct=${L0.distinct}`);
ok('legacy: 硬边占比 ≥ 3%（相邻跳变 >10/255）', L0.hardFrac >= 0.03, `hardFrac=${(L0.hardFrac * 100).toFixed(2)}% maxStep=${L0.maxStep.toFixed(1)}`);

// ---- 3. mode 2 连续软色阶 ----
const S0 = stats(grid(0.25, 0.5, 2));
ok('soft: 前 3 档质量占比 < 0.6（非量化）', S0.top3 < 0.6, `top3=${S0.top3.toFixed(4)} distinct=${S0.distinct}`);
ok('soft: 硬边占比 = 0（无 >10/255 的相邻跳变）', S0.hardFrac === 0, `hardFrac=${(S0.hardFrac * 100).toFixed(2)}% maxStep=${S0.maxStep.toFixed(2)}`);
ok('soft: 色阶跨度 ≥ 30/255（可见且不贴边）', S0.range >= 30 && Math.max(...grid(0.25, 0.5, 2)) < 1,
  `range=${S0.range.toFixed(0)}/255`);
ok('legacy 比 soft 硬得多（硬边占比 ≥ 10×）', L0.hardFrac >= S0.hardFrac * 10 + 0.03,
  `${(L0.hardFrac * 100).toFixed(2)}% vs ${(S0.hardFrac * 100).toFixed(2)}%`);

// ---- 4. 真正的不变量：板内恒定 / 跨板变色 / 板高随 L 缩放 ----
for (const mode of [0, 2]) {
  const inBand = (y, L) => {
    const a = grid(y, L, mode), b = grid(y + 0.8 * L, L, mode);
    return a.every((v, i) => Math.abs(v - b[i]) < 1e-12);
  };
  ok(`mode${mode}: L=0.5 板内（y 与 y+0.4）恒定`, inBand(0.05, 0.5), `level ${levelOf(0.05, 0.5)}=${levelOf(0.5, 0.5)}`);
  ok(`mode${mode}: L=1 板内（y 与 y+0.8）恒定`, inBand(0.05, 1));
  ok(`mode${mode}: L=2 板内（y 与 y+1.6）恒定（板高随 L 缩放）`, inBand(0.05, 2));
  const a = grid(0.05, 0.5, mode), c = grid(0.55, 0.5, mode);
  const diff = a.filter((v, i) => Math.abs(v - c[i]) > 0.02).length / a.length;
  ok(`mode${mode}: 跨板（y 0.05→0.55）色调不同（≥50% 样本）`, diff >= 0.5, `diff=${(diff * 100).toFixed(1)}%`);
}

// ---- 5. strength=0 必须与关闭态等价（既有契约）----
{
  const off = grid(0.25, 0.5, 2, { strength: 0 });
  ok('soft: strength 0 → 恒等 1.0', off.every((v) => Math.abs(v - BASE) < 1e-12));
}

// ---- 6. mode 1 明确不移植（依赖 fwidth）----
{
  let threw = false;
  try { blotchTone({ x: 0, y: 0, z: 0 }, { levelHeight: 0.5, mode: 1 }); } catch { threw = true; }
  ok('mode 1（fwidth/旋涡）显式拒绝移植，不造第二套假量具', threw);
}

const bad = checks.filter((c) => !c.pass);
console.log(`\n${checks.length - bad.length}/${checks.length} checks PASS`);
if (bad.length) { console.error('FAILED: ' + bad.map((b) => b.name).join(' | ')); process.exit(1); }
