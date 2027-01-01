import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForSelector('#paints button');await p.waitForTimeout(1000);
await p.mouse.move(470,310);await p.mouse.wheel(0,-1200);await p.waitForTimeout(500);
for(const [x,y,name] of [[822,269,'tower'],[375,287,'arch'],[757,334,'green']]){
 await p.mouse.move(x,y);await p.waitForTimeout(180);await p.screenshot({path:name+'.png',clip:{x:x-90,y:y-90,width:180,height:180}});
}
await p.mouse.click(757,334);await p.waitForTimeout(500);
console.log(await p.locator('#edit output').innerText());await p.screenshot({path:'extension.png',clip:{x:667,y:244,width:180,height:180}});
}finally{await b.close()}
