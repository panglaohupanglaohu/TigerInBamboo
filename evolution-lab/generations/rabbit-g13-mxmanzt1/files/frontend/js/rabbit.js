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
    this.home = new THREE.Vector3(-1, 0, 4); // 溪涧东岸的活动中心（环游不离家太远）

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

    // 虎近身 5m 内：母亲察觉动静，停下等候（不逃、不再起跳）
    const tigerNear = tiger && tiger.group.visible !== false &&
      tiger.group.position.distanceTo(this.group.position) < 5.0;
    const tigerDistance = tigerNear ? tiger.group.position.distanceTo(this.group.position) : Infinity;
    if (tigerNear) {
      this._target = null;
      this.state = "IDLE";
      this._timer = Math.max(this._timer, 0.5);
    }
    this._dialogIntentCd = Math.max(0, this._dialogIntentCd - dt);
    const dialogStart = this.config.dialog?.startDistance ?? 2.0;
    const tigerHoriz = tiger ? Math.hypot(
      tiger.group.position.x - this.group.position.x,
      tiger.group.position.z - this.group.position.z,
    ) : Infinity;
    if (tigerHoriz <= dialogStart && this._dialogIntentCd <= 0) {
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
      else if (!tigerNear) {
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
    } else if (this.resting && !tigerNear) {
      this.state = "IDLE"; this._timer = Math.max(this._timer, 1); this._target = null;
    }

    this._timer -= dt;
    if (this.state === "WALK") {
      // 卡死检测（替代硬超时）：0.5s 窗口位移 <0.05m 记一次停滞，累计 1.5s 才放弃目标
      if (WALK_BUDGET && this._stuckP) {
        this._stuckT += dt;
        if (this._stuckT >= 0.5) {
          this._stuck = this.group.position.distanceTo(this._stuckP) < 0.05 ? this._stuck + this._stuckT : 0;
          this._stuckP.copy(this.group.position);
          this._stuckT = 0;
        }
      }
      const arrived = this._target &&
        Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z) < 0.45;
      if (arrived || (WALK_BUDGET && this._stuck >= STUCK_LIMIT) || this._timer <= 0) {
        this.state = "IDLE";
        this._timer = 1.5 + Math.random() * 2.5;
        this._target = null; this._stuck = 0;
      }
    } else if (this._timer <= 0) {
      this.state = "WALK";
      this._target = this._pickTarget();
      // 距离预算：均速 = speed*4/π（蹬地半波均值 1/π，speed=0.7 → 0.89m/s），
      // 留 50% 余量 + 1.0s 起步/转向损耗，上下限防极端值
      const avg = Math.max(0.2, (this.config.rabbit?.speed ?? 0.7) * 4 / Math.PI);
      const d = this._target
        ? Math.hypot(this._target.x - this.group.position.x, this._target.z - this.group.position.z) : 0;
      this._timer = WALK_BUDGET
        ? Math.min(18, Math.max(1.2, d / avg * 1.5 + 1.0))
        : 3.5 + Math.random() * 2;
      this._stuck = 0; this._stuckT = 0;
      if (!this._stuckP) this._stuckP = new THREE.Vector3();
      this._stuckP.copy(this.group.position);
    }

    // 朝向目标点（越界保护：离家太远先回家）
    if (this._target) {
      const dh = Math.hypot(this.group.position.x - this.home.x, this.group.position.z - this.home.z);
      if (dh > (this.config.rabbit?.roamRadius ?? 6) * 1.8) {
        this._target = this.home.clone();
      }
      this._heading = Math.atan2(
        this._target.x - this.group.position.x, this._target.z - this.group.position.z
      );
    }

    const targetMoving = this.state === "WALK" ? 1 : 0;
    this._movingCur += (targetMoving - this._movingCur) * Math.min(dt * 4, 1);
    const moving = this._movingCur;

    // 步态相位推进：每周期一次腾跃，蹬地段才有水平位移
    const speed = this.config.rabbit?.speed ?? 0.7;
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
    if (LEAP_CURVE) this.group.rotation.x = leapPitch * moving; // 躯干俯仰：蓄力/落地前倾、腾空后仰拉伸

    if (eating) this.group.position.y += Math.abs(Math.sin(time * 9)) * 0.012; // 啃食点头
    this.stateLabel = eating ? `啃${fg.label ?? "竹"}` : this._forage ? "觅竹" : moving > 0.3 ? "蹦跳" : this.resting ? "安歇" : "驻足";
    this.entity.setBehaviorState(moving > 0.3 ? "WALK" : "IDLE");
    // rabbit-3：耳态推导（复用现有 state/tigerNear/resting，不新增应激状态机——那是 rabbit-7）
    const earAlert = this.resting ? 0 : tigerNear ? 0.1 : moving > 0.3 ? 1 : 0.55;
    const earRelax = this.resting ? 1 : tigerNear ? 0.9 : 0;
    this.entity.tick({ time, dt, gait: this._gaitCyc, moving, alert: earAlert, relax: earRelax });
  }
}
