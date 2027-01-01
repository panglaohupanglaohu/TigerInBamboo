import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForSelector('#paints button');await p.waitForTimeout(1000);
await p.mouse.move(470,310);await p.mouse.wheel(0,-1200);await p.waitForTimeout(500);
await p.mouse.move(520,324);await p.waitForTimeout(400);await p.screenshot({path:'zoom.png'});
}finally{await b.close()}
