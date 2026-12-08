// 龙纛队的可见形象。战斗逻辑仍是 REA 单位；这里给每个 REA 单位挂一个模型，每帧跟随位置，
// 并让 vendor battle.js 跳过该单位的方块画法（u.tmRig）。
// 2026-12-08 用户：龙纛下压改为 10 骑——宋式金甲骑士跨莫西斯湖造型的披锦战马（dragonSoldier.createDragonCavalry）。
// 步兵形象（createDragonSoldier）保留，`createDragonRig(stage, kind, { mounted: false })` 可取回。
import * as THREE from 'three';
import { createDragonSoldier, createDragonCavalry, animateDragonCavalry } from './dragonSoldier.js?v=cav-r1';
import { SOLDIER_HEIGHT_M } from '../rea/reaBattleStage.js?v=smoke-r7';

const DRAGON_SCALE = 3;        // 用户指定：步兵放大 3 倍
const CAVALRY_SCALE = 2.4;     // 骑士身高倍率：人马合计高约 3.0/2.1 × 2.4 × 1.2 ≈ 4.1 m，与原 3.6 m 步兵同一视觉量级

/** kind: 'pike' | 'foot' | 'bow'。返回已加进 stage.anchor 的模型（初始隐藏）。 */
export function createDragonRig(stage, kind, { mounted = true } = {}) {
  const root = mounted ? createDragonCavalry(kind) : createDragonSoldier(kind);
  let k;
  if (mounted) k = (CAVALRY_SCALE * SOLDIER_HEIGHT_M / stage.scale) / root.userData.cavalry.riderHeight;
  else { const box = new THREE.Box3().setFromObject(root); k = (DRAGON_SCALE * SOLDIER_HEIGHT_M / stage.scale) / Math.max(1e-6, box.max.y - box.min.y); }
  root.scale.setScalar(k);
  root.name = `dragon-rig-${kind}`;
  root.traverse((o) => { o.frustumCulled = false; });
  root.userData.rig = { mounted, k, x: null, z: null, t: 0, speed: 0, face: null };
  stage.anchor.add(root);
  root.visible = false;
  return root;
}

/** 骑兵占地（舞台单位）：lat = 并排间距，dep = 前后间距，radius = 分离半径。阵型按这个排，马不叠马。 */
export function cavalryFootprint(stage) {
  const k = (CAVALRY_SCALE * SOLDIER_HEIGHT_M / stage.scale) / 2.1, half = 0.72 * 0.67 * k, len = 3.1 * 0.67 * k;
  return { lat: half * 2 * 1.7, dep: len * 1.3, radius: half * 1.05 };
}

const turn = (a, b, m) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + Math.max(-m, Math.min(m, d)); };

/** 每帧把挂在 REA 单位上的模型摆到单位位置（u.face 0 = 朝 +z）。骑兵：按实际位移算步态，转向限速（马不原地陀螺转），上船时下马。 */
export function syncDragonRig(stage, u) {
  const r = u.tmRig; if (!r) return;
  const vo = stage.view.visualOffset ? stage.view.visualOffset(u.x, u.z) : 0, rig = r.userData.rig;
  r.visible = true;
  r.position.set(u.x, (u.y || 0) + vo, u.z);
  if (!rig?.mounted) { r.rotation.set(u.dead ? Math.PI / 2 : 0, u.face || 0, 0, 'YXZ'); return; }
  const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0.001, now - (rig.t || now))); rig.t = now;
  if (rig.x != null) { const v = Math.hypot(u.x - rig.x, u.z - rig.z) / dt; rig.speed += (v - rig.speed) * Math.min(1, dt * 6); }
  rig.x = u.x; rig.z = u.z;
  // 到位后朝向取整队朝向（u.tmFaceHold），行进中取行进方向
  const want = rig.speed < 0.06 && Number.isFinite(u.tmFaceHold) ? u.tmFaceHold : (u.face || 0);
  rig.face = rig.face == null ? want : turn(rig.face, want, dt * 3.2);
  const c = r.userData.cavalry, afloat = !!u.onBoat;
  c.horse.visible = !afloat;                                     // 登舰：马留在岸上，骑士上船
  c.rider.position.y = afloat ? -0.2 : c.rider.position.y;
  r.rotation.set(0, rig.face, u.dead ? Math.PI / 2 : 0, 'YXZ');   // 阵亡：连人带马侧倒
  if (!u.dead && !afloat) {
    if ((u.cd ?? 0) > (rig.cdPrev ?? 0)) rig.recoil = 1;          // 出手（放箭 / 挥击）→ 上身前倾顿一下
    rig.cdPrev = u.cd ?? 0;
    animateDragonCavalry(r, Math.min(1, rig.speed / 0.85), dt, now);
    rig.recoil = Math.max(0, (rig.recoil || 0) - dt * 4);
    c.rider.rotation.x += rig.recoil * 0.2;
  }
}
