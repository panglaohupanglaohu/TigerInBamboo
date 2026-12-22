import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1450,height:890}});
  const origin='http://localhost:8931';
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/TigerMessenger/pipeline.html?work=plan#learning',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  await page.getByLabel('中式木台选址').selectOption('morris-lake');
  const btn=page.getByRole('button',{name:'核验莫西斯湖实景岸线'});
  const out=btn.locator('..').locator(':scope > output');
  const state=()=>page.evaluate(()=>[document.querySelector('#scene').value,Object.fromEntries(Object.entries(localStorage))]);
  // The game writes its startup profile after scene registration.
  // Take the full storage baseline after that independent write, without exclusions.
  await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1')!==null,null,{timeout:240000});
  const before=await state();
  const frame=page.frames().find(f=>f.url().includes('authoringEmbed'));
  const encoded=()=>frame.evaluate(async()=> (await import('./src/world/morrisViewer.js')).morrisViewer.sceneVersion().data);
  const baseline=await encoded();
  const plan=page.locator('[data-growth-resources]').first();
  await plan.getByLabel('变更资源').selectOption('建筑风格');
  await plan.getByRole('button',{name:'水文系统'}).click();
  assert.match(await plan.innerText(),/水文系统 · 可以保留/);
  await plan.getByLabel('变更资源').selectOption('水位');
  assert.match(await plan.innerText(),/水文系统 · 需要重算/);
  const preview=page.getByRole('button',{name:'预览莫西斯湖自然岸景'}).first();
  for(const [rounds,water] of [[0,0],[3,-.4],[3,.35],[3,0]]){
   await page.locator('[aria-label="岸景水位"]').first().selectOption(String(water));
   await page.locator('[aria-label="岸带元胞轮次"]').first().selectOption(String(rounds));
   await preview.click();
   await page.waitForFunction(()=>!document.querySelector('[data-shore-check] button').disabled);
   const report=await out.innerText()+'\n'+await btn.locator('..').locator('details').textContent();
   console.log(report.slice(0,470));
   assert.match(report,/shore.fit [1-9]/);
   await page.locator('[data-shore-check] figure canvas').first().screenshot({path:'artifacts/lake-'+rounds+'-'+water+'.png'});
   assert.equal(await encoded(),baseline);
   assert.deepEqual(await state(),before);
  }
  await page.locator('[data-shore-check]').first().screenshot({path:'artifacts/shore-growth.png'});
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
