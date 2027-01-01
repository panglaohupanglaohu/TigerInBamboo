import {UP,DOWN,edgeOut} from '../core/meshwriter.js';
import {mix} from '../core/noise.js';
import {vault} from './streetDetails.js';
import {pave} from './harbourStyle.js';

// A terrace caps an occupied room. An arcade occupies only the upper slab
// of its storey, leaving the floor below open to the street.
export function installTerraces(world){
 world.decks=new Map();
 world.autoDecks=new Map();
 world.canalBridges=world.streetDetails=true;
 world.archVoussoirs=world.steelFrame=world.yardWalls=true;
 world.deckAt=(c,h)=>c&&(world.decks.get(c.id+':'+h)??world.autoDecks?.get(c.id+':'+h));
}

export function terraceStreet(world){
 // Shorter buildings along the stepped old-town street open onto taller ones.
 for(const c of world.cells){
   const h=world.top(c);
   if(h<2||!world.isBuilt(c,h))continue;
   const around=Array.from(c.edgeNeighbors,id=>world.cells[id]).filter(Boolean);
   if(around.some(n=>world.isBuilt(n,h+1))&&around.some(n=>world.top(n)<h)
     &&around.some(n=>world.top(n)===h&&world.isBuilt(n,h)))
     world.decks.set(c.id+':'+h,'terrace');
 }
 // Extend paired terraces over existing streets only. Keep a full storey
 // clear underneath, and never run supports across a lower roof.
 const candidates=new Map();
 for(const c of world.cells){
   const h=world.top(c);
   if(!world.decks.has(c.id+":"+h))continue;
   for(const id of c.edgeNeighbors){
     const n=world.cells[id];
     if(!n)continue;
     const street=world.top(n);
     if(!street||street>h-2||(!world.isRock(n,street)&&street>1&&world.isBuilt(n,street-1)))continue;
     if(!candidates.has(id))candidates.set(id,{h,c});
   }
 }
 for(const [id,{h,c}] of candidates){
   const n=world.cells[id];
   if(!n.edgeNeighbors.some(other=>candidates.get(other)?.h===h))continue;
   world.setSolid(n,h,true);
   world.color[id]=world.color[c.id];
   world.decks.set(id+':'+h,'arcade');
 }

}

export function drawDeck(w,world,c,h,L,K,wall,details){
 const y=h*L,open=world.deckAt(c,h)==='arcade',bottom=y-.085;
 const above=world.isSolid(c,h+1)&&world.deckAt(c,h+1)!=='arcade';
 const at=(p,height)=>[p.x,height,p.z];
 if(!above){
   w.poly(c.pts.map(p=>at(p,y)),UP,K.paving,.76);
   pave(w,c,y+.003,K.pavingAlt);
 }

 let lower=h-1;
 while(lower&&!world.isSolid(c,lower))lower--;
 const supports=open?c.pts.map((_,i)=>i).filter(i=>{
   const n=world.neighbor(c,i);
   return n&&world.isSolid(n,h)&&world.deckAt(n,h)!=='arcade';
 }):[];
 if(supports.length){
   const opposite=supports.find(i=>supports.includes((i+c.n/2)%c.n));
   if(opposite!==undefined)supports.unshift(opposite);
   vault(w,c,supports,bottom,lower*L,L,wall,K);
 }else if(open)w.poly(c.pts.map(p=>at(p,bottom)),DOWN,K.stone,.72);
 for(let i=0;i<c.n;i++){
   const a=c.pts[i],b=c.pts[(i+1)%c.n],n=world.neighbor(c,i);
   const [nx,nz]=edgeOut(c,i),normal=[nx,0,nz];
   const point=(t,height,inset=.032)=>[a.x+(b.x-a.x)*t-nx*inset,height,a.z+(b.z-a.z)*t-nz*inset];
   if(open&&!supports.length){
     const x=a.x+(c.cx-a.x)*.14,z=a.z+(c.cz-a.z)*.14;
     const foot=lower*L;
     w.beam([x,foot,z],[x,bottom,z],.051,K.steel);
     const next=[b.x+(c.cx-b.x)*.14,b.z+(c.cz-b.z)*.14];
     for(let tie=foot+L;tie<bottom-.25;tie+=2*L){
       w.beam([x,tie,z],[next[0],tie,next[1]],.028,K.steel);
       w.beam([x,tie-.14,z],[x+(next[0]-x)*.24,tie,z+(next[1]-z)*.24],.021,K.steel);
     }
     w.box(x,foot,z,.083,.045,.083,K.stone);
     w.box(x,bottom-.052,z,.088,.052,.088,K.rail);
     for(const p of [b,c.pts[(i+c.n-1)%c.n]]){
       w.beam([x,bottom-.145,z],[x+(p.x-a.x)*.18,bottom,z+(p.z-a.z)*.18],.029,K.steel);
     }
   }
   if(n&&world.isSolid(n,h))continue;
   const flight=world.flights?.get(c.id);
   if(flight?.edge===i&&flight.h===h){
     const step=(side,k,y)=>{
       const t=.5+side*.17/flight.width,u=k/8;
       const p=point(t,y,0);
       return [mix(p[0],n.cx,u)+side*.17*u*(b.x-a.x)/flight.width,y,mix(p[2],n.cz,u)+side*.17*u*(b.z-a.z)/flight.width];
     };
     for(let k=0;k<7;k++){
       const hi=y-k*L/7,lo=hi-L/7;
       w.quad(step(-1,k,hi),step(1,k,hi),step(1,k+1,hi),step(-1,k+1,hi),UP,K.pavingAlt);
       w.quad(step(-1,k+1,hi),step(1,k+1,hi),step(1,k+1,lo),step(-1,k+1,lo),normal,K.stone);
       for(const side of [-1,1]){
         const d=(h-1)*L;
         w.quad(step(side,k,d),step(side,k+1,d),step(side,k+1,hi),step(side,k,hi),[side*(b.x-a.x),0,side*(b.z-a.z)],K.stone,.85);
         if(k%2===0)w.beam(step(side,k,hi),step(side,k,hi+.14),.016,K.rail);
       }
     }
     for(const side of [-1,1]){
       w.beam(step(side,0,y+.14),step(side,7,y-L+.14),.019,K.rail);
       w.beam(step(side,7,y-L),step(side,7,y-L+.14),.016,K.rail);
       w.beam(step(side,0,y+.14),point(side<0?0:1,y+.14),.019,K.rail);
       w.beam(point(side<0?0:1,y),point(side<0?0:1,y+.14),.017,K.rail);
     }
     details.flights.push([c.id,n.id]);
     continue;
   }
   if(world.recipe==='bohemia' &&world.deckAt(c,h)==='street'&&n&&world.top(n)===h-1&&world.isBuilt(n,h-1)){
     // Descend toward the centre of the next paved cell, leaving its side edges clear.
     const stair=(t,height,k)=>{
       const p=point(t,height,0),u=k*.145;
       return [p[0]+(n.cx-p[0])*u,height,p[2]+(n.cz-p[2])*u];
     };
     for(let k=0;k<6;k++){
       const hi=y-k*L/6,lo=hi-L/6;
       w.quad(stair(.035,hi,k),stair(.965,hi,k),stair(.965,hi,k+1),stair(.035,hi,k+1),UP,K.pavingAlt);
       w.quad(stair(.035,hi,k+1),stair(.965,hi,k+1),stair(.965,lo,k+1),stair(.035,lo,k+1),normal,K.stone);
     }
   }
   if(open)w.quad(at(a,bottom),at(b,bottom),at(b,y),at(a,y),normal,wall);
   w.beam(point(0,y-.024,0),point(1,y-.024,0),.043,K.stone);
   if(above||world.deckAt(c,h)==='street')continue;
   if(world.deckAt(c,h)==='battlement'){
     const teeth=Math.max(1,Math.round(Math.hypot(a.x-b.x,a.z-b.z)/.255));
     w.beam(point(0,y+.042),point(1,y+.042),.091,wall);
     for(let j=0;j<teeth;j++)w.beam(point((j+.18)/teeth,y+.132),point((j+.82)/teeth,y+.132),.112,wall);
     continue;
   }
   const count=Math.max(3,Math.round(Math.hypot(a.x-b.x,a.z-b.z)/.135));
   for(const d of [.075,.145])w.beam(point(0,y+d),point(1,y+d),d>.1?.019:.011,K.rail);
   for(let k=0;k<=count;k++)w.beam(point(k/count,y),point(k/count,y+.145),k===0||k===count?.022:.011,K.rail);
 }
}

// Derived, never serialized. Editing either neighbour can restore a roof.
export function autoTerraces(world,tops){
 const decks=new Map();
 for(const c of world.cells){
   const h=tops[c.id];
   if(h<2||!world.isBuilt(c,h)||world.decks.has(c.id+':'+h))continue;
   if(/palace|pavilion|tower|Tower|keep|hall|church|villa/.test(c.lot))continue;
   const adjacent=Array.from(c.edgeNeighbors,i=>world.cells[i]).filter(Boolean);
   if(!adjacent.some(n=>world.isBuilt(n,h+1))||!adjacent.some(n=>tops[n.id]<h))continue;
   if(!world.isSolid(c,h-1)||adjacent.some(n=>tops[n.id]===h&&world.isBuilt(n,h)))
     decks.set(c.id+':'+h,'terrace');
 }
 world.flights=new Map();
 const reserved=new Set();
 for(const c of world.cells){
   const h=tops[c.id];
   if(reserved.has(c.id)||!(decks.has(c.id+':'+h)||world.decks.get(c.id+':'+h)==='terrace'))continue;
   for(let i=0;i<c.n;i++){
     const n=world.neighbor(c,i);
     if(!n||tops[n.id]!==h-1||reserved.has(n.id)||n.n===3||!world.isBuilt(n,h-1))continue;
     if(h>2&&!decks.has(n.id+':'+(h-1))&&world.decks.get(n.id+':'+(h-1))!=='terrace')continue;
     if(h===2&&n.edgeNeighbors.some(id=>id>=0&&id!==c.id&&tops[id]>1))continue;
     const a=c.pts[i],b=c.pts[(i+1)%c.n],width=Math.hypot(a.x-b.x,a.z-b.z);
     if(width<.61||Math.hypot(n.cx-(a.x+b.x)/2,n.cz-(a.z+b.z)/2)<.38)continue;
     world.flights.set(c.id,{h,edge:i,width});
     reserved.add(c.id);reserved.add(n.id);break;
   }
 }
 return decks;
}
