// 逐格贴花 boil（decal-field.js）纯算法测试。来源：1427721874490933250（每帧微抖贴花 = claymation 手感；格边不 pad 会看到接缝）。
import assert from 'node:assert/strict';
import { DecalField, stampMask, boil, seamStep, tileSeam, coverPct, audit, hexRgb, mulberry32 } from '../src/core/decal-field.js';

assert.deepEqual(hexRgb('#d8d27a'), [216, 210, 122]);
const r1 = mulberry32(5), r2 = mulberry32(5);
for (let i = 0; i < 5; i++) assert.equal(r1(), r2());

// 笔刷：中心实、角落空；edge 越低边越软（半透明像素越多）
const hard = stampMask(64, { edge: 0.95 }), soft = stampMask(64, { edge: 0.2 });
assert.ok(hard[32 * 64 + 32] > 0.9 && hard[0] < 0.05);
const partial = (m) => m.reduce((n, v) => n + (v > 0.05 && v < 0.95 ? 1 : 0), 0);
assert.ok(partial(soft) > partial(hard) * 1.5, `软边半透明像素 ${partial(soft)} vs 硬边 ${partial(hard)}`);
const lob = stampMask(64, { shape: 'lobes' });
assert.ok(lob.every((v) => v >= 0 && v <= 1));

// 场：每帧加 rate 张；maxDecals 淘汰最老；贴花存格内相对坐标 u,v ∈ [0,1]
const f = new DecalField({ cols: 4, rows: 3, tilePx: 32, rate: 5, maxDecals: 40 });
for (let i = 0; i < 20; i++) f.step();
assert.equal(f.frame, 20);
assert.equal(f.decals.length, 40);
assert.equal(f.addedTotal, 100);
for (const d of f.decals) { assert.ok(d.u >= 0 && d.u <= 1 && d.v >= 0 && d.v <= 1); assert.ok(d.cx < 4 && d.cz < 3); }

// 软件渲染确定性：同种子同帧 → 逐字节一致；out 复用缓冲
const mk = () => { const g = new DecalField({ cols: 4, rows: 3, tilePx: 32, rate: 4 }); for (let i = 0; i < 6; i++) g.step(); return g; };
const A = mk().renderToBuffer({ pad: 2 }), B = mk().renderToBuffer({ pad: 2 });
assert.deepEqual(A.data, B.data);
const reuse = mk(); const buf = reuse.renderToBuffer(); assert.equal(reuse.renderToBuffer({ out: buf }), buf);
assert.equal(boil(A, B).mean, 0);
// 空场 = 纯背景，覆盖率 0
assert.equal(coverPct(new DecalField({ cols: 2, rows: 2, tilePx: 16 }).renderToBuffer()), 0);

// pad=0 时贴花不越出自己的格
const one = new DecalField({ cols: 3, rows: 1, tilePx: 32, rate: 0, background: '#000000', palette: ['#ffffff'] });
one.decals.push({ cx: 1, cz: 0, u: 0.95, v: 0.5, rot: 0.3, size: 40, alpha: 1, color: '#ffffff', seed: 0 });
const clipped = one.renderToBuffer({ pad: 0 }), bled = one.renderToBuffer({ pad: 2 });
const lit = (img, x0, x1) => { let n = 0; for (let y = 0; y < 32; y++) for (let x = x0; x < x1; x++) if (img.data[(y * 96 + x) * 4] > 10) n++; return n; };
assert.equal(lit(clipped, 64, 96), 0, 'pad=0 裁在格内');
assert.ok(lit(bled, 64, 96) > 0, 'pad>0 出血到邻格');

// 完整量测：boil 非零（每帧都在动）；不 pad 的接缝梯度比 pad 的高出数倍；铺满一部分地面
const au = audit({ frames: 12 });
assert.equal(au.backend, 'buffer');
assert.equal(au.frames, 12);
assert.ok(au.boilMovedPct > 1, `boil ${au.boilMovedPct.toFixed(2)}%`);
assert.ok(au.boilSeries.every((x) => x > 0));
assert.ok(au.seamRaw.ratio > 3 * au.seamPadded.ratio, `接缝 raw ${au.seamRaw.ratio.toFixed(2)} vs padded ${au.seamPadded.ratio.toFixed(2)}`);
assert.ok(au.seamPadded.ratio < 3, 'pad 后接缝基本看不见');
assert.ok(au.coverPct > 10 && au.coverPct < 90, `覆盖 ${au.coverPct.toFixed(1)}%`);
// jitter=0 → 只加新贴花，旧的不动：boil 明显变小
const still = audit({ frames: 12, jitter: 0 });
assert.ok(still.boilMovedPct < au.boilMovedPct, `无抖动 boil ${still.boilMovedPct.toFixed(2)}% < 有抖动 ${au.boilMovedPct.toFixed(2)}%`);
assert.ok(seamStep(A, { tilePx: 32, cols: 4 }).ratio > 0);
// 第 58 批：显示层 16×16 格整图 RepeatWrapping 重复——不取模时图边贴花被裁，重复处出一条线；
// wrap=true 周期边界后，平铺边界两侧像素差与内部相邻像素差同级（1427721874490933250 "padding for the seams"）
const tiled = [];
for (const seed of [1427721, 7, 99]) {
  const tf = new DecalField({ cols: 16, rows: 16, tilePx: 16, stampSize: 24, scale: 0.55, maxDecals: 900, seed });
  for (let i = 0; i < 100; i++) tf.step();
  const raw = tileSeam(tf.renderToBuffer({ pad: 2 })), wr = tileSeam(tf.renderToBuffer({ pad: 2, wrap: true }));
  assert.ok(raw.ratio > 4, `不取模：重复处差/内部差 ${raw.ratio.toFixed(2)} 明显可见`);
  assert.ok(wr.ratio < 1.5, `周期平铺：重复处差/内部差 ${wr.ratio.toFixed(2)} 与内部同级`);
  assert.ok(Math.abs(wr.innerDiff - raw.innerDiff) / raw.innerDiff < 0.15, '内部纹理统计不变');
  tiled.push(`${raw.ratio.toFixed(1)}→${wr.ratio.toFixed(2)}`);
}
// wrap 不改默认路径：缺省调用与显式 wrap:false 逐像素一致
{
  const tf = new DecalField({ cols: 4, rows: 4, tilePx: 16, seed: 3 }); for (let i = 0; i < 5; i++) tf.step();
  assert.deepEqual(tf.renderToBuffer({ pad: 2 }).data, tf.renderToBuffer({ pad: 2, wrap: false }).data);
}
console.log(`✓ decal-field：平铺接缝 ${tiled.join(' / ')}；`);
console.log(`✓ decal-field：笔刷软硬 / 上限淘汰 / 确定性 / 格内裁剪 / boil ${au.boilMovedPct.toFixed(1)}% / 接缝 ${au.seamRaw.ratio.toFixed(1)}→${au.seamPadded.ratio.toFixed(1)}`);
