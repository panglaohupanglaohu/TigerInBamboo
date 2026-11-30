// paintblotch：低模岛上的大块颜料色斑贴图（1707490932017279035 干笔 clay；1480635131614355459 湿笔 moss）。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const B = await import('../src/terrain/paintblotch.js');
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { FACTORIES } = await import('../src/capabilities/r57-lines-layers.js');

// ① 覆盖率由标题数字反解：陆地上色斑 61.7%（clay）、34%（moss）；不是调参
const clay = B.blotchField(192, B.PRESETS.clay), moss = B.blotchField(192, B.PRESETS.moss);
assert.ok(Math.abs(clay.meta.landCoverage - 61.7) < 3, 'clay 覆盖 ' + clay.meta.landCoverage.toFixed(1));
assert.ok(Math.abs(moss.meta.landCoverage - 34) < 3, 'moss 覆盖 ' + moss.meta.landCoverage.toFixed(1));
// moss 边更软：过渡带（0.05<m<0.95）占比更大
const soft = (f) => f.mask.reduce((n, m) => n + (m > 0.05 && m < 0.95), 0) / f.mask.length;
assert.ok(soft(moss) > soft(clay), `moss 软边 ${soft(moss).toFixed(3)} > clay ${soft(clay).toFixed(3)}`);
// 同种子可复现、换种子不同
assert.deepEqual(B.blotchField(64).mask, B.blotchField(64).mask);
assert.notDeepEqual(B.blotchField(64).mask, B.blotchField(64, { seed: 9 }).mask);

// ② 纯像素贴图 = blotchTexture 第①步（注入一个最小 mock 画布、关掉珠子后逐像素相同）
const px = B.blotchPixels(96, B.PRESETS.clay);
assert.equal(px.data.length, 96 * 96 * 4);
let put = null;
const canvas = { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: (img) => { put = img.data; } }) };
B.blotchTexture(96, { ...B.PRESETS.clay, bead: false, canvas });
assert.deepEqual([...put], [...px.data], 'blotchPixels 与 blotchTexture 第①步一致');
// 色斑处偏暖（R−G 大）、底色处近中性
let warm = 0, cold = 0, nw = 0, nc = 0;
for (let i = 0; i < 96 * 96; i++) { const d = px.data[i * 4] - px.data[i * 4 + 1]; if (px.field.mask[i] > 0.95) { warm += d; nw++; } else if (px.field.mask[i] < 0.05) { cold += d; nc++; } }
assert.ok(warm / nw > 25 && cold / nc < 5, '色斑偏暖、底色中性');

// ③ 低模扇形岛：三角数 = 内环 + 各外环点数；边长比色斑细节大一个量级
const isl = B.fanIsland({ radius: 150, rings: 3 });
assert.equal(isl.tris.length, isl.rings.reduce((s, r) => s + r.length, 0));

// ④ 共享 World：UV 包住所有陆地顶点且落在 (0,1)；sampleMask 与像素场一致
const grid = decorateCells(buildQuadGrid({ radius: 12, hexSize: 1 }));
const world = new World(grid); generateTerrain(world, { seed: 3 });
const map = B.worldBlotchUV(world);
for (const c of world.cells) if (world.top(c) > 0) for (const p of c.pts) { const [u, v] = map.uv(p.x, p.z); assert.ok(u > 0 && u < 1 && v > 0 && v < 1); }
assert.equal(B.worldBlotchUV({ cells: [{ pts: [] }], top: () => 0 }), null, '没有陆地 → null');
const f = clay, S = f.size;
assert.ok(Math.abs(B.sampleMask(f, 10 / S, 20 / S) - f.mask[20 * S + 10]) < 1e-6);

// ⑤ 显示层：陆地非房顶格各贴一片；切预设会重烘
const scene = new THREE.Scene(), host = { scene, world, levelHeight: 0.5 };
const layer = FACTORIES.paintblotch(host);
layer.refresh(world);
const n = world.cells.filter((c) => world.top(c) > 0 && !world.topIsBuilt(c)).length;
assert.equal(layer.count, n);
const tex0 = scene.getObjectByName('lines-paintblotch').children[0].material.map;
layer.setPreset('moss');
assert.notEqual(scene.getObjectByName('lines-paintblotch').children[0].material.map, tex0);
layer.dispose(); assert.equal(scene.children.length, 0);
console.log(`✓ paintblotch：clay ${clay.meta.landCoverage.toFixed(1)}% / moss ${moss.meta.landCoverage.toFixed(1)}%，软边 ${soft(clay).toFixed(3)}→${soft(moss).toFixed(3)}，World 贴片 ${n} 格`);
