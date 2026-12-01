import * as THREE from 'three';
import { createWarshipV6 } from '../../assets/warshipV6.js';

// 维京登陆艇换罗马战舰模型（用户要求 2026-11-28）：REA 原版 #longship 是 ~1.28 单位长的低模挤出船；
// 这里包一层 warshipV6（船头朝 +x，与长船同向），缩到同一脚印——vendor battle.js 里
// 船员站位 y≈+0.03、尾迹 0.55*boatScale、撞滩半径 0.6 等全都按这个尺寸写的。
const TARGET_LEN = 1.28;   // #longship 船长（x ∈ [-0.64, 0.64]）
const DECK_Y = 0.664;      // warship 甲板高（boardingContract.rootPoint.y，模型米级）

export function createVikingWarshipBoat(battle) {
  const ship = createWarshipV6();
  const box = new THREE.Box3().setFromObject(ship);
  ship.scale.setScalar(TARGET_LEN / (box.max.x - box.min.x));
  ship.position.y = 0.03 - DECK_Y * ship.scale.x;   // 甲板面对齐长船船员站位高度
  const root = new THREE.Group();
  root.add(ship);
  root.userData.warship = ship;   // battle 每帧驱动划桨 / 卸载跳板
  // 尾迹粒子和 vendor #longship 同款（battle 更新循环直接写 userData.wake.geometry）
  root.userData.wake = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ color: '#ffffff', size: 3, sizeAttenuation: false, transparent: true, opacity: 0.9 }));
  battle.group.add(root.userData.wake);
  return root;
}
