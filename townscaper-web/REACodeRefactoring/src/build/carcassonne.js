import {hash01} from '../core/noise.js';
import {harbours} from './harbourStyle.js';
import {UP} from '../core/meshwriter.js';

// Approximate the two elliptical ramparts on the workshop's shared grid.
function workshopLot(c){
 const x=c.cx/1.14,z=c.cz/.86,r=Math.hypot(x,z);
 if(r>10)return 'water';
 if(Math.abs(x)<.68)return Math.abs(r-6)<.65?'innerGate':Math.abs(r-8.6)<.7?'outerGate':'street';
 for(const [ring,radius] of [['inner',6],['outer',8.6]]){
   if(Math.abs(r-radius)>.65)continue;
   const a=Math.atan2(x,z)*6/Math.PI;
   return ring+(Math.abs(a-Math.round(a))<.17?'Tower':'Wall');
 }
 if(r>5||Math.abs(z)<.65)return 'street';
 return x< -1.4&&z< -1?'keep':'village';
}

export function fortress(world,seed){
 const levels={innerWall:4,outerWall:3,innerGate:5,outerGate:4,innerTower:7,outerTower:5,keep:6};
 for(const c of world.cells){
   const key=c.lot??workshopLot(c);
   if(key==='water')continue;
   const t=hash01(c.id+seed*739);
   const h=key==='village'?2+Math.floor(2*t):levels[key]||1;
   world.fill(c,h);
   world.color[c.id]=Math.floor(15*t);
   if(key.endsWith('Gate'))for(const lv of [2,3])world.setSolid(c,lv,false);
   if(/Wall|Gate/.test(key))world.decks?.set(c.id+':'+h,'battlement');
   if(key==='village')for(let lv=1;lv<=h;lv++)
     world.finishes?.set(c.id+':'+lv,{id:'bohemia',palette:harbours.bohemia,color:[7,4,6,14][c.id%4]});
 }
}
export function drawTurret(w,c,base,K,faces){
 w.at?.(c);
 const radius=Math.min(...c.pts.map(p=>Math.hypot(p.x-c.cx,p.z-c.cz)))*1.13;
 const ring=(r,y)=>Array.from({length:16},(_,i)=>[c.cx+radius*r*Math.sin(i*Math.PI/8),base+y,c.cz+radius*r*Math.cos(i*Math.PI/8)]);
 const top=radius*1.86;
 let low=c.pts.map(p=>[p.x,base,p.z]);
 w.poly(low,UP,K.stone);
 low=ring(1,0);
 for(const [r,h,color] of [[1.04,.095,K.band],[1.19,.142,K.roofTrim],[1.16,.2,K.roof],[.08,top,K.roof],[0,top+.13,K.band]]){
   const high=ring(r,h);
   for(let i=0;i<16;i++){
     const j=(i+1)%16,n=[Math.sin((i+.5)*Math.PI/8),.53,Math.cos((i+.5)*Math.PI/8)];
     const a=[low[i],low[j],high[i]],b=[low[j],high[j],high[i]];
     w.tri(...a,n,color);faces.push(a);
     if(r){w.tri(...b,n,color);faces.push(b);}
   }
   low=high;
 }
}
