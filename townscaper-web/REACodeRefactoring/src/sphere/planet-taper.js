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
export function taperComponent(cells, base, prev, D, comp, { r, R, cap, edgeFrac = 0.3, iters = 300, smooth = 2 } = {}) {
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
  const delta = ks.map(() => [0, 0, 0]), fixed = new Uint8Array(ks.length);
  const centre = new Map(comp.map((id) => [id, norm(cells[id].ring.reduce((a, k) => [a[0] + prev[k][0], a[1] + prev[k][1], a[2] + prev[k][2]], [0, 0, 0]))]));
  let boundary = 0;
  for (let i = 0; i < ks.length; i++) {
    if (!outside[i]) continue;
    const k = ks[i], p = prev[k];
    let v = [0, 0, 0];
    for (const id of comp) if (cells[id].ring.includes(k)) { const c = centre.get(id); v = [v[0] + c[0] - p[0], v[1] + c[1] - p[1], v[2] + c[2] - p[2]]; }
    v = tangent(v, p); const lv = len(v); if (lv < 1e-12) continue;
    let minEdge = Infinity; for (const j of nb[i]) minEdge = Math.min(minEdge, len(sub(prev[ks[j]], p)) * r);
    const m = Math.min(step, minEdge * edgeFrac);
    delta[i] = [v[0] / lv * m, v[1] / lv * m, v[2] / lv * m]; fixed[i] = 1; boundary++;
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
  return { moved, boundary, inward: step, want };
}
