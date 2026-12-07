/**
 * watervol.js — 一摞采样 SDF 的平面做出的"有体积"的浅水（第三个项目）。
 *
 * 依据：1758251637280268481 "It's simply a stack of planes sampling an SDF I had laying around. Gives a much more fluid vibe
 *   than the basic flipped mesh approach in Bad North and Townscaper"
 *   画面：镜头降低至水面，线框与反射随视角变化；SDF维度未给出。本地同心浅水线只是近似。
 *
 * 做法：
 *   1. 2D 海岸中心距离场：192²采样level1实心，用各向异性精确中心EDT；不是原片3D SDF。
 *   2. N 张水平面，叠在海面上方极小的高度上（第 i 张代表"水下 i 层"），每张只画距离 < 阈值 i 的那一圈，
 *      颜色从浅青到海色，半透明；阈值随时间和噪声轻微起伏 → 一圈套一圈、会流动的浅水。
 *   我们的海面是不透明的，所以平面叠在水面之上而不是之下；这是本地浅滩近似，不证明与原片SDF反射等价。
 *
 * 「先静后动」拆分后本文件是合成器：静层 watervol-still.js（距离场 / 纹理 / 共享平面 / 各层规格），
 * 动层 watervol-motion.js（每层随 uTime 起伏的材质）。导出名、资源结构（1 纹理 + 1 共享几何 + N 材质）与行为不变。
 */

import * as THREE from 'three';
import { buildWaterVolume } from './watervol-still.js';
import { makeVolumeLayerMaterial } from './watervol-motion.js';

export class WaterVolume {
  constructor({ scene, uTime, layers = 6 }) {
    if(!Number.isInteger(layers)||layers<2||layers>32)throw new RangeError('water layers');
    this.uTime = uTime;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.layers = layers;
    this.tex = null;
    this.mats = [];
  }

  set visible(on) { this.group.visible = on; }

  refresh(world, index) {
    if(this.world===world&&this.version===world.version)return;
    const { field, kit } = buildWaterVolume(world, index, this.layers);
    this.clearResources();this.world=world;this.version=world.version;this.field=field;
    if(!field)return;
    this.tex=kit.texture;
    for (const spec of kit.layers) {
      const mat = makeVolumeLayerMaterial(kit, spec, this.uTime);
      const m = new THREE.Mesh(kit.geometry, mat);
      m.position.y = spec.y;
      m.renderOrder = 2.5;   // 在岸边光晕（skirt，2）之后、浪（3）之前
      this.group.add(m);
      this.mats.push(mat);
    }
  }
  clearResources(){
    const geos=new Set(),mats=new Set();for(const m of this.group.children){geos.add(m.geometry);mats.add(m.material)}
    this.group.clear();for(const g of geos)g.dispose();for(const m of mats)m.dispose();this.tex?.dispose();this.tex=null;this.mats=[];
  }
  dispose(){this.clearResources();this.group.removeFromParent();this.world=null;this.version=-1;this.field=null;}

}
