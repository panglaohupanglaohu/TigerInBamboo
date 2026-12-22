// 栈道实体（2026-11-30，用户：「旧城带扶手的栈道修到港口，维京人沿栈道向上，龙纛沿栈道向下」）。
// 输入 plan.pathway.route（mountain.pathway 能力凿出的单调 +1 级走廊，场地顶点坐标 [x,y,z]）；
// 沿走廊在实景里铺：石踏步（每格一级）+ 外侧木扶手（立柱 + 高低两道横杆）+ 转角平台 + 入口埠头。
// 网格命名不踩采样黑名单（rail / ring / gate / bridge 等）：tread / post / bar / landing / quay。
//   · 山形采样（mountainCandidate.classify）把它当 structure → 再次扫描时走廊格受保护
//   · 战场舞台采样（reaBattleStage）把它当地面 → 导航走的正是扶手梯级，不是土坡
import * as THREE from 'three';

export const MOUNTAIN_PATH_WIDTH = 10.8;          // 通行净宽（米）
const W = MOUNTAIN_PATH_WIDTH;
const DECK = 0.16;      // 踏步面高出场地高度（米）
const THICK = 0.34;     // 踏步厚度
const POST = 0.14;      // 立柱截面
const RAIL_TOP = 0.92;  // 上横杆高（踏步面起算）
const RAIL_MID = 0.5;   // 中横杆高

// Reserve cells whose footprint overlaps the widened deck, including corner landings.
export function pathwayCells({n,step,half},route=[]) {
  const cells=new Set();
  const reach=Math.ceil((W/2+step/2)/step)-1;
  for(const [x,,z] of route){
    const i=Math.round((x+half)/step), j=Math.round((z+half)/step);
    for(let a=i-reach;a<=i+reach;a++) for(let b=j-reach;b<=j+reach;b++){
      if(a>=0&&b>=0&&a<n&&b<n) cells.add(b*n+a);
    }
  }
  return cells;
}

export function buildMountainPathway(c, plan, { ground = null } = {}) {
  const { chart, n, step, half } = c, route = plan?.pathway?.route;
  if (!Array.isArray(route) || route.length < 2) return null;
  // ground 模式（软坡山）：栈道贴网格真实顶面铺——每格两级半长踏步各自取地面高，不再架石墩；
  // 地面采样缺失（海 / 图外）的点退回路线原高。
  const group = new THREE.Group(); group.name = `mountain-pathway-${c.id}`; group.userData.mountainPathway = true;
  const stone = new THREE.MeshStandardMaterial({ color: 0xbfb6a2, roughness: 0.96, flatShading: true });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0xa89e8c, roughness: 0.97, flatShading: true });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b5340, roughness: 0.92, flatShading: true });
  const geos = [];

  const gAt = (x, z, fb) => { const v = ground ? ground(x, z) : null; return v == null ? fb : v; };
  const pts = route.map(([x, y, z]) => ({ x, y: gAt(x, z, y), z }));
  const m = pts.length;
  // 每点的行走方向：端点取邻边，中间点取两边平均（转角自动切角）
  const dir = pts.map((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(m - 1, k + 1)];
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  });
  const corner = pts.map((p, k) => {
    if (!k || k === m - 1) return false;
    const ax = p.x - pts[k - 1].x, az = p.z - pts[k - 1].z, bx = pts[k + 1].x - p.x, bz = pts[k + 1].z - p.z;
    return Math.abs((ax * bx + az * bz) / ((Math.hypot(ax, az) || 1) * (Math.hypot(bx, bz) || 1))) < 0.999;
  });

  const V = new THREE.Vector3(), W0 = new THREE.Vector3(), W1 = new THREE.Vector3();
  const toW = (x, y, z, t = new THREE.Vector3()) => chart.toWorld(x, y, z, t);
  /** 摆放一件 box（局部 x=走向、y=上、z=横向），返回网格 */
  const box = (mat, cx, cy, cz, dx, dz, len, ht, wid, name) => {
    const pos = toW(cx, cy, cz, new THREE.Vector3());
    const X = toW(cx + dx, cy, cz + dz, W0).sub(pos).normalize();
    const up = pos.clone().normalize();
    const Z = X.clone().cross(up).normalize(), Y = Z.clone().cross(X).normalize();
    const g = new THREE.BoxGeometry(len, ht, wid); geos.push(g);
    const mesh = new THREE.Mesh(g, mat); mesh.name = name;
    mesh.position.copy(pos); mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData.mountainPathway = true;
    group.add(mesh); return mesh;
  };
  /** 两个世界点之间的斜杆（扶手横杆跟随坡度） */
  const bar = (a, b, ht, name) => {
    const X = b.clone().sub(a), len = X.length(); if (len < 0.05) return;
    X.normalize(); const up = a.clone().add(b).multiplyScalar(0.5).normalize();
    const Z = X.clone().cross(up).normalize(), Y = Z.clone().cross(X).normalize();
    const g = new THREE.BoxGeometry(len + 0.06, ht, 0.1); geos.push(g);
    const mesh = new THREE.Mesh(g, wood); mesh.name = name;
    mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData.mountainPathway = true;
    group.add(mesh);
  };

  /** 场地高度（格点最近邻），路线格外侧暴露判定用 */
  const planH = (x, z) => {
    if (ground) return ground(x, z);
    const i = Math.round((x + half) / step), j = Math.round((z + half) / step);
    if (i < 0 || j < 0 || i >= n || j >= n) return null;
    const v = plan.h[j * n + i]; return v == null ? null : v;
  };
  const L = plan.pathway?.level ?? plan.terrace?.level ?? 4;
  const LV = plan.terrace?.level ?? 7;   // 体素台面级高：走廊细步（L<LV）时踏步下垫石墩到台面

  const report = { treads: 0, landings: 0, posts: 0, bars: 0, quay: 0, piers: 0 };
  const postTop = [new Map(), new Map()];   // side → k → 上横杆端点（世界坐标）
  const postMid = [new Map(), new Map()];
  for (let k = 0; k < m; k++) {
    const p = pts[k], d = dir[k], y = p.y + DECK;
    // 石踏步：顺走向一整块；转角格加一块方平台
    if (ground && !corner[k]) {
      // 贴坡：前后两级半长踏步，各取自己脚下的真实地面（坡上是一级级台阶，而不是一块悬一半的长板）
      for (const f of [-0.25, 0.25]) {
        const x = p.x + d.x * step * f, z = p.z + d.z * step * f, yy = gAt(x, z, p.y) + DECK;
        box(stone, x, yy - THICK / 2, z, d.x, d.z, step * 0.54, THICK, W, `mountain-pathway-tread-${k}`); report.treads++;
      }
    } else box(stone, p.x, y - THICK / 2, p.z, d.x, d.z, step * 1.04, THICK, W, `mountain-pathway-tread-${k}`), report.treads++;
    if (corner[k]) { box(stoneDark, p.x, y - THICK / 2 - 0.01, p.z, d.x, d.z, W, THICK - 0.02, W, `mountain-pathway-landing-${k}`); report.landings++; }
    // 石墩：走廊细步凿的坡道在体素网格里被 floor 到台面，踏步与台面之间的空档填石砌桥台（ground 模式贴坡，不需要）
    const shelf = Math.floor(p.y / LV + 1e-6) * LV, gap = y - THICK - shelf;
    if (!ground && gap > 0.6) { box(stoneDark, p.x, shelf + gap / 2 - 0.02, p.z, d.x, d.z, step * 0.8, gap + 0.04, W * 0.86, `mountain-pathway-pier-${k}`); report.piers++; }
    // 外侧扶手：侧面一格比踏步低 ≥1.5 级（或出路网）才立杆——贴坡那侧不挡
    for (const s of [-1, 1]) {
      const nx = -d.z * s, nz = d.x * s, off = W / 2 + 0.15;
      const side = planH(p.x + nx * (off + step * 0.75), p.z + nz * (off + step * 0.75));
      const exposed = side == null || side < y - Math.max(1.6, L * 1.4);
      if (!exposed) continue;
      const pc = toW(p.x + nx * off, y, p.z + nz * off, new THREE.Vector3());
      const up = pc.clone().normalize();
      const g = new THREE.BoxGeometry(POST, RAIL_TOP, POST); geos.push(g);
      const post = new THREE.Mesh(g, wood); post.name = `mountain-pathway-post-${k}`;
      post.position.copy(pc).addScaledVector(up, RAIL_TOP / 2); post.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      post.castShadow = post.receiveShadow = true; post.userData.mountainPathway = true;
      group.add(post); report.posts++;
      const si = s < 0 ? 0 : 1;
      postTop[si].set(k, pc.clone().addScaledVector(up, RAIL_TOP - 0.06));
      postMid[si].set(k, pc.clone().addScaledVector(up, RAIL_MID));
    }
  }
  // 横杆：同侧相邻立柱间连上 / 中两道，转角断开重起（不斜跨缺口）
  for (const mapSet of [postTop, postMid]) for (const [si, map] of mapSet.entries()) {
    const ks = [...map.keys()].sort((a, b) => a - b);
    for (let i = 1; i < ks.length; i++) {
      const a = ks[i - 1], b = ks[i];
      if (b - a !== 1) continue;
      bar(map.get(a), map.get(b), mapSet === postTop ? 0.12 : 0.09, `mountain-pathway-bar-${si}`); report.bars++;
    }
  }
  // 入口埠头：路线起点的平码头板 + 两根高柱（维京人登船处的上岸点）
  {
    const p = pts[0], d = dir[0], y = p.y + DECK;
    box(stoneDark, p.x - d.x * step * 0.7, y - THICK / 2 - 0.02, p.z - d.z * step * 0.7, d.x, d.z, step * 1.5, THICK, W + 1.4, 'mountain-pathway-quay'); report.quay++;
    for (const s of [-1, 1]) {
      const nx = -d.z * s, nz = d.x * s, off = W / 2 + 0.5;
      const pc = toW(p.x + nx * off - d.x * step * 0.7, y, p.z + nz * off - d.z * step * 0.7, new THREE.Vector3());
      const up = pc.clone().normalize(), g = new THREE.BoxGeometry(0.3, 2.3, 0.3); geos.push(g);
      const post = new THREE.Mesh(g, stoneDark); post.name = 'mountain-pathway-entry-post';
      post.position.copy(pc).addScaledVector(up, 1.15); post.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      post.castShadow = post.receiveShadow = true; post.userData.mountainPathway = true; group.add(post); report.posts++;
    }
  }
  group.userData.walkPath = pts.map((p, k) => toW(p.x, p.y + DECK, p.z, new THREE.Vector3()).toArray());
  group.userData.report = { route: m, width: W, rise: plan.pathway?.rise, onGround: !!ground, ...report };
  return { group, report: group.userData.report, dispose() { group.removeFromParent(); geos.forEach((g) => g.dispose()); stone.dispose(); stoneDark.dispose(); wood.dispose(); } };
}
