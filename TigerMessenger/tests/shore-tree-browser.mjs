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
  await page.goto(origin+'/TigerMessenger/pipeline.html?learningView=tree#learning',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#scene option').length>=10,null,{timeout:240000});
  for(const [line,depth] of [['grid','0'],['shore','2']]){
    const row=page.locator('.ctree-line[data-line="'+line+'"]');
    if(!await row.evaluate(n=>n.classList.contains('selected')))await row.click();
    const card=page.locator('.ctree-drawer [data-shore-node]');
    await card.waitFor();
    const sel=card.getByLabel('岸线核验步骤');
    assert.equal(await sel.inputValue(),line==='grid'?'0':'3');
    await sel.selectOption(depth);
    await card.getByText('核验莫西斯湖实景岸线').click();
    await page.waitForFunction(()=>!document.querySelector('[data-shore-node] select').disabled,null,{timeout:90000});
    const text=await card.locator('section[data-shore-check] > output').innerText();
    console.log(line,text.slice(0,155));
    assert.match(text,/PipeLineEngine.*\nshore.locate 656/);
    if(line==='grid') assert.doesNotMatch(text,/shore.neighbors/);
    else {
      assert.match(text,/shore.neighbors/);
      assert.match(await card.locator('figcaption').innerText(),/0 \/ [1-9]\d*/);
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({path:join(tmpdir(),'tree-shore.png')});
    }
    await card.getByText('清除结果').click();
    assert.equal(await card.locator('figure').count(),0);
    assert.equal(await card.locator('output').innerText(),'');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS');
} finally{await browser.close();}
