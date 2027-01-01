import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const context=await b.newContext({viewport:{width:1408,height:880}});const p=await context.newPage();p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/apostlesReacode.js*',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('report.built=states.length;', 'window.railQA={states,nearest,waterAt,parent,railPoints,report};report.built=states.length;')})})
p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,215))})
const editor=await p.context().newPage();
editor.on('pageerror',e=>console.log('editor',e.message))
await editor.goto('http://localhost:8766/index.html')
for(const scene of ['terrain','town']){
 await editor.click('[data-builder-scene='+scene+']')
 await editor.click(scene==='terrain'?'#land-build':'[data-plan=apostles]')
 await editor.click('#publish-plan')
 await editor.waitForSelector('#publish-plan:enabled')
 const msg=await editor.textContent('#grid-relax [role=status]')
 console.log(scene,msg)
 if(!msg.includes('已应用'))throw Error(msg)
 await editor.screenshot({path:'relaxed/'+scene+'.png'})
}
await editor.close()
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&timeOfDay=0.5',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.railQA,null,{timeout:230000})

console.log(await p.evaluate(()=>[railQA.states.length,railQA.states.custom?.summary]))
await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:230000})
await p.waitForTimeout(2000)
console.log(await p.evaluate(()=>[__tm.player.position.distanceTo(railQA.states.custom.landing),__tm.player.groundR]))
await p.screenshot({path:'relaxed/published.png'})
}finally{await b.close()}
