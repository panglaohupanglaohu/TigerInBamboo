// REA 战场舞台（2026-11-09，规划 docs/plans/2026-11-09-vikings-dragon-banner-citadel-ink.md §2，P0）。
// 把 REACodeRefactoring 的 Bad North 玩法层（vendor 副本 badnorth/battle.js，原样不改）放到星球上的某个场景里：
//   1. 舞台坐标系 = 场景中心处的局部切平面（y = 当地海面，+y = 星球「上」），放大 scale 倍挂进主场景（anchor）；
//   2. REA 网格（buildQuadGrid）每个格子中心沿「下」打射线到实景（只采地形 / 建筑，不采树、云、水），高度按 levelHeight 取整写进 REA World；
//      海面以下 = 0（海），长船从海上来；
//   3. Battle 需要的 view 接口用最小实现补齐（世界网格只作导航 / 通道判定，不显示）。
// 只是胶水：战斗、长船、寻路、旗、血、箭全是 REA 原逻辑。
import * as THREE from 'three';
export const REA_UNIT_HEIGHT = 0.18;   // REA battle.js 单位：身体 0–0.12 + 头球心 0.145 半径 0.035
export const SOLDIER_HEIGHT_M = 1.2;   // 与罗马纸士兵实测身高一致（harbor.js 包围盒 1.2 m）；原 1.7 m 在圣城建筑前过大
import { buildQuadGrid } from '../../vendor/townscaper-rea-refactoring/src/core/grid.js';
import { decorateCells, buildCellIndex } from '../../vendor/townscaper-rea-refactoring/src/core/spatial.js';
import { World, MAX_LEVEL } from '../../vendor/townscaper-rea-refactoring/src/core/world.js';
import { WorldMesh } from '../../vendor/townscaper-rea-refactoring/src/world/worldmesh.js';
import { Battle } from '../../vendor/townscaper-rea-refactoring/src/badnorth/battle.js';
// 2026-12-02 嫁接（vendor-sync --adopt life/smoke.js）：烧掉的小屋冒真烟，不再是空桩
import { Smoke } from '../../vendor/townscaper-rea-refactoring/src/life/smoke.js';
import { officialOceanLevelAt } from '../waterV8/officialOcean.js';
import { P } from '../../core/params.js';
import { isCrossableRailOrTram } from '../vikings/vikingVoyage.js';

const SKIP = /tram|rail|wire|cable|catenary|pine|tree|shrub|leaf|leaves|bush|flower|grass|tuft|cloud|beam|water|sea|ocean|foam|wave|eye|shine|particle|smoke|banner|lantern|glow|halo|shadow|ring/i;
// 2026-11-29：可走街面白名单——SKIP 里的 tree 会误中 s·tree·t、ring 会误中 ring-street，圣城旧城内外环街 / 放射街 / 轴街都没采到，
// 龙纛甲士按下面的老地面画、埋在街面下约 5 m（观战镜头里只看到矛尖）。只放行街面本身，街边填充房 / 灯 / 机位照旧跳过
const WALK_STREET = /(?:ring|axial|radial|wing|waterfront|public|side|cross)-streets?(?:-\d+)?$/i;   // 只看网格自己的名字
const ROAD=/(?:^|[-_ ])(?:roads?|streets?|avenue|alley|lanes?|paving|pavement|walkway|boardwalk|promenade|footpath|path|stairs?|steps?|tread|landing|quay|walk-bridge)(?:$|[-_ ])/i;
const roadMesh=o=>(ROAD.test(o.name)||WALK_STREET.test(o.name))&&!/post|rail|bar-|pillar|pier-|wall|roof|house|lamp|tree(?!t)/i.test(o.name);
const HOUSE = /house|hall|temple|shrine|pavilion|hut|tower|gate|building|roof|tea/i;

// 大网格（星球表面等）只截出离舞台中心 r 以内的三角形，做一个临时世界坐标网格给射线用（原网格不动）
function clipToStage(o, centre, r) {
  const g = o.geometry, pos = g.attributes.position, ix = g.index?.array, n = ix ? ix.length : pos.count, out = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), r2 = r * r;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(pos, ix ? ix[i] : i).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(pos, ix ? ix[i + 1] : i + 1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(pos, ix ? ix[i + 2] : i + 2).applyMatrix4(o.matrixWorld);
    if (a.distanceToSquared(centre) > r2 && b.distanceToSquared(centre) > r2 && c.distanceToSquared(centre) > r2) continue;
    out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  if (!out.length) return null;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.name = o.name; m.userData.clippedFrom = o; m.updateMatrixWorld(true);
  return m;
}

export class ReaBattleStage {
  /**
   * @param {object} o
   * @param {THREE.Scene} o.scene 主场景
   * @param {THREE.Object3D} o.site 要采样地形的场景根（苔庭 leviathanGroup、圣城 castle…）
   * @param {THREE.Vector3} o.dir 场景中心方向（单位向量）
   * @param {THREE.Camera} o.camera 主相机（REA 单位精灵朝向用）
   * @param {number} [o.scale] 舞台 1 单位 = 多少米（REA 一格约 1 单位）
   * @param {number} [o.gridRadius] REA 网格半径（格）
   */
  constructor({ scene, site = scene, dir, camera, scale = 3.5, gridRadius = 14, levelHeight = 0.5, name = 'rea-battle', houseFilter = HOUSE, sampleRadius = null, unitHeightM = null, boatFactory = null }) {
    this.name = name; this.scale = scale; this.L = levelHeight; this.site = site; this.camera = camera;
    this.gridRadiusN = gridRadius; this.unitHeightM = unitHeightM;
    const up = dir.clone().normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(up); if (east.lengthSq() < 1e-6) east.set(1, 0, 0); east.normalize();
    const north = up.clone().cross(east).normalize();   // 右手系：x = east, y = up, z = north → det = +1
    const seaR = 160 + officialOceanLevelAt(up);
    this.anchor = new THREE.Group(); this.anchor.name = `${name}-anchor`; this.anchor.userData.reaBattleStage = true;
    this.anchor.matrixAutoUpdate = false;
    this.anchor.matrix.makeBasis(east, up, north.clone().negate()).scale(new THREE.Vector3(scale, scale, scale)).setPosition(up.clone().multiplyScalar(seaR));
    this.anchor.matrixWorldNeedsUpdate = true;
    scene.add(this.anchor); this.anchor.updateMatrixWorld(true);
    this.up = up; this.east = east; this.north = north; this.seaR = seaR;
    // 2026-11-10 用户截图「小船飞在空中 / 海面算错了」：舞台原来是星球上的一块平切面，圣城舞台半径 ~112 m，
    // 离切点越远平面比球面越高（112 m 处高出约 35 m）→ 长船、尾迹、远处的兵悬在天上。
    // 现在舞台坐标改成「贴球」坐标：x,z = 沿球面的弧长方向（舞台单位），y = 离海面的径向高度；采样与画都按这个映射（toWorld / worldToStage / 着色器 tmWarpWorld）。
    this.warpUniforms = { uTmWarpInv: { value: new THREE.Matrix4() }, uTmWarpStage: { value: new THREE.Matrix4() }, uTmWarpR: { value: seaR / scale } };
    this.warpUniforms.uTmWarpStage.value.copy(this.anchor.matrixWorld); this.warpUniforms.uTmWarpInv.value.copy(this.anchor.matrixWorld).invert();

    // REA 世界：从实景采样
    this.grid = decorateCells(buildQuadGrid({ radius: gridRadius, hexSize: 1 }));
    this.index = buildCellIndex(this.grid);
    this.world = new World(this.grid);
    this.report = this.#sample(site, houseFilter, sampleRadius ?? gridRadius * 2 * scale);

    // Battle 的 view 接口（最小实现）
    this.worldMesh = new WorldMesh(this.world, { levelHeight });
    this.worldMesh.rebuild();
    this.mesh = new THREE.Mesh(this.worldMesh.geometry, new THREE.MeshBasicMaterial({ visible: false }));
    this.mesh.name = `${name}-nav-surface`; this.mesh.raycast = () => {};
    this.anchor.add(this.mesh);
    const wind = new THREE.Vector3();
    this.view = {
      scene: this.anchor, levelHeight, index: this.index, mesh: this.mesh, worldMesh: this.worldMesh, navLayer: null,
      effects: { fireSources: [], showFire() {} }, smoke: this.#makeSmoke(),
      atmosphere: { sample: () => { const a = THREE.MathUtils.degToRad(P.windDir ?? 45), s = 0.6 + (P.windSpeed ?? 0.8); return wind.set(Math.cos(a) * s, 0, Math.sin(a) * s); } },
      camera, debugState: {}, goreOff: false, flowDebug: false,
      boatFactory,   // 自定义登陆艇模型（如 warshipV6 罗马战舰），null = vendor 低模长船
      // 击退落水（opt-in，core/knockoff-water.js）：矛轴推 0.12、推到水边必掉、上抛翻滚、入水溺水 + 水花 / drownStats
      knockoffWater: true,
      // 2026-11-10 用户：士兵按真实身高画（默认 1.2 m，与罗马纸士兵一致）。REA 单位高 0.18 格 → 放大倍数 = 身高 /(0.18 × scale)；长船同倍放大
      unitScale: unitHeightM ? unitHeightM / (REA_UNIT_HEIGHT * scale) : 1,
      // 画单位 / 旗时的高度修正：实景地面高 − REA 层高（圣城一层 4 m，取整后人会埋进地面或悬空；只改画的位置，不改战斗逻辑）
      // 2026-11-10：再细到每个人脚下（细网格双线性，四点都有才用；否则退回格心高度）
      visualOffset: (x, z) => { const c = this.index.cellAt(x, z); if (!c) return 0; const top = this.world.top(c); if (!top) return 0;
        // R36（只在作战计划打开 footing 且拱洞已挖空时）：站在洞底的人按洞底的实景高度画——细网格采的是拱顶，照旧算会把人画进拱里 / 地下
        if (this.archesOn && this.footing) { const a = this.archByCell?.get(c.id); if (a) { const u = this.#unitAt(x, z); if (u && (u.navFloor ?? top) < top) return a.groundY - u.navFloor * levelHeight; } }
        // 2026-12-19 用户截图「蓝色士兵悬空」：fine（细网格四角）与 exact（精确点）冲突时原逻辑按
        // 0.75 容差拒绝 exact、采用 fine——但崖脚位置 fine 采到的是旁边高岩顶，exact 才是脚下真地面，
        // 容差把正确答案拒之门外，兵被画在岩顶高度悬在半空。冲突时改按「谁离格心高 trueY 近用谁」：
        // 崖脚 → exact 近 trueY（低）胜出；头顶步行桥 → fine 近 trueY（街面）胜出，原防桥洞意图不变。
        const f = this.fineAt(x, z), cellY = this.trueY.get(c.id), e = this.exactAt?.(x, z);
        let ty;
        if (e != null && f != null) {
          if (Math.abs(e - f) < 0.75) ty = e;
          else if (cellY != null) ty = Math.abs(e - cellY) <= Math.abs(f - cellY) ? e : f;
          else ty = f;
        } else if (e != null) {
          // 只有精确命中时：与格心高差超过一层半就不可信（桥下 / 崖沿），退回格心高
          ty = cellY != null && Math.abs(e - cellY) <= this.L * 1.5 ? e : (cellY ?? e);
        } else ty = f ?? cellY;
        if (ty == null) return 0;
        // 2026-12-19 复验收尾：单位行走/跨格时逻辑 y 会偏离 cell 顶高（top·levelHeight），
        // 原式按格顶高折算画位，偏差原样残留成悬空/陷地（实测残差恰等于 u.y−top·lh）。
        // 画的就是脚下那点地，直接锚到单位自身逻辑高度：drawn = u.y + (ty − u.y) = ty，脚贴实景地面。
        // 船上（u.y 是船高）与坠落（悬空动画）状态除外，退回格顶高折算；旗/弹等无单位坐标精确匹配，亦走旧路径。
        const u = this.#unitAt(x, z);
        if (u && !u.onBoat && !u.fall && !u.dead) return ty - u.y;
        return ty - top * levelHeight; },

    };
    // Mounted effects are rendered on the sampled surface. Test them in the
    // same coordinates, preserving built/covered voxels for multi-level sites.
    this.view.riderSegmentClear=(a,b)=>{
      const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/.05));
      for(let i=0;i<=count;i++){
        const t=i/count,x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z),y=a.y+t*(b.y-a.y);
        if(!Number.isFinite(x+y+z))return false;
        const c=this.index.cellAt(x,z);
        if(!c)continue;
        if(this.houseCells.has(c.id)||this.world.topIsBuilt(c)||this.archByCell?.has(c.id)){
          if(this.world.isSolid(c,Math.floor(y/this.L)+1))return false;
        }else if(y<(this.exactAt(x,z)??this.trueY.get(c.id)??0))return false;
      }
      return true;
    };
    this.battle = new Battle(this.view);
    this.battle.hud.className = 'campaign-wave-hud';
    this.battle.hud.style.top = '128px';
    // 保平（2026-11-16 vendor 整树换库版 battle.js）：库版新默认逐项关掉，保持旧 vendor 的行为 / 视觉口径
    const b = this.battle;
    b.g3.set('continuousFlow', false);   // 旧 vendor 转向只走 steerTarget；连续流会改走位（nav e2e 不漂移优先）
    b.infoSharing = false;               // InfoGraph 同伴转告守军位置：旧版没有，维京人只按流场 / 小屋走
    b.c01.set('houseChar', false);       // 失守小屋焦黑画在 REA 导航面小屋上——舞台导航面不可见，画了也看不见
    b.c01.set('shoreFlowers', false);    // 岸花按 REA 层高铺，与实景地面有 visualOffset 位差
    b.c02.set('scorch', false);          // 焦痕贴花同上
    b.setFootprint(false);               // 旧 vendor 没有占位脚印线
    b.unitShadows.enabled = false;       // 旧 vendor 不画单位软盘影；影子贴 REA 层高与实景有位差
    // R71（Guide §10）：本项目场景的战斗默认开精细门户（拱脚收窄 + 形变侧壁；库里默认仍关）。
    // 作战计划 navigation.finePortals:false 仍可显式关掉（sceneBattle.applyNavigation）。
    this.navDefaults = { finePortals: true };
    this.running = false;
  }

  /** 实景 → REA World：每格中心向下打射线，取最高的实景面；高度按层取整 */
  #sample(site, houseFilter, radius) {
    const meshes = [], centre = this.up.clone().multiplyScalar(160), bc = new THREE.Vector3();
    site.updateWorldMatrix(true, true);
    site.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o === this.mesh) return;
      // 只采舞台范围内的东西（按包围球与舞台中心的距离）
      const g = o.geometry; if (!g?.attributes?.position) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      bc.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      if (bc.distanceTo(centre) - g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > radius) return;
      const big = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > radius;
      for (let p = o; p; p = p.parent) if ((!p.visible && !p.userData.distanceCulled) || p.userData.reaBattleStage || p.userData.reaIgnore) return;   // reaIgnore：远征大船等临时物体   // 不采别的战场舞台里的船 / 兵
      const path = `${o.name}<${o.parent?.name || ''}`;
      if (SKIP.test(path) && !roadMesh(o)) return;
      // 2026-11-10 用户截图「红袍为何站在空中」：圣城双层轨桥 / 高架被采成了地面。一格 8 m 只取格心一个高度，
      // 格心落在桥面上 → 整格都是桥面高 → 站在格子靠桥外那部分的兵就悬在半空。桥 / 高架不是战场地面，不采。
      // 步行桥（independent-short-walk-bridge 等可走的桥面）要采样进导航；轨桥 / 高架仍跳过
      if (isCrossableRailOrTram(o) || (/bridge|viaduct|double-deck|aqueduct/i.test(path) && !/walk/i.test(path))) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.transparent || m.visible === false) return;
      if (big) { const clip = clipToStage(o, centre, radius + 6); if (clip) meshes.push(clip); return; }   // 星球表面那种大网格：只截舞台范围内的三角形
      meshes.push(o);
    });
    // 采样（2026-11-09 二版）：所有候选网格的三角形先一次性换到舞台局部坐标、按水平格子分桶；
    // 每格「从上往下」的射线在局部坐标里就是竖直线，只查这个桶里的三角形（二维点在三角形内 + 插值高度）。
    // 第一版用 Raycaster 逐格打全部网格：圣城 2700 个网格、2516 格要 30 s。
    const inv = this.anchor.matrixWorld.clone().invert(), t0 = performance.now();
    const BIN = 1, bins = new Map(), objs = [], isHouse = [];
    let tris = new Float32Array(1 << 20), nt = 0;   // 三角形表用可增长的 Float32Array（普通数组存 200 万三角要 ~160 MB，测试页曾因此崩溃）
    const push10 = (a) => { if (nt + 10 > tris.length) { const g = new Float32Array(tris.length * 2); g.set(tris); tris = g; } tris.set(a, nt); const k = nt; nt += 10; return k; };
    const tmp10 = new Float32Array(10);
    let tsg = new Int8Array(1 << 17);   // R34：每个三角形的朝向（+1 朝上 / −1 朝下）
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), m = new THREE.Matrix4();
    const R2 = (radius / this.scale + 2) ** 2;
    for (const o of meshes) {
      const g = o.geometry, pos = g.attributes.position, ix = g.index?.array, n = ix ? ix.length : pos.count, oi = objs.push(o) - 1;
      isHouse[oi] = !roadMesh(o) && !!houseFilter && houseFilter.test(`${o.name}<${o.parent?.name || ''}<${o.parent?.parent?.name || ''}`);
      m.copy(o.matrixWorld);
      const flip = m.determinant() < 0 ? -1 : 1;   // R34：镜像物体的三角形绕序反过来
      for (let i = 0; i < n; i += 3) {
        this.worldToStage(va.fromBufferAttribute(pos, ix ? ix[i] : i).applyMatrix4(m), va); this.worldToStage(vb.fromBufferAttribute(pos, ix ? ix[i + 1] : i + 1).applyMatrix4(m), vb); this.worldToStage(vc.fromBufferAttribute(pos, ix ? ix[i + 2] : i + 2).applyMatrix4(m), vc);
        if (va.x * va.x + va.z * va.z > R2 && vb.x * vb.x + vb.z * vb.z > R2 && vc.x * vc.x + vc.z * vc.z > R2) continue;
        tmp10[0] = va.x; tmp10[1] = va.y; tmp10[2] = va.z; tmp10[3] = vb.x; tmp10[4] = vb.y; tmp10[5] = vb.z; tmp10[6] = vc.x; tmp10[7] = vc.y; tmp10[8] = vc.z; tmp10[9] = oi;
        const k = push10(tmp10), ti = k / 10;
        // R34：记下三角形朝上还是朝下（舞台坐标 y 朝上；(b−a)×(c−a) 的 y 分量）。拱底 / 悬垂底面朝下，地面朝上
        if (ti >= tsg.length) { const g2 = new Int8Array(tsg.length * 2); g2.set(tsg); tsg = g2; }
        const ny = ((vb.z - va.z) * (vc.x - va.x) - (vb.x - va.x) * (vc.z - va.z)) * flip; tsg[ti] = ny > 1e-12 ? 1 : ny < -1e-12 ? -1 : 0;
        const x0 = Math.floor(Math.min(va.x, vb.x, vc.x) / BIN), x1 = Math.floor(Math.max(va.x, vb.x, vc.x) / BIN), z0 = Math.floor(Math.min(va.z, vb.z, vc.z) / BIN), z1 = Math.floor(Math.max(va.z, vb.z, vc.z) / BIN);
        if ((x1 - x0) * (z1 - z0) > 400) continue;   // 罕见的超大三角形（已截过大网格）跳过
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const key = x * 100003 + z; let b = bins.get(key); if (!b) bins.set(key, (b = [])); b.push(k); }
      }
    }
    const heightAt = (x, z) => {
      const b = bins.get(Math.floor(x / BIN) * 100003 + Math.floor(z / BIN)); if (!b) return null;
      let best = -Infinity, bo = -1, house = null;
      for (const k of b) {
        const ax = tris[k], ay = tris[k + 1], az = tris[k + 2], bx = tris[k + 3], by = tris[k + 4], bz = tris[k + 5], cx = tris[k + 6], cy = tris[k + 7], cz = tris[k + 8];
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12) continue;
        const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const y = l1 * ay + l2 * by + l3 * cy; if (y >= 60 / this.scale) continue;
        if (isHouse[tris[k + 9]]) { house = objs[tris[k + 9]]; continue; }   // 房子不当地形：单位走在房子脚下的地上，房子格记为 REA 小屋
        if (y > best) { best = y; bo = tris[k + 9]; }
      }
      return bo < 0 ? null : { y: best, object: objs[bo], house };
    };
    // R34：格心竖线上所有（非房子）命中，从高到低；s = 命中面的朝向
    const hitsAt = (x, z) => {
      const b = bins.get(Math.floor(x / BIN) * 100003 + Math.floor(z / BIN)); if (!b) return [];
      const out = [];
      for (const k of b) {
        const ax = tris[k], ay = tris[k + 1], az = tris[k + 2], bx = tris[k + 3], by = tris[k + 4], bz = tris[k + 5], cx = tris[k + 6], cy = tris[k + 7], cz = tris[k + 8];
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12) continue;
        const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        const y = l1 * ay + l2 * by + l3 * cy; if (y >= 60 / this.scale || isHouse[tris[k + 9]]) continue;
        out.push({ y, s: tsg[k / 10] });
      }
      return out.sort((p, q) => q.y - p.y);
    };
    let land = 0, maxLv = 0, rays = 0; const houses = []; this.trueY = new Map(); this.roads=new Set();this.houseCells=new Set();
    for (const c of this.grid.cells) {
      const hit = heightAt(c.cx, c.cz); rays++;
      if (!hit) continue;
      if (hit.y * this.scale < 0.25) continue;                         // 实景高出海面不到 25 cm = 海
      const lv = Math.min(MAX_LEVEL, Math.max(1, Math.round(hit.y / this.L)));   // 露出海面的地至少 1 层（苔庭这种低岛）
      this.world.fill(c, lv, { rock: true }); land++; maxLv = Math.max(maxLv, lv); this.trueY.set(c.id, hit.y);
      if(roadMesh(hit.object))this.roads.add(c.id);
      if (hit.house) {this.houseCells.add(c.id);houses.push({ c, lv });}
    }
    this.sampleTris = nt / 10;
    // 2026-11-29 画单位用的精确地面高：细网格 4 m 一格，窄的抬高街面（圣城旧城内环街，宽约 3 m、比广场高 3.6 m）会被漏掉 → 人埋进街面。
    // 按单位所在位置直接查三角形（0.1 舞台单位量化缓存）；只在和细网格高差 0.75 以内时采用，免得把人画到头顶的步行桥上
    const exactCache = new Map();
    this.exactAt = (x, z) => { const key = Math.round(x * 10) * 100003 + Math.round(z * 10); let v = exactCache.get(key); if (v === undefined) { const h = heightAt(Math.round(x * 10) / 10, Math.round(z * 10) / 10); v = h && h.y * this.scale >= 0.25 ? h.y : null; if (exactCache.size > 50000) exactCache.clear(); exactCache.set(key, v); } return v; };
    // 画单位用的细网格地面高（每 0.5 舞台单位一个点，圣城 = 4 m）：一格只有格心一个高度，格子边缘（崖边、桥边）的人会悬空 / 埋地。
    // 只在陆地格的包围盒里采，点数约陆地格数 × 4；没采到（空洞 / 海）就退回格心高度。
    const FS = 0.5; this.fineStep = FS; this.fineY = new Map();
    for (const c of this.grid.cells) {
      if (!this.trueY.has(c.id)) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const q of c.pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
      for (let i = Math.floor(x0 / FS); i <= Math.ceil(x1 / FS); i++) for (let j = Math.floor(z0 / FS); j <= Math.ceil(z1 / FS); j++) {
        const key = i * 100003 + j; if (this.fineY.has(key)) continue;
        const h = heightAt(i * FS, j * FS); this.fineY.set(key, h && h.y * this.scale >= 0.25 ? h.y : null);
      }
    }
    // 平岛补一层台地：REA 守军在 2 层以上的台地集结（Bad North 的岛都是「一圈滩 + 台地」）。
    // 苔庭这种不到 2 米高的平园，临海一圈留 1 层当滩，内陆抬到 2 层；本来就高的地方不动。
    if (maxLv < 2) {
      const raise = [];
      for (const c of this.grid.cells) {
        if (!this.world.top(c)) continue;
        let coast = false; for (let i = 0; i < c.n; i++) { const nb = this.world.neighbor(c, i); if (!nb || !this.world.top(nb)) { coast = true; break; } }
        if (!coast) raise.push(c);
      }
      for (const c of raise) this.world.fill(c, 2, { rock: true });
      if (raise.length) maxLv = 2;
      this.plateauRaised = raise.length;
    }
    // 小屋：命中建筑的格子里挑最高的几个（彼此不相邻）当 REA 小屋（失守判定用）；
    // 场景里没有可识别建筑（例如十二门徒这种纯海蚀岩群）时退回最高台地，否则 bnHouses 为空、
    // HUD 显示「小屋 0/0」，Bad North 的防守目标就不存在。
    houses.sort((a, b) => b.lv - a.lv);
    const picked = [];
    for (const h of houses) { if (picked.length >= 4) break; if (picked.every((p) => Math.hypot(p.cx - h.c.cx, p.cz - h.c.cz) > 2.5)) picked.push(h.c); }
    if (!picked.length) {
      const cand = [];
      for (const c of this.grid.cells) { const lv = this.world.top(c); if (lv) cand.push({ c, lv }); }
      cand.sort((a, b) => b.lv - a.lv);
      for (const h of cand) { if (picked.length >= 4) break; if (picked.every((p) => Math.hypot(p.cx - h.c.cx, p.cz - h.c.cz) > 3)) picked.push(h.c); }
      if (picked.length) this.housesFromPlateau = picked.length;
    }
    this.world.bnHouses = picked;
    // R34 拱洞 / 悬垂候选（默认不生效）：格心竖线从顶往下，先遇到朝下的面（拱底 / 悬垂底面，比顶面低半层以上），
    // 再遇到朝上的面（洞底地面）；两者之间至少空出一整层、上面还剩至少一层拱顶 → 这一列挖出洞，放进 solidHollow。
    // 只有作战计划打开 navigation.arches 时 setArches(true) 才换进 World；不改实景、不改存档。
    // 启发式：没闭合的网格 / 互相穿插的岩体会让朝向判断出错，候选数只是「可能有洞」。
    this.solidOriginal = this.world.solid.slice(); this.rockOriginal = this.world.rock.slice();
    const hollow = this.world.solid.slice(), arches = [];
    for (const c of this.grid.cells) {
      const top = this.world.top(c); if (!top || !this.trueY.has(c.id)) continue;
      const hs = hitsAt(c.cx, c.cz); if (hs.length < 3) continue;
      let dn = -1; for (let k = 1; k < hs.length; k++) if (hs[k].s < 0 && hs[k].y < hs[0].y - this.L * .5) { dn = k; break; }
      if (dn < 0) continue;
      let up = -1; for (let k = dn + 1; k < hs.length; k++) if (hs[k].s > 0 && hs[k].y < hs[dn].y) { up = k; break; }
      if (up < 0 || hs[up].y * this.scale < 0.25) continue;
      const ground = Math.max(1, Math.round(hs[up].y / this.L)), air1 = Math.min(top - 1, Math.floor(hs[dn].y / this.L + 1e-6));
      if (air1 < ground + 1) continue;
      let m = hollow[c.id]; for (let lv = ground + 1; lv <= air1; lv++) m &= ~(1 << (lv - 1));
      hollow[c.id] = m; arches.push({ id: c.id, ground, air: [ground + 1, air1], top, groundY: hs[up].y });
    }
    this.solidHollow = hollow; this.rockHollow = this.rockOriginal.map((r, i) => r & hollow[i]);
    this.archColumns = arches; this.archByCell = new Map(arches.map((a) => [a.id, a])); this.archesOn = false;
    this.world.touch();
    return { tris: this.sampleTris, rays, plateauRaised: this.plateauRaised || 0, ms: Math.round(performance.now() - t0), meshes: meshes.length, cells: this.grid.cells.length, land, maxLevel: maxLv, houses: picked.length, grid: (() => { const out = [], hs = new Set(picked); for (const c of this.grid.cells) { const lv = this.world.top(c); if (lv) out.push([+c.cx.toFixed(2), +c.cz.toFixed(2), lv, hs.has(c) ? 1 : 0]); } return out; })() };
  }

  /** R34：拱洞挖空开关（作战计划 navigation.arches）。返回生效的列数；没有候选时恒为 0。 */
  setArches(on) {
    const want = !!on && (this.archColumns?.length || 0) > 0;
    if (want !== !!this.archesOn) {
      this.world.solid.set(want ? this.solidHollow : this.solidOriginal); this.world.rock.set(want ? this.rockHollow : this.rockOriginal);
      this.world.touch(); this.archesOn = want;
      this.worldMesh.rebuild(); this.mesh.geometry = this.worldMesh.geometry;   // 隐形导航面跟着换（battle.refreshPassages 按 builtVersion 判断）
    }
    return want ? this.archColumns.length : 0;
  }
  /** R33/R34：给 Worker 的导航采样（位掩码；solid 恒为未挖空的原样，hollow 为挖空后的版本） */
  navSample() {
    return { gridRadius: this.gridRadiusN, hexSize: 1, levelHeight: this.L, cells: this.grid.cells.length,
      solid: Array.from(this.solidOriginal ?? this.world.solid), hollow: this.archColumns?.length ? Array.from(this.solidHollow) : null,
      arches: this.archColumns?.length || 0, radius: .055, unitHeight: this.unitHeightM ? +(this.unitHeightM / this.scale).toFixed(3) : null };
  }
  /** R36：洞底的人画在哪（实景洞底高度 vs 画出来的脚高）；没挖空时没有可查的人 */
  drawnFooting(tol = 0.15) {
    const out = { checked: 0, off: 0, maxError: 0 };
    if (!this.archesOn || !this.battle?.units) return out;
    for (const u of this.battle.units) {
      if (u.dead || u.onBoat || u.fall) continue;
      const c = this.index.cellAt(u.x, u.z), a = c && this.archByCell.get(c.id); if (!a) continue;
      const top = this.world.top(c); if ((u.navFloor ?? top) >= top) continue;
      const e = Math.abs(u.y + this.view.visualOffset(u.x, u.z) - a.groundY);
      out.checked++; out.maxError = Math.max(out.maxError, e); if (e > tol) out.off++;
    }
    out.maxError = +out.maxError.toFixed(3);
    return out;
  }
  #unitAt(x, z) { const us = this.battle?.units; if (!us) return null; for (const u of us) if (u.x === x && u.z === z) return u; return null; }
  /** 细网格地面高（舞台局部 y）；四角缺任一个 → null */
  fineAt(x, z) {
    const F = this.fineStep, M = this.fineY; if (!M) return null;
    const i = Math.floor(x / F), j = Math.floor(z / F), u = x / F - i, v = z / F - j;
    const a = M.get(i * 100003 + j), b = M.get((i + 1) * 100003 + j), c = M.get(i * 100003 + j + 1), d = M.get((i + 1) * 100003 + j + 1);
    if (a == null || b == null || c == null || d == null) return null;
    if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > this.L * 1.5) return Math.max(...[[a, (1 - u) * (1 - v)], [b, u * (1 - v)], [c, (1 - u) * v], [d, u * v]].sort((p, q) => q[1] - p[1]).slice(0, 1).map((p) => p[0]));   // 跨崖：取最近角，不在崖面上插值
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  start(options) { this.battle.start(this.world,options); this.running = true; this.warpMaterials(); return this; }
  stop() { this.battle.stop(); this.running = false; }
  update(dt) { if (this.running) { this.battle.update(Math.min(dt, 0.1)); this.#updateSmoke(Math.min(dt, 0.1)); this.warpMaterials(); } }
  /** 真烟：vendor Smoke 挂在舞台 anchor 下（卡片位置在 REA 局部坐标，warpMaterials 负责贴球）。失败则退回空桩，战斗照打。 */
  #makeSmoke() {
    try { this.smokeTime = { value: 0 }; return new Smoke({ scene: this.anchor, uTime: this.smokeTime }); }
    catch (e) { console.warn('[rea-battle] smoke unavailable', e); return { sources: [], setFireCoupling() {}, ignite() {} }; }
  }
  #updateSmoke(dt) {
    const sm = this.view.smoke; if (!sm?.update) return;
    // battle.js 按 REA 层高给源的 y；实景地面另有 visualOffset 位差 —— 新源补一次，别让烟从地下/半空冒
    for (const src of sm.sources) if (!src.tmGrounded) { src.y += this.view.visualOffset(src.x, src.z); src.tmGrounded = true; src.em = null; }
    this.smokeTime.value += dt;
    sm.update(dt, this.view.atmosphere.sample(), this.view.camera);
  }
  /** 舞台局部坐标 → 星球世界坐标 */
  toWorld(x, y, z, out = new THREE.Vector3()) {
    // 贴球舞台坐标 → 世界：弧长 ρ 对应球心角 ρ·scale / seaR，y 是离海面的径向高度
    const rho = Math.hypot(x, z), th = rho * this.scale / this.seaR, R = this.seaR + y * this.scale;
    if (rho < 1e-9) return out.copy(this.up).multiplyScalar(R);
    const tx = this.east.x * x / rho - this.north.x * z / rho, ty = this.east.y * x / rho - this.north.y * z / rho, tz = this.east.z * x / rho - this.north.z * z / rho;
    const c = Math.cos(th), sn = Math.sin(th);
    return out.set((this.up.x * c + tx * sn) * R, (this.up.y * c + ty * sn) * R, (this.up.z * c + tz * sn) * R);
  }
  /** 世界 → 贴球舞台坐标（out 可与 w 同一个向量） */
  worldToStage(w, out = new THREE.Vector3()) {
    const r = Math.hypot(w.x, w.y, w.z) || 1, nx = w.x / r, ny = w.y / r, nz = w.z / r;
    const d = Math.max(-1, Math.min(1, nx * this.up.x + ny * this.up.y + nz * this.up.z)), th = Math.acos(d);
    let hx = nx - this.up.x * d, hy = ny - this.up.y * d, hz = nz - this.up.z * d; const hl = Math.hypot(hx, hy, hz);
    const rho = th * this.seaR / this.scale, y = (r - this.seaR) / this.scale;
    if (hl < 1e-12) return out.set(0, y, 0);
    hx /= hl; hy /= hl; hz /= hl;
    return out.set((hx * this.east.x + hy * this.east.y + hz * this.east.z) * rho, y, -(hx * this.north.x + hy * this.north.y + hz * this.north.z) * rho);
  }
  /** 舞台里所有可见物（单位、旗、血、箭、长船、尾迹…）的材质顶点阶段加贴球映射；新出现的材质每帧补上。投影关掉（深度材质不弯）。 */
  warpMaterials() {
    const U = this.warpUniforms;
    this.anchor.traverse((o) => {
      if (o === this.mesh || !(o.isMesh || o.isPoints || o.isLine)) return;
      o.frustumCulled = false; o.castShadow = false;
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!mat || mat.userData.tmWarp) continue;
        mat.userData.tmWarp = true;
        const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey;
        mat.onBeforeCompile = (sh, r) => {
          prev?.call(mat, sh, r);
          Object.assign(sh.uniforms, U);
          const head = 'uniform mat4 uTmWarpInv; uniform mat4 uTmWarpStage; uniform float uTmWarpR;\nvec4 tmWarpWorld(vec4 w){ vec3 s=(uTmWarpInv*w).xyz; float rho=length(s.xz); float th=rho/uTmWarpR; vec2 d=rho>1e-6?s.xz/rho:vec2(0.0); float rad=uTmWarpR+s.y; return uTmWarpStage*vec4(d.x*rad*sin(th), rad*cos(th)-uTmWarpR, d.y*rad*sin(th), 1.0); }\n';
          if (sh.vertexShader.includes('#include <project_vertex>')) {
            sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head)
              .replace('#include <project_vertex>', 'vec4 tmLp = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n tmLp = instanceMatrix * tmLp;\n#endif\nvec4 mvPosition = viewMatrix * tmWarpWorld( modelMatrix * tmLp );\ngl_Position = projectionMatrix * mvPosition;');
          } else {
            sh.vertexShader = head + sh.vertexShader.replace(/projectionMatrix\s*\*\s*modelViewMatrix\s*\*\s*vec4\(\s*position\s*,\s*1\.0?\s*\)/g, 'projectionMatrix * viewMatrix * tmWarpWorld( modelMatrix * vec4( position, 1.0 ) )')
              // 公告板卡片（vendor Smoke 烟柱 / 薄雾）：把 instanceMatrix 当世界坐标、不乘 modelMatrix —— 补上舞台变换与贴球，尺寸乘舞台缩放
              .replace('vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;', 'vec3 c = tmWarpWorld(modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;')
              .replace('float s = length(instanceMatrix[0].xyz);', 'float s = length(instanceMatrix[0].xyz) * length(modelMatrix[0].xyz);')
              .replace('float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz);', 'float sx = length(instanceMatrix[0].xyz) * length(modelMatrix[0].xyz), sy = length(instanceMatrix[1].xyz) * length(modelMatrix[1].xyz);');
          }
        };
        mat.customProgramCacheKey = () => (prevKey ? prevKey.call(mat) : '') + '|tmwarp';
        mat.needsUpdate = true;
      }
    });
  }
  dispose() { this.stop(); this.riderMaterials?.forEach(m=>m.dispose());this.riderMaterials?.clear(); this.view.smoke?.dispose?.(); this.anchor.removeFromParent(); this.battle.hud?.remove(); }
}
