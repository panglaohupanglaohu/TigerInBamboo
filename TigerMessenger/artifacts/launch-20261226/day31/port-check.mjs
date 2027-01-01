import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));p.on('dialog',d=>d.accept());
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});
 const ids=['old-port'];
 const hash=({grid,world:w})=>{
 let n=7;const push=v=>n=Math.imul(n^Math.round(v*100000),16777619);
 for(const p of grid.verts){push(p.x);push(p.z);}
 for(const a of [w.solid,w.rock,w.plants,w.river,w.color])for(const v of a??[])push(v);
 return n;
 };
 const checks={};
 for(const id of ids){
 await p.goto('http://localhost:8766/index.html?gameScene='+id);
 await p.waitForFunction(()=>window.rea);
 if(id==='old-port'){
 await p.click('[aria-controls=wfc-home]');await p.click('[data-plan=morris]');
 }
 if(false){
 await p.click('[aria-controls=plant-builder]');await p.click('#plant-build');
 await p.click('[aria-controls=wfc-home]');await p.click('[data-plan=apostles]');
 if(id==='apostles'){
  await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/direct-editor.png'});
  console.log('districts',await p.evaluate(async()=>{
    const {districts}=await import('/src/terrain/WFCLandBuilder.js');
    const w=rea.world,r=.73*Math.max(...w.cells.map(c=>Math.hypot(c.cx,c.cz)));
    return districts.map(([,x,z])=>w.cells.filter(c=>w.topIsBuilt(c)&&Math.hypot(c.cx-x*r,c.cz-z*r)<3.9).length);
  }));
 }
 }
 await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/port-editor2.png'});await p.click('[aria-controls=scene-save]');await p.click('#publish-plan');
 await p.waitForSelector('#publish-plan:enabled');
 const status=await p.textContent('#publish-scene [role=status]');console.log(id,status);
 assert.match(status,/整景已保存/);
 checks[id]=await p.evaluate(fn=>eval('('+fn+')')(rea),String(hash));
 }
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&timeOfDay=0.5&workshopView=old-port',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tm?.workshopScenes&&window.__tmWorkshopLanding,null,{timeout:300000});
 const result=await p.evaluate(fn=>Object.fromEntries([...__tm.workshopScenes].map(([id,s])=>[id,[eval('('+fn+')')(s),s.support(s.landing),s.root.parent===s.owner,s.mesh.geometry.attributes.position.count,s.root.userData.rail]])),String(hash));
 console.log(result);
 console.log(await p.evaluate(async()=>{
 const T=await import('three'),rec=__tm.workshopScenes.get('old-port'),o=rec.owner;
 const pts=Object.values(__tm.messenger.landmarks.tramSystem.curves).flatMap(c=>c.getSpacedPoints(3000)).map(p=>o.worldToLocal(p)).filter(p=>p.length()<20);
 return {name:o.name,scale:o.getWorldScale(new T.Vector3()).toArray(),rail:pts.filter((p,i)=>i%14===0).map(p=>p.toArray().map(x=>+x.toFixed(1))),pos:o.worldToLocal(new T.Vector3().setFromMatrixPosition(rec.frame)).toArray(),origin:o.getWorldPosition(new T.Vector3()).length()};
 }));
 
 for(const [id,values] of Object.entries(result)){
  const rail=values[4];if(rail.clearance)assert.ok(rail.clearance>=rail.width*1.08+4.99,id);
 }
 await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/port-main2.png'});
 const canvas=p.locator('canvas').first();
 await p.mouse.move(685,480);await p.mouse.down();
 for(let i=0;i<5;i++){
   await p.mouse.move(685-130*(i+1),480);
   await p.waitForTimeout(500);
   await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/port-angle'+i+'.png'});
 }
 await p.mouse.up();
 await p.getByText('显示周边',{exact:true}).click({timeout:8000});
 await p.getByText('港湾净景',{exact:true}).click({timeout:8000});
 await p.keyboard.press('Escape');
 assert.equal(await p.getByText('显示周边',{exact:true}).count(),0);
 for(const id of ids){assert.equal(result[id][0],checks[id],id);assert.ok(result[id][1]>0&&result[id][2]);}
}finally{await browser.close()}