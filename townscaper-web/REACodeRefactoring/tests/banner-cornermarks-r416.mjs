// r416 · 958410200146497537：旗身四角「圈/方」标记（原尺寸 f0000/f0012 量到 8×8 px 于 289 px 宽旗面）。
// 判据全部落在 bake 出来的 RGBA 上：四角各一个标记、TL/BR 是圆环（中心空心）、TR/BL 是实心方块；
// 默认关档逐位不变（旧口径）；edgeInk 是**像素**宽的描边档，列剖面能数出来。
import assert from 'node:assert/strict';
import { bakeBanner, BANNER_CORNER_MARKS } from '../src/core/banner.js';

const WHITE = (b, x, y) => { const i = ((y * b.width + x) << 2); return b.rgba[i] === 255 && b.rgba[i + 1] === 255 && b.rgba[i + 2] === 255 && b.rgba[i + 3] === 255; };
const OPAQUE = (b, x, y) => b.rgba[(((y * b.width) + x) << 2) + 3] > 0;

// ① 默认关档：与旧档逐位相同（不传任何新参数 = 传 cornerMarks:false）
{
  const a = bakeBanner({ tail: 'fork', emblem: 'tree' }), b = bakeBanner({ tail: 'fork', emblem: 'tree', cornerMarks: false, edgeInk: 1 });
  assert.equal(a.marks, 0, '默认必须不画标记');
  assert.equal(a.outline, b.outline);
  assert.deepEqual([...a.rgba], [...b.rgba], '默认关档必须逐位不变');
}

// ② 四角标记：数量、位置、圆/方区别
for (const tail of ['fork', 'straight', 'swallow']) {
  const W = 256, H = 128, b = bakeBanner({ tail, emblem: 'none', cornerMarks: true, width: W, height: H });
  assert(b.marks > 0, `${tail}: 必须有标记像素`);
  const s = Math.max(3, Math.round(H * BANNER_CORNER_MARKS.size));
  const bodyU = (tail === 'straight' || tail === 'step') ? 1 : 1 - .45;
  const bw = bodyU * W, ix = Math.max(s, Math.round(s * 1.1)), iy = Math.round(H * BANNER_CORNER_MARKS.inset);
  const box = (cx, cy) => { let n = 0; for (let y = cy - s; y <= cy + s; y++) for (let x = cx - s; x <= cx + s; x++) if (x >= 0 && y >= 0 && x < W && y < H && WHITE(b, x, y)) n++; return n; };
  const corners = [[ix, iy, 'ring'], [bw - ix, iy, 'block'], [ix, H - 1 - iy, 'block'], [bw - ix, H - 1 - iy, 'ring']];
  for (const [cx, cy, kind] of corners) {
    const n = box(Math.round(cx), Math.round(cy));
    assert(n > 4, `${tail} 角 (${Math.round(cx)},${Math.round(cy)}) 必须有标记像素：${n}`);
    const center = WHITE(b, Math.round(cx), Math.round(cy));
    if (kind === 'ring') assert.equal(center, false, `${tail} 圆环中心必须空心（(${cx},${cy})）`);
    else assert.equal(center, true, `${tail} 方块中心必须实心（(${cx},${cy})）`);
  }
  // 四角以外不许有标记（徽记 none 时旗面应当只有描边 + 标记）
  let strayWhite = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!WHITE(b, x, y)) continue;
    const near = corners.some(([cx, cy]) => Math.abs(x - cx) <= s && Math.abs(y - cy) <= s);
    if (!near) strayWhite++;
  }
  assert.equal(strayWhite, 0, `${tail}: 标记不许漂到四角以外（${strayWhite} px）`);
}

// ③ edgeInk 是像素宽：沿旗身中线的列剖面数深色行数
for (const edgeInk of [1, 2, 3]) {
  const b = bakeBanner({ tail: 'straight', emblem: 'none', width: 128, height: 96, edgeInk, cornerMarks: false });
  const x = 64; let dark = 0;
  for (let y = 0; y < b.height; y++) { const i = ((y * b.width + x) << 2); if (b.rgba[i] === 30 && b.rgba[i + 1] === 40 && b.rgba[i + 2] === 48) dark++; }
  // 上下各一条描边
  assert.equal(dark, edgeInk * 2, `edgeInk=${edgeInk} 时列剖面应有 ${edgeInk * 2} 行描边，实得 ${dark}`);
  assert.equal(b.edgeInk, edgeInk);
}
// 描边计数与 edgeInk 单调
{
  const c = [1, 2, 3].map((edgeInk) => bakeBanner({ tail: 'straight', emblem: 'none', edgeInk }).outline);
  assert(c[0] < c[1] && c[1] < c[2], `描边像素必须随 edgeInk 递增：${c.join(' → ')}`);
}

// ④ 非法参数
for (const bad of [{ edgeInk: 0 }, { edgeInk: 9 }, { edgeInk: 1.5 }, { marks: { inset: 0, size: .07, ringInner: .6 } }, { marks: { inset: .18, size: 0, ringInner: .6 } }, { marks: { inset: .18, size: .07, ringInner: 1 } }])
  assert.throws(() => bakeBanner(bad), RangeError, `必须拒绝 ${JSON.stringify(bad)}`);
// 标记不许盖到旗身外：燕尾缺口区内不得出现白色标记
{
  const b = bakeBanner({ tail: 'fork', emblem: 'none', cornerMarks: true, width: 256, height: 128 });
  let outside = 0;
  for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) if (WHITE(b, x, y) && !OPAQUE(b, x, y)) outside++;
  assert.equal(outside, 0);
}
console.log('PASS corner marks (4 per flag, TL/BR ring-hollow, TR/BL block-solid), default-off bit-identical, edgeInk 1..3 px counted on a column profile');
