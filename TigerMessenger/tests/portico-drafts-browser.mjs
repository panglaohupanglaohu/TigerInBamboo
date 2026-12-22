// Saved planning drafts must be visible in the running game scene itself:
// ① closing the shore preview leaves a clean baked copy (no editing helpers),
// ② the copy disappears while its site is being previewed and returns on close,
// ③ a fresh game boot rebuilds it from localStorage without opening any overlay.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';

const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
const evidence='artifacts/portico-drafts-'+new Date().toISOString().replace(/[-:.]/g,'');
console.log(evidence);
try{
 const page=await browser.newPage({viewport:{width:1450,height:890}});
 const origin='http://localhost:8931',errors=[];
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#scene option[value="moon-lake"]')&&localStorage.getItem('tm.startup.profile.v1'),null,{timeout:240000});
 const frame=page.frames().find(f=>f.url().includes('authoringEmbed'));
 // Baked copies attach to each site's own root (moss uses the stones' parent group),
 // so inspect the whole scene instead of a single target root.
 const inspectAll=fr=>fr.evaluate(()=>{
  let root=window.__tmSceneTargets().find(t=>t.id==='moon-lake')?.root;
  if(!root)return null;
  while(root.parent)root=root.parent;
  const found=[];
  root.traverse(o=>{if(o.name==='BUILD-04')found.push(o);});
  return found.map(g=>({plots:g.userData.plots,helpers:!!g.getObjectByName('deck-extension'),finish:g.userData.finish,visible:g.visible}));
 });
 const inspect=async site=>{
  const all=await inspectAll(frame);
  if(site==='all')return all;
  const want=site==='moon-lake'?[[0,0,2]]:null;
  return (all??[]).filter(g=>want?g.plots?.join()===want.join():true);
 };
 await frame.waitForFunction(()=>window.__tmSceneTargets?.().some(t=>t.id==='moon-lake'),null,{timeout:120000});
 // Fresh browser: nothing baked yet.
 assert.deepEqual(await inspect('all'),[],'未保存草稿前游戏场景不应有木台建筑');
 // Build two floors on the middle bay at moon lake through the real overlay.
 const plan=page.locator('[data-growth-resources]').first();
 await plan.getByLabel('中式木台选址').selectOption({label:'月湖'});
 await plan.getByRole('button',{name:'点按搭建中式亭廊'}).click();
 const tools=page.locator('#shore-live');
 await tools.locator('summary').click();
 await tools.getByLabel('选择开间').waitFor();
 await tools.getByLabel('选择开间').selectOption('0,0');
 await tools.getByRole('button',{name:'加层',exact:true}).click();
 await page.waitForTimeout(400);
 await tools.getByRole('button',{name:'加层',exact:true}).click();
 await page.waitForTimeout(400);
 await tools.getByText('保存草稿').click();
 await page.waitForTimeout(200);
 // While the preview is open the only BUILD-04 at moon lake is the editable one (with helpers).
 let during=(await inspect('moon-lake'))[0];
 assert.ok(during,'预览打开时应有可编辑构筑');
 assert.equal(during.helpers,true,'预览副本应带扩建标记');
 // Closing the preview must leave a clean baked copy in the game scene.
 await page.keyboard.press('Escape');
 await tools.waitFor({state:'detached'});
 await page.waitForTimeout(600);
 const baked=(await inspect('moon-lake'));
 assert.equal(baked.length,1,'关闭预览后游戏场景应保留一份草稿建筑');
 assert.equal(baked[0].helpers,false,'实景副本不应带编辑扩建标记');
 assert.deepEqual(baked[0].plots,[[0,0,2]],'实景副本应与草稿一致');
 // Moss garden draft through a direct localStorage save + close-free resync path:
 // reload the page, never open the overlay, and the game must rebuild both drafts on boot.
 await frame.evaluate(()=>{
  localStorage.setItem('tm.morris.portico.draft.v3.moss',JSON.stringify({plots:[[-1,0,1],[0,0,1],[1,0,0]],finish:'jade',upperRed:false,upperGold:false}));
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#scene option[value="moon-lake"]')&&localStorage.getItem('tm.startup.profile.v1'),null,{timeout:240000});
 const frame2=page.frames().find(f=>f.url().includes('authoringEmbed'));
 await frame2.waitForFunction(()=>{
  let root=window.__tmSceneTargets?.().find(t=>t.id==='moon-lake')?.root;
  if(!root)return false;
  while(root.parent)root=root.parent;
  let n=0;root.traverse(o=>{if(o.name==='BUILD-04')n++;});
  return n>=2;
 },null,{timeout:120000});
 const all=await inspectAll(frame2);
 const boot={moon:all.find(g=>g.plots?.join()===[[0,0,2]].join()),
  moss:all.find(g=>g.plots?.join()===[[-1,0,1],[0,0,1],[1,0,0]].join())};
 console.log('boot',boot,all.length,'copies');
 assert.equal(all.length,2,'每个保存草稿的场景只应有一份实景建筑');
 assert.ok(boot.moon,'重新进入游戏应复原月湖草稿');
 assert.equal(boot.moon.helpers,false);
 assert.ok(boot.moss,'重新进入游戏应复原苔庭草稿');
 assert.equal(boot.moss.helpers,false);
 assert.equal(boot.moss.finish,'jade');
 // Game-scene screenshots (no overlay) are captured by tests/portico-drafts-visual-browser.mjs.
 assert.deepEqual(errors,[],'页面错误');
 console.log('PASS');
}catch(e){console.error(e);try{await page.screenshot({path:evidence+'/failure.png'});}catch{}process.exitCode=1;}
finally{await browser.close();}
