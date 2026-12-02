/**
 * core/render-mode.js — "texture-only / light-only" 两档的**共享 uniform**。
 *
 * 依据：1313841094069817344（268 帧，r369/r370/r372 逐帧核过）
 *   f0150–0162 / f0208–0219：整岛切白模 —— 不只是主网格，**墙根灌木、长椅、栏杆、塔顶灯室、
 *     旗杆彩旗都一起变米白**，水面与航迹白沫不变色（水本来就不是顶点色的东西）。
 *   f0043–0059 / f0170–0177：texture-only —— 只留 albedo，投影与明暗消失，固有色全保留（灌木仍绿）。
 *
 * 为什么要共享：颜色散在四处（材质色、instanceColor、顶点色、自写 shader）。
 *   本仓惯例是「每层各写一份 material.color」—— r369 用探针证伪过，那对绘制像素零作用。
 *   所以这里只有**一对 uniform 对象**，谁要跟档就把对象塞进自己的着色器；写值只写一次。
 * 口径 225：先问颜色在哪（材质 / 实例属性 / 自写 shader），再决定挂哪一档。
 */
import * as THREE from 'three';

export const RENDER_MODE = { white: { value: 0 }, albedo: { value: 0 } };
// 与主网格 lightonly 的材质色 0xf2efe8 同一档（242/239/232），白模三处要能对上，不能各白各的
export const WHITE_RGB = [0.949, 0.937, 0.910];
const WHITE_GLSL = 'vec3(0.949,0.937,0.910)';

export function setRenderMode(mode) {
  RENDER_MODE.white.value = mode === 'white' ? 1 : 0;
  RENDER_MODE.albedo.value = mode === 'albedo' ? 1 : 0;
  return mode ?? null;
}
export const renderModeState = () => ({ white: !!RENDER_MODE.white.value, albedo: !!RENDER_MODE.albedo.value });

/**
 * 给 three 内置材质（Lambert / Standard / Basic / Phong）挂两档。
 * 不复制材质、不改 color —— 只往 fragment 里插两条：
 *   白模：`color_fragment` 之后把 diffuseColor 压成米白（顶点色/贴图/实例色全被覆盖）；
 *   直出：`opaque_fragment` 之前令 outgoingLight = diffuseColor（跳过所有光照项，含投影）。
 * 已有 onBeforeCompile 的材质会被**链式调用**（decor 的旗面、电线都自己打了补丁）。
 */
export function attachRenderMode(mat, { white = true, albedo = true } = {}) {
  if (!mat || mat.userData?.renderModeAttached) return mat;
  // ShaderMaterial 的 fragment 由模块自己写，走 attachShaderRenderMode
  if (mat.isShaderMaterial) return mat;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = function (shader, renderer) {
    prev?.call(this, shader, renderer);
    shader.uniforms.uWhiteModel = RENDER_MODE.white;
    shader.uniforms.uAlbedoOnly = RENDER_MODE.albedo;
    let f = shader.fragmentShader;
    if (!f.includes('uniform float uWhiteModel')) {
      f = f.replace('#include <common>', '#include <common>\nuniform float uWhiteModel;\nuniform float uAlbedoOnly;');
    }
    if (white && f.includes('#include <color_fragment>')) {
      f = f.replace('#include <color_fragment>',
        `#include <color_fragment>\nif (uWhiteModel > 0.5) diffuseColor.rgb = ${WHITE_GLSL};`);
    }
    if (albedo && f.includes('#include <opaque_fragment>')) {
      f = f.replace('#include <opaque_fragment>',
        'if (uAlbedoOnly > 0.5) outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>');
    }
    shader.fragmentShader = f;
  };
  mat.userData = { ...(mat.userData || {}), renderModeAttached: true };
  mat.needsUpdate = true;
  return mat;
}

/**
 * 自写 ShaderMaterial：由调用方在自己的 fragment 里写
 *   `c = mix(c, ${WHITE_GLSL}, uWhiteModel);`
 * 这里只负责把两个 uniform 对象挂上去（对象共享，改动即时可见）。
 */
export function attachShaderRenderMode(shaderMat) {
  if (!shaderMat || !shaderMat.uniforms) return shaderMat;
  shaderMat.uniforms.uWhiteModel = RENDER_MODE.white;
  shaderMat.uniforms.uAlbedoOnly = RENDER_MODE.albedo;
  return shaderMat;
}
