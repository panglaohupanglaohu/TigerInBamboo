const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const S=__dirname+'/../shots/iter2/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const ctx=await b.newContext({viewport:{width:1440,height:900}});
 const t=await ctx.newPage();const errs=[];t.on('pageerror',e=>errs.push(e.message));
 await t.goto('http://localhost:8931/frontend/tiger.html');
 await t.waitForFunction(()=>window.__dbg?.tiger,{timeout:120000});await t.waitForTimeout(10000);
 const info=await t.evaluate(()=>{const d=window.__dbg;const c=d.cub;return{hasCub:!!c,cubScale:c?.group?.scale?.x,tigerScale:d.tiger?.group?.scale?.x,dist:c?Math.hypot(c.group.position.x-d.tiger.group.position.x,c.group.position.z-d.tiger.group.position.z):null};});
 await t.evaluate(()=>document.querySelector('[data-preset=follow]')?.click());await t.waitForTimeout(8000);
 await t.screenshot({path:S+'live-promoted-follow.png'});
 const p=await ctx.newPage();
 await p.goto('http://localhost:8931/frontend/engine.html#evolution');await p.waitForTimeout(4000);
 await p.click('#evo-assets [data-asset="tiger-family"]');await p.waitForTimeout(800);
 await p.locator('#evo-vision').screenshot({path:S+'live-vision.png'});
 await p.locator('#evoLive').screenshot({path:S+'live-pill.png'}).catch(()=>{});
 console.log(JSON.stringify({info,pill:await p.locator('#evoLive').innerText().catch(()=>null),errors:errs.filter(e=>!/404/.test(e)).slice(0,5)},null,1));
 await b.close();
})();
