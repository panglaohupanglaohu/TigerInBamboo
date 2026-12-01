/**
 * rig-figure.js — 单个骨架小人（非实例化），几何与 battle.js / battle-g3 的实例批逐件同尺寸：
 * 身体圆柱 + 头球 + 盾 + 两臂 + 两脚 + 剑 / 斧 / 弓。供 anim-rig.html 预览与能力层 combat.keyframe-rig 用；
 * 主战斗走 battle-g3 的 InstancedMesh 路径，矩阵同样来自 keyframe-rig.rigMatrices。
 */
import * as THREE from 'three';
import { rigMatrices } from '../core/keyframe-rig.js';

const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: .85, flatShading: true });

export function rigFigureGeometry() {
  const body = new THREE.CylinderGeometry(0.035, 0.055, 0.12, 7).translate(0, 0.06, 0);
  const head = new THREE.SphereGeometry(0.035, 8, 6).translate(0, 0.145, 0);
  const shield = new THREE.CylinderGeometry(0.04, 0.04, 0.01, 10).rotateX(Math.PI / 2).translate(0, 0.07, 0.05);
  const arm = new THREE.BoxGeometry(.017, .058, .017).translate(0, -.029, 0);
  const foot = new THREE.BoxGeometry(.02, .012, .034).translate(0, .006, 0);
  const blade = new THREE.BoxGeometry(.008, .078, .005).translate(0, -.045, 0);
  const bow = new THREE.TorusGeometry(.045, .0035, 4, 12, Math.PI)
    .applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)).translate(0, .045, 0);
  return { body, head, shield, arm, foot, blade, bow };
}

export class RigFigure {
  /** colors：{ body, head, shield }；weapon：sword | axe | bow | none。 */
  constructor({ body = '#c8463c', head = '#efe6d2', shield = '#7d2f2a', weapon = 'sword' } = {}) {
    const G = rigFigureGeometry();
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false;
    this.weapon = weapon;
    const mk = (geo, color) => { const m = new THREE.Mesh(geo, std(color)); m.matrixAutoUpdate = false; m.castShadow = true; this.group.add(m); return m; };
    this.parts = {
      torso: mk(G.body, body), head: mk(G.head, head), shield: mk(G.shield, shield),
      armL: mk(G.arm, body), armR: mk(G.arm.clone(), body), footL: mk(G.foot, '#3b3129'), footR: mk(G.foot.clone(), '#3b3129'),
      blade: mk(G.blade, '#dcd8cf'), bow: mk(G.bow, '#8a5a32'),
    };
    this.base = new THREE.Matrix4();
  }

  /** 基座（脚底原点、朝 +z）+ 通道 → 各部件 matrix。返回 rigMatrices 结果供测试 / 统计。 */
  pose(ch, { base, extraTwist = 0, headYaw = 0, headRoll = 0 } = {}) {
    if (base) this.base.copy(base);
    const M = rigMatrices(ch, { extraTwist, weapon: this.weapon, headYaw, headRoll });
    const P = this.parts, set = (mesh, arr, extra) => {
      mesh.visible = !!arr; if (!arr) return;
      mesh.matrix.multiplyMatrices(this.base, new THREE.Matrix4().fromArray(arr));
      if (extra) mesh.matrix.multiply(extra);
    };
    set(P.torso, M.torso); set(P.head, M.head); set(P.armL, M.armL); set(P.armR, M.armR); set(P.footL, M.footL); set(P.footR, M.footR);
    set(P.shield, this.weapon === 'bow' ? null : M.shield);
    set(P.bow, this.weapon === 'bow' ? M.hand : null);
    set(P.blade, this.weapon === 'bow' ? null : M.hand, this.weapon === 'axe' ? new THREE.Matrix4().makeScale(1.6, 1.25, 1) : null);
    this.group.updateMatrixWorld(true);
    return M;
  }

  dispose() { for (const m of Object.values(this.parts)) { m.geometry.dispose(); m.material.dispose(); } }
}
