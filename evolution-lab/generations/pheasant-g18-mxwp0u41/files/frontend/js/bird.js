// 鸟类通用智能体：感知驱动的状态机（觅食 → 饮水 → 惊飞 → 栖止 → 归飞）
// 躯体可为程序化模型或图转 3D 的 GLB；行为骨架（对应《Artificial Fishes》
// 的 fear/thirst 内驱力与 evasive action）不随模型改变。
import * as THREE from "../assets/vendor/three/three.module.js";
import { groundHeight, streamCurve, distToStream } from "./environment.js";
import { buildAvianBody } from "./bio/AvianBodyBuilder.js";
import { buildGoldenPheasant } from "./bio/GoldenPheasant.js";
import { attachAgentMind } from "./agentMind.js";

const PHEASANT_CLEARINGS = [
  { x: -30, z: -18, r: 7.5 },
  { x: 24, z: -30, r: 8.5 },
  { x: 31, z: 17, r: 8.0 },
  { x: -27, z: 27, r: 7.0 },
  { x: 12, z: 34, r: 6.5 },
];

export function randomPheasantSpot({
  rng = Math.random,
  minStreamDistance = 8.0,
  avoid = null,
  minAvoidDistance = 14.0,
} = {}) {
  for (let tries = 0; tries < 80; tries++) {
    const c = PHEASANT_CLEARINGS[Math.floor(rng() * PHEASANT_CLEARINGS.length)];
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * c.r;
    const x = c.x + Math.cos(a) * r;
    const z = c.z + Math.sin(a) * r;
    if (Math.abs(x) > 38 || Math.abs(z) > 38) continue;
    if (distToStream(x, z) < minStreamDistance) continue;
    if (avoid && Math.hypot(x - avoid.x, z - avoid.z) < minAvoidDistance) continue;
    return new THREE.Vector3(x, groundHeight(x, z), z);
  }
  const fallback = PHEASANT_CLEARINGS.find((c) => {
    if (distToStream(c.x, c.z) < minStreamDistance) return false;
    return !avoid || Math.hypot(c.x - avoid.x, c.z - avoid.z) >= minAvoidDistance;
  }) || PHEASANT_CLEARINGS[0];
  return new THREE.Vector3(fallback.x, groundHeight(fallback.x, fallback.z), fallback.z);
}

export function randomPheasantPerchSpot(forage, {
  rng = Math.random,
  minStreamDistance = 8.0,
} = {}) {
  for (let tries = 0; tries < 40; tries++) {
    const a = rng() * Math.PI * 2;
    const r = 5 + rng() * 7;
    const x = forage.x + Math.cos(a) * r;
    const z = forage.z + Math.sin(a) * r;
    if (Math.abs(x) > 38 || Math.abs(z) > 38) continue;
    if (distToStream(x, z) < minStreamDistance) continue;
    return new THREE.Vector3(x, groundHeight(x, z), z);
  }
  return randomPheasantSpot({ rng, minStreamDistance });
}

export const BIRD_STATE = {
  FORAGE: "觅食", DRINK: "去饮水", DRINKING: "饮水",
  ALERT: "警觉", RUN: "奔逃", HOP: "蓄力", FLEE: "惊飞", PERCH: "栖止", RETURN: "归飞", CAUGHT: "被获",
  DISPLAY: "展示",
};
const S = BIRD_STATE;

// ---------- 展示状态（S.DISPLAY · 雄鸟求偶宣示 · pheasant-4）· 独立回滚开关 ----------
// DISPLAY_STATE = true：觅食/静息中、且虎不在警戒距离内时，按 DISPLAY.rate 低概率进入 S.DISPLAY，
//   持续 durMin~durMax 秒：setDisplay(true) → 披肩立扇 + 冠羽张 + 尾羽逐片 fan + 昂颈 + 全身高频小幅抖动；
//   到时 setDisplay(false) 回觅食。虎逼近/警觉/奔逃/飞行由 update 安全阀与既有 _displayExit 立即还原，
//   绝不张着羽飞走。复用 g11 的 setDisplay/_displayApply/_displayExit，不新增任何骨架接口。
// 置 false：永不进入展示态 —— 状态机、羽衣、步态全部逐位回到本代之前（一键回滚点）。
const DISPLAY_STATE = true;
const DISPLAY = {
  rate: 0.05,      // 每秒进入概率（低概率：均值约 20s 一次，再受 minGap 节流）
  minGap: 22,      // 两次展示之间的最小间隔（s）
  durMin: 2.4,     // 展示时长下限（s）
  durMax: 4.2,     // 展示时长上限（s）
  tremHz: 30,      // 全身高频小幅抖动角频率（rad/s ≈ 4.8Hz）
  tremAmp: 0.022,  // 抖动幅（rad，作用于躯干载体 bob 的侧倾/俯仰）
};

// ---------- 羽色单一色板源（pheasant-3）· 回滚开关 ----------
// PLUMAGE_UNIFY = true：
//   ① PHEASANT_PLUMAGE 提到模块级，作为锦鸡唯一色板源，经 config.pheasant.plumage 覆盖后以
//      { palette, shape } 真正注入 buildGoldenPheasant —— 旧版「锦鸡分支一个羽色字段都不传、
//      色值全来自 builder 内部硬编码 PAL」的死代码删除；
//   ② 色值对齐 builder 的矿物色基准（0xe02a12→0xc23a22 等），默认与旧画面逐位等价；
//   ③ shape.crestCount / tailCount / tailLen / tailW / legColor 真正驱动冠羽片数、尾羽扇面与腿色；
//   ④ 启用 builder 新返回的 bob（躯干起伏载体）与 hip/knee/foot 三段腿骨
//      → 步态相位 _gait 驱动双腿交替迈步 + 躯干上下起伏/左右摆/微俯仰。
// 置 false：一键回滚旧观 —— 锦鸡分支退回 buildGoldenPheasant({height:0.42}) 旧调用，
//   并无视 bob / 腿骨句柄（_bobRoot=null、_legRig=false → 无起伏、双腿焊死）。
const PLUMAGE_UNIFY = true;

/** 锦鸡羽色基准（矿物色：朱砂/石青/石绿/藤黄/赭石 + 墨）。改这里一个 hex，全群锦鸡同步变色。 */
export const PHEASANT_PLUMAGE = {
  height: 0.42,
  bodyColor: 0xc23a22,      // 胸腹朱砂
  accentColor: 0xe2b12c,    // 藤黄金（下背/披肩透金）
  neckColor: 0xe08a2e,      // 颈侧金橙
  crestColor: 0xecc94f,     // 金丝冠梢（根仍取藤黄）
  wingColor: 0x8a5730,      // 翼面赭石
  tailColor: 0x2c2219,      // 尾羽墨褐横斑
  tailBaseColor: 0xc9a468,  // 尾羽赭黄地
  backColor: 0x2a7a52,      // 上背石绿
  rumpColor: 0xe2b12c,      // 腰及尾上覆羽藤黄
  wingPatchColor: 0x2f4f96, // 肩斑石青
  capeColor: 0xe08a2e,      // 披肩橙
  capeEdgeColor: 0x14100c,  // 披肩墨色扇贝纹
  legColor: 0xd3ae4c,       // 跗跖黄
  shape: { crestCount: 7, tailLen: 0.68, tailW: 0.034, tailCount: 7, legColor: 0xd3ae4c },
};

/** 一键换装入口：config.pheasant.plumage = PHEASANT_PLUMAGE_PRESETS.baiXian 即整群切换配色 */
export const PHEASANT_PLUMAGE_PRESETS = {
  jinji: PHEASANT_PLUMAGE,                                    // 红腹锦鸡（默认·矿物色基准）
  baiXian: Object.assign({}, PHEASANT_PLUMAGE, {              // 白鹇：白羽黑尾、朱冠
    bodyColor: 0xf2efe6, accentColor: 0x2a2a2e, neckColor: 0xf2efe6, crestColor: 0xc23a22,
    wingColor: 0xf2efe6, tailColor: 0x2a2a2e, tailBaseColor: 0xe8e4d8, backColor: 0x2f6b4a,
    rumpColor: 0x2f6b4a, wingPatchColor: 0xf2efe6, capeColor: 0x2f6b4a, capeEdgeColor: 0x14100c,
  }),
  xueZhi: Object.assign({}, PHEASANT_PLUMAGE, {               // 血雉：赤褐体、灰绿上背
    bodyColor: 0xa8352a, accentColor: 0xc9a468, neckColor: 0x8a5730, crestColor: 0xd3ae4c,
    wingColor: 0x6f5a3a, tailColor: 0x2c2219, tailBaseColor: 0xb07a4a, backColor: 0x4a6b52,
    rumpColor: 0xc23a22, wingPatchColor: 0x8a5730, capeColor: 0xa8352a, capeEdgeColor: 0x14100c,
  }),
  huanJing: Object.assign({}, PHEASANT_PLUMAGE, {             // 环颈雉：铜绿颈、赭褐斑
    bodyColor: 0x8a5730, accentColor: 0xe2b12c, neckColor: 0x2a7a52, crestColor: 0xecc94f,
    wingColor: 0xa8763a, tailColor: 0x3a2c1c, tailBaseColor: 0xb08a52, backColor: 0x2f6b4a,
    rumpColor: 0xc9a468, wingPatchColor: 0x2f4f96, capeColor: 0x8a5730, capeEdgeColor: 0x14100c,
  }),
};

// ---------- 异速生长（allometric growth）· 回滚开关 ----------
// AGE_GROWTH=false：ageK 不再自动推进，幼鸟退回「缩小的成鸟」旧观（纯等比缩放）。
const AGE_GROWTH = true;
const CHICK_GROWTH_SECONDS = 60;  // 雏→成鸟所需场景秒数；尾羽在末段突然抽长
const CHICK_AGE_K = 0.12;         // opts.chick 且未给 sizeK/ageK 时的默认雏龄

// ---------- 步态（gait）· 回滚开关 ----------
// GAIT_ANIM = true：躯干起伏 / 左右摆 / 双腿交替迈步全部下沉到骨骼层，由「步态相位」驱动；
//   相位增量 = 本帧实际位移 / 步幅 × 2π，故与墙钟、帧率、暂停、慢放全部解耦；
//   颈部顿挫复用同一相位源 → 头颈前送与落脚严格同相。
// 置 false：一键回滚旧观（无起伏、双腿焊死、颈按 time*5.5 抖），且 _walkToward 里那行
//   被 update 每帧抹掉的 performance.now() 死代码不会复活。
const GAIT_ANIM = true;
const GAIT = {
  strideLen: 0.26,    // 一个完整步态周期的体进距离（米）＝2×腿扫掠幅，保证支撑相脚掌不打滑
  hipAmp: 0.50,       // 髋摆幅（rad）：脚掌前后扫掠 ±reach·sin ≈ ±0.066
  kneeAmp: 0.75,      // 摆动期屈膝抬脚幅（rad）
  bobY: 0.012,        // 躯干上下起伏幅（每落脚一次颠一次）
  swayZ: 0.05,        // 躯干左右摆幅（rad）：每落脚一次换一次支撑侧
  pitchX: 0.02,       // 躯干俯仰幅（rad）：一步一次微点头
  groundClamp: 0.016, // 贴地 IK 单帧髋部升降上限（防陡坡抽腿）
};

// ---------- 翼二段关节 + 尾羽独立骨链（pheasant-4）· 回滚开关 ----------
// WING_TAIL_RIG = true：
//   ① 双翼拆成 肩(shoulder)→肘(elbow)→腕(wrist) 三段串联 Group（GoldenPheasant 返回
//      wings[].shoulder/elbow/wrist，旧 wings[].pivot 保留为 shoulder 别名 → 旧代码不炸）；
//      _fly/_alert/_run/_idleWings/_preen/_dustBath/_hopStep/_displayPose 全部改走 _wingKinematics：
//      上抬相肘腕反向折腕收羽减小阻力，下扑相展平略过伸，腕部指状羽随 spread 张开；
//   ② 尾羽每片独立 pivot（tailFeathers[]，绕 Y 扇开 / 绕 X 上翘），落地 flare 段逐片张尾制动，
//      并提供 setDisplay(on) 入口（披肩立扇 + 尾羽 fan）供后续状态机调用（本代不接入状态机）。
// 置 false：一键回滚旧观 —— _wingKinematics 只写 shoulder（等价旧单轴 Z），_tailFan 首行 return，
//   肘/腕/指状羽/尾羽 fan 全部不动，画面退回「两块桨板 + 整块刚性尾」。
const WING_TAIL_RIG = true;

// ---------- 飞行状态机（flight state machine）· 回滚开关 ----------
// FLIGHT_STATE_MACHINE = true：
//   ① 起飞前置 S.HOP 蓄力段（0.28s 原地小跳：躯干先沉 crouchY 再弹起 hopY、双腿屈膝下蹲、
//      双翼完成第一次爆发性大下扑），杜绝「被抛物线发射出去」的无蓄力起飞；
//   ② _fly 按归一化时间分三段：t<0.18 TAKEOFF（easeOutCubic 爆冲、弧高×1.15、扑翼×1.4）、
//      0.18~0.75 CRUISE（平滑过渡）、t>0.75 LANDING（flare 抬升 + 张尾上翘 + 扑翼×0.6 减速），
//      水平位移同步改为 smoothstep（起飞加速 / 落地减速），落地不再匀速垂直砸下；
//   ③ 扑翼相位个体化：构造期随机初相 _flapPhase + 速率离散 _flapRate，相位按帧累积（与墙钟/
//      暂停/慢放解耦），频率随本帧爬升率在 5~9Hz 插值再乘状态倍率 → 同屏多只各飞各的；
//   ④ 非对称扑翼波形（双三角波叠加）→ 下扑快、上抬慢，取代对称正弦；
//   ⑤ 时长 clamp(dist/6.5, 1.4, 4.0) × (1 + 0.3(1-tension))，短距与长距节奏分离。
// 置 false：一键回滚旧观——旧实现完整保留在 _takeOffLegacy / _flyLegacy 中
//   （对称 sin(tπ) 弧 + 全局 time*26 同频扑翼 + 线性时长），且 S.HOP 段自动不再触发。
const FLIGHT_STATE_MACHINE = true;
const FLIGHT = {
  hopDur: 0.28,        // 蓄力小跳时长（s）
  crouchY: -0.02,      // 下蹲时躯干相对双腿的下沉量（m）
  hopY: 0.055,         // 弹起峰值（m）
  crouchEnd: 0.42,     // 下蹲段占比（其余为弹起段）
  takeoffEnd: 0.18,    // 起飞段结束（归一化时间）
  landingStart: 0.75,  // 落地段开始（归一化时间）
  flareLift: 0.12,     // 落地 flare 抬升幅（m）
  tailRest: 0.35,      // 巡航尾羽角（rad）
  tailFlare: 0.9,      // 落地张尾上翘角（rad）
  flapHzMin: 5,        // 扑翼频率下限（Hz：下降/滑翔）
  flapHzMax: 9,        // 扑翼频率上限（Hz：爬升/爆冲）
  durMin: 1.4,
  durMax: 4.0,
};
// 俯仰关键帧（归一化时间 → group.rotation.x；本模型喙朝 +Z，故负值=抬头）：
// 离地抬头爬升 → 巡航近水平 → 落地抬头拉平（flare）→ 触地回正
const FLIGHT_PITCH = [[0, -0.10], [0.18, -0.52], [0.55, -0.16], [0.88, -0.46], [1, -0.02]];
const smooth01 = (x) => { const t = Math.min(Math.max(x, 0), 1); return t * t * (3 - 2 * t); };
/** 关键帧折线插值（段内 smoothstep，消除折角） */
function keyLerp(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      return v0 + (v1 - v0) * smooth01((t - t0) / (t1 - t0 || 1));
    }
  }
  return keys[keys.length - 1][1];
}

// ---------- 群体警报总线 + 栖境感知逃逸 + 静息行为库（pheasant-7）· 回滚开关 ----------
// FLOCK_BUS = true：
//   ① FlockBus 挂 config._flock（缺省回落 scene.userData._flock）：任一鸟进入 RUN 即 bus.alarm()；
//      12m 内处于觅食/饮水的同伴按「0.15~0.6s 随机延迟 + 距离项」依次 ALERT→RUN，波浪式扩散；
//   ② _escapeTarget 改为 8 方向 × 6/10/14m 候选评分：coverDensity*2 + distToTiger*0.3
//      - flockCrowding（同伴 3m 内惩罚）+ 栖止点亲和 → 逃逸目标随栖木/地形分叉、候选互相避让；
//   ③ 起飞阈值收紧到 fleeDistance*0.55：虎未逼到跟前只奔入密灌，逼近后才插入 0.3s DISPLAY
//      警报姿态（披肩/颈羽张、尾半开、昂颈）再爆发性起飞；
//   ④ _forage 行为轮盘：啄食 / 踱步 / PREEN 尾尾腺梳理 / DUSTBATH 卧地刨沙（含扬尘粒子）/ 静立。
// 置 false：bus 恒为 null，_escapeTarget 退回 _escapeTargetLegacy（固定 14m + 避开河床），
//   起飞阈值退回 fleeDistance，DISPLAY 段与波浪延迟不再触发 —— 一键回滚到本世代之前的行为。
const FLOCK_BUS = true;
const FLOCK = {
  alarmRadius: 12,     // 警报通讯半径（m）
  alarmMemory: 3.0,    // 警报记忆（s）：过期不再触发跟随
  waveMin: 0.15,       // 跟随延迟下限（s）
  waveJitter: 0.30,    // 随机抖动（s）
  waveSpread: 0.15,    // 距离项（s，12m 处取满）
  waveMax: 0.60,       // 跟随延迟上限（s）
  pressureK: 0.55,     // 爆发性起飞阈值 = fleeDistance * pressureK
  crowdR: 3.0,         // 同伴避让半径（m）
  crowdW: 2.2,         // 拥挤惩罚权重
  perchW: 0.6,         // 栖止点亲和权重
  displayDur: 0.30,    // 起飞前 DISPLAY 警报姿态时长（s）
  runExtra: 0.35,      // 虎未逼近时允许的额外钻灌时长（s）
  followerRunK: 0.7,   // 波浪跟随者奔逃时长系数（保证 1~2s 内依次惊飞）
};
// 可选 WebAudio 警报啭鸣：置 false 即静默；创建/播放全程 try-catch，绝不把异常抛进主循环
const ALARM_CALL_AUDIO = true;
// 沙浴扬尘粒子池规格
const DUST = { max: 12, size: 0.034, color: 0xc9b184 };

/** 群体警报总线：跨 agent 广播「谁先惊了」。N≤8 时 O(N²) 可忽略。 */
class FlockBus {
  constructor() {
    this.members = [];
    this.seq = 0;          // 警报世代号：每只鸟只跟随自己没见过的那一代
    this.at = -1e9;        // 最近一次警报的场景时刻
    this.pos = new THREE.Vector3();
    this.threat = new THREE.Vector3();
    this.hasThreat = false;
    this.caller = null;
  }
  /** 登记成员，并顺带清理已死亡/已脱离场景图的个体 */
  join(a) {
    for (let i = this.members.length - 1; i >= 0; i--) {
      const m = this.members[i];
      if (!m || m.dead || !m.group || !m.group.parent) this.members.splice(i, 1);
    }
    if (this.members.indexOf(a) < 0) this.members.push(a);
  }
  alarm(agent, pos, threat, time) {
    this.seq++;
    this.at = time;
    this.pos.copy(pos);
    this.caller = agent;
    if (threat) { this.threat.copy(threat); this.hasThreat = true; } else this.hasThreat = false;
  }
}

function getFlockBus(agent) {
  if (!FLOCK_BUS) return null;
  // 优先 scene.userData：scene 是全群共享的唯一对象，config 若被逐只克隆则 _flock 会分裂成每只一只
  const ud = agent.scene && agent.scene.userData;
  if (ud) {
    if (!ud._flock) ud._flock = new FlockBus();
    return ud._flock;
  }
  const cfg = agent.config;
  if (cfg) {
    if (!cfg._flock) cfg._flock = new FlockBus();
    return cfg._flock;
  }
  return null;
}

// ---------- 栖境覆盖度代理 coverDensity ----------
// 场景未导出植被密度接口，故不臆造外部函数：用「林缘空地 + 溪涧河床 + 确定性斑块噪声」
// 三项合成 0~1 覆盖度。空地为开阔采食区（低），出界即转入密灌/竹林（高），河床芦苇水面最低。
function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}
function coverDensity(x, z) {
  let open = 0;
  for (const c of PHEASANT_CLEARINGS) {
    const d = Math.hypot(x - c.x, z - c.z);
    open = Math.max(open, 1 - smooth01((d - c.r * 0.5) / (c.r * 0.95)));
  }
  const bank = smooth01((distToStream(x, z) - 2.4) / 6.0);   // 河床/近岸最低
  const patch = 0.34 + 0.66 * vnoise(x * 0.085 + 11.3, z * 0.085 - 7.1);
  return THREE.MathUtils.clamp((1 - open * 0.88) * bank * patch, 0, 1);
}

export class BirdAgent {
  /**
   * opts:
   *  name        面板显示名
   *  modelUrl    GLB 路径（缺省则程序化躯体）
   *  targetHeight/modelYaw  GLB 归一化参数
   *  forage/perch  觅食点 / 避险点 [x, z]
   *  flightArc   飞行抛物线高度
   *  walkSpeed   踱步速度
   */
  constructor(scene, config, opts = {}) {
    this.scene = scene;
    this.config = config;
    this.opts = Object.assign(
      {
        name: "锦鸡", modelUrl: null, targetHeight: 0.5, modelYaw: 0,
        forage: [6.5, -4.5], perch: [-8.5, 3.5],
        flightArc: 3.2, walkSpeed: 0.5,
      },
      opts
    );
    this.group = new THREE.Group();
    attachAgentMind(this, {
      speciesId: "pheasant",
      species: "Chrysolophus pictus",
      role: "wildlife",
      name: this.opts.name,
    }, config);
    this.state = S.FORAGE;
    this.stateLabel = S.FORAGE;
    this.sizeK = opts.sizeK ?? 1; // 体型系数（只管绝对体型；雏鸟 < 1；Interactive Engine 随成长推进）
    // 年龄系数 ageK（0=雏/亚成，1=成鸟）：只管「比例」——尾羽抽长、披肩撑开、头身比收敛。
    // 与 sizeK 解耦，故幼鸟不再是「缩小的成鸟」。缺省由体型系数反推（sizeK<1 即亚成体）。
    this.ageK = THREE.MathUtils.clamp(
      opts.ageK ?? (opts.chick ? CHICK_AGE_K : (opts.sizeK != null ? opts.sizeK : 1)), 0, 1);
    this._sizeK0 = this.sizeK;                    // 出生体型
    this._adultSizeK = opts.adultSizeK ?? 1;      // 成鸟体型上限
    this._autoGrow = AGE_GROWTH && this.ageK < 1; // 仅亚成体自动推进；成鸟零开销
    this._setAge = null;                          // builder 提供的比例句柄（_buildProcedural 内赋值）
    this.mortal = false;          // true：被获后不再重生，由 Interactive Engine 管族群
    this.dead = false;

    this.forageSpot = new THREE.Vector3(this.opts.forage[0], 0, this.opts.forage[1]);
    this.perchSpot = new THREE.Vector3(this.opts.perch[0], 0, this.opts.perch[1]);
    // 饮水点：溪涧曲线上距觅食点最近的岸沿
    let best = null, bd = Infinity;
    for (let i = 0; i <= 60; i++) {
      const p = streamCurve.getPointAt(i / 60);
      const d = p.distanceTo(this.forageSpot);
      if (d < bd) { bd = d; best = p.clone(); }
    }
    const toBank = new THREE.Vector3().subVectors(this.forageSpot, best).setY(0).normalize();
    this.drinkSpot = best.clone().addScaledVector(toBank, 1.05);

    this.pos = this.forageSpot.clone();
    this._target = this.forageSpot.clone();
    this._walkTimer = 0;
    this._drinkClock = 6 + Math.random() * 8;
    this._perchLeft = 0;
    this._flight = null;
    this._peck = 0;
    // 步态状态：初相随机 → 同屏多只锦鸡相位互不同步；_gaitK 为迈步混合系数（0=立定，1=全幅）
    this._gait = Math.random() * Math.PI * 2;
    this._gaitK = 0;
    this._neckTick = this._gait;   // 颈部顿挫相位：与步态同源，行走时严格同相
    this._gaitDrive = 0;           // 本帧实际位移速度（_walkToward 写入，update 每帧清零）
    // 扑翼个体化：随机初相 + 速率离散 → 同屏多只锦鸡各飞各的，不再齐刷刷同相位
    this._flapPhase = Math.random() * Math.PI * 2;
    this._flapRate = 0.88 + Math.random() * 0.26;  // 个体基础扑翼速率差（±13%）
    this._flapTheta = this._flapPhase;             // 扑翼相位（按帧累积，非墙钟）
    this._flapHz = FLIGHT.flapHzMin;
    this._hopY = 0;      // 蓄力小跳/扑翼耦合的躯干偏移（由 _gaitBody 叠加到 bob 上）
    this._crouchK = 0;   // 下蹲屈膝系数（0=站直，1=全蹲）
    this._flyPrevY = null;
    // ---- pheasant-7：群体警报 / 栖境逃逸 / 静息行为库 ----
    this._alarmSeen = 0;     // 已跟随过的警报世代号
    this._alarmWait = 0;     // >0：正在等自己的波次（冻结示警中），到点转 RUN
    this._lastCall = -99;    // 上次警报啭鸣时刻（节流）
    this._runTarget = null;  // 奔逃目标（栖境评分选出的密灌点）
    this._runReeval = 0;     // 奔逃目标重评倒计时
    this._runTotal = 0;      // 本段奔逃累计时长
    this._runCap = 1.2;      // 本个体奔逃基准时长（个体离散 → 惊飞时刻分叉）
    this._displayLeft = null;// 起飞前 DISPLAY 警报姿态剩余时长
    this._displayOn = false; // 展示姿态开关（setDisplay 入口，供后续状态机调用）
    this._displayStateLeft = 0;  // S.DISPLAY 展示态剩余时长（求偶宣示，DISPLAY_STATE 开关）
    this._lastDisplayAt = -99;   // 上次展示态进入时刻（节流，防连发）
    this._tremor = 0;            // 展示态全身高频抖动量（由 _gaitBody 叠加到 bob，双腿仍踏地）
    this._tigerDist = Infinity;  // 本帧虎距（展示态触发条件与安全阀共用）
    this._capeK0 = 0; this._crestK0 = 0;   // DISPLAY 前的披肩/冠羽基准缩放
    this._restMode = null;   // 静息子行为：peck / walk / preen / dust / stand
    this._restPhase = 0;     // 静息子行为动画相位
    this._preenSide = 1;     // 理羽时头扭向哪一侧
    this._dustKick = 0;      // >0：沙浴刨土（_gaitLegs 据此驱动双腿高频后扒）
    this._dustSpawned = 0;   // 单次沙浴已喷扬尘粒数
    this._dust = null;       // 扬尘粒子池（懒建，挂 scene）

    this.proceduralParts = [];
    this.isGlb = false;
    this._buildProcedural();
    // 历史 hasModel/loadGLB 资产路径已撤：一律程序化躯体（TODO-12）
    this.group.scale.setScalar(this.sizeK);
    scene.add(this.group);
  }

  // ---------- 程序化躯体（红腹锦鸡；GLB 缺失时的兜底） ----------
  _buildProcedural() {
    // 单一色板源：模块级 PHEASANT_PLUMAGE →（可选）config.pheasant.plumage 覆盖层 →
    // 以 { palette, shape } 真正注入 buildGoldenPheasant。旧版锦鸡分支「一个羽色字段都不传、
    // 色值全来自 builder 内部硬编码 PAL」的死代码已删除；lab 自定义鸟仍走通用禽体。
    const over = (this.config && this.config.pheasant && this.config.pheasant.plumage) || null;
    const plumage = over
      ? Object.assign({}, PHEASANT_PLUMAGE, over, {
          shape: Object.assign({}, PHEASANT_PLUMAGE.shape, over.shape),
        })
      : PHEASANT_PLUMAGE;
    const params = this.opts.bodyColor != null
      ? {
          height: 0.42,
          bodyColor: this.opts.bodyColor,
          accentColor: this.opts.accentColor ?? 0xd9a520,
          neckColor: this.opts.neckColor ?? 0x1f5f3f,
          crestColor: this.opts.crestColor ?? 0xe3b93a,
        }
      : plumage;
    // 画中锦鸡用专门的工笔重彩造型；lab 自定义鸟（传入 bodyColor）仍走通用禽体
    const built = this.opts.bodyColor != null
      ? buildAvianBody(params)
      : (PLUMAGE_UNIFY
          ? buildGoldenPheasant({ height: plumage.height, palette: plumage, shape: plumage.shape, ageK: this.ageK })
          : buildGoldenPheasant({ height: 0.42, ageK: this.ageK }));   // 回滚分支：旧调用，色板回到 builder 基准
    this.group.add(built.group);
    // 异速生长句柄：随 ageK 实时改比例（尾羽/披肩/头/冠/腿），无需重建几何
    this._setAge = typeof built.setAgeK === "function" ? built.setAgeK : null;
    this.body = built.group.children[0];
    this._bodyBaseY = this.body ? this.body.position.y : 0;  // 蓄力小跳的躯干基准高度
    this.head = built.head;            // 中段颈骨 (Neck_Lower)
    this.headBone = built.headBone;    // 颈顶骨 (Neck_Upper)
    this.headGroup = built.headGroup;  // 头部几何载体（挂在颈顶骨下）
    this.headLock = this.opts?.headLock ?? 0.28; // 头随颈倾摆比例（视线锁定降级）
    this.spine = built.spine;          // 胸腔锚骨 (Spine_Chest)
    this.wings = built.wings;
    this.tail = built.tail;
    // 腿骨接通（旧版 built.legs 从未赋值给 this，双腿因此是焊死的装饰件）：
    // GoldenPheasant 给出 hip/knee/foot 三段（数组元素即 hip 组，另挂 .knee/.foot/.side）；
    // 通用禽体只有单段网格 → _legRig=false，不做迈步（避免绕网格中心乱转）。
    this.legs = Array.isArray(built.legs) ? built.legs : [];
    // PLUMAGE_UNIFY=false 时即便 builder 给了三段腿骨也一律无视 → 双腿焊死（旧观回滚）
    this._legRig = PLUMAGE_UNIFY && this.legs.length > 0 && !!(this.legs[0].knee || this.legs[0].foot);
    this._bobRoot = PLUMAGE_UNIFY ? (built.bob ?? null) : null;   // 躯干起伏载体（不含双腿）
    this._bobBaseY = this._bobRoot ? this._bobRoot.position.y : 0;
    // DISPLAY 警报姿态要用「颈羽张」：GoldenPheasant 现真正返回披肩网格与冠羽组
    //（通用禽体 buildAvianBody 不返回这两项 → null，_displayPose 自动跳过，不报错）
    this.cape = built.cape ?? null;
    this.crest = built.crest ?? null;
    // 尾羽独立骨链（pheasant-4）：GoldenPheasant 每片尾羽一个 pivot；通用禽体无此项 → 空数组，_tailFan 自动跳过
    this.tailFeathers = Array.isArray(built.tailFeathers) ? built.tailFeathers : [];
    this.proceduralParts = built.parts;
  }

  /**
   * 异速生长推进（allometric growth）
   * ageK 0→1 只改「比例」：尾羽最后抽长、披肩如折扇撑开、头身比收敛、冠羽/腿长跟进；
   * sizeK 只改「绝对体型」。二者解耦，幼鸟因此不是「缩小的成鸟」。
   * Interactive Engine 若自行接管成长，改调 setGrowth(ageK, sizeK) 即可（会关闭自动推进）。
   */
  _grow(dt) {
    if (!this._autoGrow || !(dt > 0)) return;
    const a0 = this.ageK, s0 = this.sizeK;
    if (this.ageK < 1) this.ageK = Math.min(1, this.ageK + dt / CHICK_GROWTH_SECONDS);
    if (this.sizeK < this._adultSizeK) {
      this.sizeK = Math.min(this._adultSizeK,
        this.sizeK + (dt / CHICK_GROWTH_SECONDS) * (this._adultSizeK - this._sizeK0));
    }
    if (this.ageK !== a0 && this._setAge) this._setAge(this.ageK);
    if (this.sizeK !== s0 && !this.carried && this.state !== S.CAUGHT) this.group.scale.setScalar(this.sizeK);
    if (this.ageK >= 1 && this.sizeK >= this._adultSizeK) this._autoGrow = false;
  }

  /** 供 Interactive Engine / 外部调用的成长接口：同时推进年龄（比例）与体型（绝对大小） */
  setGrowth(ageK, sizeK) {
    if (ageK != null) {
      this.ageK = THREE.MathUtils.clamp(ageK, 0, 1);
      this._autoGrow = false;                 // 交由外部接管，停止自动推进
      if (this._setAge) this._setAge(this.ageK);
    }
    if (sizeK != null) {
      this.sizeK = sizeK;
      this._adultSizeK = Math.max(this._adultSizeK, sizeK);
      if (!this.carried && this.state !== S.CAUGHT) this.group.scale.setScalar(sizeK);
    }
    return this;
  }

  // ---------- 行为层 ----------
  update(dt, time, tigerPos) {
    this._dt = dt;
    const cfg = this.config.pheasant;
    if (!cfg.enabled) { this.group.visible = false; return; }
    this._grow(dt); // 异速生长：雏 → 亚成 → 成鸟（ageK 管比例，sizeK 管体型）

    // 被获：坠地 → 隐匿 → 延时重生回觅食点（被叼中则由虎口携带，跳过落地逻辑）
    if (this.state === S.CAUGHT) {
      if (this.carried) {
        // 叼运中：位置由虎口头骨携带；计时兜底防卡死
        this._respawn -= dt;
        if (this._respawn <= 0 && this.mortal) { // 族群制：不重生
          this.carried = false; this.group.removeFromParent(); this.dead = true; return;
        }
        if (this._respawn <= 0) { // 理论上虎会先放下；兜底直接重生
          this.carried = false;
          this._pickRespawnSpot(tigerPos);
          this.pos.copy(this.forageSpot);
          this.group.position.copy(this.forageSpot);
          this.group.rotation.set(0, 0, 0);
          this.group.scale.setScalar(this.sizeK);
          this.group.visible = true;
          this.state = S.FORAGE;
        }
        this.stateLabel = this.state;
        return;
      }
      const ground = groundHeight(this.pos.x, this.pos.z);
      this.pos.y = Math.max(ground, this.pos.y - dt * 5);
      this.group.position.copy(this.pos);
      this._respawn -= dt;
      if (this._dropped > 0) { // 献获放下：横陈片刻后隐匿
        this._dropped -= dt;
        if (this._dropped <= 0) this.group.visible = false;
      } else if (this._respawn < (cfg.respawnDelay ?? 20) - 0.8) this.group.visible = false;
      if (this.mortal && !this.group.visible) { this.dead = true; return; } // 族群制：献获后即逝
      if (this._respawn <= 0) {
        this._pickRespawnSpot(tigerPos);
        this.pos.copy(this.forageSpot);
        this.group.visible = true;
        this.state = S.FORAGE;
        this._walkTimer = 0;
      }
      this.stateLabel = this.state;
      return;
    }
    this.group.visible = true;

    const tigerDist = tigerPos
      ? Math.hypot(tigerPos.x - this.pos.x, tigerPos.z - this.pos.z)
      : Infinity;
    this._tigerDist = tigerDist;
    // 展示态安全阀：虎逼近（进入警戒距离）→ 立即还原羽衣回觅食，绝不张着羽被后续 ALERT/RUN/FLEE 带走
    if (this.state === S.DISPLAY && tigerDist < (cfg.alertDistance ?? 10)) {
      this._displayStateLeft = 0;
      this.setDisplay(false);          // 复用既有还原：披肩/冠羽/尾羽逐片归位
      this.state = S.FORAGE;
      this._restMode = null;
      this._walkTimer = 0;
      this._restSettle(this._dt || 0.016);
    }

    // 群体警报总线：登记成员 + 查最近一次警报（波浪式扩散的入口）
    const bus = FLOCK_BUS ? getFlockBus(this) : null;
    if (bus) {
      bus.join(this);
      if (this._alarmWait <= 0 && bus.seq !== this._alarmSeen && time - bus.at < FLOCK.alarmMemory
          && (this.state === S.FORAGE || this.state === S.DRINK || this.state === S.DRINKING)) {
        const d = Math.hypot(bus.pos.x - this.pos.x, bus.pos.z - this.pos.z);
        if (d < FLOCK.alarmRadius) {
          this._alarmSeen = bus.seq;
          // 0.15~0.6s 随机延迟 + 距离项 → 全群先后炸开，而非同一帧齐刷刷起飞
          this._alarmWait = THREE.MathUtils.clamp(
            FLOCK.waveMin + Math.random() * FLOCK.waveJitter
              + (d / FLOCK.alarmRadius) * FLOCK.waveSpread,
            FLOCK.waveMin, FLOCK.waveMax);
        }
      }
    }

    // 感知层：fear 分级 —— 远警觉（冻结观察）、近奔逃、奔逃后惊飞
    // S.HOP 必须同列豁免：蓄力段猛虎仍在 fleeDistance 内，否则会被感知层打回 RUN 而永远飞不出去
    if (![S.RUN, S.FLEE, S.PERCH, S.RETURN, S.HOP].includes(this.state)) {
      if (this._alarmWait > 0) {
        // 同伴已惊：先冻结示警（ALERT），到自己的波次点再转 RUN → 波浪式而非同时
        if (this.state !== S.ALERT) { this._prevState = this.state; this.state = S.ALERT; }
        this._alarmWait -= dt;
        if (this._alarmWait <= 0) { this._alarmWait = 0; this._enterRun(tigerPos, time, true); }
      } else if (tigerDist < cfg.fleeDistance) {
        this._enterRun(tigerPos, time, false);   // 本鸟即警报源：进入 RUN 同时向全群广播
      } else if (tigerDist < (cfg.alertDistance ?? 10)) {
        if (this.state !== S.ALERT) { this._prevState = this.state; this.state = S.ALERT; }
      } else if (this.state === S.ALERT) {
        this.state = this._prevState && this._prevState !== S.ALERT ? this._prevState : S.FORAGE;
      }
    }

    this._gaitDrive = 0;
    this._tremor = 0;   // 展示态抖动每帧重算；非展示态恒 0 → _gaitBody 逐位等价旧式（零副作用）
    // 沙浴俯身的 group.rotation.x 回正：非觅食态一律平滑归零，避免污染奔逃/蓄力/飞行姿态
    if (this.state !== S.FORAGE) this.group.rotation.x *= Math.max(0, 1 - dt * 8);
    switch (this.state) {
      case S.ALERT: this._alert(dt, time, tigerPos); break;
      case S.RUN: this._run(dt, time, tigerPos); break;
      case S.DISPLAY: this._displayStep(dt, time); break;
      case S.FORAGE: this._forage(dt, time); break;
      case S.DRINK: this._gotoDrink(dt); break;
      case S.DRINKING: this._drinking(dt, time); break;
      case S.HOP: this._hopStep(dt, time); break;
      case S.FLEE: case S.RETURN: this._fly(dt, time); break;
      case S.PERCH: {
        this._perchLeft -= dt;
        this._idlePose(time);
        if (this._perchLeft <= 0 && tigerDist > cfg.returnDistance) {
          this._takeOff(this.forageSpot, S.RETURN);
        }
        break;
      }
    }

    // 步态：相位由「本帧实际位移」推进 → 躯干起伏 + 双腿交替迈步（骨骼层，不再碰 pos.y）。
    // 空中（FLEE/RETURN）drive 归零，腿脚与躯干平滑收势归位，落地后自然衔接踱步。
    if (GAIT_ANIM) {
      this._gaitStep(dt, (this.state === S.FLEE || this.state === S.RETURN) ? 0 : this._gaitDrive);
    }

    this._dustStep(dt);   // 沙浴扬尘粒子推进（无粒子时首行即返回，零开销）

    if (this.state !== S.FLEE && this.state !== S.RETURN) {
      this.pos.y = groundHeight(this.pos.x, this.pos.z);
    }
    this.group.position.copy(this.pos);
    this.stateLabel = this.state;
  }

  /** 被虎飞扑捕获：坠地 → 隐匿 → 延时重生 */
  _caught() {
    if (this.state === S.CAUGHT) return;
    this.state = S.CAUGHT;
    this._respawn = this.config.pheasant.respawnDelay ?? 20;
    this.group.visible = true;
    // 被获即收起静息子姿态与扬尘（CAUGHT 分支提前 return，_dustStep 不会再被调用）
    this._restMode = null;
    this._dustKick = 0;
    this._displayExit();
    if (this._dust) { this._dust.pts.visible = false; this._dust.mat.opacity = 0; }
  }

  /** 被叼起：挂到虎的头骨上（口中），保持可见、垂死下垂；已挂载时允许换挂（前爪→口衔） */
  _carriedBy(headBone) {
    if (this.state === S.CAUGHT && this.carried && this.group.parent === headBone) return;
    this.state = S.CAUGHT;
    this.carried = true;
    this._respawn = this.config.pheasant.respawnDelay ?? 20;
    headBone.add(this.group);
    this.group.position.set(0, -0.07, 0.34); // 叼在口中
    this.group.rotation.set(0.5, 0, 1.25);   // 垂坠姿态
    this.group.scale.setScalar(0.85 * this.sizeK);
    this.group.visible = true;
  }

  /** 被放下（献于母前）：交还场景、落地横陈，片刻后隐匿重生 */
  _dropAt(scene, worldPos) {
    scene.add(this.group);
    this.group.position.copy(worldPos);
    this.group.rotation.set(0, 0, 1.4);
    this.group.scale.setScalar(this.sizeK);
    this.pos.copy(worldPos);
    this.carried = false;
    this._dropped = 1.2;
  }

  /** 警觉：冻结立定、面向威胁、颈羽微张（危险未近则不逃） */
  _alert(dt, time, tigerPos) {
    if (tigerPos) {
      this.group.rotation.y = Math.atan2(tigerPos.x - this.pos.x, tigerPos.z - this.pos.z);
    }
    if (this.isGlb) this.modelRoot.rotation.x = -0.12;
    else this._neckKinematics(dt, time, "alert"); // 昂颈张望 + 视线锁定
    // 翼根微张欲起（小幅高频颤翅）：相位走个体化扑翼时钟，不再与同屏其它个体同相
    this._flapAdvance(dt, 0.35, 0);
    const aw = Math.sin(this._flapTheta);
    this._wingKinematics(1.0 + aw * 0.08, aw * 0.3, 0.35);   // 翼根微张欲起：上抬相折腕收羽
  }

  /** 进入奔逃：登记为新的警报源（波浪扩散起点），并给出本个体各异的奔逃时长 */
  _enterRun(tigerPos, time, follower) {
    const cfg = this.config.pheasant;
    const base = cfg.runDuration ?? 1.2;
    this.state = S.RUN;
    // 首发满程、跟随者短程，再乘个体离散 → 惊飞时刻自然分叉，不再被同一根线牵着
    this._runCap = base * (follower ? FLOCK.followerRunK : 1) * (0.85 + Math.random() * 0.35);
    this._runLeft = this._runCap;
    this._runTotal = 0;
    this._runTarget = null;
    this._runReeval = 0;
    this._displayLeft = null;
    this._alarmWait = 0;
    this._restMode = null;
    if (this._displayOn) this.setDisplay(false);   // 从 DISPLAY/警报姿态转 RUN 时先收羽，避免张着披肩奔逃
    this._displayStateLeft = 0;
    this._restSettle(this._dt || 0.016);
    this._raiseAlarm(tigerPos, time);
  }

  /** 发出警报：向全群广播 + 可选警报啭鸣（0.8s 节流，避免同屏叠成一片） */
  _raiseAlarm(tigerPos, time) {
    const bus = getFlockBus(this);
    if (bus) { bus.alarm(this, this.pos, tigerPos, time); this._alarmSeen = bus.seq; }
    if (!ALARM_CALL_AUDIO) return;
    if (time - (this._lastCall ?? -99) < 0.8) return;
    this._lastCall = time;
    this._alarmCall();
  }

  /** 可选 WebAudio 警报啭鸣：两声短促下滑啭鸣。全程 try-catch，失败即静默降级。 */
  _alarmCall() {
    try {
      if (typeof window === "undefined") return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!BirdAgent._actx) BirdAgent._actx = new AC();
      const ac = BirdAgent._actx;
      if (ac.state === "suspended" && ac.resume) {
        const p = ac.resume();
        if (p && p.catch) p.catch(() => {});
      }
      const t0 = ac.currentTime + 0.01;
      for (let i = 0; i < 2; i++) {
        const o = ac.createOscillator(), g = ac.createGain();
        const s = t0 + i * 0.16;
        o.type = "triangle";
        o.frequency.setValueAtTime(2600 + Math.random() * 300, s);
        o.frequency.exponentialRampToValueAtTime(1500, s + 0.11);
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.045, s + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.13);
        o.connect(g); g.connect(ac.destination);
        o.start(s); o.stop(s + 0.15);
      }
    } catch (e) { /* 静默：音频不可用不影响行为 */ }
  }

  /** DISPLAY 警报姿态进入：记下披肩/冠羽当前缩放与披肩倾角作为还原基准 */
  _displayEnter() {
    this._capeK0 = this.cape ? this.cape.scale.x : 0;
    this._crestK0 = this.crest ? this.crest.scale.x : 0;
    this._capeRx0 = this.cape ? this.cape.rotation.x : 0;
  }
  /** DISPLAY 警报姿态退出：披肩/冠羽/尾羽一律还原（起飞前必调，避免张着羽飞走） */
  _displayExit() {
    if (this.cape && this._capeK0) this.cape.scale.setScalar(this._capeK0);
    if (this.crest && this._crestK0) this.crest.scale.setScalar(this._crestK0);
    if (this.cape) this.cape.rotation.x = this._capeRx0 ?? 0;
    this._capeK0 = 0; this._crestK0 = 0; this._capeRx0 = 0;
    this._displayOn = false;
    this._tailFan(0, 0);
  }
  /**
   * 展示姿态入口（pheasant-4）：披肩立扇 + 尾羽逐片 fan。
   * 供后续状态机（S.DISPLAY / 求偶宣示）直接调用；本代不改状态机，
   * 仅由既有「RUN → 虎逼近 → 起飞前警报 DISPLAY」段复用 → 画面立即可见。
   * @param {boolean} on true 展开 / false 还原基准
   */
  setDisplay(on) {
    const want = !!on;
    if (want === !!this._displayOn) return this;
    this._displayOn = want;
    if (want) { this._displayEnter(); this._displayApply(1); } else this._displayExit();
    return this;
  }
  /** 展示姿态的即时施加（k=0 收起 → 1 全开）：披肩立起成扇、冠羽张、尾羽逐片 fan */
  _displayApply(k) {
    if (this.isGlb || !(k > 0)) return;
    if (this.cape) {
      if (this._capeK0) this.cape.scale.setScalar(this._capeK0 * (1 + 0.45 * k));
      this.cape.rotation.x = (this._capeRx0 ?? 0) + 0.46 * k;
    }
    if (this.crest && this._crestK0) this.crest.scale.setScalar(this._crestK0 * (1 + 0.3 * k));
    this._tailFan(0.9 * k, 0.6 * k);
  }
  /** 起飞前 0.3s DISPLAY：颈羽（披肩）张、冠羽张、尾半开上翘、昂颈扫视、翼根微张欲起 */
  _displayPose(dt, time) {
    const k = Math.min(dt * 10, 1);
    if (!this.isGlb) {
      this._neckKinematics(dt, time, "alert");
      this._displayApply(1);                                 // 披肩立扇 + 冠羽张 + 尾羽逐片 fan
      this.tail.rotation.x += (0.46 - this.tail.rotation.x) * k;
      const trem = Math.sin(time * 26) * 0.06;
      this._wingKinematics(0.78 + trem, trem * 2, 0.5);      // 肩+肘+腕串联，上抬相折腕
    }
    this._applyHopY(0.018);                        // 微微撑起蓄势（只动 bob，双腿仍踏地）
    this._gaitK *= Math.max(0, 1 - dt * 12);       // 迈步快速收势
  }

  /**
   * 展示态（S.DISPLAY · 雄鸟求偶宣示）：披肩立扇 + 冠羽张 + 尾羽逐片 fan + 昂颈 + 全身高频小幅抖动。
   * 到时即 setDisplay(false) 还原羽衣回觅食；虎逼近由 update 的安全阀抢先接管，同样走 _displayExit。
   * 抖动只作用于躯干载体 bob（经 _tremor 由 _gaitBody 叠加），双腿仍钉在地面踏地 → 三段腿骨步态不被污染。
   */
  _displayStep(dt, time) {
    this._displayStateLeft -= dt;
    if (this._displayStateLeft <= 0) {
      this._displayStateLeft = 0;
      this.setDisplay(false);                 // 还原披肩/冠羽缩放与披肩倾角、尾羽逐片归位
      this.state = S.FORAGE;
      this._restMode = null;
      this._walkTimer = 0;
      this._restSettle(dt);
      return;
    }
    const k = Math.min(dt * 8, 1);
    if (!this.isGlb) {
      this._neckKinematics(dt, time, "alert");           // 昂颈张望（长颈笔直高昂 + 头部高频扫视）
      this._displayApply(1);                             // 披肩立扇 + 冠羽张 + 尾羽逐片 fan
      this.tail.rotation.x += (0.30 - this.tail.rotation.x) * k;   // 尾根微抬，扇面正对观察者
      this._wingKinematics(0.30, 0, 0.18);               // 双翼微张，露出腕部指状羽（肩-肘-腕串联）
    }
    this._tremor = Math.sin(time * DISPLAY.tremHz) * DISPLAY.tremAmp;  // 全身高频小幅抖动
    this._applyHopY(Math.abs(this._tremor) * 0.3);       // 抖动耦合的躯干微弹（只动 bob）
    this._gaitK *= Math.max(0, 1 - dt * 12);             // 立定收势：展示中不再迈步
  }

  /**
   * 逃逸落点（pheasant-7）：8 方向 × 6/10/14m 共 24 个候选评分取最高。
   * 得分 = coverDensity*2 + distToTiger*0.3 - flockCrowding + 栖止点亲和。
   * → 逃逸目标随栖木/地形分叉，候选方向互相避让，全群不再朝大致相同方向飞走。
   * FLOCK_BUS=false 时整体退回 _escapeTargetLegacy（旧观）。
   */
  _escapeTarget(tigerPos, bus) {
    if (!FLOCK_BUS) return this._escapeTargetLegacy(tigerPos);
    const away = new THREE.Vector3().subVectors(this.pos, tigerPos).setY(0);
    const base = away.lengthSq() > 1e-6 ? Math.atan2(away.x, away.z) : Math.random() * Math.PI * 2;
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < 8; i++) {
      const a = base + i * (Math.PI / 4) + (Math.random() - 0.5) * 0.34;
      for (const dist of [6, 10, 14]) {
        const x = this.pos.x + Math.sin(a) * dist;
        const z = this.pos.z + Math.cos(a) * dist;
        if (Math.abs(x) > 38 || Math.abs(z) > 38) continue;
        if (distToStream(x, z) < 2.3) continue;                 // 避开河床
        const td = tigerPos ? Math.hypot(x - tigerPos.x, z - tigerPos.z) : dist;
        const score = coverDensity(x, z) * 2 + td * 0.3
          - this._flockCrowding(x, z, bus)
          + (1 - Math.min(Math.hypot(x - this.perchSpot.x, z - this.perchSpot.z) / 16, 1)) * FLOCK.perchW;
        if (score > bestScore) { bestScore = score; best = new THREE.Vector3(x, 0, z); }
      }
    }
    return best ?? this._escapeTargetLegacy(tigerPos);
  }

  /** 旧版逃逸落点（回滚保留 · FLOCK_BUS=false 时启用）：固定 14m + 避开河床，5 个候选角 */
  _escapeTargetLegacy(tigerPos) {
    const away = new THREE.Vector3().subVectors(this.pos, tigerPos).setY(0);
    const base = away.lengthSq() > 1e-6 ? Math.atan2(away.x, away.z) : Math.random() * Math.PI * 2;
    for (const off of [0, 0.7, -0.7, 1.4, -1.4]) {
      const a = base + off;
      const x = this.pos.x + Math.sin(a) * 14, z = this.pos.z + Math.cos(a) * 14;
      if (Math.abs(x) < 38 && Math.abs(z) < 38 && distToStream(x, z) > 2.3) {
        return new THREE.Vector3(x, 0, z);
      }
    }
    return this.perchSpot.clone();
  }

  /** 拥挤惩罚：候选点 3m 内有同伴即扣分 → 候选方向互相避让，全群不再挤向同一处 */
  _flockCrowding(x, z, bus) {
    if (!bus) return 0;
    let p = 0;
    for (const m of bus.members) {
      if (m === this || m.dead || !m.group || !m.group.visible) continue;
      const d = Math.hypot(x - m.pos.x, z - m.pos.z);
      if (d < FLOCK.crowdR) p += (1 - d / FLOCK.crowdR) * FLOCK.crowdW;
      // 只看同伴当前位置时，6~14m 外的候选永远 >3m、惩罚恒为 0，全群仍挤向同一落点。
      // 同时惩罚同伴已选的奔逃/飞行目标（_runTarget），波浪后到的鸟会避开先到的落点 → 目标分叉。
      const tgt = m._runTarget || (m.state === S.RUN || m.state === S.HOP || m.state === S.FLEE ? m._target : null);
      if (tgt) {
        const td = Math.hypot(x - tgt.x, z - tgt.z);
        if (td < FLOCK.crowdR) p += (1 - td / FLOCK.crowdR) * FLOCK.crowdW;
      }
    }
    return p;
  }

  /** 重生落点：随机落在远离溪涧的林缘/雪坡处（距虎 ≥14m）。
   *  同时按新觅食点重算饮水点，使重生后行为（饮水/避险）自然衔接。 */
  _pickRespawnSpot(tigerPos) {
    const spot = randomPheasantSpot({ avoid: tigerPos, minStreamDistance: 8.0 });
    this.forageSpot.copy(spot);
    this.perchSpot.copy(randomPheasantPerchSpot(spot, { minStreamDistance: 8.0 }));
    this._target.copy(this.forageSpot);
    // 重生即重置群体警报与静息子行为：新地点重掷行为轮盘，且不再跟随上一世代的警报
    this._alarmWait = 0;
    this._alarmSeen = 0;
    this._restMode = null;
    this._walkTimer = 0;
    this._restSettle(0.2);
    // 重算饮水点：距新觅食点最近的溪岸
    let best = null, bd = Infinity;
    for (let i = 0; i <= 60; i++) {
      const p = streamCurve.getPointAt(i / 60);
      const d = p.distanceTo(this.forageSpot);
      if (d < bd) { bd = d; best = p.clone(); }
    }
    const toBank = new THREE.Vector3().subVectors(this.forageSpot, best).setY(0).normalize();
    this.drinkSpot = best.clone().addScaledVector(toBank, 1.05);
    this.drinkSpot.y = 0;
  }

  /**
   * 奔逃（pheasant-7）：钻向栖境评分选出的密灌方向，每 0.35s 重评 → 随虎位/地形分叉。
   * 只有虎被逼到 fleeDistance*0.55 以内才插入 0.3s DISPLAY 警报姿态后爆发性起飞；
   * 否则只再钻一小段灌丛就起飞（每只 _runCap 各异 → 惊飞时刻自然分叉）。
   */
  _run(dt, time, tigerPos) {
    const cfg = this.config.pheasant;
    const bus = FLOCK_BUS ? getFlockBus(this) : null;
    this._runLeft -= dt;
    this._runTotal = (this._runTotal ?? 0) + dt;
    const td = tigerPos ? Math.hypot(tigerPos.x - this.pos.x, tigerPos.z - this.pos.z) : Infinity;

    // 奔逃目标重评：不再「一律背向虎直线跑 14m」
    this._runReeval = (this._runReeval ?? 0) - dt;
    if (!this._runTarget || this._runReeval <= 0) {
      this._runTarget = this._escapeTarget(tigerPos ?? this.pos, bus);
      this._runReeval = 0.35;
    }
    this._target.copy(this._runTarget);

    if (this._runLeft <= 0) {
      const pressed = td < cfg.fleeDistance * FLOCK.pressureK;
      // 虎已逼到跟前：DISPLAY 警报姿态（颈羽张、尾半开）→ 爆发性起飞
      if (pressed && this._displayLeft == null) {
        this._displayLeft = FLOCK.displayDur;
        this.setDisplay(true);
      }
      if (this._displayLeft != null) {
        this._displayLeft -= dt;
        this._displayPose(dt, time);
        if (this._displayLeft <= 0) {
          this._displayLeft = null;
          this.setDisplay(false);
          this._takeOff(this._runTarget ?? this._escapeTarget(tigerPos ?? this.pos, bus), S.FLEE);
        }
        return;
      }
      // 虎未逼近：再钻一小段密灌（额度用尽即起飞，兜底防卡死在 RUN）
      if (this._runTotal < (this._runCap ?? 1.2) + FLOCK.runExtra) {
        this._runLeft = 0.25 + Math.random() * 0.2;
        this._runTarget = null;
        this._runReeval = 0;
        return;
      }
      this._takeOff(this._runTarget ?? this._escapeTarget(tigerPos ?? this.pos, bus), S.FLEE);
      return;
    }

    this._walkToward(dt, this.opts.walkSpeed * 2.8);
    // 贴地疾窜的扑扇：同样走个体化扑翼时钟（初相/速率各自离散），非对称波形下扑更沉
    const flap = this._flapAdvance(dt, 0.85, 0);
    this._wingKinematics(1.4 + flap * 0.62, flap, 0.75);     // 贴地疾窜：肩+肘+腕串联扑扇
    if (this.isGlb) this.modelRoot.rotation.x = 0.2;
    else this._neckKinematics(dt, time, "extend"); // 颈前伸减阻
  }

  /**
   * 觅食 + 静息行为轮盘（pheasant-7）
   * r<0.55 啄食 / r<0.75 踱步 / r<0.85 PREEN 尾尾腺梳理 / r<0.92 DUSTBATH 卧地刨沙 / 其余静立。
   * 轮盘由 _walkTimer 驱动；外部置 _walkTimer=0 即强制重掷（落地/重生后自然衔接）。
   */
  _forage(dt, time) {
    const cfg = this.config.pheasant;
    // 展示态触发（DISPLAY_STATE=false 时整段短路，永不进入）：
    // 觅食/静息中 + 虎不在警戒距离内 + 距上次展示超过 minGap → 按 rate 低概率进入求偶宣示。
    if (DISPLAY_STATE && this._displayStateLeft <= 0
        && time - (this._lastDisplayAt ?? -99) > DISPLAY.minGap
        && (this._tigerDist ?? Infinity) > (cfg.alertDistance ?? 10)
        && Math.random() < DISPLAY.rate * dt) {
      this._displayStateLeft = DISPLAY.durMin + Math.random() * (DISPLAY.durMax - DISPLAY.durMin);
      this._lastDisplayAt = time;
      this._restMode = null;
      this._restSettle(dt);            // 先收理羽/沙浴等临时姿态，再干净地起展示
      this.state = S.DISPLAY;
      this.setDisplay(true);           // 披肩立扇 + 冠羽张 + 尾羽逐片 fan
      return;
    }
    this._drinkClock += dt;
    this._walkTimer -= dt;
    if (this._drinkClock > cfg.drinkInterval) {
      this.state = S.DRINK;
      this._target.copy(this.drinkSpot);
      this._restMode = null;
      this._restSettle(dt);
      return;
    }
    if (!this._restMode || this._walkTimer <= 0) this._restRoll();
    const m = this._restMode;
    if (m === "walk") {
      this._walkToward(dt, this.opts.walkSpeed);
      this._restSettle(dt);
      if (this.isGlb) this.modelRoot.rotation.x *= 0.9;
      else this._neckKinematics(dt, time, "walk"); // 踱步探头顿挫（S 型长颈 + 视线锁定）
      this._idleWings();
    } else if (m === "peck") {
      // 停下啄食：颈以 rest 微呼吸，头部局部点头（叠加在视线锁定之上）
      this._walkToward(dt, this.opts.walkSpeed * 0.3);
      this._restSettle(dt);
      this._peck -= dt;
      const k = Math.abs(Math.sin(time * 14));
      if (this.isGlb) this.modelRoot.rotation.x = k * 0.35;
      else { this._neckKinematics(dt, time, "rest"); if (this.headGroup) this.headGroup.rotation.x += k * 0.9; }
      this._idleWings();
    } else if (m === "preen") {
      this._preen(dt, time);
    } else if (m === "dust") {
      this._dustBath(dt, time);
    } else {
      // 静立：雉类常见的定身张望，长时间盯屏不再只有随机啄地
      this._restSettle(dt);
      this._idleWings();
      if (this.isGlb) this.modelRoot.rotation.x = Math.sin(time * 1.6) * 0.02;
      else this._neckKinematics(dt, time, "rest");
    }
  }

  /** 静息行为轮盘（概率分配见诊断卡 pheasant-7） */
  _restRoll() {
    const r = Math.random();
    this._restPhase = Math.random() * Math.PI * 2;
    if (r < 0.55) {                       // 啄食
      this._restMode = "peck";
      this._walkTimer = 1.4 + Math.random() * 1.8;
      this._peck = this._walkTimer;
      const a = Math.random() * Math.PI * 2, rr = Math.random() * 0.5;
      this._target.set(this.forageSpot.x + Math.cos(a) * rr, 0, this.forageSpot.z + Math.sin(a) * rr);
    } else if (r < 0.75) {                // 踱步
      this._restMode = "walk";
      this._walkTimer = 1.6 + Math.random() * 2.2;
      const a = Math.random() * Math.PI * 2, rr = Math.random() * 1.6;
      this._target.set(this.forageSpot.x + Math.cos(a) * rr, 0, this.forageSpot.z + Math.sin(a) * rr);
    } else if (r < 0.85) {                // PREEN 尾尾腺梳理
      this._restMode = "preen";
      this._walkTimer = 2.4 + Math.random() * 2.2;
      this._preenSide = Math.random() < 0.5 ? -1 : 1;
      this._restSettle(this._dt || 0.016);
    } else if (r < 0.92) {                // DUSTBATH 卧地刨沙
      this._restMode = "dust";
      this._walkTimer = 2.8 + Math.random() * 2.4;
      this._dustSpawned = 0;
      this._dustPrevPump = 0;
      this._restSettle(this._dt || 0.016);
    } else {                              // 静立
      this._restMode = "stand";
      this._walkTimer = 1.0 + Math.random() * 1.6;
      this._restSettle(this._dt || 0.016);
    }
  }

  /** PREEN：头扭向尾根一侧、颈大幅后弯下探，颈侧/胁羽反复蹭过尾羽基部（尾羽微张让路） */
  _preen(dt, time) {
    this._restPhase = (this._restPhase ?? 0) + dt * 7.5;
    const s = Math.sin(this._restPhase);
    const side = this._preenSide ?? 1;
    this.group.rotation.x *= Math.max(0, 1 - dt * 8);   // 从沙浴俯身回正，避免理羽时仍前倾
    if (!this.isGlb) {
      const n1 = this.head, n2 = this.headBone, hg = this.headGroup;
      const k = Math.min(dt * 8, 1);
      const setR = (o, x, y) => {
        o.rotation.x += (x - o.rotation.x) * k;
        o.rotation.y += (y - o.rotation.y) * k;
      };
      setR(n1, -0.5 + s * 0.14, side * 0.8);            // 颈根：后弯 + 侧扭向尾根
      setR(n2, -0.8 - s * 0.2, side * 0.4);             // 颈顶：反扣，头探到尾羽基部
      if (hg) {
        hg.rotation.x += (-0.45 + s * 0.28 - hg.rotation.x) * k;   // 头俯下蹭羽
        hg.rotation.y += (-side * 0.55 - hg.rotation.y) * k;
      }
      this.tail.rotation.x += (0.2 + Math.abs(s) * 0.12 - this.tail.rotation.x) * k;
      this._wingKinematics(0.14 + Math.abs(s) * 0.07, 0, 0);
    }
    this._applyHopY(0);
    this._crouchK = Math.max(0, (this._crouchK ?? 0) - dt * 4);
  }

  /** DUSTBATH：卧地、半张翅快速刨土，头反复点向地面，配 6~10 粒扬尘 */
  _dustBath(dt, time) {
    this._restPhase = (this._restPhase ?? 0) + dt * 13;
    const pump = Math.sin(this._restPhase);
    this._dustKick = 1;
    this._applyHopY(-0.055);                    // 卧地：躯干下沉（只动 bob，双腿仍踏地）
    this._crouchK = 1;                          // 半蹲屈膝（_gaitLegs 据此沉髋 + 屈膝）
    this.group.rotation.x = 0.2 + pump * 0.05;  // 俯身（update 对非觅食态回正）
    if (!this.isGlb) {
      const n1 = this.head, n2 = this.headBone, hg = this.headGroup;
      const k = Math.min(dt * 10, 1);
      n1.rotation.x += ((0.5 + pump * 0.4) - n1.rotation.x) * k;   // 颈下探啄沙
      n2.rotation.x += ((-0.4 - pump * 0.25) - n2.rotation.x) * k;
      if (hg) hg.rotation.x += ((0.3 - pump * 0.35) - hg.rotation.x) * k;
      this._wingKinematics(0.6 + Math.abs(pump) * 0.24, 0, 0.15);
      this.tail.rotation.x += (0.12 + pump * 0.06 - this.tail.rotation.x) * k;
    }
    // 刨土扬尘：只在 pump 上穿 0.82 时喷 2 粒（每刨一周期一次），单次沙浴累计 6~10 粒；
    // 旧版每帧判 pump>0.82 会在首个峰值连喷 10 粒、其余周期无尘，沙浴后半段看不到扬尘。
    if (pump > 0.82 && (this._dustPrevPump ?? 0) <= 0.82 && (this._dustSpawned ?? 0) < 10) {
      this._dustSpawned = (this._dustSpawned ?? 0) + 2;
      this._dustBurst(2);
    }
    this._dustPrevPump = pump;
  }

  /** 退出沙浴/理羽等临时姿态：屈膝、躯干下沉、俯身、尾张一律平滑归零 */
  _restSettle(dt) {
    const k = Math.min((dt || 0.016) * 8, 1);
    this._crouchK = (this._crouchK ?? 0) * (1 - k);
    if (this._crouchK < 0.01) this._crouchK = 0;
    this._dustKick = 0;
    const h = (this._hopY ?? 0) * (1 - k);
    this._applyHopY(Math.abs(h) < 0.0008 ? 0 : h);
    this.group.rotation.x *= (1 - k);
    if (this.tail) this.tail.rotation.x *= (1 - k);
    this._tailFan(0, 0);   // 尾羽逐片归位（落地张尾 / 展示 fan 收起）
  }

  /** 扬尘粒子池（世界坐标挂 scene：不随鸟体缩放，也不会被虎叼走） */
  _dustInit() {
    if (this._dust) return this._dust;
    const n = DUST.max;
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr[i * 3 + 1] = -999;
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      color: DUST.color, size: DUST.size, sizeAttenuation: true,
      transparent: true, opacity: 0, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    if (this.scene && this.scene.add) this.scene.add(pts);
    const vel = [];
    for (let i = 0; i < n; i++) vel.push(new THREE.Vector3());
    this._dust = { pts, geo, mat, n, vel, life: new Float32Array(n) };
    return this._dust;
  }

  _dustBurst(count) {
    const d = this._dustInit();
    if (!d || !d.pts.parent) return;
    const pos = d.geo.attributes.position;
    let spawned = 0;
    for (let i = 0; i < d.n && spawned < count; i++) {
      if (d.life[i] > 0) continue;
      const a = Math.random() * Math.PI * 2;
      d.life[i] = 0.45 + Math.random() * 0.4;
      pos.setXYZ(i, this.pos.x + Math.cos(a) * 0.035, this.pos.y + 0.02, this.pos.z + Math.sin(a) * 0.035);
      d.vel[i].set(Math.cos(a) * 0.22, 0.3 + Math.random() * 0.28, Math.sin(a) * 0.22);
      spawned++;
    }
    if (spawned) { d.pts.visible = true; pos.needsUpdate = true; }
  }

  _dustStep(dt) {
    const d = this._dust;
    if (!d || !d.pts.visible) return;
    const pos = d.geo.attributes.position;
    let alive = 0;
    for (let i = 0; i < d.n; i++) {
      if (d.life[i] <= 0) continue;
      d.life[i] -= dt;
      if (d.life[i] <= 0) { pos.setY(i, -999); continue; }
      alive++;
      const v = d.vel[i];
      v.y -= dt * 0.85;                          // 尘粒缓落
      v.x *= (1 - dt * 1.6); v.z *= (1 - dt * 1.6);
      pos.setXYZ(i, pos.getX(i) + v.x * dt, pos.getY(i) + v.y * dt, pos.getZ(i) + v.z * dt);
    }
    pos.needsUpdate = true;
    d.mat.opacity = Math.min(0.8, (alive / 5) * 0.8);
    if (alive === 0) { d.pts.visible = false; d.mat.opacity = 0; }
  }

  _gotoDrink(dt) {
    if (this._walkToward(dt, this.opts.walkSpeed * 1.2) < 0.1) {
      this.state = S.DRINKING;
      this._dipLeft = 3;
      this._dipTimer = 0;
      const dir = new THREE.Vector3().subVectors(this.drinkSpot, this.forageSpot).setY(0);
      this.group.rotation.y = Math.atan2(-dir.x, -dir.z);
    }
    this._idleWings();
  }

  _drinking(dt, time) {
    this._dipTimer -= dt;
    if (this._dipTimer <= 0) {
      this._dipLeft -= 1;
      this._dipTimer = 1.0;
    }
    const ph = (this._dipTimer % 1.0) * Math.PI;
    if (this.isGlb) this.modelRoot.rotation.x = Math.sin(ph) * 0.5;
    else {
      this._neckKinematics(dt, time, "extend");
      if (this.headGroup) this.headGroup.rotation.x += Math.sin(ph) * 1.05; // 低头饮水
    }
    if (this._dipLeft <= 0) {
      this._drinkClock = 0;
      this.state = S.FORAGE;
      if (this.isGlb) this.modelRoot.rotation.x = 0;
      else this._neckKinematics(dt, time, "rest");
    }
  }

  /** 起飞入口：新状态机下先插入 S.HOP 蓄力段（原地小跳 + 第一次大下扑），再进入 FLEE/RETURN */
  _takeOff(target, state) {
    this._displayExit();   // 收起 DISPLAY 警报姿态（披肩/冠羽还原），避免张着羽飞走
    if (!FLIGHT_STATE_MACHINE) return this._takeOffLegacy(target, state);
    this.state = S.HOP;
    this._hop = {
      t: 0,
      target: new THREE.Vector3(target.x, groundHeight(target.x, target.z), target.z),
      state,
    };
    this._crouchK = 0;
    this._flyPrevY = null;
  }

  /**
   * 蓄力小跳（S.HOP · FLIGHT.hopDur 秒）：躯干先沉 crouchY、双腿同步屈膝下蹲，
   * 双翼在弹起段完成第一次爆发性大下扑；末段躯干归零、朝向转正，随即交给 _beginFlight。
   * 只动躯干载体（bob）与腿骨，不动 pos.y —— 与贴地逻辑、步态系统零冲突。
   */
  _hopStep(dt, time) {
    const h = this._hop;
    if (!h) { this._hopY = 0; this._crouchK = 0; this.state = S.FORAGE; this._walkTimer = 0; return; }
    h.t += dt;
    const u = Math.min(h.t / FLIGHT.hopDur, 1);
    const ce = FLIGHT.crouchEnd;
    // 躯干竖直偏移：下蹲段沉到 crouchY；弹起段 lerp→0 叠加 sin 弧（峰值 hopY，两端严格为 0）
    const off = u < ce
      ? FLIGHT.crouchY * smooth01(u / ce)
      : THREE.MathUtils.lerp(FLIGHT.crouchY, 0, smooth01((u - ce) / (1 - ce)))
        + FLIGHT.hopY * Math.sin(((u - ce) / (1 - ce)) * Math.PI);
    this._applyHopY(off);
    this._crouchK = u < ce ? smooth01(u / ce) : Math.max(0, 1 - smooth01((u - ce) / 0.3));
    this._gaitK *= Math.max(0, 1 - dt * 10);   // 迈步快速收势，让双腿干净地进入下蹲姿态
    // 朝向：下蹲时先转正对准备飞方向（起飞不再侧身横着弹出去）
    const dir = new THREE.Vector3().subVectors(h.target, this.pos).setY(0);
    if (dir.lengthSq() > 1e-6) {
      const ty = Math.atan2(dir.x, dir.z);
      let dy = (ty - this.group.rotation.y) % (Math.PI * 2);
      if (dy > Math.PI) dy -= Math.PI * 2;
      if (dy < -Math.PI) dy += Math.PI * 2;
      this.group.rotation.y += dy * Math.min(dt * 10, 1);
    }
    if (!this.isGlb) {
      // 第一次大下扑：下蹲段收翼蓄力 → 弹起段一次大幅下压再上抬
      const d = THREE.MathUtils.clamp((u - ce) / (1 - ce), 0, 1);
      const wing = u < ce
        ? THREE.MathUtils.lerp(1.15, 0.55, smooth01(u / ce))
        : 0.55 + 1.55 * Math.sin(d * Math.PI * 0.9);
      this._wingKinematics(wing, u < ce ? 0.35 : -0.5, 0.25);   // 蓄力段收翼 / 弹起段展翼下压
      this.tail.rotation.x = THREE.MathUtils.lerp(0.1, 0.5, smooth01(u));
    }
    this._neckKinematics(dt, time, u < ce ? "rest" : "extend");
    if (u >= 1) {
      const target = h.target, st = h.state;
      this._hop = null;
      this._hopY = 0;
      this._crouchK = 0;
      this._beginFlight(target, st);
    }
  }

  /** 建立飞行段：时长随距离与紧张度非线性（短距起飞不再与长距滑翔同节奏） */
  _beginFlight(target, state) {
    const to = new THREE.Vector3(target.x, groundHeight(target.x, target.z), target.z);
    const dist = this.pos.distanceTo(to);
    const tension = this.opts.flightTension ?? (state === S.FLEE ? 1 : 0.45); // 惊飞紧张→短促；归飞从容→拖长
    this.state = state;
    this._flight = {
      from: this.pos.clone(),
      to,
      t: 0,
      dur: THREE.MathUtils.clamp(dist / 6.5, FLIGHT.durMin, FLIGHT.durMax) * (1 + 0.3 * (1 - tension)),
      tension,
    };
    this._flyPrevY = this.pos.y;
    this._hopY = 0;
    this._crouchK = 0;
  }

  /**
   * 扑翼时钟推进（个体化 + 状态化频率）
   * 相位按帧累积（dt × hz × 2π）→ 与墙钟/暂停/慢放解耦；初相 _flapPhase 与速率 _flapRate
   * 构造时随机离散 → 同屏多只各飞各的，不再齐刷刷同相位。
   * 频率随本帧爬升率在 flapHzMin~flapHzMax 间插值，再乘状态倍率（起飞×1.4 / 巡航×1.0 / 落地×0.6）。
   * @returns {number} 非对称波形值 ∈[-1,1]（下扑快、上抬慢）
   */
  _flapAdvance(dt, hzMul = 1, climb = 0) {
    const climbK = THREE.MathUtils.clamp((climb + 1) / 3, 0, 1);   // 下降→0，爬升→1
    const hz = THREE.MathUtils.clamp(
      (FLIGHT.flapHzMin + (FLIGHT.flapHzMax - FLIGHT.flapHzMin) * climbK) * this._flapRate * hzMul,
      2.5, 14);
    this._flapHz = hz;
    this._flapTheta += dt * hz * Math.PI * 2;   // 不取模：低频谐波（滑翔侧滚）也要连续
    return this._flapWave(this._flapTheta);
  }

  /** 非对称扑翼波形：双三角波（asin∘sin）叠加 → 下扑段陡、上抬段缓，取代对称正弦 */
  _flapWave(theta) {
    const a = Math.asin(Math.sin(theta));
    const b = Math.asin(Math.sin(theta + 0.9));
    return (a * 0.5 + b * 0.5) / 1.12;   // 1.12 为叠加峰值，归一到 ±1
  }

  /** 蓄力小跳/扑翼耦合的躯干偏移：优先叠加到步态载体 bob（双腿保持踏地），否则直接压躯干网格 */
  _applyHopY(off) {
    this._hopY = off;
    if (GAIT_ANIM && this._bobRoot) return;   // 由 _gaitBody 统一叠加，避免双写
    const carrier = this._bobRoot ?? this.body;
    if (!carrier) return;
    carrier.position.y = (this._bobRoot ? this._bobBaseY : this._bodyBaseY) + off;
  }

  _fly(dt, time) {
    if (!FLIGHT_STATE_MACHINE) return this._flyLegacy(dt, time);
    const f = this._flight;
    f.t += dt / f.dur;
    const t = Math.min(f.t, 1);
    const arc = this.opts.flightArc;
    const te = FLIGHT.takeoffEnd, ls = FLIGHT.landingStart;

    // 水平：smoothstep 速度曲线 → 起飞段加速、巡航最快、落地段减速（不再匀速直线砸下）
    const hp = t * t * (3 - 2 * t);
    this.pos.x = THREE.MathUtils.lerp(f.from.x, f.to.x, hp);
    this.pos.z = THREE.MathUtils.lerp(f.from.z, f.to.z, hp);

    // 垂直三段：TAKEOFF 爆冲（easeOutCubic ×1.15 弧高）/ CRUISE 平滑 / LANDING flare 拉平制动
    let phase, hzMul, spread, u;
    if (t < te) {
      u = t / te;
      const e = 1 - Math.pow(1 - u, 3);
      phase = "takeoff"; hzMul = 1.4; spread = 0.5 + 0.5 * e;
      this.pos.y = THREE.MathUtils.lerp(f.from.y, f.to.y, t) + e * arc * 1.15;
    } else if (t < ls) {
      u = (t - te) / (ls - te);
      phase = "cruise"; hzMul = 1; spread = 1;
      this.pos.y = THREE.MathUtils.lerp(f.from.y, f.to.y, t) + arc * (1.15 - 0.15 * smooth01(u));
    } else {
      u = (t - ls) / (1 - ls);
      phase = "landing"; hzMul = 0.6; spread = 1;
      this.pos.y = THREE.MathUtils.lerp(f.from.y, f.to.y, t)
        + arc * (1 - smooth01(u)) + FLIGHT.flareLift * Math.sin(u * Math.PI);
    }

    // 扑翼：本帧爬升率驱动频率 + 个体相位 + 非对称波形
    const climb = (this.pos.y - (this._flyPrevY ?? this.pos.y)) / Math.max(dt, 1e-6);
    this._flyPrevY = this.pos.y;
    const wave = this._flapAdvance(dt, hzMul, climb);
    // 躯干与扑翼反相耦合（下扑推气 → 躯干微升）；只作用于躯干载体，不污染 pos.y 的爬升率估计
    this._applyHopY(phase === "cruise" ? -wave * 0.02 : 0);

    const dir = new THREE.Vector3().subVectors(f.to, f.from);
    this.group.rotation.y = Math.atan2(dir.x, dir.z);
    this.group.rotation.x = keyLerp(FLIGHT_PITCH, t);   // 抬头爬升 → 近水平 → 抬头拉平 → 触地回正
    if (this.isGlb) {
      // 无翼骨可扑：滑翔 + 侧滚摆动（同样走个体化扑翼时钟）
      this.modelRoot.rotation.z = Math.sin(this._flapTheta * 0.25) * 0.12;
      this.modelRoot.rotation.x = 0.18;
    } else {
      const base = 1.5 - (1 - spread) * 0.45;           // 起飞段翼尚未完全展开
      const amp = 0.62 * (0.55 + 0.45 * spread);
      this._wingKinematics(base + wave * amp, wave, phase === "landing" ? 1 : spread * 0.55);
      // 尾羽：巡航半张；落地 flare 段张尾上翘制动（0.35 → 0.9 rad）+ 每片尾羽独立扇开上翘
      const flare = phase === "landing" ? smooth01(u) : 0;
      this.tail.rotation.x = THREE.MathUtils.lerp(FLIGHT.tailRest, FLIGHT.tailFlare, flare);
      this._tailFan(flare, flare);
      this._neckKinematics(dt, time, phase === "landing" ? "flare" : "extend");
    }
    if (f.t >= 1) {
      this.group.rotation.x = 0;
      if (this.isGlb) { this.modelRoot.rotation.z = 0; this.modelRoot.rotation.x = 0; }
      else { this.tail.rotation.x = 0; this._tailFan(0, 0); this._wingKinematics(0, 0, 0); }
      this._flyPrevY = null;
      this._applyHopY(0);
      if (this.state === S.FLEE) {
        this.state = S.PERCH;
        this._perchLeft = this.config.pheasant.perchTime;
      } else {
        this.state = S.FORAGE;
        this._walkTimer = 0;
      }
      this._flight = null;
    }
  }

  // ---------- 旧版飞行（回滚保留 · FLIGHT_STATE_MACHINE=false 时启用）----------
  // 对称 sin(tπ) 弧 + 全局 time*26 同频扑翼 + 线性时长：无蓄力、无 flare、群体同相位。
  _takeOffLegacy(target, state) {
    this.state = state;
    this._flight = {
      from: this.pos.clone(),
      to: new THREE.Vector3(target.x, groundHeight(target.x, target.z), target.z),
      t: 0,
      dur: Math.max(this.pos.distanceTo(target) / 6.5, 1.4),
    };
  }

  _flyLegacy(dt, time) {
    const f = this._flight;
    f.t += dt / f.dur;
    const t = Math.min(f.t, 1);
    this.pos.lerpVectors(f.from, f.to, t);
    this.pos.y = THREE.MathUtils.lerp(f.from.y, f.to.y, t) + Math.sin(t * Math.PI) * this.opts.flightArc;
    const dir = new THREE.Vector3().subVectors(f.to, f.from);
    this.group.rotation.y = Math.atan2(dir.x, dir.z);
    this.group.rotation.x = -0.25 + (t > 0.8 ? (t - 0.8) * 2 : 0);
    if (this.isGlb) {
      // 无翼骨可扑：滑翔 + 侧滚摆动
      this.modelRoot.rotation.z = Math.sin(time * 3.2) * 0.12;
      this.modelRoot.rotation.x = 0.18;
    } else {
      const flap = Math.sin(time * 26) * 0.95;
      for (const w of this.wings) w.pivot.rotation.z = w.side * (1.5 + flap * 0.6); // 翼根为轴绕肩扑扇
      this.tail.rotation.x = 0.35;
      this._neckKinematics(dt, time, "extend"); // 颈前伸减阻
    }
    if (f.t >= 1) {
      this.group.rotation.x = 0;
      if (this.isGlb) { this.modelRoot.rotation.z = 0; this.modelRoot.rotation.x = 0; }
      else this.tail.rotation.x = 0;
      if (this.state === S.FLEE) {
        this.state = S.PERCH;
        this._perchLeft = this.config.pheasant.perchTime;
      } else {
        this.state = S.FORAGE;
        this._walkTimer = 0;
      }
      this._flight = null;
    }
  }

  _idlePose(time) {
    if (this.isGlb) this.modelRoot.rotation.x = Math.sin(time * 2.2) * 0.03;
    else this._neckKinematics(this._dt || 0.016, time, "rest"); // 栖止微呼吸 S 摆
    this._idleWings();
  }

  /**
   * 鸟类长颈流体运动学（科学建模 · S 型曲线 + 探头顿挫）
   * 双颈骨相位差对冲 + 幂次顿挫正弦(pow3) + 视线锁定补偿，呈现在世界空间中
   * 「推进期颈后缩锁视线、锁定迈步期颈前探爆发」的非线性生物顿挫。
   * @param {string} mode 'walk' 踱步顿挫 | 'alert' 昂颈张望 | 'extend' 前伸(奔逃/惊飞) | 'flare' 落地拉平 | 'rest' 微呼吸
   */
  _neckKinematics(dt, time, mode = "rest") {
    if (this.isGlb) return; // GLB 模型无独立颈骨，跳过（沿用 modelRoot 整体俯仰）
    const n1 = this.head, n2 = this.headBone, hg = this.headGroup;
    const k = Math.min(dt * 9, 1); // 平滑趋近，避免阶跃跳变
    const setR = (o, x, y) => {
      o.rotation.x += (x - o.rotation.x) * k;
      o.rotation.y += (y - o.rotation.y) * k;
    };
    const L = this.headLock ?? 0.28;            // 头随颈倾摆比例（视线锁定降级）
    const lock = (x) => x * (1 - L);
    if (mode === "walk") {
      // 🦢 行走探头顿挫公式：高频步伐 + 幂次(pow3)让波形在过零处停顿、过渡时爆发
      // 相位源：行走时复用步态相位 _neckTick（与 _gait 同增量推进 → 头颈前送顿挫与落脚严格同相，
      // 不再是「头颈和身体各抖各的」）；立定/回滚时退回旧版 5.5 rad/s 墙钟频率，保持原观感。
      const tick = GAIT_ANIM ? (this._neckTick ?? time * 5.5) : time * 5.5;
      const step = Math.sin(tick);
      const jerk = Math.pow(Math.sin(tick), 3.0);        // 顿挫正弦（停顿→爆发）
      const jerkC = Math.pow(Math.cos(tick), 3.0);
      // 颈根(Neck_Lower)：向前下方压低并随步微摆
      const n1x = 0.15 + jerk * 0.25;
      const n1y = step * 0.08;
      // 颈顶(Neck_Upper)：带时间差(-0.4)反向对冲 → 形成 S 型天鹅颈（绝杀公式）
      const n2x = -0.25 - Math.pow(Math.sin(tick - 0.4), 3.0) * 0.35;
      const n2y = -Math.sin(tick - 0.4) * 0.08;
      n1.rotation.x += (n1x - n1.rotation.x) * k;
      n1.rotation.y += (n1y - n1.rotation.y) * k;
      n2.rotation.x += (n2x - n2.rotation.x) * k;
      n2.rotation.y += (n2y - n2.rotation.y) * k;
      // 头随颈尖一起运动：视线锁定补偿按 headLock 衰减，头保留大部分颈倾摆（不再世界静止，消除脱节）
      if (hg) { hg.rotation.x += (lock(-(n1x + n2x)) + 0.05 + jerkC * 0.06 - hg.rotation.x) * k; hg.rotation.y += (lock(-(n1y + n2y)) - hg.rotation.y) * k; }
    } else if (mode === "alert") {
      // 警觉：长颈笔直高昂，头高频小幅张望（神经质）
      const look = Math.sin(time * 8.0) * 0.4 * (Math.cos(time * 2.0) > 0.3 ? 1 : 0);
      setR(n1, -0.1, 0);
      setR(n2, -0.05, look);
      if (hg) { hg.rotation.x += (0 - hg.rotation.x) * k; hg.rotation.y += (-look - hg.rotation.y) * k; }
    } else if (mode === "extend") {
      // 奔逃/惊飞：颈前伸成直线减阻，头死盯前方
      setR(n1, 0.3, 0);
      setR(n2, -0.3, 0);
      if (hg) { hg.rotation.x += (0 - hg.rotation.x) * k; hg.rotation.y += (0 - hg.rotation.y) * k; }
    } else if (mode === "flare") {
      // 落地拉平：颈上扬、下颌抬起制动，配合张尾 flare（不再垂直砸下）
      setR(n1, -0.26, 0);
      setR(n2, -0.2, 0);
      if (hg) { hg.rotation.x += (-0.16 - hg.rotation.x) * k; hg.rotation.y += (0 - hg.rotation.y) * k; }
    } else { // rest：微呼吸 S 摆
      const br = Math.sin(time * 1.5) * 0.05;
      setR(n1, br, 0);
      setR(n2, -br * 0.8, 0);
      if (hg) { hg.rotation.x += (lock(-br * 0.2) - hg.rotation.x) * k; hg.rotation.y += (0 - hg.rotation.y) * k; }
    }
  }

  _idleWings() {
    if (this.isGlb) return;
    for (const w of this.wings) {
      w.pivot.rotation.z *= 0.85;
      if (!WING_TAIL_RIG) continue;
      if (w.elbow) w.elbow.rotation.z *= 0.85;
      if (w.wrist) { w.wrist.rotation.z *= 0.85; w.wrist.rotation.y *= 0.85; }
      for (const f of w.fanFeathers || []) {
        f.mesh.rotation.x += (f.base - f.mesh.rotation.x) * 0.2;
        f.pivot.rotation.z *= 0.85;
      }
    }
  }

  /**
   * 翼二段关节驱动（pheasant-4）：肩(shoulder) → 肘(elbow) → 腕(wrist) 三段串联。
   * shoulder 角沿用旧 wings[].pivot.rotation.z（旧观逐位不变，pivot 即 shoulder 别名）；
   * 上抬相（wave>0）肘腕反向折腕收羽减小阻力，下扑相（wave<0）展平略过伸取最大翼面；
   * spread∈[0,1] 驱动腕部指状羽张开。WING_TAIL_RIG=false 或通用禽体（无 elbow/wrist）
   * 时只写 shoulder → 与旧版单轴 Z 完全等价。
   */
  _wingKinematics(shoulderZ, wave = 0, spread = 0) {
    for (const w of this.wings) w.pivot.rotation.z = w.side * shoulderZ;
    if (!WING_TAIL_RIG || this.isGlb) return;
    const up = Math.max(0, wave), down = Math.max(0, -wave);
    const fold = 0.62 * up - 0.2 * down;
    for (const w of this.wings) {
      if (!w.elbow || !w.wrist) continue;
      w.elbow.rotation.z = -w.side * fold;
      w.wrist.rotation.z = -w.side * fold * 0.8;
      w.wrist.rotation.y = w.side * spread * 0.4;
      for (const f of w.fanFeathers || []) {
        f.mesh.rotation.x = f.base + spread * (0.05 + 0.3 * f.k);
        f.pivot.rotation.z = spread * (f.k - 0.5) * 0.8;
      }
    }
  }

  /**
   * 尾羽独立骨链驱动（pheasant-4）：每片绕 Y 扇开、绕 X 上翘。
   * spread/lift ∈[0,1]；直接赋值（目标值本身已平滑），故调用方须自带缓动。
   * 通用禽体无 tailFeathers → 首行即返回。
   */
  _tailFan(spread = 0, lift = 0) {
    if (!WING_TAIL_RIG) return;
    const fs = this.tailFeathers;
    if (!fs || !fs.length) return;
    for (const f of fs) {
      f.pivot.rotation.y = (f.baseYaw ?? 0) + (f.side ?? 0) * spread * 0.6;
      f.pivot.rotation.x = lift * (0.3 + 0.45 * (f.k ?? 0));
    }
  }

  _walkToward(dt, speed) {
    const dir = new THREE.Vector3().subVectors(this._target, this.pos).setY(0);
    const d = dir.length();
    if (d > 1e-4) {
      dir.normalize();
      this.pos.addScaledVector(dir, Math.min(speed * dt, d));
      const targetYaw = Math.atan2(dir.x, dir.z);
      let dy = (targetYaw - this.group.rotation.y) % (Math.PI * 2);
      if (dy > Math.PI) dy -= Math.PI * 2;
      if (dy < -Math.PI) dy += Math.PI * 2;
      this.group.rotation.y += dy * Math.min(dt * 6, 1);
      // 旧版此处 `this.pos.y += |sin(performance.now()*0.012)|*0.01` 是三重死代码：
      // ① 用墙钟而非步态相位，与速度/帧率/暂停全部解耦；② update 末尾无条件
      // `pos.y = groundHeight(...)` 每帧把它抹掉，从未产生过任何可见效果；③ 起伏加在
      // 根节点上而非骨骼层，即便生效也会把脚掌一起抬离地面。现只记录本帧实际位移。
      // 本帧实际位移 / dt = 实际移动速度。旧版误写为未定义的 step（ReferenceError），
      // 会让奔逃→惊飞整条链路每帧抛错，蓄力小跳与三段飞行根本看不到，故在此修正。
      this._gaitDrive = Math.min(speed * dt, d) / Math.max(dt, 1e-6);
    }
    return d;
  }

  /**
   * 步态推进（回滚开关 GAIT_ANIM）
   * 相位增量 = 本帧位移 / 步幅 × 2π：慢放即慢走、停步即收势、暂停即冻结，彻底摆脱 performance.now()。
   * 奔逃时步幅加倍 → 步频只升约 1.4×（速度却升 2.8×），符合真实奔逃的「长 stride」而非高频碎步。
   * @param {number} dt @param {number} drive 本帧实际移动速度（m/s）
   */
  _gaitStep(dt, drive) {
    const want = drive > 1e-3 ? 1 : 0;
    this._gaitK += (want - this._gaitK) * Math.min(dt * 7, 1);
    if (this._gaitK < 0.004) this._gaitK = 0;
    let d = 0;
    if (this._gaitK > 0) {
      const stride = GAIT.strideLen * (this.state === S.RUN ? 2 : 1);
      d = (drive / stride) * dt * Math.PI * 2;
      this._gait = (this._gait + d) % (Math.PI * 2);
    }
    // 颈部顿挫相位：行走时与步态同增量（严格同相），立定时退回旧版 5.5 rad/s
    this._neckTick = (this._neckTick ?? 0) + (d > 0 ? d : 5.5 * dt);
    this._gaitBody();
    this._gaitLegs(dt);
  }

  /** 躯干步态姿态：上下起伏 + 左右摆 + 微俯仰（一律乘 _gaitK，立定时平滑归零） */
  _gaitBody() {
    const bob = this._bobRoot;
    if (!bob) return;
    const k = this._gaitK, g = this._gait;
    // _hopY：蓄力小跳 / 扑翼耦合的躯干偏移（站立与巡航外均为 0，回滚零副作用）
    const tr = this._tremor ?? 0;   // 展示态全身高频小幅抖动（DISPLAY_STATE）；非展示态恒 0 → 逐位等价旧式
    bob.position.y = this._bobBaseY + Math.abs(Math.sin(g)) * GAIT.bobY * k + (this._hopY ?? 0);
    bob.rotation.z = Math.sin(g) * GAIT.swayZ * k + tr;          // 每落脚一次换一次支撑侧
    bob.rotation.x = Math.sin(g * 2) * GAIT.pitchX * k + tr * 0.6; // 一步一次微俯仰
  }

  /**
   * 双腿交替迈步：对角步态（左右相差 π）+ 摆动期屈膝抬脚 + 脚掌保持水平
   * + 支撑相用 groundHeight 采样脚掌落点做贴地 IK 微调（解析脚掌位置 → 限幅 → 平滑，不抖）。
   */
  _gaitLegs(dt) {
    if (!this._legRig) return;
    const k = this._gaitK, g = this._gait;
    const ck = this._crouchK ?? 0;   // 蓄力下蹲：整体屈膝沉髋（0=站直，1=全蹲）
    const yaw = this.group.rotation.y;
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const px = this.pos.x, pz = this.pos.z;
    const py = groundHeight(px, pz);
    for (let i = 0; i < this.legs.length; i++) {
      const l = this.legs[i];
      const hip = l.hip ?? l, knee = l.knee ?? null, foot = l.foot ?? null;
      const side = l.side ?? hip.side ?? (i === 0 ? -1 : 1);
      const ph = g + (side > 0 ? 0 : Math.PI);            // 对角步态：左右腿相差 π
      const swing = Math.sin(ph);
      hip.rotation.x = swing * GAIT.hipAmp * k;           // 正=脚向后（支撑/蹬地），负=脚向前（摆动）
      // 沙浴刨土：立定无步态相位可用，改由 _restPhase 驱动双腿高频交替后扒（_dustKick 由 _dustBath 置 1）
      if (this._dustKick > 0) {
        const dp = (this._restPhase ?? 0) + (side > 0 ? 0 : Math.PI * 0.6);
        hip.rotation.x += Math.max(0, Math.sin(dp)) * 0.7 * this._dustKick;
      }
      const bend = Math.max(0, -swing) * GAIT.kneeAmp * k + ck * 0.6; // 摆动期屈膝抬脚；下蹲段整体屈膝蓄力
      if (knee) knee.rotation.x = bend;
      if (foot) foot.rotation.x = -(hip.rotation.x + bend); // 脚掌保持水平，不随腿翻转
      const seg = hip.userData.seg;
      if (!seg) continue;
      // 支撑相贴地 IK：解析脚掌在 root 局部坐标 → 换算世界 XZ → 采样地面高 → 折算髋部升降
      const s = hip.scale.x || 1;
      const t1 = hip.rotation.x, t2 = t1 + bend;
      const lx = hip.position.x;
      const ly = hip.position.y - (seg[0] * s * Math.cos(t1) + seg[1] * s * Math.cos(t2));
      const lz = hip.position.z - (seg[0] * s * Math.sin(t1) + seg[1] * s * Math.sin(t2));
      const wx = px + lx * cy + lz * sy;
      const wz = pz - lx * sy + lz * cy;
      const plant = THREE.MathUtils.clamp(swing * 1.6, 0, 1) * k; // 支撑相权重（摆动期=0，不跟抬脚）
      const err = (groundHeight(wx, wz) - py) - ly;               // >0 脚悬空，<0 脚陷入
      const off = hip.userData.groundOff ?? 0;
      // 下蹲段停用贴地 IK（否则 IK 会把主动下蹲又顶回去），并同步沉髋
      const tgt = THREE.MathUtils.clamp(err * plant, -GAIT.groundClamp, GAIT.groundClamp) * (1 - ck);
      hip.userData.groundOff = off + (tgt - off) * Math.min(dt * 8, 1);
      hip.position.y = (hip.userData.restY ?? 0.142) + hip.userData.groundOff - ck * 0.02;
    }
  }
}
