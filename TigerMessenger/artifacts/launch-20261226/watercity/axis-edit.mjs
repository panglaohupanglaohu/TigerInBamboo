import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=paris-louvre')
await p.waitForSelector('#publish-city')
await p.selectOption('#harbour','jiangnan')
await p.click('[data-tool=replace]');await p.mouse.click(563,250)
await p.screenshot({path:"axis/editor.png"});
await p.click('#publish-city')
console.log(await p.evaluate(()=>[document.querySelector('#edit output').textContent,JSON.parse(localStorage.getItem('apostles-cities-v2:paris-louvre')).finishes.slice(0,3)]));
const raw=await p.evaluate(()=>localStorage.getItem('apostles-cities-v2:paris-louvre'));
fs.writeFileSync('axis/editor-save.json',raw);
}finally{await b.close()}
