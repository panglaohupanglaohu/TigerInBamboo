/**
 * watervol-motion.js — SDF 叠层浅水的动层（「先静后动」拆分）：每层一份随 uTime 起伏的着色器材质。
 * 阈值噪声摆动（wob）只由时钟推；距离场纹理、共享平面、各层阈值 / 颜色 / 高度都由静层 watervol-still.js 一次建好，这里只读。
 */
import * as THREE from 'three';

/** 第 spec.layer 层的材质：采样静层距离场，阈值 spec.limit 随 uTime 轻微起伏。 */
export function makeVolumeLayerMaterial(kit, spec, uTime) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uSdf: { value: kit.texture }, uTime, uLimit: { value: spec.limit }, uCol: { value: new THREE.Color().fromArray(spec.col) }, uLayer: { value: spec.layer }, uBox: { value: new THREE.Vector4(...kit.box) } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
          uniform sampler2D uSdf; uniform float uTime; uniform float uLimit; uniform vec3 uCol; uniform float uLayer; uniform vec4 uBox;
          varying vec3 vW;
          void main() {
            vec2 uv = (vW.xz - uBox.xy) / uBox.zw;
            vec4 field = texture2D(uSdf, uv);
            if(field.a<0.5)discard;
            float d = field.r * 4.0;                 // 到最近陆地的距离（世界单位）
            float wob = sin(vW.x * 1.7 + uTime * 0.6 + uLayer) * 0.06 + sin(vW.z * 2.3 - uTime * 0.45 + uLayer * 1.3) * 0.05;
            float edge = uLimit + wob;
            if (d <= 0.02 || d > edge) discard;
            float a = 0.2 * (1.0 - smoothstep(edge - 0.25, edge, d));
            float rim = 1.0 - smoothstep(0.0, 0.035, edge - d);           // 每层边缘一道亮线 = "等高线"
            gl_FragColor = vec4(mix(uCol, vec3(1.0), rim * 0.7), max(a, rim * 0.45));
            #include <colorspace_fragment>
          }`,
  });
}
