import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/index.html',{waitUntil:'domcontentloaded'});
await p.locator('[href="WFCBuildingBuilder.html"]').click({timeout:9000});
await p.waitForSelector('[aria-pressed=true]',{timeout:10000});
for(const id of ['morris','apostles','oldCity','roll']){
 await p.click(id==='roll'?'#roll':'[data-id="'+id+'"]');
 await p.waitForTimeout(1000);
 console.log(id,await p.locator('#stats').innerText());
 await p.screenshot({path:id+'.png'});
}
}finally{await b.close()}
