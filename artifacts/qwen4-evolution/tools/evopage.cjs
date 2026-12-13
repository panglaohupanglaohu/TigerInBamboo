// node evopage.cjs <tag> [asset] [gen] : Evolution 页面整页 + 分区截图，并检查报错
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const [tag,asset='tiger-skin',gen]=process.argv.slice(2);const S=__dirname+'/../shots/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const ctx=await b.newContext({viewport:{width:1440,height:1000}});const errs=[];
 const p=await ctx.newPage();p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
 // 同时打开正式画境，验证 IE→Evolution 联动
 const t=await ctx.newPage();t.on('pageerror',e=>errs.push('tiger pageerror '+e.message));
 await t.goto('http://localhost:8931/frontend/tiger.html');
 await p.goto('http://localhost:8931/frontend/engine.html#evolution');await p.waitForTimeout(12000);
 await p.click(`#evo-assets [data-asset="${asset}"]`);await p.waitForTimeout(1000);
 if(gen){await p.click(`#evo-lineage [data-gen="${gen}"]`).catch(e=>errs.push('gen '+e.message));await p.waitForTimeout(2000);}
 await p.screenshot({path:S+tag+'-full.png',fullPage:true});
 for(const id of ['evo-vision','evo-issues','evo-job','evo-lineage','evo-diff','evo-score','evo-ie']) await p.locator('#'+id).screenshot({path:S+`${tag}-${id}.png`}).catch(e=>errs.push(id+' '+e.message));
 const ie=await p.locator('#evo-ie').innerText();
 await p.click('#subnav [data-view=engine]');await p.waitForTimeout(1500);await p.screenshot({path:S+tag+'-engine-view.png'});
 console.log(JSON.stringify({ieText:ie.slice(0,600),errors:errs.filter(e=>!/404/.test(e)).slice(0,10),n404:errs.filter(e=>/404/.test(e)).length},null,1));await b.close();
})();
