// P7 逐视频裁决：「✓ 采用 / ✗ 不采用 / 💬 待讨论 / 撤销」——⑧ 用户采用只由点击产生。
// 8799 是静态服务器（POST 501）：点击只能存本机并写明「未写回 catalog」；导出的 JSON 用 import-video-verdicts.mjs 导入临时 catalog 验证闭环。
// 运行：cd 仓库根 && node TigerMessenger/tests/video-verdict-browser.mjs [--base http://127.0.0.1:8799]
// 不写真实 catalog：独立浏览器上下文 + 临时目录；结束前撤销，测试前后 catalog/video-verdicts.json 状态不变。
import {createRequire} from 'node:module';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
import {importVerdicts} from '../tools/refactor/import-video-verdicts.mjs';
import {LOCAL_KEY} from '../src/scene-authoring/video-verdicts.js';
const require=createRequire(import.meta.url),{chromium}=require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;},BASE=arg('--base','http://127.0.0.1:8799');
const CAT=new URL('../src/scene-authoring/catalog/',import.meta.url).pathname;
const model=JSON.parse(fs.readFileSync(CAT+'learning-pipeline.json','utf8'));
const capSet=new Set(model.caps.map(c=>c.id));
const withCaps=model.videos.find(v=>v.caps.filter(c=>capSet.has(c)).length>=2),noCaps=model.videos.find(v=>!v.caps.length);
assert.ok(withCaps&&noCaps,'需要一条有 ≥2 个能力的视频和一条没有能力的视频');
const vCaps=withCaps.caps.filter(c=>capSet.has(c)).sort();
const catalogBefore=fs.existsSync(CAT+'video-verdicts.json')?fs.readFileSync(CAT+'video-verdicts.json','utf8'):null;
const out=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../artifacts/video-verdict/run-'+Date.now());fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const report={video:withCaps.id,caps:vCaps,errors:[],steps:{}};let failed=0;
const check=async(name,fn)=>{try{await fn();report.steps[name]='ok';console.log('✓',name);}catch(e){failed++;report.steps[name]=e.message;console.log('✗',name,e.message);}};
const url=id=>`${BASE}/TigerMessenger/pipeline.html?learningView=video&video=${id}#learning`;
try{
 const ctx=await browser.newContext({viewport:{width:1500,height:1100},acceptDownloads:true});const page=await ctx.newPage();page.on('pageerror',e=>report.errors.push(e.message));
 const V=page.locator('.lw-verdict');
 const local=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),LOCAL_KEY);
 await page.goto(url(withCaps.id));await V.waitFor({timeout:120000});
 const total=model.videos.length;
 await check('初始：未裁决，进度 0 / 全部，采用默认勾选全部能力，撤销 / 导出不可点',async()=>{
  assert.equal(await V.getAttribute('data-verdict'),'none');
  assert.match(await V.locator('[data-role="verdict-progress"]').innerText(),new RegExp(`已裁决 0 / ${total} `));
  assert.deepEqual((await V.locator('[data-role="verdict-caps"] input').evaluateAll(ns=>ns.map(n=>[n.value,n.checked]))).map(([v])=>v).sort(),vCaps);
  assert.equal(await V.locator('[data-role="verdict-caps"] input:not(:checked)').count(),0);
  assert.ok(await V.locator('button[data-verdict="clear"]').isDisabled());assert.ok(await V.locator('[data-role="verdict-export"]').isDisabled());
  assert.equal(await local(),null,'打开页面不能自动产生裁决');
 });
 await check('✓ 采用：静态服务器写不回 → 存本机并写明，记录 by=user、能力=勾选项',async()=>{
  await V.locator('[data-role="verdict-caps"] input').first().uncheck();
  await V.locator('[data-role="verdict-note"]').fill('P7 浏览器测试');
  await V.locator('button[data-verdict="adopt"]').click();await page.waitForFunction(()=>document.querySelector('.lw-verdict')?.dataset.verdict==='adopt');
  const st=V.locator('[data-role="verdict-status"]');assert.equal(await st.getAttribute('data-state'),'local');assert.match(await st.innerText(),/HTTP 50[01]|不可达/);
  const r=(await local()).verdicts[withCaps.id];assert.equal(r.by,'user');assert.equal(r.verdict,'adopt');assert.deepEqual(r.caps,vCaps.slice(1));assert.equal(r.note,'P7 浏览器测试');
  assert.match(await V.locator('[data-role="verdict-progress"]').innerText(),/已裁决 1 \/ \d+ 个视频 · ✓ 采用 1 /);
  assert.match(await page.locator('.lw-nav select option:checked').innerText(),/^✓ /);
  assert.ok(await V.locator('button[data-verdict="adopt"]').evaluate(b=>b.classList.contains('is-on')));
  await page.screenshot({path:path.join(out,'verdict-adopt.png')});
 });
 await check('刷新后仍在，勾选恢复为已采用的能力；导出 → 导入临时 catalog → adoptions 每能力一条 by=user',async()=>{
  await page.reload();await V.waitFor();assert.equal(await V.getAttribute('data-verdict'),'adopt');
  assert.deepEqual(await V.locator('[data-role="verdict-caps"] input:checked').evaluateAll(ns=>ns.map(n=>n.value).sort()),vCaps.slice(1));
  const [dl]=await Promise.all([page.waitForEvent('download'),V.locator('[data-role="verdict-export"]').click()]);
  const file=path.join(out,'video-verdicts-local.json');await dl.saveAs(file);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'p7-cat-'));fs.writeFileSync(path.join(tmp,'adoptions.json'),JSON.stringify({adoptions:[{capability:'x.keep',by:'user',source:'other'}]}));
  const r=importVerdicts(JSON.parse(fs.readFileSync(file,'utf8')),tmp);assert.equal(r.applied,1);assert.deepEqual(r.rejected,[]);
  const ad=JSON.parse(fs.readFileSync(path.join(tmp,'adoptions.json'),'utf8')).adoptions;
  assert.deepEqual(ad.map(a=>a.capability),['x.keep',...vCaps.slice(1)]);assert.ok(ad.every(a=>a.by==='user'));
  assert.deepEqual(ad.slice(1).map(a=>a.videos),vCaps.slice(1).map(()=>[withCaps.id]));
  report.imported=r;fs.rmSync(tmp,{recursive:true});
 });
 await check('💬 待讨论 覆盖采用（能力清空）；✗ 不采用；撤销留墓碑、进度归零',async()=>{
  await V.locator('button[data-verdict="discuss"]').click();await page.waitForFunction(()=>document.querySelector('.lw-verdict')?.dataset.verdict==='discuss');
  assert.deepEqual((await local()).verdicts[withCaps.id].caps,[]);assert.match(await page.locator('.lw-nav select option:checked').innerText(),/^💬 /);
  await V.locator('button[data-verdict="reject"]').click();await page.waitForFunction(()=>document.querySelector('.lw-verdict')?.dataset.verdict==='reject');
  assert.match(await V.locator('[data-role="verdict-progress"]').innerText(),/✗ 不采用 1 /);
  await V.locator('button[data-verdict="clear"]').click();await page.waitForFunction(()=>document.querySelector('.lw-verdict')?.dataset.verdict==='none');
  assert.equal((await local()).verdicts[withCaps.id].verdict,'clear');
  assert.match(await V.locator('[data-role="verdict-progress"]').innerText(),new RegExp(`已裁决 0 / ${total} `));
  assert.doesNotMatch(await page.locator('.lw-nav select option:checked').innerText(),/^[✓✗💬]/);
 });
 await check('没有可执行能力的视频：采用不可点，只能不采用 / 待讨论',async()=>{
  await page.goto(url(noCaps.id));await V.waitFor();
  assert.ok(await V.locator('button[data-verdict="adopt"]').isDisabled());assert.equal(await V.locator('[data-role="verdict-caps"] input').count(),0);
  assert.ok(!await V.locator('button[data-verdict="discuss"]').isDisabled());
 });
 await check('不写真实 catalog、无页面错误',async()=>{
  const now=fs.existsSync(CAT+'video-verdicts.json')?fs.readFileSync(CAT+'video-verdicts.json','utf8'):null;assert.equal(now,catalogBefore);
  assert.deepEqual(report.errors,[]);
 });
 await ctx.close();
}finally{await browser.close();}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));
console.log(failed?`✗ ${failed} 项失败`:'✓ 全部通过','·',out);process.exit(failed?1:0);
