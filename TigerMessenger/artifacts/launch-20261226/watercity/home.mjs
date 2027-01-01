import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/index.html',{waitUntil:'domcontentloaded'});
await p.setViewportSize({width:1440,height:900});
await p.waitForFunction(()=>window.rea?.world,null,{timeout:30000});
const snapshot=()=>p.evaluate(()=>Array.from(rea.world.solid).join(','));
const start=await snapshot();
for(const id of ['morris','apostles','oldCity','next']){
 await p.click(id==='next'?'#wfc-next':'[data-plan="'+id+'"]',{timeout:5000});
 await p.waitForTimeout(500);
 console.log(id,await p.locator('#wfc-home output').innerText());
 if(id==='morris'){
 await p.screenshot({path:'home.png'});
 await p.click('#undo');
 if(start!==await snapshot()) throw Error('undo');
 await p.click('[data-plan="morris"]');
 }
}
}finally{await b.close()}
