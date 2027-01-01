import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({recordVideo:{dir:process.argv[2]},viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:180000});
await p.waitForTimeout(2500);for(const key of ["","r","q","w","f"]){
 if(key==='w'){await p.keyboard.down(key);await p.waitForTimeout(1500);await p.keyboard.up(key)}else if(key)await p.keyboard.press(key);
 await p.waitForTimeout(1300);
 console.log(key,await p.evaluate(()=>{const t=window.__tm;return [t.player.position.toArray(),t.rescueCampaign?.snapshot(),t.rescueCampaign?.getTargetPosition()?.toArray(),t.airshipRide.getState(),document.querySelector("#quest-status").innerText]}));
}
const held=new Set()
for(let i=0;i<420;i++){
 const [st,ch,d,a,xyz,h]=await p.evaluate(()=>{const t=window.__tm,x=t.player.position,z=t.rescueCampaign.getTargetPosition(),u=x.clone().normalize(),v=z.clone().projectOnPlane(u).normalize(),f=t.player.forward.clone().projectOnPlane(u).normalize();return [t.airshipRide.getState(),t.rescueCampaign.snapshot().chapter,z.distanceTo(x),Math.atan2(f.clone().cross(u).dot(v),f.dot(v)),x.toArray(),document.querySelector('#quest-status').innerText]})
 if(i%8===0||d<60)console.log(i,st,ch,d.toFixed(1),a.toFixed(2),xyz.map(x=>x.toFixed(1)),h)
 if(ch>=4){await p.waitForTimeout(1200);break}if(st==='idle')break;
 const next=st!=='flying'||d<59?[]:[...(Math.abs(a)>.12?[a>0?'d':'a']:[]),...(Math.abs(a)<.65?['w','Shift']:[])]
 for(const k of held)if(!next.includes(k)){await p.keyboard.up(k);held.delete(k)}
 for(const k of next)if(!held.has(k)){await p.keyboard.down(k);held.add(k)}
 if(d<59)await p.keyboard.press(ch===3?'e':'r')
 await p.waitForTimeout(180)
}
await p.context().close()
}finally{await b.close()}
