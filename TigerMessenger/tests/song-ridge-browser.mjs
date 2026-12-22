import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='artifacts/song-'+new Date().toISOString().replace(/[-:.]/g,'');
console.log(evidence);
try {
  const page=await browser.newPage({viewport:{width:1450,height:890}});
  const origin='http://localhost:8931';
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
const narrow=process.argv.includes('--narrow');
const bend=narrow||process.argv.includes('--bend');
if(bend||process.argv.includes('--custom')){
 const {ridgeTrail,trailKey}=await import('../src/world/apostlesTerraces.js');
 const path=narrow?[[-10,16,1,2],[-5,16,1.45,2],[5,16,1.45,1],[5,9,1.45,1],[13.5,9,1.45,3]]:bend?[[-10,16,1,0],[-5,16,1.45,2],[5,16,1.45,1],[5,9,1.45,1],[13.5,9,1.45,3]]:ridgeTrail.map(([x,z,r=1.45],i)=>[x,z,r,[0,2,0,1,3,1,0,2,3][i]]);
 await page.addInitScript(([key,data])=>localStorage.setItem(key,JSON.stringify(data)),[trailKey,path]);
}
await page.goto(origin+'/TigerMessenger/?autostart=1',{waitUntil:'domcontentloaded',timeout:180000});
await page.waitForFunction(()=>window.__tm?.scene?.userData.seaStackCollisionSurfaces?.length,null,{timeout:320000});
const fs=await import('node:fs');fs.mkdirSync(evidence,{recursive:true});
const result=await page.evaluate(async()=>{
 const {player:p,THREE:T,scene,camera,renderer,dayNight,P,courierMeshCollision:cc,stepPlayerPhysics:step}=__tm;
 const r=scene.userData.songTrail;
 if(!r)return {error:'no route'};
 const {startTerraceWalk}=await import('./src/world/terraceWalk.js');
 const {syncPlayerVisual}=await import('./src/player/player.js');
 const pg=scene.getObjectByName('player-courier-root');
 const w=startTerraceWalk(r,p);
 pg.userData._quatInit=false;
 const up=new T.Vector3(0,1,0).transformDirection(r.root.matrixWorld);
 let maxTilt=0,standing=0;
 P.timeOfDay=.5;P.daySpeed=0;dayNight.update(0);
 const shots={},log=[],visibility={};
 const inspect=()=>{
  let hidden=0,culled=0,meshes=0;
  r.root.traverse(o=>{if(o.isMesh){meshes++;if(!o.visible)hidden++;if(o.userData.distanceCulled)culled++;}});
  return {hidden,culled,meshes};
 };
 visibility.initial=inspect();
 const at=(x,y,z)=>r.root.localToWorld(new T.Vector3(x,y,z));
 function snap(name,eye,look){
  syncPlayerVisual(p,pg,r);
  camera.position.copy(eye);camera.up.set(0,1,0).transformDirection(r.root.matrixWorld);
  camera.lookAt(look);camera.fov=45;camera.updateProjectionMatrix();
  // The synchronous walk bypasses the game loop. Update the production culler
  // after moving the camera out of the spawn area, before recording each view.
  __tm.distanceCulling?.update(1);
  visibility[name]=inspect();
  renderer.render(scene,camera);
  shots[name]=renderer.domElement.toDataURL('image/jpeg',.93).split(',')[1];
 }
 snap('ridge',at(39,31,41),at(4,13,3));
 let lost=0,maxGap=0,last=0;
 for(let i=0;i<6500&&!w.state.finished&&!w.state.stalled;i++){
  if(i%4===0)cc.refresh(p.position,1/30);
  step(1/120,w.control);
  if(i%2===0){
   syncPlayerVisual(p,pg,r);
   if(p.onGround&&r.footNormal(p.position)){
    standing++;
    maxTilt=Math.max(maxTilt,new T.Vector3(0,1,0).applyQuaternion(pg.quaternion).angleTo(up)*180/Math.PI);
   }
  }
  const a=r.root.worldToLocal(p.position.clone()),y=r.support(p.position);
  if(!y)lost++;else maxGap=Math.max(maxGap,Math.abs(p.position.length()-y));
  if(last!==w.state.index||i%240===0){last=w.state.index;log.push([i,last,...a.toArray().map(n=>+n.toFixed(2)),p.onGround]);}
  if(i===610)snap('steps',at(6,12,23),a.clone().add(new T.Vector3(0,1,0)).applyMatrix4(r.root.matrixWorld));
  if(i===1810)snap('gallery',at(22,17,8),at(13.7,13.45,3));
  if(i===2900)snap('high',at(20,24,5),at(9,19,-3));
 }
 const a=r.root.worldToLocal(p.position.clone());
 snap('finish',at(a.x+7,a.y+2.1,a.z+.5),at(a.x,a.y+1.15,a.z));
 // Hand control back to the game's input handler. Walk across both wing
 // thresholds and brake on each deck without repositioning the player.
 const wings=[];
 if(r.surfaces.length-r.order.length===4){
  const key=type=>window.dispatchEvent(new KeyboardEvent(type,{code:'KeyW',key:'w',bubbles:true}));
  for(const wing of r.surfaces.slice(r.order.length,r.order.length+2)){
   const target=at(wing.x,wing.y,wing.z);
   let held=true,drift=0,free=0,frames=0;
   key('keydown');
   for(;frames<300;frames++){
    const remaining=target.distanceTo(p.position);
    if(held&&remaining<.56){key('keyup');held=false;}
    if(!held&&++drift>65)break;
    if(held)camera.lookAt(camera.position.clone().add(target.clone().sub(p.position)));
    if(frames%4===0)cc.refresh(p.position,1/30);
    step(1/120);
    if(!p.onGround||!r.footNormal(p.position))free++;
   }
   key('keyup');
   wings.push({frames,free,distance:target.distanceTo(p.position),at:r.root.worldToLocal(p.position.clone()).toArray()});
   snap(wing.z<0?'north':'south',at(wing.x+5,wing.y+2,wing.z+.15),at(wing.x,wing.y+1,wing.z));
  }
 }
 const decks=r.surfaces.slice(r.order.length).map(d=>{
  const foot=at(d.x,d.y,d.z);
  return {x:d.x,z:d.z,grounded:!!r.footNormal(foot),gap:Math.abs(foot.length()-r.support(foot))};
 });
 return {wings,decks,standing,maxTilt,visibility,floors:r.pads.map(p=>p.floors),log,shots,lost,maxGap,state:w.state,last:a.toArray(),collision:cc.enabled};
});
for(const [n,b] of Object.entries(result.shots||{}))fs.writeFileSync(evidence+'/'+n+'.jpg',Buffer.from(b,'base64'));
delete result.shots;console.log(JSON.stringify(result));fs.writeFileSync(evidence+'/receipt.json',JSON.stringify(result,null,2));
assert.ok(result.standing>100&&result.maxTilt<1,JSON.stringify([result.standing,result.maxTilt]));
assert.ok(result.state.finished&&result.collision&&!result.lost&&result.maxGap<.05);
if(process.argv.includes('--custom'))assert.deepEqual(result.floors,[0,2,0,1,3,1,0,2,3]);
if(!bend){
 assert.equal(result.decks.length,4);
 assert.equal(result.wings.length,2);
 assert.ok(result.wings.every(w=>w.distance<.25&&w.free===0),JSON.stringify(result.wings));
}
assert.ok(result.decks.every(d=>d.grounded&&d.gap<.001));
if(bend)assert.deepEqual(result.floors,[narrow?2:0,2,1,1,3]);
for(const name of Object.keys(result.visibility).filter(n=>n!=='initial')){
 assert.ok(result.visibility[name].meshes>0);
 assert.equal(result.visibility[name].hidden,0,name+' contains hidden structure');
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
