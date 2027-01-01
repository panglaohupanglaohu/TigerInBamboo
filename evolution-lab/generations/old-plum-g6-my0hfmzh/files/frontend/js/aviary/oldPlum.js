import * as T from "../../assets/vendor/three/three.module.js";
import {groundHeight,makeRandom} from "../environment.js";
import {batch,joint} from "./model.js";

const V=T.Vector3;
const PLUM_IRON_BARK=true;
const PLUM_BLOSSOM_DETAIL=true;
const petalMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,emissive:PLUM_BLOSSOM_DETAIL?0xfdf0dd:0xffe7cd,emissiveIntensity:PLUM_BLOSSOM_DETAIL?.10:.38,side:T.DoubleSide});
const budMat=new T.MeshLambertMaterial({vertexColors:true});
function makeIronBarkMat(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,metalness:0});
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 plumP;\nvarying vec3 plumN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplumP=position;\nplumN=normal;');
  shader.fragmentShader='varying vec3 plumP;\nvarying vec3 plumN;\nfloat plumRelief=0.0;\nfloat plumHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}\nfloat plumNoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);return mix(mix(plumHash(i),plumHash(i+vec2(1.0,0.0)),u.x),mix(plumHash(i+vec2(0.0,1.0)),plumHash(i+vec2(1.0,1.0)),u.x),u.y);}\nfloat plumFbm(vec2 p){float v=0.0,a=0.5;for(int k=0;k<4;k++){v+=a*plumNoise(p);p=p*2.13+vec2(17.3,9.1);a*=0.5;}return v;}\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    {
     vec3 pp=plumP;
     float up=clamp(plumN.y*0.5+0.5,0.0,1.0);
     float sunFace=smoothstep(-0.2,0.7,plumN.y);
     // High-frequency circumferential coordinate (fast) vs longitudinal (slow):
     // fissures run along the limb, twisting with warped FBM.
     vec2 circ=vec2(pp.x*260.0+pp.z*230.0,pp.y*10.0);
     float warp=plumFbm(circ*vec2(0.35,0.12)+vec2(3.1,7.7))*4.0;
     vec2 fq=vec2(circ.x+warp*6.0,circ.y+warp*1.5);
     float fn=plumFbm(fq*vec2(1.0,0.32));
     float ridge=pow(1.0-abs(2.0*fn-1.0),2.6); // sharp ridge lines
     float fissure=smoothstep(0.45,0.92,ridge);
     float deepFissure=smoothstep(0.72,0.98,ridge)*smoothstep(0.35,0.75,plumFbm(fq*2.7+11.0));
     // Dry-brush fibres: very fine longitudinal streaks, broken by noise.
     float fibre=0.5+0.5*sin((pp.x*430.0+pp.z*390.0)+pp.y*22.0+fn*28.0);
     fibre*=smoothstep(0.35,0.75,plumFbm(vec2(pp.x*180.0+pp.z*160.0,pp.y*28.0)));
     // Small peeling granules at grain scale.
     float grain=plumFbm(vec2(pp.x*340.0+pp.z*310.0,pp.y*120.0));
     float granule=smoothstep(0.62,0.88,grain);
     // Horizontal lenticels: elongated circumferentially, short longitudinally.
     vec2 lc=vec2((pp.x+pp.z)*150.0,pp.y*150.0);
     vec2 lid=floor(lc),lf=fract(lc);
     float lh=plumHash(lid);
     float lenticel=step(0.68,lh)*smoothstep(0.15,0.35,lf.x)*smoothstep(0.85,0.65,lf.x)*smoothstep(0.38,0.5,lf.y)*smoothstep(0.62,0.5,lf.y);
     // Dark iron-grey / ink-brown base, no broad light mottle.
     vec3 iron=vec3(0.235,0.225,0.215);
     vec3 ochre=vec3(0.335,0.265,0.185);
     vec3 frost=vec3(0.385,0.375,0.345);
     vec3 ink=vec3(0.045,0.042,0.038);
     vec3 base=mix(iron,ochre,0.35+0.3*sunFace);
     base=mix(base,frost,sunFace*0.38*(0.4+0.6*fibre));
     base=mix(base,ink,fissure*0.62+deepFissure*0.38);
     base*=0.88+fibre*0.22+granule*0.10;
     base=mix(base,vec3(0.16,0.13,0.10),lenticel*0.55);
     base=mix(base,vec3(0.30,0.28,0.25),granule*0.25);
     // Sparse high-frequency lichen only on upward faces.
     vec2 licCell=floor(vec2(pp.x*230.0+pp.z*210.0,pp.y*230.0));
     float licHash=plumHash(licCell*1.37+4.7);
     float lichen=step(0.35,plumN.y)*step(0.93,licHash)*smoothstep(0.25,0.45,fract(pp.x*230.0+pp.z*210.0))*smoothstep(0.75,0.55,fract(pp.y*230.0));
     base=mix(base,vec3(0.36,0.46,0.40),lichen*0.6);
     plumRelief=fissure*1.15+deepFissure*0.9+fibre*0.45-granule*0.35-lenticel*0.5;
     diffuseColor.rgb=base;
    }`)
   .replace('#include <normal_fragment_maps>',`float plumDx=dFdx(plumRelief);
    float plumDy=dFdy(plumRelief);
    normal=normalize(normal+vec3(plumDx,plumDy,0.0)*1.15);
    #include <normal_fragment_maps>`);
 };
 return mat;
}

// Local metre coordinates, +Z toward the viewer. Carry the heavy limb right
// over the roots, then let the fine sprays return left across the opening.
export function oldPlum(root,index,barkMat){
 const random=makeRandom(7201+index);
 const sign=index%2?-1:1;
 const w=.91+random()*.22, h=.94+random()*.14;
 const crown=joint(root);
 const bark=PLUM_IRON_BARK?makeIronBarkMat():barkMat;
 const wood=batch(crown,bark),sprouts=batch(crown,budMat);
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
 const roots=batch(root,bark);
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
  const drawCalyx=scale=>{
   for(let k=0;k<5;k++){
    const a=turn+k*1.25664;
    const p=new V(.0048*Math.cos(a)*scale,.0048*Math.sin(a)*scale,-.0035*scale).applyQuaternion(rot).add(centre);
    sprouts.oval(k%2?'#6b3532':'#5c2a2c',...p.toArray(),.0019*scale,.0019*scale,.0036*scale);
   }
  };
  if(PLUM_BLOSSOM_DETAIL)drawCalyx(1);else sprouts.oval('#a05a49',...centre.toArray(),.004,.004,.004);
  if(stage<.32){
   if(PLUM_BLOSSOM_DETAIL)drawCalyx(.85);
   const b=centre.clone().addScaledVector(axis,.004);
   sprouts.oval(PLUM_BLOSSOM_DETAIL?'#eec0b0':'#e6b6a1',...b.toArray(),.005,.006,.005);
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
     if(PLUM_BLOSSOM_DETAIL){
      const shade=k%2?.93:1,fp=Math.max(0,(j-1)/10),fn=j/10;
      const grad=f=>[.88+(1.05-.88)*f,.56+(1.00-.56)*f,.50+(0.94-.50)*f];
      const cb=grad(0).map(c=>c*shade),cp=grad(fp).map(c=>c*shade),cn=grad(fn).map(c=>c*shade);
      colours.push(...cb,...cp,...cn);
     }else colours.push(.92,.52,.38,1.65,1.52,1.33,1.63,1.49,1.36);
    }
    prev=next;
   }
  }
  for(let j=0;j<10;j++){
   const t=j*2.4;
   const tip=new V(.004*Math.cos(t),.004*Math.sin(t),j<7?.009+random()*.004:.009+((j*37)%10)*.0004).applyQuaternion(rot).add(centre);
   sprouts.line('#e6b553',centre.toArray(),tip.toArray(),.00035,.00086);
   if(PLUM_BLOSSOM_DETAIL)sprouts.oval('#f4c84a',...tip.toArray(),.00105,.00105,.00105);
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
