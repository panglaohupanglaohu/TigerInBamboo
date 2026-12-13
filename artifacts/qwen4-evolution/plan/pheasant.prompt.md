资产 id: pheasant
资产: 锦鸡群 —— 模型/材质/配色/骨骼/动作/习性
需覆盖维度: model, material, color, skeleton, motion, habit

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

### frontend/js/bird.js 第64-534行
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
    this.sizeK = opts.sizeK ?? 1; // 体型系数（雏鸟 < 1；Interactive Engine 随成长推进）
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
    const built = this.opts.bodyColor != null ? buildAvianBody(params) : buildGoldenPheasant({ height: 0.42 });
    this.group.add(built.group);
    this.body = built.group.children[0];
    this.head = built.head;            // 中段颈骨 (Neck_Lower)
    this.headBone = built.headBone;    // 颈顶骨 (Neck_Upper)
    this.headGroup = built.headGroup;  // 头部几何载体（挂在颈顶骨下）
    this.headLock = this.opts?.headLock ?? 0.28; // 头随颈倾摆比例（视线锁定降级）
    this.spine = built.spine;          // 胸腔锚骨 (Spine_Chest)
    this.wings = built.wings;
    this.tail = built.tail;
    this.proceduralParts = built.parts;
  }

  // ---------- 行为层 ----------
  update(dt, time, tigerPos) {
    this._dt = dt;
    const cfg = this.config.pheasant;
    if (!cfg.enabled) { this.group.visible = false; return; }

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
      const tick = time * 5.5;                          // 鸟类步伐频率较快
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
      this.pos.y += Math.abs(Math.sin(performance.now() * 0.012)) * 0.01;
    }
    return d;
  }
}
### frontend/js/bio/GoldenPheasant.js 第1-120行
// 红腹锦鸡（Chrysolophus pictus，雄）· 工笔重彩造型
// 修长的雉形：金丝冠后掠、橙底墨纹披肩、翠绿上背、金黄下背、朱红胸腹、石青翼斑、赭黄墨斑长尾。
// 设色取矿物色（朱砂/石青/石绿/藤黄/赭石），外加一圈墨线，与画中水墨虎同一笔意。
// 返回结构与 AvianBodyBuilder 一致：{ group, head, headBone, headGroup, spine, wings, tail, legs, parts }
import * as THREE from "../../assets/vendor/three/three.module.js";

const C = (h) => new THREE.Color(h);
const PAL = {
  scarlet: C(0xc23a22), deepRed: C(0x9c2a1b), gold: C(0xe2b12c), yellow: C(0xecc94f), cape: C(0xe08a2e),
  ink: C(0x1c1b1f), green: C(0x2a7a52), blue: C(0x2f4f96), rust: C(0x8a5730), buff: C(0xc9a468),
  tailDark: C(0x2c2219), leg: C(0xd3ae4c), beak: C(0xdfcf95), face: C(0xe6c58a), eye: C(0xf0e2a0), vent: C(0xb07a4a),
};
const sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const _c = new THREE.Color();

let _fill = null, _feather = null, _line = null;
function fillMat() { return (_fill ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 })); }
function featherMat() { return (_feather ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide })); }
function lineMat() {
  if (_line) return _line;
  _line = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide, fog: true });
  _line.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normalize(normal) * 0.0032;"); };
  _line.customProgramCacheKey = () => "golden-pheasant-line";
  return _line;
}

/** 给几何体逐顶点上色：fn(单位化局部坐标 x,y,z ∈[-1,1], out Color) */
function paint(geo, fn) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, sx = (bb.max.x - bb.min.x) / 2 || 1, sy = (bb.max.y - bb.min.y) / 2 || 1, sz = (bb.max.z - bb.min.z) / 2 || 1;
  const cx = (bb.max.x + bb.min.x) / 2, cy = (bb.max.y + bb.min.y) / 2, cz = (bb.max.z + bb.min.z) / 2;
  const pos = geo.attributes.position, arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    fn((pos.getX(i) - cx) / sx, (pos.getY(i) - cy) / sy, (pos.getZ(i) - cz) / sz, _c);
    arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}
function blob(rx, ry, rz, fn, seg = 18) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  g.scale(rx, ry, rz);
  return paint(g, fn);
}
/** 一片长羽：沿 -Z 伸出，带拱背与下垂弧；fn(t 沿长 0→1, u 跨宽 -1→1, out) */
function feather(len, width, { droop = 0, rise = 0, arch = 0.25, seg = 12, taper = 0.9 } = {}, fn) {
  const g = new THREE.PlaneGeometry(1, 1, 2, seg);
  const pos = g.attributes.position, arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2, t = 0.5 - pos.getY(i);           // u: -1..1, t: 0（羽根）..1（羽尖）
    const w = width * (1 - taper * Math.pow(t, 2.2)) * (0.35 + 0.65 * Math.min(t * 6, 1));
    const x = (u * w) / 2;
    const y = rise * t * len - droop * t * t * len - Math.abs(u) * arch * w * 0.5;
    pos.setXYZ(i, x, y, -t * len);
    fn(t, u, _c); arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}

export function buildGoldenPheasant({ height = 0.42 } = {}) {
  const group = new THREE.Group();
  const root = new THREE.Group();
  root.scale.setScalar(height / 0.42);
  group.add(root);
  const parts = [];
  const add = (parent, geo, mat = fillMat(), outline = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); parts.push(m);
    if (outline) { const o = new THREE.Mesh(geo, lineMat()); o.userData.isOutline = true; m.add(o); }
    return m;
  };

  // ---------- 躯干：前高后低的长卵形 ----------
  const torso = new THREE.Group();
  torso.position.set(0, 0.205, 0); torso.rotation.x = -0.24;
  root.add(torso);
  add(torso, blob(0.072, 0.082, 0.158, (x, y, z, c) => {
    c.copy(PAL.scarlet);
    c.lerp(PAL.deepRed, sm(0.1, -0.9, y) * 0.5);                 // 腹下偏深
    c.lerp(PAL.vent, sm(-0.3, -0.95, z) * sm(0.2, -0.6, y));     // 尾下覆羽赭黄
    const top = sm(0.15, 0.55, y);
    c.lerp(PAL.gold, top * sm(0.25, -0.05, z));                  // 下背至腰：金黄
    c.lerp(PAL.green, top * sm(0.12, 0.42, z));                  // 上背：翠绿
    c.lerp(PAL.scarlet, top * sm(-0.62, -0.9, z));               // 尾上覆羽根部回到朱红
  }, 22));

  // ---------- 颈、披肩、头 ----------
  const spine = new THREE.Group(); spine.position.set(0, 0.25, 0.115); root.add(spine);
  const neckBase = new THREE.Group(); neckBase.rotation.x = 0.42; spine.add(neckBase);
  const neckLower = new THREE.Group(); neckBase.add(neckLower);      // = head（中段颈骨）
  const seg = (parent, r0, r1, len, fn) => {
    const g = new THREE.CylinderGeometry(r1, r0, len, 12, 3); g.translate(0, len / 2, 0);
    return add(parent, paint(g, fn));
  };
  const neckCol = (x, y, z, c) => { c.copy(PAL.scarlet).lerp(PAL.cape, sm(0.1, -0.5, z)); };
  seg(neckLower, 0.036, 0.027, 0.072, neckCol);
  const upperBase = new THREE.Group(); upperBase.position.y = 0.068; upperBase.rotation.x = -0.36; neckLower.add(upperBase);
  const neckUpper = new THREE.Group(); upperBase.add(neckUpper);      // = headBone（颈顶骨）
  seg(neckUpper, 0.027, 0.022, 0.056, (x, y, z, c) => { c.copy(PAL.rust).lerp(PAL.scarlet, sm(0.2, -0.8, y)).lerp(PAL.cape, sm(0.1, -0.5, z)); });

  // 披肩：自后枕披下的扇面，橙底、一道道墨色扇贝纹
  {
    const A = 2.05, ROWS = 12, COLS = 16, verts = [], cols = [], idx = [];
    for (let r = 0; r <= ROWS; r++) {
      const v = r / ROWS, rad = 0.026 + 0.05 * Math.pow(v, 0.8), y = 0.062 - v * 0.098, back = -0.004 - 0.022 * v;
      for (let q = 0; q <= COLS; q++) {
        const a = -A + (2 * A * q) / COLS;                         // 以 -Z（脑后）为中心张开
        const scallop = 1 + 0.03 * Math.cos(a * 9) * v;
        verts.push(Math.sin(a) * rad * scallop, y, -Math.cos(a) * rad * scallop + back);
        const band = (v * 5.2 + 0.08 * Math.cos(a * 9)) % 1;
        _c.copy(PAL.cape).lerp(PAL.gold, 0.25 * (1 - v));
        if (band > 0.74 && v > 0.08) _c.copy(PAL.ink);
        cols.push(_c.r, _c.g, _c.b);
      }
    }
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      const a = r * (COLS + 1) + q, b = a + COLS + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }