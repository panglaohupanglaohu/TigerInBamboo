import assert from 'node:assert/strict';
import { probeFoam, probeBadge, probeArea, probeColor, cropImage, probeImage } from '../src/tools/pixprobe-core.js';
import { decodePNG, encodePNG } from '../tools/pixprobe.mjs';

const W = 40, H = 30;
const img = () => { const data = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) data.set([90, 150, 160, 255], i * 4); return { data, width: W, height: H }; };
const fill = (m, x0, y0, w, h, rgb) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) m.data.set([...rgb, 255], (y * W + x) * 4); };

// foam：3 行各 5px 白游程
const f = img(); fill(f, 10, 5, 5, 3, [250, 250, 250]);
const foam = probeFoam(f);
assert.equal(foam.whitePx, 15); assert.equal(foam.runs, 3); assert.equal(foam.runMed, 5); assert.deepEqual(foam.bbox, [10, 5, 14, 7]);

// badge：一块 6x4 亮蓝 + 一块 3x3（<12px 被丢）
const b = img(); fill(b, 0, 0, W, H, [70, 70, 70]); fill(b, 2, 2, 6, 4, [120, 170, 240]); fill(b, 30, 20, 3, 3, [120, 170, 240]);
const badge = probeBadge(b);
assert.equal(badge.count, 1); assert.deepEqual(badge.blobs[0], { w: 6, h: 4, px: 24, ar: 1.5 });

// area：中心 10x10 红块与背景色差大
const a = img(); fill(a, 15, 10, 10, 10, [200, 40, 40]);
const area = probeArea(a);
assert.deepEqual(area.bg, [90, 150, 160]); assert.equal(area.area, 100);

// color：背景为最大色簇；红块进入 0-25 色相段（需 >200 像素）
const c = img(); fill(c, 0, 0, 20, 15, [220, 30, 30]);
const color = probeColor(c);
assert.equal(color.top[0].hex, '#5a96a0'); assert.equal(color.top[0].pct, 75);
const red = color.bands.find(x => x.band === '0-25'); assert.equal(red.n, 300); assert.equal(red.hex, '#dc1e1e');
assert.throws(() => probeImage('nope', c));

// crop：最近邻放大 2 倍，左上像素块一致
const cr = cropImage(c, 18, 13, 4, 4, 2);
assert.equal(cr.width, 8); assert.deepEqual([...cr.data.subarray(0, 4)], [220, 30, 30, 255]);
assert.deepEqual([...cr.data.subarray((7 * 8 + 7) * 4, (7 * 8 + 7) * 4 + 4)], [90, 150, 160, 255]);

// PNG 编解码往返
const back = decodePNG(encodePNG(c));
assert.equal(back.width, W); assert.deepEqual(Buffer.from(back.data), Buffer.from(c.data));
console.log('PASS pixprobe', { foam: foam.runMed, badge: badge.blobs[0].w, area: area.area, red: red.hex });
