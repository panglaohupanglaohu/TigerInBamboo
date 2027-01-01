import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
for(const id of ['nyhavn','stockholm','north','aarhus']){
 await p.selectOption('#harbour',id);await p.waitForTimeout(600);
 console.log(id,await p.locator('#pieces').innerText(),await p.evaluate(()=>testView.worldMesh.geometry.attributes.position.count));
 await p.screenshot({path:id+'.png'});
}
await p.click('#save');await p.selectOption('#harbour','north');await p.click('#load');
assert.equal(await p.inputValue('#harbour'),'aarhus');
await p.evaluate(()=>{const v=testView;v.distance=5;v.target.set(-4,.65,0);v.pitch=.46;v.updateCamera()});
await p.waitForTimeout(450);await p.screenshot({path:'street.png'});
await p.goto('http://localhost:8766/index.html');await p.waitForFunction(()=>window.rea?.world);
await p.click('[data-plan=morris]');await p.selectOption('#harbour','nyhavn');
await p.waitForTimeout(550);console.log('home',await p.evaluate(()=>[rea.world.palette.name,rea.view.worldMesh.build.facadeVariants.size]));
}finally{await b.close()}
