const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.waitForTimeout(1500);
await p.evaluate(()=>{ const d=__dbg.director; const ou=d.update.bind(d); d.update=function(...a){const r=ou(...a); const L=window.__cam; if(L){const cam=__dbg.camera; cam.up.set(0,1,0); cam.position.set(...L.pos); cam.lookAt(...L.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);} return r;}; });
const mode=process.argv[2];
console.log(await p.evaluate((mode)=>{const pine=__dbg.birds.scroll.pine; let c=0; pine.traverse(o=>{ if(!o.isMesh) return; const k=String(o.material.customProgramCacheKey?.()); if(mode==='needle' && k==='pine-needle-snow1'){o.material.color.set(0xff00ff);c++;} if(mode==='other' && o.material.type==='MeshLambertMaterial' && k!=='pine-needle-snow1'){o.material.color.set(0xff00ff);c++;}}); return c;},mode));
await p.evaluate(()=>{window.__cam={pos:[3.2,9.5,9.5],look:[9.4,9.0,-4.2]}; for(let k=0;k<5;k++)__dbg.director.update(.05);});
await p.waitForTimeout(600);
await p.screenshot({path:'col_'+mode+'.png'});
console.log('errs',errs.length,errs.slice(0,3));
}finally{await b.close()}})()
