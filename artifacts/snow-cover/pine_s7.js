import * as T from "../../assets/vendor/three/three.module.js";
import {batch} from "./model.js";
import {makeRandom,groundHeight} from "../environment.js";

const V=T.Vector3;
// Measured bends in the supplied 768 × 1035 painting. Third coordinate is depth in metres.
const spine=[[666,995,0],[642,933,0],[594,895,-.02],[482,872,.1],[451,788,.08],[407,705,-.08],[420,648,0],[477,579,.05],[482,516,0],[436,450,-.1],[390,410,-.08],[271,390,0],[303,352,.02],[300,295,.04],[327,252,0],[319,174,-.08],[341,110,-.08],[366,118,0],[395,166,0]];
const arms=[
 [5,[362,644,.1],[301,658,.2],[267,621,.16],[196,650,.23],[105,680,.19],[67,725,.2]],
 [6,[466,632,.11],[501,660,.08],[555,660,.13],[572,704,.21]],
 [7,[390,591,-.12],[330,570,-.26],[342,520,-.32],[276,493,-.3]],
 [8,[519,488,-.2],[566,511,-.22],[605,565,-.26]],
 [9,[476,403,.05],[431,321,.17],[367,293,.22],[335,317,.31]],
 [12,[255,302,-.15],[257,242,-.22],[210,261,-.16],[140,284,-.1],[94,330,-.15]],
 [13,[360,264,-.16],[384,221,-.18],[425,205,-.19]],
 [15,[272,202,.13],[236,225,.17],[212,298,.23],[165,398,.22]]
];
const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
bark.onBeforeCompile=s=>{
 s.vertexShader="attribute vec3 barkCoord; varying vec3 pineP;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\npineP=barkCoord;");
 s.fragmentShader=`
 varying vec3 pineP;
 vec3 seedP(vec3 p){
   p=fract(p*vec3(.1031,.103,.0973));
   p+=dot(p,p.yxz+33.33);
   return fract((p.xxy+p.yxx)*p.zyx);
 }
 `+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
 // Coordinates follow the bent stem; wrap the circumference without a UV seam.
 vec3 grain=pineP*vec3(46.,21.,46.);
 float weather=sin(grain.x*.7+grain.y)*cos(grain.z*.63-grain.y*.4);
 vec3 cell=grain+.16*sin(grain.yzx*2.3)+.065*sin(grain.zxy*7.3)+.023*sin(grain*23.)+.17*weather;
 vec3 f=fract(cell);
 float d1=5.,d2=5.,shade=0.;
 for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec3 o=vec3(float(i),float(j),float(k));
   vec3 r=seedP(floor(cell)+o);
   vec3 v=o+.13+.74*r-f;
   float d=dot(v,v);
   if(d<d1){d2=d1;d1=d;shade=r.x;}else d2=min(d2,d);
 }
 float widthP=length(fwidth(grain));
 float closeP=1.-smoothstep(.14,.65,widthP);
 float edgeP=d2-d1;
 float ridge=smoothstep(.009,.10+shade*.14,edgeP);
 float rim=smoothstep(.09,.21,edgeP)*(1.-smoothstep(.21,.35,edgeP));
 float groove=abs(sin(11.*grain.x+8.*grain.z+weather*3.+sin(grain.y*2.)));
 float splitP=(1.-smoothstep(.035,.23,groove))*smoothstep(-.3,.6,weather);
 float fleck=seedP(floor(pineP*380.)).x;
 float flake=sin(grain.y*16.+7.*weather+sin(grain.x*13.))*sin(grain.z*9.+grain.x*11.);
 float lichen=smoothstep(.66,.94,weather*.76+fleck*.39+.08*flake);
 float relief=(ridge*.68+rim*.12+.14*shade-.21*splitP+.13*fleck+.05*flake)*closeP;
 vec3 plate=mix(vec3(.38,.29,.25),vec3(1.12,.95,.76),shade);
 plate*=.85+.15*weather+closeP*(.29*rim-.32*splitP+.47*(fleck-.5)+.13*flake);
 plate=mix(plate,vec3(.54,.83,.87),.65*lichen);
 diffuseColor.rgb*=mix(vec3(.68,.6,.51),mix(vec3(.115,.093,.088),plate,ridge),closeP);
 `).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
 // Surface gradient from the same cracks, so the lifted scales respond to light.
 vec3 dxP=dFdx(-vViewPosition),dyP=dFdy(-vViewPosition);
 vec3 rxP=cross(dyP,normal),ryP=cross(normal,dxP);
 float detP=dot(dxP,rxP);
 vec3 gradP=rxP*dFdx(relief)+ryP*dFdy(relief);
 normal=normalize(normal-.012*sign(detP)*gradP/max(abs(detP),1.e-8));
 `);
};

// PINE_SNOW_COVER = false → 苍松不覆积雪（回滚）。
// PINE_SNOW_COVER = true  → 树干/枝干朝上面覆断续积雪带；松针簇上层（aSnow 高）覆松软霜雪，下层仍墨绿。
// 只改着色，不动几何与栖位。
const PINE_SNOW_COVER = true;
if(PINE_SNOW_COVER){
bark.customProgramCacheKey=()=>'pine-bark-snow1';
bark.onBeforeCompile=s=>{
 s.vertexShader="attribute vec3 barkCoord; varying vec3 pineP;\nvarying vec3 vSnowW; varying vec3 vSnowN;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\npineP=barkCoord;\nvSnowW=(modelMatrix*vec4(transformed,1.)).xyz;\nvSnowN=normalize(mat3(modelMatrix)*objectNormal);");
 s.fragmentShader=`
 varying vec3 pineP;
 varying vec3 vSnowW; varying vec3 vSnowN;

 float snowHash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
 float snowNoise3(vec3 p){
   vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(mix(snowHash3(i),snowHash3(i+vec3(1,0,0)),f.x),mix(snowHash3(i+vec3(0,1,0)),snowHash3(i+vec3(1,1,0)),f.x),f.y),
              mix(mix(snowHash3(i+vec3(0,0,1)),snowHash3(i+vec3(1,0,1)),f.x),mix(snowHash3(i+vec3(0,1,1)),snowHash3(i+vec3(1,1,1)),f.x),f.y),f.z);
 }
 float snowFbm(vec3 p){ return .55*snowNoise3(p)+.30*snowNoise3(p*2.13+7.1)+.15*snowNoise3(p*4.37+3.3); }
 vec3 seedP(vec3 p){
   p=fract(p*vec3(.1031,.103,.0973));
   p+=dot(p,p.yxz+33.33);
   return fract((p.xxy+p.yxx)*p.zyx);
 }
 `+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
 // Coordinates follow the bent stem; wrap the circumference without a UV seam.
 vec3 grain=pineP*vec3(46.,21.,46.);
 float weather=sin(grain.x*.7+grain.y)*cos(grain.z*.63-grain.y*.4);
 vec3 cell=grain+.16*sin(grain.yzx*2.3)+.065*sin(grain.zxy*7.3)+.023*sin(grain*23.)+.17*weather;
 vec3 f=fract(cell);
 float d1=5.,d2=5.,shade=0.;
 for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec3 o=vec3(float(i),float(j),float(k));
   vec3 r=seedP(floor(cell)+o);
   vec3 v=o+.13+.74*r-f;
   float d=dot(v,v);
   if(d<d1){d2=d1;d1=d;shade=r.x;}else d2=min(d2,d);
 }
 float widthP=length(fwidth(grain));
 float closeP=1.-smoothstep(.14,.65,widthP);
 float edgeP=d2-d1;
 float ridge=smoothstep(.009,.10+shade*.14,edgeP);
 float rim=smoothstep(.09,.21,edgeP)*(1.-smoothstep(.21,.35,edgeP));
 float groove=abs(sin(11.*grain.x+8.*grain.z+weather*3.+sin(grain.y*2.)));
 float splitP=(1.-smoothstep(.035,.23,groove))*smoothstep(-.3,.6,weather);
 float fleck=seedP(floor(pineP*380.)).x;
 float flake=sin(grain.y*16.+7.*weather+sin(grain.x*13.))*sin(grain.z*9.+grain.x*11.);
 float lichen=smoothstep(.66,.94,weather*.76+fleck*.39+.08*flake);
 float relief=(ridge*.68+rim*.12+.14*shade-.21*splitP+.13*fleck+.05*flake)*closeP;
 vec3 plate=mix(vec3(.38,.29,.25),vec3(1.12,.95,.76),shade);
 plate*=.85+.15*weather+closeP*(.29*rim-.32*splitP+.47*(fleck-.5)+.13*flake);
 plate=mix(plate,vec3(.54,.83,.87),.65*lichen);
 diffuseColor.rgb*=mix(vec3(.68,.6,.51),mix(vec3(.115,.093,.088),plate,ridge),closeP);
 `).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
 // Surface gradient from the same cracks, so the lifted scales respond to light.
 vec3 dxP=dFdx(-vViewPosition),dyP=dFdy(-vViewPosition);
 vec3 rxP=cross(dyP,normal),ryP=cross(normal,dxP);
 float detP=dot(dxP,rxP);
 vec3 gradP=rxP*dFdx(relief)+ryP*dFdy(relief);
 normal=normalize(normal-.012*sign(detP)*gradP/max(abs(detP),1.e-8));
 `).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
{
   float upS=smoothstep(.10,.70,vSnowN.y);
   float bandS=snowFbm(vSnowW*vec3(1.6,3.2,1.6)+vec3(4.1,0.,2.7));
   float brkS=snowNoise3(vSnowW*9.);
   float coverS=upS*smoothstep(.34,.56,bandS*.78+brkS*.22);
   coverS*=.80+.20*smoothstep(.2,.8,brkS);
   coverS*=.80+.20*ridge;
   vec3 snowC=mix(vec3(.70,.75,.81),vec3(.90,.925,.95),smoothstep(.2,.85,vSnowN.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,snowC,clamp(coverS,0.,.92));
 }
 `);
};
}
const leafMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});

export function oldPine(root,index){
 const rand=makeRandom(414+index), sign=index%2?1:-1;
 const width=.0051+rand()*.0006, height=.0046+rand()*.0007;
 const wood=batch(root,bark), rock=batch(root,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));
 const local=(x,y,z)=>new V((x-390)*width*sign,(942-y)*height,z);
 const path=spine.map(([x,y,z],i)=>local(x+Math.sin(i*1.08+index)*13,y,z+.09*Math.sin(i+index)));
 const soil=v=>{
  const p=root.localToWorld(v.clone());
  return (groundHeight(p.x,p.z)-root.position.y)/root.scale.y;
 };
 path[0].y=soil(path[0])-.18;
 const lift=soil(path[1])+.17;
 path[1].y+=lift;path[2].y+=lift*.68;
 const seats=[],refuge=[],tufts=[];
 function stem(points,r0,r1,color){
  const curve=new T.CatmullRomCurve3(points),sides=r0>.05?24:7,n=points.length*(r0>.05?8:5);
  const g=new T.TubeGeometry(curve,n,1,sides,false),pos=g.attributes.position;
  const barkCoord=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  const length=curve.getLength();
  for(let i=0;i<=n;i++){
   const t=i/n,c=curve.getPointAt(t),r=T.MathUtils.lerp(r0,r1,t);
   for(let j=0;j<=sides;j++){
    const id=i*(sides+1)+j,a=j*2*Math.PI/sides;
    const theta=a+.38*t+.045*Math.sin(18*t+3*a);
    barkCoord.setXYZ(id,r*Math.cos(theta),length*t,r*Math.sin(theta));
    const k=1+.08*Math.sin(a*3+t*12)+.055*Math.sin(a*5-t*23)+.052*Math.sin(t*58);
    const v=new V().fromBufferAttribute(pos,id).sub(c).multiplyScalar(r*k).add(c);
    pos.setXYZ(id,v.x,v.y,v.z);
   }
  }
  g.setAttribute("barkCoord",barkCoord);
  g.computeVertexNormals();wood.put(g,color);
  return curve;
 }
 stem(path.slice(0,12),.176,.074,'#c5905b');
 stem(path.slice(11),.078,.006,'#a57147');
 for(let i=0;i<8;i++){
  const a=i*.785+rand()*.25,base=path[1];
  const mid=base.clone().add(new V(.29*Math.cos(a),-.02,.28*Math.sin(a)));
  const tip=base.clone().add(new V(.64*Math.cos(a),0,.53*Math.sin(a)));
  tip.y=soil(tip)-.079;
  stem([base,mid,mid.clone().lerp(tip,.58).add(new V(0,.025,0)),tip],.087,.018,'#90613e');
  const stone=new T.DodecahedronGeometry(1,0).scale(.26+rand()*.2,.12+rand()*.13,.21).rotateY(a);
  rock.put(stone,i%2?'#636859':'#586266',[mid.x,soil(mid)-.045,mid.z]);
 }
 // Anchor the spreading roots in a broken outcrop, with low growth around the outer stones.
 const grass=batch(root,leafMat);
 const bank=makeRandom(index+827);
 for(let i=0;i<17;i++){
  const a=bank()*Math.PI*2,d=.36+bank()*.48;
  const p=path[1].clone().add(new V(d*Math.cos(a),0,d*Math.sin(a)));
  p.y=soil(p);
  const h=.065+.14*bank();
  rock.put(new T.DodecahedronGeometry(1,0).scale(.12+.21*bank(),h,.13+.13*bank()).rotateY(a),
    i%3?'#626956':'#808371',[p.x,p.y-.02,p.z]);
  for(let j=0;j<15;j++){
   const v=p.clone().add(new V(.18*Math.cos(a),-.015,.17*Math.sin(a)));
   const tip=v.clone().add(new V(.19*(bank()-.5),.08+bank()*.16,.2*(bank()-.5)));
   grass.line(j%3?'#405740':'#819254',v.toArray(),tip.toArray(),.012,.0005);
  }
 }
 for(const p of [4,7,10,11,14,16]){
  const v=path[p];
  const end=v.clone().add(new V(sign*(p%2?-.18:.18),p===16?.16:-.22,.19));
  const elbow=v.clone().lerp(end,.53).add(new V(.05,.085,0));
  stem([v,elbow,end],.029,.002,'#946338');
  stem([elbow,elbow.clone().add(new V(-.082,-.045,.031))],.009,.001,'#705036');
 }
 function crown(v,dir,density){
  for(let i=0;i<density;i++){
   const a=i*2.4, reach=.075+rand()*.221;
   const tip=v.clone().add(new V(Math.cos(a)*reach+dir*.074,.035+rand()*.17,Math.sin(a)*reach));
   const fork=v.clone().lerp(tip,.55).add(new V(.024,-.021,.012));
   stem([v,fork,tip],.009,.002,'#553c2a');
   tufts.push([tip,.134+.095*rand(),rand()]);
  }
 }
 for(const [id,...pts] of arms){
  const line=[path[id],...pts.map(([x,y,z])=>local(x,y+(rand()-.5)*24,z))];
  const dir=Math.sign(line.at(-1).x-line[0].x);
  const branch=stem(line,.044,.006,'#8c5c39');

  const back=line[0].clone().add(new V(-dir*(.48+rand()*.36),.16,-.92-rand()*.33));
  const rear=stem([line[0],line[0].clone().lerp(back,.5).add(new V(.04,-.087,0)),back],.029,.005,'#795334');
  for(const u of [.24,.39,.54,.72]){
   const p=branch.getPointAt(u);p.y+=.044-.038*u;
   seats.push(root.localToWorld(p));
   const hold=rear.getPointAt(u);hold.y+=.029-.024*u;
   refuge.push(root.localToWorld(hold));
  }
  crown(back,-dir,8);
  for(const u of [.19,.68,.83,1]){
   const v=branch.getPointAt(u);
   if(u===1){crown(v,dir,18);continue}
   const tip=v.clone().add(new V(.13*dir,rand()*.24-.044,(rand()-.72)*.76));
   stem([v,v.clone().lerp(tip,.5).add(new V(.03,.07,0)),tip],.014,.004,'#65442e');
   crown(tip,dir,10);
  }
 }
 wood.finish();rock.finish();grass.finish();
 pineNeedles(root,tufts,seats.map(p=>root.worldToLocal(p.clone())),rand);
 root.userData={rootCentre:root.localToWorld(path[1].clone()),seats,refuge,asset:'old-pine',revision:2,tufts:tufts.length};
 return {seats,refuge,root};
}

const snowLeafMat=leafMat.clone();
if(PINE_SNOW_COVER){
 snowLeafMat.customProgramCacheKey=()=>'pine-needle-snow1';
 snowLeafMat.onBeforeCompile=s=>{
  s.vertexShader="attribute float aSnow; varying float vSnowA; varying vec3 vSnowW;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvSnowA=aSnow;\nvSnowW=(modelMatrix*vec4(transformed,1.)).xyz;");
  s.fragmentShader="varying float vSnowA; varying vec3 vSnowW;\n"+`
 float snowHash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
 float snowNoise3(vec3 p){
   vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(mix(snowHash3(i),snowHash3(i+vec3(1,0,0)),f.x),mix(snowHash3(i+vec3(0,1,0)),snowHash3(i+vec3(1,1,0)),f.x),f.y),
              mix(mix(snowHash3(i+vec3(0,0,1)),snowHash3(i+vec3(1,0,1)),f.x),mix(snowHash3(i+vec3(0,1,1)),snowHash3(i+vec3(1,1,1)),f.x),f.y),f.z);
 }
 float snowFbm(vec3 p){ return .55*snowNoise3(p)+.30*snowNoise3(p*2.13+7.1)+.15*snowNoise3(p*4.37+3.3); }
`+s.fragmentShader.replace("#include <aomap_fragment>",`#include <aomap_fragment>
{
   float nS=snowFbm(vSnowW*3.1+vec3(1.7,5.3,0.));
   float gS=snowNoise3(vSnowW*14.);
   float coverS=smoothstep(.30,.78,vSnowA)*smoothstep(.30,.62,nS*.75+gS*.25+.12*vSnowA);
   coverS=max(coverS,smoothstep(.80,.98,vSnowA)*.55*smoothstep(.25,.5,nS));
   vec3 snowC=mix(vec3(.74,.79,.85),vec3(.91,.93,.955),smoothstep(.35,.9,vSnowA));
   diffuseColor.rgb=mix(diffuseColor.rgb,snowC,clamp(coverS,0.,.9));
  }
  `);
 };
}

export function pineNeedles(root,tufts,seats,rand){
 // Tapered radial needles, one draw per tree. Increase blade width as samples thin.
 const lod=new T.LOD();
 for(const [distance,count,thickness] of [[0,196,.004],[10,78,.007],[23,30,.013]]){
  const xyz=[],colors=[];
  for(const [tip,r,tint] of tufts){
   if(seats.some(p=>Math.abs(tip.x-p.x)<.245 && Math.abs(tip.y-p.y-.08)<.22 && tip.z>p.z-.175))continue;
   for(let i=0;i<count;i++){
    const a=i*2.39996,dy=rand()*1.65-.65,f=Math.sqrt(1-dy*dy);
    const l=r*(.58+rand()*.58),w=thickness*(.5+rand());
    const x=Math.cos(a),z=Math.sin(a);
    xyz.push(tip.x-w*z,tip.y,tip.z+w*x,tip.x+w*z,tip.y,tip.z-w*x,tip.x+x*l*f,tip.y+dy*l*.86,tip.z+z*l*f);
    const c=new T.Color('#1e3734').lerp(new T.Color('#657955'),.17*tint+.52*rand()+.22*dy);
    colors.push(c.r*.28,c.g*.32,c.b*.33,c.r*.32,c.g*.38,c.b*.4,c.r*2,c.g*2,c.b*2);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  if(PINE_SNOW_COVER){
   // 每根针：针尖相对针簇中心的高度 → 上层针叶受雪（0..1），下层保持墨绿
   const sn=new Float32Array(xyz.length/3);
   let k=0,q=0;
   for(const [tip,r] of tufts){
    if(seats.some(p=>Math.abs(tip.x-p.x)<.245 && Math.abs(tip.y-p.y-.08)<.22 && tip.z>p.z-.175))continue;
    for(let i=0;i<count;i++){
     const y2=xyz[q+7];
     const h=(y2-tip.y)/r;
     const v=T.MathUtils.smoothstep(h,-.05,.62);
     sn[k]=v*.35;sn[k+1]=v*.35;sn[k+2]=v;
     k+=3;q+=9;
    }
   }
   g.setAttribute('aSnow',new T.BufferAttribute(sn,1));
  }
  lod.addLevel(new T.Mesh(g,PINE_SNOW_COVER?snowLeafMat:leafMat),distance,.12);
 }
 root.add(lod);
}
