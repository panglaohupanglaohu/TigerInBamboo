import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html#karlsruhe');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
console.log(await p.evaluate(()=>{const w=testView.town;return Array.from({length:9},(_,j)=>{
const a=(j-4)*Math.PI/16;
const walk=new Set(w.cells.filter(c=>Math.abs(c.cx*Math.cos(a)-(c.cz+6)*Math.sin(a))<.52&&c.cz+6>6.5*Math.cos(a)&&w.top(c)===1))
const q=[...walk].filter(c=>Math.hypot(c.cx,c.cz+6)<7.6)
for(const c of q)for(const i of c.edgeNeighbors)if(walk.has(w.cells[i])&&!q.includes(w.cells[i]))q.push(w.cells[i])
return Math.max(...q.map(c=>c.cz+6)).toFixed(1)
})}))
for(const id of ['palace','square']){await p.click('[data-fan-view='+id+']',{timeout:2500});console.log(await p.evaluate(()=>testView.target.z))}
}finally{await b.close()}
