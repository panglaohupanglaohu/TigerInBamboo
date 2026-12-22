import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:700}});
 page.on('pageerror',e=>console.log('error',e.message.slice(0,220)));
 page.on('console',m=>{if(m.text().includes('原岸线'))console.log(m.text().slice(0,250))});
 const origin='http://localhost:8931';
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 await page.goto(origin+'/TigerMessenger/?autostart=1&vikingAuto=0',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__tmMorrisStage?.anchor.parent?.userData.morrisIsland,null,{timeout:240000});
 const status=await page.evaluate(()=>{
  const s=window.__tmMorrisStage,root=s.anchor.parent;
  const b=root.userData.morrisIsland.livingBank;
  return {b,faces:s.water.geometry.index?.count/3,meshes:root.getObjectByName('morris-living-bank')?.children.length};
 });
 console.log(status);
 assert.ok(status.b.active);
 assert.equal(status.faces,status.b.waterFaces);
 assert.ok(status.b.growth.tree>0&&status.b.error<1e-6&&status.meshes>=4);
 await page.waitForFunction(()=>globalThis.__tmStartup?.status==='ready',null,{timeout:240000});
 await page.evaluate(async()=>{
  const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
  const root=window.__tmMorrisStage.anchor.parent,c=v.camera;
  const local=(x,y,z)=>root.localToWorld(c.position.clone().set(x,y,z));
  v.applyTownCamera=()=>{
   c.position.copy(local(-14,7,54));c.up.set(0,1,0).applyQuaternion(root.quaternion);
   c.lookAt(local(10,4.55,64));c.updateMatrixWorld();
  };
 });
 await page.waitForTimeout(2500);
 await page.screenshot({path:'artifacts/morris-living-game.png'});
}finally{await browser.close()}
