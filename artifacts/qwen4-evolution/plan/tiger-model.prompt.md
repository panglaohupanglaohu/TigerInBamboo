资产 id: tiger-model
资产: 斑阑·虎 —— 3D模型/材质/配色/骨骼
需覆盖维度: model, material, color, skeleton

输出 JSON 结构：
{"asset":"<id>","name":"<中文名>","summary":"<一句话总评原设计>",
 "issues":[{"id":"<asset>-1","dimension":"model|material|color|skeleton|motion|habit","title":"<缺陷标题>",
   "evidence":{"file":"<相对仓库路径>","function":"<函数/方法名>","quote":"<逐字引用的一小段原代码，≤160字符>"},
   "why_wrong":"<为什么不对：解剖/美术/动画/行为学依据>","goal":"<进化目标>",
   "change":{"file":"<文件>","function":"<函数>","approach":"<具体改法：参数/算法/结构>"},
   "visible_effect":"<进化后在画面中肉眼能看到什么>","priority":1-3,"risk":"<风险与回滚点>"}],
 "first_generation":"<建议第一代先进化哪一条 issue id 及理由>"}
要求：issues 4~7 条，覆盖本资产列出的每个维度至少 1 条；evidence.quote 必须真实存在于给你的代码中。

# 真实源码

### frontend/assets/swampTiger/moebiusTiger.js 第1-551行
// =====================================================================
//  湖沼墨虎（Moebius Swamp Tiger）
//  - 体积再缩：在先前 0.63 基础上再 ×∛(1/4) ≈ 0.40（约原体积 1/16）
//  - 四足贴地：模型脚底对齐 local y=0；路径高度叠加球面 drop，避免“走斜面”
//  - 斑纹贴图 / 腰 2/3 / 黑身白掌 / 灯谜气泡
// =====================================================================
import * as THREE from '../vendor/three/three.module.js';
import { addOutline, toonMat, OUTLINE } from './toon.js';
import { registerLocalLight } from './localLightRegistry.js';
import { applyOptimizedTigerGeometry } from './tigerGeometry.js';
import { prepareTigerAnatomy } from './tigerAnatomy.js';

const BODY_BLACK = 0x121214; // 身体墨黑
const PAW_WHITE = 0xf4f1ea; // 脚掌白
const PATCH_WHITE = 0xe8e4dc; // 面部少量白
const EYE_RED = 0xff3b30;
const EYE_LIGHT = 0xff2d55;
const NOSE_INK = 0x0a0a0c;

/** 再缩小到约当前 1/4 体积：0.63 * ∛0.25 ≈ 0.40 */
export const TIGER_SCALE = 0.4;
/** 腰部相对原宽的收缩 */
const WAIST_MUL = 2 / 3;

/* ---------------- 虎纹 Canvas 贴图（无几何条棍） ---------------- */
let _stripeMap = null;
function getTigerStripeMap() {
  if (_stripeMap) return _stripeMap;
  const w = 256;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  // 底：墨黑
  ctx.fillStyle = "#141416";
  ctx.fillRect(0, 0, w, h);
  // 斑纹：略亮的墨灰/深靛不规则竖条（黑底上可辨）
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    const x = ((i + 0.3) / stripes) * w + (Math.sin(i * 2.1) * 6);
    const bw = 5 + (i % 3) * 3 + Math.abs(Math.sin(i * 1.7)) * 4;
    const grad = ctx.createLinearGradient(x, 0, x + bw, 0);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.35, "rgba(48,48,56,0.95)");
    grad.addColorStop(0.5, "rgba(28,28,34,1)");
    grad.addColorStop(0.65, "rgba(48,48,56,0.95)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    // 波浪边缘虎纹
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= h; y += 4) {
      const wobble = Math.sin(y * 0.08 + i) * 3.5 + Math.sin(y * 0.03 + i * 0.5) * 2;
      ctx.lineTo(x + bw * 0.5 + wobble, y);
    }
    for (let y = h; y >= 0; y -= 4) {
      const wobble = Math.sin(y * 0.08 + i) * 3.5 + Math.sin(y * 0.03 + i * 0.5) * 2;
      ctx.lineTo(x - bw * 0.5 + wobble, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  // 少量横向断纹
  ctx.strokeStyle = "rgba(40,40,48,0.7)";
  ctx.lineWidth = 3;
  for (let j = 0; j < 6; j++) {
    const y = 16 + j * 18;
    ctx.beginPath();
    ctx.moveTo(10, y);
    for (let x = 10; x < w - 10; x += 8) {
      ctx.lineTo(x, y + Math.sin(x * 0.05 + j) * 4);
    }
    ctx.stroke();
  }
  _stripeMap = new THREE.CanvasTexture(c);
  _stripeMap.wrapS = THREE.RepeatWrapping;
  _stripeMap.wrapT = THREE.RepeatWrapping;
  _stripeMap.repeat.set(2.2, 1.4);
  _stripeMap.colorSpace = THREE.SRGBColorSpace;
  _stripeMap.needsUpdate = true;
  return _stripeMap;
}

/** 低多边化 + 描边入组 */
function tp(group, geo, mat, thickness = OUTLINE.character) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  addOutline(mesh, thickness);
  group.add(mesh);
  return mesh;
}

function bodyMat() {
  return toonMat(BODY_BLACK, {
    flatShading: true,
    map: getTigerStripeMap(),
    emissive: 0x1a1a22,
    emissiveIntensity: 0.12,
  });
}

function solidMat(color, emissive = 0x0a0a0c) {
  return toonMat(color, { flatShading: true, emissive, emissiveIntensity: 0.08 });
}

/* -------------------------------------------------------------------
 *  资产本体：createMoebiusTiger() → THREE.Group
 * ------------------------------------------------------------------- */
export function createMoebiusTigerModel(rnd = Math.random, { optimizedGeometry = true, anatomy = true } = {}) {
  const tigerGroup = new THREE.Group();
  tigerGroup.name = "moebius-cyber-ink-tiger";

  const matBody = bodyMat(); // 黑身 + 斑纹贴图
  const matPaw = solidMat(PAW_WHITE, 0x2a2824);
  const matPatch = solidMat(PATCH_WHITE, 0x222018);
  const matNose = solidMat(NOSE_INK, 0x050506);

  /* ---------- 骨骼层级（脚底最终对齐 local y=0） ---------- */
  // 腿几何：髋 y=LEG_HIP_Y，掌底相对髋 ≈ -1.536 → 髋=1.536 时脚底≈0
  const LEG_HIP_Y = 1.54;
  const BODY_CENTER_Y = 1.62; // 躯干中心（肩高感）
  const bodyGroup = new THREE.Group();
  bodyGroup.name = "tiger-body";
  bodyGroup.position.y = BODY_CENTER_Y;
  tigerGroup.add(bodyGroup);

  /* ---------- 1. 躯干：黑身斑纹贴图；腰宽 = 原 2/3 ---------- */
  // 原 scale (1.5, 1.2, 2.8) → 腰向 × 2/3
  const torso = tp(
    bodyGroup,
    new THREE.SphereGeometry(1, 10, 8),
    matBody,
    OUTLINE.character
  );
  torso.scale.set(1.5 * WAIST_MUL, 1.2 * WAIST_MUL, 2.8);
  torso.name = "tiger-torso";

  const haunch = tp(
    bodyGroup,
    new THREE.SphereGeometry(0.82, 8, 6),
    matBody,
    OUTLINE.character
  );
  haunch.scale.set(1.25 * WAIST_MUL, 1.05 * WAIST_MUL, 1.3);
  haunch.position.set(0, 0.05, -2.0);

  // 前胸略鼓（仍黑身贴图），不恢复腰宽
  const chest = tp(
    bodyGroup,
    new THREE.SphereGeometry(0.7, 8, 6),
    matBody,
    OUTLINE.characterDetail
  );
  chest.scale.set(1.15 * WAIST_MUL, 1.0 * WAIST_MUL, 1.1);
  chest.position.set(0, 0.08, 1.65);

  /* ---------- 2. 头 ---------- */
  const headGroup = new THREE.Group();
  headGroup.name = "tiger-head";
  headGroup.position.set(0, 0.72, 2.42);
  bodyGroup.add(headGroup);

  const skull = tp(headGroup, new THREE.SphereGeometry(1, 9, 7), matBody, OUTLINE.character);
  skull.scale.set(1.02, 0.92, 1.12);
  for (const s of [-1, 1]) {
    const cheek = tp(
      headGroup,
      new THREE.SphereGeometry(0.62, 7, 5),
      matBody,
      OUTLINE.characterDetail
    );
    cheek.scale.set(0.72, 0.62, 0.85);
    cheek.position.set(s * 0.42, -0.28, 0.62);
    cheek.rotation.y = s * 0.5;
  }
  for (const s of [-1, 1]) {
    const ear = tp(
      headGroup,
      new THREE.ConeGeometry(0.26, 0.5, 4),
      matBody,
      OUTLINE.characterDetail
    );
    ear.position.set(s * 0.55, 0.82, 0.05);
    ear.rotation.z = -s * 0.35;
    ear.rotation.x = -0.15;
  }

  /* ---------- 红宝石眼 ---------- */
  const matEye = new THREE.MeshBasicMaterial({ color: EYE_RED, fog: false });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 10), matEye);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(s * 0.42, 0.14, 0.98);
    eye.rotation.y = s * 0.32;
    eye.raycast = () => {};
    headGroup.add(eye);
    const glow = new THREE.PointLight(EYE_LIGHT, 0.9, 5, 2);
    glow.position.set(s * 0.5, 0.16, 1.25);
    headGroup.add(glow);
    // K4：虎眼点光迁入 registry（owner 派生稳定 id：moebius-tiger-eye#0/#1）
    registerLocalLight(glow, {
      owner: "moebius-tiger-eye",
      kind: "point",
      color: EYE_LIGHT,
      intensity: 0.9,
      radius: 5,
      priority: 4,
    });
  }

  /* ---------- 面部少量白斑（口鼻） ---------- */
  const muzzle = tp(
    headGroup,
    new THREE.SphereGeometry(1, 6, 5),
    matPatch,
    OUTLINE.characterDetail
  );
  muzzle.scale.set(0.38, 0.28, 0.12);
  muzzle.position.set(0, -0.34, 1.02);
  muzzle.rotation.x = 0.15;

  const nose = tp(
    headGroup,
    new THREE.ConeGeometry(0.12, 0.16, 4),
    matNose,
    OUTLINE.characterDetail
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.16, 1.14);

  /* ---------- 3. 四足：黑腿 + 白脚掌，静止时四足平落（无永久前倾弯） ---------- */
  /** @type {THREE.Group[]} */
  const legs = [];
  const legX = 0.92 * WAIST_MUL + 0.15;
  // bend 仅作行走动画基线 0，避免静止像站在斜坡上
  const legSlots = [
    { x: -legX, z: 1.55, bend: 0 },
    { x: legX, z: 1.55, bend: 0 },
    { x: -legX - 0.04, z: -1.55, bend: 0 },
    { x: legX + 0.04, z: -1.55, bend: 0 },
  ];
  // 大腿长 + 脚掌使掌底在 leg 局部 y ≈ -LEG_HIP_Y
  const THIGH_H = 1.2;
  const PAW_H = 0.36;
  for (const slot of legSlots) {
    const leg = new THREE.Group();
    leg.position.set(slot.x, LEG_HIP_Y, slot.z);
    leg.rotation.x = 0;
    const upper = tp(
      leg,
      new THREE.CylinderGeometry(0.28, 0.36, THIGH_H, 5),
      matBody,
      OUTLINE.character
    );
    upper.position.y = -THIGH_H * 0.5;
    // 白色脚掌：底面贴 leg 局部 y = -LEG_HIP_Y → 世界 y=0
    const paw = tp(
      leg,
      new THREE.CylinderGeometry(0.34, 0.4, PAW_H, 5),
      matPaw,
      OUTLINE.character
    );
    paw.position.y = -THIGH_H - PAW_H * 0.5 + 0.02;
    const pad = tp(
      leg,
      new THREE.SphereGeometry(0.14, 5, 4),
      solidMat(0xfff8f0, 0x2a2420),
      OUTLINE.characterDetail
    );
    pad.scale.set(1.15, 0.28, 1.2);
    // 肉垫贴地：略低于脚掌中心
    pad.position.set(0, -THIGH_H - PAW_H + 0.04, 0.04);
    tigerGroup.add(leg);
    legs.push(leg);
  }

  // 脚底对齐 local y=0（量脚掌底，上移整组内容）
  {
    tigerGroup.updateMatrixWorld(true);
    let minY = Infinity;
    for (const leg of legs) {
      leg.updateMatrixWorld(true);
      leg.traverse((o) => {
        if (!o.isMesh || o.userData.isOutline) return;
        const box = new THREE.Box3().setFromObject(o);
        if (box.min.y < minY) minY = box.min.y;
      });
    }
    if (Number.isFinite(minY) && Math.abs(minY) > 1e-4) {
      // 未缩放组内：把脚底抬到 0
      bodyGroup.position.y -= minY;
      for (const leg of legs) leg.position.y -= minY;
    }
  }

  /* ---------- 4. 毛笔形分段尾（结构仿阿狸，色：黑身 + 白尖） ----------
   * 与 fox createWalkingFox 同构：链沿局部 +Y 竖起，后仰 lean，
   * 8 节 Cylinder 根细→中鼓→尖细；末 2 节乳白，前节焦黑。
   * 虎身坐标：+Z 头 / -Z 尾 / +Y 上 → 后仰用 rotation.x（负=朝身后 -Z）
   * 左右甩用 rotation.z（与狐的 rotation.x 左右对应）
   */
  const TAIL_OUT = 0.032;
  const matTailInk = solidMat(0x1a1a1c, 0x0e0e12); // 黑
  const matTailTip = solidMat(0xf4f7ed, 0x2a2820); // 白尖 #F4F7ED

  const BODY_W_T = 1.5 * WAIST_MUL; // 腰收后的身宽
  const TAIL_TOTAL = 5.4; // 约一体长的蓬松大尾
  const TAIL_R_PEAK = BODY_W_T * 0.4;

  /** 毛笔半径倍率 s∈[0,1]：根细 → 0.42 最鼓 → 尖细（同阿狸） */
  function brushRadiusMul(s) {
    const t = THREE.MathUtils.clamp(s, 0, 1);
    const peakAt = 0.42;
    if (t <= peakAt) {
      const k = t / peakAt;
      const ease = k * k * (3 - 2 * k);
      return 0.12 + (1.0 - 0.12) * ease;
    }
    const k = (t - peakAt) / (1 - peakAt);
    const ease = k * k;
    return 1.0 + (0.08 - 1.0) * ease;
  }
  function brushRadius(s) {
    return Math.max(0.04, brushRadiusMul(s) * TAIL_R_PEAK);
  }

  // 8 节权重（同阿狸）
  const SEG_W = [0.08, 0.1, 0.12, 0.14, 0.14, 0.14, 0.14, 0.14];
  const SEG_N = SEG_W.length;
  const segH = SEG_W.map((w) => TAIL_TOTAL * w);
  // 沿尾长微弧（在 lean 平面内，非左右）
  const baseBendLean = [2, 1, 1, 0, -1, -1, -2, -2].map((d) =>
    THREE.MathUtils.degToRad(d)
  );

  const tailRoot = new THREE.Group();
  tailRoot.name = "tiger-brush-tail-root";
  // 后臀上方；链 +Y 竖起
  tailRoot.position.set(0, 0.15, -2.35);
  tailRoot.rotation.order = "XZY";
  // 后仰 45°：+Y 指向身后斜上（-Z + Y）
  const TAIL_LEAN_BACK = THREE.MathUtils.degToRad(-45);
  tailRoot.rotation.x = TAIL_LEAN_BACK;
  tailRoot.rotation.y = 0;
  tailRoot.rotation.z = 0;
  tailRoot.userData.baseLeanX = TAIL_LEAN_BACK;
  bodyGroup.add(tailRoot);

  /** @type {THREE.Group[]} */
  const tailSegs = [];
  let tailParent = tailRoot;
  let s0 = 0;
  for (let i = 0; i < SEG_N; i++) {
    const s1 = s0 + SEG_W[i];
    const h = segH[i];
    const rBottom = brushRadius(s0);
    const rTop = brushRadius(s1);
    // 末两节白尖（同阿狸 cream 段）
    const useWhite = i >= SEG_N - 2;
    const segMat = useWhite ? matTailTip : matTailInk;

    const joint = new THREE.Group();
    joint.name =
      i === 0
        ? "TigerTailBase"
        : i === Math.floor(SEG_N * 0.4)
          ? "TigerTailMid"
          : i === SEG_N - 1
            ? "TigerTailTip"
            : `TigerTail-${i + 1}`;
    joint.position.set(0, i === 0 ? 0 : segH[i - 1] * 0.98, 0);
    tailParent.add(joint);

    // 圆柱轴 +Y，translate 使底在关节原点
    const geo = new THREE.CylinderGeometry(rTop, rBottom, h, 6, 1);
    geo.translate(0, h * 0.5, 0);
    const mesh = tp(joint, geo, segMat, i === SEG_N - 1 ? 0.028 : TAIL_OUT);
    mesh.name = useWhite ? "tiger-tail-brush-tip" : `tiger-tail-brush-${i + 1}`;
    // 略压扁成毛笔切面（同阿狸）
    const flat = THREE.MathUtils.lerp(0.9, 0.65, i / (SEG_N - 1));
    mesh.scale.set(flat, 1, flat * 0.9);
    // tp 已 add 到 joint；这里 mesh 已在 joint 下

    joint.userData.baseRot = {
      x: baseBendLean[i] ?? 0, // 沿 lean 平面微弧
      y: 0,
      z: 0,
    };
    joint.userData.segIndex = i;
    joint.rotation.x = joint.userData.baseRot.x;
    joint.rotation.y = 0;
    joint.rotation.z = 0;

    tailSegs.push(joint);
    tailParent = joint;
    s0 = s1;
  }

  /* ---------- 整体体积 → 约原 1/4 ---------- */
  tigerGroup.scale.setScalar(TIGER_SCALE);

  /* ---------- 动画 ---------- */
  const anim = { walkPhase: 0, headDown: 0 };
  if (optimizedGeometry) applyOptimizedTigerGeometry(tigerGroup);
  let anatomyController = null;
  const footPoint = new THREE.Vector3();
  let rest;
  function captureRest() {
    tigerGroup.updateMatrixWorld(true);
    rest = {
      legs: legs.map(leg => leg.rotation.clone()),
      legPositions: legs.map(leg => leg.position.clone()),
      footPoints: [],
      headPosition: headGroup.position.clone(), headRotation: headGroup.rotation.clone(),
      bodyPosition: bodyGroup.position.clone(), bodyRotation: bodyGroup.rotation.clone(), tailRotation: tailRoot.rotation.clone(),
      tailJoints: tailSegs.map(joint => joint.rotation.clone()),
    };
    // Serialized Blender extras contain the OLD brush-tail values. Actual
    // candidate transforms are the authority for this actor's animation rest.
    tailRoot.userData.baseLeanX = rest.tailRotation.x;
    tailSegs.forEach((joint, i) => {
      joint.userData.baseRot = { x: rest.tailJoints[i].x, y: rest.tailJoints[i].y, z: rest.tailJoints[i].z };
    });
    if (tigerGroup.userData.tigerAnatomy?.active) {
      for (const leg of legs) {
        const inverse = leg.matrixWorld.clone().invert(), points = [];
        leg.traverseVisible(node => {
          if (!node.isMesh || node.userData.isOutline) return;
          const position = node.geometry?.getAttribute('position');
          if (!position) return;
          const local = inverse.clone().multiply(node.matrixWorld);
          for (let i = 0; i < position.count; i++) {
            points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(local));
          }
        });
        rest.footPoints.push(points);
      }
    }
  }
  captureRest();
  tigerGroup.userData.setTigerAnatomy = enabled => {
    if (!anatomyController && !enabled) return true;
    if (!anatomyController) {
      // A first toggle can happen mid-animation. Prepare from the original
      // rest state rather than storing one walking frame as the fallback.
      legs.forEach((leg, i) => { leg.position.copy(rest.legPositions[i]); leg.rotation.copy(rest.legs[i]); });
      headGroup.position.copy(rest.headPosition); headGroup.rotation.copy(rest.headRotation);
      bodyGroup.rotation.copy(rest.bodyRotation); tailRoot.rotation.copy(rest.tailRotation);
      tailSegs.forEach((joint, i) => joint.rotation.copy(rest.tailJoints[i]));
      anatomyController = prepareTigerAnatomy(tigerGroup);
    }
    if (!anatomyController) return false;
    const already = tigerGroup.userData.tigerAnatomy.active === !!enabled;
    if (!anatomyController.setEnabled(enabled)) return false;
    if (!already) captureRest();
    return true;
  };
  tigerGroup.userData.disposeTigerAnatomy = () => {
    if (!anatomyController) return;
    anatomyController.setEnabled(false);
    captureRest();
    anatomyController.dispose();
    anatomyController = null;
  };
  if (anatomy) tigerGroup.userData.setTigerAnatomy(true);

  tigerGroup.userData.kind = "moebius-swamp-tiger";
  tigerGroup.userData.displayName = "湖沼之虎";
  tigerGroup.userData.speech = {
    line: "两家秋雨一家声，你猜",
    reply: "芭蕉与荷",
  };
  tigerGroup.userData.tailSegs = tailSegs;
  tigerGroup.userData.tailRoot = tailRoot;
  tigerGroup.userData.anatomyLegs = legs;
  tigerGroup.userData.refreshTigerFootGeometry = () => {
    tigerGroup.updateMatrixWorld(true);rest.footPoints=[];
    for(const leg of legs){const inverse=leg.matrixWorld.clone().invert(),points=[];leg.traverseVisible(node=>{if(!node.isMesh||node.userData.isOutline)return;const p=node.geometry?.getAttribute('position');if(!p)return;const matrix=inverse.clone().multiply(node.matrixWorld);for(let i=0;i<p.count;i++)points.push(new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(matrix));});rest.footPoints.push(points);}
  };

  tigerGroup.userData.update = function updateTiger(dt, t) {
    const walking = tigerGroup.userData._walking;
    if (walking) anim.walkPhase += dt * 7.5;
    // 对角步态：幅度适中，四足轮换触地，避免“爬坡”感
    const swing = walking ? Math.sin(anim.walkPhase) * 0.28 : 0;
    legs[0].rotation.x = rest.legs[0].x + swing;
    legs[1].rotation.x = rest.legs[1].x - swing;
    legs[2].rotation.x = rest.legs[2].x - swing * 0.9;
    legs[3].rotation.x = rest.legs[3].x + swing * 0.9;
    // The longer Blender paws can dip ~5 mm below the old flat support plane.
    // Lift only an intersecting leg; retain the original gait and root motion.
    if (tigerGroup.userData.tigerAnatomy?.active) {
      for (let i = 0; i < legs.length; i++) {
        const leg = legs[i];
        let footMinY = Infinity;
        for (const point of rest.footPoints[i]) {
          footPoint.copy(point).multiply(leg.scale).applyQuaternion(leg.quaternion);
          footMinY = Math.min(footMinY, footPoint.y);
        }
        leg.position.y = rest.legPositions[i].y +
          (Number.isFinite(footMinY) ? Math.max(0, -footMinY - rest.legPositions[i].y) : 0);
      }
    }
    // 脚底已对齐 y=0：_baseY 即地面高度；行走仅极轻上下起伏
    tigerGroup.position.y =
      (tigerGroup.userData._baseY || 0) +
      (walking ? Math.abs(Math.sin(anim.walkPhase)) * 0.03 : 0);

    // —— 毛笔尾动画（结构/相位同阿狸 animateFoxCompanion）——
    // 链 +Y；后仰 = rotation.x；左右 = rotation.z
    const moveAmt = walking ? 1 : 0.25;
    const gait = anim.walkPhase || t * 3;
    const wind = 0.4 + 0.6 * moveAmt;
    const baseLean = rest.tailRotation.x;
    const leanAnim = baseLean + Math.cos(gait * 2) * 0.035 * moveAmt;
    const sway = Math.sin(gait) * 0.42 * wind;

    tailRoot.rotation.order = "XZY";
    tailRoot.rotation.x = leanAnim; // 后仰
    tailRoot.rotation.z = rest.tailRotation.z + sway * 0.35; // 根部轻左右
    tailRoot.rotation.y = rest.tailRotation.y;

    for (let i = 0; i < tailSegs.length; i++) {
      const j = tailSegs[i];
      const u = tailSegs.length <= 1 ? 0 : i / (tailSegs.length - 1);
      const phase = u * 0.5; // 末梢滞后 → S 甩
      const br = rest.tailJoints[i];
      const ampLR = THREE.MathUtils.lerp(0.1, 0.45, u) * wind;
      const ampFB = THREE.MathUtils.lerp(0.02, 0.06, u) * wind;
      // 左右（z）相位延迟
      j.rotation.z = br.z + Math.sin(gait - phase) * ampLR;
      j.rotation.y = br.y;
      // 前后微弧（x）
      j.rotation.x = (br.x || 0) + Math.cos(gait * 2 - phase) * ampFB;
    }

    const target = tigerGroup.userData._drinking ? 1 : 0;
    anim.headDown += (target - anim.headDown) * Math.min(1, dt * 3);
    headGroup.rotation.x = rest.headRotation.x + anim.headDown * 0.95;
    headGroup.position.z = rest.headPosition.z - anim.headDown * 0.5;
    const v2Drinking=tigerGroup.userData.swampTigerV2Coat;
    headGroup.position.y = rest.headPosition.y - anim.headDown * (v2Drinking ? 1.4 : 0.55);
    bodyGroup.position.y = rest.bodyPosition.y - anim.headDown * (v2Drinking ? .25 : 0);
    bodyGroup.rotation.x = rest.bodyRotation.x + anim.headDown * (v2Drinking ? .13 : .1);
    tigerGroup.userData.updateTargetNeck?.(dt,t);
  };

  return tigerGroup;
}

### frontend/assets/swampTiger/swampTigerV2.js 第1-147行
import * as THREE from '../vendor/three/three.module.js';
import { TIGER_CORAL_PALETTE } from './tigerCoralGait.js';
import {applyTigerTargetV1} from './tigerTargetV1.js';
// An opt-in V2 coat on the existing articulated tiger. Original Blender data stays intact.
export function applySwampTigerV2(tiger){
 if(tiger.userData.swampTigerV2Ready)return;
 tiger.userData.swampTigerV2Ready=Promise.resolve(tiger.userData.tigerAnatomy?.ready).then(()=>{
  const materials=new Map(),textures=new Map();
  tiger.traverse(node=>{
   if(!node.isMesh||node.userData.isOutline)return;
   const recolor=source=>{
    if(materials.has(source))return materials.get(source);
    let result=source;
    if(/Tiger_V3_.*(Pattern|Striped)/.test(source.name)&&source.map?.image){
     let map=textures.get(source.map);
     if(!map){const img=source.map.image,canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,img.width,img.height);
      for(let i=0;i<pixels.data.length;i+=4){const mix=THREE.MathUtils.smoothstep(pixels.data[i],10,43);for(let c=0;c<3;c++)pixels.data[i+c]=Math.round([52,51,61][c]*(1-mix)+[205,143,72][c]*mix);}
      ctx.putImageData(pixels,0,0);map=new THREE.CanvasTexture(canvas);map.flipY=source.map.flipY;map.wrapS=source.map.wrapS;map.wrapT=source.map.wrapT;map.repeat.copy(source.map.repeat);map.offset.copy(source.map.offset);map.colorSpace=THREE.SRGBColorSpace;textures.set(source.map,map);
     }
     result=new THREE.MeshBasicMaterial({map,color:0xffffff,side:source.side,fog:false});result.name='V2_'+source.name;
    }else if(source.name==='Tiger_V3_Deep_Ink'){result=new THREE.MeshBasicMaterial({color:TIGER_CORAL_PALETTE.stripe,side:source.side,fog:false});result.name='V2_Coral_Ink';}else if(source.name==='Tiger_V3_Ivory'){result=new THREE.MeshBasicMaterial({color:TIGER_CORAL_PALETTE.ivory,side:source.side,fog:false});result.name='V2_Ivory';}
    materials.set(source,result);return result;
   };
   node.material=Array.isArray(node.material)?node.material.map(recolor):recolor(node.material);
  });
  const byId=new Map();tiger.traverse(n=>{if(n.userData.blenderSourceNode)byId.set(n.userData.blenderSourceNode,n);});
  const head=byId.get('n8');if(head)head.scale.multiplyScalar(.93);
  for(const id of ['n2','n6']){
   const mesh=byId.get(id);if(!mesh?.geometry)continue;mesh.geometry=mesh.geometry.clone();const p=mesh.geometry.attributes.position,colors=[];
   for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),muscle=id==='n2'?1.05-.12*Math.exp(-Math.pow((z+.4)/.8,2)):1.08;p.setXYZ(i,x*muscle,id==='n6'?y*.88:y,z*(id==='n2'?1.1:1));const c=.66+.34*THREE.MathUtils.smoothstep(y,-1,1.2);colors.push(c,c,c);}
   p.needsUpdate=true;mesh.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();mesh.material=mesh.material.clone();mesh.material.vertexColors=true;
  }
  // Adult face: compact almond eyes, a lower forehead and paired whisker pads.
  const edit=(id,fn)=>{const m=byId.get(id);if(!m?.geometry)return;m.geometry=m.geometry.clone();const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++)fn(p,i);p.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingSphere();return m;};
  edit('n9',(p,i)=>{const y=p.getY(i);if(y>0){p.setY(i,y*.82);p.setX(i,p.getX(i)*.95);}});
  for(const [id,side]of [['n19',-1],['n21',1]]){
   const eye=edit(id,(p,i)=>{p.setX(i,side*.59+(p.getX(i)-side*.59)*.7);p.setY(i,.09+(p.getY(i)-.09)*.55);});if(eye)eye.material=new THREE.MeshBasicMaterial({color:0xb68b3f,fog:false});
   const brow=byId.get('add:Tiger_Heavy_Brow_'+id);if(brow){brow.geometry=brow.geometry.clone();brow.geometry.computeBoundingBox();const c=brow.geometry.boundingBox.getCenter(new THREE.Vector3());brow.geometry.translate(-c.x,-c.y,-c.z).scale(.8,.38,.65).translate(c.x,c.y-.035,c.z-.10);}
   const pupil=byId.get('add:Tiger_Round_Pupil_'+id);if(pupil){pupil.geometry=pupil.geometry.clone();pupil.geometry.computeBoundingBox();const c=pupil.geometry.boundingBox.getCenter(new THREE.Vector3());pupil.geometry.translate(-c.x,-c.y,-c.z).scale(.5,.55,1).translate(c.x,c.y,c.z);}
  }
  const bridge=byId.get('add:Tiger_Broad_Nasal_Bridge');if(bridge)bridge.material=new THREE.MeshBasicMaterial({color:TIGER_CORAL_PALETTE.coat,fog:false});
  const muzzle=byId.get('n23');if(muzzle){muzzle.geometry=muzzle.geometry.clone();muzzle.geometry.scale(.9,.85,1);}
  if(head)for(const side of [-1,1]){const pad=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),new THREE.MeshBasicMaterial({color:TIGER_CORAL_PALETTE.ivory,fog:false}));pad.scale.set(.29,.20,.22);pad.position.set(side*.24,-.37,1.18);pad.name='v2-tiger-whisker-pad';head.add(pad);}
  // Upper-leg mass, narrow wrists and bent hind hocks; retain all four animated pivots.
  for(const id of ['n53','n60','n67','n74']){
   edit(id,(p,i)=>{const y=p.getY(i),rear=id==='n67'||id==='n74',muscle=rear?.72+.52*THREE.MathUtils.smoothstep(y,-1.3,.5):.72+.4*THREE.MathUtils.smoothstep(y,-1.5,.4);p.setX(i,p.getX(i)*muscle);if(rear)p.setZ(i,p.getZ(i)-.20*Math.exp(-Math.pow((y+1.1)/.4,2))+.12*THREE.MathUtils.smoothstep(y,-.5,.5));else p.setZ(i,p.getZ(i)*muscle);});
  }
  for(const id of ['n55','n62','n69','n76']){
   const paw=edit(id,(p,i)=>{p.setX(i,p.getX(i)*.84);p.setZ(i,.22+(p.getZ(i)-.22)*.86);});if(!paw)continue;
   const p=paw.geometry.attributes.position,colors=[];for(let i=0;i<p.count;i++){const c=new THREE.Color(0xe4d9bd).lerp(new THREE.Color(0xc18a4b),THREE.MathUtils.smoothstep(p.getY(i),-2.09,-1.83));colors.push(c.r,c.g,c.b);}paw.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));paw.material=new THREE.MeshBasicMaterial({vertexColors:true,fog:false});
  }
  // Pale throat and belly remain part of the skin, not separate white armour pieces.
  for(const id of ['n2','n6']){const mesh=byId.get(id);if(!mesh)continue;mesh.material.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerSkin;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTigerSkin=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerSkin;').replace('#include <color_fragment>',`#include <color_fragment>
    float belly=1.-smoothstep(-.82,-.35,vTigerSkin.y);
    float throat=smoothstep(1.7,2.3,vTigerSkin.z)*(1.-smoothstep(-.3,.35,vTigerSkin.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.888,.807,.651),max(belly,throat)*.9);`);
  };mesh.material.customProgramCacheKey=()=> 'swamp-tiger-belly-40';}
  for(const id of ['n47','n50']){const tip=byId.get(id);if(tip)tip.material=new THREE.MeshBasicMaterial({color:TIGER_CORAL_PALETTE.stripe,fog:false});}
  // Muzzle relief: a defined chin, lip cleft and shaded whisker pads.
  const chin=byId.get('add:Tiger_Ivory_Chin');if(chin){chin.geometry=chin.geometry.clone();chin.geometry.computeBoundingBox();const c=chin.geometry.boundingBox.getCenter(new THREE.Vector3());chin.geometry.translate(-c.x,-c.y,-c.z).scale(.8,.55,.84).translate(c.x,c.y+.045,c.z);}
  if(head){
   const lipMat=new THREE.LineBasicMaterial({color:TIGER_CORAL_PALETTE.ink,fog:false});
   for(const pts of [[[0,-.36,1.4],[0,-.48,1.405]], [[-.34,-.47,1.34],[-.18,-.52,1.40],[0,-.48,1.405],[.18,-.52,1.40],[.34,-.47,1.34]]]){const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(...p))),lipMat);line.name='v2-tiger-lip';head.add(line);}
   head.traverse(n=>{if(!n.isMesh||n.name!=='v2-tiger-whisker-pad')return;const p=n.geometry.attributes.position,colors=[];for(let i=0;i<p.count;i++){const shade=.7+.3*THREE.MathUtils.smoothstep(p.getY(i),-1,.8);colors.push(shade,shade,shade);}n.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));n.material=n.material.clone();n.material.vertexColors=true;});
  }

  // Small, cupped tiger ears with pale inner fur instead of upright black discs.
  for(const id of ['n15','n17']){
   const ear=byId.get(id);if(!ear)continue;ear.geometry=ear.geometry.clone();ear.geometry.computeBoundingBox();const c=ear.geometry.boundingBox.getCenter(new THREE.Vector3());
   for(const n of [ear,byId.get('add:Tiger_Round_Ear_Inner_'+id)]){if(!n?.geometry)continue;n.geometry=n.geometry.clone();const p=n.geometry.attributes.position;for(let i=0;i<p.count;i++){p.setX(i,c.x+(p.getX(i)-c.x)*.87);p.setY(i,c.y+(p.getY(i)-c.y)*.72-.075);}p.needsUpdate=true;n.geometry.computeVertexNormals();n.geometry.computeBoundingSphere();}
   const inner=byId.get('add:Tiger_Round_Ear_Inner_'+id);if(inner){const p=inner.geometry.attributes.position,col=[];for(let i=0;i<p.count;i++){const shade=.5+.5*THREE.MathUtils.smoothstep(p.getY(i),c.y-.2,c.y+.12);const color=new THREE.Color(0xc0a88d).multiplyScalar(shade);col.push(color.r,color.g,color.b);}inner.geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));inner.material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});}
  }

  // Cheek ruff follows the jaw in overlapping fur lobes rather than a spherical face edge.
  if(head)for(const side of [-1,1]){
   const old=byId.get(side<0?'n11':'n13');if(old)old.visible=false;
   for(let j=0;j<4;j++){
    const g=new THREE.SphereGeometry(1,14,10),p=g.attributes.position,col=[];
    for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i),z=p.getZ(i);p.setXYZ(i,x*(.14+j*.014),y*(.28-j*.018),z*.18);const c=new THREE.Color(j===0?0xc48b4f:0xded9c5).multiplyScalar(.73+.27*THREE.MathUtils.smoothstep(y,-1,.7));col.push(c.r,c.g,c.b);}
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();const fur=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,fog:false}));fur.name='v2-tiger-cheek-ruff';fur.position.set(side*(.80+j*.027),-.08-j*.13,.33+j*.055);fur.rotation.z=side*.35;head.add(fur);
   }
  }

  // Unequal tapered and forked flank stripes, drawn in the existing torso UVs.
  const skin=byId.get('n2')?.material.map;
  if(skin){
   const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle='#c67f3a';ctx.fillRect(0,0,1024,512);ctx.fillStyle='#202727';
   for(let j=-1;j<19;j++){
    const phase=j*1.731,base=j*59+8*Math.sin(j*4.1),height=512,width=8+6*(.5+.5*Math.sin(j*2.4));
    const center=v=>base+12*Math.sin(v*.009+phase)+7*Math.sin(v*.019+phase*.4);
    ctx.beginPath();for(let y=0;y<=height;y+=4){const taper=.28+.72*Math.pow(Math.abs(Math.sin(y/height*Math.PI+phase*.15)),.65);ctx.lineTo(center(y)-width*taper,y);}for(let y=height;y>=0;y-=4){const taper=.28+.72*Math.pow(Math.abs(Math.sin(y/height*Math.PI+phase*.15)),.65);ctx.lineTo(center(y)+width*taper,y);}ctx.closePath();ctx.fill();
    if(j%3!==0){const y=130+(j*71%250);ctx.beginPath();ctx.moveTo(center(y),y);ctx.bezierCurveTo(center(y)+25,y+18,center(y+90)+25,y+75,center(y+110)+20,y+110);ctx.bezierCurveTo(center(y+90)+18,y+72,center(y)+9,y+20,center(y)-3,y+12);ctx.closePath();ctx.fill();}
   }
   const map=new THREE.CanvasTexture(canvas);map.flipY=skin.flipY;map.wrapS=skin.wrapS;map.wrapT=skin.wrapT;map.repeat.copy(skin.repeat);map.offset.copy(skin.offset);map.colorSpace=THREE.SRGBColorSpace;for(const id of ['n2','n6']){const m=byId.get(id);if(m){m.material.map=map;m.material.needsUpdate=true;}}
  }

  // Restrained ink-and-flat-colour facial planes make cheekbones and nose readable.
  for(const id of ['n9','n23','n25','add:Tiger_Broad_Nasal_Bridge']){
   const m=byId.get(id);if(!m?.isMesh)continue;m.material=m.material.clone();m.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerFaceNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTigerFaceNormal=normalize(normal);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerFaceNormal;').replace('#include <color_fragment>',`#include <color_fragment>
     float lightPlane=dot(normalize(vTigerFaceNormal),normalize(vec3(-.35,.65,.7)));
     diffuseColor.rgb*=.91+.09*step(.05,lightPlane);`);
   };m.material.customProgramCacheKey=()=> 'swamp-tiger-face-planes-46';
  }

  // A shared body-space wrap carries stripes continuously across chest and torso joins.
  for(const id of ['n2','n6']){const m=byId.get(id);if(!m)continue;const previous=m.material.onBeforeCompile;m.material.onBeforeCompile=shader=>{previous(shader);shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
   vec2 coatUv=vec2(vTigerSkin.z*.18+.5,atan(vTigerSkin.y,vTigerSkin.x)/6.2831853+.5);
   diffuseColor*=texture2D(map,coatUv);
   #endif`);};m.material.customProgramCacheKey=()=> 'swamp-tiger-continuous-coat-47';}

  // Four rounded toes and a compact heel replace the flat slipper-like paw mesh.
  for(const id of ['n55','n62','n69','n76']){
   const paw=byId.get(id);if(!paw)continue;const positions=[],normals=[],colors=[];
   const pieces=[{c:[0,-1.915,.04],r:[.29,.18,.31]},...[-.24,-.08,.08,.24].map((x,i)=>({c:[x,-1.935,.44-(i===0||i===3?.035:0)],r:[.095,.16,.22]}))];
   for(const part of pieces){const g=new THREE.SphereGeometry(1,16,10).toNonIndexed();g.scale(...part.r).translate(...part.c);const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));const c=new THREE.Color(0xe2d7bf).lerp(new THREE.Color(0xbf8748),THREE.MathUtils.smoothstep(p.getY(i),-2.075,-1.85));colors.push(c.r,c.g,c.b);}g.dispose();}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeBoundingSphere();paw.geometry=g;paw.material=new THREE.MeshBasicMaterial({vertexColors:true,fog:false});
  }

  // Scapular rise and tucked abdomen replace the straight barrel silhouette.
  edit('n2',(p,i)=>{const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const waist=Math.exp(-Math.pow((z+.75)/.85,2));p.setX(i,x*(1-.10*waist));p.setY(i,y+.19*Math.exp(-Math.pow((z-1.1)/.65,2))*THREE.MathUtils.smoothstep(y,.1,1.1)+.20*waist*(1-THREE.MathUtils.smoothstep(y,-.9,-.2)));});
  for(const id of ['n53','n60'])edit(id,(p,i)=>{const y=p.getY(i),shoulder=Math.exp(-Math.pow((y-.35)/.43,2));p.setX(i,p.getX(i)*(1+.18*shoulder));p.setZ(i,p.getZ(i)*(1+.12*shoulder));});

  // Limb bands follow the leg's long axis; the former oversized U-shaped marks are removed.
  for(const id of ['n53','n60','n67','n74']){
   const m=byId.get(id);if(!m)continue;m.material=new THREE.MeshBasicMaterial({map:byId.get('n2').material.map,fog:false});m.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerLeg; varying vec3 vTigerLegNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTigerLeg=position;vTigerLegNormal=normal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerLeg; varying vec3 vTigerLegNormal;').replace('#include <map_fragment>',`#ifdef USE_MAP
     vec2 legUv=vec2(vTigerLeg.y*.14+.52,atan(vTigerLeg.z,vTigerLeg.x)/6.2831853+.5);
     diffuseColor*=texture2D(map,legUv);
     diffuseColor.rgb*=.91+.09*step(.05,dot(normalize(vTigerLegNormal),normalize(vec3(-.3,.5,.8))));
     #endif`);
   };m.material.customProgramCacheKey=()=> 'swamp-tiger-limb-coat-50';
  }
  for(const id of ['n57','n64','n71','n78'])edit(id,(p,i)=>{p.setX(i,p.getX(i)*.72);p.setZ(i,.22+(p.getZ(i)-.22)*.72);});

  applyTigerTargetV1(tiger);
  tiger.userData.refreshTigerFootGeometry?.();
  tiger.userData.swampTigerV2Coat=true;
  // V3: whole skinned Blender tiger driven by this rig (?tiger=classic keeps the old look).
  if(new URLSearchParams(globalThis.location?.search||'').get('tiger')!=='classic'&&globalThis.document)import('./tigerSkinV3.js').then(m=>m.upgradeTigerToV3(tiger)).catch(e=>console.warn('[tiger-v3] fallback to classic',e));
 });
}

### frontend/js/tiger.js 第1-232行
// 猛虎智能体：行为层（巡游路径、驻足状态机、物理刚体、缠竹尾）
// 外观为 TigerMessenger 湖沼虎本体移植（assets/swampTiger）：程序化枢轴 + Blender
// 解剖网格 + V2 珊瑚涂装 + V3 蒙皮外皮；行为层经 entity 适配层驱动枢轴步态
import * as THREE from "../assets/vendor/three/three.module.js";
import * as CANNON from "../assets/vendor/cannon-es.js";
import { groundHeight, streamQuery } from "./environment.js";
import { GROUP } from "./physics.js";
import { BIOLOGICAL_TAXONOMY } from "./bio/BiologicalTaxonomyRegistry.js";
import { createMoebiusTigerModel } from "../assets/swampTiger/moebiusTiger.js";
import { applySwampTigerV2 } from "../assets/swampTiger/swampTigerV2.js";
import { attachAgentMind } from "./agentMind.js";

const ORANGE = new THREE.Color(0xd27a24);
const ORANGE_DEEP = new THREE.Color(0xb5621a);
const DARK = new THREE.Color(0x1d140d);
const CREAM = new THREE.Color(0xf2e8d5);

// 虎斑绘制：沿体长波浪斑纹 + 腹底留白（画谱"斑斓"意）；腿管画环纹、爪尖留白
// 腿管位置与 ProceduralSkinGenerator._legDefs 一致（虎 dimensions 导出值）
const LEG_REGIONS = [
  { x: -0.216, z: 0.65 }, { x: 0.216, z: 0.65 },
  { x: -0.202, z: -0.65 }, { x: 0.202, z: -0.65 },
];
function legRegionAt(x, z, y) {
  if (y > 1.01) return null;
  for (const L of LEG_REGIONS) {
    if (Math.hypot(x - L.x, z - L.z) < 0.17) return L; // 覆盖椭圆掌前沿
  }
  return null;
}

// 由 rendering 推导底色/斑色/腹白，兼容未传入渲染参数的默认虎色
function paletteFromRendering(rendering) {
  if (!rendering) return { base: ORANGE, deep: ORANGE_DEEP, dark: DARK, cream: CREAM };
  const base = new THREE.Color(rendering.baseColor ?? 0xd27a24);
  const dark = new THREE.Color(rendering.stripeColor ?? 0x1d140d);
  const cream = new THREE.Color(0xf2e8d5);
  const deep = base.clone().lerp(dark, 0.25);
  return { base, deep, dark, cream };
}

function paintTiger(geo, { freq = 14, belly = -0.38, contrast = 1, rendering } = {}) {
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const pal = paletteFromRendering(rendering);
  const pattern = rendering?.pattern || "stripes";
  const density = rendering?.stripeDensity ?? 0.6;
  const bellyLift = rendering?.bellyLightenAmt ?? 0.4;
  const stripeK = 0.4 + density * 0.6; // 密度越高，斑纹覆盖越强
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const legL = legRegionAt(x, z, y);
    if (legL) {
      // 腿管：橙底环纹（沿 y），爪部奶白自爪尖向上渐变消融（无硬边"白袜"）
      const ring = Math.sin(y * 22 + Math.sin(Math.atan2(z, x) * 4) * 0.8);
      const shade = THREE.MathUtils.clamp(0.45 + y * 0.4, 0, 1);
      c.copy(pal.deep).lerp(pal.base, shade);
      if (ring > 0.35) c.lerp(pal.dark, THREE.MathUtils.smoothstep(ring, 0.35, 0.9) * 0.7 * contrast * stripeK);
      // 袜口边缘绕腿微起伏（毛边感），白色比例随高度平滑归零
      const wob = Math.sin(Math.atan2(z - legL.z, x - legL.x) * 5) * 0.025;
      const sock = 1 - THREE.MathUtils.smoothstep(y, 0.07 + wob, 0.19 + wob);
      if (sock > 0) c.lerp(pal.cream, sock);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
      continue;
    }
    const along = z;
    const across = Math.atan2(x, y + 1e-4);
    let wave = 0;
    if (pattern === "stripes") {
      const w1 = Math.sin(along * freq + Math.sin(across * 3 + along * 0.7) * 1.3);
      const w2 = Math.sin(across * 7 + along * 2.3); // 断续：虎纹不成环、节节垂落
      wave = w1 + w2 * 0.4;
    } else if (pattern === "spots") {
      const sx = Math.sin(x * 26) * Math.cos(z * 18);
      const sz = Math.sin(z * 26) * Math.cos(x * 18);
      wave = Math.max(sx, sz);
    } else if (pattern === "patch") {
      const s = Math.sin(x * 9 + z * 7) * Math.cos(z * 11 - x * 5);
      wave = s;
    } else { // solid
      wave = -1;
    }
    const shade = THREE.MathUtils.clamp(0.5 + y * 0.5, 0, 1);
    c.copy(pal.deep).lerp(pal.base, shade);
    if (wave > 0.2) {
      const k = THREE.MathUtils.smoothstep(wave, 0.2, 0.85) * contrast * stripeK;
      c.lerp(pal.dark, Math.min(k, 1));
    }
    // 腹底留白：以表面朝向为准 —— 只有明显朝下的面（ny < belly 阈值）才留白，
    // 平滑过渡；白腹藏在体下，顶视/侧视不再溢出"白翼"
    const ny = nrm ? nrm.getY(i) : 1;
    const cream = THREE.MathUtils.smoothstep(-ny, -belly - 0.15, -belly + 0.15) * bellyLift;
    if (cream > 0) c.lerp(pal.cream, cream);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

// 实验室通用接口：依 rendering 决定斑纹类型与配色
export function paintGeometry(geo, dim, anat, rendering) {
  paintTiger(geo, { rendering, contrast: 1 });
}

/**
 * 虎的世界坐标硬地板：飞扑可高于地面，但任何状态都不能低于当前位置地表。
 * 返回 true 表示本帧发生过纠正，供测试/调试判断。
 */
export function enforceTigerGroundFloor(position, heightAt = groundHeight) {
  const floorY = heightAt(position.x, position.z);
  if (!Number.isFinite(floorY)) return false;
  if (!Number.isFinite(position.y) || position.y < floorY) {
    position.y = floorY;
    return true;
  }
  return false;
}


export class Tiger {
  constructor(scene, config, physics) {
    this.scene = scene;
    this.config = config;
    this.state = "巡游";
    this.pathT = 0;
    this._speedCur = 0;
    this._gaitCyc = 0;
    this._pauseTimer = (config.tiger.pauseInterval ?? 16) * (0.9 + Math.random() * 0.5); // 首次驻足计时
    this._pauseLeft = 0;
    this.obstacles = []; // 岩石刚体碰撞圈（由 main.js 注入 env.rockObstacles）
    this._buildPath();

    // —— 湖沼虎本体（TigerMessenger 移植）：程序化枢轴骨架 + Blender 解剖网格 + V2 珊瑚涂装 ——
    const family = BIOLOGICAL_TAXONOMY.CARNIVORA.FELIDAE;
    const species = structuredClone(family.PANTHERA.TIGRIS); // 物种档案供 mind/面板
    const actor = createMoebiusTigerModel(Math.random, { optimizedGeometry: true, anatomy: true });
    applySwampTigerV2(actor); // 贴图就绪后自动换 V2 珊瑚色系 + 成猫脸（异步）
    // entity 适配层：bio 管线接口（boneMap / setBehaviorState / tick）映射到湖沼虎枢轴
    const legs = actor.userData.anatomyLegs; // [FL, FR, BL, BR] 腿枢轴组
    const head = actor.getObjectByName("tiger-head");
    const body = actor.getObjectByName("tiger-body");
    const tailSegs = actor.userData.tailSegs ?? [];
    // 足底锚点（腿枢轴在髋部）：足印/涟漪/衔物要爪底世界坐标
    const footAnchor = (leg) => {
      const a = new THREE.Object3D();
      a.position.set(0, -1.5, 0.1);
      (leg ?? actor).add(a);
      return a;
    };
    actor.boneMap = new Map([
      ["Head", head], ["Jaw", head], ["Neck", body ?? head],
      ["FLFoot", footAnchor(legs?.[0])], ["FRFoot", footAnchor(legs?.[1])],
      ["BLFoot", footAnchor(legs?.[2])], ["BRFoot", footAnchor(legs?.[3])],
      ...tailSegs.slice(0, 5).map((j, i) => [`Tail${i + 1}`, j]),
    ]);
    actor.currentState = "IDLE";
    actor.setBehaviorState = (s) => { actor.currentState = s; };
    actor.tick = (ctx) => {
      actor.userData._baseY = actor.position.y; // 内部 update 写 position.y = _baseY + 行走起伏
      actor.userData._walking = ctx.moving > 0.22;
      const air = ctx.air ?? 0;
      const arc = ctx.arc ?? 0;
      // 腾空 = 捕猎预备态：V3 'ready' 情绪 → 尾横扬、耳微收（肢体大动作前的猫科姿态）
      actor.userData._greeting = air > 0.02 || undefined;
      actor.userData.update(ctx.dt, ctx.time);   // V1 步态 + V3 蒙皮 drive（第一遍）
      // —— 姿态叠加：扑跃 / 匍匐 / 奔跃（覆写 V1 枢轴后重解 V3 IK） ——
      // 参考虎扑食连拍：升空收腿滑翔（1–3 帧）→ 末段前伸备降（4–5 帧）→ 俯冲触地（6–8 帧）
      const reach = THREE.MathUtils.clamp((arc - 0.45) / 0.4, 0, 1);  // 落段伸展 45%→85%
      const tuck = air * (1 - reach * 0.7);                          // 升段收拢（伸展后逐步放出）
      const w = Math.max(tuck * 0.9, reach);                          // 姿态混入权重
      let posed = false;
      if (legs && w > 0.02) {
        for (let i = 0; i < legs.length; i++) {
          const front = i < 2;
          const target = front
            ? tuck * 0.72 - reach * 1.05   // 收拢于胸下 → 前下伸备降
            : tuck * 0.62 + reach * 0.85;  // 折叠腹下 → 后展配平
          legs[i].rotation.x = legs[i].rotation.x * (1 - w) + target * w;
        }
        posed = true;
      } else if (legs && ctx.locomotion === "gallop") {
        // 奔跃：在走步摆幅上放大（前后腿不同步幅比）
        for (let i = 0; i < legs.length; i++) legs[i].rotation.x *= i < 2 ? 1.8 : 1.45;
        posed = true;
      }
      if (body && (air > 0.02 || reach > 0.02)) {
        // 起跳微昂首 → 空中放平 → 落段俯冲（参考序列身体近乎水平、落段才低首）
        body.rotation.x += -0.25 * air + 0.55 * reach;
        posed = true;
      }
      if (body && ctx.crouch) { body.position.y -= ctx.crouch * 0.45; posed = true; } // 匍匐：躯干下沉贴地
      // V3 蒙皮的 IK 在 update 内 drive() 里跑——覆写枢轴后用 dt=0 重解一遍
      // （dt=0 不推进 pitch/roll/drop 缓动与情绪计时，纯重算骨骼姿态）
      if (posed || air > 0.02) actor.userData.tigerV3?.drive(0, ctx.time);
    };
    this.entity = actor;
    this.group = actor; // 兼容旧接口：group 即实体
    attachAgentMind(this, {
      id: "tiger-banlan",
      speciesId: "tiger",
      species: species.scientificName,
      role: "daughter",
      name: "斑阑",
    }, config);
    this._dialogIntentCd = 0;
    scene.add(this.group);

    // —— 足迹：步态落地时留下爪印，离虎 5 米外消逝 ——
    this._prints = [];
    this._printGroup = new THREE.Group();
    scene.add(this._printGroup);
    this._prevPhases = [0, 0, 0, 0];

    // —— Cannon 刚体：躯干双球近似，kinematic 由路径驱动 ——
    if (physics) {
      this.body = new CANNON.Body({
        type: CANNON.Body.KINEMATIC,
        collisionFilterGroup: GROUP.TIGER,
        collisionFilterMask: GROUP.BAMBOO | GROUP.GROUND | GROUP.ROCK,
      });
      this.body.addShape(new CANNON.Sphere(0.42), new CANNON.Vec3(0, 1.0, 0.5));
      this.body.addShape(new CANNON.Sphere(0.4), new CANNON.Vec3(0, 1.0, -0.5));
      physics.addBody(this.body);
      this._physics = physics;
      const p0 = this.path.getPointAt(0);
      this.body.position.set(p0.x, groundHeight(p0.x, p0.z), p0.z);
    }
  }


  _buildPath() {