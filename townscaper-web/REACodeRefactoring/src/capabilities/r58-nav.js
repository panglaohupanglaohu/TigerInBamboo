/**
 * r58-nav.js — 第 58 批能力登记（nav 组：导航 / 战斗旧缺口补全）。导出 CAPS：[{ meta, match, run? }]，口径见 README.md；纯数据，不 import three。
 *
 * 五项都是显示层（kind2:'layer'，不改体素），三维实现见 r58-nav-layers.js 同名工厂；战斗内的同一套实现由 Battle 开关接入：
 *   combat.crowd-fluid           816743289500106752  导航面群体流体（密度压力 + 对齐 + 坡高减速）    Battle ?crowdFluid=1
 *   combat.poly-flow             972829402873716737  面级流场 + 通口漏斗拉直（triflowfield）          Battle ?flowMode=poly
 *   combat.berth-schedule        974325184525201409 船只出发错开调度 + 泊位让行（boxtest）            Battle ?boatSchedule=1
 *   combat.ballistic-candidates  987267068495003648  原版弹道表 Cost / Validity / Drag 候选弧          Battle ?ballisticDrag=1
 *   combat.melee-poses           1022573208590057472 程序化挥砍 / 突刺 / 举盾 / 受击关键帧 + 刃迹      Battle ?combatPoses=1
 * 岛面导航网（islandTerraceMesh）与目标挑选函数同时导出，显示层复用同一口径。
 */
import { top, topIsBuilt, pickSpread } from './ops.js';
import { navMeshFromTerraces } from '../world/navmesh-flow.js';

const cellsOf = (w) => w.grid.cells;
const land = (w) => cellsOf(w).filter((c) => top(w, c.id) > 0);
const coastOf = (w) => land(w).filter((c) => c.edgeNeighbors.some((id) => id < 0 || top(w, id) === 0));
const row = (id, cells, focus, score, reason) => ({ id, cells, focus, score, reason });

/** 冲锋目标：最高的陆地格（同高取离岛心最近）。 */
export function rallyCell(w) {
  const L = land(w); if (!L.length) return null;
  const mx = L.reduce((s, c) => s + c.cx, 0) / L.length, mz = L.reduce((s, c) => s + c.cz, 0) / L.length;
  return L.reduce((a, b) => { const ta = top(w, a.id), tb = top(w, b.id); return tb > ta || (tb === ta && Math.hypot(b.cx - mx, b.cz - mz) < Math.hypot(a.cx - mx, a.cz - mz)) ? b : a; });
}
/** 登陆点：岸格里拉开距离挑 n 个（离冲锋目标越远分越高）。 */
export function landingCells(w, n = 4) {
  const g = rallyCell(w); if (!g) return [];
  const cands = coastOf(w).map((c) => ({ focus: c.id, score: Math.hypot(c.cx - g.cx, c.cz - g.cz) }));
  return pickSpread(cands, cellsOf(w), n, 5).map((c) => c.focus);
}
/** 泊位：岸格 + 朝海单位方向（岸格 → 无陆邻格的平均方向）。 */
export function berthSites(w, n = 5) {
  const cells = cellsOf(w), mx = land(w).reduce((s, c) => s + c.cx, 0) / Math.max(1, land(w).length), mz = land(w).reduce((s, c) => s + c.cz, 0) / Math.max(1, land(w).length);
  return landingCells(w, n).map((id) => {
    const c = cells[id]; let dx = c.cx - mx, dz = c.cz - mz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    return { cell: id, x: c.cx, z: c.cz, dir: [dx, dz], h: top(w, id) };
  });
}
/** 弹道发射点（≥2 层建筑顶，无则最高陆地）→ 最近的至少隔 2 格的岸格。 */
export function archerShots(w, n = 3) {
  const cells = cellsOf(w), L = land(w); if (!L.length) return [];
  let launch = L.filter((c) => topIsBuilt(w, c.id) && top(w, c.id) >= 2);
  if (!launch.length) { const hi = Math.max(...L.map((c) => top(w, c.id))); launch = L.filter((c) => top(w, c.id) === hi); }
  const coast = coastOf(w); if (!coast.length) return [];
  return pickSpread(launch.map((c) => ({ focus: c.id, score: top(w, c.id) })), cells, n, 4).map(({ focus }) => {
    const F = cells[focus]; let best = null, bd = Infinity;
    for (const c of coast) { const d = Math.hypot(c.cx - F.cx, c.cz - F.cz); if (d >= 2 && d < bd) { bd = d; best = c; } }
    return best && { from: focus, to: best.id, h0: top(w, focus), h1: top(w, best.id), dist: bd };
  }).filter(Boolean);
}
/** 对打位：岸格旁的陆地格成对（守军在内、来袭在岸）。 */
export function duelSites(w, n = 4) {
  const cells = cellsOf(w);
  return landingCells(w, n).map((id) => {
    const c = cells[id], inner = c.edgeNeighbors.map((k) => cells[k]).filter((d) => d && top(w, d.id) > 0 && top(w, d.id) === top(w, id));
    return inner.length ? { a: inner[0].id, b: id, h: top(w, id) } : null;
  }).filter(Boolean);
}

/**
 * 岛面台地导航网：岛包围盒上 size 见方栅格，每格取最近陆地格的层（0 层 = 海、顶上是建筑 = 障碍，都不进网）；
 * 与高一层的邻格相接处做坡道（navMeshFromTerraces 的 rampAt），其余高差为崖。坐标已平移回世界系。
 */
export function islandTerraceMesh(w, { size = 1, levelHeight = .5, maxCells = 3600 } = {}) {
  const L = land(w); if (!L.length) return null;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const c of L) { x0 = Math.min(x0, c.cx); z0 = Math.min(z0, c.cz); x1 = Math.max(x1, c.cx); z1 = Math.max(z1, c.cz); }
  x0 -= size; z0 -= size; x1 += size; z1 += size;
  while (Math.ceil((x1 - x0) / size) * Math.ceil((z1 - z0) / size) > maxCells) size *= 1.25;
  const nx = Math.ceil((x1 - x0) / size), nz = Math.ceil((z1 - z0) / size);
  const B = 2, bucket = new Map(), bk = (x, z) => Math.floor(x / B) + ',' + Math.floor(z / B);
  for (const c of cellsOf(w)) { const k = bk(c.cx, c.cz); if (!bucket.has(k)) bucket.set(k, []); bucket.get(k).push(c); }
  const nearest = (x, z) => {
    let best = null, bd = Infinity; const gx = Math.floor(x / B), gz = Math.floor(z / B);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const c of bucket.get((gx + i) + ',' + (gz + j)) || []) { const d = Math.hypot(c.cx - x, c.cz - z); if (d < bd) { bd = d; best = c; } }
    return best;
  };
  const lv = new Int16Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const c = nearest(x0 + (i + .5) * size, z0 + (j + .5) * size); lv[i + nx * j] = c && !topIsBuilt(w, c.id) ? top(w, c.id) : 0; }
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz ? 0 : lv[i + nx * j]);
  const levelAt = (i, j) => (at(i, j) > 0 ? at(i, j) : null);
  const rampAt = (i, j) => { const h = at(i, j); if (!h) return false; for (const [di, dj, d] of [[1, 0, 'x+'], [-1, 0, 'x-'], [0, 1, 'z+'], [0, -1, 'z-']]) if (at(i + di, j + dj) === h + 1) return d; return false; };
  const mesh = navMeshFromTerraces({ nx, nz, size, L: levelHeight, levelAt, rampAt });
  for (const v of mesh.verts) { v.x += x0; v.z += z0; }
  for (const p of mesh.polys) { p.cx += x0; p.cz += z0; p.plane.c -= p.plane.a * x0 + p.plane.b * z0; }
  return { mesh, size, nx, nz, x0, z0 };
}

const LAYER = (id, layer3d, name, summary, sources, targets, ideas, modules, keywords, params = {}) =>
  ({ id, layer: 'effects', kind: '战斗', name, kind2: 'layer', layer3d, summary, sources, targets, ideas, modules, keywords, params });

export const CAPS = [
  {
    meta: LAYER('combat.crowd-fluid', 'crowdfluid', '导航面群体流体（密度压力 + 对齐 + 坡高减速）',
      '816743289500106752「3 groups of 100 soldiers」：人群在窄口像流体一样收窄 / 摊开。导航面距离场给流向，SPH 式局部密度 ρ 超过 rest 1.2 时压力把人推向稀处，对齐 .35 把期望速度拉向邻居均速，沿流向上坡按 1/(1+2.2·坡度) 减速（原版 triflowfield）。岸边几队登陆兵沿岛面台地 + 坡道涌向最高处。不改体素。',
      ['816743289500106752', '972829402873716737'], '岸边登陆点 → 最高陆地格',
      ['townscaper-web/REACode/src/flowfield.js', 'townscaper-web/REACode/src/triflowfield.js'], ['src/world/navmesh-flow.js', 'src/badnorth/battle.js'],
      ['人群', '流体', '群体', '分离', '对齐', '密度', '冲锋', 'crowd', 'flow field', 'swarm'], { agents: 48 }),
    match(w) {
      const g = rallyCell(w), L = landingCells(w); if (!g || !L.length) return [];
      return [row('crowd:' + g.id, [...L, g.id], g.id, L.length, `${L.length} 个登陆点的人群沿导航面涌向最高格 ${g.id}（${top(w, g.id)} 层）`)];
    },
  },
  {
    meta: LAYER('combat.poly-flow', 'polyflow', '面级流场 + 通口漏斗拉直',
      '972829402873716737「the triangular flow fields we use for pathfinding and combat」：每个导航面只记"往目标穿哪条边"（面级 Dijkstra，坡高代价 ×(1+2.2·Δy)），沿面序列取通口，用简单漏斗拉直成折线，再做视线捷径。岛面每个面画一根指向出口边的箭头，登陆点到最高格画拉直后的路径。不改体素。',
      ['972829402873716737'], '整岛导航面；登陆点 → 最高陆地格',
      ['townscaper-web/REACode/src/triflowfield.js'], ['src/world/navmesh-flow.js', 'src/world/flow-compare.js', 'src/world/battle-navigation.js'],
      ['流场', '寻路', '漏斗', '通口', '导航网', 'flow field', 'funnel', 'navmesh', 'pathfinding']),
    match(w) {
      const g = rallyCell(w), L = landingCells(w); if (!g || !L.length) return [];
      return L.map((id, i) => row('polyflow:' + id, [id, g.id], id, L.length - i, `岸格 ${id} 沿面级流场到最高格 ${g.id}，漏斗拉直`));
    },
  },
  {
    meta: LAYER('combat.berth-schedule', 'berthschedule', '登陆船出发错开调度 + 泊位让行',
      '974325184525201409 boxtest：每条船按"入港 9 s → 卸兵 4 s → 退场"的时间参数化轨迹，与已在航的船逐 .1 s 做船体 SAT 相交检查，出发延迟按 .5 s 步进挑第一个零冲突的；泊位船只要求不相交，航行船之间要留 .4 净距。几条船从海上同时请求，实际依次错开靠岸。不改体素。',
      ['974325184525201409'], '岸边泊位格（朝海方向）',
      ['townscaper-web/REACode/src/boxtest.js'], ['src/badnorth/landing-plan.js', 'src/core/obb.js', 'src/badnorth/battle.js'],
      ['船', '登陆', '泊位', '调度', '让行', '避碰', 'boat', 'berth', 'schedule', 'landing'], { boats: 5 }),
    match(w) {
      const S = berthSites(w);
      return S.map((s, i) => row('berth:' + s.cell, [s.cell], s.cell, S.length - i, `岸格 ${s.cell} 设泊位，船朝 (${s.dir[0].toFixed(2)}, ${s.dir[1].toFixed(2)}) 方向离岸`));
    },
  },
  {
    meta: LAYER('combat.ballistic-candidates', 'ballisticcandidates', '原版弹道表候选弧（Cost / Validity / Drag）',
      '987267068495003648「live tweak the cost function of my projectile trajectory lookup tables」：原版表 g 9.8、drag 2、起速 4–12 × 仰角 15/45/75，Cost = minDist + time·impactSpeed、Valid = minDist < 0.2；在"发射点 → 岸格"的竖直面里画全部候选弧，合法青、被 Valid 拒橙、Cost 最低的合法弧白，一支箭沿它循环飞。不改体素。',
      ['987267068495003648'], '≥2 层的建筑顶（无则最高陆地）→ 最近岸格',
      ['townscaper-web/REACode/src/ballistic.js'], ['src/core/ballistic-table.js', 'src/badnorth/battle.js'],
      ['弹道', '弓箭', '抛射', '阻力', '候选', '代价', 'ballistic', 'trajectory', 'cost', 'drag']),
    match(w) {
      return archerShots(w).map((s) => row('ballistic-cand:' + s.from, [s.from, s.to], s.from, s.h0, `格 ${s.from}（${s.h0} 层）射向岸格 ${s.to}，水平 ${s.dist.toFixed(1)}`));
    },
  },
  {
    meta: Object.assign(LAYER('combat.melee-poses', 'meleeposes', '程序化近战姿态关键帧 + 刃迹',
      '1022573208590057472「basic meat and potato melee combat」：原作手做骨骼动画是版权资产，这里用命名关键帧（windup/contact/follow、chamber/extend、raise/hold、impact/recoil）驱动刚体前倾 / 侧滚 / 下蹲 / 盾抬 / 刃仰角，挥砍刃角就是 melee-sweep 的判定扫掠角（contact 在 k=.5 正对出手方向），刃迹回算最近 .35 时长。岸边几对守军与来袭者循环对打。不改体素。',
      ['1022573208590057472', '984813819280191488', '903647529203634176'], '岸格与相邻同层陆地格（对打位）',
      ['townscaper-web/REACode/src/combatfx.js'], ['src/core/combat-poses.js', 'src/core/melee-sweep.js', 'src/badnorth/battle-g3.js'],
      ['近战', '挥砍', '突刺', '举盾', '受击', '动作', '刃迹', 'melee', 'slash', 'pose', 'animation']),
      // P4 嫁接：820977247083528192 姿态循环 + 白色月牙扫掠 = 本能力的姿态关键帧 + 刃迹（重构落点 battle-g3 同一战斗）
      { learn: ['820977247083528192'], learnBasis: { '820977247083528192': '学习记录：姿态循环 + 白色月牙扫掠＝刃迹；落点 battle-g3.js 与本能力 modules 相同' } }),
    match(w) {
      const D = duelSites(w);
      return D.map((d, i) => row('duel:' + d.b, [d.a, d.b], d.b, D.length - i, `格 ${d.a} 守军与岸格 ${d.b} 来袭者对打（挥砍 / 举盾 / 受击）`));
    },
  },
];
