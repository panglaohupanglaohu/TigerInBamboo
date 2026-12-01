// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/blooddecal.js → R src/badnorth/blood-decal.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// blooddecal.js — 把 meleeblood 的三层血迹贴花变成 3D 贴花的贴图（接线用）
//
// 为什么要有这一层：
//   `src/meleeblood.js` 里已经量好了贴花的**结构**（核心团 → 外沿碎团 → 卫星点，
//   沿喷溅方向拉长 1.6×，色 core(158,86,80) / mid(198,132,128) / edge(222,178,174)），
//   但它是画在 2D canvas 上的，画布单位是"素材像素"。
//   `src/combatfx.js` 那边的血是一枚 `CircleGeometry` + 纯色 —— 一块平涂的圆，
//   也就是素材里作者刻意避免的"油漆感"。
//   于是这里做的是**桥**：同一个 `bloodDecal()`，画进离屏 canvas，交给 THREE 当贴图。
//   一行都没重写结构参数，全都从 meleeblood 里 import 过来。
//
// 单位换算（本文件唯一需要自己决定的事）：
//   素材里血团半径 = 0.10 × 画幅宽，卫星点 0.4–1.5 素材像素。
//   贴图画在 `size` 见方的 canvas 上，作者单位 → texel 用一个 `k` 缩放：
//     k = size / (2 · rAuthor · 1.35)      （1.35 是卫星点能到的最远距离 r×1.45 留点余量）
//   这样"素材像素"这个单位在贴图里被完整保住，卫星点不会因为我换了画布尺寸而变粗或消失。

import * as THREE from 'three';
import { bloodDecal, MELEE } from './melee-blood.js';

const R_AUTHOR = 40;      // 素材里主团半径 ≈ 0.10 × 400px 画幅
const REACH = 1.45;       // 卫星点最远到 r × 1.45（bloodDecal 里 d = r × (0.45 + rand × 1.0)）
const FIT = 1.45;         // 贴图半宽 = 卫星点最远距离；即内容刚好铺满贴图，最外侧几颗点会被裁掉（它们本来 alpha 也就 0.08）

/**
 * @param {{seed?:number, dir?:number, size?:number, alpha?:number}} o
 * @returns {THREE.CanvasTexture} 已设好 colorSpace / flipY，可直接当 MeshBasicMaterial.map
 */
export function bloodTexture({ seed = 1, dir = -0.6, size = 256, alpha = 1 } = {}) {
  const S = Math.max(64, Math.round(size));
  const k = S / (2 * R_AUTHOR * FIT);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  // 画布原点挪到中心，再整体按 k 缩放 → 之后传入的都是"素材像素"
  ctx.translate(S / 2, S / 2);
  ctx.scale(k, k);
  bloodDecal(ctx, { x: 0, y: 0, r: R_AUTHOR, dir, seed, alpha });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 按 (seed 桶, 朝向桶) 缓存贴图。
 * 每命中一次就 `bloodTexture()` 一次会新建 canvas + 上传纹理，连刺十几下就掉帧；
 * 这里把 seed 量化成 8 档、朝向量化成 16 档 —— 视觉上重复看不出来，纹理只有 128 张上限。
 */
const CACHE = new Map();
export function bloodTextureCached(seed = 1, dir = -0.6, size = 256) {
  const s = ((Math.round(seed * 8) % 8) + 8) % 8;
  const d = ((Math.round((dir / (Math.PI * 2)) * 16) % 16) + 16) % 16;
  const key = `${s}|${d}|${size}`;
  let t = CACHE.get(key);
  if (!t) { t = bloodTexture({ seed: s + 1, dir: (d / 16) * Math.PI * 2, size }); CACHE.set(key, t); }
  return t;
}

export function disposeBloodTextures() {
  for (const t of CACHE.values()) t.dispose();
  CACHE.clear();
}

export { MELEE };
