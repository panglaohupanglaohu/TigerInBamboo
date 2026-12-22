// 红腹锦鸡（Chrysolophus pictus，雄）· 工笔重彩造型
// 修长的雉形：金丝冠后掠、橙底墨纹披肩、翠绿上背、金黄下背、朱红胸腹、石青翼斑、赭黄墨斑长尾。
// 设色取矿物色（朱砂/石青/石绿/藤黄/赭石），外加一圈墨线，与画中水墨虎同一笔意。
// 返回 { group, head, headBone, headGroup, spine, wings, tail, legs, parts, bob, cape, crest, setAgeK }
// bob = 躯干起伏载体（不含双腿）；legs = [hip…]，每个 hip 带 .knee/.foot/.side 与 userData.{restY,seg,side}
import * as THREE from "../../assets/vendor/three/three.module.js";

const C = (h) => new THREE.Color(h);
// 矿物色基准色板（朱砂/石青/石绿/藤黄/赭石 + 墨）——唯一色源。
// 外部羽色（PHEASANT_PLUMAGE / config.pheasant.plumage）只能在此基准上「覆盖」，不再有第二套硬编码色值。
const BASE_PAL = {
  scarlet: C(0xc23a22), deepRed: C(0x9c2a1b), gold: C(0xe2b12c), yellow: C(0xecc94f), cape: C(0xe08a2e),
  ink: C(0x1c1b1f), green: C(0x2a7a52), blue: C(0x2f4f96), rust: C(0x8a5730), buff: C(0xc9a468),
  tailDark: C(0x2c2219), leg: C(0xd3ae4c), beak: C(0xdfcf95), face: C(0xe6c58a), eye: C(0xf0e2a0), vent: C(0xb07a4a),
  // 可被外部羽色覆盖的派生位（默认值与旧 PAL 逐位等价 → 不传 palette 时画面零变化）
  neck: C(0xe08a2e), crest: C(0xecc94f), wing: C(0x8a5730), rump: C(0xe2b12c), capeEdge: C(0x14100c),
};
// 外部羽色键 → 基准色板键（单一映射表：改一处 hex，全身同步变色）
const PAL_MAP = {
  bodyColor: "scarlet", accentColor: "gold", neckColor: "neck", crestColor: "crest",
  wingColor: "wing", tailColor: "tailDark", tailBaseColor: "buff", backColor: "green",
  rumpColor: "rump", wingPatchColor: "blue", capeColor: "cape", capeEdgeColor: "capeEdge",
  legColor: "leg",
};
/** 基准色板 + 覆盖层 → 实例色板（逐键 clone，绝不回写 BASE_PAL） */
function makePal(over = {}) {
  const p = {};
  for (const k in BASE_PAL) p[k] = BASE_PAL[k].clone();
  for (const key in PAL_MAP) {
    const v = over[key];
    if (v != null) p[PAL_MAP[key]] = C(v);
  }
  return p;
}
const sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const _c = new THREE.Color();

// 结构色/绒羽虹彩开关（回滚点）：置 false 时 fillMat/featherMat/iriMat 全部退回旧 MeshStandardMaterial。
const PHEASANT_IRIDESCENCE = true;
let _fill = null, _feather = null, _line = null, _iri = null;
function fillMat() {
  if (_fill) return _fill;
  _fill = PHEASANT_IRIDESCENCE
    ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.0, sheen: 0.7, sheenRoughness: 0.3, sheenColor: new THREE.Color(0xffd9a0), iridescence: 0.6, iridescenceIOR: 1.55, iridescenceThicknessRange: [180, 420] })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 });
  return _fill;
}
function iriMat() {
  if (_iri) return _iri;
  _iri = PHEASANT_IRIDESCENCE
    ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.0, sheen: 0.9, sheenRoughness: 0.25, sheenColor: new THREE.Color(0xffd9a0), iridescence: 1.0, iridescenceIOR: 1.55, iridescenceThicknessRange: [180, 420], polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    : fillMat();
  return _iri;
}
function featherMat() {
  if (_feather) return _feather;
  _feather = PHEASANT_IRIDESCENCE
    ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.0, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffd9a0), iridescence: 0.25, iridescenceIOR: 1.55, iridescenceThicknessRange: [180, 420], side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
  return _feather;
}
function lineMat() {
  if (_line) return _line;
  _line = new THREE.MeshBasicMaterial({ color: BASE_PAL.ink, side: THREE.BackSide, fog: true });
  _line.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  float vd = -(modelViewMatrix * vec4(transformed, 1.0)).z;
  transformed += normalize(normal) * 0.0032 * clamp(vd * 0.10, 0.55, 2.6) * length(modelMatrix[0].xyz);`); };
  _line.customProgramCacheKey = () => "golden-pheasant-line-vd";
  return _line;
}

/** 给几何体逐顶点上色：fn(单位化局部坐标 x,y,z ∈[-1,1], out Color) */
function paint(geo, fn) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, sx = (bb.max.x - bb.min.x) / 2 || 1, sy = (bb.max.y - bb.min.y) / 2 || 1, sz = (bb.max.z - bb.min.z) / 2 || 1;
  const cx = (bb.max.x + bb.min.x) / 2, cy = (bb.max.y + bb.min.y) / 2, cz = (bb.max.z + bb.min.z) / 2;
  const pos = geo.attributes.position, arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    fn((pos.getX(i) - cx) / sx, (pos.getY(i) - cy) / sy, (pos.getZ(i) - cz) / sz, _c);
    arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}
function blob(rx, ry, rz, fn, seg = 18) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  g.scale(rx, ry, rz);
  return paint(g, fn);
}
/** 一片长羽：沿 -Z 伸出，带拱背与下垂弧；fn(t 沿长 0→1, u 跨宽 -1→1, out) */
function feather(len, width, { droop = 0, rise = 0, arch = 0.25, seg = 12, taper = 0.9 } = {}, fn) {
  const g = new THREE.PlaneGeometry(1, 1, 2, seg);
  const pos = g.attributes.position, arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2, t = 0.5 - pos.getY(i);           // u: -1..1, t: 0（羽根）..1（羽尖）
    const w = width * (1 - taper * Math.pow(t, 2.2)) * (0.35 + 0.65 * Math.min(t * 6, 1));
    const x = (u * w) / 2;
    const y = rise * t * len - droop * t * t * len - Math.abs(u) * arch * w * 0.5;
    pos.setXYZ(i, x, y, -t * len);
    fn(t, u, _c); arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}

export function buildGoldenPheasant({ height = 0.42, palette = null, shape = {}, ageK = 1 } = {}) {
  // 单一色板源：palette（PHEASANT_PLUMAGE 或 config.pheasant.plumage 覆盖层）注入基准色板
  const P = makePal(palette || {});
  if (shape.legColor != null) P.leg = C(shape.legColor);
  const group = new THREE.Group();
  const root = new THREE.Group();
  root.scale.setScalar(height / 0.42);
  group.add(root);
  // 躯干起伏载体（bob）：除双腿外的全部上身挂此组 → 步态的上下起伏/左右摆/微俯仰只颠身体，
  // 双腿仍钉在 root 上踏地。旧版无此载体，bird.js 的 _gaitBody 首行即 return，锦鸡走路是平移滑块。
  const bob = new THREE.Group();
  root.add(bob);
  const parts = [];
  const add = (parent, geo, mat = fillMat(), outline = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); parts.push(m);
    if (outline) { const o = new THREE.Mesh(geo, lineMat()); o.userData.isOutline = true; m.add(o); }
    return m;
  };

  // ---------- 躯干：前高后低的长卵形 ----------
  const torso = new THREE.Group();
  torso.position.set(0, 0.205, 0); torso.rotation.x = -0.24;
  bob.add(torso);
  add(torso, blob(0.072, 0.082, 0.158, (x, y, z, c) => {
    c.copy(P.scarlet);
    c.lerp(P.deepRed, sm(0.1, -0.9, y) * 0.5);                   // 腹下偏深
    c.lerp(P.vent, sm(-0.3, -0.95, z) * sm(0.2, -0.6, y));       // 尾下覆羽赭黄
    const top = sm(0.15, 0.55, y);
    c.lerp(P.rump, top * sm(0.25, -0.05, z));                    // 下背至腰：金黄（rumpColor 可覆盖）
    c.lerp(P.green, top * sm(0.12, 0.42, z));                    // 上背：翠绿（backColor 可覆盖）
    c.lerp(P.scarlet, top * sm(-0.62, -0.9, z));                 // 尾上覆羽根部回到朱红
  }, 22), iriMat());

  // ---------- 颈、披肩、头 ----------
  const spine = new THREE.Group(); spine.position.set(0, 0.25, 0.115); bob.add(spine);
  const neckBase = new THREE.Group(); neckBase.rotation.x = 0.42; spine.add(neckBase);
  const neckLower = new THREE.Group(); neckBase.add(neckLower);      // = head（中段颈骨）
  const seg = (parent, r0, r1, len, fn) => {
    const g = new THREE.CylinderGeometry(r1, r0, len, 12, 3); g.translate(0, len / 2, 0);
    return add(parent, paint(g, fn));
  };
  const neckCol = (x, y, z, c) => { c.copy(P.scarlet).lerp(P.neck, sm(0.1, -0.5, z)); };
  seg(neckLower, 0.036, 0.027, 0.072, neckCol);
  const upperBase = new THREE.Group(); upperBase.position.y = 0.068; upperBase.rotation.x = -0.36; neckLower.add(upperBase);
  const neckUpper = new THREE.Group(); upperBase.add(neckUpper);      // = headBone（颈顶骨）
  seg(neckUpper, 0.027, 0.022, 0.056, (x, y, z, c) => { c.copy(P.rust).lerp(P.scarlet, sm(0.2, -0.8, y)).lerp(P.cape, sm(0.1, -0.5, z)); });

  // 披肩：自后枕披下的扇面，橙底、一道道墨色扇贝纹（DISPLAY 警报姿态整体撑开，故需句柄）
  let cape = null;
  {
    const A = 2.05, ROWS = 12, COLS = 16, verts = [], cols = [], idx = [];
    for (let r = 0; r <= ROWS; r++) {
      const v = r / ROWS, rad = 0.026 + 0.05 * Math.pow(v, 0.8), y = 0.062 - v * 0.098, back = -0.004 - 0.022 * v;
      for (let q = 0; q <= COLS; q++) {
        const a = -A + (2 * A * q) / COLS;                         // 以 -Z（脑后）为中心张开
        const scallop = 1 + 0.03 * Math.cos(a * 9) * v;
        verts.push(Math.sin(a) * rad * scallop, y, -Math.cos(a) * rad * scallop + back);
        const band = (v * 5.2 + 0.08 * Math.cos(a * 9)) % 1;
        _c.copy(P.cape).lerp(P.gold, 0.25 * (1 - v));
        if (band > 0.74 && v > 0.08) _c.copy(P.capeEdge);
        cols.push(_c.r, _c.g, _c.b);
      }
    }
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      const a = r * (COLS + 1) + q, b = a + COLS + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.setIndex(idx); g.computeVertexNormals();
    cape = add(neckUpper, g, featherMat(), false);
  }

  const headBase = new THREE.Group(); headBase.position.y = 0.056; headBase.rotation.x = -0.06; neckUpper.add(headBase);
  const headGroup = new THREE.Group(); headBase.add(headGroup);
  const skull = add(headGroup, blob(0.027, 0.0255, 0.033, (x, y, z, c) => {
    c.copy(P.face);
    c.lerp(P.rust, sm(-0.1, -0.8, y) * sm(0.6, -0.4, z));        // 喉、耳后锈红
    c.lerp(P.gold, sm(0.25, 0.7, y));                            // 顶冠金黄
  }, 16));
  skull.position.set(0, 0.012, 0.01);
  const beak = new THREE.ConeGeometry(0.0095, 0.03, 8); beak.rotateX(Math.PI / 2 + 0.18);
  add(headGroup, paint(beak, (x, y, z, c) => c.copy(P.beak))).position.set(0, 0.006, 0.05);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 10, 8), new THREE.MeshStandardMaterial({ color: P.eye, roughness: 0.3 }));
    eye.position.set(s * 0.0215, 0.016, 0.024); headGroup.add(eye); parts.push(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 8, 6), new THREE.MeshBasicMaterial({ color: P.ink }));
    pupil.position.set(s * 0.0262, 0.016, 0.0255); headGroup.add(pupil);
  }
  // 金丝冠：自额顶向后披拂的丝状长羽，不是竖起的刺；片数由 shape.crestCount 真正驱动
  const crest = new THREE.Group(); headGroup.add(crest);
  const CREST_N = Math.max(1, Math.round(shape.crestCount ?? 7));
  const cMid = (CREST_N - 1) / 2;
  for (let i = 0; i < CREST_N; i++) {
    const s = cMid > 0 ? (i - cMid) / cMid : 0;                  // -1..1（N=7 时与旧 (i-3)/3 逐点等价）
    const len = 0.078 - Math.abs(s) * 0.02 + (i % 2) * 0.008;
    const g = feather(len, 0.011, { droop: 0.55, rise: 0.22, arch: 0.5, seg: 6, taper: 0.8 }, (t, u, c) => c.copy(P.gold).lerp(P.crest, t));
    const m = add(crest, g, featherMat(), false);
    m.position.set(s * 0.012, 0.034 - Math.abs(s) * 0.004, 0.012);
    m.rotation.y = s * 0.3;
  }

  // ---------- 双翼：收拢贴身；pivot.rotation.z = side·θ 展开扑扇 ----------
  const wings = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.064, 0.238, 0.06); bob.add(pivot);
    const folded = add(pivot, blob(0.016, 0.05, 0.112, (x, y, z, c) => {
      c.copy(P.wing);
      c.lerp(P.blue, sm(0.25, 0.6, z) * sm(-0.5, 0.2, y));       // 肩部石青翼斑（wingPatchColor）
      c.lerp(P.tailDark, sm(-0.2, -0.85, z));                    // 飞羽梢墨褐
      if (z < -0.1 && Math.abs(((z * 5.5) % 1 + 1) % 1 - 0.5) < 0.12) c.lerp(P.buff, 0.75); // 飞羽浅色羽缘
    }, 14), iriMat());
    folded.position.set(side * 0.006, -0.036, -0.075); folded.rotation.x = -0.22;
    // 展翼时才现出的飞羽扇面：肩→肘→腕 三段串联（三段零位位移互相抵消，与旧版「翼片直挂 pivot」逐位等价）
    const elbow = new THREE.Group(); elbow.position.set(0, -0.004, -0.06); pivot.add(elbow);
    const wrist = new THREE.Group(); wrist.position.set(0, 0, -0.06); elbow.add(wrist);
    const fan = new THREE.Group(); fan.position.set(0, 0.004, 0.12); wrist.add(fan);
    const fanFeathers = [];
    for (let i = 0; i < 7; i++) {
      const g = feather(0.2 - i * 0.012, 0.05, { arch: 0.15, seg: 5, taper: 0.55 }, (t, u, c) => {
        c.copy(P.wing).lerp(P.tailDark, sm(0.35, 1, t)); if (((t * 6) % 1) < 0.18) c.lerp(P.buff, 0.7);
      });
      g.rotateX(-Math.PI / 2);                                    // 羽尖朝 -Y（收拢时下垂，展开时外指）
      const fp = new THREE.Group(); fp.position.set(0, -0.02, 0.03 - i * 0.03); fan.add(fp);
      const m = add(fp, g, featherMat(), false);
      m.rotation.x = -0.12 + i * 0.06;
      fanFeathers.push({ pivot: fp, mesh: m, base: -0.12 + i * 0.06, k: i / 6 });
    }
    fan.scale.set(1, 0.001, 1); fan.visible = false;
    folded.onBeforeRender = () => {
      const open = Math.min(Math.abs(pivot.rotation.z) / 1.1, 1);
      fan.visible = open > 0.06; fan.scale.y = Math.max(open, 0.001);
    };
    // pivot 即 shoulder 别名（旧代码只写 pivot.rotation.z 也不会炸）；elbow/wrist 为二段关节
    wings.push({ pivot, side, mesh: folded, shoulder: pivot, elbow, wrist, fan, fanFeathers });
  }

  // ---------- 长尾：中央一对最长，两侧渐短，赭黄地墨斑 ----------
  const tailBase = new THREE.Group(); tailBase.position.set(0, 0.2, -0.145); tailBase.rotation.x = 0.1; bob.add(tailBase);
  const tail = new THREE.Group(); tailBase.add(tail);
  const tailCol = (t, u, c) => {
    c.copy(P.buff).lerp(P.rust, 0.25 + 0.3 * t);
    const bar = (t * 15 + Math.abs(u) * 0.9) % 1;                 // 人字形墨斑
    if (bar < 0.4 && t > 0.03) c.lerp(P.tailDark, 0.88);
    if (Math.abs(u) < 0.14) c.lerp(P.tailDark, 0.5);              // 羽轴
  };
  // 尾羽扇面：片数/长度/宽度全部由 shape 驱动（tailCount / tailLen / tailW），不再硬编码 TAIL 表。
  // 参数化后与旧表逐点对照（N=9、tailLen=0.64、tailW=0.034）：
  //   u=0/0.5/1/1.5/2 → len 0.640/0.587/0.510/0.419/0.320（旧 0.64/0.60/0.50/0.40/0.30）
  //                     yaw 0/0.030/0.086/0.161/0.260（旧 0/0.02/0.09/0.17/0.26），形态等价。
  const TAIL_N = Math.max(3, Math.round(shape.tailCount ?? 9));
  const TAIL_LEN = shape.tailLen ?? 0.64;
  const TAIL_W = shape.tailW ?? 0.034;
  const tMid = (TAIL_N - 1) / 2;
  const tailFeathers = [];   // 每片尾羽独立 pivot：可绕 Y 扇开、绕 X 上翘（pheasant-4）
  for (let i = 0; i < TAIL_N; i++) {
    const q = tMid > 0 ? (i - tMid) / tMid : 0;                   // -1 左外 .. 0 中央 .. 1 右外
    const s = q === 0 ? 0 : Math.sign(q);
    const u = Math.abs(q) * 2, f = u / 2;                         // 0 中央 → 2 最外（与旧表 k 同标度）
    const len = TAIL_LEN * (1 - 0.5 * Math.pow(f, 1.3));
    const yaw = 0.26 * Math.pow(f, 1.6);
    // 位置/基础旋转全部下移到独立 pivot，mesh 归零 → 零位与旧版「整块刚性尾」逐位等价
    const pivot = new THREE.Group();
    pivot.position.set(s * u * 0.008, -0.01 * u, 0);
    pivot.rotation.y = s * yaw; pivot.rotation.z = s * u * 0.12;
    tail.add(pivot);
    const m = add(pivot, feather(len, TAIL_W * (1 - 0.18 * f), { droop: 0.2 + u * 0.03, rise: 0.16, arch: 0.55, seg: 16, taper: 0.85 }, tailCol), featherMat(), false);
    tailFeathers.push({ pivot, mesh: m, side: s, k: f, baseYaw: s * yaw });
  }
  // 尾上覆羽：朱红细长，披在尾根两侧
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    const m = add(tail, feather(0.17 - k * 0.025, 0.014, { droop: 0.35, rise: 0.12, arch: 0.4, seg: 6, taper: 0.9 }, (t, u, c) => c.copy(P.scarlet).lerp(P.cape, t * 0.5)), featherMat(), false);
    m.position.set(s * (0.022 + k * 0.01), 0.012 - k * 0.006, 0.03); m.rotation.y = s * (0.22 + k * 0.16);
  }

  // ---------- 双腿：hip → knee → foot 三段骨（供 bird.js _gaitLegs 迈步 + 贴地 IK） ----------
  // 旧版整条腿是一根焊死的 Group（无 knee/foot/side/userData.seg）→ bird.js 的 _legRig 恒为 false，
  // 步态相位再对脚也纹丝不动。现拆三段并回填 IK 所需元数据；总长 0.137 与旧版整根胫长一致，脚掌落点不变。
  const legs = [];
  const legM = new THREE.MeshStandardMaterial({ color: P.leg, roughness: 0.6 });
  const THIGH = 0.068, SHIN = 0.069;
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.034, 0.142, -0.012); root.add(hip);
    add(hip, blob(0.024, 0.036, 0.03, (x, y, z, c) => c.copy(P.scarlet).lerp(P.rust, sm(0.3, -0.8, y)), 10)).position.y = 0.012; // 腿羽
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0058, THIGH, 6), legM);
    thigh.position.y = -THIGH / 2; thigh.castShadow = true; hip.add(thigh); parts.push(thigh);
    const knee = new THREE.Group(); knee.position.y = -THIGH; hip.add(knee);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0062, SHIN, 6), legM);
    shin.position.y = -SHIN / 2; shin.castShadow = true; knee.add(shin); parts.push(shin);
    const foot = new THREE.Group(); foot.position.y = -SHIN; knee.add(foot);
    for (const [a, l] of [[0, 0.04], [0.55, 0.034], [-0.55, 0.034], [Math.PI, 0.02]]) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.004, l, 5), legM);
      toe.rotation.set(Math.PI / 2 - 0.12, 0, 0); toe.position.set(0, 0, l / 2);
      const tp = new THREE.Group(); tp.rotation.y = a; foot.add(tp); tp.add(toe);
    }
    // _gaitLegs 所需元数据：side（对角步态相位差 π）、restY（髋静止高）、seg（两段腿长 → 解析脚掌位置）
    hip.side = side; hip.knee = knee; hip.foot = foot;
    hip.userData.side = side; hip.userData.restY = 0.142; hip.userData.seg = [THIGH, SHIN];
    legs.push(hip);
  }

  // 异速生长句柄：ageK 只改「比例」（尾羽抽长 / 披肩撑开 / 冠羽收敛）；ageK=1 时逐位等于基准，零变化
  const setAgeK = (a) => {
    const k = THREE.MathUtils.clamp(a ?? 1, 0.12, 1);
    tail.scale.setScalar(0.6 + 0.4 * k);
    if (cape) cape.scale.setScalar(0.7 + 0.3 * k);
    if (crest) crest.scale.setScalar(0.75 + 0.25 * k);
  };
  setAgeK(ageK);

  return { group, head: neckLower, headBone: neckUpper, headGroup, spine, wings, tail, legs, parts, bob, cape, crest, setAgeK,
    tailFeathers, wingJoints: wings.map((w) => ({ shoulder: w.pivot, elbow: w.elbow, wrist: w.wrist })) };
}
