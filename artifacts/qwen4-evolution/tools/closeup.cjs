const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const [gen,tag]=process.argv.slice(2);const S=__dirname+'/../shots/';
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const res={};
 for(const [side,id] of [['before','base'],['after',gen]]){
  const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();const errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))errs.push(m.text().slice(0,300))});
  await p.goto(`http://localhost:8931/frontend/evo/${id}/tiger.html`);await p.waitForTimeout(14000);
  await p.evaluate(()=>document.querySelector('[data-preset=follow]').click());await p.waitForTimeout(8000);
  // 找到老虎在屏幕上的位置：没有全局句柄时，用画布中心附近滚轮拉近
  await p.mouse.move(640,400);
  await p.waitForTimeout(4000);await p.screenshot({path:S+`${tag}-${side}-closeup.png`});
  res[side]={errors:errs.slice(0,6)};await p.context().close();
 }
 console.log(JSON.stringify(res));await b.close();
})();
