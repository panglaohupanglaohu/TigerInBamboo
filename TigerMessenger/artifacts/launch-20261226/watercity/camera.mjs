import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView,null,{timeout:10000});
const state=()=>p.evaluate(()=>{const v=window.testView;return [v.yaw,v.pitch,v.distance,...v.target.toArray()]});
const initial=await state();
const drag=async button=>{await p.mouse.move(430,260);await p.mouse.down({button});await p.mouse.move(500,305,{steps:4});await p.mouse.up({button});};
for(const button of ['left','right','middle','alt']){
 if(button==='alt')await p.keyboard.down('Alt');
 await drag(button==='alt'?'left':button);
 if(button==='alt')await p.keyboard.up('Alt');
 const s=await state();console.log(button,s);
 if(['left','right'].includes(button))assert.notEqual(s[0],initial[0]);else assert.notEqual(s[3],initial[3]);
 await p.click('#camera-home');assert.deepEqual(await state(),initial);
}
await p.mouse.move(365,248);await p.mouse.wheel(0,-630);await p.waitForFunction(d=>testView.distance<d,initial[2]);console.log('zoom',await state());
await p.click('#camera-mode');await p.mouse.click(450,265);await p.mouse.click(450,265,{button:'right'});
assert(await p.isDisabled('#undo'));await p.screenshot({path:'camera.png'});
await p.click('#camera-home');await p.click('#camera-mode');await p.mouse.click(488,302);assert(!await p.isDisabled('#undo'));console.log('pass');
}finally{await b.close()}
