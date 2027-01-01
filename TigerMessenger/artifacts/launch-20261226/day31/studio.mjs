import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[]; p.on('pageerror',e=>errors.push(e.stack));
 p.setDefaultTimeout(30000);
 await p.goto('http://localhost:8766/index.html');
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 const tab=id=>p.click('[aria-controls="'+id+'"]');
 p.on('dialog',d=>d.accept());
 await tab('wfc-home');
 await p.screenshot({path:'studio.png',clip:{x:0,y:0,width:1440,height:240}});
 await p.click('#studio-toggle');await p.click('#studio-grid summary');
 await p.screenshot({path:'drawer.png',clip:{x:1010,y:0,width:430,height:640}});
 await p.click('#studio-close');
 await p.click('[data-plan="venice"]');
 console.log('slope',await p.locator('#wfc-home output').textContent());
 await p.click('#undo');
 await p.selectOption('#plan-action','replace');
 for(const id of await p.locator('[data-plan]').evaluateAll(bs=>bs.map(b=>b.dataset.plan))){
  await p.click('[data-plan="'+id+'"]');
  assert.equal(await p.locator('[data-plan][aria-pressed=true]').getAttribute('data-plan'),id);
  await p.waitForTimeout(260);
  console.log(id,await p.evaluate(()=>[document.querySelector('[data-plan][aria-pressed=true]')?.dataset.plan,rea.world.solid.filter(Boolean).length,document.querySelector('#toast').textContent]));
 }
 await p.click('#undo');await p.click('#redo');
 await p.setViewportSize({width:720,height:700});
 await p.screenshot({path:'small.png',clip:{x:0,y:0,width:720,height:305}});
 assert.deepEqual(errors,[]);console.log('OK');
}finally{await browser.close()}
