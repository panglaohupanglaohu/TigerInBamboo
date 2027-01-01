const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>{
 const pine=__dbg.birds.scroll.pine; const out=[];
 pine.traverse(o=>{ if(o.isMesh||o.isLOD){ const g=o.geometry; out.push({type:o.type, mat:o.material?.type, key:o.material?.customProgramCacheKey?.(), aSnow:g?.attributes?.aSnow?Array.from(g.attributes.aSnow.array).filter((_,i)=>i%3==2).sort((a,b)=>a-b).filter((_,i,arr)=>i%Math.max(1,Math.floor(arr.length/6))==0).map(v=>+v.toFixed(2)):null, n:g?.attributes?.position.count, visible:o.visible}); }});
 return out;
})));
}finally{await b.close()}})()
