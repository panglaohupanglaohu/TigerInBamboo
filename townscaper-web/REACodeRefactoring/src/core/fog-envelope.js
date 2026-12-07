/** 雾（合成器，先静后动）：静层 fog-envelope-still.js（包络 + 初始布点，冻结）→ 动层 fog-envelope-motion.js（漂移推进）。
 * 对外导出名与行为与拆分前相同：makeFogWisps() 返回 { wisps, step, radius, top, bottom, center }，wisps 可变、step 推进。
 */
import { placeFogWisps } from './fog-envelope-still.js';
import { createFogDrift } from './fog-envelope-motion.js';

export { fogEnvelopeGLSL, fogEnvelope, placeFogWisps, wispStats } from './fog-envelope-still.js';
export { createFogDrift } from './fog-envelope-motion.js';

/** 906207980802252801 "new fog ... For background effects, subtlety is key."
 * REACode engine/fog.js createFogLayer: a few flat, wispy sheets hugging the water,
 * pushed by the shared wind and steered around the island. Pure simulation; the
 * clip is sped up, so speeds are local choices. Sheets never enter a solid World bit:
 * a blocked step turns tangentially (left/right of the wind), else waits.
 */
export function makeFogWisps(opts = {}) {
  return createFogDrift(placeFogWisps(opts));
}
