import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
const p=await b.newPage({viewport:{width:1280,height:800}});
const url='http://localhost:8931/TigerMessenger/?bundle=1';
p.on('pageerror',e=>console.log('error',e.message));
const file=JSON.parse(fs.readFileSync('../../../runtime/build.json')).file;
await p.route('**/runtime/'+file,r=>r.abort('internetdisconnected'),{times:1});
await p.goto(url,{waitUntil:'domcontentloaded'});
await p.locator('#load-error-retry').waitFor({timeout:20000});
console.log('offline',await p.locator('#load-error-msg').innerText());
await p.screenshot({path:'offline.png'});
await p.locator('#load-error-retry').click();
await p.waitForURL(/local=1/,{waitUntil:'domcontentloaded'});
await p.locator('#start-btn').click({timeout:120000});
await p.waitForSelector('#intro.hidden',{state:'attached',timeout:300000});
for(const key of ['','r','q','w','f']){
 if(key==='w'){await p.keyboard.down(key);await p.waitForTimeout(1500);await p.keyboard.up(key)}else if(key)await p.keyboard.press(key);
 await p.waitForTimeout(1800);
 console.log(key,await p.locator('#quest-status').innerText());
 await p.screenshot({path:'play-'+key+'.png'});
}
await p.waitForTimeout(6000);
console.log('guide',await p.locator('#quest-status').innerText());
await p.screenshot({path:'guide.png'});
}finally{await b.close()}
