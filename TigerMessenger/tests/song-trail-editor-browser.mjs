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
  const context=await browser.newContext({viewport:{width:1450,height:890}});
  const page=await context.newPage();
  const origin='http://localhost:8931';
  await page.context().route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const direct=process.argv.includes('--direct');
  const query=direct?'learningFocus=cap%3Abuilding.edit&work=plan&editTrail=apostles':'learningFocus=all&work=plan';
  if(direct)await page.addInitScript(()=>localStorage.setItem('tm.portico.site.v1','moss'));
  await page.goto(origin+'/TigerMessenger/pipeline.html?'+query+'#learning',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  await page.waitForFunction(()=>localStorage.getItem('tm.startup.profile.v1'),null,{timeout:240000});
  const plan=page.locator('[data-growth-resources]').first();
  const site=plan.getByLabel('中式木台选址');
  const bar=page.locator('#shore-live');
  const click=name=>bar.getByRole('button',{name,exact:true}).click({timeout:15000});
  const fr=page.frames().find(f=>f.url().includes('authoringEmbed'));
  const open=async()=>{await plan.getByRole('button',{name:'点按搭建中式亭廊'}).click();await bar.getByLabel('营造布局').waitFor({state:'attached',timeout:25000}).catch(async e=>{console.log((await plan.innerText()).slice(0,700));throw e;});};
  if(direct){
   await bar.getByText(/9 个落点/).waitFor({timeout:60000});
   assert.equal(await site.inputValue(),'apostles-mountain');
   assert.equal(await page.evaluate(()=>localStorage.getItem('tm.portico.site.v1')),'moss');
   await page.screenshot({path:evidence+'/direct.png'});
  }else{
   await site.selectOption('apostles-mountain');
   await open();
   await click('铺山地栈道');
  }
  await click('重新选点');
  await bar.getByText(/0 个落点/).waitFor();
  for(const x of [-10,-5]){
   const xy=await fr.evaluate(async x=>{
    const c=(await import('./src/world/morrisViewer.js')).morrisViewer.camera;
    let r=window.__tmSceneTargets().find(t=>t.id==='apostles').root;
    while(r.parent)r=r.parent;
    const p=r.userData.songTrail.root.localToWorld(c.position.clone().set(x,5.29,16)).project(c);
    return [725*(1+p.x),445*(1-p.y)];
   },x);
   console.log(xy);await page.mouse.click(...xy);await page.waitForTimeout(1600);console.log((await bar.innerText()).slice(-180));
  }
  await bar.getByText(/2 个落点/).waitFor({timeout:5000});
  const pose=()=>fr.evaluate(async()=>{
   const {camera,orbitInput}=(await import('./src/world/morrisViewer.js')).morrisViewer;
   return [...camera.matrixWorld.elements,...orbitInput.target.toArray(),camera.fov];
  });
  const before=await pose();
  await click('栈道上建亭');
  await bar.getByText(/青点建亭/).waitFor();
  assert.deepEqual(await pose(),before);
  for(const [button,n] of [['left',1],['left',2],['right',1],['left',2]]){
   await page.mouse.click(624,648,{button});
   await bar.getByText(new RegExp('第 2 台 · '+n+' 层')).waitFor({timeout:10000});
  }
  await page.screenshot({path:evidence+'/raised.png'});
  await click('继续铺栈道');
  await bar.getByText(/左键续铺/).waitFor();
  assert.deepEqual(await pose(),before);
  const walk=bar.getByRole('link',{name:/信使实走已保存路线/});
  assert.equal(await walk.count(),0);
  await click('保存栈道');
  await bar.getByText(/已保存到本机/).waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('tm.apostles.song-trail.v1')).length),2);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('tm.apostles.song-trail.v1'))[1][3]),2);
  await click('撤销');
  await bar.getByText(/^未保存 ·/).waitFor();
  assert.equal(await walk.count(),0);
  await click('重做');
  await walk.waitFor();
  assert.deepEqual(await pose(),before);
  if(process.argv.includes('--play')){
   const expected=await page.evaluate(()=>JSON.parse(localStorage.getItem('tm.apostles.song-trail.v1')));
   const pref=await page.evaluate(()=>{
    const key='tm-ui-layers-v1';
    const value=JSON.stringify({group:'build',monitor:false});
    localStorage.setItem(key,value);
    return value;
   });
   const popup=page.context().waitForEvent('page');
   await walk.click();
   const game=await popup;
   game.on('pageerror',e=>errors.push(e.message));
   await game.waitForURL(/tour=mountain-song/);
   await page.close();
   await game.waitForFunction(()=>window.__tm?.scene?.userData.songTrail&&window.__tmStartup?.status==='ready',null,{timeout:320000});
   const report=await game.evaluate(async()=>{
    const {scene,player,courierMeshCollision}=window.__tm;
    const r=scene.userData.songTrail;
    const samples=[];
    const start=performance.now();
    let entered=false;
    while(performance.now()-start<90000){
     const support=r.support(player.position);
     const d=player.position.distanceTo(r.points.at(-1));
     if(support!==null)entered=true;
     if(entered)samples.push({d,support,gap:Math.abs(support-player.position.length())});
     if(entered&&window.__tm.terraceWalk?.finished&&player.onGround)break;
     await new Promise(resolve=>requestAnimationFrame(resolve));
    }
    return {walk:window.__tm.terraceWalk,path:r.root.userData.path,heights:r.pads.map(p=>p.floors),samples,collision:courierMeshCollision.enabled};
   });
   console.log(JSON.stringify({...report,samples:report.samples.length,first:report.samples[0],last:report.samples.at(-1)}));
   await game.screenshot({path:evidence+'/arrival.png'});
   (await import('node:fs')).writeFileSync(evidence+'/arrival.json',JSON.stringify(report,null,2));
   assert.equal(await game.evaluate(()=>localStorage.getItem('tm-ui-layers-v1')),pref);
   assert.equal(await game.locator('#morris-townscaper-hud').isVisible(),false);
   assert.match(await game.locator('#toast').innerText(),/已抵达第 2 座平台/);
   assert.deepEqual(report.path,expected);
   assert.deepEqual(report.heights,[0,2]);
   assert.ok(report.walk.finished&&!report.walk.stalled&&report.collision&&report.samples.length&&report.samples.at(-1).d<.35);
   assert.ok(report.samples.every(s=>s.support!==null&&s.gap<.05));
  }else{
  await click('沿原线铺一段');
  await bar.getByText(/3 个落点/).waitFor();
  await click('恢复松风原线');
  await bar.getByText(/9 个落点/).waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({path:evidence+'/trail.png'});
  await click('独立岩台建亭');
  await click('铺山地栈道');
  const pending=bar.getByText(/先恢复或舍弃草稿/);
  await pending.waitFor();
  assert.equal(await walk.count(),0);
  assert.equal(await bar.getByRole('button',{name:'保存栈道',exact:true}).count(),0);
  await page.screenshot({path:evidence+'/pending.png'});
  const storage=()=>page.evaluate(()=>[localStorage.getItem('tm.apostles.song-trail.v1'),sessionStorage.getItem('tm.apostles.song-trail.v1.draft')]);
  const stored=await storage();
  assert.equal(JSON.parse(stored[1]).path.length,9);
  const discard=async accept=>{
   const dialog=page.waitForEvent('dialog',{timeout:10000});
   const clicked=click('舍弃草稿');
   const confirmation=await dialog;
   assert.equal(confirmation.type(),'confirm');
   await (accept?confirmation.accept():confirmation.dismiss());
   await clicked;
  };
  await discard(false);
  assert.deepEqual(await storage(),stored);
  await click('恢复未保存栈道');
  await bar.getByText(/已恢复草稿.*9 个落点/).waitFor();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('tm.apostles.song-trail.v1')).length),2);
  await page.screenshot({path:evidence+'/recovered.png'});
  await click('撤销');
  await walk.waitFor();
  assert.deepEqual(await storage(),[stored[0],null]);
  await click('重做');
  await bar.getByText(/9 个落点/).waitFor();
  await click('独立岩台建亭');
  await click('铺山地栈道');
  await pending.waitFor();
  await discard(true);
  await bar.getByText(/已舍弃草稿.*2 个落点/).waitFor();
  assert.deepEqual(await storage(),[stored[0],null]);
  await walk.waitFor();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
