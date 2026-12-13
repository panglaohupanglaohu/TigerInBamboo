const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 await p.goto('http://localhost:8931/frontend/tiger.html',{timeout:120000});await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});
 await p.waitForTimeout(8000);
 console.log(JSON.stringify(await p.evaluate(()=>{const d=window.__dbg;const t=d.tiger;const f=(arr)=>(arr||[]).map(x=>({vis:x.group?.visible,state:x.state,hasPos:!!x.pos}));
  const c=d.cub; const bones=[]; if(c) c.group.traverse(o=>{if(o.isBone||o.type==='Bone')bones.push(o.name)}); 
  const names=[]; if(c) c.group.traverse(o=>{names.push(o.type+':'+o.name)});
  return {dbgPheasants:f(d.pheasants),tigerPheasants:f(t.pheasants),cubBones:bones.slice(0,30),cubNodes:names.slice(0,40),keys:Object.keys(t).filter(k=>/pheas|prey|bird/i.test(k))};})));
 await b.close();})();
