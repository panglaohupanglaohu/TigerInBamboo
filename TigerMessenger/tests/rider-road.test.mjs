import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLayeredNav} from '../src/vendor/townscaper-rea-refactoring/src/world/layerednav.js';
import {BattleNavigation} from '../src/vendor/townscaper-rea-refactoring/src/world/battle-navigation.js';
import {positionRiders,riderSites} from '../src/world/vikings/riderSpacing.js';

const cells=Array.from({length:6},(_,id)=>{
 const x=id%3,z=Math.floor(id/3);
 return {id,cx:x,cz:z,n:4,pts:[{x,z},{x:x+1,z},{x:x+1,z:z+1},{x,z:z+1}],
 edgeNeighbors:[z?id-3:-1,x<2?id+1:-1,z?-1:id+3,x?id-1:-1]};
});
const world={cells,isSolid:(_,floor)=>floor===1,top:()=>1,topIsBuilt:()=>false};
const roads=new Set([0,3,4,5,2]);
test('road detour wins for cavalry, infantry keeps its original shortest path',()=>{
 const graph=buildLayeredNav(world);
 const nav={graph,trees:new Map(),minPortalWidth:1,radius:.05,refresh(){},unitNode:()=>graph.nodes[0]};
 const plan=unit=>BattleNavigation.prototype.plan.call(nav,unit,cells[2],1);
 assert.equal(plan({}).next.cell.id,1);
 assert.equal(plan({tmRoads:roads}).next.cell.id,3);
 assert.equal(plan({}).next.cell.id,1);
});
test('supporting riders occupy different road cells',()=>{
 const stage={world,roads,scale:5,trueY:new Map(cells.map(c=>[c.id,1])),index:{cellAt:x=>cells[x]},battle:{navigation:{plan:()=>true}}};
 const army=[{x:0,z:0},{x:1,z:0}];
 positionRiders(stage,army,[{x:2,z:0}]);
 assert.equal(new Set(army.map(u=>u.tmGoal)).size,2);
 assert.ok(army.every(u=>roads.has(u.tmGoal.id)));
});
test('a detached ledge and a high cliff do not count toward deployment capacity',()=>{
 const nav={graph:{at:c=>c.id},plan:()=>({tree:{distance:[0,1,2,Infinity,2,3]}})};
 const stage={world,roads,scale:4,trueY:new Map(cells.map(c=>[c.id,c.id===5?4:1])),battle:{navigation:nav}};
 const sites=riderSites(stage,18,cells[0],null,.1);
 assert.deepEqual(sites.map(c=>c.id).sort(),[0,1,2,4]);
});
