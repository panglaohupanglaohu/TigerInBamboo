import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
for(const kind of ['ridge','eave','dome']){
 const pos=await p.evaluate(kind=>{
 const v=testView,w=v.town,{faces,domes}=v.worldMesh.build.roofStats
 for(const [id,tris] of faces){
 if(!!domes?.includes(id)!==(kind==='dome'))continue
 const c=w.cells[id],level=w.top(c)
 if(level>=12)continue
 for(const t of tris){
 const vs=t.map(a=>v.target.clone().set(...a)).sort((a,b)=>a.y-b.y)
 const pt=vs[1].clone().lerp(vs[kind==='ridge'?2:0],.7).lerp(vs[kind==='ridge'?0:2],.12).project(v.camera)
 const x=Math.round(480+pt.x*480),y=Math.round(300-pt.y*300)
 if(document.elementFromPoint(x,y)?.id!=='view')continue
 const h=v.pick(x/480-1,1-y/300)
 if(h?.roof&&h.cell===c)return {x,y,id,level}
 }
 }
 },kind)
 console.log(kind,pos);assert(pos)
 await p.mouse.move(pos.x,pos.y);await p.waitForTimeout(180)
 assert(await p.evaluate(()=>testView.roofHover?.visible))
 await p.mouse.click(pos.x,pos.y);await p.waitForTimeout(420)
 assert.equal(await p.evaluate(id=>testView.town.top(testView.town.cells[id]),pos.id),pos.level+1)
}
console.log('PASS')
}finally{await b.close()}
