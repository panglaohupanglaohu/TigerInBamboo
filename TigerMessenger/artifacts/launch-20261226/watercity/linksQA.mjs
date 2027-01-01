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
for(const key of ['drains','lines','flights']){
console.log(await p.evaluate(key=>{
 const v=testView,w=v.town;
 if(key==='garden'){
 w.reset();w.finishes.clear();w.decks.clear();w.recipe='morris';
 const inside=w.cells.filter(c=>Math.hypot(c.cx,c.cz)<3.5);
 for(const c of inside)w.fill(c,1);
 for(const c of inside)for(const id of c.edgeNeighbors)if(id>=0&&!w.top(w.cells[id]))w.fill(w.cells[id],2);
 v.worldMesh.invalidate();v.changed();v.target.set(0,.6,0);v.pitch=1.15;v.distance=18;
 }else{
 const [id,j]=v.worldMesh.build.details[key][0],i=key==='flights'?w.flights.get(id).edge:j,c=w.cells[id],a=c.pts[i],b=c.pts[(i+1)%c.n],x=(a.x+b.x)/2,z=(a.z+b.z)/2;
 v.target.set(x,key==='drains'?.3:key==='lines'?1.34:(w.top(c)-.5)*.5,z);v.pitch=key==='flights'?.92:.19;v.distance=key==='drains'?2.45:4.2;v.yaw=Math.atan2(x-c.cx,z-c.cz)+(key==='lines'?-1.57:.35);
 }
 if(key==='lines'){const [id]=v.worldMesh.build.details.lines[0],c=w.cells[id];v.target.set(c.cx,1.35,c.cz);v.pitch=.66;v.distance=3.6}v.updateCamera();return key
},key))
await p.waitForTimeout(650);await p.screenshot({path:key+'.png',clip:{x:178,y:90,width:605,height:400}})
}
}finally{await b.close()}
