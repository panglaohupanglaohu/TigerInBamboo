// 第 61 批 · 屋顶瓦带（REACode src/rooftileband.js + src/roofband3d.js → R src/build/roof-band.js，接 buildings.js buildRoofs）
// 1210969316071477248：红顶靠横向分带读出坡向、带间一条近黑墨线。默认开；world.roofBands=false / reaPaint.roofBand=false 关。
// 量：① 关档仍是原单色两三角/边；② 开档坡面总面积（投影 XZ）与关档相同（只切不改轮廓）；
//     ③ 开档出现 ×0.55 墨线层，且墨线面积占比落在 inkFrac/bands*(bands-1) 附近；④ 明度从檐到脊单调上升。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
import { BAND3D, bandCuts, flatMid, ROOF, emitBandedTri } from '../src/build/roof-band.js';

const { L } = F;
function roofTris(w, flags) {
  const old = {}; for (const [k, v] of Object.entries(flags)) { old[k] = w[k]; w[k] = v; }
  const m = new F.MeshWriter(); const out = [];
  const tri = m.tri.bind(m);
  m.tri = (a, b, c, dir, color, s0 = 1, s1 = s0, s2 = s0, ...r) => { out.push({ a, b, c, color, s: [s0, s1, s2] }); return tri(a, b, c, dir, color, s0, s1, s2, ...r); };
  const r = F.buildBuildings(m, w, { L });
  for (const k of Object.keys(flags)) w[k] = old[k];
  return { r, out, verts: m.pos.length / 3 };
}
const areaXZ = (t) => Math.abs((t.b[0] - t.a[0]) * (t.c[2] - t.a[2]) - (t.b[2] - t.a[2]) * (t.c[0] - t.a[0])) / 2;

// 纯函数：切点表 / 平色中点
const cuts = bandCuts();
assert.equal(cuts.filter((c) => c.ink).length, BAND3D.bands - 1, '5 带 → 4 条墨线层');
assert.ok(Math.abs(cuts.at(-1).b - 1) < 1e-12 && cuts[0].a === 0);
const mid = flatMid();
assert.ok(mid[0] > 200 && mid[1] < 110, `平色中点保住饱和度 ${mid}`);
{ // 单三角：切片面积守恒
  const got = []; const t = (a, b, c) => got.push({ a, b, c });
  const n = emitBandedTri(t, [[0, 0, 0], [1, 0, 0], [0.5, 1, 1]], [0, 0, 1], [0, 1, 0], { r: 1, g: 0, b: 0 }, 1);
  assert.ok(n > 5); const A = got.reduce((s, x) => s + areaXZ(x), 0); assert.ok(Math.abs(A - 0.5) < 1e-9, `面积守恒 ${A}`);
}

for (const kind of ['quad', 'mixed']) {
  const w = F.world(kind, 'town', 7);
  const off = roofTris(w, { roofBands: false });
  globalThis.reaPaint = { roofBand: false }; const off2 = roofTris(w, {}); delete globalThis.reaPaint;
  assert.equal(off.verts, off2.verts, 'reaPaint.roofBand=false 与 roofBands=false 同几何');
  const on = roofTris(w, {});
  assert.ok(on.verts > off.verts, `${kind}: 开档三角更多 ${off.verts}→${on.verts}`);
  const bs = on.r.roofStats.bands; assert.ok(bs.cells > 20 && bs.tris > bs.cells * 4, `${kind}: 瓦带账 ${JSON.stringify(bs)}`);
  assert.equal(off.r.roofStats.bands.cells, 0);
  // 非屋顶三角逐条相同：按顺序剔除开档里多出的屋顶切片后总面积相同
  const onArea = on.out.reduce((s, t) => s + areaXZ(t), 0), offArea = off.out.reduce((s, t) => s + areaXZ(t), 0);
  assert.ok(Math.abs(onArea - offArea) / offArea < 1e-6, `${kind}: 投影面积守恒 ${offArea.toFixed(4)} vs ${onArea.toFixed(4)}`);
  // 墨线层：明度 ≤ 0.96*1.04*0.55+eps 的三角
  // 坡面切片：只看「开档新增」的颜色+朝上法线；墨线层明度 ∈ [0.96·0.86·0.55, 1.04·1.04·0.55]
  const up = (t) => { const ux = t.b[0] - t.a[0], uy = t.b[1] - t.a[1], uz = t.b[2] - t.a[2], vx = t.c[0] - t.a[0], vy = t.c[1] - t.a[1], vz = t.c[2] - t.a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; return Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1); };
  const inkS = (s) => s >= 0.96 * 0.86 * 0.55 - 1e-6 && s <= 1.04 * 1.04 * 0.55 + 1e-6;
  const roofCols = new Set(on.out.filter((t) => inkS(t.s[0]) && up(t) > 0.3).map((t) => t.color));
  const roofOn = on.out.filter((t) => roofCols.has(t.color) && up(t) > 0.3 && t.s[0] === t.s[1] && t.s[1] === t.s[2] && (inkS(t.s[0]) || t.s[0] >= 0.96 * 0.86 - 1e-6));
  const ink = roofOn.filter((t) => inkS(t.s[0])), inkA = ink.reduce((s, t) => s + areaXZ(t), 0), allA = roofOn.reduce((s, t) => s + areaXZ(t), 0);
  const frac = inkA / allA;
  console.log(`${kind}: verts ${off.verts}→${on.verts} (+${((on.verts / off.verts - 1) * 100).toFixed(1)}%) bands=${JSON.stringify(bs)} inkArea=${(frac * 100).toFixed(2)}%`);
  assert.ok(frac > 0.01 && frac < 0.12, `${kind}: 墨线面积占比 ${frac}`);
  // 明度随高度单调：非墨线切片按 y 均值分两半，上半平均明度更高
  const plain = roofOn.filter((t) => !inkS(t.s[0])).map((t) => ({ y: (t.a[1] + t.b[1] + t.c[1]) / 3, s: t.s[0] }));
  plain.sort((a, b) => a.y - b.y); const h = plain.length >> 1;
  const avg = (a) => a.reduce((s, x) => s + x.s, 0) / a.length;
  assert.ok(avg(plain.slice(h)) > avg(plain.slice(0, h)), '脊亮檐暗');
}
console.log('r61-roof-band PASS');
