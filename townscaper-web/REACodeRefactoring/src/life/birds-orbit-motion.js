// birds-orbit-motion.js —「先静后动」动层：原版 REACode engine/birds.js 里随时间推进的部分。
//   停栖 ↔ 绕岛飞行状态机、停栖时挪步 / 点头、飞行时绕岛轨道 + 倾侧 + 扇翅；每帧写两套实例矩阵。
//   只读静层 birds-orbit-still.js 的冻结套件 / 栖位 / 出生参数；行为代码逐字保留。

import * as THREE from 'three';

/**
 * 静层 → 会动的鸟群。
 * @param {{kit, perches, seeds, rng, count:number, groundAt?:Function, size?:number, levelHeight:number}} o
 *   kit/perches/seeds 来自静层；rng 是播种后接着用的同一条随机流
 */
export function animateOrbitBirds({ kit, perches, seeds, rng, count, groundAt = null, size = 1, levelHeight }) {
  const { perchedGeo, flyingGeo, feather } = kit;
  const perchedBody = new THREE.InstancedMesh(perchedGeo, feather, count);
  const flyingBody = new THREE.InstancedMesh(flyingGeo, feather, count);
  for (const m of [perchedBody, flyingBody]) {
    m.frustumCulled = false;
    m.castShadow = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Deliberately NOT flagged overlayOnly. Hiding a mesh from the normal pass
    // while still drawing it in the colour pass makes the two disagree, and the
    // edge detector then traces the bird's whole body — which is where the
    // orange outline came from. Letting it into the normal pass means the engine
    // draws the thin contour the reference actually has.
  }
  perchedBody.renderOrder = 1;

  const birds = seeds.map((k) => ({ ...k, pos: new THREE.Vector3() }));

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const scale = new THREE.Vector3();
  const pos = new THREE.Vector3();

  return {
    group: (() => {
      const g = new THREE.Group();
      g.add(perchedBody, flyingBody);
      return g;
    })(),
    meshes: { perchedBody, flyingBody },
    update(dt, t) {
      let pn = 0;
      let fn = 0;

      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        b.timer -= dt;
        if (b.timer <= 0) {
          b.state = b.state === 'perched' ? 'flying' : 'perched';
          b.timer = b.state === 'perched' ? 4 + rng() * 7 : 4 + rng() * 8;
          if (b.state === 'flying') {
            b.phase = Math.atan2(b.pos.z, b.pos.x) || rng() * Math.PI * 2;
            b.height = 4.2 + rng() * 3.2;
            b.orbit = 9.5 + rng() * 6.5;
          } else if (perches.length) {
            b.perch = perches[i % perches.length];
            b.offX = (rng() - 0.5) * 0.30;
            b.offZ = (rng() - 0.5) * 0.30;
          }
        }

        if (b.state === 'perched' && b.perch) {
          const { cell, top } = b.perch;
          // The roof height cannot be derived: a gable's crest depends on the
          // building's footprint, so "+0.70" was a guess that left birds
          // hovering over low roofs and buried in tall ones. When the caller can
          // supply a raycast against the real geometry, use it.
          const y = groundAt
            ? groundAt(cell) + 0.012
            : top * levelHeight + (b.perch.roof ? 0.70 : 0.02);
          const drift = Math.sin(t * 0.8 + b.shuffle) * 0.010;
          // shuffle: small steps plus an occasional head bob
          const step = Math.sin(t * 1.9 + b.shuffle) > 0.93 ? 0.28 : 0;
          const bob = Math.max(0, Math.sin(t * 3.4 + b.shuffle * 2)) * 0.10;

          pos.set(cell.cx + b.offX + drift, y, cell.cz + b.offZ);
          e.set(bob * 0.5, b.yaw + step, 0);
          q.setFromEuler(e);
          scale.setScalar(size);
          m.compose(pos, q, scale);
          perchedBody.setMatrixAt(pn, m);
          pn++;
        } else {
          const a = b.phase;
          const r = b.orbit + Math.sin(t * 0.5 + b.orbit) * 1.2;
          pos.set(Math.cos(a) * r, b.height + Math.sin(t * 1.6 + b.flap) * 0.22, Math.sin(a) * r * 0.85);

          // heading follows the orbit tangent; bank into the turn
          const yaw = -a + Math.PI / 2;
          const roll = b.bank * (0.30 + Math.sin(t * 0.7 + b.flap) * 0.10);
          e.set(0, yaw, roll, 'YXZ');
          q.setFromEuler(e);
          // flap: squash the ribbon vertically, which reads as wing beats
          const flap = 0.92 + 0.22 * Math.sin(t * 8.5 + b.flap);
          scale.set(size, flap * size, size);
          m.compose(pos, q, scale);
          flyingBody.setMatrixAt(fn, m);
          fn++;

          b.pos.copy(pos);
        }
      }

      perchedBody.count = pn;
      flyingBody.count = fn;
      perchedBody.instanceMatrix.needsUpdate = true;
      flyingBody.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      perchedGeo.dispose();
      flyingGeo.dispose();
      feather.dispose();
    },
  };
}
