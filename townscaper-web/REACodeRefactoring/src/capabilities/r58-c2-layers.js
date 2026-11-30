/**
 * r58-c2-layers.js — 第 58 批 c2 组显示层工厂（主线程，可 import three）。
 * FACTORIES[name](host) → { refresh(world), update(dt), dispose(), count }
 *
 *   birds         屋脊海鸥（life/birds.js = 原版 src/birds.js，1244892370392489989）：场景里有 WorldMesh 就用它的屋顶顶点，
 *                 否则按 World 造最小屋顶几何（ridgeGeometryFromWorld）找栖位
 *   grass-cards   沿边草卡（core/grass-cards.js = 原版 src/grasscards.js，1590669875869286400 / 1707490274425884929）：
 *                 实例化双面卡，逐卡视角 alpha（地板 0.22）+ 风摆
 *   loop-support  悬空块支撑（build/loop-support.js = 原版 src/looptown.js，1313837640366596096）：
 *                 空心环在最低层下方画绿环底，非环悬空块画红色细腿到地面
 */
import * as THREE from 'three';
import { Birds, ridgeGeometryFromWorld } from '../life/birds.js';
import { placeCards, swayAngle } from '../core/grass-cards.js';
import { analyse } from '../build/loop-support.js';
import { buildCellIndex } from '../core/spatial.js';
import { topIsBuilt } from './ops.js';
import { townView } from './r58-c2.js';

const Lh = (host) => host.levelHeight ?? 0.5;
/** 场景里的世界网格（WorldMesh 的几何带 aEdge 属性）。 */
const findLand = (host) => { let g = null; host.scene.traverse((o) => { if (!g && o.isMesh && o.geometry?.getAttribute?.('aEdge')) g = o; }); return g; };
/** 相机水平视线（没有相机时用原版 alivelab 的固定方位 0.7）。 */
const camDir = (host) => {
  if (host.camera) { const d = new THREE.Vector3(); host.camera.getWorldDirection(d); const l = Math.hypot(d.x, d.z); if (l > 1e-6) return { x: d.x / l, z: d.z / l }; }
  return { x: Math.cos(0.7), z: Math.sin(0.7) };
};

export const FACTORIES = {
  birds(host) {
    const water = host.waterUniform || { value: new THREE.Color('#8fd0d0') };
    let b = null;
    const drop = () => { if (!b) return; host.scene.remove(b.group); b.dispose(); b = null; };
    return {
      refresh(w) {
        drop();
        b = new Birds({ scene: host.scene, town: w, grid: w.grid, index: host.world === w && host.index ? host.index : buildCellIndex(w.grid), levelHeight: Lh(host), water });
        const land = findLand(host);
        const geo = land ? land.geometry : ridgeGeometryFromWorld(w, { levelHeight: Lh(host) });
        b.refresh(geo);
        if (!land) geo.dispose();
      },
      update(dt = 1 / 60) { b?.update(dt); },
      dispose: drop,
      get count() { return b ? b.birds.length : 0; },
    };
  },

  'grass-cards'(host) {
    let mesh = null, cards = [], alpha = null, t = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s = new THREE.Vector3();
    const drop = () => { if (!mesh) return; host.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; cards = []; };
    const place = () => {
      for (let i = 0; i < cards.length; i++) {
        const c = cards[i], k = c.kind === 'shrub' ? c.scale : 1;
        // PlaneGeometry 法线 +Z；绕 Y 转 π/2−rot 后法线 = (cos rot, 0, sin rot)，与 viewAlpha 的卡片法线同口径
        e.set(swayAngle(c, t), Math.PI / 2 - c.rot, 0);
        q.setFromEuler(e); p.set(c.x, c.y, c.z); s.set(c.w * k, c.h * k, 1);
        mesh.setMatrixAt(i, m4.compose(p, q, s));
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    const fade = () => {
      const d = camDir(host);
      for (let i = 0; i < cards.length; i++) {
        const nx = Math.cos(cards[i].rot), nz = Math.sin(cards[i].rot);
        alpha.array[i] = 0.22 + 0.78 * Math.min(1, Math.abs(nx * d.x + nz * d.z) * 1.6);
      }
      alpha.needsUpdate = true;
    };
    return {
      refresh(w) {
        drop();
        cards = placeCards(townView(w), w.grid, { levelHeight: Lh(host) }).cards.filter((c) => !topIsBuilt(w, c.cell));
        if (!cards.length) return;
        const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
        alpha = new THREE.InstancedBufferAttribute(new Float32Array(cards.length).fill(1), 1).setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('aAlpha', alpha);
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, depthWrite: false });
        mat.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAlpha;\nvarying float vAlpha;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = aAlpha;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlpha;')
            .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vAlpha;');
        };
        mesh = new THREE.InstancedMesh(geo, mat, cards.length);
        mesh.name = 'grass-cards-layer';
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        const blade = new THREE.Color('#9fca6a'), shrub = new THREE.Color('#6f9e4c'), col = new THREE.Color();
        cards.forEach((c, i) => mesh.setColorAt(i, col.copy(c.kind === 'shrub' ? shrub : blade).offsetHSL(0, 0, (c.uv[0] - 0.5) * 0.08)));
        place(); fade();
        host.scene.add(mesh);
      },
      update(dt = 1 / 60) { if (!mesh) return; t += dt; place(); fade(); },
      dispose: drop,
      get count() { return cards.length; },
    };
  },

  'loop-support'(host) {
    const group = new THREE.Group(); group.name = 'loop-support-layer';
    host.scene.add(group);
    let n = 0;
    const clear = () => { for (const o of [...group.children]) { group.remove(o); o.geometry.dispose(); o.material.dispose(); } n = 0; };
    return {
      refresh(w) {
        clear();
        const L = Lh(host), cells = w.grid.cells;
        const res = analyse(townView(w), w.grid, { loopRule: true, maxLevel: 11, withMembers: true });
        const loops = [], legs = [];
        for (const f of res.floating) {
          if (f.cyclic) for (const id of f.feet) loops.push({ c: cells[id], y: (f.lowest - 1) * L - 0.01 });
          else for (const id of f.feet) legs.push({ c: cells[id], h: (f.lowest - 1) * L });
        }
        if (loops.length) {
          const pos = [];
          for (const { c, y } of loops) { const P = c.pts; for (let i = 1; i + 1 < P.length; i++) pos.push(P[0].x, y, P[0].z, P[i].x, y, P[i].z, P[i + 1].x, y, P[i + 1].z); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#5fbf6a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })));
        }
        if (legs.length) {
          const g = new THREE.BoxGeometry(0.07, 1, 0.07).translate(0, 0.5, 0);
          const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#d0453a' }), legs.length);
          const m4 = new THREE.Matrix4();
          legs.forEach(({ c, h }, i) => m.setMatrixAt(i, m4.makeScale(1, Math.max(h, 0.01), 1).setPosition(c.cx, 0, c.cz)));
          group.add(m);
        }
        n = loops.length + legs.length;
      },
      update() {},
      dispose() { clear(); host.scene.remove(group); },
      get count() { return n; },
    };
  },
};
