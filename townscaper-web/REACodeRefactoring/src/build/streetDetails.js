import {UP,DOWN,edgeOut} from '../core/meshwriter.js';
import {mix} from '../core/noise.js';

// An open landing follows the quay edge. Reserve space on the water side
// and leave the head of the stair free of the normal perimeter railing.
export function quayStairs(w,c,i,L,K){
 const a=c.pts[i],b=c.pts[(i+1)%c.n],[nx,nz]=edgeOut(c,i);
 const P=(t,d,h)=>[mix(a.x,b.x,t)+nx*d,h,mix(a.z,b.z,t)+nz*d];
 const steps=7;
 const colour=w.c('#afb4ae'),run=.68;
 const height=j=>L+.006-(L-.035)*j/steps;
 for(let j=0;j<=steps;j++){
   const s=.27+run*j/steps,t=j===steps?1:s+run/steps;
   const y=height(j);
   w.quad(P(s,0,y),P(t,0,y),P(t,.29,y),P(s,.29,y),UP,colour,1.04);
   w.quad(P(s,.29,0),P(t,.29,0),P(t,.29,y),P(s,.29,y),[nx,0,nz],K.stone,.9);
   w.quad(P(t,0,y),P(t,.29,y),P(t,.29,0),P(t,0,0),[b.x-a.x,0,b.z-a.z],K.stone);
 }
 w.quad(P(0,0,L+.006),P(.27,0,L+.006),P(.27,.29,L+.006),P(0,.29,L+.006),UP,colour);
 for(const [t,d,u,e] of [[0,0,0,.29],[0,.29,.27,.29]]){
   w.quad(P(t,d,0),P(u,e,0),P(u,e,L),P(t,d,L),t===u?[a.x-b.x,0,a.z-b.z]:[nx,0,nz],K.stone);
   w.beam(P(t,d,L+.14),P(u,e,L+.14),.019,K.rail);
   w.beam(P(t,d,L),P(t,d,L+.14),.018,K.rail);
 }
 w.beam(P(.27,.29,height(0)+.134),P(.95,.29,height(steps)+.134),.018,K.rail);
 w.beam(P(.27,-.03,L+.13),P(1,-.03,L+.13),.018,K.rail);
 for(let j=0;j<=steps;j++){
   const t=.27+run*j/steps;
   if(j%2===0||j===steps)w.beam(P(t,.29,height(j)),P(t,.29,height(j)+.134),.016,K.rail);
   if(j%2===0||j===steps)w.beam(P(t,-.03,L),P(t,-.03,L+.13),.013,K.rail);
 }
}

// One solid springing edge carries a half vault. Opposing edges meet at
// the crown. Interpolate inside the convex lot to keep skew parcels sealed.
export function vault(w,c,bearings,base,floor,L,wall,K){
 const i=bearings[0],n=c.n,at=k=>c.pts[(i+k)%n];
 const mid=(a,b)=>({x:(a.x+b.x)/2,z:(a.z+b.z)/2});
 const far=n===3?[at(2),at(2)]:n===4?[at(3),at(2)]:[at(4),at(3)];
 const full=n%2===0&&bearings.includes((i+n/2)%n);
 const A=at(0),B=at(1);
 const rise=Math.min((full ? .84 : 1.05)*L,(base-floor)*.65);
 const P=(side,t,y)=>{
   const start=side?B:A,end=far[side],k=n===6?(side?at(2):at(5)):mid(start,end);
   const [a,b,u]=t<.5?[start,k,2*t]:[k,end,2*t-1];
   return [mix(a.x,b.x,u),y,mix(a.z,b.z,u)];
 };
 const H=t=>base-.018-rise*(1-Math.sqrt(Math.max(0,1-(full?2*t-1:t-1)**2)));
 for(let j=0;j<12;j++){
   const t=j/12,u=(j+1)/12;
   const a=P(0,t,H(t)),b=P(1,t,H(t)),d=P(0,u,H(u)),e=P(1,u,H(u));
   if(n===3&&j===11)w.tri(a,b,d,DOWN,wall,.7);
   else w.quad(a,b,e,d,DOWN,wall,.72);
   for(const side of [0,1]){
     const edge=(i+(side?1:n-1)+(n===6&&j>=6?(side?1:-1):0))%n;
     const [x,z]=edgeOut(c,edge);
     w.quad(P(side,t,H(t)),P(side,u,H(u)),P(side,u,base),P(side,t,base),[x,0,z],wall,.98);
     w.beam(P(side,t,H(t)),P(side,u,H(u)),.028,K.stone,j%2?.98:1.09);
   }
 }
 if(!full&&n!==3)w.beam(P(0,1,base-.009),P(1,1,base-.009),.021,K.stone);
 return full?'full':'half';
}

export function doorstep(w,point,beam,len,K){
 const r=Math.min(.1,len*.115),offset=len*.32;
 const disk=(x,d,y,r)=>Array.from({length:10},(_,j)=>point(x+r*Math.cos(j*Math.PI/5),y,d+r*Math.sin(j*Math.PI/5)));
 function vessel(x,d,profile){
   let prev;
   for(const [y,r,col] of profile){
     const ring=disk(x,d,y,r);
     if(prev)for(let j=0;j<10;j++){
       const k=(j+1)%10,p=point(x,0,d);
       w.quad(prev[j],prev[k],ring[k],ring[j],[ring[j][0]-p[0],0,ring[j][2]-p[2]],col,.93+.09*Math.cos(j));
     }
     prev=ring;
   }
   w.poly(prev,UP,profile.at(-1)[2]);
 }
 for(const [x,s] of [[offset,1],[-offset,.65]]){
   const a=r*s,clay=w.c('#b66c51'),p=point(x,a*1.67,.115);
   vessel(x,.115,[[.008,.51*a,clay],[a*.86,a*.71,clay],[a,a*.78,w.c('#da9160')]]);
   w.blob(...p,a,a*1.08,K.tree);
   w.blob(p[0],p[1]+a*.76,p[2],a*.83,a*.97,K.treeLight);
 }
 const x=-offset+Math.min(.11,offset-.12),ink=w.c('#294853');
 vessel(x,.214,[[.007,.043,ink],[.12,.043,ink],[.125,.048,K.steel],[.138,.044,ink]]);
 beam(x,.088,.255,.054,.012,.006,w.c('#141f29'));
 beam(x,.068,.257,.036,.014,.005,w.c('#f4d594'));
}
