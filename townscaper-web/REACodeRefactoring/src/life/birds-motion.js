// birds-motion.js —「先静后动」动层：海鸥（REACode src/birds.js 移植）里随时间推进的部分。
//   实例化簇（停 / 轮廓 / 飞 / 倒影共用实例矩阵）、每只鸟的翅膀角度实例属性 aWing、
//   换栖位时的鸟群安置（老鸟留下或起飞、新鸟一半坐屋脊一半在空中）、sit → takeoff → fly → land 状态机、统计。
//   只读静层 birds-still.js 的冻结套件与栖位；栖位占用记在动层的 st.taken（Map：栖位 → 鸟），不写回栖位对象。
//   行为代码逐字保留，this → st。

import * as THREE from 'three';

const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

/**
 * 静层套件 → 实例化簇。飞行几何是一层包装：共享静层 flyGeo 的全部属性，再挂上动层的 aWing，静层几何不被改动。
 * @returns {{wingAttr, flyGeo, sit, sitOutline, fly, sitRef, flyRef, reflection}}
 */
export function createBirdRig(kit, max) {
  const sitGeo = kit.sitGeo;
  const flyGeo = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(kit.flyGeo.attributes)) flyGeo.setAttribute(name, a);
  const wingAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
  flyGeo.setAttribute('aWing', wingAttr);

  const mk = (geo, mat, order = 0) => {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.count = 0;
    m.renderOrder = order;
    return m;
  };
  const sit = mk(sitGeo, kit.mats.sit);
  sit.castShadow = true;
  const sitOutline = mk(sitGeo, kit.mats.sitOutline);
  sitOutline.instanceMatrix = sit.instanceMatrix;       // 同一组实例矩阵
  const fly = mk(flyGeo, kit.mats.fly);
  fly.castShadow = false;   // 飞鸟的影子落在水面上像一群黑鸟，原片里没有
  // 倒影：同一组实例沿水面镜像
  const sitRef = mk(sitGeo, kit.mats.sitRef, 1);
  sitRef.instanceMatrix = sit.instanceMatrix;
  const flyRef = mk(flyGeo, kit.mats.flyRef, 1);
  flyRef.instanceMatrix = fly.instanceMatrix;
  const reflection = new THREE.Group();
  reflection.scale.y = -1;
  reflection.add(sitRef, flyRef);
  return { wingAttr, flyGeo, sit, sitOutline, fly, sitRef, flyRef, reflection };
}

/**
 * 城镇变了：换一批栖位。已经停着的鸟如果脚下的栖位没了，就起飞；空中的鸟照常飞，之后落到新栖位上。
 */
export function placeBirds(st, perches, { center, radius }) {
  st.perches = perches;
  st.center.copy(center);
  st.radius = Math.max(3, radius);
  st.taken = new Map();            // 占用关系归动层：静层栖位是冻结的
  const want = Math.min(st.max, Math.round(perches.length * 0.75) + 8);
  const rand = st.rng;
  // 已有的鸟：停着的找最近的新栖位（很近就留下），否则起飞
  for (const b of st.birds) {
    if (b.state === 'sit' || b.state === 'land') {
      const p = nearestFree(st, b.pos.x, b.pos.z, 0.08);
      if (p && b.state === 'sit') { b.perch = p; st.taken.set(p, b); b.pos.set(p.x, p.y, p.z); }
      else { b.perch = null; takeOff(st, b); }
    }
  }
  while (st.birds.length > want) st.birds.pop();
  // 新鸟：一半直接坐在屋脊上，一半在空中
  while (st.birds.length < want) {
    const b = {
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: rand() * TAU, bank: 0, wing: 0,
      state: 'sit', timer: 3 + rand() * 28, perch: null, flapPhase: rand() * TAU, glide: 0,
      hop: 0, hopFrom: new THREE.Vector3(), hopTo: new THREE.Vector3(), yawTo: 0, bob: rand() * TAU,
      lane: 0.75 + rand() * 0.6, alt: 2.2 + rand() * 2.2, dirSign: 1, seed: rand() * 100,
    };
    const p = rand() < 0.72 ? randomFree(st) : null;
    if (p) {
      b.perch = p; st.taken.set(p, b); b.pos.set(p.x, p.y, p.z);
      b.yaw = p.dir + (rand() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (rand() - 0.5) * 1.2;
      b.yawTo = b.yaw;
    } else {
      const a = rand() * TAU, r = st.radius * b.lane;
      b.pos.set(st.center.x + Math.cos(a) * r, b.alt, st.center.z + Math.sin(a) * r);
      b.state = 'fly'; b.timer = 4 + rand() * 10;
      b.vel.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(1.5);
    }
    st.birds.push(b);
  }
}

function randomFree(st) {
  const free = st.perches.filter((p) => !st.taken.get(p));
  return free.length ? free[(st.rng() * free.length) | 0] : null;
}

function nearestFree(st, x, z, maxD = Infinity) {
  let best = null, bd = maxD;
  for (const p of st.perches) {
    if (st.taken.get(p)) continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function takeOff(st, b) {
  if (b.perch) st.taken.delete(b.perch);
  b.perch = null;
  b.state = 'takeoff';
  b.timer = 0.9;
  const f = new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw));
  b.vel.copy(f).multiplyScalar(0.6).add(new THREE.Vector3(0, 1.4, 0));
  b.dirSign = st.rng() < 0.75 ? 1 : -1;     // 大多数鸟同向绕圈，像一群
}

export function stepBirds(st, dt) {
  dt = Math.min(dt, 0.05);
  st.time += dt;
  const t = st.time, rand = st.rng;
  const up = new THREE.Vector3(0, 1, 0);
  const desired = new THREE.Vector3();
  let ns = 0, nf = 0;

  for (const b of st.birds) {
    b.timer -= dt;
    if (b.state === 'sit') {
      // shuffle：偶尔沿屋脊挪一步（小跳）、转身、点头
      if (b.hop > 0) {
        b.hop = Math.max(0, b.hop - dt * 3.2);
        const k = 1 - b.hop;
        b.pos.lerpVectors(b.hopFrom, b.hopTo, k);
        b.pos.y += Math.sin(k * Math.PI) * 0.035;
      } else if (rand() < dt * 0.35) {
        const p = b.perch;
        const step = (rand() < 0.5 ? -1 : 1) * (0.03 + rand() * 0.04);
        b.hopFrom.copy(b.pos);
        b.hopTo.set(p.x + Math.sin(p.dir) * step, p.y, p.z + Math.cos(p.dir) * step);
        b.hop = 1;
      }
      if (rand() < dt * 0.25) b.yawTo = b.yaw + (rand() - 0.5) * 2.4;
      b.yaw += angDiff(b.yaw, b.yawTo) * Math.min(1, dt * 6);
      if (b.timer <= 0) { takeOff(st, b); }
    } else {
      // 飞行：转向一个目标方向，速度方向每秒最多转 turnRate 弧度 → 平滑弧线
      let speed = 1.7, turnRate = 1.6;
      if (b.state === 'takeoff') {
        desired.copy(b.vel).setY(0).normalize().multiplyScalar(0.8).add(new THREE.Vector3(0, 1, 0));
        speed = 1.3; turnRate = 3;
        if (b.timer <= 0) { b.state = 'fly'; b.timer = 5 + rand() * 12; }
      } else if (b.state === 'fly') {
        // 绕镇中心的大圈：圈上"前方"一点，半径和高度随时间缓慢变化 → 流动感
        const dx = b.pos.x - st.center.x, dz = b.pos.z - st.center.z;
        const a = Math.atan2(dz, dx) + 0.55 * b.dirSign;
        const r = st.radius * (b.lane + 0.15 * Math.sin(t * 0.21 + b.seed));
        const alt = b.alt + 0.6 * Math.sin(t * 0.33 + b.seed * 1.7);
        desired.set(st.center.x + Math.cos(a) * r - b.pos.x, alt - b.pos.y, st.center.z + Math.sin(a) * r - b.pos.z);
        // 世界空间噪声：同一片空域的鸟偏向一致（有群感，不用 boids）
        desired.normalize().add(new THREE.Vector3(Math.sin(b.pos.z * 0.4 + t * 0.3), 0, Math.cos(b.pos.x * 0.4 - t * 0.27)).multiplyScalar(0.25));
        if (b.timer <= 0 && st.perches.length) {
          const p = nearestFree(st, b.pos.x + b.vel.x * 2, b.pos.z + b.vel.z * 2) || randomFree(st);
          if (p) { b.perch = p; st.taken.set(p, b); b.state = 'land'; }
          else b.timer = 3;
        }
      } else if (b.state === 'land') {
        const p = b.perch;
        const to = new THREE.Vector3(p.x, p.y, p.z).sub(b.pos);
        const d = to.length();
        // 从上方滑下来：目标点抬高一点，越近越低
        desired.copy(to).add(new THREE.Vector3(0, Math.min(0.6, d * 0.25), 0));
        speed = Math.min(1.7, 0.35 + d * 0.9);
        turnRate = d < 1.2 ? 6 : 2.2;
        if (d < 0.05) {
          b.state = 'sit'; b.pos.set(p.x, p.y, p.z); b.vel.set(0, 0, 0);
          b.timer = 6 + rand() * 18; b.yawTo = b.yaw; b.hop = 0;
        }
      }
      if (b.state !== 'sit') {
        desired.normalize();
        const cur = b.vel.lengthSq() > 1e-6 ? b.vel.clone().normalize() : desired.clone();
        const ang = cur.angleTo(desired);
        const maxA = turnRate * dt;
        let dir = desired;
        if (ang > maxA) {
          const axis = new THREE.Vector3().crossVectors(cur, desired);
          if (axis.lengthSq() < 1e-8) axis.copy(up);
          dir = cur.applyAxisAngle(axis.normalize(), maxA);
        }
        // 转弯角速度 → 倾斜
        const yawNew = Math.atan2(dir.x, dir.z);
        const yawRate = angDiff(b.yaw, yawNew) / Math.max(dt, 1e-3);
        b.bank += (THREE.MathUtils.clamp(-yawRate * 0.35, -0.8, 0.8) - b.bank) * Math.min(1, dt * 3);
        b.yaw = yawNew;
        b.vel.copy(dir).multiplyScalar(speed);
        b.pos.addScaledVector(b.vel, dt);
        if (b.pos.y < 0.15) b.pos.y = 0.15;
        // 扇翅 / 滑翔：起飞、降落、爬升时扇，平飞时扇几下滑一阵
        const climbing = dir.y > 0.15 || b.state !== 'fly';
        const cycle = (Math.sin(t * 0.9 + b.seed) + 1) * 0.5;
        const flapping = climbing || cycle > 0.55;
        b.glide += ((flapping ? 0 : 1) - b.glide) * Math.min(1, dt * 4);
        b.flapPhase += dt * (b.state === 'fly' ? 11 : 15);
        b.wing = (1 - b.glide) * Math.sin(b.flapPhase) * 0.85 + b.glide * 0.12;
      }
    }

    // 写实例
    const sz = st.size;
    if (b.state === 'sit') {
      if (ns >= st.max) continue;
      const bob = Math.max(0, Math.sin(t * 2.3 + b.bob)) ** 8 * 0.25;
      st.e.set(bob, b.yaw, 0);
      st.q.setFromEuler(st.e);
      st.m.compose(b.pos, st.q, st.s.setScalar(sz));
      st.sit.setMatrixAt(ns++, st.m);
    } else {
      if (nf >= st.max) continue;
      const pitch = -Math.asin(THREE.MathUtils.clamp(b.vel.y / Math.max(b.vel.length(), 1e-3), -1, 1)) * 0.6;
      st.e.set(pitch, b.yaw, b.bank);
      st.q.setFromEuler(st.e);
      st.m.compose(b.pos, st.q, st.s.setScalar(sz));
      st.fly.setMatrixAt(nf, st.m);
      st.wingAttr.array[nf] = b.wing;
      nf++;
    }
  }
  for (const m of [st.sit, st.sitOutline, st.sitRef]) m.count = ns;
  for (const m of [st.fly, st.flyRef]) m.count = nf;
  st.sit.instanceMatrix.needsUpdate = true;
  st.fly.instanceMatrix.needsUpdate = true;
  st.wingAttr.needsUpdate = true;
}

export function birdStats(st) {
  const c = { sit: 0, takeoff: 0, fly: 0, land: 0 };
  for (const b of st.birds) c[b.state]++;
  return { ...c, perches: st.perches.length };
}
