import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const ctx=await b.newContext({viewport:{width:1280,height:720}}),p=await ctx.newPage();p.on('pageerror',e=>console.log('error',e.message));
p.on('console',m=>{if(/falling back|Error|Exception/.test(m.text()))console.log(m.text().slice(0,210))})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:180000});
console.log("ready")
const t=await p.context().newPage()
t.on('pageerror',e=>console.log(e.message))
const state=()=>p.evaluate(async()=>{const {morrisViewer:v}=await import('/TigerMessenger/src/world/morrisViewer.js');const s=v.apostles.states.find(s=>s.id==='bay-2');return [s.world.solid.reduce((a,b)=>a+b),s.world.finishes.size,s.rock.geometry.uuid]})
console.log("before",await state())
await t.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=bay-2')
await t.waitForSelector('#publish-city',{timeout:45000})
await t.waitForTimeout(700)
await t.mouse.click(640,360)
await t.waitForTimeout(500)
console.log(await t.locator('#edit output').innerText())
await t.click('#publish-city')
console.log(await t.locator('#edit output').innerText())
await p.bringToFront();await p.waitForTimeout(2100)
console.log("after",await state())
}finally{await b.close()}
