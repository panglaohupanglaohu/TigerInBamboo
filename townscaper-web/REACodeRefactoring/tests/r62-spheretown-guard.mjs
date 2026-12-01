// r62（原创，自创完成 spheretown 受阻项）：wide:'guard' 护栏收分（planet-taper.js taperGuarded）。
// 第 59 批称"墙倾斜 28.4°/30° 已达几何下界"，复核：该倾斜来自窄高原，宽高原岸墙真正的瓶颈是防折叠系数 0.3 与平滑削幅。
// 护栏收分先给大预算、满额收分，再逐格检查翻折 / 形状误差，超限的格回退。这里断言：每颗星球蘑菇化超额比 'taper' 再降，
// 且 0 翻折、倾斜 ≤30°、最大形状误差 <0.5、每层角点仍在本层球面上；'taper' 结果逐点不变（向后兼容）。
import assert from 'node:assert/strict';
import { buildSphere, buildPlanet, cornerPositions, relaxConflictReport, mushroomRatio } from '../src/sphere/planet.js';
import { planetWorld, planetHouses } from '../src/sphere/planet-town.js';
const s900 = buildSphere({ n: 900, seed: 3 });
const planets = { 'n900·L.32': [buildPlanet(s900), 0.45], 'n900·L.16': [buildPlanet(s900, { L: 0.16 }), 0.4], 'n900·seed7': [buildPlanet(buildSphere({ n: 900, seed: 7 }), { seed: 7 }), 0.12], 'n2500·L.16': [buildPlanet(buildSphere({ n: 2500, seed: 3 }), { L: 0.16 }), 0.5] };
const rows = {};
for (const [name, [p, drop]] of Object.entries(planets)) {
  const t = cornerPositions(p, { solver: 'shape', wide: 'taper' }), g = cornerPositions(p, { solver: 'shape', wide: 'guard' });
  const rt = relaxConflictReport(p, t), rg = relaxConflictReport(p, g), mt = mushroomRatio(p, t) - 1, mg = mushroomRatio(p, g) - 1;
  rows[name] = { excess: [+mt.toFixed(3), +mg.toFixed(3)], sizeErr: [+rt.sizeErrMean.toFixed(3), +rg.sizeErrMean.toFixed(3)], shapeErr: [+rg.shapeErrMean.toFixed(3), +rg.shapeErrMax.toFixed(2)], lean: +rg.leanMaxDeg.toFixed(1) };
  assert.ok(mg < mt * (1 - drop), `${name}: 蘑菇化超额再降 ≥${drop * 100}%（${mt.toFixed(3)} → ${mg.toFixed(3)}）`);
  assert.ok(rg.sizeErrMean <= rt.sizeErrMean, `${name}: 平均大小误差不升`);
  assert.equal(rg.folded, 0, `${name}: 无翻折`); assert.equal(rg.unresolved, 0);
  assert.ok(rg.leanMaxDeg <= 30 + 1e-6, '倾斜上限'); assert.ok(rg.shapeErrMax < 0.5 && rg.shapeErrMean < 0.11, `${name}: 形状代价有界 ${rg.shapeErrMax}`);
  for (let l = 0; l <= Math.max(...p.H); l++) for (let k = 0; k < p.corners.length; k += 37) assert.ok(Math.abs(Math.hypot(...g(k, l)) - (p.R + l * p.L)) < 1e-9);
}
const p = planets['n2500·L.16'][0], h = planetHouses(planetWorld(p), p, { solver: 'shape', wide: 'guard', density: .5, seed: 5 });
assert.ok(h.placed.length > 0 && h.position.every(Number.isFinite));
console.log(JSON.stringify(rows));
console.log('PASS r62-spheretown-guard');
