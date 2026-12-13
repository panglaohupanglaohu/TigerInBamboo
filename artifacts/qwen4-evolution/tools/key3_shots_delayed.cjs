const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const fs=require('fs');const path=require('path');
const url=process.argv[2]||'http://localhost:8931/frontend/tiger.html';
const tag=process.argv[3]||'live-delayed';
const waitMs=Number(process.argv[4]||45000);
const OUT=path.join(__dirname,'../shots/model-integrity');fs.mkdirSync(OUT,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e.message||e)));
 await p.goto(url,{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.evaluate(()=>{const e=window.__dbg?.engine;if(e?._setWeather)e._setWeather('snow',{},'supervisor');});
 await p.waitForTimeout(waitMs);
 async function cam(mode,focus){await p.evaluate(({mode,focus})=>{const d=window.__dbg;const t=(focus==='cub'&&d.cub)?d.cub:d.tiger;const g=t.group;const px=g.position.x,py=g.position.y,pz=g.position.z;const q=g.quaternion;const fx=2*(q.x*q.z+q.w*q.y),fz=1-2*(q.x*q.x+q.y*q.y);const rx=1-2*(q.y*q.y+q.z*q.z),rz=2*(q.x*q.z-q.w*q.y);const fl=Math.hypot(fx,0,fz)||1,rl=Math.hypot(rx,0,rz)||1;const fX=fx/fl,fZ=fz/fl,rX=rx/rl,rZ=rz/rl;let ex,ey,ez;if(mode==='side'){ex=px+rX*7;ey=py+2.8;ez=pz+rZ*7;}else{ex=px;ey=py+14;ez=pz+0.01;}if(d.director)d.director.preset='panorama';d.controls.enabled=false;d.camera.position.set(ex,ey,ez);d.controls.target.set(px,py+0.8,pz);d.camera.lookAt(d.controls.target);},{mode,focus});await p.waitForTimeout(500);}
 async function force(kind){await p.evaluate((kind)=>{const t=window.__dbg.tiger;const g=t.group;const q=g.quaternion;const fx=2*(q.x*q.z+q.w*q.y),fz=1-2*(q.x*q.x+q.y*q.y);const fl=Math.hypot(fx,0,fz)||1;const fX=fx/fl,fZ=fz/fl;if(kind==='walk'){t.state='巡游';t._hunt=null;}else{const From=g.position.clone();const Leap=g.position.clone();Leap.x+=fX*10;Leap.z+=fZ*10;t._hunt={stage:'pounce',from:From,leapTo:Leap,t0:performance.now()/1000,dur:0.85,caught:false,prey:{state:'奔逃'}};t.state='飞扑';}},kind);await p.waitForTimeout(kind==='pounce'?500:700);}
 await force('walk');await cam('side','tiger');await p.screenshot({path:path.join(OUT,tag+'-key-walk-side.png')});
 await cam('side','cub');await p.screenshot({path:path.join(OUT,tag+'-key-cub-side.png')});
 await force('pounce');await cam('top','tiger');await p.screenshot({path:path.join(OUT,tag+'-key-pounce-top.png')});
 const dist=await p.evaluate(()=>{const d=window.__dbg;return d.cub?+d.cub.group.position.distanceTo(d.tiger.group.position).toFixed(2):null;});
 console.log(JSON.stringify({tag,url,waitMs,dist,errs:errs.filter(e=>!/404/.test(e)).slice(0,5)}));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
