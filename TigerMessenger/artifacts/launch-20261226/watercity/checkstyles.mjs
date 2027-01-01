import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
await p.waitForFunction(()=>testView.worldMesh.build?.openings);
console.log(await p.evaluate(()=>{
 const v=testView;const o=v.worldMesh.build.openings.find(o=>o.door);
 if(!o)return null;
 v.target.set((o.ax+o.bx)/2,.72,(o.az+o.bz)/2);
 v.distance=3.3;v.yaw=Math.atan2(o.nx,o.nz)+.26;v.pitch=.29;v.updateCamera();return o.cell;
}));await p.click('#camera-mode');await p.waitForTimeout(600);await p.screenshot({path:'door.png'});
}finally{await b.close()}
