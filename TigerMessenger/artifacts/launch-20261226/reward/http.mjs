import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.stack));
p.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url())});
await p.route('**/TigerMessenger/index.html*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
await p.goto('http://localhost:8931/TigerMessenger/pipeline.html#scene');
await p.waitForTimeout(4600);
}finally{await b.close()}
