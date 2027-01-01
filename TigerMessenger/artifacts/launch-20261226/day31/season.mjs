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
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-520))});
 await tab('land-builder');

 const id=await p.evaluate(()=>{
   const v=reaView,w=v.town;
   const c=w.cells.slice().sort((a,b)=>b.size-a.size).find(c=>w.ground(c)>1&&!w.river[c.id]&&c.edgeNeighbors.every(i=>i>=0&&w.ground(w.cells[i])===w.ground(c)));
   v.target.set(c.cx,w.ground(c)*.5+.65,c.cz);v.distance=6;v.pitch=.42;v.yaw=.5;v.updateCamera();return c.id;
 });
 await p.waitForTimeout(450);
 const point=async h=>p.evaluate(([id,h])=>{const v=reaView,w=v.town,c=w.cells[id],q=v.camera.position.clone().set(c.cx,w.ground(c)*.5+h,c.cz).project(v.camera);return [(1+q.x)*720,(1-q.y)*450]},[id,h]);
 const at=await point(0);

 const ground=()=>p.evaluate(id=>rea.world.ground(rea.world.cells[id]),id);
 const before=await ground();
 for(let i=0;i<3;i++){await p.mouse.click(...at);await p.waitForTimeout(400)}
 await p.waitForTimeout(800);
 console.log('hill',before,await ground());
 await p.screenshot({path:'slope.png',clip:{x:345,y:200,width:750,height:550}});
 assert(await ground()>before);
 await p.evaluate(()=>{reaView.frameTown();reaView.pitch=.59;reaView.updateCamera()});
 for(const k of ['summer','autumn','winter','spring','west']){
 if(k==='west')await p.locator("#slope-sun").evaluate(el=>{el.value=155;el.dispatchEvent(new Event("input"))});else await p.selectOption('#land-season',k);
 await p.waitForTimeout(680);
 if(k==='autumn'){
 console.log(await p.evaluate(async()=>{const v=reaView,m=v.vegetation.shrubs;return [(await import('/src/life/seasons.js')).seasons.autumn.leaf,[...m.instanceColor.array.slice(0,9)]]}));
 await p.evaluate(()=>reaView.vegetation.shrubs.visible=false);
 await p.waitForTimeout(300);await p.screenshot({path:'hidden.png',clip:{x:345,y:225,width:750,height:510}});
 await p.evaluate(()=>reaView.vegetation.shrubs.visible=true);await p.waitForTimeout(300);
 }
 await p.screenshot({path:k+'.png',clip:{x:345,y:225,width:750,height:510}});
 console.log(k,await p.evaluate(()=>[rea.world.season,reaView.renderer.info.render.calls]));
 }
 await tab('scene-save');await p.click('#draft-save');p.once('dialog',d=>d.accept());await Promise.all([p.waitForEvent('domcontentloaded'),p.click('#draft-load')]);
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 assert.equal(await p.inputValue('#land-season'),'spring');console.log('ok')
}finally{await browser.close()}
