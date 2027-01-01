import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160));});
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&tour=paris&timeOfDay=0.5',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tm?.scene,null,{timeout:300000});
 const scan=await p.evaluate(async()=>{
 const {scene,tramSystem}=__tm,T=await import('three'),g=scene.userData.lakeGallery;
 scene.updateMatrixWorld(true);
 const v=new T.Vector3(),out=[],a=new T.Vector3(58.4,41.81,-153.53).normalize();
 const points=[tramSystem.curve,...Object.values(tramSystem.curves)].flatMap(rail=>Array.from({length:3000},(_,i)=>rail.getPointAt(i/3000)).filter(p=>a.angleTo(p)*160<55));
 const r=new T.Raycaster();r.far=5;
 const objects=new Set(),near=[];
 scene.traverseVisible(o=>{if(!o.isMesh||o.isInstancedMesh||!o.geometry.attributes.position)return;
 const b=o.geometry.boundingSphere;if(!b)return;
 const center=b.center.clone().applyMatrix4(o.matrixWorld);
 if(center.distanceTo(a.clone().multiplyScalar(165))<b.radius*o.matrixWorld.getMaxScaleOnAxis()+47)near.push(o);
 });
 for(const q of points){
 r.set(q.clone().setLength(q.length()+5),q.clone().normalize().negate());r.far=4.8;
 for(const h of r.intersectObjects(near,false)){
 const o=h.object;objects.add([o.parent?.parent?.name,o.parent?.name,o.name,o.material?.color?.getHexString(),o.geometry.attributes.position.count].join('/'));
 }}
 const island=scene.getObjectByName('morris-brocade-flower-island');
 const bank=g.frames.slice(0,10).map(f=>[...island.worldToLocal(f.point.clone()).toArray(),f.point.length()].map(n=>+n.toFixed(2)));
 const road=island.getObjectByName('morris-real-switchback-mountain-approach'),pos=road.geometry.attributes.position;
 let gap=Infinity;
 for(let i=2;i<pos.count;i+=5)gap=Math.min(gap,road.localToWorld(v.fromBufferAttribute(pos,i)).distanceTo(g.frames[0].point));
 const leaves=new Set(),color=new T.Color();
 scene.traverse(o=>{if(o.userData.gregFanVeins&&o.instanceColor)for(let i=0;i<o.count;i++){o.getColorAt(i,color);leaves.add(color.getHexString());}});
 return {gap,leaves:[...leaves].slice(0,10),objects:[...objects].slice(0,38),bank,points:points.length,island:island.position.length(),end:g.frames.at(-1).point.length(),frames:g.frames.length};
 });
 console.log(JSON.stringify(scan));
}finally{await browser.close()}
