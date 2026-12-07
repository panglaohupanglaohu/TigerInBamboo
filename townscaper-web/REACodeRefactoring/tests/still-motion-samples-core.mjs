// 「先静后动」core 组采样（ballistic-lut / ballistic-table / fog-envelope / grass-cards）：
// 只调用各模块拆分前就有的公开 API；固定网格、固定种子、固定步长。每个键分 still（dt=0 静态输出）与 motion（推进 N 帧后）两部分。
// 金样由 tools/still-motion-golden-core.mjs 在拆分前生成；tests/still-motion-split-core.mjs 用同一套采样逐位比对。
import { fileURLToPath } from 'node:url';
import { valueDigest } from './still-motion-helpers.mjs';

export const GOLDEN_CORE = fileURLToPath(new URL('./fixtures/still-motion-golden-core.json', import.meta.url));
export const FRAMES = 240;
export const DT = 1 / 30;

// ── 雾 ──────────────────────────────────────────────────────────
export const FOG_CASES = {
  default: { opts: {}, wind: 'array', block: false, rate: 1 },
  ring: { opts: { count: 40, radius: 18, inner: 2, seed: 9, center: [3, -2], size: 7 }, wind: 'object', block: false, rate: 1.6 },
  blocked: { opts: { count: 24, radius: 12, inner: 1, seed: 21, bottom: 0.3, top: 1.8 }, wind: 'array', block: true, rate: 0.7 },
};
export const fogWind = (kind) => (kind === 'object'
  ? (x, y, z) => ({ x: Math.cos(z * 0.31) * 1.4 + 0.9, y: 0, z: Math.sin(x * 0.23) * 1.1 + 0.4 })
  : (x, y, z) => [Math.cos(z * 0.3) * 1.2 + 0.8, 0, Math.sin(x * 0.27) * 0.9 + 0.3]);
export const fogOccupied = (block) => (block ? (x, y, z) => y < 1.1 && Math.hypot(x - 2, z + 1) < 5 : () => false);
export const wispLayout = (f) => ({ wisps: f.wisps.map((m) => ({ ...m })), radius: f.radius, top: f.top, bottom: f.bottom, center: [...f.center] });
/** 推进 FRAMES 帧（固定步长；time 也是固定步长累加，不读时钟）。 */
export function runFog(f, c) {
  const sample = fogWind(c.wind), occ = fogOccupied(c.block);
  for (let i = 0; i < FRAMES; i++) f.step(DT * (c.block ? 3 : 2.5), sample, occ, i * DT, c.rate);
  return f;
}

// ── 草卡 ────────────────────────────────────────────────────────
export const GRASS_CASES = {
  default: {},
  dense: { seed: 1590674, perEdge: 5, perInner: 3, levelHeight: 0.8 },
};
const noMs = ({ ms, ...s }) => s;
export const grassStill = (placed, edge) => ({ cards: valueDigest(placed.cards), stats: valueDigest(noMs(placed.stats)), edge: valueDigest([...edge.entries()]) });
/** 风摆 FRAMES 帧 + 8 个方位的视角 alpha：动层只读卡片。 */
export function grassMotion(cards, { swayAngle, viewAlpha, viewAlphaRaw }) {
  const sway = new Float64Array(FRAMES * cards.length);
  for (let f = 0; f < FRAMES; f++) for (let i = 0; i < cards.length; i++) sway[f * cards.length + i] = swayAngle(cards[i], f * DT, 0.55 + 0.1 * (f % 3), 1.6);
  const alpha = new Float64Array(8 * cards.length * 2);
  for (let a = 0; a < 8; a++) {
    const cam = { x: Math.cos(a * Math.PI / 4), z: Math.sin(a * Math.PI / 4) };
    for (let i = 0; i < cards.length; i++) { alpha[(a * cards.length + i) * 2] = viewAlpha(cards[i], cam); alpha[(a * cards.length + i) * 2 + 1] = viewAlphaRaw(cards[i], cam); }
  }
  return { sway: valueDigest(sway), alpha: valueDigest(alpha) };
}
export const auditDigest = ({ totalMs, stats, ...a }) => valueDigest({ ...a, stats: noMs(stats) });

// ── 弹道 ────────────────────────────────────────────────────────
export const TARGETS = [[0.6, 0], [1.2, 0.4], [2.5, -0.8], [3.7, 1.1], [4.4, -2.2], [5.1, 0.3], [1.9, 2.4]];
export const ORIG_TARGETS = [{ z: 2, y: 0 }, { z: 4.5, y: 0.6 }, { z: 6, y: -1 }, { z: 1, y: 1.5 }];
/** 一支箭沿查到的弹道飞 FRAMES 帧（固定步长），逐帧记 projectileState。 */
export function flights(table, projectileState, gravity, accept) {
  const out = [];
  for (const [dx, dy] of TARGETS) {
    const shot = table.lookup(dx, dy, accept);
    if (!shot) { out.push(null); continue; }
    const from = [1, 0.5, -2], to = [1 + dx * 0.8, 0.5 + dy, -2 + dx * 0.6];
    const buf = new Float64Array(FRAMES * 6);
    for (let i = 0; i < FRAMES; i++) {
      const T = Math.min(i * DT, shot.time), s = gravity == null ? projectileState(from, to, shot, T) : projectileState(from, to, shot, T, gravity);
      buf.set([s.x, s.y, s.z, ...s.look], i * 6);
    }
    out.push(buf);
  }
  return valueDigest(out);
}
export const lookups = (table, accept) => valueDigest(TARGETS.map(([dx, dy]) => table.lookup(dx, dy, accept)));
export const candidates = (table) => valueDigest(TARGETS.map(([dx, dy]) => table.candidates(dx, dy, 12)));
export const tableStill = (t) => ({ arcs: valueDigest(t.arcs), stats: valueDigest(t.stats), candidates: candidates(t), lookups: lookups(t), keys: Object.keys(t).join(',') });
export const EXPR_CASES = {
  default: {},
  drag: { drag: 0.8, costExpr: 'minDist + time + impactY', validExpr: 'minDist < 0.08', speedSteps: 17, angleSteps: 19, dt: 1 / 45 },
};
export const ORIG_CASES = {
  default: {},
  tuned: { drag: 1.2, angleSteps: 7, speedSteps: 15, costExpr: 'minDist * 3 + time', bounds: { maxZ: 9 } },
};
export const RETUNE = ['minDist + time * impactSpeed', 'minDist + time', 'time', 'minDist * 4 + impactSpeed'];
export const contractOpts = () => ({ minRange: 0.4, maxRange: 5, blockedAt: (x, y, z) => x > 2.2 && x < 2.6 && y < 1.2, groundAt: (x, z) => (x > 4 ? NaN : 0.5 + 0.1 * Math.sin(z)), landingTolerance: 0.8, samples: 48 });
export const contractTargets = () => TARGETS.map(([dx, dy]) => ({ from: [1, 0.5, -2], to: [1 + dx, 0.5 + dy, -2] }));

/** 跑全部采样，返回 { key: { still, motion } }。 */
export async function sample() {
  const out = {};
  // 雾
  const fog = await import('../src/core/fog-envelope.js');
  {
    const rs = [];
    for (const [inner, outer] of [[0, 1], [2, 9], [5, 5.5], [0.2, 40]]) for (let r = 0; r <= 45; r += 0.25) rs.push(fog.fogEnvelope(r, inner, outer));
    out['fog.envelope'] = { still: { glsl: valueDigest(fog.fogEnvelopeGLSL), values: valueDigest(new Float64Array(rs)) } };
  }
  for (const [k, c] of Object.entries(FOG_CASES)) {
    const f = fog.makeFogWisps(c.opts);
    const still = { layout: valueDigest(wispLayout(f)), stats: valueDigest(fog.wispStats(f)), keys: Object.keys(f).join(',') };
    runFog(f, c);
    out['fog.' + k] = { still, motion: { wisps: valueDigest(f.wisps), stats: valueDigest(fog.wispStats(f)) } };
  }

  // 草卡
  const grass = await import('../src/core/grass-cards.js');
  const { testWorld } = await import('./r57-build-helpers.mjs');
  const w = testWorld();
  const edge = grass.edgeInfo(w, w.grid);
  for (const [k, o] of Object.entries(GRASS_CASES)) {
    const placed = grass.placeCards(w, w.grid, o);
    out['grass.' + k] = { still: grassStill(placed, edge), motion: grassMotion(placed.cards, grass), audit: auditDigest(grass.audit({ town: w, grid: w.grid, ...o })) };
  }
  {
    const pts = w.grid.cells.slice(0, 40).flatMap((c) => [[c.cx, c.cz], [c.cx + 0.45, c.cz - 0.3], [c.cx + 2, c.cz]].map(([x, z]) => grass.pointInPoly(c.pts, x, z)));
    out['grass.pointInPoly'] = { still: valueDigest(pts) };
  }

  // 弹道表
  const bt = await import('../src/core/ballistic-table.js');
  for (const wgt of [0.6, 1.2]) {
    const t = wgt === 0.6 ? bt.defaultBallisticTable : bt.createBallisticTable({ impactWeight: wgt });
    const grid = [];
    for (let dx = 0.07; dx < 6; dx += 0.237) for (let dy = -2.9; dy <= 2.9; dy += 0.41) grid.push(t.lookup(dx, dy));
    out['ballistic.analytic.w' + wgt] = { still: { lookups: valueDigest(grid), gravity: bt.PROJECTILE_GRAVITY, keys: Object.keys(t).join(',') }, motion: { flights: flights(t, bt.projectileState) } };
  }
  for (const [k, o] of Object.entries(EXPR_CASES)) {
    const t = bt.createExpressionBallisticTable(o);
    out['ballistic.expr.' + k] = { still: { ...tableStill(t), meta: valueDigest({ costExpr: t.costExpr, validExpr: t.validExpr, drag: t.drag, gravity: t.gravity }) }, motion: { flights: flights(t, bt.projectileState, t.gravity) } };
  }
  for (const [k, o] of Object.entries(ORIG_CASES)) {
    const t = bt.createOriginalBallisticTable(o);
    const picks = ORIG_TARGETS.map((p) => { const r = t.pickArc(p); return { best: r.best ? { id: r.best.arc.id, cost: r.best.cost, minDist: r.best.minDist, time: r.best.time } : null, ranked: r.ranked.map((x) => [x.arc.id, x.cost, x.ok, x.minDist]), valid: r.valid, rejected: r.rejected }; });
    out['ballistic.original.' + k] = {
      still: { ...tableStill(t), params: valueDigest(t.params), meta: valueDigest({ costExpr: t.costExpr, validExpr: t.validExpr, drag: t.drag, gravity: t.gravity, startOffset: t.startOffset }), picks: valueDigest(picks), validity: valueDigest(TARGETS.map(([dx, dy]) => t.validity(dx, dy))), retune: valueDigest(t.retune(ORIG_TARGETS[1], RETUNE)) },
      motion: { flights: flights(t, bt.projectileState, t.gravity) },
    };
  }
  {
    const t = bt.battleDragBallisticTable();
    out['ballistic.battleDrag'] = { still: { ...tableStill(t), same: t === bt.battleDragBallisticTable() }, motion: { flights: flights(t, bt.projectileState, t.gravity) } };
  }
  out['ballistic.bake'] = {
    still: {
      consts: valueDigest({ o: bt.ORIGINAL_BALLISTIC, b: bt.BATTLE_DRAG_BALLISTIC, p: bt.BALLISTIC_EXPR_PARAMS }),
      arcs: valueDigest([[6, 40, 0], [4, 25, 0.5], [8.5, 70, 1.3]].map(([speed, angleDeg, drag]) => bt.bakeBallisticArc({ speed, angleDeg, drag }))),
      arcsDt: valueDigest(bt.bakeBallisticArc({ speed: 5, angleDeg: 35, drag: 0.3, dt: 1 / 24, maxTime: 3, minY: -1 })),
      orig: valueDigest([[6, 30], [10, 55], [3, 15]].map(([speed, angleDeg]) => bt.bakeOriginalArc({ speed, angleDeg }))),
      origDt: valueDigest(bt.bakeOriginalArc({ speed: 7, angleDeg: 45, drag: 1, dt: 1 / 50, floorY: -2, bounds: { minY: -5, maxY: 5, minZ: 0, maxZ: 9 } })),
      integrator: valueDigest([bt.validateBallisticIntegrator(), bt.validateBallisticIntegrator({ dt: 1 / 60, speeds: [5, 9], angles: [20, 50] })]),
      analytic: valueDigest([bt.analyticRange(6, 30, 9.8), bt.analyticRange(8, 45, 9.8, 0.1)]),
      expr: valueDigest(['minDist + time * impactSpeed', 'minDist < 0.2', 'Math.abs(impactY) + apex', 'Math.max(range, speed) * 0.5'].map((e) => bt.compileBallisticExpr(e)({ minDist: 0.1, time: 1.2, impactSpeed: 4, range: 5, apex: 1.1, speed: 6, angleDeg: 30, drag: 0.2, gravity: 6, impactY: -0.3 }))),
    },
    motion: {
      sample: valueDigest((() => { const a = bt.bakeBallisticArc({ speed: 6, angleDeg: 40, drag: 0.4 }); const b = new Float64Array(FRAMES * 4); for (let i = 0; i < FRAMES; i++) { const s = bt.sampleBakedArc(a, i * DT * 0.5 - 0.1); b.set([s.h, s.y, s.vh, s.vy], i * 4); } return b; })()),
    },
  };
  {
    const c = bt.createShotContract(contractOpts());
    const ana = bt.defaultBallisticTable, ex = bt.createExpressionBallisticTable({ speedSteps: 21, angleSteps: 25 });
    const res = (table) => contractTargets().map(({ from, to }) => {
      const dx = Math.hypot(to[0] - from[0], to[2] - from[2]), dy = to[1] - from[1];
      const accept = (s) => c.validate(from, to, s, table.gravity ?? bt.PROJECTILE_GRAVITY).ok;
      const shot = bt.pickBallisticShot(table, dx, dy, accept), raw = table.lookup(dx, dy);
      return { shot, raw: raw ? c.validate(from, to, raw, table.gravity ?? bt.PROJECTILE_GRAVITY) : null };
    });
    out['ballistic.contract'] = { still: { keys: Object.keys(c).join(','), consts: valueDigest({ minRange: c.minRange, maxRange: c.maxRange, landingTolerance: c.landingTolerance, samples: c.samples }) }, motion: { analytic: valueDigest(res(ana)), expr: valueDigest(res(ex)) } };
  }

  // 弹道查表（ballisticlut）：整模块是离线烘表 + 查表，只有 still
  const lut = await import('../src/core/ballistic-lut.js');
  {
    const L = lut.buildLUT(), cells = lut.bakeCellLUT(), field = lut.elevationField(L), arrows = lut.lutArrowField(cells);
    out['ballisticLut'] = { still: {
      lut: valueDigest(L), integrate: valueDigest(lut.integrate({ angleDeg: 35, dt: 1 / 90 })), cells: valueDigest({ size: cells.size, cell: cells.cell, angles: cells.angles, params: cells.params, grid: Array.from({ length: 21 }, (_, i) => Array.from({ length: 21 }, (_, k) => cells.get(i - 2, k - 10))) }),
      field: valueDigest(field), arrows: valueDigest(arrows), fit: valueDigest([lut.fitAgainstSamples(field), lut.fitAgainstArrows((i, j) => cells.get(i, -j))]),
      cross: valueDigest(lut.crossCheckAnalytic()), apex: valueDigest([lut.apexAnalytic(), lut.apexSim(lut.integrate({ angleDeg: 90 }))]),
      near: valueDigest([[0.5, 0.5], [1.5, -0.2], [0.2, 1.4]].map((p) => lut.nearestTangent(L, p))),
    } };
  }
  return out;
}
