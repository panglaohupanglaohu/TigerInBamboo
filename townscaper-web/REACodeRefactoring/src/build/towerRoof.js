// The lantern and the roof generator must agree after every side extension.
export function towerRoof(world,c){
  const h=world.top(c);
  const palette=world.finishAt?.(c,h)?.palette??world.palette;
  if(palette?.architecture?.roofType)return null;
  if(world.deckAt?.(c,h))return null;
  if(h<4||world.isRock(c,h))return null;
  let coast=false,alone=true;
  for(let i=0;i<c.n;i++){
    const nb=world.neighbor(c,i),t=nb?world.top(nb):0;
    if(t>=h)return null;
    if(!t)coast=true;
    if(t>1)alone=false;
  }
  // A floating room or skybridge cannot serve as a lighthouse foundation.
  if(coast&&alone&&h>=5){
    for(let i=1;i<=h;i++)if(world.isSolid&&!world.isSolid(c,i))return 'dome';
    return 'lantern';
  }
  return 'dome';
}

export function drawDome(w,c,base,K,faces){
  w.at?.(c);
  const rim=[];
  for(let i=0;i<c.n;i++){
    const a=c.pts[i],b=c.pts[(i+1)%c.n];
    for(let j=0;j<4;j++){
      const x=a.x+(b.x-a.x)*j/4-c.cx,z=a.z+(b.z-a.z)*j/4-c.cz;
      rim.push({x,z,d:Math.hypot(x,z)});
    }
  }
  const radius=rim.reduce((sum,p)=>sum+p.d,0)/rim.length;
  function ring(r,y,round=1){
    return rim.map(p=>{
      const scale=r*(1-round+round*radius/p.d);
      return [c.cx+p.x*scale,base+y*radius,c.cz+p.z*scale];
    });
  }
  const tip=w.c('#aa453c'),gold=w.c('#f1a563');
  let lower=ring(1,0,0);
  const band=(r,y,color,round=1)=>{
    const upper=ring(r,y,round);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length,a=lower[i],b=lower[j],d=upper[i];
      const u=b[0]-a[0],v=b[2]-a[2],dy=d[1]-a[1];
      const normal=[v*dy,u*(d[2]-a[2])-v*(d[0]-a[0]),-u*dy];
      if(normal[0]*(a[0]-c.cx)+normal[2]*(a[2]-c.cz)<0)for(let k=0;k<3;k++)normal[k]*=-1;
      faces?.push([a,b,upper[j]],[a,upper[j],d]);
      w.quad(a,b,upper[j],d,normal,color,1+(i%3)*.025);
    }
    lower=upper;
  };
  band(1.15,.085,K.roofTrim,.22);
  band(1.15,.16,K.roof,.22);
  band(1.03,.31,gold,.65);
  band(.88,.48,K.roof);
  band(.69,.625,gold);
  band(.45,.74,K.roof);
  band(.18,.81,gold);
  band(.11,.91,K.roofTrim);
  band(.18,1.02,tip);
  band(.13,1.14,tip);
  band(.023,1.32,K.roofTrim);
  if(faces)for(let i=2;i<lower.length;i++)faces.push([lower[0],lower[i-1],lower[i]]);
  w.poly(lower,[0,1,0],K.roofTrim);
}

export function castleSpire(w,c,base,K,faces){
 w.at?.(c);
 const ring=(r,y)=>c.pts.map(p=>[c.cx+(p.x-c.cx)*r,base+y,c.cz+(p.z-c.cz)*r]);
 const height=Math.min(1.15,Math.sqrt(c.pts.reduce((s,p)=>s+(p.x-c.cx)**2+(p.z-c.cz)**2,0)/c.n)*1.85);
 let lower=ring(1,0);
 for(const [r,y,color] of [[1.17,.045,K.roofTrim],[1.17,.095,K.roofTrim],[.79,.19,K.roof],[.065,height,K.roof],[0,height+.115,K.band]]){
   const upper=ring(r,y);
   for(let i=0;i<c.n;i++){
     const j=(i+1)%c.n,a=lower[i],b=lower[j],d=upper[i];
     const normal=[a[0]+b[0]-2*c.cx,.4,a[2]+b[2]-2*c.cz];
     w.tri(a,b,d,normal,color);faces?.push([a,b,d]);
     if(r){w.tri(b,upper[j],d,normal,color);faces?.push([b,upper[j],d]);}
   }
   lower=upper;
 }
}
