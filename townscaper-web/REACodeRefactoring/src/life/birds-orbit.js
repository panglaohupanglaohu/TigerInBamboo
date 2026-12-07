/**
 * birds-orbit.js —（第 58 批 c1，实跑验证）原版 REACode engine/birds.js 移植：停栖实心体（二十面体拼合 + 薄描边由引擎描边给）
 *   与飞行弯缎带（单侧翼高、带倾侧）两套几何，法线经 core/normal-smooth.js 平滑；屋顶优先停栖、否则 ≥4 层高台；
 *   绕岛轨道半径 10–16、高 4.4–7、扇翅 0.92+0.22·sin(8.5t)。
 *   1244892370392489989「Better Birdies: More bird shaped / Only has outlines when sitting / Shuffle about more / Flowier flight」
 *   R 主场景的海鸥是 life/birds.js（src/birds.js 移植，屋脊成排、滑翔/扇翅状态机、倒影），与本模块并存。
 *   与原版差异：town 可传 R World、levelHeight 可配（默认原版 0.42；R 场景层高 0.5）。
 *
 * ---- 以下为原版注释 ----
 * Birds.
 *
 * Reference (2020-03-31): "Better Birdies: more bird shaped / only has outlines
 * when sitting / shuffle about more / has reflections / flowier flight"
 *
 * Frame-by-frame, at 4× (the crop is the only way to see this — the birds are
 * about 20px tall in the source):
 *
 *   perched  A *solid* body: a fat ellipsoid, a small round head lifted at the
 *            front, a flat fan tail, and two wings folded against the flanks so
 *            they make a shoulder bump. A single thin dark line traces the whole
 *            silhouette. It squats — front low, tail up.
 *
 *   flying   A bent ribbon, NOT a symmetric V. One wing rides high and the other
 *            dips, so from the side it reads as a hook / seagull banked in a
 *            turn. No outline: against the sky the contrast is already there.
 *
 * The previous version used one flat symmetric chevron for both states and
 * faked the outline by darkening the perched copies. That is why it looked like
 * a dart: no volume, no tail, no head, and "outline" achieved by turning the
 * bird grey. Two separate geometries and a real inverted-hull rim fix it.
 *
 * 「先静后动」拆分（STILL-MOTION.md 第③节）：本文件只做合成，导出名与行为不变。
 *   静层 birds-orbit-still.js：停栖 / 飞行几何与羽色材质、栖位候选、出生参数（全部冻结）；
 *   动层 birds-orbit-motion.js：停栖 ↔ 飞行状态机、挪步点头、绕岛轨道扇翅，只读静层。
 */

import { LEVEL, mulberry, buildOrbitBirdKit, findOrbitPerches, seedOrbitBirds } from './birds-orbit-still.js';
import { animateOrbitBirds } from './birds-orbit-motion.js';

export function createBirds({ town = null, world = null, grid = null, houses = [], count = 18, seed = 1, groundAt = null, size = 1, levelHeight = LEVEL } = {}) {
  // R：town 可直接传 World（只用到 top(cell)）；grid 缺省取 world.grid
  town = town || world;
  grid = grid || town?.grid;
  const rng = mulberry(seed * 7919 + 13);
  const kit = buildOrbitBirdKit();
  const perches = findOrbitPerches({ town, grid, houses });
  const seeds = seedOrbitBirds(perches, count, rng);
  return animateOrbitBirds({ kit, perches, seeds, rng, count, groundAt, size, levelHeight });
}
