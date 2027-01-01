import {UP,DOWN} from '../core/meshwriter.js';

// Curved pavilion roof. At each corner the last tile courses curl upwards;
// the soffit, ridges and exposed timber all follow the same surface.
export function pavilion(w,c,base,K,faces,stats,gold){
 w.at?.(c);
 const dark=w.c(gold?'#925328':'#222f39'),tile=gold?w.c('#d79c43'):K.roof;
 const brass=w.c('#e6b457'),wood=w.c('#73392b');
 const r=Math.min(...c.pts.map(p=>Math.hypot(p.x-c.cx,p.z-c.cz)));
 const height=Math.min(.77,.26+r*.46),extension=Math.min(.36,.19/r);
 const peak=[c.cx,base+height,c.cz];
 const point=(i,t,u)=>{
   const a=c.pts[i],b=c.pts[(i+1)%c.n],s=u*(1+extension);
   const y=base+.04+(height-.04)*(1-u)**2+.145*u**4*(2*t-1)**4;
   return [c.cx+s*(a.x+(b.x-a.x)*t-c.cx),y,c.cz+s*(a.z+(b.z-a.z)*t-c.cz)];
 };
 const lower=(p,d=.035)=>[p[0],p[1]-d,p[2]];
 for(let i=0;i<c.n;i++){
   const a=c.pts[i],b=c.pts[(i+1)%c.n];
   const m=Math.max(6,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.105));
   for(let k=0;k<m;k++){
     const t=k/m,v=(k+1)/m;
     for(let j=0;j<6;j++){
       const p=point(i,t,j/6),q=point(i,v,j/6),x=point(i,t,(j+1)/6),z=point(i,v,(j+1)/6);
       const shade=(k%2?.96:1.04)*(1-j*.024);
       if(j){w.tri(p,q,z,UP,tile,shade);faces.push([p,q,z]);}
       w.tri(p,z,x,UP,tile,shade);faces.push([p,z,x]);
       if(!k)w.beam(p,x,.032,dark);
       if(j===5){
         w.beam(x,z,.034,dark);
         w.beam(lower(x),lower(z),.023,wood);
         w.quad(lower(x),lower(z),lower(q),lower(p),DOWN,wood);
         w.beam(lower(p,.052),lower(x,.052),.024,K.frame);
       }
     }
   }
   const corner=point(i,0,1);
   w.beam(corner,[corner[0]+(a.x-c.cx)*.06,corner[1]+.06,corner[2]+(a.z-c.cz)*.06],.032,dark);
   if(i%2===0)hangLantern(w,corner,stats,c.id);
 }
 w.poly(c.pts.map(p=>[p.x,base,p.z]),DOWN,wood);
 w.beam(peak,[c.cx,peak[1]+.193,c.cz],.021,brass);
 w.blob(c.cx,peak[1]+.082,c.cz,.047,.063,brass);
 (stats.pavilions??=[]).push(c.id);
}

export function hangLantern(w,anchor,stats,id){
 const [x,y,z]=anchor,cy=y-.19,brass=w.c('#d89c48'),red=w.c('#d73421');
 const lights=stats.lanterns??=[];
 if(lights.some(p=>Math.abs(p.y-cy)<.32&&Math.hypot(p.x-x,p.z-z)<.42))return;
 lights.push({x,y:cy,z,id});
 w.beam(anchor,[x,cy+.076,z],.012,w.c('#54291e'));
 w.beam([x,cy-.07,z],[x,cy-.165,z],.016,red);
 const p=(j,r,h)=>[x+r*Math.cos(j*Math.PI/6),cy+h,z+r*Math.sin(j*Math.PI/6)];
 const rows=[[-.087,.033],[-.066,.034],[-.038,.058],[0,.064],[.038,.058],[.066,.034],[.087,.033]];
 for(let j=0;j<12;j++){
   for(let k=1;k<rows.length;k++){
     const [a,r]=rows[k-1],[b,s]=rows[k],cap=k===1||k===6;
     const A=p(j,r,a),B=p(j+1,r,a),C=p(j+1,s,b),D=p(j,s,b);
     w.quad(A,B,C,D,[A[0]-x,0,A[2]-z],cap?brass:red,j%2?.85:1.12,cap?0:.045);
   }
 }
 w.poly(Array.from({length:12},(_,j)=>p(j,.033,-.087)),DOWN,brass);
}
