import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=bay-2')
await p.waitForFunction(()=>window.testView?.worldMesh.build?.details,null,{timeout:12000})
await p.click('#camera-mode')
for(const count of [0,1,2]){
await p.evaluate(count=>{
 const v=testView,w=v.town;
 w.reset();w.finishes.clear();w.decks.clear();w.recipe='morris';
 const c=w.cells.filter(c=>c.n===6).sort((a,b)=>Math.hypot(a.cx,a.cz)-Math.hypot(b.cx,b.cz))[0];
 w.fill(c,1);w.setSolid(c,4,true);
 for(let j=0;j<count;j++)w.fill(w.neighbor(c,j*3),4);
 const a=w.neighbor(c,0);
 v.worldMesh.invalidate();v.changed();v.target.set(c.cx,1.5,c.cz);v.pitch=.12;v.distance=6;v.yaw=Math.atan2(a.cx-c.cx,a.cz-c.cz)+1.76;v.updateCamera()
},count)
await p.waitForTimeout(500);await p.screenshot({path:'span'+count+'.png',clip:{x:178,y:90,width:605,height:400}})
}
}finally{await b.close()}
