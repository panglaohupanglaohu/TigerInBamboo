// 159-1 口径 · 1007587812462530561（"Proper games have waterfalls" 682 帧）
//
// 第 309 轮把形制改成片内近景读出来的样子（旧断言 70% 帘宽 / 26 列粗白条 / 圆片白沫全部作废）：
//   ① **窄舌**：帘宽 = 边长 44%（`CURTAIN_W`），两侧留出暗色墙面 —— 8× 裁切里水只在凹口里约 3 成宽度；
//   ② **圆头**：帘顶 14% 高度（`HEAD_T`）是贴着崖唇的圆顶，靠 `aX` + `halfW()` 遮罩形成；
//   ③ **几乎没有竖条纹**：44 列高频、35% 低对比（片内这一档看不到明显条纹，原来的粗白条是加戏）；
//   ④ **沿崖沫带**：脚口白是一条约 1.1 倍边长、往外 0.24・边长的**带子**，不是以落点为圆心的正圆。
//
// 这里锁「几何 + 着色轮廓 + 沫带落点 + 只落进下一段河或海」，不做像素比对（那是页面的活）。

import assert from 'node:assert/strict';
import { THREE } from './fixtures/g5-battle.mjs';
const { Waterfalls, CURTAIN_W, FOAM_ALONG, FOAM_OUT, HEAD_T, NOTCH_UP, HEAD_DROP } = await import('../src/water/waterfall.js');

const L = 0.5;
// r368：水头不在崖唇，而在**龛顶下方** HEAD_DROP 落差（片内 f0460：22px / 面高 116px ≈ 0.19）。
const S_TOP = 3 + NOTCH_UP - HEAD_DROP;          // 水头所在层位（层单位）
const Y_TOP = S_TOP * L - 0.06;                  // 水头世界高度
const ok = [];
const pass = (n, d) => ok.push(`PASS ${n}${d ? ' — ' + d : ''}`);

/** 造一个只有一条崖边的最小 world：A 是河格（g=3），邻居 0 是海格（top=0）。 */
function makeWorld({ lowerTop = 0, lowerRiver = false, n = 4 } = {}) {
  const pts = [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 1, z: -1 }, { x: 0, z: -1 }];
  const A = { id: 1, n, pts: pts.slice(0, n), cx: 0.5, cz: -0.5 };
  const B = { id: 2, n: 4, pts, cx: 0.5, cz: -1.5 };
  const ground = new Map([[1, 3], [2, lowerTop]]);
  const river = { 1: true }; if (lowerRiver) river[2] = true;
  return {
    cells: [A, B],
    river,
    ground: (c) => ground.get(c.id),
    top: (c) => ground.get(c.id),
    neighbor: (c, i) => (c.id === 1 && i === 0 ? B : null),
  };
}

function refresh(world) {
  const scene = new THREE.Scene();
  const uTime = { value: 0 };
  const w = new Waterfalls({ scene, levelHeight: L, uTime });
  const n = w.refresh(world, null);
  return { w, n, sheet: w.sheet.geometry, foam: w.foam.geometry };
}

// ── ① 一条崖边 = 一片水帘；几何是 3×4 细分网格（12 片 × 6 顶点 = 72），高度 = 3L-0.06 → 海面 0
//     口径 213：r356 起帘子沿 B 样条弯边细分，「一片四边 = 6 顶点」的形制断言已过期。
{
  const { w, n, sheet } = refresh(makeWorld());
  assert.equal(n, 1, '一条「河格→更低海格」的边出 1 片水帘');
  assert.equal(w.count, 1);
  const P = sheet.getAttribute('position');
  assert.equal(P.count, 72, '每片水帘 = 3×4 细分网格（12 片 × 6 顶点）');
  assert.equal(P.count % 6, 0, '顶点数是 6 的整数倍（三角列表）');
  const yTop = Y_TOP, yBot = 0;
  const ys = Array.from({ length: P.count }, (_, i) => P.getY(i));
  // 每个 quad 输出 (A,B,C)+(A,C,D) ⇒ 上沿每 quad 3 顶点（A 出现两次），3 列 = 9
  assert.equal(ys.filter((y) => Math.abs(y - yTop) < 1e-6).length, 9, '上沿 9 顶点贴水头（龛顶下 HEAD_DROP 落差，r368）（3 片 × 3）');
  assert.equal(ys.filter((y) => Math.abs(y - yBot) < 1e-6).length, 9, '下沿 9 顶点落在海面 y=0');
  assert.ok(Math.abs(Math.min(...ys) - yBot) < 1e-6 && Math.abs(Math.max(...ys) - yTop) < 1e-6, '包络 = 水头 → 海面');
  const H = sheet.getAttribute('aH');
  for (let i = 0; i < P.count; i++) assert.ok(Math.abs(H.getX(i) - (yTop - yBot)) < 1e-6, 'aH = 落差（着色器用它算 t）');
  pass('geometry', `72 顶点（3×4 细分）/ 上沿 ${yTop} / 下沿 ${yBot}`);
}

// ── ② 帘宽 = 边长 44%（窄舌），两侧各留 28% 墙面；aX 供轮廓遮罩
{
  const { sheet } = refresh(makeWorld());
  const P = sheet.getAttribute('position');
  const yTop = Y_TOP;
  // 上沿 = 水头那一排顶点（细分后是 6 个：3 片 × 2）
  const lipX = Array.from({ length: P.count }, (_, i) => i).filter((i) => Math.abs(P.getY(i) - yTop) < 1e-6).map((i) => P.getX(i)).sort((a, b) => a - b);
  const width = lipX[lipX.length - 1] - lipX[0];
  assert.ok(Math.abs(width - CURTAIN_W) < 0.02, `帘宽 ${CURTAIN_W}·边长（实测 ${width.toFixed(3)}；旧值 0.70 → 收窄，片内 8× 裁切约 3 成）`);
  assert.ok(width < 0.68, '仍不占满整条边（NOTCH_W 0.70 内），两侧留得出暗色墙面');
  const X = sheet.getAttribute('aX');
  const xsV = Array.from({ length: P.count }, (_, i) => X.getX(i));
  assert.ok(Math.abs(Math.min(...xsV) + 1) < 1e-6 && Math.abs(Math.max(...xsV) - 1) < 1e-6, 'aX 覆盖 -1…+1（帘中线两侧）');
  const cols = [...new Set(xsV.map((v) => +v.toFixed(4)))].sort((a, b) => a - b);
  assert.equal(cols.length, 4, `COLS=3 → aX 只有 4 档（实测 ${cols.join('/')}）`);
  const uv = sheet.getAttribute('aUv');
  const u0 = (1 % 7) * 0.37;
  const us = Array.from({ length: P.count }, (_, i) => uv.getX(i));
  const vs = Array.from({ length: P.count }, (_, i) => uv.getY(i));
  assert.ok(Math.abs(Math.min(...us) - u0) < 1e-6, 'u 起点 = (id%7)*0.37（每条帘条纹错开）');
  assert.ok(Math.abs(Math.max(...us) - (u0 + CURTAIN_W)) < 1e-6, 'u 终点 = 起点 + 帘宽（条纹密度不随帘宽变）');
  assert.equal(Math.min(...vs), 0, '上沿 v=0');
  assert.ok(Math.abs(Math.max(...vs) - Y_TOP) < 1e-6, '下沿 v=落差（世界单位，不是 0–1）');
  pass('tongue', `宽 ${width.toFixed(3)}（${CURTAIN_W}×边长）/ aX 4 档 / u ${u0.toFixed(2)}→${(u0 + CURTAIN_W).toFixed(2)}`);
}

// ── ③ 沫带：贴墙根顺边摊开（沿边 2·FOAM_ALONG 倍边长、往外 FOAM_OUT 倍），不是圆片
{
  const { foam, n } = refresh(makeWorld());
  assert.equal(n, 1);
  assert.equal(foam.getAttribute('position').count, 24, '一条沫带 = FSEGS(4) × 6 顶点（r356 起沿弯边分段）');
  const F = foam.getAttribute('position');
  const fc = F.count;
  for (let i = 0; i < fc; i++) assert.ok(Math.abs(F.getY(i) - 0.012) < 1e-6, '沫带贴海面 +0.012（不与水面 z-fight）');
  const xsv = Array.from({ length: fc }, (_, i) => F.getX(i));
  const along = Math.max(...xsv) - Math.min(...xsv);
  assert.ok(Math.abs(along - 2 * FOAM_ALONG) < 0.02, `沿边长 ${(2 * FOAM_ALONG).toFixed(2)}·边长（实测 ${along.toFixed(3)}）`);
  const zs = Array.from({ length: fc }, (_, i) => F.getZ(i));
  const out = Math.max(...zs) - Math.min(...zs);
  assert.ok(Math.abs(out - FOAM_OUT) < 0.02, `往海面一侧摊 ${FOAM_OUT}·边长（实测 ${out.toFixed(3)}）`);
  assert.ok(Math.max(...zs) >= 0.2, '沫带确实伸到墙外的水面一侧（不是只在墙线上）');
  assert.ok(along > CURTAIN_W * 1.5, '沫带明显比帘宽（片内脚口白比水帘宽；r368 帘 0.595 后仍是 1.85×）');
  pass('foam-band', `沿边 ${along.toFixed(2)} / 外摊 ${out.toFixed(2)} / 贴海面 y=0.012`);
}

// ── ④ 只落进「更低且是河 / 海」的邻居：高位非河邻居不挂帘（防把台地边画成瀑布）
{
  const highDry = refresh(makeWorld({ lowerTop: 1, lowerRiver: false }));
  assert.equal(highDry.n, 0, '落差到 1 层高的干地不挂帘（片内瀑布只在河口/海）');
  const midRiver = refresh(makeWorld({ lowerTop: 1, lowerRiver: true }));
  assert.equal(midRiver.n, 1, '落差到下一段河 → 挂帘');
  const P = midRiver.sheet.getAttribute('position');
  const ys = Array.from({ length: P.count }, (_, i) => P.getY(i));
  assert.ok(Math.abs(Math.min(...ys) - (1 * L - 0.06)) < 1e-6, '下沿改落在那段河面（1L），不是海面');
  pass('drop-rule', '高位干地 0 / 下一段河 1（下沿 1L）');
}

// ── ⑤ 轮廓：圆头（HEAD_T）/ 细腰 / 脚口微张；条纹高频低对比；沫带双面（否则背面被剔掉）
{
  const { w } = refresh(makeWorld());
  const f = w.mat.fragmentShader;
  assert.ok(f.includes('mix(vec3(0.62, 0.84, 0.90), vec3(1.0)'), '顶部冷蓝灰 → 纯白');
  assert.ok(f.includes('clamp(t * 0.85 + streak, 0.0, 1.0)'), 't=离顶距离/落差，越往下越白');
  assert.ok(f.includes('mix(0.78, 0.95, t)'), 'α 0.78→0.95');
  assert.ok(f.includes('float halfW(float t)'), '轮廓函数存在');
  assert.ok(f.includes('(0.14 - t) / 0.14'), `圆头段 = 高度 14%（HEAD_T=${HEAD_T}）`);
  assert.ok(f.includes('0.74 * sqrt'), '圆头顶端收成半圆（sqrt 轮廓），不是平口');
  assert.ok(!f.includes('floor(') && !f.includes('fract(vUv'), '不再按列/按行量化（旧 26 列 / 中间版 44 列都会在斜视下贴成棋盘格）');
  assert.ok(f.includes('0.03 * fine + 0.04 * flow'), '只剩 3%/4% 的细竖纹与下移波（片内这一档看不到明显条纹）');
  assert.ok(f.includes('1.0 - smoothstep(prof - 0.16, prof, ax)'), '按 halfW 遮罩 + 16% 软边');
  assert.ok(f.includes('discard'), '轮廓外直接丢弃（不是靠顶点裁）');
  assert.equal(w.foamMat.side, THREE.DoubleSide, '沫带双面：绕序朝下，单面会被整条剔掉');
  assert.ok(w.foamMat.fragmentShader.includes('ragged') && w.foamMat.fragmentShader.includes('along'),
    '沫带边缘碎（沿边噪声）+ 两端收');
  w.visible = false;
  assert.equal(w.group.visible, false, '面板开关整层可见性');
  pass('shader', '圆头/细腰/脚口 + 细竖纹（无块状）+ 遮罩 discard + 双面沫带 + 可见性');
}

console.log(ok.join('\n'));
console.log(`PASS waterfall-curtain ${ok.length} checks`);
