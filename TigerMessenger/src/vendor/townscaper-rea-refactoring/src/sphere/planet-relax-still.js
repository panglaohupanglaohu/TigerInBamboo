// r56 C08 · 1769641473895432220 防蘑菇化松弛回放的静层（r65 先静后动拆分，自 planet-relax-c08.js）。
// 每个快照就是共享 cornerPositions 跑 k 次真实弹簧迭代的结果（k=0 = 纯径向），末帧可接 r55 的 'shape' 整片相似收缩；
// 快照、顶环线框、每帧陆地网格都只由（星球, 迭代次数）决定，与播放时刻无关。交给动层的快照表冻结。
import { cornerPositions, moduleSizeReport, mushroomRatio, planetMesh } from './planet.js';

export const RELAX_STEPS = Object.freeze([0, 1, 2, 3, 4, 6, 8, 11, 15, 20, 27, 34, 40]);

/** 逐迭代快照：返回 [{iters, at, ratio, report}]；finalSolver='shape' 时再追加一帧整片收缩结果 */
export function relaxFrames(planet, { steps = RELAX_STEPS, moduleCells = null, finalSolver = null } = {}) {
  if (!Array.isArray(steps) || !steps.length || steps.some((k, i) => !Number.isInteger(k) || k < 0 || k > 1000 || (i && k <= steps[i - 1])))
    throw new RangeError('steps must be strictly increasing non-negative integers');
  const frames = steps.map((iters) => {
    const at = iters === 0 ? cornerPositions(planet, { relax: false }) : cornerPositions(planet, { relax: true, iters, moduleCells, solver: 'spring' });
    return Object.freeze({ iters, solver: iters === 0 ? 'radial' : 'spring', at, ratio: mushroomRatio(planet, at), report: Object.freeze(moduleSizeReport(planet, at, { moduleCells })) });
  });
  if (finalSolver === 'shape') {
    const at = cornerPositions(planet, { relax: true, moduleCells, solver: 'shape' });
    frames.push(Object.freeze({ iters: steps[steps.length - 1], solver: 'shape', at, ratio: mushroomRatio(planet, at), report: Object.freeze(moduleSizeReport(planet, at, { moduleCells })) }));
  }
  return Object.freeze(frames);
}

/** 每个陆地格在其顶层的轮廓线段；颜色：面积比 >1.25 红（仍蘑菇化）、>1.08 黄、否则青（已到期望大小） */
export function cellOutlineSegments(planet, at, { lift = 0.004 } = {}) {
  const pos = [], col = [], area = (r) => { let s = 0; for (let i = 1; i + 1 < r.length; i++) { const a = sub(r[i], r[0]), b = sub(r[i + 1], r[0]); s += Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2; } return s; };
  let red = 0, yellow = 0, cyan = 0;
  for (const c of planet.cells) {
    const h = planet.H[c.id]; if (h < 2) continue;
    const top = c.ring.map((k) => at(k, h)), base = c.ring.map((k) => at(k, 0)), q = area(top) / area(base);
    const rgb = q > 1.25 ? [1, .35, .3] : q > 1.08 ? [1, .85, .35] : [.45, .95, 1];
    if (q > 1.25) red++; else if (q > 1.08) yellow++; else cyan++;
    for (let i = 0; i < top.length; i++) {
      const a = top[i], b = top[(i + 1) % top.length];
      for (const p of [a, b]) { const l = Math.hypot(...p); pos.push(...p.map((x) => x * (1 + lift / l))); col.push(...rgb); }
    }
  }
  return { position: pos, color: col, counts: { red, yellow, cyan } };
}

/** 静层整体：星球 + 快照表（冻结），动层只读它播放。 */
export function buildRelaxStill(planet, { finalSolver = null } = {}) {
  return Object.freeze({ planet, frames: relaxFrames(planet, { finalSolver }) });
}

/** 第 i 帧的陆地网格与顶环线框（纯函数，确定）：动层换帧时按需取。 */
export function relaxFrameMesh(still, i) {
  const f = still.frames[i];
  return { frame: f, mesh: planetMesh(still.planet, f.at), outline: cellOutlineSegments(still.planet, f.at) };
}

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
