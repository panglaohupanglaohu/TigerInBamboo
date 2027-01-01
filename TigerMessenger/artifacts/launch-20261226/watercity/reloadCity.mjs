import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=bay-2')
await p.waitForSelector('#publish-city')
await p.selectOption('#harbour','jiangnan')
await p.click('[data-tool=replace]');await p.mouse.click(480,300)
await p.click('[data-tool=build]');await p.mouse.click(480,300)
await p.click('[data-tool=deck]');await p.mouse.click(480,300)
await p.click('#publish-city')
const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('apostles-cities-v2:bay-2')))
console.log('saved',stored.finishes,stored.decks)
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:180000})
console.log(await p.evaluate(async()=>{
 const {morrisViewer:v}=await import('/TigerMessenger/src/world/morrisViewer.js')
 const s=v.apostles.states.find(s=>s.id==='bay-2')
 return [s.restored,s.pack()===localStorage.getItem('apostles-cities-v2:bay-2'),[...s.world.decks],[...s.world.finishes.values()].map(x=>x.palette.name)]
}))
}finally{await b.close()}
