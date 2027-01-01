import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:1408,height:880}});p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/apostlesReacode.js*',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('report.built=states.length;', 'window.railQA={states,nearest,waterAt,parent,railPoints,report};report.built=states.length;')})})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&timeOfDay=0.5',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.railQA,null,{timeout:140000})
console.log(await p.evaluate(()=>[!!document.querySelector('#morris-town-target'),document.querySelector('#tm-ui-dock')?.innerText]))
fs.writeFileSync('upland/plot.json',JSON.stringify(await p.evaluate(()=>{const {states,nearest:n}=railQA,y=n.curve.getPointAt(n.u).normalize(),z=y.clone().cross(n.curve.getTangentAt(n.u)).normalize(),x=z.clone().cross(y);
return states.map(s=>[s.id,s.S,s.L,s.world.cells.filter(c=>s.world.top(c)).map(c=>{const p=s.group.position.clone().set(c.cx,0,c.cz).applyMatrix4(s.group.matrixWorld);return [160*p.dot(x)/p.dot(y),160*p.dot(z)/p.dot(y),s.world.top(c)]})])})))
}finally{await b.close()}
