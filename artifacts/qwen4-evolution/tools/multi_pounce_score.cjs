// Supervisor-only evaluation: N real pounces with landing/recovery, then sustained run, then shots + bone-spread metric.
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs=require('fs');const path=require('path');
const url=process.argv[2]||'http://localhost:8931/frontend/tiger.html';
const tag=process.argv[3]||'live-multipounce';
const N=Number(process.argv[4]||5);
const settleMs=Number(process.argv[5]||20000);
const OUT=path.join(__dirname,'../shots/model-integrity');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e.message||e)));
 await p.goto(url,{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.evaluate(()=>{const e=window.__dbg?.engine;if(e?._setWeather)e._setWeather('snow',{},'supervisor');});
 await p.waitForTimeout(5000);
 const spread=()=>p.evaluate(()=>{const d=window.__dbg;const V=d.tiger.group.position.constructor;function m(t){if(!t)return null;let bones=[];t.group.traverse(o=>{if(o.isBone)bones.push(o);});if(!bones.length)return null;const w=bones.map(bn=>{const v=new V();bn.getWorldPosition(v);return v;});let nan=w.some(v=>!isFinite(v.x+v.y+v.z));let mx=0;for(let i=0;i<w.length;i++)for(let j=i+1;j<w.length;j++){const dd=w[i].distanceTo(w[j]);if(dd>mx)mx=dd;}const s=t.group.scale.x||1;return {bones:bones.length,maxSpan:+(mx/s).toFixed(3),nan,state:t.state};}return {mom:m(d.tiger),cub:m(d.cub)};});
 const base=await spread();
 const log=[{phase:'base',...base}];
 async function pounce(i){
  const r=await p.evaluate(()=>{const t=window.__dbg.tiger;const g=t.group;const q=g.quaternion;const fx=2*(q.x*q.z+q.w*q.y),fz=1-2*(q.x*q.x+q.y*q.y);const fl=Math.hypot(fx,fz)||1;const From=g.position.clone();const Leap=g.position.clone();Leap.x+=fx/fl*8;Leap.z+=fz/fl*8;t._hunt={stage:'pounce',from:From,leapTo:Leap,t0:performance.now()/1000,dur:0.85,caught:false,prey:{state:'奔逃'}};t.state='飞扑';return {x:+g.position.x.toFixed(2),z:+g.position.z.toFixed(2)};});
  // mid-air
  await p.waitForTimeout(450);const mid=await spread();
  // land + recover
  await p.waitForTimeout(3500);const after=await spread();
  log.push({phase:'pounce'+i,start:r,mid,after});
 }
 for(let i=1;i<=N;i++){await pounce(i);}
 await p.waitForTimeout(settleMs);
 const late=await spread();log.push({phase:'late',...late});
 async function cam(mode,focus){await p.evaluate(({mode,focus})=>{const d=window.__dbg;const t=(focus==='cub'&&d.cub)?d.cub:d.tiger;const g=t.group;const px=g.position.x,py=g.position.y,pz=g.position.z;const q=g.quaternion;const rx=1-2*(q.y*q.y+q.z*q.z),rz=2*(q.x*q.z-q.w*q.y);const rl=Math.hypot(rx,rz)||1;let ex,ey,ez;if(mode==='side'){ex=px+rx/rl*7;ey=py+2.8;ez=pz+rz/rl*7;}else{ex=px;ey=py+14;ez=pz+0.01;}if(d.director)d.director.preset='panorama';d.controls.enabled=false;d.camera.position.set(ex,ey,ez);d.controls.target.set(px,py+0.8,pz);d.camera.lookAt(d.controls.target);},{mode,focus});await p.waitForTimeout(500);}
 await cam('side','tiger');await p.screenshot({path:path.join(OUT,tag+'-mom-side.png')});
 await cam('top','tiger');await p.screenshot({path:path.join(OUT,tag+'-mom-top.png')});
 await cam('side','cub');await p.screenshot({path:path.join(OUT,tag+'-cub-side.png')});
 // one more pounce captured mid-air from side
 await p.evaluate(()=>{const t=window.__dbg.tiger;const g=t.group;const q=g.quaternion;const fx=2*(q.x*q.z+q.w*q.y),fz=1-2*(q.x*q.x+q.y*q.y);const fl=Math.hypot(fx,fz)||1;const L=g.position.clone();L.x+=fx/fl*8;L.z+=fz/fl*8;t._hunt={stage:'pounce',from:g.position.clone(),leapTo:L,t0:performance.now()/1000,dur:0.85,caught:false,prey:{state:'奔逃'}};t.state='飞扑';});
 await p.waitForTimeout(350);await cam('side','tiger');await p.screenshot({path:path.join(OUT,tag+'-mom-pounce-side.png')});
 const dist=await p.evaluate(()=>{const d=window.__dbg;return d.cub?+d.cub.group.position.distanceTo(d.tiger.group.position).toFixed(2):null;});
 const res={tag,url,N,settleMs,dist,errs:errs.filter(e=>!/404/.test(e)).slice(0,5),log};
 fs.writeFileSync(path.join(OUT,tag+'-metrics.json'),JSON.stringify(res,null,2));
 const summ=log.map(l=>({ph:l.phase,mom:(l.after||l.mom||{}).maxSpan??(l.mom&&l.mom.maxSpan),momMid:l.mid&&l.mid.mom&&l.mid.mom.maxSpan,cub:(l.after||l)?.cub?.maxSpan,nan:!!((l.after||l)?.mom?.nan||(l.after||l)?.cub?.nan)}));
 console.log(JSON.stringify({tag,dist,errs:res.errs,summ}));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
