// 探测十二门徒湾心岩柱群周边的真实水深分布，为湾内选址提供数据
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
  const {morrisViewer}=await import('./src/world/morrisViewer.js');
  const targets0=globalThis.__tmSceneTargets?.()||[];
  const t0=targets0.find(x=>x.id==='apostles');
  if(!t0)throw Error('场景目标未登记');
  let scene=t0.root;while(scene.parent)scene=scene.parent;
  const ocean=scene.getObjectByName('planet-v8-curved-ocean');
  if(!ocean)throw Error('海面未就绪');
  const ap=morrisViewer.apostles;
  if(!ap)throw Error('apostles 未构建');
  // 每座岩体的中心/半径（states）
  const states=(ap.states||[]).map(st=>({id:st.id,center:st.center?.toArray().map(v=>+v.toFixed(1)),len:+st.center?.length().toFixed(2),r:+st.r?.toFixed(1)}));
  // 场景目标 root（选址扫描当前的参考点）
  const t=t0;
  const rp=t?t.root.getWorldPosition(new T.Vector3()):null;
  if(!rp)throw Error('找不到场景目标 root');
  const radial=rp.clone().normalize();
  const east=new T.Vector3(0,1,0).cross(radial).normalize();
  const north=radial.clone().cross(east).normalize();
  const R0=rp.length();
  // 岩体中心在 (east,north) 平面上的投影
  const massLocal=states.map(st=>{
   const p=new T.Vector3(...st.center).sub(rp);
   return {...st,a:+p.dot(east).toFixed(1),b:+p.dot(north).toFixed(1),rel:+(new T.Vector3(...st.center).length()-R0).toFixed(1)};
  });
  const meshes=[];
  const near=new T.Sphere(rp.clone(),170),bs=new T.Sphere();
  scene.updateWorldMatrix(true,true);
  scene.traverse(o=>{
   if(!o.isMesh||!o.visible)return;
   if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
   bs.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
   if(bs.intersectsSphere(near))meshes.push(o);
  });
  const solid=h=>h.object!==ocean&&!/^apostle-reacode-shore|foam|wave|spray/i.test(h.object.name||'');
  const ray=new T.Raycaster();
  function probeAt(a,b){
   const base=rp.clone().addScaledVector(east,a).addScaledVector(north,b);
   const dir=base.normalize();
   ray.set(dir.clone().multiplyScalar(R0+12),dir.clone().negate());ray.far=30;
   const hits=ray.intersectObjects(meshes,false);
   if(!hits.length)return{a,b,water:null,bed:null,depth:null,bedName:null};
   const water=hits.find(h=>h.object===ocean),bed=hits.find(solid);
   const rel=h=>h.point.length()-R0;
   return {a,b,water:water?+rel(water).toFixed(2):null,bed:bed?+rel(bed).toFixed(2):null,
    depth:water&&bed?+(rel(water)-rel(bed)).toFixed(2):null,bedName:bed?.object.name?.slice(0,44)??null};
  }
  const grid=[];
  for(let a=-80;a<=80;a+=8)for(let b=-80;b<=80;b+=8)grid.push(probeAt(a,b));
  return {rp:rp.toArray().map(v=>+v.toFixed(1)),R0:+R0.toFixed(2),masses:massLocal,grid,
   meshCount:meshes.length,meshNames:[...new Set(meshes.map(m=>m.name))].slice(0,24)};
 });
 console.log('rp',out.rp,'R0',out.R0,'meshes',out.meshCount);
 console.log('meshNames',out.meshNames.join(', '));
 console.log('mass centers (east/north offsets from rp, rel = height above water level):');
 for(const m of out.masses)console.log('  ',m.id.padEnd(12),'a',String(m.a).padStart(6),'b',String(m.b).padStart(6),'rel',String(m.rel).padStart(6),'r',m.r);
 console.log('\ndepth map (rows b, cols a; . = 无水, X = 床出水/岩体, 数字 = 水深米):');
 const cols=[];for(let a=-80;a<=80;a+=8)cols.push(a);
 console.log('      '+cols.map(a=>String(a).padStart(4)).join(''));
 for(let b=-80;b<=80;b+=8){
  const row=cols.map(a=>{
   const p=out.grid.find(q=>q.a===a&&q.b===b);
   if(!p||p.water===null)return '   .';
   if(p.bed===null)return '   ~';
   if(p.bed>p.water)return '   X';
   const d=p.water-p.bed;
   return String(Math.min(9,Math.max(0,Math.round(d)))).padStart(4);
  }).join('');
  console.log(String(b).padStart(4)+'  '+row);
 }
 const buildable=out.grid.filter(p=>p.depth!==null&&p.depth>=0.8&&p.depth<=3.0);
 console.log('\nwater points with depth .8-3m:',buildable.length);
 for(const p of buildable)console.log('  a',String(p.a).padStart(4),'b',String(p.b).padStart(4),'depth',p.depth,p.bedName||'');
 console.log('PROBE-DONE');
}catch(e){console.error('FATAL',e);process.exitCode=1;}
finally{await browser.close();}
