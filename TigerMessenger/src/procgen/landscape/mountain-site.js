import {buildSurfaceIndex} from '../../world/rea/apostles-surface-checks.js';

// Mesh coordinates, Y up. Caller supplies the build mask and local scale.
// Sample the actual triangles including curvature, not voxel column heights.
export function mountainSite({root,scale,centres,free=()=>true,name,valid=()=>true}){
 const geometry=root.geometry;
 const {heightsAt}=buildSurfaceIndex({position:geometry.attributes.position.array,index:geometry.index?.array,bin:scale*2});
 function sample(x,z){
  if(!free(x,z))return null;
  const hs=heightsAt(x,z);
  if(!hs.length||hs.at(-1)-hs[0]>1e-4)return null;
  return hs[0];
 }
 let best=null,score=0;
 for(const [cx,cz] of centres){
  const h=sample(cx,cz);
  if(h===null)continue;
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const c=Math.round(Math.cos(yaw)),s=Math.round(Math.sin(yaw));
   // Bias the entrance towards the edge of a terrace.
   const origin=[cx+6*s*scale,cz+6*c*scale];
   const at=(x,z)=>sample(origin[0]+scale*(c*x+s*z),origin[1]+scale*(c*z-s*x));
   const edge=at(0,6);
   if(edge===null||Math.abs(h-edge)>1.3*scale)continue;
   const floor=Math.max(h,edge)+1.04*scale;
   const drop=(floor-edge)/scale,length=6-Math.ceil(drop/.19)*.32;
   if(length<3.6)continue;
   const bed=(x,z)=>{
    const y=at(x,z);
    if(y===null)throw Error('桩位在崖外、洞口或保护区');
    return (y-floor)/scale;
   };
   function clear(x,z,min=.58){
    const y=at(x,z);
    return y!==null&&y<=floor-min*scale&&y>=floor-5.5*scale;
   }
   function canBuild(i,j){
    const ok=(x,z)=>clear(i*3+x,j*6+z);
    for(const x of [-1.92,0,1.92])for(const z of [-3,0,3])if(!ok(x,z))return false;
    for(const x of [-1.5,1.5,-1.79,1.79])for(const z of [-2,2,-2.7,2.7])if(!ok(x,z))return false;
    for(let x=-1.8;x<=1.81;x+=.6)for(let z=-3;z<=3;z+=.5)if(!ok(x,z))return false;
    return true;
   }
   let entrance=true;
   for(const x of [-1.2,-.9,0,.9,1.2])for(let z=3;z<=6;z+=.25){
    if(!clear(x,z,z<=length?.35:(z-length)*drop/(6-length)-.1)
      ||(z===6&&Math.abs(at(x,z)-edge)>.22*scale))entrance=false;
   }
   if(!entrance||![0,-1,1].every(x=>canBuild(x,0)))continue;
   let count=3;
   for(const z of [0,-1,-2])for(const x of [-2,-1,0,1,2])if((z||Math.abs(x)>1)&&canBuild(x,z))count++;
   if(count<=score)continue;
   score=count;
   best={root,scale,origin,floor,yaw,bed,canBuild,length,drop,i:name,cells:[],mountain:true,
    valid:()=>root.geometry===geometry&&valid()};
   if(count===15)return best;
  }
 }
 return best;
}
