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
const info=()=>p.evaluate(()=>[document.querySelector('#town-reward').outerHTML,document.querySelector('#morris-townscaper-hud')?.getBoundingClientRect().width,document.documentElement.dataset.editGroup]);
console.log('before',await info());
await p.locator('#quest-panel').screenshot({path:'before.png'});
for(let i=0;i<2;i++)console.log('E',await p.evaluate(()=>{
 const t=window.__tm;let npc;t.scene.traverse(o=>{if(o.userData.active&&o.userData.orb&&o.userData.ring)npc=o});
 if(!npc)return 'no npc';
 t.player.position.copy(npc.position);t.player.velocity.set(0,0,0);
 window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}));
 return [t.player.holdingLetter,document.querySelector('#quest-status').innerText];
}));
console.log('after',await info());
await p.locator('#quest-panel').screenshot({path:'earned.png'});
await p.locator('#town-reward').click({timeout:5000});
await p.waitForTimeout(800);console.log('open',await info());
await p.locator('#morris-townscaper').screenshot({path:'build.png',timeout:5000});
await p.getByText('返回玩家视角',{exact:true}).first().click({timeout:5000});
console.log('back',await info());
}finally{await b.close()}
