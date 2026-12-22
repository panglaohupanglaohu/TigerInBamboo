// 实测十二门徒海面扩建：canBuild 在各扩建格位的成败与失败原因分解
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 page.on('pageerror',e=>console.error('PAGEERR',e.message));
 const origin='http://localhost:8931';
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1')!==null,null,{timeout:240000});
 const frame=page.frames().find(f=>f.url().includes('authoringEmbed')||f.url().includes('index.html'));
 if(!frame)throw Error('找不到游戏帧');
 const out=await frame.evaluate(async()=>{
  const T=await import('three');
  const {apostlesLanding}=await import('./src/scene-authoring/garden-landing.js');
  const targets0=globalThis.__tmSceneTargets?.()||[];
  const t0=targets0.find(x=>x.id==='apostles');
  if(!t0)throw Error('场景目标未登记');
  let scene=t0.root;while(scene.parent)scene=scene.parent;
  // 岩群未建成时 apostlesLanding 会抛错——等它就绪
  for(let k=0;k<60;k++){
   try{var site=apostlesLanding(T,t0,scene);break;}catch(e){if(!/尚未建成/.test(e.message))throw e;await new Promise(r=>setTimeout(r,2000));}
  }
  if(!site)throw Error('选址扫描超时');
  const{frame}=Object.getOwnPropertyNames(site).includes('root')?{frame:site.root}:{};
  // 复刻 canBuild 的探测逻辑做失败原因分解
  const ocean=scene.getObjectByName('planet-v8-curved-ocean');
  const meshes=[];
  scene.updateWorldMatrix(true,true);
  scene.traverse(o=>{if(o.isMesh&&o.visible)meshes.push(o);});
  const solid=h=>h.object!==ocean&&!/^apostle-reacode-shore|foam|wave|spray/i.test(h.object.name||'');
  const ray=new T.Raycaster();
  const down=new T.Vector3(0,-1,0).transformDirection(site.root.matrixWorld);
  const probe=(x,z)=>{
   const start=site.root.localToWorld(new T.Vector3(x,9,z));
   ray.set(start,down);ray.far=30;
   const hits=ray.intersectObjects(meshes,false);
   if(!hits.length)return{};
   const water=hits.find(h=>h.object===ocean),bed=hits.find(solid);
   const local=h=>site.root.worldToLocal(h.point.clone()).y;
   return{water:water?local(water):null,bed:bed?local(bed):null,bedName:bed?.object?.name?.slice(0,30)??null};
  };
  const{floor,scale,length}=site;
  const rows=[];
  for(let i=-3;i<=3;i++)for(let j=-2;j<=5;j++){
   let waterMin=1e9,waterMax=-1e9,bedOk=true,misses=0,reasons=new Set();
   for(const x of[-1.92,0,1.92])for(const z of[-3,0,3]){
    const q=probe(i*3+x,j*6+z);
    if(q.water===null){misses++;reasons.add('无水面命中');continue;}
    waterMin=Math.min(waterMin,q.water);waterMax=Math.max(waterMax,q.water);
    if(q.water>floor-.35*scale)reasons.add('水面过高(近岸/陆地)');
    if(floor-q.water>3*scale)reasons.add('水面低于地板超3m');
    if(q.bed===null)reasons.add('无床面');
    else if(q.bed>=q.water)reasons.add('床面出水');
   }
   const cb=site.canBuild(i,j);
   rows.push({i,j,canBuild:cb,waterDrop:waterMax===-1e9?null:+(floor-waterMax).toFixed(2),waterMin:waterMin===1e9?null:+waterMin.toFixed(2),waterMax:waterMax===-1e9?null:+waterMax.toFixed(2),floor:+floor.toFixed(2),reasons:[...reasons],misses});
  }
  return{floor:+floor.toFixed(2),length:+site.length.toFixed(2),rows};
 });
 console.log('floor',out.floor,'length',out.length);
 console.log('格位扩建可行性（i=横向格, j=进深排; 正 j 朝岸/负 j 朝海取决于 yaw）:');
 for(const r of out.rows)console.log(`  (${r.i},${r.j}) canBuild=${r.canBuild} 水面低于地板=${r.waterDrop}m ${r.reasons.join('|')||'ok'}`);
}catch(e){console.error('FAIL',e.message);process.exitCode=1;}
finally{await browser.close();}
