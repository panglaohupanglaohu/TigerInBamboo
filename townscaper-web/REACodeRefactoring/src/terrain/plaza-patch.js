// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/plazapatch.js → R src/terrain/plaza-patch.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
// plazapatch.js — 把 groundpatches 的「整块色斑 + 细缝」落到真 3D 铺地上
//
// 素材与量测来自 src/groundpatches.js（1671840905957978113 / f010.png）：
//   · 平地不是往一个色上撒噪点，是**一整块一整块**不同色相/明度的斑，
//     块内基本恒定、块间跳变（cream L≈236 / ochre L≈200，ΔL≈36）；
//   · 斑与斑之间一条 1.5–2px 的暗橄榄缝，缝外侧还有一圈 ~4px 的阴影让缝"软"下来；
//   · 实测：格 40、缝宽 1.5、覆盖 10.2%。2px/40px ≈ 5%…缝+软边合计才到 10.2%。
//
// 原文说了什么 → 为什么这样做
//   原文只有一句 "Hmm.. I thought it was gonna be too wacky but maybe it's kinda cool"，
//   没有任何实现说明 —— 所以这里不发明"噪声地面"，只做画面里读得出的三件事：
//   ① 块内恒定、块间跳变：把 mesh.js 原来的 **每格** 随机（hash01(cell.id*7) > 0.5）
//      换成**按块**取色。原来的写法在实机上就是一层逐格雪花，与 f010 的"大块斑"不是一回事。
//   ② 块的尺寸：f010 里一格 40px，同一片平地横跨约 10 格 → 一块 ≈ 2 个 tile。
//      3D 里 tile 就是 quad grid 的一格，所以 block = 2 cells。（**估计值**：视频里没有
//      绝对尺度，只有"一块跨几格"这个比值，取整到 2。）
//   ③ 缝：块边界那一格的内侧压暗一档（PATCH.innerDarken 的两倍，因为这里只有一格
//      分辨率可用来表达"缝 + 软边"两件事），对应实测的 1.5px 缝 + 4px 软边。
//
// 颜色不动：网格里已有的 pavement/pavementAlt 两个灰阶本来就是这个量级的两族色，
// 直接复用，避免把奶油/姜黄（实拍是石头城的黄色地面）硬搬到这座灰石镇上。

import { PATCH } from './ground-patches.js';

export const PLAZA = Object.freeze({
  blockCells: 2,             // 一块 = 2 格（f010: 40px 格 / 一块约跨 2 格 —— 估计值）
  seamDarken: PATCH.innerDarken * 2, // 0.14：块边界一格压暗，代替"缝 + 软边"
  seamFrac: PATCH.seamW / PATCH.cell, // 1.5/40 = 0.0375，用于判定边界格宽度
});

const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** 世界坐标 → 块 id（整数对） */
export function blockOf(cx, cz, block = PLAZA.blockCells) {
  return [Math.floor(cx / block), Math.floor(cz / block)];
}

/**
 * 这一块是亮族还是暗族。返回 0/1，两个值直接索引 pavement / pavementAlt。
 * 用块中心做哈希，保证**块内所有格子取到同一个值**（这就是"块内恒定"）。
 */
export function blockTone(cx, cz, block = PLAZA.blockCells) {
  const [bx, bz] = blockOf(cx, cz, block);
  return hash2(bx, bz) > 0.5 ? 1 : 0;
}

/**
 * 是不是块边界格（四个方向里只要有一格的块 id 不同 → 边界）。
 * 用 1/4 格步长采样，避免刚好落在格心时判断不到边界。
 */
export function onSeam(cx, cz, block = PLAZA.blockCells) {
  const [bx, bz] = blockOf(cx, cz, block);
  const eps = block * 0.25;
  for (const [dx, dz] of [[eps, 0], [-eps, 0], [0, eps], [0, -eps]]) {
    const [nx, nz] = blockOf(cx + dx, cz + dz, block);
    if (nx !== bx || nz !== bz) return true;
  }
  return false;
}

/**
 * 给铺地一格算明度系数。
 *
 * @param {number} cx  格心世界 x
 * @param {number} cz  格心世界 z
 * @param {{block?:number, seam?:boolean}} o
 * @returns {number} 乘到顶点色上的系数（1 = 原色）
 */
export function plazaShade(cx, cz, o = {}) {
  const block = o.block ?? PLAZA.blockCells;
  let k = 1;
  // 块边界的格子压暗：一格表达不了 1.5px 的缝，所以用它代替"缝 + 外圈软边"
  if (o.seam !== false && onSeam(cx, cz, block)) k *= 1 - PLAZA.seamDarken;
  return k;
}

/**
 * 逐块铺色统计（lab 与验证脚本用）：返回 200×200 的块分布，
 * 用来确认"块内恒定"这件事在真网格上成立。
 */
export function toneCensus(cells, block = PLAZA.blockCells) {
  const seen = new Map();
  let seams = 0;
  for (const c of cells) {
    const key = blockOf(c.cx, c.cz, block).join(',');
    if (!seen.has(key)) seen.set(key, blockTone(c.cx, c.cz, block));
    if (onSeam(c.cx, c.cz, block)) seams++;
  }
  const tone0 = [...seen.values()].filter((v) => v === 0).length;
  return {
    blocks: seen.size,
    tone0,
    tone1: seen.size - tone0,
    seamCells: seams,
    seamPct: cells.length ? +((seams / cells.length) * 100).toFixed(2) : 0,
  };
}
