/**
 * p5b-layers.js — 能力线加厚 P5b 显示层工厂（主线程）。都只读世界，只加显示几何。
 *   p5b-contrastfield  core/contrast-field.js worldContrastMesh → initContrastColors(random) → relaxContrastColors 逐轮（岛面三角 + 对比边描线）
 *   p5b-colorvolume    core/color-volume.js classifyWorldFeature + makeColorVolume / sampleColorVolume(steps) 给陆格取色 + 五行色带面板
 *   p5b-patchblend     terrain/patch-blend.js buildPatchField / makePatches / renderPatches 三模式轮换贴在岸带
 *   p5b-uvradial       core/uv-radial-atlas.js topMergeCharts + uv-charts radialChartPack（岛心切片）+ meshContrastGraph / contrastSimulation
 *   p5b-atlastree      core/atlas-c09.js placeBottomLeft / armFromTrace / treeLayers：建筑槽位底-左装箱 + 手臂 + 3D 树层
 *   p5b-rectbin        core/rectbin-c08.js RectBin 增删 + treeNodes 叶子 + churn 离线曲线
 *   p5b-atlasalloc     core/atlas.js Atlas allocate / free / grow 对照 shelfPack
 *   p5b-megagi         light/megatexture-gi.js bakeMegaTextureGI 快照慢放（体素面纹素 + 图集板）
 *   p5b-surfacebounce  light/surface-bounce.js surfaceFieldFromWorld + directLight + bounce(1/2)
 *   p5b-ornament       ui/ornament.js createOrnament / createSquiggleOrnament 屋顶立牌
 */
import * as THREE from 'three';
import { PALETTES } from '../core/palette.js';
import { buildCellIndex, decorateCells } from '../core/spatial.js';
import { oklabToSrgb } from '../core/oklab.js';
import { worldContrastMesh, initContrastColors, relaxContrastColors, measureContrastColors } from '../core/contrast-field.js';
import { makeColorVolume, sampleColorVolume, colorVolumeStrip, classifyWorldFeature } from '../core/color-volume.js';
import { buildPatchField, makePatches, renderPatches, seamStats, edgeJump } from '../terrain/patch-blend.js';
import { MeshWriter } from '../core/meshwriter.js';
import { buildTerrain } from '../terrain/terrainmesh.js';
import { shapeTerrain } from '../terrain/shape.js';
import { weldSoup, radialChartPack } from '../core/uv-charts.js';
import { topMergeCharts, meshContrastGraph, contrastSimulation, radialSpearman } from '../core/uv-radial-atlas.js';
import { Atlas, shelfPack } from '../core/atlas.js';
import { treeLayers, placeBottomLeft, atlasRng } from '../core/atlas-c09.js';
import { RectBin, churn, treeNodes } from '../core/rectbin-c08.js';
import { bakeMegaTextureGI } from '../light/megatexture-gi.js';
import { surfaceFieldFromWorld, directLight, bounce, worldAt, luma } from '../light/surface-bounce.js';
import { createOrnament, createSquiggleOrnament } from '../ui/ornament.js';
import { asWorld } from './p4b.js';
import { buildingGroups, slotRequests, landFrame, contrastRegion, clipWindow } from './p5b.js';

const Lh = (host) => host.levelHeight ?? 0.5;
const hasDoc = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SLOT_COLORS = ['#dd6a5f', '#eec463', '#85b780', '#6f9dc6', '#ac91c9', '#e8a377', '#7fc7c0', '#d98fb0'].map(rgb);
const slotColor = (i) => SLOT_COLORS[i % SLOT_COLORS.length].map((v, k) => v * (.8 + .2 * (((i >> 3) + k) % 2)));

function layerGroup(host, name) { const g = new THREE.Group(); g.name = name; host.scene.add(g); return g; }
function clearGroup(g) {
  for (const o of [...g.children]) {
    g.remove(o);
    o.traverse((x) => { x.geometry?.dispose(); for (const m of [x.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
  }
}
function disposeGroup(g) { clearGroup(g); g.removeFromParent(); }
function colorMesh(P, C, { opacity = 1, depthTest = true, order = 0, offset = false } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: opacity < 1, opacity, depthTest, depthWrite: opacity >= 1,
    polygonOffset: offset, polygonOffsetFactor: offset ? -1 : 0, polygonOffsetUnits: offset ? -4 : 0 }));
  m.renderOrder = order; return m;
}
function segLines(P, color, { opacity = 1, depthTest = true, order = 0 } = {}) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest }));
  l.renderOrder = order; return l;
}
const ring = (c, k) => c.pts.map((p) => [c.cx + (p.x - c.cx) * k, c.cz + (p.z - c.cz) * k]);
function pushTile(P, C, c, y, k, col) {
  const q = ring(c, k);
  for (let i = 1; i < q.length - 1; i++) for (const v of [q[0], q[i], q[i + 1]]) { P.push(v[0], y, v[1]); if (C) C.push(...col); }
}
/** 水平面上一个轴对齐矩形（两三角）。 */
function pushQuadXZ(P, C, x0, z0, x1, z1, y, col) {
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]]) { P.push(x, y, z); C.push(...col); }
}
function pushFrameXZ(P, x0, z0, x1, z1, y) { P.push(x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0); }
function textPlane(lines, { w, h, px = 32, fg = '#2f2d2b', bg = null, font = 'sans-serif', align = 'center' }) {
  if (!hasDoc()) return null;
  const cv = document.createElement('canvas'), ctx = cv?.getContext?.('2d');
  if (!ctx) return null;
  const W = 512, H = Math.max(32, Math.round(512 * h / w)); cv.width = W; cv.height = H;
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
  ctx.fillStyle = fg; ctx.font = `${px}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  const x = align === 'center' ? W / 2 : 8;
  lines.forEach((s, i) => ctx.fillText(s, x, (i + .5) * H / lines.length));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
}
/** 岛上方的水平板：(u,v)∈[0,1]² → 世界 (x, y, z)。 */
function boardOver(frame, L, { side = 4, lift = 1.6, dx = 0, dz = 0 } = {}) {
  const x0 = frame.cx - side / 2 + dx, z0 = frame.cz - side / 2 + dz, y = frame.maxTop * L + lift;
  return { x0, z0, y, side, x: (u) => x0 + u * side, z: (v) => z0 + v * side };
}

const indexCache = new WeakMap();
function cellIndex(host, world) {
  if (host.index && host.world === world) return host.index;
  let idx = indexCache.get(world.grid);
  if (!idx) { if (world.cells.some((c) => !Number.isFinite(c.minX))) decorateCells(world.grid); idx = buildCellIndex(world.grid); indexCache.set(world.grid, idx); }
  return idx;
}
/** 昂贵的烘焙按 (world, version, 层高) 缓存：同一世界再刷新不重算。 */
function cached(map, world, L, make) {
  const hit = map.get(world); if (hit && hit.version === world.version && hit.L === L) return hit.data;
  const data = make(); map.set(world, { version: world.version, L, data }); return data;
}
/** world/view-c11-megagi.js 与 view-shading surfacebounce 同一套反照率：岩顶 = 草，岩壁 = 岩，建筑 = 调色板色（无色 = 灰泥）。 */
function albedoFor(w) {
  const grass = [0.5, 0.6, 0.34], rock = [0.6, 0.58, 0.55], plaster = rgb('#efe6d4'), colors = w.palette?.colors ?? PALETTES.town.colors, memo = new Map();
  return (c, lv) => {
    if (w.isRock(c, lv)) return lv === w.top(c) ? grass : rock;
    const k = w.color[c.id]; if (!(k >= 0) || !colors[k]) return plaster;
    if (!memo.has(k)) memo.set(k, rgb(colors[k])); return memo.get(k);
  };
}
const tone = (v) => Math.pow(clamp01(v / (1 + v) * 1.35), 1 / 2.2);

const CONTRAST_RATE = 60, CONTRAST_ITERS = 220, CONTRAST_HOLD = 3;
// color-volume-lab.html 的 DEFAULTS：五特征 HSL 范围 + 逐轴格数（1710031224838771027 面板实测 H5 / S3 / L3）。
const CV_DEFAULTS = {
  Grass: { h: [.15, .36], s: [.25, .55], l: [.30, .62], n: [5, 3, 3] },
  Roof: { h: [0, .07], s: [.45, .85], l: [.35, .68], n: [5, 3, 3] },
  Cliff: { h: [.55, .66], s: [.05, .20], l: [.32, .55], n: [4, 3, 3] },
  Beach: { h: [.09, .14], s: [.25, .55], l: [.55, .80], n: [5, 3, 3] },
  Flowers: { h: [.80, .95], s: [.40, .85], l: [.40, .65], n: [5, 3, 3] },
};
const CV_ROWS = Object.keys(CV_DEFAULTS), CV_PHASE = 2.5, CV_STRIP = 12;
const PATCH_BAND = .7, PATCH_TEXELS = 60000, PATCH_MODES = ['hard', 'alpha', 'height'], PATCH_PHASE = 2.5;
const UV_RADIUS = 2.6, UV_STEPS = 4, UV_REVEAL = 3, UV_HOLD = 2.5;
const TREE_STEP = .35, TREE_HOLD = 2, TREE_SIZE = 128, TREE_DZ = .07;
const BIN_STEP = .3, BIN_SIZE = 64, BIN_HIST = 40;
const ALLOC_STEP = .3, ALLOC_START = 32, ALLOC_MAX = 256;
const GI_RES = .25, GI_STAGE = 1.2;
const SB_PITCH = .3, SB_STAGE = 1.6;
const ORN_MAX = 6, ORN_LAG = .4, ORN_GROW = 1.2, ORN_HOLD = 3;

export const FACTORIES = {
  // 反差场：陆格 + 贴岸水格的扇形三角，从随机 OKLab 开始逐轮 relax（对比边拉开、同类边抹平）。
  'p5b-contrastfield': (host) => {
    const g = layerGroup(host, 'p5b-contrastfield');
    let st = null;
    const paint = () => {
      const a = st.col.array;
      st.colors.forEach((c, i) => { const s = oklabToSrgb(...c); for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) a[i * 9 + v * 3 + k] = clamp01(s[k]); });
      st.col.needsUpdate = true;
    };
    const restart = () => { st.colors = initContrastColors(st.mesh, { seed: 3, random: true }); st.rnd = mulberry32(3); st.iter = 0; st.t = 0; relaxContrastColors(st.mesh, st.colors, { pull: 0, push: 0, anchor: 0 }); st.before = measureContrastColors(st.mesh, st.colors); paint(); };
    return {
      refresh(world = host.world) {
        clearGroup(g); st = null;
        const w = asWorld(world), region = contrastRegion(w); if (!region) return;
        const L = Lh(host), mesh = worldContrastMesh(region), yOf = (id) => w.top(w.cells[id]) * L + .02, P = [], C = [], E = [];
        for (const t of mesh.tris) { const y = yOf(t.cell); for (const [x, z] of t.pts) { P.push(x, y, z); C.push(0, 0, 0); } }
        for (const e of mesh.edges) {
          if (!e.contrast) continue; const A = mesh.tris[e.i], y = Math.max(yOf(A.cell), yOf(mesh.tris[e.j].cell)) + .006;
          E.push(A.pts[1][0], y, A.pts[1][1], A.pts[2][0], y, A.pts[2][1]);
        }
        const m = colorMesh(P, C, { offset: true }); g.add(m); if (E.length) g.add(segLines(E, 0x2a2622, { opacity: .7 }));
        st = { mesh, col: m.geometry.attributes.color, land: region.cells.filter((c) => region.top(c)).length, contrastEdges: E.length / 6 };
        restart();
      },
      update(dt) {
        if (!st) return; st.t += dt;
        if (st.iter >= CONTRAST_ITERS) { if (st.t > CONTRAST_ITERS / CONTRAST_RATE + CONTRAST_HOLD) restart(); return; }
        const want = Math.min(CONTRAST_ITERS, Math.max(st.iter + 1, Math.floor(st.t * CONTRAST_RATE)));
        for (; st.iter < want; st.iter++) { const t = st.iter / CONTRAST_ITERS; relaxContrastColors(st.mesh, st.colors, { noise: t < .35 ? .012 * (1 - t / .35) : 0, rnd: st.rnd }); }
        paint();
      },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.land : 0; },
      get stats() { return st ? { tris: st.mesh.tris.length, contrastEdges: st.contrastEdges, iter: st.iter, before: st.before, now: measureContrastColors(st.mesh, st.colors) } : null; },
    };
  },

  // 色容体面板：五特征 HSL 体积给陆格取色 + 岛旁五行色带；循环 格数档 → 连续档 → 拖 Grass 色相。
  'p5b-colorvolume': (host) => {
    const g = layerGroup(host, 'p5b-colorvolume');
    let st = null;
    const volsFor = (phase, t) => Object.fromEntries(CV_ROWS.map((k) => {
      const d = CV_DEFAULTS[k]; let h = d.h;
      if (phase === 2 && k === 'Grass') { const s = .12 * Math.sin((t - 2 * CV_PHASE) / CV_PHASE * Math.PI * 2); h = [((d.h[0] + s) % 1 + 1) % 1, ((d.h[1] + s) % 1 + 1) % 1]; }
      return [k, makeColorVolume({ h, s: d.s, l: d.l })];
    }));
    const paint = (phase, t) => {
      const vols = volsFor(phase, t), ta = st.tiles.array, sa = st.swatch.array;
      st.cells.forEach((q, i) => {
        const c = sampleColorVolume(vols[q.feature], q.u, q.v, q.w, { steps: phase === 1 ? 0 : CV_DEFAULTS[q.feature].n });
        for (let v = q.v0; v < q.v1; v++) for (let k = 0; k < 3; k++) ta[v * 3 + k] = c[k];
      });
      CV_ROWS.forEach((k, r) => {
        const strip = phase === 1 ? colorVolumeStrip(vols[k], CV_STRIP) : Array.from({ length: CV_STRIP }, (_, i) => sampleColorVolume(vols[k], i / (CV_STRIP - 1), .5, .5, { steps: CV_DEFAULTS[k].n }));
        strip.forEach((c, i) => { const o = (r * CV_STRIP + i) * 6; for (let v = 0; v < 6; v++) for (let j = 0; j < 3; j++) sa[(o + v) * 3 + j] = c[j]; });
      });
      st.tiles.needsUpdate = st.swatch.needsUpdate = true; st.phase = phase;
    };
    return {
      refresh(world = host.world) {
        clearGroup(g); st = null;
        const w = asWorld(world), fr = landFrame(w); if (!fr) return;
        const L = Lh(host), maxLevel = fr.maxTop, cells = [], P = [], C = [], hist = {};
        for (const c of w.cells) {
          const q = classifyWorldFeature(w, c, { maxLevel }); if (!q) continue;
          const v0 = P.length / 3; pushTile(P, C, c, w.top(c) * L + .02, .94, [0, 0, 0]);
          cells.push({ ...q, v0, v1: P.length / 3 }); hist[q.feature] = (hist[q.feature] ?? 0) + 1;
        }
        const tiles = colorMesh(P, C, { offset: true }); g.add(tiles);
        // 面板：岛东侧竖板（法线 +x），每行一段色带，行名在左。
        const px = fr.maxX + 1.4, sw = .26, rh = .34, y0 = fr.maxTop * L + .3, z0 = fr.cz - sw * CV_STRIP / 2, SP = [], SC = [], BP = [], BC = [];
        CV_ROWS.forEach((k, r) => {
          const y = y0 + (CV_ROWS.length - 1 - r) * rh;
          for (let i = 0; i < CV_STRIP; i++) { const za = z0 + i * sw, zb = za + sw * .92, ya = y, yb = y + rh * .8; for (const [z, yy] of [[za, ya], [zb, ya], [zb, yb], [za, ya], [zb, yb], [za, yb]]) { SP.push(px, yy, z); SC.push(0, 0, 0); } }
          const lab = textPlane([k], { w: .9, h: rh * .8, px: 40, fg: '#f4efe6' });
          if (lab) { lab.rotation.y = Math.PI / 2; lab.position.set(px + .001, y + rh * .4, z0 - .55); g.add(lab); }
        });
        const pz0 = z0 - 1.05, pz1 = z0 + sw * CV_STRIP + .1, py0 = y0 - .1, py1 = y0 + rh * CV_ROWS.length + .05;
        for (const [z, yy] of [[pz0, py0], [pz1, py0], [pz1, py1], [pz0, py0], [pz1, py1], [pz0, py1]]) { BP.push(px - .02, yy, z); BC.push(.16, .15, .17); }
        g.add(colorMesh(BP, BC));
        const sm = colorMesh(SP, SC); g.add(sm);
        g.add(segLines([fr.maxX + .2, fr.maxTop * L, fr.cz, px - .02, y0, fr.cz], 0x2f2d2b, { opacity: .6 }));
        st = { cells, tiles: tiles.geometry.attributes.color, swatch: sm.geometry.attributes.color, t: 0, phase: -1, hist };
        paint(0, 0);
      },
      update(dt) {
        if (!st) return; st.t += dt; const phase = Math.floor(st.t / CV_PHASE) % 3;
        if (phase !== st.phase || phase === 2) paint(phase, st.t % (3 * CV_PHASE));
      },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.cells.length : 0; },
      get stats() { return st ? { features: st.hist, phase: st.phase } : null; },
    };
  },

  // 无缝 patch：岸线带 |SD| ≤ 0.7 的每个纹素一块小片（陆侧贴地面、水侧贴海面），hard / alpha / height 三模式轮换。
  'p5b-patchblend': (() => {
    const fields = new WeakMap();
    return (host) => {
    const g = layerGroup(host, 'p5b-patchblend');
    let st = null;
    const show = (k) => { st.col.array.set(st.modes[k]); st.col.needsUpdate = true; st.mode = k; };
    return {
      refresh(world = host.world) {
        clearGroup(g); st = null;
        const w = asWorld(world); if (!w.cells.some((c) => w.isLand(c))) return;
        const fr = landFrame(w), L = Lh(host); if (!fr) return;
        // 场分辨率随岛面积放粗，单岛场不超过 ~PATCH_TEXELS 像素（河网岛等大岛 refresh 仍在几百毫秒内）。
        const res = Math.max(.1, Math.sqrt((fr.maxX - fr.minX + 2) * (fr.maxZ - fr.minZ + 2) / PATCH_TEXELS));
        const bake = cached(fields, w, L, () => {
          const f = buildPatchField(w, { res, index: cellIndex(host, w) }); if (!f) return null;
          const patches = makePatches(), imgs = PATCH_MODES.map((m) => renderPatches(f, patches, m)), band = [];
          for (let i = 0; i < f.w * f.h; i++) if (Math.abs(f.SD[i]) <= PATCH_BAND) band.push(i);
          return band.length ? { f, imgs, band } : null;
        });
        if (!bake) return;
        const { f, imgs, band } = bake;
        const P = [], C = [], h = f.res * .5;
        for (const i of band) {
          const x = f.minX + (i % f.w + .5) * f.res, z = f.minZ + (Math.floor(i / f.w) + .5) * f.res, y = (f.land[i] ? f.ground[i] * L : 0) + .03;
          pushQuadXZ(P, C, x - h, z - h, x + h, z + h, y, [0, 0, 0]);
        }
        const modes = imgs.map((img) => { const a = new Float32Array(band.length * 18); band.forEach((i, q) => { for (let v = 0; v < 6; v++) for (let k = 0; k < 3; k++) a[q * 18 + v * 3 + k] = img.data[i * 4 + k] / 255; }); return a; });
        const m = colorMesh(P, C, { offset: true }); g.add(m);
        st = { col: m.geometry.attributes.color, modes, band: band.length, t: 0, mode: -1, field: { w: f.w, h: f.h, res: f.res, segs: f.segs.length },
          seams: Object.fromEntries(PATCH_MODES.map((k, j) => [k, { seam: seamStats(imgs[j]), jump: edgeJump(imgs[j]) }])) };
        show(0);
      },
      update(dt) { if (!st) return; st.t += dt; const k = Math.floor(st.t / PATCH_PHASE) % 3; if (k !== st.mode) show(k); },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.band : 0; },
      get stats() { return st ? { mode: PATCH_MODES[st.mode], field: st.field, seams: st.seams } : null; },
    };
    };
  })(),

  // 径向 UV 图集：岛心切片 → 地形网格 → topMergeCharts → radialChartPack；UV 页按名次逐片出现，反差模拟逐轮上色（页与地形同色）。
  'p5b-uvradial': (() => {
    const bakes = new WeakMap();
    return (host) => {
      const g = layerGroup(host, 'p5b-uvradial');
      let st = null;
      const paint = () => {
        const rgbT = st.sim.rgb(), a = st.meshCol.array, b = st.pageCol.array;
        rgbT.forEach((c, i) => { for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) a[i * 9 + v * 3 + k] = c[k]; });
        st.pageOrder.forEach((tri, j) => { const c = rgbT[tri]; for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) b[j * 9 + v * 3 + k] = c[k]; });
        st.meshCol.needsUpdate = st.pageCol.needsUpdate = true;
      };
      const restart = () => { st.sim = contrastSimulation(st.bake.graph, { seed: 3, random: true, centroids: st.bake.graph.centroids }); st.t = 0; st.shown = -1; paint(); };
      const reveal = () => {
        const k = Math.min(st.cum.length - 1, Math.floor(st.t / UV_REVEAL * (st.cum.length - 1)) + 1);
        if (k !== st.shown) { st.page.geometry.setDrawRange(0, st.cum[k] * 3); st.shown = k; }
      };
      return {
        refresh(world = host.world) {
          clearGroup(g); st = null;
          const w = asWorld(world), L = Lh(host);
          const bake = cached(bakes, w, L, () => {
            const clip = clipWindow(w, { radius: UV_RADIUS }); if (!clip) return null;
            const mw = new MeshWriter(); buildTerrain(mw, clip.world, { L, shape: shapeTerrain(clip.world) });
            if (!mw.pos.length) return null;
            const mesh = weldSoup(mw.pos), charts = topMergeCharts(mesh, { maxAngle: 40 });
            if (!charts.charts.length) return null;
            const pack = radialChartPack(charts.charts, { cell: .1, gap: 1, footprint: 'raster' });
            return { clip, mesh, charts, pack, graph: meshContrastGraph(mesh, { levelHeight: L }), spearman: radialSpearman(pack.placements) };
          });
          if (!bake) return;
          const { mesh, charts, pack, clip } = bake, P = [], C = [];
          for (const t of mesh.triangles) for (const v of t) { const p = mesh.positions[v]; P.push(p[0], p[1] + .012, p[2]); C.push(0, 0, 0); }
          const m = colorMesh(P, C, { offset: true }); g.add(m);
          // UV 页：切片上方的水平板，名次 = 放置顺序（离心距离由近到远）。
          let top = 0; for (const id of clip.cells) top = Math.max(top, w.top(w.cells[id]));
          const side = 3.2, bx = clip.centre.cx - side / 2, bz = clip.centre.cz - side / 2, by = top * L + 1.5, PP = [], PC = [], order = [], cum = [0];
          for (const pl of pack.placements) {
            for (const tri of charts.charts[pl.chart].triangles) { const uv = pack.uv(tri); for (const [u, v] of uv) { PP.push(bx + u * side, by, bz + v * side); PC.push(0, 0, 0); } order.push(tri); }
            cum.push(order.length);
          }
          const page = colorMesh(PP, PC); g.add(page);
          const F = []; pushFrameXZ(F, bx - .05, bz - .05, bx + side + .05, bz + side + .05, by);
          F.push(clip.centre.cx, top * L + .05, clip.centre.cz, clip.centre.cx, by, clip.centre.cz);
          g.add(segLines(F, 0x3d3a44, { opacity: .8 }));
          st = { bake, meshCol: m.geometry.attributes.color, page, pageCol: page.geometry.attributes.color, pageOrder: order, cum, t: 0 };
          restart(); reveal();
        },
        update(dt) {
          if (!st) return; st.t += dt; reveal();
          if (st.sim.iter < CONTRAST_ITERS) { st.sim.step(UV_STEPS, CONTRAST_ITERS); paint(); }
          else if (st.t > Math.max(UV_REVEAL, CONTRAST_ITERS / UV_STEPS / 30) + UV_HOLD) { restart(); reveal(); }
        },
        dispose() { disposeGroup(g); st = null; },
        get count() { return st ? st.bake.charts.charts.length : 0; },
        get stats() { return st ? { tris: st.bake.mesh.triangles.length, charts: st.bake.charts.charts.length, topCharts: st.bake.charts.topCharts, fill: st.bake.pack.fill, spearman: st.bake.spearman, iter: st.sim.iter, shown: st.shown } : null; },
      };
    };
  })(),

  // 矩形树手臂：每栋建筑一块立面槽，128² 板逐块底-左放；青色手臂、黄色候选框、树层按深度叠在板上方。
  'p5b-atlastree': (host) => {
    const g = layerGroup(host, 'p5b-atlastree');
    let st = null;
    const draw = () => {
      clearGroup(g);
      const { board: B, atlas, placed, last } = st, s = B.side / TREE_SIZE, X = (x) => B.x0 + x * s, Z = (y) => B.z0 + y * s, P = [], C = [];
      pushQuadXZ(P, C, B.x0, B.z0, B.x0 + B.side, B.z0 + B.side, B.y, [.17, .13, .24]);
      for (const p of placed) pushQuadXZ(P, C, X(p.x) + s * .3, Z(p.y) + s * .3, X(p.x + p.w) - s * .3, Z(p.y + p.h) - s * .3, B.y + .004, slotColor(p.i));
      g.add(colorMesh(P, C));
      const tree = treeLayers(atlas), T = [], W = [], yOf = (d) => B.y + (tree.maxDepth - d + 1) * TREE_DZ;
      for (const n of tree.nodes) pushFrameXZ(T, X(n.x), Z(n.y), X(n.x + n.w), Z(n.y + n.h), yOf(n.depth));
      for (const [a, b] of tree.branches) { const p = tree.nodes[a], q = tree.nodes[b]; W.push(X(p.x + p.w / 2), yOf(p.depth), Z(p.y + p.h / 2), X(q.x + q.w / 2), yOf(q.depth), Z(q.y + q.h / 2)); }
      g.add(segLines(T, 0x8f86b8, { opacity: .35 })); if (W.length) g.add(segLines(W, 0xffffff, { opacity: .85 }));
      if (last) {
        const A = [], Y = [], ya = B.y + .01;
        for (const [x0, y0, x1, y1] of last.arm.segments) A.push(X(x0), ya, Z(y0), X(x1), ya, Z(y1));
        if (A.length) g.add(segLines(A, 0x4fe3f0));
        if (last.box) { pushFrameXZ(Y, X(last.box.x), Z(last.box.y), X(last.box.x + last.box.w), Z(last.box.y + last.box.h), ya + .002); g.add(segLines(Y, last.ok ? 0xffd84a : 0xff5040)); }
        if (last.ok) { const b = last.req.building; g.add(segLines([X(last.box.x + last.box.w / 2), B.y, Z(last.box.y + last.box.h / 2), b.anchor.cx, b.top * Lh(host) + .05, b.anchor.cz], 0xffd84a, { opacity: .8 })); }
      }
    };
    const reset = () => { st.atlas = new Atlas(TREE_SIZE, TREE_SIZE); st.rng = atlasRng(7); st.next = 0; st.placed = []; st.fails = 0; st.last = null; st.t = 0; st.clock = 0; };
    const step = () => {
      const req = st.reqs[st.next++], r = placeBottomLeft(st.atlas, req.w, req.h, { rng: st.rng });
      if (r.slot) st.placed.push({ i: st.next - 1, x: r.slot.x, y: r.slot.y, w: r.slot.w, h: r.slot.h });
      else st.fails++;
      st.last = { req, arm: r.arm, ok: !!r.slot, box: r.slot ? { x: r.x, y: r.y, w: req.w, h: req.h } : null, tried: r.tried };
      draw();
    };
    return {
      refresh(world = host.world) {
        clearGroup(g); st = null;
        const w = asWorld(world), reqs = slotRequests(w); if (!reqs.length) return;
        const fr = landFrame(w), board = boardOver(fr, Lh(host), { side: Math.max(3, Math.min(5, fr.maxX - fr.minX)), lift: 1.4 });
        st = { reqs, board }; reset(); step();
      },
      update(dt) {
        if (!st) return; st.t += dt;
        if (st.next >= st.reqs.length) { if (st.t - st.clock > TREE_HOLD) { reset(); step(); } return; }
        if (st.t - st.clock >= TREE_STEP) { st.clock = st.t; step(); }
      },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.placed.length : 0; },
      get stats() { return st ? { requests: st.reqs.length, placed: st.placed.length, fails: st.fails, report: st.atlas.report(), fingers: st.last?.arm.fingers, tried: st.last?.tried } : null; },
    };
  },

  // RectBin 增删：种子随机地拆一栋的槽或给下一栋放槽；板上画叶子，岛上持槽建筑亮同色，柱条 = 空叶数历史。
  'p5b-rectbin': (host) => {
    const g = layerGroup(host, 'p5b-rectbin');
    let st = null;
    const draw = () => {
      clearGroup(g);
      const { board: B, bin, reqs } = st, s = B.side / BIN_SIZE, X = (x) => B.x0 + x * s, Z = (y) => B.z0 + y * s, P = [], C = [], F = [], L = Lh(host);
      pushQuadXZ(P, C, B.x0, B.z0, B.x0 + B.side, B.z0 + B.side, B.y, [.15, .16, .2]);
      const owner = [...bin.placed.entries()].map(([k, r]) => [Number(k.slice(1)), r]);
      for (const n of treeNodes(bin)) {
        if (!n.leaf) continue;
        if (n.used) { const o = owner.find(([, r]) => n.x >= r.x && n.y >= r.y && n.x + n.w <= r.x + r.w && n.y + n.h <= r.y + r.h); pushQuadXZ(P, C, X(n.x), Z(n.y), X(n.x + n.w), Z(n.y + n.h), B.y + .004, o ? slotColor(o[0]) : [.7, .7, .7]); }
        pushFrameXZ(F, X(n.x), Z(n.y), X(n.x + n.w), Z(n.y + n.h), B.y + .008);
      }
      for (const [k] of owner) for (const c of reqs[k].building.cells) pushTile(P, C, c, st.w.top(c) * L + .02, .9, slotColor(k));
      const hmax = Math.max(1, ...st.hist);
      st.hist.forEach((v, i) => { const x = B.x0 + B.side + .15, z = B.z0 + i * B.side / BIN_HIST, h = v / hmax * 1.2; for (const [zz, y] of [[z, B.y], [z + B.side / BIN_HIST * .8, B.y], [z + B.side / BIN_HIST * .8, B.y + h], [z, B.y], [z + B.side / BIN_HIST * .8, B.y + h], [z, B.y + h]]) { P.push(x, y, zz); C.push(.95, .55, .3); } });
      g.add(colorMesh(P, C)); g.add(segLines(F, 0xd8d4e8, { opacity: .5 }));
    };
    const reset = () => { st.bin = new RectBin(BIN_SIZE, BIN_SIZE); st.rnd = mulberry32(11); st.next = 0; st.hist = []; st.fails = 0; st.steps = 0; st.t = 0; st.clock = 0; };
    const step = () => {
      const { bin, rnd, reqs } = st;
      if (bin.placed.size && (bin.placed.size >= reqs.length || rnd() < .4)) { const keys = [...bin.placed.keys()]; bin.remove(keys[Math.floor(rnd() * keys.length)]); }
      else {
        let k = st.next; for (let n = 0; n < reqs.length && bin.placed.has('b' + k); n++) k = (k + 1) % reqs.length;
        st.next = (k + 1) % reqs.length;
        if (!bin.place('b' + k, reqs[k].w, reqs[k].h, { attempts: 120, rng: rnd })) st.fails++;
      }
      st.steps++; st.hist.push(bin.report().freeLeaves); if (st.hist.length > BIN_HIST) st.hist.shift();
      draw();
    };
    return {
      refresh(world = host.world) {
        clearGroup(g); st = null;
        const w = asWorld(world), reqs = slotRequests(w, { unit: 4 }); if (!reqs.length) return;
        const fr = landFrame(w), board = boardOver(fr, Lh(host), { side: Math.max(3, Math.min(4.5, fr.maxX - fr.minX)), lift: 1.4 });
        const curve = churn(new RectBin(BIN_SIZE, BIN_SIZE), { steps: 600, seed: 3 });
        st = { w, reqs, board, curve }; reset(); step();
      },
      update(dt) { if (!st) return; st.t += dt; if (st.t - st.clock >= BIN_STEP) { st.clock = st.t; step(); } },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.bin.placed.size : 0; },
      get stats() { return st ? { steps: st.steps, fails: st.fails, report: st.bin.report(), churnEnd: st.curve.at(-1) } : null; },
    };
  },

  // Atlas 分配器：首适配 allocate、每 5 步 free 一栋最早的槽（其余不动）、放不下 grow 到 2 倍；右板 shelfPack 同一串尺寸。
  'p5b-atlasalloc': (host) => {
    const g = layerGroup(host, 'p5b-atlasalloc');
    let st = null;
    const draw = () => {
      clearGroup(g);
      const { atlas, live, reqs, boardL: A, boardR: B } = st, Wd = atlas.width, P = [], C = [], F = [];
      for (const [bd, base] of [[A, [.15, .16, .2]], [B, [.2, .17, .15]]]) { pushQuadXZ(P, C, bd.x0, bd.z0, bd.x0 + bd.side, bd.z0 + bd.side, bd.y, base); pushFrameXZ(F, bd.x0, bd.z0, bd.x0 + bd.side, bd.z0 + bd.side, bd.y + .006); }
      const put = (bd, r, col) => { const s = bd.side / Wd; pushQuadXZ(P, C, bd.x0 + (r.x + .3) * s, bd.z0 + (r.y + .3) * s, bd.x0 + (r.x + r.w - .3) * s, bd.z0 + (r.y + r.h - .3) * s, bd.y + .004, col); };
      for (const e of live) put(A, e.slot, slotColor(e.k));
      const sizes = st.order.map((k) => [reqs[k].w, reqs[k].h]), shelf = shelfPack(Wd, Wd, sizes);
      shelf.rects.forEach((r, i) => put(B, r, slotColor(st.order[i])));
      st.shelf = { placed: shelf.placed, of: sizes.length, fill: shelf.fill };
      g.add(colorMesh(P, C)); g.add(segLines(F, 0xd8d4e8, { opacity: .6 }));
      const lab = textPlane([`${Wd}×${Wd}  live ${live.length}`, `shelf ${shelf.placed}/${sizes.length}`], { w: 2.4, h: .5, px: 30, fg: '#f4efe6' });
      if (lab) { lab.rotation.x = -Math.PI / 2; lab.position.set(A.x0 + A.side, A.y + .02, A.z0 - .35); g.add(lab); }
    };
    const reset = () => { st.atlas = new Atlas(ALLOC_START, ALLOC_START); st.live = []; st.order = []; st.next = 0; st.grows = 0; st.fails = 0; st.steps = 0; st.t = 0; st.clock = 0; };
    const step = () => {
      const { reqs } = st; st.steps++;
      if (st.steps % 5 === 0 && st.live.length > 2) { const e = st.live.shift(); st.atlas.free(e.slot); draw(); return; }
      let k = st.next; for (let n = 0; n < reqs.length && st.live.some((e) => e.k === k); n++) k = (k + 1) % reqs.length;
      st.next = (k + 1) % reqs.length;
      if (st.live.some((e) => e.k === k)) { draw(); return; }
      let slot = st.atlas.allocate(reqs[k].w, reqs[k].h);
      while (!slot && st.atlas.width < ALLOC_MAX) {
        const grown = st.atlas.grow(); if (!grown) break;
        for (const e of st.live) e.slot = grown.moved.get(e.slot);
        st.atlas = grown.atlas; st.grows++; slot = st.atlas.allocate(reqs[k].w, reqs[k].h);
      }
      if (slot) { st.live.push({ k, slot }); st.order.push(k); } else st.fails++;
      draw();
    };
    return {
      refresh(world = host.world) {
        clearGroup(g); st = null;
        const w = asWorld(world), reqs = slotRequests(w, { unit: 4 }); if (!reqs.length) return;
        const fr = landFrame(w), side = Math.max(2.5, Math.min(3.5, (fr.maxX - fr.minX) / 2));
        st = { reqs, boardL: boardOver(fr, Lh(host), { side, lift: 1.4, dx: -side / 2 - .2 }), boardR: boardOver(fr, Lh(host), { side, lift: 1.4, dx: side / 2 + .2 }) };
        reset(); step();
      },
      update(dt) { if (!st) return; st.t += dt; if (st.t - st.clock >= ALLOC_STEP) { st.clock = st.t; step(); } if (st.steps > 4 * st.reqs.length + 20) reset(); },
      dispose() { disposeGroup(g); st = null; },
      get count() { return st ? st.live.length : 0; },
      get stats() { return st ? { size: st.atlas.width, live: st.live.length, grows: st.grows, fails: st.fails, report: st.atlas.report(), shelf: st.shelf } : null; },
    };
  },

  // Mega texture GI：每个暴露体素面 = 1 纹素小片，按 reset → 直射 → 第 1/2/3 跳 快照慢放；岛上方挂同一组纹素的图集板。
  'p5b-megagi': (() => {
    const bakes = new WeakMap();
    return (host) => {
      const g = layerGroup(host, 'p5b-megagi');
      let st = null;
      const show = (k) => {
        const ex = st.bake.snapshots[k].exitance, a = st.col.array, tex = st.tex.image.data, T = st.bake.mega.count;
        for (let t = 0; t < T; t++) {
          const c = [tone(ex[t * 3]), tone(ex[t * 3 + 1]), tone(ex[t * 3 + 2])];
          for (let v = 0; v < 6; v++) for (let j = 0; j < 3; j++) a[t * 18 + v * 3 + j] = c[j];
          const o = st.texAt[t] * 4; tex[o] = c[0] * 255; tex[o + 1] = c[1] * 255; tex[o + 2] = c[2] * 255; tex[o + 3] = 255;
        }
        st.col.needsUpdate = true; st.tex.needsUpdate = true; st.stage = k;
      };
      return {
        refresh(world = host.world) {
          clearGroup(g); st = null;
          const w = asWorld(world), L = Lh(host), fr = landFrame(w); if (!fr) return;
          const bake = cached(bakes, w, L, () => bakeMegaTextureGI(w, cellIndex(host, w), { L, res: GI_RES, bounces: 3, keepSnapshots: true, albedoOf: albedoFor(w) }));
          if (!bake || !bake.mega.count || !bake.snapshots.length) return;
          const { mega, vox } = bake, T = mega.count, P = new Float32Array(T * 18), hr = vox.res * .46, hy = vox.dy * .46;
          for (let t = 0; t < T; t++) {
            const p = [mega.pos[t * 3], mega.pos[t * 3 + 1], mega.pos[t * 3 + 2]], n = [mega.nrm[t * 3], mega.nrm[t * 3 + 1], mega.nrm[t * 3 + 2]];
            const ax = n[0] ? 0 : n[1] ? 1 : 2, [ua, va] = ax === 0 ? [2, 1] : ax === 1 ? [0, 2] : [0, 1], hu = ua === 1 ? hy : hr, hv = va === 1 ? hy : hr;
            const at = (su, sv) => { const q = [...p]; q[ax] += n[ax] * .008; q[ua] += su * hu; q[va] += sv * hv; return q; };
            [at(-1, -1), at(1, -1), at(1, 1), at(-1, -1), at(1, 1), at(-1, 1)].forEach((q, v) => P.set(q, t * 18 + v * 3));
          }
          const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(T * 18), 3));
          g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })));
          const data = new Uint8Array(mega.W * mega.H * 4).fill(0), tex = new THREE.DataTexture(data, mega.W, mega.H, THREE.RGBAFormat), texAt = new Int32Array(T);
          tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
          for (let t = 0; t < T; t++) texAt[t] = mega.px[t * 2 + 1] * mega.W + mega.px[t * 2];
          const bw = Math.min(5, Math.max(3, fr.maxX - fr.minX)), bh = bw * mega.H / mega.W;
          const board = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
          board.rotation.x = -Math.PI / 2; board.position.set(fr.cx, fr.maxTop * L + 1.6, fr.cz); g.add(board);
          st = { bake, col: geo.attributes.color, tex, texAt, t: 0, stage: -1 };
          show(0);
        },
        update(dt) { if (!st) return; st.t += dt; const k = Math.floor(st.t / GI_STAGE) % st.bake.snapshots.length; if (k !== st.stage) show(k); },
        dispose() { disposeGroup(g); st = null; },
        get count() { return st ? st.bake.mega.count : 0; },
        get stats() { return st ? { stage: st.bake.snapshots[st.stage].stage, bounce: st.bake.snapshots[st.stage].bounce, texels: st.bake.mega.count, atlas: [st.bake.mega.W, st.bake.mega.H], bounceStats: st.bake.bounceStats } : null; },
      };
    };
  })(),

  // 表面反弹：0.3 间距高度场的陆地采样片，直射 → +1 跳 → +2 跳 循环；反弹进来的量按暖色热度叠上。
  'p5b-surfacebounce': (() => {
    const bakes = new WeakMap();
    return (host) => {
      const g = layerGroup(host, 'p5b-surfacebounce');
      let st = null;
      const show = (k) => {
        const { f, E0, b1, b2, tiles } = st.bake, E = [E0, b1.E, b2.E][k], add = k ? [b1, b2][k - 1].added : null, a = st.col.array;
        let mx = 1e-6; if (add) for (const i of tiles) mx = Math.max(mx, luma(add[i * 3], add[i * 3 + 1], add[i * 3 + 2]));
        tiles.forEach((i, q) => {
          const heat = add ? clamp01(luma(add[i * 3], add[i * 3 + 1], add[i * 3 + 2]) / mx) : 0;
          for (let j = 0; j < 3; j++) { const c = tone(E[i * 3 + j]) * (1 - heat * .55) + [1, .58, .22][j] * heat * .55; for (let v = 0; v < 6; v++) a[q * 18 + v * 3 + j] = c; }
        });
        st.col.needsUpdate = true; st.stage = k;
      };
      return {
        refresh(world = host.world) {
          clearGroup(g); st = null;
          const w = asWorld(world), L = Lh(host); if (!landFrame(w)) return;
          const bake = cached(bakes, w, L, () => {
            const f = surfaceFieldFromWorld(w, cellIndex(host, w), { L, pitch: SB_PITCH, albedoOf: albedoFor(w), maxCells: 160000 }); if (!f) return null;
            const E0 = directLight(f), b1 = bounce(f, E0, { bounces: 1, maxDist: 3 }), b2 = bounce(f, E0, { bounces: 2, maxDist: 3 }), tiles = [];
            for (let i = 0; i < f.nx * f.nz; i++) if (f.cellOf[i] >= 0 && f.h[i] > 0) tiles.push(i);
            return { f, E0, b1, b2, tiles };
          });
          if (!bake || !bake.tiles.length) return;
          const { f, tiles } = bake, P = [], C = [], h = f.pitch * .46;
          for (const i of tiles) { const p = worldAt(f, i % f.nx, Math.floor(i / f.nx)); pushQuadXZ(P, C, p.x - h, p.z - h, p.x + h, p.z + h, p.y + .03, [0, 0, 0]); }
          const m = colorMesh(P, C, { offset: true }); g.add(m);
          st = { bake, col: m.geometry.attributes.color, t: 0, stage: -1 }; show(0);
        },
        update(dt) { if (!st) return; st.t += dt; const k = Math.floor(st.t / SB_STAGE) % 3; if (k !== st.stage) show(k); },
        dispose() { disposeGroup(g); st = null; },
        get count() { return st ? st.bake.tiles.length : 0; },
        get stats() { return st ? { stage: ['direct', 'bounce1', 'bounce2'][st.stage], grid: [st.bake.f.nx, st.bake.f.nz], history: st.bake.b2.history } : null; },
      };
    };
  })(),

  // 纹饰立牌：最高几栋建筑屋顶上方，镜像 UV 纹饰 / 波动距离场纹饰交替，reveal 依次长出，波动纹饰 phase / sweep 持续推进。
  'p5b-ornament': (host) => {
    const g = layerGroup(host, 'p5b-ornament');
    let st = null;
    const drop = () => { if (!st) return; for (const p of st.panels) { g.remove(p.mesh); p.mesh.geometry.dispose(); p.orn.dispose(); } st = null; clearGroup(g); };
    const apply = () => {
      const cycle = (st.panels.length - 1) * ORN_LAG + ORN_GROW + ORN_HOLD, t = st.t % cycle;
      st.panels.forEach((p, i) => {
        const reveal = clamp01((t - i * ORN_LAG) / ORN_GROW);
        if (p.squiggle) p.orn.set({ reveal, phase: st.t * 2, sweep: ((st.t * .45 + i * .3) % 1.3) - .35 }); else p.orn.set({ reveal });
      });
    };
    return {
      refresh(world = host.world) {
        drop(); clearGroup(g);
        const w = asWorld(world), sites = buildingGroups(w).sort((a, b) => b.top - a.top || a.anchor.id - b.anchor.id).slice(0, ORN_MAX); if (!sites.length) return;
        const L = Lh(host), fr = landFrame(w), panels = [], S = [];
        sites.forEach((b, i) => {
          const squiggle = i % 2 === 1, orn = squiggle ? createSquiggleOrnament({ w: 256, h: 128 }) : createOrnament({ size: 128 });
          orn.material.depthTest = true; orn.set({ width: 640, height: 320, reveal: 0 });
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .65), orn.material), y = b.top * L + .75;
          mesh.position.set(b.anchor.cx, y, b.anchor.cz); mesh.rotation.y = Math.atan2(b.anchor.cx - fr.cx, b.anchor.cz - fr.cz); mesh.renderOrder = 3;
          g.add(mesh); panels.push({ mesh, orn, squiggle, building: b.id });
          S.push(b.anchor.cx, b.top * L, b.anchor.cz, b.anchor.cx, y - .33, b.anchor.cz);
        });
        g.add(segLines(S, 0x3a3631, { opacity: .8 }));
        st = { panels, t: 0 }; apply();
      },
      update(dt) { if (!st) return; st.t += dt; apply(); },
      dispose() { drop(); g.removeFromParent(); },
      get count() { return st ? st.panels.length : 0; },
      get stats() { return st ? { panels: st.panels.map((p) => ({ kind: p.squiggle ? 'squiggle' : 'mirror', building: p.building, reveal: +p.orn.uniforms.reveal.value.toFixed(2) })) } : null; },
    };
  },
};
