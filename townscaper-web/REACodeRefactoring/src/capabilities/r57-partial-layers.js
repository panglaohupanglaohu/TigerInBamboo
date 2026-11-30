/**
 * r57-partial-layers.js — 第 57 批 partial 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 *
 *   strokelines    笔触法线图描线（worldStrokeLines）+ 台阶外沿，#193a4a 细线贴顶面
 *   uvtightbake    地形网格 → 法线分片 → tightChartPack 紧排 → bakeChartPage 烘焙 → 贴回地形（略抬高覆盖）+ 岛上方悬一张 UV 页
 *   terracepasses  finalRings 每层闭合环（contour）/ 顶面线框（wire）/ 格边岸界（shore）三个 LineSegments pass
 *   ladderclimb    导航图可用跨层梯（climbChannels）画双梁 + 横档，每把梯上一个火柴人按 climbPose 四拍爬上去
 * 不依赖 DOM，Node 里可直接测。宿主 World 不是库里的 World（缺 top/ground 方法）时，需要 World 方法的层画 0 个。
 */
import * as THREE from 'three';
import { top as topOfOps } from './ops.js';
import { climbChannels } from './r57-partial.js';
import { worldStrokeLines, STROKE_LINE_CFG } from '../render/stroke-line-source.js';
import { terraceEdges } from '../core/terrace-edges.js';
import { finalRings } from '../core/terrace-final-rings.js';
import { shapeTerrain } from '../terrain/shape.js';
import { buildTerrain } from '../terrain/terrainmesh.js';
import { MeshWriter } from '../core/meshwriter.js';
import { weldSoup, buildCharts } from '../core/uv-charts.js';
import { tightChartPack } from '../core/chart-tight-pack.js';
import { bakeChartPage } from '../core/uv-bake.js';
import { climbPose, poseSegments } from '../core/ladder-climb-pose.js';

const lhOf = (host) => host.levelHeight ?? 0.5;
const isLibWorld = (w) => !!w && typeof w.top === 'function' && typeof w.ground === 'function' && Array.isArray(w.cells);
const shapeAt = (w) => { try { const s = shapeTerrain(w); return (p, k) => s.at(p, k); } catch { return (p) => [p.x, p.z]; } };
const lineMat = (color, opacity = 1) => new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false, toneMapped: false });
const segGeom = (flat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); return g; };
function clearGroup(group) {
  for (const o of [...group.children]) { group.remove(o); o.traverse?.((x) => { x.geometry?.dispose?.(); const m = x.material; if (m) { m.map?.dispose?.(); m.dispose?.(); } }); }
}

export const FACTORIES = {
  /** 1482011744843223042「pixel thin lines from contrasts in my procedural normal map」：顶面笔触块界 + 台阶外沿。 */
  strokelines(host) {
    const group = new THREE.Group(); group.name = 'r57-stroke-lines'; host.scene.add(group);
    let count = 0;
    return {
      refresh(w) {
        clearGroup(group); count = 0;
        if (!w?.solid) return;
        const r = worldStrokeLines(w, { L: lhOf(host), topOf: (c) => topOfOps(w, c.id) });
        if (r.strokes.length) group.add(new THREE.LineSegments(segGeom(r.strokes.flat()), lineMat(STROKE_LINE_CFG.ink, 0.85)));
        if (r.steps.length) group.add(new THREE.LineSegments(segGeom(r.steps.flat()), lineMat('#0f2530')));
        count = r.strokes.length + r.steps.length;
      },
      update() {},
      dispose() { clearGroup(group); host.scene.remove(group); },
      get count() { return count; },
    };
  },

  /** 1593215065423245313 / 1478114309263839244：紧排 UV 页 + 烘焙贴图，贴回地形（不改原地形网格，只叠一层）。 */
  uvtightbake(host) {
    const group = new THREE.Group(); group.name = 'r57-uv-tight-bake'; host.scene.add(group);
    let count = 0, version = null, state = null;
    return {
      refresh(w) {
        if (!isLibWorld(w)) { clearGroup(group); count = 0; return; }
        if (version !== null && w.version === version) return;
        clearGroup(group); count = 0; version = w.version;
        const L = lhOf(host), mw = new MeshWriter();
        buildTerrain(mw, w, { L, shape: shapeTerrain(w) });
        if (!mw.pos.length) return;
        const m = weldSoup(mw.pos), { charts } = buildCharts(m, { maxAngle: 40 });
        // 大岛把栅格放粗，保证主线程一次 refresh 在秒级内
        const area = charts.reduce((a, c) => a + c.area, 0), cell = Math.max(0.04, Math.sqrt(area / 60000));
        const pack = tightChartPack(charts, { cell, gap: 2 });
        const texels = Math.min(2048, Math.max(64, Math.round((pack.bounds.side / cell) * 3)));
        const bake = bakeChartPage(m, pack, { texels, gutter: 1, key: 'terrain-uv-tight' });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(bake.positions, 3)); g.setAttribute('uv', new THREE.BufferAttribute(bake.uvs, 2)); g.computeBoundingBox();
        const tex = new THREE.DataTexture(bake.rgba, bake.width, bake.height, THREE.RGBAFormat);
        tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
        const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
        mesh.position.y = 0.002; group.add(mesh);
        // 岛上方悬一张 UV 页（整张 Atlas 页），看紧排效果
        const bb = g.boundingBox, span = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 0.35;
        const page = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
        page.position.set((bb.min.x + bb.max.x) / 2, bb.max.y + span * 0.8, (bb.min.z + bb.max.z) / 2); page.rotation.x = -Math.PI / 3;
        group.add(page);
        count = charts.length;
        state = { charts: charts.length, cell, fill: pack.fill, texels, texelFill: bake.texelFill };
      },
      update() {},
      dispose() { clearGroup(group); host.scene.remove(group); },
      get count() { return count; },
      get state() { return state; },
    };
  },

  /** 1669315384619540487：contour（finalRings 3D 链）/ wire（顶面格边）/ shore（格边岸界）三个 pass。 */
  terracepasses(host) {
    const group = new THREE.Group(); group.name = 'r57-terrace-passes'; host.scene.add(group);
    let count = 0, stats = null;
    return {
      refresh(w) {
        clearGroup(group); count = 0;
        if (!isLibWorld(w)) return;
        const L = lhOf(host), at = shapeAt(w), lift = 0.012, edges = terraceEdges(w);
        const fr = finalRings(w, { at, L, edges });
        const contour = [];
        for (const lv of fr.levels) for (const r of lv.rings) for (const ch of r.chains) for (let i = 0; i + 1 < ch.length; i++) contour.push(ch[i][0], ch[i][1] + lift, ch[i][2], ch[i + 1][0], ch[i + 1][1] + lift, ch[i + 1][2]);
        const flat = (list) => { const out = []; for (const s of list) { const [ax, az] = at(s.a, s.level), [bx, bz] = at(s.b, s.level), y = s.level * L + lift * 0.5; out.push(ax, y, az, bx, y, bz); } return out; };
        const wire = flat(edges.wire), shore = flat(edges.shore);
        group.add(new THREE.LineSegments(segGeom(contour), lineMat('#ffe08a')));
        group.add(new THREE.LineSegments(segGeom(wire), lineMat('#2c4a52', 0.35)));
        group.add(new THREE.LineSegments(segGeom(shore), lineMat('#3fc1d0')));
        count = fr.rings; stats = { rings: fr.rings, closed3: fr.closed3, segments: fr.segments, wire: edges.wire.length, shore: edges.shore.length };
      },
      update() {},
      dispose() { clearGroup(group); host.scene.remove(group); },
      get count() { return count; },
      get stats() { return stats; },
    };
  },

  /** 781957658597269506：可用跨层梯 + 四拍三点接触的攀爬火柴人。 */
  ladderclimb(host) {
    const group = new THREE.Group(); group.name = 'r57-ladder-climb'; host.scene.add(group);
    let climbers = [], time = 0;
    const SPEED = 0.35;   // 沿梯每秒爬多少世界单位
    const MAX = 12;
    return {
      refresh(w) {
        clearGroup(group); climbers = [];
        if (!isLibWorld(w)) return;
        const chans = climbChannels(w, { at: shapeAt(w), L: lhOf(host) }).slice(0, MAX);
        const wood = [], climberMat = lineMat('#d24b3a');
        for (const ch of chans) {
          const P = ch.profile;
          for (const r of [...P.rails, ...P.rungs]) wood.push(r.a.x, r.a.y, r.a.z, r.b.x, r.b.y, r.b.z);
          const seg = new THREE.LineSegments(segGeom(new Array(6 * 6).fill(0)), climberMat.clone());
          group.add(seg); climbers.push({ profile: P, seg, phase: climbers.length * 0.37 });
        }
        climberMat.dispose();
        if (wood.length) group.add(new THREE.LineSegments(segGeom(wood), lineMat('#8a5a2b')));
        this.update(0);
      },
      update(dt) {
        time += dt || 0;
        for (const c of climbers) {
          const dur = c.profile.length / SPEED + 0.8, u = ((time / dur + c.phase) % 1) * (dur / (dur - 0.8));
          const pose = climbPose(c.profile, Math.min(1, u));
          const arr = c.seg.geometry.getAttribute('position');
          poseSegments(pose).forEach((s, i) => { for (let k = 0; k < 6; k++) arr.array[i * 6 + k] = s[k]; });
          arr.needsUpdate = true; c.seg.geometry.computeBoundingSphere();
          c.pose = pose;
        }
      },
      dispose() { clearGroup(group); host.scene.remove(group); climbers = []; },
      get count() { return climbers.length; },
      get climbers() { return climbers; },
    };
  },
};
