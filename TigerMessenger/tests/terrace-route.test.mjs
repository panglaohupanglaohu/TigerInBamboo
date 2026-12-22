import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {terracePlan,terraceSupport} from '../src/procgen/landscape/terrace-route.js';
test('switchback climbs the cliff before meeting the rock',()=>{
 const path=[[0,0],[10,0],[10,10]];
 const height=(x,z)=>x<9?2:z<7?5:7;
 const {order,pads}=terracePlan(path,height);
 assert.ok(pads[2].y-pads[0].y>=5);
 order.forEach((p,i)=>{
  assert.ok(p.y>=height(p.x,p.z)+.25);
  if(i)assert.ok(p.y>=order[i-1].y&&p.y-order[i-1].y<.176);
 });
 assert.throws(()=>terracePlan(path,()=>NaN),/岩台缺失/);
 const root=new T.Group();
 root.position.y=160;
 root.add(new T.Mesh(new T.BoxGeometry(30,20,30)));
 const support=terraceSupport(T,root,order);
 for(const p of order){
  const pos=root.localToWorld(new T.Vector3(p.x,p.y,p.z));
  assert.ok(Math.abs(support(pos)-pos.length())<1e-6);
  assert.equal(support(pos.clone().setLength(157)),null);
 }
});
