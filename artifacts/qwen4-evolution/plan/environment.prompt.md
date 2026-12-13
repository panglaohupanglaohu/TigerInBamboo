资产 id: environment
资产: 溪涧环境 —— 地形/山石/溪水/雾/雪/光照
需覆盖维度: model, material, color, motion

输出 JSON 结构：
{"asset":"<id>","name":"<中文名>","summary":"<一句话总评原设计>",
 "issues":[{"id":"<asset>-1","dimension":"model|material|color|skeleton|motion|habit","title":"<缺陷标题>",
   "evidence":{"file":"<相对仓库路径>","function":"<函数/方法名>","quote":"<逐字引用的一小段原代码，≤160字符>"},
   "why_wrong":"<为什么不对：解剖/美术/动画/行为学依据>","goal":"<进化目标>",
   "change":{"file":"<文件>","function":"<函数>","approach":"<具体改法：参数/算法/结构>"},
   "visible_effect":"<进化后在画面中肉眼能看到什么>","priority":1-3,"risk":"<风险与回滚点>"}],
 "first_generation":"<建议第一代先进化哪一条 issue id 及理由>"}
要求：issues 4~7 条，覆盖本资产列出的每个维度至少 1 条；evidence.quote 必须真实存在于给你的代码中。

# 真实源码

### frontend/js/environment.js 第1-330行
// 环境：金笺纸天光、雾气、雪原、溪涧（参考雪舟《四季花鸟图》屏风的水口）、太湖石与落雪
import * as THREE from "../assets/vendor/three/three.module.js";
import * as BufferGeometryUtils from "../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";

// ---------- 确定性随机 ----------
export function makeRandom(seed = 20260718) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------- 地形起伏 ----------
function baseHeight(x, z) {
  return (
    0.45 * Math.sin(x * 0.10) * Math.cos(z * 0.085) +
    0.22 * Math.sin(x * 0.27 + 1.7) * Math.sin(z * 0.23 + 0.6) +
    0.08 * Math.sin(x * 0.9 + z * 0.7)
  );
}

// 溪涧走向：自北向南蜿蜒（取景自雪舟屏风的 S 形水口）
// y = 涧床高程：北高南低，地势随水流逐级跌落
export const STREAM_POINTS = [
  new THREE.Vector3(-7, 1.5, -46),
  new THREE.Vector3(4, 1.0, -30),
  new THREE.Vector3(-4, 0.55, -14),
  new THREE.Vector3(5, 0.1, 1),
  new THREE.Vector3(-3, -0.45, 15),
  new THREE.Vector3(4, -1.0, 31),
  new THREE.Vector3(-5, -1.55, 46),
];
// 各控制点的水面半宽：宽窄相间（窄处流急、宽处流缓）
const STREAM_HALF = [0.9, 1.6, 1.0, 2.0, 0.85, 1.7, 2.3];

export const streamCurve = new THREE.CatmullRomCurve3(STREAM_POINTS, false, "catmullrom", 0.5);

// 预采样用于距离/高程/宽度查询
const STREAM_SAMPLES = streamCurve.getPoints(240);

function halfWidthAt(t) {
  const f = THREE.MathUtils.clamp(t, 0, 1) * (STREAM_HALF.length - 1);
  const i = Math.min(Math.floor(f), STREAM_HALF.length - 2);
  return THREE.MathUtils.lerp(STREAM_HALF[i], STREAM_HALF[i + 1], f - i);
}

/** 最近涧心信息：距离 d、高程 elev、该处半宽 halfW、参数 t */
export function streamQuery(x, z) {
  let min = Infinity, best = 0;
  for (let i = 0; i < STREAM_SAMPLES.length; i++) {
    const p = STREAM_SAMPLES[i];
    const dx = p.x - x, dz = p.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < min) { min = d2; best = i; }
  }
  const t = best / (STREAM_SAMPLES.length - 1);
  const s = STREAM_SAMPLES[best];
  return { d: Math.sqrt(min), elev: s.y, halfW: halfWidthAt(t), t, cx: s.x, cz: s.z };
}

export function distToStream(x, z) {
  return streamQuery(x, z).d;
}

export function groundHeight(x, z) {
  let h = baseHeight(x, z);
  const q = streamQuery(x, z);
  // 河谷缓坡：地势随涧床高程起伏（宽范围、弱牵引）
  const vr = q.halfW + 7;
  if (q.d < vr) {
    const t = 1 - q.d / vr;
    h = THREE.MathUtils.lerp(h, q.elev + 0.35, t * t * 0.55);
  }
  // 河床下切：水线内拉向涧底（强牵引，随水宽变化）
  const edge = q.halfW * 0.9;
  const range = edge + 2.2;
  if (q.d < range) {
    const t = THREE.MathUtils.clamp(1 - (q.d - edge) / 2.2, 0, 1);
    const k = t * t * (3 - 2 * t);
    h = h * (1 - k) + (q.elev - 0.55) * k;
  }
  return h;
}

export function waterLevelAt(x, z) {
  return streamQuery(x, z).elev - 0.12;
}

// 太湖石：瘦、皱、束腰 —— 多频皱褶位移 + 竖向拉伸；顶点色顶深（岩坚）底浅
// opts: stretch 竖向拉伸；flareK/flareFrom 底部外展强度与起点（小石底粗）；
//       waist 束腰内收量；topSoft/flatK 尖峰软封顶（大圆润顶，不刺天）
function taihuGeometry(seed, { stretch = 1.75, flareK = 0.35, flareFrom = 0.6, waist = 0.32, topSoft = 1.25, flatK = 0.35 } = {}) {
  let geo = BufferGeometryUtils.mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    // 皱：多频正弦叠出窝纹（太湖石的"皱"）
    const w =
      0.30 * Math.sin(n.x * 5.3 + seed) * Math.sin(n.y * 4.1 + seed * 1.7) * Math.sin(n.z * 4.7 + seed * 0.6) +
      0.18 * Math.sin(n.x * 11.1 + n.y * 8.3 + seed * 2.1) +
      0.10 * Math.sin(n.z * 17.3 + n.x * 13.7 + seed * 3.7);
    const r = 1 + w;
    // 瘦：竖向拉伸；束腰内收、顶略削、底部外展
    let y = n.y * r * stretch;
    if (y > topSoft) y = topSoft + (y - topSoft) * flatK; // 尖峰软封顶：锐尖压成圆顶
    const waistF = 1 - waist * Math.exp(-((n.y / 0.45) ** 2));
    const topPinch = n.y > 0.55 ? 1 - (n.y - 0.55) * 0.5 : 1;
    const baseFlare = n.y < -flareFrom ? 1 + (-n.y - flareFrom) * flareK : 1;
    const xz = r * waistF * topPinch * baseFlare;
    pos.setXYZ(i, n.x * xz, y, n.z * xz);
  }
  geo.computeVertexNormals();
  // 顶深底浅顶点色（与贴图相乘）
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const colors = new Float32Array(pos.count * 3);
  const dark = new THREE.Color(0x4a3b2a);   // 顶：岩石坚硬处色深
  const light = new THREE.Color(0xe8ddca);  // 近地：色浅
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y);
    c.copy(light).lerp(dark, Math.pow(t, 1.5));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.translate(0, -bb.min.y, 0); // 底面落到 y=0，摆放同竹子
  geo.userData.height = bb.max.y - bb.min.y;
  return geo;
}

// 顺山石面的积雪壳：取顶部朝上的三角面，沿法线微微抬出；覆盖高度随机
function snowCrust(geo, rand) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index;
  const H = geo.userData.height;
  const y0 = H * (0.55 + rand() * 0.2); // 自顶往下 55~75% 起覆，每石不同
  const ok = new Uint8Array(pos.count);
  const verts = pos.array.slice();
  const nors = nor.array;
  for (let i = 0; i < pos.count; i++) {
    if (verts[i * 3 + 1] > y0 && nors[i * 3 + 1] > 0.35) {
      ok[i] = 1;
      verts[i * 3] += nors[i * 3] * 0.035;
      verts[i * 3 + 1] += nors[i * 3 + 1] * 0.035;
      verts[i * 3 + 2] += nors[i * 3 + 2] * 0.035;
    }
  }
  const tris = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
    if (ok[a] && ok[b] && ok[c]) tris.push(a, b, c);
  }
  if (!tris.length) return null;
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  sg.setIndex(tris);
  sg.computeVertexNormals();
  return sg;
}

// ---------- 场景环境 ----------
export class Environment {
  constructor(scene, config, physics = null) {
    this.scene = scene;
    this.config = config;
    this.physics = physics;
    this.time = 0;
    this._footRippleIdx = 0;
    this._buildSkyAndLight();
    this._buildGround();
    this._buildRocks();   // 先立石：溪涧波纹要绕石衍射
    this._buildStream();
    this._buildSnowfall();
    this._buildRain();
  }

  _buildSkyAndLight() {
    const { mist, goldBackground } = this.config.scene;
    // 金笺纸底色（屏风贴金箔的暖调）
    const paper = goldBackground ? new THREE.Color(0xe7d9b4) : new THREE.Color(0xdfe4e6);
    this.scene.background = paper;
    this.scene.fog = new THREE.FogExp2(paper, 0.008 + mist * 0.02);

    // 暖色主光（如晨光透过纸背）+ 冷色天光补
    const sun = new THREE.DirectionalLight(0xffe8c4, 1.9);
    sun.position.set(-24, 30, -14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -45; sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
    sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
    this.sun = sun;

    const skyFill = new THREE.HemisphereLight(0xdde6ea, 0xb9a98a, 0.85);
    this.scene.add(skyFill);
    this.skyFill = skyFill;

    const rim = new THREE.DirectionalLight(0xcfe0e8, 0.5); // 冷轮廓光，拉开雪竹层次
    rim.position.set(20, 12, 24);
    this.scene.add(rim);
    this.rim = rim;
  }

  _buildGround() {
    const RADIUS = 58, SEG = 150;
    const geo = new THREE.PlaneGeometry(RADIUS * 2, RADIUS * 2, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const snow = new THREE.Color(0xf4f6f4);      // 雪面
    const snowShade = new THREE.Color(0xdfe6e8); // 雪阴处微蓝
    const wet = new THREE.Color(0x8d8878);       // 涧边湿土
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = groundHeight(x, z);
      pos.setY(i, h);
      const q = streamQuery(x, z);
      if (q.d < q.halfW + 0.4) {
        c.copy(wet);
      } else {
        const shade = THREE.MathUtils.clamp(0.5 + h * 0.4, 0, 1);
        c.copy(snowShade).lerp(snow, shade);
      }
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  _buildStream() {
    // 沿曲线铺设水面 ribbon：宽度、高程、流速逐段而变
    const N = 200;
    const positions = new Float32Array((N + 1) * 2 * 3);
    const uvs = new Float32Array((N + 1) * 2 * 2);
    const speeds = new Float32Array((N + 1) * 2);
    const indices = [];
    const pt = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const Q = 2.6; // 流量常数：连续方程 v = Q / 宽（窄处快、宽处慢）
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      streamCurve.getPointAt(t, pt);
      streamCurve.getTangentAt(t, tan);
      side.crossVectors(up, tan).normalize();
      const hw = halfWidthAt(t);
      const y = pt.y - 0.12; // 水面随涧床高程跌落
      const v = THREE.MathUtils.clamp(Q / (hw * 1.6), 0.5, 2.6);
      const li = i * 2, ri = i * 2 + 1;
      positions[li * 3] = pt.x + side.x * hw; positions[li * 3 + 1] = y; positions[li * 3 + 2] = pt.z + side.z * hw;
      positions[ri * 3] = pt.x - side.x * hw; positions[ri * 3 + 1] = y; positions[ri * 3 + 2] = pt.z - side.z * hw;
      uvs[li * 2] = 0; uvs[li * 2 + 1] = t * 40;
      uvs[ri * 2] = 1; uvs[ri * 2 + 1] = t * 40;
      speeds[li] = speeds[ri] = v;
      if (i < N) {
        const a = i * 2, b = i * 2 + 1, c2 = i * 2 + 2, d = i * 2 + 3;
        indices.push(a, b, c2, b, d, c2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    geo.setIndex(indices);

    // 涧水：半透明玻璃质 + 菲涅尔反射（随光照/视角）+ 绕石碎波与衍射环
    const rockVecs = (this.streamRocks || []).map((r) => new THREE.Vector4(r.x, r.z, r.r, 0));
    while (rockVecs.length < 16) rockVecs.push(new THREE.Vector4(0, 0, -99, 0));
    this.waterUniforms = {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(1, 1, 1) },        // 昼夜/天气调光（Interactive Engine 写入）
      uSkyRef: { value: new THREE.Color(0.91, 0.86, 0.72) }, // 水面映出的天色
      uSunDir: { value: new THREE.Vector3(-24, 30, -14).normalize() }, // 同主光
      uRocks: { value: rockVecs },
      uWader: { value: new THREE.Vector4(0, 0, 0.55, 0) }, // 涉水者：x,z 位置 / z 半径 / w 强度
      uFootRipples: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }, // per-foot 涟漪池：x,z / z=强度 / w=年龄
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute float aSpeed;
        varying vec2 vUv;
        varying vec3 vWorld;
        varying float vSpeed;
        void main() {
          vUv = uv;
          vSpeed = aSpeed;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform vec3 uTint;
        uniform vec3 uSkyRef;
        uniform vec3 uSunDir;
        uniform vec4 uRocks[16];
        uniform vec4 uWader;
        uniform vec4 uFootRipples[8];
        varying vec2 vUv;
        varying vec3 vWorld;
        varying float vSpeed;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        // 卵石：Worley 细胞，返回石子编号（明暗）与到石缝的距离
        float pebbles(vec2 p, out float edge) {
          vec2 i = floor(p), f = fract(p);
          float d1 = 8.0, d2 = 8.0, id = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y));
            vec2 o = vec2(hash(i + g), hash(i + g + 17.3));
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; id = hash(i + g + 5.1); } else if (d < d2) { d2 = d; }