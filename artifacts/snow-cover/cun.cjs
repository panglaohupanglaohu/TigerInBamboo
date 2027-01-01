const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone, bo=__dbg.env._baiqinBoulder;
 const s=(m)=>{const a=m.geometry.attributes.aCun; if(!a) return null; const arr=Array.from(a.array).sort((x,y)=>x-y); const q=f=>+arr[Math.floor(f*(arr.length-1))].toFixed(3); return {n:arr.length,p05:q(.05),p25:q(.25),p50:q(.5),p75:q(.75),p95:q(.95)};};
 return {slab:s(st), bo:s(bo), boColor:(()=>{const c=bo.geometry.attributes.color; let r=0,g=0,b=0; for(let i=0;i<c.count;i++){r+=c.getX(i);g+=c.getY(i);b+=c.getZ(i);} return [r/c.count,g/c.count,b/c.count].map(v=>+v.toFixed(3));})()};
})));
}finally{await b.close()}})()
