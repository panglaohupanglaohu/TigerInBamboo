// r63 学习管线主视图：视频 → 初学 REACode → 重构能力 → 能力树 的四列连线、双向追溯、逐个视频、重构能力卡片；计数与 catalog/learning-pipeline.json 同源。
// r64 默认全景：不聚焦，285 个视频全部显示（分组折叠），Sankey 汇总流 + 四段全通 / 缺口清单；点节点进聚焦，「显示全部」回全景。
// 运行：cd 仓库根 && node TigerMessenger/tests/learning-flow-browser.mjs [--base http://127.0.0.1:8799]
// 只读：不保存配方、不执行能力（执行按钮只核对存在且可点）。
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;},BASE=arg('--base','http://127.0.0.1:8799');
const model=JSON.parse(fs.readFileSync(new URL('../src/scene-authoring/catalog/learning-pipeline.json',import.meta.url),'utf8')),C=model.counts;
const out=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../artifacts/learning-flow/run-'+Date.now());fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});const report={errors:[],out,steps:{}};
let failed=0;const check=async(name,fn)=>{try{await fn();report.steps[name]='ok';console.log('✓',name);}catch(e){failed++;report.steps[name]=e.message;console.log('✗',name,e.message);}};
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000}});page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto(BASE+'/TigerMessenger/pipeline.html#learning');await page.waitForSelector('.lf .lf-node',{state:'attached',timeout:120000});
 await check('默认全景：不聚焦，全部视频节点 + Sankey + 全通 / 缺口',async()=>{
  const W=page.locator('#learning-workshop');assert.equal(await W.getAttribute('data-learning-stage'),'flow');assert.equal(await W.getAttribute('data-learning-view'),'flow');
  assert.deepEqual(await page.locator('.learning-tabs button').allInnerTexts().then(t=>t.map(s=>s.replace(/^[◎①②③④]\s*/,'').trim())),['学习管线','视频来源','初学 REACode','重构能力','能力树']);
  assert.equal(await page.locator('.lf-stage').count(),4);assert.equal(await page.locator('.lf-col').count(),4);
  assert.equal(await page.locator('.lf').getAttribute('data-focus'),'');assert.match(page.url(),/learningFocus=all/);
  assert.equal(await page.locator('.lf-col[data-col="video"] .lf-node').count(),C.videos,'全景要显示全部视频');
  assert.equal(+await page.locator('.lf').getAttribute('data-videos'),C.videos);
  assert.equal(await page.locator('.lf-col[data-col="rebuild"] .lf-node').count(),C.rebuilt);
  assert.equal(await page.locator('.lf-col[data-col="tree"] .lf-cap').count(),C.capabilities);
  assert.equal(await page.locator('.lf-col[data-col="study"] .lf-round').count(),C.rounds);
  assert.equal(await page.locator('.lf-col[data-col="study"] .lf-file').count(),C.reacodeFilesLinked);
  assert.equal(await page.locator('.lf-more').count(),0,'不应再有截断提示');
  const chips=Object.fromEntries(await page.locator('.lf-chip').evaluateAll(ns=>ns.map(n=>[n.dataset.metric,+n.querySelector('b').textContent])));
  // P4：缺口清单不再含判不适用（video-triage.json na），另列一栏；三栏合计 = 原口径
  assert.deepEqual(chips,{full:C.videosFullChain,partial:C.videosRebuiltPartial,notRebuilt:C.gapNotRebuilt,noCap:C.gapNoCap,na:C.videosNA});
  assert.equal(await page.locator('.lf-gaps[data-role="no-cap"] li').count(),C.gapNoCap);
  assert.equal(await page.locator('.lf-gaps[data-role="not-rebuilt"] li').count(),C.gapNotRebuilt);
  assert.equal(await page.locator('.lf-gaps[data-role="na"] li').count(),C.videosNA);
  const sk=await page.locator('.lf-sankey .lf-sk-node').evaluateAll(ns=>ns.map(n=>[n.dataset.node,+n.dataset.n]));
  for(const col of ['video','phase','study','rebuild','tree'])assert.equal(sk.filter(([k])=>k.startsWith(col+':')).reduce((a,[,n])=>a+n,0),C.videos,'Sankey '+col+' 列合计');
  assert.equal(Object.fromEntries(sk)['phase:still']||0,C.stillMotion.videos.still);assert.equal(Object.fromEntries(sk)['phase:motion']||0,C.stillMotion.videos.motion);
  assert.equal(Object.fromEntries(sk)['tree:none'],C.videosNoCap);
  assert.ok(await page.locator('.lf-sankey .lf-sk-flow').count()>=10,'Sankey 流太少');
  await page.screenshot({path:path.join(out,'flow-panorama.png')});await page.screenshot({path:path.join(out,'flow-panorama-full.png'),fullPage:true});
 });
 await check('先静后动：静 / 动筛选、能力线内静在动前、Sankey 按静动着色',async()=>{
  const SM=C.stillMotion,V=model.videos;
  assert.match(await page.locator('.lf-stillmotion [data-sm="files"]').innerText(),new RegExp('静层 '+SM.reacodeFiles.still+' · 动层 '+SM.reacodeFiles.motion+' · 静动混合 '+SM.reacodeFiles.mixed));
  const caps=new Map(model.caps.map(c=>[c.id,c]));
  const order=await page.locator('.lf-col[data-col="tree"] .lf-cap').evaluateAll(ns=>ns.map(n=>[n.dataset.node.slice(4),n.dataset.phase]));
  assert.equal(order.length,C.capabilities);for(const [id,ph] of order)assert.equal(ph,caps.get(id).phase,id);
  for(const l of model.lines){const ph=order.filter(([id])=>caps.get(id).line===l.id).map(([,p])=>p),m=ph.indexOf('motion');if(m>=0)assert.ok(!ph.slice(m).includes('still'),l.id+' 静没排在动前面');}
  for(const [ph,want] of [['still',V.filter(v=>v.phase==='still'||v.phase==='both').length],['motion',V.filter(v=>v.phase==='motion'||v.phase==='both').length]]){
   await page.locator(`.lf-phasebar [data-phase="${ph}"]`).click();await page.waitForFunction(ph=>document.querySelector('.lf')?.dataset.phase===ph,ph);
   assert.equal(await page.locator('.lf-col[data-col="video"] .lf-node').count(),want,ph+' 视频数');
   assert.equal(await page.locator('.lf-col[data-col="tree"] .lf-cap').count(),SM.caps[ph],ph+' 能力数');
   assert.ok(await page.locator('.lf-sankey .lf-sk-flow.dim').count()>0,ph+' 没淡化另一层的流');
   assert.match(page.url(),new RegExp('learningPhase='+ph));
   await page.screenshot({path:path.join(out,'flow-panorama-'+ph+'.png')});
  }
  await page.locator('.lf-phasebar [data-phase="all"]').click();await page.waitForFunction(()=>document.querySelector('.lf')?.dataset.phase==='all');
  assert.equal(await page.locator('.lf-col[data-col="video"] .lf-node').count(),C.videos);
 });
 await check('全景分组：按能力线 / 学习轮次切换，视频总数不变',async()=>{
  for(const g of ['line','round','branch']){
   await page.locator(`.lf-groupbar [data-group="${g}"]`).click();await page.waitForFunction(g=>document.querySelector('.lf')?.dataset.group===g,g);
   assert.equal(await page.locator('.lf-col[data-col="video"] .lf-node').count(),C.videos,g);
   assert.ok(await page.locator('.lf-col[data-col="video"] details.lf-group').count()>1,g+' 没分组');
  }
  assert.ok(await page.locator('.lf-col[data-col="video"] details.lf-group[data-group="none"]').count(),'缺「未进能力树」组');
 });
 await check('点视频进入聚焦（有连线），显示全部回全景',async()=>{
  const v=model.videos.find(x=>x.full);await page.locator(`.lf-col[data-col="video"] [data-node="video:${v.id}"]`).click();
  await page.waitForFunction(id=>document.querySelector('.lf')?.dataset.focus==='video:'+id,v.id);
  await page.waitForFunction(()=>+document.querySelector('.lf')?.dataset.edges>0,{},{timeout:10000});
  for(const col of ['video','study','rebuild','tree'])assert.ok(await page.locator(`.lf-col[data-col="${col}"] .lf-node`).count()>0,col+' 列为空');
  await page.screenshot({path:path.join(out,'flow-focus.png')});
  await page.locator('#learning-workshop button',{hasText:'显示全部'}).click();await page.waitForFunction(()=>document.querySelector('.lf')?.dataset.focus==='');
  assert.equal(await page.locator('.lf-col[data-col="video"] .lf-node').count(),C.videos);
 });
 await check('计数同源：顶栏六个数字 = model.counts',async()=>{
  const m=Object.fromEntries(await page.locator('.learning-metric').evaluateAll(ns=>ns.map(n=>[n.dataset.metric,+n.querySelector('b').textContent])));
  assert.deepEqual(m,{sources:C.videos,original:C.reacodeFiles,rounds:C.rounds,rebuilt:C.rebuilt,lines:C.lines,executables:C.capabilities});
  assert.equal(+await page.locator('.learning-practice-total').getAttribute('data-total'),C.capabilities);
  const stageText=await page.locator('.lf-stage[data-stage="tree"]').innerText();assert.ok(stageText.includes(C.capabilities+' 个可执行能力'));
 });
 await check('反向追溯：点能力 → 回到它的来源视频',async()=>{
  const cap=model.caps.find(c=>c.videos.length&&c.rebuilt.length);await page.locator('#learning-workshop .lf-search').fill(cap.id);await page.locator('#learning-workshop .lf-search').press('Enter');
  await page.locator('#learning-workshop button',{hasText:'显示全部'}).click({timeout:1500}).catch(()=>{});
  await page.locator(`.lf-node[data-node="cap:${cap.id}"]`).first().click();
  await page.waitForFunction(id=>document.querySelector('.lf')?.dataset.focus==='cap:'+id,cap.id);
  for(const v of cap.videos.slice(0,3))assert.ok(await page.locator(`.lf-col[data-col="video"] [data-node="video:${v}"]`).count(),'能力回溯不到视频 '+v);
  assert.match(page.url(),/learningFocus=cap%3A/);await page.screenshot({path:path.join(out,'flow-cap-back.png')});
 });
 await check('逐个视频：五步链条 + 上一个 / 下一个 + 深链',async()=>{
  assert.match(await page.locator('.lf-walk').innerText(),new RegExp('共 '+C.videos+' 个'));
  await page.locator('.lf-walk').click();await page.waitForSelector('.lw');assert.equal(await page.locator('.lw-step').count(),5);
  assert.match(await page.locator('.lw-pos').innerText(),new RegExp('^第 \\d+ / '+C.videos+' 个$'));
  const first=await page.locator('.lw').getAttribute('data-video');await page.locator('[data-walk="next"]').click();await page.waitForFunction(v=>document.querySelector('.lw')?.dataset.video!==v,first);
  const second=await page.locator('.lw').getAttribute('data-video');assert.notEqual(second,first);assert.match(page.url(),new RegExp('learningView=video&video='+second));
  await page.locator('[data-walk="prev"]').click();await page.waitForFunction(v=>document.querySelector('.lw')?.dataset.video===v,first);
  const v=model.videos.find(x=>x.rebuilt.length&&x.caps.length&&x.rounds.length);await page.goto(BASE+'/TigerMessenger/pipeline.html?learningView=video&video='+v.id+'#learning');await page.waitForSelector('.lw');
  assert.equal(await page.locator('.lw').getAttribute('data-video'),v.id);assert.ok(await page.locator('.lw-step[data-step="3"] .lr-card').count()>=1);
  assert.equal(await page.locator('.lw-step[data-step="5"] .lw-cap').count(),v.caps.length);assert.equal(await page.locator('.lw-step[data-step="5"] .lf-run').count(),v.caps.length);
  assert.ok(await page.locator(`.lw-info a[href="${v.url}"]`).count(),'原帖链接');
  const sm=page.locator('.lw-step[data-step="1"] .lw-sm');assert.equal(await sm.getAttribute('data-phase'),v.phase||'none');
  assert.equal(await sm.locator('.lw-sm-col[data-phase="still"] li').count(),v.still.length);assert.equal(await sm.locator('.lw-sm-col[data-phase="motion"] li').count(),v.motion.length);
  const cols=await sm.locator('.lw-sm-col').evaluateAll(ns=>ns.map(n=>n.dataset.phase));assert.deepEqual(cols,['still','motion'],'静栏要在动栏前');
  const capPh=await page.locator('.lw-step[data-step="5"] .lw-cap').evaluateAll(ns=>ns.map(n=>n.dataset.phase)),mi=capPh.indexOf('motion');if(mi>=0)assert.ok(!capPh.slice(mi).includes('still'),'实践能力要先静后动');
  await page.waitForFunction(()=>{const m=document.querySelector('.lw-media');return m&&(m.dataset.fallback==='thumb'||m.querySelector('video')?.readyState>=1);},{},{timeout:15000});
  report.steps.media=await page.locator('.lw-media').evaluate(m=>m.dataset.fallback||'video');
  await page.screenshot({path:path.join(out,'video-walk.png'),fullPage:true});
 });
 await check('重构能力：卡片显示名称 / 作用 / 演示 / 效果截图，代码对账折叠',async()=>{
  await page.goto(BASE+'/TigerMessenger/pipeline.html?learningView=rebuilt#learning');await page.waitForSelector('.lr-card');
  assert.equal(await page.locator('.lr-card').count(),C.rebuilt);assert.equal(await page.locator('.lr-card .lr-demo').count(),C.rebuiltWithDemo);
  assert.equal(await page.locator('.lr-card details.lr-code[open]').count(),0);
  await page.screenshot({path:path.join(out,'rebuilt.png')});
 });
 assert.deepEqual(report.errors.filter(e=>!/relief\.|parity/.test(e)),[]);
}finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));await browser.close();}
console.log(failed?`✗ ${failed} 项失败`:'✓ 学习管线浏览器检验全部通过',out);process.exit(failed?1:0);
