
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
 shell.name='SideShell';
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
console.log(JSON.stringify(info));

const bnd=await p.evaluate(async()=>{
 const T=await import('/assets/vendor/three/three.module.js');
 const st=__dbg.birds.scroll.stone; st.updateWorldMatrix(true,false);
 const geo=st.geometry, pos=geo.attributes.position, N=pos.count, idx=geo.index;
 const mw=st.matrixWorld;
 const P=[]; for(let i=0;i<N;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mw); P.push([v.x,v.y,v.z]);}
 const TOL=0.004; const idm=new Map(); const uid=new Int32Array(N); const reps=[];
 const key=(x,y,z)=>Math.round(x/TOL)+','+Math.round(y/TOL)+','+Math.round(z/TOL);
 for(let i=0;i<N;i++){const k=key(...P[i]); let u=idm.get(k); if(u===undefined){u=reps.length; reps.push(P[i]); idm.set(k,u);} uid[i]=u;}
 const VI=k=>idx?idx.getX(k):k; const triN=idx?idx.count/3:N/3;
 const edges=new Map();
 for(let t=0;t<triN;t++){const a=uid[VI(t*3)],b=uid[VI(t*3+1)],c=uid[VI(t*3+2)];
  for(const [p,q] of [[a,b],[b,c],[c,a]]){ if(p===q) continue; const k=p<q?p+'_'+q:q+'_'+p; edges.set(k,(edges.get(k)||0)+1);} }
 const cam=__dbg.camera; cam.updateMatrixWorld(true);
 const segs=[]; let nb=0;
 for(const [k,c] of edges){ if(c!==1) continue; nb++; const [p,q]=k.split('_').map(Number); const A=reps[p],B=reps[q];
  const va=new T.Vector3(...A).project(cam), vb=new T.Vector3(...B).project(cam);
  segs.push([Math.round((va.x+1)/2*1024),Math.round((1-va.y)/2*660),Math.round((vb.x+1)/2*1024),Math.round((1-vb.y)/2*660),+Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]).toFixed(3), +A[0].toFixed(2),+A[1].toFixed(2),+A[2].toFixed(2)]);
 }
 
 const adj=new Map();
 const bedges=[];
 for(const [k,c] of edges){ if(c!==1) continue; const [p,q]=k.split('_').map(Number); bedges.push([p,q]);
  if(!adj.has(p)) adj.set(p,[]); if(!adj.has(q)) adj.set(q,[]); adj.get(p).push(q); adj.get(q).push(p); }
 const deg={}; for(const [v,a] of adj) deg[a.length]=(deg[a.length]||0)+1;
 // components
 const seen=new Set(); const comps=[];
 for(const v of adj.keys()){ if(seen.has(v)) continue; const stack=[v]; seen.add(v); const vs=[];
  while(stack.length){const u=stack.pop(); vs.push(u); for(const w of adj.get(u)) if(!seen.has(w)){seen.add(w); stack.push(w);} }
  let minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9,minz=1e9,maxz=-1e9;
  for(const u of vs){const P0=reps[u]; minx=Math.min(minx,P0[0]);maxx=Math.max(maxx,P0[0]);miny=Math.min(miny,P0[1]);maxy=Math.max(maxy,P0[1]);minz=Math.min(minz,P0[2]);maxz=Math.max(maxz,P0[2]);}
  const odd=[...vs].filter(u=>adj.get(u).length!==2).length;
  comps.push({n:vs.length, odd, box:[minx,miny,minz,maxx,maxy,maxz].map(v=>+v.toFixed(2))});
 }
 comps.sort((a,b)=>b.n-a.n);
 // edge count histogram: edges used >2
 let multi=0; for(const c of edges.values()) if(c>2) multi++;
 
 const distPS=(p,a,b)=>{const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]]; const ap=[p[0]-a[0],p[1]-a[1],p[2]-a[2]]; const L=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2]||1e-12; let t=(ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2])/L; t=Math.max(0,Math.min(1,t)); return Math.hypot(p[0]-(a[0]+ab[0]*t), p[1]-(a[1]+ab[1]*t), p[2]-(a[2]+ab[2]*t));};
 const mids=bedges.map(([p,q])=>{const A=reps[p],B=reps[q]; return [(A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2];});
 const cell=0.3; const hg=new Map(); const hk=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
 mids.forEach((m,i)=>{const k=hk(...m); let a=hg.get(k); if(!a) hg.set(k,a=[]); a.push(i);});
 const gaps=[];
 for(let i=0;i<bedges.length;i++){
  const [p,q]=bedges[i]; const m=mids[i]; let best=0.3;
  const bx=Math.floor(m[0]/cell),by=Math.floor(m[1]/cell),bz=Math.floor(m[2]/cell);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
   const arr=hg.get((bx+a)+','+(by+b)+','+(bz+c)); if(!arr) continue;
   for(const j of arr){ if(j===i) continue; const [r,s]=bedges[j]; if(r===p||r===q||s===p||s===q) continue; const d=distPS(m,reps[r],reps[s]); if(d<best) best=d; }
  }
  const va=new T.Vector3(...m).project(cam);
  gaps.push([+best.toFixed(3), Math.round((va.x+1)/2*1024), Math.round((1-va.y)/2*660), +m[0].toFixed(2),+m[1].toFixed(2),+m[2].toFixed(2)]);
 }
 return {nb, N, triN, indexed:!!idx, segs, deg, ncomp:comps.length, comps:comps.slice(0,40), multi, gaps};


});
require('fs').writeFileSync('/Users/panglaohu/Downloads/TigerInBamboo/artifacts/rock-side-organic/'+tag+'_bnd.json', JSON.stringify(bnd));
console.log('bnd', bnd.nb, bnd.N, bnd.triN, bnd.indexed);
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
console.log('errs',errs.length,errs);
}finally{await b.close()}})()
