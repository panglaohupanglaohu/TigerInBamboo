/**
 * planet-taper.js — 第 58 批 terra：spheretown 宽高原的"墙体收分"近似（1769641473895432220
 * "a 'mushrooming' issue where tall mountains get weirdly wide. I managed to mitigate this by a … relax step
 * where all module-containing cells try to achieve their desired shape and size"）。
 *
 * planet.js 的 'shape' 求解器把一整片高原当作一个相似变换绕质心测地缩放；高原张角 > ~70°（farAng > 1.2）
 * 时测地缩放在对跖点附近发散，只能原样不缩、标 unresolved —— 默认星球上 1、2 层的大陆（605/548 格、
 * 几乎覆盖全球）每层都是这样，宽高原整片"蘑菇化"。
 *
 * 收分：不要中心。高原**每一圈岸墙**都按墙体倾斜上限 L·tan(maxLean) 往高原内侧收一步（墙体收分），
 * 内部角点的位移取边界位移的**调和延拓**（Jacobi 迭代：每个内点取邻点位移平均）。对圆盘形高原，
 * 均匀内收边界的调和延拓恰是线性场 = 原 'shape' 的相似缩放；对环球大陆它不需要中心、不会发散。
 * 收多少：按"面积欠账 / 周长"求需要的内收量，再被倾斜上限和局部边长（防折叠）截住。内收会把海 / 低层
 * 让出来（低层墙向外倾，仍受同一上限）。墙体沿径向发散的几何下界仍在：每层最多收 cap，收不完的留给上一层。
 */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const tangent = (v, n) => { const d = dot(v, n); return [v[0] - n[0] * d, v[1] - n[1] * d, v[2] - n[2] * d]; };
const ringArea = (ring) => { let s = 0; for (let i = 1; i + 1 < ring.length; i++) s += len(cross(sub(ring[i], ring[0]), sub(ring[i + 1], ring[0]))) / 2; return s; };

/**
 * 在单位方向 D（prev 的拷贝）上对一个连通高原 comp 做一步收分。返回 { moved, boundary, inward, want }。
 * cap：本层墙最大横移（世界单位）；r：本层半径；R：海平面半径；edgeFrac：内收不超过邻边长的比例（防折叠）。
 */
export function taperComponent(cells, base, prev, D, comp, { r, R, cap, edgeFrac = 0.3, iters = 300, smooth = 2, fill = false, limits = null, legacy = null } = {}) {
  const inComp = new Set(comp), ks = [...new Set(comp.flatMap((id) => cells[id].ring))], idx = new Map(ks.map((k, i) => [k, i]));
  const nb = ks.map(() => new Set());
  for (const id of comp) { const g = cells[id].ring; for (let i = 0; i < g.length; i++) { const a = idx.get(g[i]), b = idx.get(g[(i + 1) % g.length]); nb[a].add(b); nb[b].add(a); } }
  // 边界：被高原外的格子碰到的角点
  const outside = new Uint8Array(ks.length);
  for (const id of comp) for (const o of cells[id].nb) if (o >= 0 && !inComp.has(o)) for (const k of cells[o].ring) if (idx.has(k)) outside[idx.get(k)] = 1;
  let aNow = 0, aWant = 0, perim = 0;
  for (const id of comp) {
    aNow += ringArea(cells[id].ring.map((k) => prev[k])) * r * r; aWant += ringArea(cells[id].ring.map((k) => base[k])) * R * R;
    const g = cells[id].ring;
    for (let i = 0; i < g.length; i++) { const a = idx.get(g[i]), b = idx.get(g[(i + 1) % g.length]); if (outside[a] && outside[b]) { const shared = cells[id].nb.some((o) => o >= 0 && !inComp.has(o) && cells[o].ring.includes(g[i]) && cells[o].ring.includes(g[(i + 1) % g.length])); if (shared) perim += len(sub(prev[g[i]], prev[g[(i + 1) % g.length]])) * r; } }
  }
  const want = Math.min(1, Math.sqrt(aWant / aNow));
  if (want >= 1 || perim < 1e-12) return { moved: 0, boundary: 0, inward: 0, want };
  const need = (aNow - aWant) / perim, step = Math.min(cap, need);
  // 边界内收方向：碰到它的高原格中心 − 角点，投到切平面
  const delta = ks.map(() => [0, 0, 0]), fixed = new Uint8Array(ks.length), limit = new Float64Array(ks.length);
  const centre = new Map(comp.map((id) => [id, norm(cells[id].ring.reduce((a, k) => [a[0] + prev[k][0], a[1] + prev[k][1], a[2] + prev[k][2]], [0, 0, 0]))]));
  let boundary = 0;
  for (let i = 0; i < ks.length; i++) {
    if (!outside[i]) continue;
    const k = ks[i], p = prev[k];
    let v = [0, 0, 0];
    for (const id of comp) if (cells[id].ring.includes(k)) { const c = centre.get(id); v = [v[0] + c[0] - p[0], v[1] + c[1] - p[1], v[2] + c[2] - p[2]]; }
    v = tangent(v, p); const lv = len(v); if (lv < 1e-12) continue;
    let minEdge = Infinity; for (const j of nb[i]) minEdge = Math.min(minEdge, len(sub(prev[ks[j]], p)) * r);
    const m = Math.min(step, minEdge * (limits ? limits.get(k) ?? edgeFrac : edgeFrac));
    delta[i] = [v[0] / lv * m, v[1] / lv * m, v[2] / lv * m]; fixed[i] = 1; limit[i] = m; boundary++;
  }
  // 岸线锯齿（凸角 / 凹角）各自朝内会把岸格压成扁形：边界位移先沿岸线平滑几轮（只在边界角点之间平均，保持大小 ≤ step）
  for (let it = 0; it < smooth; it++) {
    const next = delta.map((d) => d.slice());
    for (let i = 0; i < ks.length; i++) {
      if (!fixed[i]) continue;
      const a = delta[i].slice(); let n = 1;
      for (const j of nb[i]) if (fixed[j]) { a[0] += delta[j][0]; a[1] += delta[j][1]; a[2] += delta[j][2]; n++; }
      const t = tangent([a[0] / n, a[1] / n, a[2] / n], prev[ks[i]]), lt = len(t), lim = len(delta[i]);
      next[i] = lt > lim && lt > 0 ? t.map((x) => x / lt * lim) : t;
    }
    for (let i = 0; i < ks.length; i++) delta[i] = next[i];
  }
  // 第 62 批 满额收分：平滑只定方向，幅度还原为该角点自己的上限 m（倾斜上限 / 防折叠边长）—— 岸墙每个角点都把倾斜预算用满
  if (fill) for (let i = 0; i < ks.length; i++) { if (!fixed[i] || legacy?.has(ks[i])) continue; const ld = len(delta[i]); if (ld > 1e-15) { const m = limit[i] / ld; delta[i] = delta[i].map((x) => x * m); } }
  // 内部：调和延拓（Jacobi）
  for (let it = 0; it < iters; it++) {
    let change = 0;
    for (let i = 0; i < ks.length; i++) {
      if (fixed[i] || !nb[i].size) continue;
      const a = [0, 0, 0]; for (const j of nb[i]) { a[0] += delta[j][0]; a[1] += delta[j][1]; a[2] += delta[j][2]; }
      const n = nb[i].size, t = tangent([a[0] / n, a[1] / n, a[2] / n], prev[ks[i]]);
      change = Math.max(change, len(sub(t, delta[i]))); delta[i] = t;
    }
    if (change < step * 1e-4) break;
  }
  let moved = 0;
  for (let i = 0; i < ks.length; i++) { const k = ks[i], d = delta[i]; if (!len(d)) continue; D[k] = norm([prev[k][0] + d[0] / r, prev[k][1] + d[1] / r, prev[k][2] + d[2] / r]); moved++; }
  return { moved, boundary, inward: step, want, ks, outside };
}

/**
 * 第 62 批（原创，自创完成 spheretown 受阻项）：护栏收分 taperGuarded。
 * 复核发现第 59 批"已达几何下界 95%"的判断不成立：28.4° 的最大倾斜来自窄高原，宽高原岸墙的真实瓶颈是
 * 防折叠系数 edgeFrac=0.3 与平滑削幅 —— 倾斜预算远没用满。护栏收分：每个岸墙角点先给大预算
 * （edgeFrac=hiFrac + 满额 fill），做一次收分后逐格检查 ① 是否翻折（局部环绕向反转）② 相对海平面原形的
 * 相似拟合误差是否超过 shapeMax；不合格格子的岸角点预算乘 back 回退，再重算，最多 rounds 轮；
 * 最后一轮仍不合格的角点退回旧系数 edgeFrac 且不满额（= 第 58 批 'taper' 的做法）。
 * 结果：在不翻折、形状误差有界的前提下尽量吃满倾斜预算。
 */
export function taperGuarded(cells, base, prev, D, comp, { r, R, cap, edgeFrac = 0.3, hiFrac = 0.5, shapeMax = 0.3, back = 0.7, rounds = 5, ...rest } = {}) {
  const limits = limitsInit(cells, comp, hiFrac), legacy = new Set(), D0 = D.map((d) => d.slice());
  let res = null, bad = [];
  for (let round = 0; round <= rounds; round++) {
    for (let k = 0; k < D.length; k++) D[k] = D0[k].slice();
    res = taperComponent(cells, base, prev, D, comp, { r, R, cap, edgeFrac, fill: true, limits, legacy, ...rest });
    bad = comp.filter((id) => cellBad(cells[id].ring, base, D, shapeMax));
    if (!bad.length) break;
    const last = round === rounds - 1;
    for (const id of bad) for (const k of cells[id].ring) if (limits.has(k)) { limits.set(k, last ? edgeFrac : Math.max(edgeFrac, limits.get(k) * back)); if (last) legacy.add(k); }
  }
  return { ...res, guarded: true, bad: bad.length };
}
const limitsInit = (cells, comp, f) => { const m = new Map(); for (const id of comp) for (const k of cells[id].ring) m.set(k, f); return m; };
function cellBad(ring, base, D, shapeMax) {
  const act = ring.map((k) => D[k]), des = ring.map((k) => base[k]), n = ring.length;
  const ma = norm(act.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0])), md = norm(des.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]));
  for (let i = 0; i < n; i++) if (dot(cross(sub(act[i], ma), sub(act[(i + 1) % n], ma)), ma) <= 0) return true;
  const frame = (c) => { const ref = Math.abs(c[1]) < .9 ? [0, 1, 0] : [1, 0, 0], t1 = norm(cross(c, ref)); return [t1, cross(c, t1)]; };
  const [d1, d2] = frame(md), [a1, a2] = frame(ma);
  const P = des.map((p) => { const d = sub(p, md); return [dot(d, d1), dot(d, d2)]; }), Q = act.map((p) => { const d = sub(p, ma); return [dot(d, a1), dot(d, a2)]; });
  const cP = P.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), cQ = Q.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
  let sc = 0, ss = 0, dd = 0, edge = 0;
  P.forEach((p, i) => { const x = [p[0] - cP[0], p[1] - cP[1]], y = [Q[i][0] - cQ[0], Q[i][1] - cQ[1]]; sc += x[0] * y[0] + x[1] * y[1]; ss += x[0] * y[1] - x[1] * y[0]; dd += x[0] * x[0] + x[1] * x[1]; });
  const a = sc / dd, b = ss / dd; let err = 0;
  P.forEach((p, i) => { const x = [p[0] - cP[0], p[1] - cP[1]], y = [Q[i][0] - cQ[0], Q[i][1] - cQ[1]]; err += (a * x[0] - b * x[1] - y[0]) ** 2 + (b * x[0] + a * x[1] - y[1]) ** 2; edge += Math.hypot(Q[i][0] - Q[(i + 1) % n][0], Q[i][1] - Q[(i + 1) % n][1]); });
  return Math.sqrt(err / n) / (edge / n) > shapeMax;
}
