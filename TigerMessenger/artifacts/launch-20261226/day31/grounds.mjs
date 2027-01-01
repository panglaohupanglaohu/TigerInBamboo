import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&workshopView=moon-lake',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!window.__tm?.scene,null,{timeout:240000});
 console.log(await p.evaluate(async()=>{
 const {messenger,scene,playerSupportRadius}=__tm,T=await import('three'),m=messenger.morrisIsland;
 scene.updateMatrixWorld(true);
 return [...__tmSceneTargets(),{id:'morris-lake',root:m.root,dir:m.root.getWorldPosition(new T.Vector3()).normalize()}].map(({id,dir,root})=>{
 const r=new T.Raycaster(dir.clone().multiplyScalar(260),dir.clone().negate(),0,125);
 const meshes=[];root.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)meshes.push(o)});const hits=r.intersectObjects(meshes,false).filter(h=>!h.object.isInstancedMesh).slice(0,30);
 return [id,dir.toArray().map(x=>+x.toFixed(3)).join(','),playerSupportRadius(dir.clone().multiplyScalar(160)),[...new Set(hits.map(h=>(h.object.name||h.object.parent.name).slice(0,32)+' '+h.point.length().toFixed(1)))].slice(0,5).join(',')];
 });
 }));
}finally{await browser.close()}
