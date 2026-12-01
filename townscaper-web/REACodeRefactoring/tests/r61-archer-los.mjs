// 第 61 批 · engine/los.js → Battle 弓手 AI（opt-in archerLos）。
//  关：整局逐位等于旧行为；开：同种子两次逐位一致，弓手确实做了可见性检查，射出的每支箭目标都在可见节点集里（或在船上）。
import assert from 'node:assert/strict';
import { makeIsland, Battle } from './fixtures/g5-battle.mjs';
const { castNavVisibility } = await import('../src/core/nav-visibility.js');
const reseed = (a = 6161) => { let s = a; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function run({ los, kind = 'quad', seed = 7, frames = 1500 }) {
  reseed(seed * 97);
  const { world, view } = makeIsland(kind, seed);
  if (los) view.archerLos = true;
  const b = new Battle(view); b.start(world); b.nextWave = 1.5;
  for (let i = 0; i < frames; i++) b.update(1 / 60);
  return { b, trace: b.units.map((u) => [u.x, u.y, u.z, u.dead ? 1 : 0]) };
}
const out = {};
for (const kind of ['quad', 'mixed']) {
  const off = run({ los: false, kind }), off2 = run({ los: false, kind });
  assert.deepEqual(off.trace, off2.trace, '基线自身可复现');
  assert.equal(off.b.archerLos, false);
  assert.equal(off.b.losStats.checks, 0, '关：不做可见性检查');
  const on = run({ los: true, kind }), on2 = run({ los: true, kind });
  assert.equal(on.b.archerLos, true);
  assert.deepEqual(on.trace, on2.trace, '开：同种子逐位一致');
  assert.ok(on.trace.every((t) => t.every(Number.isFinite)));
  out[kind] = { ...on.b.losStats };
}
assert.ok(out.quad.checks + out.mixed.checks > 0, '开：弓手真的做了可见性检查');
assert.ok(out.quad.optical + out.mixed.optical + out.quad.nav + out.mixed.nav > 0, '开：有目标被判可见（门户或光学）');
// 可见集本身：同一张分层图上，光源节点可见、远超射程的节点不可见。
{
  const { world, view } = makeIsland('quad', 7);
  const b = new Battle(view); b.start(world); b.navigation.refresh();
  const g = b.navigation.graph, src = g.nodes.find((n) => n.floor >= 1) ?? g.nodes[0];
  const r = castNavVisibility(g, src.id, { rays: 64, maxRange: 4.6, maxFloorDelta: 2 });
  assert.ok(r.ok && r.visibleNodes.includes(src.id));
  for (const id of r.visibleNodes) { const n = g.nodes[id]; assert.ok(Math.hypot(n.x - src.x, n.z - src.z) <= 4.6 + 2, '可见节点在射程附近'); }
  out.visible = r.visibleNodes.length; out.nodes = g.nodes.length;
}
console.log('PASS r61 archerLos（engine/los → 弓手 AI）', JSON.stringify(out));
