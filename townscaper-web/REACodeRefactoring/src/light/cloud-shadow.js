import * as THREE from 'three';
import {cloudDrift,cloudWindBob} from '../core/cloud-motion.js';
import {CLOUD_DECK_LAYERS} from '../core/cloud-depth.js';
// 第 59 批：层模糊按原版 LAYERS blur（26/17/11 ↔ CLOUD_DECK_LAYERS blur 2.6/1.7/1.1）随云高分段线性取值，
// 归一到近层 blur×高 = 旧口径 c.y（近层边宽不变），远/近比从 1.92 → ≈ 原版 2.36。CPU 与 GLSL 同一张表。
const DECK_BY_H=[...CLOUD_DECK_LAYERS].sort((a,b)=>a.height-b.height),NEAR_K=DECK_BY_H[0].height/DECK_BY_H[0].blur;
export function cloudLayerBlur(y){const L=DECK_BY_H;if(y<=L[0].height)return L[0].blur*NEAR_K*y/L[0].height;
 for(let i=1;i<L.length;i++)if(y<=L[i].height){const t=(y-L[i-1].height)/(L[i].height-L[i-1].height);return(L[i-1].blur+(L[i].blur-L[i-1].blur)*t)*NEAR_K;}
 return L[L.length-1].blur*NEAR_K;}
const f=(x)=>x.toFixed(4);
const BLUR_GLSL=`float cloudLayerBlur(float y){
 ${DECK_BY_H.map((L,i)=>i===0?`if(y<=${f(L.height)})return ${f(L.blur*NEAR_K)}*y/${f(L.height)};`:`if(y<=${f(L.height)})return mix(${f(DECK_BY_H[i-1].blur*NEAR_K)},${f(L.blur*NEAR_K)},(y-${f(DECK_BY_H[i-1].height)})/${f(L.height-DECK_BY_H[i-1].height)});`).join('\n ')}
 return ${f(DECK_BY_H[DECK_BY_H.length-1].blur*NEAR_K)};
}`;
// Fixed first-view silhouette projected in world XZ. Uses the live atlas and
// instance anchors, never camera orientation. Not volumetric cloud scattering.
export const CLOUD_SHADOW_GLSL=`
uniform sampler2D uCloudAtlas;
uniform vec4 uCloudRect;
uniform vec4 uCloudPuffs[64];
uniform int uCloudCount;
uniform float uCloudStrength;
uniform vec3 uCloudSun;
uniform vec4 uCloudPuffsFar[24];
uniform int uCloudCountFar;
uniform float uCloudFarRatio;
uniform float uCloudPenumbra;
uniform float uCloudBlurY;
// 第 58 批 terra（1243228419162341379 "Some moody clouds"，原版 clouddeck LAYERS blur 26/17/11 —「模糊 ∝ 深度」）：
// 半影 = 云层自身模糊（∝ 云高）+ 沿阳光射线的扩散（∝ 云到接收面的距离）。两者都为 0 时保持旧的固定 ramp。
${BLUR_GLSL}
float cloudEdge(float a,float c0,float c1,vec4 c,float d){
 if(uCloudPenumbra<=0. && uCloudBlurY<=0.) return smoothstep(c0,c1,a);
 float m=.5*(c0+c1),h=clamp((uCloudBlurY*cloudLayerBlur(c.y)+uCloudPenumbra*d)/c.w*3.4,.03,m);
 return smoothstep(m-h,m+h,a);
}
float cloudShadowTone(vec3 p){
 if(uCloudStrength<=0. || uCloudSun.y<=.001) return 1.;
 float cover=0.;
 for(int i=0;i<64;i++){
  if(i>=uCloudCount)break;
  vec4 c=uCloudPuffs[i];
  if(c.y<=p.y || c.w<=0.)continue;
  vec2 hit=p.xz+uCloudSun.xz*((c.y-p.y)/uCloudSun.y);
  vec2 uv=(hit-c.xz)/c.w+.5;
  if(uv.x<=0. || uv.y<=0. || uv.x>=1. || uv.y>=1.)continue;
  float a=texture2D(uCloudAtlas,uCloudRect.xy+uv*uCloudRect.zw).a;
  cover=max(cover,cloudEdge(a,.05,.55,c,(c.y-p.y)/uCloudSun.y));
 }
 // 远层（deck 第 0 层）：更高更远 → 影子更淡、边更散（宽 ramp + 单独弱档），与近/中层相乘独立退化。
 float farCover=0.;
 for(int i=0;i<24;i++){
  if(i>=uCloudCountFar)break;
  vec4 c=uCloudPuffsFar[i];
  if(c.y<=p.y || c.w<=0.)continue;
  vec2 hit=p.xz+uCloudSun.xz*((c.y-p.y)/uCloudSun.y);
  vec2 uv=(hit-c.xz)/c.w+.5;
  if(uv.x<=0. || uv.y<=0. || uv.x>=1. || uv.y>=1.)continue;
  float a=texture2D(uCloudAtlas,uCloudRect.xy+uv*uCloudRect.zw).a;
  farCover=max(farCover,cloudEdge(a,.02,.92,c,(c.y-p.y)/uCloudSun.y));
 }
 return (1.-uCloudStrength*cover)*(1.-uCloudStrength*uCloudFarRatio*farCover);
}`;
export class CloudShadow {
  constructor(view){
  this.view=view;this.enabled=false;this.strength=.35;
  this.farRatio=.42;   // 远层单独弱档（近/中层 0.35 → 远层 ≈0.147），云越高影子越淡
  this.uniforms={uCloudAtlas:{value:null},uCloudRect:{value:new THREE.Vector4()},uCloudPuffs:{value:Array.from({length:64},()=>new THREE.Vector4())},uCloudCount:{value:0},uCloudStrength:{value:0},uCloudSun:{value:new THREE.Vector3()},
   uCloudPuffsFar:{value:Array.from({length:24},()=>new THREE.Vector4())},uCloudCountFar:{value:0},uCloudFarRatio:{value:this.farRatio},
   uCloudPenumbra:{value:0},uCloudBlurY:{value:0}};
  this.penumbra=0;this.blurY=0;   // 0 = 旧的固定轮廓；clouddeck 层打开时改写
  this.matrix=new THREE.Matrix4();this.center=new THREE.Vector3();this.scale=new THREE.Vector3();
 }
 setEnabled(on){if(typeof on!=='boolean')throw new TypeError('cloud shadow toggle');this.enabled=on;this.update();}
 update(){
  const v=this.view,f=v.vegetation?.cloudField,u=this.uniforms;
  let visible=!!f;for(let node=f?.mesh;node;node=node.parent)visible=visible&&node.visible;
  u.uCloudStrength.value=this.enabled&&visible?this.strength:0;
  u.uCloudPenumbra.value=this.penumbra;u.uCloudBlurY.value=this.blurY;
  u.uCloudCount.value=0;u.uCloudCountFar.value=0;if(!f)return;
  u.uCloudAtlas.value=f.material.uniforms.uTex.value;
  u.uCloudRect.value.copy(f.material.uniforms.uFrames.value[0]);
  u.uCloudSun.value.copy(v.sunDir);
  if(!u.uCloudStrength.value)return;
  f.mesh.updateWorldMatrix(true,false);
  const count=Math.min(64,f.mesh.count),time=v.waterUniforms.uTime.value;
  // 顶点着色器同款位移：cd = mix(1,max(1,aCloudDepth),uCloudParallax)，漂移与风起伏同除 cd
  const par=f.material.uniforms.uCloudParallax?.value??0,amt=f.material.uniforms.uWindAmt?.value??0;
  for(let i=0;i<count;i++){
   f.mesh.getMatrixAt(i,this.matrix);this.matrix.premultiply(f.mesh.matrixWorld);
   this.center.copy(f.material.uniforms.uCenter.value).applyMatrix4(this.matrix);
   const e=this.matrix.elements,cd=1+par*Math.max(0,(f.depth?.getX(i)??1)-1);
   this.center.x+=cloudDrift(time,f.yaw.getX(i))/cd;
   const[bobX,bobY,bobZ]=cloudWindBob(time,e[12],e[14],amt);
   this.center.x+=bobX/cd;this.center.y+=bobY/cd;this.center.z+=bobZ/cd;
   this.scale.setFromMatrixScale(this.matrix);
   u.uCloudPuffs.value[i].set(this.center.x,this.center.y,this.center.z,f.material.uniforms.uSize.value*this.scale.x);
  }
  u.uCloudCount.value=count;
 }
}

const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/** 程序化椭圆软斑图集（与 cloud-deck-layer 的 64² 图同式，不量化）：a = 1 − r²。 */
export const ellipseAlpha=(u,v)=>{const x=u*2-1,y=v*2-1,q=x*x+y*y;return q<1?1-q:0;};
/** CLOUD_SHADOW_GLSL cloudShadowTone 的逐行 CPU 镜像（node 测试用；图集取 ellipseAlpha）。
 * s = { puffs:[[x,y,z,w]], far:[[x,y,z,w]], strength, farRatio, sun:[x,y,z], penumbra, blurY } */
export function cloudShadowToneCPU(s,p,alpha=ellipseAlpha){
 const{puffs=[],far=[],strength=0,farRatio=.42,sun,penumbra=0,blurY=0}=s;
 if(strength<=0||sun[1]<=.001)return 1;
 const edge=(a,c0,c1,c,d)=>{if(penumbra<=0&&blurY<=0)return smooth(c0,c1,a);const m=.5*(c0+c1),h=Math.min(m,Math.max(.03,(blurY*cloudLayerBlur(c[1])+penumbra*d)/c[3]*3.4));return smooth(m-h,m+h,a);};
 const cov=(list,c0,c1)=>{let cv=0;for(const c of list){if(c[1]<=p[1]||c[3]<=0)continue;const d=(c[1]-p[1])/sun[1],hx=p[0]+sun[0]*d,hz=p[2]+sun[2]*d,u=(hx-c[0])/c[3]+.5,v=(hz-c[2])/c[3]+.5;if(u<=0||v<=0||u>=1||v>=1)continue;cv=Math.max(cv,edge(alpha(u,v),c0,c1,c,d));}return cv;};
 return(1-strength*cov(puffs,.05,.55))*(1-strength*farRatio*cov(far,.02,.92));
}
