import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForSelector('#paints button');await p.waitForTimeout(1000);
const status=async()=>console.log(await p.locator('#edit output').innerText());
for(let i=0;i<3;i++){await p.mouse.click(490,302);await status()}
await p.click('#paints button:nth-child(3)');await p.click('[data-tool=paint]');await p.mouse.click(490,302);await status();
await p.mouse.click(490,302,{button:'right'});await status();
for(const id of ['undo','redo','save','roll','load']){await p.click('#'+id);await status()}
await p.screenshot({path:'edit.png'});
}finally{await b.close()}
