// =====================================================================
//  玩家：状态 + 信使网格；球面视觉同步（法线对齐）
// =====================================================================
import * as THREE from "three";
import { buildAgentMessenger } from "./agentMessenger.js";
import { flatToWorld, surfaceNormal } from "../world/sphereMath.js";
import { PLANET_RADIUS } from "../world/planet.js";
import { WORLD_SCALE } from "../world/worldScale.js";
import { registerLocalLight } from "../render/lighting/localLightRegistry.js";

const _up = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _quat = new THREE.Quaternion();

export function createPlayer(scene) {
  // 出生：旧平面 (0, 2, 6) → 球面。2026-08-27 主人验收：默认视角必须看到
  // 高山城堡全貌 + 上方白云——原 z=24（湖边）离城堡太近，平视画面只到
  // 城堡 y≈15，城堡顶与白云（y≈43）都在画面顶部之外。出生点拉到湖对岸
  // z=60（湖 chart 末端），城堡全景与白云进入默认画面。
  const spawn = flatToWorld(0, 2, 15 * WORLD_SCALE, PLANET_RADIUS);

  const player = {
    position: spawn.clone(),
    velocity: new THREE.Vector3(0, 0, 0),
    onGround: false,
    yaw: 0,
    // 出生朝向：高山圣城（城堡/台地）在本地 -z 方向；默认视角应看到
    // 城堡而不是面向湖面（2026-08-27 主人验收：默认视角看不到城堡）。
    facing: new THREE.Vector3(0, 0, -1),
    forward: new THREE.Vector3(0, 0, -1),
    holdingLetter: false,
    animPhase: 0,
    checkpoint: spawn.clone(),
    groundR: PLANET_RADIUS + 2,
  };

  const playerGroup = new THREE.Group();
  playerGroup.name = "player-courier-root";
  playerGroup.userData.noDistanceCulling = true;
  scene.add(playerGroup);

  // 2026-09-13：采用认可目标图的人形信使，保留原球面移动与任务接口。
  const messengerMesh = buildAgentMessenger();
  playerGroup.add(messengerMesh);
  // 2026-10-09 用户要求并入正式游戏：默认使用 Blender 三视图信使 v2；?courier=classic 回到原信使。
  if (new URLSearchParams(globalThis.location?.search || "").get("courier") !== "classic") {
    import("../assets/characters/courierBlenderV2.js?v=head-profile-20261028")
      .then((m) => m.upgradeCourierToBlenderV2(messengerMesh))
      .catch((error) => console.warn("[courier blenderV2] 加载失败，保留原信使", error));
  }

  const holdAura = new THREE.PointLight(0x72d7e7, 0, 4, 2);
  holdAura.position.set(0, 1.25, 0); // 与统一后的信使胸前高度对齐
  playerGroup.add(holdAura);
  // K4：持信光环迁入 registry（玩家相关，优先级高于场景氛围灯）
  registerLocalLight(holdAura, {
    id: "player-hold-aura",
    owner: "player",
    kind: "point",
    color: 0x72d7e7,
    intensity: 0,
    radius: 4,
    priority: 8,
  });

  syncPlayerVisual(player, playerGroup);
  return { player, playerGroup, messengerMesh, holdAura };
}

/** 脚底位置 + 法线/朝向 → Group */
export function syncPlayerVisual(player, playerGroup, trail=null) {
  playerGroup.position.copy(player.position);

  const tread=player.onGround&&trail?.footNormal?.(player.position);
  const up = tread ? _up.copy(tread) : surfaceNormal(player.position, _up);
  let fwd = player.forward || player.facing;
  if (!fwd || fwd.lengthSq() < 1e-6) fwd = new THREE.Vector3(0, 0, 1);
  _fwd.copy(fwd).addScaledVector(up, -fwd.dot(up));
  if (_fwd.lengthSq() < 1e-6) {
    // 任意切向
    _fwd.set(0, 0, 1).addScaledVector(up, -up.z);
    if (_fwd.lengthSq() < 1e-6) _fwd.set(1, 0, 0).addScaledVector(up, -up.x);
  }
  // 地形法线与坡度姿态平衡（Discourse 40503 & 人体坡道动力学）
  // 腾空跳跃时姿态平滑回正至星球垂线；在地面时严格对齐地形地表法线
  if (player.onGround === false) {
    _up.lerp(player.position.clone().normalize(), 0.15);
  }
  _fwd.normalize();
  _right.crossVectors(up, _fwd).normalize();

  // 上下坡平衡倾角：上坡重心前倾（避免后仰），下坡微向后制动
  const speed = player.velocity ? player.velocity.length() : 0;
  if (!tread && player.onGround && speed > 0.5) {
    const slopePitch = _fwd.dot(player.position.clone().normalize());
    if (slopePitch > 0.05) {
      _fwd.addScaledVector(up, -slopePitch * 0.18).normalize();
    }
  }

  // makeBasis(x,y,z) = columns; 信使默认面朝 +Z → 用 forward 作 Z
  _basis.makeBasis(_right, up, _fwd);
  _quat.setFromRotationMatrix(_basis);

  if (!playerGroup.userData._quatInit) {
    playerGroup.quaternion.copy(_quat);
    playerGroup.userData._quatInit = true;
  } else {
    // 平滑球面四元数插值，避免阶梯与微小地表几何导致瞬时抽搐
    playerGroup.quaternion.slerp(_quat, 0.35);
  }
}
