/**
 * smoke-c01-motion.js — C01 外挂近似层的动层（「先静后动」拆分）：按出生时刻 / 序号决定每片烟的缩放（lobeFactor），
 * 包一层 smoke.update 逐实例改缩放、按年龄铺薄雾卡（逐实例 alpha aA）。只读静层套件（smoke-c01-still.js）。
 */
import * as THREE from 'three';
import { N } from './smoke-c01-still.js';

/** 包装几何：共享静层几何的 attributes / index（同一批 BufferAttribute 对象），逐实例属性只挂在包装上，静层几何本身不加属性。 */
function wrapGeometry(src) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a);
  if (src.index) g.setIndex(src.index);
  return g;
}

const PERIOD = 3.6, GAP = 1.2;

/** 纯函数：一片烟在这三条规则下的缩放系数（0 = 不画）。 */
export function lobeFactor(p, clock, { bigLobes = false, detach = false } = {}) {
  if (detach) { const birth = clock - p.age * p.life; if (((birth % PERIOD) + PERIOD) % PERIOD > PERIOD - GAP) return 0; }
  if (bigLobes) return p.serial % 3 === 2 ? 0 : 1.32;
  return 1;
}
/** 在 smoke 上装外挂层：薄雾网格挂进 smoke.group、包 smoke.update；返回状态对象（即 smoke.shape）。 */
export function attachSmokeShape(smoke, kit) {
  const geo = wrapGeometry(kit.geometry), aA = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('aA', aA);
  const haze = new THREE.InstancedMesh(geo, kit.material, N);
  haze.count = 0; haze.frustumCulled = false; haze.renderOrder = 5; smoke.group.add(haze);
  const state = { bigLobes: false, detach: false, haze: false, clock: 0, hidden: 0, hazeCards: 0, drawn: 0, mesh: haze, kit };
  const orig = smoke.update.bind(smoke);
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  smoke.update = (dt = 0, wind, camera = null) => {
    orig(dt, wind, camera);
    state.clock += Math.min(Math.max(0, dt), 0.1);
    const any = state.bigLobes || state.detach;
    let hidden = 0, drawn = 0, nh = 0;
    const bySerial = any || state.haze ? new Map(smoke.p.map((p) => [p.serial, p])) : null;
    const order = smoke.drawOrder ?? smoke.p.map((p) => p.serial);
    for (let i = 0; i < smoke.back.count; i++) {
      const p = bySerial?.get(order[i]);
      if (!p) { drawn++; continue; }
      smoke.back.getMatrixAt(i, m); m.decompose(pos, q, sc);
      if (any) {
        const f = lobeFactor(p, state.clock, state);
        if (f === 0) hidden++; else drawn++;
        sc.multiplyScalar(f === 0 ? 1e-5 : f); m.compose(pos, q, sc);
        smoke.back.setMatrixAt(i, m); smoke.front.setMatrixAt(i, m);
      } else drawn++;
      if (state.haze && p.seed < 0.45 && p.age > 0.25 && nh < N) {
        m.compose(pos, q, sc.multiplyScalar(2.4)); haze.setMatrixAt(nh, m); aA.setX(nh, 0.13 * (1 - p.age)); nh++;
      }
    }
    if (any) { smoke.back.instanceMatrix.needsUpdate = smoke.front.instanceMatrix.needsUpdate = true; }
    haze.count = state.haze ? nh : 0; haze.instanceMatrix.needsUpdate = true; aA.needsUpdate = true;
    state.hidden = hidden; state.drawn = drawn; state.hazeCards = haze.count;
  };
  state.set = (opts = {}) => { for (const k of ['bigLobes', 'detach', 'haze']) if (k in opts) state[k] = !!opts[k]; return { bigLobes: state.bigLobes, detach: state.detach, haze: state.haze }; };
  smoke.shape = state;
  return state;
}
