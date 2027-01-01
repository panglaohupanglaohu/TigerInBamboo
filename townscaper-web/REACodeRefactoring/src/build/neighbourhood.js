import {edgeOut,DOWN} from '../core/meshwriter.js';
import {mix} from '../core/noise.js';

// Propagate the same choice through a connected basin. A single open edge
// removes the garden option everywhere, including under an elevated span.
export function basin(world,start){
 const h=world.top(start),cells=[],seen=new Set([start.id]),queue=[start];
 if(h>1)return null;
 for(const c of queue){
   if(h&&!world.isBuilt(c,1))return null;
   cells.push(c);
   for(const id of c.edgeNeighbors){
     const n=world.cells[id];
     if(!n)return null;
     if(seen.has(id))continue;
     seen.add(id);
     if(world.top(n)===h)queue.push(n);
     else if(!world.isBuilt(n,2)||!world.isSolid(n,1)||world.deckAt(n,2)==='arcade')return null;
   }
 }
 return {cells,h};
}

export function switchBasin(world,start){
 const area=basin(world,start);
 if(!area)return null;
 for(const c of area.cells){
   world.fill(c,1-area.h);
   if(area.h){
     world.finishes.delete(c.id+':1');
     world.color[c.id]=-1;
   }
 }
 return area;
}

// Between facing street walls. Anchors move down to the highest shared floor.
export function clotheslines(w,world,tops,L,K,details){
 const used=new Set();
 for(const c of world.cells){
   if(tops[c.id]!==1||c.n%2)continue;
   for(let i=0;i<c.n/2;i++){
     const j=i+c.n/2,a=world.neighbor(c,i),b=world.neighbor(c,j);
     if(!a||!b||used.has(a.id)||used.has(b.id))continue;
     const h=Math.min(tops[a.id],tops[b.id],4);
     if(h<3||![a,b].every(n=>world.isBuilt(n,h)&&!world.deckAt(n,h)&&world.isBuilt(n,h-1)))continue;
     const end=k=>{
       const p=c.pts[k],q=c.pts[(k+1)%c.n];
       return [mix(p.x,q.x,.28),(h-.23)*L,mix(p.z,q.z,.28)];
     };
     const A=end(i),B=end(j),len=Math.hypot(A[0]-B[0],A[2]-B[2]);
     if(len<.48||len>1.85)continue;
     w.at?.(c);
     const P=(t,d=0)=>[mix(A[0],B[0],t),A[1]-4*t*(1-t)*Math.min(.15,len*.12)-d,mix(A[2],B[2],t)];
     for(let k=0;k<16;k++)w.beam(P(k/16),P((k+1)/16),.007,K.frame);
     for(const t of [0,1])w.beam(P(t),P(t,.052),.024,K.steel);
     const normal=[(A[2]-B[2])/len,0,(B[0]-A[0])/len];
     for(let k=0;k<6;k++){
       const t=.09+k*.14,u=t+.105,d=k%3===1?.112:.079;
       const pts=[P(t),P(u),P(u-.009,d),P(t+.007,d)];
       const col=w.c(['#e18d65','#fff0ce','#84b7b9','#c76150'][(k+c.id)%4]);
       w.quad(...pts,normal,col);
       w.quad(...pts.reverse(),normal.map(x=>-x),col);
     }
     details.lines.push([c.id,i]);used.add(a.id);used.add(b.id);break;
   }
 }
}

// Cut a real recess through the flared quay courses. The water plane
// continues below the soffit to a dark grate at the back.
export function outfall(w,c,i,L,K,flare,rows){
 const a=c.pts[i],b=c.pts[(i+1)%c.n],[nx,nz]=edgeOut(c,i);
 const len=Math.hypot(a.x-b.x,a.z-b.z),r=Math.min(.29*len,.4*L);
 const point=(x,y,d=0)=>{
   const k=rows.findIndex(([h])=>h>=y-1e-7),[hi,f]=rows[k], [lo,g]=rows[Math.max(0,k-1)];
   const s=hi===lo?f:mix(g,f,(y-lo)/(hi-lo)),p=flare(a,s),q=flare(b,s),t=.5+x/len;
   return [mix(p[0],q[0],t)+nx*d,y,mix(p[1],q[1],t)+nz*d];
 };
 const radius=y=>Math.sqrt(Math.max(0,r*r-Math.max(0,y-.04)**2));
 const heights=[...new Set([...rows.map(row=>row[0]),...Array.from({length:10},(_,j)=>.04+r*Math.sin(j*Math.PI/18))])].sort((a,b)=>a-b);
 const N=[nx,0,nz],ink=w.c('#192e37');
 for(let k=1;k<heights.length;k++){
   const y=heights[k-1],z=heights[k],s=radius(y),t=radius(z);
   for(const sign of [-1,1]){
     const x=sign*len/2;
     w.quad(point(x,y),point(sign*s,y),point(sign*t,z),point(x,z),N,y<.1?K.stoneDark:K.stone,.94);
     if(y>=r+.04)continue;
     const p=point(sign*s,y),q=point(sign*t,z);
     w.quad(p,q,point(sign*t,z,-.15),point(sign*s,y,-.15),DOWN,K.stoneDark,.58);
     w.beam(point(sign*s,y,.012),point(sign*t,z,.012),.038,K.stone,k%2?1.12:1);
   }
   if(s>0)w.quad(point(-s,y,-.15),point(s,y,-.15),point(t,z,-.15),point(-t,z,-.15),N,ink);
 }
 for(let j=-2;j<=2;j++){
   const x=j*r*.31;
   w.beam(point(x,0,-.066),point(x,.04+Math.sqrt(r*r-x*x),-.066),.013,K.steel);
 }
}

// Decks and changes of roof construction break a ridge. Flood shared
// edges only, so a terrace cannot join two otherwise isolated turrets.
export function* roofBlocks(world,regions,paletteOf){
 for(const group of regions){
   const {h}=group;
   if(h<2)continue;
   const pending=new Set(group.cells.filter(c=>!world.deckAt?.(c,h)));
   for(const first of pending){
     const cells=[first],style=paletteOf(first)?.architecture?.roofType;
     pending.delete(first);
     for(const c of cells)for(const id of c.edgeNeighbors){
       const next=world.cells[id];
       if(pending.has(next)&&paletteOf(next)?.architecture?.roofType===style){
         pending.delete(next);cells.push(next);
       }
     }
     yield {...group,cells};
   }
 }
}
