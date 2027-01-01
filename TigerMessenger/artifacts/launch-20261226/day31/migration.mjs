import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160));});
 p.on('pageerror',e=>console.log('ERROR',e.message));
 await p.goto('http://localhost:8766/index.html');
 await p.waitForSelector('#builder-tabs');
 p.setDefaultTimeout(60000);
 await p.click('[aria-controls=scene-save]');
 await p.selectOption('#game-district','bay-2');
 await p.click('#stage-plan');await p.waitForSelector('#stage-plan:enabled');
 console.log(await p.textContent('#publish-scene [role=status]'));
 const game=await p.getAttribute('#preview-game','href');
 await p.goto(game,{waitUntil:'domcontentloaded'});
 for(let i=0;i<65;i++){
   await p.waitForTimeout(4000);
   if(await p.evaluate(()=>!!window.__tm?.scene))break;
   if(i%4===0)console.log(await p.evaluate(()=>document.body.innerText.slice(-145)));
 }
 await p.waitForSelector('#place-builder');console.log(await p.inputValue('#morris-town-target'));
 const key='apostles-workshop-v1:bay-2',saved=()=>p.evaluate(k=>localStorage.getItem(k),key);
 await p.click('#place-builder');console.log(await p.textContent('#build-scene-status'));
 await p.click('dialog[open] [value=cancel]');await p.waitForTimeout(400);assert.equal(await saved(),null);
 await p.click('#place-builder');await p.waitForSelector('dialog[open] [value=apply]');
 await p.screenshot({path:'migration.png'});
 await p.click('dialog[open] [value=apply]');await p.waitForTimeout(600);
 const code=await saved();assert(code);console.log('saved',code.length);
 await p.click('#morris-town-tools [aria-label=撤销]');assert.notEqual(await saved(),code);
 await p.click('#morris-town-tools [aria-label=重做]');assert.equal(await saved(),code);
 console.log('placement ok',await p.evaluate(()=>performance.now()));
}finally{await browser.close()}
