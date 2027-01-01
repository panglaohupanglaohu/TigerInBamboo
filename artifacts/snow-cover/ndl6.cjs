const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(2500);
console.log(JSON.stringify(await p.evaluate(()=>{
 const out=[]; const pine=__dbg.birds.scroll.pine;
 const r=Object.values(__dbg.engine).find(v=>v&&v.isWebGLRenderer)||Object.values(__dbg).find(v=>v&&v.isWebGLRenderer);
 pine.traverse(o=>{ if(!o.isMesh) return; const pr=o.material.currentProgram||Object.values(o.material.programs||{})[0]; const fs=pr?.fragmentShader||'';
  const a=o.geometry.attributes.aSnow; let st=null; if(a){let mn=9,mx=-9,s=0; for(let i=0;i<a.count;i++){const v=a.getX(i);mn=Math.min(mn,v);mx=Math.max(mx,v);s+=v;} st=[+mn.toFixed(2),+mx.toFixed(2),+(s/a.count).toFixed(2)];}
  out.push({n:o.geometry.attributes.position.count, vis:o.visible, key:String(o.material.customProgramCacheKey?.()).slice(0,22), hasSnow:fs.includes('vSnowA'), aSnow:st, prog:!!pr}); });
 return out;
})));
}finally{await b.close()}})()
