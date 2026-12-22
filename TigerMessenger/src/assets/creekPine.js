// Port of frontend/js/aviary/oldPine.js, using the game's Three instance.
// Keep seed 416 and the reflected profile of the original second-index pine.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
function makeRandom(seed){
 let s=seed>>>0;
 return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
}
function batch(parent,material){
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
function materials(){
const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
bark.onBeforeCompile=s=>{
 s.vertexShader="varying vec3 pineP;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\npineP=position;");
 s.fragmentShader=`
 varying vec3 pineP;
 vec3 seedP(vec3 p){
   p=fract(p*vec3(.1031,.103,.0973));
   p+=dot(p,p.yxz+33.33);
   return fract((p.xxy+p.yxx)*p.zyx);
 }
 `+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
 vec3 cell=pineP*vec3(21.,16.,21.)+.07*sin(pineP.yzx*123.);
 vec3 f=fract(cell);
 float d1=5.,d2=5.,shade=0.;
 for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec3 o=vec3(float(i),float(j),float(k));
   vec3 r=seedP(floor(cell)+o);
   vec3 v=o+.13+.74*r-f;
   float d=dot(v,v);
   if(d<d1){d2=d1;d1=d;shade=r.x;}else d2=min(d2,d);
 }
 float ridge=smoothstep(.008,.125,d2-d1);
 float fleck=seedP(floor(pineP*240.)).x;
 diffuseColor.rgb*=(.36+.68*ridge)*(.72+.56*shade)*(.8+.35*fleck);
 `);
};
const leafMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});

return {bark,leafMat};
}
function oldPine(root,index,groundHeight){
 const {bark,leafMat}=materials();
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
  const curve=new T.CatmullRomCurve3(points),sides=r0>.05?14:7,n=points.length*5;
  const g=new T.TubeGeometry(curve,n,1,sides,false),pos=g.attributes.position;
  for(let i=0;i<=n;i++){
   const t=i/n,c=curve.getPointAt(t),r=T.MathUtils.lerp(r0,r1,t);
   for(let j=0;j<=sides;j++){
    const id=i*(sides+1)+j,a=j*2*Math.PI/sides;
    const k=1+.08*Math.sin(a*3+t*12)+.055*Math.sin(a*5-t*23)+.052*Math.sin(t*58);
    const v=new V().fromBufferAttribute(pos,id).sub(c).multiplyScalar(r*k).add(c);
    pos.setXYZ(id,v.x,v.y,v.z);
   }
  }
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
 pineNeedles(root,tufts,seats.map(p=>root.worldToLocal(p.clone())),rand,leafMat);
 root.userData={seats,refuge,asset:'old-pine',revision:1,tufts:tufts.length};
 return {seats,refuge,root};
}

function pineNeedles(root,tufts,seats,rand,leafMat){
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
  lod.addLevel(new T.Mesh(g,leafMat),distance,.12);
 }
 root.add(lod);
}

export function createCreekPine(soil){
 const group=new T.Group(),tree=new T.Group();
 group.name='moon-lake-pine-5-windswept';
 tree.name='溪涧松';
 // Recenter on path[1] so the existing collider and planting stay put.
 const rand=makeRandom(416),w=.0051+rand()*.0006;
 tree.position.set((642+Math.sin(3.08)*13-390)*w,0,-.09*Math.sin(3));
 group.add(tree);
 oldPine(tree,2,soil);
 const box=new T.Box3().setFromObject(group);
 const report={id:5,role:'windswept',source:'creek-pine-416',rootRadius:1.55,
  localBounds:{min:box.min.toArray(),max:box.max.toArray()},meshes:0,triangles:0};
 group.traverse(o=>{if(o.isMesh){
  report.meshes++;report.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
 }});
 group.userData.moonLakePine=report;
 return {group,report,dispose(){
  group.removeFromParent();
  const mats=new Set();
  group.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material)}});
  mats.forEach(m=>m.dispose());
 }};
}
