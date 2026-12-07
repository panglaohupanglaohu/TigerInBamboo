/**
 * p4c-layers.js — P4c 显示层工厂（见 p4c.js）：方阵 / 手绘木屋材质 / 锯齿草片 / 语言胶囊。全部只加显示几何，不改体素。
 */
import * as THREE from 'three';
import { top, ground } from './ops.js';
import { phalanxSites, cabinCells, isGrassCell, capsuleAnchor } from './p4c.js';
import { phalanxSlots, unitLayers, facingGizmo, navTriangles, triangleEdges, PHALANX_COLORS } from '../badnorth/phalanx-formation.js';
import { paintWall, paintRoof, strokeMips, toRGBA8, hash01 } from '../build/painted-cabin.js';
import { grassBoundary, jaggedTeeth, GRASS_STYLE } from '../terrain/jagged-grass.js';
import { CAPSULE_LANGS, CAPSULE_COLORS, labelOf, reduce, initState, measuredDwells, capsuleLayout } from '../ui/lang-capsule.js';

const Lh = (host) => host.levelHeight ?? 0.5;
const cellsOf = (w) => w.grid?.cells ?? w.cells;

function groupLayer(host, name) {
  const g = new THREE.Group(); g.name = name; host.scene.add(g);
  const clear = () => { for (const o of [...g.children]) { g.remove(o); o.geometry?.dispose(); const m = o.material; (Array.isArray(m) ? m : [m]).forEach((x) => { x?.map?.dispose(); x?.dispose(); }); } };
  return { g, clear, dispose: () => { clear(); host.scene.remove(g); } };
}

const lineSegs = (pairs, color, name) => {
  const pos = new Float32Array(pairs.length * 6);
  pairs.forEach(([a, b], i) => pos.set([...a, ...b], i * 6));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color })); l.name = name; return l;
};

/** 合并若干已变换几何（非索引）+ 顶点色。 */
function mergeColored(items) {
  const P = [], C = [], col = new THREE.Color();
  for (const { geo, color } of items) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array;
    col.set(color);
    for (let i = 0; i < p.length; i += 3) { P.push(p[i], p[i + 1], p[i + 2]); C.push(col.r, col.g, col.b); }
    if (g !== geo) g.dispose(); geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  out.computeVertexNormals(); return out;
}

const partGeo = (part) => {
  const [sx, sy, sz] = part.size;
  const geo = part.shape === 'dome' ? new THREE.SphereGeometry(0.5, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.5, 0).scale(sx, sy * 2, sz)
    : part.shape === 'disc' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 12).scale(sx, sy, sz)
    : new THREE.BoxGeometry(sx, sy, sz);
  if (part.shape === 'dome') geo.translate(0, sy / 2, 0);
  geo.rotateY(part.yaw); geo.translate(...part.center); return geo;
};

/** 立面四边形（a→b 一条格边，y0..y1），沿外法线外推 off 防闪。 */
function facadeQuad(c, a, b, y0, y1, off) {
  const mx = (a.x + b.x) / 2 - c.cx, mz = (a.z + b.z) / 2 - c.cz, ml = Math.hypot(mx, mz) || 1, ox = (mx / ml) * off, oz = (mz / ml) * off;
  const A = [a.x + ox, y0, a.z + oz], B = [b.x + ox, y0, b.z + oz], Bt = [b.x + ox, y1, b.z + oz], At = [a.x + ox, y1, a.z + oz];
  const vRep = (y1 - y0);
  return { pos: [...A, ...B, ...Bt, ...A, ...Bt, ...At], uv: [0, 0, 1, 0, 1, vRep, 0, 0, 1, vRep, 0, vRep] };
}

function mipTexture(chain) {
  const tex = new THREE.DataTexture(toRGBA8(chain[0]), chain[0].w, chain[0].h, THREE.RGBAFormat);
  tex.mipmaps = chain.map((l) => ({ data: toRGBA8(l), width: l.w, height: l.h }));
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  return tex;
}

export const FACTORIES = {
  phalanx(host) {
    const { g, clear, dispose } = groupLayer(host, 'p4c-phalanx');
    let units = 0;
    return {
      refresh(w) {
        clear(); units = 0;
        const cells = cellsOf(w), L = Lh(host), parts = [], giz = [], nav = [];
        for (const s of phalanxSites(w)) {
          const c = cells[s.focus], y = s.top * L + 0.002;
          for (const slot of phalanxSlots({ x: c.cx, y, z: c.cz, facing: s.facing })) {
            for (const p of unitLayers(slot)) parts.push({ geo: partGeo(p), color: p.color });
            giz.push(...facingGizmo(slot).segments); units++;
          }
          const pad = [c.id, ...c.edgeNeighbors.filter((n) => n >= 0)];
          nav.push(...triangleEdges(navTriangles(pad.map((id) => ({ pts: cells[id].pts, y: y + 0.004 })))));
        }
        if (!units) return;
        const mesh = new THREE.Mesh(mergeColored(parts), new THREE.MeshLambertMaterial({ vertexColors: true })); mesh.name = 'phalanx-units';
        g.add(mesh, lineSegs(giz, PHALANX_COLORS.gizmo, 'phalanx-gizmo'), lineSegs(nav, PHALANX_COLORS.nav, 'phalanx-navmesh'));
      },
      update() {},
      dispose,
      get count() { return units; },
    };
  },

  paintedcabin(host) {
    const { g, clear, dispose } = groupLayer(host, 'p4c-painted-cabin');
    let faces = 0;
    return {
      refresh(w) {
        clear(); faces = 0;
        const cells = cellsOf(w), L = Lh(host), wall = [[], []], wallUv = [[], []], roof = [], roofUv = [], eaves = [], tile = 0.45;
        for (const cc of cabinCells(w)) {
          const c = cells[cc.id], t = cc.top, gl = ground(w, c.id), y1 = t * L;
          for (let e = 0; e < c.n; e++) {
            const nb = c.edgeNeighbors[e], lo = Math.max(nb >= 0 ? top(w, nb) : 0, gl);
            if (lo >= t) continue;
            const a = c.pts[e], b = c.pts[(e + 1) % c.n], q = facadeQuad(c, a, b, lo * L, y1, 0.004);
            for (let k = 1; k < q.uv.length; k += 2) q.uv[k] /= L;   // 每层一张墙板
            const win = hash01(Math.min(a.id, b.id), Math.max(a.id, b.id), 7) > 0.45 ? 1 : 0;
            wall[win].push(...q.pos); wallUv[win].push(...q.uv);
            eaves.push([[a.x, y1 + 0.006, a.z], [b.x, y1 + 0.006, b.z]]); faces++;
          }
          const y = y1 + 0.005;
          for (let i = 1; i < c.n - 1; i++) for (const p of [c.pts[0], c.pts[i], c.pts[i + 1]]) { roof.push(p.x, y, p.z); roofUv.push(p.x / tile, p.z / tile); }
        }
        if (!faces) return;
        const mesh = (pos, uv, chain, name) => {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
          const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: mipTexture(chain), side: THREE.DoubleSide })); m.name = name; return m;
        };
        if (wall[0].length) g.add(mesh(wall[0], wallUv[0], strokeMips(paintWall({ seed: 3 })), 'cabin-wall'));
        if (wall[1].length) g.add(mesh(wall[1], wallUv[1], strokeMips(paintWall({ seed: 5, window: true })), 'cabin-wall-window'));
        g.add(mesh(roof, roofUv, strokeMips(paintRoof({ seed: 2 })), 'cabin-roof'), lineSegs(eaves, '#211411', 'cabin-eaves'));
      },
      update() {},
      dispose,
      get count() { return faces; },
    };
  },

  jaggedgrass(host) {
    const { g, clear, dispose } = groupLayer(host, 'p4c-jagged-grass');
    let teethN = 0;
    return {
      refresh(w) {
        clear(); teethN = 0;
        const cells = cellsOf(w), L = Lh(host);
        const boundary = grassBoundary(cells, (id) => isGrassCell(w, id), (id) => top(w, id)), teeth = jaggedTeeth(boundary);
        if (!teeth.length) return;
        const pos = new Float32Array(teeth.length * 9), rim = [];
        teeth.forEach((T, i) => {
          const y = top(w, boundary[T.edge].cell) * L + 0.006;
          pos.set([T.base0[0], y, T.base0[1], T.tip[0], y, T.tip[1], T.base1[0], y, T.base1[1]], i * 9);
          rim.push([[T.base0[0], y, T.base0[1]], [T.tip[0], y, T.tip[1]]], [[T.tip[0], y, T.tip[1]], [T.base1[0], y, T.base1[1]]]);
        });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: GRASS_STYLE.color, side: THREE.DoubleSide })); m.name = 'grass-teeth';
        g.add(m, lineSegs(rim, GRASS_STYLE.edge, 'grass-teeth-rim'));
        teethN = teeth.length;
      },
      update() {},
      dispose,
      get count() { return teethN; },
    };
  },

  langcapsule(host) {
    const { g, clear, dispose } = groupLayer(host, 'p4c-lang-capsule');
    const period = measuredDwells().medianSeconds, S = 3 / 154;
    let state = initState(0), T = 0, bar = null, sprite = null, canvas = null, ready = false;
    const toWorld = ([x, y]) => [(x - 77) * S, -(y - 13) * S, 0];
    const drawLabel = () => {
      const L = capsuleLayout(labelOf(state));
      const p = bar.geometry.attributes.position;
      const [x0, y0] = toWorld([L.text.x0, L.h / 2 - 2]), [x1, y1] = toWorld([L.text.x1, L.h / 2 + 2]);
      p.array.set([x0, y0, 0.002, x1, y0, 0.002, x1, y1, 0.002, x0, y0, 0.002, x1, y1, 0.002, x0, y1, 0.002]); p.needsUpdate = true;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = CAPSULE_COLORS.ink;
        ctx.font = `${L.text.px * 4}px ui-monospace, Menlo, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(labelOf(state), canvas.width / 2, canvas.height / 2); sprite.material.map.needsUpdate = true;
      }
    };
    return {
      refresh(w) {
        clear(); state = initState(0); T = 0; ready = false; bar = sprite = canvas = null;
        const a = capsuleAnchor(w); if (a.id < 0) return;
        const c = cellsOf(w)[a.id], L = capsuleLayout(labelOf(state));
        const holder = new THREE.Group(); holder.name = 'lang-capsule'; holder.position.set(c.cx, a.top * Lh(host) + 1.2, c.cz);
        const fill = [];
        for (let i = 1; i < L.outline.length - 1; i++) fill.push(...toWorld(L.outline[0]), ...toWorld(L.outline[i]), ...toWorld(L.outline[i + 1]));
        const mk = (pos, color, name, Ctor = THREE.Mesh) => {
          const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          const m = new Ctor(geo, Ctor === THREE.Mesh ? new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }) : new THREE.LineBasicMaterial({ color })); m.name = name; return m;
        };
        const arrows = [...L.leftArrow, ...L.rightArrow].flatMap((p) => { const v = toWorld(p); v[2] = 0.003; return v; });
        bar = mk(new Array(18).fill(0), CAPSULE_COLORS.ink, 'capsule-text-bar');
        holder.add(mk(fill, CAPSULE_COLORS.fill, 'capsule-fill'), mk(L.outline.flatMap(toWorld), CAPSULE_COLORS.frame, 'capsule-outline', THREE.LineLoop), mk(arrows, CAPSULE_COLORS.ink, 'capsule-arrows'), bar);
        if (typeof document !== 'undefined' && document.createElement) {
          canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 64;
          if (canvas.getContext?.('2d')) {
            sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false }));
            sprite.name = 'capsule-label'; sprite.scale.set(110 * S * 1.1, 110 * S * 1.1 / 8, 1); sprite.position.set(0, 0, 0.01); holder.add(sprite);
          } else canvas = null;
        }
        g.add(holder); ready = true; drawLabel();
      },
      update(dt = 1 / 60) {
        if (!ready) return;
        const before = Math.floor(T / period + 1e-9); T += dt;
        const steps = Math.floor(T / period + 1e-9) - before;
        if (steps > 0) { state = reduce(state, { type: 'set', index: state.index + steps }); drawLabel(); }
      },
      dispose,
      get count() { return ready ? 1 : 0; },
      get label() { return ready ? labelOf(state) : null; },
      get languages() { return CAPSULE_LANGS.length; },
    };
  },
};
