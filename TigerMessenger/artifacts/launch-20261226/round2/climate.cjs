const {chromium}=require('../../../../tools/shot/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try{
const p=await b.newPage();
p.on('pageerror',e=>console.log(e.message));
await p.route('**/*',r=>r.request().method()==='GET'?r.continue():r.abort());
await p.goto('http://localhost:8932/frontend/tiger.html?portrait=family',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.grove?.bamboos.length,null,{timeout:160000});
console.log(await p.evaluate(()=>[__dbg.tiger,__dbg.cub].map(t=>new Set(t._snowShadows.map(m=>m.geometry)).size)));const r=await p.evaluate(()=>{
const g=__dbg.grove,w=g.config.weather;
const run=(temperature,snowfall,t)=>{
 Object.assign(w,{temperature,snowfall});
 for(let i=0;i<t*30;i++)g.update(1/30,__dbg.tiger.group.position);
 return {...g._snowClimate(),mean:g.snowMean,visible:g.bamboos.filter(x=>x.segSnowThicks?.some(m=>m.visible)).length};
};
return [run(-5,0,0),run(-5,2,9),run(0,0,1),run(5,0,1),run(5,1,10)];
});
console.log(r);const [a,s,z,w,rain]=r;
assert(a.fall===0&&s.mean>a.mean&&s.visible>0&&s.fall===1&&z.fall===0&&w.melt>z.melt&&rain.melt>w.melt&&rain.fall===0&&rain.mean===0&&rain.visible===0);
}finally{await b.close()}
})();
