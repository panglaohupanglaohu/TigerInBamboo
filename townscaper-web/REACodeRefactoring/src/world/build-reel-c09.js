/**
 * build-reel-c09.js — 第 56 批 C09-D：主场景（共享 World / WorldMesh）上的「线框构建 → 着色 → 转镜 → 换岛」。
 *
 *   1579478470098243584  格笼线框一点点长出来 → 着色（笼线还叠着）→ 转镜 → 笼线退掉        mode 'cage'
 *   1579474420749725696  第一座岛线框逐笔搭出 → 着色 → 转镜 → 重置 → 第二座岛同样一遍       mode 'two'
 *   1447483550257799171  彩色岛 ↔ 黑底白线逐笔累积成岛轮廓，每轮换一座新岛（44s showreel）   mode 'reel'
 *
 * 线不是手画的：来自 terrainmesh 记录的真实墙四边形/顶面外边（world.terrainSurface）或 shape.at 的格笼；
 * 排期用 stroke-reveal-c09（共享 stroke-reveal 的错峰 + 弧长裁剪）。换岛 = scenes.buildScene 用新种子重跑地形管线。
 * 只往 view.scene 里加一个 Group，退出时还原所有可见性/背景/开关；不改 view.js / worldmesh.js。
 *
 * r65 先静后动：本文件是合成器，导出名不变。
 *   静层 build-reel-still.js   REEL_PRESETS / meshEdgeSegments / reelPlan / assembleReelRound（每轮岛与笔画，冻结）
 *   动层 build-reel-motion.js  attachReelMotion：逐笔揭示、阶段可见性、转镜、rAF，只读静层
 */
import { reelPlan, assembleReelRound } from './build-reel-still.js';
import { attachReelMotion } from './build-reel-motion.js';

export { REEL_PRESETS, meshEdgeSegments } from './build-reel-still.js';

export function attachBuildReel(view, world, preset = 'reel', over = {}) {
  const plan = reelPlan(preset, over);
  const L = view.levelHeight;
  return attachReelMotion(view, plan, (r) => assembleReelRound(view, world, plan, r, { L }));
}
