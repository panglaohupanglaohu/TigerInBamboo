import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
const errors=[];p.on('pageerror',e=>errors.push(String(e)))
await p.evaluate(()=>{const v=testView,c=v.town.cells[281];v.distance=5.6;v.target.set(c.cx,1.05,c.cz);v.pitch=.61;v.yaw=.79;v.updateCamera()})
await p.waitForTimeout(400)
async function click(){
const pt=await p.evaluate(()=>{const v=testView;for(let y=30;y<415;y+=2)for(let x=355;x<602;x+=3){const h=v.pick(x/480-1,1-y/300);if(document.elementFromPoint(x,y)?.id==='view'&&h?.cell.id===281&&!(h.edge>=0))return [x,y]}})
assert(pt);await p.mouse.click(...pt);await p.mouse.move(20,100);await p.waitForTimeout(370)
}
for(const id of ['karlstejn','bohemia']){
await p.selectOption('#harbour',id);await p.click('[data-tool=replace]');await click()
if(id==='karlstejn'){await p.click('[data-tool=build]');for(let i=1;i<4;i++)await click()}
await p.evaluate(()=>{testView.target.y=1.72;testView.pitch=.23;testView.updateCamera()});await p.waitForTimeout(300);await p.screenshot({path:id+'.png',clip:{x:310,y:85,width:340,height:310}})
await p.evaluate(()=>{testView.pitch=.61;testView.updateCamera()});const check=()=>p.evaluate(()=>[...testView.town.finishes].map(([k,f])=>[k,f.id]))
const state=await check();console.log(id,state.length);assert.equal(state.length,4);assert(state.every(([key,s])=>key.startsWith('281:')&&s===id))
await p.click('#save');await p.click('#undo');await p.click('#redo');assert.deepEqual(await check(),state)
}
await p.click('#roll');await p.click('#load');assert.equal(await p.evaluate(()=>testView.town.finishAt(testView.town.cells[281],4).id),'bohemia');assert.deepEqual(errors,[])
}finally{await b.close()}
