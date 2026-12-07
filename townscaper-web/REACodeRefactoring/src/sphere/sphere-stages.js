/**
 * sphere-stages.js — r55 (engine/sphere.js "阶段动画"): a playable timeline of how the sphere
 * grid is made, built from REAL per-iteration snapshots (buildSphere({history:true})), not tweens.
 *
 *   1338825080844021760 "1. Random points 2. Space out the points 3. Triangulate 4. Relax using
 *                        the triangles"
 *   1338829205157646336 "Delaunay Triangulation on a sphere ... on a Stereographic Projection.
 *                        My points are sorted vertically, which means radially" — so the
 *                        triangulation is revealed in that radial insertion order (pole last).
 *
 * r65 先静后动：本文件是合成器，导出名不变。
 *   静层 sphere-stages-still.js   STAGES、prepareStages（揭示次序 / 违例 / 翻边修复，一球一次，冻结）
 *   动层 sphere-stages-motion.js  sphereStageFrame(sphere, prep, t)：只读静层，按时刻取帧
 * The repair stage is ours (r53 G4 measured the violations); the clip stops at "relax".
 */
export { STAGES, prepareStages } from './sphere-stages-still.js';
export { sphereStageFrame } from './sphere-stages-motion.js';
