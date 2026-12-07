/**
 * waterfall-ribbons-motion.js — 原版缎带瀑布的动层（「先静后动」拆分）：缎带的滚动条纹材质与时钟。
 * 条纹相位只由 uTime 推（亮带往下走 = 水流）；几何与落点全在静层 waterfall-ribbons-still.js，这里只读不写。
 */
import * as THREE from 'three';

const VERT = /* glsl */`
  attribute float aT;        // 0 = 顶部，1 = 底部
  attribute float aSide;     // -1 / +1，左右边
  varying float vT;
  varying float vSide;
  void main() {
    vT = aT;
    vSide = aSide;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = /* glsl */`
  uniform float uTime;
  uniform vec3  uColor;
  uniform float uOpacity;
  varying float vT;
  varying float vSide;
  void main() {
    // 滚动条纹：相位往上推 → 亮带往下走（水流方向）
    float phase = vT * 7.0 - uTime * 1.6;
    float band = 0.55 + 0.45 * sin(phase * 6.2831);
    // 两侧收边（缎带中间实、边缘透），底部略微张开
    float edge = 1.0 - smoothstep(0.55, 1.0, abs(vSide));
    float a = uOpacity * (0.55 + 0.45 * band) * edge;
    // 顶部一进来就是实心的（从台地边缘翻出来），底部收一点
    a *= mix(0.85, 1.0, smoothstep(0.0, 0.25, vT));
    if (a < 0.02) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

/** 所有缎带共用的一份材质（uTime 从 0 起，update(dt, t) 直接写 t）。 */
export function makeRibbonMaterial(opacity = 0.92) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#f2f7ff') },
      uOpacity: { value: opacity },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** 推进缎带条纹相位：与原版一致，直接把绝对时刻 t 写进 uTime（dt 不用）。 */
export function advanceRibbons(mat, dt, t) { mat.uniforms.uTime.value = t; }
