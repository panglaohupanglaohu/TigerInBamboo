// 第 58 批 terra · spheretown 宽高原（1769641473895432220「a 'mushrooming' issue where tall mountains get weirdly wide」）
// 缺口：'shape' 求解器把整片高原绕质心测地缩放，张角 > ~70° 的宽高原（默认星球 1、2 层大陆几乎环球）
//   原样不缩、标 unresolved → 整片蘑菇化。补后：wide:'taper' 岸墙按倾斜上限收分 + 内部调和延拓（planet-taper.js）。
import assert from 'node:assert/strict';
import { buildSphere, buildPlanet, cornerPositions, relaxConflictReport, mushroomRatio } from '../src/sphere/planet.js';
import { planetWorld, planetHouses } from '../src/sphere/planet-town.js';
const rows = {};
const check = (name, planet, { mushDrop, sizeDrop }) => {
  const off = cornerPositions(planet, { relax: false }), before = cornerPositions(planet, { solver: 'shape' }), after = cornerPositions(planet, { solver: 'shape', wide: 'taper' });
  const rb = relaxConflictReport(planet, before), ra = relaxConflictReport(planet, after);
  const mo = mushroomRatio(planet, off), mb = mushroomRatio(planet, before), ma = mushroomRatio(planet, after);
  rows[name] = { mushroom: { radial: +mo.toFixed(3), before: +mb.toFixed(3), after: +ma.toFixed(3) }, sizeErrMean: [+rb.sizeErrMean.toFixed(3), +ra.sizeErrMean.toFixed(3)], topSizeErr: [+rb.topSizeErrMean.toFixed(3), +ra.topSizeErrMean.toFixed(3)],
    unresolved: [rb.unresolved, ra.unresolved], lean: [+rb.leanMaxDeg.toFixed(1), +ra.leanMaxDeg.toFixed(1)], folded: [rb.folded, ra.folded], shapeErr: [+rb.shapeErrMean.toFixed(4), +ra.shapeErrMean.toFixed(4)], shapeErrMax: +ra.shapeErrMax.toFixed(3) };
  assert.ok(rb.unresolved > 0, `${name}: 补前确有宽高原被放弃`);
  assert.equal(ra.unresolved, 0, `${name}: 补后没有放弃的宽高原`);
  assert.ok((ma - 1) < (mb - 1) * (1 - mushDrop), `${name}: 蘑菇化超额下降 ≥ ${mushDrop * 100}%（${(mb - 1).toFixed(3)} → ${(ma - 1).toFixed(3)}）`);
  assert.ok(ra.sizeErrMean < rb.sizeErrMean * (1 - sizeDrop), `${name}: 平均大小误差下降`);
  assert.ok(ra.leanMaxDeg <= 30 + 1e-6, '墙倾斜上限仍然生效'); assert.ok(ra.leanMaxDeg >= 0.9 * 30, `第 59 批：倾斜已贴近几何下界（≥90% 上限）${ra.leanMaxDeg}`); assert.equal(ra.folded, 0, '无翻折');
  assert.ok(ra.shapeErrMax < 0.5 && ra.shapeErrMean < 0.08, '收分的形状代价有界');
  for (let l = 0; l <= Math.max(...planet.H); l++) for (let k = 0; k < planet.corners.length; k += 41) assert.ok(Math.abs(Math.hypot(...after(k, l)) - (planet.R + l * planet.L)) < 1e-9, '每层角点仍在该层球面上');
  return { before, after };
};
const s900 = buildSphere({ n: 900, seed: 3 }), p900 = buildPlanet(s900);
check('n900·L.32', p900, { mushDrop: 0.45, sizeDrop: 0.3 });
check('n900·L.16', buildPlanet(s900, { L: 0.16 }), { mushDrop: 0.6, sizeDrop: 0.4 });
check('n900·seed7', buildPlanet(buildSphere({ n: 900, seed: 7 }), { seed: 7 }), { mushDrop: 0.3, sizeDrop: 0.25 });
const p2500 = buildPlanet(buildSphere({ n: 2500, seed: 3 }), { L: 0.16 });
check('n2500·L.16', p2500, { mushDrop: 0.4, sizeDrop: 0.25 });
// 向后兼容：默认 wide:'none' 与旧结果逐点相同；非法值拒绝；孤立格不受影响
const a = cornerPositions(p900, { solver: 'shape' }), b = cornerPositions(p900, { solver: 'shape', wide: 'none' });
for (let k = 0; k < p900.corners.length; k += 7) for (let l = 0; l <= 6; l++) assert.deepEqual(a(k, l), b(k, l));
assert.throws(() => cornerPositions(p900, { solver: 'shape', wide: 'x' }));
const id = p900.H.indexOf(Math.max(...p900.H)), lone = (w) => cornerPositions(p900, { solver: 'shape', moduleCells: [id], wide: w });
assert.deepEqual(p900.cells[id].ring.map((k) => lone('taper')(k, 6)), p900.cells[id].ring.map((k) => lone('none')(k, 6)), '窄高原 / 孤立格仍走相似缩放');
// 带房子的球面 World 同样能用
const pw = planetWorld(p2500), h = planetHouses(pw, p2500, { solver: 'shape', wide: 'taper', density: .5, seed: 5 });
assert.ok(h.placed.length > 0 && h.position.every(Number.isFinite));
rows.houses = h.placed.length;
console.log(JSON.stringify(rows));
console.log('PASS r58-terra-spheretown');
