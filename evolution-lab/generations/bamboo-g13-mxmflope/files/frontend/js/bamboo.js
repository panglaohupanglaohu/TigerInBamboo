// 竹林：碗口粗的翠竹，雪压竹梢；虎身经过时被挤开、回弹
// 物理：每根竹是 Cannon 刚体（Box 近似），底部 PointToPoint 球铰锚定，
// 回正与风摆由每帧施加的扭矩驱动，虎的碰撞由物理世界解算
import * as THREE from "../assets/vendor/three/three.module.js";
import * as CANNON from "../assets/vendor/cannon-es.js";
import * as BufferGeometryUtils from "../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";
import { makeRandom, groundHeight, distToStream } from "./environment.js";
import { GROUP } from "./physics.js";

const RESTORE_K = 3.0;     // 回正角速度增益（rad/s 每 rad 倾角）
const BLEND = 0.2;         // 每帧向目标角速度的混合比（碰撞冲量保留 80%）

// —— 分段弹性竿（诊断卡 bamboo-1：整竿单一 Box 刚体只会"倒"不会"弯"）——
// 回滚开关：SEGMENTED=false，或 config.bamboo.segmented=false，即退回旧版
// "单一 merged stalk + 整竿刚性旋转"（K=1，不分段、不弯曲）。
const SEGMENTED = true;
const BEND_SEGMENTS = 4;     // K：嵌套段数，每段含 segCount/K 个节间
const BEND_MAX = 0.22;       // 每段局部弯角系数（诊断卡公式 pow(t,1.5)*0.22）
const BEND_DRIVE_MAX = 1.2;  // 驱动量上限（对应 clamp(|ω|,0,1.2)）
const BEND_TILT_GAIN = 1.4;  // 倾角增益：保证竹竿斜倒时仍呈弓形而非刚性斜倒
const BEND_AV_GAIN = 0.3;    // 角速度增益：虎挤过时的冲击响应
const BEND_TAU_TIP = 0.05;   // 梢部响应时间常数（s）——梢先动
const BEND_TAU_BASE = 0.28;  // 基部响应时间常数（s）——基节后动，梢/基滞后差 ≥0.15s

// —— 监工最高优先级：竹竿绕自身轴 180° 突旋修复（诊断卡 bamboo-8）——
// 根因：syncFromPhysics 的弯曲方向 (dx,dz) 在竹竿过近竖直（s=sin(tilt)→0）时，
//   倾斜向 (-v.z/s, v.x/s) 随 (v.x,v.z) 过零而 180° 翻转；旧版又在 s=1e-3 处硬切换
//   到角速度向。segBend 有 0.05~0.28s 平滑滞后、翻转瞬间仍非零 → 四节嵌套段同时
//   反向弯折，观感即"整竿突然绕轴甩转 180°"。回正轴 axis×up 在近竖直方向同样不定，
//   但其幅值随 sin(tilt)→0，属次因。
// 回滚开关（单点可还原，勿删）：
//   BEND_DIR_FIX = false 或 config.bamboo.bendDirFix = false
//     → 旧版「s>1e-3 用倾斜向，否则用角速度向」的硬切换分支。
const BEND_DIR_FIX = true;
const BEND_DIR_BLEND_S = 0.03; // 方向混合过渡区（sin(tilt) 阈值，rad）：s 小于此值偏向角速度向

// 绕竿自旋抑制：虎撞等碰撞冲量可注入绕竿轴（局部 Y）的角速度，使枝叶看似绕竿突旋。
// 回正/风/雪扭矩均无 Y 分量，lerp 每帧仅衰减 20%，残余自旋仍可见 → 定向衰减 Y 分量。
// 只动角速度 Y 分量，不影响倾斜回正、风摆、雪压与碰撞回弹（水平分量）。
// 回滚开关：CULM_SPIN_DAMP = false 或 config.bamboo.culmSpinDamp = false → 不衰减（旧版）。
const CULM_SPIN_DAMP = true;
const CULM_SPIN_DAMP_RATE = 0.2; // 每帧对绕竿自旋的额外衰减比例

// —— 监工最高优先级：竹子突旋残余修复（父本 bamboo-g9 实测残余 avY 21~113rad/s）——
// 根因：Box 竿绕竿极惯量极小，碰撞扭矩冲量即可注入 20rad/s 级自旋；
//   syncFromPhysics 里 group 四元数直接 copy body 四元数，扭转分量直达可视层。
// 修复：(1) 可视四元数 twist-free（setFromUnitVectors 构造，绕竿扭转恒 0）；
//   (2) syncFromPhysics 内 |ω_y| 硬钳制 ≤ CULM_SPIN_MAX，并保留定向衰减。
// 回滚开关（单点可还原，勿删）：
//   CULM_TWIST_FREE = false 或 config.bamboo.culmTwistFree = false → 旧版直接 copy body 四元数。
//   CULM_SPIN_CLAMP = false 或 config.bamboo.culmSpinClamp = false → 旧版不钳制、不额外衰减。
const CULM_TWIST_FREE = true;
const CULM_SPIN_CLAMP = true;
const CULM_SPIN_MAX = 2.0;                  // 绕竿角速度硬上限（rad/s）
const CULM_UP = new THREE.Vector3(0, 1, 0); // 世界竖直单位向量（twist-free 构造用）

// —— 监工最高优先级：水平角速度硬上限（残余倾倒跳变修复，父本 g11）——
// 根因：碰撞冲量（虎挤过）注入的水平角速度 ωx/ωz 无任何上限；update() 的
//   angularVelocity.lerp(target, BLEND=0.2) 每帧只向回正 target 消 20%，尖峰保留多帧
//   直达 body.quaternion 积分与 group 四元数。实测 t≈31.5s 单帧跳变 0.7144rad
//   ≈43rad/s×(1/60)s，avY 已被 CULM_SPIN_CLAMP 钳制、形态为整株倾倒 → 水平分量尖峰。
// 量级依据：回正 target=stiffness·sin(tilt)，RESTORE_K=3.0、tilt=0.35rad≈1.03rad/s、
//   tilt=0.7rad≈1.93rad/s；风摆≤0.34rad/s；雪滑反冲≤0.44rad/s。正常水平角速度峰值
//   <2rad/s，故上限取 3.0rad/s：约为正常回正峰值 1.5~3 倍、远低于碰撞尖峰(~43rad/s)。
// 回滚开关：CULM_TILT_AV_CLAMP=false 或 config.bamboo.culmTiltAvClamp=false → 不钳制（旧版）。
const CULM_TILT_AV_CLAMP = true;
const CULM_TILT_AV_MAX = 3.0; // 水平角速度（ωx,ωz）模长硬上限（rad/s）

// —— 诊断卡 bamboo-3：竹竿写实着色（纵向渐变 + 节环白霜 + 蜡质高光）——
// 回滚开关（单点可还原，勿删）：
//   CULM_REALISM = false → 整竿单色平涂（旧版顶点色，无渐变/白霜/年龄黄化）
//   CULM_WAXY    = false → MeshStandardMaterial 哑光（保留渐变；200+ 株 shader 降级用）
const CULM_REALISM = true;
const CULM_WAXY = true;

// —— 诊断卡 bamboo-4：风成行波传播 + 阵风脉冲 + 高度分频 ——
// 旧版缺陷：全场共用 ω=1.1 单正弦、仅随机相位 → 无来向、无传播、"整齐摇摆的假发"。
// 回滚开关（单点可还原，勿删）：
//   WIND_WAVE = false 或 config.bamboo.windWave = false → 旧版单正弦呼吸（无行波/阵风/颤动）
//   weather.wind = 0 或 config.bamboo.sway = 0 → 风项全零，画面回基线（验收回滚验证）
const WIND_WAVE = true;
const WIND_K = 0.28;            // 空间波数 k（rad/m）：波长 2π/k ≈ 22m，落在 10~30m 区间
const WIND_K_MAX = 0.35;        // 波数上限：k>0.35 时钳制，防空间混叠抖动
const WIND_OMEGA0 = 1.1;        // 12m 大竹基准角频率（rad/s）
const WIND_OMEGA_SPAN = 0.55;   // 高度分频跨度：矮竹角频率 += 0.55*(1-h/12)，小竹高频
const WIND_PHASE_JITTER = 0.12; // 株间相位抖动系数：保持行波相干（调大→风浪破碎，勿超 0.2）
const WIND_GUST_T1 = 0.37;      // 阵风包络时间频率 1（rad/s）
const WIND_GUST_T2 = 0.13;      // 阵风包络时间频率 2（rad/s）
const WIND_GUST_X = 0.05;       // 阵风包络空间缓变系数（x）
const WIND_GUST_Z = 0.04;       // 阵风包络空间缓变系数（z）
const WIND_TREMOR = 0.03;       // 6~9Hz 高频颤幅（rad，直施梢段）

// —— 诊断卡 bamboo-5：枝叶雪次级运动（独立枢轴 + 二阶弹簧 + 高频颤 + 雪滞后）——
// 旧版缺陷：枝/叶/雪与竿完全刚性绑定，无次级运动，塑料模型感。
// 回滚开关（单点可还原，勿删）：
//   SECONDARY_MOTION = false 或 config.bamboo.secondaryMotion = false → 旧版刚性绑定（mesh 直挂 segGroup）
const SECONDARY_MOTION = true;
const SEC_K = 28;             // 弹簧刚度：θ'' = k*(θ竿 - θ叶) - c*θ'
const SEC_C = 6;              // 阻尼系数
const SEC_NOISE_AMP = 0.06;   // 高频颤幅（rad）：sin(t*8.5 + phase*3) 直施枢轴
const SEC_NOISE_FREQ = 8.5;   // 高频颤角频率（rad/s）
const SEC_SNOW_K = 11;        // 雪枢轴弹簧刚度（质量大 → 刚度低、响应慢）
const SEC_SNOW_C = 9;         // 雪枢轴阻尼
const SEC_LOD_DIST = 25;      // LOD：距观察者 >25m 跳过枢轴更新（性能）

// —— 监工最高优先级：枝叶枢轴自转修复（bamboo-g12 残余：枝叶绕分支轴自转）——
// 根因：枢轴摆向 (fdx,fdz) 逐帧跟随竿弯曲方向 (dx,dz)；竿过竖直（s→0）或受扰时，
//   弯曲方向在倾斜向/角速度向间翻转、随竿摆旋转，枝叶簇摆向随之连续旋转 → "绕分支轴自转"。
//   另：节流补积分的大 dt 可令二阶弹簧（SEC_K=28，稳定界约 dt<0.22s）发散，theta/vel 无界增长。
// 修复：(1) 枢轴摆向固定为每株常量方向（b.phase 派生，不随竿向旋转）；
//   (2) 摆幅=弹簧滞后风摆，vel/theta/倾角/单帧转角四重钳制；
//   (3) this.pivotStats 采样记录枢轴角速度最大值与单帧跳变最大值（验收采样）。
// 回滚开关（单点可还原，勿删）：
//   PIVOT_FIX = false 或 config.bamboo.pivotFix = false → 旧版跟随竿向、无钳制、无采样。
const PIVOT_FIX = true;
const PIVOT_OMEGA_MAX = 1.6;  // 枢轴角速度上限（rad/s）：正常风摆峰值<0.5，留3倍余量
const PIVOT_STEP_MAX = 0.035; // 单帧转角增量上限（rad）：≈2.1rad/s@60fps，远小于整株0.15rad
const PIVOT_TILT_MAX = 0.14;  // 枢轴相对倾角上限（rad）：≈8°，只许小幅风摆
const PIVOT_STATS = true;     // 采样验证：记录枢轴角速度/单帧跳变最大值到 this.pivotStats

// —— 诊断卡 bamboo-5 性能补丁：唤醒策略 + 远竹竿/枢轴轮转节流 ——
// 旧版缺陷：update() 每帧对全场 137+ 株无条件 body.wakeUp()（物理世界永不入睡、每步全积分）；
//           syncFromPhysics 每帧对全场做四元数共轭 + acos/hypot，_updateSecPivots 每帧
//           对全场跑 3×K 个弹簧积分与 sin()。而虎周围近景通常只有十几株，其余全是白烧。
// 回滚开关（单点可还原，勿删）：
//   SLEEP_OPT = false 或 config.bamboo.sleepOpt = false
//     → 旧版每帧全场 wakeUp + 全场竿弯曲 + 全场枢轴更新（与旧版逐帧一致）。
const SLEEP_OPT = true;
const WAKE_RADIUS = 7.0;      // 距虎 <7m：每帧唤醒 + 全速更新（虎挤碰撞响应区）
const WAKE_WIND = 0.42;       // 风速阈值：≥此值全场唤醒（强风行波必须交给物理积分）
const WAKE_AV = 0.50;         // 角速度阈值：超过视为受扰（虎挤/雪滑反冲）→ 唤醒
const MID_RADIUS = 16.0;      // 中距半径：7~16m 竿弯曲每帧、枢轴 2/3 帧
const RR_SLOTS = 3;           // 轮转相位数：远竹竿弯曲每 3 帧更新 1 次（相位按株序错开）

// —— 诊断卡 bamboo-6：雪压竹梢（积雪累积 → 雪重弯垂 → 滑落回弹）——
// 旧版缺陷：积雪量在建模期由 rand()<0.42 一次性决定，与 config.weather 的降雪强度、
//           持续时间、温度完全无关；无论下多久雪，竹的姿态与雪厚恒定不变。
// 回滚开关（单点可还原，勿删）：
//   SNOW_LOAD = false 或 config.bamboo.snowLoad = false
//     → 不生成厚雪层、snowLoad 恒 0、无偏置扭矩、无弯垂、无滑落，画面与旧版逐帧一致。
const SNOW_LOAD = true;
const SNOW_ACCUM_RATE = 0.050;  // 满降雪每秒累积量（≈20s 积满，与天气时长同量级）
const SNOW_MELT_BASE = 0.010;   // 0℃ 基础融化率（每秒）
const SNOW_MELT_TEMP = 0.008;   // 温度线性融化系数（每 +1℃）
const SNOW_COLD_KEEP = 0.20;    // 0℃ 以下融化率倍率（严寒保雪）
const SNOW_RAIN_WASH = 2.4;     // 暖雨冲刷倍率（非降雪但有降水时）
const SNOW_TILT_GAIN = 0.30;    // 雪重静态偏置系数（诊断卡公式 0.30*(h/10)）
const SNOW_TILT_MAX = 0.35;     // 雪致倾角上限（rad）：偏置钳制，防竹竿倒伏穿地
const SNOW_DROOP_GAIN = 0.26;   // 梢部附加弯垂系数（沿竿 pow(t,2) 分布，集中在梢）
const SNOW_DROOP_SHAPE = 2.0;   // 弯垂分布指数（越大越集中在梢头）
const SNOW_DROOP_TAU = 1.1;     // 弯垂时间常数（s）：雪压缓坠、雪落后缓弹直
const SNOW_SLIP_AT = 0.70;      // 积雪跨越此阈值 → 自滑一团
const SNOW_SLIP_CD = 7.0;       // 滑落冷却（s），防抖
const SNOW_THICK_ON = 0.18;     // 厚雪层起显阈值（snowLoad）
const SNOW_THICK_RAMP = 0.30;   // 厚雪层浓度渐显跨度（避免突兀 popping）

// —— 诊断卡 bamboo-7：竹梢渐细成尖 + 节间无缝 + 近景圆柱感 ——
// 旧版缺陷：收分仅 1-t*0.35（12m 大竹顶端仍是 ~0.06m 平口圆管，像锯断的水管）；
//           径向 7 段在 0.09~0.14m 半径下近看是明显七棱柱；segH*0.96 每节留 4% 缝，
//           斜视/逆光从节间透出背景，破坏竿的连续性。
// 回滚开关（单点可还原，勿删）：
//   CULM_TIP = false 或 config.bamboo.culmTip = false
//     → 旧版线性收分 + 7 段径向 + 节间 0.96 留缝（画面与旧版逐帧一致）。
const CULM_TIP = true;
const CULM_TAPER_K = 0.9;     // 幂收分系数：r = radius*pow(1 - t*0.9, 0.4)
const CULM_TAPER_E = 0.4;     // 幂收分指数（越大基部越鼓、上部越急收）
const CULM_TIP_T = 0.8;       // 顶部急收起点：t>CULM_TIP_T 的顶部两节额外急收
const CULM_TIP_SHARP = 0.7;   // 顶部急收幅度：t=1 处乘 (1-0.7)=0.3
const CULM_TIP_R = 0.004;     // 末节尖端半径（成尖，不再平口圆管）
const CULM_RADIAL_MIN = 6;    // 径向分段下限（细竹省面）
const CULM_RADIAL_MAX = 11;   // 径向分段上限（粗竹近景圆柱感）
const CULM_RADIAL_GAIN = 78;  // 径向分段 = clamp(round(radius*78), 6, 11)
const CULM_JOINT = 1.006;     // 节间长度系数：>1 让相邻段微重叠消缝（节疤 Torus 遮接缝）

export class BambooGrove {
  constructor(scene, config, patrolCurve, physics) {
    this.scene = scene;
    this.config = config;
    this.physics = physics;
    this.bamboos = [];
    this.time = 0;
    this.onDisturb = null; // 竹被挤扰回调（由 main.js 挂：沙沙声 + 落雪）
    this.snowMean = 0;     // 诊断卡 bamboo-6：全场平均积雪量 0~1（引擎/诊断可读取）
    this.snowMax = 0;      // 诊断卡 bamboo-6：全场最大积雪量（验收"雪量可测"）
    this._generate(patrolCurve);
    this._initSnowBurst();
  }

  /** 落雪粒子池：竹被挤扰时竹顶积雪簌落（固定池，循环复用） */
  _initSnowBurst() {
    const MAX = 900;
    this._sb = {
      max: MAX, head: 0,
      pos: new Float32Array(MAX * 3),
      vel: new Float32Array(MAX * 3),
      life: new Float32Array(MAX),
    };
    this._sb.pos.fill(-999); // 死粒子藏到地下
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this._sb.pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xf4f7f4, size: 0.07, transparent: true, opacity: 0.95,
      sizeAttenuation: true, depthWrite: false,
    });
    this._sbPoints = new THREE.Points(geo, mat);
    this._sbPoints.frustumCulled = false;
    this.scene.add(this._sbPoints);
  }

  /** 竹顶积雪簌落：在 (x,y,z) 处爆发一团缓降雪粒 */
  spawnSnowBurst(x, y, z, strength = 1) {
    const sb = this._sb;
    const n = Math.round(25 + strength * 55);
    for (let i = 0; i < n; i++) {
      const idx = sb.head = (sb.head + 1) % sb.max;
      sb.pos[idx * 3] = x + (Math.random() - 0.5) * 0.7;
      sb.pos[idx * 3 + 1] = y + Math.random() * 0.35;
      sb.pos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.7;
      sb.vel[idx * 3] = (Math.random() - 0.5) * 0.9;
      sb.vel[idx * 3 + 1] = -0.15 - Math.random() * 0.6;
      sb.vel[idx * 3 + 2] = (Math.random() - 0.5) * 0.9;
      sb.life[idx] = 1.4 + Math.random() * 0.9;
    }
  }

  /** 每帧推进落雪：缓降 + 横向散 + 到点隐匿 */
  updateSnowBurst(dt) {
    const sb = this._sb;
    for (let i = 0; i < sb.max; i++) {
      if (sb.life[i] <= 0) continue;
      sb.life[i] -= dt;
      sb.vel[i * 3 + 1] -= 2.2 * dt; // 轻重力（雪粒蓬松缓降）
      sb.pos[i * 3] += sb.vel[i * 3] * dt;
      sb.pos[i * 3 + 1] += sb.vel[i * 3 + 1] * dt;
      sb.pos[i * 3 + 2] += sb.vel[i * 3 + 2] * dt;
      if (sb.life[i] <= 0) sb.pos[i * 3 + 1] = -999;
    }
    this._sbPoints.geometry.attributes.position.needsUpdate = true;
  }

  /** 诊断卡 bamboo-6：由 config.weather 解出「降雪强度 / 融化率」
   *  字段名兼容 snowfall / snowIntensity / snow / precip；kind 或 label 判定是否降雪。 */
  _snowClimate() {
    const w = this.config.weather || {};
    const kind = String(w.kind || '');
    const label = String(w.label || '');
    const raw = numOr(w.snowfall, numOr(w.snowIntensity, numOr(w.snow, numOr(w.precip, 0))));
    const snowy = kind === 'snow' || kind === 'sleet' || label.indexOf('雪') >= 0;
    let fall = 0;
    if (snowy) fall = raw > 0 ? Math.min(1, raw) : 0.65; // 判为雪天但未给强度 → 中雪
    const temp = numOr(w.temp, 0);
    let melt = SNOW_MELT_BASE + Math.max(0, temp) * SNOW_MELT_TEMP; // 温度线性融化
    if (temp < 0) melt *= SNOW_COLD_KEEP;   // 严寒保雪
    melt *= (1 - 0.5 * fall);               // 降雪中新雪抑制融化
    if (!snowy && raw > 0 && temp > 2) melt *= SNOW_RAIN_WASH; // 暖雨洗雪
    return { fall, melt: Math.max(0, melt) };
  }

  /** 诊断卡 bamboo-6：竹梢滑落一团雪（爆发粒子 + 削减积雪 + 反向回弹角速度） */
  _slipSnow(b, strength = 1, shedFrac = 0.35) {
    const shed = (b.snowLoad || 0) * shedFrac;
    b.snowLoad = Math.max(0, (b.snowLoad || 0) - shed);
    // 滑落点＝竿轴梢头：刚体原点在竿心，沿 q·(0,1,0) 加半竿高略下
    const q = b.body ? b.body.quaternion : null;
    let tx = b.x, ty = b.baseY + b.height * 0.86, tz = b.z;
    if (q && b.body) {
      const ax = 2 * (q.x * q.y - q.w * q.z);
      const ay = 1 - 2 * (q.x * q.x + q.z * q.z);
      const az = 2 * (q.y * q.z + q.w * q.x);
      const h = b.height * 0.46;
      tx = b.body.position.x + ax * h;
      ty = b.body.position.y + ay * h;
      tz = b.body.position.z + az * h;
    }
    this.spawnSnowBurst(tx, ty, tz, Math.min(1.6, strength));
    // 雪 slab 离去的反冲：朝雪压反方向给一点角速度 → "弹回"更脆（幅度受控，避免连锁触发）
    if (b.body && shed > 0.02) {
      const k = shed * 0.8;
      b.body.angularVelocity.x -= b.snowDirZ * k;
      b.body.angularVelocity.z += b.snowDirX * k;
      b.body.wakeUp();
    }
  }

  _generate(patrolCurve) {
    const rand = makeRandom(2024);
    const count = this.config.scene.bambooCount;
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard++ < count * 60) {
      let x, z;
      const r = rand();
      if (r < 0.62) {
        // 沿溪涧两岸成簇
        const zc = -42 + rand() * 84;
        const side = rand() > 0.5 ? 1 : -1;
        x = nearestStreamX(zc) + side * (2.6 + rand() * 9);
        z = zc + (rand() - 0.5) * 4;
      } else {
        // 散生
        x = (rand() - 0.5) * 76;
        z = (rand() - 0.5) * 76;
      }
      if (distToStream(x, z) < 2.3) continue;                 // 不长在河床里
      if (Math.abs(x) > 40 || Math.abs(z) > 40) continue;
      let ok = true;
      for (const q of placed) {
        const dx = q.x - x, dz = q.z - z;
        if (dx * dx + dz * dz < 1.1 * 1.1) { ok = false; break; }
      }
      if (!ok) continue;
      placed.push({ x, z });
    }

    for (const { x, z } of placed) {
      this.bamboos.push(this._buildOne(x, z, rand));
    }

    // 小竹：每 3 棵大竹构成的三角形，随机取一顶角，在其旁生一小竹
    // 粗 = 大竹 1/4，高 = 大竹 2~3 个节间高，出地面第 2 节起即生叶
    for (let i = 0; i + 2 < placed.length; i += 3) {
      const k = Math.floor(rand() * 3);
      const corner = placed[i + k];
      const parent = this.bamboos[i + k];
      const ang = rand() * Math.PI * 2;
      const d = 0.55 + rand() * 0.4; // 贴着母竹，又不与竹身重叠
      const sx = corner.x + Math.cos(ang) * d;
      const sz = corner.z + Math.sin(ang) * d;
      if (distToStream(sx, sz) < 2.3) continue;
      if (Math.abs(sx) > 40 || Math.abs(sz) > 40) continue;
      this.bamboos.push(this._buildOne(sx, sz, rand, {
        small: true,
        height: (2 + rand()) * parent.segH,
        radius: parent.radius / 4,
      }));
    }

    // 大山石旁的几丛小竹（石竹相依；坐标与 environment.js 的大山石组对应）
    const ROCK_GROUPS = [[-21, -27], [17, 21]];
    for (const [rx, rz] of ROCK_GROUPS) {
      for (let c = 0; c < 2; c++) { // 每组石 2 丛
        const ca = rand() * Math.PI * 2;
        const cd = 3.2 + rand() * 1.6;
        const cx = rx + Math.cos(ca) * cd;
        const cz = rz + Math.sin(ca) * cd;
        if (distToStream(cx, cz) < 2.3 || Math.abs(cx) > 40 || Math.abs(cz) > 40) continue;
        const n = 3 + Math.floor(rand() * 3); // 一丛 3~5 棵
        for (let i = 0; i < n; i++) {
          const a = rand() * Math.PI * 2;
          const d = rand() * 0.8;
          const bx = cx + Math.cos(a) * d, bz = cz + Math.sin(a) * d;
          if (distToStream(bx, bz) < 2.3) continue;
          this.bamboos.push(this._buildOne(bx, bz, rand, {
            small: true,
            height: 2.2 + rand() * 1.2,
            radius: 0.024 + rand() * 0.008,
          }));
        }
      }
    }
  }

  _buildOne(x, z, rand, opts = {}) {
    const small = !!opts.small;
    const height = opts.height ?? (7.5 + rand() * 4.5);  // 大竹 8~12 米
    const radius = opts.radius ?? (0.09 + rand() * 0.05); // 大竹碗口粗；小竹 = 大竹 1/4
    const group = new THREE.Group();
    const baseY = groundHeight(x, z);
    group.position.set(x, baseY, z);

    // 竹身：节间逐段略收分，节疤凸起
    const segCount = Math.max(2, Math.floor(height / (small ? 0.55 : 1.1))); // 小竹节间短
    const segH = height / segCount;
    // 竹身配色（诊断卡 bamboo-3）：基黄→顶青纵向渐变 + 节环白霜 + 年龄驱动黄化 + 每株 hue 抖动
    const pal = makeCulmPalette(rand, height, opts);

    // —— 分段弹性竿：K 段嵌套 Group，segGroup[i] 挂在 segGroup[i-1] 顶端 ——
    // 回滚：SEGMENTED=false 或 config.bamboo.segmented=false → K=1（旧版单一 merged stalk）
    const useSegments = SEGMENTED && this.config.bamboo?.segmented !== false;
    const K = useSegments ? Math.min(BEND_SEGMENTS, segCount) : 1;
    const segStart = new Array(K), segEnd = new Array(K);
    for (let k = 0; k < K; k++) {
      segStart[k] = Math.round((k * segCount) / K);
      segEnd[k] = Math.round(((k + 1) * segCount) / K);
    }
    segEnd[K - 1] = segCount; // 兜底取整误差，保证节间全覆盖

    // 节间几何生成（局部坐标，段基为 0）：[i0,i1) 节间的圆柱 + 节疤环
    // 诊断卡 bamboo-7：收分改幂曲线 + 顶部急收成尖；径向分段按半径自适应（近景圆柱感）；
    // 节间长度 ×CULM_JOINT 微重叠消除旧版 4% 透光缝（节疤 Torus 正好遮住接缝）。
    // 回滚：CULM_TIP=false 或 config.bamboo.culmTip=false → 旧版线性收分/7 段/0.96 留缝。
    const useTip = CULM_TIP && this.config.bamboo?.culmTip !== false;
    const radialSeg = useTip
      ? Math.max(CULM_RADIAL_MIN, Math.min(CULM_RADIAL_MAX, Math.round(radius * CULM_RADIAL_GAIN)))
      : 7;
    const internodeGeos = (i0, i1) => {
      const geos = [];
      const yBase = segH * i0; // 段基全局 y：paintCulm 据此把局部 y 换算为 t=y/height
      for (let i = i0; i < i1; i++) {
        const t0 = i / segCount, t1 = (i + 1) / segCount;
        let r0, r1;
        if (useTip) {
          r0 = culmRadius(radius, t0);
          // 末节收成尖：顶半径取常量与 r0 一半的较小者，保证恒为收敛锥（防极细竹梢倒鼓）
          r1 = (i === segCount - 1) ? Math.min(CULM_TIP_R, r0 * 0.5) : culmRadius(radius, t1);
        } else {
          r0 = radius * (1 - t0 * 0.35);
          r1 = radius * (1 - t1 * 0.35);
        }
        const seg = new THREE.CylinderGeometry(r1, r0, segH * (useTip ? CULM_JOINT : 0.96), radialSeg);
        seg.translate(0, segH * (i - i0 + 0.5), 0);
        if (CULM_REALISM) paintCulm(seg, pal, yBase, false);
        else paint(seg, pal.green); // 回滚：整竿平涂竹青
        geos.push(seg);
        // 节疤环：新收分下环粗随竿径缩放，避免梢部出现"粗珠"；回滚路径保持旧版固定环粗
        const ring = new THREE.TorusGeometry(r0 * 1.06, (useTip ? r0 : radius) * 0.16, 5, 10);
        ring.rotateX(Math.PI / 2);
        ring.translate(0, segH * (i - i0), 0);
        if (CULM_REALISM) paintCulm(ring, pal, yBase, true);
        else paint(ring, pal.ringFlat); // 回滚：节疤深色
        geos.push(ring);
      }
      return geos;
    };

    // 嵌套段 Group：segGroup[0] 贴竹脚，其余挂在前一段顶端
    const segGroups = [];
    let segParent = group;
    for (let k = 0; k < K; k++) {
      const sg = new THREE.Group();
      if (k > 0) sg.position.y = segH * (segStart[k] - segStart[k - 1]);
      segParent.add(sg);
      segGroups.push(sg);
      segParent = sg;
    }
    // 每段竿身 mesh（顶点色合并几何）
    const segStalks = [];
    for (let k = 0; k < K; k++) {
      const mesh = new THREE.Mesh(
        BufferGeometryUtils.mergeGeometries(internodeGeos(segStart[k], segEnd[k])),
        bambooMaterial()
      );
      mesh.castShadow = true;
      segGroups[k].add(mesh);
      segStalks.push(mesh);
    }
    // 梢头不另做圆雪球——雪改在叶上（见下 snowGeos，顺叶方向、随机覆盖）

    // 枝叶：分形三层 —— 干生枝、枝生杈、杈生叶；自竹节向天斜出，层层缩小（叶小于枝）
    // 大竹取上部 4 节生叶；小竹自出地面第 2 节起，节节生叶；叶上随机覆雪（顺叶方向）
    // 枝叶按所在节间分配到对应段 Group，随竿身一起弯曲（K=1 时退化为旧版单一枝叶网）
    // 诊断卡 bamboo-6：厚雪层几何（与薄雪同叶、同枢轴；运行期由 snowLoad 驱动显隐/浓度）
    const buildThickSnow = SNOW_LOAD && this.config.bamboo?.snowLoad !== false;
    const twigGeosBySeg = [], leafGeosBySeg = [], snowGeosBySeg = [];
    const thickSnowGeosBySeg = buildThickSnow ? [] : null;
    for (let k = 0; k < K; k++) {
      twigGeosBySeg.push([]); leafGeosBySeg.push([]); snowGeosBySeg.push([]);
      if (buildThickSnow) thickSnowGeosBySeg.push([]);
    }
    const bScale = Math.min(Math.max(height / 9, 0.25), 1.35); // 枝叶尺寸随竹高
    const nodeYs = small
      ? Array.from({ length: Math.max(segCount - 1, 0) }, (_, i) => segH * (i + 2))
      : [0.6, 0.72, 0.84, 0.95].map((t) => segH * Math.max(1, Math.round(t * segCount)));
    const segOfNode = (n) => { // 节间索引 n 所属段（恰在段基的节点归上段）
      for (let k = K - 1; k >= 0; k--) if (n >= segStart[k]) return k;
      return 0;
    };
    for (const nodeY of nodeYs) {
      const k = segOfNode(Math.round(nodeY / segH));
      const localY = nodeY - segH * segStart[k];
      const nBr = 1 + Math.floor(rand() * 2);
      for (let i = 0; i < nBr; i++) {
        const m = new THREE.Matrix4()
          .makeTranslation(0, localY, 0)
          .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
          .multiply(new THREE.Matrix4().makeRotationZ(0.55 + rand() * 0.45)); // 向天斜出
        emitBranch(rand, 0, m, twigGeosBySeg[k], leafGeosBySeg[k], snowGeosBySeg[k],
          buildThickSnow ? thickSnowGeosBySeg[k] : null, bScale);
      }
    }
    const segTwigs = [], segLeaves = [], segSnows = [], segSnowThicks = [];
    // —— 诊断卡 bamboo-5：次级枢轴（枝/叶/雪各挂独立枢轴 Group，获得滞后颤动）——
    // 回滚：SECONDARY_MOTION=false → mesh 直挂 segGroups[k]（旧版刚性绑定）
    const usePivots = SECONDARY_MOTION && this.config.bamboo?.secondaryMotion !== false;
    const twigPivots = new Array(K).fill(null);
    const leafPivots = new Array(K).fill(null);
    const snowPivots = new Array(K).fill(null);
    for (let k = 0; k < K; k++) {
      if (twigGeosBySeg[k].length) {
        const m = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(twigGeosBySeg[k]), twigMaterial());
        m.castShadow = true;
        if (usePivots) {
          const p = new THREE.Group();
          segGroups[k].add(p);
          p.add(m);
          twigPivots[k] = { pivot: p, theta: 0, vel: 0 };
        } else {
          segGroups[k].add(m);
        }
        segTwigs.push(m);
      }
      if (leafGeosBySeg[k].length) {
        const m = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(leafGeosBySeg[k]), leafMaterial());
        m.castShadow = true;
        if (usePivots) {
          const p = new THREE.Group();
          segGroups[k].add(p);
          p.add(m);
          leafPivots[k] = { pivot: p, theta: 0, vel: 0, prevRel: 0 };
        } else {
          segGroups[k].add(m);
        }
        segLeaves.push(m);
      }
      if (snowGeosBySeg[k].length) {
        const m = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(snowGeosBySeg[k]), snowMaterial());
        m.castShadow = true;
        let snowParent = segGroups[k];
        if (usePivots) {
          const p = new THREE.Group();
          segGroups[k].add(p);
          p.add(m);
          snowPivots[k] = { pivot: p, theta: 0, vel: 0 };
          snowParent = p;
        } else {
          segGroups[k].add(m);
        }
        segSnows.push(m);
        // —— 诊断卡 bamboo-6：厚雪层（挂同一枢轴 → 与薄雪同步次级运动；默认隐藏）——
        if (buildThickSnow && thickSnowGeosBySeg[k].length) {
          const mt = new THREE.Mesh(
            BufferGeometryUtils.mergeGeometries(thickSnowGeosBySeg[k]), snowThickMaterial()
          );
          mt.castShadow = false; // 薄壳不投影，省阴影贴图
          mt.visible = false;
          snowParent.add(mt);
          segSnowThicks.push(mt);
        }
      }
    }

    // 诊断卡 bamboo-6：雪压弯垂沿竿分布表 + 每株雪压方向（随机，避免全场同倾的假感）
    const snowShape = new Float32Array(K);
    for (let k = 0; k < K; k++) snowShape[k] = Math.pow((k + 0.5) / K, SNOW_DROOP_SHAPE);
    const snowAng = rand() * Math.PI * 2;

    // 初始微倾
    group.rotation.x = (rand() - 0.5) * 0.06;
    group.rotation.z = (rand() - 0.5) * 0.06;
    this.scene.add(group);

    // —— Cannon 刚体：竹竿一个 Box（质心居中），底部竹脚 PointToPoint 球铰 ——
    const mass = small ? 2 : 8;
    const body = new CANNON.Body({
      mass,
      type: CANNON.Body.DYNAMIC,
      collisionFilterGroup: GROUP.BAMBOO,
      collisionFilterMask: GROUP.TIGER | GROUP.GROUND,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(radius, height / 2, radius)));
    body.position.set(x, baseY + height / 2, z); // 质心在半竿高
    body.quaternion.setFromEuler(group.rotation.x, 0, group.rotation.z);
    this.physics.addBody(body);
    // 底部球铰：竹脚固定在地面锚点，杆身可绕之摆动
    const anchor = new CANNON.Body({ mass: 0, collisionFilterGroup: 0, collisionFilterMask: 0 });
    anchor.position.set(x, baseY, z);
    this.physics.addBody(anchor);
    const hinge = new CANNON.PointToPointConstraint(
      body, new CANNON.Vec3(0, -height / 2, 0), // 竹脚
      anchor, new CANNON.Vec3(0, 0, 0)
    );
    this.physics.world.addConstraint(hinge);

    return {
      group, segGroups, segStalks, bendK: K, segBend: new Float32Array(K),
      // 兼容旧字段（外部若引用）：分段模式下指向代表性 mesh
      stalk: segStalks[0],
      twigMesh: segTwigs.length ? segTwigs[segTwigs.length - 1] : null,
      leafMesh: segLeaves.length ? segLeaves[segLeaves.length - 1] : null,
      snowMesh: segSnows.length ? segSnows[segSnows.length - 1] : null,
      // 诊断卡 bamboo-5：次级枢轴（按段索引，null=该段无此类枝叶雪）
      usePivots, twigPivots, leafPivots, snowPivots,
      // 诊断卡 bamboo-6：雪压竹梢状态（snowLoad 0~1，可被引擎/诊断直接读取）
      snowLoad: 0,
      snowBias: 0.82 + rand() * 0.36,      // 株间积雪差异（冠幅/枝叶密度）
      snowDirX: Math.cos(snowAng), snowDirZ: Math.sin(snowAng), // 雪压方向（世界 XZ 单位向量）
      snowBend: new Float32Array(K), snowShape,
      segSnowThicks, _snowSlipCd: 0,
      small, x, z, baseY, radius, height, segH,
      body, anchor, hinge,
      phase: rand() * Math.PI * 2,         // 风摆相位
    };
  }

  /** 生一株新竹（Interactive Engine 调用；生长形态由引擎以 group.scale 驱动） */
  sprout(x, z, opts = {}) {
    const b = this._buildOne(x, z, Math.random, opts);
    this.bamboos.push(b);
    return b;
  }

  /** 移除一株竹（凋零/被食）：可视组、几何体、刚体、球铰一并回收 */
  remove(b) {
    const i = this.bamboos.indexOf(b);
    if (i < 0) return;
    this.bamboos.splice(i, 1);
    this.scene.remove(b.group);
    b.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.physics.world.removeConstraint(b.hinge);
    this.physics.removeBody(b.body);
    this.physics.removeBody(b.anchor);
    b.removed = true;
  }

  /** 距某点最近的竹子（供虎尾缠绕查询） */
  nearestTo(pos, maxDist = 2.2) {
    let best = null, bestD = maxDist;
    for (const b of this.bamboos) {
      const dx = b.x - pos.x, dz = b.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best ? { bamboo: best, dist: bestD } : null;
  }

  update(dt, tigerPos) {
    this.time += dt;
    this._dt = dt; // 供 syncFromPhysics 的分段弯曲做时间积分
    this._lodPos = tigerPos || null; // 诊断卡 bamboo-5：LOD 参考点（距此 >SEC_LOD_DIST 跳过枢轴）
    const { wind, windDirection } = this.config.weather;
    const dirRad = (windDirection * Math.PI) / 180;
    const dirX = Math.sin(dirRad), dirZ = Math.cos(dirRad); // 与降水同一风向
    const stiffness = this.config.bamboo?.stiffness ?? RESTORE_K;
    const swayAmp = this.config.bamboo?.sway ?? 1;
    // —— 诊断卡 bamboo-5 性能补丁：唤醒策略 + 轮转节流档位 ——
    // 回滚：SLEEP_OPT=false 或 config.bamboo.sleepOpt=false → sleepOpt=false，全场全速（旧版）
    const sleepOpt = SLEEP_OPT && this.config.bamboo?.sleepOpt !== false;
    const strongWind = wind >= WAKE_WIND;
    const hasLod = !!this._lodPos;
    const lodX = hasLod ? this._lodPos.x : 0, lodZ = hasLod ? this._lodPos.z : 0;
    const wakeR2 = WAKE_RADIUS * WAKE_RADIUS;
    const midR2 = MID_RADIUS * MID_RADIUS;
    const lodR2 = SEC_LOD_DIST * SEC_LOD_DIST;
    this._rr = ((this._rr || 0) + 1) % RR_SLOTS;
    let nWake = 0, nBend = 0, nPiv = 0;
    // —— 诊断卡 bamboo-6：气候 → 积雪累积/融化 ——
    // 回滚：SNOW_LOAD=false 或 config.bamboo.snowLoad=false → snowOn=false，snowLoad 恒 0
    const snowOn = SNOW_LOAD && this.config.bamboo?.snowLoad !== false;
    const clim = snowOn ? this._snowClimate() : { fall: 0, melt: 0 };
    // 偏置上限：平衡时 stiffness*sinθ = bias → bias ≤ stiffness*sin(0.35) 即倾角不超限
    const snowTiltMax = Math.max(0.02, stiffness) * Math.sin(SNOW_TILT_MAX);
    let snowSum = 0, snowMax = 0;
    const up = new CANNON.Vec3(0, 1, 0);
    const axis = new CANNON.Vec3(), target = new CANNON.Vec3(), windT = new CANNON.Vec3();
    for (let bi = 0; bi < this.bamboos.length; bi++) {
      const b = this.bamboos[bi];
      // —— 诊断卡 bamboo-5 性能补丁：按距虎远近分档，决定本帧是否更新竿/枢轴 ——
      // near(<7m) 全速；mid(<16m) 竿每帧 + 枢轴 2/3 帧；far 竿 1/3 帧 + 枢轴 1/3 帧（>25m 枢轴跳过）
      let d2 = lodR2 + 1;
      if (hasLod) { const ax = b.x - lodX, az = b.z - lodZ; d2 = ax * ax + az * az; }
      const near = !hasLod || d2 < wakeR2;
      const mid = !hasLod || d2 < midR2;
      const slot = (bi + this._rr) % RR_SLOTS;
      b._bendTick = !sleepOpt || near || mid || slot === 0;
      b._pivotTick = !sleepOpt || near || (mid && slot !== 1)
        || (!mid && d2 < lodR2 && slot === 0);
      if (b._bendTick) nBend++;
      if (b._pivotTick) nPiv++;
      // —— 诊断卡 bamboo-6：积雪累积 / 温度融化 / 阈值自滑 / 厚雪层显隐 ——
      if (snowOn) {
        const prev = b.snowLoad;
        const l = prev + (clim.fall * SNOW_ACCUM_RATE * b.snowBias - clim.melt) * dt;
        b.snowLoad = l < 0 ? 0 : (l > 1 ? 1 : l);
        b._snowSlipCd = Math.max(0, b._snowSlipCd - dt);
        if (prev < SNOW_SLIP_AT && b.snowLoad >= SNOW_SLIP_AT && b._snowSlipCd <= 0) {
          b._snowSlipCd = SNOW_SLIP_CD;
          this._slipSnow(b, 0.55 + b.snowLoad * 0.45, 0.22); // 积满自滑一团，留余雪
        }
        const shells = b.segSnowThicks;
        if (shells && shells.length) {
          const on = b.snowLoad > SNOW_THICK_ON;
          for (let i = 0; i < shells.length; i++) if (shells[i].visible !== on) shells[i].visible = on;
        }
      }
      snowSum += b.snowLoad;
      if (b.snowLoad > snowMax) snowMax = b.snowLoad;
      // —— 回正：速度级 PD（朝向×竖直 = 回正轴，仿真验证 K=3 稳定且撞后回弹）——
      b.body.quaternion.vmult(up, axis);
      axis.cross(up, target);
      target.scale(stiffness, target);
      // —— 风摆（诊断卡 bamboo-4）：空间行波 + 阵风包络 + 高度分频 ——
      // 旧版全场同频单正弦呼吸；回滚：WIND_WAVE=false 或 config.bamboo.windWave=false
      let sway;
      if (WIND_WAVE && this.config.bamboo?.windWave !== false) {
        const t = this.time;
        const k = Math.min(WIND_K, WIND_K_MAX);             // 波数限幅防混叠
        const hN = Math.min(1, Math.max(0, b.height / 12)); // 高度归一（12m 为界）
        const omega = WIND_OMEGA0 + WIND_OMEGA_SPAN * (1 - hN); // 大竹慢、小竹快
        const s = b.x * dirX + b.z * dirZ;                  // 沿风向投影坐标
        // 行波相位：空间项主导 → 风浪相干扫过；b.phase 仅小幅株间抖动
        const ph = b.phase * WIND_PHASE_JITTER + s * k - t * omega;
        // 低频阵风包络：双频时间调制 × 空间缓变 → 阵风脉冲成片推进
        const g = 0.55 + 0.45 *
          Math.sin(t * WIND_GUST_T1 + b.x * WIND_GUST_X) *
          Math.sin(t * WIND_GUST_T2 + b.z * WIND_GUST_Z);
        const hAmp = Math.min(1.35, Math.max(0.35, b.height / 9)); // 振幅按高度归一
        sway = wind * 0.25 * swayAmp * hAmp * g * Math.sin(ph);
        // 6~9Hz 高频颤：物理 PD 对 >1Hz 驱动衰减数十倍，存下由 syncFromPhysics 直施梢段
        const tf = 6 + 3 * (0.5 + 0.5 * Math.sin(b.phase * 7.13));
        const tScale = Math.min(1.1, Math.max(0.3, 3.2 / b.height));
        b._tremor = wind * swayAmp * WIND_TREMOR * tScale *
                  Math.sin(t * tf * Math.PI * 2 + b.phase * 3.7);
      } else {
        sway = wind * 0.25 * swayAmp * Math.sin(this.time * 1.1 + b.phase);
        b._tremor = 0;
      }
      windT.set(sway * dirZ, 0, -sway * dirX); // rotation.x 倾向 +Z，rotation.z 倾向 −X
      target.vadd(windT, target);
      // —— 诊断卡 bamboo-6：雪重「静态偏置扭矩」（非冲量，不与风摆抢动量）——
      // 平衡角满足 stiffness*sinθ = bias → 持续低垂；雪融 bias→0 → 自然弹直。
      // 符号与风项同约定：+Z 倾需 +target.x，+X 倾需 −target.z。
      if (snowOn && b.snowLoad > 0) {
        let bias = b.snowLoad * SNOW_TILT_GAIN * (b.height / 10);
        if (bias > snowTiltMax) bias = snowTiltMax; // 防倒伏/穿地
        target.x += bias * b.snowDirZ;
        target.z -= bias * b.snowDirX;
      }
      // —— 唤醒策略（诊断卡 bamboo-5 性能补丁）——
      // 旧版：每帧全场 body.wakeUp() → 物理世界永不入睡，137+ 刚体每步全积分。
      // 新版：仅「近虎 / 中距 / 强风 / 受扰（角速度尖峰）」时唤醒；远竹静置后自然入睡。
      // 回滚：sleepOpt=false → 等价旧版每帧全场唤醒。
      if (!sleepOpt || near || mid || strongWind
          || b.body.angularVelocity.length() > WAKE_AV) {
        b.body.wakeUp();
        nWake++;
      }
      // 向目标角速度混合：碰撞冲量（虎的推挤）保留在角速度里，自然回弹
      b.body.angularVelocity.lerp(target, BLEND, b.body.angularVelocity);
      // —— 水平角速度硬上限（残余倾倒跳变修复）：混合后、物理步进前钳制水平分量 ——
      // 保证进入物理步进的角速度已受限，碰撞尖峰不再多帧保留直达四元数积分。
      // 回滚：CULM_TILT_AV_CLAMP=false 或 config.bamboo.culmTiltAvClamp=false → 旧版。
      if (CULM_TILT_AV_CLAMP && this.config.bamboo?.culmTiltAvClamp !== false) {
        const wv = b.body.angularVelocity;
        const hAv = Math.hypot(wv.x, wv.z);
        if (hAv > CULM_TILT_AV_MAX) {
          const sc = CULM_TILT_AV_MAX / hAv;
          wv.x *= sc; wv.z *= sc;
        }
      }
      // —— 扰动检测：角速度冲尖（虎挤过）→ 触发沙沙声与落雪（每竹 0.8s 冷却） ——
      b._disturbCd = Math.max(0, (b._disturbCd ?? 0) - dt);
      const av = b.body.angularVelocity.length();
      if (av > 0.7 && b._disturbCd <= 0) {
        b._disturbCd = 0.8;
        this.onDisturb?.(b, Math.min(av / 3, 1));
        // 诊断卡 bamboo-6：虎撞抖落一大团雪（削雪 → 偏置骤减 → 竹随即回弹）
        if (snowOn && b.snowLoad > 0.12) this._slipSnow(b, 0.7 + b.snowLoad * 0.5, 0.55);
      }
      // —— 诊断卡 bamboo-8：绕竿自旋抑制（只衰减角速度 Y 分量，不动水平分量）——
      // 回滚：CULM_SPIN_DAMP=false 或 config.bamboo.culmSpinDamp=false → 不衰减。
      if (CULM_SPIN_DAMP && this.config.bamboo?.culmSpinDamp !== false) {
        b.body.angularVelocity.y *= (1 - CULM_SPIN_DAMP_RATE);
      }
    }
    // —— 诊断卡 bamboo-5 性能补丁：本帧唤醒/更新计数（供无头浏览器验收采样）——
    const perf = this.perf || (this.perf = { wakes: 0, bendTicks: 0, pivotTicks: 0, total: 0 });
    perf.wakes = nWake; perf.bendTicks = nBend; perf.pivotTicks = nPiv;
    perf.total = this.bamboos.length;
    // 全场雪量（可测）+ 厚雪层浓度：共享一个材质、按均值渐显，免逐株材质实例
    this.snowMean = this.bamboos.length ? snowSum / this.bamboos.length : 0;
    this.snowMax = snowMax;
    if (snowOn) {
      const tm = snowThickMaterial();
      const op = Math.min(1, Math.max(0, (this.snowMean - SNOW_THICK_ON) / SNOW_THICK_RAMP)) * 0.96;
      if (Math.abs(op - tm.opacity) > 0.004) tm.opacity = op;
    }
  }

  /** 物理步进后调用：把刚体位姿同步到可视组（注意刚体原点在竿中心，可视组原点在竹脚）
   *  并叠加分段弹性弯曲：曲率自下而上渐增、节处有折角感；梢部响应快、基部滞后，
   *  回弹时梢先动、基节后动（滞后差 ≥0.15s），而非整根刚性斜倒。 */
  syncFromPhysics() {
    const off = new THREE.Vector3();
    const qi = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const dt = this._dt || 1 / 60;
    const snowSagOn = SNOW_LOAD && this.config.bamboo?.snowLoad !== false;
    for (const b of this.bamboos) {
      // —— 绕竿自旋硬钳制（物理步进后、同步前）：碰撞冲量注入的自旋在此截断 ——
      // 保留定向衰减（CULM_SPIN_DAMP）；回滚：CULM_SPIN_CLAMP=false 或 config.bamboo.culmSpinClamp=false。
      if (CULM_SPIN_CLAMP && this.config.bamboo?.culmSpinClamp !== false) {
        const wv = b.body.angularVelocity;
        if (wv.y > CULM_SPIN_MAX) wv.y = CULM_SPIN_MAX;
        else if (wv.y < -CULM_SPIN_MAX) wv.y = -CULM_SPIN_MAX;
        if (CULM_SPIN_DAMP && this.config.bamboo?.culmSpinDamp !== false) wv.y *= (1 - CULM_SPIN_DAMP_RATE);
      }
      // —— 水平角速度硬上限（残余倾倒跳变修复）：物理步进后、同步前钳制水平分量 ——
      // 与 avY 钳制同位；碰撞冲量注入的 ωx/ωz 在此截断，下一物理步积分即受限。
      // 回滚：CULM_TILT_AV_CLAMP=false 或 config.bamboo.culmTiltAvClamp=false → 旧版。
      if (CULM_TILT_AV_CLAMP && this.config.bamboo?.culmTiltAvClamp !== false) {
        const wv = b.body.angularVelocity;
        const hAv = Math.hypot(wv.x, wv.z);
        if (hAv > CULM_TILT_AV_MAX) {
          const sc = CULM_TILT_AV_MAX / hAv;
          wv.x *= sc; wv.z *= sc;
        }
      }
      // —— 可视四元数 twist-free：竿轴 = body 四元数作用后的 up，setFromUnitVectors 构造最小旋转 ——
      // 绕竿扭转分量恒为 0，不再直达可视层；倾斜/回正/风摆/雪压/虎撞回弹（竿轴方向）不受影响。
      // off 偏移用同一可视四元数计算。回滚：CULM_TWIST_FREE=false 或 config.bamboo.culmTwistFree=false。
      const bq = b.body.quaternion;
      if (CULM_TWIST_FREE && this.config.bamboo?.culmTwistFree !== false) {
        v.set(2 * (bq.x * bq.y - bq.w * bq.z), 1 - 2 * (bq.x * bq.x + bq.z * bq.z), 2 * (bq.y * bq.z + bq.w * bq.x));
        b.group.quaternion.setFromUnitVectors(CULM_UP, v);
      } else {
        b.group.quaternion.copy(bq);
      }
      off.set(0, -b.height / 2, 0).applyQuaternion(b.group.quaternion);
      b.group.position.set(b.body.position.x + off.x, b.body.position.y + off.y, b.body.position.z + off.z);

      // —— 诊断卡 bamboo-5 性能补丁：远竹竿弯曲轮转节流 ——
      // 跳过的帧只累积 dt，恢复更新时用累积 dt 补积分（指数平滑已 clamp，不会过冲）。
      // 回滚：_bendTick 未定义（update 未跑）或 sleepOpt=false → 恒为真，等价旧版每帧更新。
      if (b._bendTick === false) { b._bendDt = (b._bendDt || 0) + dt; continue; }
      const bdt = b._bendDt > 0 ? b._bendDt + dt : dt;
      b._bendDt = 0;

      const K = b.bendK;
      // —— 高频颤（诊断卡 bamboo-4）：直施梢段，绕过物理 PD 的低通衰减 ——
      const trem = b._tremor || 0;
      const tremX = trem * Math.cos(b.phase * 5.3);
      const tremZ = trem * Math.sin(b.phase * 5.3);
      if (K <= 1) {
        // 回滚路径（K=1）：整竿刚性，仅叠高频颤（wind=0 → trem=0 → 基线）
        const seg0 = b.segGroups[0];
        seg0.rotation.x = tremX;
        seg0.rotation.z = tremZ;
        // 诊断卡 bamboo-6：K=1 也叠雪压弯垂（与分段模式同一套状态，便于对照回滚）
        if (snowSagOn) {
          let cu = b.snowBend[0];
          cu += (b.snowLoad * SNOW_DROOP_GAIN * b.snowShape[0] - cu) * Math.min(1, bdt / SNOW_DROOP_TAU);
          b.snowBend[0] = cu;
          seg0.rotation.x += b.snowDirZ * cu;
          seg0.rotation.z -= b.snowDirX * cu;
        }
        // 诊断卡 bamboo-5：K=1 时仍更新次级枢轴（沿颤动方向的高频 flutter）
        this._secPivotStep(b, bdt, Math.cos(b.phase * 5.3), Math.sin(b.phase * 5.3), 0, tremX, tremZ);
        continue;
      }
      // 局部系中的世界竖直方向 v = q⁻¹·up，其水平分量即竹竿倾斜方向
      const gq = b.group.quaternion;
      qi.set(-gq.x, -gq.y, -gq.z, gq.w); // 单位四元数共轭 = 逆
      v.set(0, 1, 0).applyQuaternion(qi);
      const s = Math.hypot(v.x, v.z); // sin(tilt)
      const tilt = Math.acos(Math.min(1, Math.max(-1, v.y)));
      const av = b.body.angularVelocity.length();
      // 驱动量：倾角为主（斜倒时仍呈弓形），角速度叠加冲击响应（虎挤过）
      const drive = Math.min(BEND_DRIVE_MAX, tilt * BEND_TILT_GAIN + av * BEND_AV_GAIN);
      // 弯曲方向（局部 XZ 平面单位向量）：沿倾斜方向继续"倒"，成弓形
      // 诊断卡 bamboo-8：过近竖直时倾斜向 (-v.z/s, v.x/s) 随 (v.x,v.z) 过零 180° 翻转，
      // 旧版在 s=1e-3 硬切换到角速度向 → 方向突跳、四节同时反弯（整竿突旋观感）。
      // 新版按 s 平滑混合：s 小→角速度向（过竖直连续），s 大→倾斜向（保持弓形）。
      // 回滚：BEND_DIR_FIX=false 或 config.bamboo.bendDirFix=false → 旧版硬切换分支。
      let dx = 0, dz = 0;
      const w = b.body.angularVelocity;
      const sw = Math.hypot(w.x, w.z);
      const wdx = sw > 1e-3 ? w.x / sw : 0;
      const wdz = sw > 1e-3 ? w.z / sw : 0;
      if (BEND_DIR_FIX && this.config.bamboo?.bendDirFix !== false) {
        const tdx = s > 1e-6 ? -v.z / s : 0;
        const tdz = s > 1e-6 ? v.x / s : 0;
        const u = Math.min(1, s / BEND_DIR_BLEND_S);
        const bw = u * u * (3 - 2 * u); // smoothstep：0=角速度向，1=倾斜向
        dx = tdx * bw + wdx * (1 - bw);
        dz = tdz * bw + wdz * (1 - bw);
        const dn = Math.hypot(dx, dz);
        if (dn > 1e-6) { dx /= dn; dz /= dn; }
      } else if (s > 1e-3) {
        dx = -v.z / s; dz = v.x / s;
      } else if (sw > 1e-3) {
        dx = wdx; dz = wdz;
      }
      for (let i = 0; i < K; i++) {
        const t = (i + 0.5) / K; // 段中心高度比
        const target = drive * Math.pow(t, 1.5) * BEND_MAX;
        // 梢部 tau 小（响应快）、基部 tau 大（滞后）→ 回弹梢先动、基节后动
        const tau = BEND_TAU_TIP + (BEND_TAU_BASE - BEND_TAU_TIP) * (1 - t);
        const a = Math.min(1, bdt / tau);
        b.segBend[i] += (target - b.segBend[i]) * a;
        const seg = b.segGroups[i];
        seg.rotation.x = dx * b.segBend[i];
        seg.rotation.z = dz * b.segBend[i];
        // —— 诊断卡 bamboo-6：雪重弯垂（静态偏置，pow(t,2) 集中在梢；tau 缓坠缓弹）——
        // 与风摆弯曲线性相加；总转角上界 ≈ SNOW_DROOP_GAIN*Σshape ≈ 0.36rad，不会穿地。
        if (snowSagOn) {
          let cu = b.snowBend[i];
          cu += (b.snowLoad * SNOW_DROOP_GAIN * b.snowShape[i] - cu) * Math.min(1, bdt / SNOW_DROOP_TAU);
          b.snowBend[i] = cu;
          seg.rotation.x += b.snowDirZ * cu;
          seg.rotation.z -= b.snowDirX * cu;
        }
      }
      // 梢段叠高频颤（诊断卡 bamboo-4）：小竹细抖、大竹微颤
      const tip = b.segGroups[K - 1];
      tip.rotation.x += tremX;
      tip.rotation.z += tremZ;
      // —— 诊断卡 bamboo-5：次级枢轴更新（枝/叶/雪独立弹簧 + 高频颤 + 雪滞后）——
      // 远竹枢轴轮转节流：跳过的帧累积 dt，恢复时补积分
      this._secPivotStep(b, bdt, dx, dz, -1, tremX, tremZ);
    }
  }

  /** 诊断卡 bamboo-5 性能补丁：枢轴更新的轮转节流外壳
   *  _pivotTick=false 的帧只累积 dt；恢复更新时用累积 dt 补积分，弹簧不失稳。
   *  回滚：_pivotTick 未定义（update 未跑）或 sleepOpt=false → 恒更新，等价旧版。 */
  _secPivotStep(b, dt, dx, dz, segMode, tremX, tremZ) {
    if (!b.usePivots) return;
    if (b._pivotTick === false) { b._secDt = (b._secDt || 0) + dt; return; }
    const sdt = b._secDt > 0 ? b._secDt + dt : dt;
    b._secDt = 0;
    this._updateSecPivots(b, sdt, dx, dz, segMode, tremX, tremZ);
  }

  /** 诊断卡 bamboo-5：次级枢轴二阶弹簧更新
   *  θ'' = k*(θ竿 - θ叶) - c*θ'；雪枢轴刚度更低（更重）并叠加叶枢轴上一帧延迟。
   *  segMode=-1 按段取 segBend[i] 为竿角；segMode=0 竿角=0（K=1 回滚路径）。
   *  高频颤直施枢轴旋转（绕过弹簧低通衰减）；LOD：距 _lodPos > SEC_LOD_DIST 跳过。
   *  监工最高优先级（PIVOT_FIX）：摆向固定为每株常量方向（杜绝绕分支轴自转），
   *  vel/theta/倾角/单帧转角四重钳制，并采样 this.pivotStats（角速度/单帧跳变最大值）。 */
  _updateSecPivots(b, dt, dx, dz, segMode, tremX, tremZ) {
    const lodPos = this._lodPos;
    if (lodPos) {
      const ldx = b.x - lodPos.x, ldz = b.z - lodPos.z;
      if (ldx * ldx + ldz * ldz > SEC_LOD_DIST * SEC_LOD_DIST) return;
    }
    const K = b.bendK;
    const t = this.time;
    const pivotFix = PIVOT_FIX && this.config.bamboo?.pivotFix !== false;
    // 竿静止且竖直时 dx/dz 可能为 0：用株相位方向兜底，保证 flutter 可见
    let fdx = dx, fdz = dz;
    if (fdx * fdx + fdz * fdz < 1e-12) {
      fdx = Math.cos(b.phase * 5.3);
      fdz = Math.sin(b.phase * 5.3);
    }
    // 监工最高优先级：枢轴摆向固定化——不随竿弯曲方向逐帧旋转/翻转，
    // 枝叶只沿该常量轴做小幅风摆（弹簧滞后）+ 高频颤，杜绝"绕分支轴连续自转"。
    if (pivotFix) {
      fdx = Math.cos(b.phase * 5.3);
      fdz = Math.sin(b.phase * 5.3);
    }
    // 采样验证容器：枢轴角速度最大值 / 单帧跳变最大值（供正式画境 ≥120s 验收采样）
    const stats = (PIVOT_STATS && pivotFix)
      ? (this.pivotStats || (this.pivotStats = { maxOmega: 0, maxJump: 0, samples: 0 }))
      : null;
    // 单枢轴收尾：倾角钳制 → 合成 rotation → 单帧转角钳制 → 写回 → 采样
    const settle = (po, mag, tx, tz) => {
      let m = mag;
      if (pivotFix) {
        if (m > PIVOT_TILT_MAX) m = PIVOT_TILT_MAX;
        else if (m < -PIVOT_TILT_MAX) m = -PIVOT_TILT_MAX;
      }
      let rx = m * fdx + tx;
      let rz = m * fdz + tz;
      if (pivotFix) {
        const prx = po.pivot.rotation.x, prz = po.pivot.rotation.z;
        let ddx = rx - prx, ddz = rz - prz;
        const dn = Math.hypot(ddx, ddz);
        if (dn > PIVOT_STEP_MAX) {
          const sc = PIVOT_STEP_MAX / dn;
          rx = prx + ddx * sc;
          rz = prz + ddz * sc;
        }
        if (stats) {
          const jump = Math.hypot(rx - prx, rz - prz);
          const om = dt > 1e-6 ? jump / dt : 0;
          stats.samples++;
          if (om > stats.maxOmega) stats.maxOmega = om;
          if (jump > stats.maxJump) stats.maxJump = jump;
        }
      }
      po.pivot.rotation.x = rx;
      po.pivot.rotation.z = rz;
    };
    for (let i = 0; i < K; i++) {
      const thetaCulm = segMode < 0 ? b.segBend[i] : 0;
      // 高频颤（直施枢轴，绕过弹簧低通）：叶全幅、枝半幅、雪低频小幅
      const flutterL = SEC_NOISE_AMP * Math.sin(t * SEC_NOISE_FREQ + b.phase * 3 + i * 2.1);
      const flutterT = flutterL * 0.45;
      const flutterS = SEC_NOISE_AMP * 0.3 * Math.sin(t * SEC_NOISE_FREQ * 0.55 + b.phase * 5 + i * 1.3);
      // 枝枢轴
      const tp = b.twigPivots[i];
      if (tp) {
        const acc = SEC_K * (thetaCulm - tp.theta) - SEC_C * tp.vel;
        tp.vel += acc * dt;
        if (pivotFix) {
          if (tp.vel > PIVOT_OMEGA_MAX) tp.vel = PIVOT_OMEGA_MAX;
          else if (tp.vel < -PIVOT_OMEGA_MAX) tp.vel = -PIVOT_OMEGA_MAX;
        }
        tp.theta += tp.vel * dt;
        if (pivotFix) {
          const lim = PIVOT_TILT_MAX * 2; // 防大 dt 发散：theta 相对竿角硬限幅
          if (tp.theta > thetaCulm + lim) tp.theta = thetaCulm + lim;
          else if (tp.theta < thetaCulm - lim) tp.theta = thetaCulm - lim;
        }
        const rel = tp.theta - thetaCulm;
        settle(tp, rel + flutterT, tremX * 0.25, tremZ * 0.25);
      }
      // 叶枢轴（主颤动，翻叶露背）
      const lp = b.leafPivots[i];
      if (lp) {
        const acc = SEC_K * (thetaCulm - lp.theta) - SEC_C * lp.vel;
        lp.vel += acc * dt;
        if (pivotFix) {
          if (lp.vel > PIVOT_OMEGA_MAX) lp.vel = PIVOT_OMEGA_MAX;
          else if (lp.vel < -PIVOT_OMEGA_MAX) lp.vel = -PIVOT_OMEGA_MAX;
        }
        lp.theta += lp.vel * dt;
        if (pivotFix) {
          const lim = PIVOT_TILT_MAX * 2;
          if (lp.theta > thetaCulm + lim) lp.theta = thetaCulm + lim;
          else if (lp.theta < thetaCulm - lim) lp.theta = thetaCulm - lim;
        }
        const rel = lp.theta - thetaCulm;
        settle(lp, rel + flutterL, tremX * 0.4, tremZ * 0.4);
        lp.prevRel = rel + flutterL; // 供雪枢轴延迟一帧
      }
      // 雪枢轴（更重：低刚度高阻尼 + 叶上一帧延迟 → 二次抖落）
      const sp = b.snowPivots[i];
      if (sp) {
        const acc = SEC_SNOW_K * (thetaCulm - sp.theta) - SEC_SNOW_C * sp.vel;
        sp.vel += acc * dt;
        if (pivotFix) {
          if (sp.vel > PIVOT_OMEGA_MAX) sp.vel = PIVOT_OMEGA_MAX;
          else if (sp.vel < -PIVOT_OMEGA_MAX) sp.vel = -PIVOT_OMEGA_MAX;
        }
        sp.theta += sp.vel * dt;
        if (pivotFix) {
          const lim = PIVOT_TILT_MAX * 2;
          if (sp.theta > thetaCulm + lim) sp.theta = thetaCulm + lim;
          else if (sp.theta < thetaCulm - lim) sp.theta = thetaCulm - lim;
        }
        const rel = sp.theta - thetaCulm;
        const delay = lp ? lp.prevRel * 0.3 : 0;
        settle(sp, rel + flutterS + delay, tremX * 0.12, tremZ * 0.12);
      }
    }
  }
}

// 安全取数：非有限数值一律回退默认（weather 字段可能缺失或为字符串）
function numOr(v, d) {
  return (typeof v === 'number' && isFinite(v)) ? v : d;
}

// 沿 z 查溪涧中心 x（竹簇定位用，粗近似即可）
function nearestStreamX(z) {
  // 与 environment 的 STREAM_POINTS 同形的折线近似
  const pts = [[-7, -46], [4, -30], [-4, -14], [5, 1], [-3, 15], [4, 31], [-5, 46]];
  let best = 0, bd = Infinity;
  for (const [x, zz] of pts) {
    const d = Math.abs(zz - z);
    if (d < bd) { bd = d; best = x; }
  }
  return best;
}

// 诊断卡 bamboo-7：竹竿收分曲线 —— 幂函数收分（基部略收、向上渐细）
// + t>CULM_TIP_T 顶部急收（顶部两节急剧收细成尖梢）。仅 CULM_TIP 路径调用；
// 回滚路径（useTip=false）不走此函数，保持旧版线性收分 1-t*0.35。
function culmRadius(radius, t) {
  let r = radius * Math.pow(1 - t * CULM_TAPER_K, CULM_TAPER_E);
  if (t > CULM_TIP_T) r *= 1 - ((t - CULM_TIP_T) / (1 - CULM_TIP_T)) * CULM_TIP_SHARP;
  return r;
}

// ---------- 分形枝叶 ----------
// 三层：枝(0) → 杈(1) → 梢(2)，末两层着叶；层层缩小、叶小于枝，一律向天仰起
const BRANCH_LEN = [0.95, 0.62, 0.42];
const BRANCH_RAD = [0.022, 0.014, 0.009];

function emitBranch(rand, level, base, twigGeos, leafGeos, snowGeos, snowThickGeos, scale = 1) {
  const len = BRANCH_LEN[level] * scale;
  const rad = BRANCH_RAD[level] * scale;
  const tg = new THREE.CylinderGeometry(rad * 0.7, rad, len, 5);
  tg.translate(0, len / 2, 0);
  tg.applyMatrix4(base);
  twigGeos.push(tg);

  if (level < 2) {
    // 子杈：着生于枝中上部，向外上方展（相对父枝仍朝天）
    const n = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Matrix4().copy(base)
        .multiply(new THREE.Matrix4().makeTranslation(0, len * (0.55 + rand() * 0.4), 0))
        .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationZ(0.45 + rand() * 0.5));
      emitBranch(rand, level + 1, m, twigGeos, leafGeos, snowGeos, snowThickGeos, scale);
    }
  }
  if (level >= 1) {
    // 叶：狭叶，叶根在梢、叶尖仰向天空；层级越深叶越小
    const nL = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < nL; i++) {
      const s = (0.55 - level * 0.14) * (0.8 + rand() * 0.4) * scale;
      const m = new THREE.Matrix4().copy(base)
        .multiply(new THREE.Matrix4().makeTranslation(0, len * (0.7 + rand() * 0.3), 0))
        .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationZ(0.3 + rand() * 0.5))
        .multiply(new THREE.Matrix4().makeScale(s, s, s));
      const lg = leafGeoProto.clone();
      lg.applyMatrix4(m);
      leafGeos.push(lg);
      // 叶上积雪：随机约四成叶，顺叶方向覆一层薄雪（略小于叶、浮于叶面）
      if (rand() < 0.42) {
        const sg = snowLeafProto.clone();
        sg.applyMatrix4(m);
        snowGeos.push(sg);
        // 诊断卡 bamboo-6：同叶再备一层「厚雪」壳（更大、沿法线更高）。
        // 建模期不显；运行期由 snowLoad 决定显隐与浓度 → 雪越积越厚越白。
        if (snowThickGeos) {
          const st = thickSnowLeafProto.clone();
          st.applyMatrix4(m);
          snowThickGeos.push(st);
        }
      }
    }
  }
}

// —— 诊断卡 bamboo-2：竹叶改披针形轮廓 + 中脉折角，且不透明队列渲染 ——
// 回滚开关：LEAF_LANCEOLATE=false → 旧版矩形纸条叶（PlaneGeometry）+ transparent 材质
const LEAF_LANCEOLATE = true;

function makeLeafGeoProto() {
  if (!LEAF_LANCEOLATE) {
    const g = new THREE.PlaneGeometry(1.05, 0.15);
    g.translate(0.55, 0, 0); // 叶根在轴心，叶尖朝 +X
    return g;
  }
  // 披针形：叶基/叶尖收尖，最宽处约在 37% 叶长；中脉沿 z 折成脊（V 形截面）
  const L = 1.05, HW = 0.08, FOLD = 0.028;
  const ts = [0, 0.28, 0.5, 0.72, 1];
  const halfW = (t) => HW * Math.sin(Math.PI * Math.pow(t, 0.7));
  const foldH = (t) => FOLD * Math.sin(Math.PI * t);
  const pos = [], idx = [], rowStart = [], isPoint = [];
  for (const t of ts) {
    rowStart.push(pos.length / 3);
    const pt = (t === 0 || t === 1);
    isPoint.push(pt);
    const x = t * L, h = halfW(t), f = foldH(t);
    if (pt) pos.push(x, 0, 0);
    else pos.push(x, -h, 0, x, 0, f, x, h, 0); // 左缘 / 中脉脊 / 右缘
  }
  for (let i = 0; i < ts.length - 1; i++) {
    const a = rowStart[i], b = rowStart[i + 1];
    if (isPoint[i] && !isPoint[i + 1]) idx.push(a, b, b + 1, a, b + 1, b + 2);      // 叶基点→三站点
    else if (!isPoint[i] && isPoint[i + 1]) idx.push(a, b, a + 1, a + 1, b, a + 2); // 三站点→叶尖点
    else idx.push(a, b, b + 1, a, b + 1, a + 1, a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.rotateX((-70 * Math.PI) / 180); // 叶面法线统一朝上偏 20°，接天光、免 DoubleSide 背面全黑
  // —— 诊断卡 bamboo-5：叶面/叶背顶点色（翻叶露背时浅色可辨）——
  // 中脉脊侧（旋转后 y 高）= 叶面深绿；叶缘侧（y 低）= 叶背浅绿黄
  const posAttr = geo.attributes.position;
  const lColors = new Float32Array(posAttr.count * 3);
  const leafFront = new THREE.Color(0x3a6b3e); // 叶面：深绿
  const leafBack = new THREE.Color(0x8fbf6a);  // 叶背：浅绿黄（色差可辨）
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }
  const ySpan = (yMax - yMin) || 1;
  for (let i = 0; i < posAttr.count; i++) {
    const u = (posAttr.getY(i) - yMin) / ySpan; // 0=叶缘(背) 1=中脉脊(面)
    lColors[i * 3] = leafBack.r + (leafFront.r - leafBack.r) * u;
    lColors[i * 3 + 1] = leafBack.g + (leafFront.g - leafBack.g) * u;
    lColors[i * 3 + 2] = leafBack.b + (leafFront.b - leafBack.b) * u;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(lColors, 3));
  return geo;
}

function makeSnowLeafGeoProto() {
  if (!LEAF_LANCEOLATE) {
    const g = new THREE.PlaneGeometry(0.95, 0.19);
    g.translate(0.52, 0, 0.022); // 贴叶面微微浮起，随叶同矩阵
    return g;
  }
  const g = leafGeoProto.clone(); // 同形略小、沿法线（现朝上）浮起成薄雪
  g.scale(0.9, 0.9, 0.9);
  g.translate(0, 0.015, 0);
  return g;
}

// —— 诊断卡 bamboo-6：厚雪壳原型（比薄雪更大、沿叶法线更高）——
// 回滚：SNOW_LOAD=false 时不生成、不挂载，画面与旧版一致。
function makeThickSnowLeafGeoProto() {
  if (!LEAF_LANCEOLATE) {
    const g = new THREE.PlaneGeometry(1.04, 0.22);
    g.translate(0.54, 0, 0.055); // 旧版薄雪浮起 0.022 → 厚雪 0.055
    return g;
  }
  const g = leafGeoProto.clone();
  g.scale(1.22, 1.22, 1.22); // 略大于叶：边缘外挑，远看冠层连成白色雪盖
  g.translate(0, 0.05, 0);   // 沿叶法线（现朝上）再抬一层
  return g;
}

const leafGeoProto = makeLeafGeoProto();
const snowLeafProto = makeSnowLeafGeoProto();
const thickSnowLeafProto = makeThickSnowLeafGeoProto();

let _twigMat = null;
function twigMaterial() {
  if (!_twigMat) {
    _twigMat = new THREE.MeshStandardMaterial({ color: 0x2c4a2e, roughness: 0.85 });
  }
  return _twigMat;
}

let _leafMat = null;
function leafMaterial() {
  if (!_leafMat) {
    // 回滚：LEAF_LANCEOLATE=false 时退回 transparent:true/opacity:0.95 旧材质
    _leafMat = new THREE.MeshStandardMaterial(
      LEAF_LANCEOLATE
        ? { color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide, transparent: false, vertexColors: true }
        : { color: 0x39663c, roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }
    );
  }
  return _leafMat;
}

let _snowMat = null;
function snowMaterial() {
  if (!_snowMat) {
    _snowMat = new THREE.MeshStandardMaterial({
      color: 0xf5f8f5, roughness: 1, side: THREE.DoubleSide,
    });
  }
  return _snowMat;
}

// 诊断卡 bamboo-6：厚雪层共享材质（全场一个实例；opacity 由平均积雪驱动 → 免逐株材质）
let _snowThickMat = null;
function snowThickMaterial() {
  if (!_snowThickMat) {
    _snowThickMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, side: THREE.DoubleSide,
      transparent: true, opacity: 0, depthWrite: false,
    });
  }
  return _snowThickMat;
}

let _bambooMat = null;
function bambooMaterial() {
  if (!_bambooMat) {
    // 诊断卡 bamboo-3：竹青蜡质 → MeshPhysicalMaterial + clearcoat（随视角滑动的锐利高光带）
    // 回滚：CULM_WAXY=false → 旧 MeshStandardMaterial 哑光（降级/回退用）
    _bambooMat = (CULM_WAXY && THREE.MeshPhysicalMaterial)
      ? new THREE.MeshPhysicalMaterial({
          vertexColors: true, roughness: 0.45, metalness: 0.0,
          clearcoat: 0.25, clearcoatRoughness: 0.35,
        })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.02 });
  }
  return _bambooMat;
}

// —— 诊断卡 bamboo-3：竹竿顶点色绘制工具 ——
function sstep(a, b, x) {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// 竹身调色板：竹黄/竹青/白霜 + 年龄驱动的黄化上界 + 每株 hue 抖动
function makeCulmPalette(rand, height, opts) {
  const hueShift = (rand() - 0.5) * 0.04; // 每株 hue ±0.02
  // 年龄：优先引擎传入 opts.age（0~1），否则按竿高推断（竿越高越老、基部黄化越多）
  const age = opts && opts.age != null
    ? Math.min(1, Math.max(0, opts.age))
    : Math.min(1, Math.max(0, (height - 3) / 7));
  return {
    height,
    yellow: new THREE.Color(0x8a7a4a).offsetHSL(hueShift, 0, 0),   // 竹黄（基部老化）
    green: new THREE.Color(0x3f6b4a).offsetHSL(hueShift, 0, 0),    // 竹青（上部）
    ringFlat: new THREE.Color(0x2c4a2e).offsetHSL(hueShift, 0, 0), // 回滚用节疤色
    frost: new THREE.Color(0xf1f4ee),                              // 节环白霜 / 蜡质薄霜
    yellowTop: 0.10 + age * 0.28, // 黄→青过渡上界（老竹≈第 3~4 节）
  };
}

// 按顶点全局 y 绘制竹竿：纵向渐变（基黄→顶青）+ 节环白霜 + 基部覆霜
function paintCulm(geo, pal, yBaseGlobal, isRing) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const y = pos.getY(i) + yBaseGlobal; // 全局 y = 段基偏移 + 局部 y
    const t = Math.min(1, Math.max(0, y / pal.height));
    // 基色：竹黄 → 竹青，smoothstep(0.02, yellowTop, t)
    c.copy(pal.yellow).lerp(pal.green, sstep(0.02, pal.yellowTop, t));
    if (isRing) {
      c.lerp(pal.frost, 0.65); // 节环白霜：节疤环提亮为白色蜡环
    } else {
      // 竿身：基部覆一层薄霜（竹脚起霜），向上渐薄
      c.lerp(pal.frost, 0.18 * (1 - sstep(0, 0.30, t)));
    }
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
}

function paint(geo, color) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
}
