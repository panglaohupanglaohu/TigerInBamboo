const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
p.on('console',m=>console.log('C',m.text().slice(0,300)));
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(2000);
const o=await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; const r=__dbg.env?.renderer;
 const props=__dbg.renderer||window.__dbg.renderer;
 const mats=[st.material];
 const res={hasRenderer:!!props, keys:Object.keys(__dbg.engine)};
 const rend=__dbg.engine.renderer||__dbg.engine.r;
 if(rend&&rend.properties){ const pr=rend.properties.get(st.material); res.prog=!!pr.currentProgram; if(pr.currentProgram){const fs=pr.currentProgram.fragmentShader.source; res.hasSnow=fs.includes('coverS'); res.hasDither=fs.includes('dithering'); res.tail=fs.slice(-900);} }
 return res;});
console.log(JSON.stringify(o,null,1));
}finally{await b.close()}})()
