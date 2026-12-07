/**
 * birds.js — 海鸥（生命层：从 REACode 的 src/birds.js 移植，接口改成读 World）。
 *
 * 原文 1244892370392489989（2020-03-31）：
 *   "Better Birdies: 🐦 More bird shaped 🐦 Only has outlines when sitting
 *    🐦 Shuffle about more 🐦 Has reflections 🐦 Flowier flight"
 *
 * 逐帧看到的（23 秒，512²）：
 *   - 停着：胖乎乎的白色海鸥 —— 水滴形身体、圆头、短喙，翅尖和尾巴是浅灰；
 *     成排停在屋脊上，山墙尖上也常有一只；朝向各不相同；一条细深色轮廓线。
 *   - 挪动（shuffle）：停着时不时小跳一步、原地转身、点头。
 *   - 飞：没有轮廓线；宽翅膀，扇几下再滑翔；上白下灰；
 *     在镇子上空绕着大圈"流动"地飞（不是刚性的圆），会从屋顶起飞、再落回屋顶。
 *   - 倒影：鸟在水里有倒影（停着的和飞着的都有）。
 *
 * 实现：
 *   栖息点：从烘好的城镇网格的顶点里找每个屋顶格的最高顶点（屋脊 / 山墙尖），
 *     把同一格里相邻的屋脊顶点连成线段，沿线段每隔 ~0.13 放一个栖位 —— 鸟就排成一排坐在屋脊上。
 *   状态机：sit → takeoff → fly → land → sit；位置连续，不瞬移。
 *     飞行用"转向"：期望方向指向绕镇中心的大圈上前方一点，速度方向每秒最多转一定角度 →
 *     平滑的弧线；转弯时按角速度倾斜（bank）。降落时目标是一个空栖位，越近越慢，最后贴上去。
 *   扇翅：飞行几何里翅膀顶点带"展向距离"属性，顶点着色器按每只鸟的实例属性 aWing（翅膀角度）
 *     绕身体轴转动；扇动 / 滑翔交替。背面（下侧）在片元里压暗 → 上白下灰。
 *   轮廓：只给停着的鸟 —— 同一组实例矩阵再画一遍反向外壳（BackSide、沿法线外扩）。
 *   倒影：同样的实例沿水面镜像（scale.y = -1），颜色取"白色与水色的中点"（和城镇倒影同一思路），
 *     随深度变淡。
 *
 * 「先静后动」拆分（STILL-MOTION.md 第③节）：本文件只做合成，导出名、公开字段与行为不变。
 *   静层 birds-still.js：两套几何 + 五份材质（buildBirdKit）、屋脊栖位 findRoofPerches / ridgeGeometryFromWorld、
 *     城镇 → 冻结栖位 + 大圈中心 / 半径（buildPerchLayout）；
 *   动层 birds-motion.js：实例化簇与 aWing（createBirdRig）、换栖位安置（placeBirds）、状态机推进（stepBirds）、统计，
 *     只读静层；栖位占用记在 this.taken（Map），不再写到栖位对象上。
 */

import * as THREE from 'three';
import { rng32, buildBirdKit, buildPerchLayout, findRoofPerches, ridgeGeometryFromWorld } from './birds-still.js';
import { createBirdRig, placeBirds, stepBirds, birdStats } from './birds-motion.js';

export { findRoofPerches, ridgeGeometryFromWorld };

/* ----------------------------------------------------------- 鸟群 */

export class Birds {
  /**
   * @param {object} o
   * @param {THREE.IUniform} o.water  水色 uniform（倒影取中点色）
   */
  constructor({ scene = null, town = null, grid = null, index = null, levelHeight = 0.5, water, max = 96, seed = 7 } = {}) {
    this.town = town; this.grid = grid; this.index = index; this.levelHeight = levelHeight;
    this.max = max;
    this.rng = rng32(seed);
    this.time = 0;
    this.perches = [];
    this.taken = new Map();
    this.birds = [];
    this.center = new THREE.Vector3();
    this.radius = 6;
    this.size = 1.0;

    this.kit = buildBirdKit({ water });
    const rig = createBirdRig(this.kit, max);
    this.wingAttr = rig.wingAttr;
    this.sit = rig.sit;
    this.sitOutline = rig.sitOutline;
    this.fly = rig.fly;
    this.sitRef = rig.sitRef;
    this.flyRef = rig.flyRef;
    this.reflection = rig.reflection;

    this.group = new THREE.Group();
    this.group.add(this.sit, this.sitOutline, this.fly, this.reflection);
    if (scene) scene.add(this.group);
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.s = new THREE.Vector3();
    this.p = new THREE.Vector3();
  }

  set reflections(on) { this.reflection.visible = on; }
  set visible(on) { this.group.visible = on; }
  get visible() { return this.group.visible; }

  /** 城镇网格重建后：从屋脊顶点重新找栖位（静层），镇子的中心和半径决定飞行的大圈；再安置鸟群（动层）。 */
  refresh(geometry) {
    const { perches, center, radius } = buildPerchLayout(this, geometry);
    this.setPerches(perches, { center, radius });
  }

  /**
   * 城镇变了：换一批栖位。已经停着的鸟如果脚下的栖位没了，就起飞；空中的鸟照常飞，之后落到新栖位上。
   */
  setPerches(perches, { center, radius }) { placeBirds(this, perches, { center, radius }); }

  update(dt) { stepBirds(this, dt); }

  get stats() { return birdStats(this); }

  dispose() {
    this.sit.geometry.dispose(); this.fly.geometry.dispose(); this.kit.flyGeo.dispose();
    for (const m of [this.sit, this.sitOutline, this.fly, this.sitRef, this.flyRef]) m.material.dispose();
  }
}
