import * as T from "../../assets/vendor/three/three.module.js";
import {mergeGeometries} from "../../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";
const V=T.Vector3;
// Local +Z bill, +Y crown. Back, breast, cap, remiges, edging, bill, length, tail, bill depth.
export const types={
 hwamei:["画眉","906041 d9a674 985f38 694632 b38755 d69b4b",.23,.92,.037],
 sparrow:["树麻雀型","966540 e9d5b5 965138 43312a d9ad78 29232a",.145,.63,.077],
 myna:["冠八哥型","303139 292934 181923 191922 c6bba8 e3ca95",.257,.79,.053],
 whiteeye:["绣眼型","8d9644 f2e6be 9eab42 4c5439 bdc677 433831",.108,.59,.032],
 tit:["白脸山雀型","474750 e8d9bc 24232c 282a33 d0cdb8 292430",.13,.73,.042],
 dove:["珠颈斑鸠","a97d61 e2baa0 ad9d95 654d44 d8ad85 51444a",.325,.97,.042],
 collar:["领鸠型","a6897b dccac0 989195 736469 dbb999 493939",.29,.95,.039],
 wax:["太平鸟型","b49079 e5c1a5 bc8b72 403e45 ebc78e 39262a",.185,.68,.055],
 blue:["灰喜鹊","988f84 f4e8d7 1d1f26 688bad b6d1df 353334",.33,1.62,.041],
 black:["乌羽长尾型","272532 302e38 191724 171822 686274 393134",.275,1.19,.049],
 brow:["白眉雀型","967357 e5cfad 503836 473534 e5cfaf 72563e",.146,.71,.05],
 redcap:["朱顶雀型","a99b82 f6e6cd 9b2636 63544a ded1b8 cda474",.126,.66,.065],
 willow:["柳莺型","838151 ece2bc 85805d 615d3e bdb284 6a4734",.116,.66,.031],
 rose:["朱翅型","7b7950 e4be8c 727244 93344b e6a893 813c35",.146,.89,.047],
 leaf:["褐羽小禽","927654 e9d5b0 9e8366 685447 c9a982 6a5040",.122,.66,.038],
 cheek:["白颊长尾型","796758 b6a18f 584840 453738 927860 302527",.28,1.03,.043],
 creek:["黑白溪禽","2a3646 fcfaec 141721 1f2736 efeada 2d2625",.19,.99,.036],
 rock:["青首赤腹型","425568 c47042 69899c 233547 a3bdc5 302523",.217,.84,.04],
 streak:["纵纹雀型","927458 d6bc91 96795a 483830 d6af79 594437",.159,.68,.046]
};
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
mat.onBeforeCompile=shader=>{
 shader.vertexShader="varying vec3 plume;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nplume=position;");
 shader.fragmentShader="varying vec3 plume;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
 vec3 cell=plume*vec3(119.,187.,45.);
 cell.y+=8.*sin(plume.z*3.+plume.x*2.);
 float vane=fract(sin(dot(floor(cell),vec3(21.21,57.13,9.33)))*7437.);
 diffuseColor.rgb*=.87+.35*vane;
 `);
};
export function joint(p,x=0,y=0,z=0){
 const n=new T.Group();n.position.set(x,y,z);p.add(n);return n;
}
export function batch(parent,material=mat){
 const parts=[];
 function put(g,c,p,q){
  if(q)g.applyQuaternion(q);
  if(p)g.translate(...p);
  const col=new T.Color(c),a=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<a.length;i+=3)col.toArray(a,i);
  g.setAttribute('color',new T.BufferAttribute(a,3));parts.push(g);
 }
 function oval(c,x,y,z,w,h,d,pitch=0,yaw=0,roll=0){
  put(new T.SphereGeometry(1,10,7).scale(w,h,d),c,[x,y,z],new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll)));
 }
 function line(c,a,b,r,t=r){
  const v=new V(...b).sub(new V(...a));
  put(new T.CylinderGeometry(t,r,v.length(),6),c,new V(...a).addScaledVector(v,.5).toArray(),new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()));
 }
 function finish(){
  if(!parts.length)return;
  const g=mergeGeometries(parts);for(const p of parts)p.dispose();
  const mesh=new T.Mesh(g,material);parent.add(mesh);return mesh;
 }
 return {put,oval,line,finish};
}
// Continuous cross sections from rump through breast to throat, and nape through forehead.
// Each section gives longitudinal position, centre height, half breadth and depth.
function mantle(builder,rows,top,bottom,mark){
 const N=48,M=(rows.length-1)*6;
 const curve=new T.CatmullRomCurve3(rows.map(([z,y,w])=>new V(z,y,w)),false,'catmullrom',.35);
 const depth=new T.CatmullRomCurve3(rows.map((r,i)=>new V(i,r[3],0)),false,'catmullrom',.35);
 const g=new T.PlaneGeometry(1,1,N,M),p=g.attributes.position,colors=[];
 for(let j=0;j<=M;j++){
  const u=j/M,{x:z,y,z:w}=curve.getPointAt(u);
  const h=depth.getPoint(curve.getUtoTmapping(u)).y;
  for(let i=0;i<=N;i++){
   const angle=i/N*Math.PI*2,s=Math.sin(angle),c=Math.cos(angle);
   p.setXYZ(j*(N+1)+i,w*s,y+h*c,z);
   const col=mark?.(u,c,s)||bottom.clone().lerp(top,T.MathUtils.smoothstep(c,-.34,.52));
   colors.push(...col.multiplyScalar(1.72+.074*Math.sin(i*31+j*4.32)).toArray());
  }
 }
 g.computeVertexNormals();
 const mesh=new T.Mesh(g,mat);
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 builder.add(mesh);
}
const templates=new Map();
export function buildBird(parent,type){
 const [name,hex,length,tail,bill]=types[type];
 if(!templates.has(type)){
 const [back,belly,cap,wing,edge,beak]=hex.split(' ').map(h=>new T.Color('#'+h));
 const root=new T.Group(), chest=joint(root,0,.29,0), head=joint(chest,0,.49,.377);
 chest.name='chest';head.name='head';
 const body=batch(chest),face=batch(head),feet=batch(root);
 const dark='#1d1920',ivory='#fff4d7',isDove=['dove','collar'].includes(type);
 const broad=isDove||type==='myna', tiny=type==='whiteeye';
 const w=broad?.316:.276;
 if(isDove){head.position.set(0,.56,.407);body.oval(cap,0,.406,.306,.19,.265,.2,-.33)}
 if(type==='myna'||type==='black'||type==='cheek')head.position.set(0,.55,.416);
 if(type==='myna'||type==='black')body.oval(back,0,.421,.278,.21,.27,.217,-.27);
 mantle(chest,[[-.703,.27,.006,.012],[-.51,.279,.14,.12],[-.2,.241,w*.93,.252],[.04,.223,w,.289],[.265,.249,w*.88,.261],[.42,.323,.179,.204],[.518,.408,.103,.119],[.55,.441,.001,.005]],back,belly);
 const r=isDove?.161:tiny?.197:.187;
 head.scale.setScalar(r/.2);
 mantle(head,[[-.285,-.045,.001,.002],[-.208,-.011,.136,.153],[-.085,.008,.19,.201],[.049,.012,.185,.19],[.148,.015,.135,.135],[.221,.002,.052,.052],[.238,0,.002,.002]],cap,belly,(u,c)=>{
   if(type==='sparrow'&&c<-.44&&u>.61)return new T.Color(dark);
   if(type==='creek'||type==='black'||type==='myna')return cap.clone();
   if(type==='redcap'&&c<.74)return back.clone();
   if(['tit','cheek','sparrow','blue'].includes(type)&&c<.05)return new T.Color(ivory);
   if(['brow','willow'].includes(type)&&c>.15&&c<.4)return new T.Color(ivory);
   if(type==='wax'&&Math.abs(c)<.18)return new T.Color(dark);
 });
 const billLength=.165+(.075-bill)*2.6;
 face.line(beak,[0,0,.151],[0,-.02,.16+billLength],bill,.002);
 face.line(beak.clone().multiplyScalar(.55),[0,-bill*.56,.155],[0,-.025,.15+billLength],bill*.58,.001);
 for(let i=-4;i<=4;i++){
  if(type==='myna'||type==='wax')face.oval(cap,i*.016,.197,type==='wax'?-.175:.107,.017,.026,.148,type==='wax'?.28:-.98,i*.048);
  const l=tail*(1-.018*Math.abs(i));
  body.oval(i%2?wing:wing.clone().multiplyScalar(1.3),i*.026,.217,-.5-l*.5,.041,.017,l*.557,-.146,-i*.036);
 }
 for(const s of [-1,1]){
  const x=.091*s;
  feet.line('#865943',[x,.347,.046],[x,.178,-.059],.023,.016);
  feet.line('#936a52',[x,.178,-.059],[x,.021,0],.016,.011);
  for(const d of [-1,0,1,2]){
   const z=d===2?-.076:.085,xx=x+(d===2?0:d*.043);
   feet.line('#95664b',[x,.022,0],[xx,.002,z],.013,.009);
   feet.line('#503c32',[xx,.002,z],[xx,-.048,z*.85],.009,.002);
  }
  if(type==='hwamei')face.oval(ivory,s*.18,.049,-.052,.014,.012,.113,.16);
  if(type==='dove')for(let i=-2;i<=2;i++)for(const j of [-1,1])
   body.oval(ivory,s*.207,.428+i*.018+j*.012,.218+i*.032-j*.006,.007,.008,.009);
  const ring=tiny||type==='hwamei'?.054:.039;
  face.oval(tiny||type==='hwamei'?ivory:'#c89558',s*.186,.026,.051,.014,ring,ring);
  face.oval('#120f13',s*.192,.026,.051,.013,.032,.032);
  face.oval('#fffdf1',s*.205,.038,.062,.004,.007,.008);
  if(type==='sparrow')face.oval(dark,s*.18,-.055,-.071,.016,.04,.046);
  if(type==='tit'||type==='blue')face.oval(dark,s*.185,.018,-.057,.014,.021,.115,-.05);
  if(['sparrow','streak','rock','brow','redcap'].includes(type)){
   for(let i=0;i<16;i++){
    const a=.22+i*.071;
    const z=.056+.128*Math.sin(i*13);
    const x=s*(w-.037*z)*Math.cos(a);
    body.oval(i%3?back:wing,x,.222-.286*Math.sin(a),z,.008,.01,.043,-.24,s*.08);
   }
  }
  if(isDove)body.oval('#2a2829',s*.153,.428,.218,.055,.034,.124,-.51);
  // Primaries overlap below three rows of scalloped coverts.
  const folded=joint(chest);folded.name='fold'+s;const f=batch(folded);
  for(let i=0;i<8;i++){
    f.oval(i%2?wing:wing.clone().multiplyScalar(1.3),s*(w-.101+i*.009),.308-i*.019,-.363+i*.028,.036,.037,.479-i*.025,-.206,s*.29);
  }
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
   const yy=.387-i*.037+j*.009,zz=-.268+j*.151+i*.017;
   const barred=['sparrow','brow','streak','tit','rock','redcap'].includes(type);
   const hem=barred?edge:wing.clone().lerp(edge,isDove?.72:.31);
   const xx=s*(w+.023-.013*Math.abs(i-3)-.021*Math.abs(j-1));
   f.oval(hem,xx,yy,zz,.044,.047,.117,-.23,s*.109);
   f.oval(j===2?back:wing,xx+s*.005,yy+.006,zz+.019,.044,.043,.109,-.23,s*.109);
   f.line(hem,[xx+s*.049,yy,zz],[xx+s*.042,yy-.018,zz-.069],.002,.0006);
  }
  for(let i=0;i<11;i++){
   const yy=.398-i*.018;
   f.line(wing.clone().lerp(edge,.35),[s*(w+.025),yy,-.095],[s*(w+.009),yy-.05,-.38+i*.012],.0035,.0007);
  }
  if(isDove||type==='sparrow'||type==='rock'){
    for(let row=0;row<3;row++)for(let i=0;i<5;i++){
      const z=-.23+.098*i+.034*(row%2),y=.369-.063*row+.026*i;
      const x=s*(w+.058-.008*Math.abs(i-2));
      const radius=isDove?.05:.034;
      f.oval(edge,x,y,z,.013,radius*.78,radius*1.28,-.29);
      f.oval(wing,x+s*.004,y+.005,z+.011,.012,radius*.67,radius*1.14,-.29);
    }
  }
  f.finish();
  const pivot=joint(chest,s*.19,.353,.14);pivot.name='wing'+s;
  const outer=joint(pivot,s*.55,0,-.03);outer.name='tip'+s;
  for(const [part,len] of [[pivot,.66],[outer,1.04]]){
    const fan=batch(part);
    for(let i=0;i<9;i++)fan.oval(i%2?wing:back,s*len*.45,0,-i*.065,len*.57,.024,.091,0,s*i*.039);
    fan.finish();
  }
 }
 feet.finish();face.finish();body.finish();
 templates.set(type,root);
 }
 const root=templates.get(type).clone();parent.add(root);root.name=name;
 root.scale.setScalar(length/(1.26+tail));
 const get=n=>root.getObjectByName(n);
 return {root,chest:get('chest'),head:get('head'),wings:[-1,1].map(s=>({fold:get('fold'+s),pivot:get('wing'+s),tip:get('tip'+s),s}))};
}
