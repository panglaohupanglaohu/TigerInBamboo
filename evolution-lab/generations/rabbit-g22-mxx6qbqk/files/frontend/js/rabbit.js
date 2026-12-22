// 雪兔智能体：行为层（小半径随机蹦跳、驻足竖耳）
// 身体由生物生成管线构建：数据仓库 LAGOMORPHA → SALTATORIAL 骨骼 → 程序化蒙皮 → 双跃驱动
// 体型小，不设物理刚体（不推竹）；耳/绒尾等外观件挂骨骼随动
import * as THREE from "../assets/vendor/three/three.module.js";
import { groundHeight, streamQuery } from "./environment.js";
import { BIOLOGICAL_TAXONOMY } from "./bio/BiologicalTaxonomyRegistry.js";
import { BioEntityMesh } from "./bio/BioEntityMesh.js";
import { attachAgentMind } from "./agentMind.js";
import { applyInkRabbit, buildInkRabbitDetails } from "./rabbitInk.js";

// rabbit-6：外观配色唯一真源 = rabbitInk.js 导出的 RABBIT_PALETTE（paper/flesh/nose/ink/eye）
// 原 CREAM/PINK/DARK 三常量全文再无引用（假配置：改之无任何画面变化），已删除，不再维护第二套色表

// —— rabbit-2 回滚开关：置 false 即恢复旧行为（固定 3.5+rand*2 硬超时计时器）——
const WALK_BUDGET = true;   // true=距离预算+卡死检测；false=旧计时器分支
const STUCK_LIMIT = 1.5;    // 连续停滞累计多久（秒）才放弃当前目标

// —— rabbit-1 回滚开关：置 false 即恢复旧行为（push 半波 + 0.09 浮沉、按 rotation.y 位移）——
const LEAP_CURVE = true;    // true=四段非对称腾跃曲线；false=旧 push 单曲线分支

// —— rabbit-7 回滚开关：置 false 即恢复旧行为（tigerNear 单分支：5m 内停下等候，无分级应激链）——
const STRESS_CHAIN = true;  // true=三级应激 FROZEN/ALERT/FLEE；false=原 tigerNear 单分支

// —— rabbit-7 母性/home/resting 回滚开关：置 false 即恢复旧行为（无母性舔崽、home 硬编码(-1,0,4)、resting 无蜷卧下沉）——
const MATERNAL_HOME_REST = true;

export class Rabbit {
  constructor(scene, config, grove) {
    this.scene = scene;
    this.config = config;
    this._grove = grove;               // 竹林环游的目标来源
    this.state = "IDLE";
    this.stateLabel = "驻足";
    this._timer = 2 + Math.random() * 2;   // 状态倒计时
    this._target = null;               // 当前蹦跳目标点
    this._heading = Math.random() * Math.PI * 2;
    this._movingCur = 0;
    this._gaitCyc = 0;
    // home 配置化：config.rabbit?.home 数组 [x,y,z] 优先，否则 (-1,0,4)；streamQuery 实证存在（_pickTarget 已用 q.d/q.halfW 判水线）
    const _hc = MATERNAL_HOME_REST && Array.isArray(this.config.rabbit?.home) ? this.config.rabbit.home : null;
    this.home = _hc ? new THREE.Vector3().fromArray(_hc) : new THREE.Vector3(-1, 0, 4);
    if (MATERNAL_HOME_REST) {   // 校验 home 不在溪内，否则 8 方向采样找离岸方向推至安全距离
      const q0 = streamQuery(this.home.x, this.home.z);
      if (q0.d <= q0.halfW + 1.0) {
        let bestA = 0, bestD = q0.d;
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          const qn = streamQuery(this.home.x + Math.cos(a) * 2, this.home.z + Math.sin(a) * 2);
          if (qn.d > bestD) { bestD = qn.d; bestA = a; }
        }
        for (let r = 0.5; r <= 8; r += 0.5) {
          const px = this.home.x + Math.cos(bestA) * r, pz = this.home.z + Math.sin(bestA) * r;
          const qp = streamQuery(px, pz);
          if (qp.d > qp.halfW + 1.2) { this.home.set(px, 0, pz); break; }
        }
      }
    }

    // 生物生成管线：架构自动识别 SALTATORIAL，编译灰兔毛与跳跃骨骼
    const family = BIOLOGICAL_TAXONOMY.LAGOMORPHA.LEPORIDAE;
    const species = family.LEPUS.TIMIDUS;
    this.entity = new BioEntityMesh(family, species);
    this.group = this.entity;
    this.group.rotation.order = "YXZ";   // 先 yaw 后局部 pitch：腾跃俯仰绕体侧轴，不侧翻
    attachAgentMind(this, {
      id: "rabbit-mother",
      speciesId: "rabbit",
      species: species.scientificName,
      role: "mother",
      name: "母亲",
    }, config);
    this._dialogIntentCd = 2;
    this.group.position.set(this.home.x, groundHeight(this.home.x, this.home.z), this.home.z);
    applyInkRabbit(this.entity);          // 灰皮换水墨：留白纸色 + 淡墨罩染 + 墨线描边
    buildInkRabbitDetails(this.entity);   // 叶形耳（焦墨尖）/ 杏仁墨眼 / 粉鼻人字 / 绒尾
    scene.add(this.group);
  }

  /** 环游目标：优先取活动半径内的随机竹竿（逐竹蹦跳即"竹林环游"）；竹稀则绕家转，避开水线 */
  _pickTarget() {
    const R = this.config.rabbit?.roamRadius ?? 6;
    const home = this.home;
    const cands = (this._grove?.bamboos ?? []).filter(
      (b) => Math.hypot(b.x - home.x, b.z - home.z) < R
    );
    if (cands.length) {
      // 距离加权选竹：w ∝ 1/(1+d)，近竿权重高 → 少走远路、环游轨迹连贯
      const p = this.group.position;
      const ws = cands.map((b) => 1 / (1 + Math.hypot(b.x - p.x, b.z - p.z)));
      let pick = ws.reduce((a, w) => a + w, 0) * Math.random(), bi = ws.length - 1;
      for (let i = 0; i < ws.length; i++) { pick -= ws[i]; if (pick <= 0) { bi = i; break; } }
      const b = cands[bi];
      return new THREE.Vector3(b.x + (Math.random() - 0.5) * 1.2, 0, b.z + (Math.random() - 0.5) * 1.2);
    }
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = R * (0.35 + Math.random() * 0.45);   // 收紧：随机目标恒 ≤0.8R
      const x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r;
      const q = streamQuery(x, z);
      if (q.d > q.halfW + 1.2) return new THREE.Vector3(x, 0, z);
    }
    return home.clone();
  }

  /** 每帧：驻足 ↔ 蹦跳向目标（竹林环游）；行进只发生在蹬地冲量段（一窜一窜）
   *  女儿（虎）靠近时，母亲驻足等候 */
  update(dt, time, tiger) {
    if (this.config.rabbit?.enabled === false) { this.group.visible = false; return; }

    // —— rabbit-7 分级应激链：FROZEN(d<2 僵直·呼吸加快·耳后压) / ALERT(2≤d<5 警觉·耳前竖·周期回头·后肢跺脚) / FLEE(虎逼近>1.2m/s且d<3持续0.8s 爆跳逃逸) ——
    // 回滚：STRESS_CHAIN=false 时仅计算 tigerNear/tigerDistance，由下方原 tigerNear 单分支「停下等候」
    const tigerVisible = !!(tiger && tiger.group.visible !== false);
    const tigerDistance = tigerVisible ? tiger.group.position.distanceTo(this.group.position) : Infinity;
    const tigerNear = tigerDistance < 5.0;
    let stress = null;
    if (STRESS_CHAIN) {
      // 虎逼近速度 = 兔虎距离变化率（指数平滑）；d<3 且 >1.2m/s 持续累计，0.8s 记满威胁
      if (tigerVisible) {
        if (this._prevTigerD !== undefined) {
          const appr = (this._prevTigerD - tigerDistance) / Math.max(dt, 1e-4);
          this._apprSpd = (this._apprSpd ?? 0) + (appr - (this._apprSpd ?? 0)) * Math.min(dt * 8, 1);
        }
        this._prevTigerD = tigerDistance;
        this._threatT = (tigerDistance < 3.0 && this._apprSpd > 1.2) ? (this._threatT ?? 0) + dt : Math.max(0, (this._threatT ?? 0) - dt * 2);
      } else { this._prevTigerD = undefined; this._apprSpd = 0; this._threatT = 0; }
      // 状态机：FLEE 优先（威胁记满即爆跳），其次按距离分级
      if (this._stress === "FLEE") {
        this._fleeT += dt;
        if (this._fleeT >= 2.4 || tigerDistance > 5.0) {
          this._stress = null; this._fleeT = 0;
          this.state = "IDLE"; this._target = null; this._timer = 1.0;   // 逃逸结束：落地回 IDLE，稍后再环游
        } else stress = "FLEE";
      } else if ((this._threatT ?? 0) >= 0.8 && tigerDistance < 5.0) {
        this._stress = "FLEE"; this._fleeT = 0; stress = "FLEE";
      } else if (tigerDistance < 2.0) {
        this._stress = "FROZEN"; stress = "FROZEN";
      } else if (tigerNear) {
        this._stress = "ALERT"; stress = "ALERT";
      } else { this._stress = null; this._alertBaseH = undefined; }
      if (stress) {
        this._target = null;
        this.state = stress === "FLEE" ? "WALK" : "IDLE";
        this._timer = Math.max(this._timer, 0.5);   // 顶住计时器，防状态机中途切走
        // 朝向：FLEE 背离虎（离家过远偏向回家）；ALERT 每 1.2s 周期回头盯虎
        if (stress === "FLEE" && tigerVisible) {
          let fx = this.group.position.x - tiger.group.position.x, fz = this.group.position.z - tiger.group.position.z;
          const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
          const hx = this.home.x - this.group.position.x, hz = this.home.z - this.group.position.z;
          const hd = Math.hypot(hx, hz);
          if (hd > (this.config.rabbit?.roamRadius ?? 6) * 1.5 && hd > 0.01) {
            fx = fx * 0.3 + (hx / hd) * 0.7; fz = fz * 0.3 + (hz / hd) * 0.7;
          }
          this._heading = Math.atan2(fx, fz);
          this._alertBaseH = undefined;
        } else if (stress === "ALERT" && tigerVisible) {
          if (this._alertBaseH === undefined) this._alertBaseH = this._heading;
          this._heading = (time % 1.2) < 0.6
            ? Math.atan2(tiger.group.position.x - this.group.position.x, tiger.group.position.z - this.group.position.z)
            : this._alertBaseH;
        } else {
          this._alertBaseH = undefined;   // FROZEN：僵直不回头
        }
      }
    }
    if (tigerNear && !STRESS_CHAIN) {   // rabbit-7 回滚：开关关闭时保留原「停下等候」单分支
      this._target = null;
      this.state = "IDLE";
      this._timer = Math.max(this._timer, 0.5);
    }

    // —— rabbit-7 母性：虎 d<1.5 且静止(位置速度<0.15)>3s 且非 FLEE/威胁未积满 → 母亲走近至 0.8m 舔崽 ——
    // 头骨通道实证：rabbitInk.js 用 B.get("Head") 挂眼鼻须 → Head 骨真实存在；Saltatorial 控制器不写 Head，可安全独占。
    let maternal = false;
    if (MATERNAL_HOME_REST && tigerVisible) {
      if (!this._prevTigerPos) this._prevTigerPos = new THREE.Vector3().copy(tiger.group.position);
      const tSpd = tiger.group.position.distanceTo(this._prevTigerPos) / Math.max(dt, 1e-4);
      this._tigerSpd = (this._tigerSpd ?? 0) + (tSpd - (this._tigerSpd ?? 0)) * Math.min(dt * 10, 1);
      this._prevTigerPos.copy(tiger.group.position);
      this._tigerCalmT = (this._tigerSpd ?? 0) < 0.15 ? (this._tigerCalmT ?? 0) + dt : 0;
      if (tigerDistance < 1.5 && this._tigerCalmT > 3.0 && this._stress !== "FLEE" && (this._threatT ?? 0) < 0.3) {
        maternal = true;
        this._maternalT = (this._maternalT ?? 0) + dt;
      } else this._maternalT = 0;
    } else { this._prevTigerPos = null; this._tigerSpd = 0; this._tigerCalmT = 0; this._maternalT = 0; }

    if (maternal) {
      stress = null; this._stress = null;   // 母性覆盖应激链（虎已静止非威胁），清 _stress 防下帧锁 FROZEN
      const tP = tiger.group.position;
      const mdx = tP.x - this.group.position.x, mdz = tP.z - this.group.position.z;
      const md = Math.hypot(mdx, mdz) || 1e-4;
      this._heading = Math.atan2(mdx, mdz);   // 面向虎
      if (md > 0.85) {
        this.state = "WALK"; this._timer = 2;   // 主动走近
        this._target = new THREE.Vector3(tP.x - (mdx / md) * 0.8, 0, tP.z - (mdz / md) * 0.8);
      } else {
        this.state = "IDLE"; this._target = null; this._timer = 1;
        const head = this.entity.boneMap.get("Head");   // 舔崽：Head 骨低俯+小幅左右摆（实证通道）
        if (head) {
          if (this._headBaseX === undefined) { this._headBaseX = head.rotation.x; this._headBaseY = head.rotation.y; }
          head.rotation.x = this._headBaseX + 0.42 + Math.sin(time * 2.2) * 0.06;
          head.rotation.y = this._headBaseY + Math.sin(time * 3.5) * 0.15;
        }
        if (this._dialogIntentCd <= 0) {   // 母性 dialog（与常规 dialog 共冷却，不双发）
          this.mind.signal("dialog", {
            target: tiger?.mind?.identity?.id || "tiger-banlan",
            context: "女儿安静卧在身旁，母亲低头舔她理毛",
          });
          this._dialogIntentCd = 8;
        }
      }
    } else if (this._headBaseX !== undefined) {   // 退出母性：复位头骨，交还控制权
      const head = this.entity.boneMap.get("Head");
      if (head) { head.rotation.x = this._headBaseX; head.rotation.y = this._headBaseY; }
      this._headBaseX = undefined;
    }
    this._dialogIntentCd = Math.max(0, this._dialogIntentCd - dt);
    const dialogStart = this.config.dialog?.startDistance ?? 2.0;
    const tigerHoriz = tiger ? Math.hypot(
      tiger.group.position.x - this.group.position.x,
      tiger.group.position.z - this.group.position.z,
    ) : Infinity;
    if (tigerHoriz <= dialogStart && this._dialogIntentCd <= 0 && stress !== "FLEE") {   // rabbit-7：逃逸中不发起问候（与 dialog 互斥）
      this.mind.signal("dialog", {
        target: tiger?.mind?.identity?.id || "tiger-banlan",
        context: "女儿来到身边，母亲想问候她",
      });
      this._dialogIntentCd = 5;
    }

    // —— Interactive Engine 指令：啃竹（走到笋/嫩竹旁啃食 4 秒）与入夜安歇 ——
    let eating = false;
    const fg = this._forage;
    if (fg) {
      if (fg.b.removed || fg.b.life?.eaten) this._forage = null;
      else if (!tigerNear && !stress) {   // rabbit-7：应激链激活时暂停觅竹，不抢状态
        const dx = fg.b.x - this.group.position.x, dz = fg.b.z - this.group.position.z;
        if (Math.hypot(dx, dz) > 0.62) {
          this.state = "WALK"; this._timer = 2;
          this._target = new THREE.Vector3(fg.b.x, 0, fg.b.z);
          fg.walk = (fg.walk ?? 0) + dt;
          if (fg.walk > 45) this._forage = null; // 走不到就作罢
        } else {
          eating = true;
          this.state = "IDLE"; this._timer = 1; this._target = null;
          this._heading = Math.atan2(dx, dz);
          fg.t += dt;
          if (fg.t >= 4) { fg.done?.(); this._forage = null; }
        }
      }
    } else if (this.resting && !tigerNear && !stress) {   // rabbit-7：应激链激活时暂停安歇
      this.state = "IDLE"; this._timer = Math.max(this._timer, 1); this._target = null;
    }

    this._timer -= dt;
    if (this.state === "WALK") {
      // 卡死检测（替代硬超时）：0.5s 窗口位移 <0.05m 记一次停滞，累计 1.5s 才放弃目标
      // 非环游入口（觅竹/母性/FLEE）也可能先进入 WALK：先补齐计数器防 NaN 锁死
      if (this._stuck === undefined) this._stuck = 0;
      if (this._stuckT === undefined) this._stuckT = 0;
      if (!this._stuckP) this._stuckP = new THREE.Vector3().copy(this.group.position);
      if (WALK_BUDGET) {
        this._stuckT += dt;
        if (this._stuckT >= 0.5) {
          this._stuck = this.group.position.distanceTo(this._stuckP) < 0.05 ? this._stuck + this._stuckT : 0;
          this._stuckP.copy(this.group.position);
          this._stuckT = 0;
        }
      }
      const arrived = this._target &&
        Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z) < 0.45;
      // 进展检测：有目标时硬计时不再打断（预算仅作安全上限）；3s 内距目标未缩进 0.2m 才放弃（防绕圈/被挡）
      let noProgress = false;
      if (WALK_BUDGET && this._target && !arrived) {
        const dist = Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z);
        if (this._bestD === undefined || dist < this._bestD - 0.2) { this._bestD = dist; this._progT = 0; }
        else { this._progT = (this._progT ?? 0) + dt; noProgress = this._progT > 3.0; }
      }
      const timedOut = WALK_BUDGET ? (!this._target && this._timer <= 0) : this._timer <= 0;
      if (arrived || (WALK_BUDGET && this._stuck >= STUCK_LIMIT) || noProgress || timedOut) {
        this.state = "IDLE";
        this._settleT = arrived ? 0.2 : 0;   // 抵达落定 0.2s 再进驻足（下方 _movingCur 立即归零）
        this._timer = (arrived ? 0.2 : 0) + 1.5 + Math.random() * 2.5;
        this._target = null; this._stuck = 0; this._bestD = undefined; this._progT = 0;
      }
    } else if (this._timer <= 0) {
      this.state = "WALK";
      this._target = this._pickTarget();
      // 距离预算：LEAP_CURVE 时 push 均值≈0.805（腾空段 push=1 占 0.69 周期），旧半波均值 1/π；
      // 均速 = speed*4*push均值（speed=0.7 → ≈2.25m/s），留 35% 余量 + 0.6s 起步/转向损耗
      const pushAvg = LEAP_CURVE ? 0.805 : 1 / Math.PI;
      const avg = Math.max(0.2, (this.config.rabbit?.speed ?? 0.7) * 4 * pushAvg);
      const d = this._target
        ? Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z) : 0;
      this._timer = WALK_BUDGET
        ? Math.min(14, Math.max(1.2, d / avg * 1.35 + 0.6))
        : 3.5 + Math.random() * 2;
      this._stuck = 0; this._stuckT = 0; this._bestD = d; this._progT = 0; this._settleT = 0;
      if (!this._stuckP) this._stuckP = new THREE.Vector3();
      this._stuckP.copy(this.group.position);
    }

    // 朝向目标点（越界保护：离家太远先回家）
    if (this._target) {
      const dh = Math.hypot(this.group.position.x - this.home.x, this.group.position.z - this.home.z);
      if (dh > (this.config.rabbit?.roamRadius ?? 6) * 1.8) {
        this._target = this.home.clone();
        if (WALK_BUDGET) {   // 改家后按新距离重算预算并重置进展，防旧预算提前打断回程
          const pushAvg = LEAP_CURVE ? 0.805 : 1 / Math.PI;
          const avg = Math.max(0.2, (this.config.rabbit?.speed ?? 0.7) * 4 * pushAvg);
          const dHome = Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z);
          this._timer = Math.max(this._timer, Math.min(14, Math.max(1.2, dHome / avg * 1.35 + 0.6)));
          this._bestD = dHome; this._progT = 0;
        }
      }
      this._heading = Math.atan2(
        this._target.x - this.group.position.x, this._target.z - this.group.position.z
      );
    }

    if (this._settleT > 0) { this._settleT -= dt; this._movingCur = 0; }   // 抵达落定 0.2s：立即停住，不滑行
    const targetMoving = this._settleT > 0 ? 0 : stress === "FLEE" ? 1 : this.state === "WALK" ? 1 : 0;   // rabbit-7：FLEE 强制腾跃
    this._movingCur += (targetMoving - this._movingCur) * Math.min(dt * 4, 1);
    const moving = stress === "FLEE" ? 1 : this._movingCur;   // FLEE 立即满腾跃曲线（复用 LEAP_CURVE）

    // 步态相位推进：每周期一次腾跃，蹬地段才有水平位移
    const speed = (this.config.rabbit?.speed ?? 0.7) * (stress === "FLEE" ? 1.8 : 1);   // rabbit-7：逃逸提速×1.8 → 连跳
    this._gaitCyc = (this._gaitCyc + (speed / 0.45) * dt * Math.max(moving, 0.01)) % 1;
    const u = this._gaitCyc;
    const yaw = Math.atan2(
      Math.sin(this._heading - this.group.rotation.y), Math.cos(this._heading - this.group.rotation.y)
    );
    this.group.rotation.y += yaw * Math.min(dt * 5, 1);
    // —— rabbit-1 四段非对称腾跃：蓄力压缩→蹬伸爆发→腾空滑翔(最长)→落地缓冲；LEAP_CURVE=false 回旧 push 半波 ——
    let push = 0, leapY = 0, leapPitch = 0;
    if (LEAP_CURVE) {
      if (u < 0.09) {            // ① 蓄力压缩：触地下沉、躯干前倾
        const e = u / 0.09;
        leapY = -0.025 * Math.sin(e * Math.PI * 0.5);
        leapPitch = 0.25 * e;
      } else if (u < 0.12) {     // ② 蹬伸爆发：极短，水平冲量拉满、躯干翻正
        const p = (u - 0.09) / 0.03;
        leapY = -0.025 * (1 - p);
        leapPitch = 0.25 * (1 - p);
        push = p;
      } else if (u < 0.81) {     // ③ 腾空滑翔（最长）：h≈0.17m、躯干拉伸后仰、近匀速
        const a = (u - 0.12) / 0.69;
        leapY = 0.17 * Math.pow(Math.sin(a * Math.PI), 0.85);
        leapPitch = -0.30 * Math.sin(a * Math.PI);
        push = 1;
      } else {                   // ④ 落地缓冲：前肢先着地、前胸猛沉再弹起
        const b = (u - 0.81) / 0.19;
        leapY = -0.03 * Math.sin(b * Math.PI);
        leapPitch = 0.18 * Math.sin(b * Math.PI);
        push = 1 - b;
      }
    } else {
      push = Math.max(0, Math.sin(u * Math.PI * 2));   // 旧 push 半波（回滚分支）
      leapY = push * 0.09;
    }
    // 水平位移按 _heading 积分 + yaw 误差减速防侧滑（转弯走弧线）
    const turnSlow = LEAP_CURVE ? 1 - 0.45 * Math.min(Math.abs(yaw) / 0.7, 1) : 1;
    const v = speed * push * moving * turnSlow;
    const dirYaw = LEAP_CURVE ? this._heading : this.group.rotation.y;
    this.group.position.x += Math.sin(dirYaw) * v * dt * 4;
    this.group.position.z += Math.cos(dirYaw) * v * dt * 4;
    // 地面贴合 + 腾空曲线（rabbit-1：0.17m 腾空 / 蓄力下沉 / 落地压缩）
    this.group.position.y =
      groundHeight(this.group.position.x, this.group.position.z) + leapY * moving;
    // rabbit-7 应激体态：FROZEN 呼吸加快（高频微起伏）；ALERT 后肢跺脚（周期 y 下压脉冲）
    if (stress === "FROZEN") this.group.position.y += Math.sin(time * 10) * 0.006;
    // rabbit-7 蜷卧：resting 时 body 下沉 0.03；耳贴背已由 alert=0/relax=1 实现。
    // 后肢收拢未做：B_L1/B_R1 后肢骨由 SaltatorialLocomotionController 每帧独占写入（本代禁改该文件），无干净通道。
    if (MATERNAL_HOME_REST && this.resting && !stress && !maternal) this.group.position.y -= 0.03;
    if (stress === "ALERT") {
      const th = time % 0.85;
      if (th < 0.14) this.group.position.y -= 0.013 * Math.sin((th / 0.14) * Math.PI);
    }
    if (LEAP_CURVE) this.group.rotation.x = leapPitch * moving; // 躯干俯仰：蓄力/落地前倾、腾空后仰拉伸

    if (eating) this.group.position.y += Math.abs(Math.sin(time * 9)) * 0.012; // 啃食点头
    this.stateLabel = maternal ? "舔崽" : stress === "FLEE" ? "逃逸" : stress === "FROZEN" ? "僵直" : stress === "ALERT" ? "警觉" : eating ? `啃${fg.label ?? "竹"}` : this._forage ? "觅竹" : moving > 0.3 ? "蹦跳" : this.resting ? "安歇" : "驻足";
    this.entity.setBehaviorState(moving > 0.3 ? "WALK" : "IDLE");
    // rabbit-7：耳态接入应激链——FROZEN 耳后压(alert低/relax高)、ALERT/FLEE 耳前竖(alert高/relax低)
    const earAlert = maternal ? 0.35 : stress === "FROZEN" ? 0.05 : stress === "ALERT" ? 1 : stress === "FLEE" ? 1 : this.resting ? 0 : tigerNear ? 0.1 : moving > 0.3 ? 1 : 0.55;
    const earRelax = maternal ? 0.25 : stress === "FROZEN" ? 0.95 : stress === "ALERT" ? 0 : stress === "FLEE" ? 0 : this.resting ? 1 : tigerNear ? 0.9 : 0;
    this.entity.tick({ time, dt, gait: this._gaitCyc, moving, alert: earAlert, relax: earRelax });
  }
}
