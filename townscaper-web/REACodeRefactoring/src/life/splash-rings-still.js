/**
 * splash-rings-still.js — 原版落水涟漪的静层（「先静后动」拆分，见 STILL-MOTION.md 第③节）。
 * 寿命 / 最大半径常量、躺平在水面的共享环几何、环与泡沫冠的模板材质；不依赖时钟。
 * 动层 splash-rings-motion.js 从环池里复用网格、按出生时刻推半径与不透明度。原版注释见合成器 splash-rings.js。
 */
import * as THREE from 'three';

export const RING_LIFE = 1.0;        // 一圈的寿命（秒）—— 帧里约 1 s 淡完（估计值）
export const RING_MAX_R = 1.55;      // 最大半径（世界单位）—— 约等于参考片里半个房子宽（估计值）
export const FOAM_LIFE = 0.32;       // 泡沫冠：很短，只在触水那一下

/** 冻结套件 { ringGeo, ringMat, foamMat, waterY, scale }：一个环几何反复用，ringMat 是每个环克隆的模板。 */
export function buildSplashKit({ waterY = 0, scale = 1 } = {}) {
  // 环用 RingGeometry：内径靠缩放做，外径固定为 1 → 一个几何体反复用
  const ringGeo = new THREE.RingGeometry(0.93, 1.0, 56, 1);
  ringGeo.rotateX(-Math.PI / 2);          // 躺平在水面上

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ffffff', transparent: true, opacity: 1, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.NormalBlending,
  });

  // 泡沫冠：一小片"炸开"的白色碟子，用同一个环几何体但更短命、更大更淡
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#ffffff', transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    depthWrite: false,
  });
  return Object.freeze({ ringGeo, ringMat, foamMat, waterY, scale });
}
