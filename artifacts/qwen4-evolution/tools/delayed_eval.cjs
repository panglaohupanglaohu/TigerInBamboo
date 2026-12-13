
// Supervisor delayed eval: fresh load -> early cub progress check -> real pounces -> run ~8min -> shots + ghost check
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs=require('fs');const path=require('path');
const tag=process.argv[2]||'live-delayed';
const TOTAL=Number(process.argv[3]||480000);
const OUT=path.join(__dirname,'../shots/model-integrity');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const t0=Date.now();
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e.message||e)));
 await p.goto('http://localhost:8931/frontend/tiger.html',{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger&&window.__dbg?.cub,{timeout:120000});
 await p.evaluate(()=>{const e=window.__dbg?.engine;if(e?._setWeather)e._setWeather('snow',{},'supervisor');});
 await p.waitForTimeout(2000);
 const snap=()=>p.evaluate(()=>{const d=window.__dbg;const c=d.cub,t=d.tiger;
   function bones(x){let n=0,s=0;x.group.traverse(o=>{if(o.isBone){n++;s+=Math.abs(o.rotation.x)+Math.abs(o.rotation.z);}});return {n,s:+s.toFixed(3)};}
   function ext(x){const g=x.group;const s=g.scale.x||1;let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],cnt=0,nan=false;const V=g.position.constructor;const v=new V();g.updateMatrixWorld(true);
     g.traverse(o=>{if(!o.isSkinnedMesh||!o.visible)return;const pos=o.geometry.attributes.position;const step=Math.max(1,Math.floor(pos.count/1500));for(let i=0;i<pos.count;i+=step){v.fromBufferAttribute(pos,i);if(o.applyBoneTransform)o.applyBoneTransform(i,v);v.applyMatrix4(o.matrixWorld);if(!isFinite(v.x+v.y+v.z)){nan=true;continue;}cnt++;for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],[v.x,v.y,v.z][k]);mx[k]=Math.max(mx[k],[v.x,v.y,v.z][k]);}}});
     return cnt?{horiz:+(Math.hypot(mx[0]-mn[0],mx[2]-mn[2])/s).toFixed(2),h:+((mx[1]-mn[1])/s).toFixed(2),nan}:null;}
   // outline shells: compare world position of non-skinned sibling meshes named/outline vs skinned mesh
   function shells(x){const out=[];const sk=[];x.group.traverse(o=>{if(o.isSkinnedMesh)sk.push(o);});const wp=o=>{const V=x.group.position.constructor;const v=new V();v.setFromMatrixPosition(o.matrixWorld);return v;};
     x.group.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&o.visible){const par=o.parent;const sib=par&&par.children.find(c=>c.isSkinnedMesh);if(sib){const a=wp(o),bq=wp(sib);out.push(+a.distanceTo(bq).toFixed(3));}}});return out.slice(0,6);}
   return {t:Date.now(),cub:{x:+c.group.position.x.toFixed(2),z:+c.group.position.z.toFixed(2),state:c.state,bones:bones(c),ext:ext(c),shells:shells(c),label:document.getElementById('agent-cub')?.textContent||null},
     mom:{x:+t.group.position.x.toFixed(2),z:+t.group.position.z.toFixed(2),state:t.state,ext:ext(t),shells:shells(t)},
     dist:+c.group.position.distanceTo(t.group.position).toFixed(2)};});
 // early: refresh -> cub legs moving but advancing?
 const early=[];let prev=await snap();early.push({...prev,cubMoved:0});
 for(let i=0;i<10;i++){await p.waitForTimeout(1000);const s=await snap();early.push({...s,cubMoved:+Math.hypot(s.cub.x-prev.cub.x,s.cub.z-prev.cub.z).toFixed(3),boneDelta:+(s.cub.bones.s-prev.cub.bones.s).toFixed(3)});prev=s;}
 await p.screenshot({path:path.join(OUT,tag+'-early.png')});
 // pounces
 const pounces=[];
 for(let i=1;i<=4;i++){
  const ok=await p.evaluate(()=>{const t=window.__dbg.tiger;const ps=(t.pheasants||[]).filter(x=>x.group.visible&&x.state!=='被获');if(!ps.length)return 'no-pheasant';const gp=t.group.position;ps.sort((a,b)=>a.pos.distanceTo(gp)-b.pos.distanceTo(gp));t.huntArmed=true;t._huntCd=0;t._hunt=t._beginPounce(ps[0],gp,t.config.hunt??{});return 'ok d='+ps[0].pos.distanceTo(gp).toFixed(1);});
  let w=0;while(w<12000){const st=await p.evaluate(()=>window.__dbg.tiger._hunt?.stage||null);if(!st||st==='sprint')break;await p.waitForTimeout(500);w+=500;}
  await p.waitForTimeout(1500);const s=await snap();pounces.push({i,ok,dist:s.dist,momH:s.mom.ext?.horiz,cubH:s.cub.ext?.horiz});
  await p.waitForTimeout(8000);
 }
 // sustain until TOTAL elapsed, sampling every 15s
 const samples=[];
 while(Date.now()-t0<TOTAL){await p.waitForTimeout(15000);const s=await snap();samples.push({min:+((Date.now()-t0)/60000).toFixed(2),dist:s.dist,cubMovedFromPrev:null,momH:s.mom.ext?.horiz,cubH:s.cub.ext?.horiz,nan:!!(s.mom.ext?.nan||s.cub.ext?.nan),label:s.cub.label,cubShells:s.cub.shells,momShells:s.mom.shells});}
 // late motion check of cub
 const late=[];prev=await snap();
 for(let i=0;i<8;i++){await p.waitForTimeout(1000);const s=await snap();late.push({cubMoved:+Math.hypot(s.cub.x-prev.cub.x,s.cub.z-prev.cub.z).toFixed(3),boneDelta:+(s.cub.bones.s-prev.cub.bones.s).toFixed(3),dist:s.dist,label:s.cub.label});prev=s;}
 async function cam(mode,focus){await p.evaluate(({mode,focus})=>{const d=window.__dbg;const t=(focus==='cub'&&d.cub)?d.cub:d.tiger;const g=t.group;const px=g.position.x,py=g.position.y,pz=g.position.z;const q=g.quaternion;const rx=1-2*(q.y*q.y+q.z*q.z),rz=2*(q.x*q.z-q.w*q.y);const rl=Math.hypot(rx,rz)||1;let ex,ey,ez;if(mode==='side'){ex=px+rx/rl*7;ey=py+2.8;ez=pz+rz/rl*7;}else{ex=px;ey=py+14;ez=pz+0.01;}if(d.director)d.director.preset='panorama';d.controls.enabled=false;d.camera.position.set(ex,ey,ez);d.controls.target.set(px,py+0.8,pz);d.camera.lookAt(d.controls.target);},{mode,focus});await p.waitForTimeout(400);}
 await cam('side','tiger');await p.screenshot({path:path.join(OUT,tag+'-late-mom-side.png')});
 await cam('top','tiger');await p.screenshot({path:path.join(OUT,tag+'-late-mom-top.png')});
 await cam('side','cub');await p.screenshot({path:path.join(OUT,tag+'-late-cub-side.png')});
 await p.waitForTimeout(250);await p.screenshot({path:path.join(OUT,tag+'-late-cub-side-b.png')});
 // follow preset for pair framing
 await p.evaluate(()=>{const d=window.__dbg;if(d.controls)d.controls.enabled=true;document.querySelector('[data-preset=follow]')?.click();});await p.waitForTimeout(3000);
 await p.screenshot({path:path.join(OUT,tag+'-late-follow.png')});
 const res={tag,elapsedMin:+((Date.now()-t0)/60000).toFixed(2),errs:[...new Set(errs.filter(e=>!/404/.test(e)))].slice(0,6),
  early:early.map(e=>({cubMoved:e.cubMoved,boneDelta:e.boneDelta,dist:e.dist,label:e.cub.label,cub:e.cub.ext?.horiz,mom:e.mom.ext?.horiz,shells:e.cub.shells})),pounces,samples,late};
 fs.writeFileSync(path.join(OUT,tag+'-metrics.json'),JSON.stringify(res,null,1));
 console.log(JSON.stringify(res));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});

