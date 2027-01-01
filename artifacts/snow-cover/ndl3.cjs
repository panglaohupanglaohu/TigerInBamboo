const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.addInitScript(()=>{window.__shaders=[];for(const C of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){const o=C.prototype.shaderSource;C.prototype.shaderSource=function(s,src){window.__shaders.push(src);return o.call(this,s,src);};}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>{const s=window.__shaders.filter(x=>x.includes('vSnowA')); return s.map(x=>{const L=x.split('\n'); const i=L.findIndex(l=>l.includes('coverS=smoothstep')); const j=L.findIndex(l=>l.includes('gl_FragColor = vec4( outgoingLight')); const k=L.findIndex(l=>l.includes('diffuseColor.rgb=mix(diffuseColor.rgb,snowC')); return {frag:x.includes('void main'), i, j, k, around:L.slice(i-3,i+8).join(' / ')};});})));
}finally{await b.close()}})()
