// 小队布阵（2026-12-02 用户：「龙纛士兵那个布阵就没法看」）。
// 学自 Bad North 来源视频——这些片子当年被判「参考/无关」，其实都是布阵素材：
//   815236105079398400 「irregular is the new hex」185 帧：一队占一格、格内收成紧凑方块、四队各占一格互不重叠；
//                       行军沿虚线路径成纵队，到格后重新收拢。
//   817323301357948928 421 帧：三团方阵，一队 9 人近景——行列整齐但带轻微错位，不是机械网格。
//   978194866520944641 / 1239901715266244609：三支小队方阵列队、蓝黄单位列阵拦截。
//   984703192465330176 163 帧：8 人举圆盾围成一圈——被包围时转圆阵，盾朝外。
// 旧实现的毛病（citadelBattle.slotFor）：12 人排成 6×2 细长横线，横向间距 0.085 < 身体直径 0.11，分离力和阵位一直打架；
// 序号固定分配，换朝向时人人交叉穿行；矛队与盾刀队接战时共用一个目标格，24 人叠成一团。
// 单位：格（buildQuadGrid hexSize 1 → 格边约 0.4，内切半径约 0.2）。

const TAU = Math.PI * 2;
const hash = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

/** 方阵站位：正面朝 face（atan2(dx,dz) 口径），整块以格心为中心；前排 rank 0。轻微错位（jitter，按间距比例）让队形像人不像网格。 */
export function blockSlots(n, face, { spacing = 0.12, jitter = 0.06, seed = 1, depth = 0 } = {}) {
  if (n <= 0) return [];
  const cols = Math.max(2, Math.min(n, Math.round(Math.sqrt(n * 1.35)))), rows = Math.ceil(n / cols);
  const fx = Math.sin(face), fz = Math.cos(face), rx = Math.cos(face), rz = -Math.sin(face);
  const out = [];
  for (let i = 0; i < n; i++) {
    const rank = Math.floor(i / cols), inRow = rank === rows - 1 ? n - rank * cols : cols, col = i % cols;
    const lat = (col - (inRow - 1) / 2) * spacing + (hash(i, seed) - 0.5) * jitter * spacing;
    const fwd = ((rows - 1) / 2 - rank) * spacing + (hash(i, seed + 7) - 0.5) * jitter * spacing - depth;
    out.push({ x: rx * lat + fx * fwd, z: rz * lat + fz * fwd, rank });
  }
  return out;
}

/** 圆阵：被两面以上来敌包围时，盾朝外围成一圈（984703192465330176）；人多时内圈再补一圈。 */
export function ringSlots(n, face, { spacing = 0.12 } = {}) {
  const out = [], outer = n <= 9 ? n : Math.ceil(n * 0.65), inner = n - outer;
  const ring = (k, r, off) => { for (let i = 0; i < k; i++) { const a = face + off + (i / k) * TAU; out.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, rank: 0, out: a }); } };
  ring(outer, Math.max(spacing * 1.05, (outer * spacing) / TAU), 0);
  if (inner) ring(inner, Math.max(spacing * 0.5, (inner * spacing) / TAU), Math.PI / Math.max(1, inner));
  return out;
}

/** 就近分配：总移动最短的贪心匹配（n ≤ 16，n² 对足够快），换朝向时队员只做小幅挪位、不交叉穿行。 */
export function assignSlots(members, slots, center) {
  const pairs = [];
  members.forEach((u, i) => slots.forEach((s, j) => pairs.push([Math.hypot(center.x + s.x - u.x, center.z + s.z - u.z), i, j])));
  pairs.sort((a, b) => a[0] - b[0]);
  const usedU = new Set(), usedS = new Set(), out = new Array(members.length);
  for (const [, i, j] of pairs) { if (usedU.has(i) || usedS.has(j)) continue; usedU.add(i); usedS.add(j); out[i] = slots[j]; if (usedU.size === members.length) break; }
  return out;
}

/** 朝向平滑：每次重排最多转 maxTurn 弧度，来敌切换时整队缓转，不会一帧调头。 */
export function turnToward(prev, next, maxTurn = 0.5) {
  if (prev == null || !Number.isFinite(prev)) return next;
  let d = ((next - prev + Math.PI) % TAU + TAU) % TAU - Math.PI;
  if (Math.abs(d) > maxTurn) d = Math.sign(d) * maxTurn;
  return prev + d;
}

/** 一队一格：按顺序给每队认领目标格；想要的格被前队占了，就在其附近找空格（偏向己方身后，即 -face 方向），没有空格才共用。
 *  wants[i] 是第 i 队想去的格；cells 是候选格；reach(c, i) 判可达；maxR 是找替补格的半径。 */
export function claimCells(wants, cells, { face = 0, reach = () => true, maxR = 1.6 } = {}) {
  const taken = new Set(), out = [];
  const bx = -Math.sin(face), bz = -Math.cos(face);
  wants.forEach((want, i) => {
    if (!want) { out.push(null); return; }
    if (!taken.has(want.id) && reach(want, i)) { taken.add(want.id); out.push(want); return; }
    const cands = cells.filter((c) => !taken.has(c.id) && c !== want && Math.hypot(c.cx - want.cx, c.cz - want.cz) < maxR)
      .map((c) => { const dx = c.cx - want.cx, dz = c.cz - want.cz; return { c, s: Math.hypot(dx, dz) - 0.35 * (dx * bx + dz * bz) }; })
      .sort((p, q) => p.s - q.s).slice(0, 6);
    const hit = cands.find(({ c }) => reach(c, i))?.c || want;
    taken.add(hit.id); out.push(hit);
  });
  return out;
}

/** 来敌是否从两面以上压来（角度跨度 > 150°）→ 转圆阵。 */
export function surrounded(center, foes, { radius = 1.2, span = 2.6 } = {}) {
  const near = foes.filter((f) => Math.hypot(f.x - center.x, f.z - center.z) < radius);
  if (near.length < 3) return false;
  const angs = near.map((f) => Math.atan2(f.x - center.x, f.z - center.z)).sort((a, b) => a - b);
  let gap = TAU - (angs.at(-1) - angs[0]);
  for (let i = 1; i < angs.length; i++) gap = Math.max(gap, angs[i] - angs[i - 1]);
  return TAU - gap > span;
}

/** 收进格子：REA 只在「单位所在格 = 目标格」时才加阵位偏移（battle-navigation plan.arrived），
 *  阵位若伸出格外，单位走出去就失去偏移、又被拉回格心——在格边来回抖。这里把整块阵按比例缩到格内（离边 margin）。 */
export function fitToCell(slots, cell, margin = 0.04) {
  const pts = cell?.pts; if (!pts || pts.length < 3) return slots;
  const cx = cell.cx, cz = cell.cz;
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a.x * b.z - b.x * a.z; }
  const sgn = area > 0 ? 1 : -1;
  const inside = (x, z) => { let m = Infinity; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ex = b.x - a.x, ez = b.z - a.z, L = Math.hypot(ex, ez) || 1; m = Math.min(m, sgn * (ex * (z - a.z) - ez * (x - a.x)) / L); } return m; };
  const ok = (k) => slots.every((s) => inside(cx + s.x * k, cz + s.z * k) >= margin);
  if (ok(1)) return slots;
  let lo = 0, hi = 1; for (let it = 0; it < 12; it++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return slots.map((s) => ({ ...s, x: s.x * lo, z: s.z * lo }));
}

/** 整队布阵：返回每名队员的阵位偏移（相对目标格心）。spacing ≈ 身体直径；传 cell 时整块收进格内。 */
export function formSquad(members, { face, center, cell = null, radius = 0.055, foes = [], kind = 'foot', prevFace = null, seed = 1 }) {
  const spacing = Math.max(0.11, radius * 2);
  const f = turnToward(prevFace, face);
  const ring = kind !== 'bow' && surrounded(center, foes);
  const slots = fitToCell(ring ? ringSlots(members.length, f, { spacing }) : blockSlots(members.length, f, { spacing, seed, depth: 0 }), cell, radius * 0.6);
  return { face: f, shape: ring ? 'ring' : 'block', spacing, slots: assignSlots(members, slots, center) };
}

// ---- 骑兵阵型（2026-12-08 用户：「骑马也需要有阵型」）----
// 马身长约为肩宽的三倍，步兵方阵的等距格子排不了：并排间距 lat、前后间距 dep 分开给（dragonRig.cavalryFootprint）。
// 四式，阵位按「前 → 后」排序，banner = 纛手位（班直护纛：纛在阵心，不在最前）：
//   line   待命：雁行横队两列，后列错半个马位，从前列的空当里看得见敌人；纛在前列正中。
//   column 行军：二路纵队下山道，纛在第二排。
//   wedge  冲锋：锋矢阵 1-2-3-4，槊骑在尖，纛在第三排正中，弓骑压后翼。
//   ring   被围：纛居中，其余环列朝外。
export function cavalrySlots(n, face, shape = 'line', { lat = 0.3, dep = 0.55 } = {}) {
  if (n <= 0) return { slots: [], banner: -1 };
  const fx = Math.sin(face), fz = Math.cos(face), rx = Math.cos(face), rz = -Math.sin(face);
  const raw = [];   // { l: 横向, f: 纵向（前为正）, rank }
  let banner = 0;
  if (shape === 'ring') {
    const k = n >= 5 ? n - 1 : n, r = Math.max(dep * 0.75, (k * lat * 1.15) / TAU);
    if (n >= 5) raw.push({ l: 0, f: 0, rank: 0, hold: face });
    for (let i = 0; i < k; i++) { const a = (i / k) * TAU; raw.push({ l: Math.sin(a) * r, f: Math.cos(a) * r, rank: 1, hold: face + a }); }
    banner = 0;
  } else if (shape === 'chevron') {
    // Standard at the point, paired wings, one rearguard for an even count.
    raw.push({l:0,f:0,rank:0});
    banner=0;
    for(let i=1;i<n;i++){
      const row=Math.ceil(i/2);
      const side=i===n-1&&n%2===0?0:i%2?-1:1;
      raw.push({l:side*row*lat,f:-row*dep,rank:row});
    }
  } else if (shape === 'wedge') {
    let r = 0, left = n;
    while (left > 0) { const w = Math.min(left, r + 1); for (let c = 0; c < w; c++) raw.push({ l: (c - (w - 1) / 2) * lat * 1.08, f: -r * dep * 0.9, rank: r }); left -= w; r++; }
    const mid = raw.filter((s) => s.rank === Math.min(2, r - 1)); banner = raw.indexOf(mid[Math.floor(mid.length / 2)]);
  } else if (shape === 'column') {
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 2), last = i === n - 1 && n % 2 === 1; raw.push({ l: last ? 0 : (i % 2 ? 0.5 : -0.5) * lat, f: -row * dep, rank: row }); }
    banner = Math.min(n - 1, 2);
  } else {
    const front = Math.ceil(n / 2), rear = n - front;
    for (let c = 0; c < front; c++) raw.push({ l: (c - (front - 1) / 2) * lat, f: 0, rank: 0 });
    for (let c = 0; c < rear; c++) raw.push({ l: (c - (rear - 1) / 2) * lat + (rear === front ? lat / 2 : 0), f: -dep, rank: 1 });
    banner = Math.floor((front - 1) / 2);
  }
  const mf = raw.reduce((s, q) => s + q.f, 0) / raw.length;   // 阵心对准目标格心
  return { banner, slots: raw.map((q) => ({ x: rx * q.l + fx * (q.f - mf), z: rz * q.l + fz * (q.f - mf), rank: q.rank, hold: q.hold ?? face })) };
}

/** 按兵种入位：纛手进纛位，其余阵位按前后次序依次给 槊 → 刀盾 → 弓；同兵种内就近匹配（换阵不交叉穿行）。
 *  members[i].tmRole ∈ 'banner' | 'pike' | 'foot' | 'bow'。返回与 members 同序的阵位。 */
export function assignCavalry(members, { slots, banner }, center) {
  const out = new Array(members.length), free = slots.map((s, j) => j);
  const bi = members.findIndex((u) => u.tmRole === 'banner');
  if (bi >= 0 && banner >= 0) { out[bi] = slots[banner]; free.splice(free.indexOf(banner), 1); }
  for (const role of ['pike', 'foot', 'bow', 'banner']) {
    const idx = members.map((u, i) => i).filter((i) => !out[i] && (members[i].tmRole || 'foot') === role);
    if (!idx.length) continue;
    const take = free.splice(0, idx.length), got = assignSlots(idx.map((i) => members[i]), take.map((j) => slots[j]), center);
    idx.forEach((i, k) => { out[i] = got[k]; });
  }
  return out;
}

/** 选阵：被围 → ring；敌在 charge 距离内 → wedge；接战途中 → column；否则 line。 */
export function cavalryShape(center, foes, { engaged = false, charge = 2.4, lat = 0.3 } = {}) {
  if (!foes.length || !engaged) return 'line';
  if (surrounded(center, foes, { radius: Math.max(1.4, lat * 5) })) return 'ring';
  const d = foes.reduce((m, f) => Math.min(m, Math.hypot(f.x - center.x, f.z - center.z)), Infinity);
  return d < charge ? 'wedge' : 'column';
}
