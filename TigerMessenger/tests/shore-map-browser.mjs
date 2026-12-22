import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  await page.goto('http://localhost:8931/TigerMessenger/src/scene-authoring/shore-map.js');
  await page.evaluate(async()=>{
    const {shoreMap}=await import('./shore-map.js');
    const pts=[[0,0],[10,0],[10,10],[0,10]];
    document.body.replaceChildren(shoreMap({line:pts,freeByRing:[0,0,0],
      polygons:[{id:0,allowed:false,hit:true,occupied:true,pts}]}));
  });
  for(const width of [390,1280]){
    await page.setViewportSize({width,height:820});
    await page.getByText('放大查看').click();
    const canvas=page.locator('dialog[open] canvas');
    await canvas.click();
    assert.match(await page.locator('output').innerText(),/格号 0 .*受限.*占用/);
    await canvas.click({position:{x:3,y:3}});
    assert.equal(await page.locator('output').innerText(),'');
    await page.keyboard.press('Escape');
    await page.locator('figure > canvas').waitFor();
  }
  console.log('PASS shore map id zero, occupied, outside, modal and mobile');
} finally{ await browser.close(); }
