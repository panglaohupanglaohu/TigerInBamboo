import test from 'node:test';
import assert from 'node:assert/strict';
import {portico} from '../src/procgen/landscape/portico.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' != '+b);
function bearings(parts){
 const get=k=>parts.filter(p=>p.kind===k);
 const ps=get('purlin'),rs=get('rafter'),xs=new Set(rs.map(p=>p.a[0]));
 assert.equal(xs.size,17);
 for(const z of [-2,-1,0,1,2]){
  const edge=z+(z<0?-.07:.07);
  for(const x of xs){
   const p=ps.find(p=>p.a[2]===z&&p.a[0]<=x&&p.b[0]>=x);
   assert.ok(p,'missing purlin '+x+','+z);
   const r=rs.find(p=>p.a[0]===x&&p.a[2]<=edge&&p.b[2]>=edge);
   const m=(r.b[1]-r.a[1])/(r.b[2]-r.a[2]);
   close(p.a[1]+p.width/2,r.a[1]+(edge-r.a[2])*m-r.width/2*Math.hypot(m,1));
  }
 }
 for(const p of ps)for(const [x,y,z] of [p.a,p.b]){
  const s=get('strut').find(q=>q.a[0]===x&&q.a[2]===z);
  assert.ok(s&&s.b[1]>s.a[1],'missing strut');
  close(s.b[1],y-p.width/2);
  const beam=get('beam').find(q=>q.a[0]===x&&q.b[0]===x&&q.a[2]<=z&&q.b[2]>=z&&q.a[1]>3.5);
  assert.ok(beam);close(beam.a[1]+beam.width/2,s.a[1]);
  for(const end of [beam.a,beam.b]){
   assert.ok(get('column').some(c=>c.a[0]===x&&c.a[2]===end[2]&&c.a[1]===0));
  }
 }
}
test('bearing at every rafter and both ends of every span',()=>{
 const {parts}=portico('east');
 bearings(parts);
 for(const k of ['purlin','strut','column']){
  const one=parts.find(p=>p.kind===k);
  assert.throws(()=>bearings(parts.filter(p=>p!==one)));
 }
});

import * as T from '../vendor/three.module.js';
import {porticoMesh} from '../src/procgen/landscape/portico-mesh.js';
import {addPurlins} from '../src/procgen/landscape/purlin.js';

test('a single bay needs five purlins, two bearings each, and real rafter samples',()=>{
 const rows=portico('east').parts.filter(p=>p.kind==='rafter'&&Math.abs(p.a[0])<1.5);
 assert.throws(()=>addPurlins([],[-1.5,1.5]),/rafter/);
 addPurlins(rows,[-1.5,1.5]);
 assert.equal(rows.filter(p=>p.kind==='purlin').length,5);
 assert.equal(rows.filter(p=>p.kind==='strut').length,10);
});

test('arms reach out on both sides and each bracket carries the beam',()=>{
 const {parts}=portico('east');
 for(const {b:[x,y,z]} of parts.filter(p=>p.kind==='column')){
  const arms=parts.filter(p=>p.kind==='bracket'&&p.a[0]===x&&Math.sign(p.a[2])===Math.sign(z));
  assert.ok(arms.some(p=>Math.abs(p.b[2])>2.7&&p.b[1]>p.a[1]));
  const stack=parts.filter(p=>['bracket','beam'].includes(p.kind)&&
   (p.a[0]-x)*(p.b[0]-x)<=0&&(p.a[2]-z)*(p.b[2]-z)<=0);
  const spans=stack.map(p=>p.a[1]===p.b[1]?[p.a[1]-p.width/2,p.a[1]+p.width/2]:[p.a[1],p.b[1]]);
  let top=y;
  for(const [lo,hi] of spans.sort((a,b)=>a[0]-b[0])){
   assert.ok(lo<=top+1e-6);top=Math.max(top,hi);
  }
  close(top,3.825);
 }
});

test('soffit and four fascia sides close the actual tile mesh exactly once',()=>{
 const group=porticoMesh(T,portico('east'),'east');
 const g=group.getObjectByName('soffit').geometry;
 assert.equal(group.getObjectByName('tileEnds').count,50);
 assert.equal(porticoMesh(T,portico('west'),'west').getObjectByName('soffit'),undefined);
 const edges=new Map();
 for(const geo of [group.children[1].geometry,g]){
  const pos=geo.attributes.position;
  for(let i=0;i<geo.index.count;i+=3){
   const pts=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,geo.index.getX(i+j)));
   const tri=new T.Triangle(...pts);
   assert.ok(tri.getArea()>0);
   if(geo===g){
    const n=tri.getNormal(new T.Vector3());
    if(Math.abs(n.y)>1e-6)assert.ok(n.y<0);
    else assert.ok(n.dot(tri.getMidpoint(new T.Vector3()))>0);
   }
   for(let j=0;j<3;j++){
    const a=pts[j].toArray().join(','),b=pts[(j+1)%3].toArray().join(',');
    assert.ok(!edges.has(a+'>'+b));edges.set(a+'>'+b,b+'>'+a);
   }
  }
 }
 for(const reverse of edges.values())assert.ok(edges.has(reverse));
});

test('the rendered underside of each rafter actually lands on its five purlins',()=>{
 const plan=portico('east'),wood=porticoMesh(T,plan,'east').children[0];
 const up=new T.Vector3(0,1,0),ray=new T.Raycaster();
 const rows=new Set(plan.parts.filter(p=>p.kind==='rafter').map(p=>p.a[0]));
 let checked=0;
 for(const x of rows)for(const z of [-2,-1,0,1,2]){
  // Sample just inside the outer edge. Only keep hits from the requested members.
  const point=new T.Vector3(x,0,z+Math.sign(z||1)*.0699);
  ray.set(point,up);
  const underside=ray.intersectObject(wood).find(h=>plan.parts[h.instanceId].kind==='rafter');
  point.y=7;
  ray.set(point,new T.Vector3(0,-1,0));
  const top=ray.intersectObject(wood).find(h=>plan.parts[h.instanceId].kind==='purlin');
  assert.ok(top&&underside&&Math.abs(top.point.y-underside.point.y)<.0002,'seat '+x+','+z);
  checked++;
 }
 assert.equal(checked,85);
});
