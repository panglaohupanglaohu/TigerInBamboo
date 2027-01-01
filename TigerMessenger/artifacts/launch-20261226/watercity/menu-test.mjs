import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>document.querySelector('#game').contentWindow?.__tmLakeBuilder!=null,null,{timeout:190000});
console.log('ready',await p.evaluate(()=>[window.__tmCurrentScene,document.getElementById('scene')?.value,document.getElementById('live-full').getBoundingClientRect().width]));
await p.click('#live-full');
const f=p.frameLocator('#building-frame');
await f.locator('#publish-city').waitFor({timeout:90000});
console.log('editor',await f.locator('#edit output').textContent(),await f.locator('#harbour').isVisible());
await f.locator("#harbour").selectOption("jiangnan");
await f.locator('#view').click({position:{x:470,y:230}});
console.log('click',await f.locator('#edit output').textContent());
await f.locator('#publish-city').click();
console.log('saved',await f.locator('#edit output').textContent(),await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('refactor'))));
const read=()=>p.evaluate(()=>document.querySelector('#game').contentWindow.__tmLakeBuilder.read());
const raw=await read();
console.log('style',JSON.parse(raw).finishes.slice(-1));
await p.click('#build-panel');await p.click('#live-save');
console.log('native',await p.locator('#build-feedback').textContent());
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>document.querySelector('#game').contentWindow?.__tmLakeBuilder!=null,null,{timeout:200000});
console.log('reloaded',raw===await read());
}finally{await b.close()}
