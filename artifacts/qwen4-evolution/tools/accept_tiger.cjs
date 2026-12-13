// Independent tiger acceptance: data + screenshots, no promotion.
// Usage: node accept_tiger.cjs [url] [tag] [seconds]
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs=require('fs');const path=require('path');
const url=process.argv[2]||'http://localhost:8931/frontend/tiger.html';
const tag=process.argv[3]||'accept';
const secs=Number(process.argv[4]||120);
const OUT=path.join(__dirname,'../shots/accept');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e.message||e)));
 const t0=Date.now();const el=()=>Math.round((Date.now()-t0)/1000);
 await p.goto(url,{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.evaluate(()=>{
  window.__acc={frames:0,longFrames:0,last:performance.now()};
  const loop=(t)=>{const d=t-window.__acc.last;window.__acc.last=t;window.__acc.frames++;if(d>100)window.__acc.longFrames++;requestAnimationFrame(loop);};
  requestAnimationFrame(loop);
  window.__acc.snap=(t)=>{
   if(!t)return null;
   let mapped=0;const bones=[];
   t.group.updateMatrixWorld(true);
   t.group.traverse(o=>{
    if(o.userData&&o.userData.blenderSourceNode!==undefined)mapped++;
    if(o.isBone||o.type==='Bone'){const e=o.matrixWorld.elements;bones.push({name:o.name,x:+e[12].toFixed(3),y:+e[13].toFixed(3),z:+e[14].toFixed(3)});}
   });
   const find=(re)=>bones.filter(x=>re.test(x.name));
   const ear=find(/ear/i),jaw=find(/jaw|chin|mandible/i),head=find(/head|skull/i);
   const feet=find(/paw|foot|toe/i),tail=find(/tail/i);
   const minY=a=>a.length?Math.min(...a.map(x=>x.y)):null;
   const maxY=a=>a.length?Math.max(...a.map(x=>x.y)):null;
   return {state:t.state||null,hunt:t._hunt?.stage||null,mapped,boneCount:bones.length,
    earY:minY(ear),jawY:maxY(jaw),headY:maxY(head),
    earBelowJaw:(ear.length&&jaw.length)?minY(ear)<maxY(jaw):null,
    feetY:feet.map(x=>x.y),tailTipY:tail.length?tail[tail.length-1].y:null,
    guard:t.group.userData?.tigerV3?.guard||null,
    pos:[+t.group.position.x.toFixed(2),+t.group.position.y.toFixed(2),+t.group.position.z.toFixed(2)]};
  };
  window.__acc.boneNames=(t)=>{const n=[];t.group.traverse(o=>{if(o.isBone||o.type==='Bone')n.push(o.name);});return n;};
 });
 const boneNames=await p.evaluate(()=>({mom:window.__acc.boneNames(window.__dbg.tiger),cub:window.__dbg.cub?window.__acc.boneNames(window.__dbg.cub):[]}));
 async function cam(focus){await p.evaluate((focus)=>{const d=window.__dbg;const t=(focus==='cub'&&d.cub)?d.cub:d.tiger;const g=t.group;const px=g.position.x,py=g.position.y,pz=g.position.z;const q=g.quaternion;const rx=1-2*(q.y*q.y+q.z*q.z),rz=2*(q.x*q.z-q.w*q.y);const rl=Math.hypot(rx,rz)||1;if(d.director)d.director.preset='panorama';d.controls.enabled=false;d.camera.position.set(px+rx/rl*7,py+2.8,pz+rz/rl*7);d.controls.target.set(px,py+0.8,pz);d.camera.lookAt(d.controls.target);},focus);await p.waitForTimeout(400);}
 const shotsAt=[0,10,30,60,secs];const samples=[];let shotIdx=0;
 while(el()<=secs){
  const t=el();
  samples.push({t,mom:await p.evaluate(()=>window.__acc.snap(window.__dbg.tiger)),cub:await p.evaluate(()=>window.__dbg.cub?window.__acc.snap(window.__dbg.cub):null)});
  if(shotIdx<shotsAt.length&&t>=shotsAt[shotIdx]){
   await cam('tiger');await p.screenshot({path:path.join(OUT,tag+'-mom-'+shotsAt[shotIdx]+'s.png')});
   await cam('cub');await p.screenshot({path:path.join(OUT,tag+'-cub-'+shotsAt[shotIdx]+'s.png')});
   shotIdx++;
  }
  await p.waitForTimeout(500);
 }
 const perf=await p.evaluate(()=>({frames:window.__acc.frames,longFrames:window.__acc.longFrames}));
 const flipMom=samples.filter(s=>s.mom?.earBelowJaw).length;
 const flipCub=samples.filter(s=>s.cub?.earBelowJaw).length;
 const mappedMom=[...new Set(samples.map(s=>s.mom?.mapped))];
 const mappedCub=[...new Set(samples.map(s=>s.cub?.mapped))];
 const states=[...new Set(samples.map(s=>s.mom?.state+'/'+(s.mom?.hunt||'-')))];
 const verdict={
  mappedOk:mappedMom.every(x=>x>0)&&mappedCub.every(x=>x>0),
  noFlip:flipMom===0&&flipCub===0,
  fpsOk:perf.frames/secs>=30,
  noErrors:errs.filter(e=>!/404/.test(e)).length===0,
 };
 verdict.pass=Object.values(verdict).every(Boolean);
 const res={tag,url,secs,verdict,perf,avgFps:+(perf.frames/secs).toFixed(1),flipMom,flipCub,sampleCount:samples.length,mappedMom,mappedCub,states,boneNames,errs:[...new Set(errs)].slice(0,8),samples};
 fs.writeFileSync(path.join(OUT,tag+'-accept.json'),JSON.stringify(res,null,1));
 console.log(JSON.stringify({tag,verdict,avgFps:res.avgFps,longFrames:perf.longFrames,flipMom,flipCub,sampleCount:samples.length,mappedMom,mappedCub,states,errs:res.errs,shots:shotsAt.map(s=>tag+'-mom-'+s+'s.png')},null,1));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
