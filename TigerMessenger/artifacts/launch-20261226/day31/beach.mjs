import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log('ERROR',e.stack));
 p.setDefaultTimeout(30000);
 await p.goto('http://localhost:8766/index.html');
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 const tab=id=>p.click('[aria-controls="'+id+'"]');
 await tab('plant-builder');
 const id=await p.evaluate(()=>{
   const v=reaView,w=v.town;
   const c=w.cells.slice().sort((a,b)=>b.size-a.size).find(c=>w.ground(c)===1&&!w.river[c.id]&&c.edgeNeighbors.every(i=>i>=0&&w.ground(w.cells[i])===w.ground(c)));
   v.target.set(c.cx,w.ground(c)*.5+.65,c.cz);v.distance=6;v.pitch=.42;v.yaw=.5;v.updateCamera();return c.id;
 });
 await p.waitForTimeout(450);
 const point=async h=>p.evaluate(([id,h])=>{const v=reaView,w=v.town,c=w.cells[id],q=v.camera.position.clone().set(c.cx,w.ground(c)*.5+h,c.cz).project(v.camera);return [(1+q.x)*720,(1-q.y)*450]},[id,h]);
 const at=await point(0);
 const state=()=>p.evaluate(id=>{const v=reaView,w=v.town,m=v.scene.getObjectByName('WFCPlantBuilder');return [w.plants[id]&7,w.plants[id]>>8,m?.geometry.attributes.position.count||0,w.plants.filter(Boolean).length]},id);
 const hit=async(pt=at,button='left')=>{await p.mouse.click(...pt,{button});await p.waitForTimeout(220)};
 for(const [mode,k] of [['pine',1],['shrub',2],['fir',3]]){
   await p.selectOption('#plant-brush',mode);
   let last=0;
   for(let i=0;i<8;i++){
     if(mode==='pine'&&i===7){
       const crown=await p.evaluate(()=>{
         const v=reaView,a=v.scene.getObjectByName('WFCPlantBuilder').geometry.attributes.position;
         let k=0;for(let j=1;j<a.count;j++)if(a.getY(j)>a.getY(k))k=j;
         const q=v.camera.position.clone().fromBufferAttribute(a,k);q.y-=.035;q.project(v.camera);
         return [(1+q.x)*720,(1-q.y)*450];
       });
       await hit(crown);
     }else await hit();
     const a=await state();console.log(mode,i,a);
     assert.equal(a[0],k);assert.equal(a[1],i);assert(a[2]>last);assert.equal(a[3],1);last=a[2];
     if(i===0||i===7)await p.screenshot({path:"beach-"+mode+i+'.png',clip:{x:460,y:130,width:520,height:610}});
   }
   await hit();assert.equal((await state())[1],7);
   await p.click('#undo');assert.equal((await state())[1],6);
   await p.click('#redo');assert.equal((await state())[1],7);
   if(mode!=='fir'){await hit(at,'right');assert.equal((await state())[3],0);}
 }
 await tab('scene-save');await p.click('#draft-save');p.once('dialog',d=>d.accept());await Promise.all([p.waitForEvent('domcontentloaded'),p.click('#draft-load')]);
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 console.log('reload',await state());assert.equal((await state())[1],7);
}finally{await browser.close()}
