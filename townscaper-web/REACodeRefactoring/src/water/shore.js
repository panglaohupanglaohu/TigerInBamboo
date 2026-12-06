/**
 * shore.js — the water's edge, built from what Oskar Stålberg said about it.
 *
 *   1991101097818403263  "It's based on a looping vertex shader. The data is
 *     baked at generation-time. Each vert has an in-direction, an
 *     out-direction and a time offset."
 *   1991101097818403263 (reply)  "There is no main ocean mesh!" / "Waves do
 *     bounce ... this technique is the first time I've managed to capture both
 *     the incoming and outgoing part of the wave"
 *   1849732997945110651  "the shoreline is shown in yellow. A pushed out and
 *     smoothed shoreline is shown in blue. The waves travel from the blue line
 *     to the yellow (and back a little)."
 *   1849730611964973481  "Instead of trying to make the waves roll in and out
 *     inside one shader pass, I'm creating loads of overlapping waves that
 *     each go through their own cycle"
 *   1215644531221311488  "(Also, the wave skirt stretches further this time)"
 *
 * So, per shoreline loop:
 *   - the yellow line is the quay foot (where the stone meets the water),
 *   - the blue line is that loop pushed out to a fixed distance — measured on
 *     an approximate distance field (not a guarantee against folds) — then smoothed along the loop,
 *   - K wave ribbons follow the loop. Every vertex stores its yellow point,
 *     its blue point and a time offset; the vertex shader walks it from blue
 *     to yellow and back a little, on its own clock. Nothing is simulated.
 *   - a static skirt (bright rim at the stone + pale halo) sits under them.
 *
 * 「先静后动」（r65）：本文件只做合成 —— 静层 shore-still.js（岛形 → 岸线 / 裙带，确定、无时间）先建，
 * 动层 shore-motion.js（浪带 + 带 uTime 的材质）叠在上面、只读静层冻结的岸环。返回结构与拆分前逐位相同。
 */

import { buildShoreStill } from './shore-still.js';
import { buildShoreMotion } from './shore-motion.js';

export { buildShoreStill, distanceField, isLand } from './shore-still.js';
export { buildShoreMotion, makeSkirtMaterial, skirtCoverage, skirtBreakGLSL, skirtStats, makeWaveMaterial } from './shore-motion.js';

/**
 * @returns {{skirt: THREE.BufferGeometry, waves: THREE.BufferGeometry, shoreLine, seaLine, rings}}
 */
export function buildShore(town, grid, index, { posts = [], reach = 0.7, waves = 2, foot = 0.075, shape = null, skirtWidth = 1, haloField = true, contact = true } = {}) {
  if (![reach, foot].every(Number.isFinite) || reach <= 0 || foot < 0 || !Number.isInteger(waves) || waves < 0 || waves > 32) throw new RangeError('shore options');
  const still = buildShoreStill(town, grid, index, { posts, reach, foot, shape, skirtWidth, haloField, contact });
  return { skirt: still.skirt, waves: buildShoreMotion(still, { waves }), shoreLine: still.shoreLine, seaLine: still.seaLine, rings: still.rings };
}
