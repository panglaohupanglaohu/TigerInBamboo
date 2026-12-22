// Local-only visual regression. Never attach to a user browser; reject nonlocal traffic and writes.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', {
  paths:[process.cwd(), join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
}));
const out = await mkdtemp(join(tmpdir(),'tm-quarters-'));
console.log('Screenshots:',out);
const url = new URL('http://localhost:8931/TigerMessenger/pipeline.html?astra=apostles&quarter=relief#scene');
const browser = await chromium.launch({ channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'] });
try {
  const ctx = await browser.newContext({ viewport:{width:1540,height:980} });
  await ctx.route('**/*',r=>{
    const req = r.request(), u = new URL(req.url());
    return u.origin===url.origin && req.method()==='GET' && u.pathname!=='/api/workshop/experience' ? r.continue() : r.abort();
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror',e=>{ errors.push(e.message); console.error(e.message); });
  page.setDefaultTimeout(120000);
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  console.log('loaded',page.frames().map(f=>f.url().slice(0,120)));
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  console.log('scene options ready');
  const frame = page.frames().find(f=>f.url().includes('authoringEmbed'));
  await frame.waitForFunction(()=>globalThis.__tmStartup?.status==='ready',null,{timeout:240000});
  const panel = page.locator('#tidal-panel');
  const action = name => panel.getByRole('button',{name,exact:true}).click();
  const waitFor = text => page.waitForFunction(text=>[...document.querySelectorAll('#tidal-panel button')].some(b=>b.textContent===text&&!b.disabled),text);
  const status = ()=>page.locator('#status').textContent();
  const settle = ()=>frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const state = ()=>frame.evaluate(async()=>{
    const { morrisViewer:v } = await import('./src/world/morrisViewer.js');
    return { lake:v.sceneVersion().data, rocks:v.apostles.root.encode(),
      saves:Object.fromEntries(Object.entries(localStorage).filter(([k])=>/morris-townscaper|apostles-reacode|adopted|\.final\.|\.edits\.|recipes\.v1/.test(k))) };
  });
  const camera = ()=>frame.evaluate(()=>[...__tm.camera.matrixWorld.elements,...__tm.camera.projectionMatrix.elements]);
  const shot=async name=>{await settle();await settle();await page.screenshot({path:join(out,name+'.png')});};
  try{
    console.log('game ready');
    const baseline=await state();
    console.log('ready',await page.locator('#scene option').count());
    await waitFor('撤回山体');
    console.log(await status(),await panel.locator('small').innerText());
    assert.equal(await panel.locator('select').inputValue(),'relief');

    const grade=()=>frame.evaluate(()=>__tm.scene.getObjectByName('citadel-far-mountains-backdrop').material.uniforms.uCoast.value);
    const coast=panel.getByLabel('海岸配色');
    for(const kind of ['relief','fusion']){
      const relief=kind==='relief',revert=relief?'撤回山体':'撤回街区';
      if(!relief){
        await panel.locator('select').selectOption('fusion');
        await action('预览街区');
        await waitFor(revert);
      }
      await settle();
      const fixed=await camera();
      for(const enabled of [true,false,true]){
        await coast.setChecked(enabled);
        await waitFor(revert);
        await shot(kind+(enabled?'-coast':'-old'));
        console.log(kind,enabled,await grade(),await panel.locator('small').innerText());
        assert.equal(await grade(),enabled);
        assert.deepEqual(await camera(),fixed);
      }
      await action('对照原景');await waitFor(relief?'查看山体':'查看街区');await settle();
      assert.equal(await grade(),false);
      await action(relief?'查看山体':'查看街区');await waitFor('对照原景');await settle();
      assert.equal(await grade(),true);
    }
    await action('撤回街区');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已撤回街区'));
    await settle();
    assert.equal(await grade(),false);
    assert.deepEqual(await state(),baseline);
    assert.deepEqual(errors,[]);
    console.log('PASS unchanged world and saves, no JS errors');
  }catch(e){console.error(await status());await shot('error');throw e;}
}finally{await browser.close();}
