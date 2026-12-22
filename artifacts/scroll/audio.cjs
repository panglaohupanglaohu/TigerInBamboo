const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:500}});
p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:15000});
await p.mouse.click(410,310);
await p.waitForFunction(()=>__dbg.birds.chorus.count>0);
console.log(await p.evaluate(()=>[__dbg.birds.chorus.last,__dbg.sfx.ctx.state,__dbg.birds.chorus.bus.gain.value]));
await p.evaluate(()=>{
 const {birds,sfx}=__dbg;
 window.meter=sfx.ctx.createAnalyser();meter.fftSize=8192;
 birds.chorus.bus.connect(meter);
 window.peak=()=>{const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs))};
});
await p.waitForFunction(()=>peak()>.001,null,{timeout:12000});
console.log("bird bus peak",await p.evaluate(()=>peak()));
await p.evaluate(()=>__dbg.bgm.toggleMute());
await p.waitForFunction(()=>__dbg.birds.chorus.bus.gain.value===0&&peak()<.00001);
await p.evaluate(()=>__dbg.bgm.toggleMute());
await p.waitForFunction(()=>__dbg.birds.chorus.bus.gain.value===1);
const data=await p.evaluate(async()=>{
 const {phrase}=await import('/js/aviary/calls.js');
 const ctx=new OfflineAudioContext(2,24000*12,24000);
 ['hwamei','whiteeye','dove','sparrow','blue','hwamei'].forEach((t,i)=>phrase(ctx,ctx.destination,t,i*2+.18,.105,i%2?.35:-.35,1-i*.01));
 const a=await ctx.startRendering(),l=a.getChannelData(0),r=a.getChannelData(1);
 const buf=new ArrayBuffer(44+a.length*4),d=new DataView(buf);
 for(const [k,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])for(let i=0;i<s.length;i++)d.setUint8(k+i,s.charCodeAt(i));
 for(const [k,v] of [[4,buf.byteLength-8],[16,16],[24,24000],[28,96000],[40,buf.byteLength-44]])d.setUint32(k,v,true);
 for(const [k,v] of [[20,1],[22,2],[32,4],[34,16]])d.setUint16(k,v,true);
 for(let i=0;i<a.length;i++){d.setInt16(44+4*i,l[i]*32767,true);d.setInt16(46+4*i,r[i]*32767,true)}
 let s='';for(let i=0;i<buf.byteLength;i+=8192)s+=String.fromCharCode(...new Uint8Array(buf,i,Math.min(8192,buf.byteLength-i)));
 return btoa(s);
});
require('fs').writeFileSync(__dirname+'/birds.wav',Buffer.from(data,'base64'));
}finally{await b.close()}})()
