import {chromium} from '../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await browser.newPage({viewport:{width:1440,height:900}});
const start=Date.now();p.on('pageerror',e=>console.log('error',e.message));p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().split('?')[0])});
await p.goto('http://localhost:8931/TigerMessenger/?bundle=1',{waitUntil:'domcontentloaded',timeout:120000});
console.log('dom',Date.now()-start);
await p.screenshot({path:'release-intro.png'});await p.locator('#start-btn').click({timeout:120000});
console.log('clicked',Date.now()-start);
await p.waitForFunction(()=>window.__tm?.camera!=null,null,{timeout:360000});
console.log('ready',Date.now()-start);
await p.waitForTimeout(3000);
console.log((await p.locator('body').innerText()).slice(0,800));
await p.screenshot({path:'release-game.png'});
await p.waitForFunction(()=>document.querySelector('#intro').classList.contains('hidden'),null,{timeout:8000});
for(let i=0;i<6;i++){
 const result=await p.evaluate(()=>{
 const t=window.__tm,c=t.rescueCampaign, s=c.snapshot(),target=c.getTargetPosition();
 if(!target)return s;
 t.player.position.copy(target);t.player.velocity.set(0,0,0);c.update(.1);
 document.querySelector('.rescue-action').click();
 return [s.target,c.snapshot().chapter,JSON.parse(localStorage.getItem('tm.rescue.campaign.v1'))?.chapter];
 });
 console.log('campaign',JSON.stringify(result));if(result[1]!==i+1)break;
 await p.waitForTimeout(800);await p.screenshot({path:'release-stage-'+i+'.png'});
}
await p.keyboard.down('w');await p.waitForTimeout(1600);await p.keyboard.up('w');await p.keyboard.press('r');await p.waitForTimeout(1300);
await p.screenshot({path:'release-quest.png'});
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(1100);await p.screenshot({path:'release-mobile.png'});
}finally{await browser.close()}
