import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=bay-2')
await p.waitForFunction(()=>window.testView?.worldMesh.build?.details,null,{timeout:12000})
await p.evaluate(()=>{
 const v=testView,w=v.town;
 w.reset();w.finishes.clear();w.decks.clear();w.recipe='morris';
 const inside=w.cells.filter(c=>Math.hypot(c.cx,c.cz)<2.6);
 for(const c of inside)for(const id of c.edgeNeighbors)if(id>=0&&!inside.includes(w.cells[id]))w.fill(w.cells[id],2);
 v.worldMesh.invalidate();v.changed();v.target.set(0,0,0);v.pitch=1.35;v.distance=15;v.updateCamera();
})
await p.waitForTimeout(450);
await p.click('[data-tool=basin]');
for(const act of ['water','click','undo','redo','click']){
 if(act==='click')await p.mouse.click(480,300);
 else if(act!=='water')await p.click('#'+act);
 await p.waitForTimeout(450)
 const count=await p.evaluate(()=>testView.worldMesh.build.yardCells.size)
 console.log(act,count,await p.locator('#edit output').innerText())
 assert.equal(count>0,act==='redo'||act==='click'&&await p.locator('#edit output').innerText().then(t=>t.includes('生成花园')))
 if(act==='water'||act==='redo')await p.screenshot({path:'basin-'+act+'.png',clip:{x:185,y:80,width:590,height:330}})
}
}finally{await b.close()}
