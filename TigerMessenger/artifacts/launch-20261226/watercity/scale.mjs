import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
process.chdir("scale");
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
console.log(await p.evaluate(async()=>{const {morrisViewer:v}=await import("/TigerMessenger/src/world/morrisViewer.js");return v.apostles.states.map(s=>[s.style,s.rock.visible,s.group.visible,s.center.toArray(),s.Rw,s.r,document.querySelectorAll("#morris-town-target option").length])}))
console.log(await p.evaluate(()=>__tmPlaytestAt('apostles')));
await p.evaluate(async()=>{
 const {renderer,scene,camera}=__tm,T=await import('/TigerMessenger/vendor/three.module.js'),r=scene.userData.seaStackCollisionSurfaces;
 console.log(r.length);
 const centers=r.map(m=>new T.Vector3().fromArray(m.userData.seaStack.seaAnchor));
 const center=centers.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(1/6);
 const along=centers[3].clone().sub(centers[2]).normalize(),up=center.clone().normalize(),side=along.clone().cross(up).normalize();
 scene.fog=null; const c=new T.PerspectiveCamera(46,1.6,1,500);
 c.position.copy(center).addScaledVector(up,166).addScaledVector(side,70);c.up.copy(up);c.lookAt(center);c.updateMatrixWorld();
 renderer.render(scene,c);window.shot=renderer.domElement.toDataURL()
});
fs.writeFileSync('coast.png',Buffer.from((await p.evaluate(()=>window.shot)).split(',')[1],'base64'))
await p.evaluate(async()=>{
 const {renderer,scene}=__tm,T=await import('/TigerMessenger/vendor/three.module.js');
 const roots=scene.userData.seaStackCollisionSurfaces;
 const [a,b]=['edinburgh','north'].map(style=>new T.Vector3().fromArray(roots.find(o=>o.userData.cityStyle===style).userData.seaStack.seaAnchor));
 const center=a.clone().lerp(b,.46),up=center.clone().normalize(),side=b.clone().sub(a).normalize().cross(up).normalize();
 const camera=new T.PerspectiveCamera(42,1.6,.1,500);
 camera.position.copy(center).addScaledVector(up,56).addScaledVector(side,47);camera.up.copy(up);camera.lookAt(center);camera.updateMatrixWorld();
 renderer.render(scene,camera);window.shot=renderer.domElement.toDataURL()
})
fs.writeFileSync('pair.png',Buffer.from((await p.evaluate(()=>window.shot)).split(',')[1],'base64'))
for(const id of ['back-left' ,'back-right','front-left','front-right','bay-1','bay-2']){
 await p.evaluate(id=>{const s=document.querySelector('#morris-town-target');s.value='apostle:'+id;s.dispatchEvent(new Event('change'))},id)
 await p.waitForTimeout(450)
 await p.screenshot({path:'district-'+id+'.png'})
}
}finally{await b.close()}
