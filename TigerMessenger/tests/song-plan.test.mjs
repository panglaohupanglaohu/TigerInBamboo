import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {solveSong,schemes} from '../src/procgen/landscape/song-plan.js';
import {deckPlots} from '../src/procgen/landscape/bays.js';
import {hipRoof} from '../src/procgen/landscape/song-roof.js';
import {createPorticoPreview} from '../src/scene-authoring/portico-preview.js';

const all=()=>true;
test('a nonsquare hip has four watertight slopes without degenerate faces',()=>{
 const hip=hipRoof(T,4.8,5.6,1.6,{tile:1,edge:2,accent:3,rib:4,beam:5});
 const a=hip.children[0].geometry.attributes.position,edges=new Map();
 for(let i=0;i<a.count;i+=3){
  const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,i+j));
  const tri=new T.Triangle(...p);
  assert.ok(tri.getArea()>1e-6);assert.ok(tri.getNormal(new T.Vector3()).y>0);
  for(let j=0;j<3;j++){
   const e=[p[j],p[(j+1)%3]].map(v=>v.toArray().join(',')).sort().join('|');
   edges.set(e,1+(edges.get(e)??0));
  }
 }
 assert.equal([...edges.values()].filter(n=>n===1).length,56);
 assert.ok([...edges.values()].every(n=>n<3));
});
test('deterministic propagation, locks and real site restrictions',()=>{
 for(const scheme of Object.keys(schemes)){
  const r=solveSong({scheme,seed:17},all);
  assert.deepEqual(r,solveSong({scheme,seed:17},all));
  assert.deepEqual(deckPlots(r.plots),r.plots);
  assert.ok(r.layout.steps>0);
 }
 const town=seed=>solveSong({scheme:'town',seed},all);
 assert.notDeepEqual(town(17).plots,town(18).plots);
 assert.ok(town(17).layout.decisions>5);
 const pinned=solveSong({scheme:'tower',locks:[[0,0,5]]},all);
 assert.equal(pinned.plots.find(([x,z])=>!x&&!z)[2],5);
 assert.throws(()=>solveSong({scheme:'kiosk',locks:[[0,0,2]]},all),/锁定/);
 assert.throws(()=>solveSong({scheme:'town'},(x,z)=>!z),/可建区/);
});
test('enclosed pool, joined turns, upper floor and entrance checks on actual geometry',()=>{
 const root=new T.Group(),trial=createPorticoPreview(T,root,null,null,{origin:[0,0],floor:0,yaw:0,bed:()=>-4,canBuild:all,length:13,drop:0});
 for(const scheme of Object.keys(schemes)){
  const {plots,layout}=trial.solve({scheme,seed:17});
  const result=trial.show('bays',plots,'auto',{method:{type:'hall',grade:6},layout});
  assert.equal(result.checks,231);
  if(scheme==='court'){
   const pool=[-1,-2].find(z=>!plots.some(p=>!p[0]&&p[1]===z));
   assert.ok(pool);
   for(const [x,z] of [[0,pool-1],[0,pool+1],[1,pool],[-1,pool]])assert.ok(plots.some(p=>p[0]===x&&p[1]===z&&p[2]>0));
   assert.ok(root.getObjectByName('廊间接梁与格眼'));
  }
  if(scheme==='kiosk')assert.ok(root.getObjectByName('攒尖顶'));
  if(scheme==='tower')assert.ok(trial.rise()>0);
 }
 trial.dispose();
});

import {mountainSite} from '../src/procgen/landscape/mountain-site.js';
test('mountain adapter seats each pile on a sloping mesh, declines voids, stacked surfaces and stale edits',()=>{
 const surface=new T.PlaneGeometry(42,42).rotateX(-Math.PI/2);
 const p=surface.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,.065*p.getX(i));
 const root=new T.Mesh(surface);
 const site={root,scale:.5,centres:[[0,0]],name:'坡地'};
 assert.equal(mountainSite({...site,free:()=>false}),null);
 const plan=mountainSite(site);
 assert.ok(plan);
 const preview=createPorticoPreview(T,root,null,null,plan);
 const result=preview.solve({scheme:'town',seed:17});
 preview.show('bays',result.plots,'ink',{layout:result.layout});
 const piles=root.getObjectByName('bearing-piles'),m=new T.Matrix4();
 assert.ok(piles.count>20);
 for(let i=0;i<piles.count;i++){
  piles.getMatrixAt(i,m);
  const a=m.elements;
  assert.ok(Math.abs(a[13]-.5*a[5]-plan.bed(a[12],a[14]))<1e-5);
 }
 const positions=new Float32Array([...p.array,...p.array.map((x,i)=>i%3===1?x+2:x)]);
 root.geometry=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(positions,3)).setIndex([0,2,1,2,3,1,4,6,5,6,7,5]);
 assert.equal(mountainSite(site),null);
 assert.throws(()=>preview.show('bays',result.plots),/岩体已变化/);
 preview.dispose();
});

test('stored mountain anchor cannot silently move and markers can be hidden',()=>{
 const root=new T.Group(),site={origin:[0,0],floor:0,yaw:0,bed:()=>-2,canBuild:all,length:6,drop:0,mountain:true,anchor:'A'};
 const view=createPorticoPreview(T,root,null,null,site);
 const r=view.show('bays',7);
 assert.equal(r.anchor,'A');
 assert.throws(()=>view.show('bays',7,'ink',{anchor:'B'}),/未自动迁移/);
 view.helpers(false);
 assert.equal(root.getObjectByName('deck-extension').visible,false);
 view.helpers(true);
 assert.equal(root.getObjectByName('deck-extension').visible,true);
 view.dispose();
});

import {collapseUnits} from '../src/procgen/landscape/song-units.js';
test('six sockets propagate support, recompute eaves and open axial entrances',()=>{
 const root=new T.Group(),preview=createPorticoPreview(T,root,null,null,{origin:[0,0],floor:0,yaw:0,bed:()=>-2,canBuild:all,length:6});
 for(const [seed,n] of [[1,8],[2,4],[3,6]]){
  const layout={scheme:'grow',seed,locks:[]};
  const result=preview.show('bays',[[0,0,1]],'auto',{layout,method:{type:'hall',grade:6}});
  assert.equal(result.units[0].type,'hip'+n);
  const roof=root.getObjectByName('攒尖顶');
  const a=roof.children[0].geometry.attributes.position;
  for(let k=0;k<a.count;k+=3){
   const [A,B,C]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,k+j));
   assert.ok(new T.Triangle(A,B,C).getNormal(new T.Vector3()).y>0);
  }
  if(n>4)assert.equal(root.getObjectByName('yingzao-columns').count,n);
 }
 const cells=collapseUnits([[0,0,2],[1,0,1],[0,-1,1]]);
 assert.deepEqual(cells.map(c=>c.type),['frame','hip4','hall','hip4']);
 assert.deepEqual(cells[0].links,[true,false,true,false,false,true]);
 assert.equal(collapseUnits([[0,0,1]],3)[0].type,'hip6');
 preview.dispose();
});
