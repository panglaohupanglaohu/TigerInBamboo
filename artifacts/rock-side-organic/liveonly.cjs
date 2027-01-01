const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1024,height:660}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(1000);
for(let i=0;i<3;i++){ await p.evaluate(()=>document.querySelector('[data-preset=scroll]').click()); await p.evaluate(()=>{const d=__dbg.director;for(let i=0;i<120;i++)d.update(.05);}); }
const info=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry, pos=geo.attributes.position, N=pos.count;
 const kids=[]; st.traverse(o=>{if(o.isMesh) kids.push(o.name+':'+o.geometry.attributes.position.count+(o.geometry.index?' idx':''));});
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const res={};
 for(const TOL of [0.0002,0.004,0.012]){
  const idm=new Map(); const uid=new Int32Array(N); let U=0;
  for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=U++; idm.set(k,u);} uid[i]=u;}
  const edges=new Map(); let degen=0;
  for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2]; if(a===b||b===c||a===c) degen++;
   for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
  let b1=0,m=0; for(const c of edges.values()){ if(c===1)b1++; if(c>2)m++; }
  res[TOL]={unique:U,boundary:b1,multi:m,degen};
 }
 return {kids,res,N};
});
console.log(JSON.stringify(info));
await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; let scene=st; while(scene.parent) scene=scene.parent;
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(300);
await p.screenshot({path:'/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/live_only.png'});
console.log('errs',errs.length);
}finally{await b.close()}})()
