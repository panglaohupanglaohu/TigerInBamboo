import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8932/TigerMessenger/?autostart=1&tour=swamp'+(process.argv[2]||''),{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__tm?.player&&document.querySelector('#intro.hidden'),null,{timeout:300000});
console.log('ready');let last='';
for(let i=0;i<1200;i++){
 if(fs.existsSync('cmd.js')){
  const s=fs.readFileSync('cmd.js','utf8');if(s!==last){last=s;if(s==='stop')break;try{await Function('p','fs','return (async()=>{'+s+'})()')(p,fs);console.log('done')}catch(e){console.log(e.message)}}
 }
 await p.waitForTimeout(500);
}
}finally{await b.close()}
