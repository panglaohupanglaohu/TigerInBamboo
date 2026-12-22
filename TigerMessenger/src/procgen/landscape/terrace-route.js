// Walkable tops in the building's tangent frame. Project the radial foot ray
// onto each tread plane so sphere curvature and height never shift the hit.
export function terraceSupport(T,root,treads){
 root.updateWorldMatrix(true,false);
 const inv=root.matrixWorld.clone().invert(),eye=new T.Vector3().applyMatrix4(inv);
 const local=new T.Vector3(),delta=new T.Vector3();
 const bounds=new T.Box3().setFromObject(root).expandByScalar(2);
 return position=>{
  if(!bounds.containsPoint(position))return null;
  local.copy(position).applyMatrix4(inv);
  delta.subVectors(local,eye);
  if(delta.y<=0)return null;
  const r=position.length();
  let top=null;
  for(const p of treads){
   const t=(p.y-eye.y)/delta.y;
   const y=t*r;
   if(y>r+.49||y<r-5||y<=top)continue;
   const x=eye.x+delta.x*t-p.x,z=eye.z+delta.z*t-p.z;
   if(Math.abs(x*p.c-z*p.s)<=p.w/2+.04&&Math.abs(z*p.c+x*p.s)<=p.d/2+.04)top=y;
  }
  return top;
 };
}

// Each landing occupies a level square. The backward pass starts climbing
// before a cliff; the forward pass keeps the route uphill across gullies.
export function terracePlan(path,height){
 const pads=[],strips=[],order=[];
 function sample(x,z,w,d){
  let peak=-Infinity;
  for(let i=0;i<=Math.ceil(w/.16);i++)for(let j=0;j<=Math.ceil(d/.16);j++){
   const h=height(x+w*(i/Math.ceil(w/.16)-.5),z+d*(j/Math.ceil(d/.16)-.5));
   if(!Number.isFinite(h)||h<0)throw Error('岩台缺失 '+[x,z]);
   peak=Math.max(peak,h);
  }
  return peak;
 }
 for(const [i,[x,z,size=1.45]] of path.entries()){
  if(i){
   const a=pads.at(-1),dx=x-a.x,dz=z-a.z,L=Math.hypot(dx,dz),len=L-size-a.size;
   if(dx*dz||len<1)throw Error('转折平台间距无效');
   const n=Math.ceil(len/.32),step=len/n,s=dx/L,c=dz/L;
   const strip={a,s,c,step,rows:[]};strips.push(strip);
   for(let j=0;j<n;j++){
    const t=a.size+(j+.5)*step,X=a.x+s*t,Z=a.z+c*t;
    const r={x:X,z:Z,y:sample(X,Z,s?step:1.82,s?1.82:step)+.26,s,c,w:1.82,d:step};
    strip.rows.push(r);order.push(r);
   }
  }
  const p={x,z,size,w:2*size,d:2*size,y:sample(x,z,size*2,size*2)+.32,s:0,c:1};
  pads.push(p);order.push(p);
 }
 for(let i=order.length-2;i>=0;i--)order[i].y=Math.max(order[i].y,order[i+1].y-.175);
 for(let i=1;i<order.length;i++)order[i].y=Math.max(order[i].y,order[i-1].y);
 return {pads,strips,order};
}
