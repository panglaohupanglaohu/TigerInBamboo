import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
p.on('console',m=>{if(/falling back|Error|Exception/.test(m.text()))console.log(m.text().slice(0,210))})
p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().slice(-100))})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1',{waitUntil:'domcontentloaded'});
for(let i=0;i<55;i++){
 const s=await p.evaluate(()=>window.__tm?.scene?'ok':document.body.innerText.slice(-104));if(s==='ok')break;console.log(s);await p.waitForTimeout(3000)
}
console.log(await p.evaluate(()=>__tmPlaytestAt('apostles')))
await p.evaluate(async()=>{
 const {renderer,scene,camera}=__tm,T=await import('/TigerMessenger/vendor/three.module.js'),r=scene.userData.seaStackCollisionSurfaces;
 console.log(r.length);
 const centers=r.map(m=>new T.Vector3().fromArray(m.userData.seaStack.seaAnchor));
 const center=centers.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(1/6);
 const along=centers[3].clone().sub(centers[2]).normalize(),up=center.clone().normalize(),side=along.clone().cross(up).normalize();
 const c=new T.PerspectiveCamera(46,1.6,1,500);
 c.position.copy(center).addScaledVector(up,127).addScaledVector(side,70);c.up.copy(up);c.lookAt(center);c.updateMatrixWorld();
 renderer.render(scene,c);window.shot=renderer.domElement.toDataURL()
});
fs.writeFileSync('coast.png',Buffer.from((await p.evaluate(()=>window.shot)).split(',')[1],'base64'))
}finally{await b.close()}
