const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>{const st=__dbg.birds.scroll.stone; const m=st.material; const bo=__dbg.env._baiqinBoulder; return {same:st===__dbg.env._mainStone, type:m.type, key:m.customProgramCacheKey(), obc:m.onBeforeCompile.toString().includes('coverS'), boSame:bo.material===m, flat:m.flatShading, aCun:!!st.geometry.attributes.aCun, ver:m.version};})));
}finally{await b.close()}})()
