
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1024,height:660}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.waitForTimeout(800);
for(let i=0;i<3;i++){ await p.evaluate(()=>document.querySelector('[data-preset=scroll]').click()); await p.evaluate(()=>{const d=__dbg.director;for(let i=0;i<120;i++)d.update(.05);}); }
const info=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone;
 const meshes=[]; st.traverse(o=>{if(o.isMesh) meshes.push(o);});
 const cam=__dbg.camera;
 const rc=new T.Raycaster();
 const samples=[];
 for(const [sx,sy] of [[820,470],[850,500],[800,450],[880,520],[760,480],[500,600],[300,560],[600,300]]){
  const ndc=new T.Vector2(sx/1024*2-1, -(sy/660*2-1));
  rc.setFromCamera(ndc, cam);
  const hits=rc.intersectObjects(meshes, true).slice(0,3).map(h=>({name:h.object.name, parent:h.object.parent&&h.object.parent.name, dist:+h.distance.toFixed(3), p:h.point.toArray().map(v=>+v.toFixed(2)), face:h.faceIndex}));
  samples.push({sx,sy,hits});
 }
 return {meshes:meshes.map(m=>[m.name,m.geometry.attributes.position.count,m.visible]), samples};
});
console.log(JSON.stringify(info,null,1));
}finally{await b.close()}})()
