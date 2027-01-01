import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=paris-star')
await p.waitForSelector('#publish-city')
await p.selectOption('#harbour','jiangnan')
await p.click('[data-tool=replace]');await p.mouse.click(620,300)
await p.screenshot({path:"radial/editor.png"});
await p.click('#publish-city')
console.log(await p.evaluate(()=>[document.querySelector('#edit output').textContent,JSON.parse(localStorage.getItem('apostles-cities-v2:paris-star')).finishes.slice(0,3)]));
const raw=await p.evaluate(()=>localStorage.getItem('apostles-cities-v2:paris-star'));
fs.writeFileSync('radial/editor-save.json',raw);
}finally{await b.close()}
