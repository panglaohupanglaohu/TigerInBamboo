const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const gen=process.argv[2];const S=__dirname+'/../shots/iter2/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(`http://localhost:8931/frontend/evo/${gen}/tiger.html?evoCompare=1`);
 await p.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});await p.waitForTimeout(8000);
 await p.evaluate(()=>document.querySelector('[data-preset=follow]')?.click());await p.waitForTimeout(8000);
 await p.screenshot({path:S+'skin-g6-follow.png'});
 console.log(JSON.stringify({errors:errs.filter(e=>!/404/.test(e)).slice(0,5)}));await b.close();
})();
