import * as T from "../../assets/vendor/three/three.module.js";
import {groundHeight,makeRandom} from "../environment.js";
import {batch,joint} from "./model.js";

const V=T.Vector3;
const petalMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,emissive:0xffe7cd,emissiveIntensity:.38,side:T.DoubleSide});
const budMat=new T.MeshLambertMaterial({vertexColors:true});

// Local metre coordinates, +Z toward the viewer. Carry the heavy limb right
// over the roots, then let the fine sprays return left across the opening.

// PLUM_SNOW_COVER = false → 老梅不覆积雪（回滚）。
// PLUM_SNOW_COVER = true  → 老梅枝干朝上面按世界法线 + 噪声覆断续“枝头积雪”；只改老梅自己克隆的树皮材质着色，
//                            不动几何、栖位与梅花。
const PLUM_SNOW_COVER = true;
function plumSnowBark(barkMat){
 if(!PLUM_SNOW_COVER) return barkMat;
 const m=barkMat.clone();
 const prev=barkMat.onBeforeCompile;
 m.customProgramCacheKey=()=>'plum-bark-snow1';
 m.onBeforeCompile=(shader,renderer)=>{
  if(prev) prev.call(m,shader,renderer);
  shader.vertexShader="varying vec3 vSnowW; varying vec3 vSnowN;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvSnowW=(modelMatrix*vec4(transformed,1.)).xyz;\nvSnowN=normalize(mat3(modelMatrix)*objectNormal);");
  shader.fragmentShader="varying vec3 vSnowW; varying vec3 vSnowN;\n"+`
 float snowHash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
 float snowNoise3(vec3 p){
   vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(mix(snowHash3(i),snowHash3(i+vec3(1,0,0)),f.x),mix(snowHash3(i+vec3(0,1,0)),snowHash3(i+vec3(1,1,0)),f.x),f.y),
              mix(mix(snowHash3(i+vec3(0,0,1)),snowHash3(i+vec3(1,0,1)),f.x),mix(snowHash3(i+vec3(0,1,1)),snowHash3(i+vec3(1,1,1)),f.x),f.y),f.z);
 }
 float snowFbm(vec3 p){ return .55*snowNoise3(p)+.30*snowNoise3(p*2.13+7.1)+.15*snowNoise3(p*4.37+3.3); }
`+"\n"+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
{
   float upS=smoothstep(.05,.68,vSnowN.y);
   // 沿枝方向拉长的噪声 → 断续的枝头积雪，而不是均匀白管
   float bandS=snowFbm(vSnowW*vec3(2.2,4.6,2.2)+vec3(3.3,1.1,6.2));
   float brkS=snowNoise3(vSnowW*11.);
   float coverS=upS*smoothstep(.36,.58,bandS*.74+brkS*.26);
   coverS*=.78+.22*brkS;
   vec3 snowC=mix(vec3(.69,.74,.80),vec3(.905,.925,.95),smoothstep(.15,.85,vSnowN.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,snowC,clamp(coverS,0.,.9));
  }
  `);
 };
 return m;
}

export function oldPlum(root,index,barkMat){
 barkMat=plumSnowBark(barkMat);
 const random=makeRandom(7201+index);
 const sign=index%2?-1:1;
 const w=.91+random()*.22, h=.94+random()*.14;
 const crown=joint(root);
 const wood=batch(crown,barkMat),sprouts=batch(crown,budMat);
 const {branch,spray,finish}=plumBrush(crown,wood,sprouts,random,1.32);
 const seats=[],refuge=[];
 const ground=v=>{
  const p=root.localToWorld(v.clone());
  return (groundHeight(p.x,p.z)-root.position.y)/root.scale.y;
 };
 const P=([x,y,z])=>new V(sign*x*w,y*h,z);
 // Trace the low elbow, rising right bole and returning leader of the 640 × 1324 study.
 const ink=(x,y,z)=>[(x-300)*.0058-.77,(1085-y)*.00374+.09,z];
 const trunk=[
  [-.94,-.21,-.19],[-.77,.09,-.15],ink(342,967,-.12),ink(385,911,-.1),
  ink(465,974,-.03),ink(521,912,.03),ink(558,747,-.01),ink(528,618,-.07),
  ink(465,508,-.09),ink(389,485,-.16),ink(267,513,-.12),ink(237,397,-.08),
  ink(233,284,-.02),ink(277,203,.02),ink(369,163,.03),ink(356,99,.08),ink(388,46,.1)
 ].map(P);
 trunk[0].y+=ground(trunk[0]);trunk[1].y+=ground(trunk[1]);
 // Hold the buried roots in the bank. Tilt the above-ground wood and all
 // attached perches about the root collar, out across the open bank.
 const roots=batch(root,barkMat);
 const rootBrush=plumBrush(root,roots,sprouts,random);
 rootBrush.branch(trunk.slice(0,2),.173,.16,'#484748');
 for(let i=0;i<6;i++){
  const a=i*1.047,t=trunk[1].clone().add(new V(.51*Math.cos(a),0,.5*Math.sin(a)));
  t.y=ground(t)-.08;
  rootBrush.branch([trunk[1],trunk[1].clone().lerp(t,.48).add(new V(.08,.04,0)),t],.097,.013,'#29292d');
 }
 roots.finish();
 crown.name="老梅 · 斜干";
 const collar=trunk[1];
 crown.quaternion.setFromAxisAngle(new V(.97,0,-.25).normalize(),Math.PI/6);
 crown.position.copy(collar).sub(collar.clone().applyQuaternion(crown.quaternion));
 branch(trunk.slice(1,9),.173,.081,'#484748');
 branch(trunk.slice(8,13),.084,.03,'#504f50');
 branch(trunk.slice(12),.039,.003,'#39393c');
 for(const i of [3,5,7,10]){
  const v=trunk[i],r=.122-i*.005;
  wood.oval('#29292d',v.x,v.y,v.z+r*.81,r*.78,r*.98,r*.6);
  wood.oval('#171719',v.x,v.y,v.z+r*1.29,r*.42,r*.59,r*.17);
 }
 const arms=[
  [3,ink(408,865,.15),ink(445,776,.28),ink(412,581,.32),ink(378,491,.26),ink(396,255,.21),ink(385,132,.19)],
  [5,ink(561,932,.14),ink(602,900,.25),ink(587,776,.37),ink(609,704,.33)],
  [6,ink(540,675,-.2),ink(608,616,-.29),ink(575,535,-.32),ink(610,386,-.34)],
  [8,ink(397,443,.19),ink(410,359,.28),ink(493,285,.32),ink(555,213,.39),ink(596,107,.34)],
  [10,ink(205,458,.05),ink(156,483,.15),ink(98,537,.18),ink(76,644,.26)],
  [11,ink(215,355,.12),ink(113,332,.23),ink(84,258,.24),ink(103,223,.29),ink(174,122,.32)]
 ];
 for(const [index,coords] of [[11,[[163,354],[88,296],[34,123]]],[9,[[427,313],[420,224],[445,48]]],[8,[[452,441],[552,461]]],[4,[[487,908],[526,798],[494,687]]]]){
  const stem=branch([trunk[index],...coords.map(([x,y])=>P(ink(x,y,.08)))],.021,.001,'#303035');
  for(const u of [.32,.63,.89])spray(stem.getPointAt(u),random()<.5?-1:1,.12,.22,.05);
 }
 for(const [id,...coords] of arms){
  const points=[trunk[id],...coords.map(a=>P(a).add(new V(0,(random()-.5)*.045,(random()-.5)*.08)))];
  const limb=branch(points,id===3?.054:.028,.004,'#29292d');
  const dir=Math.sign(points.at(-1).x-points[0].x);
  const slots=[.13,.245,.41,.54,.66,.81];
  for(const u of slots){
   const p=limb.getPointAt(u);
   p.y+=(id===3?.054:.028)*(1-u)+.004*u;
   seats.push(crown.localToWorld(p));
  }
  const alt=points[0].clone().add(new V(-dir*(.71+random()*.45),.19,-.91-random()*.27));
  const rear=branch([points[0],points[0].clone().lerp(alt,.41).add(new V(-.06,-.12,.04)),alt],.031,.006,'#29292d');
  for(const u of slots){
   const p=rear.getPointAt(u+.19);p.y+=.031-.025*(u+.19);refuge.push(crown.localToWorld(p));
  }
  spray(alt,dir,.25,.16,-.21);
  for(const u of [.09,.22,.35,.48,.61,.74,.89,1]){
   if(slots.some(t=>Math.abs(t-u)<.026))continue;
   const p=limb.getPointAt(u);
   const side=random()>.44?dir:-dir;
   spray(p,side,.08+random()*.21,.11+random()*.32,-.07-random()*.11);
   if(random()<.6)spray(p,-side,.14,.16,.09);
  }
  // Slender vertical water shoots interrupt the older horizontal wood.
  for(const u of [.24,.51,.74]){
   const v=limb.getPointAt(u);
   const reach=.25+random()*.47;
   const shoot=branch([v,v.clone().add(new V(.052*dir,.16,.02)),
    v.clone().add(new V(.11*dir,reach*.77,-.024)),
    v.clone().add(new V(.21*dir,reach,.047))],.008,.0007,'#28282a');
   spray(shoot.getPointAt(.46),-dir,.105,.13,.035);
   spray(shoot.getPointAt(.72),dir,.09,.09,.04);
  }
  const near=limb.getPointAt(.59);
  spray(near,dir,.21,.134,-.104);
 }
 spray(trunk.at(-1),sign,.3,.21,.11);
 const centres=finish();
 root.userData={rootCentre:root.localToWorld(trunk[1].clone()),asset:'old-plum',revision:4,seats,refuge,flowers:centres.length};
 return {root,seats,refuge};
}

export function plumBrush(root,wood,sprouts,random,flowerScale=1){
 const positions=[],colours=[],centres=[];
 function branch(points,start,end,colour){
  const c=new T.CatmullRomCurve3(points,false,'catmullrom',.27);
  const n=points.length*(start>.033?6:3),sides=start>.05?13:6;
  const g=new T.TubeGeometry(c,n,1,sides,false),p=g.attributes.position;
  for(let i=0;i<=n;i++){
   const u=i/n,v=c.getPointAt(u),r=start*(1-u)+end*u;
   for(let j=0;j<=sides;j++){
    const k=i*(sides+1)+j,a=j*2*Math.PI/sides;
    const width=r*(1+.093*Math.cos(5*a+u*9)+.074*Math.sin(3*a-u*11)+.055*Math.sin(37*u));
    const t=new V().fromBufferAttribute(p,k).sub(v).multiplyScalar(width).add(v);
    p.setXYZ(k,t.x,t.y,t.z);
   }
  }
  g.computeVertexNormals();wood.put(g,colour);
  return c;
 }
 function bloom(v){
  const size=flowerScale*(.78+random()*.48),stage=random(),turn=random()*6.283;
  const axis=new V(.95*Math.cos(turn),random()-.28,.19+Math.sin(turn)*.78).normalize();
  const rot=new T.Quaternion().setFromUnitVectors(new V(0,0,1),axis);
  const centre=v.clone().addScaledVector(axis,.01*size);
  sprouts.line('#815134',v.toArray(),centre.toArray(),.0018,.0025);
  sprouts.oval('#a05a49',...centre.toArray(),.004,.004,.004);
  if(stage<.32){
   const b=centre.clone().addScaledVector(axis,.004);
   sprouts.oval('#e6b6a1',...b.toArray(),.005,.006,.005);
   return;
  }
  centres.push(centre);
  // Concave petal fans. Pale tips, warmer recessed bases.
  const half=stage<.52;
  for(let k=0;k<5;k++){
   const a=turn+k*1.25664;
   const point=(l,b,z)=>new V(l*Math.cos(a)-b*Math.sin(a),l*Math.sin(a)+b*Math.cos(a),z)
     .multiplyScalar(size).applyQuaternion(rot).add(centre);
   const base=point(.001,0,.002);
   let prev;
   for(let j=0;j<=10;j++){
    const t=(j/10-.5)*4.38;
    const next=point((.008+.008*Math.cos(t))*(half?.61:1),.007*Math.sin(t),
      .005+(half?.012:.003)*(.5+.5*Math.cos(t))+.002*Math.sin(t)**2);
    if(prev){
     positions.push(...base.toArray(),...prev.toArray(),...next.toArray());
     colours.push(.92,.52,.38,1.65,1.52,1.33,1.63,1.49,1.36);
    }
    prev=next;
   }
  }
  for(let j=0;j<7;j++){
   const t=j*2.4;
   const tip=new V(.004*Math.cos(t),.004*Math.sin(t),.009+random()*.004).applyQuaternion(rot).add(centre);
   sprouts.line('#e6b553',centre.toArray(),tip.toArray(),.00035,.00086);
  }
 }

 function rise(p,base,min){
  const up=new V(0,1,0).applyQuaternion(root.quaternion.clone().invert());
  p.addScaledVector(up,Math.max(0,min-p.clone().sub(base).dot(up)));
 }
 function spray(origin,dir,length,dy,dz){
  const tip=origin.clone().add(new V(dir*length,dy,dz));
  rise(tip,origin,.13);
  const middle=origin.clone().lerp(tip,.58).add(new V(.022,random()*.084-.047,.027));
  rise(middle,origin,.035);rise(tip,middle,.05);
  const twig=branch([origin,middle,tip],.0058,.00087,'#29292d');
  for(const u of [.25+random()*.16,.66+random()*.17]){
   const p=twig.getPointAt(u);
   const spur=p.clone().add(new V(dir*.047,.066*random()-.021,.039));
   rise(spur,p,.035);
   const short=branch([p,spur],.0026,.001,'#29292d');
   for(let j=0;j<4;j++)bloom(short.getPointAt(.1+j*.29));
   bloom(twig.getPointAt(u+.07));
  }
 }
 function finish(){
 const petals=new T.BufferGeometry();
 petals.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 petals.setAttribute('color',new T.Float32BufferAttribute(colours,3));petals.computeVertexNormals();
 root.add(new T.Mesh(petals,petalMat));
 wood.finish();sprouts.finish();
 return centres;
 }
 return {branch,spray,finish};
}
