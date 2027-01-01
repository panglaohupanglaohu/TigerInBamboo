import {span} from './parisHills.js';
import {shapeFringe} from './parisRelief.js';
import * as T from 'three';
import {buildSettlementLand,relaxSettlement} from '../vendor/apostle-cities.js';

// The chart, rail clearance and spherical datum are shared with parisCity.
// Mesh and walking surface use the same diagonal and the same radial vertices.
export function parisLand({grade,creek,road,space,reserved,trees,root,states,chart,point,tile,river,safe,railDist,top,R}){
 const cols=149,rows=121,scale=1.25,ox=-98,oz=-75,n=cols*rows;
 const mask=new Int8Array(n),seat=new Float32Array(n);
 const at=(x,z)=>z*cols+x;
 const lock=(i,h)=>{mask[i]=1;seat[i]=seat[i]?Math.min(h,seat[i]):h;};
 const mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}));
 mesh.name='apostles-wfc-land';mesh.castShadow=mesh.receiveShadow=true;
 root.add(mesh);
 const base=new Int8Array(n);
 for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
  const i=at(x,z),a=ox+scale*x,b=oz+scale*z;
  if(river(a,b)||railDist(a,b)<6||!safe(a,b,2)||!x||!z||x===cols-1||z===rows-1)base[i]=-1;
  else if(tile(a,b))base[i]=1;
 }
 const sand=new T.Color(0xf2dfae),grass=new T.Color(0x9bb073),moss=new T.Color(0x648657),stone=new T.Color(0xaca99a);
 // A single instanced canopy follows the slope; don't bake trees into support.
 const crown=new T.IcosahedronGeometry(1,1);
 crown.translate(0,.76,0);
 const grove=new T.InstancedMesh(crown,new T.MeshStandardMaterial({flatShading:true,roughness:1}),2400);
 grove.name='apostles-hillside-groves';grove.castShadow=grove.receiveShadow=true;
 root.add(grove);
 const report={builder:'WFCLandBuilder'};
 let heights,indices,vertices;
 const split=new Uint8Array(n);
 function rebuild(){
  const plots=new Uint8Array(n);
  mask.set(base);seat.fill(0);
  // One-cell apron under the paving edge, with a small vertical clearance.
  for(let i=0;i<n;i++)if(base[i]>0)seat[i]=top-.095;
  for(const st of states){
   const p=new T.Vector3();
   for(const c of st.world.cells){
    if(!st.world.top(c))continue;
    p.set(c.cx,st.L-st.bendU(c.cx,c.cz),c.cz).applyMatrix4(st.group.matrixWorld);
    const [a,b]=chart(p),h=Math.min(top-.08,p.length()-R-.14);
    const r=Math.max(...c.pts.map(v=>Math.hypot(v.x-c.cx,v.z-c.cz)))*st.S/span*1.4+1.65;
    const u=(a-ox)/scale,v=(b-oz)/scale;
    for(let z=Math.max(1,Math.floor(v-r/scale));z<=Math.min(rows-2,v+r/scale);z++)
    for(let x=Math.max(1,Math.floor(u-r/scale));x<=Math.min(cols-2,u+r/scale);x++){
     const i=at(x,z);
     if(Math.hypot(u-x,v-z)*scale<=r){
       plots[i]=1;
       if(base[i]===0)lock(i,Math.max(.2,h));
     }
    }
   }
  }
  const result=buildSettlementLand({cols,rows,mask,seed:731,reach:16});
  heights=result.heights;
  for(let i=0;i<n;i++)if(mask[i]>0)heights[i]=seat[i];
  const {channels,paths}=shapeFringe({cols,rows,heights,dist:result.dist,mask,
    outlet:i=>!river(ox+scale*(i%cols),oz+scale*Math.floor(i/cols))});
  for(let i=0;i<n;i++){
    const a=ox+scale*(i%cols),b=oz+scale*Math.floor(i/cols);
    if(heights[i]>0)heights[i]+=grade(a,b)*(mask[i]>0?1:1-T.MathUtils.smoothstep(result.dist[i],1,12))*(1-channels[i]);
  }
  const fit=relaxSettlement({cols,rows,heights,mask,channels,dist:result.dist});
  vertices=fit.verts;
  report.relaxation=fit.report;
  const pos=[],color=[],rgb=new T.Color();indices=[];
  let peak=0,land=0,cliffQuads=0,riverTris=0;
  const tree=new T.Object3D(),up=new T.Vector3(0,1,0);
  let urbanTrees=0;grove.count=0;split.fill(0);
  const noise=i=>{const s=Math.sin(i*12.9898)*43758.5453;return s-Math.floor(s);};
  const slopes=new Float32Array(n);
  for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
   const i=at(x,z),a=ox+scale*vertices[i].x,b=oz+scale*vertices[i].z,h=heights[i];
   if(!mask[i]&&h>0){land++;peak=Math.max(peak,h);}
   const p=point(a,b,h);pos.push(p.x,p.y,p.z);
   const slope=slopes[i]=Math.hypot((heights[i-1]??h)-(heights[i+1]??h),
       (heights[i-cols]??h)-(heights[i+cols]??h))/(2*scale);
   const forest=.45+.29*Math.sin(.23*a+.14*b)+.22*Math.cos(.32*b-.15*a)+.13*Math.sin(.48*a-.5*b);
   rgb.copy(sand).lerp(grass,T.MathUtils.smoothstep(h,.33,.92))
    .lerp(moss,T.MathUtils.smoothstep(forest,.36,.93)*T.MathUtils.smoothstep(h,.65,1.2))
    .lerp(stone,T.MathUtils.smoothstep(slope,.68,1.42)*T.MathUtils.smoothstep(h,.32,1.1));
   if(result.dist[i]===1)rgb.lerp(sand,.38);
   color.push(rgb.r,rgb.g,rgb.b);
   const park=base[i]===1&&!plots[i]&&h>1.35&&!creek(a,b)&&!reserved(a,b)&&space(a,b)>8&&road(a,b)>.85&&
     !trees.some(([u,v])=>(a-u)**2+(b-v)**2<2.4);
   if(grove.count>=grove.instanceMatrix.count||!park&&(mask[i]||h<.64||slope>.85||result.dist[i]<2||channels[i]>.12))continue;
   const density=T.MathUtils.smoothstep(forest,.23,.86)*T.MathUtils.smoothstep(park?4:result.dist[i],1,4);
   if(noise(i)>density*.98+.12)continue;
   const size=(.55+.51*noise(i+17))*(.75+.44*density);
   if(park)urbanTrees++;
   tree.position.copy(p);tree.quaternion.setFromUnitVectors(up,p.clone().normalize());
   tree.rotateY(noise(i+12)*6.28);
   tree.scale.set(size*.86,size*(1.1+.61*noise(i+7)),size*.86);
   tree.updateMatrix();grove.setMatrixAt(grove.count,tree.matrix);
   grove.setColorAt(grove.count++,rgb.setHex(0x234b40).lerp(moss,noise(i+13)*.97));
  }
  // Keep each steep patch as a four-corner face until GPU triangulation.
  // In channels join the most submerged pair, following the meander.
  const quads=[];
  for(let z=0;z<rows-1;z++)for(let x=0;x<cols-1;x++){
   const i=at(x,z),j=i+cols,ids=[i,j,j+1,i+1];
   if(ids.every(k=>base[k]===1||heights[k]<0))continue;
   if(ids.some(k=>channels[k]>.01)){
    split[i]=+(channels[i]+channels[j+1]>channels[j]+channels[i+1]);
    riverTris+=2;
   }else if(ids.some(k=>slopes[k]>.74)){
    quads.push(ids);continue;
   }
   if(split[i])indices.push(i,j,j+1,i,j+1,i+1);
   else indices.push(i,j,i+1,i+1,j,j+1);
  }
  for(const [a,b,c,d] of quads){
   split[a]=+(Math.abs(heights[a]-heights[c])<Math.abs(heights[b]-heights[d]));
   if(split[a])indices.push(a,b,c,a,c,d);
   else indices.push(a,b,d,d,b,c);
   cliffQuads++;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  mesh.geometry.dispose();mesh.geometry=g;mesh.updateWorldMatrix(true,false);
  grove.instanceMatrix.needsUpdate=true;
  if(grove.instanceColor)grove.instanceColor.needsUpdate=true;
  grove.computeBoundingSphere();
  Object.assign(report,{urbanTrees,land,peak,cliffQuads,riverTris,inlets:paths.length,trees:grove.count,decisions:result.decisions,triangles:indices.length/3+80*grove.count});
 }
 rebuild();
 let timer;
 for(const st of states)st.updateLand=()=>{clearTimeout(timer);timer=setTimeout(rebuild,120);};
 function support(a,b){
  const u=(a-ox)/scale,v=(b-oz)/scale,x=Math.floor(u),z=Math.floor(v);
  if(x<0||z<0||x>=cols-1||z>=rows-1)return null;
  // A vertex moves by less than one cell. Check adjacent quads too.
  function sample(i,j,k){
   const A=vertices[i],B=vertices[j],C=vertices[k];
   const dx=u-A.x,dz=v-A.z,bx=B.x-A.x,bz=B.z-A.z,cx=C.x-A.x,cz=C.z-A.z;
   const det=bx*cz-bz*cx,s=(dx*cz-dz*cx)/det,t=(dz*bx-dx*bz)/det;
   if(s< -1e-7||t< -1e-7||s+t>1.0000001)return null;
   return heights[i]*(1-s-t)+heights[j]*s+heights[k]*t;
  }
  for(let row=Math.max(0,z-1);row<=Math.min(rows-2,z+1);row++)
  for(let col=Math.max(0,x-1);col<=Math.min(cols-2,x+1);col++){
   const i=at(col,row),j=i+cols;
   const h=split[i]?sample(i,j,j+1)??sample(i,j+1,i+1):sample(i,j,i+1)??sample(i+1,j,j+1);
   if(h!==null)return h>0?R+h:null;
  }
  return null;
 }
 return {report,support};
}
