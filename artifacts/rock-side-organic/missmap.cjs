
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
 const rows=[];
 for(let sy=390; sy<=640; sy+=4){
  let line='';
  for(let sx=700; sx<=980; sx+=4){
   const ndc=new T.Vector2((sx+0.5)/1024*2-1, -((sy+0.5)/660*2-1));
   rc.setFromCamera(ndc, cam);
   const hits=rc.intersectObjects(meshes, false);
   line += hits.length? (hits.length>1?'+':'.') : ' ';
  }
  rows.push(String(sy).padStart(3,' ')+' '+line);
 }
 return rows;
});
console.log(info.join('\n'));
}finally{await b.close()}})()
