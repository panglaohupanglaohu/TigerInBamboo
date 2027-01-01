import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/apostlesReacode.js*',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('report.built=states.length;', 'window.railQA={states,nearest,waterAt,parent,railPoints,report};report.built=states.length;')})})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&timeOfDay=0.5',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.railQA,null,{timeout:140000})
const info=await p.evaluate(()=>{
const {states,nearest:n,waterAt,railPoints,report}=railQA;
const rail=[];
for(let i=-84;i<=84;i+=2){
 const u=(1+n.u+i/n.length)%1,p=n.curve.getPointAt(u),w=waterAt(p.clone().normalize());
 rail.push([i,...p.toArray(),w?.length()])
}
return {name:n.name,rail,points:railPoints.map(v=>v.toArray()),masses:states.map(s=>[s.id,...s.center.toArray(),s.r,s.world.cells.filter(c=>s.world.top(c)).length]),city:report.paris}
})
fs.writeFileSync('paris-data.json',JSON.stringify(info))
console.log(info.name,info.rail.filter((_,i)=>i%14===0),info.masses,info.city)
}finally{await b.close()}
