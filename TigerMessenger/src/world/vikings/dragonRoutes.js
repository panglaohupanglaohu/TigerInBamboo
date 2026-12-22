import {Vector3 as V,Matrix4,Box3,Triangle} from 'three';
import {officialOceanLevelAt,OFFICIAL_OCEAN_SEA_LEVEL} from '../waterV8/officialOcean.js';

const sea=160+OFFICIAL_OCEAN_SEA_LEVEL;
const step=2;
const cell=x=>Math.floor(x/step);
const key=(x,y,z)=>x*1048576+y*1024+z;
const ignored=/skybox|cloud|atmosphere|fog-|ocean|water-surface|foam|reflection|shadow|halo|glow|debug|wake|spray|splash|dragon-wave-riders/i;

// Conservative world-space occupancy. Split large triangles across voxels so
// a single mountain mesh doesn't close off the entire bay inside its bounds.
export function corridorIndex(scene,radius){
 const grid=new Map(),tri=new Triangle(),box=new Box3(),matrix=new Matrix4(),instance=new Matrix4();
 const min=radius-.12,max=radius+8.5;
 const vertices=[tri.a,tri.b,tri.c];
 function mesh(o){
  const g=o.geometry,pos=g.attributes.position,idx=g.index;
  if(!g.boundingSphere)g.computeBoundingSphere();
  const r=g.boundingSphere.radius*matrix.getMaxScaleOnAxis();
  const d=tri.a.copy(g.boundingSphere.center).applyMatrix4(matrix).length();
  if(d+r<min||d-r>max)return;
  const end=Math.min(idx?.count??pos.count,g.drawRange.start+g.drawRange.count);
  for(let i=g.drawRange.start;i+2<end;i+=3){
   for(let j=0;j<3;j++)vertices[j].fromBufferAttribute(pos,idx?idx.getX(i+j):i+j).applyMatrix4(matrix);
   if(Math.max(tri.a.lengthSq(),tri.b.lengthSq(),tri.c.lengthSq())<min*min)continue;
   box.setFromPoints(vertices);
   if(box.distanceToPoint(origin)>max)continue;
   const x0=cell(box.min.x),x1=cell(box.max.x),y0=cell(box.min.y),y1=cell(box.max.y),z0=cell(box.min.z),z1=cell(box.max.z);
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){
    const k=key(x,y,z);
    if(grid.has(k))continue;
    box.min.set(x*step,y*step,z*step);box.max.copy(box.min).addScalar(step);
    if(box.intersectsTriangle(tri))grid.set(k,o.name||o.parent?.name||'mesh');
   }
  }
 }
 const origin=new V();
 scene.updateMatrixWorld(true);
 scene.traverseVisible(o=>{
  if(!o.isMesh||!o.geometry?.attributes.position||o.geometry.userData.sphericalWater||o.name==='planet-surface')return;
  if(ignored.test(o.name)||ignored.test(o.parent?.name))return;
  for(let a=o;a;a=a.parent)if(a.name==='dragon-wave-riders'||a.userData.reaBattleStage)return;
  const mats=Array.isArray(o.material)?o.material:[o.material];
  if(mats.every(m=>!m?.visible||m.transparent&&m.opacity<.3))return;
  if(o.isInstancedMesh){
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,instance);matrix.multiplyMatrices(o.matrixWorld,instance);mesh(o);}
  }else {matrix.copy(o.matrixWorld);mesh(o);}
 });
 function obstacle(dir){
  for(let h=0;h<=10;h+=2){
   const x=cell(dir.x*(radius+h)),y=cell(dir.y*(radius+h)),z=cell(dir.z*(radius+h));
   for(let a=x-1;a<=x+1;a++)for(let b=y-1;b<=y+1;b++)for(let c=z-1;c<=z+1;c++){
    const hit=grid.get(key(a,b,c));if(hit)return hit;
   }
  }
  return null;
 }
 return {obstacle,size:grid.size,radius};
}

export function wedge(i){
 const row=Math.ceil(i/2);
 return i===17?[0,-25]:[(i%2?-1:1)*row*2.38,-row*2.77];
}

export function findCourse(target,from,index,water,lake=null,long=false){
 const r=index.radius;
 const side=target.clone().cross(from);
 if(side.lengthSq()<1e-8)side.crossVectors(target,Math.abs(target.y)<.9?new V(0,1,0):new V(1,0,0));
 side.normalize();
 // Avoid the entire breathing orbit, even when a whale is submerged at scan time.
 const orbits=(lake?.group?.userData.whales??[]).map(w=>w.userData.orbitR).filter(Number.isFinite);
 const offsets=lake?[46,50,44,54,42,48,40,36,30,24,18,12,6,0]:[74,94,116,142,170,210,255,310];
 for(const [compact,run,span] of lake?[12,9,7,5,4].flatMap(w=>[42,32,22].map(len=>[true,len,w])):long?[[false,240],[true,240],[false,150],[true,150],[false,90],[true,90],[false,54],[true,54]]:[[false,54],[true,54]]){
  const width=span??(compact?4:20), headings=lake?96:32;
  for(const offset of offsets)for(let j=0;j<headings;j++){
   const axis=side.clone().applyAxisAngle(target,(j%2?1:-1)*Math.ceil(j/2)*Math.PI*2/headings);
   const mid=lake?target.clone().addScaledVector(axis,offset/r).normalize():target.clone().applyAxisAngle(axis,(offset-14+(run-54)/2)/r);
   const lateral=axis.clone().addScaledVector(mid,-axis.dot(mid)).normalize();
   const point=(x,z)=>mid.clone().applyAxisAngle(lateral,((run-26)/2-z)/r).addScaledVector(lateral,x/r).normalize();
   if(lake)point.radius=r;
   point.wingAt=()=>Math.min(width,19.04);
   point.slot=(i,z,back=0)=>wingSlot(i,point.wingAt(),back);
   function clear(x,z,depth){
    const dir=point(x,z);
    if(lake){
     const angle=dir.angleTo(target);
     if(angle*r>Math.min(lake.rFlat,lake.shoreAng*r)-3)return false;
     if(orbits.some(radius=>Math.abs(Math.sin(angle)*r-radius)<8))return false;
    }else if(Math.abs(officialOceanLevelAt(dir)-OFFICIAL_OCEAN_SEA_LEVEL)>.01)return false;
    if(index.obstacle(dir))return false;
    if(lake||!depth)return true;
    const s=water.surfaceLoose(dir);
    return !!s&&Math.max(s.ground,s.seabed)<s.water-.15;
   }
   let ok=true;
   for(const stride of [8,1.5]){
    for(let z=-28;ok&&z<=run+4;z+=stride)for(let x=-width;x<=width+1;x+=stride){
     if(!clear(x,z,stride===8||(!lake&&(z+28)%3===0&&(x+width)%3===0))){ok=false;break;}
    }
    if(!ok)break;
   }
   // Probe each hoof lane as well as the coarse envelope, including fractional offsets.
   for(const back of [0,1])for(let i=0;ok&&i<18;i++){
    const [x,lag]=point.slot(i,0,back);
    for(let z=0;z<=run;z+=.5)if(!clear(x,z+lag,false)){ok=false;break;}
   }
   if(ok)return Object.assign(point,{run,compact,offset,heading:j,blocked:index.obstacle});
  }
 }
 return null;
}
export const oceanIndex=scene=>corridorIndex(scene,sea);

// One standard, eight pairs and a rearguard. The wings contract together,
// never flatten into parallel files. The two central riders trade point duty.
export function wingSlot(i,width,back=0){
 const [x,d]=wedge(i);
 if(!x)return [0,d];
 // Mirror the rank in the new heading, not its physical longitudinal position.
 // Thus the outer pair becomes the inner pair without crossing seven riders.
 const row=Math.ceil(i/2),rank=row+(9-2*row)*back;
 const inner=Math.max(1,width/8);
 return [Math.sign(x)*(inner+(width-inner)*(rank-1)/7),d+(-25+2.77*9)*back];
}
