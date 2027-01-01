import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:1360,height:840}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/index.html?scene=terrain');
await p.waitForFunction(()=>window.rea?.view);
await p.evaluate(()=>{
const {world:w,view:v}=rea;
const c=w.cells.filter(c=>Math.hypot(c.cx,c.cz)>9.7).sort((a,b)=>w.top(b)-w.top(a))[0];
v.target.set(c.cx,1.8,c.cz);v.distance=10;v.yaw=Math.atan2(c.cx,c.cz);v.setDebug('clouds',false);v.updateCamera();v.changed()
});
await p.waitForTimeout(1250);await p.screenshot({path:'land/stack.png'});
}finally{await b.close()}
