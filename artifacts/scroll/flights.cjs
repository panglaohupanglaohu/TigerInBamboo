const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1420,height:800}});
await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith('http://localhost:8931/')?r.continue():r.abort());
p.on("requestfailed",r=>console.log("blocked",r.method(),r.url()));
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,300))});
p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:8931/'+(process.argv[2]||'')+'tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:35000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
console.log(await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
const {birds}=__dbg,s=birds.scroll;
const birdsOnRock=birds.flock.filter(b=>b.onStone);
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
const landings=[0,0],travellers=new Set();let returns=0,max=0,hits=0;
for(let i=0;i<1200;i++){
 birds.update(.1);
 if(new Set(birds.flock.filter(b=>b.home).map(b=>b.away)).size!==97)throw Error('shared perch');
 let away=0;
 for(const b of birdsOnRock){
  const pos=b.root.position;
  if(b.travel===1&&b.prev!==1){landings[+birds.flights.pine.has(b.away)]++;travellers.add(b.id)}
  if(b.prev>0&&b.travel===0)returns++;
  b.prev=b.travel;
  if(b.travel>0){
   away++;
   if(b.travel===1)continue;
   ray.ray.origin.copy(pos).setY(20);
   const h=ray.intersectObjects([s.stone,s.boulder],false)[0];
   if(h&&h.point.y>pos.y+.002)hits++;
  }
 }
 max=Math.max(away,max);
}
if(hits||!returns||!landings.every(Boolean)||max>=30)throw Error(JSON.stringify({hits,landings,returns,max}));
return {hits,landings,returns,max,travellers:travellers.size}
}));}finally{await b.close()}})()
