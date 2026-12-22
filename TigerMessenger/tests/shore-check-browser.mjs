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
  // The live shoreline changes with the terrain. Count the returned polygons instead
  // of assuming every first-ring cell in every version is protected.
  await page.evaluate(()=>window.addEventListener('message',e=>{
    const cells=e.data?.result?.town?.ring?.polygons;
    if(e.source!==document.querySelector('#game').contentWindow||!cells)return;
    window.ringCounts=[1,2,3].map(d=>cells.filter(c=>c.distance===d&&c.allowed&&!c.occupied).length);
  }));
  for(let i=0;i<2;i++){
    await btn.click();
    await page.waitForFunction(()=>!document.querySelector('#scene-growth details section button').disabled);
    const report=await out.innerText();
    console.log(report);
    assert.match(report,/闭环数 1/);
    assert.match(report,/岸线采样（含闭合点） 657/);
    assert.ok(Number(report.match(/最大误差 (\S+)/)[1])<1e-6);
    assert.match(report,/存档列核对 [1-9]\d*/);
    const [,mapped,outside]=report.match(/岸点命中 (\d+) 界外 (\d+)/);
    assert.equal(Number(mapped)+Number(outside),656);
    assert.ok(Number(mapped)>0);
    const figure=btn.locator('..').locator('figure');
    const counts=await page.evaluate(()=>window.ringCounts);
    assert.ok(counts[2]>0);
    assert.ok((await figure.locator('figcaption').innerText()).includes(`圈允许空格 ${counts.join(' / ')}，`));
    console.log(await figure.locator('figcaption').innerText());
    await figure.getByText('放大查看').click();
    const canvas=figure.locator('dialog[open] canvas');
    await canvas.waitFor();
    const point=await canvas.evaluate(c=>{
      const pixels=c.getContext('2d').getImageData(0,0,800,800).data;
      // Choose an interior patch rather than the first anti-aliased edge pixel.
      const green=(x,y)=>{
        const i=4*(y*800+x);
        return pixels[i]<135 && pixels[i+1]>155 && pixels[i+2]>145;
      };
      for(let y=8;y<792;y++)for(let x=8;x<792;x++){
        if(green(x,y)&&green(x-3,y)&&green(x+3,y)&&green(x,y-3)&&green(x,y+3)){
          return {x:(x+.5)/800,y:(y+.5)/800};
        }
      }
    });
    assert.ok(point);
    await canvas.scrollIntoViewIfNeeded();
    const box=await canvas.boundingBox();
    await page.mouse.click(box.x+point.x*box.width,box.y+point.y*box.height);
    assert.match(await figure.locator('output').innerText(),/格号 \d+/);
    if(!i)await page.screenshot({path:join(tmpdir(),'shore-detail.png')});
    if(i)await figure.getByText('关闭').click();
    else await page.keyboard.press('Escape');
    await figure.locator(':scope > canvas').waitFor();
    assert.equal(await encoded(),baseline);
    assert.deepEqual(await state(),before);
  }
  await page.screenshot({path:join(tmpdir(),'shore-columns.png')});
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
