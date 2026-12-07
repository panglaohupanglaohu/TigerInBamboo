// r56 C08 · 1769641473895432220「relax pass: module-containing cells try to achieve their desired
// shape and size. Note the cells on the top left contracting.」
// 片中是迭代松弛的过程本身：格子从纯径向（越高越大 = 蘑菇化）逐步收缩到期望大小。
// 这里不另写求解器：每一帧就是共享 cornerPositions 跑 k 次真实弹簧迭代的结果（k=0 = 纯径向），
// 末帧可接 r55 的 'shape' 整片相似收缩。另给出格子顶环线框（按面积比着色）供对照片中线框段。
//
// r65 先静后动：本文件是合成器，导出名不变。
//   静层 planet-relax-still.js   RELAX_STEPS、relaxFrames、cellOutlineSegments、buildRelaxStill / relaxFrameMesh（冻结快照表）
//   动层 planet-relax-motion.js  installRelaxMotion：播放头、rAF、换几何，只读静层
import { buildRelaxStill } from './planet-relax-still.js';
import { installRelaxMotion } from './planet-relax-motion.js';

export { RELAX_STEPS, relaxFrames, cellOutlineSegments } from './planet-relax-still.js';

/** planet.html?relaxanim=1 的挂件：先建静层快照表，再挂动层播放 */
export function installRelaxAnim({ THREE, demo, Q }) {
  const still = buildRelaxStill(demo.planet, { finalSolver: Q.get('solver') === 'shape' ? 'shape' : null });
  return installRelaxMotion({ THREE, demo, Q }, still);
}
