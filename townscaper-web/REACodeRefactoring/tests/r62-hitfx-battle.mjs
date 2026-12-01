// 第 62 批：hitfx 接主战斗（battle-hitfx.js）——整队闪红 + 命中白尘。纯显示：同种子开/关逐位一致。
import assert from 'node:assert/strict';
import { flashAmount, FLASH, DUST, dustDiameter } from '../src/badnorth/hit-fx.js';

const { makeIsland, Battle, THREE } = await import('./fixtures/g5-battle.mjs');
const { BattleHitFx, PUFF_WORLD } = await import('../src/badnorth/battle-hitfx.js');

// 1) 单元：整队共享一个命中时刻；包络 0.36s 满 → 0.79s 归零；tint 是受击红（R 涨、G/B 落）
{
  const fx = new BattleHitFx(new THREE.Group());
  const sq = {}, a = { squad: sq, x: 0, y: 0, z: 0 }, b = { squad: sq, x: 1, y: 0, z: 0 }, c = { squad: {}, x: 2, y: 0, z: 0 };
  fx.onHit(a, 10);
  assert.equal(fx.amount(b, 10.2), 1, '同队一起闪');
  assert.equal(fx.amount(c, 10.2), 0, '别队不闪');
  assert.ok(Math.abs(fx.amount(b, 10.72) - flashAmount(0.72)) < 1e-9 && fx.amount(b, 10.8) === 0);
  const col = new THREE.Color('#5a78a8'); fx.tint(col, 1);
  const s = col.getRGB({}, THREE.SRGBColorSpace);
  assert.ok(s.r > 0.6 && s.g < 0.45 && s.b < 0.45, 'flash red ' + JSON.stringify(s));
  // 尘团：寿命 0.5s、长大 1.48×
  assert.equal(fx.puffs.length, 1);
  fx.update(10.49); assert.equal(fx.stats.live, 1);
  fx.update(10.51); assert.equal(fx.stats.live, 0);
  assert.ok(Math.abs(dustDiameter(0.4999) / DUST.d0 - DUST.d1 / DUST.d0) < 0.02 && PUFF_WORLD > 0);
  const off = new BattleHitFx(new THREE.Group(), { enabled: false }); off.onHit(a, 0);
  assert.equal(off.amount(b, 0.1), 0); assert.equal(off.puffs.length, 0);
}

// 2) 真实 Battle：缺省开；有命中就有闪红 + 尘团；身体实例色在闪红帧里确实被推红；开/关逐位一致
const rnd0 = Math.random;
function seedR(s) { Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const run = (kind, on) => {
  seedR(7919); const { world, view } = makeIsland(kind, 7); if (!on) view.hitFx = false;
  const b = new Battle(view); b.start(world); b.nextWave = 0;
  assert.equal(b.hitFx.enabled, on);
  let redFrames = 0, maxLive = 0; const col = new THREE.Color();
  for (let f = 0; f < 900; f++) {
    b.update(1 / 30);
    maxLive = Math.max(maxLive, b.hitFx.stats.live);
    if (!on) continue;
    let i = 0;
    for (const u of b.units) {
      if (!u.dead && b.hitFx.amount(u, b.t) > 0.99 && i < b.mBody.count) {
        b.mBody.getColorAt(i, col); const s = col.getRGB({}, THREE.SRGBColorSpace);
        if (s.r > s.g * 1.6 && s.r > s.b * 1.6) redFrames++;
        break;
      }
      i++;
    }
  }
  const sig = b.units.map((u) => `${u.x.toFixed(9)},${u.z.toFixed(9)},${u.hp},${u.dead ? 1 : 0}`).join('|');
  const st = { ...b.hitFx.stats, maxLive, redFrames };
  b.stop(); return { sig, st };
};
const out = {};
for (const kind of ['quad', 'mixed']) {
  run(kind, false);   // 夹具进程内首局惰性缓存分叉（旧问题），先预热
  const on = run(kind, true), off = run(kind, false);
  assert.equal(on.sig, off.sig, kind + ' 纯显示');
  assert.ok(on.st.flashes > 0 && on.st.puffs === on.st.flashes, kind + ' hits ' + JSON.stringify(on.st));
  assert.ok(on.st.maxLive > 0 && on.st.tinted > 0 && on.st.maxAmt === 1, kind + ' fx ' + JSON.stringify(on.st));
  assert.ok(on.st.redFrames > 0, kind + ' 身体实例色被推红');
  assert.equal(off.st.flashes, 0);
  out[kind] = { flashes: on.st.flashes, maxLive: on.st.maxLive, redFrames: on.st.redFrames };
}
Math.random = rnd0;
console.log('PASS r62-hitfx-battle', JSON.stringify(out));
