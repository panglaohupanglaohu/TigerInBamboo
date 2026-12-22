import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:720,height:480}});
 const errors=[]; page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/ground-test',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><script type="importmap">{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/jsm/"}}</script>'}));
 await page.goto('http://localhost:8931/TigerMessenger/ground-test');
 const before=process.argv.includes('--before');
 if(before)await page.route('**/morrisFlora.js*',r=>r.fulfill({path:'artifacts/morris-flowers/original.js.txt',contentType:'text/javascript'}));
 await page.addStyleTag({content:'body > *:not(canvas){display:none!important}'});
 await page.setViewportSize({width:1120,height:620});
 const stats=await page.evaluate(async()=>{
 const T=await import('three'),{createMorrisIsland}=await import('./src/world/morrisIsland.js');
 const scene=new T.Scene(),{root,heightAt}=createMorrisIsland({scene});
 root.position.set(0,0,0);root.quaternion.identity();
 scene.background=new T.Color(0xaccfdb);scene.add(new T.HemisphereLight(0xfff6e5,0xc6c7dc,1.85));
 const light=new T.DirectionalLight(0xffefdb,2.1);light.position.set(4,7,-3);scene.add(light);
 const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});
 renderer.setSize(1120,620);document.body.append(renderer.domElement);
 const cam=new T.PerspectiveCamera(42,1120/620,.05,180);
 const meshes=[];root.traverse(m=>{if(m.isInstancedMesh)meshes.push(m)});
 const leaves=meshes.filter(m=>m.name.startsWith('morris-tapestry-verdure'));
 const points=[],mat=new T.Matrix4();
 for(const m of meshes.filter(m=>m.name.includes("morris-flower-distance")||m.name.includes("rosettes")||leaves.includes(m))){
  for(const a of Object.values(m.geometry.attributes))if(!a.array.every(Number.isFinite))throw Error('invalid geometry');
  if(!leaves.includes(m))continue;
  for(let i=0;i<m.count;i++){m.getMatrixAt(i,mat);points.push(new T.Vector3().setFromMatrixPosition(mat))}
 }
 const p=points.sort((a,b)=>a.distanceToSquared(new T.Vector3(0,0,55))-b.distanceToSquared(new T.Vector3(0,0,55)))[0];
 window.view=(h,d)=>{cam.position.copy(p).add(new T.Vector3(1,h,d));cam.lookAt(p.clone().add(new T.Vector3(0,.34,0)));renderer.render(scene,cam)};
 window.view(1.46,4.3);
 const bower=root.getObjectByName('morris-strawberry-bower');
 if(bower){
  for(const a of Object.values(bower.geometry.attributes))if(!a.array.every(Number.isFinite))throw Error('invalid bower');
  window.pair=(angle)=>{
   const focus=bower.position.clone().add(new T.Vector3(0,1.67,0));
   cam.position.copy(focus).add(new T.Vector3(4.7*Math.sin(angle),.47,4.7*Math.cos(angle)));
   cam.lookAt(focus);renderer.render(scene,cam);
  };
 }
 return [points.length,p,renderer.info.render.triangles,bower?.position];
 });
 console.log(stats);assert(stats[0]>0);assert.deepEqual(errors,[]);
 const file='artifacts/morris-flowers/'+(before?'before':'after');
 await page.screenshot({path:file+'.png'});
 await page.evaluate(()=>window.view(5,-2));
 await page.screenshot({path:file+'-high.png'});
 if(!before){
  assert(stats[3]);
  for(const [name,angle] of [['front',0],['side',.91]]){
   await page.evaluate(a=>window.pair(a),angle);
   await page.screenshot({path:'artifacts/morris-flowers/'+name+'.png'});
  }
 }
}finally{await browser.close()}
