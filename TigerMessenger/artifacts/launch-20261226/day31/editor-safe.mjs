import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));let accept=false;p.on('dialog',d=>accept?d.accept():d.dismiss());
 await p.goto('http://localhost:8766/index.html?gameScene=apostles');
 const ready=()=>p.waitForFunction(()=>window.rea?.world);
 await ready();
 const snapshot=()=>p.evaluate(()=>[rea.scene,JSON.stringify([rea.world.solid,rea.world.plants,rea.world.rock])]);
 const before=await snapshot();
 for(let i=0;i<6;i++)await p.selectOption('[aria-label="巴黎六区定位"]',String(i));
 for(const name of ['demo','palettestyle','land-next','clear','land-build'])await p.evaluate(name=>document.getElementById(name).click(),name);
 assert.ok(JSON.stringify(await snapshot())===JSON.stringify(before));
 accept=true;
 await p.evaluate(()=>document.querySelector('#clear').click());
 assert.ok(JSON.stringify(await snapshot())!==JSON.stringify(before));
 await Promise.all([p.waitForNavigation(),p.evaluate(()=>document.querySelector('#recover-scene').click())]);
 await ready();assert.ok(JSON.stringify(await snapshot())===JSON.stringify(before));
 console.log('PASS district focus, palette, seed, cancel, restore');
 await p.click('[aria-controls=plant-builder]');
 await p.selectOption('[aria-label=植被组合]','fir');await p.click('#plant-build');
 await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/peach.png'});
 console.log(await p.evaluate(()=>rea.world.plants.filter(x=>(x&7)===3).length));
}finally{await browser.close()}
