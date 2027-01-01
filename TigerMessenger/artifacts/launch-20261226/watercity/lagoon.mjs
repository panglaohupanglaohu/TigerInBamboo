import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
const err=[];p.on('pageerror',e=>err.push(e.message))
await p.click('[data-id=venice]');await p.waitForTimeout(950)
const check=()=>p.evaluate(()=>[testView.town.palette.name,testView.town.solid.filter(Boolean).length,testView.worldMesh.build.roofStats.domes?.length||0])
const s=await check();console.log(s,err,await p.evaluate(()=>{const b=testView.worldMesh.build;return [[...new Set(b.unitForms.values())],b.archCount,b.roofStats.isolatedHips]}))
await p.click('#camera-mode');await p.screenshot({path:'canal.png',clip:{x:99,y:110,width:762,height:405}});await p.evaluate(()=>{const v=testView,c=v.town.cells[281];v.target.set(c.cx,1.65,c.cz);v.distance=4.4;v.pitch=.25;v.updateCamera()});await p.click('#camera-mode')
await p.click('#save');await p.click('#roll');await p.click('[data-id=morris]');await p.click('#load');await p.waitForTimeout(500);assert.deepEqual(await check(),s);assert.deepEqual(err,[])
}finally{await b.close()}
