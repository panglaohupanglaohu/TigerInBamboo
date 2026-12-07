// butterflies-orbit-motion.js —「先静后动」动层：原版 REACode engine/butterflies.js 里随时间推进的部分。
//   ① 松绕落点 ② 到时换落点并插值过去 ③ 世界空间漂移场（只吃位置与时间，不看邻居）；朝向 = 位移方向、翅膀张合。
//   只读静层 butterflies-orbit-still.js 的冻结候选场 / 出生参数 / 套件；行为代码逐字保留。

import * as THREE from 'three';
import { pickSpot } from './butterflies-orbit-still.js';

/** 世界空间漂移场：只吃位置，不吃邻居（"without boiding"）。 */
function driftField(x, z, t, out) {
  out.x = Math.sin(z * 0.45 + t * 0.55) * 0.5 + Math.sin(z * 1.31 - t * 0.23) * 0.18;
  out.z = Math.cos(x * 0.41 - t * 0.47) * 0.5 + Math.cos(x * 1.17 + t * 0.31) * 0.18;
  return out;
}

/**
 * 静层 → 会动的蝴蝶群。
 * @param {{field, seeds, kit, rnd, scale?:number}} still  field/seeds/kit 来自静层；rnd 是播种后接着用的同一条随机流
 */
export function animateButterflies({ field, seeds, kit, rnd, scale = 1 }) {
  const mesh = new THREE.InstancedMesh(kit.geometry, kit.material, seeds.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  // 别让描边通道给它画圈：2px 的东西加 1px 描边就成一团黑
  mesh.userData.overlayOnly = true;

  const items = seeds.map((k) => ({
    spot: k.spot,               // 当前落点
    prev: { ...k.spot },        // 上一个落点（换点时插值用）
    blend: 1,                   // 0..1 换点过渡
    orbitR: k.orbitR,
    orbitS: k.orbitS,
    phase: k.phase,
    bob: k.bob,
    bobF: k.bobF,
    timer: k.timer,
    yaw: k.yaw,
    flap: k.flap,
    pos: new THREE.Vector3(k.spot.x, k.spot.y, k.spot.z),
  }));

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const d = { x: 0, z: 0 };
  const target = new THREE.Vector3();

  return {
    group: (() => { const g = new THREE.Group(); g.add(mesh); return g; })(),
    mesh,
    update(dt, t) {
      for (let i = 0; i < items.length; i++) {
        const b = items[i];
        b.timer -= dt;
        if (b.timer <= 0) {
          // ② 换落点：把当前点存成 prev，新点成为目标，blend 从 0 走到 1
          b.prev = { x: b.pos.x, y: b.pos.y, z: b.pos.z };
          b.spot = pickSpot(field, rnd);
          b.blend = 0;
          b.timer = 2.2 + rnd() * 3.5;
          b.orbitR = 0.20 + rnd() * 0.55;
          b.orbitS = (0.6 + rnd() * 1.4) * (rnd() < 0.5 ? -1 : 1);
        }
        // 换点过渡：越到后面越慢（ease-out），于是"窜一下然后飘过去"
        if (b.blend < 1) b.blend = Math.min(1, b.blend + dt * 0.55);
        const k = 1 - (1 - b.blend) * (1 - b.blend);

        // ① 松绕：半径调制 + 相位漂移，所以不是正圆
        const a = b.phase + t * b.orbitS;
        const r = b.orbitR * (1 + 0.35 * Math.sin(t * 0.9 + b.phase * 2));
        target.set(
          b.prev.x + (b.spot.x - b.prev.x) * k + Math.cos(a) * r,
          b.prev.y + (b.spot.y - b.prev.y) * k + Math.sin(t * b.bobF + b.phase) * b.bob,
          b.prev.z + (b.spot.z - b.prev.z) * k + Math.sin(a) * r
        );

        // ③ 世界空间漂移场（同一个位置 → 同一个推力，互不相识却一起走）
        driftField(target.x, target.z, t, d);
        target.x += d.x * 0.06;
        target.z += d.z * 0.06;

        p.set(target.x, target.y, target.z);
        b.pos.copy(p);

        // 朝向 = 位移方向（看着像"被推着走"而不是"自己飞"）
        const vx = p.x - (b.lastX ?? p.x);
        const vz = p.z - (b.lastZ ?? p.z);
        if (vx * vx + vz * vz > 1e-8) b.yaw = Math.atan2(vx, vz);
        b.lastX = p.x; b.lastZ = p.z;

        // 翅膀张合：把 x 缩放到 0.25~1（从侧面看就是一闪一闪）
        const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 9.5 + b.flap));
        e.set(0, b.yaw, Math.sin(t * 2.1 + b.phase) * 0.25, 'YXZ');
        q.setFromEuler(e);
        // 尺寸是从参考片量的：整岛在画面里 ~500px 时蝴蝶约 4px，
        // 而我们的岛宽 ≈ 40 世界单位 → 一只蝴蝶 ≈ 0.13 世界单位。
        // 第一版给了 0.052，画面里就是 1px 的杂点，等于没画。
        sc.set(0.135 * scale * flap, 0.135 * scale, 0.135 * scale);
        m.compose(p, q, sc);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.count = items.length;
    },
    stats() {
      return {
        count: items.length,
        spots: items.map((b) => ({ x: +b.spot.x.toFixed(2), y: +b.spot.y.toFixed(2), z: +b.spot.z.toFixed(2) })),
      };
    },
    dispose() { kit.geometry.dispose(); kit.material.dispose(); },
  };
}
