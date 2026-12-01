// =====================================================================
//  航空艇搭乘与驾驶：垂绳 [F] 攀爬登艇 · WASD 驾驶 · Space 升 / Ctrl 降
//  [C] 驾驶员第一人称（隐藏艇体，眼前无自身遮挡）/ 舱外跟拍
//  模式参考 tramRide：接管期间 update 返回 true，主循环跳过移动与碰撞。
//
//  约定（createMoebiusAirship）：
//    - 气囊艇首 = 局部 +Z；局部 +Y = 星球法线
//    - userData.rope：登机垂绳（几何原点 = 绳尾末端）
//    - userData.flying / userData.flown：驾驶接管 / 已飞行标记
// =====================================================================
import * as THREE from "three";
import { quatYToDir } from "../world/sphereMath.js";
import { canyonOffsetDir } from "../world/canyon.js";
import { groundLiftAt } from "../world/hills.js";
import { sfxBombRelease, sfxSmokeBurst, hintEngine } from "../audio/worldSfx.js";

const BOARD_RANGE = 5.0;   // 绳尾感应半径（可跳起抓绳）
const CLIMB_TIME = 1.7;    // 攀爬动画时长
const ROPE_DIST = 7.5;     // 索降时镜头距离：看得见整个人顺绳下滑
const ROPE_MAX_SPEED = 7;  // 索降最快下滑速度（单位/秒），最后 1.6 单位刹车
const FLY_DIST = 16;       // 乘客第三人称：舱外跟拍
const PILOT_DIST = 0.12;   // 驾驶员第一人称：贴眼，几乎无身后拉距
const PILOT_FOV = 82;      // 驾驶员广角，开阔远景
const SPEED = 9.0;         // 前后推进速度
const BOOST_MULT = 2.5;    // 按住左 Shift 加速倍率（保留 E 兼容）
const BOOST_RAMP = 3.0;    // 加速/减速平滑速率（1/s）
const TURN_SPEED = 1.5;    // 转向角速度 rad/s
const VERT_SPEED = 8.0;    // 升降速度
// 水晶城晶皇塔尖高逾谷内 50+；升限必须越过塔顶才能真正"飞过"水晶城
const HOVER_MAX = 90;
// hover 允许为负：峡谷最大塌陷 15，最低可降到「当地地表」+ GROUND_CLEAR。
// 每帧按飞艇所在方向的峡谷沉降量动态钳制（谷外地表 = 基础半径，不会穿地）。
const GROUND_CLEAR = 2.0; // 距当地地表的最小净空
const HOVER_FLOOR = -15 + GROUND_CLEAR; // 绝对下限（谷心地表 -15）

const FWD_LOCAL = new THREE.Vector3(0, 0, 1); // 艇首方向
/** 驾驶员眼位：吊舱前端内侧，面朝艇首 +Z（相对飞艇原点=气囊中心） */
const PILOT_SEAT_LOCAL = new THREE.Vector3(0, -3.32, 1.72);

const _up = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _f0 = new THREE.Vector3();
const _seat = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _q0 = new THREE.Quaternion();
const _qYaw = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);

// ---------- [G] 投掷烟雾弹 ----------
const BOMB_SPEED = 26; // 抛射初速
const BOMB_GRAVITY = 22; // 朝球心的重力加速度
const BOMB_COOLDOWN = 0.55; // 投掷冷却
const BOMB_HIT_MARGIN = 0.7; // 距地表判定冗余
const SMOKE_PUFFS = 16; // 每枚烟雾弹的浓烟团数量
const SMOKE_LIFE_MIN = 4.5; // 烟雾最短寿命
const SMOKE_LIFE_MAX = 7.5; // 烟雾最长寿命

const _bombVel = new THREE.Vector3();
const _bombUp = new THREE.Vector3();

/** 一枚飞行中的烟雾弹（抛物线，命中地表引爆） */
function SmokeBomb(scene, pos, vel) {
  const mesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 1),
    new THREE.MeshStandardMaterial({ color: 0x2b2b2b, flatShading: true, roughness: 1 })
  );
  mesh.position.copy(pos);
  if (scene) scene.add(mesh);
  return { mesh, vel: vel.clone(), dead: false };
}

/** 烟雾弹触地 → 生成浓密烟雾团（纯视觉，不破坏周边） */
function spawnSmoke(scene, pos, up) {
  const group = new THREE.Group();
  group.position.copy(pos);
  const puffs = [];
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    const r = 0.9 + Math.random() * 1.1;
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.55 + Math.random() * 0.25, 0.55 + Math.random() * 0.25, 0.58 + Math.random() * 0.22),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      })
    );
    // 落点法线方向上方半球内随机散布
    const dir = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      Math.random() * 1.4 + 0.3,
      (Math.random() - 0.5) * 2
    ).normalize();
    m.position.copy(dir).multiplyScalar(0.4 + Math.random() * 1.6);
    m.userData = {
      vel: dir.clone().multiplyScalar(1.2 + Math.random() * 1.8), // 上升 + 扩散
      life: SMOKE_LIFE_MIN + Math.random() * (SMOKE_LIFE_MAX - SMOKE_LIFE_MIN),
      age: 0,
      grow: 2.4 + Math.random() * 2.6, // 最终膨胀倍数
      maxOpacity: 0.62 + Math.random() * 0.22,
    };
    group.add(m);
    puffs.push(m);
  }
  // 淡红烟雾核心：中心一团极淡暖色烟，与灰白浓烟融为一体（非爆炸火光）
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.0, 1),
    new THREE.MeshBasicMaterial({
      color: 0xd98a6a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  core.position.set(0, 0.6, 0);
  core.userData = {
    vel: new THREE.Vector3(0, 1.2, 0),
    life: SMOKE_LIFE_MIN + Math.random() * (SMOKE_LIFE_MAX - SMOKE_LIFE_MIN),
    age: 0,
    grow: 2.4,
    maxOpacity: 0.28,
    isCore: true,
  };
  group.add(core);
  puffs.push(core);
  if (scene) scene.add(group);
  return { group, puffs, dead: false };
}

function updateSmoke(smoke, dt, up) {
  let alive = false;
  for (const m of smoke.puffs) {
    const u = m.userData;
    if (u.age >= u.life) {
      m.material.opacity = 0;
      continue;
    }
    u.age += dt;
    const k = u.age / u.life; // 0→1
    m.position.addScaledVector(u.vel, dt);
    const s = 1 + (u.grow - 1) * Math.min(1, k * 1.6);
    m.scale.setScalar(s);
    let fade;
    // 淡红核心与灰白烟统一淡入淡出，融入整体浓烟
    fade = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
    m.material.opacity = u.maxOpacity * Math.max(0, fade);
    alive = true;
  }
  if (!alive) {
    smoke.dead = true;
    if (smoke.group.parent) smoke.group.parent.remove(smoke.group);
    smoke.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
}

/**
 * @param {object} deps
 * @param {object} deps.player
 * @param {() => import("three").Object3D|null} deps.getAirship
 * @param {object} deps.cameraRig
 * @param {object} deps.keys createInput 返回的按键表（e.code 键名）
 * @param {number} deps.planetRadius
 * @param {import("three").Scene} deps.scene 烟雾弹/烟雾挂载场景
 * @param {HTMLElement|null} deps.elHint
 * @param {(msg: string, dur?: number) => void} [deps.toast]
 */
export function createAirshipRide({
  player,
  getAirship,
  cameraRig,
  keys,
  planetRadius,
  scene,
  elHint,
  toast = () => {},
  getObstacle = null, // () => ({ dir, topRadial, angularRadius }) 建筑净空区（圣城）
  playerGroup = null, // 驾驶员视角时隐藏角色模型，避免挡视野
  groundRadius = null, // (position) => 该处地面/步道的球面半径（与玩家物理同一套采样）
  waterRadius = null, // (position) => 该处海面的球面半径；无海面返回 null。索降承接面取地面与海面中较高者
}) {
  // 2026-12-02 用户：从飞艇索降到海上，不该沉到海床（海床比海面低 0.7–3 米）——海面也是承接面。
  const catchRadius = (position) => {
    let g = null; try { g = groundRadius?.(position); } catch { g = null; }
    let w = null; try { w = waterRadius?.(position); } catch { w = null; }
    if (!Number.isFinite(w)) return g;
    return Number.isFinite(g) ? Math.max(g, w) : w;
  };
  /** @type {'idle'|'climbing'|'flying'|'descending'} */
  let state = "idle";
  /** @type {'passenger'|'pilot'} 舱外跟拍 / 驾驶员第一人称 */
  let viewMode = "passenger";
  let climbT = 0;
  // 索降（2026-10-10 用户：参考直升机快速索降，看得到信使沿绳滑下）
  const descent = { t: 0, phase: 'step', s: 0, v: 0, span: 0, from: new THREE.Vector3(), top: new THREE.Vector3(), axis: new THREE.Vector3(), ground: new THREE.Vector3(), side: new THREE.Vector3() };
  let prevDist = 0;
  let prevFov = 60;
  let yaw = 0;      // 绕局部 +Y（星球法线）的驾驶偏航
  let hover = 20;   // 当前悬浮高度
  let boost = 1;    // 当前推进倍率（左 Shift / E 加速）
  let bombCd = 0;   // 投掷冷却计时
  const bombs = []; // 飞行中的烟雾弹
  const smokes = []; // 已引爆的烟雾团
  const _dir = new THREE.Vector3();
  const travelRotation = new THREE.Quaternion();
  const climbFrom = new THREE.Vector3();
  const ropeTop = new THREE.Vector3(), ropeAxis = new THREE.Vector3();
  const ropeDelta = new THREE.Vector3(), ropeEnd = new THREE.Vector3();
  const ropeLocalTop = new THREE.Vector3(), ropeLocalAxis = new THREE.Vector3();

  // Terrain can now lie far below the original sea-level mooring. Pay out the
  // visible rope to a grounded player's reach, keeping its attachment fixed.
  function fitBoardingRope(a) {
    const rope = a?.userData?.rope;
    if (!rope?.geometry || !rope.parent || player.riding || !player.onGround) return;
    rope.geometry.computeBoundingBox();
    const length = rope.geometry.boundingBox.max.y;
    if (!(length > 0)) return;
    rope.getWorldPosition(ropeEnd);
    ropeTop.set(0,length,0);rope.localToWorld(ropeTop);
    ropeAxis.copy(ropeTop).sub(ropeEnd).normalize();
    ropeDelta.copy(player.position).sub(ropeEnd);
    const vertical=ropeDelta.dot(ropeAxis);
    ropeDelta.addScaledVector(ropeAxis,-vertical);
    if (ropeDelta.length() > BOARD_RANGE+1) return;
    const span=ropeTop.clone().sub(player.position).dot(ropeAxis)-.65;
    if (span<1 || span>80) return;
    ropeEnd.copy(ropeTop).addScaledVector(ropeAxis,-span);
    ropeLocalTop.copy(ropeTop);rope.parent.worldToLocal(ropeLocalTop);
    rope.parent.worldToLocal(ropeEnd);
    ropeLocalAxis.set(0,1,0).applyQuaternion(rope.quaternion);
    const scale=ropeLocalTop.sub(ropeEnd).dot(ropeLocalAxis)/length;
    rope.position.copy(ropeEnd);rope.scale.y=scale;
    const knot=rope.userData.boardingKnot;
    if (knot) { knot.position.y=.12/scale;knot.scale.y=1/scale; }
    rope.updateWorldMatrix(false,true);
  }

  function airship() {
    return getAirship ? getAirship() : null;
  }

  /** 绳尾末端世界位置 */
  function ropeBottom(out) {
    const a = airship();
    const rope = a?.userData?.rope;
    if (!rope) return null;
    rope.getWorldPosition(out);
    return out;
  }

  /** 吊舱甲板座位世界位置（站在舱顶栏杆上） */
  function deckSeat(out) {
    const a = airship();
    const gondola = a?.userData?.parts?.gondolaMesh;
    if (!gondola) return null;
    gondola.getWorldPosition(out);
    _up.copy(a.position).normalize();
    out.addScaledVector(_up, 0.55);
    return out;
  }

  function nearRope() {
    const rb = ropeBottom(_tmp);
    if (!rb) return false;
    return player.position.distanceTo(rb) <= BOARD_RANGE;
  }

  /** 由当前姿态反推驾驶偏航角，保证接管瞬间不跳变 */
  function captureYaw(a) {
    _up.copy(a.position).normalize();
    quatYToDir(_up, _q0);
    _f0.copy(FWD_LOCAL).applyQuaternion(_q0);
    _f0.addScaledVector(_up, -_f0.dot(_up));
    _fwd.copy(FWD_LOCAL).applyQuaternion(a.quaternion);
    _fwd.addScaledVector(_up, -_fwd.dot(_up));
    if (_f0.lengthSq() < 1e-6 || _fwd.lengthSq() < 1e-6) return 0;
    _f0.normalize();
    _fwd.normalize();
    _tmp.crossVectors(_f0, _fwd);
    return Math.atan2(_tmp.dot(_up), _f0.dot(_fwd));
  }

  function setHint(html) {
    if (!elHint) return;
    if (html) {
      elHint.innerHTML = html;
      elHint.classList.add("show");
    } else {
      elHint.classList.remove("show");
    }
  }

  function refreshFlyHint() {
    if (state !== "flying") return;
    if (viewMode === "pilot") {
      setHint(
        "[<kbd>C</kbd>] 舱外视角 · [<kbd>W</kbd>][<kbd>S</kbd>] 进退 · [<kbd>A</kbd>][<kbd>D</kbd>] 转向 · " +
          "[<kbd>Space</kbd>/<kbd>Ctrl</kbd>] 升/降 · [<kbd>左 Shift</kbd>] 按住加速 · [<kbd>F</kbd>] 下艇"
      );
    } else {
      setHint(
        "[<kbd>C</kbd>] 驾驶员视角 · [<kbd>W</kbd>][<kbd>S</kbd>] 进退 · [<kbd>A</kbd>][<kbd>D</kbd>] 转向 · " +
          "[<kbd>Space</kbd>/<kbd>Ctrl</kbd>] 升/降 · [<kbd>左 Shift</kbd>] 按住加速 · [<kbd>F</kbd>] 下艇"
      );
    }
  }

  /** 驾驶员视角：隐藏飞艇与角色自身，避免气囊/吊舱挡在眼前 */
  function applyViewVisibility() {
    const a = airship();
    if (viewMode === "pilot" && state === "flying") {
      if (a) a.visible = false;
      if (playerGroup) playerGroup.visible = false;
    } else {
      if (a) a.visible = true;
      if (playerGroup) playerGroup.visible = true;
    }
  }

  function applyCameraForView() {
    if (viewMode === "pilot") {
      // 驾驶员沿艇首向地面下俯15度；右键环视松开后仍回到此取景角。
      cameraRig?.setFirstPerson?.(true, { pitch: THREE.MathUtils.degToRad(15) });
      cameraRig?.setFov?.(PILOT_FOV);
    } else {
      cameraRig?.setFirstPerson?.(false);
      cameraRig?.setDist?.(FLY_DIST);
      cameraRig?.setFov?.(prevFov);
    }
    applyViewVisibility();
  }

  function setViewMode(mode) {
    if (mode !== "passenger" && mode !== "pilot") {
      return { ok: false, state, viewMode, error: "bad-mode" };
    }
    if (viewMode === mode) {
      return { ok: true, state, viewMode, changed: false };
    }
    viewMode = mode;
    applyCameraForView();
    refreshFlyHint();
    if (mode === "pilot") {
      toast("驾驶员视角 · 眼前无艇体遮挡 · 再按 C 回到舱外", 2.6);
    } else {
      toast("舱外跟拍 · 再按 C 切换驾驶员视角", 2.2);
    }
    return { ok: true, state, viewMode, changed: true };
  }

  /**
   * CartonBook / Playwright：跳过攀爬动画，直接进入 flying + passenger。
   * 不打断正常 Q/F/C 手感；仅供自动化截屏。
   * @returns {{ok:boolean,state:string,viewMode:string,error?:string}}
   */
  function forceBoardForCapture() {
    let a = airship();
    if (!a) {
      return { ok: false, state, viewMode, error: "no-airship" };
    }

    // 已在飞：保持当前状态，便于再 setViewMode('pilot')
    if (state === "flying") {
      a.userData.flying = true;
      a.userData.flown = true;
      player.riding = true;
      if (player.velocity) player.velocity.set(0, 0, 0);
      applyCameraForView();
      setHint(null);
      return { ok: true, state, viewMode };
    }

    // idle / climbing / descending → 快进登上
    if (state === "idle") {
      // 若艇太远，先召唤到玩家前方
      const rb0 = ropeBottom(_tmp);
      const needSummon = !rb0 || player.position.distanceTo(rb0) > BOARD_RANGE * 2.5;
      if (needSummon) {
        if (!summon()) {
          a = airship();
          if (!a) return { ok: false, state, viewMode, error: "summon-failed" };
        }
        a = airship();
      }
    }

    a = airship();
    if (!a) return { ok: false, state, viewMode, error: "no-airship" };

    // 贴绳再坐上甲板（跳过 climbing 插值）
    const rb = ropeBottom(_tmp);
    if (rb) player.position.copy(rb).addScaledVector(a.position.clone().normalize(), 0.15);
    const seat = deckSeat(_seat);
    if (seat) player.position.copy(seat);
    else {
      // 无 gondola 时退到艇旁
      _up.copy(a.position).normalize();
      player.position.copy(a.position).addScaledVector(_up, -2.2);
    }

    prevDist = cameraRig?.getDist ? cameraRig.getDist() : (prevDist || FLY_DIST);
    prevFov = cameraRig?.getFov?.() ?? cameraRig?.getDefaultFov?.() ?? prevFov ?? 60;
    if (cameraRig?.setDist) cameraRig.setDist(FLY_DIST);

    state = "flying";
    viewMode = "passenger";
    boost = 1;
    climbT = CLIMB_TIME;
    _dir.copy(a.position).normalize();
    hover = a.userData.hover ?? 20;
    yaw = captureYaw(a);
    a.userData.flying = true;
    a.userData.flown = true;
    a.userData.ropeState = "idle";
    a.visible = true;
    player.riding = true;
    player.boardingOnFoot = false;
    player.onGround = false;
    if (player.velocity) player.velocity.set(0, 0, 0);
    if (playerGroup) playerGroup.visible = true;

    _fwd.copy(FWD_LOCAL).applyQuaternion(a.quaternion);
    _fwd.addScaledVector(_up.copy(a.position).normalize(), -_fwd.dot(_up));
    if (_fwd.lengthSq() > 1e-6) {
      _fwd.normalize();
      if (player.forward) player.forward.copy(_fwd);
      if (player.facing) player.facing.copy(_fwd);
    }

    applyCameraForView();
    setHint(null);
    return { ok: true, state, viewMode };
  }

  function pilotSeat(out) {
    const a = airship();
    if (!a) return null;
    out.copy(PILOT_SEAT_LOCAL).applyQuaternion(a.quaternion).add(a.position);
    return out;
  }

  /** 绳顶与下垂方向（与当前绳长无关） */
  function ropeFrame(a, outTop, outAxis) {
    const rope = a?.userData?.rope;
    if (!rope?.geometry || !rope.parent) return false;
    rope.geometry.computeBoundingBox();
    const length = rope.geometry.boundingBox.max.y;
    if (!(length > 0)) return false;
    rope.updateWorldMatrix(true, false);
    outTop.set(0, length, 0); rope.localToWorld(outTop);
    rope.getWorldPosition(_tmp);
    outAxis.copy(_tmp).sub(outTop).normalize();// pointing down the rope
    return true;
  }

  /**
   * 2026-10-10 用户：索降终点要按"承接面"算，不能按绳尾算。
   * 沿信使脚下那条线（绳外侧 0.3）从绳顶往下逐段探：用与玩家物理同一套地面采样，
   * 第一次脚底到达或越过采样面的位置就是承接面（步道、台阶、码头、屋顶、地表——哪个在上面先碰到哪个）。
   * 返回从绳顶沿绳到承接面的距离；探不到返回 null。
   */
  function landingSpan(top, axis, side) {
    if (!groundRadius && !waterRadius) return null;
    const feet = new THREE.Vector3();
    const gap = (h) => {
      feet.copy(top).addScaledVector(axis, h).addScaledVector(side, -0.3);
      const g = catchRadius(feet.clone());
      return Number.isFinite(g) ? feet.length() - g : null;
    };
    let prevH = 1.0;
    for (let h = 1.2; h <= 82; h += 0.15) {
      const d = gap(h);
      if (d !== null && d <= 0.02) {
        let lo = prevH, hi = h;// lo above the surface, hi at/below it
        for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2, dm = gap(mid); if (dm !== null && dm <= 0.02) hi = mid; else lo = mid; }
        return hi;
      }
      prevH = h;
    }
    return null;
  }

  /** 把绳子放到 span 长（绳顶固定），绳尾即承接面 */
  function setRopeSpan(a, top, axisDown, span) {
    const rope = a?.userData?.rope;
    if (!rope?.geometry || !rope.parent) return false;
    rope.geometry.computeBoundingBox();
    const length = rope.geometry.boundingBox.max.y;
    ropeEnd.copy(top).addScaledVector(axisDown, span);
    ropeLocalTop.copy(top); rope.parent.worldToLocal(ropeLocalTop);
    const endLocal = ropeEnd.clone(); rope.parent.worldToLocal(endLocal);
    ropeLocalAxis.set(0, 1, 0).applyQuaternion(rope.quaternion);
    const scale = ropeLocalTop.clone().sub(endLocal).dot(ropeLocalAxis) / length;
    rope.position.copy(endLocal); rope.scale.y = scale;
    const knot = rope.userData.boardingKnot;
    if (knot) { knot.position.y = .12 / scale; knot.scale.y = 1 / scale; }
    rope.updateWorldMatrix(false, true);
    return true;
  }

  /** 快速索降：出舱 → 双手握绳沿绳下滑（先加速后刹车）→ 落在承接面上屈膝 → 交还步行。 */
  function beginDescent() {
    const a = airship();
    if (!a || !ropeFrame(a, descent.top, descent.axis)) { dismount(); return; }
    // 人在绳的哪一侧：朝着艇身，绳在胸前
    _up.copy(a.position).normalize();
    descent.side.copy(a.position).sub(descent.top); descent.side.addScaledVector(_up, -descent.side.dot(_up));
    if (descent.side.lengthSq() < 1e-6) descent.side.set(1, 0, 0);
    descent.side.normalize();
    let span = landingSpan(descent.top, descent.axis, descent.side);
    descent.surfaceFound = span !== null;
    if (span === null) span = 80;
    span = THREE.MathUtils.clamp(span, 1.6, 82);
    setRopeSpan(a, descent.top, descent.axis, span);
    descent.span = span;
    descent.ground.copy(descent.top).addScaledVector(descent.axis, span);
    descent.axis.negate();// the slide code walks "top - axis * s"
    descent.from.copy(player.position);
    descent.t = 0; descent.phase = 'step'; descent.s = 0; descent.v = 0;
    state = "descending";
    viewMode = "passenger";
    a.userData.flying = true;
    player.riding = true;
    player.velocity.set(0, 0, 0);
    if (playerGroup) playerGroup.visible = true;
    a.visible = true;
    cameraRig?.setFirstPerson?.(false);
    cameraRig?.setFov?.(prevFov);
    cameraRig?.setDist?.(ROPE_DIST);
    setHint(null);
    toast("索降 · 抓稳绳子往下滑…", 2.2);
  }

  /**
   * 同乘伙伴（虎虎 / 红狐）在吊舱顶上的位置：信使站在舱顶中间，伙伴沿舱身前后各占一边，朝艇首。
   * slot = +1 / -1。仅在飞行或索降时有效（攀爬中伙伴先在地面等）。
   */
  function rideSpot(slot, outPos, outFwd) {
    if (state !== "flying" && state !== "descending") return false;
    const a = airship();
    const gondola = a?.userData?.parts?.gondolaMesh;
    if (!gondola || !deckSeat(outPos)) return false;
    gondola.updateWorldMatrix(true, false);
    const sc = new THREE.Vector3(); gondola.getWorldScale(sc);
    const q = gondola.getWorldQuaternion(new THREE.Quaternion());
    const along = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    // 驾驶员第一人称时两位伙伴都退到身后，不挡视线
    const k = viewMode === "pilot" ? -(slot >= 0 ? 1.15 : 2.35) : (slot >= 0 ? 1 : -1) * 1.15;
    if (slot === 2) {
      // 2026-10-13 阿狸：吊舱顶侧边，与虎虎（-1）、营救护送（+1）错开
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
      outPos.addScaledVector(side, 0.55 * sc.x).addScaledVector(along, (viewMode === "pilot" ? -1.7 : -0.35) * sc.z);
      outFwd.copy(along);
      return true;
    }
    outPos.addScaledVector(along, k * sc.z);
    outFwd.copy(along);
    return true;
  }

  /** 绳上某处（离绳顶 s）对应的人脚底位置：人在绳外侧 0.3，手在头顶上方握绳 */
  function ropeFeet(s, out) {
    out.copy(descent.top).addScaledVector(descent.axis, -(s + 1.55)).addScaledVector(descent.side, -0.3);
    return out;
  }

  function updateDescent(dt, a) {
    descent.t += dt;
    player.riding = true; player.onGround = false; player.velocity.set(0, 0, 0);
    const travel = Math.max(0, descent.span - 1.55);
    if (descent.phase === 'step') {
      // 0.8 秒：从舱顶跨出、转身面向绳子、握绳
      const u = Math.min(1, descent.t / 0.8), e = u * u * (3 - 2 * u);
      ropeFeet(0, _seat);
      player.position.lerpVectors(descent.from, _seat, e);
      if (u >= 1) { descent.phase = 'slide'; descent.t = 0; }
    } else if (descent.phase === 'slide') {
      const left = travel - descent.s;
      const brake = Math.sqrt(Math.max(0, 2 * 9 * Math.max(0, left - 0.05)));// 最后一段按 9 单位/秒² 刹车
      descent.v = Math.min(descent.v + 14 * dt, ROPE_MAX_SPEED, Math.max(1.2, brake));
      descent.s = Math.min(travel, descent.s + descent.v * dt);
      ropeFeet(descent.s, player.position);
      // 下滑时人略微绕绳摆动
      _tmp.crossVectors(descent.axis, descent.side).normalize();
      player.position.addScaledVector(_tmp, Math.sin(descent.s * 0.9) * 0.06);
      if (descent.s >= travel - 1e-3) { descent.phase = 'land'; descent.t = 0; }
    } else if (descent.phase === 'land') {
      // 0.35 秒：落地屈膝缓冲，然后放开绳子
      if (descent.t >= 0.35) { finishDescent(a); return; }
    }
    // 面朝绳子
    _fwd.copy(descent.side); _up.copy(player.position).normalize(); _fwd.addScaledVector(_up, -_fwd.dot(_up));
    if (_fwd.lengthSq() > 1e-6) { _fwd.normalize(); player.forward.copy(_fwd); player.facing.copy(_fwd); }
  }

  function finishDescent(a) {
    state = "idle";
    boost = 1;
    viewMode = "passenger";
    player.riding = false;
    if (a) { a.userData.flying = false; a.visible = true; }
    const g = catchRadius(player.position);
    if (Number.isFinite(g) && player.position.length() < g + 0.05) player.position.setLength(g + 0.05);
    if (playerGroup) playerGroup.visible = true;
    player.velocity.set(0, 0, 0);
    cameraRig?.setFirstPerson?.(false);
    if (cameraRig?.setDist && prevDist) cameraRig.setDist(prevDist);
    cameraRig?.setFov?.(prevFov);
    setHint(null);
    toast("已索降着陆", 1.8);
  }

  function dismount() {
    const a = airship();
    state = "idle";
    boost = 1;
    viewMode = "passenger";
    player.riding = false;
    if (a) {
      _up.copy(a.position).normalize();
      a.userData.flying = false;
      a.visible = true;
      // 从绳尾滑落：站在绳尾末端，交还重力（自由落体回地面）
      const rb = ropeBottom(_tmp);
      if (rb) {
        player.position.copy(rb).addScaledVector(_up, 0.2);
        // 2026-10-10 用户：绳尾垂到湖沼步道上时，绳尾在步道面以下，人被放进步道里面、看不到信使。
        // 落点不低于该处地面（步道/台阶/地表），站到面上再交还重力。
        let g = null;
        try { g = groundRadius?.(player.position); } catch { g = null; }
        if (Number.isFinite(g) && player.position.length() < g + 0.05) player.position.setLength(g + 0.05);
      }
    }
    if (playerGroup) playerGroup.visible = true;
    player.velocity.set(0, 0, 0);
    cameraRig?.setFirstPerson?.(false);
    if (cameraRig?.setDist && prevDist) cameraRig.setDist(prevDist);
    cameraRig?.setFov?.(prevFov);
    setHint(null);
    toast("已滑下航空艇 · 抓稳绳子，落地小心！", 2.6);
  }

  /** 飞艇方向正下方的地形抬升（岛内丘高，岛外 0）——球面方向 → 平面 (x,z) 反解 */
  function terrainLiftUnder(dir) {
    const lat = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1));
    const flatDist = (Math.PI / 2 - lat) * planetRadius;
    if (flatDist < 1e-6) return groundLiftAt(0, 0);
    const lon = Math.atan2(dir.z, dir.x);
    return groundLiftAt(Math.cos(lon) * flatDist, Math.sin(lon) * flatDist);
  }

  /** 期望艇首指向 target 的驾驶偏航角（与 captureYaw 同一套基准） */
  function yawToFace(pos, target) {
    _up.copy(_dir);
    quatYToDir(_dir, _q0);
    _f0.copy(FWD_LOCAL).applyQuaternion(_q0);
    _f0.addScaledVector(_up, -_f0.dot(_up)).normalize();
    _fwd.copy(target).sub(pos);
    _fwd.addScaledVector(_up, -_fwd.dot(_up));
    if (_fwd.lengthSq() < 1e-6) return yaw;
    _fwd.normalize();
    _tmp.crossVectors(_f0, _fwd);
    return Math.atan2(_tmp.dot(_up), _f0.dot(_fwd));
  }

  /**
   * 视角控制（面板「居中/环视/到顶」）：飞行中把飞艇摆到指定方向与高度，
   * 艇首转向 lookTarget。返回是否成功（仅 flying 状态可用）。
   */
  function setPose(dir, hoverAlt, lookTarget) {
    if (state !== "flying") return false;
    const a = airship();
    if (!a) return false;
    _dir.copy(dir).normalize();
    hover = THREE.MathUtils.clamp(hoverAlt, HOVER_FLOOR, HOVER_MAX);
    a.position.copy(_dir).multiplyScalar(planetRadius + hover);
    if (lookTarget) yaw = yawToFace(a.position, lookTarget);
    quatYToDir(_dir, _q0);
    _qYaw.setFromAxisAngle(_yAxis, yaw);
    a.quaternion.copy(_q0).multiply(_qYaw);
    return true;
  }

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;

    // C：飞行中切换驾驶员 / 舱外视角
    if (e.code === "KeyC") {
      if (state !== "flying") return;
      e.preventDefault();
      setViewMode(viewMode === "pilot" ? "passenger" : "pilot");
      return;
    }

    if (e.code !== "KeyF") return;
    if (state === "idle") {
      if (e.defaultPrevented || player.riding) return;
      const a = airship();
      fitBoardingRope(a);
      if (!a || !nearRope()) return;
      e.preventDefault();
      state = "climbing";
      boost = 1;
      climbT = 0;
      climbFrom.copy(player.position);
      player.riding = true;
      player.velocity.set(0, 0, 0);
      viewMode = "passenger";
      prevDist = cameraRig?.getDist ? cameraRig.getDist() : 0;
      prevFov = cameraRig?.getFov?.() ?? cameraRig?.getDefaultFov?.() ?? 60;
      if (cameraRig?.setDist) cameraRig.setDist(FLY_DIST);
      toast("抓住垂绳，登上航空艇…", 1.8);
    } else if (state === "flying") {
      e.preventDefault();
      beginDescent();
    } else if (state === "descending") {
      e.preventDefault();
    }
  });

  // [G] 投掷烟雾弹（仅驾驶中）：沿艇首抛射，触地炸出浓密烟雾，不破坏周边
  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.code !== "KeyG") return;
    if (state !== "flying") return;
    if (bombCd > 0) return;
    const a = airship();
    if (!a) return;
    e.preventDefault();
    bombCd = BOMB_COOLDOWN;
    _bombUp.copy(a.position).normalize();
    // 投掷目标：绳尾末端附近（绳索垂在艇首，落点应贴近绳索）
    const rb = ropeBottom(_tmp);
    if (rb) {
      // 起点：绳尾下方一点，初速近似竖直向下 + 随艇微前冲，落点贴近绳索
      _pos.copy(rb).addScaledVector(_bombUp, -0.6);
      _bombVel.copy(_bombUp).multiplyScalar(-BOMB_SPEED * 0.55);
    } else {
      // 无绳索时兜底：艇首下方竖直投下
      _fwd.copy(FWD_LOCAL).applyQuaternion(a.quaternion);
      _fwd.addScaledVector(_bombUp, -_fwd.dot(_bombUp));
      if (_fwd.lengthSq() > 1e-6) _fwd.normalize(); else _fwd.set(0, 0, 1);
      _pos.copy(a.position).addScaledVector(_fwd, 1.0).addScaledVector(_bombUp, -2.0);
      _bombVel.copy(_bombUp).multiplyScalar(-BOMB_SPEED * 0.55);
    }
    bombs.push(SmokeBomb(scene, _pos.clone(), _bombVel));
    sfxBombRelease(_pos);
    toast("投掷烟雾弹！", 1.2);
  });

  /**
   * 每帧调用。
   * @returns {boolean} 是否接管玩家控制
   */
  const _engineTmp = new THREE.Vector3();
  function update(dt) {
    const a = airship();
    // 驾驶中：航空艇重型引擎（玩家所乘，居中不衰减）
    if (a && state === "flying") hintEngine("ride-airship", "heavy", a.getWorldPosition(_engineTmp), 0.55, true);

    // ---------- 推进烟雾弹飞行 / 烟雾散去（任何状态下都更新） ----------
    if (bombCd > 0) bombCd = Math.max(0, bombCd - dt);
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i];
      // 朝球心重力
      _bombUp.copy(b.mesh.position).normalize();
      b.vel.addScaledVector(_bombUp, -BOMB_GRAVITY * dt);
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 6;
      b.mesh.rotation.y += dt * 4;
      // 触地（含冗余）→ 引爆为烟雾（谷内按当地地表高度判定）
      _bombUp.copy(b.mesh.position).normalize();
      if (b.mesh.position.length() <= planetRadius + canyonOffsetDir(_bombUp) + BOMB_HIT_MARGIN) {
        smokes.push(spawnSmoke(scene, b.mesh.position.clone(), _bombUp));
        sfxSmokeBurst(b.mesh.position);
        if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
        bombs.splice(i, 1);
      }
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      updateSmoke(smokes[i], dt, _up);
      if (smokes[i].dead) smokes.splice(i, 1);
    }

    /* ---------- idle：绳尾感应提示 ---------- */
    if (state === "idle") {
      fitBoardingRope(a);
      if (elHint) {
        const show = !player.riding && !!a && nearRope();
        elHint.classList.toggle("show", show);
        if (show) {
          elHint.innerHTML =
            "[<kbd>F</kbd>] 抓住垂绳 · 攀爬登上航空艇";
        }
      }
      return false;
    }

    if (!a) {
      state = "idle";
      player.riding = false;
      setHint(null);
      return false;
    }

    _up.copy(a.position).normalize();

    /* ---------- climbing：沿绳攀爬动画 ---------- */
    if (state === "climbing") {
      player.riding = true;
      player.boardingOnFoot = false;
      player.onGround = false;
      setHint(null);
      climbT += dt;
      const u = Math.min(1, climbT / CLIMB_TIME);
      const ease = u * u * (3 - 2 * u); // smoothstep
      const seat = deckSeat(_seat);
      if (!seat) {
        state = "idle";
        player.riding = false;
        return false;
      }
      player.position.lerpVectors(climbFrom, seat, ease);
      player.velocity.set(0, 0, 0);
      // 面朝艇身
      _fwd.copy(a.position).sub(player.position);
      _fwd.addScaledVector(_up, -_fwd.dot(_up));
      if (_fwd.lengthSq() > 1e-6) {
        _fwd.normalize();
        player.forward.copy(_fwd);
        player.facing.copy(_fwd);
      }
      if (climbT >= CLIMB_TIME) {
        state = "flying";
        viewMode = "passenger";
        _dir.copy(a.position).normalize();
        hover = a.userData.hover ?? 20;
        yaw = captureYaw(a);
        a.userData.flying = true;
        a.userData.flown = true; // 飞过后不再自动回锚湖沼上空
        applyCameraForView();
        refreshFlyHint();
        toast("已登上航空艇 · WASD 驾驶 · C 驾驶员视角 · F 下艇", 3.4);
      }
      return true;
    }

    /* ---------- descending：快速索降 ---------- */
    if (state === "descending") {
      updateDescent(dt, a);
      return true;
    }

    /* ---------- flying：WASD 驾驶 ---------- */
    a.userData.flying = true;
    player.riding = true;
    player.velocity.set(0, 0, 0);
    refreshFlyHint();

    // 转向（A 左转 / D 右转，绕星球法线）
    const turn = (keys?.KeyA ? 1 : 0) - (keys?.KeyD ? 1 : 0);
    yaw += turn * TURN_SPEED * dt;
    // 升降（Space 升 / Ctrl 降；不用 Shift，避免和系统截图 Cmd+Shift+4 冲突）
    const vert =
      (keys?.Space ? 1 : 0) -
      ((keys?.ControlLeft || keys?.ControlRight) ? 1 : 0);
    // 当地地表高度 = 基础半径 + 峡谷沉降量（谷外为 0）→ hover 下限随地形下沉
    const groundDrop = canyonOffsetDir(_dir);
    let hoverMin = Math.max(HOVER_FLOOR, groundDrop + GROUND_CLEAR);
    // 地形跟随：山体抬升处自动抬高下限，飞越山脊不再穿坡
    const lift = terrainLiftUnder(_dir);
    if (lift > 0) hoverMin = Math.max(hoverMin, lift + GROUND_CLEAR);
    // 注：圣城上空不再强制抬升到建筑顶端之上——由玩家用 Space/Ctrl 自行控制升降。
    hover = THREE.MathUtils.clamp(hover + vert * VERT_SPEED * dt, hoverMin, HOVER_MAX);
    a.userData.hover = hover;

    // 推进（W 前进 / S 后退）：沿艇首切向移动后重新投影回球面
    const thrust = (keys?.KeyW ? 1 : 0) - (keys?.KeyS ? 1 : 0);
    // 左 Shift 按住加速，兼容原 E 键；不改变 Ctrl 下降。
    const boostTarget = (keys?.ShiftLeft || keys?.KeyE) ? BOOST_MULT : 1;
    boost += (boostTarget - boost) * Math.min(1, BOOST_RAMP * dt);

    // 姿态：+Y 对齐法线 + 驾驶偏航
    quatYToDir(_dir, _q0);
    _qYaw.setFromAxisAngle(_yAxis, yaw);
    a.quaternion.copy(_q0).multiply(_qYaw);

    // 艇首世界方向（切平面内）
    _fwd.copy(FWD_LOCAL).applyQuaternion(a.quaternion);
    _fwd.addScaledVector(_up, -_fwd.dot(_up));
    if (_fwd.lengthSq() > 1e-6) _fwd.normalize();
    else _fwd.set(0, 0, 1);

    if (thrust !== 0) {
      _pos.copy(_dir).multiplyScalar(planetRadius + hover);
      _pos.addScaledVector(_fwd, thrust * SPEED * boost * dt);
      _dir.copy(_pos).normalize();
      // Transport the heading with the surface normal. Keeping the same local
      // yaw instead makes long southern flights curl around the pole, so W
      // never reaches the city despite the engine continuing to move.
      travelRotation.setFromUnitVectors(_up, _dir);
      _fwd.applyQuaternion(travelRotation).normalize();
      a.position.copy(_dir).multiplyScalar(planetRadius + hover);
      _up.copy(_dir);
      quatYToDir(_dir, _q0);
      _f0.copy(FWD_LOCAL).applyQuaternion(_q0).normalize();
      _tmp.crossVectors(_f0, _fwd);
      yaw = Math.atan2(_tmp.dot(_up), _f0.dot(_fwd));
      _qYaw.setFromAxisAngle(_yAxis, yaw);
      a.quaternion.copy(_q0).multiply(_qYaw);
    } else {
      a.position.copy(_dir).multiplyScalar(planetRadius + hover);
    }

    // 乘客：舱顶甲板；驾驶员：吊舱前端，面朝艇首水平向前
    if (viewMode === "pilot") {
      const seat = pilotSeat(_seat);
      if (seat) player.position.copy(seat);
      // 严格水平朝向艇首（切平面内），相机据此向前看，不朝地面
      player.forward.copy(_fwd);
      player.facing.copy(_fwd);
      applyViewVisibility();
    } else {
      const seat = deckSeat(_seat);
      if (seat) player.position.copy(seat);
      player.forward.copy(_fwd);
      player.facing.copy(_fwd);
      applyViewVisibility();
    }

    return true;
  }

  function forceExit() {
    if (state === "idle") return;
    const a = airship();
    state = "idle";
    boost = 1;
    viewMode = "passenger";
    player.riding = false;
    if (a) {
      a.userData.flying = false;
      a.userData.ropeState = "idle";
      a.visible = true;
    }
    if (playerGroup) playerGroup.visible = true;
    cameraRig?.setFirstPerson?.(false);
    if (cameraRig?.setDist && prevDist) cameraRig.setDist(prevDist);
    cameraRig?.setFov?.(prevFov);
    setHint(null);
  }

  /**
   * [Q] 召唤飞艇：飞艇降临到玩家面朝方向前方 4.5 米低空——
   * 自适应地表高程与艇身缩放倍率，绳尾距离地面恰好 0.6 米，
   * 艇首正对玩家，登艇绳就在玩家面前 3 米处，可立即按 [F] 登艇。
   * 召唤后标记 flown，防止回锚。
   */
  function summon() {
    if (state !== "idle") {
      forceExit();
    }
    const a = airship();
    if (!a) return false;
    // 玩家面朝方向（切平面投影）
    _up.copy(player.position).normalize();
    _fwd.copy(player.forward);
    _fwd.addScaledVector(_up, -_fwd.dot(_up));
    if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, 1);
    _fwd.normalize();
    // 锚点 = 玩家球面位置沿面朝方向前移 4.5 单位（在玩家正前方低空）
    _dir.copy(player.position).addScaledVector(_fwd, 4.5).normalize();

    // 飞艇动态缩放高度适应：基础绳长 12.9 随艇体 scale.y 同步缩放
    const scaleY = a.scale.y || 1.25;
    const ropeDrop = 12.9 * scaleY;
    const playerR = player.position.length();
    const localLift = terrainLiftUnder(_dir);
    const canyonDrop = canyonOffsetDir ? canyonOffsetDir(_dir) : 0;
    const terrainR = planetRadius + localLift + canyonDrop;
    const baseGroundR = Math.max(playerR, terrainR);

    // 目标离地高度：绳尾距当地地表恰好 0.6 米，平视可见且处于抓绳感应半径
    const airshipR = baseGroundR + ropeDrop + 0.6;
    hover = airshipR - planetRadius;

    // 复位垂绳几何缩放，消除旧拉伸残留
    const rope = a.userData?.rope;
    if (rope) {
      rope.scale.set(1, 1, 1);
      rope.position.set(0.62, -9.4, 1.2);
      if (rope.userData.boardingKnot) {
        rope.userData.boardingKnot.position.set(0, 0, 0);
        rope.userData.boardingKnot.scale.set(1, 1, 1);
      }
      rope.updateWorldMatrix(false, true);
    }

    // 定位飞艇
    a.position.copy(_dir).multiplyScalar(airshipR);

    // 偏航角：艇首朝向玩家正面
    quatYToDir(_dir, _q0);
    yaw = yawToFace(a.position, player.position);
    _qYaw.setFromAxisAngle(_yAxis, yaw);
    a.quaternion.copy(_q0).multiply(_qYaw);

    a.userData.anchorDir = _dir.clone();
    a.userData.hover = hover;
    a.userData.yaw = yaw;
    a.userData.flying = false;
    a.userData.ropeState = "idle";
    a.visible = true;
    // 标记已飞行：防止 messengerIsland 回锚逻辑把飞艇拉回湖沼
    a.userData.flown = true;
    return true;
  }

  return {
    update,
    forceExit,
    setPose,
    summon,
    rideSpot,
    setViewMode,
    forceBoardForCapture,
    isFlying: () => state === "flying",
    isPilotView: () => viewMode === "pilot" && state === "flying",
    getState: () => state,
    getViewMode: () => viewMode,
  };
}
