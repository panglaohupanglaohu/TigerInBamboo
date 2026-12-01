// R57 build 组：italianwires（意式晾衣/电线：两股线、一跨 41px 垂 2px = sagRatio 0.049，股距近端 2px 张到远端 4px，挂一个小牌）。
import assert from 'node:assert/strict';
import * as IW from '../src/life/italian-wires.js';
import { CAPS } from '../src/capabilities/r57-build.js';
import { blankWorld, cellNear, testWorld, runLayer } from './r57-build-helpers.mjs';

// 抛物线：中点正好垂 sag，两端不垂。
const s = IW.strand({ a: [0, 0], b: [100, 0], sag: 5, n: 24 });
const pts = s.pts ?? s;
assert.equal(pts[0][1], 0);
assert.ok(Math.abs(pts[pts.length - 1][1]) < 1e-9);
assert.ok(Math.abs(pts[12][1] - 5) < 1e-9, '中点垂度 = sag');

const sp = IW.makeSpan({ a: [0, 0], b: [41, 0] });
assert.equal(sp.lines.length, IW.MEASURED.strands);
assert.ok(Math.abs(sp.sag / sp.span - IW.MEASURED.sagRatio) < 1e-9);
const L0 = sp.lines[0].pts, L1 = sp.lines[1].pts;
const gapNear = Math.abs(L1[0][1] - L0[0][1]), gapFar = Math.abs(L1[L1.length - 1][1] - L0[L0.length - 1][1]);
assert.ok(Math.abs(gapNear - IW.MEASURED.sep0) < 0.01 && Math.abs(gapFar - IW.MEASURED.sep1) < 0.01, `股距 ${gapNear}→${gapFar}`);

// World：两座 4 层塔隔约 1 个世界单位的水（≈两格），走一跨。
const w = blankWorld(8), a = cellNear(w, 0, 0), b = cellNear(w, a.cx, a.cz + 1);
for (const c of [a, b]) { w.setSolid(c, 1, true, { rock: true }); for (let lv = 2; lv <= 4; lv++) w.setSolid(c, lv, true); }
const spans = IW.worldWireSpans(w);
assert.equal(spans.length, 1, '同一对楼只留一跨');
const z = spans[0];
assert.ok(Math.abs(z.sag / z.span - IW.MEASURED.sagRatio) < 1e-6);
assert.equal(z.strands.length, 2);
const mid = z.strands[0][Math.floor(z.strands[0].length / 2)];
assert.ok(mid[1] < z.route.A[1], '中段比挂点低');

const tw = testWorld();
assert.ok(CAPS.find((c) => c.meta.id === 'build.italian-wires').match(tw, {}, {}).length >= 1);
const { layer, meshes } = await runLayer('italian-wires', w, 5);
assert.equal(layer.count, 1);
assert.ok(meshes.length >= 1);
layer.dispose();
console.log('italian-wires ok', { span: +z.span.toFixed(3), sag: +z.sag.toFixed(4) });
