// r63 学习管线主视图：视频 → 初学 REACode → 重构能力 → 能力树 的四列连线、双向追溯、逐个视频、重构能力卡片；计数与 catalog/learning-pipeline.json 同源。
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
 await page.goto(BASE+'/TigerMessenger/pipeline.html#learning');await page.waitForSelector('.lf .lf-node',{timeout:120000});
 await check('默认进入学习管线 · 四段 + 默认聚焦一条完整链',async()=>{
  const W=page.locator('#learning-workshop');assert.equal(await W.getAttribute('data-learning-stage'),'flow');assert.equal(await W.getAttribute('data-learning-view'),'flow');
  assert.deepEqual(await page.locator('.learning-tabs button').allInnerTexts().then(t=>t.map(s=>s.replace(/^[◎①②③④]\s*/,'').trim())),['学习管线','视频来源','初学 REACode','重构能力','能力树']);
  assert.equal(await page.locator('.lf-stage').count(),4);assert.equal(await page.locator('.lf-col').count(),4);
  const focus=await page.locator('.lf').getAttribute('data-focus');assert.match(focus,/^video:/);
  await page.waitForFunction(()=>+document.querySelector('.lf')?.dataset.edges>0,{},{timeout:10000});
  for(const col of ['video','study','rebuild','tree'])assert.ok(await page.locator(`.lf-col[data-col="${col}"] .lf-node`).count()>0,col+' 列为空');
  await page.screenshot({path:path.join(out,'flow-default.png')});
 });
 await check('计数同源：顶栏六个数字 = model.counts',async()=>{
  const m=Object.fromEntries(await page.locator('.learning-metric').evaluateAll(ns=>ns.map(n=>[n.dataset.metric,+n.querySelector('b').textContent])));
  assert.deepEqual(m,{sources:C.videos,original:C.reacodeFiles,rounds:C.rounds,rebuilt:C.rebuilt,lines:C.lines,executables:C.capabilities});
  assert.equal(+await page.locator('.learning-practice-total').getAttribute('data-total'),C.capabilities);
  const stageText=await page.locator('.lf-stage[data-stage="tree"]').innerText();assert.ok(stageText.includes(C.capabilities+' 个可执行能力'));
 });
 await check('反向追溯：点能力 → 回到它的来源视频',async()=>{
  const cap=model.caps.find(c=>c.videos.length&&c.rebuilt.length);await page.locator('#learning-workshop .lf-search').fill(cap.id);await page.locator('#learning-workshop .lf-search').press('Enter');
  await page.locator('#learning-workshop button',{hasText:'显示全部'}).click().catch(()=>{});
  await page.locator(`.lf-node[data-node="cap:${cap.id}"]`).first().click();
  await page.waitForFunction(id=>document.querySelector('.lf')?.dataset.focus==='cap:'+id,cap.id);
  for(const v of cap.videos.slice(0,3))assert.ok(await page.locator(`.lf-col[data-col="video"] [data-node="video:${v}"]`).count(),'能力回溯不到视频 '+v);
  assert.match(page.url(),/learningFocus=cap%3A/);await page.screenshot({path:path.join(out,'flow-cap-back.png')});
 });
 await check('逐个视频：五步链条 + 上一个 / 下一个 + 深链',async()=>{
  await page.locator('.lf-walk').click();await page.waitForSelector('.lw');assert.equal(await page.locator('.lw-step').count(),5);
  const first=await page.locator('.lw').getAttribute('data-video');await page.locator('[data-walk="next"]').click();await page.waitForFunction(v=>document.querySelector('.lw')?.dataset.video!==v,first);
  const second=await page.locator('.lw').getAttribute('data-video');assert.notEqual(second,first);assert.match(page.url(),new RegExp('learningView=video&video='+second));
  await page.locator('[data-walk="prev"]').click();await page.waitForFunction(v=>document.querySelector('.lw')?.dataset.video===v,first);
  const v=model.videos.find(x=>x.rebuilt.length&&x.caps.length&&x.rounds.length);await page.goto(BASE+'/TigerMessenger/pipeline.html?learningView=video&video='+v.id+'#learning');await page.waitForSelector('.lw');
  assert.equal(await page.locator('.lw').getAttribute('data-video'),v.id);assert.ok(await page.locator('.lw-step[data-step="3"] .lr-card').count()>=1);
  assert.equal(await page.locator('.lw-step[data-step="5"] .lw-cap').count(),v.caps.length);assert.equal(await page.locator('.lw-step[data-step="5"] .lf-run').count(),v.caps.length);
  assert.ok(await page.locator(`.lw-info a[href="${v.url}"]`).count(),'原帖链接');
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
