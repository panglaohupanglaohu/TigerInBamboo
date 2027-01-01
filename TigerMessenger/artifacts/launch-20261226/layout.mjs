import {chromium} from '../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
const p=await browser.newPage();
await p.goto('http://localhost:8931/TigerMessenger/src/scene-authoring/shore-live.js');
await p.evaluate(async()=>{
document.body.innerHTML='<iframe id="game"></iframe><button id="opener"></button>';
const {openShoreLive}=await import('/TigerMessenger/src/scene-authoring/shore-live.js');
await openShoreLive(async()=>({message:'9 个落点 · 升高 13.8 米 · 左键续铺，右键退一段'}),document.querySelector('#opener'),'trail','apostles-mountain');
});
for(const [width,height] of [[1450,890],[1024,700],[390,844],[844,390]]){
 await p.setViewportSize({width,height});
 const v=await p.locator('.trail-actions').evaluate(a=>({height:a.offsetHeight,over:a.scrollWidth-a.clientWidth,back:a.lastChild.offsetTop,first:a.firstChild.offsetTop}));
 console.log(width,v);assert(v.height<=height*.35+1&&v.over===0&&v.back<=v.first);
 await p.screenshot({path:'toolbar-'+width+'.png',clip:{x:0,y:0,width,height:v.height}});
}
await p.keyboard.press('Escape');await p.locator('#shore-live').waitFor({state:'detached'});
}finally{await browser.close()}
