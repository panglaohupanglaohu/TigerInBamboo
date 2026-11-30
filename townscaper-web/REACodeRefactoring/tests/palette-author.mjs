// 调色板体积作者工具（1712088611934371876 "Another take on a palette authoring tool"；1710031224838771027 "define the whole color possibility space for each feature"）
import assert from 'node:assert/strict';
import { MEASURED, bilinear, buildVolume, rasterizeData, rasterize, sampleVolume, stripStats, truncReadout, byteFloat, rgbToHsl, hslToRgb, readChannels, worldVolumeColors } from '../src/core/palette-author.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';
assert.deepEqual(MEASURED.jitter, MEASURED.residSD.map((s) => +(s * 3).toFixed(1)), 'a = 3σ（第一版写成 σ√3）');
assert.deepEqual(bilinear(MEASURED.corners, 1, 1), MEASURED.corners.BR);
// 截断而非四舍五入：152/255 = 0.596078… → 0.59607
assert.equal(truncReadout(152 / 255), '0.59607'); assert.notEqual((152 / 255).toFixed(5), '0.59607');
MEASURED.readoutBytes.forEach((b, i) => assert.equal(truncReadout(byteFloat(b)), MEASURED.readouts[i].toFixed(5)));
assert.deepEqual(hslToRgb(rgbToHsl([93, 142, 100])), [93, 142, 100]);
assert.deepEqual(readChannels([156, 152, 134]), ['0.61176', '0.59607', '0.52549', '0.00000']);
const vol = buildVolume();
assert.equal(vol.tris.length, 14 * 3 * 2);
const v2 = buildVolume(); assert.deepEqual(v2.verts, vol.verts, '确定性（截图可复现）');
// 边界顶点不抖：角点 = 角标 + 偏置
const tl = vol.verts[0].c; assert.deepEqual(tl, MEASURED.corners.TL.map((c, k) => c + MEASURED.bias[k]));
const img = rasterizeData(vol, { w: 88, h: 328 });
assert.equal(img.width, 88); assert.equal(img.height, 328);
let covered = 0; for (let i = 3; i < img.data.length; i += 4) covered += img.data[i] === 255; assert.ok(covered / (88 * 328) > 0.99, '无缝覆盖');
const st = stripStats(img);
st.sd.forEach((s, k) => assert.ok(s > MEASURED.residSD[k] * 0.5 && s < MEASURED.residSD[k] * 1.3, `通道 ${k} 抖动量级对上片子`));
// 无抖动时退化为双线性（sd 很小）
const flat = stripStats(rasterizeData(buildVolume({ jitter: [0, 0, 0], bias: null })));
flat.sd.forEach((s) => assert.ok(s < 3));
const s = sampleVolume(vol, 0, 0); assert.deepEqual(s.map(Math.round), tl.map(Math.round));
// rasterize(ctx) 包装
let put = null; rasterize({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: (im, x, y) => { put = [x, y]; } }, vol, { x: 5, y: 6 });
assert.deepEqual(put, [5, 6]);
const grid = decorateCells(buildQuadGrid({ radius: 10, hexSize: 1 }));
const w = new World(grid); generateTerrain(w, { seed: 3 });
let n = 0; for (const c of grid.cells) { const t = w.top(c); if (t >= 1 && t <= 2 && c.id % 5 === 0 && n < 20) { w.setSolid(c, t + 1, true); n++; } }
const cols = worldVolumeColors(w, vol);
assert.equal(cols.size, n); assert.ok([...cols.values()].every((c) => c.every((x) => x >= 0 && x <= 255)));
assert.ok(new Set([...cols.values()].map((c) => c.join())).size > 1, '不同位置取到不同颜色');
console.log('PASS palette-author', { sd: st.sd.map((x) => +x.toFixed(1)), buildings: cols.size });
