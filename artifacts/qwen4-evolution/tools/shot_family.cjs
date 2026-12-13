const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const gen=process.argv[2]||'tiger-family-g1-mxjo27qw';
const S=__dirname+'/../shots/iter2/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(`http://localhost:8931/frontend/evo/${gen}/tiger.html?evoCompare=1`);
 await p.waitForFunction(()=>window.__dbg&&window.__dbg.tiger,{timeout:120000});
 await p.waitForTimeout(10000);
 const info=await p.evaluate(()=>{
  const d=window.__dbg;const c=d.cub||d.tigerCub||null;
  return {hasCub:!!c, cubScale:c?.group?.scale?.x, tigerScale:d.tiger?.group?.scale?.x, panel:(document.getElementById('agent-panel')||{}).innerText||'', cubLabel:(document.getElementById('cub-status')||document.querySelector('[data-cub]'))?.innerText||null, dist: (c&&d.tiger)?Math.hypot(c.group.position.x-d.tiger.group.position.x,c.group.position.z-d.tiger.group.position.z):null, dbgKeys:Object.keys(d)};
 });
 await p.evaluate(()=>document.querySelector('[data-preset=follow]')?.click());
 await p.waitForTimeout(7000);
 await p.screenshot({path:S+`fam-${gen}-follow.png`});
 await p.evaluate(()=>document.querySelector('[data-preset=panorama]')?.click());
 await p.waitForTimeout(3000);
 await p.mouse.move(720,450);for(let i=0;i<6;i++){await p.mouse.wheel(0,-180);await p.waitForTimeout(60);} 
 await p.waitForTimeout(2000);
 await p.screenshot({path:S+`fam-${gen}-frame.png`});
 console.log(JSON.stringify({info,errors:errs.filter(e=>!/404/.test(e)).slice(0,8)},null,1));
 await b.close();
})();
