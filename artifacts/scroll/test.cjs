const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1420,height:800}});
await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith('http://localhost:8931/')?r.continue():r.abort());
p.on("requestfailed",r=>console.log("blocked",r.method(),r.url()));
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,300))});
p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:8931/'+(process.argv[2]||'')+'tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:12000});
console.log(await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const {birds,grove}=__dbg,{scroll:s}=birds;
 const heights=[s.pine,s.plum].map(t=>new T.Box3().setFromObject(t).max.y-t.position.y);
 for(const key of ['home','away']){
 const a=[...s.sites.values()].map(b=>b[key].toArray());
 if(new Set(a.map(v=>v.join())).size!==97||!a.flat().every(Number.isFinite))throw Error(key);
 }
 if(heights[0]<=s.bambooHeight||Math.abs(s.plum.userData.initialScale*4.1/(1.1*s.bambooHeight)-2/3)>1e-6||!s.stone)throw Error("bank");
 const span=s.pine.userData.rootCentre.clone().sub(s.plum.userData.rootCentre);
 if(Math.hypot(span.x,span.z)>1.1||Math.abs(s.plum.rotation.y-s.yaw+.19-Math.PI/3-Math.PI/2)>1e-6)throw Error('placement');
 return [span,heights,s.bambooHeight,s.centre,grove.bamboos.length,s.pine.userData.foot,s.plum.userData.foot];
}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
for(const [i,key] of ['scroll','scroll','scroll','scroll','pine','plum','panorama'].entries()){
 if(i)await p.evaluate(k=>document.querySelector('[data-preset='+k+']').click(),key);
 await p.evaluate(k=>{const {director:d,birds}=__dbg;for(let i=0;i<70;i++)d.update(.05);
 if(d.preset!==k||birds.pines.length!==1||birds.plums.length!==1||!birds.scroll.pine.visible||!birds.scroll.plum.visible)throw Error('preset')},key);
 await p.waitForTimeout(300);
 await p.screenshot({path:'scroll'+i+'.png'});
}
}finally{await b.close()}})()
