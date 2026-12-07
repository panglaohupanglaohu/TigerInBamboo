/**
 * r58-nav-layers.js — 第 58 批 nav 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 *
 * 五层都直接跑 Battle 开关背后的同一套实现（不是另画一套示意）：
 *   crowdfluid          navmesh-flow.stepCrowd（密度压力 + 对齐 + 坡高减速，CROWD_FLUID 实测参数）在岛面台地导航网上
 *   polyflow            navmesh-flow.buildPolyField → portalsAlong → funnelPath → shortcutPath
 *   berthschedule       landing-plan.scheduleDeparture / boatTrack / hullFootprint（boxtest 时间参数化扫掠）
 *   ballisticcandidates ballistic-table.battleDragBallisticTable（原版 Cost 表达式 / drag 2；地面放到出射点下 3，弓手站高处也有弧）
 *   meleeposes          combat-poses.CombatPoseDriver + melee-sweep.beginSweep（刃角 = 判定扫掠角）
 */
import * as THREE from 'three';
import { rallyCell, landingCells, berthSites, archerShots, duelSites, islandTerraceMesh } from './r58-nav.js';
import { buildVertexField, buildFaceDirs, stepCrowd, locate, heightAt, buildPolyField, portalsAlong, funnelPath, shortcutPath, CROWD_FLUID } from '../world/navmesh-flow.js';
import { scheduleDeparture, boatTrack, BOAT_HULL } from '../badnorth/landing-plan.js';
import { battleDragBallisticTable, sampleBakedArc } from '../core/ballistic-table.js';
import { CombatPoseDriver, sweepAngleAt } from '../core/combat-poses.js';
import { beginSweep } from '../core/melee-sweep.js';

const lhOf = (host) => host.levelHeight ?? 0.5;
const topOf = (w, id) => (w.top ? w.top(w.grid.cells[id]) : (w.solid[id] === 0 ? 0 : 32 - Math.clz32(w.solid[id])));
const cellOf = (w, id) => w.grid.cells[id];
function clearGroup(g) { for (const o of [...g.children]) { g.remove(o); o.traverse?.((x) => { x.geometry?.dispose?.(); }); } }
function lines(pos, col, opts = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.LineBasicMaterial({ vertexColors: !!col, color: opts.color ?? 0xffffff, transparent: true, opacity: opts.opacity ?? .95, depthWrite: false, toneMapped: false });
  const o = opts.strip ? new THREE.Line(g, m) : new THREE.LineSegments(g, m); o.renderOrder = 5; o.frustumCulled = false; return o;
}
function layerShell(host, name) {
  const group = new THREE.Group(); group.name = name; host.scene.add(group);
  const mats = new Set();
  const dispose = () => { group.traverse((o) => { o.geometry?.dispose?.(); if (o.material) mats.add(o.material); }); for (const m of mats) m.dispose(); host.scene.remove(group); };
  return { group, dispose };
}

/**
 * 目标面 + 起点：rally 格常是孤立楼顶、登陆格可能落在小台地上（四面是崖或建筑）。
 * 取「含登陆点的最大连通块」（都不在网内时退到全网最大连通块），目标 = 块内最高面（同高取离 rally 最近），
 * 起点 = 块内的登陆点；不足 2 个时补块内离目标最远的面心（代替够不着的登陆点）。
 */
function navTargets(mesh, starts, pref) {
  const n = mesh.polys.length, comp = new Int32Array(n).fill(-1), size = [];
  for (let s0 = 0; s0 < n; s0++) if (comp[s0] < 0) { const q = [s0]; comp[s0] = size.length; for (let i = 0; i < q.length; i++) for (const m of mesh.polys[q[i]].nb) if (m >= 0 && comp[m] < 0) { comp[m] = size.length; q.push(m); } size.push(q.length); }
  if (!size.length) return null;
  const sp = starts.map(([x, z]) => [x, z, locate(mesh, x, z)]).filter((s) => s[2] >= 0);
  let C = -1; for (const s of sp) if (C < 0 || size[comp[s[2]]] > size[C]) C = comp[s[2]];
  if (C < 0 || size[C] < 6) { C = 0; for (let k = 1; k < size.length; k++) if (size[k] > size[C]) C = k; }
  let best = -1, bh = -Infinity, bd = Infinity;
  for (const P of mesh.polys) if (comp[P.id] === C) {
    const h = Math.round(heightAt(mesh, P.id, P.cx, P.cz) * 100), d = Math.hypot(P.cx - pref[0], P.cz - pref[1]);
    if (h > bh || (h === bh && d < bd)) { best = P.id; bh = h; bd = d; }
  }
  const G = [mesh.polys[best].cx, mesh.polys[best].cz], S = sp.filter((s) => comp[s[2]] === C).map(([x, z]) => [x, z]);
  if (S.length < 2) {
    const far = mesh.polys.filter((P) => comp[P.id] === C && P.id !== best).sort((a, b2) => Math.hypot(b2.cx - G[0], b2.cz - G[1]) - Math.hypot(a.cx - G[0], a.cz - G[1]));
    for (const P of far.slice(0, 3 - S.length)) S.push([P.cx, P.cz]);
  }
  return S.length ? { G, S } : null;
}

export const FACTORIES = {
  /** 816743289500106752：几队登陆兵在岛面导航网上沿距离场涌向最高格；颜色 = 局部密度 ρ（蓝稀 → 红挤），到达 / 掉出网格就从登陆点重生。 */
  crowdfluid(host) {
    const { group, dispose } = layerShell(host, 'r58-crowd-fluid');
    const geo = new THREE.ConeGeometry(.07, .22, 5); geo.translate(0, .11, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    let inst = null, nav = null, field = null, fd = null, pf = null, agents = [], spawns = [], goal = null, stats = { steps: 0, peakRho: 0, arrived: 0, left: 0 };
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    const spawn = (a, i) => {
      const s = spawns[i % spawns.length], r = .35 * Math.sqrt(((i * 7919) % 97) / 97), t = i * 2.399;
      a.x = s[0] + Math.cos(t) * r; a.z = s[1] + Math.sin(t) * r; a.vx = a.vz = 0;
      a.poly = locate(nav.mesh, a.x, a.z); if (a.poly < 0) { a.x = s[0]; a.z = s[1]; a.poly = locate(nav.mesh, a.x, a.z); }
      a.y = a.poly >= 0 ? heightAt(nav.mesh, a.poly, a.x, a.z) : 0;
    };
    const draw = () => {
      if (!inst) return;
      agents.forEach((a, i) => {
        Q.setFromAxisAngle(Y, Math.atan2(a.vx || 0, a.vz || 0)); P.set(a.x, a.y, a.z); M.compose(P, Q, S); inst.setMatrixAt(i, M);
        const k = Math.min(1, Math.max(0, ((a.rho ?? 0) - .3) / (CROWD_FLUID.rest * 1.5))); inst.setColorAt(i, C.setRGB(.25 + .75 * k, .55 - .3 * k, 1 - .8 * k));
      });
      inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    };
    return {
      refresh(w) {
        clearGroup(group); inst = null; agents = [];
        const g = rallyCell(w), L = landingCells(w); nav = g && L.length ? islandTerraceMesh(w, { size: .5, levelHeight: lhOf(host) }) : null;
        if (!nav) return;
        const T = navTargets(nav.mesh, L.map((id) => [cellOf(w, id).cx, cellOf(w, id).cz]), [cellOf(w, g.id).cx, cellOf(w, g.id).cz]);
        if (!T) return;
        const G = T.G; spawns = T.S;
        goal = { x: G[0], z: G[1], r: .45 };
        field = buildVertexField(nav.mesh, { goal, slow: CROWD_FLUID.slow }); fd = buildFaceDirs(nav.mesh, field);
        // 顶点场会经「只共一个角顶点」的两段垂直坡道漏过去（面并不相邻），梯度把人领进死胡同坡道；
        // 用纯面邻接 Dijkstra 的面级树兜底（guardedFlowAt），只在顶点场方向走不出更近的相邻面时改朝树出口走。
        pf = buildPolyField(nav.mesh, locate(nav.mesh, G[0], G[1]), null, { slow: CROWD_FLUID.slow });
        spawns = spawns.filter(([x, z]) => { const p = locate(nav.mesh, x, z); return nav.mesh.polys[p].vs.some((v) => Number.isFinite(field.dist[v])); });
        const n = 48; for (let i = 0; i < n; i++) { const a = { id: i }; spawn(a, i); agents.push(a); }
        inst = new THREE.InstancedMesh(geo, mat, n); inst.frustumCulled = false; group.add(inst); draw();
      },
      update(dt) {
        if (!inst || !(dt > 0)) return;
        const r = stepCrowd(nav.mesh, field, agents, Math.min(dt, 1 / 20), { speed: .9, faceDirs: fd, polyField: pf, align: CROWD_FLUID.align, pressure: CROWD_FLUID.pressure, rest: CROWD_FLUID.rest, slow: CROWD_FLUID.slow });
        stats.steps++; stats.peakRho = Math.max(stats.peakRho, r.peakRho); stats.left += r.left;
        agents.forEach((a, i) => { if (a.poly < 0 || Math.hypot(a.x - goal.x, a.z - goal.z) < goal.r) { if (a.poly >= 0) stats.arrived++; spawn(a, i + stats.steps); } });
        draw();
      },
      dispose: () => { dispose(); geo.dispose(); mat.dispose(); },
      get count() { return agents.length; },
      get stats() { return stats; },
    };
  },

  /** 972829402873716737：每个导航面一根箭头指向「往目标穿哪条边」（面级出口），登陆点 → 最高格画通口漏斗 + 视线捷径拉直后的路径（白）与逐边中点锯齿路（暗橙）。 */
  polyflow(host) {
    const { group, dispose } = layerShell(host, 'r58-poly-flow');
    let arrows = 0, paths = 0;
    return {
      refresh(w) {
        clearGroup(group); arrows = paths = 0;
        const g = rallyCell(w), L = landingCells(w); const nav = g && L.length ? islandTerraceMesh(w, { size: .5, levelHeight: lhOf(host) }) : null;
        if (!nav) return;
        const mesh = nav.mesh, T = navTargets(mesh, L.map((id) => [cellOf(w, id).cx, cellOf(w, id).cz]), [cellOf(w, g.id).cx, cellOf(w, g.id).cz]); if (!T) return;
        const G = T.G;
        const gp = locate(mesh, G[0], G[1]); if (gp < 0) return;
        const F = buildPolyField(mesh, gp, G, { slow: CROWD_FLUID.slow });
        const pos = [], col = [];
        for (const p of mesh.polys) {
          const k = F.exitEdge[p.id]; if (k < 0) continue;
          const a = mesh.verts[p.vs[k]], b = mesh.verts[p.vs[(k + 1) % p.vs.length]], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
          let dx = mx - p.cx, dz = mz - p.cz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const s = nav.size * .32, y = heightAt(mesh, p.id, p.cx, p.cz) + .04, x0 = p.cx - dx * s * .5, z0 = p.cz - dz * s * .5, x1 = p.cx + dx * s * .5, z1 = p.cz + dz * s * .5;
          pos.push(x0, y, z0, x1, y, z1, x1, y, z1, x1 - dx * s * .35 - dz * s * .2, y, z1 - dz * s * .35 + dx * s * .2, x1, y, z1, x1 - dx * s * .35 + dz * s * .2, y, z1 - dz * s * .35 - dx * s * .2);
          const t = Math.min(1, F.dist[p.id] / 20); for (let i = 0; i < 6; i++) col.push(.3 + .6 * t, .85 - .4 * t, .95); arrows++;
        }
        if (pos.length) group.add(lines(pos, col, { opacity: .8 }));
        const lift = (pts, dy) => { const out = []; let hint = -1; for (const [x, z] of pts) { const p = locate(mesh, x, z, hint); hint = p; out.push(x, (p >= 0 ? heightAt(mesh, p, x, z) : 0) + dy, z); } return out; };
        for (const S of T.S) {
          const P = portalsAlong(mesh, F, S, G); if (!P) continue;
          const mid = P.map(([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), fun = shortcutPath(mesh, funnelPath(P));
          group.add(lines(lift(mid, .07), null, { strip: true, color: 0xc07a30, opacity: .6 }));
          group.add(lines(lift(fun, .1), null, { strip: true, color: 0xffffff })); paths++;
        }
      },
      update() {},
      dispose,
      get count() { return arrows + paths; },
      get stats() { return { arrows, paths }; },
    };
  },

  /** 974325184525201409 boxtest：几条船从海上同时请求靠泊；scheduleDeparture 逐条按在航船的扫掠盒挑零冲突出发延迟，船体按 boatTrack 循环播放。
   *  候发船灰、零延迟船白、被推迟的船橙；泊位格画一个泊位框。 */
  berthschedule(host) {
    const { group, dispose } = layerShell(host, 'r58-berth-schedule');
    const geo = new THREE.BoxGeometry(BOAT_HULL.half * 2, .2, BOAT_HULL.width * 2);
    let boats = [], meshes = [], T = 0, life = 1, stats = { boats: 0, delayed: 0, delaySum: 0, conflicts0: 0, conflicts: 0 };
    const place = () => {
      boats.forEach((b, i) => {
        const p = b.track.at(T % life), m = meshes[i];
        if (!p) { m.visible = false; return; }
        m.visible = true; m.position.set(p.x, .1, p.z); m.rotation.y = -Math.atan2(b.dir[1], b.dir[0]);
        m.material.color.set(p.phase === 'wait' ? 0x8a8f96 : b.delay > 0 ? 0xffa040 : 0xf4f1e8);
      });
    };
    return {
      refresh(w) {
        clearGroup(group); boats = []; meshes = []; T = 0; stats = { boats: 0, delayed: 0, delaySum: 0, conflicts0: 0, conflicts: 0 };
        const sites = berthSites(w, 5), pos = [];
        // 几条船都从同一片海域出发（第一条泊位的海向 20 格外）——航道必然交叉，才看得出调度
        const s0 = sites[0]; if (!s0) return;
        const origin = [s0.x + s0.dir[0] * 16, s0.z + s0.dir[1] * 16];
        for (const s of sites) {
          const stop = [s.x + s.dir[0] * .9, s.z + s.dir[1] * .9], dx = stop[0] - origin[0], dz = stop[1] - origin[1], l = Math.hypot(dx, dz) || 1;
          const cand = { from: origin.slice(), stop, dir: [-dx / l, -dz / l], inDur: Math.max(9, l / 1.5) };
          const r = scheduleDeparture(cand, boats.map((b) => ({ ...b, state: 'in', t: 0 })), { clear: .4 });
          const b = { ...cand, delay: r.delay, state: 'in', t: 0 }; b.track = boatTrack(b); boats.push(b);
          stats.boats++; stats.delayed += r.delay > 0 ? 1 : 0; stats.delaySum += r.delay; stats.conflicts0 += r.conflicts0; stats.conflicts += r.conflicts;
          const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); m.frustumCulled = false; group.add(m); meshes.push(m);
          const hx = b.dir[0] * BOAT_HULL.half, hz = b.dir[1] * BOAT_HULL.half, wx = -b.dir[1] * BOAT_HULL.width, wz = b.dir[0] * BOAT_HULL.width, y = .02, c = [[hx + wx, hz + wz], [hx - wx, hz - wz], [-hx - wx, -hz - wz], [-hx + wx, -hz + wz]];
          for (let k = 0; k < 4; k++) { const a = c[k], q = c[(k + 1) % 4]; pos.push(stop[0] + a[0], y, stop[1] + a[1], stop[0] + q[0], y, stop[1] + q[1]); }
        }
        if (pos.length) group.add(lines(pos, null, { color: 0x6fe0ff }));
        life = Math.max(1, ...boats.map((b) => b.track.life)) + 1; place();
      },
      update(dt) { if (boats.length && dt > 0) { T += dt; place(); } },
      dispose: () => { dispose(); geo.dispose(); },
      get count() { return boats.length; },
      get stats() { return stats; },
    };
  },

  /** 987267068495003648：原版表（g 9.8、drag 2、4–12 × 15/45/75，Cost = minDist + time·impactSpeed，Valid = minDist < 0.2）全部候选弧画在「发射点 → 岸格」竖直面里：
   *  合法青、被 Valid 拒橙、被 Max Valid Radius 拒暗灰、Cost 最低的合法弧白；一支箭沿最优弧循环飞。
   *  原表射程上限 4.21 —— 世界距离更远时按 k = dist / (0.8·maxRange) 等比缩放（只是显示比例，弧形与取舍不变）。 */
  ballisticcandidates(host) {
    const { group, dispose } = layerShell(host, 'r58-ballistic-candidates');
    const table = battleDragBallisticTable();
    const ballGeo = new THREE.SphereGeometry(.06, 8, 6), ballMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false });
    let shots = [], T = 0, arcsDrawn = 0, stats = { shots: 0, valid: 0, rejectedExpr: 0, rejectedRadius: 0, noBest: 0 };
    return {
      refresh(w) {
        clearGroup(group); shots = []; arcsDrawn = 0; stats = { shots: 0, valid: 0, rejectedExpr: 0, rejectedRadius: 0, noBest: 0 };
        const lh = lhOf(host), pos = [], col = [];
        for (const s of archerShots(w)) {
          const A = cellOf(w, s.from), B = cellOf(w, s.to), y0 = topOf(w, s.from) * lh + .15, y1 = topOf(w, s.to) * lh + .08;
          const dist = Math.hypot(B.cx - A.cx, B.cz - A.cz), ux = (B.cx - A.cx) / dist, uz = (B.cz - A.cz) / dist, k = Math.max(1, dist / (.8 * table.stats.maxRange));
          const tz = dist / k, ty = (y1 - y0) / k + table.startOffset, V = table.validity(tz, ty - table.startOffset), pick = table.pickArc({ z: tz, y: ty });
          const best = pick.best?.arc.id ?? -1;
          stats.shots++; stats.valid += V.ok; stats.rejectedExpr += V.reasons.expr; stats.rejectedRadius += V.reasons.radius; if (best < 0) stats.noBest++;
          const toW = (p) => [A.cx + ux * p.h * k, y0 + p.y * k, A.cz + uz * p.h * k];
          V.arcs.forEach((r, i) => {
            if (r.arcId !== best && !r.ok && i % 9) return;   // 533 弧只画合法 / 最优 + 每 9 条拒绝弧取一条
            const arc = table.arcs[r.arcId], c = r.arcId === best ? [1, 1, 1] : r.ok ? [.35, .9, 1] : r.reason === 'expr' ? [1, .55, .2] : [.4, .4, .45];
            for (let i = 1; i < arc.pts.length; i++) { pos.push(...toW(arc.pts[i - 1]), ...toW(arc.pts[i])); col.push(...c, ...c); }
            arcsDrawn++;
          });
          if (best >= 0) { const m = new THREE.Mesh(ballGeo, ballMat); group.add(m); shots.push({ arc: table.arcs[best], time: pick.best.time, toW, m }); }
        }
        if (pos.length) group.add(lines(pos, col, { opacity: .9 }));
        T = 0; this.update(0);
      },
      update(dt) { T += dt || 0; for (const s of shots) { const p = sampleBakedArc(s.arc, T % (s.time + .4)); s.m.position.set(...s.toW(p)); } },
      dispose: () => { dispose(); ballGeo.dispose(); ballMat.dispose(); },
      get count() { return arcsDrawn; },
      get stats() { return stats; },
    };
  },

  /** 1022573208590057472：岸边几对守军（蓝）与来袭者（红）循环对打：来袭者挥砍（刃角 = melee-sweep 扫掠角）、守军举盾、再被砍中受击；
   *  CombatPoseDriver 给出 lean / roll / crouch / twist，刃画成线、刃迹画成渐隐扇面线。 */
  meleeposes(host) {
    const { group, dispose } = layerShell(host, 'r58-melee-poses');
    const body = new THREE.BoxGeometry(.14, .26, .1); body.translate(0, .13, 0);
    const driver = new CombatPoseDriver();
    let pairs = [], T = 0, trailObj = null;
    const PERIOD = 1.4;
    const setPose = (u, pose) => {
      const m = u.mesh; m.position.set(u.x, u.y - (pose?.crouch ?? 0) * 4, u.z);
      m.rotation.set((pose?.lean ?? 0), u.face + (pose?.twist ?? 0), (pose?.roll ?? 0), 'YXZ');
    };
    const step = (dt) => {
      const prevT = T; T += dt;
      for (const p of pairs) {
        const c0 = Math.floor((prevT + p.phase) / PERIOD), c1 = Math.floor((T + p.phase) / PERIOD), local = (T + p.phase) % PERIOD;
        const { att, def } = p;
        if (c1 !== c0 || !att.sweep) { att.sweep = beginSweep(att, att.face, { reach: .3, arc: Math.PI * .8, duration: .5, side: (c1 & 1) ? 1 : -1 }); p.blocked = p.hurt = false; }
        att.sweep.age = Math.min(att.sweep.duration, local); att.sweep.angle = sweepAngleAt(att.sweep, att.sweep.age / att.sweep.duration);
        if (att.sweep.age >= att.sweep.duration) att.sweep = null;
        if (!p.blocked && local > .2 && (c1 & 1)) { def.shieldReadyAt = T; p.blocked = true; }
        if (!p.hurt && local > .25 && !(c1 & 1)) { def.hp -= 1; if (def.hp < 2) def.hp = 10; p.hurt = true; }
      }
      const units = pairs.flatMap((p) => [p.att, p.def]), poses = driver.step(units, dt);
      for (const u of units) setPose(u, poses.get(u));
      if (trailObj) { group.remove(trailObj); trailObj.geometry.dispose(); trailObj.material.dispose(); trailObj = null; }
      const pos = [], col = [];
      for (const u of units) {
        const pose = poses.get(u); if (pose?.clip !== 'slash') continue;
        const hy = u.y + .18, R = pose.reach;
        const tip = (yaw, raise) => [u.x + Math.sin(yaw) * R, hy + raise * .12, u.z + Math.cos(yaw) * R];
        pos.push(u.x, hy, u.z, ...tip(pose.bladeYaw, pose.raise)); col.push(1, 1, 1, 1, 1, 1);
        for (let i = 1; i < pose.trail.length; i++) { const a = pose.trail[i - 1], b = pose.trail[i]; pos.push(...tip(a.yaw, a.raise), ...tip(b.yaw, b.raise)); col.push(a.fade, a.fade, a.fade * .8, b.fade, b.fade, b.fade * .8); }
      }
      if (pos.length) { trailObj = lines(pos, col); group.add(trailObj); }
    };
    return {
      refresh(w) {
        clearGroup(group); trailObj = null; pairs = []; driver.reset(); T = 0;
        const lh = lhOf(host);
        duelSites(w).forEach((d, i) => {
          const A = cellOf(w, d.a), B = cellOf(w, d.b), y = d.h * lh, dx = B.cx - A.cx, dz = B.cz - A.cz, l = Math.hypot(dx, dz) || 1, mx = (A.cx + B.cx) / 2, mz = (A.cz + B.cz) / 2;
          const mk = (sx, color, face, uid) => { const m = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ color, toneMapped: false })); group.add(m); return { uid, x: mx + dx / l * sx, z: mz + dz / l * sx, y, face, hp: 10, shieldReadyAt: null, mesh: m }; };
          const def = mk(-.16, 0x4f7bd8, Math.atan2(dx, dz), i * 2), att = mk(.16, 0xc84a3a, Math.atan2(-dx, -dz), i * 2 + 1);
          pairs.push({ att, def, phase: i * .37 });
        });
        step(.25);
      },
      update(dt) { if (pairs.length && dt > 0) step(Math.min(dt, .1)); },
      dispose: () => { if (trailObj) { trailObj.geometry.dispose(); trailObj.material.dispose(); } dispose(); body.dispose(); },
      get count() { return pairs.length * 2; },
      get stats() { return driver.stats; },
    };
  },
};
