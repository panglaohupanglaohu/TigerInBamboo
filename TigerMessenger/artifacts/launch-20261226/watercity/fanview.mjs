import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html#karlsruhe');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
await p.click('#camera-mode')
for(const [name,z,d,pitch,yaw] of [['overview',null,0,0,0],['square',9,10,.5,.39],['palace',-5,18,.46,-.24]]){
if(z!==null)await p.evaluate(([z,d,pitch,yaw])=>{const v=testView;v.target.set(0,1.1,z);v.distance=d;v.pitch=pitch;v.yaw=yaw;v.updateCamera()},[z,d,pitch,yaw])
await p.waitForTimeout(400);await p.screenshot({path:name+'.png',clip:{x:155,y:79,width:650,height:449}})
}
}finally{await b.close()}
