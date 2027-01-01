import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.goto('http://localhost:8931/townscaper-web/REACodeRefactoring/WFCBuildingBuilder.html?city=bay-2')
await p.waitForSelector('#publish-city',{timeout:8000})
await p.click('#full');await p.waitForTimeout(400);console.log('full',await p.evaluate(()=>!!document.fullscreenElement));await p.click('#full')
await p.waitForTimeout(400);await p.screenshot({path:'city-editor.png'})
const info=()=>p.locator('#edit output').innerText()
await p.mouse.click(480,300);console.log(await info());await p.click('#publish-city')
const saved=()=>p.evaluate(()=>localStorage.getItem('apostles-cities-v2:bay-2'))
const raw=await saved();console.log(await info(),raw.length)
await p.reload();await p.waitForTimeout(750);console.log(await info());await p.click('#publish-city');console.log('identical',raw===await saved())
await p.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene',{waitUntil:'domcontentloaded'})
await p.locator('#live-full').click({timeout:10000});await p.waitForTimeout(450);console.log('workshop',await p.evaluate(()=>[!!document.fullscreenElement,document.querySelector('#game').offsetHeight,document.querySelector('#city-editor').href]))
}finally{await b.close()}
