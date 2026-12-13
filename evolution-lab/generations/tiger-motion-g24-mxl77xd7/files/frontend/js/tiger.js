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
import { FelineLocomotionController } from "./bio/FelineLocomotionController.js";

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


// 姿态叠加记账开关（回滚点）：
//   true  = 记账式叠加：每帧先撤销上帧偏移再施加有界新偏移，扑食若干次后姿态不累积（修复）
//   false = 还原旧实现：rotation.x += / position.y -= 逐帧累加（复现「拉长/缩腿/头身分离」）
const TIGER_POSE_ACCOUNTING = true;
// 姿态叠加量硬上限（rad / m）：杜绝极端姿态把躯干拉成细柱或压扁贴地
const POSE_LIMIT = { leg: 1.15, pitch: 0.7, drop: 0.5, gallop: 0.85 };

// 巡逻模式开关（回滚点）：
//   "anchor" = 领地锚点图：轮盘赌选锚点 + 抖动中间点重建开放曲线 + 边界气味标记（修复硬编码环线）
//   "loop"   = 旧实现：8 控制点闭合 CatmullRom 环线（回滚：改此常量，或设 config.tiger.patrolMode='loop'）
const TIGER_PATROL_MODE_DEFAULT = "anchor";

// 空捕技能模型开关（回滚点）：
//   true  = 命中率是情境函数：起跳距离 × 潜行助跑质量 × 猎物警戒 × 逃逸提前量；
//           扑空有可信后果（猎物背离虎真逃 + 虎转头追视 0.6s + 远跳失败冷却加倍）
//   false = 旧实现：Math.random() < hcfg.airCatchProbability（定值骰子，与过程质量完全脱钩）
// 回滚：把此常量改成 false，或设 config.hunt.useSkillModel = false
const TIGER_CATCH_SKILL_MODEL = true;

// 卧息行为链开关（回滚点）：
//   true  = 补齐 rest 行为链：选址→走向卧点→坐定→侧卧→蜷缩→浅睡→伸懒腰→起身（与捕猎能量耦合）
//   false = 旧实现：只有「驻足」站着发呆，四肢始终立正支撑，虎永远在「工作」
// 回滚：把此常量改成 false，或设 config.tiger.restEnabled = false
const TIGER_REST_ENABLED = true;

// 卧息子阶段链（dur 为基准秒；实际时长按体力缩放 durScale = 1 + (1-能量)×1.2，力竭卧得更久）。
// pose 字段直接喂给 actor.tick 的 rest 叠加器：
//   drop 躯干下沉(m) / roll 侧倾(rad，正=右侧朝上) / pitch 俯仰(rad，负=昂首、正=低首抬臀)
//   fold 四肢 rotation.x 目标(rad，负=前摆、正=后摆) / headPitch 头颈俯仰 / breath 胸口起伏 / tail 尾绕体侧
const TIGER_REST_CHAIN = [
  { key: "sit", dur: 1.8, label: "坐定", bio: "IDLE",
    // headPitch 收敛（监工 g21「chin up」）：旧值 -0.16 叠加躯干 pitch -0.48 会让吻端朝天，
    // 坐定只需躯干略抬、头保持近水平微昂
    pose: { drop: 0.28, roll: 0.0, pitch: -0.48, headPitch: -0.05, fold: [0, 0, -0.85, -0.85] } },
  { key: "lie", dur: 5.0, label: "卧息", bio: "IDLE",
    pose: { drop: 0.46, roll: 0.35, pitch: -0.10, headPitch: 0.06, fold: [-0.20, -0.20, -0.65, -0.65] } },
  { key: "curl", dur: 6.0, label: "蜷卧", bio: "IDLE",
    pose: { drop: 0.52, roll: 0.44, pitch: -0.04, headPitch: 0.12, fold: [-0.45, -0.45, -0.85, -0.85], tail: 1 } },
  { key: "doze", dur: 10.0, label: "浅睡", bio: "SLEEP",
    pose: { drop: 0.52, roll: 0.44, pitch: -0.04, headPitch: 0.16, fold: [-0.45, -0.45, -0.85, -0.85], tail: 1, breath: 1 } },
  { key: "stretch", dur: 2.5, label: "伸懒腰", bio: "IDLE",
    // headPitch 收敛：伸懒腰抬头张望保留，但不到「下巴朝天」的量级
    pose: { drop: 0.14, roll: 0.06, pitch: 0.32, headPitch: -0.09, fold: [-1.05, -1.05, 0.20, 0.20] } },
];

let _wdogV = null;
const _coverV = new THREE.Vector3(); // 遮蔽采样游标（_coverScore 复用，避免每次新建向量）
const _printV = new THREE.Vector3(); // 足部朝向投影游标（_footYaw 复用）
const _printQ = new THREE.Quaternion();
const _headQ = new THREE.Quaternion(); // 头俯仰归正游标（_levelHeadPitch 复用）
const _headV = new THREE.Vector3();
const _earProbeV = new THREE.Vector3(); // 耳尖世界高度采样游标（probeEarErect 复用）

// 足迹介质/步态感知开关（回滚点，issue tiger-habit-5）：
//   true  = 相位表随步态切换（奔跃＝后肢对先着地、前肢对随后落地的两簇），印痕形态随介质变形：
//           涉水→扩散涟漪环+水花、湿泥→深印+挤出泥唇、岩石碰撞圈内→不落印；
//           尺寸/透明度随 _speedCur 缩放（0.85~1.25），朝向取足部世界四元数在 XZ 的投影 yaw。
//   false = 旧实现：固定 walk/trot 相位表 + 一律 0.085 灰椭圆干印 + 朝向用 -group.rotation.y。
// 回滚：把此常量改成 false，或设 config.tiger.printMedia = false（_mediumAt 首行即 return "dry"）。
const TIGER_PRINT_MEDIA = true;

// 足迹相位表（值＝该足触地瞬间对应的步态相位）：顺序固定为 [FL, FR, BL, BR]，与 _prevPhases 对齐。
// walk/trot 是对角步序；gallop 是猫科奔跃的真实时序——后肢对几乎同相先着地，前肢对随后成簇落地。
const PRINT_FEET = ["FLFoot", "FRFoot", "BLFoot", "BRFoot"];
const PRINT_PHASES = {
  walk:   [0.25, 0.75, 0.0, 0.5],
  gallop: [0.46, 0.53, 0.0, 0.07],
};

// 缠竹尾惯性模型开关（回滚点，issue tiger-habit-6）：
//   true  = 运动状态门控（静止才缠绕）+ 奔跑惯性后扬 + 非对称速率 + 甩脱尾梢过冲 + 重心侧倾；
//   false = 旧实现：只要竹子在 tailCurlDistance 内就以 dt*5 爬到 1 并把尾节扭到 2.4rad（高速鬼畜卷竹）。
// 回滚：把此常量改成 false，或设 config.tiger.tailInertia = false（config.tiger.tailCurl=false 则整段关闭）。
const TIGER_TAIL_INERTIA = true;

// 猎物掩埋缓存开关（回滚点，issue tiger-habit-7）：
//   true  = 无母亲在场时捕获的猎物不再被行为层抛弃：carry 段转 stage:"cache"，按「遮蔽度×0.6 + 离径距离×0.4」
//           在 12m 内选竹根/大石后的埋藏点走过去，前肢交替刨土 2.2s 掩埋（土屑粒子 + 猎物沉入地下 +
//           新翻土贴花/土堆/落叶），记入 _cache{pos,ttl,prey}；此后 idle 时按 (1-ttl/max) 概率回取，
//           扒土 → 撕咬取食 → 清贴花，形成「虎确实需要进食」的能量闭环。
//   false = 旧实现：carry 段 !mother 直接 _hunt=null 并 return null，猎物对象还挂在场景里却被抛弃
//           （玩家眼里「扑到的鸡不见了」），且没有任何取食闭环。
// 回滚：把此常量改成 false，或设 config.tiger.cacheEnabled = false。
const TIGER_CACHE_ENABLED = true;

// 呼吸-耗氧耦合开关（回滚点，issue tiger-motion-4）：
//   true  = 耗氧-恢复模型：奔跃/飞扑累积 exertion（+=dt*1.5），其余按 EPOC 缓释（-=dt/12）；
//           呼吸频率 0.27→1.4Hz、振幅 0.008→0.03m；胸廓抬起/腰腹回缩 + 肋腹扩张；
//           喘息时下颌开度 0.03→0.12rad 并叠 2× 频率高频抖动；行走按对角支撑相左右交替压重。
//   false = 旧实现：呼吸恒 1.7rad/s 且只作用于 Root 的 Y 平移，无胸腹扩张、无喘息、无体重转移。
// 回滚：把此常量改成 false，或设 config.tiger.breathModel = false（exertion 恒 0，逐字还原旧行为）
const TIGER_BREATH_EXERTION = true;

// 运动学修正开关（回滚点，复核项：头颈朝向 / 四肢摆动相位 / 尾摆 / 抬升来源）：
//   true  = ① 头颈每帧归正（首帧即 snap：不仰头、不拧颈、不歪头；颈不再借用躯干枢轴）
//           ② 四肢按 ctx.gait 对角相位锁定摆动（与足迹相位表同源，行走有交替压重而非匀速平移）
//           ③ 尾链五节行波甩动（自根到梢相位延迟 + 摆幅递增）
//           ④ 躯干抬升只属于真实飞扑的 sin(π·arc) 平滑弧线（呼吸/步态弹跳不再把虎顶离地面）
//   false = 还原旧实现：四肢/尾/头全交给底层 update，"Neck" 仍映射到躯干枢轴，呼吸+弹跳产生悬浮感
// 回滚：把此常量改成 false，或设 config.tiger.motionFix = false
const TIGER_MOTION_FIX = true;

// 四肢对角摆动摆幅(rad)：前肢/后肢，随 moving 线性缩放（0 静止 → 1 全速）
const TIGER_LIMB_SWING = { front: 0.34, hind: 0.30 };
// 奔跃摆幅加成：locomotion==='gallop' 时髋摆幅再乘 (1 + TIGER_RUN_GAIN)，跑动步幅明显大于巡游
const TIGER_RUN_GAIN = 0.55;

// 触地锁开关（回滚点，监工 g21「floating limbs off ground / 高度采样报错」）：
//   true  = 非飞扑/腾空期把组高度锁回地表基线 _baseY，底层 update 的「行走起伏」不再把虎顶离雪面；
//           并在 entity.tick 之后再裁决一次地表，任何状态都贴地。
//   false = 还原旧实现：position.y = _baseY + 行走起伏，四爪悬空。
// 回滚：把此常量改成 false，或设 config.tiger.groundLock = false
const TIGER_GROUND_LOCK = true;

// 耳态驱动开关（回滚点，监工 g21「ears down flat」）：
//   true  = 首帧扫掠探测「耳尖世界高度最大角」＝竖耳目标，再按行为状态驱动
//           （巡游/警戒竖耳，咆哮·潜行·卧睡压平贴头），偏移记入 earOff 逐帧撤销；
//   false = 还原旧实现：耳朵只有卧息抽动，其余时间保持建模朝向。
// 回滚：把此常量改成 false，或设 config.tiger.earState = false
const TIGER_EAR_STATE = true;

// 头颈归正强化开关（回滚点，监工 g21「chin up / neck natural」）：
//   true  = 以「吻端（模型局部 +Z）的世界朝向」为判据把头/颈俯仰压回水平带（卧息期同样生效，
//           只用更宽限位），并在 V3 drive(0) 重解之后末帧复核一次；追视俯仰增量非对称钳制。
//   false = 还原旧实现：只在落地非卧息期按 head.rotation.x 绝对阈值钳一次，追视可抬头 −0.55rad。
// 回滚：把此常量改成 false，或设 config.tiger.headLevelFix = false
const TIGER_HEAD_LEVEL_FIX = true;

// 末帧姿态守卫开关（回滚点，监工 g22「翻头/白头面/耳塌/躯干侧倾腾空/尾横僵」）：
//   true  = update() 最末尾（瞄准·咬合·标记·缠竹·蜷尾全部叠加之后）统一裁决一次：
//           ① 头/颈俯仰按「吻端世界朝向」压回水平带——飞扑腾空态同样生效（旧实现整段跳过，
//              扑击期头被 V3 'ready' 情绪与躯干俯仰顶成白色底面朝天）；
//           ② 头侧扭 / 颈·头 yaw 解剖限位；③ 耳态探测重试与扑击后压；
//           ④ 躯干侧倾与枢轴升空钳制（非腾空期不侧倾、不升空）；
//           ⑤ 尾链俯仰带 + 行波（腾空期 V3 'ready' 把尾横扬成直线，这里补回甩动）。
//           本段是每帧最后一手，前置任何代码都无法再覆盖归正。
//   false = 还原旧实现：头颈归正只在 entity.tick 内、且仅 groundedFix||restFix 时生效，
//           之后的 _applyHeadAim / _applyDigPose / _applyMarkPose / _updateTailCurl 可任意覆盖。
// 回滚：把此常量改成 false，或设 config.tiger.poseGuard = false
const TIGER_POSE_GUARD = true;

// 头颈翻面守卫强化开关（回滚点，监工 g23「驻足/接近期整块白色底面朝上、耳朵消失、下巴上扬」）：
//   true  = ① 补第二判据 rightY：吻端世界 Y 分量 fwdY = −sin(rx)·cos(ry) 与 roll 完全无关，
//            旧守卫对「头侧翻到白色底面朝上」是瞎的（head 局部 rz 才 ±0.10 看着正常，
//            但颈枢轴 neckPivot.rotation.z 从未被钳、卧息期躯干 body.rotation.z 无人收口）；
//            这里用「头右耳方向(局部+X)的世界 Y 分量」做侧滚判据，head/neckPivot 两级一起收口；
//          ② 头骨局部俯仰硬带：head.rotation.x 越界即压回，杜绝父链把头顶翻后越界驻留；
//          ③ 钳制之后用世界矩阵复核一次，仍超限再压一手（保证「钳的就是渲染出来的朝向」）；
//          ④ 卧息期躯干侧滚收进解剖带（旧实现在 restFix 时整段跳过躯干钳制）。
//   false = 还原旧实现：只按 fwdY 钳 head/neck 俯仰 + head.rotation.z 局部阈值。
// 回滚：把此常量改成 false，或设 config.tiger.headFlipFix = false
const TIGER_HEAD_FLIP_FIX = true;

// 运行时姿态采样开关（回滚点，监工 g23 要求「先用运行时采样证明翻头帧」）：
//   true  = 每帧在 _finalGuard 之后记录 state/bioState/stage、head·neck·body 局部欧拉角、
//           吻端世界 fwdY、右耳世界 rightY、守卫介入前的 fwdY/rightY、守卫累计调用数与当帧命中数；
//           环形缓冲 240 帧（≈4s@60fps），连续 3 帧超限即锁存一次「翻头事件」（含前 24 帧历史）。
//           读取：tiger._poseTrace / entity.userData.poseTrace / globalThis.__TIGER_POSE_TRACE__
//   false = 不采样（零开销）。
// 回滚：把此常量改成 false，或设 config.tiger.poseTrace = false
const TIGER_POSE_TRACE = true;
const TRACE_KEEP = 240;    // 环形缓冲帧数
const TRACE_FLIP_Y = 0.30; // 吻端世界 Y 超过此值＝下巴上扬/白色底面朝上
const TRACE_FLIP_R = 0.34; // 右耳世界 |Y| 超过此值＝头侧翻

// 飞扑躯干抬升(m)：只在 leap>0.02 时出现，sin(π·arc) 平滑弧线，落地精确归零
const TIGER_POUNCE_LIFT = 0.06;

// 头颈 yaw 解剖限位开关（回滚点）：
//   true  = 瞄准/追视增量施加后再钳「颈单独 / 头单独 / 颈+头合计」，杜绝脖子被拧到 150°；
//   false = 旧实现：只钳增量本身（±0.9 / ±1.25），叠加驱动器基值后合计可达 ~2.6rad。
// 回滚：把此常量改成 false，或设 config.tiger.headYawClamp = false
const TIGER_HEAD_YAW_CLAMP = true;
// 限位判据与 FelineLocomotionController 同源（读不到静态字段时退回内置值，行为与旧版一致）
const TIGER_NECK_YAW = FelineLocomotionController.NECK_YAW_LIMIT ?? 1.35;
const TIGER_HEAD_YAW = FelineLocomotionController.HEAD_YAW_LIMIT ?? 0.85;
const TIGER_HEAD_TOTAL_YAW = FelineLocomotionController.HEAD_TOTAL_YAW_LIMIT ?? 1.7;

// 支撑相承重曲线（与 FelineLocomotionController 同一判据）：摆动期 0、支撑期中段 1。
// 对角步态下左右两侧承重差 → 躯干左右交替压重，行走不再是匀速平移。
const TIGER_SWING = 0.35;
function stanceLoad(phase) {
  const q = ((phase % 1) + 1) % 1;
  return q < TIGER_SWING ? 0 : Math.sin(((q - TIGER_SWING) / (1 - TIGER_SWING)) * Math.PI);
}

/** 耳「竖立」目标角探测（监工 g21：耳朵塌平 → 状态驱动竖耳）。
 *  在建模基线 ±1.0rad 内以 0.1rad 步长扫掠，取「耳下挂首个子节点世界高度最大」的 rotation.x
 *  作为竖耳目标；sign 为朝竖耳方向旋转的符号（用于反推压平目标）。
 *  探不到（无子节点 / 世界矩阵未就绪 / 差值退化）返回 null，调用方据此跳过耳驱动 ——
 *  宁可保持建模朝向，也绝不按猜错的方向把耳朵掰反。只在首帧调用一次。 */
function probeEarErect(e) {
  const tip = e?.children?.find?.((c) => c.isMesh || c.isSkinnedMesh) ?? e?.children?.[0];
  if (!tip) return null;
  const x0 = e.rotation.x;
  const read = (x) => {
    e.rotation.x = x;
    e.updateWorldMatrix(true, true);
    tip.getWorldPosition(_earProbeV);
    return _earProbeV.y;
  };
  const y0 = read(x0); // 建模基线耳尖高度：扫掠结果必须显著高于它才算「竖耳」
  let best = x0, bestY = y0;
  for (let i = -10; i <= 10; i++) {
    const y = read(x0 + i * 0.1);
    if (Number.isFinite(y) && y > bestY) { bestY = y; best = x0 + i * 0.1; }
  }
  read(x0); // 复位，探测不留残值
  // 退化判据：扫不出更高点（耳挂无子网格 / 世界矩阵未就绪 / 耳轴与高度无关）→ 返回 null 不驱动。
  // 旧实现 bestY 从 -Infinity 起算，全等值时会误选到扫掠端点 x0±1.0，把耳朵按猜错的方向掰平
  // （监工 g22「耳朵看不见立起」的一条来源）。
  if (!Number.isFinite(bestY) || bestY - y0 < 1e-4) return null;
  const sign = Math.sign(best - x0) || 1;
  return { erect: best, sign };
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
    this._mark = null; // 领地气味标记子状态（锚点模式）
    this._markW = 0;   // 标记姿态权重 0..1
    // —— 卧息行为链状态（issue tiger-habit-4）；回滚开关 config.tiger.restEnabled / TIGER_REST_ENABLED ——
    this._rest = null;        // 卧息状态机 { stage, pi, t, spot, durScale, applied, ... }
    this._restTail = null;    // 蜷尾权重 { w, side }（喂 _applyRestTail）
    this._restCd = 25 * (0.8 + Math.random() * 0.6); // 首次卧息冷却（错开个体）
    this._restFallback = 0;   // 距上次卧息的兜底计时（读不到引擎时钟时保证行为链一定出现）
    this._restClock = 0;      // 卧息内呼吸相位时钟
    this._energy = 0.72;      // 捕猎能量 0..1：移动/捕猎消耗、浅睡回补，决定卧息触发与时长
    this._exertion = 0;       // 耗氧度 0..1（issue tiger-motion-4）：奔跃/飞扑累积，静息按 EPOC 缓释
    this._headSettled = false; // 头颈归正是否已完成首帧 snap（复核：frame1 不仰头/不拧颈）
    this._neckPivot = null;    // 真颈枢轴（找不到则头颈份额全给头骨，绝不拿躯干当颈）
    // —— 监工 g23 实测定位用计数/采样宿主 ——
    this._guardCalls = 0;      // 末帧守卫累计调用次数（证明「守卫是否每帧被调用」）
    this._guardFired = 0;      // 本帧守卫命中的钳制条数（0＝守卫放行，说明判据没看见翻面）
    this._guardPre = null;     // 守卫介入前的世界朝向采样 { st, fwdY, rightY, calls }
    this._roarT = 0;           // 咆哮计时子状态剩余秒数（替代裸正弦门，见 update 内 roar 判据）
    this._poseTrace = null;    // 运行时姿态采样环形缓冲（懒建，见 _tracePose）
    this._distWalked = 0;     // 累计移动里程（米）：超过阈值才允许卧息
    this.obstacles = []; // 岩石刚体碰撞圈（由 main.js 注入 env.rockObstacles）
    this.role = "adult"; // "adult" | "cub"（main.js 建 family 时改写为 cub）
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
    // —— 呼吸驱动枢轴（issue tiger-motion-4）：优先取模型自带的胸/腹/颌枢轴，
    //    拿不到就退化为躯干枢轴 tiger-body 与头骨，保证「肋腹一起一伏 + 下颌张开」一定在画面里可见 ——
    const findPivot = (re, from) => {
      const base = from ?? actor;
      let pivot = null;
      base.traverse?.((o) => {
        if (pivot === null && o !== base && !o.isMesh && !o.isSkinnedMesh && re.test(o.name || "")) pivot = o;
      });
      return pivot;
    };
    const chestPivot = findPivot(/chest|rib|thorax/i);
    const bellyPivot = findPivot(/belly|abdom|flank|stomach/i);
    // 颌枢轴：先在头骨子树找，找不到再在全模型找一次（部分装配把颌挂在头骨之外）。
    // 找不到才退化为「头骨俯仰代理张口」——代理时喘息张口会被头颈归正吃掉，故必须尽量找到真颌。
    const jawPivot = (head ? findPivot(/jaw|mandible/i, head) : null) ?? findPivot(/jaw|mandible/i);
    const jawObj = jawPivot ?? head; // 无独立颌骨时由头骨俯仰代理张口
    // 真颈枢轴（复核：旧实现把 boneMap["Neck"] 映射到躯干 tiger-body，
    // 瞄准/追视的 yaw 增量于是拧的是整只虎的躯干 → 「脖子拧转」。找不到颈枢轴时宁可为 null，
    // 由 _applyHeadAim 把颈的份额并给头骨，绝不回退到躯干。）
    const neckPivot = findPivot(/neck|throat/i);
    this._neckPivot = neckPivot;
    const bodyBaseScale = body ? body.scale.clone() : null;
    const bodyBaseY = body ? body.position.y : 0; // 躯干枢轴建模基线高度（末帧守卫的升空判据）
    // 肋腹扩张用有界缩放：仅当躯干枢轴不挂四肢/头/尾时才安全（否则会连腿一起放大）
    const isDescOf = (child, parent) => {
      let p = child;
      while (p) { if (p === parent) return true; p = p.parent; }
      return false;
    };
    const breathScaleOk = !!body && !!bodyBaseScale
      && !isDescOf(legs?.[0], body) && !isDescOf(head, body) && !isDescOf(tailSegs[0], body);
    this._bodyPivot = body; // 缠竹重心偏移用（_updateTailCurl 走 _poseBodyOff 记账，见 issue tiger-habit-6）
    // 足底锚点（腿枢轴在髋部）：足印/涟漪/衔物要爪底世界坐标
    const footAnchor = (leg) => {
      const a = new THREE.Object3D();
      a.position.set(0, -1.5, 0.1);
      (leg ?? actor).add(a);
      return a;
    };
    actor.boneMap = new Map([
      ["Head", head], ["Jaw", head], ["Neck", neckPivot ?? head],
      ["FLFoot", footAnchor(legs?.[0])], ["FRFoot", footAnchor(legs?.[1])],
      ["BLFoot", footAnchor(legs?.[2])], ["BRFoot", footAnchor(legs?.[3])],
      ...tailSegs.slice(0, 5).map((j, i) => [`Tail${i + 1}`, j]),
    ]);
    actor.currentState = "IDLE";
    actor.setBehaviorState = (s) => { actor.currentState = s; };
    // 姿态偏移记账：记录「本帧由姿态叠加注入的偏移量」，下一帧先撤销再施加新值。
    // 旧实现直接 +=/-= 且 w→0 时保持残值，底层枢轴若非绝对重写就会逐帧累积，
    // 连续扑食数次后躯干被拉长、四肢缩进、头身分离（用户 10:47/10:48 截图）。
    const legOff = (actor.userData._poseLegOff ??= (legs ?? []).map(() => 0));
    const bodyOff = (actor.userData._poseBodyOff ??= { rx: 0, py: 0, rz: 0 });
    // 耳枢轴：模型若导出耳骨，卧息浅睡时直接抽动；找不到时退化为头部微颤（同样肉眼可辨）
    const earObjs = [];
    actor.traverse?.((o) => {
      if (o !== actor && earObjs.length < 4 && /ear/i.test(o.name || "")) earObjs.push(o);
    });
    const earOff = earObjs.map(() => ({ x: 0, z: 0 }));
    this._earProbe = null; // 耳竖立目标角（首帧扫掠探测，见 probeEarErect）
    const headOff = { rx: 0, ry: 0, rz: 0 };
    const neckOff = { rx: 0, ry: 0, rz: 0 };
    // 四肢对角摆动 / 尾链行波的独立记账：不与 leap/rest/dig 对 legOff 的「赋值式」写入互相覆盖，
    // 帧首 undoPose 按各自账本精确撤销，任何组合下都不跨帧累积。
    const gaitOff = (actor.userData._poseGaitOff ??= (legs ?? []).map(() => 0));
    const tailOff = (actor.userData._poseTailOff ??= (tailSegs ?? []).map(() => ({ y: 0 })));
    // 呼吸/喘息偏移记账（issue tiger-motion-4）：与姿态偏移同一套「帧首撤销」机制，
    // 保证胸腹俯仰、躯干起伏、肋腹缩放、体重转移侧倾、下颌开度都不跨帧累积（不碎片化）。
    const breathOff = (actor.userData._poseBreathOff ??= { rx: 0, py: 0, rz: 0, sx: 1, sy: 1, sz: 1 });
    const chestOff = { rx: 0 };
    const bellyOff = { rx: 0 };
    const jawOff = { rx: 0 };
    // 末帧姿态守卫偏移账本（监工 g22）：守卫在 update() 末尾写入，帧首与其余账本一并撤销，
    // 保证「守卫钳制」本身也不跨帧累积。
    const guardOff = (actor.userData._poseGuardOff ??= { rz: 0, py: 0 });
    // 末帧守卫所需枢轴引用（_finalGuard 用；全部是构造期已解析好的对象，不重复 traverse）
    this._poseRefs = {
      head, neckPivot, body, bodyBaseScale, bodyBaseY,
      headOff, neckOff, earObjs, earOff, legs, tailSegs, tailOff,
      chestPivot, bellyPivot, jawObj, jawPivot, guardOff,
    };
    const undoPose = () => {
      for (let i = 0; i < legOff.length; i++) {
        if (legOff[i] && legs?.[i]) { legs[i].rotation.x -= legOff[i]; legOff[i] = 0; }
      }
      if (body) {
        if (bodyOff.rx) { body.rotation.x -= bodyOff.rx; bodyOff.rx = 0; }
        if (bodyOff.py) { body.position.y -= bodyOff.py; bodyOff.py = 0; }
        if (bodyOff.rz) { body.rotation.z -= bodyOff.rz; bodyOff.rz = 0; }
      }
      if (head) {
        if (headOff.rx) { head.rotation.x -= headOff.rx; headOff.rx = 0; }
        if (headOff.ry) { head.rotation.y -= headOff.ry; headOff.ry = 0; }
        if (headOff.rz) { head.rotation.z -= headOff.rz; headOff.rz = 0; }
      }
      if (neckPivot) {
        if (neckOff.rx) { neckPivot.rotation.x -= neckOff.rx; neckOff.rx = 0; }
        if (neckOff.ry) { neckPivot.rotation.y -= neckOff.ry; neckOff.ry = 0; }
        if (neckOff.rz) { neckPivot.rotation.z -= neckOff.rz; neckOff.rz = 0; }
      }
      // 四肢对角摆动 / 尾链行波偏移撤销（独立账本，帧首归零）
      for (let i = 0; i < gaitOff.length; i++) {
        if (gaitOff[i] && legs?.[i]) { legs[i].rotation.x -= gaitOff[i]; gaitOff[i] = 0; }
      }
      for (let i = 0; i < tailOff.length; i++) {
        const S = tailSegs?.[i], o = tailOff[i];
        if (o?.y && S) { S.rotation.y -= o.y; o.y = 0; }
      }
      for (let i = 0; i < earOff.length; i++) {
        const e = earObjs[i], o = earOff[i];
        if (!e) continue;
        if (o.x) { e.rotation.x -= o.x; o.x = 0; }
        if (o.z) { e.rotation.z -= o.z; o.z = 0; }
      }
      // 呼吸/喘息偏移撤销（缩放回到建模基值，绝不复利放大）
      if (body) {
        if (breathOff.rx) { body.rotation.x -= breathOff.rx; breathOff.rx = 0; }
        if (breathOff.py) { body.position.y -= breathOff.py; breathOff.py = 0; }
        if (breathOff.rz) { body.rotation.z -= breathOff.rz; breathOff.rz = 0; }
        if (breathOff.sx !== 1 || breathOff.sy !== 1 || breathOff.sz !== 1) {
          if (bodyBaseScale) body.scale.copy(bodyBaseScale);
          breathOff.sx = 1; breathOff.sy = 1; breathOff.sz = 1;
        }
      }
      if (chestPivot && chestOff.rx) { chestPivot.rotation.x -= chestOff.rx; chestOff.rx = 0; }
      if (bellyPivot && bellyOff.rx) { bellyPivot.rotation.x -= bellyOff.rx; bellyOff.rx = 0; }
      if (jawObj && jawOff.rx) { jawObj.rotation.x -= jawOff.rx; jawOff.rx = 0; }
      // 末帧守卫偏移撤销（监工 g22）：躯干侧倾/升空钳制同样不跨帧累积
      if (body) {
        if (guardOff.rz) { body.rotation.z -= guardOff.rz; guardOff.rz = 0; }
        if (guardOff.py) { body.position.y -= guardOff.py; guardOff.py = 0; }
      }
      // 颈枢轴侧滚偏移撤销（监工 g23）：守卫新加的 neckOff.rz 同样不得跨帧累积
      if (neckPivot) {
        if (neckOff.rz) { neckPivot.rotation.z -= neckOff.rz; neckOff.rz = 0; }
      }
    };
    actor.tick = (ctx) => {
      actor.userData._baseY = actor.position.y; // 内部 update 写 position.y = _baseY + 行走起伏
      actor.userData._walking = ctx.moving > 0.22;
      const air = ctx.air ?? 0;
      const arc = ctx.arc ?? 0;
      // 腾空 = 捕猎预备态：V3 'ready' 情绪 → 尾横扬、耳微收（肢体大动作前的猫科姿态）
      actor.userData._greeting = air > 0.02 || undefined;
      // ① 先撤销上帧姿态偏移：底层 update 从干净基线插值，偏移不跨帧累积
      if (TIGER_POSE_ACCOUNTING) undoPose();
      actor.userData.update(ctx.dt, ctx.time);   // V1 步态 + V3 蒙皮 drive（第一遍）
      // —— 触地锁（监工 g21：floating limbs off ground / 高度采样报错）——
      // 底层 update 写 position.y = _baseY + 行走起伏；只有真实飞扑/腾空才允许离地，
      // 其余一律锁回地表基线，四爪实踩雪面。回滚：config.tiger.groundLock = false。
      if ((this.config?.tiger?.groundLock ?? TIGER_GROUND_LOCK) !== false
          && (ctx.air ?? 0) <= 0.02 && (ctx.leap ?? 0) <= 0.02
          && Number.isFinite(actor.userData._baseY)) {
        actor.position.y = actor.userData._baseY;
      }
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
          if (TIGER_POSE_ACCOUNTING) {
            // 记账式：偏移量有界，w→0 时自动归零回正（四肢不再"缩进"后僵住）
            const add = THREE.MathUtils.clamp(target * w, -POSE_LIMIT.leg, POSE_LIMIT.leg);
            legs[i].rotation.x += add;
            legOff[i] = add;
          } else {
            // 旧实现（回滚分支）：混入后保持残值，跨帧累积
            legs[i].rotation.x = legs[i].rotation.x * (1 - w) + target * w;
          }
        }
        posed = true;
      } else if (legs && ctx.locomotion === "gallop") {
        // 奔跃：在走步摆幅上放大（前后腿不同步幅比）—— 增量硬钳 ±0.45rad。
        // 旧实现直接乘 POSE_LIMIT.gallop(0.85) → 前肢 1.85×，把髋角抻到极限、四肢成直棍，
        // 视觉上就是「body stretched / 身体拉长」（监工 g21）。回滚：改回旧倍乘即复现。
        for (let i = 0; i < legs.length; i++) {
          const add = THREE.MathUtils.clamp(
            legs[i].rotation.x * (i < 2 ? 0.55 : 0.3), -0.45, 0.45);
          if (TIGER_POSE_ACCOUNTING) { legs[i].rotation.x += add; legOff[i] = add; }
          else legs[i].rotation.x *= i < 2 ? 1.55 : 1.3;
        }
        posed = true;
      }
      // ==================== 运动学修正（四肢对角相位 / 尾链行波） ====================
      // 回滚：config.tiger.motionFix = false（或模块常量 TIGER_MOTION_FIX=false）→ 整段跳过，
      //       四肢与尾完全交回底层 update，躯干抬升退回旧的「呼吸 + 步态弹跳」。
      const motionFix = (this.config?.tiger?.motionFix ?? TIGER_MOTION_FIX) !== false;
      const mvFix = THREE.MathUtils.clamp(ctx.moving ?? 0, 0, 1);
      const gaitPh = Number.isFinite(ctx.gait) ? ctx.gait : 0;
      const restFix = !!(ctx.rest && ctx.rest.w > 0.001);
      // 落地且非飞扑/非卧息/非刨掘才锁步态相位：腾空、卧姿、刨土各有专属姿态，不能被步态冲掉
      const groundedFix = air <= 0.02 && reach <= 0.02 && (ctx.leap ?? 0) <= 0.02;
      // 步态分支（监工 g21「limb gait walk/run」）：
      //   巡游/快走 → hipTarget（对角步序 LEG_PHASES，摆动期 0.35）
      //   奔跃      → hipTargetRun（后肢对先着地 RUN_PHASES，摆动期 0.45，摆幅再放大）
      // 两条分支的落地沿都与 _updatePrints 的相位表同源 → 脚下与爪印严格同相。
      const running = ctx.locomotion === "gallop";
      if (motionFix && legs?.length && groundedFix && !restFix && !this._dig && mvFix > 0.04) {
        for (let i = 0; i < legs.length; i++) {
          const L = legs[i];
          if (!L) continue;
          const base = (i < 2 ? TIGER_LIMB_SWING.front : TIGER_LIMB_SWING.hind) * mvFix;
          const amp = running ? base * (1 + TIGER_RUN_GAIN) : base;
          const target = running
            ? FelineLocomotionController.hipTargetRun(i, gaitPh, amp)
            : FelineLocomotionController.hipTarget(i, gaitPh, amp);
          // 用「向目标角混合」而非绝对赋值：保留底层 update 的肌肉质感，但相位关系由这里说了算。
          const add = THREE.MathUtils.clamp((target - L.rotation.x) * 0.5, -0.45, 0.45);
          L.rotation.x += add;
          gaitOff[i] = add;
          posed = true;
        }
      }
      if (motionFix && tailSegs?.length
          && (this._curlW ?? 0) <= 0.02 && !(this._restTail && this._restTail.w > 0.02)
          && this._markW <= 0.01 && air <= 0.02) {
        // 尾链行波：行进锁步态相位、驻留按时间慢摆；自根到梢相位延迟 + 摆幅递增（甩鞭流体波）。
        // 缠竹/蜷尾/气味标记是绝对 lerp 的专属尾姿态，接管时让位，避免两套尾波互相覆盖。
        const waveT = mvFix > 0.05
          ? gaitPh * Math.PI * 2
          : (Number.isFinite(ctx.time) ? ctx.time : 0) * 1.4;
        const tAmp = (0.4 + 0.6 * mvFix) * (mvFix > 0.05 ? 1 : 0.5);
        for (let i = 0; i < tailSegs.length; i++) {
          const S = tailSegs[i], o = tailOff[i];
          if (!S || !o) continue;
          const target = FelineLocomotionController.tailWave(i, waveT, tAmp);
          const add = THREE.MathUtils.clamp((target - S.rotation.y) * 0.5, -0.4, 0.4);
          S.rotation.y += add;
          o.y = add;
          posed = true;
        }
      }
      if (body && (air > 0.02 || reach > 0.02)) {
        // 起跳微昂首 → 空中放平 → 落段俯冲（参考序列身体近乎水平、落段才低首）
        const rx = THREE.MathUtils.clamp(-0.25 * air + 0.55 * reach, -POSE_LIMIT.pitch, POSE_LIMIT.pitch);
        body.rotation.x += rx;
        if (TIGER_POSE_ACCOUNTING) bodyOff.rx = rx;
        posed = true;
      }
      if (body && ctx.crouch) {
        // 匍匐：躯干下沉贴地（有界且记账撤销，不逐帧下沉穿地）
        const py = -THREE.MathUtils.clamp(ctx.crouch * 0.45, 0, POSE_LIMIT.drop);
        body.position.y += py;
        if (TIGER_POSE_ACCOUNTING) bodyOff.py = py;
        posed = true;
      }
      // —— 卧息姿态叠加（issue tiger-habit-4）：坐定→侧卧→蜷缩→浅睡→伸懒腰 ——
      // 卧姿直接改 body/legs 枢轴会与 V3 drive() 的 IK 打架：这里只施加有界偏移并记账，
      // 帧末统一用 dt=0 重解 IK（不推进缓动/情绪计时），把四肢目标锁在卧姿上不被步态冲掉。
      let restEarAmt = 0; // 卧息耳抽动强度：由下方统一耳态驱动消费，避免两套写入互相覆盖
      const RP = ctx.rest;
      if (RP && RP.w > 0.001) {
        const rw = THREE.MathUtils.clamp(RP.w, 0, 1);
        if (body) {
          // 下沉 + 呼吸起伏共用 py 记账；侧倾 rz、俯仰 pitch 同样有界且逐帧撤销
          const drop = (-THREE.MathUtils.clamp(RP.drop ?? 0, 0, 0.6) + (RP.breath ?? 0)) * rw;
          const roll = THREE.MathUtils.clamp(RP.roll ?? 0, -0.6, 0.6) * rw;
          const pitch = THREE.MathUtils.clamp(RP.pitch ?? 0, -POSE_LIMIT.pitch, POSE_LIMIT.pitch) * rw;
          body.position.y += drop;
          bodyOff.py = drop;
          body.rotation.z += roll;
          bodyOff.rz = roll;
          body.rotation.x += pitch;
          bodyOff.rx = pitch;
          posed = true;
        }
        if (legs) {
          const fold = RP.fold ?? [];
          for (let i = 0; i < legs.length; i++) {
            const add = THREE.MathUtils.clamp((fold[i] ?? 0) * rw, -POSE_LIMIT.leg, POSE_LIMIT.leg);
            if (TIGER_POSE_ACCOUNTING) { legs[i].rotation.x += add; legOff[i] = add; }
            else legs[i].rotation.x = legs[i].rotation.x * (1 - rw) + (fold[i] ?? 0) * rw;
            posed = true;
          }
        }
        if (head) {
          // 头颈：卧息埋首低垂、浅睡把头搭在前爪上、伸展抬头张望
          const hp = THREE.MathUtils.clamp(RP.headPitch ?? 0, -0.6, 0.6) * rw;
          head.rotation.x += hp;
          headOff.rx = hp;
          // 耳抽动量只记录强度，实际写入交给统一耳态驱动段（见下）：
          // 旧实现在此直接 += 且与耳态驱动并存时会互相覆盖/跨帧累加。
          restEarAmt = THREE.MathUtils.clamp(RP.ear ?? 0, 0, 1);
          posed = true;
        }
      }
      // —— 呼吸/喘息叠加（issue tiger-motion-4）：耗氧驱动频率与幅度 ——
      // 胸廓抬起 ↔ 腰腹回缩 + 肋腹扩张 + 躯干起伏 + 对角体重转移 + 喘息张口。
      // 全部走 breathOff/chestOff/bellyOff/jawOff 记账，帧首 undoPose 撤销，绝不跨帧累积。
      const breathOn = (this.config?.tiger?.breathModel ?? TIGER_BREATH_EXERTION) !== false;
      if (breathOn) {
        const BR = FelineLocomotionController.breathPhase(actor, {
          dt: ctx.dt, exertion: ctx.exertion ?? this._exertion ?? 0,
        });
        const mv = THREE.MathUtils.clamp(ctx.moving ?? 0, 0, 1);
        const grounded = air <= 0.02 && reach <= 0.02;   // 腾空/飞扑期不压重、不喘
        const bAmp = 0.6 + 0.7 * BR.ex;                  // 静息 0.6× → 满耗氧 1.3×
        const chestR = BR.breath * 0.05 * bAmp;          // 胸廓俯仰（肋条抬起）
        const midR = -BR.breath * 0.03 * bAmp;           // 腰腹反相（腹壁回缩）
        if (chestPivot) { chestPivot.rotation.x += chestR; chestOff.rx = chestR; }
        else if (body) { body.rotation.x += chestR; breathOff.rx = chestR; }
        if (bellyPivot) { bellyPivot.rotation.x += midR; bellyOff.rx = midR; }
        // 躯干起伏：呼吸只留 30% 给 Root，其余由胸腹承担；喘息期胸廓扩张把躯干额外顶起；
        // 再叠每周期两次的体重转移弹跳（对角步态两次承重，不再拿脊椎 yaw 波当弹跳源）
        // 抬升只属于真实飞扑：巡游/奔跃期躯干不再被呼吸或步态弹跳顶离地面（杜绝「贴地悬浮」），
        // 飞扑期用 sin(π·arc) 的平滑弧线把躯干沿体轴抬起，与组级抛物线同相、落地精确归零。
        // 回滚：motionFix=false → 还原旧的「呼吸 30% + 喘息顶起 + 每周期两次弹跳」垂直分量。
        const pounceK = THREE.MathUtils.clamp(ctx.leap ?? 0, 0, 1);
        const arcU = THREE.MathUtils.clamp(Number.isFinite(ctx.arc) ? ctx.arc : 0, 0, 1);
        const py = motionFix
          ? (pounceK > 0.02 ? Math.sin(arcU * Math.PI) * TIGER_POUNCE_LIFT : 0)
          : (BR.breath * BR.amp * 0.3 + BR.breath * 0.02 * BR.pant
            + (grounded ? Math.abs(Math.sin((ctx.gait ?? 0) * Math.PI * 2)) * 0.02 * mv : 0));
        if (body) { body.position.y += py; breathOff.py = py; }
        // 肋腹扩张：躯干枢轴不含四肢/头/尾时才做有界缩放（否则退化为俯仰+起伏）
        // 喘息期（BR.pant→1）幅度再放大 1.9×：让「肋腹一起一伏」在雪地上肉眼可辨（验收项）
        if (body && breathScaleOk) {
          const g = 1 + 0.9 * BR.pant;
          const sx = 1 + BR.breath * 0.022 * bAmp * g;
          const sy = 1 + BR.breath * 0.03 * bAmp * g;
          body.scale.set(bodyBaseScale.x * sx, bodyBaseScale.y * sy, bodyBaseScale.z * sx);
          breathOff.sx = sx; breathOff.sy = sy; breathOff.sz = sx;
        }
        // 体重转移：对角支撑相左右交替侧倾（行走有压重感，不再匀速平移）
        if (grounded && mv > 0.05 && body) {
          const g = ctx.gait ?? 0;
          const rz = (stanceLoad(g + 0.25) + stanceLoad(g)
                    - stanceLoad(g + 0.75) - stanceLoad(g + 0.5)) * 0.5 * 0.07 * mv;
          body.rotation.z += rz;
          breathOff.rz = rz;
        }
        // 喘息：下颌开度 0.03→0.12rad + 2× 呼吸频率高频抖动；头随喘气微点
        const jawT = THREE.MathUtils.lerp(0.03, 0.12, BR.ex)
                   + BR.breath * 0.012 * (0.4 + BR.ex)
                   + BR.pant * 0.035 * Math.sin(BR.phase * 2);
        if (jawObj) { jawObj.rotation.x += jawT; jawOff.rx = jawT; }
        if (head && !jawPivot) {
          const nod = BR.breath * 0.015 * bAmp;
          head.rotation.x += nod;
          headOff.rx += nod;
        }
        posed = true; // 枢轴被呼吸改过：必须重解 V3 蒙皮，否则外皮跟不上胸腹起伏
      }

      // ==================== 耳态驱动（监工 g21：ears down flat → 状态驱动竖耳） ====================
      // 目标角由首帧扫掠探测（耳尖世界高度最大处＝竖耳），按行为状态在「竖立↔压平」间插值；
      // 每帧写入量记入 earOff，帧首 undoPose 精确撤销，绝不跨帧累加。
      // 回滚：config.tiger.earState = false（或模块常量 TIGER_EAR_STATE=false）→ 耳朵回到建模朝向。
      {
        const earOn = (this.config?.tiger?.earState ?? TIGER_EAR_STATE) !== false;
        const st = actor.currentState || "IDLE";
        if (earOn && earObjs.length) {
          // 探测重试（监工 g22「耳朵看不见立起」）：首帧世界矩阵/耳挂子网格可能未就绪，
          // 旧实现一次探空就永久放弃（this._earProbe 已是非空数组）→ 耳朵再也没人驱动。
          // 这里按 1.5s 冷却重试，探到为止；仍探不到才保持建模朝向。
          this._earRetryCd = Math.max(0, (this._earRetryCd ?? 0) - (Number.isFinite(ctx.dt) ? ctx.dt : 0.016));
          if ((!this._earProbe || this._earProbe.some((p) => !p)) && this._earRetryCd <= 0) {
            this._earProbe = earObjs.map((e) => probeEarErect(e));
            this._earRetryCd = 1.5;
          }
          // 状态 → 竖立程度 0(压平贴头)..1(完全竖耳)
          let mode = 1;
          // 监工 g23：旧值 0.12 太扁，配合被误判的 ROAR 就是「耳朵消失在翻头里」。
          // 咆哮仍压耳（留形廓），但收到 0.30；扑击后压由下方 _earPin 单独负责，不受此值影响。
          if (st === "ROAR") mode = 0.30;                 // 咆哮：压平贴头但保留可辨耳形
          else if (st === "SNEAK") mode = 0.22;           // 潜行：半压
          else if (st === "SLEEP") mode = 0;              // 浅睡：全压
          else if (restFix) mode = 0.55 - 0.45 * restEarAmt; // 卧息：抽动时短暂压平
          // 扑击后压（监工 g22）：落地后 1.6s 内保持后压再缓缓立起，不是一落地就弹回竖耳
          const pin = this._earPin ?? 0;
          if (pin > 0) mode = Math.min(mode, 0.12 + 0.55 * (1 - pin / 1.6));
          const k = Math.min((Number.isFinite(ctx.dt) ? ctx.dt : 0.016) * 6, 1);
          for (let i = 0; i < earObjs.length; i++) {
            const e = earObjs[i], o = earOff[i], P = this._earProbe?.[i];
            if (!e || !o || !P) continue; // 探测失败：保持建模朝向，绝不乱掰
            const flat = P.erect - P.sign * 0.6;
            const target = THREE.MathUtils.lerp(flat, P.erect, THREE.MathUtils.clamp(mode, 0, 1));
            const before = e.rotation.x;
            const next = before + THREE.MathUtils.clamp(
              THREE.MathUtils.clamp(target - before, -0.22, 0.22) * k, -0.6, 0.6);
            e.rotation.x = next;
            o.x = next - before;
            posed = true;
          }
        } else if (earOn && !earObjs.length && restEarAmt > 0.002 && head) {
          const rz = restEarAmt * 0.14; // 模型未导出耳骨：卧息期头部微颤代理（与旧实现同观感）
          head.rotation.z += rz;
          headOff.rz = rz;
          posed = true;
        }
      }

      // ==================== 头颈归正（监工 g21：chin up / neck natural） ====================
      // 俯仰判据改为「吻端（模型局部 +Z）的世界朝向」：父链只含 yaw，故 head 局部 +X 正转
      // = 吻端下压的符号恒成立，不依赖建模基线朝向的符号约定。咆哮是刻意昂首、卧息允许略抬，
      // 用更宽限位；其余状态压到近水平。yaw/roll 仍按解剖限位钳。
      // 全部走 headOff/neckOff 记账，帧首 undoPose 精确撤销，不跨帧累积。
      // 回滚：config.tiger.headLevelFix = false → 还原旧「绝对阈值 + 仅落地非卧息期」分支。
      const headFixOn = (this.config?.tiger?.headLevelFix ?? TIGER_HEAD_LEVEL_FIX) !== false;
      if (motionFix && head && (groundedFix || restFix)) {
        const HL = FelineLocomotionController.HEAD_LEVEL;
        const st0 = actor.currentState || "IDLE";
        const upLim = st0 === "ROAR" ? 0.55 : restFix ? 0.30 : 0.06; // 允许的吻端上仰量(sin)
        const k = this._headSettled
          ? Math.min((Number.isFinite(ctx.dt) ? ctx.dt : 0.016) * 14, 1)
          : 1; // 首帧 snap：杜绝「第一帧下巴朝天 + 拧颈」被截图
        this._headSettled = true;
        if (headFixOn) {
          const add = this._levelHeadPitch(head, k, upLim);
          if (add > 1e-5) { head.rotation.x += add; headOff.rx += add; posed = true; }
        } else if (head.rotation.x < HL.pitchMin) {   // rotation.x 负 = 下巴朝天
          const add = (HL.pitchMin - head.rotation.x) * k;
          head.rotation.x += add; headOff.rx += add; posed = true;
        }
        if (Math.abs(head.rotation.y) > HL.yawMax) {   // 脖子拧转
          const add = (Math.sign(head.rotation.y) * HL.yawMax - head.rotation.y) * k;
          head.rotation.y += add; headOff.ry += add; posed = true;
        }
        if (Math.abs(head.rotation.z) > HL.rollMax) {  // 头侧扭（歪头/塌耳）
          const add = (Math.sign(head.rotation.z) * HL.rollMax - head.rotation.z) * k;
          head.rotation.z += add; headOff.rz += add; posed = true;
        }
        if (neckPivot && neckPivot !== head) {
          if (headFixOn) {
            const nadd = this._levelHeadPitch(neckPivot, k, upLim + 0.1);
            if (nadd > 1e-5) { neckPivot.rotation.x += nadd; neckOff.rx += nadd; posed = true; }
          } else if (neckPivot.rotation.x < HL.pitchMin) {
            const add = (HL.pitchMin - neckPivot.rotation.x) * k;
            neckPivot.rotation.x += add; neckOff.rx += add; posed = true;
          }
          if (Math.abs(neckPivot.rotation.y) > HL.yawMax * 1.5) {
            const add = (Math.sign(neckPivot.rotation.y) * HL.yawMax * 1.5 - neckPivot.rotation.y) * k;
            neckPivot.rotation.y += add; neckOff.ry += add; posed = true;
          }
        }
      }

      // V3 蒙皮的 IK 在 update 内 drive() 里跑——覆写枢轴后用 dt=0 重解一遍
      // （dt=0 不推进 pitch/roll/drop 缓动与情绪计时，纯重算骨骼姿态）
      if (posed || air > 0.02) actor.userData.tigerV3?.drive(0, ctx.time);
      // —— 末帧复核（监工 g21）：drive() 重解后若头骨又被推回仰头位，这里再压一次。
      //    同样走 headOff 记账，帧首精确撤销，不跨帧累积。
      if (headFixOn && head && (groundedFix || restFix)) {
        const st1 = actor.currentState || "IDLE";
        const up1 = st1 === "ROAR" ? 0.55 : restFix ? 0.30 : 0.06;
        const add1 = this._levelHeadPitch(head, 1, up1);
        if (add1 > 1e-4) { head.rotation.x += add1; headOff.rx += add1; }
      }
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
    this._printGait = null;   // 当前相位表键（换表帧只重同步相位，不落假印）
    this._printAir = false;   // 上一帧是否腾空（落地帧四爪重印的判据）
    this._rippleBudget = 0;   // 每帧涟漪限流计数（≤2）
    // —— 涉水涟漪/水花池：环形几何池内共用，材质按枚生成并回收 ——
    this._ripples = [];
    this._splashes = [];
    this._rippleGroup = new THREE.Group();
    scene.add(this._rippleGroup);
    this._rippleGeo = new THREE.RingGeometry(0.9, 1.0, 32);
    this._rippleGeo.rotateX(-Math.PI / 2); // 摊平到 XZ：缩放即扩散，旋转不再逐枚设置
    this._waterCache = new Map();          // 水面高度近似缓存（0.5m 格）

    // —— 领地气味标记：地面贴花 + 溅射粒子（随时间淡去） ——
    this._markGroup = new THREE.Group();
    scene.add(this._markGroup);
    this._markDecals = [];
    this._markParticles = [];

    // —— 猎物掩埋缓存（issue tiger-habit-7）；回滚开关 config.tiger.cacheEnabled / TIGER_CACHE_ENABLED ——
    this._cache = null;        // { pos, prey, sink, parts, ttl, maxTtl }：已掩埋猎物的唯一账本
    this._forage = null;       // 回取取食状态机 { stage:"walk"|"uncover"|"eat", t }
    this._forageCd = 8 + Math.random() * 6; // 回取掷签冷却（每 8s 一次）
    this._dig = null;          // 刨掘/咬合姿态 { t, rate, bite, legAmp }：每帧由 cache/forage 段重算
    this._biteApplied = null;  // 头骨咬合增量记账（帧首撤销，不与步态驱动器累积）
    this._soilCd = 0;          // 土屑粒子限流计时
    this._cacheGroup = new THREE.Group();
    scene.add(this._cacheGroup);
    this._cacheFx = [];        // 土屑粒子池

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
    const r = this.config.tiger.patrolRadius;
    const pts = [
      [-16, -8], [-8, 2], [0.5, 9], [6, 12], [12, 5], [11, -6], [3, -13], [-8, -14],
    ].map(([x, z]) => new THREE.Vector3(x * r, 0, z * r)); // (0.5,9) 一段涉水过涧
    this.anchorPoints = pts; // 领地锚点图：pts 降级为锚点，不再直接闭合成环
    // 回滚开关：patrolMode='loop'（或改 TIGER_PATROL_MODE_DEFAULT）还原旧闭合环线
    this._patrolMode = (this.config.tiger.patrolMode ?? TIGER_PATROL_MODE_DEFAULT) === "loop" ? "loop" : "anchor";
    if (this._patrolMode === "loop") {
      this.path = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.6);
      this.pathLength = this.path.getLength();
      return;
    }
    // 锚点访问计时（初始错开避免全等权）+ 标记新鲜度（轮盘赌权重输入）
    this._anchorVisit = pts.map(() => Math.random() * 24);
    this._markFreshness = pts.map(() => 0);
    this._anchorIdx = 0;
    this._routeTo = this._pickPatrolAnchor();
    this._buildRoute(this._anchorIdx, this._routeTo);
  }

  /** 轮盘赌选下一锚点：w = 1/(1+距上次访问) × (1+猎物密度) × (1-标记新鲜度)。
   *  刚去过/刚标记过/猎物稀少的锚点权重低 → 每次路线不同，不再走死环线。 */
  _pickPatrolAnchor() {
    const n = this.anchorPoints.length;
    const cur = this._anchorIdx;
    const weights = new Array(n);
    let total = 0;
    for (let i = 0; i < n; i++) {
      if (i === cur) { weights[i] = 0; continue; }
      const since = this._anchorVisit[i] ?? 0;
      const prey = this._preyDensityAt(this.anchorPoints[i]);
      const fresh = this._markFreshness[i] ?? 0;
      const w = (1 / (1 + since)) * (1 + prey) * (1 - fresh * 0.85) + 0.02;
      weights[i] = w;
      total += w;
    }
    let roll = Math.random() * total;
    for (let i = 0; i < n; i++) {
      roll -= weights[i];
      if (roll <= 0) return i;
    }
    return (cur + 1) % n; // 兜底
  }

  /** 锚点周边猎物密度（锦鸡就近加权计数；无猎物数据时给基础值）——路线权重输入 */
  _preyDensityAt(p) {
    const list = this.pheasants;
    if (!list?.length) return 0.15;
    let c = 0;
    for (const q of list) {
      if (q.group?.visible === false || q.state === "被获" || !q.pos) continue;
      if (this._cache?.prey === q) continue; // 已埋进土里的不再计入猎物密度
      const d = Math.hypot(q.pos.x - p.x, q.pos.z - p.z);
      if (d < 9) c += 1 - d / 9;
    }
    return Math.min(c * 0.35, 1.2);
  }

  /** 重建锚点间开放路线：anchor→anchor 插 2 个 ±2.5m 抖动中间点（每次路线不同） */
  _buildRoute(a, b) {
    const A = this.anchorPoints[a], B = this.anchorPoints[b];
    const pts = [A.clone()];
    for (let k = 1; k <= 2; k++) {
      const t = k / 3;
      pts.push(new THREE.Vector3(
        THREE.MathUtils.lerp(A.x, B.x, t) + (Math.random() * 2 - 1) * 2.5,
        0,
        THREE.MathUtils.lerp(A.z, B.z, t) + (Math.random() * 2 - 1) * 2.5,
      ));
    }
    pts.push(B.clone());
    this.path = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.6);
    this.pathLength = Math.max(this.path.getLength(), 0.001);
    this.pathT = 0;
  }

  /** 到达终点锚点：记访问、60% 概率触发气味标记，否则立即轮盘赌重选路线 */
  _onAnchorArrive() {
    this._anchorIdx = this._routeTo;
    this._anchorVisit[this._anchorIdx] = 0;
    const idx = this._anchorIdx;
    if (Math.random() < 0.6 && (this._markFreshness[idx] ?? 0) < 0.5) {
      this._startMark(idx);
    } else {
      this._reroute();
    }
  }

  _reroute() {
    const next = this._pickPatrolAnchor();
    this._buildRoute(this._anchorIdx, next);
    this._routeTo = next;
  }

  _startMark(idx) {
    this._mark = { t: 0, dur: 1.6, anchor: idx };
    this._markYaw = this.group.rotation.y; // 标记时保持朝向
  }

  /** 气味标记子状态：减速至 0.3、抬右后腿、翘尾，持续 1.6s 后落贴花 */
  _markStep(dt, baseSpeed) {
    const M = this._mark;
    M.t += dt;
    this._markW = THREE.MathUtils.clamp(
      Math.min(M.t / 0.3, 1) * Math.min((M.dur - M.t) / 0.3, 1), 0, 1);
    if (M.t >= M.dur) {
      this._finishMark();
      this._markW = 0;
    }
    return { targetSpeed: baseSpeed * 0.3, state: "标记" };
  }

  /** 标记收尾：地面生成深色气味贴花 + 少量粒子，写入新鲜度，重选路线 */
  _finishMark() {
    const idx = this._mark.anchor;
    const gp = this.group.position;
    const pos = new THREE.Vector3(gp.x, groundHeight(gp.x, gp.z), gp.z);
    const geo = new THREE.CircleGeometry(0.5, 18);
    geo.scale(1, 1.25, 1); // 略拉长的气味痕
    const mat = new THREE.MeshBasicMaterial({
      color: 0x3a2a18, transparent: true, opacity: 0.58, depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.set(pos.x, pos.y + 0.02, pos.z);
    m.renderOrder = 1;
    m.userData = { life: 34, baseOpacity: 0.58 };
    this._markGroup.add(m);
    this._markDecals.push(m);
    while (this._markDecals.length > 12) { // 上限：只保留最近 12 块
      const old = this._markDecals.shift();
      this._markGroup.remove(old);
      old.geometry.dispose();
      old.material.dispose();
    }
    this._spawnMarkParticles(pos);
    this._markFreshness[idx] = 1; // 该锚点刚标记过 → 短期降低再选权重
    this._mark = null;
    this._reroute();
  }

  /** 标记姿态：右后腿侧抬 rotation.x→-0.9、尾上翘（底层步态每帧绝对重写枢轴，此处覆盖不累积） */
  _applyMarkPose(w) {
    const legs = this.entity.userData.anatomyLegs;
    if (legs?.[3]) {
      legs[3].rotation.x = THREE.MathUtils.lerp(legs[3].rotation.x, -0.9, w);
    }
    const B = this.entity.boneMap;
    for (let i = 1; i <= 5; i++) {
      const T = B.get(`Tail${i}`);
      if (!T) break;
      T.rotation.x = THREE.MathUtils.lerp(T.rotation.x, 0.28 + i * 0.055, w); // 尾上翘，自根到梢递进
    }
  }

  _spawnMarkParticles(pos) {
    const n = 8;
    const positions = new Float32Array(n * 3);
    const vels = [];
    for (let i = 0; i < n; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y + 0.12;
      positions[i * 3 + 2] = pos.z;
      vels.push(new THREE.Vector3(
        (Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 0.9, (Math.random() - 0.5) * 0.9));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x6b4a2a, size: 0.08, transparent: true, opacity: 0.85, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.userData = { vels, life: 0.9, maxLife: 0.9 };
    this._markGroup.add(pts);
    this._markParticles.push(pts);
  }

  /** 气味贴花随时间淡去、溅射粒子受重力消散 */
  _updateMarks(dt) {
    for (let i = this._markDecals.length - 1; i >= 0; i--) {
      const d = this._markDecals[i];
      d.userData.life -= dt;
      d.material.opacity = d.userData.baseOpacity * THREE.MathUtils.smoothstep(d.userData.life, 0, 16);
      if (d.userData.life <= 0) {
        this._markGroup.remove(d);
        d.geometry.dispose();
        d.material.dispose();
        this._markDecals.splice(i, 1);
      }
    }
    for (let i = this._markParticles.length - 1; i >= 0; i--) {
      const p = this._markParticles[i];
      const ud = p.userData;
      ud.life -= dt;
      const attr = p.geometry.attributes.position;
      for (let k = 0; k < ud.vels.length; k++) {
        const v = ud.vels[k];
        v.y -= 2.4 * dt; // 重力
        attr.setX(k, attr.getX(k) + v.x * dt);
        attr.setY(k, attr.getY(k) + v.y * dt);
        attr.setZ(k, attr.getZ(k) + v.z * dt);
      }
      attr.needsUpdate = true;
      p.material.opacity = 0.85 * Math.max(ud.life / ud.maxLife, 0);
      if (ud.life <= 0) {
        this._markGroup.remove(p);
        p.geometry.dispose();
        p.material.dispose();
        this._markParticles.splice(i, 1);
      }
    }
  }

  /** 起扑：猎物惊飞躲避，虎预判其空中落点截击（直跃版/追近后跃出版共用）。
   *  返回 pounce 状态：leapTo = 截击点（猎物飞行弧 t=0.55 处），dur 对齐截击时刻。
   *  守卫：猎物/位置/起飞接口/飞行弧（dur·from·to）任一缺失或非法时，先「合成」一条可信逃逸弧顶上；
   *  连合成都不成立（猎物对象已失效、跃距离谱）才返回 null —— 由调用方 _abortPounce 优雅降级为
   *  思量/回巡游。绝不抛错、绝不每帧重试把场景卡死。 */
  _beginPounce(prey, gp, hcfg) {
    if (!prey || !prey.group || prey.group.visible === false || prey.state === "被获") return null;
    if (!gp || !Number.isFinite(gp.x + gp.y + gp.z)) return null;
    const pp = prey.pos;
    if (!pp || !Number.isFinite(pp.x + pp.y + pp.z)) return null;

    // ① 惊飞起飞：接口缺失/抛错都不让捕猎链崩（_flight 仍为空时走 ② 的合成弧兜底）
    if (!prey._flight && typeof prey._takeOff === "function") {
      try {
        const tgt = typeof prey._escapeTarget === "function"
          ? prey._escapeTarget(gp)
          : this._synthFlightArc(pp, gp, prey.opts?.flightArc ?? 1.6).to;
        if (tgt && Number.isFinite(tgt.x + tgt.y + tgt.z)) prey._takeOff(tgt, "惊飞");
      } catch (err) {
        console.warn("[tiger] 猎物起飞异常，改用合成逃逸弧：", err?.message ?? err);
      }
    }

    // ② 飞行弧校验：dur/from/to 任一非法（缺字段、NaN、dur≤0）→ 合成一条「背离虎」的可信弧线
    const arcH = Math.max(Number.isFinite(prey.opts?.flightArc) ? prey.opts.flightArc : 1.6, 0.2);
    const f = prey._flight;
    let from = null, to = null, dur = 0;
    if (f && Number.isFinite(f.dur) && f.dur > 0.05
        && f.from && Number.isFinite(f.from.x + f.from.y + f.from.z)
        && f.to && Number.isFinite(f.to.x + f.to.y + f.to.z)) {
      from = f.from; to = f.to; dur = f.dur;
    } else {
      const s = this._synthFlightArc(pp, gp, arcH);
      from = s.from; to = s.to; dur = s.dur;
    }

    // ③ 截击点：弧上 t=0.55 处（叠抛物线高度），再避石
    const tI = Math.max(0.3, dur * 0.55);
    const u = Math.min(tI / dur, 1);
    const intercept = new THREE.Vector3().lerpVectors(from, to, u);
    intercept.y = THREE.MathUtils.lerp(from.y, to.y, u) + Math.sin(u * Math.PI) * arcH;
    if (!Number.isFinite(intercept.x + intercept.y + intercept.z)) return null;
    const d = Math.hypot(intercept.x - gp.x, intercept.z - gp.z);
    this._resolveRocksPoint(intercept, 0.75); // 落点避开岩石刚体（着陆不进石）
    if (!Number.isFinite(intercept.x + intercept.y + intercept.z)) return null;
    // 起跳距离以「避石后的截击点」为准：岩石把落点推远时 d0 同步变大，距离惩罚才真实
    const d0 = Math.hypot(intercept.x - gp.x, intercept.z - gp.z);
    if (!Number.isFinite(d0) || d0 > 60) return null; // 离谱跃距：不起跳，交调用方降级
    // 起跳即计入耗氧（issue tiger-motion-4）：爆发性跃迁把 exertion 一次性推高
    this._exertion = THREE.MathUtils.clamp((this._exertion ?? 0) + 0.5, 0, 1);
    return {
      stage: "pounce",
      prey,
      t: 0,
      from: gp.clone(),
      leapTo: intercept,
      dur: Math.max(0.3, tI),
      arc: THREE.MathUtils.clamp(Math.max(d * 0.16, intercept.y * 0.9), 0.5, 2.2),
      rolled: false,
      caught: false,
      spin: 0,
      d0,        // 起跳距离（潜行末端→截击点）：_rollCatch 距离项的唯一输入
      stalkQ: 0, // 起跳前潜行质量 0~1（由 stalk 段写入）
    };
  }

  /** 合成逃逸弧：猎物 _flight 缺失/非法时的兜底——从猎物当前位置沿「背离虎」的水平方向飞出一段
   *  可信距离，落点贴地 + 半弧高。与虎重合时退化为虎当前朝向，方向永远有定义、结果永远有限。 */
  _synthFlightArc(pp, gp, arcH = 1.6) {
    let ax = pp.x - gp.x, az = pp.z - gp.z;
    const al = Math.hypot(ax, az);
    if (!Number.isFinite(al) || al < 1e-3) {
      ax = Math.sin(this.group.rotation.y); az = Math.cos(this.group.rotation.y);
    } else { ax /= al; az /= al; }
    const dist = THREE.MathUtils.clamp(4.5 + (Number.isFinite(al) ? al : 0) * 0.35, 3, 9);
    const gy0 = groundHeight(pp.x, pp.z);
    const from = new THREE.Vector3(
      pp.x, Number.isFinite(pp.y) ? pp.y : (Number.isFinite(gy0) ? gy0 : gp.y), pp.z);
    const to = new THREE.Vector3(pp.x + ax * dist, 0, pp.z + az * dist);
    const gy1 = groundHeight(to.x, to.z);
    to.y = (Number.isFinite(gy1) ? gy1 : from.y) + arcH * 0.45;
    return { from, to, dur: 1.15 };
  }

  /** 飞扑降级：起飞/截击数据非法时不抛错、不每帧重试——就地「思量」片刻后回巡游，并落长冷却。
   *  返回 locked 的思量控制；_hunt.prey 置空（_huntStep 已对空 prey 做守卫），姿态叠加照常走 IDLE 分支。 */
  _abortPounce(prey, note) {
    const gp = this.group.position;
    let dx = prey?.pos ? prey.pos.x - gp.x : Math.sin(this.group.rotation.y);
    let dz = prey?.pos ? prey.pos.z - gp.z : Math.cos(this.group.rotation.y);
    const dl = Math.hypot(dx, dz);
    if (!Number.isFinite(dl) || dl < 1e-3) {
      dx = Math.sin(this.group.rotation.y); dz = Math.cos(this.group.rotation.y);
    }
    const dir = new THREE.Vector3(dx / Math.max(dl, 1e-3), 0, dz / Math.max(dl, 1e-3));
    this._hunt = { stage: "ponder", prey: null, t: 0, dir, miss: true, d0: 0, abort: note };
    // 降级也是一次失手的体能账单：小幅计入耗氧，落地后照样要喘一会儿
    this._exertion = THREE.MathUtils.clamp((this._exertion ?? 0) + 0.2, 0, 1);
    if (prey) {
      const pd = prey.pos ? Math.hypot(prey.pos.x - gp.x, prey.pos.z - gp.z) : 0;
      this._logHunt("abort", prey, pd, note);
    }
    return { label: "思量", stage: "ponder", targetSpeed: 0, dir, bioState: "IDLE", locked: true, crouch: 0.22 };
  }

  /** 头俯仰归正增量(rad，≥0)：以「吻端（局部 +Z）的世界朝向」为判据，把仰头压回水平带。
   *  父链只含 yaw（group.rotation.y），故 head 局部 +X 正转 = 吻端下压的符号恒成立；
   *  fwdY ≤ upLim 时返回 0，不干预咆哮/卧息的刻意昂首。增量由调用方记入 headOff 记账。 */
  _levelHeadPitch(obj, k, upLim) {
    if (!obj) return 0;
    obj.getWorldQuaternion(_headQ);
    _headV.set(0, 0, 1).applyQuaternion(_headQ); // 吻端世界朝向
    const fwdY = _headV.y;
    if (!Number.isFinite(fwdY) || fwdY <= upLim) return 0;
    const cosx = Math.max(Math.cos(obj.rotation.x), 0.35); // d(fwdY)/d(rx) = -cos(rx)
    const add = THREE.MathUtils.clamp((fwdY - upLim) / cosx, 0, 0.4)
      * THREE.MathUtils.clamp(Number.isFinite(k) ? k : 1, 0, 1);
    return Number.isFinite(add) ? add : 0;
  }

  /** 世界朝向探针：返回 obj 局部轴 (x,y,z) 经世界四元数旋转后的 Y 分量。
   *  守卫复核与运行时采样共用（_headQ/_headV 为模块级游标，调用链无重入）。
   *  注意 getWorldQuaternion 内部会 updateWorldMatrix(true,false)，取到的就是本帧刚写入的姿态。 */
  _axisWorldY(obj, x, y, z) {
    if (!obj) return NaN;
    obj.getWorldQuaternion(_headQ);
    _headV.set(x, y, z).applyQuaternion(_headQ);
    return _headV.y;
  }

  /** 头侧滚归正增量(rad，带符号)：判据＝头「右耳方向」（局部 +X）的世界 Y 分量 rightY。
   *  为什么必须另立判据（监工 g23 翻头根因）：吻端世界 Y 分量 fwdY = −sin(rx)·cos(ry)，
   *  与 roll(rz) 完全无关；旧守卫只看 fwdY 与 head.rotation.z 的局部阈值，于是
   *  「整块白色底面朝上」的侧翻在它眼里 fwdY≈0、head 局部 rz 也才 ±0.10，永远放行。
   *  rightY 在 rz=0 时恒为 0（与 rx/ry 无关），是干净的侧滚度量；
   *  d(rightY)/d(rz) ≈ cos(rx)，故牛顿步取 (target − rightY)/cos(rx)，方向恒为「压回水平」。
   *  maxStep 为单帧步长上限：父链侧滚（躯干/颈）需要头反滚补偿时，靠逐帧迭代收敛而不一次抽断。
   *  回滚：TIGER_HEAD_FLIP_FIX=false / config.tiger.headFlipFix=false → 守卫不再调用本方法。 */
  _levelHeadRoll(obj, k, rollLim, maxStep = 0.45) {
    if (!obj) return 0;
    const ry = this._axisWorldY(obj, 1, 0, 0);
    if (!Number.isFinite(ry) || Math.abs(ry) <= rollLim) return 0;
    const cosx = Math.max(Math.abs(Math.cos(obj.rotation.x)), 0.35);
    const target = Math.sign(ry) * rollLim;
    const lim = THREE.MathUtils.clamp(Number.isFinite(maxStep) ? maxStep : 0.45, 0.05, 0.6);
    const add = THREE.MathUtils.clamp((target - ry) / cosx, -lim, lim)
      * THREE.MathUtils.clamp(Number.isFinite(k) ? k : 1, 0, 1);
    return Number.isFinite(add) ? add : 0;
  }

  /** 运行时姿态采样（监工 g23「先用运行时采样证明翻头帧的 state/stage/head/neck 旋转与 fwdY」）。
   *  在 _finalGuard 之后立刻取样：记录的就是本帧真正交给渲染的姿态。
   *  每帧一条：state/bioState/stage、head·neck·body 局部欧拉角、吻端世界 fwdY、右耳世界 rightY、
   *  守卫介入前的 fwdY/rightY、守卫累计调用数与当帧命中数。
   *  环形缓冲 TRACE_KEEP 帧；连续 3 帧 fwdY>0.30 或 |rightY|>0.34 即锁存一次翻头事件
   *  （含前 24 帧历史与当时的 state/stage/exertion），只锁存第一次，之后只累计 flips 计数。
   *  判读：guard 计数不涨＝守卫没被调用；hit=0 且 fwdY/rightY 超限＝判据没看见翻面（旧病）；
   *        preFwdY 超限而 fwdY 正常＝守卫拦住了；fwdY 仍超限＝update() 之后还有写入者。
   *  读取：tiger._poseTrace / entity.userData.poseTrace / globalThis.__TIGER_POSE_TRACE__
   *  回滚：config.tiger.poseTrace = false（或模块常量 TIGER_POSE_TRACE = false）→ 整段不执行。 */
  _tracePose(ctx, bioState) {
    if ((this.config?.tiger?.poseTrace ?? TIGER_POSE_TRACE) === false) return;
    const R = this._poseRefs;
    if (!R) return;
    const { head, neckPivot, body } = R;
    const r3 = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
    const rec = {
      t: r3(Number.isFinite(ctx.time) ? ctx.time : 0),
      state: this.state, bio: bioState,
      stage: this._hunt?.stage ?? this._rest?.stage ?? this._forage?.stage ?? null,
      ex: r3(this._exertion ?? 0), mv: r3(this._movingCur ?? 0),
      hx: r3(head?.rotation.x), hy: r3(head?.rotation.y), hz: r3(head?.rotation.z),
      nx: r3(neckPivot?.rotation.x), ny: r3(neckPivot?.rotation.y), nz: r3(neckPivot?.rotation.z),
      bx: r3(body?.rotation.x), bz: r3(body?.rotation.z),
      fwdY: r3(this._axisWorldY(head, 0, 0, 1)),
      rightY: r3(this._axisWorldY(head, 1, 0, 0)),
      preFwdY: r3(this._guardPre?.fwdY), preRightY: r3(this._guardPre?.rightY),
      guard: this._guardCalls ?? 0, hit: this._guardFired ?? 0,
    };
    let T = this._poseTrace;
    if (!T) {
      T = this._poseTrace = { buf: [], flip: null, flips: 0, hot: 0, last: null };
      try {
        this.entity.userData.poseTrace = T;
        if (typeof globalThis !== "undefined" && !globalThis.__TIGER_POSE_TRACE__) {
          globalThis.__TIGER_POSE_TRACE__ = T;
        }
      } catch (err) { /* 只读宿主：仅挂实例，不影响主流程 */ }
    }
    T.buf.push(rec);
    if (T.buf.length > TRACE_KEEP) T.buf.shift();
    T.last = rec;
    const bad = (Number.isFinite(rec.fwdY) && rec.fwdY > TRACE_FLIP_Y)
      || (Number.isFinite(rec.rightY) && Math.abs(rec.rightY) > TRACE_FLIP_R);
    T.hot = bad ? (T.hot ?? 0) + 1 : 0;
    if (T.hot === 3 && !T.flip) {
      T.flips += 1;
      T.flip = {
        at: rec.t, state: rec.state, bio: rec.bio, stage: rec.stage,
        exertion: rec.ex, moving: rec.mv,
        fwdY: rec.fwdY, rightY: rec.rightY,
        preFwdY: rec.preFwdY, preRightY: rec.preRightY,
        head: { x: rec.hx, y: rec.hy, z: rec.hz },
        neck: { x: rec.nx, y: rec.ny, z: rec.nz },
        body: { x: rec.bx, z: rec.bz },
        guardCalls: rec.guard, guardHits: rec.hit,
        history: T.buf.slice(-24),
      };
    }
  }

  /** 末帧姿态守卫（监工 g22「翻头/白头面/耳塌/躯干侧倾腾空/尾横僵」）：
   *  update() 最末尾、所有叠加（瞄准·咬合·标记·缠竹·蜷尾）之后统一裁决一次。
   *  旧实现的归正只发生在 entity.tick 内、且仅 groundedFix||restFix 时生效，于是：
   *   · 飞扑腾空期（air/leap>0.02）整段跳过 → 头被 V3 'ready' 情绪与躯干俯仰顶成「白色底面朝天」；
   *   · tick 之后的 _applyHeadAim / _applyDigPose 又能把头重新推离水平带，无人复核；
   *   · 腾空期尾链行波被 `air<=0.02` 条件跳过 + V3 'ready' 横扬 → 「尾巴横向僵直」。
   *  本段是每帧最后一手：
   *   ① 头/颈俯仰按「吻端世界朝向」压回水平带（全状态生效，含飞扑腾空，按状态给不同上限）；
   *   ② 头侧扭 / 颈·头 yaw 解剖限位（歪头→胡须横张、耳朵看不出立起）；
   *   ③ 躯干：非腾空非卧息期侧倾有界、枢轴高度不高于建模基线（不侧倾、不升空）；
   *   ④ 尾链：俯仰收进解剖带 + 行波补甩（缠竹/蜷尾/气味标记接管时让位）。
   *  全部走 headOff/neckOff/guardOff/tailOff 记账，帧首 undoPose 精确撤销，不跨帧累积。
   *  回滚：config.tiger.poseGuard = false（或模块常量 TIGER_POSE_GUARD = false）。 */
  _finalGuard(ctx, bioState) {
    const R = this._poseRefs;
    if ((this.config?.tiger?.poseGuard ?? TIGER_POSE_GUARD) === false || !R) return;
    const { head, neckPivot, body, bodyBaseY, headOff, neckOff, tailSegs, tailOff, guardOff } = R;
    const air = ctx.air ?? 0, leap = ctx.leap ?? 0;
    const airborne = air > 0.02 || leap > 0.02;
    const restFix = !!(ctx.rest && ctx.rest.w > 0.001);
    const st = bioState || "IDLE";
    const LIM = FelineLocomotionController.HEAD_PITCH_LIMIT ?? {};

    // 采样锚点（监工 g23）：守卫介入前先记一次世界朝向，用来证明
    // 「守卫每帧被调用」以及「调用时面对的真实 fwdY/rightY 是多少」。
    if ((this.config?.tiger?.poseTrace ?? TIGER_POSE_TRACE) !== false) {
      this._guardPre = {
        st,
        fwdY: this._axisWorldY(head, 0, 0, 1),
        rightY: this._axisWorldY(head, 1, 0, 0),
        calls: (this._guardCalls ?? 0) + 1,
      };
    }

    // ① 头颈姿态归正：全状态生效（含飞扑腾空），杜绝「下巴上扬 / 白色底面朝天 / 整块白头翻面」
    // 监工 g23 根因修正：吻端世界 Y 分量 fwdY = −sin(rx)·cos(ry)，**与 roll(rz) 完全无关**，
    // 所以旧守卫对「头侧翻到白色底面朝上」是瞎的——head 局部 rz 被钳在 ±0.10 看着正常，
    // 但颈枢轴 neckPivot.rotation.z 从未被任何代码写入或钳制、躯干 body.rotation.z 在卧息期
    // 允许到 0.44rad 且 restFix 时躯干钳制整段跳过；世界朝向早已翻面，守卫每帧却算出 fwdY≈0 放行。
    // 这里补第二判据 rightY（头右耳方向的世界 Y 分量，rz=0 时恒为 0），head/neckPivot 两级一起收口。
    const flipFix = (this.config?.tiger?.headFlipFix ?? TIGER_HEAD_FLIP_FIX) !== false;
    const ROLL = FelineLocomotionController.HEAD_ROLL_LIMIT ?? {};
    const headRollLim = flipFix
      ? (st === "ROAR" ? (ROLL.ROAR ?? 0.30)
        : restFix ? (ROLL.REST ?? 0.30)
          : airborne ? (ROLL.AIR ?? 0.22) : (ROLL.GROUND ?? 0.12))
      : (restFix ? 0.26 : airborne ? 0.20 : 0.10);
    let hits = 0;
    const upLim = st === "ROAR" ? (LIM.ROAR ?? 0.34)
      : restFix ? (LIM.REST ?? 0.24)
        : airborne ? (LIM.AIR ?? 0.20)
          : (LIM.GROUND ?? 0.05);
    if (head) {
      const add = this._levelHeadPitch(head, 1, upLim);
      if (add > 1e-5) { head.rotation.x += add; headOff.rx += add; hits++; }
      // 头骨局部俯仰硬带：父链（躯干/颈枢轴）把头顶翻时 head 局部欧拉角可能仍看着正常，
      // 世界判据只能靠每帧 ≤0.4rad 猛压去对抗；这条局部硬带直接兜底越界驻留。
      if (flipFix) {
        const LP = FelineLocomotionController.HEAD_LOCAL_PITCH ?? {};
        const lo = st === "ROAR" ? (LP.roarMin ?? -0.95) : (LP.min ?? -0.70);
        const hi = LP.max ?? 1.0;
        if (head.rotation.x < lo) {
          const a = lo - head.rotation.x; head.rotation.x += a; headOff.rx += a; hits++;
        } else if (head.rotation.x > hi) {
          const a = hi - head.rotation.x; head.rotation.x += a; headOff.rx += a; hits++;
        }
      }
      // 头侧滚：世界判据 rightY 优先（旧实现只看 head.rotation.z 局部阈值，钳不到父链传来的翻面）
      const rAdd = this._levelHeadRoll(head, 1, headRollLim, 0.45);
      if (Math.abs(rAdd) > 1e-5) { head.rotation.z += rAdd; headOff.rz += rAdd; hits++; }
      // 局部解剖兜底：允许头反滚补偿躯干侧倾，故上限放宽到 headRollLim + 0.55
      const rollLocal = flipFix ? headRollLim + 0.55 : headRollLim;
      if (Math.abs(head.rotation.z) > rollLocal) {
        const a2 = Math.sign(head.rotation.z) * rollLocal - head.rotation.z;
        head.rotation.z += a2; headOff.rz += a2; hits++;
      }
      // 头骨 yaw：追视/瞄准增量之后仍要收在解剖限位内（脖子不扭曲）
      const yawLim = st === "ROAR" ? 0.85 : airborne ? 0.70 : 0.55;
      if (Math.abs(head.rotation.y) > yawLim) {
        const a3 = Math.sign(head.rotation.y) * yawLim - head.rotation.y;
        head.rotation.y += a3; headOff.ry += a3; hits++;
      }
    }
    if (neckPivot && neckPivot !== head) {
      const nadd = this._levelHeadPitch(neckPivot, 1, upLim + 0.1);
      if (nadd > 1e-5) { neckPivot.rotation.x += nadd; neckOff.rx += nadd; hits++; }
      // 颈枢轴侧滚：旧实现从未钳过 neckPivot.rotation.z，模型/V3 写入的歪头直接透传到头
      if (flipFix) {
        const nrAdd = this._levelHeadRoll(neckPivot, 1, headRollLim + 0.12, 0.30);
        if (Math.abs(nrAdd) > 1e-5) { neckPivot.rotation.z += nrAdd; neckOff.rz += nrAdd; hits++; }
        if (Math.abs(neckPivot.rotation.z) > 0.45) {
          const a = Math.sign(neckPivot.rotation.z) * 0.45 - neckPivot.rotation.z;
          neckPivot.rotation.z += a; neckOff.rz += a; hits++;
        }
      }
      const nyLim = 0.40;
      if (Math.abs(neckPivot.rotation.y) > nyLim) {
        const a4 = Math.sign(neckPivot.rotation.y) * nyLim - neckPivot.rotation.y;
        neckPivot.rotation.y += a4; neckOff.ry += a4; hits++;
      }
    }
    // 复核：钳制之后用世界矩阵再测一次（_axisWorldY 内部 getWorldQuaternion 会刷新 matrixWorld），
    // 仍超限说明父链俯仰/侧滚把头又顶了回去——再压一手，保证「钳的就是渲染出来的那个朝向」。
    if (flipFix && head) {
      const f2 = this._axisWorldY(head, 0, 0, 1);
      if (Number.isFinite(f2) && f2 > upLim) {
        const a = this._levelHeadPitch(head, 1, upLim);
        if (a > 1e-5) { head.rotation.x += a; headOff.rx += a; hits++; }
      }
      const r2 = this._axisWorldY(head, 1, 0, 0);
      if (Number.isFinite(r2) && Math.abs(r2) > headRollLim) {
        const a = this._levelHeadRoll(head, 1, headRollLim, 0.45);
        if (Math.abs(a) > 1e-5) { head.rotation.z += a; headOff.rz += a; hits++; }
      }
    }
    this._guardCalls = (this._guardCalls ?? 0) + 1;
    this._guardFired = hits;

    // ③ 躯干：非腾空期不侧倾、不升空（「身体侧倾腾空、四肢离地悬垂」的硬底线）。
    //    监工 g23 修正：旧实现在 restFix 时整段跳过躯干钳制，卧息侧倾（TIGER_REST_CHAIN 的
    //    lie/curl/doze roll 最大 0.44rad）无人收口；头挂在躯干枢轴下会被一起翻面，
    //    而 head 局部欧拉角仍看着正常 → 世界判据失效。这里给卧息期一条解剖带（0.55rad），
    //    头的世界侧滚判据再单独把头压回，父链与子链各管一段。
    if (body && !airborne) {
      const bodyRollLim = restFix ? 0.55 : 0.14;
      if (Math.abs(body.rotation.z) > bodyRollLim) {
        const a5 = Math.sign(body.rotation.z) * bodyRollLim - body.rotation.z;
        body.rotation.z += a5; guardOff.rz += a5;
      }
      const pyMax = bodyBaseY + 0.03;
      if (Number.isFinite(body.position.y) && body.position.y > pyMax) {
        const a6 = pyMax - body.position.y;
        body.position.y += a6; guardOff.py += a6;
      }
    }

    // ④ 尾链：俯仰收进解剖带 + 行波补甩（缠竹/蜷尾/气味标记接管时让位）
    const tailBusy = (this._curlW ?? 0) > 0.02
      || !!(this._restTail && this._restTail.w > 0.02)
      || this._markW > 0.01;
    if (!tailBusy && tailSegs?.length) {
      const mv = THREE.MathUtils.clamp(ctx.moving ?? 0, 0, 1);
      const waveT = mv > 0.05
        ? (Number.isFinite(ctx.gait) ? ctx.gait : 0) * Math.PI * 2
        : (Number.isFinite(ctx.time) ? ctx.time : 0) * 1.4;
      const tAmp = (0.4 + 0.6 * mv) * (mv > 0.05 ? 1 : 0.5);
      for (let i = 0; i < tailSegs.length; i++) {
        const S = tailSegs[i], o = tailOff?.[i];
        if (!S) continue;
        // 俯仰带 [-1.05, 0.62]：容纳「奔跑惯性后扬 -0.9」与「尾尖上翘 0.55」，
        // 但杜绝 V3 'ready' 把整条尾顶成一条水平僵直杆
        if (S.rotation.x > 0.62) S.rotation.x = 0.62;
        else if (S.rotation.x < -1.05) S.rotation.x = -1.05;
        // 行波：腾空期也保持甩动（旧实现 air>0.02 时整段跳过 → 尾横扬成直线）
        const target = FelineLocomotionController.tailWave(i, waveT, tAmp);
        const d = THREE.MathUtils.clamp((target - S.rotation.y) * 0.35, -0.25, 0.25);
        S.rotation.y += d;
        if (o) o.y += d;
      }
    }
  }

  /** 头颈瞄准/追视增量施加 + 解剖限位。
   *  步态驱动器（FelineLocomotionController）只在它那一遍里钳过 yaw，瞄准/追视增量是之后才加上去的：
   *  旧实现「只钳增量本身」→ 驱动器基值 1.35 + 增量 1.25 可叠到 ~2.6rad（≈150°），脖子拧断。
   *  这里施加后再钳「颈单独 / 头单独 / 颈+头合计」，并把**实际生效**的增量写回记账，
   *  下帧帧首按实际值精确撤销 —— 钳位不会造成跨帧漂移，也不破坏「offsets undone each frame」。
   *  回滚：TIGER_HEAD_YAW_CLAMP=false / config.tiger.headYawClamp=false → 只钳增量、不钳合计。 */
  _applyHeadAim(neck, head, ny, hy, hx) {
    const n0 = neck ? neck.rotation.y : 0;
    const h0 = head ? head.rotation.y : 0;
    const x0 = head ? head.rotation.x : 0;
    if (neck) neck.rotation.y += ny;
    if (head) { head.rotation.y += hy; head.rotation.x += hx; }
    if ((this.config?.tiger?.headYawClamp ?? TIGER_HEAD_YAW_CLAMP) !== false) {
      if (neck) neck.rotation.y = THREE.MathUtils.clamp(neck.rotation.y, -TIGER_NECK_YAW, TIGER_NECK_YAW);
      if (head) head.rotation.y = THREE.MathUtils.clamp(head.rotation.y, -TIGER_HEAD_YAW, TIGER_HEAD_YAW);
      if (neck && head) {
        // 合计超限：优先回头骨（活动度最小、拧过头观感最怪），仍超才动颈
        const lim = TIGER_HEAD_TOTAL_YAW;
        let total = neck.rotation.y + head.rotation.y;
        if (Math.abs(total) > lim) {
          const cut = total - THREE.MathUtils.clamp(total, -lim, lim);
          head.rotation.y = THREE.MathUtils.clamp(head.rotation.y - cut, -TIGER_HEAD_YAW, TIGER_HEAD_YAW);
          total = neck.rotation.y + head.rotation.y;
          const rest = total - THREE.MathUtils.clamp(total, -lim, lim);
          if (Math.abs(rest) > 1e-4) neck.rotation.y -= rest;
        }
      }
    }
    return {
      neck, head,
      ny: neck ? neck.rotation.y - n0 : 0,
      hy: head ? head.rotation.y - h0 : 0,
      hx: head ? head.rotation.x - x0 : 0,
    };
  }

  /** 空捕技能模型是否启用（回滚点）：config.hunt.useSkillModel 优先，缺省读模块常量。 */
  _catchSkillOn(hcfg) {
    return (hcfg?.useSkillModel ?? TIGER_CATCH_SKILL_MODEL) !== false;
  }

  /** 空捕判定：命中率是「起跳距离 × 潜行助跑质量 × 猎物警戒 × 逃逸提前量」的情境函数，
   *  不再是与过程质量无关的定值骰子。
   *   near    —— 起跳距离项：d0 在爆发距离(≈7m)内饱和为 1，d0 ≥ pounceDistance(≈20m) 归 0；
   *   stalkQ  —— 助跑质量：潜行段累计的「遮蔽 × 低警戒」评分（issue-2 写入），摸得越近越高；
   *   alert   —— 猎物警戒/逃逸提前量：标量 alert 与状态机警戒(惊飞/奔逃)混合；状态项权重压低，
   *              否则「惊飞触发的短距爆冲」会被一票否决，潜行摸近后的飞扑就永远打不中；
   *   leapNorm/over —— 归一化跃距与超程硬跳惩罚：隔着二三十米硬跳基本扑空。
   *  回滚：useSkillModel=false → 还原旧的 Math.random() < airCatchProbability。 */
  _rollCatch(H, prey, hcfg) {
    if (!this._catchSkillOn(hcfg)) return Math.random() < (hcfg.airCatchProbability ?? 0.35);
    const pounceD = Math.max(hcfg.pounceDistance ?? 20, 1);
    const d0 = Math.max(H.d0 ?? 0, 0);
    const near = THREE.MathUtils.smoothstep(pounceD - d0, 0, pounceD * 0.75);
    const over = THREE.MathUtils.clamp((d0 - pounceD) / 10, 0, 1);
    const leapNorm = THREE.MathUtils.clamp(d0 / 30, 0, 1);
    const stalkQ = THREE.MathUtils.clamp(H.stalkQ ?? 0, 0, 1);
    const raw = typeof prey?.alert === "number" && Number.isFinite(prey.alert)
      ? THREE.MathUtils.clamp(prey.alert, 0, 1) : 0;
    const alert = THREE.MathUtils.clamp(raw * 0.6 + this._preyAlert(prey) * 0.4, 0, 1);
    const p = THREE.MathUtils.clamp(
      0.30 + 0.54 * near + 0.22 * stalkQ - 0.20 * alert - 0.12 * leapNorm - 0.30 * over,
      0.04, 0.93);
    H.catchP = p; // 本次飞扑的命中概率：供复盘/旁白复述「为什么扑空」
    return Math.random() < p;
  }

  /** 扑空的可信后果：① 猎物沿背离虎的方向再起飞真逃掉；② 虎转头追视其飞走方向（默认 0.6s）；
   *  ③ 标记远跳失败，由思量段把冷却加倍。回滚：useSkillModel=false 时整段不生效。 */
  _onPounceMiss(H, prey, gp, hcfg) {
    if (!this._catchSkillOn(hcfg)) return;
    const pp = prey?.pos;
    let at = pp ? pp.clone() : gp.clone();
    if (pp && typeof prey._takeOff === "function") {
      // 逃逸向量：猎物 → 背离虎的水平方向（与虎重合时退化为虎当前朝向）
      let ax = pp.x - gp.x, az = pp.z - gp.z;
      const al = Math.hypot(ax, az);
      if (al < 1e-3) { ax = Math.sin(this.group.rotation.y); az = Math.cos(this.group.rotation.y); }
      else { ax /= al; az /= al; }
      const esc = Math.max(hcfg.missEscapeDistance ?? 16, 4);
      const tgt = new THREE.Vector3(pp.x + ax * esc, 0, pp.z + az * esc);
      const gyE = groundHeight(tgt.x, tgt.z);
      tgt.y = (Number.isFinite(gyE) ? gyE : pp.y) + (prey.opts?.flightArc ?? 1.6) * 0.45;
      try { prey._takeOff(tgt, "逃脱"); } catch (err) {
        console.warn("[tiger] 逃逸起飞异常，仅做追视：", err?.message ?? err);
      }
      at = tgt;
      H.escapedTo = tgt.clone();
    } else {
      const f = prey?._flight; // 无法再起飞：追视它既有的飞行落点
      if (f?.to) at = f.to.clone();
    }
    this._gaze = { t: 0, dur: Math.max(hcfg.missGazeDuration ?? 0.6, 0.1), at };
    H.farMiss = (H.d0 ?? 0) > (hcfg.pounceDistance ?? 20);
  }

  /** 猎物警戒度 0~1：状态机里的警戒/惊飞/奔逃视为满警戒，否则读 alert 标量（缺省 0）。 */
  _preyAlert(p) {
    if (!p) return 1;
    const s = p.state;
    if (s === "警戒" || s === "惊飞" || s === "奔逃") return 1;
    const a = p.alert;
    return typeof a === "number" && Number.isFinite(a) ? THREE.MathUtils.clamp(a, 0, 1) : 0;
  }

  /** 连线遮蔽度 0~1：沿虎→猎物取 5 点，用 grove.nearestTo 采样灌竹密度并归一。
   *  无植被数据时返回中性 0.5，避免潜行被永久判死（grove 由 update 注入 this._grove）。 */
  _coverScore(from, to, radius = 2.8) {
    const grove = this._grove;
    if (!grove || typeof grove.nearestTo !== "function" || !to) return 0.5;
    let sum = 0;
    for (let k = 1; k <= 5; k++) {
      const t = k / 6;
      _coverV.set(
        from.x + (to.x - from.x) * t,
        from.y + (to.y - from.y) * t,
        from.z + (to.z - from.z) * t,
      );
      const hit = grove.nearestTo(_coverV, radius);
      sum += hit ? THREE.MathUtils.clamp(1 - hit.dist / radius, 0, 1) : 0;
    }
    return sum / 5;
  }

  /** 事件志：潜行→爆发→中止 序列（意图队列 + 最近一次记录，供旁白/复盘复述） */
  _logHunt(kind, prey, dist, note) {
    const name = prey?.opts?.name || prey?.name || "锦鸡";
    const dd = Math.max(dist ?? 0, 0).toFixed(0);
    const text = kind === "stalk"
      ? `斑阑盯上${name}（${dd} 米），压低前身贴竹影潜行摸近`
      : kind === "burst"
        ? `摸到 ${dd} 米，斑阑猛地爆冲扑向${name}`
        : `${name}${note}，斑阑伏低停住、放弃这次潜行`;
    this._huntLog = { kind, prey: name, dist: Number(dd), note, text, at: performance.now() };
    this.mind?.signal?.(`hunt-${kind}`, { kind, prey: name, dist: Number(dd), note, text }, 300);
  }

  /** 捕食状态机（任意音乐播放时由 main.js 置 huntArmed）——猫科伏击三段节奏：
   *  ① 效用评分选猎（近距 + 低警戒 + 高遮蔽 + 顺势下坡），>30m 正常步行不狩猎；
   *  ② stalk 潜行：12<d≤30m 压低前身、贴竹影 S 形摸近（0.32×基速），每 0.4s 重估去留；
   *     猎物抬头警戒 / 遮蔽塌陷 / 跟丢 / 超时 → 伏低定格后放弃（冷却 4s）；
   *  ③ 摸到 ≤12m 或猎物惊飞 → sprint 爆冲 → pounce 跃起（预判空中落点截击）。
   *  空捕成功 → 前爪擒获 + 空中转体 + 子弹时间；扑空 → 猎物真逃 + 虎追视 + 就地思量后再猎。
   *  回滚开关：config.hunt.stalkEnabled=false → 还原旧「就近选猎 + 直线狂奔」分支；
   *           config.hunt.useSkillModel=false → 还原旧「定概率掷签」空捕判定。 */
  _huntStep(dt, baseSpeed) {
    const hcfg = this.config.hunt ?? {};
    const armed = this.huntArmed && hcfg.enabled !== false && this.pheasants?.length;
    const stalkOn = hcfg.stalkEnabled !== false;      // 潜行段开关（回滚点）
    const burstD = hcfg.burstDistance ?? 12;          // 潜行末端 → 爆发阈值（米）
    if (!armed) {
      // 潜行会拉低捕猎频率：开启时把解除武装的冷却从 6s 补偿到 3s
      if (this._hunt) {
        // 解除武装打断「献获」时同样不丢弃猎物：就地掩埋（回滚见 TIGER_CACHE_ENABLED）
        if (this._cacheOn() && this._hunt.stage === "carry" && this._hunt.prey && !this._mother) {
          this._commitCache(this.group.position, this._hunt.prey);
        }
        this._hunt = null; this._huntCd = stalkOn ? 3 : 6;
      }
      return null;
    }
    if (this._huntCd > 0) { this._huntCd -= dt; return null; }
    const gp = this.group.position;
    if (!this._hunt) {
      // 效用评分选猎：score = 1/d + 0.6·(1-警戒) + 0.5·遮蔽 + 0.2·下坡
      // （stalkEnabled=false 时遮蔽项恒 0、评分退化为 -d，等价旧的纯欧氏就近）
      let best = null, bs = -Infinity, bd = Infinity;
      for (const p of this.pheasants) {
        // 守卫：group/pos 缺失（已离场/被回收/数据未就绪）的个体直接跳过，绝不在下面解引用
        if (!p || !p.group || p.group.visible === false || !p.pos) continue;
        if (p.state === "被获") continue;
        if (this._cache?.prey === p) continue; // 埋在地里的猎物不当作活猎物去追
        const d = gp.distanceTo(p.pos);
        if (d > (hcfg.stalkDistance ?? 30)) continue; // 超过 30 米：正常步行，不狩猎
        let s;
        if (stalkOn) {
          const cover = this._coverScore(gp, p.pos);
          const down = THREE.MathUtils.clamp((gp.y - p.pos.y) / 2.5, -1, 1);
          s = 1 / Math.max(d, 0.5) + 0.6 * (1 - this._preyAlert(p)) + 0.5 * cover + 0.2 * down;
        } else {
          s = -d;
        }
        if (s > bs) { bs = s; bd = d; best = p; }
      }
      if (!best) return null;
      if (bd <= (stalkOn ? burstD : (hcfg.directPounceDistance ?? 15))) {
        // 已在爆发距离内：不起步直接跃起捕食（起飞/截击数据非法时优雅降级，绝不每帧重试）
        const leap = this._beginPounce(best, gp, hcfg);
        if (!leap) return this._abortPounce(best, "受惊脱开");
        this._hunt = leap;
        return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: leap.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
      }
      if (stalkOn) {
        // 12~30 米：不再直线狂奔，转入潜行接近段
        const cover = this._coverScore(gp, best.pos);
        this._hunt = {
          stage: "stalk", prey: best, t: 0, re: 0, d0: bd, cover,
          stalkQ: THREE.MathUtils.clamp(cover * 0.7 + (1 - this._preyAlert(best)) * 0.3, 0, 1),
          weave: Math.random() < 0.5 ? 1 : -1, // S 形初相位，避免每只虎同一条蛇形
        };
        this._logHunt("stalk", best, bd, "发现猎物");
      } else {
        this._hunt = { stage: "sprint", prey: best, t: 0 }; // 旧行为：15~30 米奔跑逼近
      }
    }
    const H = this._hunt, prey = H.prey;
    // 守卫：猎物对象失效（离场/被回收/pos 缺失或 NaN）→ 放弃本次狩猎并落冷却，不抛错
    if (prey && (!prey.group || !prey.pos
        || !Number.isFinite(prey.pos.x + prey.pos.y + prey.pos.z))) {
      this._hunt = null; this._huntCd = 4; return null;
    }
    if (prey && prey.state === "被获" && !["feed", "carry", "pounce", "cache"].includes(H.stage)) { this._hunt = null; this._huntCd = 8; return null; }
    // 降级态（_abortPounce 造的思量）prey 为空：只允许 ponder 段继续，其余阶段一律收兵
    if (!prey && H.stage !== "ponder") { this._hunt = null; this._huntCd = 4; return null; }
    const pp = prey?.pos ?? null;
    const d = pp ? Math.hypot(pp.x - gp.x, pp.z - gp.z) : 0;
    const dir = pp
      ? new THREE.Vector3(pp.x - gp.x, 0, pp.z - gp.z)
      : new THREE.Vector3(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
    switch (H.stage) {
      case "stalk": {
        // ② 潜行接近：压低前身贴竹影，沿视线法向做 S 形蛇行摸近
        H.t += dt;
        H.re += dt;
        const cover = this._coverScore(gp, pp);
        H.cover = cover;
        H.stalkQ = THREE.MathUtils.clamp(cover * 0.7 + (1 - this._preyAlert(prey)) * 0.3, 0, 1);
        // 猎物先惊飞/奔逃：潜行作废，立刻转爆发
        if (prey.state === "惊飞" || prey.state === "奔逃") {
          const leap = this._beginPounce(prey, gp, hcfg);
          if (!leap) return this._abortPounce(prey, "受惊脱开");
          leap.stalkQ = H.stalkQ; leap.d0 = d;
          this._hunt = leap;
          this._logHunt("burst", prey, d, "猎物惊飞，潜行转爆发");
          return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: leap.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
        }
        // 每 0.4s 重估：抬头警戒 / 遮蔽塌陷 / 跟丢 / 超时 → 伏低放弃
        if (H.re >= 0.4) {
          H.re = 0;
          const alerted = this._preyAlert(prey) > 0.5;
          const lost = prey.group?.visible === false || d > (hcfg.stalkDistance ?? 30) * 1.2;
          const thin = cover < (hcfg.stalkMinCover ?? 0.15);
          const stale = H.t > (hcfg.stalkMaxTime ?? 32);
          if (alerted || lost || thin || stale) {
            H.stage = "stalkAbort"; H.t = 0;
            this._logHunt("abort", prey, d,
              alerted ? "抬头警戒" : lost ? "跟丢" : thin ? "竹影遮蔽不足" : "潜行超时");
            return { label: "伏击", stage: "stalkAbort", targetSpeed: 0, dir, bioState: "SNEAK", locked: true, crouch: 0.72 };
          }
        }
        // 摸到爆发距离：转 sprint 爆冲（三段节奏的「爆发」段）
        if (d <= burstD) {
          H.stage = "sprint"; H.t = 0; H.burst = true;
          this._logHunt("burst", prey, d, "进入爆发距离");
          return { label: "爆冲", stage: "sprint", targetSpeed: baseSpeed * (hcfg.sprintSpeed ?? 3.0), dir, bioState: "WALK", crouch: 0.12 };
        }
        // S 形：右向量 = (fz, -fx)，偏移 sin(t*1.6)*amp；遮蔽越低摆幅越大（绕开开阔地）
        const len = Math.max(d, 1e-3);
        const fx = (pp.x - gp.x) / len, fz = (pp.z - gp.z) / len;
        const amp = (hcfg.stalkWeave ?? 1.8) * (0.5 + (1 - cover) * 0.8) * (H.weave ?? 1);
        const off = Math.sin(H.t * 1.6) * amp;
        const mv = new THREE.Vector3(fx + fz * off * 0.3, 0, fz - fx * off * 0.3);
        mv.normalize().multiplyScalar(Math.max(d, 2.0)); // 长度须 >1.2，运动层才会推进
        return {
          label: "潜行", stage: "stalk",
          targetSpeed: Math.max(baseSpeed * (hcfg.stalkSpeed ?? 0.32), 0.6), // 0.32×基速，设绝对下限保证潜行段能走完
          dir: mv, bioState: "SNEAK", crouch: hcfg.stalkCrouch ?? 0.55,
        };
      }
      case "stalkAbort": {
        // 伏低定格：停住压低、目光锁猎物，片刻后彻底放弃并进入冷却
        H.t += dt;
        if (H.t >= (hcfg.stalkAbortHold ?? 1.4)) {
          this._hunt = null;
          this._huntCd = hcfg.stalkAbortCd ?? 4;
          return null;
        }
        const scan = Math.sin(H.t * 2.4) * 0.3;
        const yaw0 = Math.atan2(dir.x, dir.z) + scan;
        return {
          label: "伏击", stage: "stalkAbort", targetSpeed: 0,
          dir: new THREE.Vector3(Math.sin(yaw0), 0, Math.cos(yaw0)),
          bioState: "SNEAK", locked: true, crouch: 0.72,
        };
      }
      case "sprint": {
        if (d > (hcfg.stalkDistance ?? 30) * 1.3) { this._hunt = null; this._huntCd = 5; return null; }
        if (H.burst) {
          // ③ 爆发段：潜行末端的高速冲刺（奔跃步态），冲到位/到时限/猎物再惊 → 起扑
          H.t += dt;
          if (d <= (hcfg.burstPounceDistance ?? 7) || H.t >= (hcfg.burstDuration ?? 1.5)
              || prey.state === "奔逃" || prey.state === "惊飞") {
            const next = this._beginPounce(prey, gp, hcfg);
            if (!next) return this._abortPounce(prey, "受惊脱开");
            next.stalkQ = H.stalkQ ?? 0;
            next.d0 = d;
            this._hunt = next;
            return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: next.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
          }
          return { label: "爆冲", stage: "sprint", targetSpeed: baseSpeed * (hcfg.sprintSpeed ?? 3.0), dir, bioState: "WALK", crouch: 0.12 };
        }
        // 奔进 10~25 米跃起窗口（默认 ≤20m，约奔 10m）或猎物惊逃 → 起扑
        if (d <= (hcfg.pounceDistance ?? 20) || prey.state === "奔逃" || prey.state === "惊飞") {
          const next = this._beginPounce(prey, gp, hcfg);
          if (!next) return this._abortPounce(prey, "受惊脱开");
          this._hunt = next;
          return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: next.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
        }
        return { label: "奔跑", stage: "sprint", targetSpeed: baseSpeed * (hcfg.sprintSpeed ?? 3.0), dir, bioState: "WALK", crouch: 0.15 };
      }
      case "pounce": {
        // 守卫：跃迁数据非法（from/leapTo 缺失、dur≤0 或 NaN）→ 降级，绝不在这里抛错或原地死循环
        if (!H.from || !H.leapTo || !Number.isFinite(H.dur) || H.dur <= 0.05
            || !Number.isFinite(H.from.x + H.from.y + H.from.z)
            || !Number.isFinite(H.leapTo.x + H.leapTo.y + H.leapTo.z)) {
          return this._abortPounce(prey, "受惊脱开");
        }
        H.t += dt / H.dur;
        const t = Math.min(H.t, 1);
        gp.x = THREE.MathUtils.lerp(H.from.x, H.leapTo.x, t);
        gp.z = THREE.MathUtils.lerp(H.from.z, H.leapTo.z, t);
        // 地表高度非法时沿用上一帧 y：不让 NaN 渗进组变换（否则只能靠看门狗复位、会掉帧告警）
        const gyP = groundHeight(gp.x, gp.z);
        gp.y = (Number.isFinite(gyP) ? gyP : gp.y)
          + Math.sin(t * Math.PI) * H.arc + (H.caught ? Math.sin(t * Math.PI) * 0.6 : 0);
        // 空捕判定：临近截击点且未掷签 → 按情境函数（跃距/助跑/警戒）空中捕获
        if (!H.rolled && H.t >= 0.82) {
          H.rolled = true;
          if (this._rollCatch(H, prey, hcfg)) {
            H.caught = true;
            // 捕猎能量耦合：得手回补体力（潜行/扑空则按移动在 update 里消耗）
            this._energy = THREE.MathUtils.clamp((this._energy ?? 0.72) + 0.34, 0, 1);
            // 前爪够着锦鸡：挂到前足骨，同时触发空中转体 + 子弹时间
            const paw = this.entity.boneMap.get("FLFoot") || this.entity.boneMap.get("FRFoot");
            const pawHead = this.entity.boneMap.get("Head");
            // boneMap 稀疏（只有部分锚点）或猎物无挂载接口时静默跳过，不抛错
            const carrier = paw ?? pawHead;
            if (carrier && typeof prey._carriedBy === "function") prey._carriedBy(carrier);
            H.spin = (Math.random() < 0.5 ? -1 : 1) * Math.PI * 2 * 1.25; // 空中转体一周余
            this.slowmoLeft = hcfg.bulletTimeDuration ?? 1.6;             // 子弹时间慢镜头
            this.onAirCatch?.(gp.clone());
          }
        }
        if (H.caught) {
          // 空中转体：在剩余滞空段绕身轴旋转
          this.group.rotation.y += H.spin * dt * 0.9;
        }
        if (t >= 1) {
          // 落地：雪花半球飞溅（跃起击杀力度）
          this.onLeapLand?.(gp.clone());
          this._exertion = Math.max(this._exertion ?? 0, 0.9); // 一次全速扑击的耗氧账单
          this._earPin = 1.6; // 扑击后压耳：落地后 1.6s 内耳朵保持后压再缓缓立起（监工 g22）
          if (H.caught) {
            // 由前爪转衔于口，进入献获
            const mouth = this.entity.boneMap.get("Head");
            if (mouth && typeof prey._carriedBy === "function") prey._carriedBy(mouth);
            H.stage = "carry"; H.t = 0;
            return { label: "献获", stage: "carry", targetSpeed: 0, dir, bioState: "IDLE", locked: true };
          }
          // 扑空（锦鸡逃脱）：虎是捕猎者，不消失不重生——就地落住进入「思量」，
          // 随后从此处重新判断下一次捕食路线。
          // 技能模型下扑空有可信后果：猎物背离虎真逃 + 虎转头追视 + 远跳失败冷却加倍
          this._onPounceMiss(H, prey, gp, hcfg);
          // 扑空落地：耗氧拉满 + 就地喘息（EPOC 恢复期），十几秒后才恢复巡游
          const tcP = this.config.tiger ?? {};
          this._exertion = 1;
          this._pauseLeft = Math.max(this._pauseLeft ?? 0, tcP.exertionPantHold ?? 10);
          this._hunt = { stage: "ponder", prey, t: 0, dir: dir.clone(), miss: true, d0: H.d0 ?? 0 };
          return { label: "思量", stage: "ponder", targetSpeed: 0, dir, bioState: "IDLE", locked: true, crouch: 0.22 };
        }
        return { label: H.caught ? "空捕" : "飞扑", stage: "pounce", targetSpeed: 0, dir, bioState: "ROAR", locked: true, leap: Math.min(t * 1.8, 1), air: Math.sin(t * Math.PI), arc: t };
      }
      case "ponder": {
        // 思量：在不成功地点驻留，缓转头扫视判断；结束即快速转向下一次捕食
        H.t += dt;
        if (H.t >= (hcfg.ponderDuration ?? 2.4)) {
          // 远跳扑空（d0 超出 pounceDistance）代价更高：冷却加倍，杜绝「掷骰子」式连扑
          const far = H.miss && (H.d0 ?? 0) > (hcfg.pounceDistance ?? 20);
          // 降级态（起飞/截击数据非法）：落长冷却，杜绝「每秒重试一次」把同一只坏猎物反复端上来
          const aborted = !!H.abort;
          this._hunt = null;
          this._huntCd = aborted
            ? Math.max(hcfg.ponderCooldown ?? 0.6, 6)
            : (hcfg.ponderCooldown ?? 0.6) * (far ? (hcfg.farMissCdScale ?? 2) : 1);
          return null;
        }
        const scan = Math.sin(H.t * 1.7) * 0.85; // 左右扫视
        const yaw0 = Math.atan2(H.dir.x, H.dir.z) + scan;
        return {
          label: "思量", stage: "ponder", targetSpeed: 0,
          dir: new THREE.Vector3(Math.sin(yaw0), 0, Math.cos(yaw0)),
          bioState: "IDLE", locked: true, crouch: 0.22,
        };
      }
      case "carry": {
        // 叼着猎物去见母亲（雪兔）：抵达对话起始距离（默认 2m）即放下献获，与母相伴片刻
        const mother = this._mother;
        if (!mother) {
          // 无母亲在场：猎物不凭空消失——转掩埋缓存（issue tiger-habit-7）。
          // 回滚：TIGER_CACHE_ENABLED=false / config.tiger.cacheEnabled=false → 还原旧「丢弃猎物」分支
          const tc0 = this.config.tiger ?? {};
          if ((tc0.cacheEnabled ?? TIGER_CACHE_ENABLED) === false) { this._hunt = null; this._huntCd = 10; return null; }
          const spot = this._pickCacheSpot(gp);
          if (!spot) { this._hunt = null; this._huntCd = 10; return null; }
          H.stage = "cache"; H.phase = "walk"; H.t = 0; H.spot = spot;
          this._logCache("bury", prey, "母亲不在近旁，转掩埋");
          const mv0 = new THREE.Vector3(spot.x - gp.x, 0, spot.z - gp.z);
          if (mv0.length() < 2) mv0.setLength(2); // 运动层要求 dir 长度 >1.2 才推进
          return { label: "寻埋处", stage: "cache", targetSpeed: baseSpeed * 0.72, dir: mv0, bioState: "WALK", locked: false };
        }
        const rp = mother.group.position;
        const rd = Math.hypot(rp.x - gp.x, rp.z - gp.z);
        const rdir = new THREE.Vector3(rp.x - gp.x, 0, rp.z - gp.z);
        // 放下献获的距离与对话起始距离一致（默认 2m），保证献母后即可开聊
        const deliverDist = this.config.dialog?.startDistance ?? 2.0;
        if (rd <= deliverDist) {
          const drop = new THREE.Vector3(
            gp.x + (rdir.x / Math.max(rd, 1e-3)) * 1.0, 0,
            gp.z + (rdir.z / Math.max(rd, 1e-3)) * 1.0
          );
          drop.y = groundHeight(drop.x, drop.z);
          if (typeof prey._dropAt === "function") prey._dropAt(this.scene, drop);
          this._hunt = null;
          this._huntCd = hcfg.cooldown ?? 15;
          this._with = 5; // 与母亲相伴（对话自然触发）
          // 捕食成功并献母：排队一次“献获后对话”，带上猎物/地点/猎法与母女双视角
          const preyName = prey?.opts?.name || prey?.name || "锦鸡";
          const q = streamQuery(drop.x, drop.z);
          const isFish = prey?.kind === "fish";
          const place = isFish ? "溪涧里" : q.d < q.halfW + 3 ? "溪涧边" : "竹林深处";
          const move = H.caught ? "凌空跃起一口叼住" : "猛扑上去按住";
          const unit = isFish ? "尾" : "只";
          const doing = isFish ? "贴着水面游" : "觅食";
          const startle = isFish ? `溪水哗地溅起、${preyName}惊得跃出水面` : `惊得${preyName}扑棱乱飞`;
          this._afterHuntDialog = {
            reason: "after-hunt",
            prey: preyName,
            context: `斑阑刚刚在${place}捕到一${unit}${preyName}（${move}），叼回来放到妈妈面前献给妈妈`,
            tigerView: `讲你亲眼看到的：${preyName}在${place}${doing}，你压低身子悄悄逼近，${move}。得意又亲昵，跟妈妈说说你看到的猎捕经过`,
            motherView: `讲你远远看到的：女儿从竹影后扑出、${startle}，转眼就叼着猎物回来了。又骄傲又心疼，说说你远远看到的那一幕`,
          };
          this._dialogIntentCd = 0;
          return null;
        }
        return { label: "献获", stage: "carry", targetSpeed: baseSpeed * 0.9, dir: rdir, bioState: "WALK", locked: false, crouch: 0 };
      }
      case "cache": {
        // 掩埋缓存（issue tiger-habit-7）：走到遮蔽点 → 前肢交替刨土 → 猎物沉入土中 + 新翻土贴花 → 记入 _cache
        const tc = this.config.tiger ?? {};
        const spot = H.spot;
        const dx = spot.x - gp.x, dz = spot.z - gp.z;
        const dist = Math.hypot(dx, dz);
        const face = dist > 1e-3
          ? new THREE.Vector3(dx / dist, 0, dz / dist)
          : new THREE.Vector3(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
        if (H.phase === "walk") {
          if (dist > (tc.cacheArriveDist ?? 1.1)) {
            const mv = new THREE.Vector3(dx, 0, dz);
            if (mv.length() < 2) mv.setLength(2);
            return { label: "寻埋处", stage: "cache", targetSpeed: baseSpeed * 0.72, dir: mv, bioState: "WALK", locked: false };
          }
          H.phase = "dig"; H.t = 0;
          this._syncPathT(gp); // 离径埋藏：巡游相位对齐到当前位置，收兵回归时不瞬移
        }
        const dur = tc.cacheDigDuration ?? 2.2;
        H.t += dt;
        this._dig = { t: H.t, rate: 13, bite: 0, legAmp: 0.7 }; // 前肢 ±0.7rad 快速刨掘
        this._soilCd -= dt;
        if (this._soilCd <= 0) { this._soilCd = 0.15; this._spawnSoil(spot, 5); }
        if (H.t >= dur) {
          this._commitCache(spot, prey);
          this._dig = null;
          this._hunt = null;
          this._huntCd = hcfg.cooldown ?? 15;
          return null;
        }
        return { label: "掩埋", stage: "cache", targetSpeed: 0, dir: face, bioState: "IDLE", locked: true, crouch: 0.58 };
      }
    }
    return null;
  }

  /** 把巡游相位对齐到离当前位置最近的路径点（觅母离径后平滑回归） */
  _syncPathT(pos) {
    let best = 0, min = Infinity;
    for (let i = 0; i < 64; i++) {
      const p = this.path.getPointAt(i / 64);
      const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2;
      if (d < min) { min = d; best = i; }
    }
    this.pathT = best / 64;
  }

  /** 岩石刚体避让：把点推出岩体碰撞圈（径向推出→沿运动方向切向放行；两遍处理重叠岩组）。
   *  dirX/dirZ：本帧行进方向——目标在岩石正后方时径向推出会原地顶死，沿短边切向滑过。 */
  _resolveRocksPoint(v, margin = 0.55, dirX = 0, dirZ = 0) {
    const rocks = this.obstacles;
    if (!rocks?.length) return v;
    for (let pass = 0; pass < 2; pass++) {
      for (const r of rocks) {
        const dx = v.x - r.x, dz = v.z - r.z;
        const min = r.r + margin;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 1e-4;
        v.x = r.x + (dx / d) * min;
        v.z = r.z + (dz / d) * min;
        if (Math.hypot(dirX, dirZ) > 1e-4) {
          const tx = -dz / d, tz = dx / d; // 径向左切向
          const side = dirX * tx + dirZ * tz >= 0 ? 1 : -1;
          v.x += tx * side * 0.35;
          v.z += tz * side * 0.35;
        }
      }
    }
    return v;
  }

  /** 每帧：grove 可为 null；传入了才做缠尾；rabbit（母亲）传入则启用觅母接近 */
  update(dt, time, grove, rabbit) {
    const cfg = this.config.tiger;
    const baseSpeed = 1.15 * cfg.speed;

    // 领地锚点图：访问计时累积 + 标记新鲜度衰减（轮盘赌权重输入）
    if (this._patrolMode === "anchor") {
      for (let i = 0; i < this._anchorVisit.length; i++) this._anchorVisit[i] += dt;
      for (let i = 0; i < this._markFreshness.length; i++) {
        this._markFreshness[i] = Math.max(0, this._markFreshness[i] - dt / 55);
      }
    }

    // 帧首撤销上帧的头颈瞄准增量：让步态驱动器从干净基线插值，瞄准量不逐帧累积
    if (this._aimApplied) {
      const a = this._aimApplied;
      a.neck?.rotation && (a.neck.rotation.y -= a.ny);
      if (a.head) { a.head.rotation.y -= a.hy; a.head.rotation.x -= a.hx; }
      this._aimApplied = null;
    }
    // 帧首撤销上帧的咬合增量（掩埋/取食的头骨上下咬合，与瞄准同一套记账）
    if (this._biteApplied) {
      const b = this._biteApplied;
      if (b.head) b.head.rotation.x -= b.hx;
      this._biteApplied = null;
    }

    // —— 捕食（音乐触发）：潜行 → 爆发 → 飞扑 → 叼起献母，优先于觅母与巡游 ——
    this._mother = rabbit;
    this._grove = grove ?? null; // 潜行遮蔽度采样输入（_coverScore 沿连线取竹密度）
    this._dig = null; // 刨掘/咬合姿态每帧重算（由 cache / forage 段写入）
    const huntCtl = this._huntStep(dt, baseSpeed);
    if (huntCtl && this._mark) { this._mark = null; this._markW = 0; } // 捕猎打断气味标记
    // —— 回取取食（issue tiger-habit-7）：有掩埋缓存时按概率回食，优先于卧息/觅母/巡游 ——
    const forageCtl = this._forageStep(dt, baseSpeed, huntCtl);
    if (forageCtl && this._mark) { this._mark = null; this._markW = 0; }
    // —— 卧息（issue tiger-habit-4）：紧随 hunt 之后判定；捕猎武装/近身母亲即起身让位 ——
    const restCtl = this._restStep(dt, baseSpeed, huntCtl || forageCtl);
    if (restCtl && this._mark) { this._mark = null; this._markW = 0; } // 卧息打断气味标记

    // —— 觅母：发现母亲（雪兔）则缓步接近（不扑不快）；
    // 近身相伴片刻后回归巡游，跟丢了也放弃 ——
    this._approachCd = Math.max(0, (this._approachCd ?? 0) - dt);
    let stalk = null;
    let motherDistance = Infinity;
    if (!huntCtl && rabbit && rabbit.group.visible !== false) {
      const rd = this.group.position.distanceTo(rabbit.group.position);
      motherDistance = rd;
      if ((this._with ?? 0) > 0) {
        this._with -= dt;
        stalk = "stay";
        if (this._with <= 0 || rd > 4.5) { this._with = 0; this._approachCd = 30; stalk = null; }
      } else if (this._approachCd <= 0 && rd < 7) {
        stalk = rd < 2.0 ? "stay" : "approach";
        if (stalk === "stay") this._with = 6;
      }
    }
    this._dialogIntentCd = Math.max(0, this._dialogIntentCd - dt);
    this._earPin = Math.max(0, (this._earPin ?? 0) - dt); // 扑击后压耳计时（监工 g22）
    const dialogStart = this.config.dialog?.startDistance ?? 2.0;
    const motherHoriz = rabbit
      ? Math.hypot(this.group.position.x - rabbit.group.position.x, this.group.position.z - rabbit.group.position.z)
      : Infinity;
    if (!huntCtl && stalk === "stay" && motherHoriz <= dialogStart && this._dialogIntentCd <= 0) {
      const after = this._afterHuntDialog;
      this.mind.signal("dialog", {
        target: rabbit?.mind?.identity?.id || "rabbit-mother",
        reason: after?.reason || "proximity",
        context: after?.context || "竹林里与母亲相伴",
      });
      this._dialogIntentCd = 4;
    }

    // —— 行为层：捕食 / 觅母 / 巡游 / 驻足观望（内驱力计时器） ——
    this._markW = 0; // 每帧复位；仅标记子状态重新置权，防 stalk/hunt 打断时残留姿态
    let targetSpeed = baseSpeed;
    if (huntCtl) {
      targetSpeed = huntCtl.targetSpeed;
      this.state = huntCtl.label;
    } else if (forageCtl) {
      // 回取取食链：回取（走）/ 扒土 / 取食
      targetSpeed = forageCtl.targetSpeed;
      this.state = forageCtl.label;
    } else if (restCtl) {
      // 卧息链：选卧点（走）/ 坐定 / 卧息 / 蜷卧 / 浅睡 / 伸懒腰
      targetSpeed = restCtl.targetSpeed;
      this.state = restCtl.label;
    } else if (stalk === "approach") {
      targetSpeed = baseSpeed * 0.35; // 有意接近，但不要太快
      this.state = "接近";
    } else if (stalk === "stay") {
      targetSpeed = 0;
      this.state = "相伴";
    } else if (this._mark) {
      const mk = this._markStep(dt, baseSpeed);
      targetSpeed = mk.targetSpeed;
      this.state = mk.state;
    } else if (this._pauseLeft > 0) {
      this._pauseLeft -= dt;
      targetSpeed = 0;
      this.state = "驻足";
    } else {
      this._pauseTimer -= dt;
      if (this._pauseTimer <= 0) {
        this._pauseLeft = cfg.pauseDuration ?? 2.4;
        this._pauseTimer = (cfg.pauseInterval ?? 16) * (0.8 + Math.random() * 0.6);
      }
      this.state = "巡游";
    }
    this._speedCur += (targetSpeed - this._speedCur) * Math.min(dt * 3, 1);
    // 卧息（非「走向卧点」段）/ 回取的扒土取食段：步态归零 → 足迹自然停印、四肢交给姿态叠加器
    const resting = (!!restCtl && restCtl.stage !== "walk") || !!forageCtl?.still;
    const moving = resting ? 0 : THREE.MathUtils.clamp(this._speedCur / baseSpeed, 0, 1);
    this._movingCur = moving; // 缠竹尾惯性门控输入（_updateTailCurl 缺省回退用）

    // —— 体力/里程账：移动消耗、浅睡回补（卧息触发阈值与时长都读 _energy）——
    this._energy = THREE.MathUtils.clamp(
      (this._energy ?? 0.72) - dt * (0.0016 + 0.0064 * moving), 0, 1);
    if (!resting) this._distWalked = (this._distWalked ?? 0) + this._speedCur * dt;
    this._restFallback = (this._restFallback ?? 0) + dt;

    // —— 运动层：捕食直趋猎物 / 觅母直趋 / 沿巡游路径 ——
    const gp = this.group.position;
    let targetYaw;
    if (huntCtl) {
      if (!huntCtl.locked) {
        const dir = huntCtl.dir;
        const dist = dir.length();
        if (dist > 1.2) {
          dir.normalize();
          gp.x += dir.x * this._speedCur * dt;
          gp.z += dir.z * this._speedCur * dt;
        }
        this._resolveRocksPoint(gp, 0.55, dir.x, dir.z); // 岩石刚体：绕石而行
        gp.y = groundHeight(gp.x, gp.z);
      }
      // 匍匐深压由骨骼控制器处理；根节点不再下沉，避免虎身穿入地表。
      targetYaw = Math.atan2(huntCtl.dir.x, huntCtl.dir.z);
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
      this._syncPathT(gp); // 巡游相位跟到最近点，收兵回归时不瞬移
    } else if (forageCtl) {
      // 回取取食：走向埋藏点（抵点后由 _forageStep 转扒土/撕咬），不推进巡游相位
      const sp = forageCtl.walkTo;
      if (sp) {
        const dx = sp.x - gp.x, dz = sp.z - gp.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1e-3) {
          const nx = dx / dist, nz = dz / dist;
          if (dist > (cfg.cacheArriveDist ?? 1.1)) {
            gp.x += nx * this._speedCur * dt;
            gp.z += nz * this._speedCur * dt;
            this._resolveRocksPoint(gp, 0.55, nx, nz); // 岩石刚体：绕石而行
            gp.y = groundHeight(gp.x, gp.z);
          }
          targetYaw = Math.atan2(nx, nz);
        } else {
          targetYaw = this.group.rotation.y;
        }
      } else {
        targetYaw = this.group.rotation.y;
      }
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
    } else if (stalk) {
      const rp = rabbit.group.position;
      const dir = new THREE.Vector3(rp.x - gp.x, 0, rp.z - gp.z);
      const dist = dir.length();
      if (stalk === "approach" && dist > 1.6) {
        dir.normalize();
        gp.x += dir.x * this._speedCur * dt;
        gp.z += dir.z * this._speedCur * dt;
      }
      this._resolveRocksPoint(gp, 0.55, dir.x, dir.z); // 岩石刚体：绕石而行
      gp.y = groundHeight(gp.x, gp.z);
      targetYaw = Math.atan2(dir.x, dir.z);
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
      this._syncPathT(gp); // 巡游相位跟到最近点，回归路径时不瞬移
    } else if (restCtl) {
      if (restCtl.walkTo) {
        // 走向选定的高视点卧点：不推进巡游相位，抵点后由 _restPhaseStep 做 _syncPathT 对齐
        const sp = restCtl.walkTo;
        const dx = sp.x - gp.x, dz = sp.z - gp.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1e-3) {
          const nx = dx / dist, nz = dz / dist;
          if (dist > (this.config.tiger?.restArriveDist ?? 1.1)) {
            gp.x += nx * this._speedCur * dt;
            gp.z += nz * this._speedCur * dt;
            this._resolveRocksPoint(gp, 0.55, nx, nz); // 岩石刚体：绕石而行
            gp.y = groundHeight(gp.x, gp.z);
          }
          targetYaw = Math.atan2(nx, nz);
        } else {
          targetYaw = this.group.rotation.y;
        }
      } else {
        // 卧息中：原地不动、朝向保持（起身后续走不瞬移）
        targetYaw = this.group.rotation.y;
      }
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
    } else if (this._mark) {
      // 气味标记：驻于锚点不推进路径相位，朝向保持
      targetYaw = this._markYaw ?? this.group.rotation.y;
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
    } else {
      // 巡逻推进：锚点模式为开放曲线（到终点锚点重选路线）；loop 模式保留旧闭合环线取模回卷
      if (this._patrolMode === "loop") {
        this.pathT = (this.pathT + (this._speedCur * dt) / this.pathLength) % 1;
      } else {
        this.pathT += (this._speedCur * dt) / this.pathLength; // 弧长速度推进
        if (this.pathT >= 1) {
          this.pathT = 1;
          this._onAnchorArrive(); // 到锚：60% 概率气味标记，否则轮盘赌重选下一锚点
        }
      }
      const p = this.path.getPointAt(Math.min(this.pathT, 1));
      const offPath = Math.hypot(p.x - gp.x, p.z - gp.z);
      if (offPath > 1.6) {
        // 离径（捕猎/觅母/思量之后）：径直走回路径附近，虎不瞬移、不消失重生
        const d = Math.max(offPath, 1e-4);
        const nx = (p.x - gp.x) / d, nz = (p.z - gp.z) / d;
        gp.x += nx * this._speedCur * dt;
        gp.z += nz * this._speedCur * dt;
        this._resolveRocksPoint(gp, 0.55, nx, nz); // 岩石刚体：绕石而行
        gp.y = groundHeight(gp.x, gp.z);
        targetYaw = Math.atan2(p.x - gp.x, p.z - gp.z);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, 0.1);
      } else {
        const tan = this.path.getTangentAt(this.pathT);
        const y = groundHeight(p.x, p.z);
        const ahead = this.path.getPointAt(Math.min(this.pathT + 0.01, 1)); // 开放曲线前方点钳制，不回卷到起点
        const slope = (groundHeight(ahead.x, ahead.z) - y) * 0.8;
        gp.set(p.x, y, p.z);
        this._resolveRocksPoint(gp, 0.55, tan.x, tan.z); // 岩石刚体：路径穿石处滑绕而过
        gp.y = groundHeight(gp.x, gp.z);
        targetYaw = Math.atan2(tan.x, tan.z);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, THREE.MathUtils.clamp(slope, -0.2, 0.2), 0.1);
      }
    }
    // 捕食全程身体跟踪猎物当前位置（跃起未擒时也随猎物移动修正朝向；思量/空擒转体除外）
    const huntPrey = this._hunt?.prey;
    // stalk/stalkAbort 排除：潜行期朝向须跟随 S 形蛇行方向，不能被"死盯猎物"抹平
    const trackPrey = huntCtl && huntPrey && huntPrey.pos
      && Number.isFinite(huntPrey.pos.x + huntPrey.pos.y + huntPrey.pos.z)
      && !this._hunt.caught
      && huntPrey.state !== "被获" && !["ponder", "carry", "stalk", "stalkAbort"].includes(this._hunt.stage);
    if (trackPrey) targetYaw = Math.atan2(huntPrey.pos.x - gp.x, huntPrey.pos.z - gp.z);
    // 角速度限幅：巡游/常态掉头 ≤2.2 rad/s（换路不瞬移），追猎略放宽保持锁定
    const yawErr = shortestAngle(this.group.rotation.y, targetYaw);
    const yawMax = (trackPrey ? 3.5 : 2.2) * dt;
    this.group.rotation.y += THREE.MathUtils.clamp(yawErr * Math.min(dt * (trackPrey ? 7 : 4), 1), -yawMax, yawMax);

    // 全状态最终裁决：成功捕获、扑空、献获、进食、思量、觅母和巡游均不得低于地表。
    // 飞扑弧线的 y 高于 floorY 时保持原高度，落地时恰好钳回地面。
    enforceTigerGroundFloor(gp);

    // 物理刚体随动：kinematic 体需要速度量才能正确推挤竹竿（限速防脉冲）
    if (this.body) {
      const bp = this.body.position;
      const inv = 1 / Math.max(dt, 1e-4);
      const vx = THREE.MathUtils.clamp((gp.x - bp.x) * inv, -4, 4);
      const vz = THREE.MathUtils.clamp((gp.z - bp.z) * inv, -4, 4);
      this.body.velocity.set(vx, 0, vz);
      bp.set(gp.x, gp.y, gp.z);
      this.body.quaternion.setFromEuler(0, this.group.rotation.y, 0);
    }

    // —— 骨骼动画（状态机驱动器） ——
    // 步态相位按速度积分；匍匐时叠加 cadence（小步快走），使脚下与位移严格同步、不打滑
    // 幼虎小步快跑：role==='cub' 时步频加快（config.tigerFamily.cubGaitRate）
    const gaitRate = this.role === "cub" ? (this.config.tigerFamily?.cubGaitRate ?? 1.55) : 1;
    this._gaitCyc = (this._gaitCyc + (this._speedCur / 1.25) * (huntCtl?.cadence ?? 1) * gaitRate * dt) % 1;
    // 状态映射：行进→WALK；驻足→IDLE；驻足偶发咆哮→ROAR
    // 喘息期（exertion>0.35）不咆哮：扑空后必须站在雪地上起伏喘息（验收项）。
    // 监工 g23 根因修正：旧判据是裸正弦门 `sin(time*0.8) > 0.85`——每 7.85s 打开约 1.4s，
    // 与「咆哮」这个行为毫无关系，却把 bioState 判成 ROAR，于是 _finalGuard 的吻端上限
    // 从 0.06 跳到 0.55（≈31° 下巴上扬）、耳态 mode 从 1 跳到 0.12（双耳压平贴头），
    // 画面正是「下巴上扬 + 耳朵消失」；驻足窗口被扑空后的 exertionPantHold(10s) 拉长时
    // 正弦门反复开合，就是「翻十余秒又恢复」的时间尺度来源。
    // 改成显式计时子状态：驻足期按低概率起意、持续 1.2~2.0s 后收回；咆哮期上限也已收紧
    // （HEAD_PITCH_LIMIT.ROAR 0.55→0.34、耳态 0.12→0.30）。
    // 回滚：config.tiger.roarGate = 'sine' 逐字还原旧正弦门。
    this._roarT = Math.max(0, (this._roarT ?? 0) - dt);
    const roarGate = cfg.roarGate ?? "timer";
    const roar = roarGate === "sine"
      ? (this.state === "驻足" && (this._exertion ?? 0) < 0.35 && Math.sin(time * 0.8) > 0.85)
      : (this._roarT ?? 0) > 0;
    if (roarGate !== "sine" && (this._roarT ?? 0) <= 0
        && this.state === "驻足" && (this._exertion ?? 0) < 0.35
        && Math.random() < dt * 0.05) {
      this._roarT = 1.2 + Math.random() * 0.8; // 起意一次咆哮：1.2~2.0s
    }
    // 卧息段直接给 SLEEP：眼缝收细、步态停摆、足迹停印（蜷卧/浅睡期另有耳抽动）
    const bioState = huntCtl?.bioState ?? forageCtl?.bioState ?? restCtl?.bioState
      ?? (moving > 0.25 ? "WALK" : roar ? "ROAR" : "IDLE");
    // 步态标签：爆发段切奔跃。骨骼步态与足迹相位表共用同一判据，两者才不会错位
    const locomotion = huntCtl?.stage === "sprint" ? "gallop" : undefined;
    // —— 耗氧-恢复模型（issue tiger-motion-4）：只有奔跃/飞扑算剧烈耗氧，日常巡游不算 ——
    // 回滚：config.tiger.breathModel = false → exertion 恒 0，呼吸退回旧的 1.7rad/s 定频
    const breathOn = (cfg.breathModel ?? TIGER_BREATH_EXERTION) !== false;
    const hard = locomotion === "gallop" || (huntCtl?.leap ?? 0) > 0.02;
    const recSec = Math.max(1, cfg.exertionRecovery ?? 12); // 恢复期秒数：1.0 → 0 约 12s
    this._exertion = breathOn
      ? THREE.MathUtils.clamp((this._exertion ?? 0) + dt * (hard ? 1.5 : -1 / recSec), 0, 1)
      : 0;
    this.entity.setBehaviorState(bioState);
    // 同一份 ctx 同时喂给 entity.tick 与末帧姿态守卫（_finalGuard），两者判据严格同源
    const tickCtx = {
      time, dt, gait: this._gaitCyc, moving,
      gaitAmp: huntCtl?.gaitAmp ?? 1,
      locomotion, // 爆发切奔跃步态
      leap: huntCtl?.leap ?? 0,       // 飞跃姿态（出膛直线）
      air: huntCtl?.air ?? 0,         // 腾空弧度相位（0 起跳→1 弧顶→0 落地）
      arc: huntCtl?.arc ?? 0,         // 飞扑进度（0 起跳→0.55 弧顶→1 落地）
      crouch: huntCtl?.crouch ?? forageCtl?.crouch ?? 0,   // 匍匐膝折身沉 / 刨土低头
      rest: restCtl?.pose ?? null,    // 卧息姿态叠加（坐定/侧卧/蜷缩/浅睡/伸展）
      exertion: this._exertion,       // 耗氧度 0..1：驱动呼吸频率/幅度、喘息张口、体重转移
    };
    this.entity.tick(tickCtx);
    // 骨骼驱动可能改写组高度（底层行走起伏 / 姿态叠加）：驱动后再裁决一次地表，
    // 保证「高度采样」在任何状态都贴地（飞扑弧线高于地表时保持原高度，落地精确归零）。
    enforceTigerGroundFloor(gp);

    // —— 领地标记姿态：右后腿侧抬 + 尾上翘（底层步态每帧绝对重写枢轴，此处覆盖不累积） ——
    if (this._markW > 0.01) this._applyMarkPose(this._markW);

    // —— 掩埋/取食姿态：前肢交替刨掘 + 头骨上下咬合（记账式叠加，下帧帧首撤销） ——
    this._applyDigPose();

    // —— 姿态看门狗：任何环节注入 NaN/爆位（截击点异常、骨骼链脏数据）时当帧复位，
    // 防止脏值沿缓动/插值链驻留累积成「炸虎」。枢轴每帧本就被底层 update 绝对重写，
    // 这里兜底的是组变换与枢轴脏值两类不自愈的残留 ——
    {
      const gp2 = this.group.position;
      if (!Number.isFinite(gp2.x + gp2.y + gp2.z)) {
        console.warn("[tiger] 组位置染 NaN，复位回巡游路径");
        const p0 = this.path.getPointAt(this.pathT ?? 0);
        gp2.set(p0.x, groundHeight(p0.x, p0.z), p0.z);
        this._hunt = null;
      }
      if (!Number.isFinite(this.group.rotation.x + this.group.rotation.y + this.group.rotation.z)) {
        console.warn("[tiger] 组旋转染 NaN，归零");
        this.group.rotation.set(0, this.group.rotation.y || 0, 0);
      }
      // 姿态残留兜底：枢轴旋转限幅 + 缩放复位（防"拉长/细柱"跨帧驻留）
      const ud0 = this.entity.userData;
      for (const leg of ud0.anatomyLegs ?? []) {
        leg.rotation.x = THREE.MathUtils.clamp(leg.rotation.x, -1.6, 1.6);
        if (leg.scale.x !== 1 || leg.scale.y !== 1 || leg.scale.z !== 1) leg.scale.set(1, 1, 1);
      }
      const hw = _wdogV ?? (_wdogV = new THREE.Vector3());
      this.entity.boneMap.get("Head")?.getWorldPosition(hw);
      const badBones = !Number.isFinite(hw.x + hw.y + hw.z) || hw.distanceTo(gp2) > 4.5;
      if (badBones) {
        console.warn("[tiger] 骨骼链爆位/NaN，复位枢轴重解");
        const ud = this.entity.userData;
        for (const leg of ud.anatomyLegs ?? []) { leg.rotation.set(0, 0, 0); leg.position.y = 0; }
        ud.update(0, time);                     // 底层 update 绝对重写全部枢轴
        ud.tigerV3?.drive(0, time);             // V3 IK 重解
        this._hunt = null;                      // 退出捕猎态：脏源多半在截击链
      }
    }

    // 虎头锁定猎物：身体未转足的偏角由颈/头骨补足（无论匍匐、奔跑、跃起；
    // 空擒转体/献获/思量除外——猎物已入爪口或已脱离追击）。
    // 增量记在 _aimApplied，下一帧首撤销，避免与驱动器插值叠加累积。
    if (trackPrey) {
      const dx = huntPrey.pos.x - gp.x, dz = huntPrey.pos.z - gp.z;
      const dy = huntPrey.pos.y - (gp.y + 1.0); // 猎物相对头高（≈1m）的仰角
      const yawErr = shortestAngle(this.group.rotation.y, Math.atan2(dx, dz));
      const pitchErr = Math.atan2(dy, Math.max(Math.hypot(dx, dz), 1e-3));
      // 颈用真颈枢轴（旧实现取 boneMap["Neck"] = 躯干 tiger-body → 整只虎被拧成麻花）
      const neck = this._neckPivot ?? null, head = this.entity.boneMap.get("Head");
      const ay = THREE.MathUtils.clamp(yawErr, -0.9, 0.9);
      // 俯仰增量非对称钳制（监工 g21「chin up」）：抬头（负值）限到 -0.16rad，
      // 追视空中猎物时不再把吻端翘上天；低头（正值）保留全量程，落点追踪不受影响。
      const ap = THREE.MathUtils.clamp(-pitchErr, -0.16, 0.55); // 骨局部绕 +X 正转为低头
      // 施加 + 解剖限位 + 按「实际生效量」记账（下帧帧首精确撤销，钳位不产生跨帧漂移）
      // 颈枢轴缺失时把颈的份额并给头骨（受 HEAD_YAW_LIMIT 钳制），绝不退回「拿躯干当颈」
      const nShare = neck ? 0.3 : 0, hShare = neck ? 0.7 : 1;
      this._aimApplied = this._applyHeadAim(neck, head, ay * nShare, ay * hShare, ap * (neck ? 0.7 : 1));
      this._gaze = null; // 重新锁定猎物：扑空追视作废
    } else if (this._gaze) {
      // 扑空追视：身体已定住，颈/头骨缓转盯向猎物飞走的方向——缓入(0→0.34)→定住→缓出(0.8→1)，
      // 增量同样记入 _aimApplied 由下一帧帧首撤销，不与步态驱动器插值累积。
      const G = this._gaze;
      G.t += dt;
      const k = THREE.MathUtils.clamp(G.t / Math.max(G.dur, 1e-3), 0, 1);
      const w = THREE.MathUtils.smoothstep(k, 0, 0.34) * (1 - THREE.MathUtils.smoothstep(k, 0.8, 1));
      const gdx = G.at.x - gp.x, gdz = G.at.z - gp.z;
      const gyaw = shortestAngle(this.group.rotation.y, Math.atan2(gdx, gdz));
      const gneck = this._neckPivot ?? null, ghead = this.entity.boneMap.get("Head");
      const gay = THREE.MathUtils.clamp(gyaw, -1.25, 1.25) * w;
      // 追视增量同样走「施加 + 解剖限位 + 实际量记账」：旧写法 head 单独可叠到 1.35+0.875≈2.2rad
      // 同样只用真颈枢轴；缺失时份额并给头骨，不再拧躯干
      const gnShare = gneck ? 0.3 : 0, ghShare = gneck ? 0.7 : 1;
      this._aimApplied = this._applyHeadAim(gneck, ghead, gay * gnShare, gay * ghShare, 0);
      if (G.t >= G.dur) this._gaze = null;
    }

    // 虎眼生理联动：驻足细缝、行走微张、咆哮怒目浑圆 + 照膜金光
    if (this._eyeUniforms) {
      const u = this._eyeUniforms;
      const tD = bioState === "ROAR" ? 0.85 : bioState === "SNEAK" ? 0.6 : bioState === "WALK" ? 0.3 : bioState === "SLEEP" ? 0.05 : 0.15;
      const tG = bioState === "ROAR" ? 1.8 : bioState === "SNEAK" ? 1.35 : 1.0;
      const k = Math.min(dt * 4, 1);
      u.uPupilDilate.value += (tD - u.uPupilDilate.value) * k;
      u.uGlowIntensity.value += (tG - u.uGlowIntensity.value) * k;
    }

    // 匍匐姿态完全由 FelineLocomotionController._stalk 自管（四肢小步快走 / 脊柱 S 扭 / 尾低垂扫摆），
    // 此处不再手动覆盖骨骼，避免打断尾与躯干的连贯动作。

    // —— 足迹：落地瞬间留印（步态相关相位 + 介质感知），5 米外消逝 ——
    this._rippleBudget = 2; // 涟漪限流：每帧最多 2 圈
    this._updatePrints(moving, locomotion);
    this._updateSurfaceFx(dt);

    // —— 领地气味标记：贴花淡去 + 粒子消散 ——
    this._updateMarks(dt);

    // —— 掩埋缓存：钉住被埋猎物 + 土屑粒子 + 贴花随 ttl 风化 ——
    this._updateCache(dt);

    // —— 尾：缠竹叠加（在驱动器默认摆动之上；传入运动量/时间做惯性门控与尾尖微抖） ——
    this._updateTailCurl(dt, grove, moving, time);

    // —— 尾：卧息蜷尾（尾绕体侧，压在缠竹/步态摆尾之上） ——
    this._applyRestTail();

    // —— 末帧姿态守卫（监工 g22）：本帧最后一手 ——
    // 放在所有叠加之后：瞄准·咬合·标记·缠竹·蜷尾都无法再覆盖归正结果。
    this._finalGuard(tickCtx, bioState);

    // —— 运行时姿态采样（监工 g23）：紧跟守卫之后取样，记录的就是本帧真正交给渲染的姿态。
    //    若此处 fwdY/rightY 仍在限外而截图仍翻头，说明写入者位于 tiger.update() 之外（渲染链/其它系统），
    //    采样里的 guard 计数与 preFwdY/fwdY 对照即可一眼定位。回滚：config.tiger.poseTrace=false。
    this._tracePose(tickCtx, bioState);
  }

  /** 足迹介质/步态感知是否启用（回滚点）：config.tiger.printMedia 优先，缺省读模块常量。 */
  _printMediaOn() {
    return (this.config?.tiger?.printMedia ?? TIGER_PRINT_MEDIA) !== false;
  }

  /** 足迹：四腿进入支撑期（爪落地）时在爪位留下印痕；距虎超 5 米即移除。
   *  ① 相位表随步态切换：walk/trot 用对角步序，gallop 用「后肢对先着地、前肢对随后」两簇；
   *  ② 飞扑腾空不落印，落地那一帧四爪同帧重印（更深更大）；
   *  ③ 印痕形态交给 _dropPrint 按介质决定（水面涟漪 / 湿泥深印带泥唇 / 岩石不落印）。
   *  回滚：TIGER_PRINT_MEDIA=false → 还原固定 walk/trot 相位表与逐帧撒印。 */
  _updatePrints(moving, locomotion) {
    const mediaOn = this._printMediaOn();
    const gaitKey = mediaOn && locomotion === "gallop" ? "gallop" : "walk";
    const phases = PRINT_PHASES[gaitKey];
    const SWING = 0.35;
    // 腾空判定：飞扑弧线把根节点抬离地表；腾空期四爪不撒印
    const gp = this.group.position;
    const airborne = mediaOn && gp.y > groundHeight(gp.x, gp.z) + 0.08;
    const wasAir = !!this._printAir;
    this._printAir = airborne;
    // 换步态表当帧只重同步相位，不落印（避免相位跳变误触一记假印）
    const resync = this._printGait !== gaitKey;
    this._printGait = gaitKey;
    for (let i = 0; i < PRINT_FEET.length; i++) {
      const p = ((this._gaitCyc + phases[i]) % 1 + 1) % 1;
      const prev = this._prevPhases[i];
      // 摆动期→支撑期的沿 = 落地
      if (!resync && !airborne && moving > 0.3 && prev < SWING && p >= SWING) {
        this._dropPrint(PRINT_FEET[i]);
      }
      this._prevPhases[i] = p;
    }
    // 落地重印：腾空结束的那一帧四爪同帧落印（奔跃/飞扑的触地冲击）
    if (wasAir && !airborne) {
      for (const b of PRINT_FEET) this._dropPrint(b, { deep: true });
    }
    // 消逝：距虎 5 米外移除
    const tp = this.group.position;
    for (let i = this._prints.length - 1; i >= 0; i--) {
      const pr = this._prints[i];
      if (pr.position.distanceTo(tp) > 5) this._retirePrint(i);
    }
  }

  /** 单枚印痕：先采样介质——岩石碰撞圈内直接不落印；涉水改生成涟漪+水花；
   *  湿泥出深印并挤出一圈泥唇；干土沿用常规灰印。
   *  尺寸随 _speedCur 缩放（0.85~1.25），朝向取足部世界四元数在 XZ 平面的投影 yaw。 */
  _dropPrint(boneName, opts = {}) {
    const foot = this.entity.boneMap.get(boneName);
    if (!foot) return;
    const w = new THREE.Vector3();
    foot.getWorldPosition(w);
    if (!Number.isFinite(w.x + w.z)) return;
    const gy = groundHeight(w.x, w.z);
    if (!Number.isFinite(gy)) return;
    const mediaOn = this._printMediaOn();
    const medium = mediaOn ? this._mediumAt(w.x, w.z, gy) : "dry";
    if (medium === "rock") return; // 岩石碰撞圈内：不留浮空脏印
    // 尺寸随速度缩放：慢步 0.85 → 爆发 1.25；落地重印再放大 1.18
    const k = mediaOn
      ? THREE.MathUtils.clamp(0.85 + Math.max(this._speedCur, 0) * 0.12, 0.85, 1.25) * (opts.deep ? 1.18 : 1)
      : 1;
    if (medium === "water") {
      // 涉水：水面荡开涟漪 + 溅起水花，不留灰印（涟漪每帧限流 ≤2）
      const surf = this._waterSurfaceAt(w.x, w.z, gy);
      if (this._rippleBudget > 0) {
        this._rippleBudget--;
        this._spawnRipple(w.x, surf + 0.02, w.z, k);
        this._spawnSplash(w.x, surf + 0.06, w.z, 3 + Math.floor(Math.random() * 3));
      }
      return;
    }
    const wet = medium === "mud";
    const yaw = mediaOn ? this._footYaw(foot) : this.group.rotation.y;
    const base = 0.085 * k * (wet ? 1.15 : 1);
    const geo = new THREE.CircleGeometry(base, 10);
    geo.scale(0.85, 1.35, 1); // 椭圆爪印
    const mat = new THREE.MeshBasicMaterial({
      color: wet ? 0x3a2a19 : 0x5a5348,
      transparent: true,
      opacity: wet ? 0.6 : 0.42,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -yaw; // 顺足部朝向（世界四元数投影到 XZ）
    m.position.set(w.x, gy + (wet ? 0.012 : 0.015), w.z);
    m.renderOrder = 1;
    this._printGroup.add(m);
    this._prints.push(m);
    if (wet) {
      // 湿泥：挤出泥唇——压扁圆环贴在印痕外缘，形成隆起的泥边
      const lip = new THREE.Mesh(
        new THREE.TorusGeometry(base * 1.04, 0.02, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0x2b1e11, transparent: true, opacity: 0.62, depthWrite: false }),
      );
      lip.rotation.x = -Math.PI / 2;
      lip.rotation.z = -yaw;
      lip.scale.set(0.85, 1.35, 0.55); // 局部 z → 世界 y：把管径压扁成贴地泥边
      lip.position.set(w.x, gy + 0.014, w.z);
      lip.renderOrder = 1;
      m.userData.lip = lip;
      this._printGroup.add(lip);
    }
    // 上限 60 枚，先进先出
    while (this._prints.length > 60) this._retirePrint(0);
  }

  /** 回收一枚印痕（含湿泥泥唇）：移出场景并释放几何/材质。 */
  _retirePrint(i) {
    const pr = this._prints[i];
    if (!pr) return;
    this._printGroup.remove(pr);
    pr.geometry.dispose();
    pr.material.dispose();
    const lip = pr.userData?.lip;
    if (lip) {
      this._printGroup.remove(lip);
      lip.geometry.dispose();
      lip.material.dispose();
    }
    this._prints.splice(i, 1);
  }

  /** 足部朝向 yaw：足部 Object3D 世界四元数的 +Z 轴投影到 XZ 平面求 atan2。
   *  腿摆过 90°（水平投影退化）时退回躯干朝向，避免爪印突然掉头 180°。 */
  _footYaw(foot) {
    foot.getWorldQuaternion(_printQ);
    _printV.set(0, 0, 1).applyQuaternion(_printQ);
    const hl = Math.hypot(_printV.x, _printV.z);
    if (hl < 0.25) return this.group.rotation.y;
    return Math.atan2(_printV.x, _printV.z);
  }

  /** 介质采样：岩石碰撞圈内 → "rock"（不落印）；涧道内且爪位在水面之下 → "water"；
   *  湿度场 >0.6 → "mud"；其余 "dry"。
   *  回滚：把首行改成 `return "dry";` 即还原旧「一律灰椭圆干印」。 */
  _mediumAt(x, z, gy) {
    if (!this._printMediaOn()) return "dry";
    const rocks = this.obstacles;
    if (rocks?.length) {
      for (const r of rocks) {
        const dx = x - r.x, dz = z - r.z;
        const rr = (r.r ?? 0) + 0.12;
        if (dx * dx + dz * dz < rr * rr) return "rock";
      }
    }
    const q = streamQuery(x, z);
    const halfW = q?.halfW ?? 0;
    if (q && Number.isFinite(q.d) && q.d <= halfW + 0.25) {
      const bed = Number.isFinite(gy) ? gy : groundHeight(x, z);
      if (Number.isFinite(bed)) {
        const surf = this._waterSurfaceAt(x, z, bed);
        if (bed <= surf + 0.05) return "water"; // 爪位与水面高度差 <0.05（或没于水面）→ 涉水
      }
    }
    return this._moistureAt(x, z) > 0.6 ? "mud" : "dry";
  }

  /** 湿度场 0~1：离涧岸越近越湿（近水带），叠加大尺度渗水斑块与细粒噪声，
   *  让湿泥呈片状分布而不是一圈均匀环带。 */
  _moistureAt(x, z) {
    const q = streamQuery(x, z);
    const bank = q ? Math.max((q.d ?? 40) - (q.halfW ?? 0), 0) : 40;
    const near = THREE.MathUtils.clamp(1 - bank / 5, 0, 1);
    const grain = Math.sin(x * 2.9 + z * 1.7) * 0.5 + 0.5;      // 细粒斑块
    const patch = Math.sin(x * 0.43 + 1.7) * Math.sin(z * 0.37 - 0.6); // 大尺度渗水斑
    const seep = patch > 0.7 ? ((patch - 0.7) / 0.3) * 0.72 : 0;
    return THREE.MathUtils.clamp(Math.max(near * (0.78 + 0.34 * grain), seep), 0, 1);
  }

  /** 水面高度近似：沿 8 方位在「岸外」采样地面高度取最低者（水面不会高于最低溢流口），
   *  采样点全在水里时加大半径重试；结果钳到 [涧底+0.02, 涧底+1.1] 并按 0.5m 格缓存。 */
  _waterSurfaceAt(x, z, bed) {
    const cache = this._waterCache ?? (this._waterCache = new Map());
    const key = Math.round(x * 2) * 4093 + Math.round(z * 2) * 9241;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const q = streamQuery(x, z);
    const halfW = Math.max(q?.halfW ?? 1.2, 0.5);
    let low = Infinity;
    for (const extra of [0.7, 2.6]) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const px = x + Math.sin(a) * (halfW + extra);
        const pz = z + Math.cos(a) * (halfW + extra);
        const pq = streamQuery(px, pz);
        if (pq && pq.d < pq.halfW) continue; // 采样点仍在水里：跳过
        const gy = groundHeight(px, pz);
        if (Number.isFinite(gy)) low = Math.min(low, gy);
      }
      if (Number.isFinite(low)) break;
    }
    const base = Number.isFinite(bed) ? bed : 0;
    const surf = THREE.MathUtils.clamp(
      Number.isFinite(low) ? low : base + 0.08, base + 0.02, base + 1.1);
    cache.set(key, surf);
    if (cache.size > 128) cache.delete(cache.keys().next().value);
    return surf;
  }

  /** 涉水涟漪：共用环形几何，逐枚生成材质；半径扩散 + 透明度衰减，寿命结束即回收。 */
  _spawnRipple(x, y, z, k) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xcfe9f5, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(this._rippleGeo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(0.16 * k);
    m.renderOrder = 2;
    m.userData = { life: 1.1, maxLife: 1.1, r0: 0.16 * k, r1: 0.78 * k };
    this._rippleGroup.add(m);
    this._ripples.push(m);
    while (this._ripples.length > 24) this._retireRipple(0);
  }

  _retireRipple(i) {
    const m = this._ripples[i];
    if (!m) return;
    this._rippleGroup.remove(m);
    m.material.dispose(); // 环形几何为池内共用，不在此 dispose
    this._ripples.splice(i, 1);
  }

  /** 水花：3~5 点溅起（Points，重力回落），与气味溅射粒子同一套消散逻辑。 */
  _spawnSplash(x, y, z, n) {
    const positions = new Float32Array(n * 3);
    const vels = [];
    for (let i = 0; i < n; i++) {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const sp = 0.5 + Math.random() * 0.7;
      vels.push(new THREE.Vector3(
        Math.sin(a) * sp * 0.55, 1.1 + Math.random() * 0.9, Math.cos(a) * sp * 0.55));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8f0fb, size: 0.075, transparent: true, opacity: 0.9, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.userData = { vels, life: 0.62, maxLife: 0.62 };
    this._rippleGroup.add(pts);
    this._splashes.push(pts);
  }

  /** 水面特效推进：涟漪环扩散淡出、水花受重力回落消散。 */
  _updateSurfaceFx(dt) {
    for (let i = this._ripples.length - 1; i >= 0; i--) {
      const m = this._ripples[i];
      const ud = m.userData;
      ud.life -= dt;
      const t = 1 - THREE.MathUtils.clamp(ud.life / ud.maxLife, 0, 1);
      m.scale.setScalar(THREE.MathUtils.lerp(ud.r0, ud.r1, t));
      const fade = 1 - t;
      m.material.opacity = 0.55 * fade * fade;
      if (ud.life <= 0) this._retireRipple(i);
    }
    for (let i = this._splashes.length - 1; i >= 0; i--) {
      const p = this._splashes[i];
      const ud = p.userData;
      ud.life -= dt;
      const attr = p.geometry.attributes.position;
      for (let k = 0; k < ud.vels.length; k++) {
        const v = ud.vels[k];
        v.y -= 5.2 * dt; // 重力
        attr.setX(k, attr.getX(k) + v.x * dt);
        attr.setY(k, attr.getY(k) + v.y * dt);
        attr.setZ(k, attr.getZ(k) + v.z * dt);
      }
      attr.needsUpdate = true;
      p.material.opacity = 0.9 * Math.max(ud.life / ud.maxLife, 0);
      if (ud.life <= 0) {
        this._rippleGroup.remove(p);
        p.geometry.dispose();
        p.material.dispose();
        this._splashes.splice(i, 1);
      }
    }
  }

  // ==================== 猎物掩埋缓存与回取取食（issue tiger-habit-7） ====================
  // 野生虎吃不完的猎物会用落叶苔藓覆盖掩埋（caching），数小时到数日后回取。旧实现 carry 段
  // 唯一出路是「献给母亲」，_mother 为空就把 _hunt 置 null——猎物对象还挂在场景里却被行为层
  // 抛弃，玩家眼里就是「扑到的鸡不见了」。这里补上 caching 与回取取食，让捕猎有能量闭环。
  // 回滚：config.tiger.cacheEnabled = false（或改模块常量 TIGER_CACHE_ENABLED）。

  /** 掩埋缓存是否启用（回滚点）：config.tiger.cacheEnabled 优先，缺省读模块常量。 */
  _cacheOn() {
    return (this.config?.tiger?.cacheEnabled ?? TIGER_CACHE_ENABLED) !== false;
  }

  /** 折线最近距离（米）：埋藏点评分里「离径距离」项的输入。 */
  _nearestToSamples(arr, x, z) {
    let min = Infinity;
    for (let i = 0; i < arr.length; i += 2) {
      const d = (arr[i] - x) ** 2 + (arr[i + 1] - z) ** 2;
      if (d < min) min = d;
    }
    return Math.sqrt(min);
  }

  /** 埋藏点选址：虎周围 cacheRadius(默认 12m) 内撒候选点，
   *  score = 遮蔽度(竹根/大石后)×0.6 + 离径距离×0.4 − 极小近距偏好；跳过水面与非法地表。
   *  限半径 12m 内是为了与 _syncPathT/巡逻共存：虎不会为埋一只鸡绕远路卡住。 */
  _pickCacheSpot(gp) {
    const tc = this.config.tiger ?? {};
    const maxR = THREE.MathUtils.clamp(tc.cacheRadius ?? 12, 3, 20);
    const minR = 2.2;
    const samples = [];
    for (let i = 0; i <= 24; i++) {
      const p = this.path.getPointAt(Math.min(i / 24, 1));
      samples.push(p.x, p.z);
    }
    let best = null, bs = -Infinity;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + Math.random() * 0.35;
      const r = minR + Math.random() * (maxR - minR);
      const x = gp.x + Math.sin(a) * r;
      const z = gp.z + Math.cos(a) * r;
      const q = streamQuery(x, z);
      if (q && Number.isFinite(q.d) && q.d <= (q.halfW ?? 0) + 0.6) continue; // 不埋进溪水里
      const y = groundHeight(x, z);
      if (!Number.isFinite(y)) continue;
      let cover = 0;
      const grove = this._grove;
      if (grove && typeof grove.nearestTo === "function") {
        _coverV.set(x, y, z);
        const hit = grove.nearestTo(_coverV, 3.2);
        if (hit) cover = THREE.MathUtils.clamp(1 - hit.dist / 3.2, 0, 1);
      }
      const rocks = this.obstacles;
      if (rocks?.length) {
        for (const rk of rocks) {
          const d = Math.hypot(x - rk.x, z - rk.z) - (rk.r ?? 0);
          if (d < 2.4) cover = Math.max(cover, THREE.MathUtils.clamp(1 - Math.max(d, 0) / 2.4, 0, 1) * 0.92);
        }
      }
      const pd = this._nearestToSamples(samples, x, z);
      const s = cover * 0.6 + THREE.MathUtils.clamp(pd / 6, 0, 1) * 0.4 - r * 0.012;
      if (s > bs) { bs = s; best = new THREE.Vector3(x, y, z); }
    }
    if (!best) {
      // 候选全被水面/非法地表吃掉：退到身前 3m，至少让掩埋行为发生（猎物仍不被抛弃）
      const a = this.group.rotation.y;
      const x = gp.x + Math.sin(a) * 3, z = gp.z + Math.cos(a) * 3;
      const y = groundHeight(x, z);
      best = new THREE.Vector3(x, Number.isFinite(y) ? y : gp.y, z);
    }
    return best;
  }

  /** 土屑粒子：刨掘时从埋藏点溅起（重力回落，与气味溅射同一套消散逻辑）。 */
  _spawnSoil(pos, n) {
    const count = Math.max(1, n | 0);
    const positions = new Float32Array(count * 3);
    const vels = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x + (Math.random() - 0.5) * 0.34;
      positions[i * 3 + 1] = pos.y + 0.05;
      positions[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.34;
      const a = Math.random() * Math.PI * 2;
      const sp = 0.35 + Math.random() * 0.7;
      vels.push(new THREE.Vector3(
        Math.sin(a) * sp * 0.6, 0.85 + Math.random() * 1.15, Math.cos(a) * sp * 0.6));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x4b3620, size: 0.075, transparent: true, opacity: 0.9, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.userData = { vels, life: 0.72, maxLife: 0.72 };
    this._cacheGroup.add(pts);
    this._cacheFx.push(pts);
    while (this._cacheFx.length > 26) this._retireSoil(0);
  }

  _retireSoil(i) {
    const p = this._cacheFx[i];
    if (!p) return;
    this._cacheGroup.remove(p);
    p.geometry.dispose();
    p.material.dispose();
    this._cacheFx.splice(i, 1);
  }

  /** 新翻土贴花：深色圆斑 + 隆起土堆 + 散落落叶覆盖；返回可回收部件数组。 */
  _makeCacheDecal(pos) {
    const parts = [];
    const patch = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 20),
      new THREE.MeshBasicMaterial({ color: 0x2b1d10, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = Math.random() * Math.PI * 2;
    patch.position.set(pos.x, pos.y + 0.022, pos.z);
    patch.renderOrder = 2;
    patch.userData = { baseOpacity: 0.8 };
    this._cacheGroup.add(patch);
    parts.push(patch);

    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 14, 9),
      new THREE.MeshBasicMaterial({ color: 0x3d2b17, transparent: true, opacity: 0.96, depthWrite: true }),
    );
    mound.scale.set(1.2, 0.34, 1.2);
    mound.position.set(pos.x, pos.y + 0.01, pos.z);
    mound.renderOrder = 1;
    mound.userData = { baseOpacity: 0.96 };
    this._cacheGroup.add(mound);
    parts.push(mound);

    const leafCols = [0x7d5f24, 0x8d6c2c, 0x6a4d1d];
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.16 + Math.random() * 0.56;
      const leaf = new THREE.Mesh(
        new THREE.CircleGeometry(0.07 + Math.random() * 0.05, 6),
        new THREE.MeshBasicMaterial({
          color: leafCols[i % leafCols.length], transparent: true, opacity: 0.88, depthWrite: false,
        }),
      );
      leaf.geometry.scale(1, 0.55, 1); // 圆片压成叶片状椭圆
      leaf.rotation.x = -Math.PI / 2;
      leaf.rotation.z = Math.random() * Math.PI * 2;
      leaf.position.set(pos.x + Math.sin(a) * r, pos.y + 0.036, pos.z + Math.cos(a) * r);
      leaf.renderOrder = 3;
      leaf.userData = { baseOpacity: 0.88 };
      this._cacheGroup.add(leaf);
      parts.push(leaf);
    }
    return parts;
  }

  /** 落葬：猎物交回场景、沉到 groundHeight-sink，生成新翻土贴花，写入 _cache 账本。 */
  _commitCache(pos, prey) {
    if (!prey) return;
    const p = new THREE.Vector3(pos.x, groundHeight(pos.x, pos.z), pos.z);
    if (!Number.isFinite(p.y)) p.y = this.group.position.y;
    const ttl = Math.max(this.config.tiger?.cacheTtl ?? 120, 1);
    const sink = this.config.tiger?.cacheSink ?? 0.18;
    // 猎物从虎口脱离、落到埋藏点并沉入土中——不再被行为层一扔了之
    prey._dropAt?.(this.scene, p);
    const g = prey.group;
    if (g) {
      g.visible = true;
      g.scale.setScalar(1);
      g.position.set(p.x, p.y - sink, p.z);
    }
    if (prey.pos?.copy) prey.pos.copy(g ? g.position : p);
    const parts = this._makeCacheDecal(p);
    this._spawnSoil(p, 14);
    this._cache = { pos: p, prey, sink, parts, ttl, maxTtl: ttl };
    this._forage = null;
    this._forageCd = 6 + Math.random() * 5;
    this._logCache("bury", prey, "掩埋完成");
  }

  /** 每帧：钉住被埋猎物（不被它自己的状态机拖走）、推进土屑粒子、ttl 风化与到期清理。 */
  _updateCache(dt) {
    const C = this._cache;
    if (C) {
      if (!this._forage && C.prey?.group) {
        const g = C.prey.group;
        g.visible = true;
        g.position.set(C.pos.x, C.pos.y - C.sink, C.pos.z);
        if (C.prey.pos?.copy) C.prey.pos.copy(g.position);
      }
      C.ttl -= dt;
      const fade = THREE.MathUtils.clamp(C.ttl / 25, 0, 1); // 到期前 25s 贴花开始风化
      for (const part of C.parts) {
        part.material.opacity = (part.userData?.baseOpacity ?? 0.8) * fade;
      }
      if (C.ttl <= 0) this._clearCache(false);
    }
    for (let i = this._cacheFx.length - 1; i >= 0; i--) {
      const p = this._cacheFx[i];
      const ud = p.userData;
      ud.life -= dt;
      const attr = p.geometry.attributes.position;
      for (let k = 0; k < ud.vels.length; k++) {
        const v = ud.vels[k];
        v.y -= 4.6 * dt; // 重力
        attr.setX(k, attr.getX(k) + v.x * dt);
        attr.setY(k, attr.getY(k) + v.y * dt);
        attr.setZ(k, attr.getZ(k) + v.z * dt);
      }
      attr.needsUpdate = true;
      p.material.opacity = 0.9 * Math.max(ud.life / ud.maxLife, 0);
      if (ud.life <= 0) this._retireSoil(i);
    }
  }

  /** 回取取食状态机：walk → uncover → eat。
   *  触发：每 cacheForageInterval(8s) 掷一次签，概率 = 0.22 + 0.78×(1 - ttl/maxTtl)，
   *  埋得越久越想吃（与诊断卡 (1-ttl/120) 同向，另设下限保证一定回取得到）。
   *  扒土 1.6s（前肢刨掘 + 土屑）→ 猎物浮回地面 → 撕咬 3s（头骨咬合 + prey.scale 递减）→ 清贴花。 */
  _forageStep(dt, baseSpeed, huntCtl) {
    const C = this._cache;
    if (!C || huntCtl || !this._cacheOn()) return null;
    if ((this._with ?? 0) > 0) return null; // 正与母亲相伴：不打断
    const tc = this.config.tiger ?? {};
    const gp = this.group.position;

    if (this._forage) {
      const F = this._forage;
      F.t += dt;
      const dx = C.pos.x - gp.x, dz = C.pos.z - gp.z;
      const dist = Math.hypot(dx, dz);
      if (F.stage === "walk") {
        if (dist > (tc.cacheArriveDist ?? 1.1)) {
          return { label: "回取", stage: "forage", targetSpeed: baseSpeed * 0.8, bioState: "WALK", walkTo: C.pos };
        }
        F.stage = "uncover"; F.t = 0;
        this._syncPathT(gp); // 抵埋藏点：巡游相位对齐，取食后续走不瞬移
        this._logCache("uncover", C.prey, "回到埋藏点");
      }
      if (F.stage === "uncover") {
        const dur = tc.cacheUncoverDuration ?? 1.6;
        this._dig = { t: F.t, rate: 12, bite: 0, legAmp: 0.62 };
        this._soilCd -= dt;
        if (this._soilCd <= 0) { this._soilCd = 0.17; this._spawnSoil(C.pos, 4); }
        if (F.t >= dur) {
          // 扒开浮土：猎物从土里翻出来，摆回头前地面
          F.stage = "eat"; F.t = 0;
          const g = C.prey?.group;
          if (g) {
            g.visible = true;
            g.scale.setScalar(1);
            g.position.set(C.pos.x, C.pos.y + 0.04, C.pos.z);
            if (C.prey.pos?.copy) C.prey.pos.copy(g.position);
          }
        }
        return { label: "扒土", stage: "forage", targetSpeed: 0, bioState: "IDLE", locked: true, still: true, walkTo: C.pos, crouch: 0.62 };
      }
      if (F.stage === "eat") {
        const dur = tc.cacheEatDuration ?? 3.0;
        const k = THREE.MathUtils.clamp(F.t / dur, 0, 1);
        // 撕咬：头骨上下咬合（_applyDigPose 消费 bite）+ 猎物体积递减
        this._dig = { t: F.t, rate: 9.5, bite: 0.34 + 0.3 * Math.abs(Math.sin(F.t * 8)), legAmp: 0.22 };
        const g = C.prey?.group;
        if (g) g.scale.setScalar(THREE.MathUtils.lerp(1, 0.1, k));
        if (F.t >= dur) {
          this._clearCache(true);
          this._pauseTimer = Math.max(this._pauseTimer ?? 0, 3); // 吃饱先走一段，不立刻又驻足
          return null;
        }
        return { label: "取食", stage: "forage", targetSpeed: 0, bioState: "IDLE", locked: true, still: true, walkTo: C.pos, crouch: 0.5 };
      }
      return null;
    }

    this._forageCd = Math.max(0, (this._forageCd ?? 0) - dt);
    if (this._forageCd > 0) return null;
    this._forageCd = tc.cacheForageInterval ?? 8;
    const urgency = THREE.MathUtils.clamp(1 - C.ttl / Math.max(C.maxTtl, 1), 0, 1);
    const p = THREE.MathUtils.clamp((tc.cacheForageProb ?? 0.22) + 0.78 * urgency, 0, 1);
    if (Math.random() >= p) return null;
    this._forage = { stage: "walk", t: 0 };
    return { label: "回取", stage: "forage", targetSpeed: baseSpeed * 0.8, bioState: "WALK", walkTo: C.pos };
  }

  /** 刨掘/咬合姿态：前肢交替 ±legAmp（掩埋 0.7 / 扒土 0.62 / 撕咬 0.22）+ 头骨上下咬合。
   *  走 _poseLegOff 记账（下帧 undoPose 自动撤销），TIGER_POSE_ACCOUNTING=false 时退化为绝对赋值，
   *  两条路径都不会跨帧累积成「鬼畜刨地」。 */
  _applyDigPose() {
    const D = this._dig;
    if (!D) return;
    const w = THREE.MathUtils.clamp(D.w ?? 1, 0, 1);
    const amp = THREE.MathUtils.clamp(D.legAmp ?? 0.7, 0, POSE_LIMIT.leg);
    const legs = this.entity.userData.anatomyLegs;
    const legOff = this.entity.userData._poseLegOff;
    if (legs?.length) {
      const s = Math.sin(D.t * (D.rate ?? 13));
      for (let i = 0; i < 2 && i < legs.length; i++) {
        const add = THREE.MathUtils.clamp(s * (i === 0 ? 1 : -1) * amp * w, -POSE_LIMIT.leg, POSE_LIMIT.leg);
        if (TIGER_POSE_ACCOUNTING && legOff) { legs[i].rotation.x += add; legOff[i] += add; }
        else legs[i].rotation.x = add;
      }
    }
    const bite = THREE.MathUtils.clamp(D.bite ?? 0, 0, 0.9) * w;
    if (bite > 0.002) {
      const head = this.entity.boneMap.get("Head");
      if (head) {
        head.rotation.x += bite; // 骨局部绕 +X 正转为低头：咬合
        this._biteApplied = { head, hx: bite };
      }
    }
  }

  /** 清除缓存：猎物离场（tiger.js 以 group.visible 判定可猎性）、贴花回收、能量回补。 */
  _clearCache(eaten) {
    const C = this._cache;
    if (!C) return;
    const prey = C.prey;
    const g = prey?.group;
    if (g) {
      g.visible = false;
      g.scale.setScalar(1);
      if (prey.pos?.copy) prey.pos.copy(g.position);
    }
    for (const part of C.parts) {
      this._cacheGroup.remove(part);
      part.geometry.dispose();
      part.material.dispose();
    }
    this._cache = null;
    this._forage = null;
    this._forageCd = 8 + Math.random() * 8;
    if (eaten) {
      this._energy = THREE.MathUtils.clamp((this._energy ?? 0.7) + 0.3, 0, 1); // 取食回补体力
      this._lastCache = { eaten: true, at: performance.now() };
      this._logCache("eat", prey, "取食完毕");
    }
  }

  /** 事件志（与 _logHunt 同构）：掩埋/扒土/取食的旁白素材。 */
  _logCache(kind, prey, note) {
    const name = prey?.opts?.name || prey?.name || "锦鸡";
    const text = kind === "bury"
      ? `母亲不在近旁，斑阑叼着${name}走到竹根下，前爪飞快刨土把它埋住，地上只留一片新翻的土`
      : kind === "uncover"
        ? `斑阑绕回先前埋过${name}的地方，伏低前爪扒开浮土`
        : `斑阑低头撕咬${name}，就着那片新翻的土把猎物吃了个干净`;
    this._cacheLog = { kind, prey: name, note, text, at: performance.now() };
    this.mind?.signal?.(`cache-${kind}`, { kind, prey: name, note, text }, 300);
  }

  // ==================== 卧息行为链（issue tiger-habit-4） ====================
  // 猫科日均休息 16~18h、其中大量浅睡，且会挑高视点/背风/近水源的卧点，
  // 睡前压窝蜷紧、睡醒伸懒腰。旧实现只有「驻足」站着发呆，虎永远在「工作」。
  // 回滚：config.tiger.restEnabled = false（或改模块常量 TIGER_REST_ENABLED）。

  /** 当前小时（0~24）：读得到引擎注入的时钟就用它判「偏午」，读不到返回 null 走兜底计时。 */
  _readHour() {
    const c = this.config ?? {};
    const h = c.clock?.hour ?? c.world?.hour ?? c.time?.hour ?? c.hour ?? this._hour;
    return typeof h === "number" && Number.isFinite(h) ? ((h % 24) + 24) % 24 : null;
  }

  /** 风向（度）：优先读引擎注入的天气，读不到用场景默认 135°（与快照气候一致）。 */
  _readWindDir() {
    const c = this.config ?? {};
    const w = c.weather?.windDir ?? c.world?.weather?.windDir ?? c.ecology?.windDir;
    return typeof w === "number" && Number.isFinite(w) ? w : 135;
  }

  /** 偏午判定：读得到时钟 → 11:00~16:30 卧息窗口；读不到 → 用兜底计时保证行为链一定出现。 */
  _isMidday(rcfg) {
    const h = this._readHour();
    if (h !== null) return h >= 11 && h <= 16.5;
    return (this._restFallback ?? 0) >= (rcfg.restFallbackInterval ?? 95);
  }

  /** 背风打分：上风向 5m/10m 处地势越高，该点越处于背风窝（0~1）。 */
  _leeScore(p, y0, windDir) {
    const wr = (windDir * Math.PI) / 180;
    const wx = Math.sin(wr), wz = Math.cos(wr);
    let block = 0;
    for (const d of [5, 10]) {
      const uy = groundHeight(p.x + wx * d, p.z + wz * d);
      if (Number.isFinite(uy)) block = Math.max(block, THREE.MathUtils.clamp((uy - y0) / 1.8, 0, 1));
    }
    return block;
  }

  /** 卧点选址：对领地锚点打分 = 0.5·高视点 + 0.3·视野(离涧岸开阔度) + 0.2·背风，
   *  再减一个极小的近距偏好项，避免为几分横穿整个领地走个没完。 */
  _pickRestSpot() {
    const pts = this.anchorPoints;
    const gp = this.group.position;
    if (!pts?.length) return null;
    const wind = this._readWindDir();
    let best = null, bs = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const y = groundHeight(p.x, p.z);
      if (!Number.isFinite(y)) continue;
      const q = streamQuery(p.x, p.z);
      const bank = Math.max((q?.d ?? 40) - (q?.halfW ?? 0), 0);      // 离涧岸距离（近水源但不上滩）
      const height = THREE.MathUtils.clamp((y + 1.0) / 3.0, 0, 1);   // 高视点
      const view = THREE.MathUtils.clamp((bank - 4) / 20, 0, 1);     // 视野开阔度
      const lee = this._leeScore(p, y, wind);                        // 背风窝
      const near = Math.hypot(p.x - gp.x, p.z - gp.z);
      const s = 0.5 * height + 0.3 * view + 0.2 * lee - 0.004 * near;
      if (s > bs) { bs = s; best = { idx: i, pos: new THREE.Vector3(p.x, y, p.z), score: s }; }
    }
    return best;
  }

  /** 卧息入口：触发 → 选址 → 走向卧点；已在卧息则推进子阶段，捕猎/近身母亲即起身。
   *  触发：!huntArmed && 累计移动 > 40m && (时段偏午 || _energy < 0.35)。
   *  时长与捕猎能量耦合：体力越低卧得越久（durScale 1.0×满体力 → 2.2×力竭）。 */
  _restStep(dt, baseSpeed, huntCtl) {
    const rcfg = this.config.tiger ?? {};
    if ((rcfg.restEnabled ?? TIGER_REST_ENABLED) === false) return null; // 回滚点
    const gp = this.group.position;

    if (this._rest) {
      const R = this._rest;
      if (huntCtl) { this._endRest("hunt"); return null; } // 捕猎优先，卧息让位
      const m = this._mother;
      if (m?.group && m.group.visible !== false) {
        const md = Math.hypot(m.group.position.x - gp.x, m.group.position.z - gp.z);
        if (md < (rcfg.restMotherWake ?? 3.0)) { this._endRest("mother"); return null; }
      }
      return this._restPhaseStep(dt, baseSpeed);
    }

    this._restCd = Math.max(0, (this._restCd ?? 25) - dt);
    // huntCtl 位同时承载「回取取食」：有缓存要回食时卧息让位（issue tiger-habit-7）
    if (this._restCd > 0 || this.huntArmed || this._mark || huntCtl) return null;
    if ((this._distWalked ?? 0) < (rcfg.restMoveThreshold ?? 40)) return null;
    const tired = (this._energy ?? 1) < (rcfg.restEnergy ?? 0.35);
    if (!tired && !this._isMidday(rcfg)) return null;
    const mom = this._mother;
    if (mom?.group && mom.group.visible !== false) {
      const md = Math.hypot(mom.group.position.x - gp.x, mom.group.position.z - gp.z);
      if (md < (rcfg.restMotherMin ?? 6)) return null; // 母亲近身时不卧
    }
    const spot = this._pickRestSpot();
    if (!spot) return null;
    const e = THREE.MathUtils.clamp(this._energy ?? 0.72, 0, 1);
    this._rest = {
      stage: "walk", pi: 0, t: 0, spot,
      durScale: THREE.MathUtils.clamp(1 + (1 - e) * 1.2, 1, 2.2),
      applied: { drop: 0, roll: 0, pitch: 0, headPitch: 0, fold: [0, 0, 0, 0] },
      tailSide: Math.random() < 0.5 ? 1 : -1,
      earCd: 1.2 + Math.random() * 2, earTwitch: 0,
      reason: tired ? "tired" : "midday", energy: e,
    };
    this._restClock = 0;
    this._syncPathT(gp); // 巡游相位对齐到当前位置，起身续走不瞬移
    return { label: "选卧点", stage: "walk", targetSpeed: baseSpeed * 0.85, bioState: "WALK", walkTo: spot.pos };
  }

  /** 卧息子阶段推进：walk → sit → lie → curl → doze → stretch → 起身。
   *  每帧把 applied 姿态向当前阶段目标缓动（阶段间不跳变），产出喂给 actor.tick 的 rest 叠加描述。 */
  _restPhaseStep(dt, baseSpeed) {
    const R = this._rest;
    const rcfg = this.config.tiger ?? {};
    const gp = this.group.position;
    R.t += dt;

    if (R.stage === "walk") {
      const sp = R.spot.pos;
      const dist = Math.hypot(sp.x - gp.x, sp.z - gp.z);
      if (R.t > (rcfg.restWalkTimeout ?? 45)) { this._endRest("timeout"); return null; }
      if (dist > (rcfg.restArriveDist ?? 1.1)) {
        return { label: "选卧点", stage: "walk", targetSpeed: baseSpeed * 0.85, bioState: "WALK", walkTo: sp };
      }
      R.stage = "pose"; R.pi = 0; R.t = 0; // 抵卧点：转入卧息子阶段链
      this._syncPathT(gp);
    }

    const chain = TIGER_REST_CHAIN;
    let ph = chain[R.pi];
    let dur = ph.dur * R.durScale;
    while (R.t >= dur) {
      R.t -= dur;
      R.pi += 1;
      if (R.pi >= chain.length) { this._endRest("done"); return null; }
      ph = chain[R.pi];
      dur = ph.dur * R.durScale;
    }

    // 阶段间姿态缓动：坐→卧→蜷→伸展连续过渡，不跳变
    const target = ph.pose, A = R.applied;
    const k = Math.min(dt * 2.4, 1);
    A.drop = THREE.MathUtils.lerp(A.drop, target.drop ?? 0, k);
    A.roll = THREE.MathUtils.lerp(A.roll, target.roll ?? 0, k);
    A.pitch = THREE.MathUtils.lerp(A.pitch, target.pitch ?? 0, k);
    A.headPitch = THREE.MathUtils.lerp(A.headPitch, target.headPitch ?? 0, k);
    for (let i = 0; i < 4; i++) A.fold[i] = THREE.MathUtils.lerp(A.fold[i] ?? 0, target.fold?.[i] ?? 0, k);

    // 混入权重：首阶段淡入（从站姿过渡下去），末阶段淡出（起身站起）
    let w = 1;
    if (R.pi === 0) w = THREE.MathUtils.smoothstep(R.t, 0, 0.7);
    else if (R.pi === chain.length - 1) w = 1 - THREE.MathUtils.smoothstep(R.t, Math.max(dur - 0.9, 0.05), dur);

    // 浅睡：胸口缓慢起伏 + 体力回补；蜷卧/浅睡期耳骨骼每 2~4s 随机抽动一次
    this._restClock = (this._restClock ?? 0) + dt;
    const sleeping = !!target.breath;
    const breath = sleeping ? Math.sin(this._restClock * 1.7) * 0.042 : 0;
    if (sleeping) this._energy = THREE.MathUtils.clamp((this._energy ?? 0.5) + dt * 0.026, 0, 1);
    R.earCd -= dt;
    if (R.earCd <= 0) { R.earCd = 2 + Math.random() * 2; R.earTwitch = 1; }
    R.earTwitch = Math.max(0, R.earTwitch - dt / 0.3);
    const twitching = sleeping || ph.key === "curl";
    const ear = twitching ? Math.sin(THREE.MathUtils.clamp(R.earTwitch, 0, 1) * Math.PI) : 0;

    // 尾绕体侧：curl/doze 段蜷紧，其余段随权重收拢
    const tailW = (target.tail ? 1 : 0) * w;
    this._restTail = tailW > 0.02 ? { w: tailW, side: R.tailSide } : null;

    return {
      label: ph.label, stage: ph.key, targetSpeed: 0, bioState: ph.bio, locked: true,
      pose: {
        w, drop: A.drop, roll: A.roll, pitch: A.pitch, breath,
        headPitch: A.headPitch, fold: A.fold.slice(), ear,
      },
    };
  }

  /** 结束卧息：清姿态与蜷尾、落冷却、里程重新累计、巡游相位对齐到卧点（起身后续走不瞬移）。 */
  _endRest(reason) {
    if (!this._rest) return;
    this._rest = null;
    this._restTail = null;
    this._restCd = (this.config.tiger?.restCooldown ?? 40) * (0.8 + Math.random() * 0.6);
    this._distWalked = 0;
    this._restFallback = 0;
    this._pauseTimer = Math.max(this._pauseTimer ?? 0, 5); // 起身先走一段，不立刻又驻足
    this._syncPathT(this.group.position);
    this._lastRest = { reason, at: performance.now() };
  }

  /** 卧息蜷尾：尾绕体侧（复用缠竹 amps，左右由卧息随机定），压在缠竹/步态摆尾之上。 */
  _applyRestTail() {
    const RT = this._restTail;
    if (!RT || RT.w <= 0.02) return;
    const B = this.entity.boneMap;
    const amps = [0.4, 0.9, 1.5, 2.0, 2.4];
    for (let i = 1; i <= 5; i++) {
      const T = B.get(`Tail${i}`);
      if (!T) break;
      T.rotation.y = THREE.MathUtils.lerp(T.rotation.y, RT.side * amps[i - 1], RT.w * Math.min(i * 0.45, 1));
    }
  }

  /** 缠竹尾惯性模型是否启用（回滚点）：config.tiger.tailInertia 优先，缺省读模块常量。 */
  _tailInertiaOn() {
    return (this.config?.tiger?.tailInertia ?? TIGER_TAIL_INERTIA) !== false;
  }

  /** 缠竹尾（issue tiger-habit-6）：环境交互服从物理直觉——静止才缠绕、运动惯性后扬、离开有甩脱。
   *  ① 门控：moving<0.15 且连续停留 >1.2s 才允许 curl 目标 >0；moving>0.5 强制目标 0 并置 _tailTrailing=1；
   *  ② 速率非对称：上升 dt*1.6（缓慢试探缠绕）、下降 dt*4.5（快速甩脱），跌破 0.3 触发一次尾梢过冲（0.4s 回弹）；
   *  ③ 体框按速度放宽：local.z ∈ (-2.2 - speed*0.3, 0.3)；
   *  ④ 缠绕成功叠 body.rotation.z = side*0.06*w 重心偏移 + 尾尖微抖 sin(t*6)*0.03。
   *  回滚：config.tiger.tailCurl=false（整段关闭）；config.tiger.tailInertia=false（还原旧「见竹就卷」）。 */
  _updateTailCurl(dt, grove, moving, time) {
    const B = this.entity.boneMap;
    const cfg = this.config.tiger ?? {};
    const inertia = this._tailInertiaOn();
    const mv = THREE.MathUtils.clamp(Number.isFinite(moving) ? moving : (this._movingCur ?? 0), 0, 1);
    const speed = Math.max(this._speedCur ?? 0, 0);
    let clock = this._tailClock ?? 0;
    if (Number.isFinite(time)) clock = time; else this._tailClock = clock + dt;

    // 停留计时：近乎静止才累积、一动就清零（缠绕门控的唯一时间输入）
    if (mv < 0.15) this._tailStill = (this._tailStill ?? 0) + dt;
    else this._tailStill = 0;

    // 卧息蜷尾接管时不抢尾巴：_applyRestTail 在其后压轴，两者同写 rotation.y 会打架
    const restTailBusy = !!(this._restTail && this._restTail.w > 0.02);
    let curl = null;
    if (grove && (cfg.tailCurl ?? true) !== false && !(inertia && restTailBusy)) {
      // 门控：奔跑/快走一律不缠（交给惯性后扬），只有近乎静止且停留够久才试探缠绕
      const gated = !inertia || (mv < 0.15 && (this._tailStill ?? 0) > (cfg.tailCurlStill ?? 1.2));
      const cfgDist = cfg.tailCurlDistance ?? 1.75;
      const maxDist = inertia ? Math.max(cfgDist, 2.1) : cfgDist; // 门控收紧 → 触发半径补偿
      if (gated) {
        const hit = grove.nearestTo(this.group.position, maxDist);
        if (hit) {
          const b = hit.bamboo;
          const local = this.group.worldToLocal(new THREE.Vector3(b.x, b.baseY, b.z));
          const zBack = -2.2 - speed * 0.3; // 体框按速度放宽：越快，身后判定带越长
          if (local.z < 0.3 && local.z > zBack && Math.abs(local.x) < 1.4) {
            curl = { w: THREE.MathUtils.smoothstep(maxDist - hit.dist, 0, 0.9), side: Math.sign(local.x) || 1 };
          }
        }
      }
    }

    // 速率非对称：上升缓慢试探（dt*1.6），下降快速甩脱（dt*4.5）；旧实现一律 dt*5
    const prevW = this._curlW ?? 0;
    const target = curl ? curl.w : 0;
    const rate = inertia ? (target > prevW ? 1.6 : 4.5) : 5;
    const w = THREE.MathUtils.lerp(prevW, target, Math.min(dt * rate, 1));
    this._curlW = w;
    if (curl) this._lastCurlSide = curl.side;
    const side = curl ? curl.side : this._lastCurlSide;

    // 甩脱过冲：缠绕权重跌破 0.3 的那一帧触发一次尾梢「啪」地弹开（0.4s 回弹，单次不重复触发）
    const F = this._tailFlick;
    if (F) { F.t += dt; if (F.t >= F.dur) this._tailFlick = null; }
    if (inertia && side && prevW >= 0.3 && w < 0.3 && !this._tailFlick) {
      this._tailFlick = { t: 0, dur: 0.4, side };
    }

    // 惯性后扬：moving>0.5 强制不缠并置 _tailTrailing=1，尾节统一后扬 -0.5~-0.9（随速度递增）
    // 气味标记期（_markW>0.01）让位给 _applyMarkPose 的尾上翘，避免两套尾姿态互相覆盖
    const wantTrail = inertia && mv > 0.5 && this._markW <= 0.01 ? 1 : 0;
    this._tailTrailing = THREE.MathUtils.lerp(
      this._tailTrailing ?? 0, wantTrail, Math.min(dt * (wantTrail ? 5 : 2.2), 1));
    const tw = this._tailTrailing ?? 0;

    if (w > 0.02 && side) {
      // 缠卷幅度自尾根到尾梢递进（五节链）；尾尖另叠微抖，缠绕期尾巴不再死板
      const amps = [0.4, 0.9, 1.5, 2.0, 2.4];
      const tremble = Math.sin(clock * 6) * 0.03 * w;
      for (let i = 1; i <= 5; i++) {
        const T = B.get(`Tail${i}`);
        if (!T) break;
        T.rotation.y = THREE.MathUtils.lerp(
          T.rotation.y, side * amps[i - 1] + (i === 5 ? tremble : 0), w * Math.min(i * 0.4, 1));
      }
    }

    // 甩脱过冲：回弹窗口内尾梢额外甩一下（快出 0.2 → 慢回 0.8），增量有界钳制，不跨帧累积成卷
    const F2 = this._tailFlick;
    if (F2 && side) {
      const T5 = B.get("Tail5");
      if (T5) {
        const u = THREE.MathUtils.clamp(F2.t / F2.dur, 0, 1);
        const env = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
        T5.rotation.y = THREE.MathUtils.clamp(T5.rotation.y + F2.side * 0.6 * env, -3.4, 3.4);
      }
    }

    if (inertia && tw > 0.02) {
      // 奔跑惯性：五节统一后扬，尾链保持一条向后的姿态（压住一切卷曲残留）。
      // 监工 g22「尾巴摆动不能横僵」：后扬角叠一条自根到梢的行波微摆，
      // 尾链不再是五节同角度的刚性直杆，而是带流体波动的甩尾。
      const sk = THREE.MathUtils.clamp((mv - 0.5) / 0.5, 0, 1);
      const trail = -(0.5 + 0.4 * sk);
      const kx = THREE.MathUtils.clamp(tw * 0.85, 0, 1);
      for (let i = 1; i <= 5; i++) {
        const T = B.get(`Tail${i}`);
        if (!T) break;
        const wob = Math.sin(clock * 3.1 + i * 0.75) * 0.07 * tw;
        T.rotation.x = THREE.MathUtils.lerp(T.rotation.x, trail + wob, kx);
      }
    }

    // 缠绕成功：重心侧倾（记账式叠加，复用 _poseBodyOff，下帧 undoPose 自动撤销，w→0 不残留）
    if (inertia && TIGER_POSE_ACCOUNTING && w > 0.02 && side && this._bodyPivot) {
      const off = this.entity.userData?._poseBodyOff;
      if (off) {
        const lean = side * 0.06 * w;
        this._bodyPivot.rotation.z += lean;
        off.rz += lean;
      }
    }
  }
}

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
