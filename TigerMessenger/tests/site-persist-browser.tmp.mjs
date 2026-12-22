// 验证：中式木台选址在页面刷新后保持（localStorage 持久化）
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage();
 const origin='http://localhost:8931';
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 await page.goto(origin+'/TigerMessenger/pipeline.html?learningFocus=all&work=plan#learning',{waitUntil:'domcontentloaded'});
 const sel=page.locator('select[aria-label="中式木台选址"]');
 await sel.waitFor();
 const initial=await sel.inputValue();
 console.log('initial value (no storage):',initial);
 await sel.selectOption('apostles');
 await page.waitForTimeout(300);
 const stored=await page.evaluate(()=>localStorage.getItem('tm.portico.site.v1'));
 console.log('stored after select:',stored);
 if(stored!=='apostles')throw Error('选择未写入 localStorage');
 await page.reload({waitUntil:'domcontentloaded'});
 const sel2=page.locator('select[aria-label="中式木台选址"]');
 await sel2.waitFor();
 const restored=await sel2.inputValue();
 console.log('value after reload:',restored);
 if(restored!=='apostles')throw Error('刷新后选址未恢复，仍是 '+restored);
 // 坏值防御：写入非法值后刷新应回退默认
 await page.evaluate(()=>localStorage.setItem('tm.portico.site.v1','bogus'));
 await page.reload({waitUntil:'domcontentloaded'});
 const sel3=page.locator('select[aria-label="中式木台选址"]');
 await sel3.waitFor();
 const fallback=await sel3.inputValue();
 console.log('fallback with bogus storage:',fallback);
 if(fallback==='bogus')throw Error('非法存储值未被拒绝');
 console.log('PASS site selection persists across reload');
}catch(e){console.error('FAIL',e.message);process.exitCode=1;}
finally{await browser.close();}
