import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:1360,height:840}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/index.html',{waitUntil:'domcontentloaded'});
await p.locator('#scenes button').filter({hasText:'WFCLandBuilder'}).click({timeout:7000});
await p.waitForTimeout(800);
for(const key of ['apostles','valley','beach','ridge']){
 await p.selectOption('#land-builder select',key);
 await p.waitForTimeout(1450);
 const stairs=await p.evaluate(()=>rea.view.navLayer.stairs.geometry.getAttribute('position')?.count??0);
 if(stairs)throw Error('unexpected stairs '+stairs);
 console.log(key,stairs,await p.locator('#land-builder output').textContent());
 await p.screenshot({path:'land/'+key+'.png'});
}
const data=()=>p.evaluate(()=>window.rea.world.solid.join(','));
const old=await data();await p.click('#land-next');const next=await data();await p.click('#undo');console.log('changed',old!==next,'undo',old===await data());await p.click('#redo');console.log('redo',next===await data());
await p.waitForTimeout(550);await p.reload();await p.waitForFunction(()=>window.rea?.world);console.log('reload',next===await data());
}finally{await b.close()}
