/**
 * waterfall.js — 瀑布（1007587812462530561 "Proper games have waterfalls"）。
 * 画面（Bad North）：深色台地边上一道道白色水帘，从河口垂到海面，脚下一道白沫带。
 *
 * 第 309 轮按片内近景重改形制（原先是「占边长 70% 的矩形帘 + 26 列粗白条 + 圆片白沫」）：
 * 8× 裁切（frame-0470，`artifacts/coverage/1007587812462530561-review.md`）读出的形制是
 *  ① **窄舌**：水只在凹口里约 3 成宽度上下挂，凹口两侧的暗色墙面看得见 —— 不是把整条边填满；
 *  ② **圆头**：顶端是贴着崖唇的一个圆顶（水刚翻过唇口鼓起来），不是一条平口；
 *  ③ **几乎没有竖条纹**：这一档缩放下帘面是平滑的竖直渐变（冷蓝灰 → 白），原来的 26 列粗白条是加戏；
 *  ④ **沿崖沫带**：脚口的白是顺着墙根摊开的一条**带子**（沿边比帘宽、往海面一侧渐隐、边缘碎），
 *     不是以落点为圆心的正圆片。
 *
 * 做法：河格的边，外面更低（另一段河 / 海），就从河面挂一片竖直的水帘到下面的面；
 * 轮廓（圆头 / 细腰 / 脚口微张）与沫带都在着色器里按归一化横坐标算，几何仍是每道帘 6 顶点。
 *
 * 第 332 轮补「凹口内壁」（r309 记的那条缺口）：片内 f0460 6× 裁切显示水不是贴平墙下的，
 * 而是从崖壁上**切进去的圆顶壁龛**里下来 —— 龛壁比墙面亮一档（朝上收天光）、沿边一圈压暗、
 * 水舌中线从半高往下有一道近黑窄槽。用一片贴片（NOTCH_W / NOTCH_UP）画在墙前，体素不动。
 *
 * 第 368 轮把 r362 留下的两条形制差收掉（都是 7× 裁切重测后直接改常数，体素仍零改动）：
 *  ① 帘/龛宽 0.63 → **0.85**（CURTAIN_W 0.44 → 0.595），片内白水几乎占满拱口，两侧只剩一线暗墙；
 *  ② 水头从崖唇下移到**龛顶下 0.15 落差**（HEAD_DROP），龛顶与水头之间露出一小段偏蓝内壁。
 *
 * 「先静后动」拆分后本文件是合成器：静层 waterfall-still.js（形制常量 / 壁龛材质 / 三份几何的确定构建），
 * 动层 waterfall-motion.js（帘与沫带随 uTime 流动的材质）。导出名与行为不变。
 */

import * as THREE from 'three';
import { makeNotchMaterial, buildWaterfallGeometry } from './waterfall-still.js';
import { makeCurtainMaterial, makeFoamMaterial } from './waterfall-motion.js';
export { CURTAIN_W, FOAM_ALONG, FOAM_OUT, HEAD_T, NOTCH_W, NOTCH_UP, HEAD_DROP } from './waterfall-still.js';

export class Waterfalls {
  constructor({ scene, levelHeight = 0.5, uTime }) {
    this.L = levelHeight;
    this.uTime = uTime;
    this.mat = makeCurtainMaterial(uTime);
    this.foamMat = makeFoamMaterial(uTime);
    this.sheet = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.foam = new THREE.Mesh(new THREE.BufferGeometry(), this.foamMat);
    this.sheet.renderOrder = 3; this.foam.renderOrder = 4;
    this.sheet.frustumCulled = this.foam.frustumCulled = false;
    // 凹口壁龛（r332）：片内 f0460 6× 裁切读出「水是从崖壁上切进去的圆顶壁龛里下来的」——
    // 龛内壁比墙面**亮**（朝上收天光），沿边一圈压暗（自遮蔽），水舌中线从半高往下有一道近黑窄槽。
    // 体素零改动（r307 的取舍），只用一片贴片画在墙面前方 0.018，帘子（3）盖在它上面。
    this.notchMat = makeNotchMaterial();
    this.notch = new THREE.Mesh(new THREE.BufferGeometry(), this.notchMat);
    this.notch.renderOrder = 2;
    this.notch.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.notch, this.sheet, this.foam);
    scene.add(this.group);
    this.count = 0;
  }

  set visible(on) { this.group.visible = on; }

  refresh(world, shape) {
    const { sheet, notch, foam, count } = buildWaterfallGeometry(world, shape, this.L);
    this.sheet.geometry.dispose(); this.sheet.geometry = sheet;
    this.notch.geometry.dispose(); this.notch.geometry = notch;
    this.foam.geometry.dispose(); this.foam.geometry = foam;
    this.count = count;
    return count;
  }
}
