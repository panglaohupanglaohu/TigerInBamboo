import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {buildTerraces,loadTrail,checkTrail,ridgeTrail,trailKey} from '../src/world/apostlesTerraces.js';
import {createTrailEditor,trailDraftKey} from '../src/scene-authoring/trail-editor.js';

test('paths preserve old coordinates, reject invalid storeys and crossings',()=>{
 assert.equal(checkTrail(ridgeTrail),ridgeTrail);
 for(const height of [-1,7,1.2,NaN])assert.throws(()=>checkTrail([[0,0],[6,0,1.45,height]]));
 assert.throws(()=>checkTrail([[0,0],[8,0],[8,8],[4,8],[4,-5]]));
});

test('build on a bend, retain view and support, reload and discard unsaved changes',t=>{
 const scene=new T.Scene(),rock=new T.Mesh(new T.PlaneGeometry(60,60,30,30).rotateX(-Math.PI/2).translate(0,4,0));
 rock.userData.reacode={scale:1};rock.position.y=180;scene.add(rock);
 const path=[[0,0,1,0],[7,0,1.45,0],[7,7,1.45,0]];
 const viewer={camera:new T.PerspectiveCamera(46,1,.1,1000)};
 const saved=buildTerraces(T,rock,path);
 scene.userData.songTrail=saved;
 const editor=createTrailEditor(T,scene,viewer);
 editor.command('trail.open');viewer.orbitInput.drag(11,70);
 const pose=viewer.camera.matrixWorld.clone();
 const marker=saved.points[1].clone();marker.y+=.36;marker.project(viewer.camera);
 editor.command('trail.build');
 const action=m=>editor.command('trail.'+m,marker.x,marker.y);
 action('raise');action('raise');action('lower');action('raise');
 assert.ok(pose.equals(viewer.camera.matrixWorld));
 action('clear');
 const topPose=viewer.camera.matrixWorld.clone();
 assert.match(action('back'),/3 个落点/);
 assert.match(action('forward'),/0 个落点/);
 assert.match(action('back'),/3 个落点/);
 assert.ok(topPose.equals(viewer.camera.matrixWorld));
 action('lay');
 assert.ok(topPose.equals(viewer.camera.matrixWorld));
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const storage=new Map();
 Object.defineProperty(globalThis,'localStorage',{value:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)},configurable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage;});
 assert.ok(editor.dirty);
 action('save');assert.equal(editor.dirty,false);
 action('build');action('back');assert.ok(editor.dirty);
 action('forward');assert.equal(editor.dirty,false);
 action('back');editor.dispose();
 assert.equal(scene.userData.songTrail.pads[1].floors,2);
 assert.equal(scene.getObjectByName('栈道建亭落点'),undefined);
 const route=loadTrail(T,rock);
 assert.deepEqual(route.pads.map(p=>p.floors),[0,2,0]);
 for(const [i,p] of route.points.entries()){
  assert.ok(p.equals(saved.points[i]));
  assert.ok(Math.abs(route.support(p)-p.length())<1e-5);
 }
});

test('narrow entrance and ninety-degree landings clear the courier capsule',async()=>{
 const {PLAYER_HEIGHT,PLAYER_RADIUS}=await import('../src/core/constants.js');
 const {collapseUnits}=await import('../src/procgen/landscape/song-units.js');
 assert.equal(collapseUnits([[0,0,1]],3)[0].type,'hip6');
 const rock=new T.Mesh(new T.PlaneGeometry(60,60,30,30).rotateX(-Math.PI/2).translate(0,4,0));
 rock.userData.reacode={scale:1};rock.position.y=180;
 const path=[[-10,0,1,2],[-5,0,1.45,0],[1,0,1.45,1],[1,6,1.45,2]];
 const route=buildTerraces(T,rock,path);
 const [entrance,bend,end]=route.root.children.filter(o=>o.name==='歇脚亭');
 assert.ok(['hip4','hip8'].includes(bend.userData.units[0].type));
 assert.equal(end.getObjectByName('廊间接梁与格眼'),undefined);
 for(const group of [entrance,bend,end]){
  const posts=group.getObjectByName('yingzao-columns');
  const local=new T.Matrix4().copy(route.root.matrixWorld).invert().multiply(posts.matrixWorld);
  for(let i=0;i<posts.count;i++){
   const m=new T.Matrix4();posts.getMatrixAt(i,m);m.premultiply(local);
   const offset=new T.Vector3().setFromMatrixPosition(m).sub(group.position);
   const scale=new T.Vector3().setFromMatrixScale(m);
   assert.ok(scale.y>PLAYER_HEIGHT+.15,'vertical clearance');
   const gap=(group===bend?Math.min(Math.abs(offset.x),Math.abs(offset.z)):
    Math.abs(group===entrance?offset.z:offset.x))-scale.x/2;
   assert.ok(gap>PLAYER_RADIUS+.06,'lateral clearance '+[group.position.x,offset.x,offset.z,scale.x,gap]);
  }
 }
});

test('tread orientation follows local deck up and releases above it or after rock replacement',()=>{
 const rock=new T.Mesh(new T.PlaneGeometry(60,60,20,20).rotateX(-Math.PI/2).translate(0,4,0));
 rock.userData.reacode={scale:1};rock.rotation.z=.5;
 const up=new T.Vector3(0,1,0).applyQuaternion(rock.quaternion);
 rock.position.copy(up).multiplyScalar(180);
 const route=buildTerraces(T,rock,[[9,0,1,0],[15,0,1.45,2]]);
 for(const pos of route.points){
  assert.ok(route.footNormal(pos).distanceTo(up)<1e-6);
  assert.ok(pos.clone().normalize().angleTo(up)>.04);
  const airborne=pos.clone().setLength(pos.length()+.2);
  assert.notEqual(route.support(airborne),null);
  assert.equal(route.footNormal(airborne),null);
 }
 rock.visible=false;
 assert.equal(route.footNormal(route.points[0]),null);
 rock.visible=true;rock.geometry=rock.geometry.clone();
 assert.equal(route.footNormal(route.points[0]),null);
});

test('tab drafts restore storeys and cannot overwrite a newer save, even after reopening the editor',t=>{
 function mockStorage(name){
  const prior=Object.getOwnPropertyDescriptor(globalThis,name);
  const map=new Map();
  Object.defineProperty(globalThis,name,{configurable:true,value:{
   setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k)
  }});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,name,prior);else delete globalThis[name];});
  return map;
 }
 const store=mockStorage('localStorage'),tab=mockStorage('sessionStorage');
 const initial='[[0,0,1,0],[7,0,1.45,0]]';
 store.set(trailKey,initial);
 const scene=new T.Scene(),rock=new T.Mesh(new T.PlaneGeometry(60,60,30,30).rotateX(-Math.PI/2).translate(0,4,0));
 rock.userData.reacode={scale:1};rock.position.y=180;scene.add(rock);
 const viewer={camera:new T.PerspectiveCamera(46,1,.1,1000)};
 const saved=scene.userData.songTrail=loadTrail(T,rock);
 let editor=createTrailEditor(T,scene,viewer);
 editor.command('trail.open');editor.command('trail.build');
 const marker=saved.points[1].clone();marker.y+=.36;marker.project(viewer.camera);
 editor.command('trail.raise',marker.x,marker.y);
 editor.dispose();
 assert.equal(store.get(trailKey),initial);
 assert.equal(JSON.parse(tab.get(trailDraftKey)).path[1][3],1);
 editor=createTrailEditor(T,scene,viewer);
 assert.ok(editor.recoverable);
 editor.command('trail.recover');
 editor.command('trail.back');assert.equal(editor.dirty,false);
 editor.command('trail.forward');editor.command('trail.save');
 assert.equal(scene.userData.songTrail.pads[1].floors,1);
 assert.equal(tab.size,0);
 editor.dispose();
 store.set(trailKey,initial);
 editor=createTrailEditor(T,scene,viewer);
 assert.throws(()=>editor.command('trail.save'),/其他窗口/);
 assert.equal(store.get(trailKey),initial);
 tab.set(trailDraftKey,JSON.stringify({baseline:initial,path:[]}));
 assert.throws(()=>editor.command('trail.recover'),/正式路线已改变/);
 assert.ok(editor.recoverable);
 assert.throws(()=>editor.command('trail.clear'),/请先恢复/);
 assert.throws(()=>editor.command('trail.save'),/请先恢复/);
 assert.equal(tab.size,1);
 editor.command('trail.discard');
 assert.equal(tab.size,0);
 assert.equal(store.get(trailKey),initial);
 editor.dispose();
});

test('summit wings and covered promenade support feet exactly up to the deck edge',()=>{
 const rock=new T.Mesh(new T.PlaneGeometry(60,60,30,30).rotateX(-Math.PI/2).translate(0,4,0));
 rock.userData.reacode={scale:1};rock.position.y=180;
 const route=buildTerraces(T,rock);
 const extra=route.surfaces.slice(route.order.length);
 assert.equal(extra.length,4);
 for(const deck of extra){
  const alongZ=deck.w>deck.d;
  const side=alongZ?Math.sign(deck.z):Math.sign(deck.x-13.7);
  const at=dist=>route.root.localToWorld(new T.Vector3(deck.x+(alongZ?0:side*dist),deck.y,deck.z+(alongZ?side*dist:0)));
  const edge=(alongZ?deck.d:deck.w)/2;
  for(const dist of [0,edge-.03]){
   const p=at(dist);
   assert.ok(Math.abs(route.support(p)-p.length())<1e-6);
   assert.ok(route.footNormal(p));
  }
  assert.equal(route.support(at(edge+.1)),null);
 }
});

test('clicking a projecting wing roof edits its own summit hall and preserves the camera',()=>{
 const rock=new T.Mesh(new T.PlaneGeometry(60,60,30,30).rotateX(-Math.PI/2).translate(0,4,0));
 rock.userData.reacode={scale:1};rock.position.y=180;
 const scene=new T.Scene();scene.add(rock);
 const route=scene.userData.songTrail=buildTerraces(T,rock);
 const camera=new T.PerspectiveCamera(46,1,.1,1000);
 const editor=createTrailEditor(T,scene,{camera});
 editor.command('trail.build');
 const pad=route.pads.at(-1);
 for(const side of [-1,1]){
  const target=route.root.localToWorld(new T.Vector3(pad.x,pad.y,pad.z+side*2.95));
  camera.position.copy(target).add(new T.Vector3(0,20,0));
  camera.up.set(0,0,-1);camera.lookAt(target);camera.updateMatrixWorld();
  const pose=camera.matrixWorld.clone();
  assert.match(editor.command('trail.raise',0,0),/第 9 台 · 4 层/);
  assert.match(editor.command('trail.lower',0,0),/第 9 台 · 3 层/);
  assert.ok(camera.matrixWorld.equals(pose));
 }
 editor.dispose();
});

test('extending and shortening a legacy trail keeps existing storeys and recovers a single entrance',t=>{
 const prior=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
 let draft=null;
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
  setItem:(k,v)=>{draft=v;},getItem:()=>draft,removeItem:()=>{draft=null;}
 }});
 t.after(()=>{if(prior)Object.defineProperty(globalThis,'sessionStorage',prior);else delete globalThis.sessionStorage;});
 const scene=new T.Scene(),rock=new T.Mesh(new T.PlaneGeometry(36,36,12,12).rotateX(-Math.PI/2).translate(0,4,0));
 rock.userData.reacode={scale:1};rock.position.y=180;scene.add(rock);
 const saved=scene.userData.songTrail=buildTerraces(T,rock,[[0,0,1.45,3],[4,0],[8,0],[12,0]]);
 const camera=new T.PerspectiveCamera(46,1,.1,1000);
 let editor=createTrailEditor(T,scene,{camera});
 editor.command('trail.top');
 const point=rock.localToWorld(new T.Vector3(12,4,7)).project(camera);
 editor.command('trail.pick',point.x,point.y);
 assert.deepEqual(JSON.parse(draft).path,[[0,0,1.45,3],[4,0],[8,0],[12,0,1.45,2],[12,7,1.45,0]]);
 for(let i=0;i<4;i++)editor.command('trail.undo');
 const entrance=draft;
 assert.deepEqual(JSON.parse(draft).path,[[0,0,1.45,3]]);
 editor.dispose();
 editor=createTrailEditor(T,scene,{camera});
 draft=JSON.stringify({...JSON.parse(entrance),path:[[22,22,1]]});
 assert.throws(()=>editor.command('trail.recover'),/岩台内侧/);
 assert.ok(saved.root.visible&&!editor.dirty);
 draft=entrance;
 assert.match(editor.command('trail.recover'),/1 个落点/);
 editor.command('trail.pick',point.x,point.y);
 assert.deepEqual(JSON.parse(draft).path,[[0,0,1.45,3],[12,0,1.45,0]]);
 editor.dispose();
});
