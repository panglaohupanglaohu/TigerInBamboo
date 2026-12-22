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
  await page.goto(origin+'/TigerMessenger/src/system-workshop/scene-picker.js');
  await page.evaluate(async()=>{
    const {mountScenePicker}=await import('./scene-picker.js');
    document.body.innerHTML='<div><select id="scene"></select><span></span></div><div id="scene-pane"></div>';
    const onConnect=[];
    const rows=[{id:'morris-lake',label:'莫西斯湖',edit:'workbench'},{id:'crystal',label:'水晶城',edit:'generic'},{id:'moss',label:'苔庭',edit:'generic'},{id:'extra',label:'新增岛',edit:'generic'}];
    let calls=0;
    mountScenePicker({onConnect,request:async(action,payload)=>{
      if(action==='scenes.list')return rows.slice(0,++calls===1?2:4);
      if(action==='scenes.focus'&&payload.id==='extra')throw Error('offline');
      return {};
    }});
    onConnect[0]();
  });
  const bar=page.locator('.scene-shortcuts');
  const moss=bar.locator('[data-scene-id=moss]');
  assert.ok(await moss.isDisabled());
  await moss.click({timeout:8000});
  assert.equal(await page.locator('#scene').inputValue(),'moss');
  await bar.getByText('新增岛').click();
  assert.equal(await page.locator('#scene').inputValue(),'moss');
  assert.equal(await moss.getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
  console.log('PASS delayed registration, additional scene, failed focus rollback');
}finally{await browser.close()}
