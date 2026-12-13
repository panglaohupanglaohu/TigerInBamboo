// Supervisor eval v2: N REAL pounces via tiger._beginPounce(real pheasant), wait for land+ponder/carry recovery each time,
// then sustained run, then shots. Metric: skinned-mesh world bbox (vertex-level, includes skinning) per tiger.
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs=require('fs');const path=require('path');
const url=process.argv[2]||'http://localhost:8931/frontend/tiger.html';
const tag=process.argv[3]||'live-mp2';
const N=Number(process.argv[4]||6);
const settleMs=Number(process.argv[5]||25000);
const OUT=path.join(__dirname,'../shots/model-integrity');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e.message||e)));
 await p.goto(url,{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.evaluate(()=>{const e=window.__dbg?.engine;if(e?._setWeather)e._setWeather('snow',{},'supervisor');});
 await p.waitForTimeout(5000);
 const geom=()=>p.evaluate(()=>{const d=window.__dbg;function m(t){if(!t)return null;const g=t.group;const s=g.scale.x||1;let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],nan=false,cnt=0;const V=g.position.constructor;const v=new V();
   g.updateMatrixWorld(true);
   g.traverse(o=>{if(!o.isSkinnedMesh||!o.visible)return;const pos=o.geometry.attributes.position;const step=Math.max(1,Math.floor(pos.count/1500));for(let i=0;i<pos.count;i+=step){v.fromBufferAttribute(pos,i);if(o.applyBoneTransform)o.applyBoneTransform(i,v);else if(o.boneTransform)o.boneTransform(i,v);v.applyMatrix4(o.matrixWorld);if(!isFinite(v.x+v.y+v.z)){nan=true;continue;}cnt++;mn[0]=Math.min(mn[0],v.x);mn[1]=Math.min(mn[1],v.y);mn[2]=Math.min(mn[2],v.z);mx[0]=Math.max(mx[0],v.x);mx[1]=Math.max(mx[1],v.y);mx[2]=Math.max(mx[2],v.z);}});
   if(!cnt)return {cnt,nan,state:t.state};const dx=mx[0]-mn[0],dy=mx[1]-mn[1],dz=mx[2]-mn[2];return {cnt,nan,state:t.state,horiz:+(Math.hypot(dx,dz)/s).toFixed(2),h:+(dy/s).toFixed(2)};}
   return {mom:m(d.tiger),cub:m(d.cub),hunt:d.tiger._hunt?.stage||null};});
 const log=[];log.push({ph:'base',...(await geom())});
 for(let i=1;i<=N;i++){
  const ok=await p.evaluate(()=>{const t=window.__dbg.tiger;const ps=(t.pheasants||[]).filter(x=>x.group.visible&&x.state!=='被获');if(!ps.length)return 'no-pheasant';const gp=t.group.position;ps.sort((a,b)=>a.pos.distanceTo(gp)-b.pos.distanceTo(gp));t.huntArmed=true;t._huntCd=0;t._hunt=t._beginPounce(ps[0],gp,t.config.hunt??{});return 'ok d='+ps[0].pos.distanceTo(gp).toFixed(1)+' dur='+t._hunt.dur.toFixed(2);});
  await p.waitForTimeout(300);const mid=await geom();
  // wait until hunt leaves pounce/ponder/carry (max 12s)
  let waited=0;while(waited<12000){const st=await p.evaluate(()=>window.__dbg.tiger._hunt?.stage||null);if(!st||st==='sprint')break;await p.waitForTimeout(500);waited+=500;}
  await p.waitForTimeout(1000);const after=await geom();
  log.push({ph:'pounce'+i,ok,mid,after,waited});
 }
 await p.waitForTimeout(settleMs);log.push({ph:'late',...(await geom())});
 async function cam(mode,focus){await p.evaluate(({mode,focus})=>{const d=window.__dbg;const t=(focus==='cub'&&d.cub)?d.cub:d.tiger;const g=t.group;const px=g.position.x,py=g.position.y,pz=g.position.z;const q=g.quaternion;const rx=1-2*(q.y*q.y+q.z*q.z),rz=2*(q.x*q.z-q.w*q.y);const rl=Math.hypot(rx,rz)||1;let ex,ey,ez;if(mode==='side'){ex=px+rx/rl*7;ey=py+2.8;ez=pz+rz/rl*7;}else{ex=px;ey=py+14;ez=pz+0.01;}if(d.director)d.director.preset='panorama';d.controls.enabled=false;d.camera.position.set(ex,ey,ez);d.controls.target.set(px,py+0.8,pz);d.camera.lookAt(d.controls.target);},{mode,focus});await p.waitForTimeout(500);}
 await cam('side','tiger');await p.screenshot({path:path.join(OUT,tag+'-mom-side.png')});
 await cam('top','tiger');await p.screenshot({path:path.join(OUT,tag+'-mom-top.png')});
 await cam('side','cub');await p.screenshot({path:path.join(OUT,tag+'-cub-side.png')});
 const dist=await p.evaluate(()=>{const d=window.__dbg;return d.cub?+d.cub.group.position.distanceTo(d.tiger.group.position).toFixed(2):null;});
 const res={tag,url,N,settleMs,dist,errs:[...new Set(errs.filter(e=>!/404/.test(e)))].slice(0,5),log};
 fs.writeFileSync(path.join(OUT,tag+'-metrics.json'),JSON.stringify(res,null,2));
 console.log(JSON.stringify({tag,dist,errs:res.errs,summ:log.map(l=>({ph:l.ph,ok:l.ok,momH:(l.after||l).mom?.horiz,momMidH:l.mid?.mom?.horiz,cubH:(l.after||l).cub?.horiz,nan:!!((l.after||l).mom?.nan||(l.after||l).cub?.nan),w:l.waited}))}));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
