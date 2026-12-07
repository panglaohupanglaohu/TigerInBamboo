// 物件差异与色表调色已从工坊内联代码下沉到 REACodeRefactoring/src/core（object-variety.js / palette-ops.js）。
// 本测试冻结下沉前的内联实现，随机布局/材质上逐位比对，保证"落点模块"与原工坊输出一致。
import test from 'node:test';
import assert from 'node:assert/strict';
import { stableHash01, scaleVariety, yawVariety, relaxDiscs } from '../../townscaper-web/REACodeRefactoring/src/core/object-variety.js';
import { hex2rgb, rgb2hex, rgb2hsl, hsl2rgb, unifyPalette, toneShift, nearestPaletteMix } from '../../townscaper-web/REACodeRefactoring/src/core/palette-ops.js';
import { OBJECT_CAPABILITIES } from '../src/system-workshop/object/capabilities.js';
import { GSCENE_CAPABILITIES } from '../src/system-workshop/gscene/capabilities.js';

const rnd = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
const hexOf = (r) => '#' + [r(), r(), r()].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

// —— 冻结的旧内联实现（object/capabilities.js、gscene/capabilities.js 下沉前）——
const oldHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 100000) / 100000; };
function oldRelax(items, maxMove) {
  const pos = new Map(items.map((r) => [r.id, [r.x, r.z]])), start = new Map(items.map((r) => [r.id, [r.x, r.z]]));
  for (let it = 0; it < 24; it++) for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j]; if (a.hidden || b.hidden) continue;
    const pa = pos.get(a.id), pb = pos.get(b.id), want = (a.r + b.r) * 0.82;
    let dx = pb[0] - pa[0], dz = pb[1] - pa[1], d = Math.hypot(dx, dz); if (d >= want) continue;
    if (d < 1e-6) { dx = oldHash(a.id + b.id) - 0.5; dz = 0.5 - oldHash(b.id + a.id); d = Math.hypot(dx, dz); }
    const push = (want - d) / 2, ma = a.movable, mb = b.movable; if (!ma && !mb) continue;
    const ka = ma ? (mb ? 1 : 2) : 0, kb = mb ? (ma ? 1 : 2) : 0;
    pa[0] -= dx / d * push * ka; pa[1] -= dz / d * push * ka; pb[0] += dx / d * push * kb; pb[1] += dz / d * push * kb;
    for (const [r, q] of [[a, pa], [b, pb]]) { const s = start.get(r.id), m = Math.hypot(q[0] - s[0], q[1] - s[1]); if (m > maxMove) { q[0] = s[0] + (q[0] - s[0]) * maxMove / m; q[1] = s[1] + (q[1] - s[1]) * maxMove / m; } }
  }
  return pos;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function oldUnify(M, p) {
  const pts = M.map((m) => ({ id: m.id, c: hex2rgb(m.color), w: Math.max(1, m.uses) })), k = Math.min(p.colors, pts.length);
  let cent = [...pts].sort((a, b) => b.w - a.w || a.id.localeCompare(b.id)).slice(0, k).map((x) => x.c.slice()), lab = [];
  for (let it = 0; it < 12; it++) {
    lab = pts.map((x) => { let bi = 0, bd = 9; cent.forEach((c, i) => { const d = dist(x.c, c); if (d < bd) { bd = d; bi = i; } }); return bi; });
    cent = cent.map((c, i) => { const mem = pts.filter((_, j) => lab[j] === i); const W = mem.reduce((a, x) => a + x.w, 0); return W ? [0, 1, 2].map((d) => mem.reduce((a, x) => a + x.c[d] * x.w, 0) / W) : c; });
  }
  const colors = {}; pts.forEach((x, j) => { colors[x.id] = rgb2hex(mix(x.c, cent[lab[j]], p.strength)); });
  return { colors, note: `${k} 个主色：${cent.map(rgb2hex).join(' ')}` };
}

test('object-variety：哈希/尺寸/朝向/松弛与旧内联实现逐位一致', () => {
  for (const seed of [1, 7, 42, 99]) {
    const r = rnd(seed);
    const items = Array.from({ length: 22 }, (_, i) => ({ id: 'o' + i, x: +(r() * 5).toFixed(2), z: +(r() * 5).toFixed(2), r: 0.3 + r() * 0.5, hidden: i === 9, movable: i % 4 !== 0 }));
    items.push({ ...items[3], id: 'dup' });
    for (const it of items) {
      assert.equal(stableHash01(it.id), oldHash(it.id));
      assert.equal(scaleVariety(it.id, 0.2), +(1 + 0.2 * (oldHash(it.id + ':s') * 2 - 1)).toFixed(3));
      assert.equal(yawVariety(it.id, 0.5, 90), +(0.5 + (oldHash(it.id + ':r') - 0.5) * 2 * 90 * Math.PI / 180).toFixed(4));
    }
    for (const maxMove of [0.1, 0.35, 1]) assert.deepEqual([...relaxDiscs(items, { maxMove })], [...oldRelax(items, maxMove)]);
  }
});

test('palette-ops：主色归并/色调/风格包与旧内联实现逐位一致', () => {
  const r = rnd(5);
  for (let n = 0; n < 6; n++) {
    const M = Array.from({ length: 5 + n * 3 }, (_, i) => ({ id: 'm' + i, color: hexOf(r), uses: Math.floor(r() * 9) }));
    for (const colors of [3, 6, 12]) {
      const p = { colors, strength: 0.6 }, a = unifyPalette(M, p), b = oldUnify(M, p);
      assert.deepEqual(a.colors, b.colors); assert.equal(`${a.k} 个主色：${a.centers.join(' ')}`, b.note);
    }
    const pal = Array.from({ length: 7 }, () => [r(), r(), r()]);
    for (const m of M) {
      const [h, s, l] = rgb2hsl(hex2rgb(m.color));
      assert.equal(toneShift(m.color, { hue: 25, sat: 1.3, light: -0.05 }), rgb2hex(hsl2rgb([(h + 25 / 360 + 1) % 1, Math.min(1, s * 1.3), Math.max(0, Math.min(1, l - 0.05))])));
      const c = hex2rgb(m.color); let best = pal[0], bd = 9; for (const q of pal) { const d = dist(c, q); if (d < bd) { bd = d; best = q; } }
      assert.equal(nearestPaletteMix(m.color, pal, 0.5), rgb2hex(mix(c, best, 0.5)));
    }
  }
});

test('工坊能力登记落点模块（成熟度③真实调用）', () => {
  const caps = [...OBJECT_CAPABILITIES, ...GSCENE_CAPABILITIES].map((c) => c.meta);
  for (const id of ['object.scale-variety', 'object.yaw-variety', 'object.spacing-relax']) assert.ok(caps.find((m) => m.id === id).modules.includes('src/core/object-variety.js'), id);
  for (const id of ['scene.palette-unify', 'scene.tone', 'scene.style-pack']) assert.ok(caps.find((m) => m.id === id).modules.includes('src/core/palette-ops.js'), id);
});
