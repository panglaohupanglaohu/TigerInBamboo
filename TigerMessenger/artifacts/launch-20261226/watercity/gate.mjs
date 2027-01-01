import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html#carcassonne');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
await p.click('#camera-mode')
await p.evaluate(()=>{const v=testView;v.target.set(.75,1.15,7.55);v.pitch=.23;v.yaw=.12;v.distance=10;v.updateCamera()})
await p.waitForTimeout(400);await p.screenshot({path:'gate.png',clip:{x:178,y:90,width:605,height:400}})
console.log(await p.evaluate(()=>{const b=testView.worldMesh.build;return [b.archCount,b.archBudgets.length,b.roofStats.turrets.length]}))
}finally{await b.close()}
