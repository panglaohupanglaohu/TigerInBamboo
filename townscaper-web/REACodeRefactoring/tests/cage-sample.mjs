import assert from 'node:assert/strict';
import {buildMixedGrid,buildQuadGrid} from '../src/core/grid.js';
import {World} from '../src/core/world.js';
import {shapeTerrain} from '../src/terrain/shape.js';
for(const build of [buildMixedGrid,buildQuadGrid]){
 const g=build({radius:4,hexSize:1,mergeRate:.55,seed:19}),w=new World(g);
 for(const c of g.cells)if(Math.hypot(c.cx,c.cz)<3.7)w.fill(c,Math.hypot(c.cx,c.cz)<1.5?6:2,{rock:true});
 const before=JSON.stringify(w.snapshot()),raw=JSON.stringify(g),shape=shapeTerrain(w);let queries=0,motion=0,bend=0;
 // r343：层间是 Catmull-Rom（src/terrain/shape.js 的 cr()），不是逐层直线 —— 旧判据「小数切面 == 两端整点线性插值到 1e-12」
 // 是把契约写错了（弯边/软坡一出现必红）。新判据用可分项证明的包络：
 //   q − chord = t(t−1)(2t−1)(a−b) + h10·m0 + h11·m1，|t(t−1)(2t−1)|max = 0.0962，|h10|,|h11| ≤ 4/27
 //   ⇒ |q − chord| ≤ 0.0962·|b−a| + (4/27)(|m0|+|m1|)，m0=(b−prev)/2、m1=(next−a)/2 都由 at() 自己给。
 const K_CHORD=0.0962,K_TAN=4/27;
 for(const p of g.verts)for(let l=0;l+1<shape.slices;l++){
  const a=shape.at(p,l),b=shape.at(p,l+1);motion=Math.max(motion,Math.hypot(a[0]-b[0],a[1]-b[1]));
  const prev=shape.at(p,Math.max(0,l-1)),next=shape.at(p,Math.min(shape.slices-1,l+2));
  const m0=[(b[0]-prev[0])/2,(b[1]-prev[1])/2],m1=[(next[0]-a[0])/2,(next[1]-a[1])/2];
  const chord=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const envelope=K_CHORD*chord+K_TAN*(Math.hypot(...m0)+Math.hypot(...m1));
  for(const t of [.01,.125,.25,.375,.5,.625,.75,.875,.99]){
   const q=shape.at(p,l+t);assert.ok(q.every(Number.isFinite));
   const dev=Math.hypot(q[0]-(a[0]+(b[0]-a[0])*t),q[1]-(a[1]+(b[1]-a[1])*t));
   assert.ok(dev<=envelope*(1+1e-5)+1e-12,`fractional sample stays inside the Catmull-Rom envelope (slice ${l} t ${t}: ${dev} > ${envelope})`);
   if(chord>1e-6)bend=Math.max(bend,dev/chord);
   assert.equal(shape.order(p.id,l+t),Math.max(shape.order(p.id,l),shape.order(p.id,l+1)));queries++;}
  if(l>0){const left=shape.at(p,l-1e-8),right=shape.at(p,l+1e-8);assert.ok(Math.hypot(left[0]-right[0],left[1]-right[1])<1e-7);}
 }
 assert.ok(bend>0.02,`the cage really bends between slices (max |q−chord| / |b−a| = ${bend})`);
 assert.ok(motion>.001);assert.deepEqual(shape.at(g.verts[0],-1),shape.at(g.verts[0],0));assert.deepEqual(shape.at(g.verts[0],1e6),shape.at(g.verts[0],shape.slices-1));
 for(const s of [NaN,Infinity,-Infinity]){assert.throws(()=>shape.at(g.verts[0],s));assert.throws(()=>shape.order(0,s));}
 assert.throws(()=>shape.at({id:-1},.5));assert.throws(()=>shape.order(.5,.5));
 const off=shapeTerrain(w,{enabled:false});assert.deepEqual(off.at(g.verts[0],.5),[g.verts[0].x,g.verts[0].z]);
 assert.equal(before,JSON.stringify(w.snapshot()));assert.equal(raw,JSON.stringify(g));console.log({cells:g.cells.length,queries,motion});
}
console.log('PASS fractional cage corner samples, continuity, integer endpoints, clamping/ranks, input validation and immutable World/grid');
