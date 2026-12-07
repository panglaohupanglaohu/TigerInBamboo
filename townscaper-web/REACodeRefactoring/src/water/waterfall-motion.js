/**
 * waterfall-motion.js — 瀑布的动层（「先静后动」拆分）：水帘与脚口沫带的着色器材质。
 * 两者共用调用方传入的 uTime（同一对象）——帘面下移亮度波、沫带脉动都只由时钟驱动；几何由静层 waterfall-still.js 一次建好，这里不读写。
 */
import * as THREE from 'three';

/** 水帘材质：圆头细腰轮廓 + 细竖纹 + 随 uTime 下移的亮度波。 */
export function makeCurtainMaterial(uTime) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: /* glsl */ `
        attribute vec2 aUv;          // x = 沿边（世界单位），y = 离顶部的距离（世界单位）
        attribute float aH;          // 这一道的总高度
        attribute float aX;          // 横坐标 [-1,1]：0 = 帘中线，±1 = 帘的边缘（轮廓遮罩用）
        varying vec2 vUv; varying float vH; varying float vX;
        void main() { vUv = aUv; vH = aH; vX = aX; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv; varying float vH; varying float vX;
        float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
        // 轮廓（归一化半宽）：t<HEAD 走圆头，往下细腰，脚口微微张开接沫带
        float halfW(float t) {
          float head = 0.74 * sqrt(max(0.0, 1.0 - pow((0.14 - t) / 0.14, 2.0)));
          if (t < 0.14) return head;
          return mix(0.74, 0.96, smoothstep(0.88, 1.0, t));
        }
        void main() {
          float t = vUv.y / max(vH, 0.01);                  // 0 顶 … 1 底
          float prof = halfW(t), ax = abs(vX);
          float mask = 1.0 - smoothstep(prof - 0.16, prof, ax);   // 边缘 16% 内软收
          if (mask <= 0.004) discard;
          // 片内这一档看不到「一格格」的条纹（旧版按列取整，26 列在斜视下贴成棋盘格）：
          // 改成只沿 x 的细竖纹 + 一个很慢的下移亮度波，振幅都在 5–6%，不产生块状
          float fine = 0.5 + 0.5 * sin(vUv.x * 140.0);   // 140 周期：真实页面放大后也不会到奈奎斯特成摩尔纹
          float flow = 0.5 + 0.5 * sin(vUv.y * 5.0 - uTime * 2.4 + vX * 3.0);
          float streak = 0.03 * fine + 0.04 * flow;
          vec3 water = mix(vec3(0.62, 0.84, 0.90), vec3(1.0), clamp(t * 0.85 + streak, 0.0, 1.0));
          float a = mix(0.78, 0.95, t) * (0.97 + 0.03 * fine) * mask;
          gl_FragColor = vec4(water, a);
          #include <colorspace_fragment>
        }`,
  });
}

/** 脚口白沫带材质：外沿碎边 + 随 uTime 的脉动。 */
export function makeFoamMaterial(uTime) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    // 贴在海面上的横向带：绕序朝下是常态（从 +Y 看是背面），必须双面，否则整条沫带被剔掉
    side: THREE.DoubleSide,
    uniforms: { uTime },
    vertexShader: /* glsl */ `
        attribute vec2 aUv; varying vec2 vUv;
        void main() { vUv = aUv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
        uniform float uTime; varying vec2 vUv;
        float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
        void main() {
          // vUv.y: 0 = 贴墙根，1 = 往海面一侧的最外沿；vUv.x: -1…1 沿边
          if (abs(vUv.x) > 1.0 || vUv.y > 1.0 || vUv.y < -0.15) discard;
          float ragged = 0.55 + 0.32 * h(vUv.x * 7.0 + 1.7) + 0.10 * h(vUv.x * 23.0);   // 外沿碎
          float along = 1.0 - smoothstep(0.80, 1.0, abs(vUv.x));                        // 沿边两端收
          float band = (1.0 - smoothstep(ragged - 0.30, ragged, vUv.y)) * along;
          float pulse = 0.68 + 0.32 * sin(uTime * 5.0 + vUv.x * 6.0);
          gl_FragColor = vec4(vec3(1.0), band * pulse * (0.55 + 0.40 * (1.0 - clamp(vUv.y, 0.0, 1.0))));
          #include <colorspace_fragment>
        }`,
  });
}
