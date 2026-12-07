/**
 * splash-c07-motion.js — C07 冠状水花的动层（「先静后动」拆分）：年龄 → 形状曲线、随 uTime 的冠 / 环着色器、
 * 逐事件写出生时刻（spawn）、飞沫积分（update）与只读探针（stats）。
 * 只读静层套件（splash-c07-still.js 的竖条 / 环几何与点材质）；逐实例属性（aStart / aAng / aIdx）与飞沫缓冲是本层状态，挂在共享静层缓冲的包装几何上，静层几何不加属性。
 */
import * as THREE from 'three';
import { CROWN_STRIPS, CROWN_LIFE, RING_LIFE, RING_DELAYS, MAXE } from './splash-c07-still.js';

/** 包装几何：共享静层几何的 attributes / index（同一批 BufferAttribute 对象），逐实例属性只挂在包装上，静层几何本身不加属性。 */
function wrapGeometry(src) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a);
  if (src.index) g.setIndex(src.index);
  return g;
}

/** 冠状条高度：0→0.35s 升到 h，之后塌落到 0（0.9s） */
export function crownHeight(age, h = 0.6) {
  if (age < 0 || age > CROWN_LIFE) return 0;
  return age < 0.35 ? h * Math.sin(age / 0.35 * Math.PI / 2) : h * Math.max(0, 1 - ((age - 0.35) / (CROWN_LIFE - 0.35)) ** 1.6);
}
/** 第 i 圈环在事件后 t 秒的 [半径, 不透明度]；减速外扩，3.8s 才淡完 */
export function ringState(t, i, scale = 1) {
  const age = t - RING_DELAYS[i];
  if (age < 0 || age > RING_LIFE) return [0, 0];
  const r = (0.5 + 0.7 * (1 - Math.exp(-age * 1.1)) * (1 + 0.25 * i)) * scale;   // 从块脚（≈半格）往外
  const a = (1 - age / RING_LIFE) ** 0.8 * (i === 0 ? 0.9 : 0.6);
  return [r, a];
}

/** 在 CrownSplash 实例 cs 上建动层：冠状 / 环两个实例网格（共用 uTime）与飞沫点云，挂进 cs.group。 */
export function attachCrownMotion(cs, kit, uTime) {
  // ① 冠状竖条：一条 = 一个竖直细四边形，实例 = 事件 × 条
  const N = MAXE * CROWN_STRIPS;
  cs.cStart = new THREE.InstancedBufferAttribute(new Float32Array(N).fill(-99), 1);
  cs.cAng = new THREE.InstancedBufferAttribute(new Float32Array(N), 2);
  cs.kit = kit;
  const strip = wrapGeometry(kit.strip);
  strip.setAttribute('aStart', cs.cStart); strip.setAttribute('aAng', cs.cAng);
  cs.crown = new THREE.InstancedMesh(strip, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime },
    vertexShader: /* glsl */ `
        attribute float aStart; attribute vec2 aAng; uniform float uTime; varying float vA; varying vec2 vUv;
        float crownH(float age){ if(age<0.0||age>${CROWN_LIFE.toFixed(2)}) return 0.0; return age<0.35 ? sin(age/0.35*1.5708) : max(0.0,1.0-pow((age-0.35)/${(CROWN_LIFE - 0.35).toFixed(2)},1.6)); }
        void main(){
          float age = uTime - aStart, h = crownH(age) * 0.6 * aAng.y;
          vec3 o = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
          float sc = length(instanceMatrix[0].xyz), a = aAng.x, rr = (0.56 + 0.14 * clamp(age / ${CROWN_LIFE.toFixed(2)}, 0.0, 1.0)) * sc;   // 围着落水块的脚一圈
          vec3 c = o + vec3(cos(a), 0.0, sin(a)) * rr;
          // 面朝外的竖条：宽 0.07，顶端略外翻（水帘）
          vec3 side = vec3(-sin(a), 0.0, cos(a)), out_ = vec3(cos(a), 0.0, sin(a));
          vec3 p = c + side * position.x * 0.07 * (1.0 - 0.4 * position.y) + vec3(0.0, position.y * h, 0.0) + out_ * position.y * position.y * h * 0.25;
          vA = h > 0.001 ? (1.0 - 0.35 * position.y) : 0.0; vUv = vec2(position.x + 0.5, position.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
    fragmentShader: /* glsl */ `
        varying float vA; varying vec2 vUv;
        void main(){ if(vA<=0.0) discard; float e = 1.0 - abs(vUv.x - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0), vA * smoothstep(0.0, 0.35, e) * 0.92);
          #include <colorspace_fragment>
        }`,
  }), N);
  cs.crown.frustumCulled = false; cs.crown.renderOrder = 6; cs.crown.count = 0; cs.group.add(cs.crown);
  // ② 多圈不规则泡沫环：一个环 = 实例；片元按角度噪声给锯齿边
  const R = MAXE * RING_DELAYS.length;
  cs.rStart = new THREE.InstancedBufferAttribute(new Float32Array(R).fill(-99), 1);
  cs.rIdx = new THREE.InstancedBufferAttribute(new Float32Array(R), 2);
  const ring = wrapGeometry(kit.ring);
  ring.setAttribute('aStart', cs.rStart); ring.setAttribute('aIdx', cs.rIdx);
  cs.rings = new THREE.InstancedMesh(ring, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime },
    vertexShader: /* glsl */ `
        attribute float aStart; attribute vec2 aIdx; uniform float uTime; varying float vA; varying float vAng; varying float vRad;
        void main(){
          float i = aIdx.x, age = uTime - aStart - (i < 0.5 ? 0.0 : (i < 1.5 ? ${RING_DELAYS[1].toFixed(2)} : ${RING_DELAYS[2].toFixed(2)}));
          vec3 o = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
          float r = (0.5 + 0.7 * (1.0 - exp(-age * 1.1)) * (1.0 + 0.25 * i)) * aIdx.y;
          vA = (age < 0.0 || age > ${RING_LIFE.toFixed(2)}) ? 0.0 : pow(1.0 - age / ${RING_LIFE.toFixed(2)}, 0.8) * (i < 0.5 ? 0.9 : 0.6);
          vAng = atan(position.z, position.x) + aStart * 3.7 + i; vRad = length(position.xz);
          vec3 p = o + position * r; p.y = 0.021 + i * 0.001;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
    fragmentShader: /* glsl */ `
        varying float vA; varying float vAng; varying float vRad;
        void main(){ if(vA<=0.0) discard;
          float jag = 0.86 + 0.07 * sin(vAng * 7.0) + 0.05 * sin(vAng * 13.0 + 1.3) + 0.03 * sin(vAng * 29.0);
          if (vRad < jag) discard;
          gl_FragColor = vec4(vec3(1.0), vA * 0.85);
          #include <colorspace_fragment>
        }`,
  }), R);
  cs.rings.frustumCulled = false; cs.rings.renderOrder = 5; cs.rings.count = 0; cs.group.add(cs.rings);
  // ③ 飞沫：小粒子，偏竖直
  cs.P = 400; cs.p = new Float32Array(cs.P * 3).fill(-99); cs.v = new Float32Array(cs.P * 3); cs.life = new Float32Array(cs.P); cs.next = 0;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(cs.p, 3));
  cs.points = new THREE.Points(pg, kit.dropMaterial);
  cs.points.frustumCulled = false; cs.group.add(cs.points);
}

/** 一次落水 / 拆到水面：在格心起一个水花；scale ≈ 格宽 */
export function spawnCrown(cs, cell, t) {
  const e = cs.n++ % MAXE, scale = Math.max(0.5, Math.min(1.4, 0.5 * (Math.max(cell.maxX - cell.minX, cell.maxZ - cell.minZ) || 1) + 0.3));
  const m = new THREE.Matrix4().makeTranslation(cell.cx, 0, cell.cz), mc = m.clone().multiply(new THREE.Matrix4().makeScale(scale, 1, scale));
  for (let s = 0; s < CROWN_STRIPS; s++) {
    const k = e * CROWN_STRIPS + s;
    cs.crown.setMatrixAt(k, mc); cs.cStart.setX(k, t + cs.random() * 0.05);
    cs.cAng.setXY(k, (s + cs.random() * 0.5) / CROWN_STRIPS * Math.PI * 2, 0.7 + cs.random() * 0.5);
  }
  for (let i = 0; i < RING_DELAYS.length; i++) { const k = e * RING_DELAYS.length + i; cs.rings.setMatrixAt(k, m); cs.rStart.setX(k, t); cs.rIdx.setXY(k, i, scale); }
  cs.crown.count = Math.min(MAXE, cs.n) * CROWN_STRIPS; cs.rings.count = Math.min(MAXE, cs.n) * RING_DELAYS.length;
  for (const a of [cs.crown.instanceMatrix, cs.rings.instanceMatrix, cs.cStart, cs.cAng, cs.rStart, cs.rIdx]) a.needsUpdate = true;
  const drops = 10 + Math.floor(cs.random() * 3);
  for (let k = 0; k < drops; k++) {
    const a = cs.random() * Math.PI * 2, i = cs.next++ % cs.P, sp = 0.15 + cs.random() * 0.25;
    cs.p.set([cell.cx + Math.cos(a) * 0.6 * scale, 0.1, cell.cz + Math.sin(a) * 0.6 * scale], i * 3);
    cs.v.set([Math.cos(a) * sp, 1.8 + cs.random() * 1.0, Math.sin(a) * sp], i * 3); cs.life[i] = 1.4;
  }
  cs.log.push({ cell: cell.id, t, drops, scale });
  return { event: e, drops };
}
/** 飞沫积分（dt 夹到 0..0.05）：重力下落，落回水面或寿命到就灭。 */
export function advanceCrownDrops(cs, dt) {
  dt = Math.min(Math.max(dt || 0, 0), 0.05); let any = false;
  for (let i = 0; i < cs.P; i++) {
    if (cs.life[i] <= 0) continue; any = true; cs.life[i] -= dt; cs.v[i * 3 + 1] -= 5.5 * dt;
    for (let a = 0; a < 3; a++) cs.p[i * 3 + a] += cs.v[i * 3 + a] * dt;
    if (cs.p[i * 3 + 1] < 0 || cs.life[i] <= 0) { cs.life[i] = 0; cs.p[i * 3 + 1] = -99; }
  }
  if (any || cs._any) cs.points.geometry.attributes.position.needsUpdate = true; cs._any = any;
}
/** 当前活着的飞沫数（测试 / 截图度量） */
export function liveDrops(cs) { let n = 0; for (let i = 0; i < cs.P; i++) if (cs.life[i] > 0) n++; return n; }
/** 只读探针：最近一次事件在 t 时刻的形态（条数 / 高度 / 各圈半径与不透明度 / 飞沫）。 */
export function crownStats(cs, t) {
  const ev = cs.log[cs.log.length - 1];
  if (!ev) return { events: 0, drops: liveDrops(cs) };
  const age = t - ev.t, scale = ev.scale ?? 1;
  const rings = RING_DELAYS.map((_, i) => { const [r, a] = ringState(t, i, scale); return { r: +r.toFixed(4), a: +a.toFixed(4), alive: a > 0 }; });
  const h = crownHeight(age, 0.6 * scale);
  return {
    events: cs.log.length, age: +age.toFixed(3), scale: +scale.toFixed(3),
    crown: { strips: CROWN_STRIPS, h: +h.toFixed(4), alive: h > 0.001, life: CROWN_LIFE },
    rings: { total: RING_DELAYS.length, alive: rings.filter((r) => r.alive).length, life: RING_LIFE, delays: RING_DELAYS.slice(), states: rings },
    drops: { spawned: ev.drops, live: liveDrops(cs) },
  };
}
