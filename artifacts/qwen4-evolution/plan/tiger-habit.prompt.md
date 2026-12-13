资产 id: tiger-habit
资产: 斑阑·虎 —— 习性（巡逻/捕猎/休息/领地/环境交互）
需覆盖维度: habit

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

### frontend/js/tiger.js 第121-447行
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
        // 距离小于 15 米：不起步直接跃起捕食
        this._hunt = this._beginPounce(best, gp, hcfg);
        return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: this._hunt.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
      }
      this._hunt = { stage: "sprint", prey: best, t: 0 }; // 15~30 米：奔跑逼近
    }
    const H = this._hunt, prey = H.prey;
    if (prey.state === "被获" && !["feed", "carry", "pounce"].includes(H.stage)) { this._hunt = null; this._huntCd = 8; return null; }
    const pp = prey.pos;
    const d = Math.hypot(pp.x - gp.x, pp.z - gp.z);
    const dir = new THREE.Vector3(pp.x - gp.x, 0, pp.z - gp.z);
    switch (H.stage) {
      case "sprint": {
        if (d > (hcfg.stalkDistance ?? 30) * 1.3) { this._hunt = null; this._huntCd = 5; return null; }
        // 奔进 10~25 米跃起窗口（默认 ≤20m，约奔 10m）或猎物惊逃 → 起扑
        if (d <= (hcfg.pounceDistance ?? 20) || prey.state === "奔逃" || prey.state === "惊飞") {
          const next = this._beginPounce(prey, gp, hcfg);
          this._hunt = next;
          return { label: "飞扑", stage: "pounce", targetSpeed: 0, dir: next.leapTo.clone().sub(gp), bioState: "ROAR", locked: true, leap: 0.3, air: 0, arc: 0 };
        }
        return { label: "奔跑", stage: "sprint", targetSpeed: baseSpeed * (hcfg.sprintSpeed ?? 3.0), dir, bioState: "WALK", crouch: 0.15 };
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
        // 思量：在不成功地点驻留，缓转头扫视判断；结束即快速转向下一次捕食
        H.t += dt;
        if (H.t >= (hcfg.ponderDuration ?? 2.4)) {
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
### frontend/js/tiger.js 第661-749行
  _updatePrints(moving) {
    const feet = [
      { bone: "FLFoot", phase: 0.25 }, { bone: "FRFoot", phase: 0.75 },
      { bone: "BLFoot", phase: 0.0 }, { bone: "BRFoot", phase: 0.5 },
    ];
    const SWING = 0.35;
    feet.forEach((f, i) => {
      const p = ((this._gaitCyc + f.phase) % 1 + 1) % 1;
      const prev = this._prevPhases[i];
      // 摆动期→支撑期的沿 = 落地
      if (moving > 0.3 && prev < SWING && p >= SWING) this._dropPrint(f.bone);
      this._prevPhases[i] = p;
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

  _dropPrint(boneName) {
    const foot = this.entity.boneMap.get(boneName);
    if (!foot) return;
    const w = new THREE.Vector3();
    foot.getWorldPosition(w);
    const geo = new THREE.CircleGeometry(0.085, 10);
    geo.scale(0.85, 1.35, 1); // 椭圆爪印
    const mat = new THREE.MeshBasicMaterial({
      color: 0x5a5348, transparent: true, opacity: 0.42, depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -this.group.rotation.y; // 顺虎行进方向
    m.position.set(w.x, groundHeight(w.x, w.z) + 0.015, w.z);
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
### frontend/js/agentMind.js 第1-122行
// 生物智能体统一心智接口：共享 LLM 配置、身份标记、意图队列与生态规则查询。
// API Key 只在后端；浏览器中的每个 AgentMind 只访问同源 /api/llm/chat。

export const FOOD_CHAIN_LEVEL = Object.freeze({
  APEX: "apex",
  CONSUMER: "consumer",
  PRODUCER: "producer",
});

let nextAgentId = 1;

function resolveMark(config, speciesId, fallbackName) {
  const configured = config?.ecology?.agentMarks?.[speciesId] || {};
  return Object.freeze({
    displayName: configured.displayName || fallbackName || speciesId,
    foodChainLevel: configured.foodChainLevel || FOOD_CHAIN_LEVEL.CONSUMER,
    tags: Object.freeze([...(configured.tags || [])]),
  });
}

export class AgentMind {
  constructor(owner, identity, config = {}) {
    const speciesId = identity.speciesId || identity.id || "agent";
    this.owner = owner;
    this.identity = Object.freeze({
      id: identity.id || `${speciesId}-${nextAgentId++}`,
      speciesId,
      species: identity.species || "",
      role: identity.role || "creature",
      name: identity.name || speciesId,
    });
    this.mark = resolveMark(config, speciesId, this.identity.name);
    const shared = config.agentLlm || {};
    this.llm = Object.freeze({
      enabled: shared.enabled !== false,
      endpoint: shared.endpoint || "/api/llm/chat",
      model: shared.model || "qwen4-35b-a3b-local",
    });
    this._intents = [];
    this._lastIntentAt = new Map();
  }

  /** 智能体产生意图；同类意图在窗口内去重，供协调器消费。 */
  signal(type, payload = {}, dedupeMs = 1800) {
    const now = performance.now();
    const pending = this._intents.find((intent) => intent.type === type);
    if (pending) {
      pending.payload = payload;
      pending.at = Date.now();
      return false;
    }
    const last = this._lastIntentAt.get(type) || -Infinity;
    if (now - last < dedupeMs) return false;
    this._lastIntentAt.set(type, now);
    this._intents.push({ type, payload, at: Date.now(), agent: this.identity.id });
    if (this._intents.length > 12) this._intents.shift();
    return true;
  }

  consume(type) {
    const index = this._intents.findIndex((intent) => intent.type === type);
    return index < 0 ? null : this._intents.splice(index, 1)[0];
  }

  /**
   * 食物链逻辑接口：当前只返回标记与建议，不改变既有行为状态机。
   * 后续捕食/结盟规则可在真正执行动作前统一查询此接口。
   */
  relationGate(action, targetMind) {
    const source = this.mark.foodChainLevel;
    const target = targetMind?.mark?.foodChainLevel || FOOD_CHAIN_LEVEL.CONSUMER;
    return {
      action,
      source,
      target,
      markedApexPair: source === FOOD_CHAIN_LEVEL.APEX && target === FOOD_CHAIN_LEVEL.APEX,
      policy: "reserved",
    };
  }

  /** 调用统一后端模型；失败返回 null，让行为层决定是否采用本地脚本。 */
  async chat(messages, { maxTokens = 120, temperature = 0.75 } = {}) {
    if (!this.llm.enabled || !this.llm.endpoint) return null;
    try {
      const response = await fetch(this.llm.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.llm.model,
          agent: {
            ...this.identity,
            displayName: this.mark.displayName,
            foodChainLevel: this.mark.foodChainLevel,
            tags: this.mark.tags,
          },
          messages,
          max_tokens: maxTokens,
          temperature,
        }),
      });
      if (!response.ok) return null;
      const data = await response.json();
      return data?.choices?.[0]?.message?.content?.trim() || null;
    } catch (_) {
      return null;
    }
  }
}

export function attachAgentMind(owner, identity, config) {
  const mind = new AgentMind(owner, identity, config);
  owner.mind = mind;
  owner.agentProfile = {
    ...mind.identity,
    displayName: mind.mark.displayName,
    foodChainLevel: mind.mark.foodChainLevel,
    tags: [...mind.mark.tags],
  };
  if (owner.group?.userData) owner.group.userData.agentProfile = owner.agentProfile;
  return mind;
}
