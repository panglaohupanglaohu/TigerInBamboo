const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.addInitScript(()=>{window.__shaders=[];for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){const o=C.prototype.shaderSource;C.prototype.shaderSource=function(s,src){window.__shaders.push(src);return o.call(this,s,src);};}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>{const s=window.__shaders; const hit=s.filter(x=>x.includes('vCun')); return {n:s.length, cun:hit.length, snow:s.filter(x=>x.includes('coverS')).length, red:s.filter(x=>x.includes('vec3(1., 0., 0.)')).length, snowW:s.filter(x=>x.includes('vSnowW')).length, sample:(s.find(x=>x.includes("vec3(1., 0., 0.)"))||"").split("\n").filter(l=>l.includes("diffuseColor")||l.includes("outgoingLight =")||l.includes("snowC")).join(" | ")};})));
}finally{await b.close()}})()
