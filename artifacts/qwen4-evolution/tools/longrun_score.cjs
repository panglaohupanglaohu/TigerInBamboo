// Supervisor long-run eval: fresh load -> cub locomotion (in-place stepping?) -> N real pounces -> keep running to ~8 min -> shots + ghosting frame pairs.
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs=require('fs');const path=require('path');
const url=process.argv[2]||'http://localhost:8931/frontend/tiger.html';
const tag=process.argv[3]||'live-long';
const N=Number(process.argv[4]||4);
const totalMs=Number(process.argv[5]||480000);
const OUT=path.join(__dirname,'../shots/longrun');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e.message||e)));
 const t0=Date.now();const el=()=>Math.round((Date.now()-t0)/1000);
 await p.goto(url,{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.evaluate(()=>{const e=window.__dbg?.engine;if(e?._setWeather)e._setWeather('snow',{},'supervisor');});
 await p.evaluate(()=>{
  const d=window.__dbg;
  window.__sup={};
  window.__sup.bones=(t)=>{const out=[];if(!t)return out;t.group.traverse(o=>{if(o.isBone||o.type==='Bone')out.push(o);});return out;};
  window.__sup.geom=(t)=>{if(!t)return null;const g=t.group;const s=g.scale.x||1;let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],nan=false,cnt=0;const v=new (g.position.constructor)();
   g.updateMatrixWorld(true);
   g.traverse(o=>{if(!o.isSkinnedMesh||!o.visible)return;const pos=o.geometry.attributes.position;const step=Math.max(1,Math.floor(pos.count/1500));for(let i=0;i<pos.count;i+=step){v.fromBufferAttribute(pos,i);if(o.applyBoneTransform)o.applyBoneTransform(i,v);else if(o.boneTransform)o.boneTransform(i,v);v.applyMatrix4(o.matrixWorld);if(!isFinite(v.x+v.y+v.z)){nan=true;continue;}cnt++;mn[0]=Math.min(mn[0],v.x);mn[1]=Math.min(mn[1],v.y);mn[2]=Math.min(mn[2],v.z);mx[0]=Math.max(mx[0],v.x);mx[1]=Math.max(mx[1],v.y);mx[2]=Math.max(mx[2],v.z);}});
   if(!cnt)return {cnt,nan,state:t.state};const dx=mx[0]-mn[0],dy=mx[1]-mn[1],dz=mx[2]-mn[2];return {nan,state:t.state,horiz:+(Math.hypot(dx,dz)/s).toFixed(2),h:+(dy/s).toFixed(2)};};
  window.__sup.snap=()=>{const c=d.cub,t=d.tiger;const cp=c?c.group.position:null;const tp=t.group.position;
   const feet=window.__sup.bones(c).filter(bn=>/paw|foot|toe|hoof/i.test(bn.name)).map(bn=>{const e=bn.matrixWorld.elements;return [+e[12].toFixed(3),+e[13].toFixed(3),+e[14].toFixed(3)];});
   return {cp:cp?[+cp.x.toFixed(3),+cp.z.toFixed(3)]:null,tp:[+tp.x.toFixed(3),+tp.z.toFixed(3)],dist:cp?+cp.distanceTo(tp).toFixed(2):null,feet,label:document.getElementById('agent-cub')?.textContent||null,cstate:c?.state||null,tstate:t.state,hunt:t._hunt?.stage||null};};
 });
 const boneNames=await p.evaluate(()=>window.__sup.bones(window.__dbg.cub).map(b=>b.name));
 async function cam(mode,focus){await p.evaluate(({mode,focus})=>{const d=window.__dbg;const t=(focus==='cub'&&d.cub)?d.cub:d.tiger;const g=t.group;const px=g.position.x,py=g.position.y,pz=g.position.z;const q=g.quaternion;const rx=1-2*(q.y*q.y+q.z*q.z),rz=2*(q.x*q.z-q.w*q.y);const rl=Math.hypot(rx,rz)||1;let ex,ey,ez;if(mode==='side'){ex=px+rx/rl*7;ey=py+2.8;ez=pz+rz/rl*7;}else{ex=px;ey=py+14;ez=pz+0.01;}if(d.director)d.director.preset='panorama';d.controls.enabled=false;d.camera.position.set(ex,ey,ez);d.controls.target.set(px,py+0.8,pz);d.camera.lookAt(d.controls.target);},{mode,focus});await p.waitForTimeout(500);}
 await p.evaluate(()=>{window.__sup.hs=[];window.__sup.ht=performance.now();setInterval(()=>{const t=window.__dbg?.tiger;if(!t)return;const h=t._hunt?.stage||'-';const last=window.__sup.hs[window.__sup.hs.length-1];const key=h+'/'+t.state;if(!last||last.key!==key)window.__sup.hs.push({t:+((performance.now()-window.__sup.ht)/1000).toFixed(1),key,dist:window.__dbg.cub?+window.__dbg.cub.group.position.distanceTo(t.group.position).toFixed(2):null});},200);});
 // Phase A: fresh-load cub locomotion, 0.5 s samples for 30 s
 const loco=[];
 for(let i=0;i<60;i++){loco.push({t:el(),...(await p.evaluate(()=>window.__sup.snap()))});await p.waitForTimeout(500);}
 await p.screenshot({path:path.join(OUT,tag+'-A-after-refresh.png')});
 await cam('side','cub');await p.screenshot({path:path.join(OUT,tag+'-A-cub-side.png')});await cam('side','tiger');await p.screenshot({path:path.join(OUT,tag+'-A-mom-side.png')});
 for(let k=0;k<4;k++){await p.screenshot({path:path.join(OUT,tag+'-A-cub-burst-'+k+'.png')});await p.waitForTimeout(150);}
 // Analyse: windows of 2 s; walking label but cub displacement small while feet move
 const segs=[];
 for(let i=0;i+4<loco.length;i+=4){const a=loco[i],b2=loco[i+4];if(!a.cp||!b2.cp)continue;
  const cd=Math.hypot(b2.cp[0]-a.cp[0],b2.cp[1]-a.cp[1]);const td=Math.hypot(b2.tp[0]-a.tp[0],b2.tp[1]-a.tp[1]);
  let fm=0;for(let k=i;k<i+4;k++){const f1=loco[k].feet,f2=loco[k+1].feet;for(let j=0;j<Math.min(f1.length,f2.length);j++)fm+=Math.hypot(f2[j][0]-f1[j][0],f2[j][1]-f1[j][1],f2[j][2]-f1[j][2]);}
  segs.push({t:a.t,cubMove:+cd.toFixed(2),momMove:+td.toFixed(2),footMotion:+fm.toFixed(2),dist:b2.dist,label:b2.label});}
 const geomLog=[];geomLog.push({t:el(),ph:'afterRefresh',mom:await p.evaluate(()=>window.__sup.geom(window.__dbg.tiger)),cub:await p.evaluate(()=>window.__sup.geom(window.__dbg.cub))});
 // Phase B: N real pounces
 const pounces=[];
 for(let i=1;i<=N;i++){
  let ok='none';for(let tr=0;tr<30;tr++){ok=await p.evaluate(()=>{const t=window.__dbg.tiger;const src=(t.pheasants&&t.pheasants.length)?t.pheasants:(window.__dbg.pheasants||[]);const ps=src.filter(x=>x.group.visible&&x.state!=='被获');if(!ps.length)return 'no-pheasant';const gp=t.group.position;ps.sort((a,b)=>a.pos.distanceTo(gp)-b.pos.distanceTo(gp));const before=t._hunt?.stage||'-';t.huntArmed=true;t._huntCd=0;t._hunt=t._beginPounce(ps[0],gp,t.config.hunt??{});return 'ok d='+ps[0].pos.distanceTo(gp).toFixed(1)+' before='+before+' set='+(t._hunt?.stage||'-');});if(ok!=='no-pheasant')break;await p.waitForTimeout(1000);}
  await p.waitForTimeout(300);const mid=await p.evaluate(()=>({mom:window.__sup.geom(window.__dbg.tiger),cub:window.__sup.geom(window.__dbg.cub)}));
  let waited=0;while(waited<12000){const st=await p.evaluate(()=>window.__dbg.tiger._hunt?.stage||null);if(!st||st==='sprint')break;await p.waitForTimeout(500);waited+=500;}
  await p.waitForTimeout(1000);
  const after=await p.evaluate(()=>({mom:window.__sup.geom(window.__dbg.tiger),cub:window.__sup.geom(window.__dbg.cub),dist:window.__dbg.cub?+window.__dbg.cub.group.position.distanceTo(window.__dbg.tiger.group.position).toFixed(2):null}));
  const trace=await p.evaluate(()=>window.__sup.hs.slice(-6));pounces.push({i,t:el(),ok,trace,midMom:mid.mom?.horiz,midCub:mid.cub?.horiz,after,waited});
 }
 // Phase C: keep running until totalMs, sample every 15 s, follow distances
 const samples=[];
 while(Date.now()-t0<totalMs){
  const s=await p.evaluate(()=>({...window.__sup.snap(),mom:window.__sup.geom(window.__dbg.tiger),cub:window.__sup.geom(window.__dbg.cub)}));
  samples.push({t:el(),dist:s.dist,label:s.label,cp:s.cp,momH:s.mom?.horiz,momV:s.mom?.h,cubH:s.cub?.horiz,cubV:s.cub?.h,nan:!!(s.mom?.nan||s.cub?.nan),hunt:s.hunt});
  const left=totalMs-(Date.now()-t0);await p.waitForTimeout(Math.max(0,Math.min(15000,left)));
 }
 // Phase D: final shots at ~8 min
 const tEnd=el();
 await cam('side','tiger');await p.screenshot({path:path.join(OUT,tag+'-D-mom-side.png')});
 await cam('top','tiger');await p.screenshot({path:path.join(OUT,tag+'-D-mom-top.png')});
 await cam('side','cub');await p.screenshot({path:path.join(OUT,tag+'-D-cub-side.png')});
 await p.evaluate(()=>{const d=window.__dbg;if(d.director)d.director.preset='follow';});await p.waitForTimeout(1500);
 // follow cam burst for ghosting: 4 frames ~150ms apart
 for(let k=0;k<4;k++){await p.screenshot({path:path.join(OUT,tag+'-D-follow-'+k+'.png')});await p.waitForTimeout(150);}
 const fin=await p.evaluate(()=>({...window.__sup.snap(),mom:window.__sup.geom(window.__dbg.tiger),cub:window.__sup.geom(window.__dbg.cub),guardMom:window.__dbg.tiger?.userData?.tigerV3?.guard||null,guardCub:window.__dbg.cub?.userData?.tigerV3?.guard||null}));
 const res={tag,url,N,totalMs,tEndSec:tEnd,boneNames,locoSegs:segs,locoRaw:loco.map(x=>({t:x.t,cp:x.cp,tp:x.tp,dist:x.dist,label:x.label,feet:x.feet.length})),geomLog,pounces,huntStages:await p.evaluate(()=>window.__sup.hs),samples,final:fin,errs:[...new Set(errs.filter(e=>!/404/.test(e)))].slice(0,8)};
 fs.writeFileSync(path.join(OUT,tag+'-metrics.json'),JSON.stringify(res,null,1));
 console.log(JSON.stringify({tag,tEndSec:tEnd,feetTracked:loco[0]?.feet?.length,segs,pounces:pounces.map(x=>({i:x.i,t:x.t,ok:x.ok,midMom:x.midMom,mom:x.after.mom?.horiz,cub:x.after.cub?.horiz,dist:x.after.dist})),pouncesRaw:pounces.map(x=>({i:x.i,t:x.t,ok:x.ok,trace:x.trace,waited:x.waited})),huntStages:await p.evaluate(()=>window.__sup.hs),samples:samples.map(s=>({t:s.t,dist:s.dist,momH:s.momH,cubH:s.cubH,nan:s.nan,label:s.label})),final:{dist:fin.dist,mom:fin.mom,cub:fin.cub,label:fin.label},errs:res.errs},null,1));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});

