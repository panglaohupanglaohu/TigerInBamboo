import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log('ERROR',e.message));
 p.setDefaultTimeout(30000);
 await p.goto('http://localhost:8766/index.html');
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 const tab=id=>p.click('[aria-controls="'+id+'"]');
 const spot=async()=>p.evaluate(()=>{
   const v=reaView,w=v.town;
   for(let y=360;y<690;y+=15)for(let x=500;x<960;x+=15){
     const c=v.pick(x/720-1,1-y/450)?.cell;
     if(c&&w.ground(c)>=2&&w.ground(c)<=6&&!w.river[c.id]&&c.edgeNeighbors.every(i=>i>=0&&!w.river[i]&&w.ground(w.cells[i])>=2))return [x,y,c.id];
   }
 });
 const snap=()=>p.evaluate(()=>{const w=reaView.town;return {solid:[...w.solid],rock:[...w.rock],river:[...w.river],plants:[...w.plants],built:w.cells.filter(c=>w.topIsBuilt(c)).length};});
 const pick=id=>p.evaluate(i=>{const v=reaView,c=v.town.cells[i],vec=v.camera.position.clone().set(c.cx,v.town.ground(c)*.5,c.cz).project(v.camera);return [(vec.x+1)*720,(1-vec.y)*450]},id);
 const [x,y,id]=await spot(),start=await snap();
 const check=(a,b)=>assert(JSON.stringify(a)===JSON.stringify(b),'unexpected layer change');
 const click=async(x,y)=>{await p.mouse.click(x,y);await p.waitForTimeout(160);};
 const undo=async()=>{await p.click('#undo');await p.waitForTimeout(180);};
 console.log('spot',x,y,id);await click(x,y);
 const hill=await snap();assert(hill.rock[id]>start.rock[id]);check(hill.solid,hill.rock);check(hill.plants,start.plants);console.log('hill ok');
 await undo();check(await snap(),start);
 for(const mode of ['river','cliff','beach','lower']){
   await p.selectOption('#land-brush',mode);await click(x,y);const edited=await snap();
   check(edited.solid,edited.rock);assert(edited.rock[id]!==start.rock[id]);
   if(mode==='river')assert(edited.river[id]);if(mode==='beach')assert.equal(edited.rock[id],1);
   console.log(mode,edited.rock[id]);await undo();check(await snap(),start);
 }
 await p.selectOption('#land-brush','hill');
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+86,y,{steps:5});await p.mouse.up();
 const range=await snap();check(range.rock,range.solid);assert(range.rock.filter((v,i)=>v!==start.rock[i]).length>1);
 await undo();check(await snap(),start);console.log('mountain drag + undo ok');
 await tab('plant-builder');
 for(const [k,mode] of ['pine','shrub','fir','pair'].entries()){
   await p.selectOption('#plant-brush',mode);await click(x,y);const trees=await snap();
   check(trees.solid,start.solid);check(trees.rock,start.rock);check(trees.river,start.river);
   assert.equal(trees.plants[id]&7,k+1);console.log(mode,'ok');
 }
 await p.keyboard.down('Shift');await click(x,y);await p.keyboard.up('Shift');check(await snap(),start);
 await p.selectOption('#plant-brush','fir');
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+96,y,{steps:6});await p.mouse.up();
 const forest=await snap();assert(forest.plants.filter(Boolean).length>1);check(forest.rock,start.rock);console.log('drag ok');
 await p.screenshot({path:'brush.png'});await undo();check(await snap(),start);
 await click(x,y);const planted=await snap();
 await tab('wfc-home');await click(x,y);assert((await snap()).built>0);console.log('house ok');await undo();
 await tab('scene-save');await click(x,y);check(await snap(),planted);
 await p.click('#draft-save');p.once('dialog',d=>d.accept());await Promise.all([p.waitForEvent('domcontentloaded'),p.click('#draft-load')]);
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 check(await snap(),planted);console.log('restored ok');
}finally{await browser.close()}
