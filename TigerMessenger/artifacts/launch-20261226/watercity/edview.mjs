import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html#edinburgh');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
await p.click('#camera-mode')
for(const yaw of [1.34,.18]){
await p.evaluate(yaw=>{const v=testView;v.pitch=.82;v.yaw=yaw;v.updateCamera()},yaw)
await p.waitForTimeout(340);await p.screenshot({path:'ed'+yaw+'.png',clip:{x:160,y:90,width:640,height:430}})
}
}finally{await b.close()}
