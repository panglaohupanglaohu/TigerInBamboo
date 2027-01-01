
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1024,height:660}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(1000);
for(let i=0;i<3;i++){ await p.evaluate(()=>document.querySelector('[data-preset=scroll]').click()); await p.evaluate(()=>{const d=__dbg.director;for(let i=0;i<120;i++)d.update(.05);}); }
const info=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,true);
 const cam=__dbg.camera;
 const rc=new T.Raycaster();
 const rows=[];
 for(const y of [540,580,620]){
  const row=[];
  for(let x=440;x<=540;x+=4){
   rc.setFromCamera(new T.Vector2(x/1024*2-1, -(y/660*2-1)), cam);
   const hs=rc.intersectObject(st,true);
   row.push([x, hs.length, hs[0]?+hs[0].distance.toFixed(3):null, hs[0]?hs[0].point.toArray().map(v=>+v.toFixed(2)):null, hs[0]?hs[0].face.normal.toArray().map(v=>+v.toFixed(2)):null]);
  }
  rows.push({y,row});
 }
 return rows;
});
console.log(JSON.stringify(info,null,0));
}finally{await b.close()}})()
