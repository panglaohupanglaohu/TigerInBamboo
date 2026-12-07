/**
 * r61-layers.js — 第 61 批显示层工厂（主线程，可 import three）。
 * 把 REACode 234fee3ab 新增的画布模块（像素量测 + 纯函数）投到共享三维世界：落点用 r61.js 的选址纯函数，
 * 尺寸 / 颜色 / 比例全部取模块里的 MEASURED / FIELD / PATCH / LH 常数，不另造数。
 *   butterflyflock   life/butterfly-flock.js（REACode scene.js 版蝴蝶群）
 *   towercrown       build/tower-crown.js crownProfile + merlons → 局部最高建筑柱顶
 *   terraceslabs     build/terrace-wall.js scatterSlabs → 台面靠边深色石板（L79 < 墙 L125）
 *   fieldstripes     terrain/field-stripes.js buildStripes → 田块内部人字暗条
 *   groundpatches    terrain/ground-patches.js buildPatches → 院子 / 街边色斑薄片
 *   lighthousetower  build/lighthouse-tower.js LH → lighthouseSite 选址立红白四节塔
 */
import * as THREE from 'three';
import { ButterflyFlock } from '../life/butterfly-flock.js';
import { buildCellIndex } from '../core/spatial.js';
import { crownProfile, merlons, MEASURED as CROWN } from '../build/tower-crown.js';
import { scatterSlabs, MEASURED as WALL } from '../build/terrace-wall.js';
import { buildStripes, strokeColor, FIELD } from '../terrain/field-stripes.js';
import { buildPatches, PATCH } from '../terrain/ground-patches.js';
import { LH } from '../build/lighthouse-tower.js';
import { top } from './ops.js';
import { towerTops, terraceEdges, fieldCells, yardCells, lighthouseSite } from './r61.js';

const Lh = (host) => host.levelHeight ?? 0.5;
// 实测色是 sRGB 0–255；与其他层一致按 sRGB 转进工作色空间（直接当线性值会偏浅）
const rgb = (c) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const setT = (mesh, i, x, y, z, sx, sy, sz, ry = 0) => {
  _q.setFromEuler(_e.set(0, ry, 0)); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); mesh.setMatrixAt(i, _m);
};
function groupLayer(host, name) {
  const g = new THREE.Group(); g.name = name; host.scene.add(g);
  const clear = () => { for (const o of [...g.children]) { g.remove(o); o.geometry?.dispose?.(); o.material?.dispose?.(); } };
  return { g, clear, dispose: () => { clear(); host.scene.remove(g); } };
}
/** 格的外接框（世界 xz）与"半径"（格心到角点的平均距离）。 */
const cellBox = (c) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, r = 0;
  for (const p of c.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); r += Math.hypot(p.x - c.cx, p.z - c.cz); }
  return { x0, x1, z0, z1, r: r / c.pts.length };
};
/** 点在凸格内（叉积同号）。 */
const inCell = (c, x, z) => {
  let pos = 0, neg = 0;
  for (let i = 0; i < c.pts.length; i++) {
    const a = c.pts[i], b = c.pts[(i + 1) % c.pts.length];
    const cr = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    if (cr > 0) pos++; else if (cr < 0) neg++;
  }
  return !(pos && neg);
};
/** 一批扁盒子（InstancedMesh）：items = [{x,y,z,sx,sy,sz,ry,color}]。 */
function boxes(items, mat) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, items.length));
  m.count = items.length; m.frustumCulled = false;
  items.forEach((b, i) => { setT(m, i, b.x, b.y, b.z, b.sx, b.sy, b.sz, b.ry || 0); if (b.color) m.setColorAt(i, b.color); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}
/** 画布 px → 世界：以格宽 2r 对应画布量测的参照宽 refPx。 */
const pxToWorld = (c, refPx) => (2 * cellBox(c).r) / refPx;

export const FACTORIES = {
  butterflyflock(host) {
    let f = null;
    const drop = () => { if (!f) return; f.dispose(); host.scene.remove(f.group); f = null; };
    return {
      refresh(w) {
        drop();
        f = new ButterflyFlock({ scene: host.scene, levelHeight: Lh(host) });
        f.refresh(w, w.grid, host.world === w && host.index ? host.index : buildCellIndex(w.grid));
      },
      update(dt = 1 / 60) { f?.update(dt); },
      dispose: drop,
      get count() { return f ? f.mesh.count : 0; },
    };
  },

  // 塔冠：塔身宽 = 格宽 × 0.85（MEASURED.shaftW 85 对 100 的格），剖面逐级叠盒子，顶面一圈垛口
  towercrown(host) {
    const L = groupLayer(host, 'r61-towercrown');
    let n = 0;
    return {
      refresh(w) {
        L.clear(); n = 0;
        const items = [], stone = rgb([226, 220, 208]), dark = rgb([180, 172, 160]);
        for (const id of towerTops(w)) {
          const c = w.grid.cells[id], k = pxToWorld(c, 100), shaft = CROWN.shaftW * k;
          let y = top(w, id) * Lh(host);
          for (const s of crownProfile(shaft)) {
            const wd = shaft + 2 * s.dw;
            items.push({ x: c.cx, y: y + s.dh / 2, z: c.cz, sx: wd, sy: s.dh, sz: wd, color: s.name === 'eave' ? dark : stone });
            y += s.dh;
          }
          const topW = shaft + 2 * crownProfile(shaft).at(-1).dw;
          for (const m of merlons(topW, CROWN.merlonPitch * k, CROWN.merlonH * k)) {
            for (const side of [-1, 1]) {
              items.push({ x: c.cx + m.cx, y: y + m.h / 2, z: c.cz + side * (topW / 2 - m.w / 2), sx: m.w, sy: m.h, sz: m.w, color: stone });
              items.push({ x: c.cx + side * (topW / 2 - m.w / 2), y: y + m.h / 2, z: c.cz + m.cx, sx: m.w, sy: m.h, sz: m.w, color: stone });
            }
          }
          n++;
        }
        if (items.length) L.g.add(boxes(items, new THREE.MeshLambertMaterial({ color: 0xffffff })));
      },
      update() {},
      dispose: L.dispose,
      get count() { return n; },
    };
  },

  // 深色散石板：格宽 ≈ 画布 houseW 190px；石板颜色取实测 slab rgb(72,77,90)
  terraceslabs(host) {
    const L = groupLayer(host, 'r61-terraceslabs');
    let n = 0;
    return {
      refresh(w) {
        L.clear();
        const items = [], col = rgb(WALL.rgb.slab);
        for (const id of terraceEdges(w)) {
          const c = w.grid.cells[id], b = cellBox(c), k = pxToWorld(c, WALL.houseW);
          const reg = { x0: b.x0 / k, x1: b.x1 / k, y0: b.z0 / k, y1: b.z1 / k };
          const y = top(w, id) * Lh(host) + 0.006;
          for (const s of scatterSlabs(reg, { count: 4, seed: 7 + id })) {
            const x = s.x * k, z = s.y * k;
            if (!inCell(c, x, z)) continue;
            items.push({ x, y, z, sx: s.len * k, sy: 0.012, sz: s.wid * k, ry: -s.yaw, color: col });
          }
        }
        n = items.length;
        if (n) L.g.add(boxes(items, new THREE.MeshLambertMaterial({ color: 0xffffff })));
      },
      update() {},
      dispose: L.dispose,
      get count() { return n; },
    };
  },

  // 田地人字纹（glyph 模式，lab 最终采用）：格宽对应 2.5 个字形宽（FIELD.sx 54px），暗条色 = base × darken
  fieldstripes(host) {
    const L = groupLayer(host, 'r61-fieldstripes');
    let n = 0;
    return {
      refresh(w) {
        L.clear();
        const items = [], col = rgb(strokeColor(FIELD.base, FIELD.darken));
        for (const id of fieldCells(w)) {
          const c = w.grid.cells[id], b = cellBox(c), k = pxToWorld(c, FIELD.sx * 2.5);
          const { strokes } = buildStripes({ x0: b.x0 / k, y0: b.z0 / k, x1: b.x1 / k, y1: b.z1 / k }, { seed: 11 + id, mode: 'glyph' });
          const y = top(w, id) * Lh(host) + 0.005;
          for (const s of strokes) {
            const x = s.cx * k, z = s.cy * k;
            if (!inCell(c, x, z)) continue;
            items.push({ x, y, z, sx: s.l * k, sy: 0.008, sz: s.w * k, ry: -s.a, color: col });
          }
        }
        n = items.length;
        if (n) L.g.add(boxes(items, new THREE.MeshLambertMaterial({ color: 0xffffff })));
      },
      update() {},
      dispose: L.dispose,
      get count() { return n; },
    };
  },

  // 色斑薄片：Voronoi 单元扇形三角化，各单元向单元心缩 seamW/cell 留出细缝（缝 = 下面的地色）
  groundpatches(host) {
    const L = groupLayer(host, 'r61-groundpatches');
    let n = 0;
    return {
      refresh(w) {
        L.clear(); n = 0;
        const pos = [], col = [];
        for (const id of yardCells(w)) {
          const c = w.grid.cells[id], b = cellBox(c), k = pxToWorld(c, PATCH.cell * 3);
          const y = top(w, id) * Lh(host) + 0.004;
          const shrink = 1 - (PATCH.seamW * 2) / PATCH.cell;
          for (const p of buildPatches({ x0: b.x0 / k, y0: b.z0 / k, x1: b.x1 / k, y1: b.z1 / k }, { seed: 5 + id })) {
            if (!inCell(c, p.cx * k, p.cy * k)) continue;
            const pts = p.poly.map((q) => [(p.cx + (q.x - p.cx) * shrink) * k, (p.cy + (q.y - p.cy) * shrink) * k]);
            const cc = p.color.map((v) => v / 255);
            for (let i = 1; i + 1 < pts.length; i++) {
              for (const q of [pts[0], pts[i + 1], pts[i]]) { pos.push(q[0], y, q[1]); col.push(...cc); }
            }
            n++;
          }
        }
        if (!pos.length) return;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
        m.frustumCulled = false;
        L.g.add(m);
      },
      update() {},
      dispose: L.dispose,
      get count() { return n; },
    };
  },

  // 灯塔：塔宽 = 格宽 × 0.45，塔高 = 宽 × (towerH/towerW ≈ 8.9) × 0.5（三维里减半免得刺穿镜头）；4 节红白、灯室 1.57×、橙锥顶
  lighthousetower(host) {
    const L = groupLayer(host, 'r61-lighthousetower');
    let site = -1;
    return {
      refresh(w) {
        L.clear();
        site = lighthouseSite(w);
        if (site < 0) return;
        const c = w.grid.cells[site], r = cellBox(c).r;
        const tw = r * 0.9, th = tw * (LH.towerH / LH.towerW) * 0.5, seg = th / LH.segs;
        let y = top(w, site) * Lh(host);
        const mat = (cc) => new THREE.MeshLambertMaterial({ color: rgb(cc) });
        for (let i = 0; i < LH.segs; i++) {
          const k = 1 - 0.05 * i;
          const m = new THREE.Mesh(new THREE.CylinderGeometry(tw / 2 * (k - 0.05), tw / 2 * k, seg, 16), mat(i % 2 ? LH.white : LH.wall));
          m.position.set(c.cx, y + seg / 2, c.cz); L.g.add(m); y += seg;
        }
        const lh = th * LH.lampH, lw = tw * LH.lampW * 0.5;
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(lw / 2, lw / 2, lh, 16), mat(LH.glass));
        lamp.position.set(c.cx, y + lh / 2, c.cz); L.g.add(lamp); y += lh;
        const ch = th * LH.coneH * 2;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(lw * 0.62, ch, 16), mat(LH.cone));
        cone.position.set(c.cx, y + ch / 2, c.cz); L.g.add(cone);
      },
      update() {},
      dispose: L.dispose,
      get count() { return site >= 0 ? 1 : 0; },
    };
  },
};
