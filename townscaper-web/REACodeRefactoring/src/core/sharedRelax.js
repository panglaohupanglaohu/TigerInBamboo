import {isConvex, signedArea, relaxPolygons} from './grid.js';
import {decorateCells} from './spatial.js';

// Recompute from the original lattice, never from the previous slider position.
// relaxPolygons rotates the corner vectors to a common frame and averages
// the proposals from all incident faces before moving a shared vertex.
export function sharedRelax(grid,{passes=32}={}){
 const verts=grid.verts, base=verts.map(p=>[p.x,p.z]);
 const rim=new Set(verts.filter(p=>p.pinned));
 for(const c of grid.cells)c.edgeNeighbors?.forEach((j,i)=>{
   if(j<0){rim.add(c.pts[i]);rim.add(c.pts[(i+1)%c.n]);}
 });
 const work=verts.map((p,id)=>({id,x:p.x,z:p.z,pinned:p.pinned||rim.has(p)}));
 const refs=new Map(verts.map((p,i)=>[p,work[i]]));
 const faces=grid.cells.map(c=>{
   const f=c.pts.map(p=>refs.get(p));
   return signedArea(f)<0?f.reverse():f;
 });
 const areas=faces.map(signedArea);
 const valid=()=>faces.every((f,i)=>isConvex(f)&&signedArea(f)>.32*areas[i]);
 const target=work.map(p=>[p.x,p.z]);
 for(let i=0;i<passes;i++){
   relaxPolygons(faces,work,1,.16);
   if(!valid())break;
   work.forEach((p,j)=>{target[j][0]=p.x;target[j][1]=p.z;});
 }
 return strength=>{
   let t=Math.max(0,Math.min(1,Number(strength)||0));
   for(;;){
     work.forEach((p,i)=>{
       p.x=base[i][0]+t*(target[i][0]-base[i][0]);
       p.z=base[i][1]+t*(target[i][1]-base[i][1]);
     });
     if(!t||valid())break;
     t=t<.001?0:t*.5;
   }
   let moved=0;
   verts.forEach((p,i)=>{
     p.x=work[i].x;p.z=work[i].z;
     if(Math.hypot(p.x-base[i][0],p.z-base[i][1])>1e-6)moved++;
   });
   for(const c of grid.cells){
     c.cx=c.cz=0;
     for(const p of c.pts){c.cx+=p.x;c.cz+=p.z;}
     c.cx/=c.n;c.cz/=c.n;
   }
   decorateCells(grid);
   return grid.relaxation={strength:t,moved,fixed:rim.size};
 };
}
