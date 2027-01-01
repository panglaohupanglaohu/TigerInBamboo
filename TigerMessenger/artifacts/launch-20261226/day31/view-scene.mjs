import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&workshopView=moon-lake',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!window.__tmWorkshopLanding,null,{timeout:100000});
 console.log(await p.evaluate(()=>[window.__tmWorkshopLanding,window.__tmSceneTargets().map(t=>t.id)]));
}finally{await browser.close()}
