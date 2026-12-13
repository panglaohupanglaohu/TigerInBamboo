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
  ALERT: "警觉", RUN: "奔逃", FLEE: "惊飞", PERCH: "栖止", RETURN: "归飞", CAUGHT: "被获",
};
const S = BIRD_STATE;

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

    this.proceduralParts = [];
    this.isGlb = false;
    this._buildProcedural();
    // 历史 hasModel/loadGLB 资产路径已撤：一律程序化躯体（TODO-12）
    this.group.scale.setScalar(this.sizeK);
    scene.add(this.group);
  }

  // ---------- 程序化躯体（红腹锦鸡；GLB 缺失时的兜底） ----------
  _buildProcedural() {
    // 红腹锦鸡（Chrysolophus pictus）雄鸟繁殖羽：朱红胸腹、金丝冠、橙底黑纹披肩、
    // 翠绿上背、朱红腰腹、钴蓝肩斑、黄褐黑斑横尾 —— 取靓丽配色；lab 自定义鸟
    // 传入 bodyColor 时走通用简洁羽色，不套锦鸡斑纹
    const PHEASANT_PLUMAGE = {
      height: 0.42,
      bodyColor: 0xe02a12,      // 胸腹朱红
      accentColor: 0xffc61a,    // 金
      neckColor: 0xf0a018,      // 颈侧金橙（披肩覆于其上）
      crestColor: 0xffd21f,     // 金丝冠
      wingColor: 0x9a6226,      // 翼面赤褐
      tailColor: 0x1c140d,      // 尾羽黑色横斑
      tailBaseColor: 0xd9a648,  // 尾羽黄褐地
      backColor: 0x12a34f,      // 上背翠绿
      rumpColor: 0xe8451c,      // 腰及尾上覆羽朱红偏橙
      wingPatchColor: 0x2456d8, // 肩斑钴蓝
      capeColor: 0xf07818,      // 披肩橙黄
      capeEdgeColor: 0x14100c,  // 披肩黑色扇贝纹
      shape: { crestCount: 7, tailLen: 0.68, tailW: 0.055, tailCount: 7, legColor: 0xe0b53a },
    };
    const params = this.opts.bodyColor != null
      ? {
          height: 0.42,
          bodyColor: this.opts.bodyColor,
          accentColor: this.opts.accentColor ?? 0xd9a520,
          neckColor: this.opts.neckColor ?? 0x1f5f3f,
          crestColor: this.opts.crestColor ?? 0xe3b93a,
        }
      : PHEASANT_PLUMAGE;
    // 画中锦鸡用专门的工笔重彩造型；lab 自定义鸟（传入 bodyColor）仍走通用禽体
    const built = this.opts.bodyColor != null
      ? buildAvianBody(params)
      : buildGoldenPheasant({ height: 0.42, ageK: this.ageK });
    this.group.add(built.group);
    // 异速生长句柄：随 ageK 实时改比例（尾羽/披肩/头/冠/腿），无需重建几何
    this._setAge = typeof built.setAgeK === "function" ? built.setAgeK : null;
    this.body = built.group.children[0];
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
    this._legRig = this.legs.length > 0 && !!(this.legs[0].knee || this.legs[0].foot);
    this._bobRoot = built.bob ?? null;              // 躯干起伏载体（不含双腿）
    this._bobBaseY = this._bobRoot ? this._bobRoot.position.y : 0;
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

    // 感知层：fear 分级 —— 远警觉（冻结观察）、近奔逃、奔逃后惊飞
    if (![S.RUN, S.FLEE, S.PERCH, S.RETURN].includes(this.state)) {
      if (tigerDist < cfg.fleeDistance) {
        this.state = S.RUN;
        this._runLeft = cfg.runDuration ?? 1.2;
      } else if (tigerDist < (cfg.alertDistance ?? 10)) {
        if (this.state !== S.ALERT) { this._prevState = this.state; this.state = S.ALERT; }
      } else if (this.state === S.ALERT) {
        this.state = this._prevState && this._prevState !== S.ALERT ? this._prevState : S.FORAGE;
      }
    }

    this._gaitDrive = 0;
    switch (this.state) {
      case S.ALERT: this._alert(dt, time, tigerPos); break;
      case S.RUN: this._run(dt, time, tigerPos); break;
      case S.FORAGE: this._forage(dt, time); break;
      case S.DRINK: this._gotoDrink(dt); break;
      case S.DRINKING: this._drinking(dt, time); break;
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
    // 翼根微张欲起（小幅高频颤翅）
    for (const w of this.wings) w.pivot.rotation.z = w.side * (1.0 + Math.sin(time * 14) * 0.08);
  }

  /** 逃逸落点：背向虎远飞 ~14m（拉开距离），候选角度避开河床 */
  _escapeTarget(tigerPos) {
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

  /** 重生落点：随机落在远离溪涧的林缘/雪坡处（距虎 ≥14m）。
   *  同时按新觅食点重算饮水点，使重生后行为（饮水/避险）自然衔接。 */
  _pickRespawnSpot(tigerPos) {
    const spot = randomPheasantSpot({ avoid: tigerPos, minStreamDistance: 8.0 });
    this.forageSpot.copy(spot);
    this.perchSpot.copy(randomPheasantPerchSpot(spot, { minStreamDistance: 8.0 }));
    this._target.copy(this.forageSpot);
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

  /** 奔逃：拍翅贴地疾窜（短时），随后向远处惊飞拉开距离 */
  _run(dt, time, tigerPos) {
    const cfg = this.config.pheasant;
    this._runLeft -= dt;
    if (tigerPos) {
      const away = new THREE.Vector3().subVectors(this.pos, tigerPos).setY(0);
      if (away.lengthSq() > 1e-6) this._target = this.pos.clone().add(away.normalize().multiplyScalar(3));
    }
    this._walkToward(dt, this.opts.walkSpeed * 2.8);
    const flap = Math.sin(time * 22) * 0.7;
    for (const w of this.wings) w.pivot.rotation.z = w.side * (1.4 + flap * 0.6); // 翼根为轴绕肩扑扇
    if (this.isGlb) this.modelRoot.rotation.x = 0.2;
    else this._neckKinematics(dt, time, "extend"); // 颈前伸减阻
    if (this._runLeft <= 0) this._takeOff(this._escapeTarget(tigerPos ?? this.pos), S.FLEE);
  }

  _forage(dt, time) {
    const cfg = this.config.pheasant;
    this._drinkClock += dt;
    this._walkTimer -= dt;
    if (this._drinkClock > cfg.drinkInterval) {
      this.state = S.DRINK;
      this._target.copy(this.drinkSpot);
      return;
    }
    if (this._walkTimer <= 0) {
      this._walkTimer = 1.5 + Math.random() * 2.5;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 1.6;
      this._target.set(this.forageSpot.x + Math.cos(a) * r, 0, this.forageSpot.z + Math.sin(a) * r);
      this._peck = Math.random() < 0.55 ? 0.9 : 0;
    }
    this._walkToward(dt, this.opts.walkSpeed);
    if (this._peck > 0) {
      // 停下啄食：颈以 rest 微呼吸，头部局部点头（叠加在视线锁定之上）
      this._peck -= dt;
      const k = Math.abs(Math.sin(time * 14));
      if (this.isGlb) this.modelRoot.rotation.x = k * 0.35;
      else { this._neckKinematics(dt, time, "rest"); if (this.headGroup) this.headGroup.rotation.x += k * 0.9; }
    } else {
      if (this.isGlb) this.modelRoot.rotation.x *= 0.9;
      else this._neckKinematics(dt, time, "walk"); // 踱步探头顿挫（S 型长颈 + 视线锁定）
    }
    this._idleWings();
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

  _takeOff(target, state) {
    this.state = state;
    this._flight = {
      from: this.pos.clone(),
      to: new THREE.Vector3(target.x, groundHeight(target.x, target.z), target.z),
      t: 0,
      dur: Math.max(this.pos.distanceTo(target) / 6.5, 1.4),
    };
  }

  _fly(dt, time) {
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
   * @param {string} mode 'walk' 踱步顿挫 | 'alert' 昂颈张望 | 'extend' 前伸(奔逃/惊飞) | 'rest' 微呼吸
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
    } else { // rest：微呼吸 S 摆
      const br = Math.sin(time * 1.5) * 0.05;
      setR(n1, br, 0);
      setR(n2, -br * 0.8, 0);
      if (hg) { hg.rotation.x += (lock(-br * 0.2) - hg.rotation.x) * k; hg.rotation.y += (0 - hg.rotation.y) * k; }
    }
  }

  _idleWings() {
    if (this.isGlb) return;
    for (const w of this.wings) w.pivot.rotation.z *= 0.85;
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
      this._gaitDrive = step / Math.max(dt, 1e-6);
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
    bob.position.y = this._bobBaseY + Math.abs(Math.sin(g)) * GAIT.bobY * k;
    bob.rotation.z = Math.sin(g) * GAIT.swayZ * k;        // 每落脚一次换一次支撑侧
    bob.rotation.x = Math.sin(g * 2) * GAIT.pitchX * k;   // 一步一次微俯仰
  }

  /**
   * 双腿交替迈步：对角步态（左右相差 π）+ 摆动期屈膝抬脚 + 脚掌保持水平
   * + 支撑相用 groundHeight 采样脚掌落点做贴地 IK 微调（解析脚掌位置 → 限幅 → 平滑，不抖）。
   */
  _gaitLegs(dt) {
    if (!this._legRig) return;
    const k = this._gaitK, g = this._gait;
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
      const bend = Math.max(0, -swing) * GAIT.kneeAmp * k; // 摆动期屈膝抬脚，支撑期伸直踏地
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
      const tgt = THREE.MathUtils.clamp(err * plant, -GAIT.groundClamp, GAIT.groundClamp);
      hip.userData.groundOff = off + (tgt - off) * Math.min(dt * 8, 1);
      hip.position.y = (hip.userData.restY ?? 0.142) + hip.userData.groundOff;
    }
  }
}
