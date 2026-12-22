import {MAX_FLOORS} from '../procgen/landscape/bays.js';
import {checkLanding,landingFloors,sameLanding,buildTerraces,ridgeTrail,trailKey,clearTrailPlants} from '../world/apostlesTerraces.js';
import {createViewportOrbit} from './viewport-orbit.js';

// One tab's draft must never become the game's active trail by itself.
export const trailDraftKey=trailKey+'.draft';
function release(root){
 if(!root)return;
 root.removeFromParent();
 const assets=new Set();
 root.traverse(o=>{
  if(o.isInstancedMesh)o.dispose();
  if(o.geometry)assets.add(o.geometry);
  for(const m of [o.material].flat())if(m)assets.add(m);
 });
 for(const a of assets)a.dispose();
}

export function createTrailEditor(T,scene,v){
 let saved=scene.userData.songTrail;
 if(!saved)throw Error('前排左台没有可用的松风栈道，请检查地形存档');
 const rock=saved.root.parent,S=rock.userData.reacode.scale,c=v.camera;
 const {near,far,fov}=c;
 const previous={applyTownCamera:v.applyTownCamera,planetCamera:v.planetCamera,orbitInput:v.orbitInput};
 const local=(x,y,z)=>rock.localToWorld(new T.Vector3(x/S,y/S,z/S));
 let path=saved.root.userData.path,preview=null,pin=null;
 let building=false,markers=null;
 let baseline,cacheError=false;
 if('storageBaseline' in saved)baseline=saved.storageBaseline;
 else try{baseline=globalThis.localStorage?.getItem(trailKey)??null;}catch{baseline=undefined;}
 const dirty=()=>JSON.stringify(path)!==JSON.stringify(saved.root.userData.path);
 function draft(){
  try{return globalThis.sessionStorage?.getItem(trailDraftKey);}catch{return null;}
 }
 function remember(){
  try{
   if(dirty())globalThis.sessionStorage?.setItem(trailDraftKey,JSON.stringify({path,baseline}));
   else globalThis.sessionStorage?.removeItem(trailDraftKey);
   cacheError=false;
  }catch{cacheError=true;}
 }
 // Paths are replaced, never mutated. History only keeps coordinates and heights.
 const undo=[],redo=[];
 function rewind(from,to){
  if(!from.length)throw Error('没有更多可恢复的操作');
  const old=path;
  stage(from.at(-1));from.pop();to.push(old);
 }
 function mark(){
  release(markers);markers=null;
  if(!building||path.length<2)return;
  markers=new T.Group();markers.name='栈道建亭落点';
  const shape=new T.SphereGeometry(.34,14,10);
  for(const [i,p] of (preview??saved).pads.entries()){
   const dot=new T.Mesh(shape,new T.MeshBasicMaterial({color:p.floors?0xffbd38:0x47ffdc,depthTest:false,depthWrite:false,transparent:true}));
   dot.position.set(p.x,p.y+.36,p.z);dot.renderOrder=1000;
   dot.userData.index=i;markers.add(dot);
  }
  (preview??saved).root.add(markers);markers.updateWorldMatrix(true,true);
 }
 function floor(u,y,delta){
  if(!markers)throw Error('先铺出两个落点');
  const ray=new T.Raycaster();ray.setFromCamera({x:u,y},c);
  const route=preview??saved;
  let i=ray.intersectObjects(markers.children,false)[0]?.object.userData.index;
  if(i===undefined){
   const hit=ray.intersectObject(route.root,true)[0];
   if(hit){
    let group=hit.object;
    while(group.parent&&group.parent!==route.root)group=group.parent;
    i=group.userData.trailLanding;
    if(i===undefined){
     const q=route.root.worldToLocal(hit.point);
     i=route.pads.findIndex(p=>Math.max(Math.abs(q.x-p.x),Math.abs(q.z-p.z))<=p.size+.15);
    }
   }
  }
  const pad=route.pads[i];
  if(!pad)throw Error('请点击落点圆标或亭台');
  const h=pad.floors+delta;
  if(h<0||h>MAX_FLOORS)throw Error(h<0?'这里已是空台':'楼阁最高 '+MAX_FLOORS+' 层');
  const next=path.slice();next[i]=[pad.x,pad.z,pad.size,h];stage(next);
  return '第 '+(i+1)+' 台 · '+(h?h+' 层':'空台')+' · ';
 }
 function frame(top){
  c.fov=46;c.near=.1;c.far=Math.max(1000,c.far);
  c.up.copy(local(0,1,0).sub(local(0,0,0)).normalize());
  c.position.copy(top?local(1,68,5):local(43,34,43));
  const orbit=createViewportOrbit({camera:c,target:local(1,12,4),minDistance:3,maxDistance:135,panRadius:32});
  v.planetCamera={scene:'apostles'};v.orbitInput=orbit;v.applyTownCamera=orbit.apply;orbit.apply();
 }
 function stage(next){
  let anchor;
  if(next.length===1){
   checkLanding(next[0]);
   const [x,z]=next[0];
   const down=local(0,0,0).sub(local(0,1,0)).normalize();
   const hit=new T.Raycaster(local(x,60,z),down).intersectObject(rock,false)[0];
   if(!hit)throw Error('请点在岩台内侧');
   anchor=rock.worldToLocal(hit.point);
  }
  const route=next.length>=2?buildTerraces(T,rock,next):null;
  release(markers);markers=null;release(preview?.root);release(pin);pin=null;
  saved.root.visible=false;preview=route;path=next;mark();
  if(anchor){
   pin=new T.Mesh(new T.SphereGeometry(.42/S),new T.MeshBasicMaterial({color:0xffbd38}));
   pin.position.copy(anchor);rock.add(pin);
  }
 }
 // Old saves infer floors from the whole alignment. When a terminal becomes
 // an intermediate landing, pin only the counts that would otherwise change.
 function reshape(next){
  const prior=(preview??saved).pads;
  stage(next.map((point,i)=>{
   if(i>=path.length||point.length===4)return point;
   const h=path.length===1?landingFloors(path,i):prior[i].floors;
   return landingFloors(next,i)===h?point:[point[0],point[1],point[2]??1.45,h];
  }));
 }
 function pick(u,y){
  const ray=new T.Raycaster();ray.setFromCamera({x:u,y},c);
  const hit=ray.intersectObject(rock,false)[0];
  if(!hit)throw Error('请点在前排左台的岩面上');
  const p=rock.worldToLocal(hit.point).multiplyScalar(S);
  let x=Math.round(p.x*2)/2,z=Math.round(p.z*2)/2;
  if(!path.length)return stage([[x,z,1]]);
  const [a,b]=path.at(-1);
  if(Math.abs(x-a)>Math.abs(z-b))z=b;else x=a;
  reshape([...path,[x,z,1.45,0]]);
 }
 const writes=new Set(['trail.raise','trail.lower','trail.pick','trail.undo','trail.clear','trail.step','trail.default','trail.save','trail.back','trail.forward']);
 function command(mode,u,y){
  if(writes.has(mode)&&!dirty()&&draft())throw Error('请先恢复未保存栈道，或明确舍弃草稿');
  const before=path;
  let note='';
  switch(mode){
   case 'trail.build':case 'trail.lay':building=mode==='trail.build';mark();break;
   case 'trail.raise':case 'trail.lower':note=floor(u,y,mode==='trail.raise'?1:-1);break;
   case 'trail.open':case 'trail.overview':frame(false);break;
   case 'trail.top':frame(true);break;
   case 'trail.discard':
    if(dirty())throw Error('当前栈道正在编辑');
    globalThis.sessionStorage.removeItem(trailDraftKey);
    note='已舍弃草稿 · ';break;
   case 'trail.recover':{
    const record=JSON.parse(draft()??'null');
    if(!Array.isArray(record?.path))throw Error('此标签页没有可恢复的栈道');
    if(record.baseline!==baseline)throw Error('正式路线已改变，旧草稿保留，未覆盖新路线');
    stage(record.path);note='已恢复草稿 · ';break;
   }
   case 'trail.clear':stage([]);frame(true);break;
   case 'trail.pick':pick(u,y);break;
   case 'trail.undo':reshape(path.slice(0,-1));break;
   case 'trail.back':rewind(undo,redo);break;
   case 'trail.forward':rewind(redo,undo);break;
   case 'trail.default':stage(ridgeTrail);frame(false);break;
   case 'trail.step':{
    const n=path.length;
    if(n>=ridgeTrail.length||!path.every((p,i)=>sameLanding(p,ridgeTrail[i])))throw Error('请先重新选点，再沿原线铺设');
    reshape([...path,...ridgeTrail.slice(n,Math.max(2,n+1))]);break;
   }
   case 'trail.save':{
    if(path.length<2)throw Error('至少需要两个落点');
    if(baseline===undefined)throw Error('原存档无法读取，已保留原数据，请检查浏览器存储');
    if((localStorage.getItem(trailKey)??null)!==baseline)throw Error('其他窗口已保存新路线，未覆盖，请刷新后核对');
    const value=JSON.stringify(path)===JSON.stringify(ridgeTrail)?null:JSON.stringify(path);
    if(value===null)localStorage.removeItem(trailKey);
    else localStorage.setItem(trailKey,value);
    baseline=value;
    if(preview){
     const plants=rock.parent.getObjectByName('apostle-reacode-vegetation');
     if(plants)clearTrailPlants(T,preview,plants);
     Object.defineProperty(scene.userData,'songTrail',{value:preview,configurable:true});
     release(saved.root);saved=preview;preview=null;
    }
    saved.storageBaseline=value;
    note='已保存到本机，重新进入游戏生效 · ';break;
   }
   default:throw Error('未知栈道操作');
  }
  if(before!==path&&mode!=='trail.back'&&mode!=='trail.forward'){
   undo.push(before);if(undo.length>64)undo.shift();redo.length=0;
  }
  if(before!==path||mode==='trail.save')remember();
  if(cacheError)note+='草稿暂存失败，请勿关闭 · ';
  else if(mode==='trail.open'&&draft())note+='上次有未保存的栈道 · ';
  const pads=(preview??saved).pads;
  return note+path.length+' 个落点 · '+(path.length<2?(path.length?'再点 4 米外的岩面':'点低处起步，或沿原线铺一段'):
   '升高 '+(pads.at(-1).y-pads[0].y).toFixed(1)+' 米 · '+(building?'青点建亭，金点加层，右键撤层':'左键续铺，右键退一段'));
 }
 return {command,get dirty(){return dirty();},get recoverable(){return !dirty()&&!!draft();},dispose(){
  release(markers);markers=null;release(preview?.root);release(pin);saved.root.visible=true;
  Object.assign(c,{near,far,fov});c.updateProjectionMatrix();
  Object.assign(v,previous);v.applyTownCamera?.();
 }};
}
