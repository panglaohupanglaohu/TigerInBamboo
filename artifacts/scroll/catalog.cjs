const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1420,height:800}});
p.on('pageerror',e=>console.error(e.message));
await p.goto('http://localhost:8931/engine.html#evolution');
await p.waitForSelector('[data-asset=old-pine]',{timeout:9000});
let el=p.locator('#evo-creek');
await el.screenshot({path:'creek-assets.png'});
const ids=new Set();
for(let i=0;i<13;i++){
 for(const id of await el.locator('[data-bird]').evaluateAll(nodes=>nodes.map(n=>n.dataset.bird)))ids.add(id);
 if(i<12)await el.getByText('下一页').click();
}
if(ids.size!==100)throw Error(ids.size);
await el.locator('input').fill('灰喜鹊');
if(await el.locator('[data-bird]').count()!==8)throw Error('grey magpies');
await el.locator('input').fill('crane2');
console.log(await el.locator('[data-bird]').getAttribute('href'));
const popup=p.waitForEvent('popup');
await el.locator('[data-bird]').click();
const view=await popup;
await view.waitForFunction(()=>window.__dbg?.birds);
const id=await view.evaluate(()=>__dbg.birds.views[__dbg.director.birdIndex]?.id);
if(id!=='crane2')throw Error('wrong close-up '+id);
console.log('view',id);
}finally{await b.close()}})()
