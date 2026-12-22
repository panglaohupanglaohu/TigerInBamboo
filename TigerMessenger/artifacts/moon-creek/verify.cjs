const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:580}});
p.on('pageerror',e=>console.log(e.message));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))});
await p.route('**/src/ui/moonLakePresentation.js*',async r=>{
const res=await r.fetch();await r.fulfill({response:res,body:(await res.text()).replace(' const panel=', ' window.snap={camera,lake}; const panel=')});
});
await p.goto('http://localhost:8931/TigerMessenger/',{waitUntil:'domcontentloaded'});
await p.waitForSelector('#dev-moon-review',{state:'attached',timeout:90000});
await p.evaluate(()=>{document.querySelector('#start-btn')?.click();document.querySelector('#dev-moon-review').click()});
await p.waitForSelector('#moon-lake-live-audit[data-audit]',{state:'attached'});
console.log(await p.evaluate(()=>JSON.parse(document.querySelector('#moon-lake-live-audit').dataset.audit).trees));
await p.addStyleTag({content:'body>*:not(canvas){visibility:hidden}'});
for(const label of ['溪涧松','全景']){
 await p.evaluate(label=>[...document.querySelectorAll('#moon-lake-live-review button')].find(b=>b.textContent===label)?.click(),label);
 await p.waitForTimeout(1000);
 const data=await p.evaluate(async()=>{
  const {camera,lake}=snap;
  const T=await import("three");
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  r.setSize(980,710);
  const scene=new T.Scene();scene.background=new T.Color(0xb9d9dc);
  const sun=new T.DirectionalLight(0xffedd9,2.2);sun.position.set(4,8,6).applyQuaternion(lake.group.quaternion);
  scene.add(sun,new T.AmbientLight(0xffffff,1.5));
  const group=lake.group,old=group.parent;
  scene.add(group);
  try{r.render(scene,camera);return r.domElement.toDataURL()}finally{old.add(group);r.dispose()}
 });
 require('fs').writeFileSync(process.argv[2]+label+'.png',Buffer.from(data.split(',')[1],'base64'));
}
}finally{await b.close()}})()
