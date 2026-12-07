// 龙纛队士兵（2026-11-28）：宋代山文甲复原形制——金兜鍪金盔璎、金卷云肩、褐金山文甲、金护心镜、
// 朱红战袍衬底、金扣革带、朱红鹘尾护裙、黑靴。程序化三维模型，脚底在 y=0，正面朝 +Z，高约 1.9 m。
// kind: 'pike' 长矛 / 'foot' 盾刀 / 'bow' 长弓。同一 kind 的模型共享几何与材质（clone 不复制资源）。
import * as THREE from 'three';
import { createDragonHorse, animateDragonHorse, compactByMaterial, HORSE_SADDLE_Y, HORSE_SADDLE_Z, HORSE_HALF_WIDTH, HORSE_LENGTH } from './dragonHorse.js?v=cav-r1';

const GOLD = '#c9a04a', GOLD_HI = '#e8c25c', BROWN = '#6b4424', BROWN_LT = '#8a5f32', RED = '#a3241c', BLACK = '#1d1d1d', SKIN = '#d8b08a', WOOD = '#6b4a2e';

function tex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  return t;
}
// 山文甲：褐底，金色叠山纹（一排排拱形）
const shanwenTex = () => tex(256, 256, (g, w, h) => {
  g.fillStyle = BROWN; g.fillRect(0, 0, w, h);
  g.strokeStyle = GOLD; g.lineWidth = 3;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const x = c * (w / 8) + (r % 2) * (w / 16), y = r * (h / 8);
    g.beginPath(); g.arc(x + w / 16, y + h / 8, w / 16 - 2, Math.PI, 0); g.stroke();
    g.fillStyle = BROWN_LT; g.beginPath(); g.arc(x + w / 16, y + h / 8 - 4, 3, 0, Math.PI * 2); g.fill();
  }
}, [2, 2]);
// 朱红锦：红底金色云纹小点
const brocadeTex = () => tex(256, 64, (g, w, h) => {
  g.fillStyle = RED; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = GOLD; g.beginPath(); g.arc(x + 16, 32, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = RED; g.beginPath(); g.arc(x + 16, 32, 3, 0, Math.PI * 2); g.fill();
  }
}, [3, 1]);

let template = null;   // 模块级缓存：每个 kind 一份模板，其余兵 clone 共享资源
const templates = {};

function build(kind, mounted = false) {
  const SHANWEN = shanwenTex(), BROCADE = brocadeTex();
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.4, ...o });
  const gold = mat(GOLD, { roughness: 0.3, metalness: 0.9 });
  const goldHi = mat(GOLD_HI, { roughness: 0.25, metalness: 0.95 });
  const shanwen = new THREE.MeshStandardMaterial({ map: SHANWEN, roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide });
  const brocade = new THREE.MeshStandardMaterial({ map: BROCADE, roughness: 0.6, side: THREE.DoubleSide });
  const red = mat(RED, { roughness: 0.7, side: THREE.DoubleSide });
  const brown = mat(BROWN, { roughness: 0.7 });
  const black = mat(BLACK, { roughness: 0.6 });
  const skin = mat(SKIN, { roughness: 0.8 });
  const wood = mat(WOOD, { roughness: 0.9 });

  const root = new THREE.Group(); root.name = `dragon-soldier-${kind}`;
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); root.add(o); return o; };

  // 靴与腿：黑靴 + 朱红战袍裤
  // 乘骑姿（mounted）：大腿向外前方跨过马背，小腿垂在马腹两侧踩镫；不画垂到脚面的袍摆
  const limb = (m, r, a, b) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, A.distanceTo(B), 10), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); root.add(o); return o; };
  if (mounted) for (const s of [-1, 1]) {
    limb(red, 0.085, [s * 0.11, 0.74, -0.02], [s * 0.42, 0.56, 0.16]);          // 大腿
    limb(shanwen, 0.09, [s * 0.2, 0.72, 0.02], [s * 0.4, 0.6, 0.14]);            // 腿裙甲片搭在大腿上
    limb(red, 0.07, [s * 0.42, 0.56, 0.16], [s * 0.47, 0.1, 0.06]);              // 小腿
    limb(black, 0.075, [s * 0.455, 0.3, 0.1], [s * 0.47, 0.08, 0.06]);           // 靴筒
    add(new THREE.BoxGeometry(0.13, 0.11, 0.24), black, s * 0.47, 0.03, 0.1);    // 靴
    add(new THREE.SphereGeometry(0.06, 8, 6), gold, s * 0.43, 0.57, 0.18);       // 护膝
  }
  else for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.07, 0.066, 0.6, 10), red, s * 0.095, 0.36, 0);
    add(new THREE.BoxGeometry(0.13, 0.13, 0.2), black, s * 0.095, 0.065, 0.03);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), gold, s * 0.095, 0.66, 0.0, Math.PI / 2, 0, 0);   // 护膝
  }
  // 朱红战袍衬底（从裙下和袖口露出）
  if (!mounted) add(new THREE.CylinderGeometry(0.15, 0.19, 0.5, 12, 1, true), red, 0, 0.3, 0);   // 袍摆只从甲裙下露出一截
  // 鹘尾护裙：前后各一片，朱红底金纹
  for (const z of mounted ? [-0.235] : [-0.235, 0.235]) add(new THREE.BoxGeometry(0.2, 0.38, 0.02), brocade, 0, 0.62, z);   // 鹘尾护裙垂在甲裙外
  // 山文甲：下摆 + 上身（锥形，略扁）
  add(new THREE.CylinderGeometry(0.17, 0.3, 0.55, 14, 1, true), shanwen, 0, 0.7, 0).scale.set(1, 1, 0.72);   // 山文甲长袍：一直垂到膝上（参照图）
  add(new THREE.TorusGeometry(0.3, 0.014, 6, 20), gold, 0, 0.43, 0, Math.PI / 2, 0, 0).scale.set(1, 1, 0.72);   // 下摆金边
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.02, 0.4, 0.2), mat('#4b3a8f', { roughness: 0.7 }), s * 0.27, 0.72, 0);   // 袍侧紫色里衬
  const chest = add(new THREE.CylinderGeometry(0.2, 0.165, 0.5, 12, 1, true), shanwen, 0, 1.2, 0);
  chest.scale.set(1, 1, 0.72);
  // 腰：金扣革带
  add(new THREE.CylinderGeometry(0.178, 0.178, 0.06, 12, 1, true), brown, 0, 0.95, 0);
  add(new THREE.BoxGeometry(0.06, 0.05, 0.02), gold, 0, 0.95, 0.14);
  // 胸甲上下金边
  add(new THREE.TorusGeometry(0.2, 0.012, 6, 16), gold, 0, 1.45, 0, Math.PI / 2, 0, 0).scale.set(1, 1, 0.72);
  add(new THREE.TorusGeometry(0.17, 0.01, 6, 16), gold, 0, 0.94, 0, Math.PI / 2, 0, 0).scale.set(1, 1, 0.72);
  // 护心镜：金色圆盘 + 阴纹环
  add(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 20), goldHi, 0, 1.2, 0.14, Math.PI / 2, 0, 0);
  add(new THREE.TorusGeometry(0.07, 0.01, 6, 20), gold, 0, 1.2, 0.152, 0, 0, 0);
  add(new THREE.SphereGeometry(0.025, 8, 6), goldHi, 0, 1.2, 0.16);
  // 肩饰：金色卷云肩 + 朱红袖
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold, s * 0.22, 1.4, 0, 0, 0, s * 0.35);
    add(new THREE.CylinderGeometry(0.075, 0.095, 0.2, 10), shanwen, s * 0.26, 1.3, 0, 0, 0, s * 0.2);   // 臂甲（山文）
    add(new THREE.CylinderGeometry(0.055, 0.05, 0.3, 8), red, s * 0.25, 1.1, 0.02, 0, 0, s * 0.12);
    add(new THREE.CylinderGeometry(0.056, 0.056, 0.22, 8), shanwen, s * 0.25, 1.0, 0.02, 0, 0, s * 0.12);
    add(new THREE.TorusGeometry(0.055, 0.008, 6, 12), gold, s * 0.27, 0.9, 0.04, Math.PI / 2, 0, 0);   // 护腕金箍
    add(new THREE.SphereGeometry(0.05, 8, 6), skin, s * 0.27, 0.8, 0.04);
  }
  // 颈与脸（兜鍪下露出）
  add(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 10, 1, true), shanwen, 0, 1.56, 0);
  add(new THREE.SphereGeometry(0.1, 12, 8), skin, 0, 1.62, 0.02);
  // 兜鍪：金色圆顶盔 + 眉梁 + 护颈
  const helmet = add(new THREE.SphereGeometry(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, 1.66, 0);
  helmet.scale.set(1, 0.9, 1);
  add(new THREE.TorusGeometry(0.135, 0.012, 6, 18), goldHi, 0, 1.64, 0, Math.PI / 2, 0, 0);
  add(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 14, 1, true), shanwen, 0, 1.6, -0.02).scale.set(1, 1, 1);
  // 盔璎：金色扇形缨（三条弧，按之前要求用金色）
  for (const a of [-0.25, 0, 0.25]) {
    const pts = [new THREE.Vector3(0, 1.78, 0), new THREE.Vector3(a * 0.5, 1.9, -0.05), new THREE.Vector3(a * 0.9, 1.96, -0.12)];
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.015, 5, false), goldHi, 0, 0, 0);
  }
  add(new THREE.ConeGeometry(0.03, 0.08, 8), gold, 0, 1.8, 0);
  add(new THREE.CylinderGeometry(0.012, 0.03, 0.2, 8), red, 0, 1.92, 0);   // 兜鍪顶红缨
  add(new THREE.SphereGeometry(0.045, 8, 6), red, 0, 2.04, 0).scale.set(1, 1.5, 1);

  // 武器与持物
  if (kind === 'pike') {
    const py = mounted ? 0.7 : 0, pl = mounted ? 0.6 : 0;   // 马槊：比步矛长 0.6，握点上提到马背以上
    add(new THREE.CylinderGeometry(0.02, 0.02, 2.5 + pl, 6), wood, 0.3, 1.25 + py, 0.2, -0.12, 0, 0);
    add(new THREE.ConeGeometry(0.034, 0.3, 6), gold, 0.3, 2.66 + py + pl / 2, 0.02 - pl * 0.06, -0.12, 0, 0);
    add(new THREE.TorusGeometry(0.034, 0.008, 6, 12), gold, 0.3, 2.5 + py + pl / 2, 0.04 - pl * 0.06, Math.PI / 2, 0, 0);
    add(new THREE.SphereGeometry(0.06, 8, 6), red, 0.3, 2.4 + py + pl / 2, 0.05 - pl * 0.06).scale.set(1, 1.6, 1);   // 朱红缨
  } else if (kind === 'foot') {
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 16), red, -0.27, 1.07, 0.14, Math.PI / 2, 0, 0);
    add(new THREE.SphereGeometry(0.05, 10, 8), gold, -0.27, 1.07, 0.17);
    add(new THREE.TorusGeometry(0.2, 0.01, 6, 20), gold, -0.27, 1.07, 0.16);
    add(new THREE.BoxGeometry(0.02, 0.5, 0.02), gold, 0.3, 1.0, 0.22, 0.4, 0, 0.3);   // 刀
  } else {
    const bow = add(new THREE.TorusGeometry(0.42, 0.016, 6, 16, Math.PI * 0.9), wood, 0.36, 1.2, 0.2, 0, Math.PI / 2, 0);
    bow.rotation.z = -Math.PI * 0.45;
    add(new THREE.CylinderGeometry(0.05, 0.045, 0.45, 8), brown, -0.04, 1.35, -0.14, 0.2, 0, -0.25);   // 箭囊
    add(new THREE.BoxGeometry(0.03, 0.05, 0.06), red, -0.04, 1.58, -0.16);
  }
  add(new THREE.SphereGeometry(0.05, 8, 6), black, kind === 'bow' ? 0.22 : 0.28, 1.08, 0.2);   // 握持手
  return root;
}

const RIDER_SEAT_Y = 0.66, HORSE_K = 0.67;   // 骑手胯高（模型本地）；马相对骑手的缩放：肩高 2.3 → 约 1.55 m（人 1.9 m）
const riders = {};
/** 龙纛骑兵：甲士跨坐战马。返回 root（脚底 = 马蹄 y=0，正面 +Z）；userData.cavalry = { horse, rider, riderHeight, halfWidth, length }。
 *  骑手静态网格按材质合并（约 10 次绘制），马的四腿 / 颈 / 尾可动（animateDragonCavalry）。 */
export function createDragonCavalry(kind = 'foot') {
  if (!riders[kind]) { riders[kind] = compactByMaterial(build(kind, true)); riders[kind].traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
  const root = new THREE.Group(); root.name = `dragon-cavalry-${kind}`;
  const horse = createDragonHorse(kind); horse.scale.setScalar(HORSE_K);
  const rider = riders[kind].clone(true); rider.name = 'dragon-rider';
  const seatY = HORSE_SADDLE_Y * HORSE_K - RIDER_SEAT_Y;
  rider.position.set(0, seatY, HORSE_SADDLE_Z * HORSE_K);
  root.add(horse, rider);
  root.userData.cavalry = { horse, rider, seatY, riderHeight: 2.1, halfWidth: HORSE_HALF_WIDTH * HORSE_K, length: HORSE_LENGTH * HORSE_K, k: HORSE_K };
  return root;
}
/** drive ∈ [0,1]：0 原地，1 冲锋。骑手随马背起伏，冲锋时略前倾。 */
export function animateDragonCavalry(root, drive, dt, time) {
  const c = root.userData.cavalry; if (!c) return;
  animateDragonHorse(c.horse, drive, dt, time);
  const h = c.horse.userData.horse;
  c.rider.position.y = c.seatY + h.bob * c.k * 0.9;
  c.rider.rotation.x += ((h.gait > 0.72 ? 0.16 : h.gait * 0.08) - c.rider.rotation.x) * (1 - Math.exp(-dt * 6));
}

/** 返回一个新实例（与同 kind 的模板共享几何与材质）。 */
export function createDragonSoldier(kind = 'foot') {
  if (!templates[kind]) templates[kind] = build(kind);
  const inst = templates[kind].clone(true);
  inst.name = `dragon-soldier-${kind}`;
  return inst;
}
