import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8766/index.html');
 const pick='#game-scene';
 await p.waitForSelector(pick+' option',{state:'attached',timeout:10000});
 const ids=await p.locator(pick+' option').evaluateAll(os=>os.map(o=>o.value));
 for(const id of [...ids,ids[0]]){
 if(await p.inputValue(pick)!==id)await Promise.all([p.waitForURL(u=>u.searchParams.get('gameScene')===id),p.selectOption(pick,id)]);
 await p.waitForFunction(()=>window.rea!=null,null,{timeout:12000});
 assert.equal(await p.inputValue(pick),id);
 const info=await p.locator('#land-builder output').textContent();
 for(const tab of ['land-builder','plant-builder','wfc-home','scene-save'])await p.click('[aria-controls="'+tab+'"]');
 assert.equal(await p.locator('#publish-plan').count(),id==='apostles'?1:0);
 await p.click('#draft-save');
 console.log(id,info.slice(0,16),await p.locator('#scene-save output').textContent());
 }
}finally{await browser.close()}
