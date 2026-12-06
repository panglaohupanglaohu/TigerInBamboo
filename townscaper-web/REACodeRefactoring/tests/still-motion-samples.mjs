// 金样 / 拆分对照共用的采样：固定网格、固定种子、固定步长。只读调用公开 API，不依赖拆分后的内部文件。
import { fakeShape } from './still-motion-shape.mjs';
import { geometryDigest, valueDigest } from './still-motion-helpers.mjs';

export const SHORE_CASES = {
  default: {},
  wide: { skirtWidth: 1.6 },
  oldHalo: { contact: false, haloField: false },
  threeWaves: { waves: 3, reach: 0.9 },
  posts: { posts: [{ x: 6.5, z: 0.5 }, { x: -7.2, z: 2.1 }] },
  shaped: { shape: fakeShape },
  noWaves: { waves: 0 },
};

export function shoreDigest(r) {
  return { skirt: geometryDigest(r.skirt), waves: geometryDigest(r.waves), shoreLine: geometryDigest(r.shoreLine), seaLine: geometryDigest(r.seaLine), rings: valueDigest(r.rings), keys: Object.keys(r).join(',') };
}

export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const BATTLE_FRAMES = 360;
export function battleDigest(b) {
  const geo = (m) => geometryDigest(m.geometry);
  const inst = (m) => valueDigest({ n: m.count, mat: m.instanceMatrix.array.slice(0, m.count * 16), col: m.instanceColor ? m.instanceColor.array.slice(0, m.count * 3) : null });
  return {
    kit: { body: geo(b.mBody), head: geo(b.mHead), shield: geo(b.mShield), spear: geo(b.mSpear), tip: geo(b.mSpearTip), stun: geo(b.mStun), blood: geo(b.blood), arrow: geometryDigest(b.arrowGeo), splash: geometryDigest(b.splashGeo), ring: geo(b.ring) },
    frame: { body: inst(b.mBody), head: inst(b.mHead), shield: inst(b.mShield), spear: inst(b.mSpear), tip: inst(b.mSpearTip), soak: valueDigest(b.aSoak.array), units: b.units?.length ?? 0, alive: (b.units || []).filter((u) => !u.dead).length },
  };
}

/** 跑全部采样，返回 { key: digest }。 */
export async function sample() {
  const fx = await import('./fixtures/g5-battle.mjs');   // 注册 three 解析 + document 桩
  const out = {};
  const { testWorld } = await import('./r57-build-helpers.mjs');
  const { buildShore } = await import('../src/water/shore.js');
  const { buildCellIndex } = await import('../src/core/spatial.js');
  const w = testWorld(), idx = buildCellIndex(w.grid);
  for (const [k, o] of Object.entries(SHORE_CASES)) out['shore.' + k] = shoreDigest(buildShore(w, w.grid, idx, o));

  const ba = await import('../src/build/build-anim.js');
  // 注：MEASURED 的键是超出安全整数的数字字面量，按数值序排列 ⇒ Object.values()[0] 实际是 806 曲线（键名 fit818 沿用金样）
  for (const seed of [7, 11]) {
    const town = ba.makeTown(seed), plan = ba.planBuild(town.modules);
    out['build.town' + seed] = { town: valueDigest(town), plan: valueDigest(plan), curve: valueDigest(ba.curveOf(plan, 3, 60)), drag: valueDigest(ba.curveOf(plan, 3, 60, { mode: 'drag' })), fit818: valueDigest(ba.compareCurve(plan, Object.values(ba.MEASURED)[0], 3)) };
  }
  const wm = ba.worldBuildModules(w), wplan = ba.planBuild(wm.modules);
  out['build.world'] = { modules: valueDigest(wm), plan: valueDigest(wplan), curve: valueDigest(ba.curveOf(wplan, 3, 60)) };

  for (const kind of ['quad', 'mixed']) {
    const keep = Math.random; Math.random = seeded(4242);
    try {
      const { world, view } = fx.makeIsland(kind, 7);
      const b = new fx.Battle(view);
      const k0 = battleDigest(b).kit;
      b.start(world);
      for (let i = 0; i < BATTLE_FRAMES; i++) b.update(1 / 30);
      out['battle.' + kind] = { kit: k0, frame: battleDigest(b).frame };
    } finally { Math.random = keep; }
  }
  return out;
}
