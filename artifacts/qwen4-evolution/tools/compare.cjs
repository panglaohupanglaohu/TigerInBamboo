// node compare.cjs <genId> <tag> : 1) 独立页 base vs gen 随虎视角截图  2) Evolution 页并排对比 + diff 截图
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const [gen,tag,parent='base']=process.argv.slice(2);const S=__dirname+'/../shots/';const B='http://localhost:8931/frontend/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const out={};
 for(const [side,id] of [['before',parent],['after',gen]]){
  const ctx=await b.newContext({viewport:{width:1280,height:800}});const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))errs.push('console '+m.text());if(/tiger|V3|evo/i.test(m.text())&&m.type()==='warning')errs.push('warn '+m.text())});
  await p.goto(B+`evo/${id}/tiger.html`);await p.waitForTimeout(15000);
  await p.click('[data-preset=follow]').catch(e=>errs.push('click '+e.message));await p.waitForTimeout(9000);
  await p.screenshot({path:S+`${tag}-${side}-follow.png`});
  out[side]={id,errors:errs.slice(0,8)};await ctx.close();
 }
 const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();const errs=[];
 p.on('pageerror',e=>errs.push('pageerror '+e.message));
 await p.goto(B+'engine.html#evolution');await p.waitForTimeout(2500);
 await p.click(`#evo-lineage [data-gen="${gen}"]`).catch(e=>errs.push('lineage '+e.message));await p.waitForTimeout(2000);
 await p.locator('#evo-diff').screenshot({path:S+`${tag}-diff.png`}).catch(e=>errs.push('diffshot '+e.message));
 await p.click('#evoLoadCompare').catch(e=>errs.push('load '+e.message));await p.waitForTimeout(25000);
 await p.click('[data-sync-preset=follow]').catch(e=>errs.push('sync '+e.message));await p.waitForTimeout(10000);
 await p.locator('#evo-compare').screenshot({path:S+`${tag}-compare.png`}).catch(e=>errs.push('cmpshot '+e.message));
 out.page={errors:errs,srcA:await p.locator('#evoStageA').getAttribute('src'),srcB:await p.locator('#evoStageB').getAttribute('src')};
 console.log(JSON.stringify(out,null,1));await b.close();
})();
