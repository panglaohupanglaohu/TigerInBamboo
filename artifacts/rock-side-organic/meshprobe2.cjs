
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1024,height:660}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.waitForTimeout(600);
for(let i=0;i<3;i++){ await p.evaluate(()=>document.querySelector('[data-preset=scroll]').click()); await p.evaluate(()=>{const d=__dbg.director;for(let i=0;i<120;i++)d.update(.05);}); }
const info=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone;
 const meshes=[]; st.traverse(o=>{if(o.isMesh) meshes.push(o);});
 const cam=__dbg.camera;
 const rc=new T.Raycaster();
 const out=[];
 for(let sy=420; sy<=560; sy+=20){
  for(let sx=760; sx<=920; sx+=20){
   const ndc=new T.Vector2(sx/1024*2-1, -(sy/660*2-1));
   rc.setFromCamera(ndc, cam);
   const hits=rc.intersectObjects(meshes, false);
   const ds=hits.slice(0,4).map(h=>+h.distance.toFixed(3));
   out.push([sx,sy,hits.length,ds]);
  }
 }
 return out;
});
for(const r of info) console.log(r.join(' '));
}finally{await b.close()}})()
