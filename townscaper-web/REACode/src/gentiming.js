/**
 * gentiming.js — timing and visualization shell for the island generator.
 *
 * Post 1448039167057879048 (2021-10-12):
 *   "Imma talk about my new island generator at Sweden Game Conference
 *    (@SwedenGameArena) on Friday (no idea if its gonna be recorded).
 *    Naturally, I'm preparing by implementing some nice timing and visualization."
 *
 * Frames: a finished stacked island with a triangle overlay, then a debug
 * wireframe of the same mesh, plus a yellow gizmo. triisland.js already
 * builds the island; this module only times each stage and draws the debug
 * shell (wireframe + yellow gizmo).
 */

import * as THREE from 'three';
import { delaunay2D } from '../engine/sphere.js';
import {
  sampleFootprint, lloydStep, heightOf, footprintRadius, buildTriIsland,
} from './triisland.js';

function now() {
  return (typeof performance !== 'undefined' ? performance.now() : Date.now());
}

/**
 * Run the triangle-island pipeline and record milliseconds per stage.
 * The island itself is the same buildTriIsland() result; timings wrap the
 * same steps so the HUD can show where the generator spends time.
 */
export function timeIslandGeneration({
  seed = 7, base = 3.4, minDist = 0.42, relaxPasses = 3, levels = 3,
} = {}) {
  const stages = [];
  const mark = (name, t0) => {
    stages.push({ name, ms: +(now() - t0).toFixed(2) });
  };

  let t0 = now();
  const pts0 = sampleFootprint({ seed, base, minDist });
  mark('sample', t0);

  t0 = now();
  let tris = delaunay2D(pts0);
  mark('delaunay', t0);

  t0 = now();
  let pts = pts0;
  for (let i = 0; i < relaxPasses; i++) {
    pts = lloydStep(pts, tris, 0.9, null);
    tris = delaunay2D(pts);
  }
  mark('lloyd', t0);

  t0 = now();
  const island = buildTriIsland({ seed, base, minDist, relaxPasses, levels });
  mark('buildTriIsland', t0);

  t0 = now();
  for (const c of island.cells) heightOf(c.cx, c.cy, seed);
  mark('height', t0);

  const total = stages.reduce((s, x) => s + x.ms, 0);
  return { island, stages, totalMs: +total.toFixed(2), seed };
}

/** Triangle-edge wireframe sitting on each cell's extruded top. */
export function makeDebugWireframe(island, { step = 1.0, color = '#f2f4f6' } = {}) {
  const pts = [];
  const { pts: verts, cells } = island;
  for (const c of cells) {
    const y = (c.level + 1) * step + 0.02;
    const [a, b, d] = c.tri;
    const A = verts[a], B = verts[b], D = verts[d];
    pts.push(
      new THREE.Vector3(A[0], y, A[1]), new THREE.Vector3(B[0], y, B[1]),
      new THREE.Vector3(B[0], y, B[1]), new THREE.Vector3(D[0], y, D[1]),
      new THREE.Vector3(D[0], y, D[1]), new THREE.Vector3(A[0], y, A[1]),
    );
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color }));
  line.userData.debugWireframe = true;
  return line;
}

/**
 * Yellow transform gizmo: three axes plus a yellow origin cube.
 * The clip's last frames show a yellow handle on the generator debug view.
 */
export function makeYellowGizmo({ size = 1.15 } = {}) {
  const g = new THREE.Group();
  g.userData.yellowGizmo = true;
  const axis = (dir, hex) => {
    const mat = new THREE.LineBasicMaterial({ color: hex });
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      dir.clone().multiplyScalar(size),
    ]);
    g.add(new THREE.Line(geo, mat));
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(size * 0.07, size * 0.18, 8),
      new THREE.MeshBasicMaterial({ color: hex }),
    );
    tip.position.copy(dir.clone().multiplyScalar(size));
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    g.add(tip);
  };
  axis(new THREE.Vector3(1, 0, 0), '#e24b3b');
  axis(new THREE.Vector3(0, 1, 0), '#3bb35a');
  axis(new THREE.Vector3(0, 0, 1), '#3b7be2');
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(size * 0.16, size * 0.16, size * 0.16),
    new THREE.MeshBasicMaterial({ color: '#f0c419' }),
  );
  g.add(cube);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(size * 0.42, size * 0.025, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#f0c419' }),
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  return g;
}

export function footprintHint(seed = 7, base = 3.4) {
  return footprintRadius(0, seed, base);
}
