import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
p.on('console',m=>{if(/falling back|Error|Exception/.test(m.text()))console.log(m.text().slice(0,210))})
await p.goto('http://localhost:8931/TigerMessenger/?autostart=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:180000});
console.log(await p.evaluate(()=>__tm.scene.userData.twelveApostlesTarget?.masses));
await p.evaluate(async()=>{
 const {renderer,scene}=__tm,T=await import('/TigerMessenger/vendor/three.module.js');
 const roots=scene.userData.seaStackCollisionSurfaces;
 const c=new T.PerspectiveCamera(41,1.6,.1,700);
 const out=new T.Scene();out.background=new T.Color('#69aab4');
 const sun=new T.DirectionalLight(0xffebca,2.1);sun.position.set(-.6,1,.5);
 out.add(new T.HemisphereLight(0xfffffb,0xcecee1,1.75),sun);
 for(const m of roots){
   const obj=new T.Mesh(m.geometry,m.material);out.add(obj);
   const {center,radius}=m.geometry.boundingSphere;
   c.position.copy(center).addScaledVector(new T.Vector3(.28,1.28,1.72),radius);
   c.lookAt(center);renderer.render(out,c);
   window[m.userData.cityStyle+'Shot']=renderer.domElement.toDataURL();out.remove(obj)
 }
});
for(const name of ['jiangnan','north','edinburgh','carcassonne','bohemia','karlsruhe']){
 const data=await p.evaluate(n=>window[n+'Shot'],name);
 if(data)fs.writeFileSync('six-'+name+'.png',Buffer.from(data.split(',')[1],'base64'))
}
}finally{await b.close()}
