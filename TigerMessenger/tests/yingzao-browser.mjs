import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='artifacts/yingzao-live-'+new Date().toISOString().replace(/[-:.]/g,'');
console.log(evidence);
try{
 const page=await browser.newPage({viewport:{width:1450,height:890}});
 const origin='http://localhost:8931',errors=[];
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
 const panel=page.locator('#scene-growth [data-yingzao]');
 await panel.locator('summary').first().click();
 assert.match(await panel.locator('output').innerText(),/足材广 8.4 寸/);
 await panel.getByLabel('材等').selectOption('4');
 await panel.getByLabel('试算开间').selectOption('5');
 assert.match(await panel.locator('output').innerText(),/补间 6 朵/);
 await panel.getByLabel('试算开间').selectOption('3');
 await page.waitForFunction(()=>document.querySelector('#scene option[value="moon-lake"]')&&localStorage.getItem('tm.startup.profile.v1'),null,{timeout:240000});
 await panel.evaluate(p=>p.scrollIntoView({block:'center'}));
 await page.screenshot({path:evidence+'/plan.png'});
 const frame=page.frames().find(f=>f.url().includes('authoringEmbed'));
 const world=()=>frame.evaluate(async()=>(await import('./src/world/morrisViewer.js')).morrisViewer.sceneVersion().data);
 const initial=await world();
 await panel.getByText('用此法式试搭').click();
 const tools=page.locator('#shore-live');
 const choose=tools.getByLabel('营造法式屋型');
 await choose.waitFor();
 const sample=()=>frame.evaluate(async()=>{
  const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
  const g=window.__tmSceneTargets().find(t=>t.id==='moon-lake').root.getObjectByName('BUILD-04');
  const columns=g.getObjectByName('yingzao-columns');
  return {method:g.userData.method,heights:g.userData.heights,checks:g.userData.checks,
   diameter:columns?.instanceMatrix.array[0],posts:columns?.count,camera:v.camera.position.toArray()};
 });
 async function waitFor(expected){
  await frame.waitForFunction(({type,grade,heights})=>{
   const g=window.__tmSceneTargets().find(t=>t.id==='moon-lake').root.getObjectByName('BUILD-04');
   return g?.userData.method?.type===type&&g?.userData.method?.grade===grade&&g.userData.heights.join()===heights;
  },expected,{timeout:12000});
  await page.waitForTimeout(400);
 }
 for(const x of [-1,0,1]){
  await tools.getByLabel('选择开间').selectOption(`${x},0`);
  await tools.getByRole('button',{name:'加层',exact:true}).click();
  await page.waitForTimeout(350);
 }
 const hall={type:'hall',grade:4,heights:'1,1,1'};
 await waitFor(hall);
 const built=await sample();console.log('hall',built);
 assert.equal(built.posts,8);assert.ok(Math.abs(built.diameter-.5184)<1e-5&&built.checks>0);
 await page.screenshot({path:evidence+'/hall.png'});
 await choose.selectOption('');
 await waitFor({heights:hall.heights});
 assert.equal((await sample()).posts,undefined);
 await page.screenshot({path:evidence+'/original.png'});
 await tools.getByText('撤销',{exact:true}).click();
 await waitFor(hall);
 await choose.selectOption('palace');
 const palace={...hall,type:'palace'};
 await waitFor(palace);
 const other=await sample();console.log('palace',other);
 assert.ok(other.diameter>built.diameter);
 assert.deepEqual(other.camera,built.camera);
 await page.screenshot({path:evidence+'/palace.png'});
 await tools.getByLabel('材等').selectOption('6');
 await waitFor({...palace,grade:6});
 await tools.getByLabel('选择开间').selectOption('0,0');
 await tools.getByRole('button',{name:'加层',exact:true}).click();
 const high={...palace,grade:6,heights:'1,2,1'};
 await waitFor(high);
 await page.screenshot({path:evidence+'/tower.png'});
 await tools.getByText('保存草稿').click();
 await page.keyboard.press('Escape');await tools.waitFor({state:'detached'});
 await page.getByText('点按搭建中式亭廊',{exact:true}).first().click();
 await tools.waitFor();await waitFor(high);
 await page.keyboard.press('Escape');await tools.waitFor({state:'detached'});
 assert.equal(await world(),initial);
 await page.goto(origin+'/TigerMessenger/pipeline.html?learningView=tree#learning',{waitUntil:'domcontentloaded'});
 const row=page.locator('.ctree-line[data-line="building"]');
 await row.waitFor();
 if(!await row.evaluate(r=>r.classList.contains('selected')))await row.click();
 const tree=page.locator('.ctree-drawer [data-yingzao]');
 await tree.locator('summary').first().click();
 await tree.getByText(/查阅出处/).click();
 assert.equal(await tree.locator('[data-capability]').count(),5);
 await tree.evaluate(p=>p.scrollIntoView({block:'center'}));
 await page.screenshot({path:evidence+'/tree.png'});
 assert.deepEqual(errors,[]);
 console.log('PASS');
}finally{await browser.close();}
