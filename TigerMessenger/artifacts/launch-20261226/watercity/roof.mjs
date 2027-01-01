import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
for(const stage of ['alone','linked','removed','inland']){
console.log(stage,await p.evaluate(stage=>{
 const v=testView,w=v.town,c=w.cells.reduce((a,b)=>Math.hypot(a.cx,a.cz)<Math.hypot(b.cx,b.cz)?a:b),near=w.neighbor(c,0);
 if(stage==='alone'){w.reset();w.fill(c,6);v.target.set(c.cx,2.9,c.cz);v.distance=4;v.pitch=.32;v.updateCamera()}
 if(stage==='linked'){w.setSolid(near,3,true);w.fill(w.neighbor(near,(c.edgeTwins[0]+2)%4),3);}
 if(stage==='removed')w.setSolid(near,3,false);
 if(stage==='inland')for(const id of c.edgeNeighbors)w.fill(w.cells[id],1);
 v.changed();v.render(.016);
 return [c.id,v.lighthouseCount,v.worldMesh.build.roofStats.domes];
},stage));await p.waitForTimeout(1100);console.log("settled",await p.evaluate(()=>testView.lighthouseCount));await p.screenshot({path:stage+'.png',clip:{x:300,y:95,width:360,height:300}});
}
}finally{await b.close()}
