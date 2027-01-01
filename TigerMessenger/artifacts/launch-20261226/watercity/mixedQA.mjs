import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html#carcassonne');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
for(const recipe of ['carcassonne','karlsruhe']){
 await p.click('[data-id='+recipe+']')
 for(const n of [3,4,6]){
 const [id,h]=await p.evaluate(n=>{
 const v=testView,w=v.town,c=w.cells.find(c=>c.n===n&&w.top(c)>1&&!/Wall|Gate/.test(c.lot));
 v.target.set(c.cx,w.top(c)*.5,c.cz);v.pitch=1.45;v.distance=5;v.updateCamera();return[c.id,w.top(c)]},n)
 const top=()=>p.evaluate(i=>testView.town.top(testView.town.cells[i]),id);
 await p.waitForTimeout(320);await p.mouse.move(480,300);await p.mouse.click(480,300);await p.waitForTimeout(380);
 console.log(recipe,n,h,await top());assert.equal(await top(),h+1);await p.click('#undo');assert.equal(await top(),h)
 }
}
}finally{await b.close()}
