import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {yingzao} from '../src/procgen/landscape/yingzao.js';
import {portico} from '../src/procgen/landscape/portico.js';
import {porticoMesh} from '../src/procgen/landscape/portico-mesh.js';
import {createPorticoPreview} from '../src/scene-authoring/portico-preview.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
test('pp.147-148: eight grades, not eight equal steps, distinguish cun from cai-fen',()=>{
 const thickness=[6,5.5,5,4.8,4.4,4,3.5,3];
 for(const [i,t] of thickness.entries()){
  const r=yingzao({grade:i+1,type:'hall'});
  close(r.thickness,t);close(r.breadth,t*1.5);close(r.full,2.1*t);
  close(r.douWidth/r.unit,32);close(r.douHeight/r.unit,20);
 }
 for(const grade of [0,1.5,9,'6'])assert.throws(()=>yingzao({grade,type:'hall'}));
 assert.throws(()=>yingzao({grade:6,type:'other'}));
});

test('p.162: centre bay takes two infill sets; even extensions stay symmetric',()=>{
 const method={grade:6,type:'hall'};
 assert.deepEqual(yingzao(method,3).infill,[-3,-.5,.5,3]);
 assert.deepEqual(yingzao(method,4).infill,[-4.5,-1.5,1.5,4.5]);
 const plan=portico('east',3,{method});
 const dou=plan.parts.filter(p=>p.kind==='bracket'&&Math.abs(p.width-.384)<1e-6);
 assert.equal(dou.length,16);
 const post=plan.parts.find(p=>p.kind==='column');
 close(post.width,.432);
 const header=plan.parts.find(p=>p.kind==='beam');
 const foot=plan.parts.find(p=>p.kind==='bracket');
 close(header.a[1],post.b[1]);close(header.b[1],foot.a[1]);close(foot.b[1],dou[0].a[1]);
});

test('pp.175,186: verify rise, fold, rendered posts and rafter seats for both roof types',()=>{
 for(const [type,rise,diameter] of [['palace',4/3,.504],['hall',1.08,.432]]){
  const plan=portico('east',3,{method:{grade:6,type}});
  const row=plan.roof[12];
  close(row[8][1]-row[14][1],rise);
  close(row[11][1]-row[14][1],rise*.4);
  close(row[11][1],row[5][1]);
  const mesh=porticoMesh(T,plan,'east');
  const posts=mesh.getObjectByName('yingzao-columns');
  assert.equal(posts.count,8);close(posts.instanceMatrix.array[0],diameter);
  const parts=plan.parts.filter(p=>!p.round),wood=mesh.children[0].children[1];
  const ray=new T.Raycaster();
  for(const z of [-2,-1,0,1,2]){
   const point=new T.Vector3(0,0,z+Math.sign(z||1)*.0699);
   ray.set(point,new T.Vector3(0,1,0));
   const r=ray.intersectObject(wood).find(h=>parts[h.instanceId].kind==='rafter');
   point.y=7;ray.set(point,new T.Vector3(0,-1,0));
   const p=ray.intersectObject(wood).find(h=>parts[h.instanceId].kind==='purlin');
   assert.ok(r&&p&&Math.abs(r.point.y-p.point.y)<.0002,'seat at '+z);
  }
 }
});

test('mixed heights, joined bays and a second row retain the bridge passage in every grade',()=>{
 const root=new T.Group(),site={origin:[0,0],floor:0,yaw:0,length:13,bed:()=>-3,canBuild:()=>true};
 const trial=createPorticoPreview(T,root,null,null,site);
 for(let grade=1;grade<=8;grade++){
  const plots=[[-1,0,1],[0,0,3],[1,0,2],[2,0,2],[0,-1,1]];
  const r=trial.show('bays',plots,'auto',{method:{grade,type:'palace'}});
  assert.equal(r.checks,231);assert.equal(r.sections,4);
 }
 const deck=root.children[0].children[0];
 trial.show('bays',root.children[0].userData.plots);
 assert.equal(root.children[0].children[0],deck);
 assert.equal(root.getObjectByName('yingzao-columns'),undefined);
 trial.dispose();assert.equal(root.children.length,0);
});
