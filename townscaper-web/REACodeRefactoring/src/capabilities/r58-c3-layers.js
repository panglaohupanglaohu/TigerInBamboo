/**
 * r58-c3-layers.js — 第 58 批 c3 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 * host：{ scene, world, index, levelHeight, uTime }；全部只读 World。
 * 原版落点：src/trace.js（直线追踪）、src/scene.js（半边风车 / 混合格 / 体素壳调试视图）、src/terrainmesh.js（软坡阶梯地形）。
 */
import * as THREE from 'three';
import { traceStraightRuns } from '../core/trace-runs.js';
import { buildHalfEdgeDebug, halfEdgeReport, ringArrows, boundaryLines, mixedWire, voxelShellBoxes } from '../core/halfedge-debug.js';
import { buildTerrainMesh } from '../world/stepped-terrain-mesh.js';

const LH = (host) => host.levelHeight ?? 0.5;
const topOf = (m) => (m ? 32 - Math.clz32(m) : 0);

function holder(host, name) {
  const group = new THREE.Group(); group.name = name; host.scene.add(group);
  const clear = () => { for (const o of [...group.children]) { group.remove(o); o.geometry?.dispose(); o.material?.dispose(); } };
  return { group, clear, dispose: () => { clear(); host.scene.remove(group); } };
}
const lineGeo = (flat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); return g; };
/** 叠加线：不做深度测试（调试视图口径，原版 scene.js 也是画在最上面）。 */
const overlayLines = (flat, color, opacity = 1) => {
  const l = new THREE.LineSegments(lineGeo(flat), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false }));
  l.renderOrder = 10;
  return l;
};
/** 线段对 (x,y,z)×2 的 y 统一抬到 lift(x,z)。 */
const liftPairs = (flat, lift) => { for (let i = 0; i < flat.length; i += 3) flat[i + 1] = lift(flat[i], flat[i + 2]); return flat; };
/** (x,z) → 最近格顶点处的最高顶面高（世界单位；共用该顶点的各格取最大）。分桶最近邻，线段端点 / 扇边中点都能查。 */
function vertexHeight(world, L) {
  const m = new Map();
  for (const c of world.grid.cells) {
    const y = topOf(world.solid[c.id]) * L;
    for (const p of c.pts) m.set(p, Math.max(m.get(p) ?? 0, y));
  }
  const B = 1, buckets = new Map(), key = (i, j) => i * 100003 + j;
  for (const [p, y] of m) { const k = key(Math.floor(p.x / B), Math.floor(p.z / B)); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push([p.x, p.z, y]); }
  return (x, z) => {
    const i0 = Math.floor(x / B), j0 = Math.floor(z / B);
    let best = Infinity, y = 0;
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const [px, pz, py] of buckets.get(key(i, j)) ?? []) {
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; y = py; }
    }
    return y;
  };
}

export const FACTORIES = {
  // 直线追踪（1384958097542819845）：沿"对边"一格格走出的长直线，橙线贴在每格顶面上
  c3traceruns(host) {
    const h = holder(host, 'r58-c3-traceruns');
    let n = 0, stats = null;
    return {
      refresh(world = host.world) {
        h.clear();
        const L = LH(host);
        const tr = traceStraightRuns(world.grid, { minCos: 0.6, dirCos: 0.7, minLength: 3, limit: 240 });
        const P = [];
        for (const run of tr.runs) {
          if (run.length < 4) continue;
          for (let i = 0; i < run.cells.length - 1; i++) {
            const a = run.centres[i], b = run.centres[i + 1];
            const ya = topOf(world.solid[run.cells[i]]) * L + 0.06, yb = topOf(world.solid[run.cells[i + 1]]) * L + 0.06;
            P.push(a.x, ya, a.z, b.x, yb, b.z);
          }
        }
        n = tr.runs.filter((r) => r.length >= 4).length;
        stats = { ...tr.stats, drawn: n };
        if (P.length) h.group.add(overlayLines(P, 0xff9f45, 0.95));
      },
      update() {}, dispose: h.dispose,
      get stats() { return stats; }, get count() { return n; },
    };
  },
  // 半边风车（1458921394855718917 / 1584623053061099520）：抽样顶点处沿 twin.next 走一圈的人字箭头 + 青色边界环
  c3halfedge(host) {
    const h = holder(host, 'r58-c3-halfedge');
    let n = 0, report = null;
    return {
      refresh(world = host.world) {
        h.clear();
        const L = LH(host), grid = world.grid;
        const he = buildHalfEdgeDebug(grid.cells);
        report = halfEdgeReport(he);
        const yAt = vertexHeight(world, L);
        const verts = grid.verts.map((v) => ({ id: v.id, x: v.x, z: v.z }));
        const arrows = ringArrows(he, verts, { sample: 90 });
        const ar = liftPairs(Float32Array.from(arrows.positions), (x, z) => yAt(x, z) + 0.05);
        const bl = liftPairs(boundaryLines(he, verts), (x, z) => yAt(x, z) + 0.04);
        n = arrows.arrows;
        if (ar.length) h.group.add(overlayLines(ar, 0xffd23a, 0.95));
        if (bl.length) h.group.add(overlayLines(bl, 0x3ad9d2, 0.95));
      },
      update() {}, dispose: h.dispose,
      get stats() { return report; }, get count() { return n; },
    };
  },
  // 三角 + 四边混合格（1447494168448753667）：45% 的四边形沿 p0–p2 切开，半边拓扑仍闭合；绿色线框
  c3mixedwire(host) {
    const h = holder(host, 'r58-c3-mixedwire');
    let n = 0, stats = null;
    return {
      refresh(world = host.world) {
        h.clear();
        const yAt = vertexHeight(world, LH(host));
        const w = mixedWire(world.grid.cells, { share: 0.45, seed: 7 });
        const P = liftPairs(Float32Array.from(w.positions), (x, z) => yAt(x, z) + 0.03);
        n = w.edges; stats = { tris: w.tris, quads: w.quads, edges: w.edges };
        if (P.length) h.group.add(overlayLines(P, 0x7ad16b, 0.5));
      },
      update() {}, dispose: h.dispose,
      get stats() { return stats; }, get count() { return n; },
    };
  },
  // 体素壳（931196707236392960）：最下 3 层只画外壳的线框盒，盒比格子大 14%（从墙里探出头）
  c3voxelshell(host) {
    const h = holder(host, 'r58-c3-voxelshell');
    let n = 0;
    return {
      refresh(world = host.world) {
        h.clear();
        const L = LH(host);
        const isSolid = (c, lv) => ((world.solid[c.id] >> (lv - 1)) & 1) === 1;
        const boxes = voxelShellBoxes(world.grid.cells, { isSolid, top: (c) => topOf(world.solid[c.id]) }, { L, maxLevels: 3 });
        n = boxes.length;
        const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
        const stone = [], wall = [];
        for (const b of boxes) {
          const hs = b.s / 2, hy = (L * 1.02) / 2;
          const V = [[-hs, -hy, -hs], [hs, -hy, -hs], [hs, -hy, hs], [-hs, -hy, hs], [-hs, hy, -hs], [hs, hy, -hs], [hs, hy, hs], [-hs, hy, hs]];
          const dst = b.level === 1 ? stone : wall;
          for (const [i, j] of E) dst.push(b.x + V[i][0], b.y + V[i][1], b.z + V[i][2], b.x + V[j][0], b.y + V[j][1], b.z + V[j][2]);
        }
        if (stone.length) h.group.add(overlayLines(stone, 0x8d8f95, 0.55));
        if (wall.length) h.group.add(overlayLines(wall, 0xf3ead8, 0.55));
      },
      update() {}, dispose: h.dispose,
      get count() { return n; },
    };
  },
  // 软坡 + 硬崖阶梯地形（1447488323845509121 / 1063115611289645057）：岩石层按原版规则重建的地形，悬在岛旁预览
  c3steppedterrain(host) {
    const h = holder(host, 'r58-c3-steppedterrain');
    let n = 0, stats = null;
    return {
      refresh(world = host.world) {
        h.clear();
        const L = LH(host), cells = world.grid.cells;
        if (!cells.length) { n = 0; return; }
        const topFn = (c) => (c.pts.length === 4 ? topOf(world.rock[c.id]) : 0);
        const res = buildTerrainMesh({ topOf: topFn, grid: world.grid, levelHeight: L });
        stats = res.stats; n = res.stats.faces;
        let minX = Infinity, maxX = -Infinity;
        for (const c of cells) { minX = Math.min(minX, c.cx); maxX = Math.max(maxX, c.cx); }
        const mesh = new THREE.Mesh(res.geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
        mesh.position.set((maxX - minX) * 1.08, 0, 0);   // 平移到岛旁，不和主地形 z-fighting
        mesh.userData.surfaceAt = res.surfaceAt;
        h.group.add(mesh);
      },
      update() {}, dispose: h.dispose,
      get stats() { return stats; }, get count() { return n; },
    };
  },
};
