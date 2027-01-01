import {span,rise,cityHill,streamX,streamWidth,streamDistance,streamLevel} from './parisHills.js';
import {parisLand} from './parisLand.js';
import {spokes,parisPlans} from '../vendor/apostle-cities.js';
import * as T from 'three';
export function parisCity({showBuildings=true,parent,states,origin,tangent,railPoints,protectedBoxes,plazaMargin,waterAt}){
 const y=origin.clone().normalize(),z=y.clone().cross(tangent).normalize(),x=z.clone().cross(y);
 const chart=p=>[160/span*p.dot(x)/p.dot(y),160/span*p.dot(z)/p.dot(y)];
 const occupied=[];
 for(const st of states){
   for(const c of st.world.cells)if(st.world.top(c)){
     const p=st.group.localToWorld(new T.Vector3(c.cx,0,c.cz));
     occupied.push([...chart(p),st.id]);
   }
 }
 const districts=[
   ['back-left','古城岛 · 双塔圣堂',-18,-22,-17,-45],
   ['back-right','王宫区 · 铜顶宫',6,-34,33,-39],
   ['front-left','星形广场 · 凯旋门',-36,6,-65,6],
   ['front-right','战神广场 · 铁塔',35,20,32,45],
   ['bay-1','唐人街 · 七层宝塔',-32,23,-17,23],
   ['bay-2','北港 · 钟楼城堡',-1,31,11,35]
 ];
 const R=waterAt(y)?.length()||160.36;
 const point=(a,b,h=0)=>y.clone().multiplyScalar(160).addScaledVector(x,a*span).addScaledVector(z,b*span).setLength(R+h);
 const rail=railPoints.filter(p=>p.distanceTo(origin)<110).map(p=>[...chart(p),p.length()-R]);
 const hub=[0,7],roads=[];
 const connect=(a,b,w)=>roads.push([...a,...b,w]);
 const [sx,sz]=parisPlans['paris-star'];
 for(const t of spokes)connect([sx,sz],[sx+20*Math.cos(t),sz+20*Math.sin(t)],2.25);
 connect([sx+20,sz],hub,3);
 for(const [a,b,u,v,w] of [
   [-53,-21,-18,-22,3],[-18,-22,6,-34,3],[6,-34,33,-39,4],
   [-18,-22,-17,-45,4],[-18,-22,-18,-6,3],[-18,-19,14,-17,2.6],
   [14,-17,47,-7,3],[14,-17,9,-32,3],[0,-19,0,25,3],
   [-32,23,-17,23,3],[-1,31,11,35,3],[11,35,35,20,3],[35,20,32,45,4],
   [-19,16.5,3,16.5,3],[1,10,1,24,2],[1,24,21,24,2],[22,-14,22,14,2],[38,-8,38,21,2]
 ])connect([a,b],[u,v],w);
 const dist=(a,b,u,v,s,t)=>{
   const f=Math.max(0,Math.min(1,((a-u)*(s-u)+(b-v)*(t-v))/((s-u)**2+(t-v)**2)));
   return Math.hypot(a-u-f*(s-u),b-v-f*(t-v));
 };
 const road=(a,b)=>Math.min(...roads.map(([u,v,s,t,w])=>dist(a,b,u,v,s,t)-w/2));
 const space=(a,b)=>Math.min(...districts.map(([,,u,v])=>Math.hypot(u-a,v-b)));
 const near=(array,a,b,r)=>array.some(([u,v])=>Math.abs(a-u)<r&&Math.abs(b-v)<r&&(a-u)**2+(b-v)**2<r*r);
 const railDist=(a,b)=>Math.min(...rail.map(([u,v])=>Math.hypot(u-a,v-b)));
 const site=(a,b)=>point(a,b,1);
 const obstacles=protectedBoxes.filter(e=>e.box.distanceToPoint(origin)<100);
 const safe=(a,b,r)=>plazaMargin(site(a,b).normalize())>r+2&&!obstacles.some(e=>e.box.distanceToPoint(site(a,b))<r+1);
 const root=new T.Group();root.name='apostle-reacode-paris';
 root.matrix.copy(parent.matrixWorld).invert();root.matrixAutoUpdate=false;
 const pos=[],colors=[],cache=new Map();
 function tri(a,b,c,col){
   if(!cache.has(col))cache.set(col,new T.Color(col));
   const rgb=cache.get(col);
   for(const p of [a,b,c]){pos.push(p.x,p.y,p.z);colors.push(rgb.r,rgb.g,rgb.b);}
 }
 function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
 function flush(name){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   g.computeVertexNormals();g.computeBoundingSphere();
   const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide}));
   mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);
   pos.length=colors.length=0;return mesh;
 }
 const tiles=new Set(),key=(a,b)=>a*1024+b;
 // Both live tracks are sampled in this chart. Keep their centreline and
 // the approaches clear even when their bend changes.
 const banks=new Map();
 function middle(a){
   if(!banks.has(a)){
     const zs=rail.filter(([u])=>Math.abs(u-a)<1.5).map(([,v])=>v);
     banks.set(a,zs.length?(Math.min(...zs)+Math.max(...zs))/2:0);
   }
   return banks.get(a);
 }
 const river=(a,b)=>Math.abs(b-middle(a))<7.1;
 const bridges=[-48,-18,0,22,38];
 const crossing=a=>bridges.some(u=>Math.abs(u-a)<=1);
 for(let a=-58;a<50;a+=4)for(const side of [-1,1]){
   connect([a,middle(a)+side*8.6],[a+4,middle(a+4)+side*8.6],2.3);
 }
 const paving=(a,b)=>river(a,b)&&!crossing(a);
 for(let a=-82;a<=54;a+=2)for(let b=-58;b<=58;b+=2){
   const center=Math.hypot((a+6)/54,(b+3)/41);
   if(center>1&&Math.hypot(a-sx,b-sz)>21&&road(a,b)>4&&space(a,b)>9)continue;
   if(!safe(a,b,1)||paving(a,b))continue;
   tiles.add(key(a,b));
 }
 const tile=(a,b)=>tiles.has(key(2*Math.round(a/2),2*Math.round(b/2)));
 const top=1.055;
 const ramp=(v,l,h)=>T.MathUtils.smoothstep(v,l,h);
 const grade=(a,b)=>{
   let h=cityHill(a,b);
   for(const [,,u,v] of districts){
     const d=Math.hypot(a-u,b-v);
     if(d<14)h=T.MathUtils.lerp(cityHill(u,v),h,ramp(d,7.3,14));
   }
   const bank=streamDistance(a,b)-streamWidth(b);
   if(bank<5)h=T.MathUtils.lerp(Math.max(0,streamLevel(b)-top+.26),h,ramp(bank,0,5));
   return h*ramp(Math.abs(b-middle(Math.round(a)) ),7.2,15);
 };
 const streetPoint=(a,b,h)=>point(a,b,h+grade(a,b));
 const creek=(a,b)=>streamDistance(a,b)<streamWidth(b)+.45;

 for(let a=-82;a<=54;a+=2)for(let b=-58;b<=58;b+=2){
   if(!tile(a,b))continue;
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
   const P=(i,h)=>streetPoint(a+corners[i][0],b+corners[i][1],h);
   const bridge=river(a,b);
   const street=road(a,b)<0||space(a,b)<8||railDist(a,b)<3.2;
   if(streamDistance(a,b)<4&&b!==-18&&b!==-28){
     for(let u=a-1;u<a+1;u+=.25)for(let v=b-1;v<b+1;v+=.25){
       if(streamDistance(u+.125,v+.125)<streamWidth(v+.125)*1.13&&v>=-50&&v< -6)continue;
       const G=(x,z)=>streetPoint(x,z,top);
       quad(G(u,v),G(u+.25,v),G(u+.25,v+.25),G(u,v+.25),street?0xcbbda6:0x97aa6e);
     }
   }else quad(P(0,top),P(1,top),P(2,top),P(3,top),street?0xcbbda6:grade(a,b)>1.15?0x98ac69:0xaaa792);
   for(let i=0;i<4;i++){
     const j=(i+1)%4;
     if((b===-8&&creek(a,b)&&i===2)||tile(a+corners[i][0]+corners[j][0],b+corners[i][1]+corners[j][1]))continue;
     quad(P(i,top),P(j,top),P(j,bridge?.7:-.3),P(i,bridge?.7:-.3),0x797574);
     if(bridge){
       for(let k=0;k<5;k++){
         const p=P(i,top).lerp(P(j,top),k/5),q=P(i,top).lerp(P(j,top),(k+1)/5);
         const A=p.clone().setLength(R+top+.47),B=q.clone().setLength(R+top+.47);
         quad(p,p.clone().lerp(q,.15),A.clone().lerp(B,.15),A,0x3e4443);
         quad(A,B,B.clone().setLength(R+top+.4),A.clone().setLength(R+top+.4),0x394447);
       }
     }
     quad(P(i,top+.08),P(j,top+.08),P(j,top-.14),P(i,top-.14),0xe5d3af);
   }
 }
 flush('塞纳河岸与放射大道');
 // A continuous spring bed between the palace and the western hillside.
 // Keep the two cross streets above the stream as footbridges.
 for(let b=-50;b< -5;b+=.5){
   function bank(z,f){
     const w=streamWidth(z)*(.35+.65*ramp(z,-50,-47));
     const a=streamX(z)+w*f,h=streamLevel(z);
     return point(a,z,Math.abs(f)>1?top+grade(a,z)+.08:h+(Math.abs(f)===1?.05:0));
   }
   for(const side of [-1,1]){
     for(const [i,j,c] of [[0,.68,0x329399],[.68,.94,0x62bcb1],[.94,1,0xb3e3cc],[1,1.5,0xa2a16c]]){
       quad(bank(b,i*side),bank(b,j*side),bank(b+.5,j*side),bank(b+.5,i*side),c);
     }
   }
 }
 const stream=flush('山泉 · 穿城支流');
 const phase={value:0};
 stream.onBeforeRender=()=>{phase.value=performance.now()*.001%600;};
 stream.material.onBeforeCompile=shader=>{
   shader.uniforms.flowTime=phase;
   shader.uniforms.flowAxis={value:z.clone().multiplyScalar(160/span)};shader.uniforms.flowUp={value:y};
   shader.vertexShader='varying float flowZ; uniform vec3 flowAxis, flowUp;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n flowZ=dot(position,flowAxis)/dot(position,flowUp);');
   shader.fragmentShader='varying float flowZ; uniform float flowTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',
     '#include <color_fragment>\n if(diffuseColor.b>diffuseColor.r){float wave=fract(flowZ*.53-flowTime*.65);diffuseColor.rgb+=vec3(.085,.13,.12)*smoothstep(.87,1.,wave);}');
 };
 for(const b of [-28,-18]){
   const w=streamWidth(b)+1.2;
   const {block:B}=frame(streamX(b),b);
   B(0,.04,0,w*2,.09,2,0xb29779);
   for(const side of [-.92,.92]){
     B(0,.13,side,w*2,.11,.17,0xe4d2af);
     B(0,.52,side,w*2,.05,.07,0x404849);
     for(let i=-5;i<=5;i++)B(w*i/5,.23,side,.055,.3,.055,0x404849);
   }
 }
 flush('山泉双桥');

 const slate=0x415363,stone=0xe7d6b6,cream=0xffedc9,iron=0x3a4546,copper=0x59847c,gilt=0xd6a44e,red=0x972f21;
 // All coordinates share a spherical chart. Positive heights start at street grade.
 function frame(a,b,angle=0,width=1,height=1){
   const C=Math.cos(angle),S=Math.sin(angle);
   const P=(u,h,v)=>streetPoint(a+width*(u*C-v*S),b+width*(u*S+v*C),top+h*height*rise);
   function block(u,h,v,w,H,d,col,scale=1){
     const ring=(height,r)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>P(u+w*i*r/2,height,v+d*j*r/2));
     const A=ring(h,1),B=ring(h+H,scale);
     for(let i=0;i<4;i++){const j=(i+1)%4;quad(A[i],A[j],B[j],B[i],col)}
     quad(...B,col);
   }
   function round(u,h,v,r,H,t,col,n=12){
     const at=(i,y,r)=>P(u+r*Math.sin(i*2*Math.PI/n),y,v+r*Math.cos(i*2*Math.PI/n));
     for(let i=0;i<n;i++){
       const p=at(i,h+H,t),q=at(i+1,h+H,t);
       quad(at(i,h,r),at(i+1,h,r),q,p,col);
       if(t)tri(p,q,P(u,h+H,v),col);
     }
   }
   function beam(A,B,w,col){
     const start=P(...A),end=P(...B),dir=end.clone().sub(start).normalize();
     const U=dir.clone().cross(Math.abs(dir.dot(y))>.95?x:y).setLength(w/2),V=dir.clone().cross(U).setLength(w/2);
     const pts=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>p.clone().addScaledVector(U,i).addScaledVector(V,j));
     const l=pts(start),r=pts(end);
     for(let i=0;i<4;i++){const j=(i+1)%4;quad(l[i],l[j],r[j],r[i],col)}
   }
   function windows(u,h,v,w,n,ht=.65,col=iron){
     for(let i=0;i<n;i++){
       const q=u+w*((i+.5)/n-.5),s=w/n*.23;
       quad(P(q-s,h,v),P(q+s,h,v),P(q+s,h+ht,v),P(q-s,h+ht,v),col);
       beam([q-s-.05,h,v],[q+s+.05,h,v],.065,cream);
     }
   }
   return {P,block,round,beam,windows};
 }
 const landmarks=[];
 if(showBuildings)for(const [id,name,a,b] of districts){
   const {P,block:B,beam:E,round:D,windows:W}=frame(a,b,id==='front-left'?-Math.PI/3:0,1.1,1.16);

   D(0,0,0,6.55,.16,6.55,0xd1bc98,32);D(0,.16,0,5.7,.13,5.6,stone,32);
   function turret(u,v,h,r=1){
     D(u,.25,v,r,h,r,stone);D(u,h,v,r*1.18,.45,r*1.18,cream);
     D(u,h+.45,v,r*1.32,2.8,.06,slate);D(u,h+3.2,v,.09,.6,.02,gilt);
     for(let j=0;j<8;j++){
       const t=j*Math.PI/4;
       D(u+r*.97*Math.sin(t),h-.95,v+r*.97*Math.cos(t),.13,.65,.13,iron,5);
     }
   }
   if(id==='back-left'){
     B(0,.2,0,6,6,8,stone);B(0,6.2,0,6.6,3,8.4,slate,.34);
     for(const u of [-2.4,2.4]){
       B(u,.3,3,2.35,11,2.4,stone);
       for(const h of [3,6,8,11])B(u,h,3,2.65,.24,2.65,cream);
       for(const h of [3.5,6.3,8.5])W(u,h,4.22,2,3,1.95);
       for(const k of [-1,1])for(const j of [-1,1])D(u+k,11.25,3+j,.21,1.2,0,slate,5);
       for(const v of [-3,-1,1])B(u*1.31,.25,v,.52,5.6,.6,cream,.6);
     }
     B(0,.3,4.04,1.8,2.7,.1,iron);
     for(let j=0;j<16;j++){
       const at=(t,r)=>[r*Math.sin(t*Math.PI/8),4.7+r*Math.cos(t*Math.PI/8),4.15];
       E(at(j,1.15),at(j+1,1.15),.17,cream);E(at(j,0),at(j,1.1),.08,slate);
     }
     turret(0,-1,9,.6);
   }else if(id==='back-right'){
     B(0,.2,0,10,4.4,6,stone);B(0,4.6,0,10.5,1.65,6.5,slate,.76);
     for(const v of [-3.45,3.45])for(let j=-4;j<=4;j++)D(j,.25,v,.19,4.1,.15,cream,8);
     for(const u of [-4.6,4.6])turret(u,-2,5);
     D(0,5,0,3,3.2,3,cream,20);
     for(let j=0;j<16;j++)D(3*Math.cos(j*.393),5.7,3*Math.sin(j*.393),.15,2.4,.15,stone,6);
     for(let j=0;j<7;j++)D(0,8.2+j*.52,0,3.3*Math.cos(j*.205),.52,3.3*Math.cos((j+1)*.205),copper,24);
     D(0,11.8,0,.65,1.4,.56,cream);D(0,13.2,0,.7,1.3,.04,gilt);
   }else if(id==='front-left'){
     for(const u of [-3,3]){
       B(u,.25,0,2,7.6,3.7,stone);B(u,.25,0,2.45,.85,4,cream);
       for(const v of [-1.9,1.9])B(u,1.5,v,1.5,2.5,.2,0xb69c75);
     }
     for(let j=0;j<16;j++){
       const f=(k,v,h)=>P(2*Math.cos(k*Math.PI/16),h??(4.3+2*Math.sin(k*Math.PI/16)),v);
       for(const v of [-1.85,1.85])quad(f(j,v),f(j+1,v),f(j+1,v,7.9),f(j,v,7.9),stone);
       quad(f(j,-1.85),f(j,1.85),f(j+1,1.85),f(j+1,-1.85),stone);
     }
     for(const side of [-1,1]){
       for(let i=-3;i<=3;i++)B(side*4.01,5.9+i*.27,0,.14,.09,3.77,cream);
       B(side*4.02,.7,0,.18,4.5,2.78,0xc6ac83);
       for(let k=-1;k<=1;k++)B(side*4.14,.7,k,.16,4.5,.21,cream);
     }
     B(0,7.8,0,8.5,.42,4.2,cream);B(0,8.22,0,8,1.1,3.7,stone);B(0,9.32,0,8.5,.22,4.1,cream);
     for(let i=-7;i<=7;i++)B(i*.5,8.45,1.88,.32,.5,.1,gilt);
   }else if(id==='front-right'){
     const tiers=[[0,4],[3,3.1],[6,2.2],[9,1.6],[12,1.13],[16,.71],[20,.48],[24,.27]];
     for(let j=1;j<tiers.length;j++){
       const [h,r]=tiers[j-1],[H,R]=tiers[j];
       for(const i of [-1,1])for(const k of [-1,1]){
         E([r*i,h,r*k],[R*i,H,R*k],j<4?.53:.25,iron);
         const u=r,U=R;
         if(j===1)continue;
         if(k===1)continue;
         for(const sign of [-1,1]){
           E([i*r,h,k*u*sign],[i*R,H,-k*U*sign],.1,iron);
           E([i*u*sign,h,k*r],[-i*U*sign,H,k*R],.1,iron);
         }
       }
       if(j===2||j===4||j===7)B(0,H,0,R*2.65,.42,R*2.65,iron);
     }
     for(const side of [-1,1])for(let k=0;k<18;k++){
       const arch=t=>[3.65*Math.cos(t),.12+4.3*Math.sin(t),side*(4-.3*4.3*Math.sin(t))];
       const p=arch(k*Math.PI/18),q=arch((k+1)*Math.PI/18);
       E(p,q,.24,iron);E([p[2],p[1],p[0]],[q[2],q[1],q[0]],.24,iron);
     }
     D(0,24,0,.18,3,.025,gilt);
   }else if(id==='bay-1'){
     for(let j=0;j<7;j++){
       const r=2.9-j*.27,h=.3+j*2;
       D(0,h,0,r,1.55,r,red,8);
       for(let k=0;k<8;k++){
         const t=Math.PI*k/4,u=Math.sin(t),v=Math.cos(t);
         D(u*r,h,v,.115,1.62,.115,gilt,6);
         const t2=t+Math.PI/4;
         for(const f of [.28,.5,.72]){
           const U=r*(u*(1-f)+Math.sin(t2)*f),V=r*(v*(1-f)+Math.cos(t2)*f);
           D(U,h+.46,V,.107,.75,.107,0xffd794,6);
         }
         E([u*r,h+1.42,v*r],[u*(r+.97),h+1.8,v*(r+.97)],.105,gilt);
         D(u*(r+.8),h+1.03,v*(r+.8),.165,.37,.17,0xf34224,8);
       }
       D(0,h+1.4,0,r+.89,.38,r,slate,8);
       D(0,h+1.78,0,r,j===6?1.9:.34,j===6?.04:r-.3,slate,8);
     }
     D(0,15.9,0,.145,1.55,.03,gilt);
     for(const u of [-2,2])B(u,.2,-5,.3,3.8,.3,red);
     B(0,3.15,-5,5,.84,.38,red);B(0,4,-5,6,.86,1.4,slate,.45);
     for(let i=-3;i<=3;i++)D(i*.73,2.64,-5,.17,.39,.17,0xff4325,8);
   }else{
     B(0,.2,0,7,4,5,0x9e5541);B(0,4.2,0,7.6,2.45,5.6,slate,.46);
     for(const u of [-3,3])turret(u,2,6.5,.97);
     B(0,.2,2,2.8,10,2.8,0xac624b);B(0,10.2,2,3.2,.42,3.2,cream);
     B(0,10.62,2,3.25,4.1,3.25,copper,.035);
     for(let j=0;j<12;j++){
       const at=(k,r)=>[r*Math.sin(k*Math.PI/6),8.55+r*Math.cos(k*Math.PI/6),3.46];
       tri(P(...at(j,0)),P(...at(j,.99)),P(...at(j+1,.99)),cream);
       E(at(j,.77),at(j,.93),.082,iron);
     }
     E([0,8.55,3.51],[0,9.25,3.51],.1,iron);E([0,8.55,3.51],[.48,8.4,3.51],.1,iron);
   }
   const mesh=flush(name);
   landmarks.push({id,name,a,b,triangles:mesh.geometry.attributes.position.count/3});
 }
 const trees=[];
 // Continue the 30° spoke to Concorde, then turn into the garden promenade.
 const avenueEnd=sx+(16.5-sz)*Math.sqrt(3);
 const reserved=(a,b)=>a>-21&&a<19&&b>10.8&&b<22.1||
   dist(a,b,sx,sz,avenueEnd,16.5)<2.6;
 function boulevard(ax,az,bx,bz,width){
   const angle=Math.atan2(bz-az,bx-ax),length=Math.hypot(bx-ax,bz-az);
   const {block:B}=frame(ax,az,angle);
   const n=Math.ceil(length);
   for(let i=0;i<n;i++){
     const u=(i+.5)*length/n;
     B(u,.04,0,length/n+.01,.034,width,0xb49f85);
     for(const side of [-1,1])B(u,.076,side*(width/2-.09),length/n+.01,.025,.12,cream);
   }
 }
 boulevard(sx+7.8,sz+4.5,avenueEnd,16.5,2.15);
 boulevard(avenueEnd,16.5,8,16.5,1.9);
 function lime(a,b,r){
   const {round:D}=frame(a,b);
   D(0,0,0,.1,1.32,.08,0x65503b,6);
   D(0,.93,0,.32,.5,r,0x506e45,8);
   D(0,1.43,0,r,.68,r*.86,trees.length%2?0x799456:0x899e50,8);
   D(0,2.11,0,r*.86,.31,.18,0xa4b765,8);
   trees.push([a,b]);
 }
 for(const sign of [-1,1]){
   for(let u=10;u<=18;u+=1.65)lime(sx+u*Math.sqrt(3)/2-sign*.61,sz+u/2+sign*1.06,.55);
   for(let a=-14;a<=1;a+=1.7)lime(a,16.5+sign*1.32,.55);
   for(const a of [-12,-7,-2]){
     const {block:B,round:D}=frame(a,16.5+sign*2.78,0,.76);
     B(0,.02,0,4.5,.07,2.26,0x76904d);
     for(const s of [-1,1]){
       B(0,.09,s*.98,4.35,.24,.2,0x486640);
       B(s*2.08,.09,0,.2,.24,2,0x486640);
       D(s*1.5,.1,0,.41,.26,.35,0x547344,8);
     }
     D(0,.09,0,.87,.08,.87,cream,12);D(0,.17,0,.73,.04,.73,0x72b5b9,12);
   }
 }
 {
   const {block:B,round:D}=frame(avenueEnd,16.5);
   D(0,.08,0,2.1,.05,2.1,cream,16);
   B(0,.13,0,.9,.55,.9,stone);B(0,.68,0,.54,3.1,.54,0xc89960,.66);
   B(0,3.78,0,.36,.46,.36,gilt,0);
 }
 flush('香榭丽舍大道 · 协和广场 · 杜乐丽花园');
 {
   const {block:B,beam:E,P}=frame(10,16.5);
   B(0,.035,0,10,.08,6.7,0xe5d8c2);
   for(const u of [-3.55,3.55]){
     B(u,.12,0,1.75,.09,5.3,cream);
     B(u,.21,0,1.48,.04,5.06,0x6dafbb);
   }
   if(showBuildings){
   const face=(i,t,k)=>{const a=i*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
     return [2.42*((2*t+k-1)*c-(1-k)*s),.13+k*3.55,2.42*((2*t+k-1)*s+(1-k)*c)];};
   for(let i=0;i<4;i++){
     tri(P(...face(i,0,0)),P(...face(i,1,0)),P(...face(i,0,1)),[0x75a8ae,0x95c9cd,0x467481,0x66969e][i]);
     for(let j=0;j<7;j++){
       const t=j/7;
       E(face(i,t,0),face(i,t,1-t),.04,cream);
       E(face(i,1-t,0),face(i,0,1-t),.04,cream);
     }
   }
 }
 }
 flush('卢浮宫 · 镜池');

 // Keep the island plots distinct from the new boulevards.
 for(const [u,v,s,t,w] of roads){
   const length=Math.hypot(s-u,t-v),angle=Math.atan2(t-v,s-u);
   for(let k=0;k<length;k+=1){
     const a=u+k*(s-u)/length,b=v+k*(t-v)/length;
     if(creek(a,b)||reserved(a,b)||!tile(a,b)||space(a,b)<6.6||near(occupied,a,b,1.8)||river(a,b))continue;
     const {block:B}=frame(a,b,angle);
     for(const side of [-1,1])B(0,.014,side*(w/2-.22),1.03,.042,.145,cream);
   }
 }
 // Kerbs and the concentric carriageway surround the editable wedge blocks.
 const star=(t,r,h)=>streetPoint(sx+r*Math.cos(t),sz+r*Math.sin(t),top+h);
 for(let k=0;k<96;k++){
   const a=k*Math.PI/48,b=(k+1)*Math.PI/48;
   for(const [r,R2,col] of [[7.2,9.1,0x92877e],[7.2,7.35,cream],[8.95,9.1,cream]]){
     quad(star(a,r,.05),star(b,r,.05),star(b,R2,.05),star(a,R2,.05),col);
   }
 }
 for(const [u,v,s,t,w] of roads){
   const len=Math.hypot(s-u,t-v);
   for(const sign of [-1,1])for(let k=1;k<len;k+=2.55){
     const a=u+(s-u)*k/len-sign*(t-v)*(w/2+.35)/len,b=v+(t-v)*k/len+sign*(s-u)*(w/2+.35)/len;
     if(creek(a,b)||reserved(a,b)||!tile(a,b)||space(a,b)<6.6||road(a,b)<0||near(occupied,a,b,1.45)||near(trees,a,b,1.7)||railDist(a,b)<5.2)continue;
     const {round:D}=frame(a,b);
     D(0,0,0,.115,1.53,.085,0x644e3c,5);
     const green=[0x617953,0x778749,0x496956,0x8c914d][trees.length%4];
     D(0,1,0,.42,.6,.81,green,7);D(0,1.6,0,.81,.84,.52,green,7);D(0,2.44,0,.52,.33,.09,green,7);
     trees.push([a,b]);
   }
 }
 flush('星形广场与林荫大道');
 parent.add(root);root.updateMatrixWorld(true);
 const seen=new Set([key(0,8)]),queue=[[0,8]];
 for(const [a,b] of queue)for(const [u,v] of [[a+2,b],[a-2,b],[a,b+2],[a,b-2]]){
   if(!tile(u,v)||seen.has(key(u,v)))continue;
   seen.add(key(u,v));queue.push([u,v]);
 }
 for(const m of landmarks){
   m.connected=seen.has(key(Math.round(m.a/2)*2,Math.round(m.b/2)*2))&&occupied.some(([a,b,id])=>id===m.id&&seen.has(key(Math.round(a/2)*2,Math.round(b/2)*2)));
 }
 let clearance=Infinity;
 const samples=railPoints.filter(p=>p.distanceTo(origin)<100);
 for(const mesh of root.children){
   const pos=mesh.geometry.attributes.position,p=new T.Vector3();
   for(let i=0;i<pos.count;i++){
     p.fromBufferAttribute(pos,i);
     if(p.length()<R+3)continue;
     for(const q of samples)clearance=Math.min(clearance,p.distanceToSquared(q));
   }
 }
 const report={railVertexDistance:Math.sqrt(clearance),landmarks,spokes:spokes.length,bridges:bridges.length,trees:trees.length,streets:roads.length,tiles:tiles.size,
   rail:rail.filter(([a,b])=>tile(a,b)).length,
   triangles:root.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0)};
 function siteFor(id){
   const [a,b]=parisPlans[id],water=point(a,b),Y=water.clone().normalize();
   const X=x.clone().projectOnPlane(Y).normalize(),Z=X.clone().cross(Y);
   const frame=new T.Matrix4().makeBasis(X,Y,Z).setPosition(water);
   function blockedAt(u,v,h){
     const p=new T.Vector3(u,-(u*u+v*v)/(2*R),v).applyMatrix4(frame);
     const [A,B]=chart(p);
     if(!tile(A,B)||river(A,B)||railDist(A,B)<5.4||near(occupied,A,B,1.15)||space(A,B)<7.35)return true;
     return !safe(A,B,.7)||obstacles.some(e=>e.box.distanceToPoint(p.setLength(R+h))<1.5);
   }
   return {water,frame,Y,Rw:R,blockedAt};
 }
 let land;
 function buildLand(cities){

   for(const st of cities){
     const mat=st.group.matrixWorld,p=new T.Vector3();
     const sample=(u,v)=>chart(p.set(u,-st.S*(u*u+v*v)/(2*st.Rw),v).applyMatrix4(mat));
     st.setTerrain((u,v)=>grade(...sample(u,v)));
   }
   land=parisLand({grade,creek,road,space,reserved,trees,root,states:cities,chart,point,tile,river,safe,railDist,top,R});
   report.land=land.report;report.triangles+=land.report.triangles;
 }
 return {point,chart,R,districts,bridges,middle,root,report,districtNames:districts.map(([id,name])=>[id,name.split(" · ")[0]]),siteFor,buildLand,landing:streetPoint(0,7,top),look:streetPoint(-1,31,top),support(position){
   if(position.dot(y)<100||!root.visible)return null;
   const [a,b]=chart(position);
   if(creek(a,b)&&Math.abs(b+18)>1&&Math.abs(b+28)>1)return R+streamLevel(b);
   return tile(a,b)?R+top+grade(a,b):land?.support(a,b)??null;
 }};
}
