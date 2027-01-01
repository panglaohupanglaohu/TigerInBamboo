import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
await p.click('[data-id=oldCity]');await p.waitForTimeout(600)
await p.evaluate(()=>{const v=testView,w=v.town,[k]=[...w.decks].find(a=>a[1]==='arcade'),[id,h]=k.split(':').map(Number),c=w.cells[id];v.distance=6;v.target.set(c.cx,h*.5-.2,c.cz);v.pitch=.46;v.updateCamera()})
await p.waitForTimeout(450);await p.screenshot({path:'street.png',clip:{x:260,y:80,width:440,height:310}})
await p.click('#save');await p.click('#roll');await p.click('#load');console.log(await p.evaluate(()=>[testView.town.decks.size,document.querySelector('#edit output').textContent]))
}finally{await b.close()}
