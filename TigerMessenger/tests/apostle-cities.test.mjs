import assert from 'node:assert/strict';
import * as T from 'three';
import {seatCity,cityGround} from '../src/world/apostleCity.js';
import {districts} from '../src/vendor/apostle-cities.js';
const parent=new T.Group(),water=new T.Vector3(0,160,0);
const medians=[];
for(const id in districts){
 const state=seatCity({id,parent,parentInv:new T.Matrix4(),frame:new T.Matrix4().setPosition(water),water,Y:water.clone().normalize(),Rw:160,blockedAt:()=>false,rockMat:new T.MeshBasicMaterial(),hoverMat:new T.MeshBasicMaterial()});
 const {world,rock,L,S,grid}=state;
 assert(Math.abs(L*S-1.16)<1e-8);
 if(grid.kind==='mixed-v1')assert.equal(S,1.36);
 const edges=grid.cells.filter(c=>world.top(c)).flatMap(c=>c.pts.map((p,i)=>{
   const q=c.pts[(i+1)%c.n];return Math.hypot(p.x-q.x,p.z-q.z)*S;
 })).sort((a,b)=>a-b);
 medians.push(edges[edges.length>>1]);
 const cells=grid.cells.filter(c=>world.top(c)===1);
 let n=0;
 for(const c of cells.filter((_,i)=>i%9===0)){
   const p=rock.localToWorld(new T.Vector3(c.cx,L-state.bendU(c.cx,c.cz),c.cz));
   const y=cityGround([state],p);
   // Market pedestals rise above the paving.
   assert(y&&Math.abs(y-p.length())<(c.lot==='market'?.4:.15),id+' '+c.id);
   n++;
 }
 console.log(id,n,Math.ceil(cells.length/9));
 assert(n>0);
 const old=rock.geometry,snap=world.snapshot();
 world.fill(cells[0],3);state.refresh();assert.notEqual(rock.geometry,old);
 world.restore(snap);state.refresh();assert.equal(world.top(cells[0]),1);
 assert.equal(cityGround([state],new T.Vector3(0,-160,0)),null);
}

console.log('Median edges in metres',medians);
assert(Math.max(...medians)/Math.min(...medians)<1.4);
