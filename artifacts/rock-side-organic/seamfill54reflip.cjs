
const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const tag=process.argv[2]||'sf1';
const MODE=process.argv[3]||'cam';
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1024,height:660}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8931/tiger.html?scroll=1',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:30000});
await p.evaluate(()=>__dbg.engine.command({type:"jump",hour:11}));
await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
await p.waitForTimeout(1000);
for(let i=0;i<3;i++){ await p.evaluate(()=>document.querySelector('[data-preset=scroll]').click()); await p.evaluate(()=>{const d=__dbg.director;for(let i=0;i<120;i++)d.update(.05);}); }
await p.evaluate((g)=>{window.__AMP=g[4]; window.__NR=g[5]; window.__DR=g[6]; window.__GAP=g[0]; window.__NOSHELL=g[1]; window.__MAXEXT=g[3]; window.__RED=g[2];}, [+(process.argv[4]||0.09), !!process.env.NOSHELL, !!process.env.RED, +(process.env.MAXEXT||1.2), +(process.env.AMP||0), +(process.env.NR||0.28), +(process.env.DR||0.55)]);
const info=await p.evaluate(async(MODE)=>{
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
 const ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a))); return t*t*(3-2*t);};
 st.traverse(o=>{
  if(!o.isMesh || !o.geometry.attributes.aSide) return;
  const gg=o.geometry, ps=gg.attributes.position, sd=gg.attributes.aSide, idx=gg.index;
  o.updateWorldMatrix(true,false);
  const ee=o.matrixWorld.elements;
  const WW2=i=>{const x=ps.getX(i),y=ps.getY(i),z=ps.getZ(i);return [ee[0]*x+ee[4]*y+ee[8]*z+ee[12], ee[1]*x+ee[5]*y+ee[9]*z+ee[13], ee[2]*x+ee[6]*y+ee[10]*z+ee[14]];};
  const triN=idx?idx.count/3:ps.count/3; const VI=k=>idx?idx.getX(k):k;
  const acc=new Float32Array(sd.count), cnt=new Float32Array(sd.count);
  for(let t=0;t<triN;t++){
   const ia=VI(t*3), ib=VI(t*3+1), ic=VI(t*3+2);
   const a=WW2(ia), b=WW2(ib), c=WW2(ic);
   const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2], vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
   let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; ny/=l;
   const w=1-ss(.82,.98,ny);
   for(const i of [ia,ib,ic]){ acc[i]+=w; cnt[i]++; }
  }
  for(let i=0;i<sd.count;i++) sd.setX(i, Math.max(sd.getX(i), cnt[i]?acc[i]/cnt[i]:0));
  sd.needsUpdate=true;
 });
 const nearest=(q)=>{
  let best=1e9, bi=0;
  for(let i=0;i<pos.count;i++){
   const w=W(i);
   const d=(w[0]-q[0])**2+(w[1]-q[1])**2+(w[2]-q[2])**2;
   if(d<best){best=d; bi=i;}
  }
  return bi;
 };
 const left=[[5.438,1.317,1.753],[5.47,1.363,1.749],[5.51,1.401,1.742],[5.55,1.442,1.734],[5.589,1.483,1.727],[5.628,1.526,1.719],[5.668,1.569,1.712],[5.708,1.612,1.705],[5.749,1.655,1.698],[5.804,1.7,1.708],[5.856,1.749,1.714],[5.905,1.8,1.718],[5.955,1.852,1.721],[6.005,1.903,1.725],[6.058,1.953,1.729],[6.114,2.000,1.735],[6.165,2.051,1.740]];
 const right=[[5.456,1.299,1.751],[5.511,1.320,1.744],[5.555,1.355,1.740],[5.601,1.391,1.738],[5.643,1.431,1.734],[5.684,1.474,1.732],[5.723,1.519,1.727],[5.762,1.564,1.723],[5.804,1.606,1.719],[5.853,1.657,1.725],[5.908,1.703,1.730],[5.955,1.758,1.731],[6.011,1.805,1.734],[6.069,1.851,1.738],[6.127,1.896,1.742],[6.183,1.944,1.744],[6.239,1.990,1.749]];
 const Li=left.map(nearest), Ri=right.map(nearest);
 const camPos=__dbg.camera.getWorldPosition(new T.Vector3());
 const attrs=Object.keys(geo.attributes);
 const bucket={}; for(const name of attrs) bucket[name]=[];
 const pushV=(src)=>{ for(const name of attrs){ const at=geo.attributes[name]; const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push(at.array[src*s+k]); } };
 const faceN=(a,b,c)=>{
  const A=W(a),B=W(b),C=W(c);
  const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2], vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];
  return [uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx, (A[0]+B[0]+C[0])/3,(A[1]+B[1]+C[1])/3,(A[2]+B[2]+C[2])/3];
 };
 const triCam=(a,b,c)=>{
  const f=faceN(a,b,c);
  const vx=camPos.x-f[3], vy=camPos.y-f[4], vz=camPos.z-f[5];
  const dot=f[0]*vx+f[1]*vy+f[2]*vz;
  if(dot>=0){ pushV(a); pushV(b); pushV(c); }
  else { pushV(a); pushV(c); pushV(b); }
 };
 const dist=(a,b)=>{const A=W(a),B=W(b); return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]);};
 let i=0,j=0, added=0;
 while(i<Li.length-1 || j<Ri.length-1){
  if(i<Li.length-1 && (j===Ri.length-1 || dist(Li[i+1], Ri[j]) <= dist(Li[i], Ri[j+1]))){
   triCam(Li[i], Li[i+1], Ri[j]); i++; added++;
  } else {
   triCam(Ri[j], Ri[j+1], Li[i]); j++; added++;
  }
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd=geo.attributes.aSide;
 for(let k=n;k<sd.count;k++) sd.setX(k,1);
 sd.needsUpdate=true;

 const left2=[[6.010,1.587,1.427],[5.990,1.519,1.431],[5.959,1.459,1.451],[5.913,1.402,1.435],[5.869,1.365,1.441],[5.814,1.341,1.447],[5.760,1.318,1.450],[5.715,1.283,1.456]];
 const right2=[[5.924,1.400,1.479],[5.881,1.361,1.490],[5.838,1.322,1.499],[5.787,1.292,1.495],[5.737,1.267,1.489],[5.633,1.303,1.527]];
 const L2=left2.map(nearest), R2=right2.map(nearest);
 i=0; j=0;
 while(i<L2.length-1 || j<R2.length-1){
  if(i<L2.length-1 && (j===R2.length-1 || dist(L2[i+1], R2[j]) <= dist(L2[i], R2[j+1]))){
   triCam(L2[i], L2[i+1], R2[j]); i++; added++;
  } else {
   triCam(R2[j], R2[j+1], L2[i]); j++; added++;
  }
 }


 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd2=geo.attributes.aSide;
 for(let k=0;k<sd2.count;k++) if(k>=n) sd2.setX(k,1);
 sd2.needsUpdate=true;


 const left3=[[5.708,1.612,1.705],[5.668,1.568,1.712],[5.628,1.526,1.719],[5.591,1.482,1.728],[5.550,1.442,1.734],[5.510,1.401,1.742],[5.470,1.363,1.749],[5.438,1.317,1.753]];
 const right3=[[5.642,1.556,1.809],[5.626,1.491,1.820],[5.575,1.463,1.827],[5.552,1.404,1.834],[5.516,1.362,1.843],[5.475,1.325,1.850]];
 const L3=left3.map(nearest), R3=right3.map(nearest);
 i=0; j=0;
 while(i<L3.length-1 || j<R3.length-1){
  if(i<L3.length-1 && (j===R3.length-1 || dist(L3[i+1], R3[j]) <= dist(L3[i], R3[j+1]))){
   triCam(L3[i], L3[i+1], R3[j]); i++; added++;
  } else {
   triCam(R3[j], R3[j+1], L3[i]); j++; added++;
  }
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd3=geo.attributes.aSide;
 for(let k=0;k<sd3.count;k++) if(k>=n) sd3.setX(k,1);
 sd3.needsUpdate=true;


 const left4=[[5.687,1.512,1.819],[5.642,1.556,1.809],[5.626,1.491,1.820],[5.575,1.463,1.827],[5.552,1.404,1.834],[5.516,1.362,1.843],[5.475,1.325,1.850]];
 const right4=[[5.633,1.524,1.907],[5.611,1.546,1.906],[5.584,1.494,1.914],[5.552,1.448,1.924],[5.563,1.435,1.926],[5.484,1.363,1.946],[5.490,1.354,1.947]];
 const L4=left4.map(nearest), R4=right4.map(nearest);
 i=0; j=0;
 while(i<L4.length-1 || j<R4.length-1){
  if(i<L4.length-1 && (j===R4.length-1 || dist(L4[i+1], R4[j]) <= dist(L4[i], R4[j+1]))){
   triCam(L4[i], L4[i+1], R4[j]); i++; added++;
  } else {
   triCam(R4[j], R4[j+1], L4[i]); j++; added++;
  }
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd4=geo.attributes.aSide;
 for(let k=0;k<sd4.count;k++) if(k>=n) sd4.setX(k,1);
 sd4.needsUpdate=true;


 const left5=[[8.482,1.738,4.635],[8.338,1.691,4.616],[8.203,1.632,4.572],[8.204,1.644,4.582],[8.096,1.537,4.606],[8.245,1.496,4.679],[8.116,1.469,4.661],[7.979,1.455,4.658]];
 const right5=[[8.501,1.644,4.787],[8.366,1.62,4.785],[8.231,1.595,4.782],[8.096,1.576,4.777],[7.965,1.545,4.756],[7.843,1.506,4.711],[7.714,1.496,4.708]];
 const L5=left5.map(nearest), R5=right5.map(nearest);
 const before5=bucket.position.length;
 i=0; j=0;
 while(i<L5.length-1 || j<R5.length-1){
  if(i<L5.length-1 && (j===R5.length-1 || dist(L5[i+1], R5[j]) <= dist(L5[i], R5[j+1]))){
   triCam(L5[i], L5[i+1], R5[j]); i++; added++;
  } else {
   triCam(R5[j], R5[j+1], L5[i]); j++; added++;
  }
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd5=geo.attributes.aSide;
 for(let k=0;k<sd5.count;k++) if(k>=n) sd5.setX(k,1);
 sd5.needsUpdate=true;
 const snap=L5.concat(R5).map(k=>W(k).map(v=>+v.toFixed(3)));
 window.__snap=snap;

 const strips=[
  [[[7.577,1.577,4.23],[7.42,1.603,4.263],[7.301,1.594,4.151],[7.325,1.501,4.177],[7.161,1.53,4.205]],
   [[7.411,1.677,4.341],[7.41,1.607,4.392],[7.272,1.672,4.342],[7.133,1.708,4.285],[6.992,1.658,4.286],[7.331,1.509,4.386]]],
  [[[7.859,1.452,4.651],[7.709,1.489,4.582],[7.729,1.439,4.642],[7.538,1.629,4.519],[7.454,1.522,4.52],[7.47,1.479,4.585]],
   [[7.843,1.506,4.711],[7.714,1.496,4.708],[7.666,1.623,4.624],[7.578,1.524,4.628],[7.491,1.429,4.638]]]
 ];
 for(const [la,ra] of strips){
  const LA=la.map(nearest), RA=ra.map(nearest);
  i=0; j=0;
  while(i<LA.length-1 || j<RA.length-1){
   if(i<LA.length-1 && (j===RA.length-1 || dist(LA[i+1], RA[j]) <= dist(LA[i], RA[j+1]))){
    triCam(LA[i], LA[i+1], RA[j]); i++; added++;
   } else {
    triCam(RA[j], RA[j+1], LA[i]); j++; added++;
   }
  }
  for(const name of attrs){
   const at=geo.attributes[name];
   const merged=new Float32Array(at.array.length + bucket[name].length);
   merged.set(at.array,0); merged.set(bucket[name], at.array.length);
   geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
  }
  const sdx=geo.attributes.aSide;
  for(let k=0;k<sdx.count;k++) if(k>=n) sdx.setX(k,1);
  sdx.needsUpdate=true;
 }

 {
  const pos=geo.attributes.position;
  const inv=mw.clone().invert();
  const ss=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a))); return t*t*(3-2*t);};
  let moved=0;
  const ax=6.35, ay=1.34, az=-1.12;
  for(let k=0;k<pos.count;k++){
   const w=W(k);
   if(w[0] > 5.5 && w[0] < 6.75 && w[1] > 0.85 && w[1] < 1.66 && w[2] < -0.78){
     const wt=(1-ss(-1.10,-0.78,w[2]));
     const v=new T.Vector3(w[0]+(ax-w[0])*0.95*wt, w[1]+(ay-w[1])*0.95*wt, w[2]+(az-w[2])*1.0*wt).applyMatrix4(inv);
     pos.setXYZ(k, v.x, v.y, v.z); moved++;
   }
  }
  pos.needsUpdate=true;
 }
 {
  const pos=geo.attributes.position;
  const inv=mw.clone().invert();
  const ax=6.35, ay=1.34, az=-1.12;
  for(let k=0;k<pos.count;k++){
   const w=W(k);
   if(w[0] > 5.45 && w[0] < 6.26 && w[1] > 1.30 && w[1] < 1.66 && w[2] < -0.50 && w[2] > -1.20){
     const v=new T.Vector3(ax, ay, az).applyMatrix4(inv);
     pos.setXYZ(k, v.x, v.y, v.z);
   }
  }
  pos.needsUpdate=true;
 }
 {
  const fix=(mesh)=>{
   const g=mesh.geometry;
   const pos=g.attributes.position;
   const sn=g.attributes.aSmoothN;
   const sd=g.attributes.aSide;
   if(!sn) return 0;
   mesh.updateWorldMatrix(true,false);
   const N=pos.count;
   const Wd=[];
   for(let i=0;i<N;i++){
    const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
    Wd.push([v.x,v.y,v.z]);
   }
   // world smooth normals
   const nm=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
   const SN=[];
   for(let i=0;i<N;i++){
    const v=new T.Vector3(sn.getX(i),sn.getY(i),sn.getZ(i)).applyMatrix3(nm).normalize();
    SN.push([v.x,v.y,v.z]);
   }
   const R=0.42, cell=R;
   const grid=new Map();
   const key=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
   for(let i=0;i<N;i++){const k=key(...Wd[i]); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(i);}
   const nmInv=nm.clone().invert();
   let changed=0;
   for(let i=0;i<N;i++){
    const [x,y,z]=Wd[i];
    const ref=SN[i];
    let sx=0,sy=0,sz=0;
    const bx=Math.floor(x/cell),by=Math.floor(y/cell),bz=Math.floor(z/cell);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
     const arr=grid.get((bx+a)+','+(by+b)+','+(bz+c)); if(!arr) continue;
     for(const j of arr){
      const dx=Wd[j][0]-x, dy=Wd[j][1]-y, dz=Wd[j][2]-z;
      const d=Math.hypot(dx,dy,dz); if(d>R) continue;
      let nx=SN[j][0], ny=SN[j][1], nz=SN[j][2];
      if(nx*ref[0]+ny*ref[1]+nz*ref[2] < 0){ nx=-nx; ny=-ny; nz=-nz; }
      const w=1-d/R+1e-3;
      sx+=nx*w; sy+=ny*w; sz+=nz*w;
     }
    }
    const l=Math.hypot(sx,sy,sz)||1;
    const v=new T.Vector3(sx/l,sy/l,sz/l).applyMatrix3(nmInv).normalize();
    sn.setXYZ(i,v.x,v.y,v.z);
    if(sd && sd.getX(i)<1) sd.setX(i, Math.max(sd.getX(i), 0.85));
    changed++;
   }
   sn.needsUpdate=true; if(sd) sd.needsUpdate=true;
   return changed;
  };
  window.__fx=fix(st);
 }

 {
  const GAP=+(window.__GAP||0.09), HOPS=3;
  const geoL=st.geometry; const pos=geoL.attributes.position; const N=pos.count;
  st.updateWorldMatrix(true,false);
  const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
  const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[]; const members=[];
  for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(P[i]); members.push([]); idm.set(k,u);} uid[i]=u; members[u].push(i);}
  const edges=new Map();
  for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
   for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
  const adj=new Map();
  for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
  const bvs=[...adj.keys()];
  const par=new Map(); bvs.forEach(v=>par.set(v,v));
  const find=v=>{while(par.get(v)!==v){par.set(v,par.get(par.get(v))); v=par.get(v);} return v;};
  const cell=GAP; const bg=new Map(); const bk=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
  for(const v of bvs){const k=bk(...reps[v]); let a=bg.get(k); if(!a) bg.set(k,a=[]); a.push(v);}
  let links=0;
  for(const v of bvs){
   // neighborhood along boundary
   const near=new Set([v]); let frontier=[v];
   for(let h=0;h<HOPS;h++){const nf=[]; for(const u of frontier) for(const w of adj.get(u)) if(!near.has(w)){near.add(w); nf.push(w);} frontier=nf;}
   const [x,y,z]=reps[v]; const bx=Math.floor(x/cell),by=Math.floor(y/cell),bz=Math.floor(z/cell);
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
    const arr=bg.get((bx+a)+','+(by+b)+','+(bz+c)); if(!arr) continue;
    for(const o of arr){ if(near.has(o)) continue; const d=Math.hypot(reps[o][0]-x,reps[o][1]-y,reps[o][2]-z); if(d<GAP){ const ra=find(v), rb=find(o); if(ra!==rb){par.set(rb,ra); links++;} } }
   }
  }
  const groups=new Map();
  for(const v of bvs){const r=find(v); let g=groups.get(r); if(!g) groups.set(r,g=[]); g.push(v);}
  const invL=st.matrixWorld.clone().invert();
  let moved=0, merged=0;
  for(const g of groups.values()){
   if(g.length<2) continue;
   let cx=0,cy=0,cz=0; for(const v of g){cx+=reps[v][0]; cy+=reps[v][1]; cz+=reps[v][2];} cx/=g.length; cy/=g.length; cz/=g.length;
   const lp=new T.Vector3(cx,cy,cz).applyMatrix4(invL);
   for(const v of g) for(const i of members[v]){ pos.setXYZ(i,lp.x,lp.y,lp.z); moved++; }
   merged++;
  }
  pos.needsUpdate=true;
  window.__zip=[links,merged,moved,bvs.length];
 }
 // shell
 const g2=geo.clone();
 const ps=g2.attributes.position;
 let cx=0,cy=0,cz=0;
 for(let k=0;k<ps.count;k++){ cx+=ps.getX(k); cy+=ps.getY(k); cz+=ps.getZ(k); }
 cx/=ps.count; cy/=ps.count; cz/=ps.count;
 const insetLocal=0.12/st.scale.x;
 for(let k=0;k<ps.count;k++){
  const x=ps.getX(k), y=ps.getY(k), z=ps.getZ(k);
  const dx=cx-x, dy=cy-y, dz=cz-z;
  const l=Math.hypot(dx,dy,dz)||1;
  ps.setXYZ(k, x+dx/l*insetLocal, y+dy/l*insetLocal, z+dz/l*insetLocal);
 }
 ps.needsUpdate=true;
 const shell=new T.Mesh(g2, st.material);
 shell.name='SideShell'; if(window.__RED) shell.material=new T.MeshBasicMaterial({color:0xff0000, side:T.DoubleSide}); if(window.__NOSHELL) shell.visible=false;
 st.add(shell);
 fixShell: {
  const g=shell.geometry; const pos=g.attributes.position; const sn=g.attributes.aSmoothN; const sd=g.attributes.aSide;
  if(sn){
   shell.updateWorldMatrix(true,false);
   const N=pos.count; const Wd=[];
   for(let i=0;i<N;i++){ const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(shell.matrixWorld); Wd.push([v.x,v.y,v.z]); }
   const nm=new T.Matrix3().getNormalMatrix(shell.matrixWorld);
   const SN=[]; for(let i=0;i<N;i++){ const v=new T.Vector3(sn.getX(i),sn.getY(i),sn.getZ(i)).applyMatrix3(nm).normalize(); SN.push([v.x,v.y,v.z]); }
   const R=0.42, cell=R; const grid=new Map(); const key=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
   for(let i=0;i<N;i++){const k=key(...Wd[i]); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(i);}
   const nmInv=nm.clone().invert();
   for(let i=0;i<N;i++){
    const [x,y,z]=Wd[i]; const ref=SN[i]; let sx=0,sy=0,sz=0;
    const bx=Math.floor(x/cell),by=Math.floor(y/cell),bz=Math.floor(z/cell);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
     const arr=grid.get((bx+a)+','+(by+b)+','+(bz+c)); if(!arr) continue;
     for(const j of arr){
      const dx=Wd[j][0]-x, dy=Wd[j][1]-y, dz=Wd[j][2]-z; const d=Math.hypot(dx,dy,dz); if(d>R) continue;
      let nx=SN[j][0], ny=SN[j][1], nz=SN[j][2];
      if(nx*ref[0]+ny*ref[1]+nz*ref[2] < 0){ nx=-nx; ny=-ny; nz=-nz; }
      const w=1-d/R+1e-3; sx+=nx*w; sy+=ny*w; sz+=nz*w;
     }
    }
    const l=Math.hypot(sx,sy,sz)||1;
    const v=new T.Vector3(sx/l,sy/l,sz/l).applyMatrix3(nmInv).normalize();
    sn.setXYZ(i,v.x,v.y,v.z);
    if(sd) sd.setX(i, Math.max(sd.getX(i), 0.9));
   }
   sn.needsUpdate=true; if(sd) sd.needsUpdate=true;
  }
 }
 return {added, mode:MODE, snap: window.__snap};
},MODE);
console.log(JSON.stringify(info)); console.log('zip', JSON.stringify(await p.evaluate(()=>window.__zip)));

const bnd=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry, pos=geo.attributes.position, N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(P[i]); idm.set(k,u);} uid[i]=u;}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const segs=[]; let nb=0; const hist={};
 for(const c of edges.values()) hist[c]=(hist[c]||0)+1;
 for(const [k,c] of edges){ if(c!==1) continue; nb++; const [p,q]=k.split('_').map(Number); const A=reps[p],B=reps[q];
  const va=new T.Vector3(...A).project(cam), vb=new T.Vector3(...B).project(cam);
  segs.push([Math.round((va.x+1)/2*1024),Math.round((1-va.y)/2*660),Math.round((vb.x+1)/2*1024),Math.round((1-vb.y)/2*660)]);
 }
 
 const adj=new Map();
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
 const usedE=new Set(); const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
 const loops=[];
 // trace from non-degree-2 vertices first, then remaining cycles
 const starts=[...adj.keys()].filter(v=>adj.get(v).length!==2).concat([...adj.keys()]);
 for(const s of starts){
  for(const nbv of adj.get(s)){
   if(usedE.has(ek(s,nbv))) continue;
   const path=[s]; let prev=s, cur=nbv; usedE.add(ek(s,nbv));
   let guard=0;
   while(guard++<10000){
    path.push(cur);
    if(cur===s) break;
    if(adj.get(cur).length!==2) break;
    const nxt=adj.get(cur).find(w=>w!==prev && !usedE.has(ek(cur,w)));
    if(nxt===undefined) break;
    usedE.add(ek(cur,nxt)); prev=cur; cur=nxt;
   }
   loops.push(path);
  }
 }
 const cam2=cam;
 const out=loops.map(path=>{
  const pts=path.map(v=>reps[v]);
  let cx=0,cy=0,cz=0; for(const p of pts){cx+=p[0];cy+=p[1];cz+=p[2];} cx/=pts.length; cy/=pts.length; cz/=pts.length;
  let per=0; for(let i=1;i<path.length;i++){const a=pts[i-1],b=pts[i]; per+=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), zs=pts.map(p=>p[2]);
  const ext=Math.hypot(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys), Math.max(...zs)-Math.min(...zs));
  const v=new T.Vector3(cx,cy,cz).project(cam2);
  return {n:path.length, closed:path[0]===path[path.length-1], per:+per.toFixed(2), ext:+ext.toFixed(2), c:[cx,cy,cz].map(x=>+x.toFixed(2)), s:[Math.round((v.x+1)/2*1024), Math.round((1-v.y)/2*660)], path};
 }).filter(l=>l.n>=3);
 out.sort((a,b)=>b.ext-a.ext);
 return {nb, hist, segs, loops:out.slice(0,60).map(l=>({n:l.n,closed:l.closed,per:l.per,ext:l.ext,c:l.c,s:l.s})), nloops:out.length, loopPaths: out.filter(l=>l.closed && l.n<=80).slice(0,80).map(l=>({path:l.path, c:l.c, s:l.s, ext:l.ext})), reps};

});
require('fs').writeFileSync('/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_bnd.json', JSON.stringify(bnd));
console.log('bnd', bnd.nb, JSON.stringify(bnd.hist));

const fill=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry; const pos=geo.attributes.position; const N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[]; const members=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(i); members.push([]); idm.set(k,u);} uid[i]=u; members[u].push(i);}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const adj=new Map();
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
 const usedE=new Set(); const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
 const loops=[];
 const starts=[...adj.keys()].filter(v=>adj.get(v).length!==2).concat([...adj.keys()]);
 for(const s of starts){
  for(const nbv of adj.get(s)){
   if(usedE.has(ek(s,nbv))) continue;
   const path=[s]; let prev=s, cur=nbv; usedE.add(ek(s,nbv)); let guard=0;
   while(guard++<10000){
    path.push(cur);
    if(cur===s) break;
    if(adj.get(cur).length!==2) break;
    const nxt=adj.get(cur).find(w=>w!==prev && !usedE.has(ek(cur,w)));
    if(nxt===undefined) break;
    usedE.add(ek(cur,nxt)); prev=cur; cur=nxt;
   }
   if(path.length>=4 && path[0]===path[path.length-1]) loops.push(path.slice(0,-1));
  }
 }
 const attrs=Object.keys(geo.attributes);
 const bucket={}; for(const name of attrs) bucket[name]=[];
 const pushV=(src)=>{ for(const name of attrs){ const at=geo.attributes[name]; const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push(at.array[src*s+k]); } };
 const inv=st.matrixWorld.clone().invert();
 let filled=0, tris=0;
 const maxExt=+(window.__MAXEXT||1.2);
 for(const loop of loops){
  const pts=loop.map(u=>P[reps[u]]);
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), zs=pts.map(p=>p[2]);
  const ext=Math.hypot(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys), Math.max(...zs)-Math.min(...zs));
  if(ext>maxExt) continue;
  let cx=0,cy=0,cz=0; for(const p of pts){cx+=p[0];cy+=p[1];cz+=p[2];} cx/=pts.length; cy/=pts.length; cz/=pts.length;
  const cen=new T.Vector3(cx,cy,cz).applyMatrix4(inv);
  for(let i=0;i<loop.length;i++){
   const a=reps[loop[i]], b=reps[loop[(i+1)%loop.length]];
   pushV(a); pushV(b);
   for(const name of attrs){
    const at=geo.attributes[name];
    if(name==='position'){ bucket[name].push(cen.x,cen.y,cen.z); }
    else { const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push((at.array[a*s+k]+at.array[b*s+k])/2); }
   }
   tris++;
  }
  filled++;
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd=geo.attributes.aSide;
 for(let k=N;k<sd.count;k++) sd.setX(k,1);
 sd.needsUpdate=true;
 return {loops:loops.length, filled, tris};
});
console.log('fill', JSON.stringify(fill));

const fill2=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry; const pos=geo.attributes.position; const N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(i); idm.set(k,u);} uid[i]=u;}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const adj=new Map();
 const addE=(p,q)=>{ if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); if(!adj.get(p).includes(q)) adj.get(p).push(q); if(!adj.get(q).includes(p)) adj.get(q).push(p); };
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); addE(p,q); }
 const WP=u=>P[reps[u]];
 const bvs=[...adj.keys()];
 let bridges=0;
 const ends=bvs.filter(v=>adj.get(v).length===1);
 for(const v of ends){
  let best=0.30, bo=-1;
  const nb=new Set(adj.get(v));
  for(const o of bvs){ if(o===v||nb.has(o)) continue; const A=WP(v),B=WP(o); const d=Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]); if(d<best){best=d; bo=o;} }
  if(bo>=0){ addE(v,bo); bridges++; }
 }
 const usedE=new Set(); const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
 const loops=[];
 const starts=[...adj.keys()].filter(v=>adj.get(v).length!==2).concat([...adj.keys()]);
 for(const s of starts){
  for(const nbv of adj.get(s)){
   if(usedE.has(ek(s,nbv))) continue;
   const path=[s]; let prev=s, cur=nbv; usedE.add(ek(s,nbv)); let guard=0;
   while(guard++<10000){
    path.push(cur);
    if(cur===s) break;
    if(adj.get(cur).length!==2) break;
    const nxt=adj.get(cur).find(w=>w!==prev && !usedE.has(ek(cur,w)));
    if(nxt===undefined) break;
    usedE.add(ek(cur,nxt)); prev=cur; cur=nxt;
   }
   if(path.length>=4 && path[0]===path[path.length-1]) loops.push(path.slice(0,-1));
  }
 }
 const attrs=Object.keys(geo.attributes);
 const bucket={}; for(const name of attrs) bucket[name]=[];
 const pushV=(src)=>{ for(const name of attrs){ const at=geo.attributes[name]; const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push(at.array[src*s+k]); } };
 const inv=st.matrixWorld.clone().invert();
 let filled=0, tris=0;
 for(const loop of loops){
  const pts=loop.map(u=>WP(u));
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), zs=pts.map(p=>p[2]);
  const ext=Math.hypot(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys), Math.max(...zs)-Math.min(...zs));
  if(ext>1.2 || loop.length>40) continue;
  let cx=0,cy=0,cz=0; for(const p of pts){cx+=p[0];cy+=p[1];cz+=p[2];} cx/=pts.length; cy/=pts.length; cz/=pts.length;
  const cen=new T.Vector3(cx,cy,cz).applyMatrix4(inv);
  for(let i=0;i<loop.length;i++){
   const a=reps[loop[i]], b=reps[loop[(i+1)%loop.length]];
   pushV(a); pushV(b);
   for(const name of attrs){
    const at=geo.attributes[name];
    if(name==='position'){ bucket[name].push(cen.x,cen.y,cen.z); }
    else { const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push((at.array[a*s+k]+at.array[b*s+k])/2); }
   }
   tris++;
  }
  filled++;
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd=geo.attributes.aSide;
 for(let k=N;k<sd.count;k++) sd.setX(k,1);
 sd.needsUpdate=true;
 return {bridges, loops:loops.length, filled, tris};
});
console.log('fill2', JSON.stringify(fill2));


await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; let scene=st; while(scene.parent) scene=scene.parent;
 window.__vis=[];
 scene.traverse(o=>{ if(o.isMesh && o.visible){ window.__vis.push(o); } });
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(200);
await p.screenshot({path:'/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_prehole.png'});
const holes=(()=>{
  const {PNG}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/pngjs');
  const buf=require('fs').readFileSync('/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_prehole.png');
  const png=PNG.sync.read(buf);
  const W=png.width,H=png.height;
  const bg=[214,205,179];
  const isbg=(x,y)=>{const i=(y*W+x)*4; return Math.abs(png.data[i]-bg[0])<14 && Math.abs(png.data[i+1]-bg[1])<14 && Math.abs(png.data[i+2]-bg[2])<14;};
  const vis=new Uint8Array(W*H); const qx=[], qy=[];
  const push=(x,y)=>{ if(!vis[y*W+x] && isbg(x,y)){ vis[y*W+x]=1; qx.push(x); qy.push(y);} };
  for(let x=0;x<W;x++){ push(x,0); push(x,H-1);} for(let y=0;y<H;y++){ push(0,y); push(W-1,y);} 
  for(let h=0;h<qx.length;h++){ const x=qx[h], y=qy[h]; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx, ny=y+dy; if(nx>=0&&ny>=0&&nx<W&&ny<H) push(nx,ny);} }
  const out=[];
  for(let y=70;y<H;y++) for(let x=240;x<W;x++) if(isbg(x,y) && !vis[y*W+x]) out.push(x,y);
  return out;
})();
console.log('holes', holes.length/2);
await p.evaluate((h)=>{window.__holes=h;}, holes);
await p.evaluate(()=>{ for(const o of window.__vis) o.visible=true; });

const fill3=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry; const pos=geo.attributes.position; const N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(i); idm.set(k,u);} uid[i]=u;}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const adj=new Map();
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
 const seen=new Set(); const comps=[];
 for(const s of adj.keys()){
  if(seen.has(s)) continue;
  const stack=[s]; seen.add(s); const vs=[];
  while(stack.length){const v=stack.pop(); vs.push(v); for(const w of adj.get(v)) if(!seen.has(w)){seen.add(w); stack.push(w);} }
  comps.push(vs);
 }
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const WP=u=>P[reps[u]];
 const holes=window.__holes||[];
 const HS=[]; for(let i=0;i<holes.length;i+=2) HS.push([holes[i]+0.5, holes[i+1]+0.5]);
 function delaunay(pts){
  let minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  for(const p of pts){minx=Math.min(minx,p.x);miny=Math.min(miny,p.y);maxx=Math.max(maxx,p.x);maxy=Math.max(maxy,p.y);}
  const dx=maxx-minx, dy=maxy-miny, d=Math.max(dx,dy)*10+1;
  const mx=(minx+maxx)/2, my=(miny+maxy)/2;
  const stpts=pts.slice();
  const s0=stpts.length; stpts.push({x:mx-d,y:my-d,i:-1},{x:mx+d,y:my-d,i:-2},{x:mx,y:my+d,i:-3});
  let tris=[[s0,s0+1,s0+2]];
  const circ=(a,b,c,p)=>{
    const ax=stpts[a].x-p.x, ay=stpts[a].y-p.y;
    const bx=stpts[b].x-p.x, by=stpts[b].y-p.y;
    const cx=stpts[c].x-p.x, cy=stpts[c].y-p.y;
    const det=(ax*ax+ay*ay)*(bx*cy-cx*by)-(bx*bx+by*by)*(ax*cy-cx*ay)+(cx*cx+cy*cy)*(ax*by-bx*ay);
    const orient=(stpts[b].x-stpts[a].x)*(stpts[c].y-stpts[a].y)-(stpts[b].y-stpts[a].y)*(stpts[c].x-stpts[a].x);
    return orient>0 ? det>0 : det<0;
  };
  for(let pi=0;pi<pts.length;pi++){
    const bad=[];
    for(const t of tris){ if(circ(t[0],t[1],t[2],stpts[pi])) bad.push(t); }
    const cnt=new Map();
    for(const t of bad){
      for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){
        const k=a<b?a+'_'+b:b+'_'+a; cnt.set(k,(cnt.get(k)||0)+1);
      }
    }
    const keep=tris.filter(t=>!bad.includes(t));
    for(const t of bad){
      for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){
        const k=a<b?a+'_'+b:b+'_'+a;
        if(cnt.get(k)===1) keep.push([a,b,pi]);
      }
    }
    tris=keep;
  }
  return tris.filter(t=>t[0]<pts.length && t[1]<pts.length && t[2]<pts.length).map(t=>[pts[t[0]].i, pts[t[1]].i, pts[t[2]].i]);
 }
 const scr=u=>{const v=new T.Vector3(...WP(u)).project(cam); return [(v.x+1)/2*1024,(1-v.y)/2*660];};
 const pip=(pt, poly)=>{
  let x=pt[0], y=pt[1], c=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0], yi=poly[i][1], xj=poly[j][0], yj=poly[j][1];
    if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi+1e-12)+xi)) c=!c;
  }
  return c;
 };
 const attrs=Object.keys(geo.attributes);
 const bucket={}; for(const name of attrs) bucket[name]=[];
 const pushV=(src)=>{ for(const name of attrs){ const at=geo.attributes[name]; const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push(at.array[src*s+k]); } };
 let added=0, cand=0;
 const covered=new Set();
 for(const vs of comps){
  if(vs.length<3 || vs.length>180) continue;
  const pts=vs.map(u=>{const s=scr(u); return {x:s[0], y:s[1], i:u};});
  const tris=delaunay(pts);
  for(const [a,b,c] of tris){
    cand++;
    const poly=[scr(a),scr(b),scr(c)];
    const A=WP(a),B=WP(b),C=WP(c);
    const e1=Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]);
    const e2=Math.hypot(B[0]-C[0],B[1]-C[1],B[2]-C[2]);
    const e3=Math.hypot(C[0]-A[0],C[1]-A[1],C[2]-A[2]);
    if(Math.max(e1,e2,e3)>0.9) continue;
    let hit=0;
    for(let hi=0;hi<HS.length;hi++){ if(pip(HS[hi], poly)){ hit++; covered.add(hi);} }
    if(hit<1) continue;
    {
      const pa=scr(a), pb=scr(b), pc=scr(c);
      const cross=(pb[0]-pa[0])*(pc[1]-pa[1])-(pb[1]-pa[1])*(pc[0]-pa[0]);
      // screen y down; choose winding so front faces camera
      if(cross>0){ pushV(reps[a]); pushV(reps[c]); pushV(reps[b]); }
      else { pushV(reps[a]); pushV(reps[b]); pushV(reps[c]); }
    }
    added++;
  }
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd=geo.attributes.aSide;
 for(let k=N;k<sd.count;k++) sd.setX(k,1);
 sd.needsUpdate=true;
 return {cand, added, covered:covered.size, holes:HS.length};
});
console.log('fill3', JSON.stringify(fill3));
await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; let scene=st; while(scene.parent) scene=scene.parent;
 window.__vis=[];
 scene.traverse(o=>{ if(o.isMesh && o.visible){ window.__vis.push(o); } });
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(200);
await p.screenshot({path:'/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_prehole2.png'});
{
const holes=(()=>{
  const {PNG}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/pngjs');
  const buf=require('fs').readFileSync('/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_prehole2.png');
  const png=PNG.sync.read(buf);
  const W=png.width,H=png.height;
  const bg=[214,205,179];
  const isbg=(x,y)=>{const i=(y*W+x)*4; return Math.abs(png.data[i]-bg[0])<14 && Math.abs(png.data[i+1]-bg[1])<14 && Math.abs(png.data[i+2]-bg[2])<14;};
  const vis=new Uint8Array(W*H); const qx=[], qy=[];
  const push=(x,y)=>{ if(!vis[y*W+x] && isbg(x,y)){ vis[y*W+x]=1; qx.push(x); qy.push(y);} };
  for(let x=0;x<W;x++){ push(x,0); push(x,H-1);} for(let y=0;y<H;y++){ push(0,y); push(W-1,y);} 
  for(let h=0;h<qx.length;h++){ const x=qx[h], y=qy[h]; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx, ny=y+dy; if(nx>=0&&ny>=0&&nx<W&&ny<H) push(nx,ny);} }
  const out=[];
  for(let y=70;y<H;y++) for(let x=240;x<W;x++) if(isbg(x,y) && !vis[y*W+x]) out.push(x,y);
  return out;
})();
console.log('holes', holes.length/2);
await p.evaluate((h)=>{window.__holes=h;}, holes);
await p.evaluate(()=>{ for(const o of window.__vis) o.visible=true; });

const fill4=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry; const pos=geo.attributes.position; const N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(i); idm.set(k,u);} uid[i]=u;}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const adj=new Map();
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
 const seen=new Set(); const comps=[];
 for(const s of adj.keys()){
  if(seen.has(s)) continue;
  const stack=[s]; seen.add(s); const vs=[];
  while(stack.length){const v=stack.pop(); vs.push(v); for(const w of adj.get(v)) if(!seen.has(w)){seen.add(w); stack.push(w);} }
  comps.push(vs);
 }
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const WP=u=>P[reps[u]];
 const holes=window.__holes||[];
 const HS=[]; for(let i=0;i<holes.length;i+=2) HS.push([holes[i]+0.5, holes[i+1]+0.5]);
 function delaunay(pts){
  let minx=1e9,miny=1e9,maxx=-1e9,maxy=-1e9;
  for(const p of pts){minx=Math.min(minx,p.x);miny=Math.min(miny,p.y);maxx=Math.max(maxx,p.x);maxy=Math.max(maxy,p.y);}
  const dx=maxx-minx, dy=maxy-miny, d=Math.max(dx,dy)*10+1;
  const mx=(minx+maxx)/2, my=(miny+maxy)/2;
  const stpts=pts.slice();
  const s0=stpts.length; stpts.push({x:mx-d,y:my-d,i:-1},{x:mx+d,y:my-d,i:-2},{x:mx,y:my+d,i:-3});
  let tris=[[s0,s0+1,s0+2]];
  const circ=(a,b,c,p)=>{
    const ax=stpts[a].x-p.x, ay=stpts[a].y-p.y;
    const bx=stpts[b].x-p.x, by=stpts[b].y-p.y;
    const cx=stpts[c].x-p.x, cy=stpts[c].y-p.y;
    const det=(ax*ax+ay*ay)*(bx*cy-cx*by)-(bx*bx+by*by)*(ax*cy-cx*ay)+(cx*cx+cy*cy)*(ax*by-bx*ay);
    const orient=(stpts[b].x-stpts[a].x)*(stpts[c].y-stpts[a].y)-(stpts[b].y-stpts[a].y)*(stpts[c].x-stpts[a].x);
    return orient>0 ? det>0 : det<0;
  };
  for(let pi=0;pi<pts.length;pi++){
    const bad=[];
    for(const t of tris){ if(circ(t[0],t[1],t[2],stpts[pi])) bad.push(t); }
    const cnt=new Map();
    for(const t of bad){
      for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){
        const k=a<b?a+'_'+b:b+'_'+a; cnt.set(k,(cnt.get(k)||0)+1);
      }
    }
    const keep=tris.filter(t=>!bad.includes(t));
    for(const t of bad){
      for(const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){
        const k=a<b?a+'_'+b:b+'_'+a;
        if(cnt.get(k)===1) keep.push([a,b,pi]);
      }
    }
    tris=keep;
  }
  return tris.filter(t=>t[0]<pts.length && t[1]<pts.length && t[2]<pts.length).map(t=>[pts[t[0]].i, pts[t[1]].i, pts[t[2]].i]);
 }
 const scr=u=>{const v=new T.Vector3(...WP(u)).project(cam); return [(v.x+1)/2*1024,(1-v.y)/2*660];};
 const pip=(pt, poly)=>{
  let x=pt[0], y=pt[1], c=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0], yi=poly[i][1], xj=poly[j][0], yj=poly[j][1];
    if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi+1e-12)+xi)) c=!c;
  }
  return c;
 };
 const attrs=Object.keys(geo.attributes);
 const bucket={}; for(const name of attrs) bucket[name]=[];
 const pushV=(src)=>{ for(const name of attrs){ const at=geo.attributes[name]; const s=at.itemSize; for(let k=0;k<s;k++) bucket[name].push(at.array[src*s+k]); } };
 let added=0, cand=0;
 const covered=new Set();
 for(const vs of comps){
  if(vs.length<3 || vs.length>180) continue;
  const pts=vs.map(u=>{const s=scr(u); return {x:s[0], y:s[1], i:u};});
  const tris=delaunay(pts);
  for(const [a,b,c] of tris){
    cand++;
    const poly=[scr(a),scr(b),scr(c)];
    const A=WP(a),B=WP(b),C=WP(c);
    const e1=Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]);
    const e2=Math.hypot(B[0]-C[0],B[1]-C[1],B[2]-C[2]);
    const e3=Math.hypot(C[0]-A[0],C[1]-A[1],C[2]-A[2]);
    if(Math.max(e1,e2,e3)>0.9) continue;
    let hit=0;
    for(let hi=0;hi<HS.length;hi++){ if(pip(HS[hi], poly)){ hit++; covered.add(hi);} }
    if(hit<1) continue;
    {
      const pa=scr(a), pb=scr(b), pc=scr(c);
      const cross=(pb[0]-pa[0])*(pc[1]-pa[1])-(pb[1]-pa[1])*(pc[0]-pa[0]);
      // screen y down; choose winding so front faces camera
      if(cross>0){ pushV(reps[a]); pushV(reps[c]); pushV(reps[b]); }
      else { pushV(reps[a]); pushV(reps[b]); pushV(reps[c]); }
    }
    added++;
  }
 }
 for(const name of attrs){
  const at=geo.attributes[name];
  const merged=new Float32Array(at.array.length + bucket[name].length);
  merged.set(at.array,0); merged.set(bucket[name], at.array.length);
  geo.setAttribute(name, new T.BufferAttribute(merged, at.itemSize));
 }
 const sd=geo.attributes.aSide;
 for(let k=N;k<sd.count;k++) sd.setX(k,1);
 sd.needsUpdate=true;
 return {cand, added, covered:covered.size, holes:HS.length};
});
console.log('fill4', JSON.stringify(fill4));
}



const post=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry, pos=geo.attributes.position, N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(P[i]); idm.set(k,u);} uid[i]=u;}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const adj=new Map(); let nb=0;
 for(const [k,c] of edges){ if(c!==1) continue; nb++; const [p,q]=k.split('_').map(Number); if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
 const seen=new Set(); const comps=[];
 for(const s of adj.keys()){
  if(seen.has(s)) continue;
  const stack=[s]; seen.add(s); const vs=[];
  while(stack.length){const v=stack.pop(); vs.push(v); for(const w of adj.get(v)) if(!seen.has(w)){seen.add(w); stack.push(w);} }
  comps.push(vs);
 }
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const deg={};
 for(const v of adj.keys()){const d=adj.get(v).length; deg[d]=(deg[d]||0)+1;}
 const info=comps.map(vs=>{
  const pts=vs.map(v=>reps[v]);
  let cx=0,cy=0,cz=0; for(const p of pts){cx+=p[0];cy+=p[1];cz+=p[2];} cx/=pts.length; cy/=pts.length; cz/=pts.length;
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), zs=pts.map(p=>p[2]);
  const ext=Math.hypot(Math.max(...xs)-Math.min(...xs), Math.max(...ys)-Math.min(...ys), Math.max(...zs)-Math.min(...zs));
  const ss=pts.map(p=>{const v=new T.Vector3(...p).project(cam); return [(v.x+1)/2*1024,(1-v.y)/2*660];});
  const sx=ss.map(s=>s[0]), sy=ss.map(s=>s[1]);
  const dd={}; for(const v of vs){const d=adj.get(v).length; dd[d]=(dd[d]||0)+1;}
  return {n:vs.length, ext:+ext.toFixed(2), c:[cx,cy,cz].map(x=>+x.toFixed(2)), box:[Math.min(...sx),Math.min(...sy),Math.max(...sx),Math.max(...sy)].map(Math.round), deg:dd};
 }).sort((a,b)=>b.n-a.n);
 const segs=[];
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); const va=new T.Vector3(...reps[p]).project(cam), vb=new T.Vector3(...reps[q]).project(cam);
  segs.push([Math.round((va.x+1)/2*1024),Math.round((1-va.y)/2*660),Math.round((vb.x+1)/2*1024),Math.round((1-vb.y)/2*660)]); }
 return {nb, ncomp:comps.length, deg, comps:info.slice(0,40), segs};
});
require('fs').writeFileSync('/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_post.json', JSON.stringify(post));
console.log('post', post.nb, post.ncomp, JSON.stringify(post.deg));
for(const c of post.comps.slice(0,25)) console.log(JSON.stringify(c));


const dump=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry, pos=geo.attributes.position, N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(P[i]); idm.set(k,u);} uid[i]=u;}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const be=[];
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number);
  const va=new T.Vector3(...reps[p]).project(cam), vb=new T.Vector3(...reps[q]).project(cam);
  const sa=[(va.x+1)/2*1024,(1-va.y)/2*660], sb=[(vb.x+1)/2*1024,(1-vb.y)/2*660];
  if(Math.max(sa[0],sb[0])<760 || Math.min(sa[0],sb[0])>1010 || Math.max(sa[1],sb[1])<330 || Math.min(sa[1],sb[1])>620) continue;
  be.push({p,q,a:reps[p].map(x=>+x.toFixed(3)), b:reps[q].map(x=>+x.toFixed(3)), sa:sa.map(Math.round), sb:sb.map(Math.round)});
 }
 return be;
});
require('fs').writeFileSync('/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_right.json', JSON.stringify(dump));
console.log('right edges', dump.length);


const bv=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry, pos=geo.attributes.position, N=pos.count;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(st.matrixWorld); P.push([v.x,v.y,v.z]);}
 const TOL=0.0015; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 for(let i=0;i<N;i++){const k=Math.round(P[i][0]/TOL)+','+Math.round(P[i][1]/TOL)+','+Math.round(P[i][2]/TOL); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(P[i]); idm.set(k,u);} uid[i]=u;}
 const edges=new Map();
 for(let t=0;t<N;t+=3){const a=uid[t],b=uid[t+1],c=uid[t+2];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const adj=new Map();
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const out=[];
 for(const v of adj.keys()){
  const w=reps[v]; const s=new T.Vector3(...w).project(cam);
  out.push({v, w, s:[(s.x+1)/2*1024,(1-s.y)/2*660], nb:adj.get(v)});
 }
 return out;
});
require('fs').writeFileSync('/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_bv.json', JSON.stringify(bv));
console.log('bv', bv.length);
await p.waitForTimeout(300);
const out='/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/';
await p.screenshot({path:out+tag+'_side.png'});
await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; let scene=st; while(scene.parent) scene=scene.parent;
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_only.png'});

await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; let scene=st; while(scene.parent) scene=scene.parent;
 window.__vis=[];
 scene.traverse(o=>{ if(o.isMesh && o.visible){ window.__vis.push(o); } });
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(200);
await p.screenshot({path:out+tag+'_preflip.png'});
const holesF=(()=>{
  const {PNG}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/pngjs');
  const buf=require('fs').readFileSync(out+tag+'_preflip.png');
  const png=PNG.sync.read(buf);
  const W=png.width,H=png.height;
  const bg=[214,205,179];
  const isbg=(x,y)=>{const i=(y*W+x)*4; return Math.abs(png.data[i]-bg[0])<14 && Math.abs(png.data[i+1]-bg[1])<14 && Math.abs(png.data[i+2]-bg[2])<14;};
  const vis=new Uint8Array(W*H); const qx=[], qy=[];
  const push=(x,y)=>{ if(!vis[y*W+x] && isbg(x,y)){ vis[y*W+x]=1; qx.push(x); qy.push(y);} };
  for(let x=0;x<W;x++){ push(x,0); push(x,H-1);} for(let y=0;y<H;y++){ push(0,y); push(W-1,y);}
  for(let h=0;h<qx.length;h++){ const x=qx[h], y=qy[h]; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx, ny=y+dy; if(nx>=0&&ny>=0&&nx<W&&ny<H) push(nx,ny);} }
  const outp=[];
  for(let y=70;y<H;y++) for(let x=240;x<W;x++) if(isbg(x,y) && !vis[y*W+x]) outp.push(x,y);
  return outp;
})();
console.log('holesF', holesF.length/2);
await p.evaluate((h)=>{window.__holes=h;}, holesF);
const flip=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const camPos=new T.Vector3().setFromMatrixPosition(cam.matrixWorld);
 const holes=window.__holes||[];
 const HS=[]; for(let i=0;i<holes.length;i+=2) HS.push([holes[i]+0.5, holes[i+1]+0.5]);
 const pip=(pt, poly)=>{
  let x=pt[0], y=pt[1], c=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0], yi=poly[i][1], xj=poly[j][0], yj=poly[j][1];
    if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi+1e-12)+xi)) c=!c;
  }
  return c;
 };
 const report=[];
 const meshes=[];
 st.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });
 for(const m of meshes){
  m.updateWorldMatrix(true,false);
  const geo=m.geometry; const pos=geo.attributes.position; const N=pos.count;
  const idx=geo.index;
  const triCount=idx? idx.count/3 : N/3;
  let flipped=0, coverBack=0, coverFront=0;
  const scr=(i)=>{
    const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).project(cam);
    return [(v.x+1)/2*1024,(1-v.y)/2*660];
  };
  const wp=(i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
  const swapAttr=(a,b)=>{
    for(const name of Object.keys(geo.attributes)){
      const at=geo.attributes[name]; const s=at.itemSize;
      for(let k=0;k<s;k++){
        const ia=a*s+k, ib=b*s+k;
        const tmp=at.array[ia]; at.array[ia]=at.array[ib]; at.array[ib]=tmp;
      }
      at.needsUpdate=true;
    }
  };
  for(let t=0;t<triCount;t++){
    let a,b,c;
    if(idx){ a=idx.getX(t*3); b=idx.getX(t*3+1); c=idx.getX(t*3+2); }
    else { a=t*3; b=t*3+1; c=t*3+2; }
    const pa=scr(a), pb=scr(b), pc=scr(c);
    const minx=Math.min(pa[0],pb[0],pc[0]), maxx=Math.max(pa[0],pb[0],pc[0]);
    const miny=Math.min(pa[1],pb[1],pc[1]), maxy=Math.max(pa[1],pb[1],pc[1]);
    if(maxx<240 || miny<70) continue;
    let hit=0;
    for(const h of HS){
      if(h[0]<minx||h[0]>maxx||h[1]<miny||h[1]>maxy) continue;
      if(pip(h,[pa,pb,pc])) hit++;
    }
    if(!hit) continue;
    const A=wp(a), B=wp(b), C=wp(c);
    const n=new T.Vector3().subVectors(B,A).cross(new T.Vector3().subVectors(C,A));
    const view=new T.Vector3().subVectors(camPos, A);
    const facing=n.dot(view);
    if(facing<0){
      coverBack++;
      if(idx){
        const ib=idx.getX(t*3+1), ic=idx.getX(t*3+2);
        idx.setX(t*3+1, ic); idx.setX(t*3+2, ib); idx.needsUpdate=true;
      } else swapAttr(b,c);
      flipped++;
    } else coverFront++;
    report.push({mesh:m.name||m.type, t, hit, facing:Math.round(facing*1000)/1000, box:[Math.round(minx),Math.round(miny),Math.round(maxx),Math.round(maxy)]});
  }
  report.push({mesh:m.name||'stone', flipped, coverBack, coverFront, indexed:!!idx, tris:triCount});
 }
 return report;
});
console.log('flip', JSON.stringify(flip));
const post2=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone;
 const AMP=+(window.__AMP||0);
 const hash3=(x,y,z)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,1274126177);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return (h>>>0)/4294967296;};
 const sm=t=>t*t*(3-2*t);
 const noise3=(x,y,z)=>{const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);const fx=sm(x-ix),fy=sm(y-iy),fz=sm(z-iz);const L=(a,b,t)=>a+(b-a)*t;const c=(dx,dy,dz)=>hash3(ix+dx,iy+dy,iz+dz);return L(L(L(c(0,0,0),c(1,0,0),fx),L(c(0,1,0),c(1,1,0),fx),fy),L(L(c(0,0,1),c(1,0,1),fx),L(c(0,1,1),c(1,1,1),fx),fy),fz);};
 const fbm=(x,y,z)=>.55*noise3(x,y,z)+.3*noise3(x*2.07+5.2,y*2.07+1.3,z*2.07+9.1)+.15*noise3(x*4.13+2.2,y*4.13+7.7,z*4.13+3.9);
 const meshes=[];
 st.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.attributes.position && !o.geometry.index) meshes.push(o); });
 const rep=[];
 for(const m of meshes){
  m.updateWorldMatrix(true,false);
  const g=m.geometry, pos=g.attributes.position, N=pos.count;
  const mw=m.matrixWorld, inv=mw.clone().invert();
  const W=new Float64Array(N*3);
  const v=new T.Vector3();
  for(let i=0;i<N;i++){ v.fromBufferAttribute(pos,i).applyMatrix4(mw); W[i*3]=v.x; W[i*3+1]=v.y; W[i*3+2]=v.z; }
  // reconcile aCun / color / aSide at identical local positions
  const cun=g.attributes.aCun, col=g.attributes.color, side=g.attributes.aSide;
  const groups=new Map();
  for(let i=0;i<N;i++){
   const k=pos.getX(i).toFixed(4)+','+pos.getY(i).toFixed(4)+','+pos.getZ(i).toFixed(4);
   let a=groups.get(k); if(!a) groups.set(k,a=[]); a.push(i);
  }
  let badBefore=0, sumBefore=0;
  if(cun){
   for(const a of groups.values()){
    if(a.length<2) continue;
    let mn=1e9,mx=-1e9; for(const i of a){const q=cun.getX(i); mn=Math.min(mn,q); mx=Math.max(mx,q);}
    if(mx-mn>0.01){badBefore++; sumBefore+=mx-mn;}
    const avg=a.reduce((s,i)=>s+cun.getX(i),0)/a.length;
    for(const i of a) cun.setX(i,avg);
   }
   cun.needsUpdate=true;
  }
  if(col){
   for(const a of groups.values()){
    if(a.length<2) continue;
    let r=0,gg=0,b=0; for(const i of a){r+=col.getX(i); gg+=col.getY(i); b+=col.getZ(i);}
    r/=a.length; gg/=a.length; b/=a.length;
    for(const i of a) col.setXYZ(i,r,gg,b);
   }
   col.needsUpdate=true;
  }
  if(side){
   for(const a of groups.values()){
    if(a.length<2) continue;
    const avg=a.reduce((s,i)=>s+side.getX(i),0)/a.length;
    for(const i of a) side.setX(i,avg);
   }
   side.needsUpdate=true;
  }
  let moved=0, maxD=0;
  if(AMP>0){
   const FN=new Float64Array(N*3);
   for(let t=0;t<N;t+=3){
    const ax=W[t*3],ay=W[t*3+1],az=W[t*3+2];
    const ux=W[t*3+3]-ax, uy=W[t*3+4]-ay, uz=W[t*3+5]-az;
    const vx=W[t*3+6]-ax, vy=W[t*3+7]-ay, vz=W[t*3+8]-az;
    const cx=uy*vz-uz*vy, cy=uz*vx-ux*vz, cz=ux*vy-uy*vx;
    for(const q of [t,t+1,t+2]){ FN[q*3]+=cx; FN[q*3+1]+=cy; FN[q*3+2]+=cz; }
   }
   const R=+(window.__DR||0.55), cell=R;
   const grid=new Map();
   const key=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
   const reps=[]; const seen=new Set();
   for(let i=0;i<N;i++){
    const k=Math.round(W[i*3]*1e4)+','+Math.round(W[i*3+1]*1e4)+','+Math.round(W[i*3+2]*1e4);
    if(seen.has(k)) continue; seen.add(k); reps.push(i);
   }
   for(const i of reps){ const k=key(W[i*3],W[i*3+1],W[i*3+2]); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(i); }
   const nb=(x,y,z)=>{
    let sx=0,sy=0,sz=0;
    const gx=Math.floor(x/cell),gy=Math.floor(y/cell),gz=Math.floor(z/cell);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
     const arr=grid.get((gx+a)+','+(gy+b)+','+(gz+c)); if(!arr) continue;
     for(const j of arr){
      const dx=W[j*3]-x, dy=W[j*3+1]-y, dz=W[j*3+2]-z; const d=Math.hypot(dx,dy,dz); if(d>R) continue;
      const l=Math.hypot(FN[j*3],FN[j*3+1],FN[j*3+2])||1; const w=1-d/R+1e-3;
      sx+=FN[j*3]/l*w; sy+=FN[j*3+1]/l*w; sz+=FN[j*3+2]/l*w;
     }
    }
    const l=Math.hypot(sx,sy,sz)||1; return [sx/l,sy/l,sz/l];
   };
   const dispCache=new Map();
   for(let i=0;i<N;i++){
    const w=side? side.getX(i):1;
    if(w<=0.05) continue;
    const x=W[i*3], y=W[i*3+1], z=W[i*3+2];
    const kk=Math.round(x*1e4)+','+Math.round(y*1e4)+','+Math.round(z*1e4);
    let d=dispCache.get(kk);
    let nx,ny,nz;
    if(d===undefined){
     [nx,ny,nz]=nb(x,y,z);
     const wx=x+.7*(fbm(x*.7+3.1,y*.7,z*.7)-.5)*2;
     const wy=y+.5*(fbm(x*.7,y*.7+7.3,z*.7+1.7)-.5)*2;
     const wz=z+.7*(fbm(x*.7+8.8,y*.7+2.6,z*.7+4.4)-.5)*2;
     const big=(fbm(wx*.85+1.7,wy*.8+4.2,wz*.85+2.9)-.5)*2;
     const lump=(fbm(wx*1.7+4.4,wy*1.6+2.2,wz*1.7+8.1)-.5)*2;
     const pit=(fbm(wx*3.1+1.1,wy*2.9+6.6,wz*3.1+3.5)-.5)*2;
     d=AMP*(.85*big+.7*Math.tanh(lump*1.6)+.4*pit);
     d=Math.max(-AMP*1.6, Math.min(AMP*1.6, d));
     dispCache.set(kk,[d,nx,ny,nz]);
    } else { [d,nx,ny,nz]=d; }
    const dd=d*w;
    v.set(x+nx*dd, y+ny*dd, z+nz*dd).applyMatrix4(inv);
    pos.setXYZ(i,v.x,v.y,v.z);
    moved++; maxD=Math.max(maxD, Math.abs(dd));
   }
   pos.needsUpdate=true;
  }
  // recompute aSmoothN from current geometry, position neighborhood
  const sn=g.attributes.aSmoothN;
  if(sn){
   const nm=new T.Matrix3().getNormalMatrix(mw);
   for(let i=0;i<N;i++){ v.fromBufferAttribute(pos,i).applyMatrix4(mw); W[i*3]=v.x; W[i*3+1]=v.y; W[i*3+2]=v.z; }
   const FN=new Float64Array(N*3);
   for(let t=0;t<N;t+=3){
    const ax=W[t*3],ay=W[t*3+1],az=W[t*3+2];
    const ux=W[t*3+3]-ax, uy=W[t*3+4]-ay, uz=W[t*3+5]-az;
    const vx=W[t*3+6]-ax, vy=W[t*3+7]-ay, vz=W[t*3+8]-az;
    let cx=uy*vz-uz*vy, cy=uz*vx-ux*vz, cz=ux*vy-uy*vx;
    const rx=sn.getX(t)+sn.getX(t+1)+sn.getX(t+2), ry=sn.getY(t)+sn.getY(t+1)+sn.getY(t+2), rz=sn.getZ(t)+sn.getZ(t+1)+sn.getZ(t+2);
    const rw=new T.Vector3(rx,ry,rz).applyMatrix3(nm);
    if(cx*rw.x+cy*rw.y+cz*rw.z<0){ cx=-cx; cy=-cy; cz=-cz; }
    for(const q of [t,t+1,t+2]){ FN[q*3]+=cx; FN[q*3+1]+=cy; FN[q*3+2]+=cz; }
   }
   const R=+(window.__NR||0.28), cell=R;
   const grid=new Map();
   const key=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
   const reps=[]; const seen=new Set();
   for(let i=0;i<N;i++){
    const k=Math.round(W[i*3]*1e4)+','+Math.round(W[i*3+1]*1e4)+','+Math.round(W[i*3+2]*1e4);
    if(seen.has(k)) continue; seen.add(k); reps.push(i);
   }
   for(const i of reps){ const k=key(W[i*3],W[i*3+1],W[i*3+2]); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(i); }
   const nmInv=nm.clone().invert();
   for(let i=0;i<N;i++){
    const x=W[i*3],y=W[i*3+1],z=W[i*3+2];
    let sx=0,sy=0,sz=0;
    const gx=Math.floor(x/cell),gy=Math.floor(y/cell),gz=Math.floor(z/cell);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
     const arr=grid.get((gx+a)+','+(gy+b)+','+(gz+c)); if(!arr) continue;
     for(const j of arr){
      const dx=W[j*3]-x, dy=W[j*3+1]-y, dz=W[j*3+2]-z; const d=Math.hypot(dx,dy,dz); if(d>R) continue;
      const l=Math.hypot(FN[j*3],FN[j*3+1],FN[j*3+2])||1; const w=1-d/R+1e-3;
      sx+=FN[j*3]/l*w; sy+=FN[j*3+1]/l*w; sz+=FN[j*3+2]/l*w;
     }
    }
    const l=Math.hypot(sx,sy,sz)||1;
    const nv=new T.Vector3(sx/l,sy/l,sz/l).applyMatrix3(nmInv).normalize();
    sn.setXYZ(i,nv.x,nv.y,nv.z);
   }
   sn.needsUpdate=true;
  }
  let badAfter=0;
  if(cun){
   const groups2=new Map();
   for(let i=0;i<N;i++){
    const k=pos.getX(i).toFixed(4)+','+pos.getY(i).toFixed(4)+','+pos.getZ(i).toFixed(4);
    let a=groups2.get(k); if(!a) groups2.set(k,a=[]); a.push(i);
   }
   for(const a of groups2.values()){
    if(a.length<2) continue;
    let mn=1e9,mx=-1e9; for(const i of a){const q=cun.getX(i); mn=Math.min(mn,q); mx=Math.max(mx,q);}
    if(mx-mn>0.01) badAfter++;
   }
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  rep.push({name:m.name||'stone', N, badBefore, avgBefore: badBefore?+(sumBefore/badBefore).toFixed(4):0, badAfter, moved, maxD:+maxD.toFixed(3)});
 }
 return rep;
});
console.log('post2', JSON.stringify(post2));
await p.waitForTimeout(400);
await p.screenshot({path:out+tag+'_orgside.png'});
await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone; let scene=st; while(scene.parent) scene=scene.parent;
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_orgonly.png'});
await p.evaluate(()=>{ for(const o of window.__vis||[]) o.visible=true; });

await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_fliponly.png'});
await p.evaluate(()=>{ for(const o of window.__vis||[]) o.visible=true; });
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_flipside.png'});

await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone;
 st.traverse(o=>{ if(o.isMesh){ o.receiveShadow=false; o.castShadow=false; } });
 let scene=st; while(scene.parent) scene=scene.parent;
 scene.traverse(o=>{ if(o.isLight) o.castShadow=false; });
 if(__dbg.renderer) __dbg.renderer.shadowMap.enabled=false;
});
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_noshadow.png'});

await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone;
 st.traverse(o=>{ if(o.name==='SideShell') o.visible=false; });
 const keep=new Set(); st.traverse(o=>keep.add(o)); let q=st.parent; while(q){keep.add(q); q=q.parent;}
 let scene=st; while(scene.parent) scene=scene.parent;
 scene.traverse(o=>{ if(o.isMesh && !keep.has(o)) o.visible=false; });
});
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_orgnoshell.png'});


const holes2=(()=>{
  const {PNG}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/pngjs');
  const buf=require('fs').readFileSync(out+tag+'_orgnoshell.png');
  const png=PNG.sync.read(buf);
  const W=png.width,H=png.height;
  const bg=[214,205,179];
  const isbg=(x,y)=>{const i=(y*W+x)*4; return Math.abs(png.data[i]-bg[0])<14 && Math.abs(png.data[i+1]-bg[1])<14 && Math.abs(png.data[i+2]-bg[2])<14;};
  const vis=new Uint8Array(W*H); const qx=[], qy=[];
  const push=(x,y)=>{ if(!vis[y*W+x] && isbg(x,y)){ vis[y*W+x]=1; qx.push(x); qy.push(y);} };
  for(let x=0;x<W;x++){ push(x,0); push(x,H-1);} for(let y=0;y<H;y++){ push(0,y); push(W-1,y);}
  for(let h=0;h<qx.length;h++){ const x=qx[h], y=qy[h]; for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=x+dx, ny=y+dy; if(nx>=0&&ny>=0&&nx<W&&ny<H) push(nx,ny);} }
  const outp=[];
  for(let y=70;y<H;y++) for(let x=240;x<W;x++) if(isbg(x,y) && !vis[y*W+x]) outp.push(x,y);
  return outp;
})();
console.log('holes2', holes2.length/2);
await p.evaluate((h)=>{window.__holes=h;}, holes2);
const flip2=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const camPos=new T.Vector3().setFromMatrixPosition(cam.matrixWorld);
 const holes=window.__holes||[];
 const HS=[]; for(let i=0;i<holes.length;i+=2) HS.push([holes[i]+0.5, holes[i+1]+0.5]);
 const pip=(pt, poly)=>{
  let x=pt[0], y=pt[1], c=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i][0], yi=poly[i][1], xj=poly[j][0], yj=poly[j][1];
    if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi+1e-12)+xi)) c=!c;
  }
  return c;
 };
 const report=[];
 const meshes=[];
 st.traverse(o=>{ if(o.isMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });
 for(const m of meshes){
  m.updateWorldMatrix(true,false);
  const geo=m.geometry; const pos=geo.attributes.position; const N=pos.count;
  const idx=geo.index;
  const triCount=idx? idx.count/3 : N/3;
  let flipped=0, coverBack=0, coverFront=0;
  const scr=(i)=>{
    const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).project(cam);
    return [(v.x+1)/2*1024,(1-v.y)/2*660];
  };
  const wp=(i)=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
  const swapAttr=(a,b)=>{
    for(const name of Object.keys(geo.attributes)){
      const at=geo.attributes[name]; const s=at.itemSize;
      for(let k=0;k<s;k++){
        const ia=a*s+k, ib=b*s+k;
        const tmp=at.array[ia]; at.array[ia]=at.array[ib]; at.array[ib]=tmp;
      }
      at.needsUpdate=true;
    }
  };
  for(let t=0;t<triCount;t++){
    let a,b,c;
    if(idx){ a=idx.getX(t*3); b=idx.getX(t*3+1); c=idx.getX(t*3+2); }
    else { a=t*3; b=t*3+1; c=t*3+2; }
    const pa=scr(a), pb=scr(b), pc=scr(c);
    const minx=Math.min(pa[0],pb[0],pc[0]), maxx=Math.max(pa[0],pb[0],pc[0]);
    const miny=Math.min(pa[1],pb[1],pc[1]), maxy=Math.max(pa[1],pb[1],pc[1]);
    if(maxx<240 || miny<70) continue;
    let hit=0;
    for(const h of HS){
      if(h[0]<minx||h[0]>maxx||h[1]<miny||h[1]>maxy) continue;
      if(pip(h,[pa,pb,pc])) hit++;
    }
    if(!hit) continue;
    const A=wp(a), B=wp(b), C=wp(c);
    const n=new T.Vector3().subVectors(B,A).cross(new T.Vector3().subVectors(C,A));
    const view=new T.Vector3().subVectors(camPos, A);
    const facing=n.dot(view);
    if(facing<0){
      coverBack++;
      if(idx){
        const ib=idx.getX(t*3+1), ic=idx.getX(t*3+2);
        idx.setX(t*3+1, ic); idx.setX(t*3+2, ib); idx.needsUpdate=true;
      } else swapAttr(b,c);
      flipped++;
    } else coverFront++;
    report.push({mesh:m.name||m.type, t, hit, facing:Math.round(facing*1000)/1000, box:[Math.round(minx),Math.round(miny),Math.round(maxx),Math.round(maxy)]});
  }
  report.push({mesh:m.name||'stone', flipped, coverBack, coverFront, indexed:!!idx, tris:triCount});
 }
 return report;
});

console.log('flip2', JSON.stringify(flip2).slice(0,500));

await p.evaluate(()=>{
 const st=__dbg.birds.scroll.stone;
 st.traverse(o=>{ if(o.name==='SideShell') o.visible=true; });
});
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_refliponly.png'});
await p.evaluate(()=>{ for(const o of window.__vis||[]) o.visible=true; const st=__dbg.birds.scroll.stone; st.traverse(o=>{ if(o.name==='SideShell') o.visible=true; }); });
await p.waitForTimeout(300);
await p.screenshot({path:out+tag+'_reflipside.png'});

console.log('errs',errs.length,errs);
}finally{await b.close()}})()
