/**
 * build-reel-still.js — 第 56 批 C09-D 线框构建 → 着色 → 换岛的静层（r65 先静后动拆分，自 build-reel-c09.js）。
 * 预设 / 每轮阶段表，以及「第 r 轮」的岛：用该轮种子 buildScene 重跑地形管线、同步重建网格、取景，
 * 再从真实墙四边形 / 顶面外边 / 格笼 / 模型特征边抽出笔画。都只由（预设, 轮次）决定，与播放时刻无关；
 * 交给动层（build-reel-motion.js）的计划与笔画全部冻结。
 */
import * as THREE from 'three';
import { buildScene } from './scenes.js';
import { surfaceSegments, cageSegments, terrainStrokes } from '../terrain/terrain-strokes-c09.js';

const freezePreset = (p) => { Object.freeze(p.seeds); return Object.freeze(p); };

export const REEL_PRESETS = Object.freeze({
  // 片子 0–70 线框（~5.7s）→ 71 着色、笼线叠着 → ~215 起笼线消失，期间转镜
  cage: freezePreset({ lines: 'cage', bg: '#36585c', line: '#e6f2ef', wire: 5.5, hold: 0.4, color: 8, overlay: 6, orbit: 0.22, seeds: [7], scene: 'terrain', soft: false }),
  // 片子 0–78 线框 → 79 着色 → 160 转镜 → 218 重置第二座岛 → 300 着色 → 402 转到俯视
  two: freezePreset({ lines: 'mesh', bg: '#36585c', line: '#e6f2ef', wire: 4.5, hold: 0.3, color: 7, overlay: 0, orbit: 0.3, seeds: [11, 23], scene: 'fusion', soft: true, pitchTo: 0.95 }),
  // 黑底白线；彩色岛环绕 → 切黑 → 白线累积 → 另一座彩色岛
  reel: freezePreset({ lines: 'feature', bg: '#2b2b2b', line: '#f2f2f2', wire: 3.2, hold: 0.25, color: 5.5, overlay: 0, orbit: 0.35, seeds: [5, 9, 17, 31], scene: 'terrain', soft: false, colorFirst: true }),
});

/** 整个 WorldMesh（地形 + 房子）的特征边：二面角 > angle 的边，等于「模型线框」。 */
export function meshEdgeSegments(geometry, angle = 35) {
  const eg = new THREE.EdgesGeometry(geometry, angle);
  const a = eg.attributes.position.array, segs = [];
  for (let i = 0; i + 5 < a.length; i += 6) segs.push([[a[i], a[i + 1], a[i + 2]], [a[i + 3], a[i + 4], a[i + 5]]]);
  eg.dispose();
  return segs;
}

/** 预设 + 覆盖 → 冻结的 { P, phases, roundLen }。colorFirst（reel）= 先彩色岛再线稿；否则线框 → 着色。 */
export function reelPlan(preset = 'reel', over = {}) {
  const P = Object.freeze({ ...(REEL_PRESETS[preset] ?? REEL_PRESETS.reel), ...over });
  const phases = P.colorFirst
    ? [['color', P.color], ['wire', P.wire], ['hold', P.hold]]
    : [['wire', P.wire], ['hold', P.hold], ['color', P.color]];
  const roundLen = phases.reduce((s, p) => s + p[1], 0);
  return Object.freeze({ P, phases: Object.freeze(phases.map((p) => Object.freeze(p))), roundLen });
}

/** 第 r 轮的岛：重建世界与网格、取景、抽笔画 → 冻结的 { round, seed, strokes, segCount }。 */
export function assembleReelRound(view, world, plan, r, { L = view.levelHeight } = {}) {
  const P = plan.P;
  const seed = P.seeds[r % P.seeds.length];
  buildScene(world, P.scene, seed);
  world.terrainCollide = true;
  world.softTops = !!P.soft;
  view.changed();
  view.worldMesh.invalidate();
  view.render(0);                                   // 同步重建网格 → terrainSurface
  const surf = world.terrainSurface;
  if (!surf || surf.version !== world.version) throw new Error('terrainSurface not rebuilt');
  view.frameTown?.();
  let segs;
  if (P.lines === 'cage') segs = cageSegments(world, view.worldMesh.shape, { L });
  else if (P.lines === 'mesh') segs = meshEdgeSegments(view.worldMesh.geometry, P.edgeAngle ?? 35);
  else segs = surfaceSegments(surf);
  const strokes = terrainStrokes(segs, { maxPoints: P.lines === 'cage' ? 10 : 18 });
  for (const k of strokes) Object.freeze(k);
  const segCount = strokes.reduce((s, k) => s + k.length - 1, 0);
  return Object.freeze({ round: r, seed, strokes: Object.freeze(strokes), segCount });
}
