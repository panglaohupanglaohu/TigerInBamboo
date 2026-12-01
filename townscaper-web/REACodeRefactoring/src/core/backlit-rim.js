/**
 * backlit-rim.js —（第 58 批 c1，实跑验证）原版 REACode engine/backlit.js 移植：逆光时的反向外壳描边。
 *
 * 1751945034851570056「Some nice new highlights when the island is backlit. Achieved by simply adding another
 * inverted mesh outline layer that shows up when looking into the sun. And masked by shadows, of course.」
 *
 * 做法（与原版逐字一致）：复用源网格的几何，顶点沿法线外扩 uWidth，只画背面（BackSide）+ 加色混合、不写深度；
 * 深度测试把外壳挡得只剩剪影一圈。片元里三项相乘：
 *   intoSun = smoothstep(bias, 1, −v·s)   相机正对太阳（v 是表面→相机，所以"迎着太阳" = v 与 s 反向）
 *   away    = 1 − smoothstep(−0.55, 0.25, n·s)   只有背光面出边
 *   graze   = (1 − |n·v|)^2.2               掠射角最强
 * rim ≤ 0.002 丢弃；输出 colour·strength·rim。
 * 与原版差异：R 约定颜色不做 sRGB→线性（new THREE.Color(hex)）；阴影遮罩同原版，只靠深度测试（原版注明的已知缺口）。
 * world/outline.js 的 OutlineLayers 是屏幕定宽的另一种描边，这里不替换它，只并列导出 createBacklitRim。
 */
import * as THREE from 'three';

/** 原版常量（MEASURED / 原版默认）。 */
export const BACKLIT = Object.freeze({ colour: '#ffd9a8', width: 0.035, strength: 2.1, bias: 0.42, sunDir: [0.5, 0.7, 0.5], awayLo: -0.55, awayHi: 0.25, grazePow: 2.2, discard: 0.002, renderOrder: 3 });

const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * 片元着色器的 JS 镜像（node 可测）：n 世界法线、v 表面→相机、s 太阳方向，均为 [x,y,z]。
 * @returns {{intoSun, away, graze, rim}}  rim ≤ discard 时着色器丢弃该片元
 */
export function backlitRimTerm(n, v, s, { bias = BACKLIT.bias } = {}) {
  n = norm(n); v = norm(v); s = norm(s);
  const intoSun = ss(bias, 1, -dot(v, s));
  const away = 1 - ss(BACKLIT.awayLo, BACKLIT.awayHi, dot(n, s));
  const graze = Math.pow(1 - Math.abs(dot(n, v)), BACKLIT.grazePow);
  return { intoSun, away, graze, rim: intoSun * away * graze };
}

export const BACKLIT_VERT = /* glsl */ `
  uniform float uWidth;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    // 沿顶点法线外扩：外壳必须在表面外侧
    vec3 p = position + normal * uWidth;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

export const BACKLIT_FRAG = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uColour;
  uniform float uStrength;
  uniform float uBias;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(vViewDir);
    vec3 s = normalize(uSun);
    // 迎着太阳看：v 与 s 反向（原版第一版符号写反，边永远不出现）
    float intoSun = smoothstep(uBias, 1.0, -dot(v, s));
    // 只有背光面出边（smoothstep 要求 edge0 < edge1，所以写成 1 − smoothstep）
    float away = 1.0 - smoothstep(-0.55, 0.25, dot(n, s));
    // 掠射角最强
    float graze = pow(1.0 - abs(dot(n, v)), 2.2);
    float rim = intoSun * away * graze;
    if (rim <= 0.002) discard;
    gl_FragColor = vec4(uColour * uStrength * rim, rim);
    #include <colorspace_fragment>
  }`;

/**
 * 给 sourceMesh 加一层逆光外壳。返回 { mesh, setSun, setStrength, dispose }（mesh 由调用方 add 到场景）。
 */
export function createBacklitRim(sourceMesh, {
  colour = BACKLIT.colour, width = BACKLIT.width, strength = BACKLIT.strength,
  sunDir = new THREE.Vector3(...BACKLIT.sunDir), convertSRGB = false,
} = {}) {
  const col = new THREE.Color(colour);
  if (convertSRGB) col.convertSRGBToLinear();
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: {
      uSun: { value: sunDir.clone().normalize() },
      uColour: { value: col },
      uWidth: { value: width },
      uStrength: { value: strength },
      uBias: { value: BACKLIT.bias },
    },
    vertexShader: BACKLIT_VERT, fragmentShader: BACKLIT_FRAG,
  });
  const mesh = new THREE.Mesh(sourceMesh.geometry, material);
  mesh.renderOrder = BACKLIT.renderOrder;
  mesh.frustumCulled = false;
  mesh.userData.isBacklitRim = true;
  return {
    mesh,
    setSun(dir) { material.uniforms.uSun.value.copy(dir).normalize(); },
    setStrength(v) { material.uniforms.uStrength.value = v; },
    dispose() { mesh.parent?.remove(mesh); material.dispose(); },
  };
}
