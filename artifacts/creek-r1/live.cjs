const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1160,height:700}});
await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith('http://localhost:8931/')?r.continue():r.abort());
p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:8931/frontend/evo/creek-r1/tiger.html?evoCompare=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.tiger?.group?.userData?.tigerV3,null,{timeout:45000}).catch(()=>{});
console.log(await p.evaluate(()=>[window.__dbg?.tiger,window.__dbg?.cub].map(a=>{if(!a)return null;let nodes=0;a.group.traverse(o=>{if(o.userData.blenderSourceNode!=null)nodes++});return {nodes,v3:!!a.group.userData.tigerV3,position:a.group.position.toArray()}})));
await p.waitForTimeout(2200);await p.screenshot({path:'live.png'});
}finally{await b.close()}})()
