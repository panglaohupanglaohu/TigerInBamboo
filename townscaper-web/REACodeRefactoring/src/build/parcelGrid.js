import {sharedRelax} from '../core/sharedRelax.js';
import {parisParcels,parisPlans} from './parisPlan.js';
import {finishGrid,buildQuadGrid} from '../core/grid.js';
import {decorateCells} from '../core/spatial.js';
import {parcels} from './WFCBuildingBuilder.js';

// Every polygon written here is a buildable World column. Inset lots never
// introduce a vertex on a neighbour's edge, including at street junctions.
function mesh(kind){
 const verts=[],byXY=new Map(),polys=[],lots=[];
 function vertex([x,z]){
   const key=Math.round(x*1e7)+','+Math.round(z*1e7);
   if(!byXY.has(key)){
     const p={id:verts.length,x,z,pinned:false};
     verts.push(p);byXY.set(key,p);
   }
   return byXY.get(key);
 }
 function add(points,lot){
   const face=points.map(vertex);
   const area=face.reduce((s,p,i)=>{const q=face[(i+1)%face.length];return s+p.x*q.z-p.z*q.x},0);
   if(Math.abs(area)<1e-7)throw Error('Zero area parcel');
   polys.push(area<0?face.reverse():face);lots.push(lot);
 }
 function hex(q,lot,margin){
   // A convex six-sided footprint with an apron of triangles and quads.
   const p=(s,t)=>[0,1].map(k=>(1-t)*((1-s)*q[0][k]+s*q[1][k])+t*((1-s)*q[3][k]+s*q[2][k]));
   const h=[p(.24,.09),p(.76,.09),p(.96,.5),p(.76,.91),p(.24,.91),p(.04,.5)];
   add(h,lot);
   add([q[0],q[1],h[1],h[0]],margin);
   add([q[2],q[3],h[4],h[3]],margin);
   for(const [a,b,i,j,k] of [[1,2,1,2,3],[3,0,4,5,0]]){
     add([q[a],q[b],h[j]],margin);add([q[a],h[j],h[i]],margin);add([q[b],h[k],h[j]],margin);
   }
 }
 function finish(){
   const grid=finishGrid(polys,verts,{radius:28,hexSize:1,kind,triangles:polys.filter(p=>p.length===3).length});
   grid.cells.forEach((c,i)=>{c.lot=lots[i];if(!c.convex)throw Error('Nonconvex lot '+i)});
   grid.adjust=sharedRelax(grid);
   grid.adjust(kind==='mixed-v1'?.52:.28);
   return decorateCells(grid);
 }
 return {add,hex,finish};
}

function fanGrid(){
 const {add,hex,finish}=mesh('fan-v2');
 const d=Math.PI/16;
 const angles=[];
 for(let i=-4;i<4;i++)for(const f of [0,.16,.38,.62,.84])angles.push((i+f)*d);
 angles.push(4*d);
 const xs=angles.map(a=>5*Math.tan(a));
 const zs=[-5,-4,-3,-2,-1,-.55,.55,.95,1.95,2.88,3.8,5];
 // Keep the palace corps de logis and its flanking courtyards rectilinear.
 for(let i=0;i<40;i++)for(let j=0;j<zs.length-1;j++){
   const a=xs[i],b=xs[i+1],u=zs[j]-6,v=zs[j+1]-6;
   const q=[[a,u],[b,u],[b,v],[a,v]];
   const x=Math.abs((a+b)/2);
   let lot=j<5?'park':'walk';
   if(j===7&&x<3.55)lot=x<.86?'pavilion':'palace';
   if((j===8||j===9)&&x>2.7&&x<3.55)lot=j===9?'pavilion':'palace';
   if((j===4||j===6)&&i>=18&&i<=21){
     if(i===18){
       const near=j===4?v:u,far=j===4?u:v;
       const tip=[xs[18],near],end=[xs[22],near];
       add([tip,end,[0,far]],lot);
       for(let k=18;k<22;k++)add([k<20?tip:end,[xs[k],far],[xs[k+1],far]],lot);
     }
     continue;
   }
   if(j===5&&i>=18&&i<=21){
     if(i===18)hex([[xs[18],u],[xs[22],u],[xs[22],v],[xs[18],v]],'tower','walk');
     continue;
   }
   add(q,lot);
 }
 // Fill the northern garden from the three remaining sides of the square.
 const chain=[...zs.map(z=>[5,z]).reverse(),...xs.slice(0,-1).reverse().map(x=>[x,-5]),...zs.slice(1).map(z=>[-5,z])];
 const park=(i,j)=>{
   const [x,z]=chain[i],r=Math.hypot(x,z),k=(r+([0,7.4,8.45,9.26,10.24,11.1,11.8][j]-Math.sqrt(50))*(11.8-r)/(11.8-Math.sqrt(50)))/r;
   return j?[x*k,z*k-6]:[x,z-6];
 };
 for(let i=0;i<chain.length-1;i++)for(let j=0;j<6;j++)
   add([park(i,j),park(i+1,j),park(i+1,j+1),park(i,j+1)],'park');
 const along=(i,j)=>{
   const a=angles[i],z=[5,0,0,0,0,0,11.6,12.55,13.22,14.25,15,15.95,16.92,17.62,18.65,19.65][j];
   const r=z?z/Math.cos(a):[0,7.4,8.45,9.26,10.24,11.1][j];
   if(j===6)return [11.8*Math.sin(a),11.8*Math.cos(a)-6];
   return [r*Math.sin(a),r*Math.cos(a)-6];
 };
 for(let i=0;i<40;i++)for(let j=0;j<15;j++){
   const q=[along(i,j),along(i+1,j),along(i+1,j+1),along(i,j+1)];
   const sector=Math.floor(i/5),lane=i%5;
   const edge=lane===0||lane===4;
   let lot=edge?'street':j===0?'lawn':j===2||j===7||j===12?'street':'row';
   if(lane===2&&[3,4,5,9,10,11].includes(j))lot='court';
   if(j>=8&&j<=11){
     if(i>=17&&i<=22)lot='market';
     if((i===16||i===23)&&(j===9||j===10))lot=i===16?'hall':'church';
   }
   if(lot==='row'&&j===6&&(lane===1||lane===3)){
     const [a,b,c,e]=q;
     add([a,b,lane===1?e:c],'wedge');add(lane===1?[b,c,e]:[a,c,e],'row');
   }else if(lot==='row'&&j===14&&lane===1&&sector%2===0)hex(q,'villa','court');
   else add(q,lot);
 }
 return finish();
}

function fortressGrid(){
 const {add,hex,finish}=mesh('fortress-v1');
 const N=48,rs=[0,1.65,2.65,3.55,4.5,5.38,6.35,7.28,8.22,9.13,10.1,11.15,12.3,13.5];
 const p=(i,j)=>{
   const a=i*Math.PI*2/N,r=rs[j]*(1+.058*Math.sin(3*a)+.033*Math.cos(5*a));
   return [r*Math.sin(a)*1.14,r*Math.cos(a)*.86];
 };
 for(let i=0;i<N;i++){
   add([[0,0],p(i,1),p(i+1,1)],'square');
   for(let j=1;j<rs.length-1;j++){
     const q=[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)];
     const gate=i===0||i===24;
     let lot=j>=11?'water':j===10?'bank':j===7||j===8?'lists':'street';
     if(j===6||j===9){
       const inner=j===6;
       if(gate)lot=inner?'innerGate':'outerGate';
       else if(i%24===1||i%24===23||i%6===(inner?3:0)){
         hex(q,inner?'innerTower':'outerTower',inner?'innerWall':'outerWall');continue;
       }else lot=inner?'innerWall':'outerWall';
     }else if(j>=2&&j<=5&&!gate&&i%6!==0){
       lot=j===4?'street':'village';
       if(i>=32&&i<=40&&j>=3)lot=j===3||j===5||i===32||i===40?'keep':'square';
       if(j===3&&i%5===2){
         add([q[0],q[1],q[2]],'village');add([q[2],q[3],q[0]],'village');continue;
       }
     }
     add(q,lot);
   }
 }
 return finish();
}

export const gridKind=recipe=>Object.hasOwn(parisPlans,recipe)?recipe+"-v1":recipe==='karlsruhe'?'fan-v2':recipe==='carcassonne'?'fortress-v1':'mixed-v1';
export function parcelGrid(kind){
 for(const id in parisPlans)if(kind===id+"-v1")return parisParcels(mesh,id,1.36);
 if(kind==='legacy')return decorateCells(buildQuadGrid({radius:28}));
 if(kind==='fan-v2')return fanGrid();
 if(kind==='fortress-v1')return fortressGrid();
 if(kind!=='mixed-v1')throw Error('Unsupported grid');
 const {add,finish}=mesh(kind);
 for(const p of parcels(18,1337))add(p.pts.map(v=>[v.x*.67,v.z*.67]),'editable');
 return finish();
}
