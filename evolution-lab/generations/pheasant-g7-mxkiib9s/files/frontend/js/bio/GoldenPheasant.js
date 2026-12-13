// 红腹锦鸡（Chrysolophus pictus，雄）· 工笔重彩造型
// 修长的雉形：金丝冠后掠、橙底墨纹披肩、翠绿上背、金黄下背、朱红胸腹、石青翼斑、赭黄墨斑长尾。
// 设色取矿物色（朱砂/石青/石绿/藤黄/赭石），外加一圈墨线，与画中水墨虎同一笔意。
// 返回结构与 AvianBodyBuilder 一致：{ group, head, headBone, headGroup, spine, wings, tail, legs, parts }
// legs：三段腿骨语义 [{hip,knee,foot,side}]——数组元素本身即 hip 组（仍兼容「元素是 Object3D」的旧用法），
//   另挂 .knee/.foot/.side 与 userData.{seg,reach,restY}，供行为层做交替迈步与贴地 IK。
// bob：除双腿外的躯干组（胸腹/颈/翼/尾），供行为层做步态起伏；双腿留在 root 上保持踏地。
import * as THREE from "../../assets/vendor/three/three.module.js";

const C = (h) => new THREE.Color(h);
const PAL = {
  scarlet: C(0xc23a22), deepRed: C(0x9c2a1b), gold: C(0xe2b12c), yellow: C(0xecc94f), cape: C(0xe08a2e),
  ink: C(0x1c1b1f), green: C(0x2a7a52), blue: C(0x2f4f96), rust: C(0x8a5730), buff: C(0xc9a468),
  tailDark: C(0x2c2219), leg: C(0xd3ae4c), beak: C(0xdfcf95), face: C(0xe6c58a), eye: C(0xf0e2a0), vent: C(0xb07a4a),
};
const sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const _c = new THREE.Color();

// ---------- 异速生长（allometric growth）----------
// 雉类幼雏与成鸟绝非等比缩放：亚成体头大眼大（头身比大）、尾羽极短（成鸟尾长近体长 3 倍）、
// 橙底披肩要到换羽期才像折扇一样张开、冠羽短秃、跗跖偏短。
// ageK（0=雏/亚成，1=成鸟）驱动下列非线性比例；AGE_ALLOMETRY=false 即一键回滚为旧版等比缩放。
export const AGE_ALLOMETRY = true;
const AGE = {
  tailMin: 0.30, tailPow: 1.7,  // 尾羽：锦鸡最强特征，最后才抽长（幂曲线 → 前期几乎不动，末段爆发）
  headMin: 1.30,                // 头/眼：雏体头身比大
  capeMin: 0.35, capeA: 0.45,   // 披肩半径：smoothstep(0.45,1) 之后才撑开
  crestMin: 0.40,               // 冠羽
  legMin: 0.75,                 // 腿长
  tailWidthKeep: 0.55,          // 尾羽缩短时保留的横向宽度（短而阔的雏尾，而非细针）
};
const CAPE_ANCHOR_Y = 0.062, CAPE_ANCHOR_Z = -0.004; // 披肩扇面顶点（后枕）＝缩放支点
const mix = (p, q, t) => p + (q - p) * t;
/** ageK → 各部位比例系数（纯函数；行为层可逐帧调用实时改比例，无需重建几何） */
export function pheasantAgeRatios(ageK = 1) {
  const a = AGE_ALLOMETRY ? Math.min(Math.max(ageK, 0), 1) : 1;
  return {
    ageK: a,
    tail: mix(AGE.tailMin, 1, Math.pow(a, AGE.tailPow)),
    head: mix(AGE.headMin, 1, a),
    cape: mix(AGE.capeMin, 1, sm(AGE.capeA, 1, a)),
    crest: mix(AGE.crestMin, 1, a),
    leg: mix(AGE.legMin, 1, a),
  };
}

// ---------- 材质世代开关（回滚点）----------
// IRIDESCENT_PLUMAGE = true：结构虹彩羽色（MeshPhysicalMaterial + iridescence/sheen）+
//   屏幕空间近似恒定宽度的工笔墨线（hi-quality 世代，语义对应 config.pheasant.hiQuality）。
// 置 false：一键回滚旧版 MeshStandardMaterial 哑光羽色与对象空间常量描边（低端机降级/回归对照），
//   结构色覆层 mesh 亦不再创建。
export const IRIDESCENT_PLUMAGE = true;
// 墨线基准半宽（世界单位）：屏幕空间补偿的基准，视距≈10m 处即旧版观感宽度
const INK_LINE_WIDTH = 0.0032;

let _fill = null, _feather = null, _line = null, _iri = null;

function fillMat() {
  if (_fill) return _fill;
  if (!IRIDESCENT_PLUMAGE) {
    _fill = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness:0.02 });
    return _fill;
  }
  // 结构色载体：sheen 给羽面一层暖色掠射亮晕；iridescence 让羽色随视角做薄膜干涉偏移（绿→铜→紫）
  _fill = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.0,
    sheen: 0.7,
    sheenRoughness: 0.3,
    sheenColor: new THREE.Color(0xffd9a0),
    iridescence: 0.6,
    iridescenceIOR: 1.55,
    iridescenceThicknessRange: [180, 420],
  });
  return _fill;
}

/** 结构色区覆层材质：iridescence 拉满。其强度无法由 vertexColors 驱动，故配独立几何 + 顶点 alpha 遮罩 */
function iriMat() {
  if (!IRIDESCENT_PLUMAGE) return fillMat();
  if (_iri) return _iri;
  _iri = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.0,
    iridescence: 1.0,
    iridescenceIOR: 1.55,
    iridescenceThicknessRange: [180, 420],
    sheen: 0.35,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xcfe8ff),
    transparent: true,     // 顶点 alpha 作区域遮罩，边界柔和过渡
    depthWrite: false,
    polygonOffset: true,   // 覆层虽略放大，仍以防 z-fighting 兜底
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return _iri;
}

function featherMat() {
  if (_feather) return _feather;
  if (!IRIDESCENT_PLUMAGE) {
    _feather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
    return _feather;
  }
  // 绒羽（披肩金丝绒羽/冠丝/尾羽）：sheen 模拟羽小支掠射亮晕，逆光下现一圈绒边；低粗糙度保留丝光
  _feather = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.0,
    side: THREE.DoubleSide,
    sheen: 1.0,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(0xffe6b8),
  });
  return _feather;
}

function lineMat() {
  if (_line) return _line;
  _line = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide, fog: true });
  if (IRIDESCENT_PLUMAGE) {
    // 屏幕空间近似恒定宽度：
    //  · gpVd = 视空间深度（片元到相机距离），偏移随其线性放大 → 抵消透视收缩，远近墨线同粗；
    //  · 再除以对象世界缩放 length(modelMatrix[0].xyz) → 抵消 group.scale/sizeK，雏鸟墨线不再细到消失。
    _line.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n" +
        "float gpVd = max( -( modelViewMatrix * vec4( transformed, 1.0 ) ).z, 0.0 );\n" +
        "float gpScale = max( length( modelMatrix[ 0 ].xyz ), 0.0001 );\n" +
        "transformed += normalize( normal ) * ( " + INK_LINE_WIDTH + " * clamp( gpVd * 0.10, 0.55, 2.6 ) ) / gpScale;"
      );
    };
    _line.customProgramCacheKey = () => "golden-pheasant-line-ss";
  } else {
    _line.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normalize(normal) * 0.0032;"); };
    _line.customProgramCacheKey = () => "golden-pheasant-line";
  }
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
/** 带区域遮罩的逐顶点上色：fn(单位化局部坐标 x,y,z ∈[-1,1], out Color) → alpha∈[0,1]；写入 RGBA 顶点色（结构色覆层用） */
function paintMasked(geo, fn) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const sx = (bb.max.x - bb.min.x) / 2 || 1, sy = (bb.max.y - bb.min.y) / 2 || 1, sz = (bb.max.z - bb.min.z) / 2 || 1;
  const cx = (bb.max.x + bb.min.x) / 2, cy = (bb.max.y + bb.min.y) / 2, cz = (bb.max.z + bb.min.z) / 2;
  const pos = geo.attributes.position;
  const arr = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const a = fn((pos.getX(i) - cx) / sx, (pos.getY(i) - cy) / sy, (pos.getZ(i) - cz) / sz, _c);
    arr[i * 4] = _c.r; arr[i * 4 + 1] = _c.g; arr[i * 4 + 2] = _c.b;
    arr[i * 4 + 3] = a == null ? 1 : Math.min(Math.max(a, 0), 1);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 4));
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

export function buildGoldenPheasant({ height = 0.42, ageK = 1 } = {}) {
  const group = new THREE.Group();
  const root = new THREE.Group();
  root.scale.setScalar(height / 0.42);
  group.add(root);
  // 步态起伏载体：除双腿外的全部躯体（胸腹/颈/翼/尾）钉进 bob 组。
  // 双腿留在 root 上保持踏地，bob 组单独做上下起伏 + 左右摆 + 微俯仰，
  // 于是「身体一颠一颠」而「脚掌不离地」——这是行走观感的关键分离。
  // bob 组自身不带任何变换，故未驱动时世界坐标与旧版逐点一致（回滚零副作用）。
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
    c.copy(PAL.scarlet);
    c.lerp(PAL.deepRed, sm(0.1, -0.9, y) * 0.5);                 // 腹下偏深
    c.lerp(PAL.vent, sm(-0.3, -0.95, z) * sm(0.2, -0.6, y));     // 尾下覆羽赭黄
    const top = sm(0.15, 0.55, y);
    c.lerp(PAL.gold, top * sm(0.25, -0.05, z));                  // 下背至腰：金黄
    c.lerp(PAL.green, top * sm(0.12, 0.42, z));                  // 上背：翠绿
    c.lerp(PAL.scarlet, top * sm(-0.62, -0.9, z));               // 尾上覆羽根部回到朱红
  }, 22));
  // 结构色覆层（虹彩）：上背翠绿 → 腰际金属绿金。iridescence 强度无法由 vertexColors 驱动，
  // 故另建一张略放大（×1.015）的同形卵面，用顶点 alpha 做区域遮罩，polygonOffset 防 z-fighting。
  if (IRIDESCENT_PLUMAGE) {
    const iriGeo = new THREE.SphereGeometry(1, 22, 15);
    iriGeo.scale(0.072 * 1.015, 0.082 * 1.015, 0.158 * 1.015);
    paintMasked(iriGeo, (x, y, z, c) => {
      const top = sm(0.10, 0.48, y);
      const along = sm(-0.9, -0.5, z) * (1 - sm(0.6, 0.95, z));
      c.copy(PAL.green).lerp(PAL.gold, sm(0.3, -0.3, z));
      return top * along;
    });
    const iri = new THREE.Mesh(iriGeo, iriMat());
    iri.castShadow = false;
    torso.add(iri);
    parts.push(iri);
  }

  // ---------- 颈、披肩、头 ----------
  const spine = new THREE.Group(); spine.position.set(0, 0.25, 0.115); bob.add(spine);
  const neckBase = new THREE.Group(); neckBase.rotation.x = 0.42; spine.add(neckBase);
  const neckLower = new THREE.Group(); neckBase.add(neckLower);      // = head（中段颈骨）
  const seg = (parent, r0, r1, len, fn) => {
    const g = new THREE.CylinderGeometry(r1, r0, len, 12, 3); g.translate(0, len / 2, 0);
    return add(parent, paint(g, fn));
  };
  const neckCol = (x, y, z, c) => { c.copy(PAL.scarlet).lerp(PAL.cape, sm(0.1, -0.5, z)); };
  seg(neckLower, 0.036, 0.027, 0.072, neckCol);
  const upperBase = new THREE.Group(); upperBase.position.y = 0.068; upperBase.rotation.x = -0.36; neckLower.add(upperBase);
  const neckUpper = new THREE.Group(); upperBase.add(neckUpper);      // = headBone（颈顶骨）
  seg(neckUpper, 0.027, 0.022, 0.056, (x, y, z, c) => { c.copy(PAL.rust).lerp(PAL.scarlet, sm(0.2, -0.8, y)).lerp(PAL.cape, sm(0.1, -0.5, z)); });

  // 披肩：自后枕披下的扇面，橙底、一道道墨色扇贝纹
  // 独立 cape 组，支点钉在扇面顶点（后枕）：ageK 小时整片向枕部收拢成一小撮绒羽，
  // 成长时以枕部为轴径向撑开——「折扇撑开」的折扇轴就在这里。
  // 顶点 y/z 已减去支点偏移，故 capeK=1 时世界坐标与旧版逐点一致。
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, CAPE_ANCHOR_Y, CAPE_ANCHOR_Z);
  neckUpper.add(capeGroup);
  {
    const A = 2.05, ROWS = 12, COLS = 16, verts = [], cols = [], idx = [];
    for (let r = 0; r <= ROWS; r++) {
      const v = r / ROWS, rad = 0.026 + 0.05 * Math.pow(v, 0.8), y = -v * 0.098, back = -0.022 * v;
      for (let q = 0; q <= COLS; q++) {
        const a = -A + (2 * A * q) / COLS;                         // 以 -Z（脑后）为中心张开
        const scallop = 1 + 0.03 * Math.cos(a * 9) * v;
        verts.push(Math.sin(a) * rad * scallop, y, -Math.cos(a) * rad * scallop + back);
        const band = (v * 5.2 + 0.08 * Math.cos(a * 9)) % 1;
        _c.copy(PAL.cape).lerp(PAL.gold, 0.25 * (1 - v));
        if (band > 0.74 && v > 0.08) _c.copy(PAL.ink);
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
    add(capeGroup, g, featherMat(), false);
  }

  const headBase = new THREE.Group(); headBase.position.y = 0.056; headBase.rotation.x = -0.06; neckUpper.add(headBase);
  const headGroup = new THREE.Group(); headBase.add(headGroup);
  const skull = add(headGroup, blob(0.027, 0.0255, 0.033, (x, y, z, c) => {
    c.copy(PAL.face);
    c.lerp(PAL.rust, sm(-0.1, -0.8, y) * sm(0.6, -0.4, z));      // 喉、耳后锈红
    c.lerp(PAL.gold, sm(0.25, 0.7, y));                          // 顶冠金黄
  }, 16));
  skull.position.set(0, 0.012, 0.01);
  const beak = new THREE.ConeGeometry(0.0095, 0.03, 8); beak.rotateX(Math.PI / 2 + 0.18);
  add(headGroup, paint(beak, (x, y, z, c) => c.copy(PAL.beak))).position.set(0, 0.006, 0.05);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 10, 8), new THREE.MeshStandardMaterial({ color: PAL.eye, roughness: 0.3 }));
    eye.position.set(s * 0.0215, 0.016, 0.024); headGroup.add(eye); parts.push(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 8, 6), new THREE.MeshBasicMaterial({ color: PAL.ink }));
    pupil.position.set(s * 0.0262, 0.016, 0.0255); headGroup.add(pupil);
  }
  // 金丝冠：自额顶向后披拂的丝状长羽，不是竖起的刺
  // 独立 crest 组（支点钉在额顶）：雏期冠羽短秃成小揪，随成长抽长披拂
  const crest = new THREE.Group();
  crest.position.set(0, 0.034, 0.012);
  headGroup.add(crest);
  for (let i = 0; i < 7; i++) {
    const s = (i - 3) / 3, len = 0.078 - Math.abs(s) * 0.02 + (i % 2) * 0.008;
    const g = feather(len, 0.011, { droop: 0.55, rise: 0.22, arch: 0.5, seg: 6, taper: 0.8 }, (t, u, c) => c.copy(PAL.gold).lerp(PAL.yellow, t));
    const m = add(crest, g, featherMat(), false);
    m.position.set(s * 0.012, -Math.abs(s) * 0.004, 0);
    m.rotation.y = s * 0.3;
  }

  // ---------- 双翼：收拢贴身；pivot.rotation.z = side·θ 展开扑扇 ----------
  const wings = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.064, 0.238, 0.06); bob.add(pivot);
    const folded = add(pivot, blob(0.016, 0.05, 0.112, (x, y, z, c) => {
      c.copy(PAL.rust);
      c.lerp(PAL.blue, sm(0.25, 0.6, z) * sm(-0.5, 0.2, y));     // 肩部石青翼斑
      c.lerp(PAL.tailDark, sm(-0.2, -0.85, z));                  // 飞羽梢墨褐
      if (z < -0.1 && Math.abs(((z * 5.5) % 1 + 1) % 1 - 0.5) < 0.12) c.lerp(PAL.buff, 0.75); // 飞羽浅色羽缘
    }, 14));
    folded.position.set(side * 0.006, -0.036, -0.075); folded.rotation.x = -0.22;
    // 钴蓝肩斑结构色覆层：与躯干覆层同法（顶点 alpha 遮罩 + 满虹彩），钉在折翼局部坐标随扑翼运动
    if (IRIDESCENT_PLUMAGE) {
      const wGeo = new THREE.SphereGeometry(1, 14, 10);
      wGeo.scale(0.016 * 1.02, 0.05 * 1.02, 0.112 * 1.02);
      paintMasked(wGeo, (x, y, z, c) => {
        c.copy(PAL.blue).lerp(PAL.rust, 0.3 * sm(0.1, -0.5, y));
        return sm(0.18, 0.62, z) * sm(-0.6, 0.28, y);
      });
      const wIri = new THREE.Mesh(wGeo, iriMat());
      wIri.castShadow = false;
      folded.add(wIri);
      parts.push(wIri);
    }
    // 展翼时才现出的飞羽扇面
    const fan = new THREE.Group(); pivot.add(fan);
    for (let i = 0; i < 7; i++) {
      const g = feather(0.2 - i * 0.012, 0.05, { arch: 0.15, seg: 5, taper: 0.55 }, (t, u, c) => {
        c.copy(PAL.rust).lerp(PAL.tailDark, sm(0.35, 1, t)); if (((t * 6) % 1) < 0.18) c.lerp(PAL.buff, 0.7);
      });
      g.rotateX(-Math.PI / 2);                                    // 羽尖朝 -Y（收拢时下垂，展开时外指）
      const m = add(fan, g, featherMat(), false);
      m.position.set(0, -0.02, 0.03 - i * 0.03); m.rotation.x = -0.12 + i * 0.06;
    }
    fan.scale.set(1, 0.001, 1); fan.visible = false;
    folded.onBeforeRender = () => {
      const open = Math.min(Math.abs(pivot.rotation.z) / 1.1, 1);
      fan.visible = open > 0.06; fan.scale.y = Math.max(open, 0.001);
    };
    wings.push({ pivot, side, mesh: folded });
  }

  // ---------- 长尾：中央一对最长，两侧渐短，赭黄地墨斑 ----------
  const tailBase = new THREE.Group(); tailBase.position.set(0, 0.2, -0.145); tailBase.rotation.x = 0.1; bob.add(tailBase);
  const tail = new THREE.Group(); tailBase.add(tail);
  const tailCol = (t, u, c) => {
    c.copy(PAL.buff).lerp(PAL.rust, 0.25 + 0.3 * t);
    const bar = (t * 15 + Math.abs(u) * 0.9) % 1;                 // 人字形墨斑
    if (bar < 0.4 && t > 0.03) c.lerp(PAL.tailDark, 0.88);
    if (Math.abs(u) < 0.14) c.lerp(PAL.tailDark, 0.5);            // 羽轴
  };
  const TAIL = [[0, 0.64, 0, 0], [0.5, 0.6, 0.02, -0.004], [1, 0.5, 0.09, -0.01], [1.5, 0.4, 0.17, -0.016], [2, 0.3, 0.26, -0.02]];
  for (const [k, len, yaw, y] of TAIL) for (const s of k === 0 ? [0] : [-1, 1]) {
    const m = add(tail, feather(len, 0.034 - k * 0.003, { droop: 0.2 + k * 0.03, rise: 0.16, arch: 0.55, seg: 16, taper: 0.85 }, tailCol), featherMat(), false);
    m.position.set(s * k * 0.008, y, 0); m.rotation.y = s * yaw; m.rotation.z = s * k * 0.12;
  }
  // 尾上覆羽：朱红细长，披在尾根两侧
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    const m = add(tail, feather(0.17 - k * 0.025, 0.014, { droop: 0.35, rise: 0.12, arch: 0.4, seg: 6, taper: 0.9 }, (t, u, c) => c.copy(PAL.scarlet).lerp(PAL.cape, t * 0.5)), featherMat(), false);
    m.position.set(s * (0.022 + k * 0.01), 0.012 - k * 0.006, 0.03); m.rotation.y = s * (0.22 + k * 0.16);
  }

  // ---------- 双腿：hip（大腿羽 + 股）→ knee（跗跖关节）→ foot（趾）----------
  // 旧版单段跗跖（0.136，y -0.002→-0.138）按原锥度拆成 股 0.07 + 跗跖 0.068 两段，
  // 半径 0.0052→0.0057→0.0062 线性插值，趾位 -0.137→-0.138（差 1mm，肉眼无差）；
  // 静止姿态与旧版一致，但从此有了可被行为层驱动的髋/膝/足三级变换链。
  const legs = [];
  const legM = new THREE.MeshStandardMaterial({ color: PAL.leg, roughness: 0.6 });
  const THIGH = 0.07, TARSUS = 0.068;
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.034, 0.142, -0.012); root.add(hip);
    add(hip, blob(0.024, 0.036, 0.03, (x, y, z, c) => c.copy(PAL.scarlet).lerp(PAL.rust, sm(0.3, -0.8, y)), 10)).position.y = 0.012; // 腿羽
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0057, THIGH, 6), legM);
    upper.position.y = -THIGH / 2; upper.castShadow = true; hip.add(upper); parts.push(upper);
    const knee = new THREE.Group(); knee.position.y = -THIGH; hip.add(knee);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.0057, 0.0062, TARSUS, 6), legM);
    lower.position.y = -TARSUS / 2; lower.castShadow = true; knee.add(lower); parts.push(lower);
    const foot = new THREE.Group(); foot.position.y = -TARSUS; knee.add(foot);
    for (const [a, l] of [[0, 0.04], [0.55, 0.034], [-0.55, 0.034], [Math.PI, 0.02]]) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.004, l, 5), legM);
      toe.rotation.set(Math.PI / 2 - 0.12, 0, 0); toe.position.set(0, 0, l / 2);
      const tp = new THREE.Group(); tp.rotation.y = a; tp.add(toe); foot.add(tp);
    }
    hip.knee = knee; hip.foot = foot; hip.side = side;
    hip.userData.seg = [THIGH, TARSUS];   // 两段骨长（未缩放）：行为层解析脚掌位置做贴地 IK 用
    hip.userData.reach = THIGH + TARSUS;
    hip.userData.restY = 0.142;           // 基准髋高（applyAge 会按腿长补偿后覆写）
    legs.push(hip);
  }

  // ---------- 异速生长比例层 ----------
  // 只改子组缩放/支点，绝不重建几何：ageK 逐帧推进也几乎零开销。
  // ageK=1（或 AGE_ALLOMETRY=false）时全部系数恒为 1，造型与旧版逐点一致。
  const applyAge = (kk) => {
    const r = pheasantAgeRatios(kk);
    headGroup.scale.setScalar(r.head);   // 头/眼/喙整体（头身比：雏大成小）
    crest.scale.setScalar(r.crest);      // 金丝冠：以额顶为轴抽长
    capeGroup.scale.setScalar(r.cape);   // 披肩：以后枕为轴径向撑开（折扇）
    const tw = mix(AGE.tailWidthKeep, 1, r.tail);
    tail.scale.set(tw, tw, r.tail);      // 长尾：沿 -Z 抽长，横向略保留（短而阔的雏尾）
    for (const leg of legs) {
      leg.scale.setScalar(r.leg);
      const y = 0.142 - (1 - r.leg) * 0.137; // 补偿腿长，使跗跖始终踏在地面上
      leg.position.y = y;
      leg.userData.restY = y;   // 行为层贴地 IK 的基准髋高（步态补偿在此之上叠加）
    }
    return r;
  };
  applyAge(ageK);

  return { group, head: neckLower, headBone: neckUpper, headGroup, spine, wings, tail, legs, parts,
    crest, cape: capeGroup, bob, setAgeK: applyAge };
}
