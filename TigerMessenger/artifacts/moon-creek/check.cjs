const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1100,height:780}});
p.on('pageerror',e=>console.log(e.message));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))});
await p.goto('http://localhost:8931/TigerMessenger/',{waitUntil:'domcontentloaded'});
await p.waitForSelector('#dev-moon-review',{state:'attached',timeout:90000});
await p.evaluate(()=>{document.querySelector('#start-btn')?.click();document.querySelector('#dev-moon-review').click()});
await p.waitForSelector('#moon-lake-live-audit[data-audit]',{state:'attached'});
console.log(await p.evaluate(()=>JSON.parse(document.querySelector('#moon-lake-live-audit').dataset.audit).trees));
await p.addStyleTag({content:'body>*:not(canvas){visibility:hidden}'});
for(const label of ['溪涧松','全景']){
 await p.evaluate(label=>[...document.querySelectorAll('#moon-lake-live-review button')].find(b=>b.textContent===label)?.click(),label);
 await p.waitForTimeout(1000);
 await p.screenshot({path:process.argv[2]+label+'.png',timeout:120000});
}
}finally{await b.close()}})()
