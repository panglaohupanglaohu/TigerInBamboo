import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
const p=await b.newPage({viewport:{width:1280,height:800}});
const url='http://localhost:8931/TigerMessenger/?bundle=1';
p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/TigerMessenger/?*',r=>r.fulfill({path:'stage/index.html',contentType:'text/html'}));
await p.route('**/TigerMessenger/runtime/**',r=>r.fulfill({path:'stage/runtime/'+new URL(r.request().url()).pathname.split('/runtime/')[1]}));
const start=Date.now();
p.on('console',m=>{if(m.type()==='error'||m.text().includes('entry:'))console.log(m.text().slice(0,190))});
p.on('requestfailed',r=>console.log('failed',r.url().slice(0,140)));
const timer=setInterval(async()=>{try{console.log(Date.now()-start,await p.evaluate(()=>[window.__tmStartup?.status,document.querySelector('#load-error-msg')?.innerText?.slice(0,200),document.querySelector('#intro')?.className,!!window.__tm]))}catch{}},15000);timer.unref();
await p.route('**/runtime/game-b0a1b3aa64ad.js',r=>r.abort('internetdisconnected'),{times:1});
await p.goto(url,{waitUntil:'domcontentloaded'});
await p.locator('#load-error-retry').click();
await p.waitForURL(/local=1/,{waitUntil:'domcontentloaded'});
await p.locator('#start-btn').click({timeout:120000});
await p.waitForSelector('#intro.hidden',{state:'attached',timeout:300000});
for(const key of ['','r','q','w','f']){
 if(key==='w'){await p.keyboard.down(key);await p.waitForTimeout(1500);await p.keyboard.up(key)}else if(key)await p.keyboard.press(key);
 await p.waitForTimeout(1800);
 console.log(key,await p.locator('#quest-status').innerText());
 await p.screenshot({path:'fixed-'+key+'.png'});
}
await p.waitForTimeout(6000);
console.log('guide',await p.locator('#quest-status').innerText());
await p.screenshot({path:'fixed-guide.png'});
}finally{await b.close()}
