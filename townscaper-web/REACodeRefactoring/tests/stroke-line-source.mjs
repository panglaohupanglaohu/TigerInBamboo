// r57 F 组：engine/outline.js 缺口——「程序化笔触法线图 / 反差图作为描线源」（1482011744843223042）。
// ① 平地上几何法线全同 → 几何描线 0 像素；换成笔触法线图作线源 → 出线，且每个墨点都在笔触块分界上；
// ② 一像素细线：单侧比较只标近侧，深度剪影每行 / 每列恰好 2 个墨点，墨点落在盒子上而不是背景上；对照对称 Sobel 是两倍像素；
// ③ 反差图（亮度）线源也出线，并与法线线源大体重合；
// ④ 共享 World 版本 worldStrokeLines：纯读、确定性、线段贴顶面；
// ⑤ 能力 render.stroke-lines 在 test-capabilities 同款世界上 match 出结果；工厂 strokelines 已注册；实验页接入。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { paintNormal } from '../src/core/paint-normal.js';
import { strokeNormals, shadeLuma, pixelThinLines, lineRunStats, strokeLineSource, worldStrokeLines, SOURCE_BITS, STROKE_LINE_CFG } from '../src/render/stroke-line-source.js';
import { buildQuadGrid } from '../src/core/grid.js';
import { decorateCells } from '../src/core/spatial.js';
import { World } from '../src/core/world.js';
import { generateTerrain } from '../src/terrain/generate.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** 俯视正交 G 缓冲：地面 y=0，中间一个 y=2 的方盒（[bx0,bx1)×[by0,by1) 像素）。相机高 10，线性深度 = 10 - y。 */
function gbuffer(w, h, px = 0.05, box = [24, 56, 20, 44]) {
  const positions = new Float32Array(w * h * 3), normals = new Float32Array(w * h * 3), depth = new Float32Array(w * h), onBox = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, b = x >= box[0] && x < box[1] && y >= box[2] && y < box[3], hy = b ? 2 : 0;
    positions.set([x * px, hy, y * px], i * 3); normals.set([0, 1, 0], i * 3); depth[i] = 10 - hy; onBox[i] = b;
  }
  return { positions, normals, depth, onBox, w, h };
}
const W = 96, H = 72, g = gbuffer(W, H), map = paintNormal({ size: 64, chunks: 16, seed: 7 });

// ① 几何法线 vs 笔触法线
const geo = pixelThinLines({ normals: g.normals, w: W, h: H }, { sources: 'normal' });
assert.equal(geo.counts.normal, 0, '平面几何法线没有反差 → 几何描线 0');
const { normals, chunk } = strokeNormals(g, map);
const ln = pixelThinLines({ normals, w: W, h: H }, { sources: 'normal' });
assert.ok(ln.counts.normal > 40, '笔触法线图作线源出线 ' + ln.counts.normal);
// paintNormal 的块边有 1–2 纹素柔化带，所以墨点落在分界 ±3 像素内（1 像素≈0.8 纹素）（而不是块内部）
let onSeam = 0;
const nearSeam = (x, y) => { const c = chunk[y * W + x]; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && chunk[Y * W + X] !== c) return true; } return false; };
for (let i = 0; i < W * H; i++) if (ln.ink[i] & SOURCE_BITS.normal && nearSeam(i % W, (i / W) | 0)) onSeam++;
assert.equal(onSeam, ln.counts.normal, '每个法线墨点都在笔触块分界带上（线源 = 笔触反差，不是几何）');
assert.ok(ln.counts.normal < W * H * 0.25, '线是稀疏的分界线，不是满屏噪声 ' + ln.counts.normal);
// 法线确被扰动且仍是单位向量
for (let i = 0; i < W * H; i += 97) { const l = Math.hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]); assert.ok(Math.abs(l - 1) < 1e-5); }
assert.ok(new Set(chunk).size >= 4, '画面里有多块笔触');

// ② 一像素细线
const dl = pixelThinLines({ depth: g.depth, w: W, h: H }, { sources: 'depth' });
for (let i = 0; i < W * H; i++) if (dl.ink[i]) assert.equal(g.onBox[i], 1, '剪影线落在近侧（盒子）上');
for (let y = 21; y < 43; y++) { let k = 0; for (let x = 0; x < W; x++) k += dl.ink[y * W + x] ? 1 : 0; assert.equal(k, 2, `行 ${y} 剪影恰好 2 个墨点（左右各一像素）`); }
for (let x = 25; x < 55; x++) { let k = 0; for (let y = 0; y < H; y++) k += dl.ink[y * W + x] ? 1 : 0; assert.equal(k, 2, `列 ${x} 剪影恰好 2 个墨点`); }
assert.deepEqual(lineRunStats(dl.ink, W, H), { maxRow: 32, maxCol: 24 }, '横竖游程 = 盒边长，墨线厚度 1');
// 对称 Sobel（outline.js 原版做法）：两侧都标 → 约两倍像素
let sym = 0; const symInk = new Uint8Array(W * H), cosMax = Math.cos(STROKE_LINE_CFG.normalAngleDeg * Math.PI / 180);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const j of [x + 1 < W ? y * W + x + 1 : -1, y + 1 < H ? (y + 1) * W + x : -1]) {
  const i = y * W + x; if (j < 0) continue;
  const d = normals[i * 3] * normals[j * 3] + normals[i * 3 + 1] * normals[j * 3 + 1] + normals[i * 3 + 2] * normals[j * 3 + 2];
  if (d < cosMax) symInk[i] = symInk[j] = 1;
}
for (const v of symInk) sym += v;
assert.ok(ln.counts.normal < sym * 0.75, `单侧一像素 ${ln.counts.normal} < 对称两像素 ${sym}`);

// ③ 反差图线源
const luma = shadeLuma(normals, W, H);
assert.ok(Math.max(...luma) - Math.min(...luma) > 0.08, '笔触块之间有明暗反差');
const cl = pixelThinLines({ normals, luma, w: W, h: H }, { sources: 'contrast' });
assert.ok(cl.counts.contrast > 20, '反差图线源出线 ' + cl.counts.contrast);
let both = 0; for (let i = 0; i < W * H; i++) if (cl.ink[i] && ln.ink[i]) both++;
assert.ok(both / cl.counts.contrast > 0.6, `反差线大多与笔触法线线重合 ${both}/${cl.counts.contrast}`);
// 一条龙 + 组合位
const all = strokeLineSource(g, { map, sources: 'normal+contrast+depth' });
assert.equal(all.counts.normal, ln.counts.normal); assert.equal(all.counts.depth, dl.counts.depth); assert.equal(all.counts.contrast, cl.counts.contrast);
assert.ok(all.counts.any >= Math.max(ln.counts.normal, dl.counts.depth) && all.counts.any <= ln.counts.normal + dl.counts.depth + cl.counts.contrast);
assert.deepEqual(strokeLineSource(g, { map }).ink, strokeLineSource(g, { map }).ink, '确定性');
// 强度 0 = 几何法线 → 法线线源无线
assert.equal(strokeLineSource(g, { map, strength: 0, sources: 'normal' }).counts.normal, 0);
// 校验
assert.throws(() => pixelThinLines({ w: 2, h: 2 }, { sources: 'normal' }), RangeError);
assert.throws(() => pixelThinLines({ w: 2, h: 2 }, { sources: 'x' }), RangeError);
assert.throws(() => strokeNormals({ positions: new Float32Array(3), normals: new Float32Array(6), w: 1, h: 1 }, map), RangeError);
assert.throws(() => strokeNormals({ positions: new Float32Array(3), normals: new Float32Array(3), w: 1, h: 1 }, {}), TypeError);

// ④ World 版本
const grid = buildQuadGrid({ radius: 10, seed: 3 }); decorateCells(grid);
const world = new World(grid); generateTerrain(world, { seed: 5 });
const v0 = world.version, ws = worldStrokeLines(world, { map });
assert.equal(world.version, v0, '只读');
assert.ok(ws.cells > 10 && ws.strokes.length > 50 && ws.steps.length > 10, `世界线段 ${ws.strokes.length} / 台沿 ${ws.steps.length}`);
const tops = new Set(world.cells.map((c) => world.top(c) * 0.5 + 0.01));
for (const s of ws.strokes) { assert.equal(s[1], s[4]); assert.ok([...tops].some((y) => Math.abs(y - s[1]) < 1e-9), '线段贴在某个顶面上'); assert.ok(Math.hypot(s[3] - s[0], s[5] - s[2]) > 0); }
assert.deepEqual(worldStrokeLines(world, { map }).strokes, ws.strokes, '确定性');
assert.ok(worldStrokeLines(world, { map, normalAngleDeg: 40 }).strokes.length < ws.strokes.length, '阈值越大线越少');

// ⑤ 能力 + 工厂 + 页面
const { CAPS } = await import('../src/capabilities/r57-partial.js');
const cap = CAPS.find((c) => c.meta.id === 'render.stroke-lines');
assert.ok(cap && cap.meta.layer3d === 'strokelines');
const qg = buildQuadGrid({ radius: 28, seed: 3 }); decorateCells(qg); const qw = new World(qg); generateTerrain(qw, { seed: 3 });
const ms = cap.match(qw); assert.ok(ms.length > 0 && ms.every((m) => Number.isFinite(m.focus) && m.cells.length));
const layers = readFileSync(join(root, 'src/capabilities/r57-partial-layers.js'), 'utf8');
assert.ok(layers.includes('strokelines') && layers.includes('worldStrokeLines'));
const html = readFileSync(join(root, 'stroke-lines.html'), 'utf8');
assert.ok(html.includes('pipeline.html') && html.includes('strokeLineSource') && html.includes('worldStrokeLines'));
console.log('stroke-line-source ok', { normal: ln.counts.normal, sym, contrast: cl.counts.contrast, depth: dl.counts.depth, world: ws.strokes.length, steps: ws.steps.length });
