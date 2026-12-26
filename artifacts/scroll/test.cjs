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
 const {birds,grove}=__dbg,{scroll:s}=birds;
 const heights=[s.pine,s.plum].map(t=>new T.Box3().setFromObject(t).max.y-t.position.y);
 for(const key of ['home','away']){
 const a=[...s.sites.values()].map(b=>b[key].toArray());
 if(new Set(a.map(v=>v.join())).size!==97||!a.flat().every(Number.isFinite))throw Error(key);
 }
 if(heights[0]<=s.bambooHeight||Math.abs(s.plum.userData.initialScale*4.1/(1.1*s.bambooHeight)-2/3)>1e-6||!s.stone)throw Error("bank");
 const platform=[...s.sites.values()].filter(b=>b.onStone);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 if(s.stone!==__dbg.env._mainStone||platform.length!==58)throw Error('platform count '+platform.length);
 const upper=__dbg.env._baiqinBoulder;
 if(!upper||upper!==s.boulder||upper.parent!==s.stone.parent||upper.geometry===s.stone.geometry)throw Error('missing independent boulder');
 const perches=new Set();
 for(const {home} of platform){
  ray.ray.origin.copy(home);ray.ray.origin.y+=5;
  const hit=ray.intersectObjects([s.stone,s.boulder],false)[0];
  if(!hit||hit.point.distanceTo(home)>.001)throw Error('off platform');
  perches.add(hit.object);
 }
 if(!perches.has(upper)||!perches.has(s.stone))throw Error('both stones need perches');
 const summit=['BQ054','BQ047'].map(id=>s.sites.get(id).home.y);
 const low=['BQ062','BQ063','BQ064'].map(id=>s.sites.get(id).home.y);
 if(Math.min(...summit)-Math.max(...low)<1)throw Error('summit clearance');
 const height=z=>{
  ray.ray.origin.set(s.centre.x,10,z);
  return ray.intersectObjects([s.stone,s.boulder],false)[0].point.y;
 };
 if(height(0)<=height(4))throw Error('slope');
 // The cap must project past its own waist, with a separate foot below.
 const mesh=upper,side=mesh.material.side;
 const bounds=new T.Box3().setFromObject(mesh,true);
 if(bounds.min.y>0||upper.position.z<s.centre.z+3)throw Error('missing bank foot');
 let recess=0;
 try{
  mesh.material.side=T.DoubleSide;
  for(let x=bounds.min.x;x<bounds.max.x;x+=.08)for(let z=upper.position.z;z<bounds.max.z;z+=.08){
   ray.ray.origin.set(x,10,z);
   const [cap,under,floor]=ray.intersectObject(mesh,false).map(h=>h.point.y);
   if(cap-under>.1&&under-floor>.2)recess++;
  }
 }finally{mesh.material.side=side}
 if(recess<5)throw Error('missing right overhang '+recess);
 console.log('platform',platform.length,'overhang',recess);
 const span=s.pine.userData.rootCentre.clone().sub(s.plum.userData.rootCentre);
 if(Math.hypot(span.x,span.z)>1.1||Math.abs(s.plum.rotation.y-s.yaw+.19-Math.PI/3-Math.PI/2)>1e-6)throw Error('placement');
 return [platform.length,recess,span,heights,s.bambooHeight,s.centre,grove.bamboos.length,s.pine.userData.foot,s.plum.userData.foot];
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
