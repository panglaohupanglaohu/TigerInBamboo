// slope-grass-layer-split-browser.cjs — 1063115611289645057（593f 坡面草）r318 收口「草/灌木在像素上分不开」
//
// 背景（r316 留案）：r308 的 `slope-grass-pixels-browser.cjs` 已经用「草地层开/关差分」量到
// 「坡面草盖格面中位 13.49% / 平地 0」，但**近景图**里大块橙绿灌木团与草簇白点在同一张图里
// 分不开 —— 于是「坡面成串、平地空着」这句话在**肉眼**层面仍然只有远景 + 计数两条侧证。
//
// 本轮口径（把「分离」做成读数，不靠眼睛）：
//   ① 三种图层各自单独关（`vegetation.setLayer('grass'|'shrubs'|'flowers', false)`），
//      每次只关一层 → 该层的像素贡献 = 开/关差分；chroma 阈值同 r308（通道和 > 6）。
//   ② **重叠率**：草像素集合 ∩ 灌木像素集合 / 较小者 —— 这是「两类在像素上可不可分」的量化。
//      （若灌木在遮挡草，两个集合会大面积相交；不相交说明差分确实各归各的图层。）
//   ③ 「团/千像素」：把 `stats.byKind[k].perCell`（团数/格）用**实测该格可见像素数**折算，
//      得到与格子大小、与相机远近都无关的单位，才能和片内肉眼印象对照。
//   ④ 视觉证据：灌木/树/花全关、只留草 → 拍「草在」/「草不在」两张，再把差分像素涂成纯红
//      叠在「草不在」上（`-diff.png`）。这样 ViewImage 看到的是**被涂红的草像素本身**，
//      不存在「大块橙绿是什么」的歧义。
//
// 相机：DIST 2.6 / PITCH 1.38（比 r308 的 4.2/1.45 近一档，草簇能看出簇形；仍是俯视为主的 3/4）。
// 冻结方式同 r308：`render` 钉 r(0)（第 132 条），每次状态 `settle()` 后截屏。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const assert = require('node:assert/strict');

const DIST = 2.6, PITCH = 1.38, DILATE = 8, DIFF_T = 6;

function decodePng(buf) {
  let pos = 8, w = 0, h = 0, colorType = 6;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.slice(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 1;
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[q++];
    const line = raw.slice(q, q + stride); q += stride;
    const prev = y ? out.slice((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    const cur = out.slice(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, bb = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += bb;
      else if (f === 3) v += (a + bb) >> 1;
      else if (f === 4) {
        const pp = a + bb - c, pa = Math.abs(pp - a), pb = Math.abs(pp - bb), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? bb : c);
      }
      cur[i] = v & 255;
    }
  }
  return { w, h, bpp, data: out };
}

// 只写 8bit RGB、filter 0 的最简 PNG（够用：diff 叠图只需要「看得清」）
function writePng(file, w, h, rgb) {
  const crcT = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  fs.writeFileSync(file, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}

/** 格多边形掩膜（射线法 + 方框膨胀；草卡片立在面上，斜视时底边会溢出面外几像素） */
function cellMask(poly, w, h, dilate = DILATE) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - dilate), x1 = Math.min(w - 1, Math.ceil(Math.max(...xs)) + dilate);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)) - dilate), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)) + dilate);
  const inside = (px, py) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi || 1e-9) + xi) c = !c;
    }
    return c;
  };
  const core = new Uint8Array(w * h);
  let area = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x + 0.5, y + 0.5)) { core[y * w + x] = 1; area++; }
  const m = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!core[y * w + x]) continue;
    for (let dy = -dilate; dy <= dilate; dy++) for (let dx = -dilate; dx <= dilate; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && xx < w && yy >= 0 && yy < h) m[yy * w + xx] = 1;
    }
  }
  return { mask: m, area, bbox: [x0, y0, x1, y1] };
}

const changed = (A, B, i) =>
  Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > DIFF_T;

function sets(A, B, mask) {
  const px = [], m = new Uint8Array(mask.length);
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const i = p * A.bpp;
    if (changed(A, B, i)) { px.push(p); m[p] = 1; }
  }
  return { n: px.length, px, m };
}

/** 全画幅差分（不套掩膜）—— 用来证「这个图层整体在画」，与某一格恰好没长东西无关 */
function frameChanged(A, B) {
  let n = 0;
  for (let p = 0; p < A.w * A.h; p++) if (changed(A, B, p * A.bpp)) n++;
  return n;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const p = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const dir = path.resolve(__dirname, '../artifacts/coverage');
  let ok = 0;
  const check = (name, cond, detail) => {
    assert.ok(cond, `FAIL ${name}: ${detail}`);
    ok++; console.log(`  PASS ${name} — ${detail}`);
  };

  try {
    await p.goto('http://127.0.0.1:8769/index.html?scene=badnorth&grid=quad', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.rea?.view?.vegetation?.stats?.byKind, null, { timeout: 120000 });
    await p.evaluate(() => { const v = rea.view; const r = v.render.bind(v); v.render = () => r(0); });   // 第 132 条
    const stats = await p.evaluate(() => rea.view.vegetation.stats);
    const cam0 = await p.evaluate(() => ({ t: rea.view.target.toArray(), d: rea.view.distance, p: rea.view.pitch, y: rea.view.yaw }));
    console.log('  byKind', JSON.stringify(stats.byKind));
    console.log('  总团数', stats.clumps, '/ 灌木', stats.shrubs, '/ 花', stats.flowers);

    const settle = async () => {
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await p.waitForTimeout(320);
    };
    const shot = async () => decodePng(await p.screenshot({ type: 'png' }));
    const layers = (o) => p.evaluate((o) => {
      for (const k of ['grass', 'shrubs', 'trees', 'flowers']) rea.view.vegetation.setLayer(k, o[k]);
      return { ...rea.view.vegetation.layers };
    }, o);
    const setCell = (id) => p.evaluate(({ id, DIST, PITCH }) => {
      const v = rea.view, w = rea.world, c = w.cells[id], g = w.ground(c);
      v.target.set(c.cx, g * v.vegetation.L, c.cz);
      v.distance = DIST; v.pitch = PITCH; v.updateCamera();
      v.camera.updateMatrixWorld();
      const V = v.vegetation.tufts.position.constructor;
      const gl = v.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const poly = c.pts.map((pt) => {
        const nd = new V(pt.x, g * v.vegetation.L, pt.z).project(v.camera);
        return [(nd.x * 0.5 + 0.5) * W, (1 - (nd.y * 0.5 + 0.5)) * H];
      });
      return { id, g, W, H, poly };
    }, { id, DIST, PITCH });

    // ---- 选格：落差 1 的坡面 2 格 + 四邻同高的平地 2 格，同一层（同光照）----
    const pick = await p.evaluate(() => {
      const w = rea.world;
      const kindOf = (c) => {
        const g = w.ground(c);
        if (!g || w.top(c) !== g || w.river[c.id]) return null;
        if (w.footprintSplicesC09?.cells?.has?.(c.id)) return null;
        if (g <= 1) return null;
        let flat = true, drop = 0;
        for (let i = 0; i < c.n; i++) { const o = w.neighbor(c, i); const og = o ? w.top(o) : 0; if (og !== g) flat = false; drop = Math.max(drop, g - og); }
        return flat ? 'grass' : drop >= 2 ? 'dry' : 'slope';
      };
      const by = {};
      for (const c of w.cells) { const k = kindOf(c); if (!k) continue; by[k] ||= {}; by[k][w.ground(c)] = (by[k][w.ground(c)] || 0) + 1; }
      const levels = Object.keys(by.slope || {}).filter((g) => (by.grass?.[g] || 0) >= 3 && by.slope[g] >= 3).map(Number).sort((a, b) => b - a);
      const g0 = levels[0];
      const out = { level: g0, cells: [], hist: by };
      for (const k of ['slope', 'grass']) {
        const list = w.cells.filter((c) => kindOf(c) === k && w.ground(c) === g0);
        const step = Math.max(1, (list.length / 2) | 0);
        let took = 0;
        for (let i = 0; i < list.length && took < 2; i += step) { out.cells.push({ id: list[i].id, kind: k, g: g0 }); took++; }
      }
      return out;
    });
    console.log('  层 L' + pick.level, pick.cells.map((c) => `${c.kind}#${c.id}`).join(' '));
    check('同层坡面/平地各取到 2 格', pick.cells.length === 4, `${pick.cells.length} 格 @L${pick.level}`);

    const rows = [];
    for (const c of pick.cells) {
      const cam = await setCell(c.id);
      const { mask, area, bbox } = cellMask(cam.poly, cam.W, cam.H);

      await layers({ grass: true, shrubs: true, trees: true, flowers: true }); await settle();
      const A = await shot();
      await layers({ grass: false, shrubs: true, trees: true, flowers: true }); await settle();
      const B = await shot();                                    // 只关草
      await layers({ grass: true, shrubs: false, trees: true, flowers: true }); await settle();
      const C = await shot();                                    // 只关灌木
      await layers({ grass: true, shrubs: true, trees: true, flowers: true }); await settle();
      const A2 = await shot();                                   // 还原（噪声）

      const tuft = sets(A, B, mask), shrub = sets(A, C, mask), noise = sets(A, A2, mask);
      const tuftFrame = frameChanged(A, B), shrubFrame = frameChanged(A, C);
      let inter = 0;
      for (const px of tuft.px) if (shrub.m[px]) inter++;
      const overlap = Math.min(tuft.n, shrub.n) ? +(inter / Math.min(tuft.n, shrub.n)).toFixed(3) : null;

      // 隔离近景：只留草（灌木/树/花全关），草在 / 草不在
      await layers({ grass: true, shrubs: false, trees: false, flowers: false }); await settle();
      const ON = await shot();
      await layers({ grass: false, shrubs: false, trees: false, flowers: false }); await settle();
      const OFF = await shot();
      await layers({ grass: true, shrubs: true, trees: true, flowers: true }); await settle();

      const iso = sets(ON, OFF, mask);
      const PAD = 40;                                            // 草卡片立在面上会溢出格子轮廓，裁切留边
      const x0 = Math.max(0, bbox[0] - PAD), y0 = Math.max(0, bbox[1] - PAD);
      const x1 = Math.min(ON.w - 1, bbox[2] + PAD), y1 = Math.min(ON.h - 1, bbox[3] + PAD);
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
      // 裁到格 bbox（含留边）。红涂在**裁切后的局部坐标**上算（ON vs OFF 逐像素），
      // 不在全画幅掩膜坐标上算 —— 两种坐标空间混用会让红区整体错位（r318 第一版即栽）。
      const crop = (img) => {
        const out = Buffer.alloc(cw * ch * 3);
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          const si = ((y0 + y) * img.w + (x0 + x)) * img.bpp, di = (y * cw + x) * 3;
          out[di] = img.data[si]; out[di + 1] = img.data[si + 1]; out[di + 2] = img.data[si + 2];
        }
        return out;
      };
      const onCrop = crop(ON), offCrop = crop(OFF);
      const diffCrop = Buffer.from(offCrop);
      let redPx = 0;
      for (let i = 0; i < onCrop.length; i += 3) {
        if (Math.abs(onCrop[i] - offCrop[i]) + Math.abs(onCrop[i + 1] - offCrop[i + 1]) + Math.abs(onCrop[i + 2] - offCrop[i + 2]) <= DIFF_T) continue;
        diffCrop[i] = 255; diffCrop[i + 1] = 0; diffCrop[i + 2] = 0; redPx++;
      }
      const tag = `${c.kind}-${c.id}`;
      const base = path.join(dir, `slope-grass-split-${tag}`);
      writePng(`${base}-iso-on.png`, cw, ch, onCrop);
      writePng(`${base}-iso-off.png`, cw, ch, offCrop);
      writePng(`${base}-iso-diff.png`, cw, ch, diffCrop);

      const perKpx = +(stats.byKind[c.kind].perCell * 1000 / area).toFixed(3);
      const r = {
        cell: c.id, kind: c.kind, g: cam.g, cellPx: area,
        tuftPx: tuft.n, shrubPx: shrub.n, isoPx: iso.n, isoRedPx: redPx, noisePx: noise.n, overlap,
        tuftPxFrame: tuftFrame, shrubPxFrame: shrubFrame,
        tuftCover: +(tuft.n / area).toFixed(4), shrubCover: +(shrub.n / area).toFixed(4),
        isoCover: +(iso.n / area).toFixed(4),
        clumpsPerCell: stats.byKind[c.kind].perCell, clumpsPerKpx: perKpx,
        files: [`slope-grass-split-${tag}-iso-on.png`, `slope-grass-split-${tag}-iso-off.png`, `slope-grass-split-${tag}-iso-diff.png`],
      };
      rows.push(r);
      console.log(`  ${c.kind.padEnd(5)} #${c.id} L${r.g} 格面 ${String(area).padStart(6)}px | 草 ${String(r.tuftPx).padStart(5)}px(${(r.tuftCover * 100).toFixed(2)}%) 灌木 ${String(r.shrubPx).padStart(5)}px(${(r.shrubCover * 100).toFixed(2)}%) 隔离后草 ${String(r.isoPx).padStart(5)}px | 重叠 ${overlap} | 全画幅差 草 ${tuftFrame} 灌木 ${shrubFrame} | ${r.clumpsPerCell} 团/格 = ${perKpx} 团/千像素 | 噪声 ${r.noisePx}`);
    }

    // ---- 图层活性：广角一张，证「这个图层整体在画」。逐格的全画幅数不能当活性判据 ——
    //      某一格的机位可能压根没把灌木框进画面（本轮 grass#136 只有 45px 就是这情况）。
    await p.evaluate((c) => {
      const v = rea.view;
      v.target.set(c.t[0], c.t[1], c.t[2]); v.distance = c.d; v.pitch = c.p; v.yaw = c.y;
      v.updateCamera(); v.camera.updateMatrixWorld();
    }, cam0);
    await layers({ grass: true, shrubs: true, trees: true, flowers: true }); await settle();
    const WideA = await shot();
    await layers({ grass: false, shrubs: true, trees: true, flowers: true }); await settle();
    const WideB = await shot();
    await layers({ grass: true, shrubs: false, trees: true, flowers: true }); await settle();
    const WideC = await shot();
    await layers({ grass: true, shrubs: true, trees: true, flowers: true }); await settle();
    const wide = { tuftPx: frameChanged(WideA, WideB), shrubPx: frameChanged(WideA, WideC) };
    console.log('  广角图层活性：草差', wide.tuftPx, 'px / 灌木差', wide.shrubPx, 'px');
    const FLOOR = Math.round(WideA.w * WideA.h * 0.002);     // 画幅的 0.2%：只证「在画」，不是密度判据
    check('草层整体在画（广角下至少动 0.2% 画幅）', wide.tuftPx > FLOOR, `${wide.tuftPx}px > ${FLOOR}px`);
    check('灌木层整体在画（广角下至少动 0.2% 画幅）', wide.shrubPx > FLOOR, `${wide.shrubPx}px > ${FLOOR}px`);

    const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
    const slope = rows.filter((r) => r.kind === 'slope'), grass = rows.filter((r) => r.kind === 'grass');
    const sMed = med(slope.map((r) => r.tuftCover)), gMed = med(grass.map((r) => r.tuftCover));
    const sK = med(slope.map((r) => r.clumpsPerKpx)), gK = med(grass.map((r) => r.clumpsPerKpx));

    check('冻结后同状态复读噪声 ≤ 0.1% 格面', rows.every((r) => r.noisePx / r.cellPx <= 0.001),
      `最大 ${Math.max(...rows.map((r) => (r.noisePx / r.cellPx * 100).toFixed(3)))}%`);
    check('坡面：草层与灌木层都在画', slope.every((r) => r.tuftPx > 100 && r.shrubPx > 100),
      `草 ${slope.map((r) => r.tuftPx)} / 灌木 ${slope.map((r) => r.shrubPx)}`);
    check('草像素与灌木像素基本不相交（草/灌木在像素上可分，重叠率 ≤ 0.35）',
      rows.filter((r) => r.tuftPx > 0 && r.shrubPx > 0).every((r) => r.overlap !== null && r.overlap <= 0.35),
      `各格重叠率 ${rows.map((r) => r.overlap).join(' / ')}`);
    check('只关灌木后坡面仍有草（不是灌木撑起来的读数）', slope.every((r) => r.isoCover >= 0.03),
      `隔离后坡面 cover ${slope.map((r) => (r.isoCover * 100).toFixed(2) + '%').join(' / ')}`);
    check('隔离后平地仍是空的', grass.every((r) => r.isoCover <= 0.005),
      `隔离后平地 cover ${grass.map((r) => (r.isoCover * 100).toFixed(2) + '%').join(' / ')}`);
    check('坡面草盖格面 > 平地（像素口径）', sMed > gMed, `坡 ${(sMed * 100).toFixed(2)}% vs 平 ${(gMed * 100).toFixed(2)}%`);
    check('坡面 − 平地 ≥ 5 个百分点', sMed - gMed >= 0.05, `${((sMed - gMed) * 100).toFixed(2)}pp`);
    check('团/千像素：坡面 > 平地（byKind 折算到像素单位）', sK > gK, `坡 ${sK} vs 平 ${gK} 团/千像素 = ${(sK / Math.max(gK, 1e-6)).toFixed(1)}×`);
    check('山坡面/平地对得上计数口径（同向且坡 > 平）', stats.byKind.slope.perCell > stats.byKind.grass.perCell,
      `byKind ${stats.byKind.slope.perCell} vs ${stats.byKind.grass.perCell}`);
    check('12 张隔离图全部落盘', rows.every((r) => r.files.every((f) => fs.statSync(path.join(dir, f)).size > 2000)),
      rows.map((r) => r.files.length).join('+') + ' 张');
    check('零控制台 error', errors.length === 0, `${errors.length} 条 ${errors.slice(0, 2).join(' | ')}`);

    fs.writeFileSync(path.join(dir, 'slope-grass-layer-split-r318.json'), JSON.stringify({
      camera: { DIST, PITCH, DILATE, DIFF_T, cam0 }, level: pick.level, stats, wide,
      rows, median: { slope: sMed, grass: gMed, slopePerKpx: sK, grassPerKpx: gK },
      ratioPerKpx: +(sK / Math.max(gK, 1e-6)).toFixed(2), errors,
    }, null, 2));
    console.log(`ALL PASS · ${ok} checks · 草盖格面 坡 ${(sMed * 100).toFixed(2)}% vs 平 ${(gMed * 100).toFixed(2)}% · 团/千像素 坡 ${sK} vs 平 ${gK}`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
