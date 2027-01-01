import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log('ERROR',e.message));
 p.setDefaultTimeout(30000);
 await p.goto('http://localhost:8766/index.html');
 await p.waitForFunction(()=>window.reaView?.town?.plants);
 const tab=id=>p.click('[aria-controls="'+id+'"]');
 const state=()=>p.evaluate(()=>{const w=reaView.town;return {plants:w.plants.filter(Boolean).length,built:w.cells.filter(c=>w.top(c)>w.ground(c)).length,mesh:!!reaView.scene.getObjectByName('WFCPlantBuilder'),river:w.river.filter(Boolean).length}});
 console.log('land',await state());
 await tab('plant-builder');await p.click('#plant-build');await p.waitForFunction(()=>reaView.scene.getObjectByName('WFCPlantBuilder')!==undefined);
 console.log('plants',await state());await p.screenshot({path:'plants.png'});
 await tab('wfc-home');await p.click('[data-plan=apostles]');await p.waitForTimeout(800);
 const before=await state();console.log('built',before);assert(before.built&&before.plants);
 await p.screenshot({path:'settled.png'});
 await tab('scene-save');await p.click('#draft-save');console.log(await p.textContent('#scene-save output'));
 await p.click('#publish-plan');await p.waitForSelector('#publish-plan:enabled');
 console.log(await p.textContent('#publish-scene [role=status]'));
 await tab('plant-builder');await p.click('#plant-clear');assert.equal((await state()).plants,0);
 await p.click('#undo');assert.equal((await state()).plants,before.plants);
 await p.click('#plant-clear');await tab('scene-save');p.once('dialog',d=>d.accept());
 await Promise.all([p.waitForEvent('domcontentloaded'),p.click('#draft-load')]);
 await p.waitForFunction(()=>window.reaView?.scene?.getObjectByName('WFCPlantBuilder')!==undefined);
 console.log('restored',await state());assert.deepEqual(await state(),before);
}finally{await browser.close()}
