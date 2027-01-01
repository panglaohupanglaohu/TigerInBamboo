
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1024,height:660}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(800);
for(let i=0;i<3;i++){ await p.evaluate(()=>document.querySelector('[data-preset=scroll]').click()); await p.evaluate(()=>{const d=__dbg.director;for(let i=0;i<120;i++)d.update(.05);}); }
const info=await p.evaluate(()=>{
 const cam=__dbg.camera;
 const pts={
  L:[[5.952,1.493,1.32],[5.863,1.393,1.328],[5.814,1.363,1.335],[5.781,1.323,1.348]],
  R:[[6.010,1.587,1.427],[5.990,1.519,1.431],[5.959,1.459,1.451],[5.913,1.402,1.435],[5.869,1.365,1.441],[5.814,1.341,1.447],[5.760,1.318,1.450],[5.715,1.283,1.456]],
  R2:[[5.924,1.4,1.479],[5.881,1.361,1.49],[5.838,1.322,1.499],[5.787,1.292,1.495],[5.737,1.267,1.489]]
 };
 const out={};
 for(const [k,arr] of Object.entries(pts)){
  out[k]=arr.map(q=>{const v=new (cam.position.constructor)(q[0],q[1],q[2]).project(cam); return [Math.round((v.x*.5+.5)*1024), Math.round((-v.y*.5+.5)*660)];});
 }
 return out;
});
console.log(JSON.stringify(info));
}finally{await b.close()}})()
