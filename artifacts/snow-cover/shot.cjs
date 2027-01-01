
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const tag=process.argv[2]||'s1';
const dir='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/snow-cover/';
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[]; const logs=[];
p.on('pageerror',e=>errs.push('pageerror '+e.message));
p.on('console',m=>{const t=m.text(); if(m.type()==='error'||/shader|webgl|program/i.test(t))errs.push(m.type()+' '+t.slice(0,600)); if(/concaveCun/.test(t))logs.push(t);});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(2000);
const info=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const envMod=await import('/js/environment.js');
 const tigerMod=await import('/js/tiger.js');
 const s=__dbg.birds.scroll, bo=__dbg.env._baiqinBoulder, st=s.stone;
 st.updateWorldMatrix(true,true);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 const plat=[...s.sites.entries()].filter(([id,b])=>b.onStone);
 let floating=0,worst=0;
 for(const [id,{home}] of plat){ ray.ray.origin.copy(home); ray.ray.origin.y+=6; const h=ray.intersectObject(st,true)[0]; const d=h?Math.abs(h.point.y-home.y):99; worst=Math.max(worst,d); if(!h||d>.02) floating++; }
 const c=bo.getWorldPosition(new T.Vector3());
 const sup=envMod.supportHeight(c.x,c.z);
 ray.ray.origin.set(c.x,30,c.z); const top=ray.intersectObject(st,true)[0];
 const trees={};
 s.pine.traverse?0:0;
 const pine=s.pine, plum=s.plum;
 const pd=pine.userData, md=plum.userData;
 let flowers=0; plum.traverse(o=>{});
 const out={platN:plat.length,floating,worst:+worst.toFixed(4),support:[+sup.toFixed(3),top?+top.point.y.toFixed(3):null],ROCK_CLIMB:envMod.ROCK_CLIMB,ROCK_CLIMB_ACTIVE:tigerMod.ROCK_CLIMB_ACTIVE,
  pine:{seats:pd.seats?.length,refuge:pd.refuge?.length,rootCentre:pd.rootCentre?.toArray().map(v=>+v.toFixed(4)),asset:pd.asset,rev:pd.revision},
  plum:{seats:md.seats?.length,refuge:md.refuge?.length,flowers:md.flowers,asset:md.asset},
  boulder:c.toArray().map(v=>+v.toFixed(3)), centre:s.centre.toArray().map(v=>+v.toFixed(3)),
  pinePos:pine.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(2)), plumPos:plum.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(2)),
  pineBox:(bb=>[bb.min.toArray().map(v=>+v.toFixed(2)),bb.max.toArray().map(v=>+v.toFixed(2))])(new T.Box3().setFromObject(pine,true)),
  plumBox:(bb=>[bb.min.toArray().map(v=>+v.toFixed(2)),bb.max.toArray().map(v=>+v.toFixed(2))])(new T.Box3().setFromObject(plum,true)),
  stoneBox:(bb=>[bb.min.toArray().map(v=>+v.toFixed(2)),bb.max.toArray().map(v=>+v.toFixed(2))])(new T.Box3().setFromObject(st,true)),
 };
 return out;
});
console.log(JSON.stringify(info));
// camera helper
await p.evaluate(()=>{ const d=__dbg.director; const ou=d.update.bind(d); d.update=function(...a){const r=ou(...a); const L=window.__cam; if(L){const cam=__dbg.camera; cam.up.set(...(L.up||[0,1,0])); cam.position.set(...L.pos); cam.lookAt(...L.look); if(L.zoom){cam.zoom=L.zoom;} cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);} return r;}; });
const shot=async(name,L)=>{ await p.evaluate((L)=>{window.__cam=L; for(let k=0;k<5;k++)__dbg.director.update(.05);},L); await p.waitForTimeout(500); await p.screenshot({path:dir+tag+'_'+name+'.png'}); };
const views=JSON.parse(process.argv[3]||'{}');
for(const [n,L] of Object.entries(views)) await shot(n,L);
console.log('logs',JSON.stringify(logs));
console.log('errs',errs.length,JSON.stringify(errs.slice(0,8)));
}finally{await b.close()}})()
