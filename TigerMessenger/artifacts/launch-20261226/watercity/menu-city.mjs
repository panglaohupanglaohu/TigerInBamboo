import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/TigerMessenger/src/scene-authoring/studio.js*',r=>r.fulfill({contentType:'text/javascript',body:''}));
await p.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene',{waitUntil:'domcontentloaded'});
await p.evaluate(()=>window.__tmCurrentScene='apostles');
await p.click('#live-full');
const f=p.frameLocator('#building-frame');
await f.locator('#publish-city').waitFor({timeout:15000});
await p.waitForTimeout(800);
await p.screenshot({path:'menus/city.png'});
console.log(await f.locator('#city-list').inputValue());
await f.locator('#publish-city').click();
console.log(await f.locator('#edit output').textContent());
}finally{await b.close()}
