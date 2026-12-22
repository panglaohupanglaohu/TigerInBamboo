const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:580}});
p.on('pageerror',e=>console.log(e.message));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))});
await p.route('**/src/ui/moonLakePresentation.js*',async r=>{
const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace(' const panel=', ' window.snap={camera,lake}; const panel=')});
});
await p.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,o){return original.call(this,t,t==='webgl2'?{...o,preserveDrawingBuffer:true}:o)}});
await p.goto('http://localhost:8931/TigerMessenger/',{waitUntil:'domcontentloaded'});
await p.waitForSelector('#dev-moon-review',{state:'attached',timeout:90000});
await p.evaluate(()=>{document.querySelector('#start-btn')?.click();document.querySelector('#dev-moon-review').click()});
await p.waitForSelector('#moon-lake-live-audit[data-audit]',{state:'attached'});
console.log(await p.evaluate(()=>JSON.parse(document.querySelector('#moon-lake-live-audit').dataset.audit).trees));
await p.addStyleTag({content:'body>*:not(canvas){visibility:hidden}'});
for(const label of ['溪涧松','全景']){
 await p.evaluate(label=>[...document.querySelectorAll('#moon-lake-live-review button')].find(b=>b.textContent===label)?.click(),label);
 await p.evaluate(()=>{const {camera:c,lake:l}=snap;const T=c.position.constructor;c.position.copy(l.group.localToWorld(new T(-6.75,2.4,12.95)));c.lookAt(l.group.localToWorld(new T(-7.35,2,7.5)));c.updateMatrixWorld(true)});
 await p.waitForTimeout(1000);
 console.log(await p.evaluate(async()=>{
 const {camera:c,lake}=snap;let scene=lake.group;while(scene.parent)scene=scene.parent;
 const T=await import('three'),root=lake.group;
 const canvas=[...document.querySelectorAll("canvas")].sort((a,b)=>b.width-a.width)[0];console.log(canvas.outerHTML);
 const ray=new T.Raycaster();ray.setFromCamera({x:0,y:0},c);
 const hits=ray.intersectObjects(scene.children,true).filter(h=>h.object.visible).slice(0,6).map(h=>[h.distance,h.object.name,h.object.parent?.name,h.object.material?.color?.getHexString?.()]);
 const a=[];root.traverseAncestors(o=>a.push([o.name,o.visible]));
 return [hits,root.worldToLocal(c.position.clone()).toArray(),c.near,a,canvas.outerHTML.slice(0,220)];
 }));
 const bytes=await p.evaluate(()=>[...document.querySelectorAll('canvas')].sort((a,b)=>b.width-a.width)[0].toDataURL());
 require('fs').writeFileSync(process.argv[2]+label+'.png',Buffer.from(bytes.split(',')[1],'base64'));
}
}finally{await b.close()}})()
