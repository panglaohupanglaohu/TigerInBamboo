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
const EYE_AMBER = 0xffc46a; // tiger-model-6：琥珀眼神光（与 V2 珊瑚橙涂装同色温，替代红/粉点光）
const NOSE_INK = 0x0a0a0c;

/** 再缩小到约当前 1/4 体积：0.63 * ∛0.25 ≈ 0.40 */
export const TIGER_SCALE = 0.4;
/** 腰部相对原宽的收缩 */
const WAIST_MUL = 2 / 3;

/** tiger-model-1 回滚开关：置 false 即还原旧 torso/haunch/chest 三球穿插躯干 */
const TORSO_LOFT = true;

/* ---------------- 虎纹 Canvas 贴图（无几何条棍） ---------------- */
/** tiger-model-3 回滚开关：置 false 即还原旧「墨黑底 + 深靛灰竖纹」低对比贴图（含材质底色） */
const TIGER_OCHRE_STRIPE = true;

/** tiger-model-4 回滚开关：'ik'=两段骨骼 IK 步态（膝/踝折角 + stance 触地锁定 + swing 抬脚），
 *  'legacy'=旧髋部单轴正弦摆（钟摆步态）。运行时亦可 tigerGroup.userData.gaitMode='legacy' 热切换。 */
const TIGER_GAIT_MODE = 'ik';

/** tiger-model-4：IK 步态参数（单位：tigerGroup 局部，未乘 TIGER_SCALE） */
const TIGER_IK = Object.freeze({
  stride: 0.5,  // 足端相对髋的前后行程：stance 线性后移、swing 前摆回位
  lift: 0.26,   // swing 期脚掌离地峰值
  stance: 0.62, // 触地期占步态周期比例（>0.5 减少腾空）
  crouch: 0.02, // 髋部微沉量：让腿在静止/触地时保有自然折角与前后行程
});

/** tiger-model-5 回滚开关：置 false 即逐字还原旧「等幅正弦叠加」尾链
 *  （无角速度状态、无阻尼、无转向/加减速响应；尾梢振幅 0.45 反而是根部 0.1 的 4.5 倍）。
 *  另一处回滚点：删掉建尾循环里的 `joint.userData.vel = ...`，updateTiger 会自动走旧公式。 */
const TIGER_TAIL_SPRING = true;

/** tiger-model-5：尾链二阶弹簧参数（角度 rad、时间 s、角速度 rad/s、角加速度 rad/s²） */
const TAIL_SPRING = Object.freeze({
  dtMax: 1 / 30,         // 低帧率钳制：防弹簧积分发散
  gaitRate: 7.5,         // 行走时尾驱动相位角速度（与步态同频）
  idleRate: 0.9,         // 静止时呼吸相位角速度（替代旧 t*3 的匀速抖动）
  ampRoot: 0.30,         // 横摆行波振幅：尾根大
  ampTip: 0.16,          // 横摆行波振幅：尾梢小（与「根粗梢轻」质量分布一致）
  fbRoot: 0.02,          // 前后微弧振幅：根
  fbTip: 0.06,           // 前后微弧振幅：梢
  segLag: 0.5,           // 相邻节目标角相位差（rad）→ S 形行波
  kRoot: 26, kTip: 7,    // 刚度：根硬梢软 → 末梢自然过冲
  cRoot: 7.5, cTip: 2.2, // 阻尼：梢阻尼小 → 停后余摆 1~2 次再衰减
  couple: 0.55,          // 父节实际偏差向下游传播系数（甩尾行波的传播通道）
  rootSway: 0.14,        // 尾根自身横摆幅
  rootK: 34, rootC: 9,   // 尾根弹簧：质量大 → 高刚度高阻尼，几乎不滞后
  rootExcite: 0.5,       // 尾根分得的转向激励比例
  turnGain: 2.8,         // 朝向变化率 → 角加速度激励
  accelGain: 0.35,       // 前进加速度 → 前后角加速度激励
  walkKick: 8.0,         // _walking 跳变脉冲强度（起步甩后 / 制动前荡）
  exciteSmooth: 14,      // 激励一阶平滑带宽（1/s）
  exciteClamp: 14,       // 激励限幅（rad/s²）
  velClamp: 9,           // 角速度限幅（rad/s）
  idleDroop: 0.30,       // 静止时尾根额外下垂量（rad）
});

/** tiger-model-6 回滚开关：'iris'=虹膜层次眼球（CanvasTexture 琥珀渐变+竖椭圆瞳+高光点）
 *  + 单盏琥珀 PointLight（合并旧双光，开销减半）+ 加色混合眼神光晕 sprite；
 *  'legacy'=逐字还原旧「红色圆盘眼 + 双 PointLight」分支。
 *  活动模式记录于 tigerGroup.userData.eyeMode。 */
const TIGER_EYE_MODE = 'iris';

/** tiger-model-7 回滚开关：置 false 即逐字还原旧「大腿圆柱 + 小腿圆柱 + 独立白脚掌圆柱」
 *  三段硬切边构造（白靴式锐利几何圆边 + paw 自带那一圈多余描边）。
 *  活动模式记录于 tigerGroup.userData.sockBlend。 */
const TIGER_SOCK_BLEND = true;

let _stripeMap = null;
function getTigerStripeMap() {
  if (_stripeMap) return _stripeMap;
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  if (TIGER_OCHRE_STRIPE) {
    /* tiger-model-3：暖赭底 + 高对比黑纹 + 两级尺度 + 腹白。
     * UV：躯干放样 u=环向角、v=体轴 → 横带（恒 v）成垂直脊柱的环纹，侧面可数；
     * 头/四肢 v=极角/高度 → 横带成腿环，纵向渐变成冠深颚浅、髋深掌浅。
     */
    const w = 512;
    const h = 256;
    c.width = w;
    c.height = h;
    // 底：暖赭纵向渐变（v 方向 lerp），背/冠深 → 腹/颚浅，模拟遮光
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0.0, "#8a4f22");
    base.addColorStop(0.55, "#a5622a");
    base.addColorStop(1.0, "#b8712f");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // 环向受光（沿 u 低幅明暗）：背压暗、体侧提亮，辅助俯视圆柱受光错觉
    const cyl = ctx.createLinearGradient(0, 0, w, 0);
    cyl.addColorStop(0.0, "rgba(255,238,210,0.12)");
    cyl.addColorStop(0.2, "rgba(255,238,210,0.12)");
    cyl.addColorStop(0.4, "rgba(18,12,8,0.22)");
    cyl.addColorStop(0.6, "rgba(150,100,55,0.05)");
    cyl.addColorStop(0.8, "rgba(255,238,210,0.10)");
    cyl.addColorStop(1.0, "rgba(255,238,210,0.12)");
    ctx.fillStyle = cyl;
    ctx.fillRect(0, 0, w, h);
    // 第一层：9 条宽斑（横带→躯干环纹/腿环），3 频 sin 叠加出不规则厚薄与缺口
    for (let i = 0; i < 9; i++) {
      const yc = h * (0.055 + (i / 8) * 0.89) + Math.sin(i * 3.7) * 5;
      const thick = 14 + (i % 3) * 4 + Math.abs(Math.sin(i * 1.9)) * 4; // 14~26
      drawTigerBand(ctx, w, yc, thick, "rgba(24,20,18,0.95)", i * 2.13 + 0.7);
    }
    // 第二层：22 条细纹（alpha 0.55）叠加，填补宽斑间隙
    for (let i = 0; i < 22; i++) {
      const yc = h * ((i + 0.5) / 22) + Math.sin(i * 5.1) * 4;
      const thick = 3 + (i % 3) * 1.5; // 3~6
      drawTigerBand(ctx, w, yc, thick, "rgba(24,20,18,0.55)", i * 1.37 + 2.9);
    }
    // 腹白：y>0.78 radial 白雾渐变为 #e8dcc2（头颚/四肢近掌/躯干后段）
    for (const [cx, r] of [[w * 0.3, h * 0.55], [w * 0.68, h * 0.65], [w * 0.95, h * 0.45]]) {
      const fog = ctx.createRadialGradient(cx, h * 1.04, h * 0.04, cx, h * 1.04, r);
      fog.addColorStop(0.0, "rgba(232,220,194,0.8)");
      fog.addColorStop(0.55, "rgba(232,220,194,0.34)");
      fog.addColorStop(1.0, "rgba(232,220,194,0)");
      ctx.fillStyle = fog;
      ctx.fillRect(0, h * 0.7, w, h * 0.3);
    }
  } else {
    /* ---- 旧贴图（TIGER_OCHRE_STRIPE=false 回滚）：墨黑底 + 深靛灰竖条 ---- */
    const w = 256;
    const h = 128;
    c.width = w;
    c.height = h;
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
  }
  _stripeMap = new THREE.CanvasTexture(c);
  _stripeMap.wrapS = THREE.RepeatWrapping;
  _stripeMap.wrapT = THREE.RepeatWrapping;
  if (TIGER_OCHRE_STRIPE) _stripeMap.repeat.set(1.6, 1.0);
  else _stripeMap.repeat.set(2.2, 1.4);
  _stripeMap.colorSpace = THREE.SRGBColorSpace;
  _stripeMap.needsUpdate = true;
  return _stripeMap;
}

/** tiger-model-3：横带虎斑（恒 v 环纹）绘制；3 个不同频率 sin 叠加出不规则厚薄与缺口 */
function drawTigerBand(ctx, w, yc, thick, color, seed) {
  ctx.fillStyle = color;
  const STEP = 4;
  const top = [];
  const bot = [];
  for (let x = 0; x <= w; x += STEP) {
    const t = x / w;
    // 3 个不同频率 sin 叠加 → 厚薄起伏 + 蜿蜒
    const wob =
      Math.sin(t * 10.681 + seed) * 0.5 +
      Math.sin(t * 20.734 + seed * 2.1) * 0.3 +
      Math.sin(t * 38.327 + seed * 0.7) * 0.2;
    let half = thick * 0.5 * (0.62 + 0.38 * wob);
    // 不规则缺口：低频过零处收细近断，形成真实虎斑的断开感
    const notch = Math.sin(t * 14.451 + seed * 1.31);
    if (notch > 0.72) half *= 0.22;
    const drift = wob * thick * 0.35;
    top.push([x, yc - half + drift]);
    bot.push([x, yc + half + drift]);
  }
  ctx.beginPath();
  ctx.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i < top.length; i++) ctx.lineTo(top[i][0], top[i][1]);
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  ctx.fill();
}

/* ---------------- 虎眼贴图（tiger-model-6） ---------------- */
let _eyeMap = null;
let _eyeGlowMap = null;

/** 64×64 虹膜贴图：琥珀径向渐变（内 0xe0b45c→外 0x8a5a1e）+ 中央竖椭圆黑瞳 + 左上一枚白色高光点。
 *  贴到球面后，贴图中心（虹膜/瞳孔）经 rotation.y 朝前，侧看仍有瞳孔与高光 → 视线可读。 */
function getTigerEyeMap() {
  if (_eyeMap) return _eyeMap;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const iris = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  iris.addColorStop(0.0, "#e0b45c");
  iris.addColorStop(0.55, "#c8923f");
  iris.addColorStop(1.0, "#8a5a1e");
  ctx.fillStyle = iris;
  ctx.fillRect(0, 0, 64, 64);
  // 中央竖椭圆黑瞳（猫科竖瞳）
  ctx.fillStyle = "#0a0a0c";
  ctx.beginPath();
  ctx.ellipse(32, 32, 6.5, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // 左上白色高光点（catchlight）
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(24, 23, 4.5, 0, Math.PI * 2);
  ctx.fill();
  _eyeMap = new THREE.CanvasTexture(c);
  _eyeMap.colorSpace = THREE.SRGBColorSpace;
  _eyeMap.needsUpdate = true;
  return _eyeMap;
}

/** 眼神光晕 sprite 贴图：白色径向渐变（中心实→边缘透明），由 SpriteMaterial.color 染成琥珀。 */
function getTigerEyeGlowMap() {
  if (_eyeGlowMap) return _eyeGlowMap;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.32, "rgba(255,255,255,0.45)");
  g.addColorStop(1.0, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _eyeGlowMap = new THREE.CanvasTexture(c);
  _eyeGlowMap.colorSpace = THREE.SRGBColorSpace;
  _eyeGlowMap.needsUpdate = true;
  return _eyeGlowMap;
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
  // tiger-model-3：橙纹贴图需白底色显色（黑底会把 map 乘暗回墨黑）；回滚开关还原 BODY_BLACK
  return toonMat(TIGER_OCHRE_STRIPE ? 0xffffff : BODY_BLACK, {
    flatShading: true,
    map: getTigerStripeMap(),
    emissive: 0x1a1a22,
    emissiveIntensity: 0.12,
  });
}

/** 躯干放样专用：关闭 flatShading，脊背/腹线平滑（头与四肢仍用 flat 低保多边形） */
function bodyMatSmooth() {
  // tiger-model-3：同上，白底色让暖赭贴图显色
  return toonMat(TIGER_OCHRE_STRIPE ? 0xffffff : BODY_BLACK, {
    flatShading: false,
    map: getTigerStripeMap(),
    emissive: 0x1a1a22,
    emissiveIntensity: 0.12,
  });
}

function solidMat(color, emissive = 0x0a0a0c) {
  return toonMat(color, { flatShading: true, emissive, emissiveIntensity: 0.08 });
}

/* -------------------------------------------------------------------
 *  tiger-model-7：小腿 + 脚掌 → 单一「白袜」放样体
 *  旧构造：shin(0.2→0.3) 与 paw(0.34→0.4) 两段圆柱对接，交界处是一条
 *  锐利几何圆边 + paw 自带一圈描边 = "黑裤白靴"。
 *  新构造：一根 6 周向 × 6 纵向段的圆柱
 *   - 半径：膝 0.28 → 踝微收(×0.88) → 掌 0.40，膝到掌一条连续外轮廓；
 *   - 顶点色：t = 1 - smoothstep(y, 袜口下沿+wob, 袜口上沿+wob)，
 *     wob = (sin5θ·0.62 + sin(3θ+1.7)·0.38) × 0.055 → 袜口绕腿起伏成毛边；
 *   - 材质 vertexColors:true 且不挂 map，赭纹贴图不会把白区乘回暗色。
 * ------------------------------------------------------------------- */
/** 袜口以上的腿色：随 tiger-model-3 赭纹开关取同调中深赭，回滚时取墨黑 */
const SOCK_LEG_TONE = TIGER_OCHRE_STRIPE ? 0x9a6a38 : BODY_BLACK;
/** 局部 y（几何中心为 0）：此线以上全为腿色，此线以下全为白 */
const SOCK_BAND_TOP = 0.05;
const SOCK_BAND_BOT = -0.15;
/** 袜口毛边起伏幅度（局部 y 单位） */
const SOCK_FUR_WOBBLE = 0.055;

function buildTigerSockGeometry(height, rTop, rBottom) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, 6, 6, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const legTone = new THREE.Color(SOCK_LEG_TONE);
  const pawWhite = new THREE.Color(PAW_WHITE);
  const mixed = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    // 毛边：绕腿 5 频主起伏 + 3 频次起伏（相位错开，避免左右对称）
    const wob =
      (Math.sin(ang * 5) * 0.62 + Math.sin(ang * 3 + 1.7) * 0.38) * SOCK_FUR_WOBBLE;
    // 踝部微收：u≈0.52 处 ×0.88 → 膝/踝/掌连成一条曲线而非两段直筒
    const u = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1);
    const pinch = 1 - 0.12 * Math.exp(-Math.pow((u - 0.52) / 0.26, 2));
    const r = Math.sqrt(x * x + z * z);
    if (r > 1e-6) {
      const k = pinch * (1 + wob * 0.3);
      pos.setX(i, x * k);
      pos.setZ(i, z * k);
    }
    // 顶点色：腿色 → PAW_WHITE 的柔和过渡，阈值随 wob 起伏成不规则袜口
    const t = 1 - THREE.MathUtils.smoothstep(y, SOCK_BAND_BOT + wob, SOCK_BAND_TOP + wob);
    mixed.copy(legTone).lerp(pawWhite, t);
    colors[i * 3] = mixed.r;
    colors[i * 3 + 1] = mixed.g;
    colors[i * 3 + 2] = mixed.b;
  }
  pos.needsUpdate = true;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/* -------------------------------------------------------------------
 *  躯干放样 buildTorsoLoft（tiger-model-1）
 *  沿 z∈[-2.6,2.4] 取 24 站、每站 16 段环；CatmullRomCurve3 给出
 *  肩胛(+0.18)/腰(-0.10)/髋(+0.12) 的连续半径，手工索引成单一
 *  BufferGeometry，替换 torso/haunch/chest 三球，消除球面交线与多面棱。
 * ------------------------------------------------------------------- */
function buildTorsoLoft() {
  const STATIONS = 24;
  const RING = 16;
  const Z_FRONT = 2.4;
  const Z_REAR = -2.6;

  // 半径轮廓控制点 (z, girth)：后臀收口 → 髋外扩 → 腰腹收束 → 肩胛隆起 → 前胸接颈
  const profile = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(Z_REAR, 0.52, 0),
      new THREE.Vector3(-2.05, 0.96, 0),
      new THREE.Vector3(-1.3, 0.84, 0),
      new THREE.Vector3(-0.45, 0.74, 0),
      new THREE.Vector3(0.45, 0.88, 0),
      new THREE.Vector3(1.25, 1.04, 0),
      new THREE.Vector3(1.95, 0.86, 0),
      new THREE.Vector3(Z_FRONT, 0.58, 0),
    ],
    false,
    "catmullrom",
    0.5
  );

  const positions = [];
  const uvs = [];
  const indices = [];
  const ringBase = (i) => i * RING;
  // 腰腹收束处中心略抬：腹线上提（tuck），背线仍顺滑
  const bellyTuck = (z) => 0.16 * Math.exp(-Math.pow((z + 0.45) / 0.9, 2));

  for (let i = 0; i < STATIONS; i++) {
    const p = profile.getPoint(i / (STATIONS - 1));
    const z = p.x;
    const g = Math.max(0.2, p.y);
    const rx = g * 1.5 * WAIST_MUL; // 水平半宽：保留腰收 2/3
    const ry = g * 0.82; // 竖直半高
    const cy = bellyTuck(z);
    for (let j = 0; j < RING; j++) {
      const a = (j / RING) * Math.PI * 2;
      positions.push(Math.cos(a) * rx, Math.sin(a) * ry + cy, z);
      uvs.push(j / RING, i / (STATIONS - 1));
    }
  }

  // 侧壁：相邻环连成外向绕序四边面
  for (let i = 0; i < STATIONS - 1; i++) {
    for (let j = 0; j < RING; j++) {
      const j2 = (j + 1) % RING;
      const a = ringBase(i) + j;
      const b = ringBase(i) + j2;
      const c = ringBase(i + 1) + j;
      const d = ringBase(i + 1) + j2;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // 前后端盖封口（前盖藏于头内，后盖封臀），避免开口漏光
  const frontCenter = positions.length / 3;
  {
    const p = profile.getPoint(1);
    positions.push(0, bellyTuck(p.x), p.x);
    uvs.push(1, 0.5);
  }
  const rearCenter = positions.length / 3;
  {
    const p = profile.getPoint(0);
    positions.push(0, bellyTuck(p.x), p.x);
    uvs.push(0, 0.5);
  }
  const lastRing = ringBase(STATIONS - 1);
  for (let j = 0; j < RING; j++) {
    const j2 = (j + 1) % RING;
    indices.push(frontCenter, lastRing + j, lastRing + j2);
  }
  for (let j = 0; j < RING; j++) {
    const j2 = (j + 1) % RING;
    indices.push(rearCenter, j2, j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/* -------------------------------------------------------------------
 *  资产本体：createMoebiusTiger() → THREE.Group
 * ------------------------------------------------------------------- */
export function createMoebiusTigerModel(rnd = Math.random, { optimizedGeometry = true, anatomy = true } = {}) {
  const tigerGroup = new THREE.Group();
  tigerGroup.name = "moebius-cyber-ink-tiger";

  const matBody = bodyMat(); // 黑身 + 斑纹贴图
  const matTorso = bodyMatSmooth(); // 躯干放样：平滑着色（头/四肢仍 flat）
  const matPaw = solidMat(PAW_WHITE, 0x2a2824);
  // tiger-model-7：白袜材质——顶点色承载「腿色 → PAW_WHITE」渐变；
  // 不挂 map，否则赭纹贴图会把白区乘回暗色（TIGER_SOCK_BLEND=false 时不使用）。
  const matSock = toonMat(0xffffff, {
    flatShading: true,
    vertexColors: true,
    emissive: 0x1a1a22,
    emissiveIntensity: 0.12,
  });
  matSock.vertexColors = true; // 双保险：toonMat 若未透传该 opt 也强制开启
  matSock.name = 'tiger-sock-vertex';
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

  /* ---------- 1. 躯干：单一连续放样体（tiger-model-1）----------
   * 背线→臀线一条顺滑弧，无三球穿插接缝圈；描边只勾外轮廓。
   * 回滚：TORSO_LOFT=false（或 optimizedGeometry=false）还原旧三球分支。
   */
  if (TORSO_LOFT && optimizedGeometry) {
    const torso = tp(bodyGroup, buildTorsoLoft(), matTorso, OUTLINE.character);
    torso.name = "tiger-torso";
  } else {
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
  }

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

  /* ---------- 眼睛（tiger-model-6：虹膜层次 + 单盏琥珀眼神光）----------
   * 回滚：TIGER_EYE_MODE='legacy' 逐字还原旧「红色圆盘 + 双 PointLight」分支。
   */
  if (TIGER_EYE_MODE === 'iris') {
    // 眼球：球面嵌入眼窝，CanvasTexture 虹膜（琥珀渐变+竖瞳+高光）→ 侧看瞳孔/高光可读
    const matEye = new THREE.MeshBasicMaterial({ map: getTigerEyeMap(), fog: false });
    const eyeGeo = new THREE.SphereGeometry(0.17, 12, 10);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, matEye);
      eye.position.set(s * 0.42, 0.14, 0.98);
      // 贴图中心（虹膜/瞳孔）位于球面局部 +x：rotation.y=-π/2 使其朝前(+z)，再外偏 s*0.32
      eye.rotation.y = -Math.PI / 2 + s * 0.32;
      eye.raycast = () => {};
      headGroup.add(eye);
    }
    // 两盏 PointLight 合并为一盏：0.9/5 → 0.55/2.2，色 0xff2d55 → 琥珀 0xffc46a（光照开销减半、脸上不再有双亮斑）
    const eyeLight = new THREE.PointLight(EYE_AMBER, 0.55, 2.2, 2);
    eyeLight.position.set(0, 0.16, 1.1);
    headGroup.add(eyeLight);
    registerLocalLight(eyeLight, {
      owner: "moebius-tiger-eye",
      kind: "point",
      color: EYE_AMBER,
      intensity: 0.55,
      radius: 2.2,
      priority: 4,
    });
    // 加色混合 sprite 做夜间眼神光晕：替代点光营造"发光"，零实时光开销
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getTigerEyeGlowMap(),
        color: EYE_AMBER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    glowSprite.scale.setScalar(0.5);
    glowSprite.position.set(0, 0.16, 1.16);
    glowSprite.raycast = () => {};
    headGroup.add(glowSprite);
  } else {
    /* ---- 旧分支（TIGER_EYE_MODE='legacy' 回滚）：红宝石圆盘眼 + 双 PointLight ---- */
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

  /* ---------- 3. 四足：黑腿 + 白脚掌，静止时四足平落（无永久前倾弯） ----------
   * tiger-model-4：腿改为 leg(髋)→knee(膝/踝枢轴)→paw 两段链。knee 为可旋转枢轴，
   * updateTiger 用两段骨骼 IK 解髋/膝角：前腿肘后屈、后腿踝前屈，stance 锁定、swing 抬脚。
   */
  /** @type {THREE.Group[]} */
  const legs = [];
  /** @type {THREE.Group[]} tiger-model-4：膝/踝枢轴（IK 第二自由度） */
  const knees = [];
  const legX = 0.92 * WAIST_MUL + 0.15;
  // bend 仅作行走动画基线 0，避免静止像站在斜坡上
  const legSlots = [
    { x: -legX, z: 1.55, bend: 0 },
    { x: legX, z: 1.55, bend: 0 },
    { x: -legX - 0.04, z: -1.55, bend: 0 },
    { x: legX + 0.04, z: -1.55, bend: 0 },
  ];
  // 大腿 + 小腿 + 脚掌使掌底在 leg 局部 y ≈ -LEG_HIP_Y（总长与原 1.54 一致）
  const THIGH_H = 1.0;
  const SHIN_H = 0.3;
  const PAW_H = 0.26;
  for (const slot of legSlots) {
    const leg = new THREE.Group();
    leg.position.set(slot.x, LEG_HIP_Y, slot.z);
    leg.rotation.x = 0;
    // tiger-model-7：大腿下端收到 0.28，与白袜放样体上沿同径 → 膝部无半径台阶，
    // 两段描边外壳在膝处对齐，侧面不再出现横向硬边。回滚分支保留旧 0.28→0.36 / 5 段。
    const upper = tp(
      leg,
      TIGER_SOCK_BLEND
        ? new THREE.CylinderGeometry(0.3, 0.28, THIGH_H, 6, 2)
        : new THREE.CylinderGeometry(0.28, 0.36, THIGH_H, 5),
      matBody,
      OUTLINE.character
    );
    upper.position.y = -THIGH_H * 0.5;
    // tiger-model-4：膝枢轴置于大腿下端，作为 IK 的第二旋转关节
    const knee = new THREE.Group();
    knee.name = `tiger-knee-${legs.length}`;
    knee.position.y = -THIGH_H;
    leg.add(knee);
    if (TIGER_SOCK_BLEND) {
      // tiger-model-7：小腿 + 脚掌合并为单一「白袜」放样体。
      // 膝→踝→掌一条连续外轮廓；顶点色沿腿长 smoothstep 到 PAW_WHITE，
      // 袜口随绕腿角 5/3 频起伏成不规则毛边；无独立白圆柱、无横向硬边、无多余描边圈。
      // 长度严格等于 SHIN_H+PAW_H，与 updateTiger 里 IK 的 L2 一致 → 步态不回退。
      const sock = tp(
        knee,
        buildTigerSockGeometry(SHIN_H + PAW_H, 0.28, 0.4),
        matSock,
        OUTLINE.character
      );
      sock.name = `tiger-sock-${legs.length}`;
      sock.position.y = -(SHIN_H + PAW_H) * 0.5;
    } else {
      // 小腿段：给下腿足够长度，使膝/踝折角肉眼可见
      const shin = tp(
        knee,
        new THREE.CylinderGeometry(0.2, 0.3, SHIN_H, 5),
        matBody,
        OUTLINE.character
      );
      shin.position.y = -SHIN_H * 0.5;
      // 白色脚掌：底面贴 leg 局部 y = -LEG_HIP_Y → 世界 y=0
      const paw = tp(
        knee,
        new THREE.CylinderGeometry(0.34, 0.4, PAW_H, 5),
        matPaw,
        OUTLINE.character
      );
      paw.position.y = -SHIN_H - PAW_H * 0.5 + 0.02;
    }
    const pad = tp(
      knee,
      new THREE.SphereGeometry(0.14, 5, 4),
      solidMat(0xfff8f0, 0x2a2420),
      OUTLINE.characterDetail
    );
    pad.scale.set(1.15, 0.28, 1.2);
    // 肉垫贴地：略低于脚掌中心（白袜底面在 -(SHIN_H+PAW_H)，故偏移量同步下移 0.02）
    pad.position.set(0, -(SHIN_H + PAW_H) + (TIGER_SOCK_BLEND ? 0.02 : 0.04), 0.04);
    tigerGroup.add(leg);
    legs.push(leg);
    knees.push(knee);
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

  // tiger-model-4：髋部微沉，使腿在静止/触地时保有自然折角与前后行程（IK 弯曲余量）
  if (TIGER_GAIT_MODE === 'ik') {
    for (const leg of legs) leg.position.y -= TIGER_IK.crouch;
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
    // tiger-model-5：二阶弹簧链的角速度状态。回滚开关关闭时不创建 →
    // updateTiger 检测到 userData.vel 缺失即逐字走旧「等幅正弦」公式。
    if (TIGER_TAIL_SPRING) joint.userData.vel = { z: 0, x: 0 };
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
  const anim = { walkPhase: 0, headDown: 0, tailPhase: 0 };
  /* tiger-model-5：尾链弹簧 / 激励状态。TIGER_TAIL_SPRING=false 时仅占位，不参与计算。
   * 激励源全部由自身 matrixWorld 推导（yaw 变化率、前进加速度），不依赖外部驱动细节。 */
  const tailDyn = {
    ready: false,
    walking: false,
    walkPulse: 0,
    yaw: 0,
    speed: 0,
    rootVel: 0,
    exciteZ: 0,
    exciteX: 0,
    idle: 0,
    world: new THREE.Vector3(),
    prevWorld: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    scale: new THREE.Vector3(),
    euler: new THREE.Euler(0, 0, 0, "YXZ"),
  };
  if (optimizedGeometry) applyOptimizedTigerGeometry(tigerGroup);
  let anatomyController = null;
  const footPoint = new THREE.Vector3();
  let rest;
  function captureRest() {
    tigerGroup.updateMatrixWorld(true);
    rest = {
      legs: legs.map(leg => leg.rotation.clone()),
      legPositions: legs.map(leg => leg.position.clone()),
      knees: knees.map(knee => knee.rotation.clone()),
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
      // tiger-model-5：rest 变更后清空角速度，避免旧速度把尾链甩离新静息位
      if (joint.userData.vel) { joint.userData.vel.z = 0; joint.userData.vel.x = 0; }
    });
    tailDyn.rootVel = 0;
    tailDyn.exciteZ = 0;
    tailDyn.exciteX = 0;
    tailDyn.walkPulse = 0;
    tailDyn.ready = false;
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
  // tiger-model-4：步态模式开关（'ik' 默认；置 'legacy' 还原旧钟摆步态）
  tigerGroup.userData.gaitMode = TIGER_GAIT_MODE;
  // tiger-model-6：眼部模式记录（'iris' 默认虹膜眼+单盏琥珀光；'legacy' 还原旧红盘双光需改 TIGER_EYE_MODE 重建）
  tigerGroup.userData.eyeMode = TIGER_EYE_MODE;
  // tiger-model-7：白袜渐变模式记录（true=顶点色渐变白袜；还原旧白靴需改 TIGER_SOCK_BLEND 重建）
  tigerGroup.userData.sockBlend = TIGER_SOCK_BLEND;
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
    // tiger-model-4：步态模式。'ik'=两段骨骼 IK（默认），'legacy'=旧髋部正弦摆（回滚分支）。
    const gaitMode = tigerGroup.userData.gaitMode || TIGER_GAIT_MODE;

    if (gaitMode === 'legacy') {
      // —— 回滚分支：旧髋部单轴正弦摆 + footMinY 上抬 hack ——
      const swing = walking ? Math.sin(anim.walkPhase) * 0.28 : 0;
      legs[0].rotation.x = rest.legs[0].x + swing;
      legs[1].rotation.x = rest.legs[1].x - swing;
      legs[2].rotation.x = rest.legs[2].x - swing * 0.9;
      legs[3].rotation.x = rest.legs[3].x + swing * 0.9;
      for (let i = 0; i < knees.length; i++) knees[i].rotation.x = rest.knees[i].x;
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
    } else {
      // —— tiger-model-4：两段骨骼 IK 步态 ——
      // 对角步态（trot）：FL/RR 同相、FR/RL 反相；stance 足端后移近似触地锁定，swing 主动抬脚。
      const L1 = THIGH_H;
      const L2 = SHIN_H + PAW_H; // 膝到掌底
      for (let i = 0; i < legs.length; i++) {
        const leg = legs[i];
        const knee = knees[i];
        const rear = i >= 2;
        const phaseOffset = (i === 0 || i === 3) ? 0 : Math.PI;
        const phi = anim.walkPhase + phaseOffset;

        // IK 只改旋转；髋位置复位到 rest（防止 legacy 分支残留位移）
        leg.position.copy(rest.legPositions[i]);

        let targetY = 0;
        let targetZ = leg.position.z;
        if (walking) {
          const u = ((phi / (Math.PI * 2)) % 1 + 1) % 1;
          if (u < TIGER_IK.stance) {
            // stance：足端由 +stride/2 线性后移至 -stride/2（与机体前进反向 → 触地不滑步）
            const s = u / TIGER_IK.stance;
            targetZ = leg.position.z + TIGER_IK.stride * 0.5 - TIGER_IK.stride * s;
            targetY = 0;
          } else {
            // swing：足端 smoothstep 前摆回位，同时 sin 包络抬脚离地
            const s = (u - TIGER_IK.stance) / (1 - TIGER_IK.stance);
            const ease = s * s * (3 - 2 * s);
            targetZ = leg.position.z - TIGER_IK.stride * 0.5 + TIGER_IK.stride * ease;
            targetY = TIGER_IK.lift * Math.sin(s * Math.PI);
          }
        }

        // 矢状面两段骨骼 IK：余弦定理解髋角 alpha 与膝折角 gamma
        const dy = targetY - leg.position.y;
        const dz = targetZ - leg.position.z;
        let d = Math.sqrt(dy * dy + dz * dz);
        d = THREE.MathUtils.clamp(d, Math.abs(L1 - L2) + 1e-4, L1 + L2 - 1e-4);
        const thetaBase = Math.atan2(-dz, -dy);
        const alpha = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
        const beta = Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
        const gamma = Math.PI - beta;
        // 前腿肘后屈：髋 +alpha、膝 -gamma；后腿踝前屈：髋 -alpha、膝 +gamma
        leg.rotation.x = rear ? thetaBase - alpha : thetaBase + alpha;
        knee.rotation.x = rear ? gamma : -gamma;
      }
    }
    // 脚底已对齐 y=0：_baseY 即地面高度；行走仅极轻上下起伏
    tigerGroup.position.y =
      (tigerGroup.userData._baseY || 0) +
      (walking ? Math.abs(Math.sin(anim.walkPhase)) * 0.03 : 0);

    // —— 毛笔尾动画（tiger-model-5：受激励二阶弹簧链）——
    // 链 +Y；后仰 = rotation.x；左右 = rotation.z
    // 每节持有角速度 userData.vel，以目标角 θ_i 为驱动做半隐式欧拉积分：
    //   vel += (k_i·(θ_i − rot) − c_i·vel)·dt ;  rot += vel·dt
    // θ_i = 静息 + lerp(0.30,0.16,u)·wind·sin(gait − i·segLag) + 父节实际偏差·couple。
    // 父节偏差项让第 0 节收到的转向/启停激励沿链向下游传播（行波），末梢低刚度低阻尼
    // → 转弯甩出后过冲、制动回荡、停后余摆两次再衰减。
    // 回滚：TIGER_TAIL_SPRING=false（或某节 userData.vel 缺失）→ 逐字还原旧等幅正弦分支。
    const dtc = Math.min(Math.max(dt || 0, 0), TAIL_SPRING.dtMax);
    const moveAmt = walking ? 1 : 0.25;
    const wind = 0.4 + 0.6 * moveAmt;
    const baseLean = rest.tailRotation.x;
    const tailSpring = TIGER_TAIL_SPRING && tailSegs.length > 0 && !!tailSegs[0].userData.vel;

    let gait = anim.tailPhase;
    if (tailSpring) {
      // 尾驱动相位：行走跟步态频率、静止切到缓慢呼吸频率；相位连续 → 切换不跳变
      anim.tailPhase += dtc * (walking ? TAIL_SPRING.gaitRate : TAIL_SPRING.idleRate);
      gait = anim.tailPhase;

      // —— 激励源：由自身世界变换推导 ——
      tigerGroup.updateWorldMatrix(true, false);
      tigerGroup.matrixWorld.decompose(tailDyn.world, tailDyn.quat, tailDyn.scale);
      tailDyn.euler.setFromQuaternion(tailDyn.quat, "YXZ");
      let yawRate = 0;
      let accel = 0;
      if (tailDyn.ready && dtc > 1e-5) {
        let dYaw = tailDyn.euler.y - tailDyn.yaw;
        if (dYaw > Math.PI) dYaw -= Math.PI * 2;
        else if (dYaw < -Math.PI) dYaw += Math.PI * 2;
        yawRate = dYaw / dtc;
        const speed = tailDyn.world.distanceTo(tailDyn.prevWorld) / dtc;
        accel = (speed - tailDyn.speed) / dtc;
        tailDyn.speed = speed;
      }
      tailDyn.yaw = tailDyn.euler.y;
      tailDyn.prevWorld.copy(tailDyn.world);
      tailDyn.ready = true;

      // _walking 跳变脉冲：起步 → 尾被甩更后仰（x 负向）；制动 → 尾前荡（x 正向）
      if (tailDyn.walking !== !!walking) {
        tailDyn.walkPulse = walking ? -1 : 1;
        tailDyn.walking = !!walking;
      }
      tailDyn.walkPulse *= Math.exp(-dtc * 6);

      // 转向：机体右转(yawRate<0) → 尾因惯性相对机体向 +rotation.z 甩
      // 加减速：起步(accel>0) → 尾甩更后仰；制动 → 尾前荡
      const exciteBlend = 1 - Math.exp(-dtc * TAIL_SPRING.exciteSmooth);
      const turnTarget = THREE.MathUtils.clamp(-yawRate, -TAIL_SPRING.exciteClamp, TAIL_SPRING.exciteClamp) * TAIL_SPRING.turnGain;
      const accelTarget = THREE.MathUtils.clamp(-accel, -TAIL_SPRING.exciteClamp, TAIL_SPRING.exciteClamp) * TAIL_SPRING.accelGain;
      tailDyn.exciteZ += (turnTarget - tailDyn.exciteZ) * exciteBlend;
      tailDyn.exciteX += (accelTarget - tailDyn.exciteX) * exciteBlend;
      // 静止↔行走混合量（驱动下垂量平滑过渡，避免起停瞬间轮廓跳变）
      tailDyn.idle += ((walking ? 0 : 1) - tailDyn.idle) * (1 - Math.exp(-dtc * 2.5));
    }

    tailRoot.rotation.order = "XZY";
    tailRoot.rotation.y = rest.tailRotation.y;

    if (!tailSpring) {
      // ===== 回滚分支：旧「等幅正弦叠加」（逐字保留原公式）=====
      const gaitOld = anim.walkPhase || t * 3;
      const leanAnim = baseLean + Math.cos(gaitOld * 2) * 0.035 * moveAmt;
      const sway = Math.sin(gaitOld) * 0.42 * wind;
      tailRoot.rotation.x = leanAnim; // 后仰
      tailRoot.rotation.z = rest.tailRotation.z + sway * 0.35; // 根部轻左右
      for (let i = 0; i < tailSegs.length; i++) {
        const j = tailSegs[i];
        const u = tailSegs.length <= 1 ? 0 : i / (tailSegs.length - 1);
        const phase = u * 0.5; // 末梢滞后 → S 甩
        const br = rest.tailJoints[i];
        const ampLR = THREE.MathUtils.lerp(0.1, 0.45, u) * wind;
        const ampFB = THREE.MathUtils.lerp(0.02, 0.06, u) * wind;
        // 左右（z）相位延迟
        j.rotation.z = br.z + Math.sin(gaitOld - phase) * ampLR;
        j.rotation.y = br.y;
        // 前后微弧（x）
        j.rotation.x = (br.x || 0) + Math.cos(gaitOld * 2 - phase) * ampFB;
      }
    } else {
      // ===== 新分支：二阶弹簧链（惯性 + 滞后 + 过冲 + 余摆）=====
      const N = tailSegs.length;
      // 尾根质量最大 → 高刚度高阻尼，只轻微滞后；转向激励按 rootExcite 分一份给尾根
      const rootTargetZ = rest.tailRotation.z + Math.sin(gait) * TAIL_SPRING.rootSway * wind;
      tailDyn.rootVel += ((rootTargetZ - tailRoot.rotation.z) * TAIL_SPRING.rootK - tailDyn.rootVel * TAIL_SPRING.rootC) * dtc;
      tailDyn.rootVel += tailDyn.exciteZ * TAIL_SPRING.rootExcite * dtc;
      tailDyn.rootVel = THREE.MathUtils.clamp(tailDyn.rootVel, -TAIL_SPRING.velClamp, TAIL_SPRING.velClamp);
      tailRoot.rotation.z += tailDyn.rootVel * dtc;
      // 静止时尾根缓慢下垂（呼吸式起伏），行走时回到后仰基线
      const droop = tailDyn.idle * TAIL_SPRING.idleDroop * (0.72 + 0.28 * Math.sin(gait * 0.55));
      tailRoot.rotation.x = baseLean + Math.cos(gait * 2) * 0.035 * moveAmt - droop;

      let parentDevZ = 0;
      let parentDevX = 0;
      for (let i = 0; i < N; i++) {
        const j = tailSegs[i];
        const u = N <= 1 ? 0 : i / (N - 1);
        const br = rest.tailJoints[i];
        const vel = j.userData.vel;
        const k = THREE.MathUtils.lerp(TAIL_SPRING.kRoot, TAIL_SPRING.kTip, u);
        const c = THREE.MathUtils.lerp(TAIL_SPRING.cRoot, TAIL_SPRING.cTip, u);
        const lag = i * TAIL_SPRING.segLag;
        // 横摆目标角 = 静息 + 行波（根大梢小）+ 父节实际偏差（甩尾向下游传播）
        const swayAmp = THREE.MathUtils.lerp(TAIL_SPRING.ampRoot, TAIL_SPRING.ampTip, u) * wind;
        const targetZ = br.z + swayAmp * Math.sin(gait - lag) + (i === 0 ? 0 : parentDevZ * TAIL_SPRING.couple);
        vel.z += (k * (targetZ - j.rotation.z) - c * vel.z) * dtc;
        if (i === 0) vel.z += tailDyn.exciteZ * dtc; // 转向激励注入第 0 节，由链自行传播
        vel.z = THREE.MathUtils.clamp(vel.z, -TAIL_SPRING.velClamp, TAIL_SPRING.velClamp);
        j.rotation.z += vel.z * dtc;

        // 前后微弧同样走弹簧；加减速激励与起步/制动脉冲注入第 0 节
        const ampFB = THREE.MathUtils.lerp(TAIL_SPRING.fbRoot, TAIL_SPRING.fbTip, u) * wind;
        const targetX = (br.x || 0) + Math.cos(gait * 2 - lag) * ampFB - droop * 0.35 * u
          + (i === 0 ? 0 : parentDevX * TAIL_SPRING.couple);
        vel.x += (k * (targetX - j.rotation.x) - c * vel.x) * dtc;
        if (i === 0) {
          vel.x += tailDyn.exciteX * dtc;
          vel.x += tailDyn.walkPulse * TAIL_SPRING.walkKick * dtc;
        }
        vel.x = THREE.MathUtils.clamp(vel.x, -TAIL_SPRING.velClamp, TAIL_SPRING.velClamp);
        j.rotation.x += vel.x * dtc;

        j.rotation.y = br.y;
        parentDevZ = j.rotation.z - br.z;
        parentDevX = j.rotation.x - (br.x || 0);
      }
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
