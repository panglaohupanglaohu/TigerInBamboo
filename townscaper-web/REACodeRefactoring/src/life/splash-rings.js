/**
 * splash-rings.js —（第 58 批 c1，实跑验证）原版 REACode engine/splash.js 逐字移植：落水 = 3 圈错相独立涟漪 + 白泡沫冠，
 *   另有 pulse 软环（木桩边周期小环）；环池 maxRings 复用。
 *   1258421104756097029「We were long overdue for some splashier splashes」
 *   R 主场景 life/effects.js 用的是 life/splash-c07.js 的皇冠水花（另一设计），本模块并存。
 *
 * ---- 以下为原版注释 ----
 * splash.js — 水滴落水的涟漪：环是**一圈一圈生出来的**，不是一个 shader 里的同心圆。
 *
 * 原文（x.com/OskSta/status/1258421104756097029, 2020-05-07）：
 *
 *   "We were long overdue for some splashier splashes"
 *
 * 画面（24 帧，1080²，侧视运河）：屋檐上一滴水落下来（第 4~8 帧是一条白色细竖条），
 * 触水的一瞬间炸出一小圈**白色泡沫冠**，随后 2~3 圈极细的**环形涟漪**由内向外推开，
 * 大约 1 秒内扩散到房子宽度的一半、同时淡到看不见。另外木桩周围一直有更小的、
 * 周期性的环（船靠岸那种）。
 *
 * 为什么不用"shader 里的同心圆"：片子里每一圈是**各自独立的**——出生时间不同、
 * 扩散速度接近但相位不同、寿命也不同（内圈先淡）。用一个解析函数画同心圆，
 * 所有圈的相位被绑死，看起来像塑料。
 *
 * 参数来源：几何比例从帧里量（环最终半径 ≈ 房子宽度的一半，寿命 ≈ 1.0 s），
 * 扩散速度按"半径/寿命"推出来；具体数值是估计值，标注在下面。
 *
 * 「先静后动」拆分后本文件是合成器：静层 splash-rings-still.js（常量 / 共享环几何 / 模板材质），
 * 动层 splash-rings-motion.js（环池、待生环、逐帧半径与淡出）。导出名、返回结构与行为不变。
 */

import * as THREE from 'three';
import { buildSplashKit } from './splash-rings-still.js';
import { createSplashMotion } from './splash-rings-motion.js';

/**
 * @param {THREE.Scene} scene
 * @param {object} opts
 *   waterY   水面高度
 *   scale    整体缩放（场地大小不同时用）
 *   quality  环的分段数相关的倍率
 */
export function createSplash(scene, { waterY = 0, scale = 1, maxRings = 64 } = {}) {
  const group = new THREE.Group();
  group.renderOrder = 3;
  scene.add(group);

  const kit = buildSplashKit({ waterY, scale });
  const { impact, pulse, update, stats, rings } = createSplashMotion(kit, group, { maxRings });

  return {
    group, impact, pulse, update, stats,
    dispose() {
      kit.ringGeo.dispose(); kit.ringMat.dispose(); kit.foamMat.dispose();
      for (const r of rings) r.material.dispose();
      scene.remove(group);
    },
  };
}
