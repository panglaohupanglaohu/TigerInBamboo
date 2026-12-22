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
const url = new URL('http://localhost:8931/TigerMessenger/pipeline.html#scene');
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
    const button=page.locator('#workflow-bar [data-scene-id="apostles"]');
    await button.click();
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('实景切到：十二门徒'));
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#scene').inputValue(),'apostles');
    console.log(await status(),await panel.locator('select').inputValue());
    await shot('entry');
    await action('预览街区');
    await page.waitForFunction(()=>[...document.querySelectorAll('#tidal-panel button')].some(b=>b.textContent==='预览街区'&&!b.disabled));
    console.log(await status(),await panel.locator('small').innerText());
    assert.ok(await panel.getByText('撤回街区').isEnabled());
    const fixed=await camera();
    const readMesh=()=>frame.evaluate(async()=>{
      const {morrisViewer:v}=await import('./src/world/morrisViewer.js');
      const hashes=[];
      for(const st of v.apostles.states) st.group.traverse(m=>{
        if(m.name!=='astra-terrace-fusion' || !m.visible)return;
        const positions=m.geometry.attributes.position.array;
        let h=0;
        for(const n of positions){
          if(!Number.isFinite(n)) throw Error('invalid mesh');
          h=Math.imul(h,31)+Math.round(n*10000)|0;
        }
        hashes.push(h);
      });
      return hashes;
    });
    const original=await readMesh();
    assert.ok(original.length);
    const toggle=async mode=>{
      await panel.locator('input[value="'+mode+'"]').check();
      await waitFor('预览街区');
      await shot(mode);
      const hint=await panel.locator('small').innerText();
      console.log(mode,await status(),hint);
      assert.match(hint,mode==='none'?/采样点位移 0\/[1-9]/:/采样点位移 [1-9]/);
      assert.match(hint,/→ 0 · 信使胶囊 .*受阻 0/);
      assert.deepEqual(await camera(),fixed);
      return readMesh();
    };
    const coast=panel.getByLabel('海岸配色');
    await coast.uncheck();
    await waitFor('预览街区');
    await shot('fusion-old');
    assert.deepEqual(await readMesh(),original);
    assert.deepEqual(await camera(),fixed);
    await coast.check();
    await waitFor('预览街区');
    const raw=await toggle('none');
    assert.notDeepEqual(raw,original);
    const dumb=await toggle('dumb');
    assert.notDeepEqual(dumb,raw);
    assert.notDeepEqual(dumb,original);
    assert.deepEqual(await toggle('hierarchical'),original);
    await action('对照原景');await waitFor('查看街区');await shot('original');
    const before=await camera();
    await action('查看街区');await waitFor('对照原景');await shot('candidate');
    assert.deepEqual(await camera(),before);
    console.log('same camera PASS');
    const box=await page.locator('#game').boundingBox();
    const x=box.x+box.width*.5,y=box.y+box.height*.45;
    await page.mouse.move(x,y);await page.mouse.wheel(0,-140);await settle();await settle();
    const zoom=await camera(); console.log('wheel changed camera',JSON.stringify(zoom)!==JSON.stringify(before));
    await page.mouse.down({button:'right'});await page.mouse.move(x+90,y+25,{steps:7});await page.mouse.up({button:'right'});
    await shot('orbit');
    console.log('orbit changed camera',JSON.stringify(await camera())!==JSON.stringify(zoom));
    const adjusted=await camera();
    await panel.locator('select').selectOption('relief');
    await action('预览山体');
    const views=[];
    for(const mode of ['hierarchical','none','dumb']){
      if(mode!=='hierarchical') await panel.locator('input[value="'+mode+'"]').check();
      await waitFor('预览山体');
      await shot('relief-'+mode);
      console.log(mode,await status(),await panel.locator('small').innerText());
      assert.match(await status(),/只看山体/);
      assert.deepEqual(await camera(),adjusted);
      const mesh=await readMesh();
      assert.ok(mesh.length);
      for(const prior of views) assert.notDeepEqual(prior,mesh);
      views.push(mesh);
      if(mode==='hierarchical'){
        await coast.uncheck();
        await waitFor('预览山体');
        await shot('relief-old');
        assert.deepEqual(await readMesh(),mesh);
        assert.deepEqual(await camera(),adjusted);
        await coast.check();
        await waitFor('预览山体');
      }
    }
    await action('撤回山体');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已撤回山体'));
    console.log(await status());
    await shot('reverted');
    assert.deepEqual(await state(),baseline);
    assert.deepEqual(errors,[]);
    console.log('PASS unchanged world and saves, no JS errors');
  }catch(e){console.error(await status());await shot('error');throw e;}
}finally{await browser.close();}
