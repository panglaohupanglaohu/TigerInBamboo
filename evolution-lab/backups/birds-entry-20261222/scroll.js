import * as T from "../../assets/vendor/three/three.module.js";
import {groundHeight,streamQuery,supportHeight} from "../environment.js";
import {register} from "../../assets/baiqin/register.js";
import {riverTree} from "./habitat.js";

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
 const slots=[pine,plum].flatMap(tree=>tree.seats.map((home,i)=>({home,away:tree.refuge[i]})));
 const refuge=slots.map(s=>s.home);
 const sites=new Map(),ground=[];
 // Assign from the crown down, using real branch points and the existing rock surfaces.
 slots.sort((a,b)=>b.home.y-a.home.y);
 for(const [id,type,x,y] of [...register].sort((a,b)=>a[3]-b[3])){
  if(slots.length){
   const rank=s=>Math.abs(s.home.z-centre.z-(x-630)*.014)+2*(slots[0].home.y-s.home.y);
   const slot=slots.slice(0,12).reduce((a,b)=>rank(a)<rank(b)?a:b);
   sites.set(id,slot);slots.splice(slots.indexOf(slot),1);
   continue;
  }
  let home;
  for(let i=0;i<150;i++){
   home=at((x-630)*.006+Math.sin(i*2.4)*i*.045,0,-1.7+(y-2100)*.002-Math.cos(i*2.4)*i*.045);
   const q=streamQuery(home.x,home.z);
   if(q.d<q.halfW+.25||ground.some(v=>v.distanceToSquared(home)<.1))continue;
   if(grove.bamboos.some(b=>Math.hypot(b.x-home.x,b.z-home.z)<b.radius+.16))continue;
   break;
  }
  ground.push(home.clone());
  home.y=supportHeight(home.x,home.z);
  sites.set(id,{home,away:refuge[ground.length-1],forage:home.y-groundHeight(home.x,home.z)<.05});
 }
 function frame(preset,index,camera,eye,look){
  const views=[[-2,7.4,1,21,6],[-6,11,0,10,2],[-3,7,-4,8,2],[0,3.2,0,5,4]];
  const [x,y,z,size,rise]=preset==='pine'?[-6.7,7,0,18,3]:preset==='plum'?[-4,5.7,-4,13.8,2]:views[index];
  const distance=size*Math.max(1,1.45/camera.aspect)/(2*Math.tan(camera.fov*Math.PI/360));
  look.copy(at(x,y,z));const turn=preset==="pine"?-.48:preset==="plum"?2.13:[-.25,-.5,2.13,.64][index];
  eye.copy(at(x+distance*Math.sin(turn),y+rise,z+distance*Math.cos(turn)));
 }
 return {pine:pine.root,plum:plum.root,stone,centre,bambooHeight,sites,yaw,frame};
}
