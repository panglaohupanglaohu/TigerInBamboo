import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:1360,height:840}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/index.html?scene=terrain');
await p.selectOption('#land-builder select','valley');
await p.waitForTimeout(3000);
await p.screenshot({path:'land/single.png'});
console.log(await p.evaluate(()=>{const v=rea.view;return v.scene.children.filter(o=>o.visible).map(o=>[o.name,o.type,o.geometry?.attributes.position.count]).filter(o=>o[2]>1000)}));
await p.evaluate(()=>{const v=rea.view;for(const o of v.scene.children)if(o.geometry!==v.worldMesh.geometry&&!o.isLight)o.visible=false;v.changed()});
await p.waitForTimeout(450);await p.screenshot({path:'land/solo.png'});
}finally{await b.close()}
