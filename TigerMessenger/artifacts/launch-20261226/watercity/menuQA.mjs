import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8766/WFCBuildingBuilder.html')
await p.waitForSelector('#game-editor')
console.log(await p.locator('#game-editor').getAttribute('href'))
await p.goto(await p.locator('#game-editor').getAttribute('href'))
for(const id of ['back-left','back-right','front-left','front-right','bay-1','bay-2']){
 await p.selectOption('#city-list',id)
 await p.waitForURL(url=>url.searchParams.get('city')===id,{timeout:4500})
 await p.waitForSelector('#publish-city')
 await p.waitForTimeout(350)
 console.log(id,await p.locator('#city-list').inputValue(),await p.locator('#stats').textContent())
}
}finally{await b.close()}
