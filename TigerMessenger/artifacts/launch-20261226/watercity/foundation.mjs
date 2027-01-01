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
const two=await state();console.log(two);assert.deepEqual(two[1].map(x=>x[1]),['jiangnan','jiangnan','jiangnan'])
await p.click('#undo');assert.deepEqual(await state(),one)
await p.click('#redo');assert.deepEqual(await state(),two)
await p.click('#save');await p.click('#roll');await p.click('#load');assert.deepEqual(await state(),two)
await p.click('[data-tool=replace]')
await choose('stockholm')
const grid=()=>p.evaluate(()=>[document.querySelector('svg').innerHTML,...testView.town.solid])
const base=await grid()
await add(3,key)
const changed=await state()
assert.deepEqual(await grid(),base)
assert.deepEqual(changed[1].map(x=>x[1]),['stockholm','stockholm','stockholm'])
await p.click('#undo');assert.deepEqual(await state(),two)
await p.click('#redo');assert.deepEqual(await state(),changed)
await p.click('#learn-style');assert.equal(await p.locator('#first,#second,#ratio').count(),0)
await p.fill('#style-name','水乡');await p.click('#commit-style');assert.deepEqual(await state(),changed)
await p.click('#save');await p.click('#roll');await p.click('#load');assert.deepEqual(await state(),changed)
console.log('PASS')
}finally{await b.close()}
