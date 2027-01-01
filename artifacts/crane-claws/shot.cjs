const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const tag=process.argv[2]||'before';
const dir='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/crane-claws/';
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[];
p.on('pageerror',e=>errs.push('pageerror '+e.message));
p.on('console',m=>{const t=m.text(); if(m.type()==='error'||/shader|webgl|program/i.test(t))errs.push(m.type()+' '+t.slice(0,600));});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(2000);
const info=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const fl=__dbg.birds.flock;
 const cranes=fl.filter(b=>b.root.name==='丹顶鹤'||b.k===4);
 const all=fl.map(b=>b.root.name+':'+b.id);
 const scene=__dbg.birds.flock[0].root.parent;
 const named=[]; scene.parent?.traverse?scene.parent.traverse(o=>{if(/鹤|crane/i.test(o.name))named.push(o.name+'@'+o.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(1)))}):0;
 return {all, cranes:cranes.map(b=>{const bb=new T.Box3().setFromObject(b.root,true); return {id:b.id,name:b.root.name,scale:b.root.scale.toArray().map(v=>+v.toFixed(3)),pos:b.root.position.toArray().map(v=>+v.toFixed(2)),box:[bb.min.toArray().map(v=>+v.toFixed(2)),bb.max.toArray().map(v=>+v.toFixed(2))],children:b.root.children.map(c=>c.type+':'+c.name+(c.visible?'':'(hidden)'))}}), named};
});
console.log(JSON.stringify(info,null,1));
await p.evaluate(()=>{ const d=__dbg.director; const ou=d.update.bind(d); d.update=function(...a){const r=ou(...a); const L=window.__cam; if(L){const cam=__dbg.camera; cam.up.set(...(L.up||[0,1,0])); cam.position.set(...L.pos); cam.lookAt(...L.look); if(L.zoom){cam.zoom=L.zoom;} cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);} return r;}; });
const shot=async(name,L)=>{ await p.evaluate((L)=>{window.__cam=L; for(let k=0;k<5;k++)__dbg.director.update(.05);},L); await p.waitForTimeout(400); await p.screenshot({path:dir+tag+'_'+name+'.png'}); };
const views=JSON.parse(process.argv[3]||'null');
if(views){ for(const [n,L] of Object.entries(views)) await shot(n,L); }
else {
 // auto close-ups: follow each crane
 for(const idx of [0,1]){
  const L=await p.evaluate((idx)=>{const T=window.__T; const cr=__dbg.birds.flock.filter(b=>b.root.name==='丹顶鹤'); const c=cr[idx]; c.root.updateWorldMatrix(true,true);
   const pos=c.root.getWorldPosition(new (c.root.position.constructor)());
   const q=c.root.getWorldQuaternion(new (c.root.quaternion.constructor)());
   const V=c.root.position.constructor;
   // side view from local +X, slightly below and behind
   const off=new V(2.2,-0.9,-0.6).applyQuaternion(q);
   const look=new V(0,-0.05,-0.45).applyQuaternion(q).add(pos);
   const eye=look.clone().add(off);
   return {pos:eye.toArray(),look:look.toArray()};},idx);
  await shot('crane'+idx,L);
 }
}
console.log('errs',errs.length,JSON.stringify(errs.slice(0,8)));
}finally{await b.close()}})()
