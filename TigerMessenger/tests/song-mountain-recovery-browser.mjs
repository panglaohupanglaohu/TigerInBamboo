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
  await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=cap%3Abuilding.edit&work=plan#learning',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1'),null,{timeout:240000});
  const plan=page.locator('[data-growth-resources]').first();
  const site=plan.getByLabel('中式木台选址');
  const bar=page.locator('#shore-live');
  const click=name=>bar.getByRole('button',{name,exact:true}).click({timeout:15000});
  const fr=page.frames().find(f=>f.url().includes('authoringEmbed'));
  await site.selectOption('apostles-mountain');
  await plan.getByRole('button',{name:'直接编辑松风栈道'}).click();
  await bar.getByText(/9 个落点/).waitFor();
  const verify=async name=>{
   await page.waitForTimeout(1600);
   const state=await fr.evaluate(async()=>{
    const v=(await import('./src/world/morrisViewer.js')).morrisViewer;
    return [v.planetCamera?.scene,v.camera.position.distanceTo(v.orbitInput.target)];
   });
   console.log(name,state,(await bar.innerText()).slice(0,185));assert.equal(state[0],'apostles');
   await page.screenshot({path:evidence+'/'+name+'.png'});
  };
  await verify('direct');
  await click('独立岩台建亭');
  await bar.getByText(/木台 .* 格/).first().waitFor();
  await verify('bays');
  await page.evaluate(()=>document.querySelector('#game').contentWindow.postMessage({type:'tm.pipeline.command',id:'interrupt',action:'shore.view',payload:{mode:'close',siteId:'apostles-mountain'}},location.origin));
  await click('看全景');
  await verify('recovered');
  await click('铺山地栈道');
  await verify('trail');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
