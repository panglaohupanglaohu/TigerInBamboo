import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
await p.route('**/TigerMessenger/src/scene-authoring/studio.js*',r=>r.fulfill({contentType:'text/javascript',body:''}));
await p.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene',{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{
 const dir='/townscaper-web/REACodeRefactoring/src/';
 const {parcelGrid}=await import(dir+'build/parcelGrid.js'),{World}=await import(dir+'core/world.js'),{packCity}=await import(dir+'build/citySave.js');
 const w=new World(parcelGrid('legacy'));w.finishes=new Map();w.decks=new Map();
 let data=packCity('morris-lake',w);
 document.querySelector('#game').contentWindow.__tmLakeBuilder={read:()=>data,allowed:()=>true,maxLevel:8,save:v=>data=v};
 window.__tmCurrentScene='morris-lake';
});
await p.click('#live-full');
const f=p.frameLocator('#building-frame');
await f.locator('#publish-city').waitFor({timeout:90000});
console.log('editor',await f.locator('#edit output').textContent(),await f.locator('#harbour').isVisible());
await f.locator('#view').click({position:{x:470,y:230}});
console.log('click',await f.locator('#edit output').textContent());
await f.locator('#publish-city').click();
console.log('saved',await f.locator('#edit output').textContent(),await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('refactor'))));
}finally{await b.close()}
