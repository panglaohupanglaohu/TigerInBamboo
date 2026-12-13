// node ui_evolve.cjs <assetId> <issueId> <tag>
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const [asset,issue,tag]=process.argv.slice(2);const S=__dirname+'/../shots/iter2/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();const errs=[];
 p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
 p.on('dialog',d=>d.accept());
 await p.goto('http://localhost:8931/frontend/engine.html#evolution');await p.waitForTimeout(3500);
 await p.click(`#evo-assets [data-asset="${asset}"]`);await p.waitForTimeout(1000);
 const btn=p.locator(`[data-evolve="${issue}"]`);
 await btn.first().scrollIntoViewIfNeeded();await btn.first().click();
 await p.waitForTimeout(3000);
 await p.locator('#evo-job').screenshot({path:S+tag+'-job-start.png'}).catch(()=>{});
 const t0=Date.now();let txt='';
 while(Date.now()-t0<25*60e3){txt=await p.locator('#evo-job').innerText();if(/\bdone\b|\bfailed\b|完成|失败/.test(txt))break;await p.waitForTimeout(5000);}
 await p.waitForTimeout(2500);
 await p.screenshot({path:S+tag+'-evolution-page.png',fullPage:true,timeout:20000}).catch(()=>{});
 // 若成功，加载对比
 const gen=await p.locator('#evo-lineage [data-gen]').evaluateAll(els=>{
   const ids=els.map(e=>e.getAttribute('data-gen')).filter(Boolean);
   return ids.find(id=>id.includes(asset.split('-')[0])||id.includes('family')||id.includes('tiger'))||ids[0];
 });
 console.log(JSON.stringify({elapsed_s:Math.round((Date.now()-t0)/1000),job:txt.slice(0,2000),errors:errs.filter(e=>!/404/.test(e)).slice(0,8),pickedGen:gen},null,1));
 await b.close();
})();
