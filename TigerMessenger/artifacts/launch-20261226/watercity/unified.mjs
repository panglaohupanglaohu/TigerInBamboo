import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const context=await b.newContext({viewport:{width:1408,height:880}});const p=await context.newPage();p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/apostlesReacode.js*',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('report.built=states.length;', 'window.railQA={states,nearest,waterAt,parent,railPoints,report};report.built=states.length;')})})
p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,215))})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&edit=apostles&timeOfDay=0.5',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.railQA,null,{timeout:230000})

console.log(await p.evaluate(()=>[railQA.states.length,railQA.states.custom?.summary]))
await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:230000})
await p.waitForTimeout(2000)

console.log(await p.evaluate(()=>[document.documentElement.dataset.editGroup,document.querySelector('#morris-town-target')?.value,document.querySelector('#build-scene-status')?.textContent]))
await p.screenshot({path:'relaxed/unified.png'})
console.log(await p.evaluate(async()=>{
 const {states}=railQA;
 const results=[];
 for(const s of states){
   const c=s.world.cells.find(c=>s.world.top(c)>1);
   const original=s.pack();
   s.world.setSolid(c,s.world.top(c),false);
   const edited=s.pack();
   s.reload(edited);
   results.push([s.id,original!==edited,s.pack()===edited]);
 }
 return results;
}))
}finally{await b.close()}
