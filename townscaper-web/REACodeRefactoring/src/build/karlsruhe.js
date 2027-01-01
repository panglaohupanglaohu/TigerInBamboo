import {solve} from './WFCBuildingBuilder.js';
// Compressed plan. Local south is +z and the palace tower is the polar origin.
import {UP} from '../core/meshwriter.js';
import {hash01} from '../core/noise.js';
const step=Math.PI/16;
export function fanLot(c){
 if(c.lot)return c.lot;
 const x=c.cx,z=c.cz+6,r=Math.hypot(x,z),angle=Math.atan2(x,z);
 const ray=Math.round(angle/step),gap=Math.abs(Math.sin(angle-ray*step)*r);
 const town=z>=4&&z<19.6&&Math.abs(x)<15.4&&Math.abs(x)<z+1.65;
 const land=town||r<9.6||z<1&&r<11.8;
 if(!land)return 'water';
 if(Math.abs(x)<.48&&Math.abs(z)<.5)return 'tower';
 if((Math.abs(z-1.35)<.55&&Math.abs(x)<3.55)||(z>1.2&&z<3.9&&Math.abs(Math.abs(x)-2.9-.46*(z-1))<.43))return 'palace';
 if(z<0||Math.abs(angle)>Math.PI*.32){
   return 'park';
 }
 if(z>13.1&&z<16.9&&Math.abs(x)<1.42)return 'market';
 if(z>14.05&&z<15.95&&Math.abs(Math.abs(x)-2.04)<.61)return x<0?'hall':'church';
 if(r<6.65)return r<3.15?'walk':'lawn';
 if(!town)return 'park';
 if(gap<(ray===0?.64:.48)||Math.abs(r-8.95)<.47||Math.abs(z-12.85)<.51||Math.abs(z-17.32)<.46)return 'street';
 if(r<7.95||r<10.18||gap<1.14||Math.abs(z-12.85)<1.26||Math.abs(z-17.32)<1.19)return 'row';
 return 'court';
}
export function karlsruhe(world,seed){
 // Propagate the cornice height across sewn party walls, stopping at streets.
 const rows=world.cells.filter(c=>['row','wedge'].includes(c.lot));
 const ids=new Map(rows.map((c,i)=>[c.id,i]));
 const graph=rows.map((c,id)=>({id,neighbors:Array.from(c.edgeNeighbors,n=>ids.get(n)).filter(Number.isInteger)}));
 const heights=solve(graph,rows.map(()=>[3,4]),seed,(a,b)=>a===b);
 for(const c of world.cells){
   const lot=fanLot(c);
   if(lot==='water')continue;
   let h=1,color=7;
   if(['row','wedge','villa'].includes(lot)){
     const z=c.cz+6,band=Math.floor(Math.hypot(c.cx,z)/1.72);
     const sector=Math.floor(Math.atan2(c.cx,z)/step);
     const t=hash01(2000+sector*79+band*17+seed);
     h=lot==='villa'?2:ids.has(c.id)?heights[ids.get(c.id)]:hash01(873+sector*233+seed*31+(z>13?43:0))>.72?4:3;
     color=Math.floor(t*15);
   }
   if(lot==='pavilion'){h=5;color=1;}
   if(lot==='palace'){h=4;color=1;}
   if(lot==='tower'){h=7;color=1;}
   if(lot==='hall'||lot==='church'){h=4;color=lot==='hall'?9:4;}
   world.fill(c,h);world.color[c.id]=color;
 }
}
export function fanGround(w,c,L){
 const lot=fanLot(c),y=L+.008;
 const green=lot==='park'||lot==='lawn'||lot==='court';
 const pc=w.c(green?(lot==='park'?'#719456':'#9db873'):lot==='street'?'#b6a38b':'#e0cfa9');
 w.poly(c.pts.map(p=>[p.x,y,p.z]),UP,pc,.93+.1*hash01(c.id*53));
 const r=Math.hypot(c.cx,c.cz+6),angle=Math.atan2(c.cx,c.cz+6);
 const offset=Math.abs(r*Math.sin(angle-Math.round(angle/step)*step));
 if(lot==='park'&&offset>.32&&Math.abs(r-7.4)>.38&&r>2.2&&hash01(c.id*29)<.88){
   const x=c.cx,z=c.cz,r=.16+hash01(c.id)*.135;
   w.box(x,y,z,.038,.23,.038,w.c('#624533'));
   const leaf=w.c(hash01(c.id*17)<.5?'#416e47':'#537f46');
   const ring=Array.from({length:6},(_,i)=>[x+r*Math.cos(i*Math.PI/3),y+.26,z+r*Math.sin(i*Math.PI/3)]);
   for(let i=0;i<6;i++){
     const a=ring[i],b=ring[(i+1)%6],n=[a[0]-x,r,a[2]-z];
     w.tri(a,b,[x,y+.26+r*1.42,z],n,leaf,.83+.04*i);
     w.tri(a,b,[x,y+.115,z],[n[0],-r,n[2]],leaf,.7);
   }
 }
}
export function fanLandmarks(w,world,L,stats){
 const nearest=(x,z)=>world.cells.reduce((a,b)=>Math.hypot(a.cx-x,a.cz-z)<Math.hypot(b.cx-x,b.cz-z)?a:b);
 const stone=w.c('#e0bc91'),rust=w.c('#af593d'),copper=w.c('#4a7169');
 const path=w.c('#ead3a9');
 w.at?.(nearest(0,-6));
 const polar=(a,r,d=0)=>[Math.sin(a)*r+Math.cos(a)*d,L+.022,Math.cos(a)*r-6-Math.sin(a)*d];
 for(let i=-15;i<=16;i++){
   const a=i*step,end=Math.abs(i)<=4?6.9:Math.cos(a)<0?11.3:9.1;
   const width=Math.abs(i)<=4?.18:.124;
   w.quad(polar(a,1,-width),polar(a,end,-width),polar(a,end,width),polar(a,1,width),UP,path);
 }
 for(let i=-64;i<64;i++){
   const a=i*step/4,b=a+step/4;
   if(i>=-16&&i<16)continue;
   w.quad(polar(a,7.24),polar(b,7.24),polar(b,7.56),polar(a,7.56),UP,path);
 }
 const pyramid=nearest(0,9);
 if(world.top(pyramid)===1){
   w.at?.(pyramid);
   w.box(0,L+.011,9,.92,.055,.92,rust);
   const faces=[];
   for(let i=0;i<4;i++){
     const p=j=>[[.4,.4],[-.4,.4],[-.4,-.4],[.4,-.4]][j%4];
     const [x,z]=p(i),[u,v]=p(i+1);
     const face=[[x,L+.065,z+9],[u,L+.065,v+9],[0,L+.98,9]];
     w.tri(...face,[x+u,.35,z+v],rust);faces.push(face);
   }
   stats.faces?.set(pyramid.id,faces);
 }
 const tower=world.cells.find(c=>c.lot==='tower')??nearest(0,-6);
 if(world.top(tower)===7){
   w.at?.(tower);
   const faces=[],base=7*L;
   let low;
   for(const [r,h] of [[.61,0],[.65,.12],[.49,.36],[.32,.51],[.19,.56],[.19,.88],[.24,.95],[0,1.32]]){
     const ring=Array.from({length:8},(_,i)=>[r*Math.cos(i*Math.PI/4),base+h,-6+r*Math.sin(i*Math.PI/4)]);
     if(low)for(let i=0;i<8;i++){
       const j=(i+1)%8,n=[Math.cos((i+.5)*Math.PI/4),.52,Math.sin((i+.5)*Math.PI/4)];
       const a=[low[i],low[j],ring[i]],b=[low[j],ring[j],ring[i]];
       w.tri(...a,n,h===.88?stone:copper);faces.push(a);
       if(r){w.tri(...b,n,copper);faces.push(b);}
     }
     low=ring;
   }
   stats.faces?.set(tower.id,faces);
 }
 for(const side of [-1,1]){
   const c=world.cells.find(c=>c.lot===(side>0?'church':'hall'))??nearest(side*2,9);
   if(world.top(c)!==4)continue;
   w.at?.(c);
   const x=side*1.17;
   const trim=w.c('#f6dfb6'),roof=w.c('#9a4936');
   w.box(x+side*.22,L,9,1.02,.09,1.76,stone);
   w.box(x+side*.27,L+.09,9,.96,.045,1.67,trim);
   w.box(side*1.79,L+.1,9,.59,1.22,1.65,side>0?stone:rust);
   for(let j=-2;j<=2;j++){
     const z=9+j*.32;
     w.box(x,L+.13,z,.15,.064,.15,trim);
     w.box(x,L+.194,z,.093,.872,.093,stone);
     w.box(x,L+1.066,z,.149,.064,.149,trim);
     if(Math.abs(j)<2)w.box(side*1.48,L+.128,z,.045,.73,.208,w.c('#433930'));
   }
   w.box(side*1.55,L+1.13,9,1.12,.13,1.74,trim);
   const A=[side*.99,L+1.26,8.13],B=[side*.99,L+1.26,9.87],C=[side*.99,L+1.61,9];
   const back=p=>[side*2.11,p[1],p[2]];
   w.tri(A,B,C,[-side,0,0],stone);
   for(const p of [A,B]){
     w.quad(p,C,back(C),back(p),[0,1,p[2]-9],roof);
     w.beam(p,C,.048,trim);
   }
 }
}
