// =====================================================================
//  信使 ↔ 可见网格胶囊碰撞（courier mesh collision）
//  旧碰撞全是手写圆 / 矩形近似，大量可见建筑、道具、墙体没有登记 → 行走穿模。
//  本层直接用场景里“可见的实体网格”（three-mesh-bvh 加速）对信使胶囊体去穿透：
//   - 只推切向，不改径向高度（台阶/台面/坡面仍由原地面链负责）；
//   - 胶囊底部抬高 STEP_HEIGHT，低于它的路沿、台阶踢面不挡；
//   - 只用陡面（墙/柱/踢面），朝上的地面与朝下的天花不产生侧推；
//   - 树叶/灌木/草/水/云雾/特效/描边/透明面等非实体跳过，树干仍挡；
//   - 蒙皮角色（行人、机器人、动物）用包围盒竖圆柱近似，随动画位置移动。
//  ?courierMeshCollide=0 关闭。审计入口：tests/courier-clipping-audit-browser.mjs。
// =====================================================================
import * as THREE from "three";
import { MeshBVH, ExtendedTriangle } from "three/addons/libs/three-mesh-bvh.module.js";
import { PLAYER_RADIUS, PLAYER_HEIGHT } from "../core/constants.js";

export const COURIER_MESH_COLLISION_VERSION = "courier-mesh-collision-1";

// Name tokens (mesh, its material, its direct parent) that mark non-solid dressing.
const NON_SOLID_TOKENS = new Set([
  "bird", "birds", "flock", "gull", "gulls", "butterfly", "butterflies", "insect", "insects", "moth", "moths", "firefly", "fireflies",
  "leaf", "leaves", "foliage", "canopy", "crown", "crowns", "bush", "bushes", "shrub", "shrubs", "hedge", "hedges",
  "grass", "grasses", "turf", "lawn", "flower", "flowers", "petal", "petals", "blossom", "blossoms", "bloom", "vine", "vines",
  "ivy", "fern", "ferns", "reed", "reeds", "weed", "weeds", "frond", "fronds", "needles", "tuft", "tufts", "clover", "leafy", "understory", "undergrowth", "groundcover",
  "wave", "waves", "foam", "ripple", "ripples", "splash", "spray", "caustic", "caustics",
  "cloud", "clouds", "mist", "fog", "haze", "smoke", "steam", "puff", "puffs", "vapor", "vapour", "rain", "snow", "dust",
  "particle", "particles", "spark", "sparks", "fx", "vfx", "glow", "halo", "godray", "godrays", "flare", "aura",
  "shadow", "shadows", "decal", "decals", "ink", "outline", "outlines", "hatch", "sky", "skydome", "stars", "starfield",
  "bird", "birds", "flock", "butterfly", "butterflies", "fish", "firefly", "fireflies", "insect", "insects",
  "flag", "flags", "banner", "banners", "pennant", "bunting", "rope", "ropes", "wire", "wires", "cable", "cables", "garland",
  "label", "labels", "marker", "markers", "helper", "gizmo", "debug", "highlight", "preview", "ghost", "trail", "trails", "contrail",
  "ribbon", "ribbons", "pollen", "spore", "spores", "ember", "embers", "lightcone", "glint", "sparkle", "shimmer", "reflection",
]);
const TERRAIN_TOKENS = new Set(["terrain", "heightfield", "planet", "seabed", "seafloor", "hills", "skirt", "mountain", "voxel", "ground", "topography", "crust", "landform"]);
// Water: strong words anywhere ("west-city-water-channel"); place words only as the head noun, so
// region / style prefixes ("moon-lake-pine", "jakub-sea-cliffs", "greg-lake-path" material) stay solid.
const WATER_STRONG_TOKENS = new Set(["water", "ocean", "waterfall", "waterfalls", "surf", "wave", "waves", "foam", "ripple", "ripples"]);
const WATER_PLACE_TOKENS = new Set(["lake", "pond", "pool", "river", "canal", "bay", "sea", "moat"]);
const WATER_SUFFIX_TOKENS = new Set(["surface", "body", "volume", "plane", "sheet", "mirror", "flood", "percent", "inner", "low", "high"]);
function isWaterName(name, strongOnly = false) {
  const t = tokens(name).filter((x) => !/^[0-9]+$/.test(x));
  if (t.some((x) => WATER_STRONG_TOKENS.has(x))) return true;
  if (strongOnly) return false;
  for (let i = t.length - 1; i >= 0; i--) {
    if (WATER_SUFFIX_TOKENS.has(t[i])) continue;
    return WATER_PLACE_TOKENS.has(t[i]);
  }
  return false;
}
// Tree trunks block (user decision 2026-11-30) even where legacy code flagged the canopy group skipColliders.
const SOLID_TOKENS = new Set(["trunk", "trunks", "stem", "stems", "bole", "boles"]);
// Structural words win over water / effect words ("canal-wall", "sea-bridge", "steam-freighter hull", "gate-leaf").
const STRUCTURE_TOKENS = new Set([
  "wall", "walls", "bridge", "bridges", "pier", "piers", "quay", "dock", "jetty", "wharf", "embankment", "rim", "kerb", "curb",
  "stair", "stairs", "step", "steps", "deck", "decks", "house", "hall", "tower", "building", "gate", "door", "doors", "hull",
  "boat", "ship", "freighter", "barge", "rock", "rocks", "stone", "stones", "post", "posts", "pillar", "pillars", "column",
  "columns", "pipe", "pipes", "main", "tank", "boiler", "culvert", "lock", "weir", "dam", "wheelhouse", "cabin", "crate", "crates",
  "weapon", "armor", "armour",
]);
const GLASS_TOKENS = new Set(["glass", "window", "windows", "pane", "panes", "glazing"]);
const MIN_SOLID_RADIUS = 0.12;

const tokens = (name) => (name || "")
  .replace(/([a-z])([A-Z])/g, "$1-$2")
  .toLowerCase()
  .split(/[^a-z0-9]+/)
  .filter(Boolean);
const hasToken = (set, ...names) => names.some((n) => tokens(n).some((t) => set.has(t)));

function headWins(name, mine, other) {
  // "door-leaf" / "gate-leaf" is a door panel, not foliage.
  const t = tokens(name).map((x, i, a) => (x === "leaf" || x === "leaves") && /^(door|doors|gate|gates)$/.test(a[i - 1] || "") ? "door" : x);
  let a = -1, b = -1;
  t.forEach((x, i) => { if (mine.has(x)) a = i; if (other.has(x)) b = i; });
  return a >= 0 && a > b;
}

function materialSkip(material) {
  if (!material || material.visible === false || material.wireframe) return true;
  const name = material.name || "";
  if (hasToken(NON_SOLID_TOKENS, name)) return true;
  if (material.side === THREE.BackSide) return true; // inverted-hull ink outlines
  const glass = hasToken(GLASS_TOKENS, name);
  if (material.transparent && (material.opacity ?? 1) < 0.5 && !glass) return true;
  if (material.transparent && material.depthWrite === false && !glass) return true;
  return false;
}

/**
 * @returns {{ push:boolean, ground:boolean, reason:string, skipGroups:Array<[number,number]>|null }}
 */
export function classifyCourierMesh(mesh) {
  const ud = mesh.userData || {};
  const out = (push, ground, reason, skipGroups = null, water = false) => ({ push, ground, reason, skipGroups, water, material: mesh.material });
  if (ud.courierSolid === true) return out(true, true, "forced");
  if (!mesh.isMesh || mesh.isPoints || mesh.isLine || mesh.isSprite) return out(false, false, "not-mesh");
  const g = mesh.geometry;
  if (!g?.attributes?.position || g.attributes.position.count < 3) return out(false, false, "empty");
  // A named mesh speaks for itself; unnamed batches inherit their group's name. Parent names are
  // too broad (everything under "morris-brocade-flower-island" is not a flower).
  const ownName = mesh.name || mesh.parent?.name || "";
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const matNames = materials.map((m) => m?.name || "");
  // Region / style prefixes ("gate-reference-foliage-batch", "sea-bridge") must not decide: when a name
  // has both structural and non-solid words, the later (head) word wins.
  const structural = headWins(ownName, STRUCTURE_TOKENS, NON_SOLID_TOKENS);
  if (!structural && (isWaterName(ownName) || matNames.some((n) => isWaterName(n, true))) && !materials.every((m) => !m || m.visible === false))
    return out(false, false, "water", null, true);
  const trunk = hasToken(SOLID_TOKENS, ownName);
  if (ud.courierSolid === false || ud.noCollide || ud.isOutline || ud.courierPassThrough || (ud.skipColliders && !trunk))
    return out(false, false, "flagged");
  if (!trunk && !structural && hasToken(NON_SOLID_TOKENS, ownName)) return out(false, false, "non-solid-name");
  const skips = materials.map(materialSkip);
  if (skips.every(Boolean)) return out(false, false, "non-solid-material");
  if (!g.boundingSphere) g.computeBoundingSphere();
  const r = g.boundingSphere?.radius ?? 0;
  const terrain = hasToken(TERRAIN_TOKENS, ownName);
  let skipGroups = null;
  if (Array.isArray(mesh.material) && skips.some(Boolean) && g.groups?.length) {
    skipGroups = g.groups.filter((gr) => skips[gr.materialIndex ?? 0]).map((gr) => [gr.start, gr.start + gr.count]);
  }
  if (terrain) return out(false, true, "terrain", skipGroups);
  if (r < MIN_SOLID_RADIUS) return out(false, false, "tiny", skipGroups);
  return out(true, true, mesh.isSkinnedMesh ? "skinned" : "solid", skipGroups);
}

const materialVisible = (m) => (Array.isArray(m) ? m.some((x) => x?.visible !== false) : m?.visible !== false);
const visibleChain = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

/**
 * @param {{ scene: THREE.Scene, exclude?: THREE.Object3D[], radius?: number, height?: number, stepHeight?: number }} opts
 */
export function createCourierMeshCollision({
  scene,
  exclude = [],
  radius = PLAYER_RADIUS,
  height = PLAYER_HEIGHT,
  stepHeight = 0.5,
  sweepRadius = 48,
  sweepInterval = 0.5,
} = {}) {
  const classes = new WeakMap(); // mesh -> classification
  const bvhs = new WeakMap(); // geometry -> MeshBVH
  const report = {
    version: COURIER_MESH_COLLISION_VERSION, sweeps: 0, sweepMs: 0, nearEntries: 0, candidates: 0,
    pushes: 0, pushByMesh: {}, stepUps: 0, bvhBuilt: 0, bvhMs: 0, lastPush: null, resolveMs: 0, resolveCalls: 0,
  };
  let near = []; // entries within sweepRadius at last sweep
  let sweepCenter = null, sweepTimer = Infinity, candidates = [], candidateCenter = null, candidateStamp = -1, frame = 0;

  const _up = new THREE.Vector3(), _m = new THREE.Matrix4(), _im = new THREE.Matrix4(), _inst = new THREE.Matrix4();
  const _c = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
  const segW = new THREE.Line3(), segL = new THREE.Line3(), capBox = new THREE.Box3();
  const triW = new ExtendedTriangle(), pTri = new THREE.Vector3(), pSeg = new THREE.Vector3(), dir = new THREE.Vector3();
  const nrm = new THREE.Vector3(), push = new THREE.Vector3(), total = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const ray = new THREE.Ray(), rayL = new THREE.Ray();

  const isExcluded = (o) => {
    for (let p = o; p; p = p.parent) {
      if (exclude.includes(p)) return true;
      if (p.userData?._followCourier || p.userData?._companion) return true;
    }
    return false;
  };
  const classOf = (mesh) => {
    let c = classes.get(mesh);
    // Materials are swapped at runtime (e.g. the citadel hides its smooth walk surface after voxelising it).
    if (!c || c.material !== mesh.material || c.materialVisible !== materialVisible(mesh.material)) {
      c = classifyCourierMesh(mesh); c.materialVisible = materialVisible(mesh.material); classes.set(mesh, c);
    }
    return c;
  };
  function bvhOf(geometry) {
    let b = bvhs.get(geometry);
    if (b === undefined) {
      const t0 = performance.now();
      try { b = new MeshBVH(geometry, { indirect: true, verbose: true, maxLeafTris: 8 }); }
      catch (error) { console.warn("[courierMeshCollision] BVH 构建失败", geometry?.name, error); b = null; }
      bvhs.set(geometry, b);
      report.bvhBuilt++; report.bvhMs += performance.now() - t0;
    }
    return b;
  }

  function sweep(center) {
    const t0 = performance.now();
    // World matrices come from the previous render (the renderer updates them every frame).
    const next = [];
    const reach = sweepRadius;
    scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      const cls = classOf(o);
      if (!cls.push && !cls.ground && !cls.water) return;
      if (isExcluded(o)) return;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const bs = g.boundingSphere;
      if (o.isInstancedMesh) {
        // Static batches (foliage, props): reject the whole batch by its cached bounds first.
        if (o.instanceMatrix.usage !== THREE.DynamicDrawUsage) {
          if (!o.boundingSphere) o.computeBoundingSphere();
          _c.copy(o.boundingSphere.center).applyMatrix4(o.matrixWorld);
          if (_c.distanceTo(center) - o.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > reach) return;
        }
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, _inst);
          _m.multiplyMatrices(o.matrixWorld, _inst);
          _c.copy(bs.center).applyMatrix4(_m);
          const r = bs.radius * _m.getMaxScaleOnAxis();
          if (_c.distanceTo(center) - r < reach) next.push({ mesh: o, instanceId: i, cls });
        }
        return;
      }
      _c.copy(bs.center).applyMatrix4(o.matrixWorld);
      const r = bs.radius * o.matrixWorld.getMaxScaleOnAxis();
      if (_c.distanceTo(center) - r < reach) next.push({ mesh: o, instanceId: null, cls });
    });
    near = next;
    sweepCenter = center.clone();
    sweepTimer = 0;
    report.sweeps++; report.sweepMs = performance.now() - t0; report.nearEntries = near.length;
    candidateStamp = -1;
  }

  function entryMatrix(e, out) {
    if (e.instanceId == null) return out.copy(e.mesh.matrixWorld);
    e.mesh.getMatrixAt(e.instanceId, _inst);
    return out.multiplyMatrices(e.mesh.matrixWorld, _inst);
  }

  // Per frame: world matrices of nearby push solids, cached for all substeps of that frame.
  function buildCandidates(pos, reach) {
    const list = [];
    for (const e of near) {
      if (!e.cls.push || !visibleChain(e.mesh)) continue;
      const g = e.mesh.geometry, bs = g.boundingSphere;
      const M = entryMatrix(e, new THREE.Matrix4());
      _c.copy(bs.center).applyMatrix4(M);
      const r = bs.radius * M.getMaxScaleOnAxis();
      if (_c.distanceTo(pos) > r + reach) continue;
      M.decompose(tmp, _q, _s);
      const minScale = Math.min(Math.abs(_s.x), Math.abs(_s.y), Math.abs(_s.z));
      if (!(minScale > 1e-6)) continue;
      list.push({ e, M, inv: new THREE.Matrix4().copy(M).invert(), minScale, center: _c.clone(), r });
    }
    candidates = list;
    candidateCenter = pos.clone();
    candidateStamp = frame;
    report.candidates = list.length;
  }

  /** Call once per frame before the physics substeps. */
  function refresh(pos, dt = 0) {
    frame++;
    sweepTimer += dt;
    if (!sweepCenter || sweepTimer >= sweepInterval || sweepCenter.distanceTo(pos) > sweepRadius * 0.35) sweep(pos);
    buildCandidates(pos, height + radius + 3);
    // Time-sliced BVH warm-up for push solids near the courier: one geometry per frame.
    for (const c of candidates) if (!bvhs.has(c.e.mesh.geometry) && !c.e.mesh.isSkinnedMesh) { bvhOf(c.e.mesh.geometry); break; }
  }

  function ensureFresh(pos) {
    if (!sweepCenter || sweepCenter.distanceTo(pos) > sweepRadius * 0.35) sweep(pos);
    if (candidateStamp !== frame || !candidateCenter || candidateCenter.distanceTo(pos) > 1.5) buildCandidates(pos, height + radius + 3);
  }

  const inSkip = (cls, triIndex) => {
    if (!cls.skipGroups) return false;
    const k = triIndex * 3;
    for (const [a, b] of cls.skipGroups) if (k >= a && k < b) return true;
    return false;
  };

  // Moves the capsule segment out of one mesh's steep faces; accumulates into `total`.
  function depenetrateMesh(c, up, prevFoot) {
    const { e, M, inv, minScale } = c;
    if (e.mesh.isSkinnedMesh) return depenetrateSkinned(c, up);
    const bvh = bvhOf(e.mesh.geometry);
    if (!bvh) return false;
    let moved = false;
    const rLocal = radius / minScale;
    for (let iter = 0; iter < 3; iter++) {
      segL.start.copy(segW.start).applyMatrix4(inv);
      segL.end.copy(segW.end).applyMatrix4(inv);
      capBox.makeEmpty().expandByPoint(segL.start).expandByPoint(segL.end).expandByScalar(rLocal);
      push.set(0, 0, 0);
      let hit = false;
      bvh.shapecast({
        intersectsBounds: (box) => box.intersectsBox(capBox),
        intersectsTriangle: (tri, triIndex) => {
          if (inSkip(e.cls, triIndex)) return false;
          triW.a.copy(tri.a).applyMatrix4(M);
          triW.b.copy(tri.b).applyMatrix4(M);
          triW.c.copy(tri.c).applyMatrix4(M);
          triW.needsUpdate = true;
          triW.getNormal(nrm);
          if (!Number.isFinite(nrm.x) || Math.abs(nrm.dot(up)) > 0.6) return false; // floors / ceilings
          const d = triW.closestPointToSegment(segW, pTri, pSeg);
          if (d >= radius) return false;
          dir.copy(pSeg).sub(pTri);
          dir.addScaledVector(up, -dir.dot(up));
          let depth = radius - d;
          if (d < 1e-4 || dir.lengthSq() < 1e-8) {
            // Segment touches the face: push along the horizontal normal, toward where we came from.
            dir.copy(nrm).addScaledVector(up, -nrm.dot(up));
            if (dir.lengthSq() < 1e-8) return false;
            tmp2.copy(prevFoot).sub(pTri);
            if (dir.dot(tmp2) < 0) dir.negate();
            depth = radius;
          }
          dir.normalize();
          segW.start.addScaledVector(dir, depth);
          segW.end.addScaledVector(dir, depth);
          push.addScaledVector(dir, depth);
          hit = true;
          return false;
        },
      });
      if (!hit) break;
      total.add(push);
      moved = true;
      if (push.lengthSq() < 1e-8) break;
    }
    return moved;
  }

  // Animated characters: vertical cylinder from the bind-pose bounds.
  function depenetrateSkinned(c, up) {
    const g = c.e.mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const box = tmpBox.copy(g.boundingBox).applyMatrix4(c.M);
    box.getCenter(_c);
    box.getSize(_s);
    const ext = [_s.x, _s.y, _s.z].sort((a, b) => a - b);
    const cylR = Math.min(1.5, Math.max(0.15, ext[0] * 0.5));
    const foot = segW.start.clone().addScaledVector(up, -(stepHeight + radius));
    const h = foot.dot(up), top = h + height;
    const lo = _c.dot(up) - _s.length() * 0.5, hi = _c.dot(up) + _s.length() * 0.5;
    if (hi < h + stepHeight || lo > top) return false;
    dir.copy(foot).sub(_c);
    dir.addScaledVector(up, -dir.dot(up));
    const d = dir.length(), min = cylR + radius;
    if (d >= min) return false;
    if (d < 1e-5) dir.set(1, 0, 0).addScaledVector(up, -up.x);
    dir.normalize();
    const depth = min - d;
    segW.start.addScaledVector(dir, depth);
    segW.end.addScaledVector(dir, depth);
    total.addScaledVector(dir, depth);
    return true;
  }
  const tmpBox = new THREE.Box3();

  function setSegment(foot, up) {
    segW.start.copy(foot).addScaledVector(up, stepHeight + radius);
    segW.end.copy(foot).addScaledVector(up, Math.max(stepHeight + radius, height - radius));
  }

  /**
   * Tangential depenetration of the courier capsule from visible solid meshes.
   * @returns {boolean} whether the courier was pushed
   */
  // Highest visible solid floor (curb, slab, foundation, tread) between foot-0.05 and foot+stepHeight.
  // Only push solids: terrain stays with the authored ground chain (citadel hides its smooth surface).
  function stepSurface(position, up) {
    ray.origin.copy(position).addScaledVector(up, stepHeight);
    ray.direction.copy(up).negate();
    const far = stepHeight + 0.05;
    let best = null;
    for (const c of candidates) {
      const e = c.e;
      if (e.mesh.isSkinnedMesh) continue;
      if (ray.distanceSqToPoint(c.center) > c.r * c.r) continue;
      const bvh = bvhOf(e.mesh.geometry);
      if (!bvh) continue;
      rayL.copy(ray).applyMatrix4(c.inv);
      const hits = bvh.raycast(rayL, THREE.DoubleSide);
      for (const h of hits) {
        if (inSkip(e.cls, h.faceIndex)) continue;
        tmp.copy(h.point).applyMatrix4(c.M);
        const dist = ray.origin.distanceTo(tmp);
        if (dist > far || (best != null && dist >= best)) continue;
        nrm.copy(h.face.normal).transformDirection(c.M);
        if (Math.abs(nrm.dot(up)) < 0.75) continue;
        best = dist;
      }
    }
    return best == null ? null : position.length() + stepHeight - best;
  }

  const _prevTotal = new THREE.Vector3();
  function resolve(previousFoot, position, velocity, player = null) {
    const t0 = performance.now();
    ensureFresh(position);
    _up.copy(position).normalize();
    // Visible floors below the capsule's push band would otherwise be waded into (sink clipping).
    if (velocity.dot(_up) <= 0.6) {
      const top = stepSurface(position, _up);
      const r = position.length();
      if (top != null && top > r + 0.02) {
        position.setLength(top);
        const vr = velocity.dot(_up);
        if (vr < 0) velocity.addScaledVector(_up, -vr);
        if (player) { player.onGround = true; player.groundR = top; }
        report.stepUps++;
      } else if (top != null && player && !player.onGround && top > r - 0.03 && velocity.dot(_up) <= 0) {
        player.onGround = true; player.groundR = top; // standing on a mesh floor the ground chain doesn't know
      }
    }
    setSegment(position, _up);
    total.set(0, 0, 0);
    for (const c of candidates) {
      if (c.center.distanceTo(segW.start) > c.r + height + radius) continue;
      _prevTotal.copy(total);
      depenetrateMesh(c, _up, previousFoot || position);
      if (_prevTotal.distanceToSquared(total) > 1e-10) {
        const k = c.e.mesh.name || c.e.mesh.parent?.name || c.e.mesh.type;
        if (k in report.pushByMesh || Object.keys(report.pushByMesh).length < 200) report.pushByMesh[k] = (report.pushByMesh[k] || 0) + 1;
      }
    }
    report.resolveCalls++;
    report.resolveMs += performance.now() - t0;
    if (total.lengthSq() < 1e-10) return false;
    const rKeep = position.length();
    // A single substep never needs a large correction; cap to avoid tunnelling through thin shells.
    const maxPush = 0.6;
    if (total.length() > maxPush) total.setLength(maxPush);
    position.add(total).setLength(rKeep);
    const n = tmp.copy(total).normalize();
    const into = velocity.dot(n);
    if (into < 0) velocity.addScaledVector(n, -into);
    report.pushes++;
    report.lastPush = total.length();
    return true;
  }

  /**
   * Read-only capsule overlap measurement for audits.
   * @returns {{depth:number, mesh:string|null, path:string|null}|null}
   */
  function measure(position, { includeFloors = false } = {}) {
    ensureFresh(position);
    const up = _up.copy(position).normalize();
    setSegment(position, up);
    let worst = null;
    for (const c of candidates) {
      if (c.e.mesh.isSkinnedMesh) continue;
      if (c.center.distanceTo(segW.start) > c.r + height + radius) continue;
      const bvh = bvhOf(c.e.mesh.geometry);
      if (!bvh) continue;
      segL.start.copy(segW.start).applyMatrix4(c.inv);
      segL.end.copy(segW.end).applyMatrix4(c.inv);
      capBox.makeEmpty().expandByPoint(segL.start).expandByPoint(segL.end).expandByScalar(radius / c.minScale);
      bvh.shapecast({
        intersectsBounds: (box) => box.intersectsBox(capBox),
        intersectsTriangle: (tri, triIndex) => {
          if (inSkip(c.e.cls, triIndex)) return false;
          triW.a.copy(tri.a).applyMatrix4(c.M); triW.b.copy(tri.b).applyMatrix4(c.M); triW.c.copy(tri.c).applyMatrix4(c.M);
          triW.needsUpdate = true;
          triW.getNormal(nrm);
          if (!includeFloors && Math.abs(nrm.dot(up)) > 0.6) return false;
          const d = triW.closestPointToSegment(segW, pTri, pSeg);
          const depth = radius - d;
          if (depth > 0.02 && (!worst || depth > worst.depth)) worst = { depth, mesh: c.e.mesh.name || c.e.mesh.type, path: pathOf(c.e.mesh), instanceId: c.e.instanceId, point: pTri.toArray().map((v) => +v.toFixed(2)) };
          return false;
        },
      });
    }
    return worst;
  }

  /** Highest visible ground surface under the feet (terrain included), for float/sink audits. */
  function groundProbe(position, above = 1.2, below = 3) {
    ensureFresh(position);
    const up = tmp2.copy(position).normalize();
    ray.origin.copy(position).addScaledVector(up, above);
    ray.direction.copy(up).negate();
    let best = null, water = null;
    for (const e of near) {
      if (!(e.cls.ground || e.cls.water) || e.mesh.isSkinnedMesh || !visibleChain(e.mesh)) continue;
      const M = entryMatrix(e, _m);
      const bs = e.mesh.geometry.boundingSphere;
      _c.copy(bs.center).applyMatrix4(M);
      const r = bs.radius * M.getMaxScaleOnAxis();
      if (ray.distanceSqToPoint(_c) > r * r) continue;
      const bvh = bvhOf(e.mesh.geometry);
      if (!bvh) continue;
      _im.copy(M).invert();
      rayL.copy(ray).applyMatrix4(_im);
      const hits = bvh.raycast(rayL, THREE.DoubleSide);
      for (const h of hits) {
        if (inSkip(e.cls, h.faceIndex)) continue;
        const p = h.point.clone().applyMatrix4(M);
        const dist = ray.origin.distanceTo(p);
        if (dist > above + below) continue;
        if (e.cls.water) { if (water == null || p.length() > water) water = p.length(); continue; }
        const n = h.face.normal.clone().transformDirection(M);
        if (Math.abs(n.dot(up)) < 0.3) continue;
        if (!best || dist < best.dist) best = { dist, radius: p.length(), mesh: e.mesh.name || e.mesh.type, path: pathOf(e.mesh) };
      }
    }
    if (best) best.water = water;
    else if (water != null) best = { dist: null, radius: null, mesh: null, path: null, water };
    return best;
  }

  /** Camera occlusion: nearest solid hit along a ray (sizeable solids only, foliage ignored). */
  function raycast(origin, direction, far) {
    let best = far;
    ray.origin.copy(origin);
    ray.direction.copy(direction);
    for (const e of near) {
      if (!e.cls.push || e.mesh.isSkinnedMesh || !visibleChain(e.mesh)) continue;
      const M = entryMatrix(e, _m);
      const bs = e.mesh.geometry.boundingSphere;
      const r = bs.radius * M.getMaxScaleOnAxis();
      if (r < 0.6) continue; // posts / lamps would make the camera jitter
      _c.copy(bs.center).applyMatrix4(M);
      if (ray.distanceSqToPoint(_c) > r * r) continue;
      if (_c.distanceTo(origin) - r > best) continue;
      const bvh = bvhs.get(e.mesh.geometry);
      if (!bvh) continue; // only meshes already warmed up near the courier
      _im.copy(M).invert();
      rayL.copy(ray).applyMatrix4(_im);
      const hit = bvh.raycastFirst(rayL, THREE.DoubleSide);
      if (!hit) continue;
      const d = origin.distanceTo(tmp.copy(hit.point).applyMatrix4(M));
      if (d < best) best = d;
    }
    return best;
  }

  return { refresh, resolve, measure, groundProbe, raycast, classify: classOf, isExcluded, report, get nearCount() { return near.length; } };
}

function pathOf(o) {
  const parts = [];
  for (let p = o, i = 0; p && i < 5; p = p.parent, i++) if (p.name) parts.push(p.name);
  return parts.join(" < ");
}
