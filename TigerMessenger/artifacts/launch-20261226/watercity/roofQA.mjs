import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,600))})
await p.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=bay-1')
await p.waitForFunction(()=>window.testView?.worldMesh.build?.details,null,{timeout:10000})
console.log(await p.evaluate(()=>{
 const v=testView,w=v.town,r=v.worldMesh.build.roofStats;
 const c=r.pavilions.map(id=>w.cells[id]).sort((a,b)=>w.top(b)-w.top(a))[0];
 v.target.set(c.cx,w.top(c)*.5-.15,c.cz);v.pitch=.21;v.distance=6.6;v.yaw=.51;v.updateCamera();
 return [c.id,w.top(c),r.lanterns.length,r.pavilions.length]
}))
for(const t of ['day','night']){
 await p.selectOption('#daylight',t);await p.click("#camera-mode");await p.waitForTimeout(650)
 await p.screenshot({path:'roof-'+t+'.png',clip:{x:181,y:87,width:600,height:425}});await p.click("#camera-mode")
}
}finally{await b.close()}
