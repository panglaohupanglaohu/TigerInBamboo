const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const tag=process.argv[2]||'after';
const dir='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/crane-claws/';
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[];
p.on('pageerror',e=>errs.push('pageerror '+e.message));
p.on('console',m=>{const t=m.text(); if(m.type()==='error'||/shader|webgl|program/i.test(t))errs.push(m.type()+' '+t.slice(0,600));});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1&cb='+Date.now(),{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate((h)=>__dbg.engine.command({type:"jump",hour:h}), +(process.argv[3]||11));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(2000);
await p.evaluate(()=>{ const d=__dbg.director; const ou=d.update.bind(d); d.update=function(...a){const r=ou(...a); const L=window.__cam; if(L){const cam=__dbg.camera; cam.up.set(...(L.up||[0,1,0])); cam.position.set(...L.pos); cam.lookAt(...L.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);} return r;}; });
const shot=async(name,L)=>{ await p.evaluate((L)=>{window.__cam=L; for(let k=0;k<5;k++)__dbg.director.update(.05);},L); await p.waitForTimeout(400); await p.screenshot({path:dir+tag+'_'+name+'.png'}); };
const views=JSON.parse(process.argv[4]||'{}');
for(const [n,v] of Object.entries(views)){
  const L=await p.evaluate(async(v)=>{
   const T=await import('/assets/vendor/three/three.module.js');
   const cr=__dbg.birds.flock.filter(b=>b.root.name==='丹顶鹤');
   if(v.pair){
     const a=cr[0].root.getWorldPosition(new T.Vector3()), c=cr[1].root.getWorldPosition(new T.Vector3());
     const mid=a.clone().add(c).multiplyScalar(.5);
     const q=cr[0].root.getWorldQuaternion(new T.Quaternion());
     const eye=mid.clone().add(new T.Vector3(...v.off).applyQuaternion(q));
     return {pos:eye.toArray(),look:mid.toArray()};
   }
   const c=cr[v.idx]; c.root.updateWorldMatrix(true,true);
   const q=c.root.getWorldQuaternion(new T.Quaternion());
   const look=new T.Vector3(...(v.look||[0,-.05,-.3])).applyQuaternion(q).add(c.root.getWorldPosition(new T.Vector3()));
   const eye=look.clone().add(new T.Vector3(...v.off).applyQuaternion(q));
   return {pos:eye.toArray(),look:look.toArray(),up:v.up};
  },v);
  await shot(n,L);
}
const flags=await p.evaluate(async()=>{const m=await import('/js/aviary/crane.js'); const sb=await import('/js/songBirds.js'); return {CRANE_CLAWS:m.CRANE_CLAWS, PLUM_SCALE:sb.PLUM_SCALE};});
console.log(JSON.stringify(flags));
console.log('errs',errs.length,JSON.stringify(errs.slice(0,8)));
}finally{await b.close()}})()
