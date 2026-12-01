// slope-grass-pixels-browser.cjs — 1063115611289645057（593f 坡面草）的**像素级**密度证据（第 308 轮）
//
// 上一轮（r307）只做到「计数级」：`stats.byKind` 能证明坡面每格撒的草丛比平地多 50×，
// 但「画面里草到底盖住多少格面」没人量过 —— 远景截图看着密，可能只是格子大。
//
// 本轮口径（可复算）：
//   ① 相机钉死（俯视、距 4.2、pitch 1.45），一格一格居中；
//   ② 只数**该格多边形投影内**的像素（不是整屏窗口 —— 窗口会带进邻格的草，r308 第一版就是这么虚高的）；
//   ③ 「草像素」= 地被层（`vegetation.tufts`）开/关的**差分**，不是按颜色阈值数绿 —— 与调色板/光照/AO 无关；
//   ④ 分母 = 该格可见像素数，于是密度是「草盖住格面的比例」，与格子大小无关；
//   ⑤ 主视图每帧在累积（涂抹），所以每个状态都 `settle()` 后再截屏（第 132 条：render 钉 r(0)，不是换成 no-op）。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const assert = require('node:assert/strict');

const DIST = 4.2, PITCH = 1.45;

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

/** 格多边形掩膜（含 4px 膨胀：草的卡片立在地表上，俯视时底边会往相机上方向溢出几像素） */
function cellMask(poly, w, h, dilate = 4) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - dilate), x1 = Math.min(w - 1, Math.ceil(Math.max(...xs)) + dilate);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)) - dilate), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)) + dilate);
  const inside = (px, py) => {           // 射线法（简单多边形，含凹）
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi || 1e-9) + xi) c = !c;
    }
    return c;
  };
  const m = new Uint8Array(w * h);
  let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x + 0.5, y + 0.5)) { m[y * w + x] = 1; n++; }
  if (dilate) {                          // 方框膨胀
    const d = m.slice();
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!m[y * w + x]) continue;
      for (let dy = -dilate; dy <= dilate; dy++) for (let dx = -dilate; dx <= dilate; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && xx < w && yy >= 0 && yy < h) d[yy * w + xx] = 1;
      }
    }
    return { mask: d, area: n };
  }
  return { mask: m, area: n };
}

const diffIn = (A, B, mask) => {
  let n = 0;
  for (let px = 0; px < mask.length; px++) {
    if (!mask[px]) continue;
    const i = px * A.bpp;
    if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) <= 6) continue;
    n++;
  }
  return n;
};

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
    console.log('  byKind', JSON.stringify(stats.byKind));

    const settle = async () => { await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.waitForTimeout(320); };
    const shot = async () => decodePng(await p.screenshot({ type: 'png' }));
    const setCell = (id) => p.evaluate(({ id, DIST, PITCH }) => {
      const v = rea.view, w = rea.world, c = w.cells[id], g = w.ground(c);
      v.target.set(c.cx, g * v.vegetation.L, c.cz);
      v.distance = DIST; v.pitch = PITCH; v.updateCamera();
      // 该格顶面的屏幕多边形（badnorth 无球面 shape 映射，顶面就是 pts @ y=g*L）
      v.camera.updateMatrixWorld();
      const V = v.vegetation.tufts.position.constructor;
      const gl = v.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const poly = c.pts.map((pt) => {
        const nd = new V(pt.x, g * v.vegetation.L, pt.z).project(v.camera);
        return [(nd.x * 0.5 + 0.5) * W, (1 - (nd.y * 0.5 + 0.5)) * H];
      });
      return { id, g, W, H, poly };
    }, { id, DIST, PITCH });
    const vis = (tufts, flowers) => p.evaluate(({ tufts, flowers }) => {
      rea.view.vegetation.tufts.visible = tufts;
      rea.view.vegetation.flowers.visible = flowers;
    }, { tufts, flowers });

    // ---- 选格：按层配对（同层 = 同光照），2 层 × 2 坡 2 平 ----
    const pick = await p.evaluate(() => {
      const w = rea.world;
      const kindOf = (c) => {
        const g = w.ground(c);
        if (!g || w.top(c) !== g || w.river[c.id]) return null;
        if (w.footprintSplicesC09?.cells?.has?.(c.id)) return null;
        if (g <= 1) return 'sand';
        let flat = true, drop = 0;
        for (let i = 0; i < c.n; i++) { const o = w.neighbor(c, i); const og = o ? w.top(o) : 0; if (og !== g) flat = false; drop = Math.max(drop, g - og); }
        return flat ? 'grass' : drop >= 2 ? 'dry' : 'slope';
      };
      const by = {};
      for (const c of w.cells) { const k = kindOf(c); if (!k) continue; by[k] ||= {}; by[k][w.ground(c)] = (by[k][w.ground(c)] || 0) + 1; }
      const levels = Object.keys(by.slope || {}).filter((g) => (by.grass?.[g] || 0) >= 4).map(Number).sort((a, b) => b - a);
      const out = { slope: [], grass: [], levels, hist: by };
      for (const g of levels.slice(0, 2)) for (const k of ['slope', 'grass']) {
        const list = w.cells.filter((c) => kindOf(c) === k && w.ground(c) === g);
        const step = Math.max(1, (list.length / 2) | 0);
        for (let i = 0; i < list.length && out[k].filter((x) => x.g === g).length < 2; i += step) out[k].push({ id: list[i].id, g });
      }
      return out;
    });
    console.log('  层', pick.levels.join(','), '坡', pick.slope.map((c) => c.id + '@' + c.g).join(' '), '平', pick.grass.map((c) => c.id + '@' + c.g).join(' '));
    check('坡面 / 平地都有可测格', pick.slope.length >= 4 && pick.grass.length >= 4,
      `slope ${pick.slope.length} 格 / grass ${pick.grass.length} 格（同层配对）`);

    const rows = [];
    for (const c of [...pick.slope, ...pick.grass]) {
      const kind = pick.slope.some((s) => s.id === c.id) ? 'slope' : 'grass';
      const cam = await setCell(c.id);
      const { mask, area } = cellMask(cam.poly, cam.W, cam.H);
      await settle(); const A = await shot();            // 全开
      await vis(false, true); await settle(); const B1 = await shot();   // 只关草
      await vis(true, false); await settle(); const B2 = await shot();   // 只关花
      await vis(true, true); await settle(); const A2 = await shot();    // 还原（噪声）
      const tuft = diffIn(A, B1, mask), flower = diffIn(A, B2, mask), noise = diffIn(A, A2, mask);
      rows.push({ cell: c.id, kind, g: cam.g, cellPx: area, tuftPx: tuft, flowerPx: flower, noise,
        cover: +(tuft / area).toFixed(4), flowerCover: +(flower / area).toFixed(4) });
      const r = rows[rows.length - 1];
      console.log(`  ${kind.padEnd(5)} cell ${r.cell} L${r.g} 格面 ${String(area).padStart(6)}px 草 ${String(tuft).padStart(6)}px → cover ${r.cover}  花 ${String(flower).padStart(4)}px  噪声 ${noise}`);
    }

    const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
    const slope = rows.filter((r) => r.kind === 'slope'), grass = rows.filter((r) => r.kind === 'grass');
    const sMed = med(slope.map((r) => r.cover)), gMed = med(grass.map((r) => r.cover));
    const ratio = gMed > 0 ? +(sMed / gMed).toFixed(2) : null;   // 平地为 0 时不写倍数（避免 ∞/天文数字）

    check('冻结后同状态复读噪声 ≤ 0.1% 格面', rows.every((r) => r.noise / r.cellPx <= 0.001),
      `最大噪声 ${Math.max(...rows.map((r) => (r.noise / r.cellPx * 100).toFixed(3)))}% 格面`);
    check('坡面每格都量到草像素（不是空格）', slope.every((r) => r.tuftPx > 100), `最小 ${Math.min(...slope.map((r) => r.tuftPx))}px`);
    check('坡面草至少盖住 5% 格面', sMed >= 0.05, `坡面中位 cover ${sMed}（最小 ${Math.min(...slope.map((r) => r.cover))}）`);
    check('平地一格都量不到草（片内口径：平地就是空着的）', grass.every((r) => r.cover <= 0.005),
      `平地各格 cover ${grass.map((r) => r.cover).join(' / ')}`);
    check('没饱和（草没盖满格面）', rows.every((r) => r.cover < 0.9), `最大 cover ${Math.max(...rows.map((r) => r.cover))}`);
    check('坡面像素占比 > 平地', sMed > gMed, `坡面中位 ${sMed} vs 平地 ${gMed}`);
    check('坡面至少比平地多盖 5 个百分点', sMed - gMed >= 0.05, `坡面 ${sMed} − 平地 ${gMed} = ${(sMed - gMed).toFixed(4)}`);
    check('两个口径同向（计数口径也是坡 > 平）', stats.byKind.slope.perCell > stats.byKind.grass.perCell,
      `计数 ${stats.byKind.slope.perCell} vs ${stats.byKind.grass.perCell} 丛/格 = ${(stats.byKind.slope.perCell / Math.max(stats.byKind.grass.perCell, 1e-6)).toFixed(1)}×`);

    // ---- 截图：坡面格 + 平地格各一张（ViewImage 必须真看过）----
    const shots = [];
    for (const [tag, r] of [['slope', slope[0]], ['grass', grass[0]]]) {
      await setCell(r.cell); await settle();
      const f = path.join(dir, `slope-grass-pixels-r308-${tag}.png`);
      fs.writeFileSync(f, await p.screenshot());
      shots.push({ tag, cell: r.cell, file: f, size: fs.statSync(f).size, cover: r.cover });
    }
    check('两张截图落盘', shots.every((s) => s.size > 20000), shots.map((s) => `${s.tag} ${s.size}B`).join(' / '));
    check('零控制台 error', errors.length === 0, `${errors.length} 条 ${errors.slice(0, 2).join(' | ')}`);

    fs.writeFileSync(path.join(dir, 'slope-grass-pixels-r308.json'),
      JSON.stringify({ stats: stats.byKind, pick, rows, median: { slope: sMed, grass: gMed }, ratio, shots, errors }, null, 2));
    console.log(`ALL PASS · ${ok} checks · 坡面草盖格面中位 ${(sMed * 100).toFixed(1)}% vs 平地 ${(gMed * 100).toFixed(1)}%`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
