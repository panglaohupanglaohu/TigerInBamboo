import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:1408,height:880}});p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/apostlesReacode.js*',async r=>{const resp=await r.fetch();await r.fulfill({response:resp,body:(await resp.text()).replace('report.built=states.length;', 'window.railQA={states,nearest,waterAt,parent,railPoints,report};report.built=states.length;')})})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&timeOfDay=0.5',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.railQA,null,{timeout:140000})
const check=await p.evaluate(()=>{
 const {states}=railQA;
 const data=states.map(s=>s.pack());
 const root=states.paris.root;
 const mesh=root.getObjectByName('apostles-wfc-land');
 const before=mesh.geometry;
 states[0].updateLand();
 return new Promise(resolve=>setTimeout(()=>resolve([mesh.geometry!==before,states.every((s,i)=>s.pack()===data[i]),mesh.geometry.attributes.position.array.every(Number.isFinite)]),450));
});
console.log('rebuild/unchanged/finite',check);
const info=await p.evaluate(()=>{
const {states,nearest:n,waterAt,railPoints,report}=railQA;
const rail=[];
for(let i=-84;i<=84;i+=2){
 const u=(1+n.u+i/n.length)%1,p=n.curve.getPointAt(u),w=waterAt(p.clone().normalize());
 rail.push([i,...p.toArray(),w?.length()])
}
return {name:n.name,rail,points:railPoints.map(v=>v.toArray()),masses:states.map(s=>[s.id,...s.center.toArray(),s.r,s.world.cells.filter(c=>s.world.top(c)).length]),city:report.paris}
})
fs.writeFileSync("upland/info.json",JSON.stringify(info))}finally{await b.close()}
