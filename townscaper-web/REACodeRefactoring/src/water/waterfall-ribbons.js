/**
 * waterfall-ribbons.js —（第 58 批 c1，实跑验证）原版 REACode engine/waterfall.js 逐字移植（town 传 R World 即可，只用 top）。
 *   1007587812462530561「Proper games have waterfalls」：河格向低邻格掉 ≥ minDrop 级处挂竖白缎带（往下张开、滚动条纹）+ 落水泡沫圈。
 *   R 主场景 water/waterfall.js 的 Waterfalls 规则不同（任意 ≥1 级落差入河/入海、侧向内收 15%）；本模块保留原版规则。
 *
 * ---- 以下为原版注释 ----
 * waterfall.js — 河床掉级的地方长出一条瀑布：竖着的白缎带 + 水下泡沫圈。
 *
 * 原文（x.com/OskSta/status/1007587812462530561, 2018-06-15）：
 *
 *   "Proper games have waterfalls. I'm glad to report that @BadNorthGame is now a
 *    proper game."
 *
 * 画面（20 帧）：深紫蓝色的岛，崖面上挂着**两三条细白竖带**，往下略微张开，
 * 落水处有一圈**白泡沫**（比水面亮、边缘软）；岛转过来时露出第二处、第三处瀑布，
 * 都是"从台地边缘直接垂到水面"，没有沿崖面斜流的。
 *
 * 两个观察决定了实现：
 *   ① 瀑布**只出现在高差 ≥2 级的地方**（一级台阶只是"小跌水"，没有缎带）；
 *   ② 缎带是**分段**的（能看到横向的亮暗节），而且节在**往下走** ——
 *      这不是噪声，是滚动条纹。所以用一个 `aT` 参数做相位，uTime 一推就是水流。
 *
 * 纯数据 + three（会建 mesh）。
 *
 * 「先静后动」拆分后本文件是合成器：静层 waterfall-ribbons-still.js（落点 + 缎带 / 泡沫几何），
 * 动层 waterfall-ribbons-motion.js（滚动条纹材质与相位）。导出名、返回结构与行为不变。
 */

import * as THREE from 'three';
import { buildFallKit, makeFoamDiscMaterial } from './waterfall-ribbons-still.js';
import { makeRibbonMaterial, advanceRibbons } from './waterfall-ribbons-motion.js';

/**
 * 找出所有"河床掉 ≥ minDrop 级"的台阶，并给每一处建一条缎带 + 一个泡沫圈。
 *
 * @param {object} town
 * @param {object} grid
 * @param {{cells:number[]}} rivers
 */
export function createWaterfalls(town, grid, rivers, {
  minDrop = 2,
  // 只保留"落进低处（水面/滩地）"的瀑布。
  // 为什么：河被削在岛内部，`drop>=2` 的台阶有 21 处，但它们都是**峡谷内部**
  // 的跌水，全景一张都看不到；真正落进海里的只有 2 处 —— 参考片里也就是两三处。
  intoLow = 1,
  levelHeight = 0.42,
  width = 0.16,
  segments = 6,
  foamRadius = 0.30,
  opacity = 0.92,
} = {}) {
  const kit = buildFallKit(town, grid, rivers, { minDrop, intoLow, levelHeight, width, segments, foamRadius });
  const sites = kit.sites;
  const group = new THREE.Group();
  const mat = makeRibbonMaterial(opacity);

  const meshes = [];
  for (const piece of kit.pieces) {
    const m = new THREE.Mesh(piece.ribbon, mat);
    m.frustumCulled = false;
    m.userData.overlayOnly = true;
    m.renderOrder = 3;
    group.add(m);
    meshes.push(m);

    // 泡沫：落水点一圈白盘（半透明，靠 alpha 边缘软）
    const foam = new THREE.Mesh(piece.foam, makeFoamDiscMaterial());
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(...piece.foamAt);
    foam.userData.overlayOnly = true;
    foam.renderOrder = 3;
    group.add(foam);
    meshes.push(foam);
  }

  return {
    group,
    sites,
    update(dt, t) { advanceRibbons(mat, dt, t); },
    stats() {
      return {
        falls: sites.length,
        maxDrop: sites.reduce((a, s) => Math.max(a, s.drop), 0),
        // 每处瀑布的落差（世界单位），用来确认"只在高差 ≥2 级处出现"
        drops: sites.map((s) => +s.drop.toFixed(2)),
      };
    },
    dispose() {
      for (const m of meshes) { m.geometry.dispose(); if (m.material !== mat) m.material.dispose(); }
      mat.dispose();
    },
  };
}
