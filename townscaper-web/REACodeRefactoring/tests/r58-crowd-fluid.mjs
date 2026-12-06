// 第 58 批 nav 组：flowfield 旧缺口「完整连续面内流动 / 坡高 / 群体流体运动」（REACode src/flowfield.js + src/triflowfield.js；
// 816743289500106752「3 groups of 100 soldiers」人群像流体一样过窄口；972829402873716737 原版 SLOW=2.2 坡高减速）。
// 锁住：
// ① 60 人挤 2 格窄口：stepCrowd 开密度压力 + 速度对齐（CROWD_FLUID）后，局部密度峰值降 ≥15%、重叠帧降、相邻速度方向一致度升，
//    无人走出导航面、全员过口时间不慢于旧版 5%；关掉（缺省）与旧版逐位一致。
// ② 坡高：越过 3 m 高丘的直线 vs 绕平地的弯路 —— slow=0 走直线翻丘，slow=CROWD_FLUID.slow 面级流场 / 顶点流场都改绕平地；
//    同一坡上 20 帧，上坡位移降到 1/(1+slow·坡度) 左右。
// ③ 真实双网格 Battle（四边 / 混合，种子化 Math.random）：crowdFluid 开 → crowdFluidStep 真被调用（crowdStats 有采样、单位有速度），
//    登岸单位无人走出分层图；卡步（stuckSteps）不比关时多 10% 以上。
import assert from 'node:assert/strict';
import { makeIsland, Battle } from './fixtures/g5-battle.mjs';
const { navMeshFromTerraces, buildVertexField, buildFaceDirs, buildPolyField, stepCrowd, locate, heightAt, CROWD_FLUID, crowdFluidStep, crowdMetrics } = await import('../src/world/navmesh-flow.js');
const report = {};

// ① 窄口
{
  const mesh = navMeshFromTerraces({ nx: 16, nz: 10, size: 0.5, L: 0.5, levelAt: (i, j) => (i === 8 && (j < 4 || j > 5)) ? null : 0 });
  const goalPoly = locate(mesh, 7.6, 2.5);
  const field = buildVertexField(mesh, { goalPolys: [goalPoly] }), fd = buildFaceDirs(mesh, field), pf = buildPolyField(mesh, goalPoly);
  const run = (opts) => {
    let s = 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const ag = []; for (let i = 0; i < 60; i++) { const x = 0.3 + rnd() * 3.4, z = 0.3 + rnd() * 4.4; ag.push({ x, z, poly: locate(mesh, x, z), y: 0 }); }
    let peak = 0, ov = 0, arrive = -1, alignS = 0, alignN = 0, left = 0;
    for (let f = 0; f < 900; f++) {
      left += stepCrowd(mesh, field, ag, 1 / 30, { speed: 1, radius: 0.12, faceDirs: fd, polyField: pf, ...opts }).left;
      for (let i = 0; i < ag.length; i++) for (let j = i + 1; j < ag.length; j++) {
        const d = Math.hypot(ag[i].x - ag[j].x, ag[i].z - ag[j].z); if (d < 0.24 * 0.8) ov++;
        if (d < 0.6) { const va = Math.hypot(ag[i].vx, ag[i].vz), vb = Math.hypot(ag[j].vx, ag[j].vz); if (va > .1 && vb > .1) { alignS += (ag[i].vx * ag[j].vx + ag[i].vz * ag[j].vz) / va / vb; alignN++; } }
      }
      for (const a of ag) { let rho = 0; for (const b of ag) if (b !== a) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 0.3) rho += (1 - d / 0.3) ** 2; } peak = Math.max(peak, rho); }
      if (arrive < 0 && ag.every((a) => a.x > 4.3)) arrive = f;
    }
    return { peak: +peak.toFixed(2), overlapFrames: ov, align: +(alignS / alignN).toFixed(3), arrive, left, sample: ag[7].x + ag[7].z };
  };
  const off = run({}), zero = run({ pressure: 0, align: 0 }), on = run({ pressure: CROWD_FLUID.pressure, align: CROWD_FLUID.align, rest: CROWD_FLUID.rest });
  assert.deepEqual(zero, off, '流体项为 0 时与旧版逐位一致');
  assert.equal(off.left + on.left, 0, '没人走出导航面');
  assert.ok(on.peak <= off.peak * 0.85, `密度峰值 ${off.peak} → ${on.peak}`);
  assert.ok(on.overlapFrames < off.overlapFrames, `重叠帧 ${off.overlapFrames} → ${on.overlapFrames}`);
  assert.ok(on.align > off.align + 0.05, `方向一致度 ${off.align} → ${on.align}`);
  assert.ok(on.arrive > 0 && on.arrive <= off.arrive * 1.05, `全员过口帧 ${off.arrive} → ${on.arrive}`);
  report.bottleneck = { off, on };
}

// ② 坡高
{
  const hill = (i, j) => j <= 3 && i >= 6 && i <= 9;
  const mesh = navMeshFromTerraces({ nx: 16, nz: 10, size: 1, L: 1.5, levelAt: (i, j) => hill(i, j) && (i === 7 || i === 8) ? 1 : 0, rampAt: (i, j) => hill(i, j) && i === 6 ? 'x+' : hill(i, j) && i === 9 ? 'x-' : false });
  const g = locate(mesh, 14.5, 1.5), s = locate(mesh, 1.5, 1.5), out = {};
  for (const slow of [0, CROWD_FLUID.slow]) {
    const pf = buildPolyField(mesh, g, null, { slow }); let p = s, routeY = 0, n = 0;
    while (p !== g && n++ < 200) { routeY = Math.max(routeY, ...mesh.polys[p].vs.map((v) => mesh.verts[v].y)); p = pf.exitTo[p]; }
    const vf = buildVertexField(mesh, { goalPolys: [g], slow }), fd = buildFaceDirs(mesh, vf);
    const ag = [{ x: 1.5, z: 1.5, poly: s, y: 0 }]; let walkY = 0, f = 0;
    for (; f < 2000 && ag[0].poly !== g; f++) { stepCrowd(mesh, vf, ag, 1 / 30, { speed: 1, radius: 0.1, faceDirs: fd, polyField: pf, slow }); walkY = Math.max(walkY, ag[0].y); }
    out[slow] = { routeY, faces: n, walkY: +walkY.toFixed(2), arriveFrame: f };
    assert.ok(f < 2000, `slow=${slow} 到达目标面`);
  }
  assert.equal(out[0].routeY, 1.5, 'slow=0：面级流场直线翻丘');
  assert.equal(out[0].walkY, 1.5, 'slow=0：人走上丘顶');
  assert.equal(out[CROWD_FLUID.slow].routeY, 0, '坡高代价：面级流场改绕平地');
  assert.equal(out[CROWD_FLUID.slow].walkY, 0, '坡高代价：人绕平地，不上丘');
  const vf = buildVertexField(mesh, { goalPolys: [locate(mesh, 7.5, 1.5)] }), fd = buildFaceDirs(mesh, vf), up = {};
  for (const slow of [0, CROWD_FLUID.slow]) { const a = { x: 6.1, z: 1.5, poly: locate(mesh, 6.1, 1.5), y: 0 }; a.y = heightAt(mesh, a.poly, a.x, a.z); for (let i = 0; i < 20; i++) stepCrowd(mesh, vf, [a], 1 / 30, { speed: 1, radius: 0.1, faceDirs: fd, slow }); up[slow] = +(a.x - 6.1).toFixed(3); }
  assert.ok(up[CROWD_FLUID.slow] < up[0] * 0.4, `上坡 20 帧位移 ${up[0]} → ${up[CROWD_FLUID.slow]}`);
  assert.throws(() => buildVertexField(mesh, { goalPolys: [g], slow: -1 }), RangeError);
  report.slope = { ...out, uphill20: up };
}

// 库级：crowdFluidStep 的压力 / 对齐方向
{
  const u = { x: 0, z: 0, y: 0, radius: 0.055, team: 1, vx: 0, vz: 0 };
  const crowd = [u, { x: 0.03, z: 0, y: 0, team: 1, vx: 0, vz: 0 }, { x: 0.03, z: 0.02, y: 0, team: 1, vx: 0, vz: 0 }, { x: 0.02, z: -0.02, y: 0, team: 1, vx: 0, vz: 0 }];
  const r = crowdFluidStep(u, crowd, 1 / 30, { pressure: 1, align: 0 });
  assert.ok(r.rho > CROWD_FLUID.rest && r.x < 0, `高密度把人推向稀处 ${JSON.stringify(r)}`);
  const a = crowdFluidStep({ ...u }, [{ x: 0.08, z: 0, y: 0, team: 1, vx: 0, vz: 0.5 }], 1 / 30, { pressure: 0, align: 1 });
  assert.ok(a.z > 0 && Math.abs(a.x) < 1e-12, '对齐把速度拉向邻居');
  assert.deepEqual(crowdFluidStep(u, crowd, 0), { x: 0, z: 0, rho: 0 });
  assert.throws(() => crowdFluidStep(u, crowd, NaN), RangeError);
}

// ③ 真实双网格 Battle
function seed(n) { let s = n; Math.random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const rnd0 = Math.random;
for (const kind of ['quad', 'mixed']) {
  const r = {};
  for (const fluid of [false, true]) {
    seed(7919);
    const { world, view } = makeIsland(kind, 7); if (fluid) view.crowdFluid = true;
    const b = new Battle(view); b.start(world); b.nextWave = 0;
    assert.equal(b.crowdFluid, fluid, `${kind}: 开关缺省关`);
    // r64：快照帧可能恰在两波之间（守军全部到位静止、下一船未靠岸，速度本该为 0）→ 在整段 1000 帧里取样「登岸单位记录速度」
    let moved = false;
    for (let i = 0; i < 1000; i++) { b.update(1 / 30); moved ||= b.units.some((u) => !u.dead && !u.onBoat && !u.fall && Math.hypot(u.vx ?? 0, u.vz ?? 0) > 0); }
    const landed = b.units.filter((u) => !u.dead && !u.onBoat && !u.fall);
    assert.ok(landed.every((u) => b.navigation.unitNode(u)), `${kind} fluid=${fluid}: 登岸单位没人走出分层图`);
    const cs = b.crowdStats;
    if (fluid) {
      assert.ok(cs.samples > 50 && cs.alignN > 0, `${kind}: crowdFluidStep 被调用 ${JSON.stringify(cs)}`);
      assert.ok(moved, `${kind}: 单位记录速度`);
    } else assert.equal(cs.samples, 0);
    const m = crowdMetrics(landed, { heightTolerance: b.L * .6 });
    r[fluid ? 'on' : 'off'] = { stuck: b.stuckSteps ?? 0, landed: landed.length, peakRho: +m.peakRho.toFixed(2), alignAvg: fluid ? +(cs.alignSum / cs.alignN).toFixed(3) : null, vikDead: b.units.filter((u) => u.team === 1 && u.dead).length };
  }
  assert.ok(r.on.stuck <= r.off.stuck * 1.1, `${kind}: 卡步 ${r.off.stuck} → ${r.on.stuck}`);
  report[kind] = r;
}
Math.random = rnd0;
console.log(JSON.stringify(report));
console.log('r58-crowd-fluid: ok');
