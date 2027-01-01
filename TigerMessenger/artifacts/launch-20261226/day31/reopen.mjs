import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log('ERROR',e.message));
 await p.goto('http://localhost:8766/index.html');
 await p.waitForSelector('#builder-tabs');
 const hash=()=>p.evaluate(()=>JSON.stringify(reaView.town.solid));
 const start=await hash();
 await p.locator('[aria-controls=land-builder]').click();
 await p.waitForSelector('#land-build');
 assert.equal(start,await hash());
 await p.screenshot({path:'home.png'});
 await p.click('#land-build');
 assert.notEqual(start,await hash());
 const terrain=await hash();
 await p.click('[aria-controls=wfc-home]');
 assert.equal(terrain,await hash());
 console.log('tabs ok');

 const draft=async()=>{
   await p.click('#publish-plan');await p.waitForSelector('#publish-plan:enabled');
   const msg=await p.textContent('#publish-plan ~ [role=status]');console.log(msg);assert.match(msg,/已暂存/);
 };
 const compare=async()=>{
   await p.click('.builder-surface summary');
   await p.selectOption('[aria-label=环境遮蔽]','directional');
   await p.selectOption('[aria-label=水花]','plain');
   await p.click('.builder-surface summary');
 };
 await compare();assert.equal(terrain,await hash());
 await p.goto('http://localhost:8766/WFCBuildingBuilder.html');
 await compare();
 await p.click('#save');await p.click('#load');await draft();
 await p.screenshot({path:'draft.png'});
 await p.goto('http://localhost:8766/index.html');
 await p.click('[aria-controls=land-builder]');await p.click('#land-build');await draft();
 const game='http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&edit=apostles&timeOfDay=0.5';
 await p.goto(game,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:300000});
 await p.selectOption('#morris-town-target','apostle:bay-2');
 const key='apostles-cities-v2:bay-2',saved=()=>p.evaluate(k=>localStorage.getItem(k),key);
 const metrics=()=>p.evaluate(async()=>{
 const times=[];for(let i=0;i<10;i++)times.push(await new Promise(requestAnimationFrame));
 return {frameMs:(times[9]-times[0])/9,heapMiB:performance.memory?.usedJSHeapSize/1048576,elapsedMs:performance.now()};
 });
 console.log('before',await metrics());await p.screenshot({path:'before.png'});
 await p.click('#place-builder');console.log(await p.textContent('#build-scene-status'));
 await p.click('dialog[open] [value=cancel]');await p.waitForTimeout(400);assert.equal(await saved(),null);
 await p.click('#place-builder');await p.waitForSelector('dialog[open] [value=apply]');
 console.log('after',await metrics());await p.screenshot({path:'after.png'});
 await p.click('dialog[open] [value=apply]');await p.waitForTimeout(600);
 const code=await saved();assert(code);console.log(await p.textContent("#build-scene-status"));console.log('saved',code.length);
 await p.click('#morris-town-tools [aria-label=撤销]');assert.notEqual(await saved(),code);
 await p.click('#morris-town-tools [aria-label=重做]');assert.equal(await saved(),code);
 console.log('placement ok',await p.evaluate(()=>performance.now()));
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tm?.scene?.userData?.seaStackTerraceAudit?.length,null,{timeout:240000});
 const restored=await p.evaluate(()=>window.__tm.scene.userData.seaStackTerraceAudit.find(x=>x.id==='bay-2')?.restoredEdit);
 console.log('reopened',restored);assert(restored);assert.equal(await saved(),code);
}finally{await browser.close()}
