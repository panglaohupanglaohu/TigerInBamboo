/**
 * r57-grid-layers.js — grid 组 8 个显示层的 three.js 实现（主线程）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), get count }
 * host：{ scene, world, index, levelHeight, uTime, uNight, camera?, chimneys() }；全部只读 World。
 */
import * as THREE from 'three';
import { worldModules, mergeGeometries, toBufferGeometry, wireSegments } from '../core/meshmerge.js';
import { censusWorld, maskLabel } from '../build/module-census.js';
import { occMaskFromWorld } from '../core/occmask.js';
import { worldDualNets, faceNormal, shadeColor } from '../core/quadmc.js';
import { buildSphereGrid, displace, worldHeightFn, heightColor } from '../sphere/quadsphere.js';
import { makeAtlasData, slotUV, TextureSlots, worldSlots, FILM_ATLAS } from '../core/texture-slots.js';
import { worldVoxEdges } from '../render/voxdebug.js';
import { buildFilmVolume, worldVolumeColors } from '../core/palette-author.js';

const LH = (host) => host.levelHeight ?? 0.5;
const _c = new THREE.Color();
/** 0..255 的 sRGB → 渲染用线性 [r,g,b]（顶点色不经色彩管理，直接 /255 会发白）。 */
const lin = (rgb) => { _c.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace); return [_c.r, _c.g, _c.b]; };
const topOf = (m) => (m ? 32 - Math.clz32(m) : 0);

/** 一组 three 对象的公共收尾：清空 / 加入 / 释放。 */
function holder(host, name) {
  const group = new THREE.Group(); group.name = name; host.scene.add(group);
  const clear = () => { for (const o of [...group.children]) { group.remove(o); o.geometry?.dispose(); if (o.material && !o.userData.keepMat) o.material.dispose(); } };
  return { group, clear, dispose: () => { clear(); host.scene.remove(group); } };
}

const lineGeo = (flat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); return g; };
const pairsGeo = (pairs) => { const f = new Float32Array(pairs.length * 6); pairs.forEach(([a, b], i) => { f.set(a, i * 6); f.set(b, i * 6 + 3); }); return lineGeo(f); };

/** 每格顶面多边形扇形（略抬高），顶点色 color(c) → [r,g,b] 0..255；返回 Mesh 或 null。 */
function topFans(world, L, pick, lift = 0.02) {
  const P = [], C = [];
  for (const c of world.grid.cells) {
    const r = pick(c); if (!r) continue;
    const { y, rgb } = r, col = lin(rgb), n = c.pts.length;
    for (let i = 0; i < n; i++) {
      const a = c.pts[i], b = c.pts[(i + 1) % n];
      P.push(c.cx, y + lift, c.cz, b.x, y + lift, b.z, a.x, y + lift, a.z);
      C.push(...col, ...col, ...col);
    }
  }
  if (!P.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.renderOrder = 2;
  return mesh;
}

const CENSUS_COLORS = { '独格': [230, 60, 60], '尽头': [240, 160, 40], '拐角': [240, 230, 70], '直通 N-S': [90, 200, 90], '直通 E-W': [60, 170, 200], 'T 字': [90, 110, 230], '四通': [200, 90, 220] };

export const FACTORIES = {
  // 自写网格合并（1401145625572425728）：一格一层一个模块 → 一张网格 + 白色三角线框
  meshmerge(host) {
    const h = holder(host, 'r57-meshmerge');
    let n = 0, stats = null;
    return {
      refresh(world = host.world) {
        h.clear();
        const mods = worldModules(world, { L: LH(host) }); n = mods.length;
        if (!n) { stats = null; return; }
        const merged = mergeGeometries(mods);
        stats = { modules: n, verts: merged.position.length / 3, tris: merged.index.length / 3, drawCalls: [n, 1] };
        const mesh = new THREE.Mesh(toBufferGeometry(THREE, merged), new THREE.MeshLambertMaterial({ color: 0xe8e3d6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
        mesh.userData.stats = stats;
        const wire = new THREE.LineSegments(lineGeo(wireSegments(merged)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
        wire.renderOrder = 3;
        h.group.add(mesh, wire);
      },
      update() {},
      dispose: h.dispose,
      get stats() { return stats; },
      get count() { return n; },
    };
  },

  // 模块情况普查（1189109278361165825）：每格建筑顶按 4 邻掩码类分色
  modulecensus(host) {
    const h = holder(host, 'r57-modulecensus');
    let n = 0, info = null;
    return {
      refresh(world = host.world) {
        h.clear();
        const r = censusWorld(world); const L = LH(host);
        info = { pieces: r.pieces, pieceCases: r.pieceCases, fourNbrOrbits: r.fourNbrOrbits, nonQuad: r.nonQuad, labels: {} };
        n = 0;
        const mesh = topFans(world, L, (c) => {
          const t = topOf(world.solid[c.id] & ~world.rock[c.id]);
          if (!t) return null;
          const mask = r.pieceMask.get(c.id * 64 + t); if (mask == null) return null;
          const lab = maskLabel(mask); info.labels[lab] = (info.labels[lab] || 0) + 1; n++;
          return { y: topOf(world.solid[c.id]) * L, rgb: CENSUS_COLORS[lab] || [200, 200, 200] };
        });
        if (mesh) h.group.add(mesh);
      },
      update() {},
      dispose: h.dispose,
      get info() { return info; },
      get count() { return n; },
    };
  },

  // 占据位集（794993371261665280）：白色粗格线框盒 + 黄色可放位小方片
  occmask(host) {
    const h = holder(host, 'r57-occmask');
    let n = 0;
    return {
      refresh(world = host.world) {
        h.clear();
        const L = LH(host), step = 0.5;
        const { mask, origin: [x0, z0] } = occMaskFromWorld(world, { step, L });
        const s = mask.coarse, box = [];
        for (const { i, j, k } of mask.coarseCells()) {
          const xa = x0 + (i * s - 0.5) * step, xb = xa + s * step, ya = j * s * L, yb = ya + s * L, za = z0 + (k * s - 0.5) * step, zb = za + s * step;
          const v = [[xa, ya, za], [xb, ya, za], [xb, ya, zb], [xa, ya, zb], [xa, yb, za], [xb, yb, za], [xb, yb, zb], [xa, yb, zb]];
          for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) box.push(...v[a], ...v[b]);
        }
        if (box.length) h.group.add(new THREE.LineSegments(lineGeo(box), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })));
        const free = mask.placeableCells(6000), q = step * 0.3, P = [];
        for (const { i, j, k } of free) {
          const x = x0 + i * step, y = j * L + 0.02, z = z0 + k * step;
          P.push(x - q, y, z - q, x + q, y, z + q, x + q, y, z - q, x - q, y, z - q, x - q, y, z + q, x + q, y, z + q);
        }
        if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf5d020, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }))); }
        n = mask.cn;
      },
      update() {},
      dispose: h.dispose,
      get count() { return n; },
    };
  },

  // 四边形格 surface nets（1163836000688365571）：红色平面着色、4 档量化
  // 第 58 批：改用格角对偶网（worldDualNets）——三角格 / 3 价格角也出面，网格封闭且绕向一致（外法线）
  quadmc(host) {
    const h = holder(host, 'r57-quadmc');
    let n = 0, stats = null;
    return {
      refresh(world = host.world) {
        h.clear();
        const { verts, tris, stats: st } = worldDualNets(world, { L: LH(host) });
        stats = st;
        n = tris.length;
        if (!n) return;
        const P = new Float32Array(n * 9), C = new Float32Array(n * 9);
        tris.forEach(([a, b, c], t) => {
          const A = verts[a], B = verts[b], Cc = verts[c];
          P.set(A, t * 9); P.set(B, t * 9 + 3); P.set(Cc, t * 9 + 6);
          const w = faceNormal(A, B, Cc), q = [w[0], w[2], w[1]];          // 世界 y 竖直 → quadmc 的 z 竖直
          const col = lin(shadeColor([222, 42, 38], q));   // 绕向一致 → 外法线直接打光
          for (let k = 0; k < 3; k++) C.set(col, t * 9 + k * 3);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(P, 3));
        g.setAttribute('color', new THREE.BufferAttribute(C, 3));
        h.group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
      },
      update() {},
      dispose: h.dispose,
      get count() { return n; },
      get stats() { return stats; },
    };
  },

  // 立方球（1768627849529893109）：岛贴到北半球，悬在岛旁慢转
  quadsphere(host) {
    const h = holder(host, 'r57-quadsphere');
    let n = 0, mesh = null;
    return {
      refresh(world = host.world) {
        h.clear(); mesh = null;
        const cells = world.grid.cells; if (!cells.length) { n = 0; return; }
        let cx = 0, cz = 0, R = 0, top = 1;
        for (const c of cells) { cx += c.cx; cz += c.cz; top = Math.max(top, topOf(world.solid[c.id])); }
        cx /= cells.length; cz /= cells.length;
        for (const c of cells) R = Math.max(R, Math.hypot(c.cx - cx, c.cz - cz));
        const quads = displace(buildSphereGrid({ n: 24 }), worldHeightFn(world, { index: host.index }));
        n = quads.length;
        const P = [], C = [];
        for (const q of quads) {
          const col = lin(heightColor(q.height)), [a, b, c, d] = q.corners;
          P.push(...a, ...b, ...c, ...a, ...c, ...d);
          for (let k = 0; k < 6; k++) C.push(...col);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        g.computeVertexNormals();
        mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
        const r = Math.max(1, R * 0.22);
        mesh.scale.setScalar(r);
        mesh.position.set(cx + R * 1.45, top * LH(host) * 0.5 + r * 1.2, cz);   // 悬在岛旁，不挡岛
        mesh.rotation.x = 0.5;                                                   // 北极（岛）朝斜上方，环绕相机看得到
        h.group.add(mesh);
      },
      update(dt = 0) { if (mesh) mesh.rotateY(dt * 0.2); },
      dispose: h.dispose,
      get count() { return n; },
    };
  },

  // 图集槽位换贴图（1430227487376781317）：几何只建一次，swap() 只换像素
  textureslots(host) {
    const h = holder(host, 'r57-textureslots');
    // 第 58 批：按片中实测布局（128 纹素图集 / 32 纹素块，1430227487376781317）
    const atlases = { default: makeAtlasData('default', { layout: FILM_ATLAS }), mod: makeAtlasData('mod', { layout: FILM_ATLAS }) };
    const slots = new TextureSlots(atlases.default);
    const tex = new THREE.DataTexture(new Uint8Array(atlases.default.data.buffer.slice(0)), atlases.default.width, atlases.default.height, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter; tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    let n = 0, kind = 'default', world0 = null;
    const build = (world) => {
      h.clear();
      const L = LH(host), { faces } = worldSlots(world), cells = world.grid.cells, P = [], U = [];
      const solidAt = (id, lv) => id >= 0 && ((world.solid[id] >> (lv - 1)) & 1) === 1;
      for (const f of faces) {
        const c = cells[f.id], [u0, v0, u1, v1] = slotUV(f.slot, FILM_ATLAS), np = c.pts.length;
        const iu = (u1 - u0) * 0.06, iv = (v1 - v0) * 0.06;           // 内缩防止相邻槽渗色
        const a0 = u0 + iu, a1 = u1 - iu, b0 = v0 + iv, b1 = v1 - iv;
        if (f.side === 'top') {
          const y = f.lv * L;
          for (let i = 0; i < np; i++) { const p = c.pts[i], q = c.pts[(i + 1) % np]; P.push(c.cx, y, c.cz, q.x, y, q.z, p.x, y, p.z); U.push((a0 + a1) / 2, (b0 + b1) / 2, a1, b0, a0, b0); }
        } else {
          const y0 = (f.lv - 1) * L, y1 = f.lv * L;
          for (let i = 0; i < np; i++) {
            if (solidAt(c.edgeNeighbors[i], f.lv)) continue;
            const p = c.pts[i], q = c.pts[(i + 1) % np];
            P.push(p.x, y0, p.z, q.x, y0, q.z, q.x, y1, q.z, p.x, y0, p.z, q.x, y1, q.z, p.x, y1, p.z);
            U.push(a0, b1, a1, b1, a1, b0, a0, b1, a1, b0, a0, b0);
          }
        }
      }
      n = faces.length;
      if (!P.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      const mesh = new THREE.Mesh(g, mat); mesh.userData.keepMat = true;
      h.group.add(mesh);
      slots.buildGeometry();
    };
    return {
      refresh(world = host.world) { world0 = world; build(world); },
      /** 换图集：只改纹理像素，几何不重建（geometryBuilds 不变）。 */
      swap(next = kind === 'default' ? 'mod' : 'default') {
        kind = next; const a = atlases[kind];
        slots.setAtlas(a, { dirty: kind === 'mod' ? ['stone', 'plaster'] : undefined });
        tex.image.data.set(a.data); tex.needsUpdate = true;
        return kind;
      },
      update() {},
      dispose: () => { h.dispose(); mat.dispose(); tex.dispose(); },
      get kind() { return kind; },
      get stats() { return slots.stats; },
      get world() { return world0; },
      get count() { return n; },
      get layout() { return FILM_ATLAS; },
    };
  },

  // 体素调试线框（1151152046055272449）：暗格 alpha 0.19 + 亮面 #f2f2f2
  voxdebug(host) {
    const h = holder(host, 'r57-voxdebug');
    let n = 0;
    return {
      refresh(world = host.world) {
        h.clear();
        const { lattice, surface } = worldVoxEdges(world, { L: LH(host) });
        n = lattice.length + surface.length;
        const lift = (pairs, d) => pairs.map(([a, b]) => [[a[0], a[1] + d, a[2]], [b[0], b[1] + d, b[2]]]);
        if (lattice.length) h.group.add(new THREE.LineSegments(pairsGeo(lift(lattice, 0.01)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.19, depthWrite: false })));
        if (surface.length) { const s = new THREE.LineSegments(pairsGeo(lift(surface, 0.005)), new THREE.LineBasicMaterial({ color: 0xf2f2f2 })); s.renderOrder = 3; h.group.add(s); }
      },
      update() {},
      dispose: h.dispose,
      get count() { return n; },
    };
  },

  // 调色板体积（1712088611934371876）：建筑顶按位置 / 高度从体积取色
  paletteauthor(host) {
    const h = holder(host, 'r57-paletteauthor');
    let vol = buildFilmVolume(), n = 0, last = host.world;
    return {
      /** 换抖动种子（同一组角标），重新取色。 */
      setSeed(seed) { vol = buildFilmVolume({ seed }); this.refresh(last); },
      refresh(world = host.world) {
        h.clear(); last = world;
        const cols = worldVolumeColors(world, vol); n = cols.size;
        const L = LH(host);
        const mesh = topFans(world, L, (c) => (cols.has(c.id) ? { y: topOf(world.solid[c.id]) * L, rgb: cols.get(c.id) } : null));
        if (mesh) h.group.add(mesh);
      },
      update() {},
      dispose: h.dispose,
      get count() { return n; },
    };
  },
};
