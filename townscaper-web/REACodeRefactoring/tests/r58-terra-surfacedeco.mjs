// 第 58 批 terra · surfacedeco（1181464374839521280 "an additional smaller WFC for surface decorations like windows and doors"）
// 缺口：R 没有原版完整接口（runDeco/validate/permutationCost/townFaceCount/audit…），原版只"数"墙面不切 run，
// 跨格整立面 / 拱门挖洞只在实验页手动开关。补后：原接口逐槽对拍原版；World 上切跨格 run 并用原版求解器整条解；
// enableWorldFacades 一键打开整立面 + 真实拱洞，并实建网格验证。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
const O = await import('../../REACode/src/surfacedeco.js');
const S = await import('../src/build/surfacedeco-api.js');
const NAMES = ['DECO_TILES', 'T', 'pairOk', 'vertOk', 'runDeco', 'validate', 'permutationCost', 'townFaceCount', 'audit'];
assert.deepEqual(NAMES.filter((k) => !(k in S)), [], '原版接口齐全');
assert.deepEqual(S.DECO_TILES, O.DECO_TILES); assert.deepEqual(S.T, O.T);
for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { assert.equal(S.pairOk(a, b), O.pairOk(a, b)); assert.equal(S.vertOk(a, b), O.vertOk(a, b)); }
let same = 0;
for (let seed = 1; seed <= 120; seed++) for (const [w, h] of [[8, 4], [3, 2], [12, 3], [5, 6]]) {
  const a = S.runDeco({ w, h, seed, corners: seed % 2 === 0 }), b = O.runDeco({ w, h, seed, corners: seed % 2 === 0 });
  assert.deepEqual(a.tiles, b.tiles); assert.equal(a.pushes, b.pushes); assert.equal(a.backtracks, b.backtracks); assert.equal(a.violations, 0); assert.equal(S.validate(a), O.validate(b)); same++;
}
assert.deepEqual(S.permutationCost({ cells: 300 }), O.permutationCost({ cells: 300 }));
const strip = (r) => { const { maxMs, totalMs, ...rest } = r; return rest; };
assert.deepEqual(strip(S.audit({ runs: 9 })), strip(O.audit({ runs: 9 })));
// World 侧
const rows = {};
for (const kind of ['quad', 'mixed']) {
  const w = F.world(kind, 'town', 7), vox = F.voxels(w);
  const faces = S.townFaceCount(w, w.grid); assert.deepEqual(faces, O.townFaceCount(w, w.grid));
  const runs = S.worldFacadeRuns(w), deco = S.decorateWorldRuns(w, { runs });
  // 每段墙恰好属于一条 run，槽数守恒
  const segs = new Set(); for (const r of runs) for (const s of r.spans) { const k = s.cell + ':' + s.edge + ':' + s.lo; assert.ok(!segs.has(k)); segs.add(k); }
  assert.equal(deco.stats.fails, 0); assert.equal(deco.stats.violations, 0, '跨格边界也满足原版左右规则');
  const off = F.build(w).r, rep = S.facadeReport(w, new F.MeshWriter());
  assert.deepEqual(F.voxels(w), vox, '不改体素'); assert.equal(w.archCutout, undefined, 'restore 开关');
  rows[kind] = { faces: faces.faces, runsBefore: 0, runsAfter: runs.length, crossCellAfter: deco.stats.crossCell, maxCells: deco.stats.maxCells, boundaryPairs: deco.stats.crossCellPairs,
    buildRunsBefore: off.facadeRuns.length, archHolesBefore: off.archHoles.length, buildRunsAfter: rep.runs, crossCellBuild: rep.crossCellRuns, cornerRuns: rep.cornerRuns, archHolesAfter: rep.archHoles, arch: rep.arch };
  assert.ok(deco.stats.crossCell >= 10 && deco.stats.maxCells >= 3, `${kind} 跨格 run`);
  assert.equal(rows[kind].buildRunsBefore, 0); assert.equal(rows[kind].archHolesBefore, 0);
  assert.ok(rep.crossCellRuns > 0 && rep.failures === 0);
  assert.ok(rep.archHoles > 0 && rep.archHoles === rep.arch, '每个拱门入口都是几何开洞');
}
console.log({ originalParity: same, ...rows });
console.log('PASS r58-terra-surfacedeco');
