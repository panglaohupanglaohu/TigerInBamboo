import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/module-catalog-r56.html?mode=all&variant=0');
await p.waitForFunction(()=>window.r56cat?.pieces===60,null,{timeout:8000});
for(let i=0;i<9;i++){
 await p.selectOption('#variant',String(i));console.log(i,await p.evaluate(()=>[r56cat.pieces,r56cat.tris,r56cat.mismatch]));
}
}finally{await b.close()}
