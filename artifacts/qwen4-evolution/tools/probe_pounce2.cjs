const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8931/frontend/tiger.html',{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.evaluate(()=>{const e=window.__dbg?.engine;if(e?._setWeather)e._setWeather('snow',{},'supervisor');});
 const t0=Date.now(); const seen=[];
 // observe natural hunt stages for 60s
 for(let k=0;k<60;k++){const s=await p.evaluate(()=>{const t=window.__dbg.tiger;const src=(t.pheasants&&t.pheasants.length)?t.pheasants:(window.__dbg.pheasants||[]);return (t._hunt?.stage||'-')+'/'+t.state+'/armed='+t.huntArmed+'/avail='+src.filter(x=>x.group.visible&&x.state!=='被获').length;});seen.push(s);await p.waitForTimeout(1000);}
 console.log('natural:',seen.join(' '));
 for(let i=1;i<=4;i++){
  let tries=0;let r0;
  while(tries<40){r0=await p.evaluate(()=>{const t=window.__dbg.tiger;const src=(t.pheasants&&t.pheasants.length)?t.pheasants:(window.__dbg.pheasants||[]);const ps=src.filter(x=>x.group.visible&&x.state!=='被获');if(!ps.length)return {ok:'none',hunt:t._hunt?.stage||null,state:t.state};const gp=t.group.position;ps.sort((a,b)=>a.pos.distanceTo(gp)-b.pos.distanceTo(gp));const before={state:t.state,hunt:t._hunt?.stage||null,armed:t.huntArmed};t.huntArmed=true;t._huntCd=0;t._hunt=t._beginPounce(ps[0],gp,t.config.hunt??{});return {d:+ps[0].pos.distanceTo(gp).toFixed(1),before,after:{state:t.state,hunt:t._hunt?.stage||null}};});
   if(r0.ok!=='none')break;tries++;await p.waitForTimeout(1000);}
  const trace=[];
  for(let k=0;k<20;k++){await p.waitForTimeout(300);trace.push(await p.evaluate(()=>{const d=window.__dbg;const t=d.tiger;return (t._hunt?.stage||'-')+'/'+t.state+'/a='+(t.huntArmed?1:0)+(d.cub?'/'+d.cub.group.position.distanceTo(t.group.position).toFixed(1):'');}));}
  console.log(i,'tries',tries,JSON.stringify(r0),trace.join(' '));
  await p.waitForTimeout(4000);
 }
 console.log('errs',errs);
 await b.close();})();
