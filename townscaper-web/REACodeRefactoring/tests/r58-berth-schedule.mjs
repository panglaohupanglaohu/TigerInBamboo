// 第 58 批 nav：REACode src/boxtest.js 余项——时间参数化扫掠调度（到达时间错开）、船体岸礁 / 泊位区让行死锁、原版二维规划。
// ① scheduleDeparture 纯逻辑：同一母船出发、与离港船相向 → 零延迟有冲突，选出的延迟用独立裁剪面积逐 0.05s 复核为零；
// ② planRaid2D 逐格对账原版 planRaid（23/45 站、裁剪面积 13.63）；岸礁拒绝后没有一格压陆地；
// ③ 真实 Battle（种子化，母船出发）：旧口径（legacyBerthCheck）→ 四边岛单船在空海面让行死锁（hold 帧 > 600）；开 / r59 默认 → 0；
// ④ 密集来袭（每 7s 一波）：关 → 实际船体重叠帧 > 0；开 → 0，且调度真推迟过出发。
import assert from 'node:assert/strict';
import { scheduleDeparture, boatTrack, sweptConflicts, hullFootprint, hullReef, planRaid2D, auditRaid } from '../src/badnorth/landing-plan.js';
import { clipAreaXZ } from '../src/core/obb.js';
import { planRaid } from '../../REACode/src/boxtest.js';
import { makeIsland, stripWorld, Battle } from './fixtures/g5-battle.mjs';

/* ① 调度纯逻辑 */
{
  const mother = [0, 12];
  const out = { from: mother, stop: [0, 0], dir: [0, 1], state: 'out', t: 0.05, inDur: 9 };   // 正离港、驶回母船
  const cand = { from: mother, stop: [0.5, 0.2], dir: [-0.5, 11.8], inDur: 9 };
  const l = Math.hypot(...cand.dir); cand.dir = [cand.dir[0] / l, cand.dir[1] / l];
  const s = scheduleDeparture(cand, [out]);
  assert.ok(s.conflicts0 > 0, `零延迟与离港船相向必冲突（${s.conflicts0}）`);
  assert.ok(s.delay > 0 && s.conflicts === 0, `调度推迟 ${s.delay}s 后无冲突`);
  // 独立复核：裁剪面积（不信 SAT）细采样
  const tc = boatTrack({ ...cand, state: 'in', t: 0, delay: s.delay }), to = boatTrack(out);
  let worst = 0;
  for (let tau = 0; tau < Math.min(tc.life, to.life); tau += 0.05) {
    const a = tc.at(tau), b = to.at(tau); if (!a || !b || a.phase === 'wait') continue;
    worst = Math.max(worst, clipAreaXZ(hullFootprint(a.x, a.z, cand.dir), hullFootprint(b.x, b.z, out.dir)));
  }
  assert.equal(worst, 0, '调度后任何时刻船体裁剪面积为 0');
  const tc0 = boatTrack({ ...cand, state: 'in', t: 0 });
  assert.ok(sweptConflicts(tc0, to, { dirA: cand.dir, dirB: out.dir }).count > 0, '不调度：扫掠真冲突（贴边不算的原版口径）');
  // 候发船（phase 'wait'）不占海面；预测与 battle 运动一致：进港末端 = 泊位，离港 t=1.2 → 距泊位 19.2
  assert.equal(boatTrack({ ...cand, state: 'in', t: 0, delay: 3 }).at(1).phase, 'wait');
  const tr = boatTrack({ ...cand, state: 'in', t: 0 });
  const p = tr.at(9 + 4 + 1.2 * 14 - 1e-6);
  assert.ok(Math.abs(Math.hypot(p.x - cand.stop[0], p.z - cand.stop[1]) - 19.2) < 1e-3);
  // 船体岸礁：横在礁石上 → 穿透 > 0；except 放行；海面 → ≤ 0
  const S = stripWorld(12, 5); const rock = S.at(6, 2); S.world.fill(rock, 1, { rock: true });
  assert.ok(hullReef(S.world, rock.cx, rock.cz, [1, 0]).depth > 0.2);
  assert.ok(!(hullReef(S.world, rock.cx, rock.cz, [1, 0], 1, { except: [rock] }).depth > 0));
  assert.ok(hullReef(S.world, 2, 0.5, [1, 0]).depth <= 0);
  console.log(`PASS ① 调度：零延迟冲突样本 ${s.conflicts0} → 推迟 ${s.delay}s 后 0（裁剪面积复核 ${worst}）`);
}

/* ② 原版二维规划逐格对账 + 岸礁拒绝 */
{
  const o = planRaid({});
  const r = planRaid2D(o.route), a = auditRaid(r.boxes);
  assert.deepEqual([r.boxes.length, r.rejected, r.stations], [o.boxes.length, o.rejected, o.stations], '与原版 planRaid 同格数 / 拒绝 / 站数');
  assert.equal(a.bad, 0); assert.equal(a.coveredArea, 13.63);
  const f = planRaid2D(o.route, { fixedT: true });
  assert.ok(f.boxes.length < r.boxes.length, `「每 k 硬塞一格」${f.boxes.length} < 车道×角度 ${r.boxes.length}`);
  // 岸礁：把路线压到礁石带上
  const S = stripWorld(14, 7);
  for (const i of [5, 6, 7]) S.world.fill(S.at(i, 3), 1, { rock: true });
  const route = [{ x: 1, z: 3.5 }, { x: 13, z: 3.5 }];
  const free = planRaid2D(route), reefed = planRaid2D(route, { world: S.world });
  const hit = (boxes) => boxes.filter((b) => S.world.cells.some((c) => S.world.top(c) > 0 && clipAreaXZ(b.poly, c.pts) > 1e-6)).length;
  assert.ok(hit(free.boxes) > 0, `不查岸礁：${hit(free.boxes)} 格压礁`);
  assert.equal(hit(reefed.boxes), 0, '查岸礁：0 格压礁');
  assert.ok(reefed.reef > 0 && auditRaid(reefed.boxes).bad === 0);
  console.log(`PASS ② planRaid2D = 原版 ${r.boxes.length}/${r.stations}（面积 ${a.coveredArea}）；压礁格 ${hit(free.boxes)} → 0（拒 ${reefed.reef} 次）`);
}

/* ③④ 真实 Battle */
function run(grid, seed, on, frames, gap, legacy = true) {
  let s = seed; const saved = Math.random; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  try {
    const { world, view } = makeIsland(grid, 7);
    let cx = 0, cz = 0; for (const c of world.cells) { cx += c.cx; cz += c.cz; } cx /= world.cells.length; cz /= world.cells.length;
    const far = world.cells.filter((c) => world.top(c) === 0).sort((a, b) => Math.hypot(b.cx - cx, b.cz - cz) - Math.hypot(a.cx - cx, a.cz - cz))[0];
    view.boatOrigins = () => [{ x: far.cx, z: far.cz }];
    view.boatSchedule = on; view.trafficAudit = true; view.legacyBerthCheck = legacy;
    const b = new Battle(view); b.start(world); b.nextWave = 0;
    let lw = 0;
    for (let k = 0; k < frames; k++) { b.update(1 / 30); if (gap && b.wave !== lw) { lw = b.wave; b.nextWave = b.t + gap; } }
    return b.trafficStats;
  } finally { Math.random = saved; }
}
{
  // r64：main c5a0481de 把 Bad North 岛改成软坡融合地形后，原种子 104729 的首船泊位不再贴邻岸格（旧口径也不死锁）。
  // 现岛种子 1000–1079 扫描：旧口径 18/80 局死锁（hold>600），开 berthClear .8 后 17/18 归零、余 1 局仅 48 帧让行；取首个 1002。
  const SEED = 1002;
  const off = run('quad', SEED, false, 900), on = run('quad', SEED, true, 900);
  assert.ok(off.holdFrames > 600, `关：单船泊位区邻岸格误判 → 空海面停船 ${off.holdFrames} 帧`);
  assert.equal(on.holdFrames, 0, '开（berthClear .8）：不再死锁');
  assert.equal(on.reefFrames, 0, '且船体不压岸礁');
  const def = run('quad', SEED, false, 900, 0, false);
  assert.equal(def.holdFrames, 0, `r59：默认路径（不开 boatSchedule）也用 berthClear .8，不再死锁（${def.holdFrames}）`);
  console.log(`PASS ③ 四边岛母船出发：hold 帧 ${off.holdFrames} → ${on.holdFrames}，压礁帧 ${off.reefFrames} → ${on.reefFrames}`);
}
{
  const off = run('mixed', 104729, false, 1800, 7), on = run('mixed', 104729, true, 1800, 7);
  assert.ok(off.hullOverlapFrames > 0, `关：密集来袭船体重叠 ${off.hullOverlapFrames} 帧`);
  assert.equal(on.hullOverlapFrames, 0, '开：船体重叠 0 帧');
  assert.ok(on.delayed > 0 && on.predicted0 > 0 && on.predicted === 0, `调度推迟 ${on.delayed} 船、预测冲突 ${on.predicted0} → ${on.predicted}`);
  assert.equal(on.reefFrames, 0);
  console.log(`PASS ④ 混合岛每 7s 一波：船体重叠帧 ${off.hullOverlapFrames} → 0，hold ${off.holdFrames} → ${on.holdFrames}，推迟 ${on.delayed} 船共 ${on.delaySum}s`);
}
console.log('PASS r58-berth-schedule');
