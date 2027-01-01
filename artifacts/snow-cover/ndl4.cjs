const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>{
 const out=[]; const pine=__dbg.birds.scroll.pine;
 __dbg.engine.scene.traverse(o=>{ if(!o.isMesh) return; const n=o.geometry?.attributes?.position?.count; if(n<5000) return; let inPine=false; for(let q=o;q;q=q.parent) if(q===pine) inPine=true; const wp=o.getWorldPosition(o.position.clone()); if(wp.distanceTo(pine.getWorldPosition(pine.position.clone()))>14) return;
  out.push({inPine, type:o.type, n, mat:o.material?.type, key:o.material?.customProgramCacheKey?.().slice(0,30), name:o.name, parent:o.parent?.type+':'+(o.parent?.name||''), aSnow:!!o.geometry.attributes.aSnow, vis:o.visible, wp:wp.toArray().map(v=>+v.toFixed(1))}); });
 return out;
})));
}finally{await b.close()}})()
