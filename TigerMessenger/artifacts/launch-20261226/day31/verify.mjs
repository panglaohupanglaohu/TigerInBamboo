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
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&edit=apostles&timeOfDay=0.5',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:300000});
 await p.waitForSelector('#city-harbour');
 await p.selectOption('#city-harbour','jiangnan');
 await p.click('#morris-town-tools [aria-label=换样]');
 await p.screenshot({path:'city.png'});
 for(let y=345;y<640;y+=35){
  await p.mouse.click(745,y);
  if(await p.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('apostles-cities-v2:')&&localStorage[k].includes('jiangnan'))))break;
 }
 const keys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('apostles-cities-v2:')));
 console.log(keys);
 assert(keys.length);
 await p.click('#build-save-scene');
 console.log(await p.textContent('#build-scene-status'));
 await p.click('#morris-town-tools [aria-label=撤销]');
 await p.click('#morris-town-tools [aria-label=重做]');
 console.log('game ok');
}finally{await browser.close()}
