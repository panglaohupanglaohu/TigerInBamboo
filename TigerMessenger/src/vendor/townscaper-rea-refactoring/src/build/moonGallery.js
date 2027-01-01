// Spherical covered walk. Use the very same chord planes for tread and feet.
export function moonGallery(T,island,moon,R){
 if(!island||!moon)return null;
 const end=moon.centerWorld.clone().normalize();
 const shore=(island.terrain.galleryRoad??island.terrain.route.points)
   .filter(p=>!island.terrain.isProtected?.(p.x,p.z))
   .map(p=>island.root.localToWorld(new T.Vector3(p.x,island.heightAt(p.x,p.z,p.h)+.065,p.z)));
 const start=shore.reduce((a,b)=>a.distanceToSquared(moon.centerWorld)<b.distanceToSquared(moon.centerWorld)?a:b);
 const up=start.clone().normalize(),side=up.clone().cross(end).normalize(),along=side.clone().cross(up);
 const angle=up.angleTo(end)-(moon.rOuter+.4)/R;
 const n=Math.ceil(angle*R/3.4),step=angle/n;
 const frames=Array.from({length:n+1},(_,i)=>{
   const t=i/n,axis=up.clone().applyAxisAngle(side,step*i);
   const radius=T.MathUtils.lerp(start.length()+.015,moon.surfaceR+.12,t)+2*Math.sin(Math.PI*t);
   return {axis,point:axis.clone().multiplyScalar(radius)};
 });
 const vertices=[],colors=[];
 function quad(color,a,b,c,d){
   const tint=new T.Color(color);
   for(const p of [a,b,c,a,c,d]){vertices.push(p.x,p.y,p.z);colors.push(tint.r,tint.g,tint.b);}
 }
 function beam(a,b,w,h,color,axis){
   const tangent=b.clone().sub(a).normalize(),across=axis.clone().cross(tangent).normalize();
   const normal=tangent.clone().cross(across);
   const corners=p=>[-1,1,1,-1].map((k,j)=>p.clone().addScaledVector(across,k*w/2).addScaledVector(normal,(j<2?-1:1)*h/2));
   const x=corners(a),y=corners(b);
   quad(color,...x);quad(color,...y);
   for(let j=0;j<4;j++){const k=(j+1)%4;quad(color,x[j],x[k],y[k],y[j]);}
 }
 const root=new T.Group();root.name='morris-moon-covered-gallery';
 for(let i=0;i<=n;i++){
   const {axis,point}=frames[i],tangent=side.clone().cross(axis);
   const pos=(j,x,h)=>frames[j].point.clone().addScaledVector(side,x).addScaledVector(frames[j].axis,h);
   const span=(x,h,w,d,c)=>beam(pos(i,x,h),pos(i+1,x,h),w,d,c,axis);
   const red=0x9f3926,tile=0x23545a;
   if(i<n){span(0,-.15,3.5,.3,0xb68a65);span(0,3.95,.18,.18,tile);}
   beam(pos(i,-2,2.86),pos(i,2,2.86),.19,.19,red,axis);
   for(const s of [-1,1]){
     const x=s*1.48;
     beam(pos(i,x,-.25),pos(i,x,3),.17,.17,red,tangent);
     if(i%2===0)beam(pos(i,x,-.25),pos(i,x,R-point.length()-1),.44,.44,0x786e60,tangent);
     if(i%3===0)beam(pos(i,x*.79,2.2),pos(i,x*.79,2.68),.28,.28,0xf9b649,tangent);
     if(i===n)continue;
     for(const h of [.24,.84])span(x,h,.12,.11,red);
     const profile=[[0,3.95],[1.25,3.24],[1.9,3.06],[2.27,3.13]];
     for(let j=1;j<profile.length;j++){
       const [a,h]=profile[j-1],[b,k]=profile[j];
       quad(j===2?0x32696a:tile,pos(i,s*a,h),pos(i,s*b,k),pos(i+1,s*b,k),pos(i+1,s*a,h));
     }
     span(2.27*s,3.1,.09,.1,0x193c47);
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 root.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
 const support=p=>{
   if(Math.abs(p.dot(side))>1.52)return null;
   const a=Math.atan2(p.dot(along),p.dot(up));
   if(a< -1e-8||a>angle+1e-8)return null;
   const i=Math.max(0,Math.min(n-1,Math.floor(a/step))),b=a-i*step;
   return Math.sin(step)/(Math.sin(step-b)/frames[i].point.length()+Math.sin(b)/frames[i+1].point.length())*p.length()/Math.hypot(p.dot(up),p.dot(along));
 };
 return {root,frames,support};
}
