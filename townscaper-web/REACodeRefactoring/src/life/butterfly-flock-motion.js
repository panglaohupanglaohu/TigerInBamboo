// butterfly-flock-motion.js —「先静后动」动层：3D 蝴蝶群（原版 REACode src/butterflyflock.js）里随时间推进的部分。
//   实例化簇（每帧写矩阵）、按静层范围补齐蝴蝶并把落在水上的落点换到屋顶、每帧推进 Butterfly 并贴高度场、群体统计。
//   只读静层 butterfly-flock-still.js 给的冻结套件与场（bounds / heightAt / spots）；行为代码逐字保留，this → st。

import * as THREE from 'three';
import { Butterfly } from './butterfly-orbit.js';
import { BFLY3D } from './butterfly-flock-still.js';

/** 静层套件 → 实例化簇（动态写矩阵；半透明白点，画晚一点免得被叶片切掉） */
export function createFlockMesh(kit, count) {
  const mesh = new THREE.InstancedMesh(kit.geometry, kit.material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 3;
  return mesh;
}

/** 城镇变了：蝴蝶留在原地，按新场补齐数量，落点不合法的换到屋顶，再 clamp 回新范围 */
export function seedFlock(st, field) {
  const b = field.bounds;
  while (st.flies.length < st.count) {
    const x = b.x0 + st.rand() * (b.x1 - b.x0);
    const z = b.z0 + st.rand() * (b.z1 - b.z0);
    // 用同一个 rand 喂 Butterfly：群体一致度才能复现（换 Math.random 每次跑都不一样）
    st.flies.push(new Butterfly(x, z, st.rand, BFLY3D));
  }
  // 蝴蝶的落点会漂到水上，那不是一个能落的地方 —— 遇到就按原文
  // "drift by randomly switching that spot" 重新挑一个。
  const spots = field.spots;
  for (const f of st.flies) {
    if (field.heightAt(f.spot[0], f.spot[1]) <= 0 && spots.length) {
      const s = spots[(st.rand() * spots.length) | 0];
      f.spot[0] = s[0]; f.spot[1] = s[1];
    }
    f.spot[0] = Math.max(b.x0, Math.min(b.x1, f.spot[0]));
    f.spot[1] = Math.max(b.z0, Math.min(b.z1, f.spot[1]));
  }
}

export function stepFlock(st, dt) {
  if (!st.flies.length) return;
  dt = Math.min(dt, 0.05);
  st.time += dt;
  const b = st.bounds;
  // Butterfly 的 bounds 用 (x0,x1,y0,y1) —— y 是**俯视平面的第二根轴**，不是高度。
  // 直接丢 {x0,x1,z0,z1} 进去，bounds.y0/y1 是 undefined → clamp() 返回 NaN，
  // 然后 spot/pos 全变 NaN、实例矩阵是 NaN，画面上什么都不出现（一行报错都没有）。
  const plane = { x0: b.x0, x1: b.x1, y0: b.z0, y1: b.z1 };
  const s = st.sc;
  let n = 0;
  for (const f of st.flies) {
    f.update(dt, st.time, plane);
    let x = f.pos[0], z = f.pos[1];
    let y = st.heightAt(x, z);
    if (y <= 0) {
      // 漂到水面上空了：换一个真能落的点（原文 "randomly switching that spot"）
      const spots = st.spots;
      if (spots && spots.length) {
        const sp = spots[(st.rand() * spots.length) | 0];
        f.spot[0] = sp[0]; f.spot[1] = sp[1];
        x = sp[0]; z = sp[1]; y = sp[2];
      } else y = BFLY3D.hover;
    }
    y += BFLY3D.hover;
    // 朝向：Butterfly 的 dir 是俯视平面角（0 = +x）→ 转成绕 Y 的 yaw（+z 为 0）
    const yaw = -f.dir + Math.PI / 2;
    // 翅开合：素材 30fps 下只有一抖，这里按 flap 相位改 x 向展幅（俯视看得见"闪"）
    const open = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(f.flap));
    st.e.set(0, yaw, 0);
    st.q.setFromEuler(st.e);
    st.p.set(x, y, z);
    s.set(f.baseSize * open, f.baseSize * 0.7, f.baseSize);
    st.m.compose(st.p, st.q, s);
    st.mesh.setMatrixAt(n++, st.m);
  }
  st.mesh.count = n;
  st.mesh.instanceMatrix.needsUpdate = true;
}

/** 群体统计：给 lab / 截图面板用（与 butterflyorbit 的 Swarm 同名同义） */
export function flockStats(st) {
  let sx = 0, sy = 0;
  for (const f of st.flies) { sx += Math.cos(f.dir); sy += Math.sin(f.dir); }
  return {
    count: st.flies.length,
    coherence: +(Math.hypot(sx, sy) / (st.flies.length || 1)).toFixed(2),
    y: st.flies.length ? +(st.heightAt(st.flies[0].pos[0], st.flies[0].pos[1])).toFixed(2) : 0,
  };
}
