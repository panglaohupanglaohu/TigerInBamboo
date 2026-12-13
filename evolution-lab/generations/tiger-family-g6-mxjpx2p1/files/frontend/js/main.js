// 启动：铺纸、研墨、布景
import * as THREE from "../assets/vendor/three/three.module.js";
import { OrbitControls } from "../assets/vendor/three/jsm/controls/OrbitControls.js";
import { loadConfig } from "./config.js";
import { Environment, streamQuery, streamCurve, groundHeight } from "./environment.js";
import { BambooGrove } from "./bamboo.js";
import { Tiger } from "./tiger.js";
import { Rabbit } from "./rabbit.js";
import { Scenery } from "./scenery.js";
import { WaterPlants } from "./plants.js";
import { CameraDirector, updateAgentPanel } from "./ui.js";
import { PhysicsWorld } from "./physics.js";
import { BgmPlayer } from "./bgm.js";
import { DialogSystem } from "./dialog.js";
import { CustomAgent, loadSavedSpecies } from "./custom.js";
import { BirdAgent, randomPheasantPerchSpot, randomPheasantSpot } from "./bird.js";
import { TigerSfx } from "./sfx.js";
import { InteractiveEngine } from "./interactive/InteractiveEngine.js";
import { mountEngineHud } from "./interactive/hud.js";
import "./panels.js"; // 面板推拉收合（竖柄）

const FOOT_BONES = ["FLFoot", "FRFoot", "BLFoot", "BRFoot"];
const _footPos = new THREE.Vector3();
/** 检测虎四足是否踏入溪水；落水瞬间在接触点生成外扩涟漪（绕石衍射）。
 *  throttled：每只脚 0.35s 内只生一道，避免一脚连刷。strength 随虎速增大。 */
function spawnTigerFootRipples(tiger, env, time) {
  const boneMap = tiger.entity?.boneMap;
  if (!boneMap) return;
  const speed = tiger._speedCur ?? 0;
  for (const name of FOOT_BONES) {
    const bone = boneMap.get(name);
    if (!bone) continue;
    bone.getWorldPosition(_footPos);
    const q = streamQuery(_footPos.x, _footPos.z);
    const inStream = q.d < q.halfW * 0.92;
    const wl = q.elev - 0.12;
    const planting = _footPos.y < wl + 0.18; // 脚接近/没入水面 = 触水
    if (inStream && planting) {
      const last = bone._rippleT ?? -1;
      if (time - last > 0.35) {
        bone._rippleT = time;
        const strength = 0.5 + Math.min(speed / 1.15, 1) * 0.9;
        env.spawnFootRipple(_footPos.x, _footPos.z, strength);
      }
    }
  }
}

async function boot() {
  const config = await loadConfig();

  // BGM：歌单顺序循环（配置页可增删排序；首次交互后启动，缺曲自动跳过）
  const playlist = config.bgm?.playlist?.length
    ? config.bgm.playlist
    : ["assets/audio/bgm.mp3", "assets/audio/duange_xing.mp3"];
  const bgm = new BgmPlayer(playlist, { volume: config.bgm?.volume ?? 0.5 });

  const canvas = document.getElementById("stage");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(4, 10, 30);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 4;
  controls.maxDistance = 70;
  controls.target.set(0, 1.5, 0);

  const physics = new PhysicsWorld(config);
  const env = new Environment(scene, config, physics);
  const grove = new BambooGrove(scene, config, null, physics);
  const tiger = new Tiger(scene, config, physics);
  tiger.obstacles = env.rockObstacles ?? []; // 岩石刚体：行走/捕猎绕石而行，不穿模

  // ——— 虎 family（tiger-family-1）：年长母虎 + 幼虎同框 ———
  // 回滚开关：FAMILY_DEFAULT_ENABLED=false，或访问 ?family=0，即退回旧版「一只成虎」。
  const FAMILY_DEFAULT_ENABLED = true;
  // 回滚开关②：CUB_RELATIVE_SCALE=false 即退回旧版「绝对值缩放」（幼虎 = cubScale 本身）
  const CUB_RELATIVE_SCALE = true;
  // 回滚开关③：CUB_TRAIL_FOLLOW=false 或 ?cubTrail=0 → 退回旧版「幼虎自走巡逻线 + 覆写位置」
  const CUB_TRAIL_FOLLOW = new URLSearchParams(location.search).get("cubTrail") !== "0";
  const familyCfg = {
    enabled: new URLSearchParams(location.search).get("family") !== "0"
      && (config.tigerFamily?.enabled ?? FAMILY_DEFAULT_ENABLED),
    // 幼体比例：相对母虎当前 scale.x 取值；0.48 < 0.7，验收「一小一老」肉眼可辨
    cubScale: config.tigerFamily?.cubScale ?? 0.48,
    followDistance: config.tigerFamily?.followDistance ?? 1.6, // 依偎距离（母虎侧后，<3m 同框）
    catchUpDistance: config.tigerFamily?.catchUpDistance ?? 3.0, // 超过则加速追赶
    cubSideOffset: config.tigerFamily?.cubSideOffset ?? 0.5,   // 侧后横向偏移（贴轨迹不压母虎身）
    cubMaxSpeed: config.tigerFamily?.cubMaxSpeed ?? 5.2,       // 追赶速度上限（防瞬移）
    cubMinSep: config.tigerFamily?.cubMinSep ?? 0.85,          // 与母虎最小水平间距（防穿模）
  };
  /** 幼虎最终世界缩放 = 母虎当前 scale.x × cubScale（母虎缩放变化时自动跟随） */
  const cubTargetScale = (cfg) => {
    const base = tiger.group.scale.x || 1;
    return CUB_RELATIVE_SCALE ? base * cfg.cubScale : cfg.cubScale;
  };
  let cub = null;
  if (familyCfg.enabled) {
    cub = new Tiger(scene, config, physics);
    cub.obstacles = env.rockObstacles ?? [];
    cub.role = "cub";
    cub.followTarget = tiger;
    cub.huntArmed = false;      // 幼虎不参与捕猎，避免离群
    cub.pheasants = [];
    cub.group.scale.setScalar(cubTargetScale(familyCfg));
    // 初始落点：紧贴母虎侧后（约 1.4m，<3m），开局即同框
    cub.group.position.copy(tiger.group.position)
      .add(new THREE.Vector3(0.75, 0, 1.15));
    cub.group.position.y = groundHeight(cub.group.position.x, cub.group.position.z);
    cub.entity.userData.age = "cub"; // 幼体外观标记（供涂装/面板/调试辨识）
    tiger._familyCub = cub;          // 供 CameraDirector 取「母子同框」机位
  }
  const _cubPrevTiger = tiger.group.position.clone();
  const _cubHeading = new THREE.Vector3(0, 0, 1);
  const _cubSide = new THREE.Vector3();
  const _cubTarget = new THREE.Vector3();
  const _cubMove = new THREE.Vector3();
  // ——— 母虎近期轨迹缓冲（幼虎沿此轨迹侧后跟随，tiger-family-4）———
  const _cubTrail = [];
  const _cubTrailMax = 320;      // ≈ 19m 轨迹（采样间距 0.06m）
  const _cubTrailStep = 0.06;    // 采样最小间距（米）
  function pushTigerTrail(tp) {
    const n = _cubTrail.length;
    if (n) {
      const p = _cubTrail[n - 1];
      const ddx = p.x - tp.x, ddz = p.z - tp.z;
      if (ddx * ddx + ddz * ddz < _cubTrailStep * _cubTrailStep) return;
    }
    _cubTrail.push({ x: tp.x, z: tp.z });
    if (_cubTrail.length > _cubTrailMax) _cubTrail.shift();
  }
  /** 沿母虎真实轨迹回溯 back 米取点写入 out；轨迹不足则沿母虎朝向反向外推。 */
  function sampleTigerTrailBack(tp, back, out) {
    let acc = 0;
    for (let i = _cubTrail.length - 1; i > 0; i--) {
      const a = _cubTrail[i], b = _cubTrail[i - 1];
      const seg = Math.hypot(a.x - b.x, a.z - b.z);
      if (acc + seg >= back) {
        const t = seg > 1e-6 ? (back - acc) / seg : 0;
        out.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t);
        return true;
      }
      acc += seg;
    }
    out.set(tp.x - _cubHeading.x * back, 0, tp.z - _cubHeading.z * back);
    return false;
  }

  /** 旧版跟随（回滚分支）：幼虎自走巡逻线后覆写位置，固定低速追赶。 */
  function updateTigerCubLegacy(cub, tiger, dt, time, cfg) {
    if (!cub) return;
    const g = cub.group, tp = tiger.group.position;
    const dx = tp.x - _cubPrevTiger.x, dz = tp.z - _cubPrevTiger.z;
    if (dx * dx + dz * dz > 1e-6) _cubHeading.set(dx, 0, dz).normalize();
    _cubPrevTiger.copy(tp);
    _cubSide.set(-_cubHeading.z, 0, _cubHeading.x);
    _cubTarget.copy(tp).addScaledVector(_cubHeading, -cfg.followDistance).addScaledVector(_cubSide, 0.55);
    _cubTarget.y = 0;
    cub.update(dt, time, grove, rabbit); // 步态/呼吸照跑，位置随后被跟随逻辑覆写
    const d = Math.hypot(tp.x - g.position.x, tp.z - g.position.z);
    const speed = d > cfg.catchUpDistance ? 2.4 : d > cfg.followDistance * 1.8 ? 1.45 : 0.85;
    _cubMove.set(_cubTarget.x - g.position.x, 0, _cubTarget.z - g.position.z);
    const md = _cubMove.length();
    if (md > 1e-3) {
      const step = Math.min(md, speed * dt);
      g.position.x += (_cubMove.x / md) * step;
      g.position.z += (_cubMove.z / md) * step;
      const yaw = Math.atan2(_cubMove.x, _cubMove.z);
      let dyaw = yaw - g.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      g.rotation.y += dyaw * Math.min(1, dt * 6);
    }
    g.scale.setScalar(cubTargetScale(cfg)); // 相对母虎 scale.x 缩放，防内部动画复位体型
    const hop = Math.abs(Math.sin(time * 6.2)) * 0.05 * (d > cfg.followDistance * 1.5 ? 1.7 : 1);
    g.position.y = groundHeight(g.position.x, g.position.z) + hop; // 贴地 + 幼崽蹦跳感
    cub._speedCur = speed;
  }

  /** 幼虎贴母虎轨迹跟随（tiger-family-4）：
   *  目标点 = 母虎身后 followDistance 米的【真实轨迹】点 + 侧后偏移；
   *  速度 = 母虎当前速度 + 误差 P 项（上限 cubMaxSpeed），母虎停则幼虎旁停；
   *  位移/朝向经 tiger.js 的 _externalDrive 写回，步态骨骼照常 → 不打滑、不瞬移、不穿模。 */
  function updateTigerCubTrail(cub, tiger, dt, time, cfg) {
    if (!cub) return;
    const g = cub.group, tp = tiger.group.position;
    const dx = tp.x - _cubPrevTiger.x, dz = tp.z - _cubPrevTiger.z;
    if (dx * dx + dz * dz > 1e-6) _cubHeading.set(dx, 0, dz).normalize();
    _cubPrevTiger.copy(tp);
    pushTigerTrail(tp);
    _cubSide.set(-_cubHeading.z, 0, _cubHeading.x);
    sampleTigerTrailBack(tp, cfg.followDistance, _cubTarget);
    _cubTarget.addScaledVector(_cubSide, cfg.cubSideOffset);
    _cubTarget.y = 0;
    // 岩石刚体避让：目标点推出岩体碰撞圈，幼虎不穿石
    if (cub.obstacles?.length) {
      cub._resolveRocksPoint(_cubTarget, 0.45, _cubTarget.x - g.position.x, _cubTarget.z - g.position.z);
    }
    const errX = _cubTarget.x - g.position.x, errZ = _cubTarget.z - g.position.z;
    const err = Math.hypot(errX, errZ);
    const motherSpeed = tiger._speedCur ?? 0;
    // 追赶：误差越大越快；母虎停（speed≈0）时只在误差偏大时缓步靠拢，随后旁停
    let speed = err < 0.25 ? Math.min(motherSpeed, 0.3) : motherSpeed + err * 1.7;
    speed = THREE.MathUtils.clamp(speed, 0, cfg.cubMaxSpeed);
    const step = Math.min(err, speed * dt); // 单帧位移即速度积分，天然无瞬移
    let nx = g.position.x, nz = g.position.z;
    if (err > 1e-4 && step > 0) {
      nx += (errX / err) * step;
      nz += (errZ / err) * step;
    }
    // 防穿模：与母虎保持最小水平间距（幼体在侧后，不压进母虎躯干）
    const sepX = nx - tp.x, sepZ = nz - tp.z;
    const sep = Math.hypot(sepX, sepZ);
    if (sep < cfg.cubMinSep && sep > 1e-4) {
      nx = tp.x + (sepX / sep) * cfg.cubMinSep;
      nz = tp.z + (sepZ / sep) * cfg.cubMinSep;
    }
    const yaw = err > 0.06 ? Math.atan2(errX, errZ) : tiger.group.rotation.y;
    const state = speed < 0.12 ? "旁停" : err > cfg.catchUpDistance ? "追赶母虎" : "贴迹随行";
    cub._externalDrive = { x: nx, y: 0, z: nz, speed, yaw, state };
    cub.update(dt, time, grove, rabbit); // 步态/骨骼/足迹/缠尾照跑，位移由 _externalDrive 写定
    cub._externalDrive = null;
    let dyaw = yaw - g.rotation.y;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    g.rotation.y += dyaw * Math.min(1, dt * 7);
    g.scale.setScalar(cubTargetScale(cfg)); // 相对母虎 scale.x 缩放，防内部动画复位体型
    const hop = Math.abs(Math.sin(time * 7.4)) * 0.045 * (speed > 0.4 ? 1.6 : 0.5);
    g.position.y = groundHeight(g.position.x, g.position.z) + hop; // 贴地 + 幼崽蹦跳感
    cub._speedCur = speed;
  }

  /** 入口：CUB_TRAIL_FOLLOW 开关决定走「贴母虎轨迹」还是旧版自走巡逻线。 */
  function updateTigerCub(cub, tiger, dt, time, cfg) {
    if (!cub) return;
    if (CUB_TRAIL_FOLLOW) updateTigerCubTrail(cub, tiger, dt, time, cfg);
    else updateTigerCubLegacy(cub, tiger, dt, time, cfg);
  }
  // 面板：幼虎状态行（母虎行由 updateAgentPanel 负责，此处独立追加，互不影响）
  const cubPanel = (() => {
    if (!cub) return null;
    const el = document.createElement("div");
    el.id = "agent-cub";
    el.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:40;padding:6px 10px;"
      + "font:12px/1.6 system-ui,sans-serif;color:#2a2622;background:rgba(255,253,248,.78);"
      + "border:1px solid rgba(60,50,40,.22);border-radius:6px;pointer-events:none;white-space:pre";
    el.textContent = "幼虎 · 待命";
    document.body.appendChild(el);
    return el;
  })();
  // 决策：不采用 GLB 虎（四肢不分），保留程序化虎模型
  const rabbit = new Rabbit(scene, config, grove); // 雪兔：SALTATORIAL 管线验证物种
  const dialog = new DialogSystem(tiger, rabbit, config); // 母女对话（虎女·兔母）
  // 锦鸡群：觅食/饮水/警觉/奔逃/惊飞（fear 内驱力），数量由配置决定。
  // 分布：1/2 落远处林缘雪坡，1/2 落溪涧岸边。
  const pheasants = [];
  {
    const n = Math.max(0, Math.min(6, Math.round(config.pheasant.count ?? 1)));
    for (let i = 0; i < n; i++) {
      let spot;
      if (i % 2 === 0) {
        // 远处：林缘/雪坡（远离溪涧）
        spot = randomPheasantSpot({ minStreamDistance: 8.0 });
      } else {
        // 溪涧边：河道曲线旁 2~4 米
        const p = streamCurve.getPointAt(Math.random());
        const side = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
        spot = p.clone().addScaledVector(side, 2 + Math.random() * 2);
        spot.y = 0;
      }
      const perch = i % 2 === 0
        ? randomPheasantPerchSpot(spot, { minStreamDistance: 8.0 })
        : spot.clone();
      pheasants.push(new BirdAgent(scene, config, {
        forage: [spot.x, spot.z],
        perch: [perch.x, perch.z],
      }));
    }
  }
  const sfx = new TigerSfx({ volume: config.hunt?.sfxVolume ?? 0.8 }); // 虎啸：奔跑短吼/飞扑咆哮/进食咀嚼

  // 跃起落点雪花飞溅：自地面向上呈半球体向四周喷溅，体现跃起击杀力度
  const snowSplash = (() => {
    const MAX = 360;
    const pos = new Float32Array(MAX * 3);
    const vel = new Float32Array(MAX * 3);
    const life = new Float32Array(MAX);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xf6f9fa, size: 0.075, transparent: true, opacity: 0.95, depthWrite: false,
    }));
    points.frustumCulled = false;
    scene.add(points);
    let head = 0;
    return {
      spawn(center, strength = 1) {
        const n = Math.round(90 + strength * 70);
        for (let i = 0; i < n; i++) {
          const idx = head = (head + 1) % MAX;
          const az = Math.random() * Math.PI * 2;
          const el = (0.12 + Math.random() * 0.38) * Math.PI; // 半球：仰角 20°~90°
          const speed = (2.2 + Math.random() * 3.6) * (0.7 + strength * 0.5);
          pos[idx * 3] = center.x + (Math.random() - 0.5) * 0.5;
          pos[idx * 3 + 1] = Math.max(0.02, center.y) + Math.random() * 0.08;
          pos[idx * 3 + 2] = center.z + (Math.random() - 0.5) * 0.5;
          vel[idx * 3] = Math.cos(az) * Math.cos(el) * speed;
          vel[idx * 3 + 1] = Math.sin(el) * speed;
          vel[idx * 3 + 2] = Math.sin(az) * Math.cos(el) * speed;
          life[idx] = 0.8 + Math.random() * 0.8;
        }
        geo.attributes.position.needsUpdate = true;
      },
      update(dt) {
        let any = false;
        for (let i = 0; i < MAX; i++) {
          if (life[i] <= 0) continue;
          any = true;
          life[i] -= dt;
          vel[i * 3 + 1] -= 7.5 * dt;
          pos[i * 3] += vel[i * 3] * dt;
          pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
          pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          if (pos[i * 3 + 1] < 0.01) { pos[i * 3 + 1] = 0.01; vel[i * 3 + 1] = 0; }
        }
        points.visible = any;
        if (any) geo.attributes.position.needsUpdate = true;
      },
    };
  })();
  tiger.onLeapLand = (center) => snowSplash.spawn(center, 1.2); // 跃起落地：雪花飞溅
  tiger.onAirCatch = () => { /* 空捕瞬间：子弹时间由 slowmoLeft 驱动（主循环） */ };
  // 竹被挤扰：沙沙声 + 竹顶积雪簌落
  grove.onDisturb = (b, k) => {
    sfx.rustle(0.4 + k * 0.6);
    grove.spawnSnowBurst(b.x, b.baseY + b.height * (0.55 + Math.random() * 0.4), b.z, k);
  };  // 物种实验室保存的自定义物种：入画漫游并按关系矩阵互动
  const speciesRec = await loadSavedSpecies();
  const custom = speciesRec ? new CustomAgent(scene, speciesRec, {
    // 溪涧场景适配器：把环境/竹林/虎封装给自定义物种
    groundHeight: (x, z) => env.groundHeight(x, z),
    isWater: (x, z) => { const q = streamQuery(x, z); return q.d < q.halfW; },
    waterLevel: 0,
    // 仅西侧雪原（离岸 >3m）易滑
    snowSlick: (x, z) => { const q = streamQuery(x, z); return q.d > q.halfW + 3 ? 0.85 : 0; },
    home: new THREE.Vector3(-5, 0, 8),
    wanders: grove.bamboos.map((b) => ({ x: b.x, z: b.z })),
    waterPoint: () => new THREE.Vector3(-3.5 + (Math.random() - 0.5) * 2, 0, 3 + (Math.random() - 0.5) * 4),
    getOther: () => tiger?.group.position ?? null,
    who: "tiger",
    avesForage: [-5, 8],
    avesPerch: [-8.5, 3.5],
  }, {
    config,
    pheasant: { enabled: true, fleeDistance: 6, returnDistance: 14, drinkInterval: 25, perchTime: 4 },
  }) : null;
  if (custom) {
    const el = document.getElementById("agent-custom");
    if (el) {
      el.style.display = "";
      document.getElementById("custom-name").textContent = custom.cnName;
    }
  }
  const scenery = new Scenery(scene);
  const plants = new WaterPlants(scene, config, env); // 菖蒲（靠水石旁，翠叶白花）+ 芦苇（阔水两岸，浅赭叶）
  const director = new CameraDirector(camera, controls);
  // Interactive Engine：环境与生态的交互决策器（天气/光照/草木/鸟鱼/食性/对话语境），算力 = 本机 Qwen4
  const engine = new InteractiveEngine({ scene, env, grove, plants, tiger, rabbit, pheasants, dialog, config, camera });
  const engineHud = mountEngineHud(engine);
  {
    const speed = Number(new URLSearchParams(location.search).get("ieSpeed"));
    if (speed > 0) engine.command({ type: "timeScale", value: speed });
  }
  window.__dbg = { tiger, cub, rabbit, dialog, custom, pheasants, sfx, camera, controls, director, physics, grove, bgm, engine, env, plants }; // 调试钩子：截图/调试用（cub=幼虎，family 关闭时为 null）
  if (config.style?.cameraPreset) director.set(config.style.cameraPreset);

  // 静音切换按钮
  const muteBtn = document.getElementById("bgm-toggle");
  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      muteBtn.textContent = bgm.toggleMute() ? "♪ 启乐" : "♪ 静音";
    });
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  let hudClock = 0;
  let prevHuntStage = null, prevBioState = null;
  renderer.setAnimationLoop(() => {
    const frameDt = clock.getDelta();
    const rawDt = Math.min(frameDt, 0.05);
    // 子弹时间：空捕触发 slowmoLeft，全局慢镜头（相机操作不受影响感）
    const timeScale = (tiger.slowmoLeft ?? 0) > 0 ? (config.hunt?.bulletTimeScale ?? 0.22) : 1;
    tiger.slowmoLeft = Math.max(0, (tiger.slowmoLeft ?? 0) - rawDt);
    const dt = rawDt * timeScale;
    const time = clock.elapsedTime;

    engine.update(Math.min(frameDt, 0.5), time); // 先于环境：本帧的天气/光照/族群由引擎写定
    engineHud.update(rawDt);
    env.update(dt);
    // 可猎之物由引擎按食性与保种线给出（锦鸡或溪鱼）
    tiger.pheasants = engine.preyList();
    tiger.huntArmed = !!config.hunt?.enabled;
    tiger.update(dt, time, grove, rabbit);
    // 虎足触水：四只脚各自落入溪涧时，在该接触点触发一道外扩涟漪（绕石自动衍射）
    spawnTigerFootRipples(tiger, env, time);
    if (cub) {
      updateTigerCub(cub, tiger, dt, time, familyCfg); // 母子同框：幼虎跟随母虎
      spawnTigerFootRipples(cub, env, time);           // 幼足踩水亦起细涟
    }
    // 虎啸：捕食阶段切换 + 驻足咆哮的音效联动
    const huntStage = tiger._hunt?.stage ?? null;
    if (huntStage !== prevHuntStage) {
      if (huntStage === "stalk") sfx.growl();
      else if (huntStage === "sprint") sfx.snarl();
      else if (huntStage === "pounce") sfx.roar();
      else if (huntStage === "feed") sfx.chew();
      prevHuntStage = huntStage;
    }
    const bioS = tiger.entity.currentState;
    if (bioS !== prevBioState) {
      if (bioS === "ROAR" && !huntStage) sfx.roar(); // 驻足咆哮（捕食飞扑已在上方配过）
      prevBioState = bioS;
    }
    env.updateWader(tiger.group.position, tiger._speedCur ?? 0); // 虎涉水起涟
    rabbit.update(dt, time, tiger);
    custom?.update(dt, time, tiger);
    for (const p of pheasants) p.update(dt, time, tiger.group.position);
    dialog.update(dt, camera);
    grove.update(dt, tiger.group.position); // 施加回正/风扭矩
    grove.updateSnowBurst(dt);               // 落雪粒子推进
    snowSplash.update(dt);                   // 跃起落点雪花飞溅推进
    physics.step(dt);                        // Cannon 解算：虎推竹、碰撞
    grove.syncFromPhysics();                 // 物理位姿写回可视模型
    director.update(dt, tiger, pheasants[0] ?? null);

    hudClock += dt;
    if (hudClock > 0.25) {
      hudClock = 0;
      updateAgentPanel(tiger, rabbit, custom, pheasants);
      if (cubPanel) {
        // 水平距离（验收口径：母幼同框跟随距离）
        const d = Math.hypot(
          cub.group.position.x - tiger.group.position.x,
          cub.group.position.z - tiger.group.position.z,
        );
        const st = cub.entity?.currentState ?? "—";
        const ratio = cub.group.scale.x / Math.max(tiger.group.scale.x, 1e-6);
        cubPanel.textContent = "幼虎 · " + st + " · 体型 " + (ratio * 100).toFixed(0) + "% · 距母 "
          + d.toFixed(1) + "m · "
          + (d > familyCfg.catchUpDistance ? "追赶母虎" : d > familyCfg.followDistance * 1.8 ? "小跑跟随" : "依偎随行");
      }
    }

    renderer.render(scene, camera);
  });

  document.getElementById("loading")?.classList.add("done");
}

boot().catch((err) => {
  console.error(err);
  const el = document.getElementById("loading");
  if (el) el.textContent = "装裱失败：" + err.message;
});
