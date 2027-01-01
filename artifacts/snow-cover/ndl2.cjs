const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(1500);
await p.evaluate(()=>{ const d=__dbg.director; const ou=d.update.bind(d); d.update=function(...a){const r=ou(...a); const cam=__dbg.camera; cam.up.set(0,1,0); cam.position.set(3.2,9.5,9.5); cam.lookAt(9.4,9.0,-4.2); cam.updateMatrixWorld(true); return r;};
 const pine=__dbg.birds.scroll.pine; const lods=[]; pine.traverse(o=>{if(o.isLOD)lods.push(o)}); window.__lods=lods;
 for(const l of lods){ l.autoUpdate=false; for(const lv of l.levels){ lv.object.visible = lv.object.geometry.attributes.position.count>100000; } }
});
await p.waitForTimeout(800);
await p.screenshot({path:'ndl6.png'});
console.log(await p.evaluate(()=>window.__lods.map(l=>l.levels.map(lv=>[lv.distance,lv.object.geometry.attributes.position.count,lv.object.visible]))));
}finally{await b.close()}})()
