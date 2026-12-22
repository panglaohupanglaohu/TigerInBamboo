import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Vector3} from '../vendor/three.module.js';
const hook=registerHooks({resolve(name,ctx,next){
 if(name==='three')return {shortCircuit:true,url:new URL('../vendor/three.module.js',import.meta.url).href};
 if(name.startsWith('three/addons/'))return {shortCircuit:true,url:new URL('../vendor/jsm/'+name.slice(13),import.meta.url).href};
 return next(name,ctx);
}});
import {Scene,Mesh,BoxGeometry,InstancedMesh,Matrix4} from '../vendor/three.module.js';
const {findCourse,oceanIndex,corridorIndex}=await import('../src/world/vikings/dragonRoutes.js');
const {followSurf,slot}=await import("../src/world/vikings/dragonSurf.js");
const {PerspectiveCamera}=await import("../vendor/three.module.js");
const {crossing,buildSeaGraph}=await import("../src/world/vikings/dragonCrossing.js");
hook.deregister();
const target=new Vector3(0,1,0),from=new Vector3(1,0,0);
const wet={surfaceLoose:()=>({water:160.5,ground:158,seabed:159})};
test('a thin pillar on the far wing changes the entire sea course',()=>{
 const scene=new Scene();
 const old=findCourse(target,from,oceanIndex(scene),wet);
 const dir=old(19,-13);
 const pillar=new InstancedMesh(new BoxGeometry(.25,.25,.25),undefined,1);
 pillar.name='tram-static-sector';
 pillar.setMatrixAt(0,new Matrix4().setPosition(dir.clone().multiplyScalar(163)));
 scene.add(pillar);
 const grid=oceanIndex(scene);
 assert.equal(grid.obstacle(dir),pillar.name);
 const detour=findCourse(target,from,grid,wet);
 assert.ok(detour&&!detour.compact);
 assert.ok(detour(19,-13).distanceTo(dir)*160>2);
});
test('lake-height collision layer includes submerged valley towers and excludes the water surface',()=>{
 const scene=new Scene();
 const lake={rFlat:90,shoreAng:.48};
 const tower=new Mesh(new BoxGeometry(3,9,3));
 tower.name='mountain-terrain';tower.position.set(0,137,0);scene.add(tower);
 const water=new Mesh(new BoxGeometry(80,.1,80));
 water.position.set(0,136,0);water.geometry.userData.sphericalWater={};scene.add(water);
 const index=corridorIndex(scene,136);
 assert.equal(index.obstacle(target),tower.name);
 const p=findCourse(target,from,index,null,lake);
 assert.ok(p?.compact);
 for(let i=0;i<18;i++){
  const [x,d]=p.slot(i);
  for(let z=0;z<=p.run;z+=.5)assert.equal(index.obstacle(p(x,z+d)),null);
 }
});
test('closed water refuses traversal, including recall',()=>{
 assert.equal(findCourse(target,from,{obstacle:()=>true,radius:160.5},wet),null);
});
test('long approach covers 240 metres, with the entire formation clear of a mountain',()=>{
 const scene=new Scene();
 const straight=findCourse(target,from,oceanIndex(scene),wet,null,true);
 assert.equal(straight.run,240);
 const mountain=new Mesh(new BoxGeometry(12,12,12));
 mountain.name='mountain';mountain.position.copy(straight(0,110)).multiplyScalar(162);scene.add(mountain);
 const index=oceanIndex(scene),course=findCourse(target,from,index,wet,null,true);
 assert.ok(course&&course.run>54);
 for(let z=-25;z<=course.run;z+=.5)for(const x of [-19,0,19])assert.equal(index.obstacle(course(x,z)),null);
});
test('water follow keeps every rider in frame over a complete crossing and return',()=>{
 const point=findCourse(target,from,oceanIndex(new Scene()),wet,null,true);
 const surf={riders:Array.from({length:18},()=>({position:new Vector3()}))};
 for(const aspect of [1.6,.6]){
  const cam=new PerspectiveCamera(48,aspect,.1,1000);
  for(let t=0;t<=2*point.run;t+=2){
   const z=Math.min(t,2*point.run-t);
   surf.riders.forEach((r,i)=>{
    const [x,d]=slot(i);
    r.position.copy(point(x,z+d)).multiplyScalar(160.46);
   });
   followSurf(surf,point,z,cam,.1,{mode:'front',pitch:.6,yaw:0,zoom:1,sight:()=>t===100?1:null});
   for(const r of surf.riders){
    const p=r.position.clone().project(cam);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1);
   }
  }
 }
});
test('the lake route stays clear of the whale orbit even when the mesh is submerged',()=>{
 const lake={rFlat:90,shoreAng:.48,group:{userData:{whales:[{userData:{orbitR:29}}]}}};
 const p=findCourse(target,from,corridorIndex(new Scene(),136),null,lake);
 assert.ok(p);
 for(let i=0;i<18;i++){
  const [x,d]=p.slot(i);
  for(let z=0;z<=p.run;z+=.5)assert.ok(Math.abs(Math.sin(p(x,z+d).angleTo(target))*136-29)>=8);
 }
});
test('cross-zone routes keep all trailing ranks continuous across stage markers',()=>{
 const graph=buildSeaGraph(oceanIndex(new Scene()),wet,12);
 const sites=['apostles','old-port','citadel','bookshop'].map((id,i)=>({id,dir:new Vector3(Math.cos(.48*i),.5,Math.sin(.48*i)).normalize()}));
 const course=crossing(graph,sites);
 assert.ok(course);
 assert.deepEqual(course.stops.map(s=>s.id),sites.map(s=>s.id));
 assert.equal(course.stops.at(-1).at,course.run);
 for(const s of course.stops.slice(1,-1))for(let i=0;i<18;i++){
  const [x,z]=course.slot(i);
  const a=course(x,s.at+z-.05),b=course(x,s.at+z+.05);
  assert.ok(a.distanceTo(b)*graph.r<.25);
 }
});
test('a disconnected dry world cannot produce a crossing',()=>{
 const graph=buildSeaGraph({radius:160,obstacle:()=>true},wet,6);
 assert.equal(graph.size,0);
 assert.equal(crossing(graph,[{dir:target},{dir:from}]),null);
});
test('eighteen riders form mirrored wings in both directions, no rank crossing on turns',()=>{
 const graph=buildSeaGraph(oceanIndex(new Scene()),wet,12);
 const route=crossing(graph,[{dir:target},{dir:from}]);
 const lake=findCourse(target,from,corridorIndex(new Scene(),136),null,{rFlat:90,shoreAng:.48});
 for(const c of [route,lake]){
  assert.ok(c);
  for(const z of [0,c.run/2,c.run]){
   for(const back of [0,1]){
    const pairs=Array.from({length:8},(_,k)=>back?7-k:k);
    let width=0;
    for(const k of pairs){
     const [x,d]=c.slot(k*2+1,z,back),[y,e]=c.slot(k*2+2,z,back);
     assert.equal(x,-y);assert.equal(d,e);assert.ok(y>width);
     width=y;
    }
   }
   for(let k=0;k<=20;k++){
    const slots=Array.from({length:18},(_,i)=>c.slot(i,z,k/20));
    for(const [i,[x,d]] of slots.entries())for(const [y,e] of slots.slice(i+1))
      assert.ok(Math.hypot(x-y,d-e)>1.4);
   }
  }
 }
});
