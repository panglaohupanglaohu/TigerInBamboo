import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));p.on('dialog',d=>d.accept());
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-400))});
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&timeOfDay=0.5&tour=swamp',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!window.__tm?.scene,null,{timeout:240000});
 await p.waitForTimeout(1300);
 console.log(await p.evaluate(async()=>{
 const {messenger,scene,camera}=__tm,T=await import('three'),m=messenger.landmarks.moebiusSwamp.userData.inner;
 const ray=new T.Raycaster(),list=[]; scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh)list.push(o)});
 ray.setFromCamera({x:.32,y:-.38},camera);
 return ray.intersectObjects(list,false).slice(0,7).map(h=>[h.object.name,h.object.parent.name,h.object.material.type,h.object.material.color?.getHexString(),h.object.material.opacity,m.worldToLocal(h.point).y.toFixed(1)]);
 }));
 await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/lake-'+(process.argv[2]||'before')+'.png'});
}finally{await browser.close()}
