import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const p=await context.newPage();
 const errors=[]; p.on('pageerror',e=>errors.push(e.stack));
 p.setDefaultTimeout(30000);
 await p.goto('http://localhost:8766/index.html');
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 const tab=id=>p.click('[aria-controls="'+id+'"]');
 p.on('dialog',d=>d.accept());
 await tab('wfc-home');
 const all=await p.locator('.style-list button').evaluateAll(bs=>bs.map(b=>b.value));
 console.log(all);assert.ok(all.length>=16);
 await p.selectOption('#plan-action','replace');
 await p.click('[data-plan="venice"]');
 const solid=()=>p.evaluate(()=>Array.from(rea.world.solid));
 const a=await solid();
 const styles=()=>p.evaluate(()=>[...rea.world.finishes.values()].map(f=>f.id));
 const original=await styles();
 assert.ok(original.length>0);
 for(const id of all){
  await p.click('.style-list button[value="'+id+'"]');
  assert.equal(await p.inputValue('#harbour'),id);
  assert.deepEqual(await solid(),a);assert.deepEqual(await styles(),original);
 }
 await p.click('.style-list button[value="jiangnan"]');
 await p.selectOption('#plan-action','auto');await p.click('#wfc-next');
 const ids=new Set(await styles());console.log(ids);
 assert.ok(ids.has('jiangnan')&&ids.has('venice'));
 await tab('scene-save');await p.click('#draft-save');await p.click('#draft-load');await p.waitForFunction(()=>window.rea?.world?.finishes?.size);
 assert.deepEqual(new Set(await styles()),ids);
 await tab('scene-save');
 await p.click('#publish-plan');
 await p.waitForFunction(()=>!document.querySelector('#publish-plan').disabled);
 const msg=await p.locator('#publish-scene [role=status]').innerText();
 console.log(msg);assert.match(msg,/游戏已保存/);assert.equal(context.pages().length,1);
 await tab('wfc-home');
 await p.screenshot({path:'styles.png',clip:{x:0,y:0,width:895,height:412}});
 await p.click('#style-toggle');await p.selectOption('#harbour','auto');
 await p.click('[data-plan="edinburgh"]');
 console.log(await p.evaluate(()=>rea.world.palette.name));
 const other=await p.context().newPage();
 await other.goto('http://localhost:8766/index.html');
 const key=await other.evaluate(async()=>{
   const {remember}=await import('/src/build/styleMemory.js');
   return remember('测试自定义风格',{wall:'#f0e0c0',roof:'#334455',trim:'#776655',window:'arch',slope:.6,overhang:.1,timber:false});
 });
 await other.close();
 await p.click('#style-toggle');
 await p.click('.style-list button[value="'+key+'"]');
 assert.equal(await p.evaluate(()=>rea.world.styleChoice),key);
 console.log('custom ok');
 assert.deepEqual(errors,[]);console.log('OK');
}finally{await browser.close()}
