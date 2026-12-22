import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', {
  paths:[process.cwd(), join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
}));
const origin = 'http://localhost:8931';
const browser = await chromium.launch({channel:'chrome'});
try {
const page=await browser.newPage({viewport:{width:1550,height:900}});
await page.route('**/*',r=>r.request().url().startsWith(origin+'/') && !r.request().url().includes('authoringEmbed') && r.request().method()==='GET'?r.continue():r.abort());
// Isolate panel navigation from game loading. The live game is covered by
// scene-growth-browser and tidal-quarters-browser.
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(10000);
const base=origin+'/TigerMessenger/pipeline.html?learningFocus=all';
await page.goto(base+'#scene',{waitUntil:'domcontentloaded'});
const step=key=>page.locator('#workflow-bar>button[data-step='+key+']').click();
const action=key=>page.locator('#learning-actions>button[data-action='+key+']').click();
const visible=selector=>page.locator(selector).first().isVisible();
await page.locator('#workflow-bar').waitFor();
const frame=await page.locator('#game').elementHandle();
const picker=await page.locator('#scene').elementHandle();
for(const key of ['live','compose','review','records']){
  await step(key);
  assert.equal(await visible('.viewer-main .viewport'),key!=='records');
  assert.equal(await visible('.pipe-region'),key==='compose');
  assert.equal(await visible('#scan-report'),key==='records');
  assert.equal(await visible('#workflow-bar .pipe-tabs'),key==='compose');
}
// A pending candidate must keep its own controls in Review. A hidden
// tier must stay hidden even if it also contains a pending candidate.
await step('review');
await page.evaluate(()=>{
  const region=document.querySelector('.pipe-region');
  for(const hidden of [false,true]){
    const pane=document.createElement('div');
    pane.className='tier-pane test-candidate';
    pane.hidden=hidden;
    pane.innerHTML='<div class="tier-main">draft</div><aside class="tier-agent"><div class="agent-actions"><button>compare</button></div><div class="agent-result">report</div></aside>';
    region.append(pane);
  }
});
assert.ok(await visible('.test-candidate .agent-actions button'));
assert.ok(await visible('.test-candidate .agent-result'));
assert.ok(!await visible('.test-candidate .tier-main'));
assert.ok(!await visible('.test-candidate[hidden] .agent-actions'));
await page.locator('.test-candidate').evaluateAll(nodes=>nodes.forEach(node=>node.remove()));
assert.ok(!await visible('.pipe-region'));
await step('library');
assert.equal(await visible('#capability-sidebar'),false);
await step('live');
await page.goto(base+'#learning');
await action('plan');
assert.ok(await visible('#scene-growth>details:first-child'));
assert.ok(!await visible('#growth-guide'));
await action('grow');
assert.ok(!await visible('#scene-growth>details:first-child'));
assert.ok(await visible('#growth-guide'));
await action('queue');
assert.equal(await page.locator('#learning-workshop').getAttribute('data-learning-view'),'lineage');
await action('trace');
await page.locator('#learning-stats summary').click();
assert.ok(await visible('.learning-metrics'));
await page.locator('#system-tab').click();
assert.ok(await frame.evaluate(el=>el===document.querySelector('#game')));
assert.ok(await picker.evaluate(el=>el===document.querySelector('#scene')));
await page.goto(origin+'/TigerMessenger/pipeline.html?work=plan#learning',{waitUntil:'domcontentloaded'});
await page.locator('#learning-actions [data-action=plan][aria-pressed=true]').waitFor();
await page.setViewportSize({width:390,height:830});
await page.locator('#theme-toggle').click();
for(const key of ['plan','grow']){
  await action(key);
  assert.ok(await page.locator('#scene-growth').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
}
assert.deepEqual(errors,[]);
console.log('PASS workshop navigation, same iframe and scene picker, hash, deep link and mobile');
}finally{await browser.close()}
