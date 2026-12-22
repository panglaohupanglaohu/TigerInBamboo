// Four slopes share corner samples. One triangle per apex sector avoids collapsed quads.
import {timberMesh} from './portico-mesh.js';
// A wide axial opening keeps the bridge clear even in a narrow bay.
export function ringPoint(i,n,r,y,turn=false){
 const a=(2*i+1)*Math.PI/n;
 const z=Math.cos(a)*1.4;
 return [Math.sign(Math.sin(a))*Math.max(.72,Math.abs(Math.sin(a)))*r,y,(turn&&n===8?Math.sign(z)*Math.max(.68,Math.abs(z)):z)*r];
}
export function hipRoof(T,width,depth,rise,ink,sides=4,radius=1.48,turn=false){
 const g=new T.Group(),verts=[],rods=[],w=width/2,d=depth/2;
 g.name='攒尖顶';
 const rod=(a,b,width,color)=>rods.push({a,b,width,color});
 const corners=sides===4?[[-w,-d],[-w,d],[w,d],[w,-d]]:Array.from({length:sides},(_,i)=>{
  const [x,,z]=ringPoint(i,sides,w,0,turn);
  return [x,z];
 });
 const apex=[0,rise,0];
 for(let i=0;i<sides;i++){
  const [x,z]=corners[i],[X,Z]=corners[(i+1)%sides];
  const n=sides>4?9:i%2?12:16;
  const point=(u,t)=>[(x+(X-x)*u)*(1-t),rise*(.6*t+.4*t*t)+.36*(2*u-1)**4*(1-t)**3,(z+(Z-z)*u)*(1-t)];
  for(let k=0;k<n;k++){
   const u=k/n,v=(k+1)/n;
   rod(point(u,0),point(v,0),.115,ink.edge);
   for(let j=0;j<8;j++){
    const a=point(u,j/8),b=point(v,j/8),c=point(u,(j+1)/8),e=point(v,(j+1)/8);
    verts.push(...a,...b,...c);
    if(j<7)verts.push(...b,...e,...c);
    rod(a,c,k?.045:.115,k?ink.rib:ink.edge);
   }
  }
  if(sides===4)rod([Math.sign(x)*1.5,-.175,Math.sign(z)*2],apex,.145,ink.beam);
  else {
   const seat=[radius*x/w,0,radius*z/d];
   rod(seat,point(0,0),.115,ink.beam);
   rod(seat,apex,.135,ink.beam);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals();
 const cap=new T.Mesh(new T.SphereGeometry(.145,12,8),new T.MeshLambertMaterial({color:ink.accent}));
 cap.position.y=rise+.12;
 return g.add(new T.Mesh(geo,new T.MeshLambertMaterial({color:ink.tile,side:T.DoubleSide})),timberMesh(T,rods),cap);
}

// Link row ends over the open two-metre gap. A saddle falls towards the shared gutter.
export function songDetails(T,group,plots,scheme,ink,trail=null){
 const occupied=new Set(plots.map(([x,z])=>x+','+z)),rods=[];
 const beam=(a,b,width,color)=>rods.push({a,b,width,color});
 for(const [x,z,h] of plots){
  if(!h)continue;
  const X=x*3,Z=z*6;
  if(plots.some(([i,j,k])=>i===x&&j===z-1&&k>0)){
   for(const s of [-1,1]){
    const u=X+s*1.36;
    beam([u,3.59,Z-2],[u,3.59,Z-4],.16,ink.beam);
   }
   for(let j=-6;j<=6;j++){
    const u=X+j*.22;
    beam([u,3.78,Z-2.14],[u,3.78,Z-3.86],.22,j%2?ink.rib:ink.tile);
   }
  }
  const open=!occupied.has(x+','+(z-1));
  if(open&&(!trail||x!==0)&&(scheme==='water'||scheme==='town'||h>1)){
   // Two flanking lattice panels leave a clear opening on the water axis.
   for(const side of [-1,1]){
    const u=X+side*1.085;
    for(let j=0;j<=4;j++){
     const a=u+(j-2)*.162;
     beam([a,.18,Z-2],[a,2.82,Z-2],j%4?.035:.082,ink.column);
    }
    for(let j=0;j<=10;j++){
     const y=.18+j*.264;
     beam([u-.36,y,Z-2],[u+.36,y,Z-2],j%5?.035:.085,ink.beam);
    }
   }
  }
 }
 if(rods.length){
  const mesh=timberMesh(T,rods);mesh.name='廊间接梁与格眼';group.add(mesh);
 }
 return rods.length;
}
