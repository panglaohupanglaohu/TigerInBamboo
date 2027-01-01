import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
const state=()=>p.evaluate(()=>{const w=testView.town;return [w.palette.name,Array.from(w.finishes,([key,v])=>[key,v.id,v.color]),w.solid.reduce((a,b)=>a+b),w.color.reduce((a,b)=>a+b)]})
const initial=await state()
const choose=id=>p.selectOption('#harbour',id)
await choose('jiangnan');assert.deepEqual(await state(),initial)
const point=async(level,key)=>p.evaluate(({level,key})=>{
const v=testView,w=v.town
for(let y=390;y>120;y-=3)for(let x=270;x<750;x+=4){
 const h=v.pick(x/480-1,1-y/300)
 if(h&&h.edge<0&&h.level===level&&w.top(h.cell)===level&&(!key||h.cell.id==key)&&document.elementFromPoint(x,y).id==='view')return [x,y,h.cell.id]
}
},{level,key})
const add=async(l,key)=>{const pos=await point(l,key);console.log(pos);await p.mouse.click(...pos.slice(0,2));await p.waitForTimeout(430);return pos[2]}
await p.click('[data-tool=replace]');let key=await add(1);await choose('north');await p.click('[data-tool=build]');await add(1,key)
const one=await state();console.log(one);assert.equal(one[1][0][1],'jiangnan')
await choose('north');assert.deepEqual(await state(),one)
await add(2,key)
for(let n=3;n<=5;n++){
 await add(n,key)
 const data=await p.evaluate(id=>{const v=testView,w=v.town,c=w.cells[id],r=v.worldMesh.build.roofStats;return [w.top(c),w.finishAt(c,w.top(c)).id,r.domes?.includes(id)||false,r.faces.get(id)?.length]},key)
 console.log(data);assert.deepEqual(data,[n+1,'jiangnan',false,8])
}
await p.mouse.move(10,100);await p.evaluate(id=>{const v=testView,c=v.town.cells[id];v.target.set(c.cx,2.87,c.cz);v.pitch=.16;v.distance=3.5;v.updateCamera()},key)
await p.waitForTimeout(350);await p.screenshot({path:'eave-detail.png',clip:{x:296,y:100,width:368,height:290}})
}finally{await b.close()}
