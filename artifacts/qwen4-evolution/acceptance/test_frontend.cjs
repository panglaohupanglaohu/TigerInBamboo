// 监工验收 S2：真实浏览器打开 engine.html#evolution（测试端口 8944，独立 EVOLUTION_DIR 副本）
const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const {spawn,execSync}=require('child_process');const fs=require('fs');
const REPO='/Users/panglaohu/Downloads/TigerInBamboo',PORT=8944,B=`http://127.0.0.1:${PORT}`,ED='/tmp/tib-evo-fe';
const SHOT=__dirname+'/../shots';
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
(async()=>{
 execSync(`rm -rf ${ED} && mkdir -p ${ED} && cp ${REPO}/evolution-lab/plan.json ${ED}/ && (cp -R ${REPO}/evolution-lab/generations ${ED}/ 2>/dev/null; cp ${REPO}/evolution-lab/scores.json ${ED}/ 2>/dev/null; true)`);
 const srv=spawn(process.execPath,['tools/static-server.mjs',String(PORT)],{cwd:REPO,env:{...process.env,EVOLUTION_DIR:ED}});let so='';srv.stdout.on('data',d=>so+=d);srv.stderr.on('data',d=>so+=d);
 await new Promise(r=>setTimeout(r,1500));
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
  const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))errs.push(m.text())});
  await p.goto(B+'/frontend/engine.html',{waitUntil:'domcontentloaded'});await p.waitForTimeout(1200);
  ok(await p.locator('#subnav [data-view=evolution]').count()===1,'subnav 有 Evolution 入口');
  ok(await p.locator('#view-engine').isVisible(),'默认显示 Interactive Engine 视图');
  ok(await p.evaluate(()=>!!(window.EvoBus&&window.EvoBus.on&&window.EvoBus.emit)),'window.EvoBus 在 engine 视图即已存在');
  await p.click('#subnav [data-view=evolution]');await p.waitForTimeout(2500);
  ok(await p.evaluate(()=>location.hash.includes('evolution')),'hash 路由 #evolution');
  ok(await p.locator('#view-evolution').isVisible()&&!(await p.locator('#view-engine').isVisible()),'切换后显示 Evolution 隐藏 Engine');
  ok((await p.locator('#evo-vision').innerText()).length>80,'#evo-vision 展示 Qwen4 vision');
  const na=await p.locator('#evo-assets [data-asset]').count();ok(na===9,'#evo-assets 9 个资产 (实际 '+na+')');
  await p.click('#evo-assets [data-asset="tiger-skin"]');await p.waitForTimeout(800);
  const ni=await p.locator('#evo-issues .evo-issue').count();ok(ni>=4,'tiger-skin 诊断卡 ≥4 (实际 '+ni+')');
  ok(await p.locator('#evo-issues [data-evolve]').count()===ni,'每张诊断卡有进化按钮');
  const it=await p.locator('#evo-issues').innerText();ok(/材质|配色|骨骼|模型/.test(it),'诊断卡显示中文维度');
  for(const id of ['evo-job','evo-lineage','evo-compare','evo-diff','evo-actions','evo-score','evo-ie','evoStageA','evoStageB','evoLoadCompare','evoPromote','evoRollback'])ok(await p.locator('#'+id).count()===1,'存在 #'+id);
  ok(await p.locator('[data-sync-preset=follow]').count()>=1,'有同步随虎机位按钮');
  // IE→Evolution：模拟一条 IE state
  await p.evaluate(()=>window.EvoBus.emit('ie:state',{t:5,clock:'06:30',shichen:'卯时',phase:'黎明',weather:{label:'雪'},actors:{tiger:'巡游',tigerPrey:'rest',mother:'驻足'},needs:{tiger:{value:.5,text:'半饱'},mother:{value:.6,text:'半饱'}},brain:{model:'qwen4'},log:[{id:1,clock:'06:30',src:'engine',text:'测试事件志-XYZ'}]}));
  await p.waitForTimeout(600);
  ok((await p.locator('#evo-ie').innerText()).includes('测试事件志-XYZ'),'IE 状态经 EvoBus 显示在 #evo-ie');
  const ln=await p.locator('#evo-lineage [data-gen]').count();
  if(ln>0){await p.locator('#evo-lineage [data-gen]').first().click();await p.waitForTimeout(1500);ok((await p.locator('#evo-diff').innerText()).length>50,'选中世代后 diff 有内容');}
  await p.screenshot({path:SHOT+'/s2-evolution.png',fullPage:true});
  await p.click('#subnav [data-view=engine]');await p.waitForTimeout(500);ok(await p.locator('#view-engine').isVisible(),'可切回 Engine');
  ok(errs.length===0,'无 pageerror/console error: '+errs.slice(0,5).join(' | '));
 }catch(e){fails.push(String(e));console.log('FAIL 异常',e.stack);}
 finally{await b.close();srv.kill();}
 if(fails.length){console.log('server:',so.slice(-1200));console.log(fails.length+' 项失败');process.exit(1);}console.log('ALL PASS');
})();
