import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
for(const id of ['crystal-v7','swamp']){
 const p=await browser.newPage({viewport:{width:1080,height:720}});
 p.on('pageerror',e=>console.log('error',e.message));
 await p.goto('http://localhost:8932/TigerMessenger/?bundle=1&autostart=1&tour='+id,{waitUntil:'domcontentloaded',timeout:120000});
 await p.waitForFunction(()=>window.__tm?.player && document.querySelector('#intro.hidden'),null,{timeout:300000});
 console.log('ready',id);await p.waitForTimeout(3500);await p.screenshot({path:id+'-before.png'});
 for(let n=0;n<220&&!fs.existsSync('probe.mjs');n++)await p.waitForTimeout(1000);
 const {probe}=await import('./probe.mjs');
 console.log(JSON.stringify(await probe(p,id)));
 await p.screenshot({path:id+'-after.png'});await p.close();
}
}finally{await browser.close()}
