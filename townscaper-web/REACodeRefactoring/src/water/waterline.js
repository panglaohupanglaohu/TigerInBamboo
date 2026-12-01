/**
 * waterline.js（重构自 townscaper-web/REACode/src/waterline.js，对应 REACode/waterlinelab.html；画布算法与常数原样保留，
 * 文件尾追加"沿 R 世界岸线环画暗缝 + 白沫 + 碎沫 + 平涂岛影"的 3D 适配；与 core/shore-loops.js / shoreloops.html 同一套环）— 2023 版岸边线：**没有浅水带的硬水线**（暗缝 1px + 白沫 2px）
 *
 * ── 原文 ─────────────────────────────────────────────────────────────────
 *   1666429884208381953（2023-06-07）
 *   "I've been banging my head against various shore line rendering options for
 *    a good week now. Gonna stick with this for now I think, which is basically
 *    just a refined version of what I did for Bad North and Townscaper."
 *   → 只说"精修版 Bad North / Townscaper 做法"，没给任何参数。全部要靠逐像素。
 *
 * ── 帧实测（640×602 · 1666429884208381953 f004，画幅放大 4× 复核）──────────
 *   ① **没有浅水带。** 这是本轮最值钱的一条：索引里挂了三轮的"浅水带宽度"欠账，
 *      实测是 **0px**。从岸边往里推 30 / 100 / 190px 各点采样，水面**完全同一个值**
 *      rgb(91,123,129)，一个通道都不动（`hscan 430→620 @y470` 全等，`rect` 30×30 的
 *      min == max == mean）。片子里看着"浅"的那圈其实是**岛自己的浅色沙坡**（陆地），
 *      不是水。所以这里不写任何"浅水渐变"，写了就是过度实现。
 *   ② **水线是两层，不是一层。** 由陆往水依次是：
 *        陆地沙坡 (253,227,139)
 *        → 暗缝 (95,111,116)  1–3px，比水**更暗更暖**（R 高于水、G/B 低于水）
 *        → 白沫 (239,255,246) 2px 核心 + 各 1px AA（峰值不在 255，偏一点绿）
 *        → 水 (91,123,129)
 *      只画白线会显得"贴上去"，暗缝是让白线有落点的那个东西。
 *   ③ **岛影是平涂。** 水里那块影 rgb(51,85,86)，**平色**，无渐变；
 *      边界 582→583→584 三像素从影色过到水色（49,81,87 / 63,95,101 / 91,123,129），
 *      即 1–2px AA、**没有半影**。这一条正好和 1305948413872267265 那条"要 soft"
 *      的帖子相反 —— 远景岛影是硬的，近景接触影才要软。
 *   ④ 白沫**碎屑**：水里零散小白条，长 4–10px、宽 1–2px，随机朝向，密度很低
 *      （这片水面 1000px² 里约 1 条），离开岸 10–80px 都有，越远越少。
 *
 * ── 为什么这样写 ────────────────────────────────────────────────────────
 *   · 水面用**一个纯色**填，不做 distance-to-shore 混合。实测已经证明没有梯度，
 *     任何梯度都会把"干净"的观感做脏（A/B 里灰度差会从 0 涨到 2% 以上）。
 *   · 白线**屏幕定宽 2px**，不随地块大小缩放：片子相机在推，线宽始终 2px。
 *   · 白线相对陆地轮廓**外扩 2px**（先在外侧落白，暗缝压在陆地那一侧），
 *     这就是 ①→② 的取样顺序；同一条轮廓上直接画白线会吃进陆地半个像素。
 *   · 影用平涂多边形（不是 canvas 的 blur shadow），因为实测边界只有 1–2px。
 *     canvas shadowBlur 最小也得 4px 起跳，做出来立刻变成"雾"。
 */

export const MEASURED = {
  ref: [640, 602],           // 主量测片画幅
  water: [91, 123, 129],     // 水面平色（30×30 rect：min==max==mean）
  shadow: [51, 85, 86],      // 水里岛影平色
  shadowEdgeAA: 2,           // 影→水过渡像素数（实测 2）
  seam: [95, 111, 116],      // 岸内侧暗缝色
  seamWidth: [1, 3],         // 暗缝宽（含 AA）
  foam: [239, 255, 246],     // 白沫峰值色（不是纯白）
  foamCore: 2,               // 白沫核心宽
  foamAA: 1,                 // 白沫两侧 AA
  foamOffset: 2,             // 白沫相对陆地轮廓的外扩距离
  shelfWidth: 0,             // **浅水带 0px**（负面结论，见 ① ）
  fleck: { min: 4, max: 10, width: [1, 2], per1000: 1 },
};

/** 水面在任何距离上的颜色：实测是常数。留成函数是为了让 lab 能画"剖面"。 */
export function waterAt(_distPx) {
  return MEASURED.water.slice();
}

/** 岛影颜色：平涂，不做距离衰减。 */
export function shadowAt(_distPx) {
  return MEASURED.shadow.slice();
}

const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** 环 → 逐点法线（屏幕空间，外法线取"多边形绕向决定"的那侧，这里统一按逆时针外扩）。 */
export function ringNormals(ring) {
  const n = ring.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const p = ring[(i - 1 + n) % n], q = ring[(i + 1) % n];
    let dx = q[0] - p[0], dy = q[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    // 逆时针环的外法线 = 切线右转 90°
    out[i] = [dy / l, -dx / l];
  }
  return out;
}

/** 简单的斜接外扩：d 为像素。尖角处夹到 2.2d，避免长刺。 */
export function offsetRing(ring, d) {
  const nm = ringNormals(ring);
  return ring.map((p, i) => [p[0] + nm[i][0] * d, p[1] + nm[i][1] * d]);
}

function traceRing(ctx, ring) {
  ctx.beginPath();
  ctx.moveTo(ring[0][0], ring[0][1]);
  for (let i = 1; i < ring.length; i++) ctx.lineTo(ring[i][0], ring[i][1]);
  ctx.closePath();
}

/**
 * 画一条岸线：暗缝（压在陆侧）→ 白沫（外扩 foamOffset）。
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<Array<[number,number]>>} rings 屏幕空间环（逆时针）
 * @param {{scale?:number}} opt  scale 只用于"是否沿用屏幕定宽"，默认 1 = 定宽
 */
export function strokeShore(ctx, rings, opt = {}) {
  const s = opt.scale || 1;
  const fw = MEASURED.foamCore * s;
  const sw = (MEASURED.seamWidth[0] + MEASURED.seamWidth[1]) / 2 * s;
  const off = MEASURED.foamOffset * s;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // ① 白沫：外扩环上画 core + 外侧 1px AA（用两条描边模拟实测剖面）
  for (const ring of rings) {
    const o = offsetRing(ring, off);
    traceRing(ctx, o);
    ctx.strokeStyle = rgb(MEASURED.foam, 0.55);   // AA 边
    ctx.lineWidth = fw + 2;
    ctx.stroke();
    traceRing(ctx, o);
    ctx.strokeStyle = rgb(MEASURED.foam, 1);
    ctx.lineWidth = fw;
    ctx.stroke();
  }

  // ② 暗缝：原轮廓上，压在陆地那一侧
  for (const ring of rings) {
    traceRing(ctx, ring);
    ctx.strokeStyle = rgb(MEASURED.seam, 1);
    ctx.lineWidth = sw;
    ctx.stroke();
  }
  ctx.restore();
}

/** 水面 + 岛影，都是平涂。shadowRings 为影子多边形（已含偏移）。 */
export function drawFlatWater(ctx, w, h, shadowRings = []) {
  ctx.save();
  ctx.fillStyle = rgb(MEASURED.water);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = rgb(MEASURED.shadow);
  for (const r of shadowRings) { traceRing(ctx, r); ctx.fill(); }
  ctx.restore();
}

/** 确定性 LCG：影/沫碎屑都要可复测。 */
export function lcg(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/**
 * 水上碎沫：短白条，随机朝向。密度按 1000px² 一条算（实测）。
 * @returns {Array<{x:number,y:number,len:number,ang:number,w:number}>}
 */
export function foamFlecks(ring, bbox, seed = 7) {
  const rnd = lcg(seed);
  const area = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]);
  const n = Math.round(area / 1000 * MEASURED.fleck.per1000);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x: bbox[0] + rnd() * (bbox[2] - bbox[0]),
      y: bbox[1] + rnd() * (bbox[3] - bbox[1]),
      len: MEASURED.fleck.min + rnd() * (MEASURED.fleck.max - MEASURED.fleck.min),
      ang: rnd() * Math.PI,
      w: MEASURED.fleck.width[0] + rnd(),
    });
  }
  return out;
}

export function drawFlecks(ctx, flecks, alpha = 0.75) {
  ctx.save();
  ctx.strokeStyle = rgb(MEASURED.foam, alpha);
  ctx.lineCap = 'round';
  for (const f of flecks) {
    ctx.lineWidth = f.w;
    ctx.beginPath();
    ctx.moveTo(f.x - Math.cos(f.ang) * f.len / 2, f.y - Math.sin(f.ang) * f.len / 2);
    ctx.lineTo(f.x + Math.cos(f.ang) * f.len / 2, f.y + Math.sin(f.ang) * f.len / 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** 岛影多边形：把岛屿轮廓往光反方向平移 + 竖向压扁（片中影比岛本体窄）。 */
export function dropShadowRing(ring, dx, dy, squash = 1) {
  return ring.map(([x, y]) => [x + dx, y + dy * squash]);
}

/* ── 重构补充：R 世界里的硬水线 ─────────────────────────────────────────────
 * 环来自 core/shore-loops.traceShoreLoops（陆在左、法线指水），与 ringNormals 的 [dy,-dx] 同口径，
 * 所以 offsetRing(ring, +d) 在世界 xz 上同样是往水里扩。
 * 片子里线宽是"屏幕定宽 2px"。waterlineForWorld 的 seam/foam/foamAA 仍是旧的世界宽近似（pxToWorld 把 2px 换成
 * 世界宽度，默认 0.025）留作兼容/对照；显示层改用结果里的 screen（第 58 批，见文件尾：着色器里按像素偏移）。
 * 碎沫与岛影：第 59 批起 screen.flecks / screen.shadow 也是屏幕定像素（离岸 10–80px、长 4–10px、宽 1–2px；岛影平移
 *   (9, 19×0.94)px = REACode/waterlinelab.html 的 dropShadowRing(ring, 9, 19, 0.94)）；上面的 flecks/shadow 世界单位版留作对照。
 * 结论① 浅水带 0px —— 本层不画任何离岸渐变，水面颜色交给场景水体本身。
 */
import { shoreRings } from './coast-edges.js';

/** 世界岸线环 → [[x,z],...]（与原模块的 ring 同形）。 */
export function worldRings(world) {
  return shoreRings(world).map((r) => r.pts);
}

/** 沿一个环建一条贴水的平带（offset0→offset1，向水为正）。返回 {positions,indices}（无色，材质给色）。 */
export function ringBand(ring, off0, off1, y) {
  const a = off0 === 0 ? ring : offsetRing(ring, off0), b = offsetRing(ring, off1);
  const n = ring.length, positions = new Float32Array(n * 6), indices = [];
  for (let i = 0; i < n; i++) {
    positions.set([a[i][0], y, a[i][1], b[i][0], y, b[i][1]], i * 6);
    const j = (i + 1) % n;
    indices.push(i * 2, j * 2, j * 2 + 1, i * 2, j * 2 + 1, i * 2 + 1);
  }
  return { positions, indices: new Uint32Array(indices) };
}

/** 碎沫（结论④）：离岸 10–80px、越远越少、每 1000px² 一条 —— 按环带面积折算。 */
export function worldFlecks(ring, { pxToWorld = 0.025, seed = 7 } = {}) {
  const rnd = lcg(seed), F = MEASURED.fleck;
  const nm = ringNormals(ring), n = ring.length;
  let per = 0;
  const cum = [0];
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(per); }
  const bandPx2 = (per / pxToWorld) * 70;
  const count = Math.round((bandPx2 / 1000) * F.per1000 * 0.5); // 越远越少：线性衰减 → 平均密度一半
  const out = [];
  for (let k = 0; k < count; k++) {
    const s = rnd() * per;
    let i = 0;
    while (i < n - 1 && cum[i + 1] < s) i++;
    const f = (s - cum[i]) / Math.max(1e-9, cum[i + 1] - cum[i]);
    const a = ring[i], b = ring[(i + 1) % n];
    const d = (10 + 70 * (1 - Math.sqrt(1 - rnd()))) * pxToWorld; // 密度 ∝ (1 - d/80)
    const nx = nm[i][0], nz = nm[i][1];
    out.push({
      x: a[0] + (b[0] - a[0]) * f + nx * d,
      z: a[1] + (b[1] - a[1]) * f + nz * d,
      len: (F.min + rnd() * (F.max - F.min)) * pxToWorld,
      ang: rnd() * Math.PI,
      w: (F.width[0] + rnd()) * pxToWorld,
      dist: d,
    });
  }
  return out;
}

/**
 * 整个世界的水线（纯数据）。
 * @returns {{rings, seam:{positions,indices}[], foam:{...}[], foamAA:{...}[], flecks:Array, shadow:Array<[number,number][]>, pxToWorld:number}}
 *   seam 压在陆侧（原轮廓向陆 1–3px）；foam 外扩 foamOffset 后 2px 核心 + 两侧 1px AA；shadow 是平涂岛影环。
 */
export function waterlineForWorld(world, { pxToWorld = 0.025, y = 0.02, seed = 7, flecks = true, shadow = [0.18, 0.38] } = {}) {
  const rings = worldRings(world);
  const M = MEASURED, p = pxToWorld;
  const sw = ((M.seamWidth[0] + M.seamWidth[1]) / 2) * p;
  const off = M.foamOffset * p, fw = M.foamCore * p, aa = M.foamAA * p;
  const seam = [], foam = [], foamAA = [], fl = [];
  rings.forEach((ring, i) => {
    seam.push(ringBand(ring, -sw, 0, y));
    foamAA.push(ringBand(ring, off - fw / 2 - aa, off + fw / 2 + aa, y + 0.001));
    foam.push(ringBand(ring, off - fw / 2, off + fw / 2, y + 0.002));
    if (flecks) fl.push(...worldFlecks(ring, { pxToWorld: p, seed: seed + i * 17 }));
  });
  // 平涂岛影：环整体往光反方向平移（实测 1–2px 硬边、无半影 —— 结论③）
  // 只给"外环"落影：湖（陆地里的洞）的环绕向相反，平移后填实会把整片湖涂黑
  const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  const areas = rings.map(area);
  const big = areas.reduce((m, a) => (Math.abs(a) > Math.abs(m) ? a : m), 0);
  const sh = shadow ? rings.filter((_, i) => Math.sign(areas[i]) === Math.sign(big)).map((r) => dropShadowRing(r, shadow[0], shadow[1], 1)) : [];
  const screen = screenBandsForRings(rings, { y });
  // 第 59 批：碎沫 / 岛影也屏幕定像素（显示层默认用这两项；上面世界单位的 flecks / shadow 留作对照）
  screen.flecks = flecks ? rings.map((r, i) => screenFlecks(r, { seed: seed + i * 17, y: y + 0.002 })) : [];
  screen.shadow = shadow ? { rings: rings.filter((_, i) => Math.sign(areas[i]) === Math.sign(big)), shiftPx: SHADOW_SHIFT_PX.slice(), y: 0.012 } : null;
  return { rings, seam, foam, foamAA, flecks: fl, shadow: sh, pxToWorld: p, screen };
}

/* ── 第 58 批（approxa）：真正的屏幕定宽 ─────────────────────────────────────────
 * 补前：上面 waterlineForWorld 把 2px 按 pxToWorld=0.025 折成世界宽 0.05 → 相机一推一拉线就粗细跟着变
 *   （浏览器读数 tests/waterline-browser.cjs：r57-water-preview 默认相机 ×0.5/×1/×2 距离，白沫核 1.59/1.00/0.47px）。
 * 片中（1666429884208381953）相机在推、白沫核始终 2px、外扩始终 2px、暗缝 1–3px。
 * 补后：带子的顶点只存"岸线上的基点 + 前后邻点 + 水法线 + 像素偏移 offPx"，真正的偏移在顶点着色器里
 *   做：基点和前后邻点各投到屏幕，取屏幕切线的斜接法线（朝水那侧由世界水法线的投影定），按 offPx 像素
 *   平移 —— 任何缩放下核宽都是 foamCore 像素。暗缝是贴岸竖墙：着色器按"世界 +y 一单位投到屏幕几像素"
 *   把墙抬到 upPx 像素高。screenBandVertex 是同一算式的 JS 版（测试与 lab 读数用）。
 *   补后同一读数 2.03/2.02/2.00px；斜接在屏幕上转角 >126° 的尖刺处夹到 0.45 倍防长刺（逐段 >90% 恰 2px）。
 */

/** 屏幕定宽带的顶点数据：每个岸线点出两个顶点（offPx 为 px0 / px1，向水为正）。 */
export function ringScreenBand(ring, px0, px1, y) {
  const n = ring.length, nm = ringNormals(ring);
  const positions = new Float32Array(n * 6), prev = new Float32Array(n * 6), next = new Float32Array(n * 6);
  const normal = new Float32Array(n * 4), offPx = new Float32Array(n * 2), indices = [];
  for (let i = 0; i < n; i++) {
    const p = ring[i], a = ring[(i - 1 + n) % n], b = ring[(i + 1) % n];
    for (let s = 0; s < 2; s++) {
      const v = i * 2 + s;
      positions.set([p[0], y, p[1]], v * 3); prev.set([a[0], y, a[1]], v * 3); next.set([b[0], y, b[1]], v * 3);
      normal.set(nm[i], v * 2); offPx[v] = s ? px1 : px0;
    }
    const j = (i + 1) % n;
    indices.push(i * 2, j * 2, j * 2 + 1, i * 2, j * 2 + 1, i * 2 + 1);
  }
  return { positions, prev, next, normal, offPx, indices: new Uint32Array(indices) };
}

/** 贴岸竖墙（暗缝）：底边 y0、顶边 y1 再往上抬 upPx 像素（着色器里按屏幕竖向像素折算）。 */
export function ringScreenWall(ring, { out = 0.004, y0 = 0, y1 = 0.02, upPx = 2 } = {}) {
  const r = offsetRing(ring, out), n = r.length, positions = new Float32Array(n * 6), up = new Float32Array(n * 2), indices = [];
  for (let i = 0; i < n; i++) {
    positions.set([r[i][0], y0, r[i][1], r[i][0], y1, r[i][1]], i * 6);
    up[i * 2 + 1] = upPx;
    const j = (i + 1) % n; indices.push(i * 2, j * 2, j * 2 + 1, i * 2, j * 2 + 1, i * 2 + 1);
  }
  return { positions, upPx: up, indices: new Uint32Array(indices) };
}

/** 全部岸线环的屏幕定宽带：暗缝墙 / 白沫 AA（含两侧 1px）/ 白沫核（外扩 foamOffset、宽 foamCore） */
export function screenBandsForRings(rings, { y = 0.02 } = {}) {
  const M = MEASURED, off = M.foamOffset, fw = M.foamCore, aa = M.foamAA;
  const sw = (M.seamWidth[0] + M.seamWidth[1]) / 2;
  return {
    seam: rings.map((r) => ringScreenWall(r, { y1: y, upPx: sw })),
    foamAA: rings.map((r) => ringScreenBand(r, off - fw / 2 - aa, off + fw / 2 + aa, y + 0.001)),
    foam: rings.map((r) => ringScreenBand(r, off - fw / 2, off + fw / 2, y + 0.002)),
  };
}

/**
 * 顶点着色器的 JS 版：带上第 v 个顶点投到屏幕后的像素坐标 [sx, sy]（y 向下）。
 * viewProj = 列主序 16 元（THREE 的 camera.projectionMatrix × matrixWorldInverse 的 elements），W×H 绘制缓冲像素，
 * dpr 像素比（offPx 是 CSS 像素，乘 dpr 换成缓冲像素，与着色器的 uPx 同口径）。
 */
export function screenBandVertex(band, v, viewProj, W, H, dpr = 1) {
  const m = viewProj;
  const clip = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[3] * x + m[7] * y + m[11] * z + m[15]];
  const toS = (c) => [c[0] / c[2] * 0.5 * W, c[1] / c[2] * 0.5 * H];
  const P = band.positions, A = band.prev, B = band.next, i = v * 3;
  const c = clip(P[i], P[i + 1], P[i + 2]), s = toS(c), sp = toS(clip(A[i], A[i + 1], A[i + 2])), sn = toS(clip(B[i], B[i + 1], B[i + 2]));
  const nz = (x, y, fx, fy) => { const l = Math.hypot(x, y); return l > 1e-5 ? [x / l, y / l] : [fx, fy]; };
  const t2r = nz(sn[0] - s[0], sn[1] - s[1], 1, 0), t1 = nz(s[0] - sp[0], s[1] - sp[1], t2r[0], t2r[1]), t2 = nz(sn[0] - s[0], sn[1] - s[1], t1[0], t1[1]);
  const n1 = [-t1[1], t1[0]], n2 = [-t2[1], t2[0]];
  let mm = nz(n1[0] + n2[0], n1[1] + n2[1], n1[0], n1[1]);
  const sc = 1 / Math.max(0.45, mm[0] * n1[0] + mm[1] * n1[1]);
  const nx = band.normal[v * 2], nzw = band.normal[v * 2 + 1];
  const sw = toS(clip(P[i] + nx * 0.01, P[i + 1], P[i + 2] + nzw * 0.01));
  if ((sw[0] - s[0]) * mm[0] + (sw[1] - s[1]) * mm[1] < 0) mm = [-mm[0], -mm[1]];
  const o = band.offPx[v] * dpr * sc;
  return [W / 2 + s[0] + mm[0] * o, H / 2 - (s[1] + mm[1] * o)];
}

/* ── 第 59 批：碎沫 / 岛影屏幕定像素 ─────────────────────────────────────────────
 * 补前：worldFlecks 把 10–80px 离岸距离、4–10px 长、1–2px 宽都按 pxToWorld=0.025 折成世界尺寸，岛影平移 (.18,.38) 世界单位
 *   → 相机一推一拉碎沫跟着胖瘦、岛影跟着远近（与第 58 批前的白沫同病）。
 * 补后：碎沫四个顶点都存岸线锚点 + 水法线，着色器把锚点投到屏幕后沿「世界水法线的屏幕方向」平移 distPx，再按
 *   corner（以碎沫中心为原点、屏幕像素、y 向下）展开；岛影顶点就是外环原位，着色器整体平移 SHADOW_SHIFT_PX。
 *   screenPointVertex 是同一算式的 JS 版（tests/waterline.mjs ⑦ 读三档缩放）。
 */
export const SHADOW_SHIFT_PX = [9, 19 * 0.94];

/** 一个环的屏幕定像素碎沫：count 按参考比例 refPxToWorld 折算（同一批碎沫，任何缩放下都是这些个）。 */
export function screenFlecks(ring, { refPxToWorld = 0.025, seed = 7, y = 0.022 } = {}) {
  const rnd = lcg(seed), F = MEASURED.fleck, nm = ringNormals(ring), n = ring.length;
  let per = 0; const cum = [0];
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(per); }
  const count = Math.round(((per / refPxToWorld) * 70 / 1000) * F.per1000 * 0.5);
  const positions = new Float32Array(count * 12), normal = new Float32Array(count * 8), distPx = new Float32Array(count * 4), corner = new Float32Array(count * 8), indices = [];
  const meta = [];
  for (let k = 0; k < count; k++) {
    const s = rnd() * per;
    let i = 0; while (i < n - 1 && cum[i + 1] < s) i++;
    const f = (s - cum[i]) / Math.max(1e-9, cum[i + 1] - cum[i]), a = ring[i], b = ring[(i + 1) % n];
    const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
    const d = 10 + 70 * (1 - Math.sqrt(1 - rnd())), len = F.min + rnd() * (F.max - F.min), ang = rnd() * Math.PI, w = F.width[0] + rnd();
    const ux = Math.cos(ang) * len / 2, uy = Math.sin(ang) * len / 2, vx = -Math.sin(ang) * w / 2, vy = Math.cos(ang) * w / 2;
    const cs = [[-ux - vx, -uy - vy], [ux - vx, uy - vy], [ux + vx, uy + vy], [-ux + vx, -uy + vy]];
    for (let c = 0; c < 4; c++) {
      const v = k * 4 + c;
      positions.set([x, y, z], v * 3); normal.set(nm[i], v * 2); distPx[v] = d; corner.set(cs[c], v * 2);
    }
    indices.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
    meta.push({ distPx: d, len, w, ang });
  }
  return { positions, normal, distPx, corner, indices: new Uint32Array(indices), meta };
}

/**
 * 碎沫 / 岛影顶点着色器的 JS 版：第 v 个顶点的屏幕像素坐标 [sx, sy]（y 向下）。
 * 锚点投屏 → 沿水法线屏幕方向平移 distPx → 加 corner/shift（屏幕像素，y 向下）。dpr 同 screenBandVertex。
 */
export function screenPointVertex(mesh, v, viewProj, W, H, dpr = 1, shiftPx = null) {
  const m = viewProj, P = mesh.positions, i = v * 3;
  const clip = (x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[3] * x + m[7] * y + m[11] * z + m[15]];
  const toS = (c) => [c[0] / c[2] * 0.5 * W, c[1] / c[2] * 0.5 * H];
  let s = toS(clip(P[i], P[i + 1], P[i + 2]));
  if (mesh.distPx) {
    const nx = mesh.normal[v * 2], nz = mesh.normal[v * 2 + 1], sw = toS(clip(P[i] + nx * 0.01, P[i + 1], P[i + 2] + nz * 0.01));
    const dx = sw[0] - s[0], dy = sw[1] - s[1], l = Math.hypot(dx, dy) || 1, o = mesh.distPx[v] * dpr;
    s = [s[0] + dx / l * o, s[1] + dy / l * o];
  }
  const c = shiftPx || (mesh.corner ? [mesh.corner[v * 2], mesh.corner[v * 2 + 1]] : [0, 0]);
  return [W / 2 + s[0] + c[0] * dpr, H / 2 - s[1] + c[1] * dpr];
}
