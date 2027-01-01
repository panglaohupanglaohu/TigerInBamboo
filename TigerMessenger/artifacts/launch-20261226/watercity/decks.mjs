import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
const {default:assert}=await import('node:assert/strict');
await p.route('**/builderPreview.js',async r=>{let response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.testView=view;'});});
await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
await p.waitForFunction(()=>window.testView?.worldMesh.build?.covers,null,{timeout:12000});
await p.click('[data-tool=deck]')
const decks=()=>p.evaluate(()=>[...testView.town.decks])
const click=async type=>{
 const pt=await p.evaluate(type=>{
 const v=testView,w=v.town
 for(let y=type==='top'?399:335;y>100;y-=2)for(let x=300;x<690;x+=3){
 const h=v.pick(x/480-1,1-y/300)
 if(!h||h.level<2)continue
 if(type==='roof'&&h.roof||type==='top'&&h.edge<0&&w.deckAt(h.cell,h.level)||type==='side'&&h.edge>=0&&h.level>=3&&w.top(w.neighbor(h.cell,h.edge))<2)return [x,y]
 }
 },type)
 console.log(type,pt);assert(pt);await p.mouse.click(...pt);await p.waitForTimeout(500);console.log(await decks())
}
await click('roof');await click('top');await click('side')
const d=await decks();assert.equal(d.length,3)
await p.click('#save');await p.click('#undo');assert.equal((await decks()).length,2)
await p.click('#redo');assert.deepEqual(await decks(),d)
await p.click('[data-id=oldCity]');await p.waitForTimeout(600);console.log('oldCity',(await decks()).length,(await decks()).filter(a=>a[1]==='arcade').length)
await p.click('#load');assert.deepEqual(await decks(),d)
await p.evaluate(()=>{const v=testView,w=v.town,[k]=[...w.decks.keys()].slice(-1),[id,h]=k.split(':').map(Number),c=w.cells[id];v.distance=5;v.target.set(c.cx,h*.5-.25,c.cz);v.pitch=.32;v.updateCamera()})
await p.waitForTimeout(450);await p.screenshot({path:'deck.png',clip:{x:260,y:80,width:440,height:310}})
}finally{await b.close()}
