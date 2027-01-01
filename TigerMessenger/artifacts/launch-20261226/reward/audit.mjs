import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.stack));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))});
await p.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene',{waitUntil:'domcontentloaded'});
await p.waitForSelector('#scene-loadout',{state:'attached',timeout:12000});
const info=()=>p.evaluate(()=>[document.querySelector('#connection').innerText,document.querySelector('#scene-loadout').textContent,document.querySelectorAll('#scene option').length]);
const timer=setInterval(async()=>{try{console.log(await info())}catch{}},20000);timer.unref();
await p.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:260000});
for(const id of ['morris-lake','bookshop','swamp','citadel','crystal','moon-lake','moss','gate','old-port','apostles']){
 await p.selectOption('#scene',id);
 await p.waitForFunction(id=>document.querySelector('#scene-loadout').dataset.scene===id&&!document.querySelector('#scene-loadout button').disabled,id,{timeout:45000});
 console.log('RESULT',id,await info());
 if(id!=='morris-lake'){
 const saved=await p.evaluate(id=>['lightlife','gscene'].map(layer=>{const store=JSON.parse(localStorage.getItem('tm.'+layer+'.pipeline.v2.'+id));return [layer,store?.nodes.map(n=>n.id),document.querySelectorAll('#'+layer+'-workshop .node-remove').length]}),id);
 console.log('CONFIG',id,JSON.stringify(saved));
 }
}
}finally{await b.close()}
