import {doorstep} from './streetDetails.js';
import {historicCities,historicFace} from './historicCities.js';
import {hash01} from '../core/noise.js';
import {edgeOut,UP} from '../core/meshwriter.js';

// Original colour studies. Slots are stable so a palette change preserves painted parcels.
function style(name,swatches,materials){
  const [roof,roofAlt,roofTrim,paving,pavingAlt,door,glass,frame,band]=materials.split(' ').map(s=>'#'+s);
  return {name,colors:swatches.split(' ').map(s=>'#'+s),harbour:{roof,roofAlt,roofTrim,paving,pavingAlt,door,glass,frame,band}};
}
export const harbours={
  nyhavn:style('哥本哈根 · 彩港','d65846 f3be51 9fbb83 5496bd 947c99 ed9167 d9b286 f8e4b5 76989f bd4142 df783f e0a548 49ac9f 97c5d9 e48c87','ee8751 d96540 873d34 b99f90 cbb9a3 215765 315061 fff2d1 b65948'),
  jiangnan:{
    ...style('江南水乡 · 粉墙黛瓦','e5dfd0 d4d3c6 e2ded1 c9cfc9 d6d1c4 ece3cd d4cbb7 f1ecde d2d6ca dcd6c6 dccbb4 e0dacb c4cec8 d5dbd3 e7dacc','35444a 4b5959 252f35 898881 a8a69a 624b3d 34494e 765741 4f3c35'),
    architecture:{roofType:'jiangnan',wall:'#f1ecde',roof:'#35444a',trim:'#765741',slope:.94,overhang:.14,window:'lattice',timber:true}
  },
  ...historicCities(style),
  stockholm:style('斯德哥尔摩 · 赭金','b95139 deb04d 98aa87 6d8692 a3796e e8996b d7b58c f5dda5 838e95 973c37 c16d38 e4be68 679289 9fb4bb d79272','a34e3b c76643 693730 ab9989 bda795 34584a 35444d f9e6bd 83473e'),
  aarhus:style('奥尔胡斯 · 浅湾','df8073 f3ce75 acc48e 84b9cc a197be edac8e d5bda6 f9ebca 96afb7 b54846 dc8549 d7be82 72c5b0 b2d2e8 efb4b0','e99065 f4a96a 965147 c8b6a3 dac4ad 527471 415664 fdf3de b46450'),
  north:{...style('德国北部 · 砖港','b84c3b d99450 7b9d8c 437c91 79637a c96c4d cba687 f2dbaf 667786 953e37 b45534 b28a57 3e8c85 8bb7c2 bf7863','804637 a95338 543832 938981 b09d8b 284c41 2c454f f1e3c6 793933'),architecture:{roofType:'north',wall:'#b84c3b',roof:'#804637',trim:'#f1e3c6',slope:1.56,overhang:.029,window:'tall',timber:false}}
};

export function mountStyles(select,apply){
  select.add(new Option('原有配色',''));
  for(const [key,p] of Object.entries(harbours))select.add(new Option(p.name,key));
  select.onchange=()=>apply(select.value);
}

export function facadeKind(c,lv,sig){
  return Math.floor(hash01(c.id*8317+sig*31+lv*179)*9);
}

// Draw local geometry in the tangent frame of the exposed wall. All measures
// are in town units. Profiles sit on the wall, not on the walkable grid.
export function streetFace(w,c,i,y,L,K,kind,entry,street,architecture,level,form,furnish=false){
  const a=c.pts[i],b=c.pts[(i+1)%c.n],len=Math.hypot(b.x-a.x,b.z-a.z);
  const [nx,nz]=edgeOut(c,i),dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
  const point=(x,h,d)=>[(a.x+b.x)/2+x*dx+d*nx,y+h,(a.z+b.z)/2+x*dz+d*nz];
  const out=[nx,0,nz];
  function beam(x,h,d,width,height,depth,color){
    const l=x-width/2,r=x+width/2,k=h+height,f=d+depth;
    const A=point(l,h,f),B=point(r,h,f),C=point(r,k,f),D=point(l,k,f);
    w.quad(A,B,C,D,out,color);
    w.quad(D,C,point(r,k,d),point(l,k,d),UP,color,1.09);
    w.quad(A,D,point(l,k,d),point(l,h,d),[-dx,0,-dz],color,.8);
    w.quad(B,C,point(r,k,d),point(r,h,d),[dx,0,dz],color,.8);
  }
  if(furnish)doorstep(w,point,beam,len,K);
  if(architecture?.timber){
    for(const x of [-1,1])beam(x*(len/2-.013),0,0,.026,L,.022,K.frame);
    beam(0,L-.062,0,len,.045,.032,K.frame);
    if(len>.42)for(const s of [-1,1]){
      const x=s*(len/2-.022);
      w.quad(point(x,L-.17,.023),point(x,L-.13,.023),point(x-s*.087,L-.05,.023),point(x-s*.127,L-.05,.023),out,K.frame);
    }
  }
  if(historicFace(architecture?.roofType,beam,len,L,K,entry,street,level,form))return;
  const profile=Math.floor(kind/3);
  if(profile===0)beam(0,L-.043,0,len,.027,.016,K.frame);
  if(profile===1){
    beam(0,L-.064,0,len,.021,.018,K.roofTrim);
    beam(0,L-.035,0,len,.025,.026,K.frame);
  }
  if(profile===2){
    beam(0,L-.034,0,len,.025,.025,K.stone);
    for(let j=-1;j<=1;j++)beam(j*len*.31,L-.072,0,.024,.038,.021,K.stone);
  }
  if(!entry&&kind%3===1)beam(0,.052,0,len,.015,.012,K.stone);
  if(!entry&&kind%3===2)beam(0,.062,0,len,.026,.017,K.frame);
  if(!street||len<.42)return;
  const seed=hash01(c.id*73+i*271);
  if(entry){
    beam(0,.009,0,.23,.022,.105,K.stone);
    beam(0,.031,0,.19,.019,.063,K.frame);
    beam(.033,.13,.015,.014,.014,.01,w.c('#e3af52'));
    const x=-len*.31;
    beam(x,.255,0,.018,.035,.067,K.steel);
    const lamp=(r,d,color,glow)=>w.poly(Array.from({length:8},(_,j)=>point(x+r*Math.cos(j*Math.PI/4),.27+r*Math.sin(j*Math.PI/4),d)),out,color,1,glow);
    lamp(.052,.069,K.steel,0);lamp(.041,.071,w.c('#ffe4a3'),1);
  }else if(seed<.20&&len>.55){
    for(const x of [-.125,.125])beam(x,.009,.07,.021,.086,.068,K.steel);
    for(const d of [.058,.10,.142])beam(0,.095,d,.36,.015,.037,K.door);
    beam(0,.123,.052,.36,.038,.015,K.door);
    for(const x of [-.13,.13])beam(x,.085,.053,.014,.073,.014,K.steel);
  }else if(seed<.39){
    const x=len*.28;
    const loop=(height,radius,offset=0)=>Array.from({length:9},(_,i)=>{
      const angle=i*Math.PI*2/9+offset;
      return point(x+radius*Math.cos(angle),height,.115+radius*Math.sin(angle));
    });
    let lower=loop(.009,.05);
    const ring=(h,r,color,offset=0)=>{
      const upper=loop(h,r,offset);
      for(let j=0;j<9;j++){
        const k=(j+1)%9,A=lower[j],B=lower[k],C=upper[k],D=upper[j];
        const center=point(x,h,.115);
        const normal=[A[0]-center[0],.035,A[2]-center[2]];
        w.tri(A,B,D,normal,color,.96);
        w.tri(B,C,D,normal,color,1.02);
      }
      lower=upper;
    };
    ring(.091,.072,K.roofTrim);ring(.11,.073,K.roof);
    ring(.144,.097,K.tree,.25);ring(.193,.089,K.treeLight);
    ring(.232,.06,K.treeLight,.25);ring(.247,.02,K.treeLight);
    w.poly(lower,UP,K.treeLight);
  }
}

export function pave(w,c,y,pc){
  if(c.n===4){
    const [a,b,d,e]=c.pts;
    const at=(u,v)=>[(1-v)*(a.x+(b.x-a.x)*u)+v*(e.x+(d.x-e.x)*u),y,
      (1-v)*(a.z+(b.z-a.z)*u)+v*(e.z+(d.z-e.z)*u)];
    for(let row=0;row<4;row++)for(let col=0;col<4;col++){
      const u=col/4+.005,v=row/4+.005;
      w.quad(at(u,v),at(u+.24,v),at(u+.24,v+.24),at(u,v+.24),UP,pc,.82+.29*hash01(c.id*53+row*7+col));
    }
    return;
  }
  const center={x:c.cx,z:c.cz};
  const at=(a,b,t,r)=>[center.x+r*(a.x+(b.x-a.x)*t-center.x),y,center.z+r*(a.z+(b.z-a.z)*t-center.z)];
  for(let i=0;i<c.n;i++){
    const a=c.pts[i],b=c.pts[(i+1)%c.n];
    for(let row=0;row<2;row++){
      const n=row?3:1;
      for(let j=0;j<n;j++){
        const s=(j+.018)/n,t=(j+.982)/n,r=row?.51:.01,R=row?.974:.49;
        w.quad(at(a,b,s,r),at(a,b,t,r),at(a,b,t,R),at(a,b,s,R),UP,pc,.9+.19*hash01(c.id*53+i*13+row*7+j));
      }
    }
  }
}
