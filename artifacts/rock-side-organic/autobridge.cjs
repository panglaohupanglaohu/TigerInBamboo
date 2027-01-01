
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const tag=process.argv[2]||'auto1';
const GAP=+(process.argv[3]||0.08);
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1024,height:660}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(1000);
for(let i=0;i<3;i++){ await p.evaluate(()=>document.querySelector('[data-preset=scroll]').click()); await p.evaluate(()=>{const d=__dbg.director;for(let i=0;i<120;i++)d.update(.05);}); }
const info=await p.evaluate(async(GAP)=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry, pos=geo.attributes.position, n=pos.count;
 const mw=st.matrixWorld, inv=mw.clone().invert();
 const e=mw.elements;
 const W=i=>{const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);return [e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]];};
 const TOL=0.008;
 const WW=[]; for(let i=0;i<n;i++) WW.push(W(i));
 const parent=new Int32Array(n); for(let i=0;i<n;i++) parent[i]=i;
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]]; i=parent[i];} return i;};
 const uni=(a,b)=>{a=find(a);b=find(b); if(a!==b) parent[b]=a;};
 const g=new Map(); const key=(x,y,z)=>Math.floor(x/TOL)+','+Math.floor(y/TOL)+','+Math.floor(z/TOL);
 for(let i=0;i<n;i++){const k=key(...WW[i]); let a=g.get(k); if(!a) g.set(k,a=[]); a.push(i);}
 for(let i=0;i<n;i++){
  const [x,y,z]=WW[i]; const bx=Math.floor(x/TOL),by=Math.floor(y/TOL),bz=Math.floor(z/TOL);
  for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++)for(let d=-1;d<=1;d++){
   const arr=g.get((bx+a)+','+(by+c)+','+(bz+d)); if(!arr) continue;
   for(const o of arr){ if(o<=i) continue; if(Math.hypot(WW[o][0]-x,WW[o][1]-y,WW[o][2]-z)<=TOL) uni(i,o); }
  }
 }
 const sum=new Map();
 for(let i=0;i<n;i++){const r=find(i); let s=sum.get(r); if(!s) sum.set(r,s=[0,0,0,0]); s[0]+=WW[i][0]; s[1]+=WW[i][1]; s[2]+=WW[i][2]; s[3]++;}
 const pv=new T.Vector3();
 for(let i=0;i<n;i++){
  const s=sum.get(find(i)); if(s[3]<2) continue;
  pv.set(s[0]/s[3], s[1]/s[3], s[2]/s[3]).applyMatrix4(inv);
  pos.setXYZ(i,pv.x,pv.y,pv.z);
 }
 pos.needsUpdate=true;
 const idm=new Map(); const uid=new Int32Array(n); const rep=[];
 for(let i=0;i<n;i++){
  const w=W(i); const k=Math.round(w[0]*1e4)+','+Math.round(w[1]*1e4)+','+Math.round(w[2]*1e4);
  let u=idm.get(k); if(u===undefined){u=rep.length; idm.set(k,u); rep.push(i);} uid[i]=u;
 }
 const ec=new Map();
 for(let t=0;t<n;t+=3){
  const a=uid[t], b=uid[t+1], c=uid[t+2];
  for(const [q,r] of [[a,b],[b,c],[c,a]]){ if(q===r) continue; const k=Math.min(q,r)+','+Math.max(q,r); let ed=ec.get(k); if(!ed) ec.set(k,ed={c:0,a:q,b:r}); ed.c++; }
 }
 const bedges=[];
 for(const ed of ec.values()) if(ed.c===1) bedges.push(ed);
 const UP=rep.map(i=>W(i));
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const proj=v=>{const q=new T.Vector3(v[0],v[1],v[2]).project(cam); return [(q.x*.5+.5)*1024, (-q.y*.5+.5)*660];};
 const midE=ed=>{const A=UP[ed.a], B=UP[ed.b]; return [(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2];};
 const cell=GAP;
 const hg=new Map();
 const hk=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
 bedges.forEach((ed,i)=>{const m=midE(ed); const k=hk(...m); let a=hg.get(k); if(!a) hg.set(k,a=[]); a.push(i);});
 const distPS=(p,a,b)=>{
  const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]]; const ap=[p[0]-a[0],p[1]-a[1],p[2]-a[2]];
  const L=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2]||1e-12;
  let t=(ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2])/L; t=Math.max(0,Math.min(1,t));
  return Math.hypot(p[0]-(a[0]+ab[0]*t), p[1]-(a[1]+ab[1]*t), p[2]-(a[2]+ab[2]*t));
 };
 const pairs=[];
 const used=new Set();
 for(let i=0;i<bedges.length;i++){
  const ed=bedges[i]; const m=midE(ed);
  const s=proj(m);
  if(s[0]<400 || s[0]>900 || s[1]<430 || s[1]>700) continue;
  let best=GAP, bj=-1;
  const bx=Math.floor(m[0]/cell), by=Math.floor(m[1]/cell), bz=Math.floor(m[2]/cell);
  for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++)for(let d=-1;d<=1;d++){
   const arr=hg.get((bx+a)+','+(by+c)+','+(bz+d)); if(!arr) continue;
   for(const j of arr){
    if(j===i) continue;
    const o=bedges[j];
    if(o.a===ed.a||o.a===ed.b||o.b===ed.a||o.b===ed.b) continue;
    const dd=distPS(m, UP[o.a], UP[o.b]);
    if(dd<best && dd>0.012){ best=dd; bj=j; }
   }
  }
  if(bj<0) continue;
  const k=Math.min(i,bj)+','+Math.max(i,bj);
  if(used.has(k)) continue;
  used.add(k);
  pairs.push([i,bj,+best.toFixed(3), s.map(v=>Math.round(v))]);
 }
 const attrs=Object.keys(geo.attributes);
 const bucket={}; for(const name of attrs) bucket[name]=[];
 const pushV=(src)=>{ for(const name of attrs){ const at=geo.attributes[name]; const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push(at.array[src*s+k]); } };
 const tri=(a,b,c)=>{ pushV(a); pushV(b); pushV(c); };
 let added=0;
 for(const [i,j] of pairs){
  const A=bedges[i], B=bedges[j];
  const a0=rep[A.a], a1=rep[A.b], b0=rep[B.a], b1=rep[B.b];
  const d00=Math.hypot(...UP[A.a].map((v,k)=>v-UP[B.a][k]));
  const d01=Math.hypot(...UP[A.a].map((v,k)=>v-UP[B.b][k]));
  let p0,p1;
  if(d00<=d01){ p0=b0; p1=b1; } else { p0=b1; p1=b0; }
  tri(a0,a1,p1); tri(a0,p1,p0);
  tri(a0,p1,a1); tri(a0,p0,p1);
  added+=4;
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd=geo.attributes.aSide;
 for(let i=n;i<sd.count;i++) sd.setX(i,1);
 sd.needsUpdate=true;
 return {bedges:bedges.length, pairs:pairs.length, added, sample:pairs.slice(0,20), matSide:st.material.side};
},GAP);
console.log(JSON.stringify(info).slice(0,3500));
const out='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/';
await p.screenshot({path:out+tag+'_side.png'});
await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; let scene=st; while(scene.parent) scene=scene.parent;
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_only.png'});
console.log('errs',errs.length,errs);
}finally{await b.close()}})()
