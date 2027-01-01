import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8766/index.html');
 await p.click('[aria-controls="land-builder"]');await p.click('#land-build');
 await p.waitForTimeout(1200); await p.click('[aria-controls="wfc-home"]');
 for(const name of ['oldCity','morris','morris']){
 await p.click('[data-plan="'+name+'"]');await p.waitForTimeout(300);
 console.log(name,await p.locator('#wfc-home output').innerText(),await p.locator('[data-plan="'+name+'"]').getAttribute('aria-pressed'));}
 await p.goto('http://localhost:8931/TigerMessenger/',{waitUntil:'domcontentloaded'});
 console.log(await p.evaluate(async()=>{
 const T=await import('three'),{guardKit}=await import('./src/world/vikings/guardKit.js');
 await import('./src/vendor/townscaper-rea-refactoring/src/badnorth/battle.js');
 const {createDragonRig,syncDragonRig}=await import('./src/world/vikings/dragonRig.js');
 const stage={anchor:new T.Group(),view:{},scale:5,exactAt:()=>1};
 const u={tmRig:createDragonRig(stage,'pike'),x:0,z:0,cd:0};
 let peak=0;
 for(let i=0;i<240;i++){
   u.tmRig.userData.rig.t=performance.now()/1000-1/120;
   u.cd=i%90===1?1:0;
   syncDragonRig(stage,u);
   peak=Math.max(peak,Math.abs(u.tmRig.userData.cavalry.rider.rotation.x));
 }
 if(!(peak<.22))throw Error('rider recoil '+peak);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.01,10),r=new T.WebGLRenderer({antialias:true});
 r.setSize(320,320);scene.background=new T.Color(0x86adbb);
 const light=new T.DirectionalLight(0xffffff,2);light.position.set(2,4,3);scene.add(light,new T.HemisphereLight(0xffffff,0xffeebb,1.7));
 const kit=guardKit();
 for(const [k,g] of Object.entries(kit))scene.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,color:{body:0x8e3b3b,head:0xe8dcc0,shield:0xf0a35e}[k]})));
 cam.position.set(.21,.17,.35);cam.lookAt(0,.091,0);r.render(scene,cam);
 const img=document.createElement('img');img.src=r.domElement.toDataURL();img.style.cssText='position:fixed;left:0;top:0;z-index:2147483647';document.body.append(img);return {peak,triangles:r.info.render.triangles};
 }));
 await p.waitForTimeout(300);await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/guard.png',clip:{x:0,y:0,width:320,height:320}});
}finally{await browser.close()}
