const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8931/frontend/tiger.html',{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.evaluate(()=>{const e=window.__dbg?.engine;if(e?._setWeather)e._setWeather('snow',{},'supervisor');});
 await p.waitForTimeout(20000);
 for(let i=1;i<=4;i++){
  const r0=await p.evaluate(()=>{const t=window.__dbg.tiger;const src=(t.pheasants&&t.pheasants.length)?t.pheasants:(window.__dbg.pheasants||[]);const ps=src.filter(x=>x.group.visible&&x.state!=='被获');if(!ps.length)return {ok:'none'};const gp=t.group.position;ps.sort((a,b)=>a.pos.distanceTo(gp)-b.pos.distanceTo(gp));const before={state:t.state,hunt:t._hunt?.stage||null,armed:t.huntArmed};t.huntArmed=true;t._huntCd=0;const armed0=t.huntArmed;t._hunt=t._beginPounce(ps[0],gp,t.config.hunt??{});const ret=t._hunt;return {d:+ps[0].pos.distanceTo(gp).toFixed(1),before,retType:typeof ret,after:{state:t.state,hunt:t._hunt?.stage||null,dur:t._hunt?.dur}};});
  const trace=[];
  for(let k=0;k<16;k++){await p.waitForTimeout(400);trace.push(await p.evaluate(()=>{const d=window.__dbg;const t=d.tiger;return (t._hunt?.stage||'-')+'/'+t.state+(d.cub?'/'+d.cub.group.position.distanceTo(t.group.position).toFixed(1):'');}));}
  console.log(i,JSON.stringify(r0),trace.join(' '));
 }
 console.log('errs',errs);
 await b.close();})();
