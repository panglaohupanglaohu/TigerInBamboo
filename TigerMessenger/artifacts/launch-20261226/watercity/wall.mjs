import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForSelector('#paints button');await p.waitForTimeout(1000);
await p.mouse.move(490,302);
for(let i=0;i<5;i++)await p.mouse.click(490,302);
await p.mouse.move(490,290);
await p.waitForTimeout(400);
await p.screenshot({path:'wall.png'});
await p.mouse.click(490,290);
console.log(await p.locator('#edit output').innerText());
await p.click('#save');
await p.screenshot({path:'wall2.png'});
}finally{await b.close()}
