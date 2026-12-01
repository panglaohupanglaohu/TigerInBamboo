// 第 58 批 c1：原版 engine/splash.js → R src/life/splash-rings.js。1258421104756097029「splashier splashes」。
import assert from 'node:assert/strict';
import { loadThree } from './r58-c1-helpers.mjs';
const THREE = await loadThree();
const { createSplash: REF } = await import('../../REACode/engine/splash.js');
const { createSplash } = await import('../src/life/splash-rings.js');
const sa = new THREE.Scene(), sb = new THREE.Scene();
const a = REF(sa, { waterY: 0.1, scale: 1.2 }), b = createSplash(sb, { waterY: 0.1, scale: 1.2 });
assert.equal(sb.children[0], b.group);
const snap = (g) => g.children.map((m) => [...m.position.toArray(), m.scale.x, m.material.opacity].map((v) => +v.toFixed(9)).join());
for (const s of [a, b]) { s.impact({ x: 1, z: -2 }); s.impact({ x: -3, z: 0.5, strength: 0.6, delay: 0.3 }); s.pulse({ x: 0, z: 0 }); }
assert.deepEqual(b.stats(), a.stats());
assert.deepEqual(b.stats().kinds, { ring: 7, foam: 2 }, '一次落水 = 3 圈 + 1 泡沫冠');
let peak = 0, foamGone = -1, t = 0;
for (let f = 0; f < 120; f++) {
  t += 1 / 60; a.update(1 / 60); b.update(1 / 60);
  assert.deepEqual(snap(b.group), snap(a.group), `帧 ${f}`);
  assert.deepEqual(b.stats(), a.stats());
  peak = Math.max(peak, b.stats().maxRadius);
  if (foamGone < 0 && !b.stats().kinds.foam) foamGone = t;
}
// 三圈错相：外圈 r1 = 1.55·1.2·(0.75+0.25·2) ≈ 2.325；寿命 ≈ 1 s，2 s 后全部消失
assert.ok(peak > 2.2 && peak <= 1.55 * 1.2 * 1.25 + 1e-9, `最外圈半径 ${peak}`);
assert.equal(b.stats().active, 0, '约 1 s 寿命后全部淡完');
assert.ok(foamGone > 0.3 && foamGone < 0.7, `泡沫冠短命 ${foamGone}`);
assert.equal(b.group.children.length, 0, '环归还复用池');
b.impact({ x: 0, z: 0 }); b.update(0.2); assert.ok(b.group.children.length >= 2, '复用池再取');
a.dispose(); b.dispose(); assert.equal(sb.children.length, 0);
console.log('r58-splash ok', { peak, foamGone: +foamGone.toFixed(3) });
