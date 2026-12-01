// r62 churchporch 接进共享 buildings：教堂高拱龛按 church-porch MEASURED 比例自创补完
// （3 级台阶 + 2 立柱扶手、后墙错缝石缝、门宽 0.469×龛宽、龛内左亮右暗）。world.churchPorch=false 回到 r56 旧龛。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const { MEASURED, soffitShade } = await import('../src/build/church-porch.js');
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
let n = 0;
for (const kind of ['quad', 'mixed']) {
  const w = F.world(kind, 'town', 7);
  const on = F.build(w, { churchDoors: true }), legacy = F.build(w, { churchDoors: true, churchPorch: false });
  assert.ok(on.r.churchDoors.length >= 1, kind + ' has niches');
  assert.ok(!same(on.m.pos, legacy.m.pos), kind + ': porch changes geometry');
  assert.ok(on.m.pos.length > legacy.m.pos.length, kind + ': porch adds rail / joints');
  for (const [a, b] of on.r.churchDoors.map((x, i) => [x, legacy.r.churchDoors[i]])) {
    assert.equal(a.steps.count, MEASURED.steps); assert.equal(b.steps.count, 2); assert.equal(b.porch, null);
    assert.ok(Math.abs(a.steps.base - b.steps.base) < 1e-12 && a.steps.top === b.steps.top, 'stairs still span quay → niche floor');
    const p = a.porch;
    assert.ok(Math.abs(p.doorOverNiche - MEASURED.doorOverNiche) < 1e-9, 'door/niche ' + p.doorOverNiche);
    assert.ok(a.backWall.doorHalf < a.width / 2 && a.backWall.fanRadius === a.backWall.doorHalf);
    assert.ok(p.courses >= 2 && p.joints >= 4, 'courses ' + p.courses + ' joints ' + p.joints);
    assert.equal(p.soffit[0], 1); assert.ok(Math.abs(p.soffit[1] - soffitShade(1) / soffitShade(0)) < 1e-12 && p.soffit[1] < 0.9, 'right side darker');
    assert.equal(p.rail.posts, MEASURED.railPosts);
    assert.ok(Math.abs(p.rail.height / a.width - MEASURED.railH / MEASURED.nicheW) < 1e-9, 'rail height ratio');
    n++;
  }
  // 不开 churchDoors 时 churchPorch 不影响任何几何
  const off = F.build(w, {}), offP = F.build(w, { churchPorch: false });
  assert.ok(same(off.m.pos, offP.m.pos) && same(off.m.col, offP.m.col), kind + ': porch inert without niches');
}
console.log('PASS r62-church-porch: niches', n, 'steps', MEASURED.steps, 'door/niche', MEASURED.doorOverNiche);
