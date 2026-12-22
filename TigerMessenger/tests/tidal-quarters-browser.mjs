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
const targets = ['apostles','morris-lake'];
if (process.argv.includes('--lake-first')) targets.reverse();
const url = new URL('http://localhost:8931/TigerMessenger/pipeline.html?astra='+targets[0]);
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
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  const frame = page.frames().find(f=>f.url().includes('authoringEmbed'));
  await frame.waitForFunction(()=>globalThis.__tmStartup?.status==='ready');
  const panel = page.locator('#tidal-panel');
  const action = name => panel.getByRole('button',{name,exact:true}).evaluate(b=>b.click());
  const waitFor = text => page.waitForFunction(text=>[...document.querySelectorAll('#tidal-panel button')].some(b=>b.textContent===text&&!b.disabled),text);
  const status = ()=>page.locator('#status').textContent();
  const settle = ()=>frame.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const state = ()=>frame.evaluate(async()=>{
    const { morrisViewer:v } = await import('./src/world/morrisViewer.js');
    return { lake:v.sceneVersion().data, rocks:v.apostles.root.encode(),
      saves:Object.fromEntries(Object.entries(localStorage).filter(([k])=>/morris-townscaper|apostles-reacode|adopted|\.final\.|\.edits\.|recipes\.v1/.test(k))) };
  });
  const camera = ()=>frame.evaluate(()=>[...__tm.camera.matrixWorld.elements,...__tm.camera.projectionMatrix.elements]);
  const capture = name=>page.screenshot({path:join(out,name+'.png'),clip:{x:0,y:0,width:1440,height:850}});
  const stage = async()=>page.addStyleTag({content:`.viewer-main .viewport{overflow:visible!important;position:static!important;z-index:unset!important}
    #game{width:1440px!important;height:850px!important;position:fixed!important;left:0!important;top:0!important;z-index:99999!important}`});
  const baseline = await state();
  for (const id of targets) {
    if (id!==targets[0]) {
      await page.selectOption('#scene',id);
      await page.waitForFunction(label=>document.querySelector('#status').textContent.includes('实景切到：'+label),id==='apostles'?'十二门徒':'莫西斯湖');
      await action('预览街区');
    }
    await waitFor('对照原景');
    assert.equal(await page.locator('#scene').inputValue(),id);
    console.log(id,await status());
    if(id==='apostles'){
      const audit=await panel.locator('small').textContent();
      console.log(audit);
      assert.match(audit,/原线 1254 点，受阻 184 → 0 ·/);
      assert.match(audit,/信使胶囊 [1-9]\d* 点，受阻 0 · 临街碰撞 ([1-9]\d*)\/\1 ·/);
    }
    await settle();
    await page.screenshot({path:join(out,id+'-workshop.png')});
    const css = await stage();
    await action('对照原景'); await waitFor('查看街区'); await settle();
    const before = await camera();
    await capture(id+'-before');
    await action('查看街区'); await waitFor('对照原景'); await settle();
    assert.deepEqual(await camera(),before);
    await capture(id+'-after');
    await frame.evaluate(()=>__tm.renderer.domElement.dispatchEvent(new WheelEvent('wheel',{deltaY:-95,bubbles:true,cancelable:true})));
    await settle();
    const zoomed=await camera();
    assert.notDeepEqual(zoomed,before);
    assert.equal(zoomed[21],before[21],'orbit must retain the candidate lens');
    await css.evaluate(e=>e.remove());
    assert.deepEqual(await state(),baseline);
    await action('撤回街区');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已撤回街区'));
    assert.deepEqual(await state(),baseline);
    assert.equal(await frame.evaluate(()=>{
      let count=0;
      for (const scene of [__tm.scene,__tmMorrisStage.scene]) scene.traverse(o=>{ if(o.name.startsWith('astra-')) count++; });
      return count;
    }),0);
    await panel.locator('select').selectOption('compact');
    await action('预览街区'); await waitFor('对照原景');
    console.log('Compact:',await status());
    await panel.locator('select').selectOption('full');
    await page.locator('#play').evaluate(b=>b.click());
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('游玩检验：'));
    assert.deepEqual(await state(),baseline);
    // Return from the full-screen play check before interacting with the workshop.
    await page.evaluate(async()=>{if(document.fullscreenElement) await document.exitFullscreen();});
  }
  await page.locator('#learning-workshop-tab').click();
  await page.locator('#learning-actions [data-action=grow]').click();
  const tree = page.locator('#scene-growth');
  await tree.getByLabel('学习场景').selectOption('apostles');
  await tree.getByText('Astra 原创组合 · 岬上灯市',{exact:true}).waitFor({state:'attached'});
  await tree.getByLabel('学习场景').selectOption('morris-lake');
  await tree.getByText('Astra 原创组合 · 雪湾双埠',{exact:true}).waitFor({state:'attached'});
  await tree.getByText('在系统工坊预览街区',{exact:true}).evaluate(b=>b.click());
  await waitFor('对照原景');
  assert.deepEqual(await state(),baseline);
  assert.deepEqual(errors,[]);
  console.log('PASS: same camera, original worlds & saves, compact, revert, play, tree preview');
} finally { await browser.close(); }
