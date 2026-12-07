/**
 * splash-c07-still.js — C07 冠状水花的静层（「先静后动」拆分，见 STILL-MOTION.md 第③节）。
 * 形态常量（条数 / 冠寿命 / 环寿命 / 各圈错相）、事件槽上限，以及三份不随时钟变的底子：
 * 竖起的冠状细条（底边在 y=0）、躺平的单位环、飞沫的点材质。动层 splash-c07-motion.js 用共享这两份几何缓冲的包装几何
 * 挂逐实例的出生时刻 / 角度属性并推进飞沫；形态说明见合成器 splash-c07.js。
 */
import * as THREE from 'three';

export const CROWN_STRIPS = 10, CROWN_LIFE = 0.9, RING_LIFE = 3.8, RING_DELAYS = Object.freeze([0, 0.22, 0.5]);
export const MAXE = 24;   // 同时存在的水花事件

/** 冻结套件 { strip, ring, dropMaterial }：一条冠状竖条（PlaneGeometry 1×1×1×4，上移半格）、内径 0.8 的躺平环、飞沫点材质。 */
export function buildCrownKit() {
  const strip = new THREE.PlaneGeometry(1, 1, 1, 4); strip.translate(0, 0.5, 0);
  const ring = new THREE.RingGeometry(0.8, 1, 64, 1); ring.rotateX(-Math.PI / 2);
  const dropMaterial = new THREE.PointsMaterial({ size: 0.06, color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
  return Object.freeze({ strip, ring, dropMaterial });
}
