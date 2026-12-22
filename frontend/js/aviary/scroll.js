import * as T from "../../assets/vendor/three/three.module.js";
import {groundHeight,makeRandom,streamQuery,supportHeight} from "../environment.js";
import {register} from "../../assets/baiqin/register.js";
import {riverTree} from "./habitat.js";

// 按明·边景昭《三友百禽图》在松梅下与近景溪畔补置错落小石群，专供百禽停歇与石间觅食，不改动 environment-g56 主溪石。
function buildBaiqinStones(parent,centre,grove){
 const rand=makeRandom(8841);
 const group=new T.Group();
 group.name="三友百禽小石群";
 parent.add(group);
 const mat=new T.MeshStandardMaterial({
  vertexColors:true,roughness:.94,metalness:.02,flatShading:true
 });
 // 三组错落坡石：主石前坡（松梅下）、近中景溪畔（默认全景清晰可见）、竹缘小石
 const specs=[
  [centre.x-2.6,centre.z-2.2,.85,.62,.74],[centre.x-1.6,centre.z-2.8,.62,.44,.58],
  [centre.x-3.4,centre.z-1.4,.54,.38,.52],[centre.x-0.6,centre.z-3.3,.78,.56,.68],
  [centre.x+1.1,centre.z-3.6,.68,.48,.62],[centre.x-2.1,centre.z-0.6,.58,.42,.54],
  [-5.6,-4.4,.96,.72,.82],[-4.5,-5.1,.68,.48,.62],[-6.4,-3.6,.60,.42,.55],
  [-3.6,-4.0,.52,.36,.48],[-4.9,-3.2,.74,.54,.66],[-2.4,-2.4,.84,.60,.72],
  [-7.2,1.6,.82,.58,.72],[-6.2,2.3,.56,.40,.52],[-8.0,2.5,.48,.34,.46],
  [1.6,3.8,.78,.56,.68],[2.6,4.5,.58,.42,.54],[0.5,4.4,.50,.36,.46]
 ];
 const stones=[];
 for(let idx=0;idx<specs.length;idx++){
  let [x,z,sx,sy,sz]=specs[idx];
  let ok=false;
  for(let t=0;t<24;t++){
   const ox=t?Math.cos(t*2.1)*t*.22:0,oz=t?Math.sin(t*2.1)*t*.22:0;
   const cx=x+ox,cz=z+oz,q=streamQuery(cx,cz);
   if(q.d<q.halfW+.45)continue;
   if(grove.bamboos.some(b=>Math.hypot(b.x-cx,b.z-cz)<b.radius+Math.max(sx,sz)*.65))continue;
   x=cx;z=cz;ok=true;break;
  }
  if(!ok)continue;
  const geo=new T.IcosahedronGeometry(1,1);
  const pos=geo.attributes.position;
  const colors=new Float32Array(pos.count*3);
  const baseTone=idx%3===0?[0.54,0.55,0.56]:idx%3===1?[0.58,0.55,0.50]:[0.49,0.52,0.54];
  const nSeed=idx*13.7+1.9;
  for(let i=0;i<pos.count;i++){
   let vx=pos.getX(i),vy=pos.getY(i),vz=pos.getZ(i);
   const f=1+.26*Math.sin(vx*2.8+nSeed)+.22*Math.cos(vz*2.5-nSeed)+.14*Math.sign(Math.sin(vy*3.6+vx*2.1));
   vx*=f;vz*=f;
   vy=vy>0?vy*(.68+.14*Math.sin(vx*2.2+vz*1.9+nSeed)):vy*.82;
   pos.setXYZ(i,vx,vy,vz);
  }
  geo.computeVertexNormals();
  const norm=geo.attributes.normal;
  for(let i=0;i<pos.count;i++){
   const ny=norm.getY(i),py=pos.getY(i);
   const shade=.72+.30*Math.max(0,ny)+.08*(py+.5);
   const snow=ny>.68?Math.min(.32,(ny-.68)*1.05):0;
   colors[i*3]=Math.min(1,baseTone[0]*shade+snow);
   colors[i*3+1]=Math.min(1,baseTone[1]*shade+snow);
   colors[i*3+2]=Math.min(1,baseTone[2]*shade+snow*1.04);
  }
  geo.setAttribute("color",new T.BufferAttribute(colors,3));
  geo.computeBoundingBox();
  const mesh=new T.Mesh(geo,mat);
  mesh.scale.set(sx,sy,sz);
  mesh.rotation.y=rand()*Math.PI*2;
  const gy=groundHeight(x,z);
  const minY=geo.boundingBox.min.y*sy;
  mesh.position.set(x,gy-minY-sy*.22,z);
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  mesh.updateWorldMatrix(true,false);
  const topVerts=[];
  const wp=new T.Vector3();
  for(let i=0;i<pos.count;i++){
   wp.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
   topVerts.push(wp.clone());
  }
  const maxY=Math.max(...topVerts.map(v=>v.y));
  const plateau=topVerts.filter(v=>v.y>=maxY-Math.max(.08,sy*.18));
  const perchPts=[];
  const sorted=[...plateau].sort((a,b)=>b.y-a.y);
  for(const v of sorted){
   if(perchPts.every(p=>p.distanceToSquared(v)>.045))perchPts.push(v.clone());
   if(perchPts.length>=3)break;
  }
  if(!perchPts.length)perchPts.push(new T.Vector3(x,maxY,z));
  stones.push({mesh,center:new T.Vector3(x,gy,z),radius:Math.max(sx,sz),perchPts});
 }
 return stones;
}

// A single permanent habitat. Camera presets only read its coordinates.
export function buildScroll(parent,grove,rocks=[]){
 const bank=rocks.filter(m=>{
  const {x,z}=m.position,q=streamQuery(x,z);
  return Math.abs(q.d-q.halfW)<2;
 });
 const height=m=>(m.geometry.userData.height||1)*m.scale.y;
 const stone=bank.sort((a,b)=>height(b)-height(a))[0];
 const centre=stone?.position.clone()??new T.Vector3(6,0,-28);
 centre.y=groundHeight(centre.x,centre.z);
 const yaw=-Math.PI/2;
 const at=(x,y,z)=>new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(0,1,0),yaw).add(centre);
 const bambooHeight=Math.max(13.835,...grove.bamboos.filter(b=>Math.hypot(b.x-centre.x,b.z-centre.z)<7).map(b=>b.height));
 const pine=riverTree(parent,true,at(-2.43,0,-2.08),yaw+.16,bambooHeight*1.045);
 // Keep the pine fixed. Rotate the plum about its collar, viewed from above.
 const plumFoot=pine.root.userData.rootCentre.clone().add(new T.Vector3(.28,0,1.04));
 const plum=riverTree(parent,false,plumFoot,yaw-.19+Math.PI/3+Math.PI/2,bambooHeight*1.1*(2/3));
 const smallStones=buildBaiqinStones(parent,centre,grove);
 const rockPerches=smallStones.flatMap(s=>s.perchPts.map(pt=>({pt,stone:s})));

 const slots=[pine,plum].flatMap(tree=>tree.seats.map((home,i)=>({home,away:tree.refuge[i]})));
 const refuge=slots.map(s=>s.away);
 const canopyLimit=Math.min(48,slots.length*2-register.length);
 let allocated=false;
 const growth=[pine,plum].map(({root,seats,refuge},i)=>{
  const pivot=root.userData.foot,scale=root.scale.x;
  root.userData.initialScale=scale;
  const points=[root.position,...seats,...refuge].map(p=>[p,p.clone().sub(pivot)]);
  return seconds=>{
   const f=1+.018*(1-Math.exp(-seconds/(i?2600:3600)));
   root.scale.setScalar(scale*f);
   for(const [p,offset] of points)p.copy(pivot).addScaledVector(offset,f);
  };
 });
 function grow(t){for(const update of growth)update(t)}
 const sites=new Map(),ground=[];
 // 按《三友百禽图》画幅层次分派：上中段入松梅枝头，下段（y>=1450）落新设小石与近景溪畔雪地觅食
 slots.sort((a,b)=>b.home.y-a.home.y);
 let rockCursor=0,forageCursor=0;
 const forageAnchors=[
  new T.Vector3(-4.2,0,-3.6),new T.Vector3(-2.8,0,-1.8),new T.Vector3(3.8,0,-2.6)
 ];
 for(const [id,type,x,y,pose] of [...register].sort((a,b)=>Number(a[1]==="rock"||a[3]>=1450)-Number(b[1]==="rock"||b[3]>=1450)||a[3]-b[3])){
  const isLower=y>=1450||type==="rock"||type==="hwamei";
  if(!isLower&&!allocated&&sites.size<canopyLimit){
   const rank=s=>Math.abs(s.home.z-centre.z-(x-630)*.014)+2*(slots[0].home.y-s.home.y);
   const slot=slots.slice(0,12).reduce((a,b)=>rank(a)<rank(b)?a:b);
   sites.set(id,slot);refuge.splice(refuge.indexOf(slot.away),1);slots.splice(slots.indexOf(slot),1);
   continue;
  }
  if(!allocated){
   // Only vacant branch seats are available to birds startled on the bank.
   for(const s of slots)refuge.push(s.home);
   allocated=true;
  }
  while(rockCursor<rockPerches.length){
   const p=rockPerches[rockCursor].pt;
   if(p.y>=supportHeight(p.x,p.z)-.01&&![...sites.values()].some(s=>s.home.distanceToSquared(p)<.17))break;
   rockCursor++;
  }
  if(pose!=="feed"&&rockCursor<rockPerches.length&&[...sites.values()].filter(s=>s.onStone).length<13){
   const rp=rockPerches[rockCursor++];
   const away=refuge.pop();
   sites.set(id,{home:rp.pt.clone(),away,forage:false,onStone:true});
   continue;
  }
  const anchor=forageAnchors[Math.floor(forageCursor/7)%forageAnchors.length];
  forageCursor++;
  let home;
  for(let i=0;i<120;i++){
   const ang=i*2.399+forageCursor*.7;
   const rad=.75+(i*.055);
   home=new T.Vector3(anchor.x+Math.cos(ang)*rad,0,anchor.z+Math.sin(ang)*rad);
   const q=streamQuery(home.x,home.z);
   if(q.d<q.halfW+.32||ground.some(v=>v.distanceToSquared(home)<.14))continue;
   if(smallStones.some(s=>Math.hypot(s.center.x-home.x,s.center.z-home.z)<s.radius*.85))continue;
   if(grove.bamboos.some(b=>Math.hypot(b.x-home.x,b.z-home.z)<b.radius+.18))continue;
   break;
  }
  ground.push(home.clone());
  home.y=supportHeight(home.x,home.z);
  sites.set(id,{home,away:refuge.pop(),forage:home.y-groundHeight(home.x,home.z)<.08});
 }
 function frame(preset,index,camera,eye,look){
  if(preset==="scroll"&&index===3){
   const group=[...sites.values()].filter(s=>s.forage).slice(0,7);
   look.set(0,0,0);
   for(const b of group)look.add(b.home);
   look.multiplyScalar(1/group.length);look.y+=.14;
   eye.copy(look).add(new T.Vector3(.5,1.32,2.4));
   return;
  }
  const views=[[-2,7.4,1,21,6],[-6,11,0,10,2],[-3,7,-4,8,2],[0,3.2,0,5,4]];
  const [x,y,z,size,rise]=preset==="pine"?[-6.7,7,0,18,3]:preset==="plum"?[-4,5.7,-4,13.8,2]:views[index];
  const distance=size*Math.max(1,1.45/camera.aspect)/(2*Math.tan(camera.fov*Math.PI/360));
  look.copy(at(x,y,z));const turn=preset==="pine"?-.48:preset==="plum"?2.13:[-.25,-.5,2.13,.64][index];
  eye.copy(at(x+distance*Math.sin(turn),y+rise,z+distance*Math.cos(turn)));
 }
 return {grow,pine:pine.root,plum:plum.root,stone,smallStones,centre,bambooHeight,sites,yaw,frame};
}
