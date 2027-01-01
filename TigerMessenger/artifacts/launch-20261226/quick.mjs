// 信使穿模审计（全区域）：真实玩家物理链（__tm.stepPlayerPhysics）脚本化行走，
// 每隔几个子步用 courierMeshCollision.measure 量胶囊体与可见实体网格的穿插深度，
// groundProbe 量脚底悬空 / 埋地；按网格聚类、输出 JSON 与最严重点位截图。
//   before：?courierMeshCollide=0（只测量不推）   after：默认开启
// 运行：cd TigerMessenger && $NODE tests/courier-clipping-audit-browser.mjs [before|after|both]
//   环境变量：TM_TEST_URL（默认 http://127.0.0.1:8977/TigerMessenger/）、CLIP_REGIONS=bookshop,citadel
//            CLIP_OUT（输出目录）、CLIP_STARTS（每区起点数，默认 24）、CLIP_SECONDS（每条行走秒数，默认 4）、CLIP_QUERY（追加 URL 参数，如 &citadelVoxelFollow=0）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const PLAYWRIGHT = [
  process.env.PLAYWRIGHT_PATH,
  path.resolve(here, '../../tools/shot/node_modules/playwright'),
  '/Users/panglaohu/Downloads/TigerInBamboo/tools/shot/node_modules/playwright',
  '/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright',
].find((p) => p && fs.existsSync(path.join(p, 'package.json')));
const { chromium } = require(PLAYWRIGHT);

const mode = process.argv[2] || 'both';
const base = process.env.TM_TEST_URL || 'http://127.0.0.1:8977/TigerMessenger/';
const out = process.env.CLIP_OUT || path.resolve(here, '../artifacts/pipeline/courier-clipping-20261130');
const regions = (process.env.CLIP_REGIONS || 'bookshop,citadel,apostles,moss,old-port,swamp,moon-lake,gate,crystal').split(',');
const STARTS = +(process.env.CLIP_STARTS || 24);
const SECONDS = +(process.env.CLIP_SECONDS || 4);
// Walk-network reach from each region anchor (citadel city sits 35–80 m up the mountain from its anchor).
const MAXDIST = { bookshop: 70, citadel: 95, apostles: 60, moss: 60, 'old-port': 60, swamp: 60, 'moon-lake': 50, gate: 50, crystal: 70 };
fs.mkdirSync(out, { recursive: true });

async function frames(page, n) {
  await page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
}

async function openGame(browser, label, errors = []) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => errors.push(e.message));
  const q = (label === 'before' ? '&courierMeshCollide=0&mossyCourierGround=0' : '') + (process.env.CLIP_QUERY || '');
  await page.goto(`${base}?autostart=1&timeOfDay=0.4${q}`, { timeout: 300000 });
  await page.waitForFunction(() => window.__tm?.stepPlayerPhysics && document.getElementById('intro')?.classList.contains('hidden'), null, { timeout: 300000 });
  console.log('targets',await page.evaluate(()=>__tmSceneTargets().map(t=>t.id)));
  return { page, errors };
}

// Move the courier above a region centre, let streaming / city install / camera follow settle.
async function visit(page, id) {
  const ok = await page.evaluate((id) => {
    const t = __tmSceneTargets().find((x) => x.id === id);
    if (!t) return null;
    const T = __tm, p = T.player;
    const g = T.playerSupportRadius(t.dir.clone().multiplyScalar(T.PLANET_RADIUS ?? 160));
    p.position.copy(t.dir).multiplyScalar(Number.isFinite(g) ? g + 0.05 : 175);
    p.velocity.set(0, 0, 0);
    return { id, label: t.label };
  }, id);
  if (!ok) return null;
  await frames(page, 3);
  await page.waitForTimeout(1500);
  await frames(page, 3);
  return ok;
}

// Start points = where the courier actually walks: area-weighted points on up-facing faces of visible
// solid structures (decks, stairs, plazas, bridges, streets) plus a terrain grid, within maxDist of the
// region anchor. Each visible floor is checked against the physics support chain ("floor-mismatch").
function planStarts(page, id, opts) {
  return page.evaluate(({ id, N, GRID, maxDist }) => {
    const T = __tm, THREE = T.THREE, cm = T.courierMeshCollision, R0 = 160;
    const tgt = __tmSceneTargets().find((x) => x.id === id);
    const up0 = tgt.dir.clone().normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(up0); if (east.lengthSq() < 1e-6) east.set(1, 0, 0); east.normalize();
    const north = up0.clone().cross(east).normalize();
    let seed = 1234567 + id.length * 7919;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const arc = (p) => p.clone().normalize().angleTo(up0) * R0;
    T.scene.updateMatrixWorld();
    const WALK_TOKENS = new Set('deck floor tread treads stair stairs step steps bridge slab plaza path walk walkway road street pavement paving pier dock terrace platform landing cobble cobbles quay boardwalk ramp promenade square lane stage jetty wharf gallery'.split(' '));
    const NOT_WALK = new Set('roof eave eaves wall walls rail rails handrail handrails parapet trim cornice canopy awning'.split(' '));
    const isWalk = (name) => { const t = String(name || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/); return t.some((x) => WALK_TOKENS.has(x)) && !t.some((x) => NOT_WALK.has(x)); };
    const meshes = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), ctr = new THREE.Vector3();
    T.scene.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || cm.isExcluded(o)) return;
      const cls = cm.classify(o);
      if (!cls.push) return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const bc = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), br = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis();
      if (arc(bc) - br > maxDist) return;
      const pos = g.attributes.position, idx = g.index, count = idx ? idx.count : pos.count;
      if (count > 600000) return;
      const tris = []; let area = 0;
      for (let i = 0; i < count; i += 3) {
        const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(pos, ia).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(pos, ib).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(pos, ic).applyMatrix4(o.matrixWorld);
        ctr.copy(a).add(b).add(c).multiplyScalar(1 / 3);
        if (arc(ctr) > maxDist) continue;
        n.subVectors(c, b).cross(a.clone().sub(b));
        const ar = n.length() / 2; if (ar < 0.04) continue;
        n.normalize(); const u = ctr.clone().normalize();
        if (Math.abs(n.dot(u)) < 0.85) continue; // DoubleSide decks may be wound either way
        tris.push([a.clone(), b.clone(), c.clone(), ar]); area += ar;
      }
      if (area < 0.5) return;
      meshes.push({ o, tris, area, walk: isWalk(o.name) });
    });
    // Mesh weight: walk-named surfaces first, every mesh capped so one plaza can't take all samples.
    const weight = (m) => Math.min(m.area, 120) * (m.walk ? 3 : 1);
    const totalW = meshes.reduce((s, m) => s + weight(m), 0);
    const starts = [], mismatches = [];
    const pick = () => {
      let r = rnd() * totalW; let m = meshes[0];
      for (const x of meshes) { r -= weight(x); if (r <= 0) { m = x; break; } }
      let q = rnd() * m.area; let t = m.tris[0];
      for (const x of m.tris) { q -= x[3]; if (q <= 0) { t = x; break; } }
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      return { m, p: t[0].clone().multiplyScalar(1 - u - v).addScaledVector(t[1], u).addScaledVector(t[2], v) };
    };
    for (let k = 0; meshes.length && k < N * 3 && starts.length < N; k++) {
      const { m, p } = pick();
      const u = p.clone().normalize();
      const support = T.playerSupportRadius(p.clone().addScaledVector(u, 0.4));
      const surfR = p.length();
      // Is a body-height column free above this face (excludes roofs under eaves / table tops)?
      const top = cm.measure(p.clone().addScaledVector(u, 0.03));
      if (top) continue;
      const delta = Number.isFinite(support) ? support - surfR : null;
      if (m.walk && (delta == null || Math.abs(delta) > 0.3)) mismatches.push({ mesh: m.o.name || m.o.type, path: [m.o.name, m.o.parent?.name, m.o.parent?.parent?.name].filter(Boolean).join(' < '), delta: delta == null ? null : +delta.toFixed(2), at: p.toArray().map((v) => +v.toFixed(3)) });
      if (delta == null || Math.abs(delta) > 0.3) continue; // courier can't stand here; walk from physics ground only
      starts.push({ at: u.clone().multiplyScalar(support + 0.02).toArray(), surface: m.o.name || m.o.parent?.name || 'mesh' });
    }
    // Terrain grid (streets on open ground, slopes).
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < GRID; i++) {
      const rr = maxDist * Math.sqrt((i + 0.5) / GRID), ang = i * golden;
      const dir = up0.clone().addScaledVector(east, (rr * Math.cos(ang)) / R0).addScaledVector(north, (rr * Math.sin(ang)) / R0).normalize();
      const g = T.playerSupportRadius(dir.clone().multiplyScalar(R0 + 120));
      if (!Number.isFinite(g)) continue;
      const at = dir.clone().multiplyScalar(g + 0.02);
      const water = cm.groundProbe(at, 6, 0.5)?.water;
      if (water != null && water > g - 0.3) continue; // sea / lake floor
      if (cm.measure(at)) continue;
      starts.push({ at: at.toArray(), surface: 'ground-grid' });
    }
    return { starts, mismatches, meshes: meshes.length, walkMeshes: meshes.filter((m) => m.walk).length };
  }, { id, ...opts });
}

function walkFrom(page, start, k0, opts) {
  return page.evaluate(({ start, k0, SECONDS }) => {
    const T = __tm, THREE = T.THREE, P = T.P, p = T.player, cm = T.courierMeshCollision;
    const save = { pos: p.position.clone(), vel: p.velocity.clone(), onGround: p.onGround };
    const physicsDt = 1 / 120, steps = Math.round(SECONDS / physicsDt);
    const s0 = new THREE.Vector3().fromArray(start.at), up0 = s0.clone().normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(up0); if (east.lengthSq() < 1e-6) east.set(1, 0, 0); east.normalize();
    const north = up0.clone().cross(east).normalize();
    const res = { walks: 0, samples: 0, clip: [], sink: [], float: [], resets: 0, progress: 0, clipWalks: 0 };
    for (let k = 0; k < 4; k++) {
      const ang = k0 + (k * Math.PI) / 2;
      p.position.copy(s0); p.velocity.set(0, 0, 0); p.onGround = true;
      const wishT = east.clone().multiplyScalar(Math.cos(ang)).addScaledVector(north, Math.sin(ang));
      const control = (pl, dt) => {
        const up = pl.position.clone().normalize();
        const w = wishT.clone().addScaledVector(up, -wishT.dot(up)).normalize();
        (pl.facing ??= new THREE.Vector3()).copy(w); (pl.forward ??= new THREE.Vector3()).copy(w);
        const radial = up.dot(pl.velocity);
        const tang = pl.velocity.clone().addScaledVector(up, -radial);
        tang.lerp(w.multiplyScalar(P.moveSpeed * (pl.wadeFactor || 1)), pl.onGround ? 1 - Math.exp(-12 * dt) : 1 - Math.exp(-0.35 * 8 * dt));
        pl.velocity.copy(tang).addScaledVector(up, radial - P.gravity * dt);
      };
      const prev = p.position.clone(); let clipped = false, reset = false;
      for (let s = 0; s < steps; s++) {
        T.stepPlayerPhysics(physicsDt, control);
        if (p.position.distanceTo(prev) > 3) { reset = true; break; }
        prev.copy(p.position);
        if (s % 6 !== 5) continue;
        res.samples++;
        const at = p.position.toArray().map((v) => +v.toFixed(3));
        const m = cm.measure(p.position);
        if (m) { clipped = true; res.clip.push({ key: m.path || m.mesh, depth: +m.depth.toFixed(3), at, mesh: m.mesh }); }
        if (p.onGround) {
          const gp = cm.groundProbe(p.position), foot = p.position.length();
          const sea = cm.groundProbe(p.position, 6, 0.5)?.water; // wading / sea floor: water above the feet
          if (gp && !(gp.water != null && gp.water > foot - 0.3) && !(sea != null && sea > foot - 0.3) && gp.radius != null) {
            if (gp.radius - foot > 0.12) res.sink.push({ key: gp.path || gp.mesh, depth: +(gp.radius - foot).toFixed(3), at, mesh: gp.mesh });
            else if (foot - gp.radius > 0.25) {
              // Feet may overhang an edge by a fraction of the body radius; take the highest floor under the foot disc.
              const up = p.position.clone().normalize(), t1 = new THREE.Vector3(0, 1, 0).cross(up).normalize(), t2 = up.clone().cross(t1);
              let top = gp.radius;
              for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const q = cm.groundProbe(p.position.clone().addScaledVector(t1, x * 0.3).addScaledVector(t2, y * 0.3));
                if (q?.radius != null && q.radius > top) top = q.radius;
              }
              if (foot - top > 0.25) res.float.push({ key: gp.path || gp.mesh, depth: +(foot - top).toFixed(3), at, mesh: gp.mesh });
            }
          }
        }
      }
      if (reset) res.resets++;
      if (clipped) res.clipWalks++;
      res.walks++;
      res.progress += Math.min(1, p.position.distanceTo(s0) / (P.moveSpeed * SECONDS));
    }
    p.position.copy(save.pos); p.velocity.copy(save.vel); p.onGround = save.onGround;
    return res;
  }, { start, k0, ...opts });
}

async function walkRegion(page, id) {
  const plan = await planStarts(page, id, { N: STARTS, GRID: Math.round(STARTS / 2), maxDist: MAXDIST[id] ?? 60 });
  const r = { id, starts: plan.starts.length, surfaceMeshes: plan.meshes, walkMeshes: plan.walkMeshes, floorMismatch: plan.mismatches.length, mismatches: plan.mismatches.slice(0, 40), walks: 0, samples: 0, clipSamples: 0, clipWalks: 0, sinkSamples: 0, floatSamples: 0, resets: 0, progress: 0, maxDepth: 0, clusters: [] };
  const clusters = {};
  const add = (kind, list) => {
    for (const x of list) {
      const c = (clusters[kind + '|' + x.key] ??= { kind, key: x.key, mesh: x.mesh, count: 0, max: 0, at: null });
      c.count++; if (x.depth > c.max) { c.max = x.depth; c.at = x.at; }
    }
  };
  let settled = null;
  for (let i = 0; i < plan.starts.length; i++) {
    const st = plan.starts[i];
    const d = settled ? Math.hypot(st.at[0] - settled[0], st.at[1] - settled[1], st.at[2] - settled[2]) : Infinity;
    if (d > 45) { // let distance culling / streaming follow the courier
      await page.evaluate((at) => { const p = __tm.player; p.position.fromArray(at); p.velocity.set(0, 0, 0); }, st.at);
      await frames(page, 4); settled = st.at;
    }
    const w = await walkFrom(page, st, 0.4 + i * 2.39996, { SECONDS });
    r.walks += w.walks; r.samples += w.samples; r.resets += w.resets; r.progress += w.progress; r.clipWalks += w.clipWalks;
    r.clipSamples += w.clip.length; r.sinkSamples += w.sink.length; r.floatSamples += w.float.length;
    for (const x of w.clip) r.maxDepth = Math.max(r.maxDepth, x.depth);
    add('clip', w.clip); add('sink', w.sink); add('float', w.float);
  }
  r.progress = +(r.progress / Math.max(1, r.walks)).toFixed(3);
  r.clusters = Object.values(clusters).sort((x, y) => y.count * y.max - x.count * x.max);
  r.worst = r.clusters.filter((c) => c.kind === 'clip').slice(0, 3).map((c) => c.at);
  r.report = await page.evaluate(() => ({ ...__tm.courierMeshCollision.report }));
  return r;
}

// Courier at a position, camera follows for a few frames, screenshot.
async function shoot(page, at, file) {
  await page.evaluate((at) => { const p = __tm.player; p.position.fromArray(at); p.velocity.set(0, 0, 0); }, at);
  await frames(page, 2);
  const state = await page.evaluate(() => ({ pos: __tm.player.position.toArray(), m: __tm.courierMeshCollision.measure(__tm.player.position) }));
  await page.screenshot({ path: file });
  return state;
}

// A long session (9 regions of streaming + walking) can exhaust the headless GPU process, so the
// page is reopened every PER_PAGE regions and a crashed region is retried once on a fresh page.
const PER_PAGE = Number(process.env.CLIP_PER_PAGE || 3);
async function run(label, shotsFrom) {
  const t0 = Date.now();
  const errors = [];
  const report = { label, url: base, regions: {}, errors, startedAt: new Date().toISOString() };
  let page = null, used = 0;
  for (const id of regions) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (!browser.isConnected()) { browser = await launch(); page = null; }
        if (!page || used >= PER_PAGE) { await page?.close().catch(() => {}); page = (await openGame(browser, label, errors)).page; used = 0; }
        used++;
        const v = await visit(page, id);
        if (!v) { report.regions[id] = { missing: true }; break; }
        await page.screenshot({path:path.join(out,id+'.png')});
        const r = await walkRegion(page, id);
        r.label = v.label;
        const at = shotsFrom?.regions?.[id]?.worst ?? r.worst;
        r.shots = [];
        for (let i = 0; i < Math.min(2, at.length); i++) {
          const file = path.join(out, `${id}-${i + 1}-${label}.png`);
          r.shots.push({ file: path.basename(file), ...(await shoot(page, at[i], file)) });
        }
        report.regions[id] = r;
        console.log(label, id, JSON.stringify({ starts: r.starts, mismatch: r.floorMismatch, walks: r.walks, clip: r.clipSamples, clipWalks: r.clipWalks || 0, sink: r.sinkSamples, float: r.floatSamples, resets: r.resets, progress: r.progress, maxDepth: +r.maxDepth.toFixed(3) }));
        break;
      } catch (e) {
        console.log(label, id, attempt ? 'failed' : 'page lost, retrying', String(e.message).split('\n')[0]);
        await page?.close().catch(() => {});
        page = null;
        if (attempt) report.regions[id] = { failed: String(e.message).split('\n')[0] };
      }
    }
    fs.writeFileSync(path.join(out, `audit-${label}.json`), JSON.stringify(report, null, 1));
  }
  report.seconds = Math.round((Date.now() - t0) / 1000);
  fs.writeFileSync(path.join(out, `audit-${label}.json`), JSON.stringify(report, null, 1));
  await page?.close().catch(() => {});
  return report;
}

const launch = () => chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=metal', '--disable-gpu-sandbox', '--ignore-gpu-blocklist', '--mute-audio'] });
let browser = await launch();
try {
  let before = null;
  if (mode === 'before' || mode === 'both') before = await run('before');
  else if (fs.existsSync(path.join(out, 'audit-before.json'))) before = JSON.parse(fs.readFileSync(path.join(out, 'audit-before.json'), 'utf8'));
  let after = null;
  if (mode === 'after' || mode === 'both') after = await run('after', before);
  if (before && after) {
    const sum = (r, k) => Object.values(r.regions).reduce((s, x) => s + (x[k] || 0), 0);
    const summary = {};
    for (const k of ['samples', 'clipSamples', 'clipWalks', 'sinkSamples', 'floatSamples', 'resets', 'walks']) summary[k] = { before: sum(before, k), after: sum(after, k) };
    summary.regions = Object.fromEntries(regions.map((id) => [id, { clip: [before.regions[id]?.clipSamples, after.regions[id]?.clipSamples], sink: [before.regions[id]?.sinkSamples, after.regions[id]?.sinkSamples], float: [before.regions[id]?.floatSamples, after.regions[id]?.floatSamples], progress: [before.regions[id]?.progress, after.regions[id]?.progress] }]));
    summary.errors = { before: before.errors?.length ?? 0, after: after.errors.length };
    fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 1));
    console.log('COURIER_CLIPPING_SUMMARY', JSON.stringify(summary));
  }
} finally {
  await browser.close();
}
