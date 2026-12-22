import {solveSong} from '../procgen/landscape/song-plan.js';
import {deckPlots,neighbors,FLOOR_HEIGHT} from '../procgen/landscape/bays.js';
import {buildPavilion} from '../procgen/landscape/pavilion.js';
import {roadSocket} from '../procgen/landscape/road-socket.js';
import {bridgeWalk} from '../procgen/landscape/bridge-walk.js';
import {portico} from '../procgen/landscape/portico.js';
import {porticoMesh} from '../procgen/landscape/portico-mesh.js';
import {landing} from '../procgen/landscape/landing.js';

// Choose once from the actual road. Local +Z points from the lake to the road.
export function chooseLanding(terrain,town){
 const {index,scale,world}=town;
 const road=terrain.route.points;
 for(let i=0;i<road.length-1;i+=3){
  const p=roadSocket(terrain.roadSurface,i),radius=Math.hypot(p.x,p.z),length=13;
  if(radius<length+8)continue;
  const {nx,nz}=p;
  const local=(u,v)=>[p.x+u*nz+(v-length)*nx,p.z-u*nx+(v-length)*nz];
  const floor=p.y;
  if(!Number.isFinite(floor)||floor<terrain.waterY+.45||floor>terrain.waterY+1.65)continue;
  let ok=true;
  const cells=new Set();
  for(let v=-3;v<=length&&ok;v+=.5){
   const side=v<=3?6:1.25;
   for(let u=-side;u<=side;u+=.5){
    const [x,z]=local(u,v),c=index.cellAt(x/scale,z/scale);
    if(!c||world.solid[c.id]||world.rock[c.id]||world.river[c.id]||terrain.isProtected(x,z)
      ||(v<=3&&(!terrain.inLake(x,z)||!town.allowed(c)))
      ||(v>3&&!terrain.inLake(x,z)&&terrain.route.nearest(x,z).distance>2.1&&!town.bankFree(x,z))
      ||terrain.height(x,z)>floor+.015){ok=false;break;}
    cells.add(c.id);
   }
  }
  if(!ok)continue;
  const bed=(u,v)=>terrain.height(...local(u,v))-floor;
  const canBuild=(col,row)=>{
   for(let du=-2;du<=2;du+=.5)for(let dv=-3;dv<=3;dv+=.5){
    const [x,z]=local(col*3+du,row*6+dv),c=index.cellAt(x/scale,z/scale);
    if(!c||!terrain.inLake(x,z)||!town.allowed(c)||terrain.isProtected(x,z)
     ||world.solid[c.id]||world.rock[c.id]||world.river[c.id]||terrain.height(x,z)>=floor-.3)return false;
   }
   return true;
  };
  return {i,length,cells:[...cells],bed,canBuild,origin:local(0,0),floor,yaw:Math.atan2(nx,nz)};
 }
 throw Error('没有找到避开存档和保护区的连续临水地块');
}

function dispose(group){
 const assets=new Set();
 group.traverse(m=>{
  if(m.isInstancedMesh)m.dispose();
  if(m.isMesh){assets.add(m.geometry);assets.add(m.material);}
 });
 group.removeFromParent();
 for(const a of assets)a.dispose();
}

// Probe the centre and both sides of a 1.4 m passage using rendered geometry.
export function checkPassage(T,deck,structure,length){
 deck.updateWorldMatrix(true,true);structure.updateWorldMatrix(true,true);
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
 let checks=0;
 for(const x of [-.7,0,.7])for(let z=length-.1;z>=-2.3;z-=.2){
  const p=new T.Vector3(x,.2,z);
  ray.set(p,down);ray.far=.24;
  const hit=ray.intersectObject(deck,true)[0];
  if(!hit||Math.abs(hit.point.y)>.025)throw Error('桥面或入口失去支撑');
  p.y=.04;ray.set(p,up);ray.far=1.96;
  if(ray.intersectObjects([deck,structure],true).length)throw Error('入口净空不足');
  checks++;
 }
 return checks;
}

export function createPorticoPreview(T,root,terrain,town,site=chooseLanding(terrain,town)){
 const group=new T.Group(),permit=new Map(),beds=new Map();
 let deck,footprint;
 const bed=(x,z)=>{
  const key=`${x},${z}`;
  if(!beds.has(key))beds.set(key,site.bed(x,z));
  return beds.get(key);
 };
 function allowed(x,z){
  if(!x&&z>0)return false;
  if(!site.mountain&&!z&&Math.abs(x)<=1)return true;
  const key=`${x},${z}`;
  if(!permit.has(key))permit.set(key,site.canBuild(x,z));
  return permit.get(key);
 }
 const {i,length,origin:[x,z],floor,yaw}=site;
 group.name='BUILD-04';group.position.set(x,floor,z);group.rotation.y=yaw;
 group.scale.setScalar(site.scale??1);
 const version=town?.world.version;
 function show(style,value=7,finish='auto',colors){
  if(site.valid&&!site.valid())throw Error('岩体已变化，请重新选址');
  if(town?.world.version!==version)throw Error('存档已变化，请重新选址');
  if(colors?.anchor&&site.anchor!==colors.anchor)throw Error('原岩台已变化，保留旧稿，未自动迁移');
  const editing=style==='bays';
  const plots=deckPlots(editing?value:0);
  if(plots.some(([x,z])=>!allowed(x,z)))throw Error('木台超出可建区或与现有建筑冲突');
  const shape=plots.map(([x,z])=>`${x},${z}`).sort().join(';');
  const candidate=shape===footprint?deck:landing(T,length,bed,site.drop,plots);
  const next=new T.Group();
  let info;
  if(editing)info=buildPavilion(T,next,plots,finish,colors);
  else{
   const plan=portico(style);
   next.add(porticoMesh(T,plan,style));
   info={parts:plan.parts.length};
  }
  next.name=style;
  // Validate in the construction frame before replacing the previous preview.
  const prior=group.children[1];
  candidate.removeFromParent();
  let checks;
  try{checks=checkPassage(T,candidate,next,length);}
  catch(e){
   dispose(next);
   if(candidate!==deck)dispose(candidate);
   else{prior.removeFromParent();group.add(deck,prior);}
   throw e;
  }
  const helpers=colors?.helpers!==false;
  if(editing){
   const occupied=new Set(plots.map(([x,z])=>`${x},${z}`)),extensions=[];
   for(const [x,z,h] of plots){
    if(!h&&helpers){
     const pad=new T.Mesh(new T.PlaneGeometry(2.88,3.9),new T.MeshBasicMaterial({
      color:0xa7e4d6,transparent:true,opacity:.42,depthWrite:false}));
     pad.rotation.x=-Math.PI/2;
     pad.position.set(x*3,.025,z*6);
     pad.userData.helper=true;next.add(pad);
    }
    for(const [dx,dz] of neighbors){
     const a=x+dx,b=z+dz,key=`${a},${b}`;
     if(occupied.has(key)||!allowed(a,b))continue;
     occupied.add(key);extensions.push([a,b]);
    }
   }
   info.extensions=extensions;
   for(const [x,z] of helpers?extensions:[]){
    const pad=new T.Mesh(new T.PlaneGeometry(2.8,5.7),new T.MeshBasicMaterial({
     color:0x77e4d6,transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide}));
    pad.rotation.x=-Math.PI/2;pad.position.set(x*3,.02,z*6);
    pad.name='deck-extension';pad.userData.extend=[x,z];
    const disc=new T.Mesh(new T.CircleGeometry(.57,24),new T.MeshBasicMaterial({color:0x135057,side:T.DoubleSide}));
    disc.position.z=.025;pad.add(disc);
    for(const [w,h] of [[.72,.15],[.15,.72]]){
     const line=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:0xffdf98,side:T.DoubleSide}));
     line.position.z=.045;pad.add(line);
    }
    pad.userData.helper=true;next.add(pad);
   }
  }
  if(prior)dispose(prior);
  if(deck&&deck!==candidate)dispose(deck);
  deck=candidate;footprint=shape;
  group.add(deck,next);
  if(!group.parent)root.add(group);
  group.updateWorldMatrix(true,true);
  group.userData={anchor:site.anchor,mountain:!!site.mountain,style,road:i,cells:site.cells,checks,...info};
  return group.userData;
 }
 const point=(a,b,c)=>group.localToWorld(new T.Vector3(a,b,c));
 function look(camera,{eye,target}){
  camera.position.copy(point(...eye));
  camera.up.set(0,1,0).transformDirection(group.matrixWorld);
  camera.lookAt(point(...target));camera.updateMatrixWorld(true);
 }
 function pick(camera,u,v){
  if(group.userData.style!=='bays'||![u,v].every(Number.isFinite))return -1;
  camera.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  ray.setFromCamera({x:u,y:v},camera);
  const hit=ray.intersectObject(group,true).find(h=>h.object.visible&&h.object.parent.visible);
  if(!hit)return -1;
  const extend=hit.object.userData.extend??hit.object.parent.userData.extend;
  if(extend)return extend;
  const local=group.worldToLocal(hit.point);
  const section=hit.object.parent.userData.span?hit.object.parent:hit.object.parent.parent;
  const span=section.userData.span;
  const x=span?Math.max(span[0],Math.min(span[1],local.x)):local.x;
  const z=span?section.position.z:local.z;
  return group.userData.plots.findIndex(([i,j])=>i===Math.round(x/3)&&j===Math.round(z/6));
 }
 const rise=()=>FLOOR_HEIGHT*(Math.max(1,...(group.userData.plots??[]).map(p=>p[2]))-1);
 function framing(){
  const plots=group.userData.plots??[[0,0,0]];
  const xs=plots.map(p=>3*p[0]),zs=plots.map(p=>6*p[1]);
  const mid=a=>(Math.min(...a)+Math.max(...a))/2;
  const extent=a=>Math.max(...a)-Math.min(...a);
  return {center:point(mid(xs),rise()*.6+2.35,mid(zs)),
   distance:Math.hypot(extent(xs)+6,extent(zs)+6,rise()+6)*1.64};
 }
 function helpers(on){
  group.traverse(o=>{if(o.userData.helper)o.visible=on;});
  return true;
 }
 return {show,pick,rise,framing,helpers,solve:options=>solveSong(options,allowed),scale:()=>group.getWorldScale(new T.Vector3()).x,
  up:()=>new T.Vector3(0,1,0).transformDirection(group.matrixWorld),
  walk:(camera,seconds)=>look(camera,bridgeWalk(length,seconds)),
  eaves:camera=>look(camera,{eye:[7.2,2.05,-6.6],target:[2.65,3.65,-1.6]}),
  dispose:()=>dispose(group),eye:()=>point(10,7,-17),target:()=>point(0,2.5,0)};
}
