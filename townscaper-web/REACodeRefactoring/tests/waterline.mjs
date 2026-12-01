// 硬水线（1666429884208381953「refined version of what I did for Bad North and Townscaper」，逐像素）：
// 浅水带 0px（水色在任何距离上是常数）、陆侧暗缝 (95,111,116) 1–3px、外扩 2px 的 (239,255,246) 白沫、
// 碎沫每 1000px² 一条且越远越少、岛影平涂硬边。
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return{url:${JSON.stringify(pathToFileURL(join(root, 'vendor/three.module.js')).href)},shortCircuit:true};return n(s,c);}`));
const THREE = await import('three');
const { buildQuadGrid } = await import('../src/core/grid.js');
const { decorateCells } = await import('../src/core/spatial.js');
const { World } = await import('../src/core/world.js');
const { generateTerrain } = await import('../src/terrain/generate.js');
const { describeCapabilities, matchAll, runPlan, getCapability } = await import('../src/capabilities/registry.js');
const { createLayer, LAYER_NAMES } = await import('../src/capabilities/layers.js');

/** 与 tools/test-capabilities.mjs 同口径的世界：radius 28 四边形网格、seed 3 */
const world = new World(decorateCells(buildQuadGrid({ radius: 28, hexSize: 1 }))); generateTerrain(world, { seed: 3 });

/** 能力登记 + 匹配 + runPlan 只出 layer、不改体素 */
function checkCapability(id, layer3d, source) {
  const meta = describeCapabilities().find((c) => c.id === id);
  assert.ok(meta, '登记了 ' + id);
  assert.equal(meta.kind2, 'layer'); assert.equal(meta.layer3d, layer3d);
  assert.ok(meta.sources.includes(source), '来源帖子 ' + source);
  assert.ok(LAYER_NAMES.includes(layer3d), '显示层工厂已登记 ' + layer3d);
  assert.equal(getCapability(id).run, undefined, '显示层不改体素');
  const m = matchAll(world).find((x) => x.id === id);
  assert.ok(m && m.count > 0, id + ' 在测试岛上有匹配');
  for (const t of m.targets) { assert.ok(t.cells.length > 0 && Number.isFinite(t.focus) && t.reason); }
  const before = Array.from(world.solid);
  const rep = runPlan(world, [{ id }]); const r0 = rep[0] ?? rep.report?.[0];
  assert.deepEqual([r0.status, r0.layer3d], ['layer', layer3d]);
  assert.deepEqual(Array.from(world.solid), before, '计划执行不改体素');
  return m;
}

/** 工厂：建 → refresh → count>0 → update → dispose 后场景清空；宿主可以是没有 rock/top() 的旧 World 副本 */
function checkLayer(name, { legacy = false, minCount = 1, ticks = [0.016], host: extra = {} } = {}) {
  const w = legacy ? { grid: world.grid, solid: world.solid, get cells() { return world.grid.cells; }, version: 1 } : world;
  const scene = new THREE.Scene(), host = { scene, world: w, levelHeight: 0.5, uTime: { value: 0 }, uNight: { value: 0 }, chimneys: () => [], ...extra };
  const layer = createLayer(name, host); layer.refresh(w);
  for (const dt of ticks) layer.update(dt);
  assert.ok(layer.count >= minCount, name + ' count=' + layer.count);
  let objs = 0; scene.traverse((o) => { if (o.isMesh || o.isLineSegments || o.isSprite) objs++; });
  assert.ok(objs > 0, name + ' 往场景里加了几何');
  const count = layer.count;
  layer.dispose();
  let left = 0; scene.traverse((o) => { if (o !== scene) left++; });
  assert.equal(left, 0, name + ' dispose 后场景清空');
  return { count, objs };
}

const WL = await import('../src/water/waterline.js');
const M = WL.MEASURED;
// ① 负面结论：没有浅水带 —— waterAt 在任何距离都返回同一色
assert.equal(M.shelfWidth, 0);
for (const d of [0, 1, 5, 40, 300]) assert.deepEqual(WL.waterAt(d), M.water);
assert.deepEqual(M.foam, [239, 255, 246], '白沫不是纯白');
// ② 环法线朝水（逆时针方块：外法线），offsetRing(+d) 外扩 d
const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
const area = (r) => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);
const oP = WL.offsetRing(sq, 2), oN = WL.offsetRing(sq, -2);
assert.ok(oP.every((p, i) => Math.abs(Math.hypot(p[0] - sq[i][0], p[1] - sq[i][1]) - 2) < 1e-9), '每点平移 |d|');
assert.ok((area(oP) - 100) * (area(oN) - 100) < 0, '正负偏移一胀一缩');
// ③ 碎沫：长 4–10px、离岸 10–80px，且越远越少
const ring = WL.worldRings(world)[0];
const fl = WL.worldFlecks(ring, { pxToWorld: 0.025, seed: 7 });
assert.ok(fl.length > 20);
assert.ok(fl.every((f) => f.len >= 4 * 0.025 - 1e-9 && f.len <= 10 * 0.025 + 1e-9 && f.dist >= 10 * 0.025 - 1e-9 && f.dist <= 80 * 0.025 + 1e-9));
const near = fl.filter((f) => f.dist < 45 * 0.025).length;
assert.ok(near > fl.length - near, '近岸多、远处少');
// ④ dropShadowRing 是整体平移（硬边、无半影）
const sh = WL.dropShadowRing(sq, 3, 4, 1);
assert.ok(sh.every((p, i) => Math.abs(p[0] - sq[i][0] - 3) < 1e-9 && Math.abs(p[1] - sq[i][1] - 4) < 1e-9));

// ⑤ 世界：每条岸线环一份暗缝 / 白沫 AA / 白沫核；白沫外扩 2px、核宽 2px；岛影只给外环
const d = WL.waterlineForWorld(world);
assert.ok(d.rings.length >= 1);
assert.equal(d.seam.length, d.rings.length); assert.equal(d.foam.length, d.rings.length); assert.equal(d.foamAA.length, d.rings.length);
assert.ok(d.shadow.length >= 1 && d.shadow.length <= d.rings.length);
const p = d.pxToWorld, f0 = d.foam[0].positions;
const coreW = Math.hypot(f0[3] - f0[0], f0[5] - f0[2]);
assert.ok(Math.abs(coreW - 2 * p) < 0.2 * p, '白沫核 2px：' + coreW / p);
// 白沫中线到岸线 = foamOffset，在水一侧（岸线环法线方向）
const nm = WL.ringNormals(d.rings[0]);
const mid = [(f0[0] + f0[3]) / 2, (f0[2] + f0[5]) / 2], r0 = d.rings[0][0];
const outward = (mid[0] - r0[0]) * nm[0][0] + (mid[1] - r0[1]) * nm[0][1];
assert.ok(outward > 1.5 * p && outward < 3.5 * p, '白沫外扩 ~2px：' + (outward / p).toFixed(2));

// ⑥ 第 58 批：白沫核真正屏幕定宽。同一相机方向、距离 ×0.5/×1/×2：
//   补前世界宽 0.05 投到屏幕粗细跟着变；补后（screen 带，着色器同式 screenBandVertex）始终 foamCore=2px
const W = 1280, H = 720, dpr = 1;
const widths = (cam, proj) => {
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  const segs = new Map();
  for (let r = 0; r < d.rings.length; r++) {
    const n = d.rings[r].length, A = [], B = [];
    for (let i = 0; i < n; i++) { A.push(proj(r, i * 2, vp)); B.push(proj(r, i * 2 + 1, vp)); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = A[i], a2 = A[j], b = B[i], b2 = B[j];
      if (!a || !a2 || !b || !b2 || [a, a2, b, b2].some((q) => q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > H)) continue;
      const tx = a2[0] - a[0], ty = a2[1] - a[1], l = Math.hypot(tx, ty);
      // 平均宽 = 带子屏幕面积 / 中线屏幕长
      const q = [a, a2, b2, b];
      segs.set(r + ':' + i, {
        per: l >= 4 ? Math.abs((b[0] - a[0]) * ty - (b[1] - a[1]) * tx) / l : null,
        area: Math.abs(q.reduce((s2, p0, k) => { const p1 = q[(k + 1) % 4]; return s2 + p0[0] * p1[1] - p1[0] * p0[1]; }, 0)) / 2,
        len: Math.hypot((a2[0] + b2[0] - a[0] - b[0]) / 2, (a2[1] + b2[1] - a[1] - b[1]) / 2),
      });
    }
  }
  return segs;
};
/** 只统计三档缩放下都在画面内的同一批岸线段 */
const summarize = (maps) => {
  const keys = [...maps[0].keys()].filter((key) => maps.every((m) => m.has(key)));
  return maps.map((m) => {
    let area = 0, len = 0; const per = [];
    for (const key of keys) { const g = m.get(key); area += g.area; len += g.len; if (g.per !== null) per.push(g.per); }
    return { per: per.sort((x, y) => x - y), mean: area / len, n: keys.length };
  });
};
const clipOK = (vp, x, y, z) => vp[3] * x + vp[7] * y + vp[11] * z + vp[15] > 0.5;
const projScreen = (r, v, vp) => { const P = d.screen.foam[r].positions; return clipOK(vp, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) ? WL.screenBandVertex(d.screen.foam[r], v, vp, W, H, dpr) : null; };
const projWorld = (r, v, vp) => {
  const P = d.foam[r].positions, x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
  if (!clipOK(vp, x, y, z)) return null;
  const c = new THREE.Vector4(x, y, z, 1).applyMatrix4(new THREE.Matrix4().fromArray(vp));
  return [W / 2 + c.x / c.w * W / 2, H / 2 - c.y / c.w * H / 2];
};
const zooms = [0.5, 1, 2], cams = zooms.map((k) => {
  const cam = new THREE.PerspectiveCamera(35, W / H, 0.1, 900);
  cam.position.set(Math.cos(0.7) * 44 * k, 28 * k, Math.sin(0.7) * 44 * k); cam.lookAt(0, 0.8, 0);
  return cam;
});
const SW = summarize(cams.map((c) => widths(c, projScreen))), WW = summarize(cams.map((c) => widths(c, projWorld)));
const wl = { screen: SW.map((x) => +x.mean.toFixed(2)), world: WW.map((x) => +x.mean.toFixed(2)), segs: SW[0].n };
zooms.forEach((k, z) => {
  const sw = SW[z];
  assert.ok(sw.n > 40 && sw.per.length > 40, '三档缩放都在画面里的岸线段够多：' + sw.n);
  // 斜接在屏幕上转角 >126° 的尖刺处夹到 0.45（防长刺），其余逐段恰为 2px
  const exact = sw.per.filter((x) => Math.abs(x - M.foamCore) < 0.02).length / sw.per.length;
  assert.ok(exact > 0.9 && sw.per[0] > 1.5, `×${k} 白沫核逐段屏幕宽 2px：${(exact * 100).toFixed(1)}%，最小 ${sw.per[0].toFixed(2)}`);
  assert.ok(Math.abs(sw.mean - M.foamCore) < 0.15, `×${k} 白沫核平均屏幕宽 ${sw.mean.toFixed(3)}px`);
});
assert.ok(wl.world[0] / wl.world[2] > 3, '补前世界宽近似随缩放变化（量测口径有效）：' + wl.world.join('/'));
// 暗缝墙顶边带 upPx、底边 0；屏幕带内外两圈 offPx = foamOffset ∓ foamCore/2
assert.ok(d.screen.seam.every((b) => b.upPx.every((u, i) => (i % 2 ? Math.abs(u - (M.seamWidth[0] + M.seamWidth[1]) / 2) < 1e-9 : u === 0))));
assert.ok(d.screen.foam.every((b) => b.offPx.every((o, i) => o === (i % 2 ? M.foamOffset + M.foamCore / 2 : M.foamOffset - M.foamCore / 2))));

// ⑦ 第 59 批：碎沫 / 岛影屏幕定像素。三档缩放下：碎沫长 = meta.len px、离岸 = meta.distPx、岛影平移恒为 SHADOW_SHIFT_PX；
//   对照：世界单位碎沫（worldFlecks）投屏长度随缩放变化
const fk = { screenLen: [], screenDist: [], worldLen: [], shadow: [] };
cams.forEach((cam) => {
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  let errL = 0, errD = 0, nk = 0, wl2 = 0, nw = 0;
  d.screen.flecks.forEach((F) => F.meta.forEach((mt, k) => {
    const P = F.positions; if (!clipOK(vp, P[k * 12], P[k * 12 + 1], P[k * 12 + 2])) return;
    const q = [0, 1, 2, 3].map((c) => WL.screenPointVertex(F, k * 4 + c, vp, W, H, dpr));
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = Math.hypot(...[0, 1].map((t) => mid(q[1], q[2])[t] - mid(q[0], q[3])[t]));
    const anchor = WL.screenPointVertex({ positions: P.subarray(k * 12, k * 12 + 3) }, 0, vp, W, H, dpr), ctr = mid(q[0], q[2]);
    errL = Math.max(errL, Math.abs(len - mt.len)); errD = Math.max(errD, Math.abs(Math.hypot(ctr[0] - anchor[0], ctr[1] - anchor[1]) - mt.distPx)); nk++;
  }));
  for (const f of d.flecks.slice(0, 200)) {
    const pj = (x, z) => { const c = new THREE.Vector4(x, 0.02, z, 1).applyMatrix4(new THREE.Matrix4().fromArray(vp)); return [c.x / c.w * W / 2, c.y / c.w * H / 2]; };
    const ux = Math.cos(f.ang) * f.len / 2, uz = Math.sin(f.ang) * f.len / 2, a = pj(f.x - ux, f.z - uz), b = pj(f.x + ux, f.z + uz);
    wl2 += Math.hypot(a[0] - b[0], a[1] - b[1]); nw++;
  }
  const R = d.screen.shadow.rings[0], sh = { positions: new Float32Array([R[3][0], 0.012, R[3][1]]) };
  const s0 = WL.screenPointVertex(sh, 0, vp, W, H, dpr), s1 = WL.screenPointVertex(sh, 0, vp, W, H, dpr, d.screen.shadow.shiftPx);
  fk.screenLen.push(+errL.toFixed(4)); fk.screenDist.push(+errD.toFixed(4)); fk.worldLen.push(+(wl2 / nw).toFixed(2)); fk.shadow.push([+(s1[0] - s0[0]).toFixed(3), +(s1[1] - s0[1]).toFixed(3)]);
  assert.ok(nk > 20, '画面内碎沫够多：' + nk);
});
assert.ok(fk.screenLen.every((e) => e < 0.01) && fk.screenDist.every((e) => e < 0.01), '碎沫长 / 离岸距离三档缩放恒等于像素设定：' + JSON.stringify(fk));
assert.ok(fk.worldLen[0] / fk.worldLen[2] > 3, '对照：世界单位碎沫投屏长度随缩放变 ' + fk.worldLen.join('/'));
assert.ok(fk.shadow.every(([x, y]) => Math.abs(x - 9) < 1e-6 && Math.abs(y - 19 * 0.94) < 1e-6), '岛影屏幕平移恒为 (9, 17.86)px（REACode waterlinelab）');
assert.ok(d.screen.flecks.reduce((n, f) => n + f.meta.length, 0) === d.flecks.length, '屏幕碎沫与世界碎沫同数');

const m = checkCapability('water.waterline', 'waterline', '1666429884208381953');
assert.equal(m.count, d.rings.length);
const L1 = checkLayer('waterline');
assert.equal(L1.count, d.rings.length);
checkLayer('waterline', { legacy: true });
const Lw = checkLayer('waterline', { host: { waterlineScreen: false } });
assert.equal(Lw.count, d.rings.length, 'waterlineScreen:false 退回补前世界宽（兼容）');
console.log(JSON.stringify({ ok: true, foamPxMean: wl, flecksPx: fk, rings: d.rings.length, flecks: d.flecks.length, shadow: d.shadow.length, objects: L1.objs }));
