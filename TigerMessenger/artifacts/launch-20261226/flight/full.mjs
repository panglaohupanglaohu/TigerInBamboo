import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.stack));
const battle=process.argv.includes('battle');
p.on("console",m=>{if(m.type()==="error") console.log(m.text().slice(0,220))});
const timer=setInterval(async()=>{try{console.log(await p.evaluate(()=>[window.__tmStartup?.status,document.querySelector("#load-error")?.innerText?.slice(0,180),document.querySelector("#quest-status")?.innerText,document.querySelector("#intro")?.className]))}catch{}},12000);timer.unref();
await p.goto('http://localhost:8932/TigerMessenger/?autostart=1&bundle=1'+(battle?'&tour=bookshop-battle':''),{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__tm?.player&&document.querySelector('#intro.hidden'),null,{timeout:180000});
const snap=async name=>{
 console.log(name,await p.evaluate(()=>[document.querySelector('#quest-status').innerText,__tm.airshipRide.getState(),document.querySelector('#quest-war').offsetHeight]));
 await p.locator('#quest-panel').screenshot({path:name+'.png',timeout:15000});
};
await snap(battle?'battle':'start');
console.log('journal',await p.evaluate(()=>[document.querySelector('#rescue-campaign').parentElement.id,document.querySelector('#rescue-campaign').offsetHeight]));
await p.keyboard.press('l');await p.waitForTimeout(400);console.log('opened',await p.locator('#rescue-campaign').isVisible());await p.keyboard.press('l');
console.log('dynamic visibility',await p.evaluate(()=>['#viking-boarding-hud','#dragon-morale-hud','.campaign-wave-hud'].map(s=>{
 const d=document.createElement('div');d[s[0]==='#'?'id':'className']=s.slice(1);document.body.appendChild(d);d.style.display='block';d.textContent='wave';const result=getComputedStyle(d).display;d.remove();return result;
})));
if(!battle){
 await p.keyboard.press('q');await p.waitForTimeout(700);await snap('rope');
 await p.keyboard.press('f');await p.waitForTimeout(500);await snap('board');
 await p.waitForTimeout(6500);await snap('flight');
}
}finally{await b.close()}
