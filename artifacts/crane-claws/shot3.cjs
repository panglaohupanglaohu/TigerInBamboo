const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const tag=process.argv[2]||'fin';
const hour=+(process.argv[3]||11);
const dir='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/crane-claws/';
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[];
p.on('pageerror',e=>errs.push('pageerror '+e.message));
p.on('console',m=>{const t=m.text(); if(m.type()==='error'||/shader|webgl|program/i.test(t))errs.push(m.type()+' '+t.slice(0,600));});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1&cb='+Date.now(),{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate((h)=>__dbg.engine.command({type:"jump",hour:h}), hour);
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(2000);
await p.evaluate(()=>{ const d=__dbg.director; const ou=d.update.bind(d); d.update=function(...a){const r=ou(...a); const L=window.__cam; if(L){const cam=__dbg.camera; cam.up.set(0,1,0); cam.position.set(...L.pos); cam.lookAt(...L.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);} return r;}; });
const views=JSON.parse(process.argv[4]);
for(const [n,v] of Object.entries(views)){
  const L=await p.evaluate(async(v)=>{
   const T=await import('/assets/vendor/three/three.module.js');
   const cr=__dbg.birds.flock.filter(b=>b.root.name==='丹顶鹤');
   cr.forEach(c=>c.root.updateWorldMatrix(true,true));
   const foot=(c)=>c.root.localToWorld(new T.Vector3(0,-.09,-.97));
   if(v.pair){
     const a=foot(cr[0]), c=foot(cr[1]);
     const mid=a.clone().add(c).multiplyScalar(.5);
     const q=cr[0].root.getWorldQuaternion(new T.Quaternion());
     const eye=mid.clone().add(new T.Vector3(...v.off).applyQuaternion(q));
     return {pos:eye.toArray(),look:mid.toArray()};
   }
   const c=cr[v.idx];
   const q=c.root.getWorldQuaternion(new T.Quaternion());
   const look=c.root.localToWorld(new T.Vector3(...(v.look||[0,-.06,-.55])));
   const eye=look.clone().add(new T.Vector3(...v.off).applyQuaternion(q));
   return {pos:eye.toArray(),look:look.toArray()};
  },v);
  await p.evaluate((L)=>{window.__cam=L; for(let k=0;k<5;k++)__dbg.director.update(.05);},L);
  await p.waitForTimeout(400);
  await p.screenshot({path:dir+tag+'_'+n+'.png'});
  const proj=await p.evaluate(async()=>{
   const T=await import('/assets/vendor/three/three.module.js');
   const cam=__dbg.camera; cam.updateMatrixWorld(true);
   const cr=__dbg.birds.flock.filter(b=>b.root.name==='丹顶鹤');
   return cr.map(c=>{c.root.updateWorldMatrix(true,true); return [[0,-.08,-.87],[.06,-.08,-1.08],[-.06,-.12,-1.0],[0,.1,.9]].map(l=>{const w=c.root.localToWorld(new T.Vector3(...l)).project(cam); return [Math.round((w.x+1)/2*1280), Math.round((1-w.y)/2*900)];});});
  });
  console.log(n, JSON.stringify(proj));
}
const flags=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const m=await import('/js/aviary/crane.js'); const sb=await import('/js/songBirds.js');
 const envMod=await import('/js/environment.js'); const tigerMod=await import('/js/tiger.js');
 const cr=__dbg.birds.flock.filter(b=>b.root.name==='丹顶鹤');
 const geo=cr.map(c=>{let tris=0; c.root.traverse(o=>{if(o.isMesh&&o.geometry){const g=o.geometry; tris+=(g.index?g.index.count:g.attributes.position.count)/3;}}); const bb=new T.Box3().setFromObject(c.root,true); return {id:c.id,tris,scale:c.root.scale.x,size:bb.getSize(new T.Vector3()).toArray().map(v=>+v.toFixed(3))};});
 const s=__dbg.birds.scroll, st=s.stone; st.updateWorldMatrix(true,true);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 const plat=[...s.sites.entries()].filter(([id,b])=>b.onStone);
 let floating=0,worst=0;
 for(const [id,{home}] of plat){ ray.ray.origin.copy(home); ray.ray.origin.y+=6; const h=ray.intersectObject(st,true)[0]; const d=h?Math.abs(h.point.y-home.y):99; worst=Math.max(worst,d); if(!h||d>.02) floating++; }
 return {geo, CRANE_CLAWS:m.CRANE_CLAWS, PLUM_SCALE:sb.PLUM_SCALE, ROCK_CLIMB:envMod.ROCK_CLIMB, ROCK_CLIMB_ACTIVE:tigerMod.ROCK_CLIMB_ACTIVE, platN:plat.length,floating,worst:+worst.toFixed(4), boulder:__dbg.env._baiqinBoulder.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(3)), named:__dbg.birds.flock.filter(b=>/鹤/.test(b.root.name)).map(b=>b.id)};
});
console.log(JSON.stringify(flags));
console.log('errs',errs.length,JSON.stringify(errs.slice(0,8)));
}finally{await b.close()}})()
