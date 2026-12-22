const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1160,height:700}});
await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith('http://localhost:8931/')?r.continue():r.abort());
p.on("requestfailed",r=>console.log("blocked",r.method(),r.url()));
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,300))});
p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:8931/'+(process.argv[2]||'')+'tiger.html?plum=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:12000});
console.log(await p.evaluate(()=>{
 const {plums,flock}=__dbg.birds;
 const points=plums.flatMap(p=>[...p.userData.seats,...p.userData.refuge]);
 if(plums.length!==1||points.length!==72||new Set(points.map(p=>p.toArray().join())).size!==72||!points.every(p=>p.toArray().every(Number.isFinite)))throw Error("perches");
 return [plums.length,points.length,flock.length];
}));
await p.addStyleTag({content:'.ie-hud,.hud,.agent-panel,.collapsible{visibility:hidden}'});
for(let i=0;i<2;i++){
 if(i)await p.evaluate(i=>document.querySelector(i===1?'[data-preset=birds]':'[data-preset=plum]').click(),i);
 await p.evaluate(()=>{const {director:d}=__dbg;for(let i=0;i<70;i++)d.update(.05)});
 await p.waitForTimeout(370);
 if(i===1 && !(await p.evaluate(()=>__dbg.director.preset==="birds"))) throw Error("camera");
 await p.screenshot({path:'plum'+i+'.png'});
}
}finally{await b.close()}})()
