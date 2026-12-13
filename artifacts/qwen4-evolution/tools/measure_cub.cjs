const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const url=process.argv[2]||'http://localhost:8931/frontend/tiger.html';
const tag=process.argv[3]||'base';
const S=__dirname+'/../shots/iter3/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(url);await p.waitForFunction(()=>window.__dbg?.cub,{timeout:120000});
 await p.evaluate(()=>document.querySelector('[data-preset=follow]')?.click());
 const samples=[];
 for(let i=0;i<12;i++){
  await p.waitForTimeout(1500);
  samples.push(await p.evaluate(({i})=>{const d=window.__dbg;const c=d.cub,t=d.tiger;
    return {t:i,dist:+c.group.position.distanceTo(t.group.position).toFixed(2),cubScale:+c.group.scale.x.toFixed(3),tigerScale:+t.group.scale.x.toFixed(3),label:document.getElementById('agent-cub')?.textContent||null};
  },{i}));
 }
 await p.screenshot({path:S+`${tag}-follow.png`});
 const dists=samples.map(s=>s.dist);const avg=dists.reduce((a,b)=>a+b,0)/dists.length;
 const under3=dists.filter(d=>d<=3).length;const under5=dists.filter(d=>d<5).length;
 console.log(JSON.stringify({url,tag,samples,avg:+avg.toFixed(2),under3_of_12:under3,under5_of_12:under5,max:Math.max(...dists),min:Math.min(...dists),errors:errs.filter(e=>!/404/.test(e)).slice(0,5)},null,1));
 await b.close();
})();
