// 龙纛队的可见形象：明代凤翅银盔扎甲士兵 ×3（dragonSoldier.js，2026-11-28 用户参照截屏）。
// 战斗逻辑仍是 REA 单位；这里给每个 REA 单位挂一个模型，每帧跟随位置，
// 并让 vendor battle.js 跳过该单位的方块画法（u.tmRig）。
import * as THREE from 'three';
import { createDragonSoldier } from './dragonSoldier.js';
import { SOLDIER_HEIGHT_M } from '../rea/reaBattleStage.js?v=ringstreet-r5';

const DRAGON_SCALE = 3;   // 用户指定：士兵放大 3 倍

/** kind: 'pike' | 'foot' | 'bow'。返回已加进 stage.anchor 的模型（初始隐藏）。 */
export function createDragonRig(stage, kind) {
  const root = createDragonSoldier(kind);
  // 按舞台尺度把模型高度定为 3 × 1.7 m（舞台单位 = scale 米）
  const box = new THREE.Box3().setFromObject(root), raw = Math.max(1e-6, box.max.y - box.min.y);
  root.scale.setScalar((DRAGON_SCALE * SOLDIER_HEIGHT_M / stage.scale) / raw);
  root.name = `dragon-rig-${kind}`;
  root.traverse((o) => { o.frustumCulled = false; });
  stage.anchor.add(root);
  root.visible = false;
  return root;
}

/** 每帧把挂在 REA 单位上的模型摆到单位位置（u.face 0 = 朝 +z；模型本地 +X 为前）。 */
export function syncDragonRig(stage, u) {
  const r = u.tmRig; if (!r) return;
  const vo = stage.view.visualOffset ? stage.view.visualOffset(u.x, u.z) : 0;
  r.visible = true;
  r.position.set(u.x, (u.y || 0) + vo, u.z);
  r.rotation.set(u.dead ? Math.PI / 2 : 0, u.face || 0, 0, "YXZ");
}
