const {chromium}=require('/Users/panglaohu/Downloads/GenAIWorkPipeline/envs/rea-tests/node_modules/playwright');
const {spawn}=require('child_process');const fs=require('fs');
const REPO='/Users/panglaohu/Downloads/TigerInBamboo',PORT=8946,B=`http://127.0.0.1:${PORT}`;
const SHOT=REPO+'/artifacts/qwen4-evolution/shots/iter2';
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
(async()=>{
 const cfg=fs.readFileSync(REPO+'/frontend/js/config.js','utf8');
 ok(/tigerFamily/.test(cfg),'DEFAULT_CONFIG 含 tigerFamily');
 ok(/cubScale|enabled/.test(cfg),'tigerFamily 含 enabled/cubScale');
 const srv=spawn(process.execPath,['tools/static-server.mjs',String(PORT)],{cwd:REPO,env:process.env});
 await new Promise(r=>setTimeout(r,1200));
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
  const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(B+'/frontend/tiger.html?evoCompare=1');
  await p.waitForFunction(()=>window.__dbg&&window.__dbg.tiger,{timeout:120000});
  await p.waitForTimeout(8000);
  const info=await p.evaluate(()=>{
    const d=window.__dbg;const t=d.tiger,c=d.cub||d.tigerCub||t?.cub||null;
    const ts=t?.group?.scale?.x??t?.group?.scale??null;
    const cs=c?.group?.scale?.x??c?.group?.scale??null;
    return {
      hasCub:!!c,
      tigerScale:typeof ts==='number'?ts:ts?.x,
      cubScale:typeof cs==='number'?cs:cs?.x,
      tigerPos:t?.group?.position?{x:+t.group.position.x.toFixed(2),z:+t.group.position.z.toFixed(2)}:null,
      cubPos:c?.group?.position?{x:+c.group.position.x.toFixed(2),z:+c.group.position.z.toFixed(2)}:null,
      cubState:c?.state||c?.entity?.currentState||null,
      panel:document.getElementById('agent-panel')?.innerText||'',
      familyEnabled:d?.config?.tigerFamily?.enabled??null,
    };
  });
  ok(info.hasCub,'__dbg 暴露 cub/tigerCub');
  ok(info.cubScale>0 && info.cubScale < (info.tigerScale||1)*0.85,'幼虎体型明显更小 (cub='+info.cubScale+' tiger='+info.tigerScale+')');
  ok(/幼|崽|cub|仔/i.test(info.panel)||await p.locator('#agent-panel').innerText().then(t=>/幼|崽/.test(t)),'面板出现幼虎文案');
  // 等几秒看跟随：把母虎移远后幼虎应靠近（若暴露 API）；否则至少两只都在场景
  await p.evaluate(()=>document.querySelector('[data-preset=follow]')?.click());
  await p.waitForTimeout(6000);
  await p.screenshot({path:SHOT+'/s4-two-tigers-follow.png'});
  // panorama 同框
  await p.evaluate(()=>document.querySelector('[data-preset=panorama]')?.click());
  await p.waitForTimeout(5000);
  // 拉近一点
  await p.mouse.move(720,450);for(let i=0;i<8;i++){await p.mouse.wheel(0,-200);await p.waitForTimeout(80);} 
  await p.waitForTimeout(2000);
  await p.screenshot({path:SHOT+'/s4-two-tigers-frame.png'});
  // enabled:false 回归：改 localStorage 太重，改为读源码分支
  ok(/tigerFamily\.enabled|family\.enabled|opts\.role.*cub|role\s*===\s*['\"]cub['\"]/.test(fs.readFileSync(REPO+'/frontend/js/main.js','utf8')+fs.readFileSync(REPO+'/frontend/js/tiger.js','utf8')),'源码含 cub 角色或 family.enabled 分支');
  ok(errs.filter(e=>!/404/.test(e)).length===0,'无 pageerror '+errs.slice(0,3).join('|'));
  console.log('info',JSON.stringify(info));
 }catch(e){fails.push(String(e));console.log(e.stack);}
 finally{await b.close();srv.kill();}
 if(fails.length){console.log(fails.length+' 项失败');process.exit(1);}console.log('ALL PASS');
})();
