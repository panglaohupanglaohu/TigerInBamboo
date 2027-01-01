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
 await p.evaluate(()=>{reaView.pitch=1.44;reaView.updateCamera()});await p.waitForTimeout(300);
 const [x,y,id]=await spot(),start=await snap();
 const check=(a,b)=>assert(JSON.stringify(a)===JSON.stringify(b),'unexpected layer change');
 const click=async(x,y)=>{await p.mouse.click(x,y);await p.waitForTimeout(160);};
 const undo=async()=>{await p.click('#undo');await p.waitForTimeout(180);};
 const right=async(a,b)=>{await p.mouse.click(a,b,{button:'right'});await p.waitForTimeout(210)};
 await right(x,y);const lower=await snap();assert.equal(lower.rock[id],start.rock[id]>>1);check(lower.solid,lower.rock);await undo();check(await snap(),start);console.log('lower ok');
 await p.selectOption('#land-brush','river');await click(x,y);
 const wet=await snap();assert(wet.river[id]);
 const target=async id=>p.evaluate(id=>{
 const v=reaView;
 const w=v.town,c=w.cells[id],t=v.camera.position.clone().set(c.cx,w.top(c)*.5,c.cz).project(v.camera);
 return [(t.x+1)*720,(1-t.y)*450];
 },id);
 await right(...await target(id));check((await snap()).rock,wet.rock);assert(!(await snap()).river[id]);await undo();await undo();check(await snap(),start);console.log('river ok');
 await tab('plant-builder');await p.selectOption('#plant-brush','fir');await click(x,y);
 const tree=await snap();assert(tree.plants[id]);
 const crown=await p.evaluate(()=>{const v=reaView,m=v.scene.getObjectByName('WFCPlantBuilder'),a=m.geometry.attributes.position;
 let j=0;for(let i=1;i<a.count;i++)if(a.getY(i)>a.getY(j))j=i;
 const t=v.camera.position.clone().fromBufferAttribute(a,j);t.y-=.16;t.project(v.camera);return [(t.x+1)*720,(1-t.y)*450]});
 await right(...crown);check(await snap(),start);await undo();check(await snap(),tree);console.log('crown ok');
 await right(x,y);check(await snap(),start);
 await tab('wfc-home');await right(x,y);check(await snap(),start);
 await click(x,y);assert((await snap()).built);await right(...await target(id));check(await snap(),start);console.log('house ok');
 await tab('land-builder');await p.mouse.move(x,y);await p.mouse.down({button:'right'});await p.mouse.move(x+80,y,{steps:6});await p.mouse.up({button:'right'});check(await snap(),start);console.log('orbit ok');
 await tab('scene-save');await right(x,y);check(await snap(),start);console.log('save page ok');
}finally{await browser.close()}
