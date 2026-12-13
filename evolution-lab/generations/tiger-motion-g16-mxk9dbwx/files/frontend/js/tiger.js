// 猛虎智能体：行为层（巡游路径、驻足状态机、物理刚体、缠竹尾）
// 外观为 TigerMessenger 湖沼虎本体移植（assets/swampTiger）：程序化枢轴 + Blender
// 解剖网格 + V2 珊瑚涂装 + V3 蒙皮外皮；行为层经 entity 适配层驱动枢轴步态
import * as THREE from "../assets/vendor/three/three.module.js";
import * as CANNON from "../assets/vendor/cannon-es.js";
import { groundHeight, streamQuery } from "./environment.js";
import { GROUP } from "./physics.js";
import { BIOLOGICAL_TAXONOMY } from "./bio/BiologicalTaxonomyRegistry.js";
import { FelineLocomotionController } from "./bio/FelineLocomotionController.js";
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


// 姿态叠加记账开关（回滚点）：
//   true  = 记账式叠加：每帧先撤销上帧偏移再施加有界新偏移，扑食若干次后姿态不累积（修复）
//   false = 还原旧实现：rotation.x += / position.y -= 逐帧累加（复现「拉长/缩腿/头身分离」）
const TIGER_POSE_ACCOUNTING = true;
// 姿态叠加量硬上限（rad / m）：杜绝极端姿态把躯干拉成细柱或压扁贴地
//   leapLeg：飞扑四段相位专用腿摆上限（落地前掌深探需超过行走限幅 1.15）
const POSE_LIMIT = { leg: 1.15, leapLeg: 1.45, pitch: 0.7, drop: 0.5, gallop: 0.85, gallopSwing: 1.30 };

// 起跳前反向下压（anticipation）开关（回滚点）：
//   true  = 起跳前插入 0.12s 蓄力段：crouch 冲到 0.6 再释放，形成肌肉拉伸-缩短循环，
//           观众能看见虎先沉身蓄力再弹出（飞扑有动量，不再是"平移贴图"）。
//   false = 还原旧实现：发现猎物直接跃起，无蓄力段。
// 飞扑四段相位的回滚开关在 FelineLocomotionController.LEAP_AIR_PHASE（经 leapPose() 单点控制）。
const TIGER_POUNCE_ANTICIP = true;

// 匍匐接近段（回滚点）：
//   true  = 发现猎物后先匍匐潜行逼近：沉身低伏、小步慢移，四肢收在体下投影内、肘尖朝后、
//           脊背压低成一条流畅弧线；逼近到起奔窗口 / 猎物惊逃 / 超时后切爆发奔袭。
//   false = 还原旧实现：发现猎物直接奔跑逼近（无匍匐段，crouch 只在蓄力/思量时短暂出现）。
// 匍匐姿态本身不在本文件另写一套：由 FelineLocomotionController.stalkPose() 单点解算，
// 与骨骼路径 _stalk 同源（STALK_TUCK_SOLVE=false 时 stalkPose 返回 null → 退回旧的"四肢后压"叠加）。
const TIGER_STALK_APPROACH = true;

// —— 耗氧-喘息 / 体重转移（回滚点，枢轴路径唯一开关）——
//   TIGER_EXERTION_PANT = true ：枢轴路径接入 FelineLocomotionController 的耗氧模型 ——
//     奔袭/飞扑累积 exertion（+1.5/s），其余按 EPOC 恢复消散；呼吸频率 0.27→1.4Hz、振幅 8→30mm；
//     枢轴装配无胸廓/腹壁骨 → 用「躯干升降 + 躯干俯仰」等效肋腹一起一伏；喘息时下颌（本装配映射到
//     头部枢轴）张开 0.03→0.12rad 并叠加高频抖动；行走时对角支撑相承重差驱动躯干侧倾（左右交替压重）。
//     扑空后「思量」段按耗氧平复（≤PANT_REST_GATE）才收兵 → 站定喘息约 10s 再恢复巡游。
//   false = 还原旧实现：exertion 恒 0 → 呼吸恒 0.27Hz、无喘息张口、无体重转移侧倾、思量时长固定。
//   总开关在 FelineLocomotionController.EXERTION_BREATH（关掉后骨骼与枢轴两条路径同时退回旧行为）。
const TIGER_EXERTION_PANT = true;
const PANT_TORSO_PITCH = 0.05;  // 喘息期躯干俯仰幅度(rad)：胸廓抬起/腹壁下沉的枢轴等效
const PANT_REST_GATE = 0.1;     // 耗氧低于此值即视为呼吸平复（收兵阈值）

let _wdogV = null;

export class Tiger {
  constructor(scene, config, physics) {
    this.scene = scene;
    this.config = config;
    this.state = "巡游";
    this.pathT = 0;
    this._speedCur = 0;
    this._gaitCyc = 0;
    this._exertion = 0;    // 耗氧负荷 0..1（EPOC 氧债）：奔袭/飞扑累积，其余消散
    this._breathPhase = 0; // 呼吸相位（周期计数 0..1），按 breathHz 积分 → 频率变化不跳相
    this._pauseTimer = (config.tiger.pauseInterval ?? 16) * (0.9 + Math.random() * 0.5); // 首次驻足计时
    this._pauseLeft = 0;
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
    // 姿态偏移记账：记录「本帧由姿态叠加注入的偏移量」，下一帧先撤销再施加新值。
    // 旧实现直接 +=/-= 且 w→0 时保持残值，底层枢轴若非绝对重写就会逐帧累积，
    // 连续扑食数次后躯干被拉长、四肢缩进、头身分离（用户 10:47/10:48 截图）。
    const legOff = (actor.userData._poseLegOff ??= (legs ?? []).map(() => 0));
    const bodyOff = (actor.userData._poseBodyOff ??= { rx: 0, py: 0, rz: 0 });
    // 呼吸/喘息与体重转移的记账槽：这两项每帧都写，必须与上帧偏移成对撤销，
    // 否则会与 tiger.js 的头颈瞄准增量（_aimApplied）叠加成跨帧累积。
    const headOff = (actor.userData._poseHeadOff ??= { rx: 0 });
    const undoPose = () => {
      for (let i = 0; i < legOff.length; i++) {
        if (legOff[i] && legs?.[i]) { legs[i].rotation.x -= legOff[i]; legOff[i] = 0; }
      }
      if (body) {
        if (bodyOff.rx) { body.rotation.x -= bodyOff.rx; bodyOff.rx = 0; }
        if (bodyOff.py) { body.position.y -= bodyOff.py; bodyOff.py = 0; }
        if (bodyOff.rz) { body.rotation.z -= bodyOff.rz; bodyOff.rz = 0; }
      }
      if (headOff.rx && head) { head.rotation.x -= headOff.rx; headOff.rx = 0; }
    };
    actor.tick = (ctx) => {
      actor.userData._baseY = actor.position.y; // 内部 update 写 position.y = _baseY + 行走起伏
      actor.userData._walking = ctx.moving > 0.22;
      const air = ctx.air ?? 0;
      const arc = ctx.arc ?? 0;
      // 腾空/蓄力 = 捕猎预备态：V3 'ready' 情绪 → 尾横扬、耳微收（肢体大动作前的猫科姿态）
      actor.userData._greeting = (air > 0.02 || (ctx.crouch ?? 0) > 0.3) || undefined;
      // ① 先撤销上帧姿态偏移：底层 update 从干净基线插值，偏移不跨帧累积
      if (TIGER_POSE_ACCOUNTING) undoPose();
      actor.userData.update(ctx.dt, ctx.time);   // V1 步态 + V3 蒙皮 drive（第一遍）
      // —— 姿态叠加：扑跃 / 匍匐 / 奔跃（覆写 V1 枢轴后重解 V3 IK） ——
      // 参考虎扑食连拍：升空收腿滑翔（1–3 帧）→ 末段前伸备降（4–5 帧）→ 俯冲触地（6–8 帧）
      // —— 飞扑四段相位（回滚点：FelineLocomotionController.LEAP_AIR_PHASE，经 leapPose() 单点控制）——
      //   ①蓄力沉身(anticip，crouch 驱动) ②离地展体抬头 ③弧顶收肢 ④落地前掌先探、后肢前收缓冲
      //   P=null（开关关闭）时退回旧的 air/reach 线性混合（刚性平板），回滚分支完整可用。
      const P = FelineLocomotionController.leapPose(air, arc);
      const airborne = (ctx.leap ?? 0) > 0.02;
      const ph = P && airborne ? P : null;
      const reach = THREE.MathUtils.clamp((arc - 0.45) / 0.4, 0, 1);  // 落段伸展 45%→85%（旧式）
      const tuckOld = air * (1 - reach * 0.7);                        // 升段收拢（旧式）
      const wOld = Math.max(tuckOld * 0.9, reach);                    // 旧式姿态混入权重
      const cr = THREE.MathUtils.clamp(ctx.crouch ?? 0, 0, 1);        // 蓄力/低伏沉身量
      // —— 呼吸/喘息 + 体重转移包络（回滚点 TIGER_EXERTION_PANT）——
      //   枢轴装配没有胸廓/腹壁骨：用「躯干升降 + 躯干俯仰」等效肋腹一起一伏；张口由 Jaw 枢轴承担
      //   （本装配把 Jaw 映射到头部枢轴）。系数与骨骼路径同源于 breathModel/pantJaw/weightShift，
      //   两条渲染路径不会漂移。
      const pant = TIGER_EXERTION_PANT ? FelineLocomotionController.breathModel(ctx.exertion ?? 0) : null;
      const breath = pant ? Math.sin((ctx.breathPhase ?? 0) * Math.PI * 2) : 0;
      // 体重转移：仅在地面行进时施加（腾空/飞扑期躯干姿态由 leap/gallop 包络独占）
      const shift = (pant && !airborne && (ctx.moving ?? 0) > 0.2)
        ? FelineLocomotionController.weightShift(ctx.gait ?? 0, ctx.moving ?? 1,
            FelineLocomotionController.swingRatio(ctx.moving ?? 1))
        : null;
      const leapOn = ph ? ph.w > 0.02 : wOld > 0.02;
      let posed = false;
      let gallopPose = null; // 奔跃躯干包络（腾空上抛/触地下沉/弓-展俯仰），下方 body 分支统一施加
      let stalkPose = null;  // 匍匐躯干包络（下沉量/前倾角），下方 body 分支统一施加
      if (legs && leapOn) {
        for (let i = 0; i < legs.length; i++) {
          const front = i < 2;
          let target, tw;
          if (ph) {
            // 前肢：离地前够 → 弧顶收拢 → 落地深探扒握；后肢：蹬直推地 → 折叠腹下 → 前收缓冲
            target = front
              ? -1.10 * ph.extend - 0.26 * ph.tuck - 1.35 * ph.reachF
              : 0.90 * ph.extend + 0.40 * ph.tuck - 0.55 * ph.tuckH;
            tw = ph.w;
          } else {
            target = front ? tuckOld * 0.72 - reach * 1.05 : tuckOld * 0.62 + reach * 0.85;
            tw = wOld;
          }
          const lim = ph ? POSE_LIMIT.leapLeg : POSE_LIMIT.leg;
          if (TIGER_POSE_ACCOUNTING) {
            // 记账式：偏移量有界，w→0 时自动归零回正（四肢不再"缩进"后僵住）
            const add = THREE.MathUtils.clamp(target * tw, -lim, lim);
            legs[i].rotation.x += add;
            legOff[i] = add;
          } else {
            // 旧实现（回滚分支）：混入后保持残值，跨帧累积
            legs[i].rotation.x = legs[i].rotation.x * (1 - tw) + target * tw;
          }
        }
        posed = true;
      } else if (legs && ctx.locomotion === "gallop") {
        // 奔跃（旋转型 gallop）：落足序列 BL→BR→FR→FL + 两个全腾空窗 + 触地冲击压缩-回弹。
        // 相位/包络与 FelineLocomotionController._gallop 同源（gallopPhase 单点解算）→ 两条渲染路径不漂移。
        // 腾空窗内躯干上抛、四肢收拢（腹部离地）；触地瞬间前腕/飞节下沉一下再弹起（冲击被形变吃掉）。
        // G=null（GALLOP_FLIGHT_PHASE=false）时退回旧的「摆幅放大」分支 —— 回滚点。
        const G = FelineLocomotionController.gallopPhase(ctx.gait ?? 0, ctx.moving ?? 1);
        if (G) {
          for (let i = 0; i < legs.length && i < G.legs.length; i++) {
            const tgt = THREE.MathUtils.clamp(G.legs[i].hipX, -POSE_LIMIT.gallopSwing, POSE_LIMIT.gallopSwing);
            const add = THREE.MathUtils.clamp(tgt - legs[i].rotation.x, -1.6, 1.6); // 有界增量，记账撤销
            if (TIGER_POSE_ACCOUNTING) { legs[i].rotation.x += add; legOff[i] = add; }
            else legs[i].rotation.x = tgt;
          }
          gallopPose = G;
          posed = true;
        } else {
          // 【回滚分支】旧实现：在走步摆幅上放大（前后腿不同步幅比）
          for (let i = 0; i < legs.length; i++) {
            const add = legs[i].rotation.x * (i < 2 ? POSE_LIMIT.gallop : 0.45);
            if (TIGER_POSE_ACCOUNTING) { legs[i].rotation.x += add; legOff[i] = add; }
            else legs[i].rotation.x *= i < 2 ? 1.8 : 1.45;
          }
          posed = true;
        }
      } else if (legs && cr > 0.02) {
        // 匍匐/蓄力低伏：与 FelineLocomotionController._stalk 共用 stalkPose() 单点解算 ——
        // 肩胛前送 + 肘内收 + 躯干下沉，四肢收在体下投影内、肘尖朝后下（肩髋外展 ≤45°），
        // 不再是旧「四肢一律向后压」那种把腿横着摊开的姿态。S=null 时退回旧实现（回滚分支）。
        const S = FelineLocomotionController.stalkPose(ctx.gait ?? 0, { crouch: cr, gaitAmp: ctx.gaitAmp ?? 1 });
        if (S) {
          for (let i = 0; i < legs.length && i < S.legs.length; i++) {
            const L = S.legs[i];
            // 枢轴是单节腿（无肘/膝骨）：把 stalkPose 的髋摆 + 折角折算成等效摆角 ——
            // 前肢肘尖朝后下、后肢飞节收在体下，爪始终落在体下投影内；折角项同时承担压低身位。
            const tgt = THREE.MathUtils.clamp(
              (L.hipX * (L.front ? 0.72 : 0.62) + L.fold * (L.front ? 0.26 : 0.34)) * cr,
              -POSE_LIMIT.leg, POSE_LIMIT.leg);
            const add = THREE.MathUtils.clamp(tgt - legs[i].rotation.x, -1.2, 1.2); // 有界增量，记账撤销
            if (TIGER_POSE_ACCOUNTING) { legs[i].rotation.x += add; legOff[i] = add; }
            else legs[i].rotation.x = tgt;
          }
          stalkPose = S;
          posed = true;
        } else {
          // 【回滚分支】旧实现：四肢一律向后压住地面（沉身弹出前的反向下压）
          for (let i = 0; i < legs.length; i++) {
            const add = THREE.MathUtils.clamp(cr * (i < 2 ? 0.34 : 0.5), 0, POSE_LIMIT.leapLeg);
            if (TIGER_POSE_ACCOUNTING) { legs[i].rotation.x += add; legOff[i] = add; }
            else legs[i].rotation.x += add;
          }
          posed = true;
        }
      }
      if (body) {
        // 体轴俯仰 + 蓄力沉身：起跳昂首 → 弧顶放平 → 落段压平俯冲；蓄力段躯干下沉贴地前倾
        let rx = 0, py = 0;
        if (ph) rx += ph.pitch * (0.55 + 0.45 * ph.w);
        else if (air > 0.02 || reach > 0.02) rx += -0.25 * air + 0.55 * reach;
        if (gallopPose) {
          // 奔跃躯干：两个全腾空窗内上抛（腹部离地、四腿收拢）；触地冲击段下沉缓冲，回弹段自动上顶
          py += THREE.MathUtils.clamp(gallopPose.lift, -0.10, 0.16);
          rx += gallopPose.pitch;
        }
        if (cr > 0.02) {
          if (stalkPose) {
            // 匍匐躯干：脊背压低成一条流畅弧线、重心落到四肢之间。下沉量 = 旧固定下沉 + crouch 增量
            // （取消 92° 外展后身位会抬高，靠 stalkPose.low 的下沉量把身位损失补回来）。
            rx += THREE.MathUtils.clamp(cr * 0.26 + stalkPose.cz * 0.05, -POSE_LIMIT.pitch, POSE_LIMIT.pitch);
            py -= THREE.MathUtils.clamp(cr * 0.46 + stalkPose.cz * 0.05, 0, POSE_LIMIT.drop);
          } else {
            // 【回滚分支】旧实现：固定前倾 + 固定下沉
            rx += cr * 0.26;
            py -= THREE.MathUtils.clamp(cr * 0.5, 0, POSE_LIMIT.drop);
          }
        }
        // 呼吸/喘息：躯干升降（肋腹起伏）+ 躯干俯仰（胸廓抬起 / 腹壁下沉的枢轴等效）。
        // 枢轴装配无胸廓骨，故直接吃满 breathModel 的振幅（骨骼路径才按 BREATH_ROOT_SHARE 分摊到 Root）。
        if (pant) {
          py += breath * pant.amp;
          rx += breath * PANT_TORSO_PITCH * (0.3 + 0.7 * pant.e);
        }
        if (Math.abs(rx) > 1e-4 || Math.abs(py) > 1e-4) {
          rx = THREE.MathUtils.clamp(rx, -POSE_LIMIT.pitch, POSE_LIMIT.pitch);
          body.rotation.x += rx;
          body.position.y += py;
          if (TIGER_POSE_ACCOUNTING) { bodyOff.rx = rx; bodyOff.py = py; }
          posed = true;
        }
        // 体重转移：对角支撑相承重差 → 躯干侧倾（+z = 左侧下沉）→ 行走时左右交替压重而非匀速平移
        if (shift) {
          body.rotation.z += shift.roll;
          bodyOff.rz = shift.roll;
          posed = true;
        }
      }

      // 喘息张口：下颌开度增量（静息 0 → 喘息 0.09rad）+ 随呼吸起伏 + 高频抖动。
      // 本装配把 Jaw 映射到头部枢轴，故读作"口鼻下沉 + 头颈随喘息点动"；腾空/飞扑期让位给扑击姿态。
      if (pant && head && !airborne) {
        const J = FelineLocomotionController.pantJaw(ctx.exertion ?? 0, ctx.breathPhase ?? 0, ctx.time);
        if (Math.abs(J.open) > 1e-4) {
          head.rotation.x += J.open;
          headOff.rx = J.open;
          posed = true;
        }
      }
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
    const r = this.config.tiger.patrolRadius;
    const pts = [
      [-16, -8], [-8, 2], [0.5, 9], [6, 12], [12, 5], [11, -6], [3, -13], [-8, -14],
    ].map(([x, z]) => new THREE.Vector3(x * r, 0, z * r)); // (0.5,9) 一段涉水过涧
    this.path = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.6);
    this.pathLength = this.path.getLength();
  }

  /** 起扑：猎物惊飞躲避，虎预判其空中落点截击（直跃版/追近后跃出版共用）。
   *  返回 pounce 状态：leapTo = 截击点（猎物飞行弧 t=0.55 处），dur 对齐截击时刻。 */
  _beginPounce(prey, gp, hcfg) {
    if (!prey._flight) prey._takeOff(prey._escapeTarget(gp), "惊飞");
    const f = prey._flight;
    const tI = Math.max(0.3, f.dur * 0.55);
    const intercept = new THREE.Vector3().lerpVectors(f.from, f.to, Math.min(tI / f.dur, 1));
    intercept.y = THREE.MathUtils.lerp(f.from.y, f.to.y, Math.min(tI / f.dur, 1))
      + Math.sin(Math.min(tI / f.dur, 1) * Math.PI) * (prey.opts?.flightArc ?? 1.6);
    const d = Math.hypot(intercept.x - gp.x, intercept.z - gp.z);
    this._resolveRocksPoint(intercept, 0.75); // 落点避开岩石刚体（着陆不进石）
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
    };
  }

  /** 起跳前 0.12s 反向下压（anticipation）：真实猫科飞扑前会先沉身压住、把肌肉拉长，
   *  再在起跳瞬间缩短释放。这里把 crouch 冲到 0.6 再释放，形成可读的"拉伸-缩短循环"。
   *  回滚（TIGER_POUNCE_ANTICIP=false）时直接返回 pounce 描述，行为与旧实现完全一致。 */
  _beginAnticip(prey, gp, hcfg) {
    const pounce = this._beginPounce(prey, gp, hcfg);
    if (!TIGER_POUNCE_ANTICIP) {
      this._hunt = pounce;
      return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: pounce.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
    }
    this._hunt = { stage: "anticip", prey, t: 0, dur: hcfg.anticipDuration ?? 0.12, pounce };
    return { label: "蓄力", stage: "anticip", targetSpeed: 0, dir: pounce.leapTo.clone().sub(gp), bioState: "WALK", locked: true, crouch: 0, leap: 0, air: 0, arc: 0 };
  }

  /** 捕食状态机（任意音乐播放时由 main.js 置 huntArmed）：
   *  选最近锦鸡；>30m 正常步行不狩猎；15~30m 奔跑逼近（约奔 10m）；奔进 10~25m
   *  窗口或 15m 内 → 跃起（预判空中落点截击，存在空捕概率）。
   *  空捕成功 → 前爪擒获 + 空中转体 + 子弹时间；扑空 → 就地思量后再猎。 */
  _huntStep(dt, baseSpeed) {
    const hcfg = this.config.hunt ?? {};
    const armed = this.huntArmed && hcfg.enabled !== false && this.pheasants?.length;
    if (!armed) {
      if (this._hunt) { this._hunt = null; this._huntCd = 6; }
      return null;
    }
    if (this._huntCd > 0) { this._huntCd -= dt; return null; }
    const gp = this.group.position;
    if (!this._hunt) {
      // 发现猎物：选【最近】的可见锦鸡（就近而猎，减少无效奔袭）
      let best = null, bd = Infinity;
      for (const p of this.pheasants) {
        if (!p.group.visible || p.state === "被获") continue;
        const d = gp.distanceTo(p.pos);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best || bd > (hcfg.stalkDistance ?? 30)) return null; // 超过 30 米：正常步行，不狩猎
      if (bd <= (hcfg.directPounceDistance ?? 15)) {
        // 距离小于 15 米：不起步，先沉身蓄力再直接跃起捕食
        return this._beginAnticip(best, gp, hcfg);
      }
      // 15~30 米：伏击型猎手的标准接近 —— 先匍匐潜行压低身位逼近（四肢收在体下、脊背压低成弧线），
      // 逼近到起奔窗口 / 猎物惊逃 / 超时后再切爆发奔袭。回滚（TIGER_STALK_APPROACH=false）→ 直接奔袭。
      this._hunt = TIGER_STALK_APPROACH
        ? { stage: "stalk", prey: best, t: 0, dur: hcfg.stalkDuration ?? 5.5 }
        : { stage: "sprint", prey: best, t: 0 };
    }
    const H = this._hunt, prey = H.prey;
    if (prey.state === "被获" && !["feed", "carry", "pounce", "anticip"].includes(H.stage)) { this._hunt = null; this._huntCd = 8; return null; }
    const pp = prey.pos;
    const d = Math.hypot(pp.x - gp.x, pp.z - gp.z);
    const dir = new THREE.Vector3(pp.x - gp.x, 0, pp.z - gp.z);
    switch (H.stage) {
      case "stalk": {
        // 匍匐接近：沉身低伏、小步慢移 —— 四肢收在体下投影内、肘尖朝后、脊背压低成一条流畅弧线
        // （姿态由 FelineLocomotionController.stalkPose 单点解算，与骨骼路径 _stalk 同源，不再各写一套）。
        H.t += dt;
        const burst = d <= (hcfg.pounceDistance ?? 20) * 0.85
          || prey.state === "奔逃" || prey.state === "惊飞"
          || H.t >= (H.dur ?? 5.5);
        if (burst) {
          // 进入起奔窗口 / 猎物惊逃 / 潜行超时 → 切爆发奔袭（后续 sprint→anticip→pounce 链路不变）
          this._hunt = { stage: "sprint", prey, t: 0 };
          return { label: "奔跑", stage: "sprint", targetSpeed: baseSpeed * (hcfg.sprintSpeed ?? 3.0), dir, bioState: "WALK", crouch: 0.15 };
        }
        // 沉身 1.1s 内压到满匍匐并保持 —— 观众看得见"压低身子悄悄逼近"的全过程
        const crouch = THREE.MathUtils.clamp(H.t / 1.1, 0, 1) * 0.92;
        return {
          label: "匍匐", stage: "stalk", locked: false,
          targetSpeed: baseSpeed * (hcfg.stalkSpeed ?? 0.34),
          dir, bioState: "WALK", crouch, gaitAmp: 0.82, cadence: 1.5,
        };
      }
      case "sprint": {
        if (d > (hcfg.stalkDistance ?? 30) * 1.3) { this._hunt = null; this._huntCd = 5; return null; }
        // 奔进 10~25 米跃起窗口（默认 ≤20m，约奔 10m）或猎物惊逃 → 起扑
        if (d <= (hcfg.pounceDistance ?? 20) || prey.state === "奔逃" || prey.state === "惊飞") {
          return this._beginAnticip(prey, gp, hcfg);
        }
        return { label: "奔跑", stage: "sprint", targetSpeed: baseSpeed * (hcfg.sprintSpeed ?? 3.0), dir, bioState: "WALK", crouch: 0.15 };
      }
      case "anticip": {
        // 蓄力段：身体锁定，crouch 0→0.6→0（沉身压住 → 释放弹出），
        // 与起跳后的展体/收肢/前探构成完整"拉伸-缩短"循环
        H.t += dt;
        this._speedCur *= Math.max(0, 1 - dt * 14); // 急减速：把奔袭动量收进肌肉，兼防锁定期间步态空转
        const u = Math.min(H.t / Math.max(H.dur, 1e-3), 1);
        const P0 = H.pounce;
        if (u >= 1) {
          this._hunt = P0;
          return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: P0.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
        }
        const crouch = u < 0.68
          ? THREE.MathUtils.smoothstep(u, 0, 0.68) * 0.6
          : 0.6 * (1 - THREE.MathUtils.smoothstep(u, 0.68, 1));
        return { label: "蓄力", stage: "anticip", targetSpeed: 0, dir: P0.leapTo.clone().sub(gp), bioState: "WALK", locked: true, crouch, leap: 0, air: 0, arc: 0 };
      }
      case "pounce": {
        H.t += dt / H.dur;
        const t = Math.min(H.t, 1);
        gp.x = THREE.MathUtils.lerp(H.from.x, H.leapTo.x, t);
        gp.z = THREE.MathUtils.lerp(H.from.z, H.leapTo.z, t);
        gp.y = groundHeight(gp.x, gp.z) + Math.sin(t * Math.PI) * H.arc + (H.caught ? Math.sin(t * Math.PI) * 0.6 : 0);
        // 空捕判定：临近截击点且未掷签 → 按概率空中捕获
        if (!H.rolled && H.t >= 0.82) {
          H.rolled = true;
          if (Math.random() < (hcfg.airCatchProbability ?? 0.35)) {
            H.caught = true;
            // 前爪够着锦鸡：挂到前足骨，同时触发空中转体 + 子弹时间
            const paw = this.entity.boneMap.get("FLFoot") || this.entity.boneMap.get("FRFoot");
            if (paw) prey._carriedBy(paw);
            else prey._carriedBy(this.entity.boneMap.get("Head"));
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
          if (H.caught) {
            // 由前爪转衔于口，进入献获
            prey._carriedBy(this.entity.boneMap.get("Head"));
            H.stage = "carry"; H.t = 0;
            return { label: "献获", stage: "carry", targetSpeed: 0, dir, bioState: "IDLE", locked: true };
          }
          // 扑空（锦鸡逃脱）：虎是捕猎者，不消失不重生——就地落住进入「思量」，
          // 随后从此处重新判断下一次捕食路线
          this._hunt = { stage: "ponder", prey, t: 0, dir: dir.clone() };
          return { label: "思量", stage: "ponder", targetSpeed: 0, dir, bioState: "IDLE", locked: true, crouch: 0.22 };
        }
        return { label: H.caught ? "空捕" : "飞扑", stage: "pounce", targetSpeed: 0, dir, bioState: "ROAR", locked: true, leap: Math.min(t * 1.8, 1), air: Math.sin(t * Math.PI), arc: t };
      }
      case "ponder": {
        // 思量：在不成功地点驻留，缓转头扫视判断；结束即快速转向下一次捕食。
        // 耗氧恢复：扑空后 EPOC 未平（exertion 高于收兵阈值）就继续站在雪地上喘息，
        // 直到呼吸平复才收兵 —— 观众看得见"扑空 → 站定起伏喘息十几秒 → 恢复巡游"的全过程。
        H.t += dt;
        const restMin = hcfg.ponderDuration ?? 2.4;
        const recovered = !TIGER_EXERTION_PANT || this._exertion <= PANT_REST_GATE;
        if (H.t >= restMin && recovered) {
          this._hunt = null;
          this._huntCd = 0.6; // 短冷却：立即从不成功地点重新规划捕食路线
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
        if (!mother) { this._hunt = null; this._huntCd = 10; return null; }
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
          prey._dropAt(this.scene, drop);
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

    // 帧首撤销上帧的头颈瞄准增量：让步态驱动器从干净基线插值，瞄准量不逐帧累积
    if (this._aimApplied) {
      const a = this._aimApplied;
      a.neck?.rotation && (a.neck.rotation.y -= a.ny);
      if (a.head) { a.head.rotation.y -= a.hy; a.head.rotation.x -= a.hx; }
      this._aimApplied = null;
    }

    // —— 捕食（音乐触发）：潜行 → 爆发 → 飞扑 → 叼起献母，优先于觅母与巡游 ——
    this._mother = rabbit;
    const huntCtl = this._huntStep(dt, baseSpeed);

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
    let targetSpeed = baseSpeed;
    if (huntCtl) {
      targetSpeed = huntCtl.targetSpeed;
      this.state = huntCtl.label;
    } else if (stalk === "approach") {
      targetSpeed = baseSpeed * 0.35; // 有意接近，但不要太快
      this.state = "接近";
    } else if (stalk === "stay") {
      targetSpeed = 0;
      this.state = "相伴";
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
    const moving = THREE.MathUtils.clamp(this._speedCur / baseSpeed, 0, 1);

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
    } else {
      this.pathT = (this.pathT + (this._speedCur * dt) / this.pathLength) % 1;
      const p = this.path.getPointAt(this.pathT);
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
        const ahead = this.path.getPointAt((this.pathT + 0.01) % 1);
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
    const trackPrey = huntCtl && huntPrey && !this._hunt.caught
      && huntPrey.state !== "被获" && !["ponder", "carry"].includes(this._hunt.stage);
    if (trackPrey) targetYaw = Math.atan2(huntPrey.pos.x - gp.x, huntPrey.pos.z - gp.z);
    this.group.rotation.y += shortestAngle(this.group.rotation.y, targetYaw) * Math.min(dt * (trackPrey ? 7 : 4), 1);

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
    // 步幅解算（回滚点 GAIT_STRIDE_SOLVE，见 FelineLocomotionController）：strideLen 由髋-膝-腕链
    // 支撑期扫掠解算，使「每周期身体位移 == 足端扫掠弧长」→ 足端不打滑、爪印与位移严格对齐；
    // 低速时 strideLen 缩短、步频自动升高（不再整段慢放）。回滚开关关闭时退化为常量 1.25。
    const strideLen = FelineLocomotionController.solveStrideLen(moving, "DIGITIGRADE");
    this._gaitCyc = (this._gaitCyc + (this._speedCur / strideLen) * (huntCtl?.cadence ?? 1) * gaitRate * dt) % 1;
    // 状态映射：行进→WALK；驻足→IDLE；驻足偶发咆哮→ROAR
    const roar = this.state === "驻足" && Math.sin(time * 0.8) > 0.85;
    const bioState = huntCtl?.bioState ?? (moving > 0.25 ? "WALK" : roar ? "ROAR" : "IDLE");
    // —— 耗氧负荷（EPOC）：奔袭/飞扑累积，其余按恢复速率消散 ——
    //   扑空落地时 exertion 仍高 → 呼吸 1.4Hz、张口喘息、躯干大幅起伏，直到平复才收兵巡游。
    //   exertionStep 在 EXERTION_BREATH=false 时恒返回 0 → 整条喘息链自动退回旧行为。
    const intense = TIGER_EXERTION_PANT && (
      huntCtl?.stage === "sprint" || huntCtl?.stage === "pounce" || huntCtl?.stage === "anticip"
      || this._speedCur > baseSpeed * 1.25);
    this._exertion = FelineLocomotionController.exertionStep(this._exertion, dt, intense);
    this._breathPhase = FelineLocomotionController.breathPhaseStep(this._breathPhase, dt, this._exertion);
    this.entity.setBehaviorState(bioState);
    this.entity.tick({
      time, dt, gait: this._gaitCyc, moving,
      gaitAmp: huntCtl?.gaitAmp ?? 1,
      locomotion: huntCtl?.stage === "sprint" ? "gallop" : undefined, // 爆发切奔跃步态
      leap: huntCtl?.leap ?? 0,       // 飞跃姿态（出膛直线）
      air: huntCtl?.air ?? 0,         // 腾空弧度相位（0 起跳→1 弧顶→0 落地）
      arc: huntCtl?.arc ?? 0,         // 飞扑进度（0 起跳→0.55 弧顶→1 落地）
      crouch: huntCtl?.crouch ?? 0,   // 匍匐膝折身沉
      exertion: this._exertion,       // 耗氧负荷 0..1（呼吸频率/振幅、喘息张口）
      breathPhase: this._breathPhase, // 呼吸相位（周期计数 0..1，按 breathHz 积分）
    });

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
      const neck = this.entity.boneMap.get("Neck"), head = this.entity.boneMap.get("Head");
      const ay = THREE.MathUtils.clamp(yawErr, -0.9, 0.9);
      const ap = THREE.MathUtils.clamp(-pitchErr, -0.55, 0.55); // 骨局部绕 +X 正转为低头
      const applied = { neck, head, ny: ay * 0.3, hy: ay * 0.7, hx: ap * 0.7 };
      if (neck) neck.rotation.y += applied.ny;
      if (head) {
        head.rotation.y += applied.hy;
        head.rotation.x += applied.hx;
      }
      this._aimApplied = applied;
    }

    // 虎眼生理联动：驻足细缝、行走微张、咆哮怒目浑圆 + 照膜金光
    if (this._eyeUniforms) {
      const u = this._eyeUniforms;
      const tD = bioState === "ROAR" ? 0.85 : bioState === "WALK" ? 0.3 : 0.15;
      const tG = bioState === "ROAR" ? 1.8 : 1.0;
      const k = Math.min(dt * 4, 1);
      u.uPupilDilate.value += (tD - u.uPupilDilate.value) * k;
      u.uGlowIntensity.value += (tG - u.uGlowIntensity.value) * k;
    }

    // 匍匐姿态完全由 FelineLocomotionController._stalk 自管（四肢小步快走 / 脊柱 S 扭 / 尾低垂扫摆），
    // 此处不再手动覆盖骨骼，避免打断尾与躯干的连贯动作。

    // —— 足迹：落地瞬间留印，5 米外消逝 ——
    this._updatePrints(moving, huntCtl?.stage === "sprint" ? "gallop" : undefined);

    // —— 尾：缠竹叠加（在驱动器默认摆动之上） ——
    this._updateTailCurl(dt, grove);
  }

  /** 足迹：四腿进入支撑期（爪落地）时在爪位留下爪印；距虎超 5 米即移除。
   *  locomotion==='gallop' 时改用奔跃落足表（与 gallopPhase 同源）：u 回绕即触地，
   *  爪印落在真实蹬地相位上，雪面痕迹与腾空/落地节奏对齐（heavy 印更大更深 = 雪被蹬散）。 */
  _updatePrints(moving, locomotion) {
    const gallop = locomotion === "gallop";
    const feet = gallop
      ? [
          { bone: "FLFoot", td: 0.52 }, { bone: "FRFoot", td: 0.42 },
          { bone: "BLFoot", td: 0.0 }, { bone: "BRFoot", td: 0.10 },
        ]
      : [
          { bone: "FLFoot", phase: 0.25 }, { bone: "FRFoot", phase: 0.75 },
          { bone: "BLFoot", phase: 0.0 }, { bone: "BRFoot", phase: 0.5 },
        ];
    // 落爪检测须与步态驱动器的摆动期占比同源（swingRatio），否则爪印落在错误相位、与身体位移
    // 错位；回滚（GAIT_STRIDE_SOLVE=false）时 swingRatio 恒为 0.35，与旧行为一致。
    const SWING = FelineLocomotionController.swingRatio(moving);
    feet.forEach((f, i) => {
      const prev = this._prevPhases[i];
      if (gallop) {
        const u = ((this._gaitCyc - f.td) % 1 + 1) % 1; // 距本腿触地的周期进度
        // u 由大跳小 = 回绕 = 触地瞬间（2~3 倍体重冲击落在雪面上）
        if (moving > 0.3 && prev > 0.5 && u < prev) this._dropPrint(f.bone, true);
        this._prevPhases[i] = u;
      } else {
        const p = ((this._gaitCyc + f.phase) % 1 + 1) % 1;
        // 摆动期→支撑期的沿 = 落地
        if (moving > 0.3 && prev < SWING && p >= SWING) this._dropPrint(f.bone);
        this._prevPhases[i] = p;
      }
    });
    // 消逝：距虎 5 米外移除
    const tp = this.group.position;
    for (let i = this._prints.length - 1; i >= 0; i--) {
      const pr = this._prints[i];
      if (pr.position.distanceTo(tp) > 5) {
        this._printGroup.remove(pr);
        pr.geometry.dispose();
        pr.material.dispose();
        this._prints.splice(i, 1);
      }
    }
  }

  _dropPrint(boneName, heavy = false) {
    const foot = this.entity.boneMap.get(boneName);
    if (!foot) return;
    const w = new THREE.Vector3();
    foot.getWorldPosition(w);
    // heavy：奔跃触地（2~3 倍体重冲击）→ 印迹更大更深，雪被蹬散才读得出
    const geo = new THREE.CircleGeometry(heavy ? 0.115 : 0.085, 10);
    geo.scale(0.85, 1.35, 1); // 椭圆爪印
    const mat = new THREE.MeshBasicMaterial({
      color: heavy ? 0x4c463a : 0x5a5348,
      transparent: true, opacity: heavy ? 0.56 : 0.42, depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -this.group.rotation.y; // 顺虎行进方向
    let px = w.x, pz = w.z;
    if (heavy) {
      // 蹬散：印迹沿行进反方向拖出一段（足端相对雪面的后扫）
      const yaw = this.group.rotation.y, back = 0.14;
      px -= Math.sin(yaw) * back;
      pz -= Math.cos(yaw) * back;
    }
    m.position.set(px, groundHeight(px, pz) + 0.015, pz);
    m.renderOrder = 1;
    this._printGroup.add(m);
    this._prints.push(m);
    // 上限 60 枚，先进先出
    while (this._prints.length > 60) {
      const old = this._prints.shift();
      this._printGroup.remove(old);
      old.geometry.dispose();
      old.material.dispose();
    }
  }

  /** 缠竹尾：虎身侧后有竹时，尾中后段卷向竹竿（配置 tiger.tailCurl 可开关） */
  _updateTailCurl(dt, grove) {
    const B = this.entity.boneMap;
    let curl = null;
    if (grove && this.config.tiger.tailCurl) {
      const maxDist = this.config.tiger.tailCurlDistance ?? 1.75;
      const hit = grove.nearestTo(this.group.position, maxDist);
      if (hit) {
        const b = hit.bamboo;
        const local = this.group.worldToLocal(new THREE.Vector3(b.x, b.baseY, b.z));
        if (local.z < 0.3 && local.z > -2.2 && Math.abs(local.x) < 1.4) {
          curl = { w: THREE.MathUtils.smoothstep(maxDist - hit.dist, 0, 0.9), side: Math.sign(local.x) || 1 };
        }
      }
    }
    this._curlW = THREE.MathUtils.lerp(this._curlW ?? 0, curl ? curl.w : 0, Math.min(dt * 5, 1));
    const w = this._curlW;
    if (curl) this._lastCurlSide = curl.side;
    const side = curl ? curl.side : this._lastCurlSide;
    if (w > 0.02 && side) {
      // 缠卷幅度自尾根到尾梢递进（五节链）
      const amps = [0.4, 0.9, 1.5, 2.0, 2.4];
      for (let i = 1; i <= 5; i++) {
        const T = B.get(`Tail${i}`);
        if (!T) break;
        T.rotation.y = THREE.MathUtils.lerp(T.rotation.y, side * amps[i - 1], w * Math.min(i * 0.4, 1));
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
