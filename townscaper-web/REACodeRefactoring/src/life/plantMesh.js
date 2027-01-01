import {seasons} from './seasons.js';
import {shrubPalette} from './shrubPalette.js';
import * as T from 'three';
import {softCorners} from '../terrain/soft-tops.js';
import {makeRng} from '../core/noise.js';
import {plantable} from './WFCPlantBuilder.js';

// Shade to sun. Keep conifers cooler than the grass and vary the canopy by season.
const pines=[
 ['#526d63','#708f77','#84a27c','#a0b786'],
 ['#506c69','#6e9289','#81a394','#98b99f'],
 ['#586b5d','#779269','#8ca474','#a9b982']
];
// One vertex-colour batch. Use the terrain fan's actual centre, including
// the horizontal shoreline deformation and the planet's radial correction.
export function plantMesh(parent,w,shape,L,bend=()=>0){
 const name='WFCPlantBuilder',old=parent.children.find(m=>m.name===name);
 if(old){parent.remove(old);old.geometry.dispose();old.material.dispose();}
 if(!w.plants?.some(Boolean))return;
 const season=w.season??w.saveMeta?.state?.season??'summer';
 const shrubs=shrubPalette(season);
 const theme=seasons[season]??seasons.summer;
 const needles=ramp=>ramp.map((hex,i)=>new T.Color(hex).lerp(
   new T.Color(theme.leaf[Math.min(i,2)]),season==='autumn'?.44:.72));
 const pineColors=pines.map(needles);
 const soft=w.softTops?softCorners(w,{L:.5}):null;
 const plots=[],xyz=[],rgb=[],color=new T.Color(),sun=new T.Vector3(-.5,.8,.35).normalize();
 const bulb=new T.DodecahedronGeometry(1);
 const stem=new T.CylinderGeometry(.67,1,1,6).toNonIndexed();
 function center(c){
   const g=w.ground(c);
   let x=0,z=0,y=0;
   for(const p of c.pts){
     const h=(soft?.y(c.id,p.id)??g*.5)*2;
     const [a,b]=shape?shape.at(p,h):[p.x,p.z];
     x+=a/c.n;z+=b/c.n;y+=h*L/c.n;
   }
   y-=bend(x,z);
   return {x,y,z};
 }
 for(const c of w.cells){
   const code=w.plants[c.id],kind=code&7;
   if(!kind||!plantable(w,c))continue;
   plots.push({first:xyz.length/9,id:c.id});
   const growth=code>>8,rand=makeRng((code&255)*271);
   const {x,y,z}=center(c);
   const s=Math.min(.98,c.size*2.25)*(.84+.28*rand()),angle=rand()*6.28;
   const cos=Math.cos(angle),sin=Math.sin(angle);
   function part(geo,dx,dy,dz,a,b,d,tint){
     const p=geo.attributes.position,n=geo.attributes.normal;
     color.set(tint);
     for(let i=0;i<p.count;i++){
       const u=dx+p.getX(i)*a,v=dz+p.getZ(i)*d;
       xyz.push(x+s*(u*cos-v*sin),y+s*(dy+p.getY(i)*b),z+s*(v*cos+u*sin));
       const light=.76+.32*Math.max(0,sun.x*n.getX(i)+sun.y*n.getY(i)+sun.z*n.getZ(i))+.04*p.getY(i);
       rgb.push(color.r*light,color.g*light,color.b*light);
     }
   }
   // Palette selection never advances the geometry RNG or changes with growth.
   const variant=(code>>3)&31;
   const pine=pineColors[variant%pineColors.length];
   function bush(dx,dz,r,j=0){
     const tones=shrubs[(variant+j*2)%shrubs.length];
     part(bulb,dx,r*.53,dz,r,r*.98,r,tones[0]);
     part(bulb,dx+.018,r*.91,dz,r*.88,r*.72,r*.89,tones[1]);
   }
   // A leaning leader and lateral boughs carry broad, broken fans of needles.
   function branch(a,b,r,tip){
     const start=new T.Vector3(...a),axis=new T.Vector3(...b).sub(start);
     const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize());
     const p=stem.attributes.position,v=new T.Vector3();
     for(let i=0;i<p.count;i++){
       const f=p.getY(i)+.5,k=f?tip/.67:r;
       v.set(p.getX(i)*k,f*axis.length(),p.getZ(i)*k).applyQuaternion(q).add(start);
       xyz.push(x+s*(v.x*cos-v.z*sin),y+s*v.y,z+s*(v.x*sin+v.z*cos));
       color.set(p.getZ(i)>0?'#90765f':'#675648');
       rgb.push(color.r,color.g,color.b);
     }
   }
   function fan(dx,dy,dz,r){
     part(bulb,dx,dy,dz,r,.19*r,r*.76,pine[0]);
     for(let j=0;j<6;j++){
       const a=j*1.047,reach=.53+.23*rand(),size=.37+.16*rand();
       part(bulb,dx+r*reach*Math.cos(a),dy+r*(.04+.16*rand()),dz+r*reach*Math.sin(a)*.76,
         r*size,r*(.15+.08*rand()),r*size*.82,j%2 ? pine[1]:pine[2]);
     }
     part(bulb,dx,dy+.2*r,dz,.68*r,.21*r,.53*r,pine[3]);
   }
   if(kind===2){
     for(let j=0;j<=growth;j++){
       const a=j*2.4,r=j ? .19+.03*j:0;
       const u=r*Math.cos(a),v=r*Math.sin(a),size=j ? .128+.054*rand():.2;
       bush(u,v,size,j);bush(u+.66*size,v+.4*size,size*.67,j);
     }
     // Both halves terminate at the same midpoint in the deformed mesh.
     for(const id of c.edgeNeighbors){
       if(id<0||(w.plants[id]&7)!==2)continue;
       const other=w.cells[id];
       if(!plantable(w,other)||Math.abs(w.ground(other)-w.ground(c))>1)continue;
       const end=center(other),dx=end.x-x,dz=end.z-z,dy=end.y-y;
       const steps=Math.ceil(Math.hypot(dx,dy,dz)/.32);
       for(let k=1;k<=steps;k++){
         const t=k/(2*steps),r=.17+.022*Math.sin(k*2+variant);
         const u=t*(dx*cos+dz*sin)/s,v=t*(dz*cos-dx*sin)/s;
         part(bulb,u,(t*dy+.09)/s,v,r/s,.143/s,r/s,shrubs[variant%shrubs.length][k%2]);
       }
     }
   }else if(kind===3){
     const blossoms=['#db8191','#ef9eaa','#f8b9bb','#ffd7c9'];
     for(let j=0;j<=growth;j++){
       const a=j*2.4,r=j?.25+.023*j:0;
       const u=r*Math.cos(a),v=r*Math.sin(a),h=j?.59+.25*rand():.93+.22*rand();
       const fork=[u-.065*h,h*.39,v+.024];
       branch([u,-.08,v],fork,h*.058,h*.037);
       for(let i=0;i<4;i++){
         const az=i*2.4+a,reach=h*(i===3?.09:.23);
         const tip=[u+reach*Math.cos(az),h*(.63+.094*i),v+reach*Math.sin(az)];
         branch(fork,tip,h*.033,h*.013);
         const [tx,ty,tz]=tip;
         part(bulb,tx,ty,tz,.214*h,.16*h,.19*h,blossoms[(i+variant)%3]);
         for(let k=0;k<3;k++){
           const t=az+k*2.1;
           part(bulb,tx+.122*h*Math.cos(t),ty+.088*h,tz+.121*h*Math.sin(t),
             .115*h,.092*h,.11*h,blossoms[2+(k+variant)%2]);
         }
       }
     }
   }else{
     const n=3+growth,H=1.05+.205*growth,R=.26+.029*growth;
     const wood=.048+.006*growth;
     let prev=[-.09,-.105,0];
     for(let j=0;j<n;j++){
       const t=j/(n-1),a=j*2.55+.25;
       const joint=[-.09+.14*t+.074*Math.sin(j*1.5-.75),H*(.31+.66*t),.055*Math.sin(j*1.8)];
       const width=wood*(1-.8*t);
       branch(prev,joint,j?width+wood*.8/(n-1):wood*1.25,width);
       prev=joint;
       if(j===n-1){fan(joint[0],joint[1],joint[2],R*.87);break;}
       const reach=R*(1.4-.68*t);
       const elbow=[joint[0]+reach*.62*Math.cos(a),joint[1]+.045,joint[2]+reach*.62*Math.sin(a)];
       const end=[joint[0]+reach*Math.cos(a),joint[1]+.145,joint[2]+reach*Math.sin(a)];
       branch(joint,elbow,width*.65,width*.39);
       branch(elbow,end,width*.39,.009);
       fan(...end,R*(.87-.21*t));
       if(j%3===0){
         const side=[joint[0]-reach*.65*Math.cos(a),joint[1]+.092,joint[2]-reach*.65*Math.sin(a)];
         branch(joint,side,width*.48,.009);
         fan(...side,R*.67);
       }
     }
     part(bulb,.19,.074,.04,.19,.156,.135,'#a59e8d');
     part(bulb,.08,.042,.17,.103,.084,.086,'#d2c6ad');
     if(kind===4)bush(-.18,.16,.15);
   }
 }
 for(const g of [bulb,stem])g.dispose();
 if(!xyz.length)return;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true}));
 mesh.userData.plots=plots;
 mesh.name=name;mesh.raycast=()=>{};parent.add(mesh);
}
