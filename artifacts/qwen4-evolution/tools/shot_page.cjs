const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();
 await p.goto('http://localhost:8931/frontend/engine.html#evolution');await p.waitForTimeout(4000);
 await p.locator('#evo-vision').screenshot({path:__dirname+'/../shots/iter2/vision-fixed.png'});
 await p.locator('#evoLive').screenshot({path:__dirname+'/../shots/iter2/evoLive-base.png'}).catch(()=>{});
 await p.click('#evo-assets [data-asset="tiger-family"]');await p.waitForTimeout(800);
 await p.locator('#evo-issues').screenshot({path:__dirname+'/../shots/iter2/family-issue-card.png'});
 console.log('ok', await p.locator('#evoLive').innerText().catch(()=>'?'), (await p.locator('#evo-vision').innerText()).slice(0,200).replace(/\n/g,' | '));
 await b.close();
})();
