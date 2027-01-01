import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html#carcassonne');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
const state=()=>p.evaluate(()=>{const w=testView.town;return [w.palette.name,w.solid.reduce((a,b)=>a+b),w.rock.reduce((a,b)=>a+b),testView.worldMesh.build.roofStats.turrets?.length]})
let initial=await state();console.log(initial);assert(initial[0].includes('卡尔卡松'))
await p.click('#camera-mode');await p.waitForTimeout(1000);await p.screenshot({path:'fortress.png',clip:{x:125,y:78,width:710,height:454}})
await p.click('#camera-mode');await p.click('#save');await p.click('#roll');await p.waitForTimeout(1000);assert.notDeepEqual(await state(),initial)
await p.click('[data-id=venice]');await p.click('#load');await p.waitForTimeout(600);assert.deepEqual(await state(),initial)
await p.click('[data-id=morris]');await p.click('[data-id=carcassonne]');await p.waitForTimeout(1000);assert.deepEqual(await state(),initial)
console.log('PASS')
}finally{await b.close()}
