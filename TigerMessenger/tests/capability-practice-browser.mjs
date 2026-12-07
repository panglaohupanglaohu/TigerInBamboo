// r63 实践检验：能力树里的每个可执行能力（capability-maturity.json 去重全集），都在系统工坊里真跑一次。
//   打开 pipeline.html#scene → 等游戏连上 → 对每个能力调用 window.__tmPractice(id,{hold:true})：
//   走「＋ 加入管线」同一条路由（跨层切工坊 / 自动切场景 / 等子管线挂载）→ 单独执行（改造 Worker + 验证 Worker + 实景预览）
//   → 预览时截游戏画面当作「重构效果」截图 → 放弃候选，场景回原样。
//   结果写 src/scene-authoring/catalog/learning-practice.json（再跑 tools/refactor/build-learning-pipeline.mjs 合进学习管线模型），
//   截图写 artifacts/capability-practice/<id>.jpg，过程写 artifacts/capability-practice/run-*/report.json。
// 运行：cd TigerMessenger && $NODE tests/capability-practice-browser.mjs [--base http://127.0.0.1:8799] [--only id1,id2 | --missing] [--per 150]
//   需要一个提供仓库根目录的静态服务（默认 8799）。整轮约 1–2 小时；--only 用于复跑失败项（只覆盖这些 id 的结果）。
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const here=path.dirname(fileURLToPath(import.meta.url)),tm=path.resolve(here,'..');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;};
const BASE=arg('--base','http://127.0.0.1:8799'),PER=Number(arg('--per',150))*1000,only=arg('--only','')?.split(',').filter(Boolean);
const catalog=path.join(tm,'src/scene-authoring/catalog'),shots=path.join(tm,'artifacts/capability-practice');
const out=path.join(shots,'run-'+Date.now());fs.mkdirSync(out,{recursive:true});
const maturity=JSON.parse(fs.readFileSync(path.join(catalog,'capability-maturity.json'),'utf8'));
const prevPath=path.join(catalog,'learning-practice.json'),prev=fs.existsSync(prevPath)?JSON.parse(fs.readFileSync(prevPath,'utf8')):{results:{}};
// --missing：只跑成熟度目录里还没有实践结果的能力（目录扩容后补跑），结果与旧结果合并
if(process.argv.includes('--missing'))only.push(...maturity.rows.map(r=>r.id).filter(id=>!prev.results[id]));
const ids=maturity.rows.map(r=>r.id).filter(id=>!only.length||only.includes(id));
const report={base:BASE,started:new Date().toISOString(),ids:ids.length,results:{},errors:[]};
const save=()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));
  const results={...(only.length?prev.results:{}),...report.results};
  fs.writeFileSync(prevPath,JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),runner:'TigerMessenger/tests/capability-practice-browser.mjs',
    note:'系统工坊真实执行：同一条加入路由 + 单独执行（改造 Worker 生成候选、验证 Worker 验证、实景预览）后放弃候选。pass=验证不是 fail 且本步没有报错。',
    total:Object.keys(results).length,pass:Object.values(results).filter(r=>r.pass).length,results},null,1)+'\n');};
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let ctx,page;
async function open(){
  if(ctx)await ctx.close().catch(()=>{});
  ctx=await browser.newContext({viewport:{width:1600,height:1000}});page=await ctx.newPage();
  page.on('pageerror',e=>report.errors.push('pageerror: '+e.message.slice(0,200)));
  await page.goto(BASE+'/TigerMessenger/pipeline.html#scene');
  await page.waitForFunction(()=>window.__tmPracticeReady?.(),{},{timeout:240000});
  await page.waitForTimeout(3000);
}
const timeout=(ms,id)=>new Promise(r=>setTimeout(()=>r({id,pass:false,detail:'超时：'+ms/1000+' 秒内没有执行完',stage:'timeout'}),ms));
try{
  await open();
  for(const [i,id] of ids.entries()){
    let r;
    // 崩溃 / 超时：重开页面后再试一次（headless 软渲染偶发 GPU 进程崩溃，不算能力失败）
    for(let attempt=0;attempt<2;attempt++){
      try{r=await Promise.race([page.evaluate(id=>window.__tmPractice(id,{hold:true}),id),timeout(PER,id)]);}
      catch(e){r={id,pass:false,detail:'页面异常：'+e.message.slice(0,200),stage:'crash'};}
      if(!['timeout','crash'].includes(r.stage))break;
      r.attempts=attempt+1;try{await open();}catch(e){report.errors.push('reopen: '+e.message);}
    }
    if(r.pass){const game=page.locator('#game');try{await page.waitForTimeout(1200);await game.screenshot({path:path.join(shots,id+'.jpg'),type:'jpeg',quality:70,timeout:15000});r.shot='TigerMessenger/artifacts/capability-practice/'+id+'.jpg';}catch(e){r.shotError=e.message.slice(0,120);}}
    try{await page.evaluate(()=>window.__tmPracticeRelease?.());}catch{}
    r.at=new Date().toISOString();report.results[id]=r;save();
    console.log(`${i+1}/${ids.length} ${r.pass?'✓':'✗'} ${id} ${r.ms??''}ms ${r.detail}`);
  }
}catch(e){report.failure=e.message;}
report.finished=new Date().toISOString();save();
const vals=Object.values(report.results);
console.log(JSON.stringify({total:vals.length,pass:vals.filter(r=>r.pass).length,fail:vals.filter(r=>!r.pass).map(r=>r.id),out},null,1));
await browser.close();process.exit(report.failure?1:0);
