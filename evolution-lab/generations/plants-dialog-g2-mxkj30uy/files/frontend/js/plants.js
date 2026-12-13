// 水生植物：菖蒲（靠水小石旁，翠叶白花）、芦苇（阔水两岸，浅赭石色叶）
import * as THREE from "../assets/vendor/three/three.module.js";
import * as BufferGeometryUtils from "../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";
import { makeRandom, groundHeight, streamQuery, streamCurve } from "./environment.js";

// ---- 苇穗（Phragmites 圆锥花序）LOD 与风抖：含回滚开关 ----
// 回滚：config.plants.plumeLOD = false（或把 PLUME_LOD_DEFAULT 改为 false），一行切回旧实心锥台
const PLUME_LOD_DEFAULT = true; // true=程序化蓬松花序；false=旧锥台
const PLUME_LOD_DIST = 25;      // 相机距离 >25m 回退旧锥台，控制面数
const PLUME_WIND_AMP = 0.008;   // 穗缘风抖幅度（米）
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // 黄金角 ≈137.5°，细枝螺旋排布
const _plumeWindU = { uTime: { value: 0 }, uAmp: { value: PLUME_WIND_AMP } };

// ---- 叶片真实横截面（中脉脊 + 叶缘内卷 + 扭转 + 复合下垂）：含回滚开关 ----
// 回滚：config.plants.leafSection = false（或把 LEAF_SECTION_DEFAULT 改为 false），
//       一行切回旧「宽度 1 段纸片 + 单向 Z 弧」；把 *_SEG_W 常量改回 1 亦等效。
const LEAF_SECTION_DEFAULT = true; // true=有横截面/扭转；false=旧纸片叶
const LEAF_MIDRIB = 0.014;         // 中脉脊深（米）：叶缘相对中脉内卷的量
const LEAF_TWIST = 1.3;            // 沿长度随机扭转幅度（弧度，约 ±0.65）
const LEAF_TAPER = 0.30;           // 叶尖收窄比例，消除"矩形纸条"轮廓
const REED_SEG_W = 4;              // 芦苇叶宽度分段：取偶数使中脉正中恰有顶点，法线在此成锐利高光脊
const REED_SEG_L = 6;              // 芦苇叶长度分段
const CALAMUS_SEG_W = 4;           // 菖蒲叶宽度分段（同上取偶数）
const CALAMUS_SEG_L = 5;           // 菖蒲叶长度分段

export class WaterPlants {
  constructor(scene, config, env) {
    this.scene = scene;
    this.config = config || {};
    // 苇穗 LOD 开关（回滚点）：config.plants.plumeLOD=false 切回旧实心锥台
    this.plumeLOD = this.config.plants?.plumeLOD ?? PLUME_LOD_DEFAULT;
    // 叶片横截面开关（回滚点）：config.plants.leafSection=false 切回旧纸片叶
    this.leafSection = this.config.plants?.leafSection ?? LEAF_SECTION_DEFAULT;
    this.reedClumps = []; // 每丛芦苇一个 Group（Interactive Engine 驱动其生长/枯萎）
    const rand = makeRandom(777);
    this._calamus(rand, env.streamRocks || []);
    this._reeds(rand);
  }

  // ---------- 菖蒲：靠水小石旁，翠绿叶、开白花 ----------
  _calamus(rand, rocks) {
    const leafGeos = [], headGeos = [];
    for (const rk of rocks) {
      if (rand() > 0.65) continue;              // 约六成石旁生菖蒲
      const nC = 1 + Math.floor(rand() * 2);    // 1~2 丛
      const q0 = streamQuery(rk.x, rk.z);
      const toWater = Math.atan2(q0.cx - rk.x, q0.cz - rk.z); // 朝涧心
      for (let c = 0; c < nC; c++) {
        const spread = 0.5 + rand() * 0.5;
        const px = rk.x + Math.sin(toWater) * spread + (rand() - 0.5) * 0.5;
        const pz = rk.z + Math.cos(toWater) * spread + (rand() - 0.5) * 0.5;
        if (streamQuery(px, pz).d < q0.halfW + 0.15) continue; // 不长进水里
        this._calamusClump(rand, px, pz, leafGeos, headGeos);
      }
    }
    this._add(leafGeos, calamusLeafMat(), true);
    this._add(headGeos, calamusFlowerMat(), true);
  }

  /**
   * 叶片几何工厂：把一张平面改造成有真实横截面的禾本科叶。
   * ① 截面：|x| 越大越往 -z 凹 → 中脉（x=0）成脊、叶缘内卷，越靠叶尖折痕越浅；
   * ② 收窄：叶尖按 t² 收窄，消除"矩形纸条"轮廓；
   * ③ 扭转：绕叶轴（局部 Y）按 t 线性旋转 (x,z)，每片叶扭度随机，消除"同一张纸复制粘贴"；
   * ④ 复合下垂：y 下沉 + z 外翻，叶尖先垂后翻，不再是单向平面弧。
   * 全部在局部空间完成，调用方之后才 applyMatrix4 挂到竿身，避免被竿身旋转污染。
   * 末尾 computeVertexNormals()：中脉脊必须有法线，侧光下才出高光脊与暗色卷边。
   * 回滚：this.leafSection=false → 旧「宽度 1 段纸片 + 只写 Z 的单向弧」。
   */
  _leafGeo(rand, width, len, segW, segL, droop, opts = {}) {
    const g = new THREE.PlaneGeometry(width, len, segW, segL);
    g.translate(0, len / 2, 0);
    const pos = g.attributes.position;
    if (!this.leafSection) {
      // 旧行为（回滚分支）：纯纸片，只写 Z 的单向弧
      for (let u = 0; u < pos.count; u++) {
        const t = Math.max(pos.getY(u), 0) / len;
        pos.setZ(u, pos.getZ(u) + droop * t * t * len * (opts.legacyZ ?? 0.8));
      }
      return g;
    }
    const halfW = width * 0.5;
    const midrib = opts.midrib ?? LEAF_MIDRIB;
    const taper = opts.taper ?? LEAF_TAPER;
    const twist = (rand() - 0.5) * (opts.twist ?? LEAF_TWIST);
    const sink = opts.sink ?? 0.30;   // 下垂分量
    const curl = opts.curl ?? 0.55;   // 外翻分量
    for (let u = 0; u < pos.count; u++) {
      const t = Math.max(pos.getY(u), 0) / len;
      const x0 = pos.getX(u);
      let x = x0;
      let y = pos.getY(u);
      let z = pos.getZ(u);
      // ① 截面：中脉成脊、叶缘内卷
      z -= (Math.abs(x0) / halfW) * midrib * (1 - t * 0.55);
      // ② 叶尖收窄
      x *= 1 - taper * t * t;
      // ③ 扭转：绕叶轴旋转 (x, z)
      const ang = twist * t;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = x * ca - z * sa;
      z = x * sa + z * ca;
      x = nx;
      // ④ 复合下垂：先垂后外翻
      y -= droop * t * t * len * sink;
      z += droop * t * t * len * curl;
      pos.setXYZ(u, x, y, z);
    }
    g.computeVertexNormals(); // 中脉脊/卷边的明暗全靠这一步
    return g;
  }

  _calamusClump(rand, x, z, leafGeos, headGeos) {
    const y0 = groundHeight(x, z);
    // 叶：狭长剑形，翠绿水灵，自基部扇形散出、叶尖外弯
    const nL = 9 + Math.floor(rand() * 6);
    for (let i = 0; i < nL; i++) {
      const len = 0.55 + rand() * 0.45;
      const bend = 0.25 + rand() * 0.35;
      // 剑形叶：中脉脊 + 叶缘内卷 + 随机扭转 + 外弯（回滚 leafSection=false → 旧纸片）
      const g = this._leafGeo(rand, 0.075, len, CALAMUS_SEG_W, CALAMUS_SEG_L, bend, {
        legacyZ: 0.6, midrib: 0.012, taper: 0.45, twist: 0.9, sink: 0.12, curl: 0.55,
      });
      const m = new THREE.Matrix4()
        .makeTranslation(x, y0, z)
        .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationX(0.12 + rand() * 0.3));
      g.applyMatrix4(m);
      leafGeos.push(g);
    }
    // 白花：细葶 2~3 枝，顶端三粒小花成簇
    const nF = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < nF; i++) {
      const h = 0.5 + rand() * 0.25;
      const ang = rand() * Math.PI * 2, rr = 0.06 + rand() * 0.12;
      const fx = x + Math.cos(ang) * rr, fz = z + Math.sin(ang) * rr;
      const fy = groundHeight(fx, fz);
      const sg = new THREE.CylinderGeometry(0.008, 0.012, h, 5);
      sg.translate(0, h / 2, 0);
      const m = new THREE.Matrix4().makeTranslation(fx, fy, fz)
        .multiply(new THREE.Matrix4().makeRotationZ((rand() - 0.5) * 0.15));
      sg.applyMatrix4(m);
      leafGeos.push(sg); // 花葶同翠绿叶色
      for (let p = 0; p < 3; p++) {
        const hg = new THREE.SphereGeometry(0.028, 6, 5);
        const hm = new THREE.Matrix4().makeTranslation(
          fx + (rand() - 0.5) * 0.05, fy + h + (p - 1) * 0.035, fz + (rand() - 0.5) * 0.05);
        hg.applyMatrix4(hm);
        headGeos.push(hg);
      }
    }
  }

  // ---------- 芦苇：宽阔水面两侧岸边，浅赭石色叶 ----------
  _reeds(rand) {
    // 找宽阔水面（半宽 > 1.5）
    const spots = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const p = streamCurve.getPointAt(t);
      const q = streamQuery(p.x, p.z);
      if (q.halfW > 1.5) spots.push({ t, p, hw: q.halfW });
    }
    const up = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3(), side = new THREE.Vector3();
    for (let i = 0; i < spots.length; i += 3) {
      const s = spots[i];
      streamCurve.getTangentAt(s.t, tan);
      side.crossVectors(up, tan).normalize();
      for (const sg of [-1, 1]) {           // 两岸
        if (rand() > 0.75) continue;        // 约七成机会成丛
        const off = s.hw + 0.5 + rand() * 0.8;
        const cx = s.p.x + side.x * sg * off + (rand() - 0.5);
        const cz = s.p.z + side.z * sg * off + (rand() - 0.5);
        if (streamQuery(cx, cz).d < s.hw + 0.3) continue;
        this.spawnReedClump(cx, cz, rand);
      }
    }
  }

  /** 生一丛芦苇：几何体以丛心为原点成组（缩放=生长，换材质=枯黄） */
  spawnReedClump(x, z, rand = Math.random) {
    const stemGeos = [], leafGeos = [], plumeGeos = [], loPlumeGeos = [];
    this._reedClump(rand, x, z, stemGeos, leafGeos, plumeGeos, loPlumeGeos);
    const y = groundHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const mk = (geos, mat) => {
      if (!geos.length) return null;
      const g = BufferGeometryUtils.mergeGeometries(geos);
      g.translate(-x, -y, -z);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    const clump = {
      group, x, z,
      stem: mk(stemGeos, reedStemMat()), leaf: mk(leafGeos, reedLeafMat()), plume: mk(plumeGeos, reedPlumeMat(this.plumeLOD)),
      phase: rand() * Math.PI * 2,
    };
    // 苇穗 LOD：近景用蓬松花序，相机 >PLUME_LOD_DIST 回退旧锥台（面数预算）
    if (this.plumeLOD && clump.plume && loPlumeGeos.length) {
      const loGeo = BufferGeometryUtils.mergeGeometries(loPlumeGeos);
      loGeo.translate(-x, -y, -z);
      clump.plumeHi = clump.plume.geometry;
      clump.plumeLo = loGeo;
      const mesh = clump.plume;
      mesh.onBeforeRender = (_renderer, _scene, camera) => {
        _plumeWindU.uTime.value = performance.now() * 0.001; // 驱动穗缘风抖
        if (!camera) return;
        const want = camera.position.distanceTo(group.position) > PLUME_LOD_DIST ? clump.plumeLo : clump.plumeHi;
        if (mesh.geometry !== want) mesh.geometry = want;
      };
    }
    this.scene.add(group);
    this.reedClumps.push(clump);
    return clump;
  }

  removeReedClump(clump) {
    const i = this.reedClumps.indexOf(clump);
    if (i < 0) return;
    this.reedClumps.splice(i, 1);
    this.scene.remove(clump.group);
    clump.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    clump.plumeHi?.dispose();
    clump.plumeLo?.dispose();
  }

  _reedClump(rand, x, z, stemGeos, leafGeos, plumeGeos, loPlumeGeos) {
    const n = 5 + Math.floor(rand() * 4);   // 一丛 5~8 竿
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, rr = rand() * 0.45;
      const x0 = x + Math.cos(a) * rr, z0 = z + Math.sin(a) * rr;
      const y0 = groundHeight(x0, z0) - 0.05;
      const h = 1.7 + rand() * 1.1;
      const m = new THREE.Matrix4().makeTranslation(x0, y0, z0)
        .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
        .multiply(new THREE.Matrix4().makeRotationZ((rand() - 0.5) * 0.16));
      const sg = new THREE.CylinderGeometry(0.012, 0.02, h, 5);
      sg.translate(0, h / 2, 0);
      sg.applyMatrix4(m);
      stemGeos.push(sg);
      // 叶 3~4：狭长披针，浅赭石色，自竿身散出、叶尖垂弧
      const nL = 3 + Math.floor(rand() * 2);
      for (let k = 0; k < nL; k++) {
        const len = 0.6 + rand() * 0.5;
        const droop = 0.5 + rand() * 0.5;
        // 披针叶：真实横截面（中脉脊/叶缘内卷）+ 绕叶轴随机扭转 + 下垂—外翻复合曲线；
        // 变形全在局部空间，随后才 applyMatrix4(lm)，不被竿身旋转污染
        const lg = this._leafGeo(rand, 0.05, len, REED_SEG_W, REED_SEG_L, droop, {
          legacyZ: 0.8, midrib: LEAF_MIDRIB, taper: LEAF_TAPER,
          twist: LEAF_TWIST, sink: 0.30, curl: 0.55,
        });
        const lm = new THREE.Matrix4().copy(m)
          .multiply(new THREE.Matrix4().makeTranslation(0, h * (0.25 + rand() * 0.5), 0))
          .multiply(new THREE.Matrix4().makeRotationY(rand() * Math.PI * 2))
          .multiply(new THREE.Matrix4().makeRotationX(0.5 + rand() * 0.5));
        lg.applyMatrix4(lm);
        leafGeos.push(lg);
      }
      // 穗：顶端苇花（浅棕），约八成竿有穗
      if (rand() < 0.8) {
        if (this.plumeLOD) {
          this._reedPlume(rand, h, m, plumeGeos);     // 蓬松圆锥花序（近景）
          this._reedPlumeLegacy(h, m, loPlumeGeos);   // 旧锥台（远景 LOD 回退）
        } else {
          this._reedPlumeLegacy(h, m, plumeGeos);     // 回滚：旧实心锥台
        }
      }
    }
  }

  /** 程序化蓬松苇穗：主轴 + 黄金角螺旋细枝 + 枝端小穗；sin(πt) 包络成纺锤形，边缘镂空透光 */
  _reedPlume(rand, h, m, geos) {
    const axisH = 0.34;
    const axisY = h + 0.14;            // 主轴中心（底端略插入竿顶，避免接缝）
    const baseY = axisY - axisH / 2;
    const ag = new THREE.CylinderGeometry(0.006, 0.01, axisH, 4); // ① 主轴
    ag.translate(0, axisY, 0);
    ag.applyMatrix4(m);
    geos.push(ag);
    const nB = 36 + Math.floor(rand() * 9); // ② 36~44 根细枝
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const rot = new THREE.Matrix4();
    for (let i = 0; i < nB; i++) {
      const t = (i + 0.5) / nB;
      const len = 0.11 * Math.sin(Math.PI * t) + 0.02; // 纺锤形包络
      const az = i * GOLDEN_ANGLE + (rand() - 0.5) * 0.42; // 黄金角螺旋 + ±12° 偏摆
      const el = (18 + rand() * 12) * Math.PI / 180;       // 上翘 18°~30°
      const yB = baseY + t * axisH;
      dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const bg = new THREE.CylinderGeometry(0.0016, 0.0007, len, 3, 1, true);
      bg.translate(0, len / 2, 0);
      q.setFromUnitVectors(up, dir);
      rot.makeRotationFromQuaternion(q);
      bg.applyMatrix4(rot);
      bg.translate(0, yB, 0);
      bg.applyMatrix4(m);
      geos.push(bg);
      const sg = new THREE.SphereGeometry(0.012, 4, 3); // ③ 枝端小穗鼓包
      sg.translate(dir.x * len, yB + dir.y * len, dir.z * len);
      sg.applyMatrix4(m);
      geos.push(sg);
    }
  }

  /** 旧实心锥台苇穗：回滚分支 / LOD 远景回退用 */
  _reedPlumeLegacy(h, m, geos) {
    const pg = new THREE.CylinderGeometry(0.02, 0.045, 0.32, 6);
    pg.translate(0, h + 0.14, 0);
    pg.applyMatrix4(m);
    geos.push(pg);
  }

  _add(geos, mat, shadow) {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(geos), mat);
    mesh.castShadow = shadow;
    this.scene.add(mesh);
  }
}

// ---------- 材质 ----------
let _calamusLeaf = null;
function calamusLeafMat() {
  if (!_calamusLeaf) {
    _calamusLeaf = new THREE.MeshStandardMaterial({
      color: 0x2f9e63, roughness: 0.65, side: THREE.DoubleSide, // 翠绿
    });
  }
  return _calamusLeaf;
}

let _calamusFlower = null;
function calamusFlowerMat() {
  if (!_calamusFlower) {
    _calamusFlower = new THREE.MeshStandardMaterial({ color: 0xf7f7ee, roughness: 0.6 }); // 白花
  }
  return _calamusFlower;
}

let _reedStem = null;
function reedStemMat() {
  if (!_reedStem) {
    _reedStem = new THREE.MeshStandardMaterial({ color: 0xb08a55, roughness: 0.8 });
  }
  return _reedStem;
}

let _reedLeaf = null;
function reedLeafMat() {
  if (!_reedLeaf) {
    _reedLeaf = new THREE.MeshStandardMaterial({
      color: 0xcfa06b, roughness: 0.85, side: THREE.DoubleSide, // 浅赭石
    });
  }
  return _reedLeaf;
}

let _reedPlumeMatFluffy = null; // 蓬松花序材质（近景：逆光微透 + 风抖）
let _reedPlumeMatLegacy = null; // 旧实心锥台材质（回滚分支）
function reedPlumeMat(fluffy = true) {
  if (!fluffy) {
    if (!_reedPlumeMatLegacy) {
      _reedPlumeMatLegacy = new THREE.MeshStandardMaterial({ color: 0x8a6b42, roughness: 1 }); // 苇穗
    }
    return _reedPlumeMatLegacy;
  }
  if (!_reedPlumeMatFluffy) {
    _reedPlumeMatFluffy = new THREE.MeshStandardMaterial({
      color: 0x8a6b42, roughness: 1,
      transparent: true, opacity: 0.94, depthWrite: true, alphaTest: 0.05, // 逆光透光
    });
    // 风过时穗缘细碎抖动：顶点级高频微扰，按高度加权只作用于上部穗区
    _reedPlumeMatFluffy.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = _plumeWindU.uTime;
      shader.uniforms.uAmp = _plumeWindU.uAmp;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uAmp;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float plumeW = smoothstep(1.1, 2.4, transformed.y);
          float plumePhase = transformed.x * 13.7 + transformed.z * 17.3;
          transformed.x += sin(uTime * 11.0 + plumePhase) * uAmp * plumeW;
          transformed.z += cos(uTime * 8.3 + plumePhase * 1.31) * uAmp * plumeW;
        `);
    };
  }
  return _reedPlumeMatFluffy;
}
