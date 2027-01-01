// 启动：铺纸、研墨、布景
import * as THREE from "../assets/vendor/three/three.module.js";
import { OrbitControls } from "../assets/vendor/three/jsm/controls/OrbitControls.js";
import { loadConfig } from "./config.js";
import { Environment, streamQuery, streamCurve, groundHeight, supportHeight } from "./environment.js";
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
import { SongBirds } from "./songBirds.js";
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
  camera.position.set(-20, 13.2, -7);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 4;
  controls.maxDistance = 70;
  controls.target.set(6.25, 7, -.3);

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
  function smoothCubStand(cub, g, standY, dt) {
    if (!Number.isFinite(standY)) return standY;
    const prev = Number.isFinite(cub._standY) ? cub._standY : standY;
    let y = standY;
    if (prev < standY - 1e-3) y = Math.min(standY, prev + 2.4 * dt);
    else if (prev > standY + 1e-3) y = Math.max(standY, prev - 9 * dt);
    cub._standY = y;
    return y;
  }
  const _cubTarget = new THREE.Vector3();
  const _cubMove = new THREE.Vector3();
  // ——— 幼虎轨迹跟随开关（回滚点）：
  //   true  = 轨迹跟随：幼虎贴母虎近期轨迹侧后随行，母停幼停，多数时刻距母≤3m（修复掉队 8~26m）
  //   false = 还原旧版：先跑完整 cub.update（含成虎巡逻行为）再覆写位置（复现「自走巡逻线掉队」）
  const CUB_TRAIL_FOLLOW = true;
  const _cubTrail = []; // 母虎近期轨迹采样 [{x,z}]，尾为最新；幼虎沿此轨迹行进
  const CUB_TRAIL_MAX = 360; // ~6s@60fps，足够覆盖 followDistance 弧长回溯
  /** 幼虎跟随：贴母虎走过的轨迹侧后随行；母停幼停、母急幼追，距离收敛≤3m。
   *  不跑成虎巡逻/觅母/驻足行为，直接驱动步态/呼吸/足迹/缠尾/物理，杜绝幼虎自走巡逻线。 */
  function updateTigerCub(cub, tiger, dt, time, cfg) {
    if (!cub) return;
    const g = cub.group, tp = tiger.group.position;
    const dx = tp.x - _cubPrevTiger.x, dz = tp.z - _cubPrevTiger.z;
    if (dx * dx + dz * dz > 1e-6) _cubHeading.set(dx, 0, dz).normalize();
    _cubPrevTiger.copy(tp);

    // ——— 回滚分支：旧版「先跑成虎行为再覆写位置」 ———
    if (!CUB_TRAIL_FOLLOW) {
      _cubSide.set(-_cubHeading.z, 0, _cubHeading.x);
      _cubTarget.copy(tp).addScaledVector(_cubHeading, -cfg.followDistance).addScaledVector(_cubSide, 0.55);
      _cubTarget.y = 0;
      cub.update(dt, time, grove, rabbit);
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
      g.scale.setScalar(cubTargetScale(cfg));
      const hop = (1 - (g.userData.creekSnow ?? 0)) * Math.abs(Math.sin(time * 6.2)) * 0.05 * (d > cfg.followDistance * 1.5 ? 1.7 : 1);
      g.position.y = smoothCubStand(cub, g, supportHeight(g.position.x, g.position.z), dt) + hop;
      cub._speedCur = speed;
      return;
    }

    // ——— 轨迹采样：母虎每移动 >0.03m 记一点（飞扑段逐帧入轨，不丢转弯/涉水路径） ———
    const lastP = _cubTrail[_cubTrail.length - 1];
    if (!lastP || Math.hypot(tp.x - lastP.x, tp.z - lastP.z) > 0.03) {
      _cubTrail.push({ x: tp.x, z: tp.z });
      if (_cubTrail.length > CUB_TRAIL_MAX) _cubTrail.shift();
    }

    // ——— 母虎状态检测 ———
    const hunt = tiger._hunt;
    const inPounce = hunt?.stage === "pounce";
    const motherSpeed = tiger._speedCur ?? 0;
    const dToMother = Math.hypot(tp.x - g.position.x, tp.z - g.position.z);

    let tx, tz, tdx, tdz, speed;
    let pounceArcY = 0;

    if (inPounce) {
      // ——— 飞扑跟随：母虎跃起时幼虎协同跳跃，沿扑击方向侧后随行 ———
      const pdx = hunt.leapTo.x - hunt.from.x;
      const pdz = hunt.leapTo.z - hunt.from.z;
      const pLen = Math.hypot(pdx, pdz);
      if (pLen > 0.01) {
        const ndx = pdx / pLen, ndz = pdz / pLen;
        const sx = -ndz, sz = ndx; // 侧向
        tx = tp.x - ndx * cfg.followDistance + sx * 0.4;
        tz = tp.z - ndz * cfg.followDistance + sz * 0.4;
        tdx = ndx; tdz = ndz;
        // 速度匹配母虎飞扑均速，略快以跟上；md 大时额外加速确保收敛
        const pounceSpeed = pLen / Math.max(hunt.dur, 0.1);
        const mdP = Math.hypot(tx - g.position.x, tz - g.position.z);
        speed = Math.max(pounceSpeed * 1.1, mdP * 6, 4.0);
        pounceArcY = Math.sin(THREE.MathUtils.clamp(hunt.t, 0, 1) * Math.PI) * hunt.arc * 0.45;
      } else {
        tx = tp.x - _cubHeading.x * cfg.followDistance;
        tz = tp.z - _cubHeading.z * cfg.followDistance;
        tdx = -_cubHeading.x; tdz = -_cubHeading.z;
        speed = 3.0;
      }
    } else {
      // ——— 常规轨迹跟随：贴母虎近期轨迹侧后随行 ———
      tx = tp.x - _cubHeading.x * cfg.followDistance;
      tz = tp.z - _cubHeading.z * cfg.followDistance;
      tdx = -_cubHeading.x; tdz = -_cubHeading.z;
      let acc = 0;
      for (let i = _cubTrail.length - 1; i > 0; i--) {
        const a = _cubTrail[i], b = _cubTrail[i - 1];
        const sxA = a.x - b.x, szA = a.z - b.z;
        const segLen = Math.hypot(sxA, szA);
        if (segLen < 1e-6) continue;
        if (acc + segLen >= cfg.followDistance) {
          const t = (cfg.followDistance - acc) / segLen;
          tx = a.x - sxA * t;
          tz = a.z - szA * t;
          tdx = sxA / segLen; tdz = szA / segLen;
          break;
        }
        acc += segLen;
      }
      // 侧后偏置：垂直轨迹方向侧移 0.45m
      tx += -tdz * 0.45;
      tz += tdx * 0.45;

      // ——— 母虎登石时：幼虎主动寻母虎身旁石顶落脚点跟上，不停在石脚 ———
      const motherAbove = supportHeight(tp.x, tp.z) - groundHeight(tp.x, tp.z);
      const motherOnRock = motherAbove > 0.35 || tiger._rockClimb?.stage === "perch";
      if (motherOnRock) {
        const curTargetAbove = supportHeight(tx, tz) - groundHeight(tx, tz);
        if (curTargetAbove < 0.4 || tiger._rockClimb?.stage === "perch") {
          let bestX = tx, bestZ = tz, bestScore = -Infinity, bestAbove = 0;
          for (const rad of [0.95, 1.25]) {
            for (let k = 0; k < 12; k++) {
              const ang = (k / 12) * Math.PI * 2;
              const px = tp.x + Math.cos(ang) * rad;
              const pz = tp.z + Math.sin(ang) * rad;
              const ab = supportHeight(px, pz) - groundHeight(px, pz);
              if (!Number.isFinite(ab) || ab < 0.4) continue;
              const dCub = Math.hypot(px - g.position.x, pz - g.position.z);
              const sc = ab * 3.0 - dCub * 0.25;
              if (sc > bestScore) { bestScore = sc; bestX = px; bestZ = pz; bestAbove = ab; }
            }
          }
          if (bestAbove >= 0.4) { tx = bestX; tz = bestZ; }
        }
      }

      // 速度分档：远追近随、母停幼停（母虎在石顶且幼虎尚未登顶时保持上攀速度）；上限 8m/s
      const md = Math.hypot(tx - g.position.x, tz - g.position.z);
      if (md > 8.0) speed = 8.0;
      else if (md > 4.0) speed = Math.min(Math.max(motherSpeed + 2.5, 4.0), 6.5);
      else if (md > 2.0) speed = Math.min(Math.max(motherSpeed + 1.5, 3.0), 5.0);
      else if (md > 0.8) speed = Math.max(motherSpeed + 0.5, 1.2);
      else if (motherOnRock && md > 0.25) speed = Math.max(motherSpeed + 0.8, 1.5);
      else speed = motherSpeed > 0.1 ? motherSpeed * 0.95 : 0;
    }

    // ——— 防穿模：距母过近时沿远离方向推开目标点（在石顶略收紧间距，避免把幼虎推下石缘） ———
    const _minSep = (supportHeight(tp.x, tp.z) - groundHeight(tp.x, tp.z) > 0.35) ? 0.98 : 1.1;
    if (!inPounce && dToMother < _minSep) {
      const ax = g.position.x - tp.x, az = g.position.z - tp.z;
      const al = Math.hypot(ax, az);
      if (al > 0.01) {
        const push = (_minSep - al) * 0.6;
        tx += (ax / al) * push;
        tz += (az / al) * push;
      }
    }

    // ——— 位移：朝目标匀速推进，朝向平滑转向运动方向 ———
    _cubMove.set(tx - g.position.x, 0, tz - g.position.z);
    const moveLen = _cubMove.length();
    if (moveLen > 1e-3) {
      const step = Math.min(moveLen, speed * dt);
      g.position.x += (_cubMove.x / moveLen) * step;
      g.position.z += (_cubMove.z / moveLen) * step;
      const yaw = Math.atan2(_cubMove.x, _cubMove.z);
      let dyaw = yaw - g.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      g.rotation.y += dyaw * Math.min(1, dt * 7);
    }
    // 近距同行：距母较近且母虎行进中，朝向缓对齐母虎行进方向
    if (!inPounce && dToMother < cfg.followDistance * 1.8 && motherSpeed > 0.15) {
      const yaw = Math.atan2(_cubHeading.x, _cubHeading.z);
      let dyaw = yaw - g.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      g.rotation.y += dyaw * Math.min(1, dt * 3.5);
    }

    // ——— 步态/呼吸/足迹/缠尾：直接驱动 entity 枢轴 ———
    const baseSpeed = 1.15 * (config.tiger.speed ?? 1);
    cub._speedCur += (speed - cub._speedCur) * Math.min(dt * 4, 1);
    const moving = THREE.MathUtils.clamp(cub._speedCur / baseSpeed, 0, 1);
    const gaitRate = config.tigerFamily?.cubGaitRate ?? 1.55;
    cub._gaitCyc = (cub._gaitCyc + (cub._speedCur / 1.25) * gaitRate * dt) % 1;
    cub.entity.setBehaviorState(moving > 0.25 ? "WALK" : "IDLE");
    cub.entity.tick({
      time, dt, gait: cub._gaitCyc, moving,
      gaitAmp: 1, locomotion: undefined,
      leap: inPounce ? THREE.MathUtils.clamp(hunt.t * 1.8, 0, 1) : 0,
      air: inPounce ? Math.sin(THREE.MathUtils.clamp(hunt.t, 0, 1) * Math.PI) : 0,
      arc: inPounce ? THREE.MathUtils.clamp(hunt.t, 0, 1) : 0,
      crouch: 0,
    });

    cub._updateTailCurl(dt, grove);

    // ——— 物理刚体随动：kinematic 速度量限幅 ———
    if (cub.body) {
      const bp = cub.body.position;
      const inv = 1 / Math.max(dt, 1e-4);
      const vx = THREE.MathUtils.clamp((g.position.x - bp.x) * inv, -4, 4);
      const vz = THREE.MathUtils.clamp((g.position.z - bp.z) * inv, -4, 4);
      cub.body.velocity.set(vx, 0, vz);
      bp.set(g.position.x, g.position.y, g.position.z);
      cub.body.quaternion.setFromEuler(0, g.rotation.y, 0);
    }

    // ——— 缩放/贴地/蹦跳：相对母虎 scale.x ———
    g.scale.setScalar(cubTargetScale(cfg));
    const hop = (1 - (g.userData.creekSnow ?? 0)) * Math.abs(Math.sin(time * 6.2)) * 0.05 * (dToMother > cfg.followDistance * 1.5 ? 1.7 : 1);
    g.position.y = smoothCubStand(cub, g, supportHeight(g.position.x, g.position.z), dt) + hop + pounceArcY;

    cub._updatePrints(moving); // 先确定本帧足底与腾空高度，再落印
    // ——— NaN 兜底 ———
    if (!Number.isFinite(g.position.x + g.position.y + g.position.z)) {
      const rx = tp.x + 0.75, rz = tp.z + 1.15;
      g.position.set(rx, groundHeight(rx, rz), rz);
    }
  }
  // 面板：幼虎状态行（母虎行由 updateAgentPanel 负责，此处独立追加，互不影响）
  const SHOW_CUB_HUD = false; // 隐藏左下角幼虎状态浮条，避免遮挡视角菜单
  const cubPanel = (() => {
    if (!SHOW_CUB_HUD || !cub) return null;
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
  // Interactive Engine：环境与生态的交互决策器（天气/光照/草木/鸟鱼/食性/对话语境），算力 = 本机 Glimmer-1.5
  const engine = new InteractiveEngine({ scene, env, grove, plants, tiger, rabbit, pheasants, dialog, config, camera });
  const engineHud = mountEngineHud(engine);
  {
    const speed = Number(new URLSearchParams(location.search).get("ieSpeed"));
    if (speed > 0) engine.command({ type: "timeScale", value: speed });
  }
  window.__dbg = { tiger, cub, rabbit, dialog, custom, pheasants, sfx, camera, controls, director, physics, grove, bgm, engine, env, plants }; // 调试钩子：截图/调试用（cub=幼虎，family 关闭时为 null）
  if (config.style?.cameraPreset) director.set(config.style.cameraPreset);

  const birds = new SongBirds(scene, grove, env._allStones);
  window.__dbg.birds = birds;
  director.birds = birds;
  director.rabbit = rabbit;
  birds.sfx=sfx; birds.bgm=bgm;
  document.getElementById("camera-presets")?.addEventListener("click", () => {
    engineHud.compact(["birds","pine","plum","scroll"].includes(director.preset));
  });
  const scrollButton=document.querySelector('[data-preset="scroll"]');
  const scrollViews=["全幅","松梢","梅枝","石畔"];
  scrollButton?.addEventListener("click",()=>{
    director.scrollIndex=((director.scrollIndex??-1)+1)%scrollViews.length;
    scrollButton.textContent="三友百禽 · "+scrollViews[director.scrollIndex]+" ›";
  });
  const preset=new URLSearchParams(location.search).get("preset");
  if (["stream","panorama"].includes(preset)) document.querySelector(`[data-preset="${preset}"]`)?.click();
  if (["rabbit","pheasant"].includes(preset)) director.set(preset);
  const portrait=new URLSearchParams(location.search).get("portrait");
  if(["family","mother","cub"].includes(portrait)){
    if(portrait==="family") director.familyPortrait={grove, rocks:env.rockObstacles??[]};
    else director.facePortrait=portrait==="cub" ? cub : tiger;
    document.querySelector('[data-preset="follow"]')?.click();
  }
  const scrollNumber=Number(new URLSearchParams(location.search).get("scroll"));
  if(scrollButton && scrollViews[scrollNumber-1]){
    director.scrollIndex=scrollNumber-2;
    scrollButton.click();
  }
  for(const key of ["plum","pine"]){
    if(Number(new URLSearchParams(location.search).get(key))>0)
      document.querySelector(`[data-preset="${key}"]`)?.click();
  }
  const birdButton = document.querySelector('[data-preset="birds"]');
  function selectBird(i) {
    director.birdIndex = i;
    birdButton.textContent = birds.views[i].root.name + " " + birds.views[i].id + " ›";
    birdButton.title = "点击切换下一只，或用左右方向键逐只浏览";
  }
  birdButton?.addEventListener("click", () => selectBird(((director.birdIndex ?? -1)+1)%birds.views.length));
  window.addEventListener("keydown", e => {
    if (!birdButton || director.preset !== "birds" || e.target.closest?.("input,textarea,select,[contenteditable]")) return;
    if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
    const count=birds.views.length;
    selectBird((director.birdIndex + (e.key === "ArrowRight" ? 1 : -1) + count) % count);
    director.set("birds");
    e.preventDefault();
  });
  const birdView = new URLSearchParams(location.search).get("bird");
  const birdNumber = /^\d+$/.test(birdView) ? Number(birdView) : birds.views.findIndex(b => b.id === birdView);
  if (birdButton && birds.views[birdNumber]) {
    director.birdIndex = birdNumber-1;
    birdButton.click();
  }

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
    // Same snow field for winter coat, gait and paw marks on both animals.
    tiger.entity.userData.creekSnow = engine.atmo.snowCover;
    if (cub) cub.entity.userData.creekSnow = engine.atmo.snowCover;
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
    birds.update(dt, tiger.group.position, cub?.group.position, camera);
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
          + (d > familyCfg.catchUpDistance ? "追赶母虎" : d > familyCfg.followDistance * 1.8 ? "小跑跟随" : "依偎随行");
      }
    }

    tiger.entity.userData.tigerV3?.updateFur?.(camera);
    cub?.entity.userData.tigerV3?.updateFur?.(camera);
    renderer.render(scene, camera);
  });

  document.getElementById("loading")?.classList.add("done");
}

boot().catch((err) => {
  console.error(err);
  const el = document.getElementById("loading");
  if (el) el.textContent = "装裱失败：" + err.message;
});
