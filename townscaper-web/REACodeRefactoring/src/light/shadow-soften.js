/**
 * 1305948413872267265 · "I'm exploring cast shadows. They have to be quite subtle and soft to fit the style."
 *
 * 片子里的投影只有"一点点暗"：石板上那团长凳/花台的影子只比周围浅一档，边缘几十像素渐变。
 * 我们这边 `PCFShadowMap + radius 5` 已经把"soft"做到了（见 tests/soft-shadow-browser.cjs），
 * 但"subtle"（暗部幅度）**没有旋钮**：
 *
 *   three r160 没有 `DirectionalLight.shadow.intensity`（那是 r165 才加的），
 *   r160 的 `getShadow()` 只会返回二值/PCF 平均出来的遮挡度（1 = 全亮，0 = 全遮挡），
 *   光循环里直接 `directLight.color *= getShadow(...)`，遮挡度没有强度项可乘。
 *
 * 所以在着色器里自己补一层：把遮挡度朝 1.0 插值
 *
 *   soften = 0 → townSoftenShadow(s) = mix(s, 1, 0) = s      （逐位回到原行为，默认值）
 *   soften = 1 → 恒等于 1                                    （投影完全消失，只留几何明暗）
 *
 * 做法是对 `THREE.ShaderChunk` 打三个幂等补丁（只打一次，全进程一次）：
 *   1. `shadowmap_pars_fragment`：追加 `uniform float uShadowSoften;` 和 `townSoftenShadow()`；
 *   2. `lights_fragment_begin`：把直射光里的 `getShadow(...)` 调用包一层；
 *   3. `shadowmask_pars_fragment`：`getShadowMask()` 的返回值同样过一遍
 *      （水面 `ShadowMaterial` 走的是这一条，这样两条投影路径口径一致）。
 *
 * 关键点：**没接 uniform 的材质拿到 GL 默认值 0**，于是补丁对它们是恒等变换 —— 全局改动但零副作用。
 * 接 uniform 的地方只有 `View` 里真正收阳光投影的两个材质（地形/建筑主材质、水面接影器）。
 */
import * as THREE from 'three';

export const SHADOW_SOFTEN_UNIFORM = 'uShadowSoften';

const HELPER = `
uniform float ${SHADOW_SOFTEN_UNIFORM};
float townSoftenShadow( float s ) { return mix( s, 1.0, ${SHADOW_SOFTEN_UNIFORM} ); }
`;

/** 把光循环里 `getShadow( <map>[ i ], ... )` 的调用包一层（只碰平行光/聚光的名字，点光签名不同）。 */
function wrapShadowCalls(src, mapName) {
  const re = new RegExp('getShadow\\(\\s*' + mapName + '\\[\\s*i\\s*\\][\\s\\S]*?\\)(?=\\s*:\\s*1\\.0)', 'g');
  let n = 0;
  const out = src.replace(re, (m) => { n++; return `townSoftenShadow( ${m} )`; });
  return { out, n };
}

let status = null;

/**
 * 打补丁（幂等）。返回每个 chunk 是否真的改到了 —— 补丁静默失败会变成"死参数"，
 * 历史上有过 `shadow.radius` 在 PCFSoft 下完全无效却一直当成生效的例子，所以这里把命中数记下来。
 */
export function installShadowSoftenChunks() {
  if (status) return status;
  const C = THREE.ShaderChunk;
  const st = { helper: false, lightsBegin: 0, spot: 0, mask: false };

  if (typeof C.shadowmap_pars_fragment === 'string' && !C.shadowmap_pars_fragment.includes('townSoftenShadow')) {
    C.shadowmap_pars_fragment += HELPER;
    st.helper = true;
  }

  const lb = wrapShadowCalls(C.lights_fragment_begin, 'directionalShadowMap');
  if (lb.n > 0) { C.lights_fragment_begin = lb.out; st.lightsBegin = lb.n; }
  const sp = wrapShadowCalls(C.lights_fragment_begin, 'spotShadowMap');
  if (sp.n > 0) { C.lights_fragment_begin = sp.out; st.spot = sp.n; }

  if (typeof C.shadowmask_pars_fragment === 'string' && C.shadowmask_pars_fragment.includes('return shadow;')) {
    C.shadowmask_pars_fragment = C.shadowmask_pars_fragment.replace('return shadow;', 'return townSoftenShadow( shadow );');
    st.mask = true;
  }
  status = st;
  return status;
}

export function shadowSoftenStatus() { return status ?? { helper: false, lightsBegin: 0, spot: 0, mask: false }; }

// 模块一被 import 就打补丁：必须早于任何一个收到阳光投影的材质编译。
installShadowSoftenChunks();

/**
 * 一个共享 uniform + 把它们接进材质的小工具。`uniform` 用普通对象（three 认 `{value}`），
 * 这样 `view.shadowSoften.value = 0.6` 下一帧就生效，不需要重编译。
 */
export class ShadowSoften {
  constructor(value = 0) {
    installShadowSoftenChunks();
    this.uniform = { value };
  }

  get value() { return this.uniform.value; }
  set value(v) { this.uniform.value = Math.max(0, Math.min(1, Number(v) || 0)); }

  /** 把一个材质接到这个 uniform 上（保留它自己的 onBeforeCompile）。 */
  attach(material) {
    const prev = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      if (typeof prev === 'function') prev.call(material, shader, renderer);
      shader.uniforms[SHADOW_SOFTEN_UNIFORM] = this.uniform;
    };
    material.customProgramCacheKey = () => 'town-shadow-soften';
    material.needsUpdate = true;
    return material;
  }
}
