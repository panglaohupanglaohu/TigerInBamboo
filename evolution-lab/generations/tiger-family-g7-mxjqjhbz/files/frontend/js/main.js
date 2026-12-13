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
  const familyCfg = {
    enabled: new URLSearchParams(location.search).get("family") !== "0"
      && (config.tigerFamily?.enabled ?? FAMILY_DEFAULT_ENABLED),
    // 幼体比例：相对母虎当前 scale.x 取值；0.48 < 0.7，验收「一小一老」肉眼可辨
    cubScale: config.tigerFamily?.cubScale ?? 0.48,
    followDistance: config.tigerFamily?.followDistance ?? 1.6, // 依偎距离（母虎侧后，<3m 同框）
    catchUpDistance: config.tigerFamily?.catchUpDistance ?? 3.0, // 超过则加速追赶
  };
  // 回滚开关③：CUB_ANCHOR_FOLLOW=false 即退回旧版「限速追赶」（上限 2.4m/s，会被母虎甩开 >3m）
  const CUB_ANCHOR_FOLLOW = true;
  const CUB_SNAP_DISTANCE = 5.0; // 掉队超过此距离直接贴回母虎侧后（防永久掉队）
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
  const _cubTrailPt = new THREE.Vector3();
  const _cubTrailTan = new THREE.Vector3(0, 0, 1);
  // 回滚开关④：CUB_TRAIL_FOLLOW=false 即退回旧版「固定侧后锚点 + 远距瞬移」跟随（else 分支原样保留）
  const CUB_TRAIL_FOLLOW = true;
  const CUB_TRAIL_MAX = 14;        // 母虎轨迹缓冲弧长上限（米）
  const CUB_TRAIL_MIN_STEP = 0.06; // 轨迹采样最小步长（米）
  const CUB_FOLLOW_MAX = 2.4;      // 锚点距母虎上限（保证采样多数 ≤3m）
  const CUB_FOLLOW_MIN = 0.85;     // 锚点距母虎下限（防穿模）
  // 母虎轨迹缓冲：按时间顺序记录母虎足下点与累计弧长（末点原地更新，避免采样抖动）
  const _cubTrail = [];
  function _cubTrailPush(p) {
    const n = _cubTrail.length;
    if (!n) { _cubTrail.push({ x: p.x, z: p.z, len: 0 }); return; }
    const last = _cubTrail[n - 1];
    const d = Math.hypot(p.x - last.x, p.z - last.z);
    if (d > 3.0) { _cubTrail.length = 0; _cubTrail.push({ x: p.x, z: p.z, len: 0 }); return; } // 异常跳变：重置
    if (d < CUB_TRAIL_MIN_STEP) return;
    last.len += d; last.x = p.x; last.z = p.z;
    while (_cubTrail.length > 2 && last.len - _cubTrail[0].len > CUB_TRAIL_MAX) _cubTrail.shift();
  }
  /** 取母虎「身后 back 米」的轨迹点：沿它真正走过的折线回退（转弯/涉水/绕石段同样贴合），并给出该处切向 */
  function _cubTrailSample(back) {
    const n = _cubTrail.length;
    if (!n) return false;
    const head = _cubTrail[n - 1];
    const want = head.len - back;
    if (want <= 0) { // 轨迹不足：沿母虎当前朝向反向外推
      _cubTrailPt.set(head.x, 0, head.z).addScaledVector(_cubHeading, -back);
      _cubTrailTan.copy(_cubHeading);
      return true;
    }
    for (let i = n - 1; i > 0; i--) {
      const a = _cubTrail[i - 1], b = _cubTrail[i];
      if (a.len <= want) {
        const seg = b.len - a.len;
        const t = seg > 1e-6 ? (want - a.len) / seg : 0;
        _cubTrailPt.set(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t);
        _cubTrailTan.set(b.x - a.x, 0, b.z - a.z);
        if (_cubTrailTan.lengthSq() < 1e-8) _cubTrailTan.copy(_cubHeading);
        else _cubTrailTan.normalize();
        return true;
      }
    }
    _cubTrailPt.set(_cubTrail[0].x, 0, _cubTrail[0].z);
    _cubTrailTan.copy(_cubHeading);
    return true;
  }
  /** 幼虎跟随（轨迹回退制）：目标点取母虎「身后轨迹」上的点再侧后偏置，幼虎路线由母虎走过的路决定；
   *  锚点距母虎钳制在 [CUB_FOLLOW_MIN, CUB_FOLLOW_MAX]，母虎停/转/涉水/扑猎时幼虎同步跟上或旁停，不穿模不瞬移。 */
  function updateTigerCub(cub, tiger, dt, time, cfg) {
    if (!cub) return;
    const g = cub.group, tp = tiger.group.position;
    const dx = tp.x - _cubPrevTiger.x, dz = tp.z - _cubPrevTiger.z;
    if (dx * dx + dz * dz > 1e-6) _cubHeading.set(dx, 0, dz).normalize();
    _cubPrevTiger.copy(tp);
    _cubSide.set(-_cubHeading.z, 0, _cubHeading.x);
    const d0 = Math.hypot(tp.x - g.position.x, tp.z - g.position.z);
    const motherSpeed = Math.max(tiger._speedCur ?? 0, 0);
    _cubTrailPush(tp);
    if (CUB_TRAIL_FOLLOW) {
      // 锚点 = 母虎身后 (followDistance+0.35)m 的轨迹点 + 侧后 0.42m 偏置（≈2.0m，<3m 同框）
      const back = cfg.followDistance + 0.35;
      if (!_cubTrailSample(back)) _cubTrailPt.set(tp.x, 0, tp.z).addScaledVector(_cubHeading, -back);
      _cubTarget.copy(_cubTrailPt).addScaledVector(_cubSide, 0.42);
      const ox = _cubTarget.x - tp.x, oz = _cubTarget.z - tp.z;
      const od = Math.hypot(ox, oz);
      if (od > CUB_FOLLOW_MAX) {
        _cubTarget.x = tp.x + (ox / od) * CUB_FOLLOW_MAX;
        _cubTarget.z = tp.z + (oz / od) * CUB_FOLLOW_MAX;
      } else if (od < CUB_FOLLOW_MIN) {
        if (od < 1e-3) {
          _cubTarget.x = tp.x - _cubHeading.x * CUB_FOLLOW_MIN;
          _cubTarget.z = tp.z - _cubHeading.z * CUB_FOLLOW_MIN;
        } else {
          _cubTarget.x = tp.x + (ox / od) * CUB_FOLLOW_MIN;
          _cubTarget.z = tp.z + (oz / od) * CUB_FOLLOW_MIN;
        }
      }
    } else {
      // 回滚分支：旧版固定侧后锚点
      _cubTarget.copy(tp).addScaledVector(_cubHeading, -cfg.followDistance).addScaledVector(_cubSide, 0.55);
    }
    _cubTarget.y = 0;
    // 速度：母速前馈 + 距离比例反馈；掉队时按 d×2.2 收敛（平滑归队，无瞬移）
    const catchSpeed = motherSpeed * 1.35 + 0.45;
    const speed = CUB_TRAIL_FOLLOW
      ? Math.max(catchSpeed, d0 > cfg.catchUpDistance ? d0 * 2.2 : d0 > cfg.followDistance * 1.8 ? 1.7 : 0.9)
      : Math.max(catchSpeed, d0 > cfg.catchUpDistance ? 2.6 : d0 > cfg.followDistance * 1.8 ? 1.6 : 0.9);
    cub._followSpeed = speed; // 供 tiger.js 步态相位积分（幼虎小步快跑）
    _cubMove.set(_cubTarget.x - g.position.x, 0, _cubTarget.z - g.position.z);
    const md = _cubMove.length();
    const snap = CUB_ANCHOR_FOLLOW && !CUB_TRAIL_FOLLOW && d0 > CUB_SNAP_DISTANCE;
    cub._snapLeft = snap ? 0.35 : Math.max(0, (cub._snapLeft ?? 0) - dt);
    if (snap) {
      // 仅回滚分支保留的远距瞬移
      g.position.x = _cubTarget.x;
      g.position.z = _cubTarget.z;
      g.rotation.y = Math.atan2(_cubHeading.x, _cubHeading.z);
      cub._followYaw = g.rotation.y;
    } else if (md > 1e-3) {
      const step = Math.min(md, speed * dt);
      g.position.x += (_cubMove.x / md) * step;
      g.position.z += (_cubMove.z / md) * step;
      cub._followYaw = Math.atan2(_cubMove.x, _cubMove.z);
    } else {
      // 已到锚点：面向母虎轨迹切向（母虎停则原地随母朝向）
      cub._followYaw = CUB_TRAIL_FOLLOW
        ? Math.atan2(_cubTrailTan.x, _cubTrailTan.z)
        : Math.atan2(_cubHeading.x, _cubHeading.z);
    }
    g.scale.setScalar(cubTargetScale(cfg)); // 相对母虎 scale.x 缩放，防内部动画复位体型
    const d = Math.hypot(tp.x - g.position.x, tp.z - g.position.z);
    const hop = Math.abs(Math.sin(time * 6.2)) * 0.05 * (d > cfg.followDistance * 1.5 ? 1.7 : 1);
    // 位置写定后再跑步态/足迹/物理：用最终位姿，消除一帧滞后与朝向突跳
    cub.update(dt, time, grove, rabbit);
    g.position.y = groundHeight(g.position.x, g.position.z) + hop; // 贴地 + 幼崽蹦跳感
    cub._speedCur = speed;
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
        const d = cub.group.position.distanceTo(tiger.group.position);
        const st = cub.entity?.currentState ?? "—";
        const ratio = cub.group.scale.x / Math.max(tiger.group.scale.x, 1e-6);
        cubPanel.textContent = "幼虎 · " + st + " · 体型 " + (ratio * 100).toFixed(0) + "% · 距母 "
          + d.toFixed(1) + "m · "
          + ((cub._snapLeft ?? 0) > 0 ? "归队贴母" : d > familyCfg.catchUpDistance ? "追赶母虎" : d > familyCfg.followDistance * 1.8 ? "小跑跟随" : "贴迹随行");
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
