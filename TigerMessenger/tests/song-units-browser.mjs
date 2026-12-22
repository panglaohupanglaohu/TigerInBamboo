import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='artifacts/song-'+new Date().toISOString().replace(/[-:.]/g,'');
console.log(evidence);
try {
  const page=await browser.newPage({viewport:{width:1450,height:890}});
  const origin='http://localhost:8931';
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1'),null,{timeout:240000});
  const plan=page.locator('[data-growth-resources]').first();
  const site=plan.getByLabel('中式木台选址');
  const bar=page.locator('#shore-live');
  const click=name=>bar.getByRole('button',{name,exact:true}).click({timeout:15000});
  const fr=page.frames().find(f=>f.url().includes('authoringEmbed'));
  const read=()=>fr.evaluate(()=>{
   let r=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
   while(r.parent)r=r.parent;
   return r.getObjectByName('BUILD-04')?.userData;
  });
  const open=async()=>{await plan.getByRole('button',{name:'点按搭建中式亭廊'}).click();await bar.getByLabel('营造布局').waitFor({state:'attached',timeout:25000}).catch(async e=>{console.log((await plan.innerText()).slice(0,700));throw e;});};
  await site.selectOption('apostles-mountain');
  await open();
  await bar.locator('summary').click();
  await click('加层');
  for(const id of ['hip6','hip8','hip4']){
   await page.waitForTimeout(1300);
   const r=await read();console.log(id,r.units);
   assert.equal(r.units[0].type,id);
   await bar.locator('summary').click();
   await click('隐藏标记');
   await page.waitForTimeout(550);
   await page.screenshot({path:evidence+'/'+id+'.png'});
   if(id==='hip4')break;
   await click('换个亭式');
   await bar.locator('summary').click();
  }
  console.log('OK',errors);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
