// 第 60 批 · piercefloor → Battle 导航（archNav）与 overhangterrain → Battle 单位（terrainCollide），两项都 opt-in。
//  ① BattleNavigation underArches：拱下（格, 拱底层）节点只在 archPassage 放得下 unitHeight × radius 时进图；
//     开关关 / 无 archBudgets 时分层图与旧口径逐项一致；身高极大 → 全部拱下节点断开；
//  ② Battle：view.archNav 把当前版本的 worldMesh.buildStats.archBudgets 接进导航；版本不符时退回旧口径；
//  ③ Battle terrainCollide：WorldMesh 记录的 world.terrainSurface → 接地单位脚高贴形变顶面、被形变侧壁推出（同格内）；
//     关时即便 terrainSurface 存在，整局逐位等于不带它的整局；开时同种子两次逐位一致。
import assert from 'node:assert/strict';
import * as F from './fixtures/g2-build.mjs';
import { makeIsland, Battle } from './fixtures/g5-battle.mjs';
const { BattleNavigation } = await import('../src/world/battle-navigation.js');
const { buildCellIndex } = await import('../src/core/spatial.js');
const { buildTerrain } = await import('../src/terrain/terrainmesh.js');
const { shapeTerrain } = await import('../src/terrain/shape.js');
const { terrainCollider } = await import('../src/terrain/terrain-collide.js');
const { MeshWriter } = await import('../src/core/meshwriter.js');

const sig = (nav) => { nav.refresh(); const g = nav.graph; return JSON.stringify([g.nodes.length, g.nodes.map((n) => (g.adj?.[n.id] ?? g.edges?.[n.id] ?? []).length)]); };
const out = {};

// ── ① 导航层 ─────────────────────────────────────────────
{
  let worlds = 0, checked = 0, open = 0, blocked = 0;
  for (const kind of ['quad', 'mixed']) for (const [scene, seed] of [['town', 7], ['fusion', 7], ['town', 11]]) {
    const w = F.world(kind, scene, seed), m = new F.MeshWriter(), r = F.buildBuildings(m, w, { L: F.L });
    if (!r.archBudgets.length) continue;
    worlds++;
    const index = buildCellIndex(F.grid(kind));
    const legacy = new BattleNavigation(w, index, { levelHeight: F.L });
    const none = new BattleNavigation(w, index, { levelHeight: F.L, underArches: () => null });
    assert.equal(sig(none), sig(legacy), 'underArches() → null 时分层图与旧口径一致');
    const on = new BattleNavigation(w, index, { levelHeight: F.L, underArches: () => r.archBudgets });
    on.refresh();
    checked += on.archPass.checked; open += on.archPass.open; blocked += on.archPass.blocked;
    // 被拦的拱下节点不得有任何边；放行的拱下节点保持与旧图相同的节点集
    for (const key of on.archBlocked) {
      const [cell, floor] = key.split(':').map(Number);
      for (const n of on.graph.nodes) if (n.cell.id === cell && n.floor === floor) assert.equal((on.graph.adj?.[n.id] ?? []).length, 0, `拱下 ${key} 过不去 → 不进图`);
    }
    const giant = new BattleNavigation(w, index, { levelHeight: F.L, unitHeight: 50, underArches: () => r.archBudgets });
    giant.refresh();
    assert.equal(giant.archPass.open, 0, '身高 50 → 没有拱放得下');
    assert.equal(giant.archPass.blocked, new Set(giant.archBlocked).size);
  }
  assert.ok(worlds >= 2 && checked > 0, `要有真拱（worlds=${worlds}, checked=${checked}）`);
  out.nav = { worlds, checked, open, blocked };
}

// ── ② Battle 接线 ─────────────────────────────────────────
{
  const { world, view } = makeIsland('quad', 7);
  const m = new F.MeshWriter(); world.palette = world.palette ?? F.PALETTES.town;
  const r = F.buildBuildings(m, world, { L: F.L });
  view.worldMesh.buildStats = { archBudgets: r.archBudgets };
  const bOff = new Battle(view); bOff.start(world); bOff.navigation.refresh();
  assert.equal(bOff.archNav, false); assert.equal(bOff.navigation.underArches, null, '缺省不接拱');
  view.archNav = true;
  const b = new Battle(view); b.start(world); b.navigation.refresh();
  assert.equal(b.archNav, true);
  assert.ok(b.navigation.archPass && b.navigation.archPass.checked <= r.archBudgets.length, 'Battle 导航用上了当前版本的 archBudgets');
  view.worldMesh.builtVersion = world.version - 1;           // 网格未按当前版本重建 → 不用旧 archBudgets
  assert.equal(b.navigation.underArches(), null, '版本不符 → 退回旧口径');
  view.worldMesh.builtVersion = world.version; view.archNav = false;
  out.battleArch = { budgets: r.archBudgets.length, pass: b.navigation.archPass };
}

// ── ③ terrainCollide ────────────────────────────────────
const reseed = (a = 6061) => { let s = a; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function run({ collide, surface, frames = 900 }) {
  reseed();
  const { world, view } = makeIsland('quad', 7);
  if (surface) { world.terrainCollide = true; buildTerrain(new MeshWriter(), world, { L: .5, shape: shapeTerrain(world, {}) }); if (!collide) delete world.terrainCollide; }
  if (collide) view.terrainCollide = true;
  const b = new Battle(view); b.start(world); b.nextWave = 2;
  view.worldMesh.builtVersion = world.version;
  for (let i = 0; i < frames; i++) b.update(1 / 60);
  return { b, world, trace: b.units.map((u) => [u.x, u.y, u.z, u.dead ? 1 : 0]) };
}
{
  const plain = run({ collide: false, surface: false }), withSurf = run({ collide: false, surface: true });
  assert.deepEqual(withSurf.trace, plain.trace, 'terrainCollide 关：有 terrainSurface 也逐位不变');
  const a = run({ collide: true, surface: true }), a2 = run({ collide: true, surface: true });
  assert.deepEqual(a.trace, a2.trace, 'terrainCollide 开：同种子逐位一致');
  const st = a.b._tcol;
  assert.ok(st && st.snaps > 0, '开：单位脚高贴到形变顶面');
  const col = terrainCollider(a.world);
  let grounded = 0, maxErr = 0;
  for (const u of a.b.units) {
    if (u.dead || u.fall || u.onBoat || u.terrainFootY == null) continue;
    const h = col.heightAt(u.x, u.z, u.terrainFootY + 1e-6);
    assert.ok(h, '贴顶面的单位脚下有形变顶面');
    maxErr = Math.max(maxErr, Math.abs(h.y - u.terrainFootY)); grounded++;
    assert.ok(Math.abs(u.y - u.terrainFootY) < .05, `脚高缓动到形变顶面 ${u.y} vs ${u.terrainFootY}`);
  }
  assert.ok(grounded > 0 && maxErr < 1e-6, `grounded=${grounded} maxErr=${maxErr}`);
  assert.ok(a.trace.every((t) => t.every(Number.isFinite)));
  out.terrain = { snaps: st.snaps, pushes: st.pushes, grounded, units: a.trace.length };
}
console.log('PASS r60 battle archNav + terrainCollide', JSON.stringify(out));
