const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const {spawn,execSync}=require('child_process');const fs=require('fs');
const REPO='/Users/panglaohu/Downloads/TigerInBamboo',PORT=8945,B=`http://127.0.0.1:${PORT}`,ED='/tmp/tib-evo-s3';
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
(async()=>{
 execSync(`rm -rf ${ED} && mkdir -p ${ED} && cp ${REPO}/evolution-lab/plan.json ${ED}/ && cp -R ${REPO}/evolution-lab/generations ${ED}/ && cp ${REPO}/evolution-lab/scores.json ${ED}/ 2>/dev/null; true`);
 // 确保 g4 meta 有 rolledBack
 const g4=`${ED}/generations/tiger-skin-g4-mxj9rhfu/meta.json`;
 if(fs.existsSync(g4)){const j=JSON.parse(fs.readFileSync(g4,'utf8'));j.promoted=j.promoted||{at:'x',backupDir:'y'};j.rolledBack={at:'z'};fs.writeFileSync(g4,JSON.stringify(j,null,2));}
 const srv=spawn(process.execPath,['tools/static-server.mjs',String(PORT)],{cwd:REPO,env:{...process.env,EVOLUTION_DIR:ED}});
 await new Promise(r=>setTimeout(r,1500));
 const st=await (await fetch(B+'/api/evolution/state')).json();
 ok(!(st.live||[]).some(x=>x.genId==='tiger-skin-g4-mxj9rhfu'),'live 不含已回滚的 g4 (live='+JSON.stringify(st.live)+')');
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
  const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(B+'/frontend/engine.html#evolution');await p.waitForTimeout(3500);
  const vision=await p.locator('#evo-vision').innerText();
  ok(!/fitness\s*[—\-–]/.test(vision),'vision 不再显示 fitness —');
  ok(!/\[object Object\]/.test(vision),'vision 不再显示 [object Object]');
  ok(/剪影|轮廓|材质|骨骼|步态|习性/.test(vision),'维度 fitness 判据文字可见');
  ok(/进化回路|API|覆盖|回滚|闸门/.test(vision),'机制摘要可读');
  await p.click('#evo-assets [data-asset="tiger-skin"]');await p.waitForTimeout(600);
  const done=await p.locator('#evo-lineage [data-gen]').evaluateAll(els=>els.map(e=>e.getAttribute('data-gen')).find(id=>id&&id.includes('g4')));
  if(done){await p.click(`#evo-lineage [data-gen="${done}"]`);await p.waitForTimeout(2000);}
  const job=await p.locator('#evo-job').innerText();
  // 若无 attempts 则跳过；有则不应全是「耗时 —」当 latency 存在
  const h=await p.locator('.evo-stage').first().evaluate(el=>getComputedStyle(el).height);
  ok(parseFloat(h)>=560,'对比 iframe 高度 ≥560 (实际 '+h+')');
  await p.click('#evoLoadCompare');await p.waitForTimeout(500);
  const src=await p.locator('#evoStageB').getAttribute('src');
  ok(/evoCompare=1/.test(src||''),'候选 iframe URL 含 evoCompare=1 (src='+src+')');
  // stageLink 在对比页隐藏 HUD
  const t=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
  await t.goto(B+'/frontend/evo/base/tiger.html?evoCompare=1');await t.waitForTimeout(8000);
  const hid=await t.evaluate(()=>{
    const ids=['ie-hud','agent-panel','hud'];
    return Object.fromEntries(ids.map(id=>{const el=document.getElementById(id);return [id,!el||el.hidden||getComputedStyle(el).display==='none'];}));
  });
  ok(hid['ie-hud']&&hid['agent-panel'],'evoCompare 隐藏 ie-hud 与 agent-panel '+JSON.stringify(hid));
  ok(errs.length===0,'无 pageerror '+errs.slice(0,3).join('|'));
  try{await p.screenshot({path:REPO+'/artifacts/qwen4-evolution/shots/iter2/s3-evolution.png',fullPage:true,timeout:15000});}
  catch(e){console.log('WARN screenshot skipped',e.message);await p.screenshot({path:REPO+'/artifacts/qwen4-evolution/shots/iter2/s3-evolution.png',timeout:10000}).catch(()=>{});}
 }catch(e){fails.push(String(e));console.log(e.stack);}
 finally{await b.close();srv.kill();}
 if(fails.length){console.log(fails.length+' 项失败');process.exit(1);}console.log('ALL PASS');
})();
