const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:800,height:600}});
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.waitForTimeout(1500);
console.log(JSON.stringify(await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone, bo=__dbg.env._baiqinBoulder;
 const stat=(m)=>{m.updateWorldMatrix(true,false); const g=m.geometry; const pos=g.attributes.position, n=g.attributes.normal; const nm=new T.Matrix3().getNormalMatrix(m.matrixWorld); const idx=g.index?g.index.array:null; const cnt=idx?idx.length:pos.count; let up=0,dn=0,tot=0; const v=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  for(let t=0;t<cnt;t+=3){for(let k=0;k<3;k++){v[k].fromBufferAttribute(pos, idx?idx[t+k]:t+k).applyMatrix4(m.matrixWorld);} const f=new T.Vector3().crossVectors(v[1].clone().sub(v[0]),v[2].clone().sub(v[0])).normalize(); const vn=new T.Vector3().fromBufferAttribute(n, idx?idx[t]:t).applyMatrix3(nm).normalize(); tot++; if(f.y>0.5){up++; if(vn.y<0) dn++;}}
  return {tot,faceUp:up,faceUpButVtxDown:dn, indexed:!!idx};};
 return {slab:stat(st), boulder:stat(bo)};
})));
}finally{await b.close()}})()
