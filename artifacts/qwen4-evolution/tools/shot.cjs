// usage: node shot.cjs <url> <out.png> [waitMs] [clickSelector...]
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
(async()=>{
 const [url,out,wait='8000',...clicks]=process.argv.slice(2);
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--autoplay-policy=no-user-gesture-required']});
 const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push('pageerror: '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
 await p.goto(url,{waitUntil:'domcontentloaded'});
 for(const c of clicks){await p.waitForTimeout(800);await p.click(c).catch(e=>errs.push('click '+c+': '+e.message));}
 await p.waitForTimeout(+wait);await p.screenshot({path:out});
 console.log(JSON.stringify({url,out,errors:errs.slice(0,30)},null,1));await b.close();
})();
