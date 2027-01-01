import {chromium} from '../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try{
for(const early of [true,false]){
const p=await b.newPage();
let release;const wait=new Promise(r=>release=r);
await p.route('**/src/main.js*',async route=>{await wait;await route.fulfill({contentType:'text/javascript',body:"window.count=0;document.querySelector('#start-btn').onclick=()=>{window.count++;document.querySelector('#intro').classList.add('hidden')}"});});
await p.goto('http://localhost:8931/TigerMessenger/',{waitUntil:'domcontentloaded'});
const btn=p.locator('#start-btn');
if(early){await btn.click();assert(await btn.isDisabled());}
release();
await p.waitForFunction(()=>window.count!==undefined);
if(!early)await btn.click();
await p.waitForSelector('#intro.hidden',{state:'attached',timeout:5000});
assert.equal(await p.evaluate(()=>window.count),1);
console.log('early',early,'PASS');await p.close();
}
}finally{await b.close()}
