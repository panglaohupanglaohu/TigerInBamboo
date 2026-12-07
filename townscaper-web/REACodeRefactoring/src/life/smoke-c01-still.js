/**
 * smoke-c01-still.js — C01 外挂近似层的静层（「先静后动」拆分，见 STILL-MOTION.md 第③节）。
 * 薄雾卡的单位方片与软圆卡着色器（无时间量；alpha 由逐实例属性 aA 给出）。动层 smoke-c01-motion.js 在共享本方片缓冲的包装几何上挂 aA、
 * 包 smoke.update 逐实例改缩放并铺薄雾卡；来历与三条规则见合成器 smoke-c01.js。
 */
import * as THREE from 'three';

export const N = 240;

/** 冻结套件 { geometry, material }：薄雾卡方片与它的软圆卡材质（renderOrder 5 的那一层）。 */
export function buildSmokeShapeKit() {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `attribute float aA; varying float vA; varying vec2 vUv;
      void main(){ vA = aA; vUv = uv; vec3 c = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float s = length(instanceMatrix[0].xyz);
        vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        gl_Position = projectionMatrix * viewMatrix * vec4(c + (r * position.x + u * position.y) * s, 1.); }`,
    fragmentShader: /* glsl */ `varying float vA; varying vec2 vUv;
      void main(){ float r = length(vUv - .5) * 2.; float a = vA * exp(-3.2 * r * r) * (1. - smoothstep(.85, 1., r));
        gl_FragColor = vec4(vec3(.16, .16, .18), a);
        #include <colorspace_fragment>
      }`,
  });
  return Object.freeze({ geometry, material });
}
