// 第 58 批 c2：原版 lightingcache.js（931196707236392960 共享体素场；1168571866405097472「reprojected to a texture at each
// change. That texture is then blurred」）→ R src/light/lighting-cache.js（多集合增量缓存 + reblurRect）
// 与 src/light/field-cache.js（主场景单 World 分层场缓存，tests/ao-field-cache.mjs 已证）。
// 本测试：同一串编辑，R LightingCache 与原版 LightingCache 每一步 mode / dirty / 场四通道逐值相同，且与全量重建一致。
import { loadThree } from './r57-build-helpers.mjs';
import { orig, ok, eq, done } from './r58-c2-helpers.mjs';
await loadThree();
const O = await orig('lightingcache');
const R = await import('../src/light/lighting-cache.js');
const { buildVoxelField } = await import('../src/light/voxel-light.js');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');

const grid = decorateCells(buildQuadGrid({ radius: 9, hexSize: 1 }));
const mkWorld = () => { const w = new World(grid); generateTerrain(w, { seed: 3 }); let b = 0;
  for (const c of grid.cells) { const t = w.top(c); if (t >= 1 && t <= 2 && c.id % 11 === 0 && b < 12) { w.setSolid(c, t + 1, true); w.setSolid(c, t + 2, true); w.color[c.id] = c.id % 6; b++; } } return w; };
const PAL = [{ r: .9, g: .85, b: .8 }, { r: .8, g: .3, b: .25 }, { r: .3, g: .5, b: .8 }, { r: .9, g: .8, b: .3 }, { r: .4, g: .7, b: .4 }, { r: .7, g: .5, b: .8 }];
const opts = { grid, levelHeight: 0.5, res: 0.12, pad: 0.9, blurRadius: 3, blurPasses: 2 };
const wR = mkWorld(), wO = mkWorld();
const colorOfFor = (w) => (c, lv) => (w.isRock(c, lv) ? { r: .55, g: .55, b: .5 } : PAL[((w.color[c.id] | 0) % 6 + 6) % 6]);
// 第二个集合：一座漂在 y=1.5 的小块（只给 12 格子集），检验 sets / y 偏移 / cells 子集
const sub = grid.cells.filter((c) => Math.hypot(c.cx - 2, c.cz + 1) < 1.6);
const mkFloat = () => { const w = new World(grid); for (const c of sub) w.setSolid(c, 1, true); return w; };
const fR = mkFloat(), fO = mkFloat();
const setsR = () => [{ world: wR, colorOf: colorOfFor(wR) }, { world: fR, colorOf: () => PAL[2], y: 1.5, cells: sub }];
const setsO = () => [{ town: wO, colorOf: colorOfFor(wO) }, { town: fO, colorOf: () => PAL[2], y: 1.5, cells: sub }];
const cR = new R.LightingCache({ ...opts, restampNeighbours: false }), cO = new O.LightingCache(opts);
// R 默认（restampNeighbours 开）：每步与全量 buildVoxelField 逐纹素比；原版同步记录它与全量的差
const cX = new R.LightingCache(opts), wX = mkWorld(), fX = mkFloat();
const setsX = () => [{ world: wX, colorOf: colorOfFor(wX) }, { world: fX, colorOf: () => PAL[2], y: 1.5, cells: sub }];
const diffFull = (field, sets) => { const ref = buildVoxelField({ ...opts, sets }); let m = 0, bad = 0;
  for (const k of ['occ', 'cr', 'cg', 'cb']) for (let i = 0; i < ref[k].length; i++) { const d = Math.abs(ref[k][i] - field[k][i]); if (d > m) m = d; if (d > 1e-6) bad++; } return { max: m, bad }; };
const origGap = [];
const same = (a, b, msg) => { for (const k of ['occ', 'cr', 'cg', 'cb']) { const x = a.field[k], y = b.field[k]; let bad = 0; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) bad++; eq([x.length, bad], [y.length, 0], `${msg}：${k} 逐值相同`); } eq([a.mode, a.dirty], [b.mode, b.dirty], `${msg}：mode/dirty = ${b.mode}/${b.dirty}`); };
const step = (msg, edit, wantMode) => { if (edit) { edit(wR, fR); edit(wO, fO); edit(wX, fX); } const a = cR.update(setsR()), b = cO.update(setsO()); same(a, b, msg); eq(a.mode, wantMode, msg + ' 模式 ' + wantMode);
  const x = cX.update(setsX()); eq(x.mode, wantMode, msg + '（R 默认）模式');
  const dx = diffFull(x.field, setsX()); ok(dx.max < 1e-6, `${msg}（R 默认）与全量重建逐纹素一致 max=${dx.max}`);
  origGap.push([msg, diffFull(b.field, setsO())]); return a; };

const first = step('首建', null, 'full');
ok(first.field.voxels > 500 && first.field.raw, '首建留底片 voxels=' + first.field.voxels);
step('无改动', null, 'clean');
const inner = grid.cells.filter((c) => wR.top(c) >= 2 && wR.isBuilt(c, wR.top(c)));
ok(inner.length >= 4, "建筑格 " + inner.length);
const peak = Math.max(...grid.cells.map((c) => wR.top(c)));
step('改一格颜色', (w) => { w.color[inner[0].id] = (w.color[inner[0].id] + 1) % 6; }, 'dirty');
step('一格加高一层（不越 maxLevel）', (w) => { const c = inner.find((x) => wR.top(x) < peak - 1) || inner[1]; w.setSolid(c, w.top(c) + 1, true); }, 'dirty');
step('一格削掉顶层（变矮擦干净）', (w) => { const c = inner[2]; w.setSolid(c, w.top(c), false); }, 'dirty');
step('漂浮集合加一格', (w, f) => { f.setSolid(sub[0], 2, true); }, 'dirty');
const v = cR.verifyAgainstFull(setsR());
eq([v.maxOccDiff, v.maxColourDiff], [0, 0], '增量场与全量重建逐采样一致 ' + JSON.stringify(v));
eq(v, cO.verifyAgainstFull(setsO()), 'verifyAgainstFull 与原版同值');
// 集合里少一格（cells 子集缩小）：旧体素要擦掉
const sub2 = sub.slice(1);
{ const a = cR.update([setsR()[0], { ...setsR()[1], cells: sub2 }]), b = cO.update([setsO()[0], { ...setsO()[1], cells: sub2 }]);
  same(a, b, '集合退出一格'); eq(a.mode, 'dirty', '退出格走增量');
  const xs = [setsX()[0], { ...setsX()[1], cells: sub2 }], x = cX.update(xs); eq(x.mode, 'dirty', '（R 默认）退出格走增量');
  const dx = diffFull(x.field, xs); ok(dx.max < 1e-6, '（R 默认）退出格后与全量重建逐纹素一致 max=' + dx.max);
  origGap.push(['集合退出一格', diffFull(b.field, [setsO()[0], { ...setsO()[1], cells: sub2 }])]); }
const gaps = origGap.filter(([, d]) => d.bad > 0);
console.log('原版（= R restampNeighbours:false）增量场与全量重建有差的步骤：', gaps.map(([m, d]) => `${m} max=${d.max.toFixed(4)} bad=${d.bad}`).join('；') || '无');
ok(gaps.length > 0, '原版边界纹素缺口可复现（R 默认已补）');
// 越界（包围盒 / 层数变了）回退全量
step('越过 maxLevel → 全量', (w) => { const c = inner[3]; w.setSolid(c, peak + 2, true); }, 'full');
// 脏格 > 35% → 全量
// 包围盒内的水格全填一层（包围盒不动），脏格超过 35%
const land = grid.cells.filter((c) => wR.top(c)), bx = [Math.min(...land.flatMap((c) => c.pts.map((p) => p.x))), Math.max(...land.flatMap((c) => c.pts.map((p) => p.x)))], bz = [Math.min(...land.flatMap((c) => c.pts.map((p) => p.z))), Math.max(...land.flatMap((c) => c.pts.map((p) => p.z)))];
const fillable = grid.cells.filter((c) => !wR.top(c) && c.pts.every((p) => p.x >= bx[0] && p.x <= bx[1] && p.z >= bz[0] && p.z <= bz[1]));
ok((fillable.length + land.length) > 0.35 * (grid.cells.length + sub.length), `可填水格 ${fillable.length}`);
step('大面积填水（脏格 > 35%）→ 全量', (w) => { for (const c of fillable) w.setSolid(c, 1, true); for (const c of land) if (w.top(c) < peak) w.setSolid(c, w.top(c) + 1, true); }, 'full');
// reblurRect：单独对一块矩形重模糊 = 全量模糊
{ const f = buildVoxelField({ ...opts, sets: setsR(), keepRaw: true }); const g = buildVoxelField({ ...opts, sets: setsR(), keepRaw: true });
  const r = R.reblurRect(f, { i0: 10, i1: 30, j0: 12, j1: 25 }); ok(r && r.texels > 0, 'reblurRect 有写回');
  let m = 0; for (let i = 0; i < f.occ.length; i++) m = Math.max(m, Math.abs(f.occ[i] - g.occ[i])); eq(m, 0, '无改动时 reblurRect 结果 = 全量模糊'); }
done('r58-lightingcache');
