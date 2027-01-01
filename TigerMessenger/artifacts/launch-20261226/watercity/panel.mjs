import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/index.html',{waitUntil:'domcontentloaded'});
await p.setViewportSize({width:1440,height:900});
await p.waitForFunction(()=>window.rea?.world,null,{timeout:30000});
await p.waitForSelector('.env-quick button');
const rim=p.getByRole('button',{name:/逆光亮边/});
console.log(await rim.getAttribute('aria-pressed'));await rim.click();console.log(await p.evaluate(()=>rea.view.outline.rim.visible));
await p.screenshot({path:'panel.png',clip:{x:1070,y:0,width:370,height:850}});
await p.click('[data-mode=on]');console.log('active',await p.locator('#environment-panel label:visible input[type=checkbox]:not(:checked)').count());
await p.fill('.environment-discovery input','逆光亮边');console.log('results',await p.locator('[data-scene-control=backlit]:visible').count());
await p.click('[data-mode=all]');console.log('all',await p.locator('#environment-control-count').innerText());
}finally{await b.close()}
