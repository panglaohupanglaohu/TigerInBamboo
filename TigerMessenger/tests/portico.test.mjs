import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {portico} from '../src/procgen/landscape/portico.js';
import {porticoMesh} from '../src/procgen/landscape/portico-mesh.js';
import {landing} from '../src/procgen/landscape/landing.js';
import {bayRuns,bayFrame,FLOOR_HEIGHT,MAX_FLOORS} from '../src/procgen/landscape/bays.js';
import {chooseLanding,createPorticoPreview,checkPassage} from '../src/scene-authoring/portico-preview.js';
import {gardenLanding} from '../src/scene-authoring/garden-landing.js';
import {morrisViewer} from '../src/world/morrisViewer.js';

function fixtures(){
 const terrain={waterY:3,height:(x,z)=>z>58?3.8:-16,inLake:(x,z)=>z<=58,
  route:{points:[{x:0,z:60},{}],nearest:()=>({distance:0})},isProtected:()=>false};
 terrain.roadSurface=new T.Float32BufferAttribute([0,3.855,59.92, 0,3.85,60.72, 0,3.85,61.52, 0,3.85,62.32, 0,3.85,63.12],3);
 const town={index:{cellAt:()=>({id:0})},scale:1,world:{version:1,solid:[0],rock:[0],river:[0]},allowed:()=>true};
 return {terrain,town};
}
test('same axes, continuous bearings, 6 arches, rising corners and a straight gable',()=>{
 const east=portico('east'),west=portico('west');
 assert.throws(()=>portico('unknown'));
 assert.equal(east.parts.filter(p=>p.kind==='column').length,8);
 assert.equal(west.parts.filter(p=>p.kind==='arch').length,192);
 assert.equal(west.parts.filter(p=>p.kind==='wall').length,20);
 assert.ok(east.roof[0][0][1]>east.roof[12][0][1]);
 assert.equal(west.roof[0][0][1],west.roof[12][0][1]);
 for(const [style,plan] of [['east',east],['west',west]]){
  const group=porticoMesh(T,plan,style);
  const [,roof,ribs,rim]=group.children;
  assert.equal(ribs.count,400);assert.equal(rim.count,72);
  const normals=roof.geometry.attributes.normal;
  for(let i=0;i<normals.count;i++)assert.ok(normals.getY(i)>0);
  for(const x of [-4.5,-1.5,1.5,4.5])for(const z of [-2,2]){
   const spans=plan.parts.filter(p=>p.a[0]===x&&p.b[0]===x&&p.a[2]===z&&p.b[2]===z)
    .map(p=>[p.a[1],p.b[1]]);
   for(const p of plan.parts.filter(p=>['bracket','beam','purlin'].includes(p.kind)&&p.a[1]===p.b[1]&&
       (p.a[0]-x)*(p.b[0]-x)<=0&&(p.a[2]-z)*(p.b[2]-z)<=0))
    spans.push([p.a[1]-p.width/2,p.a[1]+p.width/2]);
   let top=0;
   for(const [a,b] of spans.sort((a,b)=>a[0]-b[0])){assert.ok(a<=top+1e-6);top=Math.max(top,b);}
   assert.ok(top>=4);
  }
 }
});
test('occupied, protected and non-buildable sites reject both alternatives',()=>{
 for(const key of ['solid','rock','river']){
  const {terrain,town}=fixtures();town.world[key][0]=1;
  assert.throws(()=>chooseLanding(terrain,town),/连续临水地块/);
 }
 const {terrain,town}=fixtures();
 assert.throws(()=>chooseLanding({...terrain,isProtected:()=>true},town));
 assert.throws(()=>chooseLanding(terrain,{...town,allowed:()=>false}));
});
test('both styles keep the same physical deck and refuse stale versions',()=>{
 const root=new T.Group(),{terrain,town}=fixtures();
 const trial=createPorticoPreview(T,root,terrain,town);
 const a=trial.show('east'),deck=root.children[0].children[0];
 const b=trial.show('west');
 assert.equal(a.checks,231);assert.equal(a.checks,b.checks);
 assert.equal(root.children[0].children[0],deck);
 assert.notEqual(a.parts,b.parts);
 town.world.version++;
 assert.throws(()=>trial.show('east'),/存档/);
 trial.dispose();assert.equal(root.children.length,0);
});
test('passage probes reject missing boards and a blocked centre aisle',()=>{
 const block=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());
 block.position.y=.8;
 assert.throws(()=>checkPassage(T,new T.Group(),block,13),/支撑/);
 assert.throws(()=>checkPassage(T,landing(T,13,()=>-3),block,13),/净空/);
});

test('rendered structural corners stay below roof tiles, excluding intentional ridge caps',()=>{
 for(const style of ['east','west']){
  const plan=portico(style),mesh=porticoMesh(T,plan,style).children[0];
  const mat=new T.Matrix4(),v=new T.Vector3();
  for(const [i,p] of plan.parts.entries()){
   if(p.kind==='ridge')continue;
   mesh.getMatrixAt(i,mat);
   for(let j=0;j<8;j++){
    v.set((j&1)-.5,((j>>1)&1)-.5,((j>>2)&1)-.5).applyMatrix4(mat);
    if(Math.abs(v.z)>2.8)continue;
    const t=Math.abs(v.z)/2.8;
    const y=style==='east'?4.1+1.8*(1-t)**2+.6*Math.max(0,Math.abs(v.x)-4.5)**2*t*t:5.7-1.7*t;
    assert.ok(v.y<=y+.001,style+' '+p.kind+' above tiles by '+(v.y-y));
   }
  }
 }
});

import {bridgeWalk} from '../src/procgen/landscape/bridge-walk.js';
test('eye stays over the passage and stops before the back rail',()=>{
 let prev=14;
 for(let i=0;i<=720;i++){
  const {eye,target,done}=bridgeWalk(13,i/60);
  assert.ok(eye[2]<=prev&&eye[2]>=-1.75&&eye[2]<=13.25);
  assert.deepEqual(eye.slice(0,2),[0,1.6]);
  assert.ok(target[2]<eye[2]);assert.equal(done,i===720);
  prev=eye[2];
 }
 assert.deepEqual(bridgeWalk(13,60),bridgeWalk(13,12));
 assert.throws(()=>bridgeWalk(3,1));assert.throws(()=>bridgeWalk(13,NaN));
});

import {roadSocket} from '../src/procgen/landscape/road-socket.js';
test('Morris road 153 takes its actual raised lake edge, independent of row order',()=>{
 const row=[[14.029613,3.265664,58.560825],[13.856879,3.572047,57.779694],
  [13.684145,3.865,56.998566],[13.511411,4.144546,56.217438],[13.338676,4.410706,55.436306]];
 for(const pts of [row,[...row].reverse()]){
  const attr=new T.Float32BufferAttribute(pts.flat(),3);
  const a=roadSocket(attr,0);
  assert.ok(Math.abs(a.y-(4.410706+.1*(4.144546-4.410706)))<1e-6);
  assert.ok(Math.abs(Math.hypot(a.x-13.338676,a.z-55.436306)-.08)<1e-5);
  assert.ok(Math.abs(Math.hypot(a.nx,a.nz)-1)<1e-7);
  assert.throws(()=>roadSocket(attr,1));
  attr.setY(2,NaN);assert.throws(()=>roadSocket(attr,0));
 }
});

test('all eight layouts merge consecutive bays, keep bridge clear and carry their own roof',()=>{
 const root=new T.Group(),{terrain,town}=fixtures();
 const trial=createPorticoPreview(T,root,terrain,town);
 const counts=[[],[1],[1],[2],[1],[1,1],[2],[3]];
 for(let m=0;m<8;m++){
  const r=trial.show('bays',m),runs=bayRuns(m);
  assert.equal(r.mask,m);assert.equal(r.checks,231);
  assert.deepEqual(runs.map(s=>s.count),counts[m]);
  assert.equal(r.sections,counts[m].length);
  const actual=root.children[0].children[1].children.filter(c=>c.isGroup);
  assert.equal(actual.length,runs.length);
  for(const [i,{count,center,first,last}] of runs.entries()){
   const plan=portico('east',count);
   assert.equal(plan.parts.filter(p=>p.kind==='column').length,2*(count+1));
   assert.equal(plan.parts.filter(p=>p.kind==='purlin').length,5*count);
   assert.equal(plan.parts.filter(p=>p.kind==='ridge').length,1);
   assert.equal(actual[i].position.x,center);
   assert.equal(center+plan.roof[0][0][0],first*3-5.5);
   assert.equal(center+plan.roof.at(-1)[0][0],last*3-.5);
   assert.ok(actual[i].getObjectByName('soffit'));
   assert.equal(actual[i].getObjectByName('tileEnds').count,plan.roof.length*2);
  }
 }
 const old=root.children[0].children[1];
 for(const m of [-1,8,null,'3',1.5])assert.throws(()=>trial.show('bays',m));
 assert.equal(root.children[0].children[1],old);
 assert.equal(bayFrame(4).axes.length,5);assert.throws(()=>portico('west',1));
 trial.dispose();
});

test('mixed heights: exposed ridges stop at the tower, adjacent upper floors share a gallery',()=>{
 const root=new T.Group(),{terrain,town}=fixtures();
 const trial=createPorticoPreview(T,root,terrain,town);
 const result=trial.show('bays',[1,3,1],'auto',{upperGold:true,upperRed:true});
 assert.equal(result.checks,231);
 const group=root.children[0],deck=group.children[0];
 const sections=()=>group.children[1].children.filter(s=>s.isGroup);
 const caps=sections().filter(s=>s.getObjectByName('soffit'));
 assert.deepEqual(caps.map(s=>s.position.y),[0,0,2*FLOOR_HEIGHT]);
 const left=caps[0].children[1].geometry,right=caps[1].children[1].geometry;
 left.computeBoundingBox();right.computeBoundingBox();
 assert.ok(left.boundingBox.max.x+caps[0].position.x<=-1.5);
 assert.ok(right.boundingBox.min.x+caps[1].position.x>=1.5);
 assert.notEqual(caps[0].children[1].material.color.getHex(),caps[2].children[1].material.color.getHex());
 const column=section=>{const c=new T.Color();section.children[0].getColorAt(0,c);return c.getHex();};
 assert.equal(column(caps[2]),0xbc4331);
 assert.equal(caps[2].children[1].material.color.getHex(),0xe7a33f);
 trial.show('bays',[1,3,1]);
 const top=sections().find(s=>s.userData.level===3);
 assert.equal(column(top),0x754c40);
 assert.equal(top.children[1].material.color.getHex(),0x515c5d);
 trial.show('bays',[2,2,1],'jade');
 assert.equal(group.children[0],deck);
 const galleries=sections().filter(s=>s.getObjectByName('gallery'));
 assert.equal(galleries.length,1);
 const floor=galleries[0].getObjectByName('gallery'),mat=new T.Matrix4();
 floor.getMatrixAt(0,mat);
 const slab=new T.Box3().setFromBufferAttribute(floor.geometry.attributes.position).applyMatrix4(mat);
 assert.ok(Math.abs(slab.min.y+FLOOR_HEIGHT-3.825)<1e-6);
 assert.ok(Math.abs(slab.max.y)<1e-6);
 assert.ok(slab.min.x<=-3&&slab.max.x>=3);
 const previous=group.children[1];
 for(const h of [[1,2],[-1,1,1],[2,.1,1],[MAX_FLOORS+1,1,0]])assert.throws(()=>trial.show('bays',h));
 assert.throws(()=>trial.show('bays',[1,1,1],'invalid'));
 assert.equal(group.children[1],previous);
 trial.dispose();
});

test('continuous timber deck joins across rows, restores exterior rails and refuses detached plots',()=>{
 const root=new T.Group(),{terrain,town}=fixtures();
 const trial=createPorticoPreview(T,root,terrain,town);
 const plots=[[-1,0,1],[0,0,1],[1,0,1],[2,0,1],[1,-1,0]];
 const info=trial.show('bays',plots);
 assert.equal(info.sections,1);
 const group=root.children[0];
 const ray=new T.Raycaster(),up=new T.Vector3(0,1,0).transformDirection(group.matrixWorld);
 const blocked=(x,z)=>{
  ray.set(group.localToWorld(new T.Vector3(x,.05,z)),up);ray.far=1.1;
  return !!ray.intersectObject(group.children[0],true).length;
 };
 assert.ok(!blocked(4.79,0)&&!blocked(3,-2.88));
 assert.ok(blocked(7.79,0)&&blocked(3,-8.88));
 assert.equal(group.children[1].children.filter(o=>o.isGroup)[0].position.x,1.5);
 assert.throws(()=>trial.show('bays',[[0,0,0],[2,0,0]]),/相连/);
 assert.throws(()=>trial.show('bays',[[0,0,0],[0,1,0]]),/栈桥/);
 assert.equal(group.userData,info);
 trial.show('bays',plots.slice(0,3));
 assert.ok(blocked(4.79,0)&&blocked(3,-2.88));
 trial.dispose();
});

test('projecting roof targets its built bay, uncovered floor targets the next one',()=>{
 const root=new T.Group(),{terrain,town}=fixtures();
 const trial=createPorticoPreview(T,root,terrain,town);
 trial.show('bays',2);
 const g=root.children[0],cam=new T.PerspectiveCamera(45,1,.1,100);
 const above=x=>{
  cam.position.copy(g.localToWorld(new T.Vector3(x,15,0)));
  cam.up.set(0,0,1);
  cam.lookAt(g.localToWorld(new T.Vector3(x,0,0)));
  return trial.pick(cam,0,0);
 };
 assert.equal(above(-2),1);assert.equal(above(2),1);
 assert.equal(above(-3),0);assert.equal(above(3),2);assert.equal(above(8),-1);
 trial.dispose();
});

test('garden piles follow a sloped bed in the transformed shore frame; missing water refuses a build',()=>{
 const scene=new T.Scene(),root=new T.Group();
 root.name='mossyGround';
 root.position.set(77,120,-30);root.rotation.set(.4,1,-.7);root.scale.setScalar(.5);
 const stones=new T.Group();stones.name='saihoji-shore-stones';root.add(stones);
 scene.add(root);
 const target={id:'moss',root};
 const bed=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2));
 bed.name='planet-surface';bed.rotation.z=.025;root.add(bed);
 const hill=new T.Mesh(new T.PlaneGeometry(20,18).rotateX(-Math.PI/2));
 hill.name='mossy-terrain';hill.position.y=.4;root.add(hill);
 assert.throws(()=>gardenLanding(T,target,scene),/水面/);
 const water=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2));
 water.name='planet-v8-curved-ocean';water.position.y=.3;root.add(water);
 const site=gardenLanding(T,target,scene);
 const trial=createPorticoPreview(T,root,null,null,site);
 trial.show('bays',[1,2,1]);
 const piles=root.getObjectByName('bearing-piles'),m=new T.Matrix4();
 assert.equal(piles.count,12);
 for(let i=0;i<piles.count;i++){
  piles.getMatrixAt(i,m);
  const bottom=root.worldToLocal(piles.localToWorld(new T.Vector3(0,-.5,0).applyMatrix4(m)));
  assert.ok(Math.abs(bottom.y-bottom.x*Math.tan(.025))<1e-6);
 }
 trial.dispose();
 assert.deepEqual(root.children,[stones,bed,hill,water]);
});

test('apostles landing scans a curved planet coast and builds on piles',()=>{
 // Synthetic planet: ocean sphere at radius 160, ground sphere at 159.2 (0.8 m of
 // water), two bay spires flanking the scan centre and a low rock shelf to the south
 // in bridging range. A land cap far to the north would satisfy the legacy fallback
 // scan, so anchoring near the spires proves the bay-first contract (planet radius
 // ~160 makes flat-frame shore detection meaningless; the scan must walk radially).
 const scene=new T.Scene();
 const R=160;
 const ocean=new T.Mesh(new T.SphereGeometry(R,72,54));
 ocean.name='planet-v8-curved-ocean';
 const ground=new T.Mesh(new T.SphereGeometry(R-0.8,72,54));
 ground.name='planet-surface';
 const pos=ground.geometry.attributes.position;
 for(let i=0;i<pos.count;i++){
  const v=new T.Vector3().fromBufferAttribute(pos,i);
  // legacy fallback bait: land cap far north (tangent offset b=105+)
  if(Math.abs(v.x)<60&&v.z>0&&Math.atan2(v.y,v.z)>Math.atan2(105,160))v.setLength(R+0.5);
  pos.setXYZ(i,v.x,v.y,v.z);
 }
 ground.geometry.computeVertexNormals();
 const rock=new T.Mesh(new T.BoxGeometry(4,8,4));
 rock.name='g30-far-mountain';
 rock.position.set(0,0,R+0.4);
 // scan frame for a target at (0,0,R): east=+X, north=+Y
 const placeAt=(a,b,rad)=>new T.Vector3(a,b,R).normalize().multiplyScalar(rad);
 const spire1=new T.Mesh(new T.BoxGeometry(4,4,20));
 spire1.name='apostle-reacode-bay-1-rock';
 spire1.position.copy(placeAt(16,0,R+6));
 const spire2=new T.Mesh(new T.BoxGeometry(4,4,20));
 spire2.name='apostle-reacode-bay-2-rock';
 spire2.position.copy(placeAt(-16,0,R+6));
 const shelf=new T.Mesh(new T.BoxGeometry(12,10,3));
 shelf.name='apostle-reacode-front-left-terrain';
 shelf.position.copy(placeAt(0,-20,R-0.8+0.5));
 scene.add(ocean,ground,rock,spire1,spire2,shelf);
 const target={id:'apostles',root:rock};
 // The scan reads the spire cluster from morrisViewer.apostles.states (world coords).
 const previous=morrisViewer.apostles;
 morrisViewer.apostles={states:[
  {id:'bay-1',center:spire1.position.clone()},
  {id:'bay-2',center:spire2.position.clone()},
  {id:'front-left',center:shelf.position.clone()},
 ]};
 let site;
 try{site=gardenLanding(T,target,scene);}
 finally{morrisViewer.apostles=previous;}
 assert.ok(site,'扫描应找到海湾锚点');
 assert.equal(site.i,'十二门徒海湾');
 // Bay-first: the frame anchors within ~35 m of the spire cluster centre (tangent
 // plane), not at the far-north legacy shore.
 const framePos=site.root.position;
 const planar=Math.hypot(framePos.x-0,framePos.y-0);
 assert.ok(planar<35,'锚点应落在湾心石柱附近，实际切向偏差 '+planar.toFixed(1));
 assert.ok(site.length>=4,'栈桥长度');
 assert.ok(site.canBuild(0,0)&&site.canBuild(-1,0)&&site.canBuild(1,0));
 const trial=createPorticoPreview(T,site.root,null,null,site);
 const info=trial.show('bays',[[-1,0,0],[0,0,0],[1,0,0]]);
 assert.ok(info.checks>50,'过桥净空采样');
 const piles=site.root.getObjectByName('bearing-piles');
 assert.equal(piles.count,12);
 // Every pile must reach the actual ground below the water.
 const m=new T.Matrix4(),bottom=new T.Vector3();
 for(let i=0;i<piles.count;i++){
  piles.getMatrixAt(i,m);
  bottom.set(0,-.5,0).applyMatrix4(m).applyMatrix4(piles.matrixWorld);
  assert.ok(bottom.length()<R-0.1,'桩底没入海床');
  assert.ok(bottom.length()>R-2.5,'桩长合理');
 }
 // The same scan is reused for rebuilt copies instead of rescanning the coast.
 assert.equal(gardenLanding(T,target,scene),site);
 trial.dispose();
});
