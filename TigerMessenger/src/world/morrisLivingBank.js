import * as T from 'three';
import {auditPolarShore} from '../procgen/landscape/audit-polar-shore.js';
import {shoreSamples,bankGrowth,constrain} from '../procgen/landscape/shore-growth.js';
import {heightAt} from '../procgen/landscape/locate.js';
import {addBankMesh} from '../procgen/landscape/bank-mesh.js';

// Use the same welded triangles, connected water and bank succession as the workshop.
// Prepare all replacements before touching the live scene or its support sampler.
export function installLivingBank({root,ground,landscape,terrain,edge,R}){
 const town=landscape.townscaper,source=town.shoreSource();
 const {rings,segments,level}=source;
 const pos=source.pos.slice(),stride=segments+1;
 let changed=0;
 for(let j=1;j<rings;j++){
  const q=j/rings;
  if(q<=terrain.lakeRatio||q>=.925)continue;
  for(let k=0;k<=segments;k++){
   const i=(j*stride+k)*3,x=pos[i],z=pos[i+2];
   if(!terrain.bankFree(x,z))continue;
   const angle=Math.atan2(z,x);
   const exposure=.5+.32*Math.sin(angle*7)+.18*Math.cos(angle*13);
   // A submerged shelf rises to a variable gravel lip below the dry ring road.
   const t=(q-terrain.lakeRatio)/(.925-terrain.lakeRatio);
   const y=level+.8-(1-t)**2*(3.5+4*exposure);
   pos[i+1]=y;
   changed++;
  }
 }
 if(!changed)throw Error('未找到可调整的湖岸');
 let sample,cut,sites;
 const audit=auditPolarShore({...source,pos},false,(grid,h,waterY,water)=>{
  cut=water;
  sites=shoreSamples(grid,h,waterY,source.town);
  sample=(x,z)=>{
   const q=Math.hypot(x,z)/edge(Math.atan2(z,x));
   if(q<terrain.lakeRatio-1/rings||q>.925+1/rings)return null;
   const y=heightAt(grid,x,z,h);
   return Number.isFinite(y)?Math.hypot(x,R+y,z)-R:null;
  };
 });
 if(audit.town.outside)throw Error('湖岸超出地块');
 const ring=audit.town.ring;
 const growth=constrain(ring,bankGrowth(ring,sites,3));
 const bank=new T.Group();
 bank.name='morris-living-bank';
 addBankMesh(T,bank,ring,level);
 const water=new T.BufferGeometry();
 water.setAttribute('position',new T.Float32BufferAttribute(cut.positions,3));
 water.setIndex(new T.BufferAttribute(cut.indices,1));
 water.translate(0,-level,0);water.computeVertexNormals();water.computeBoundingSphere();
 const local=water.clone().scale(1/source.town.scale,1/source.town.scale,1/source.town.scale);
 local.computeBoundingSphere();
 const next=ground.geometry.clone();
 next.attributes.position.array.set(pos);
 const color=next.attributes.color,tint=new T.Color();
 for(let i=0;i<color.count;i++){
  const h=pos[i*3+1]-level;
  if(h<-.4||h>.81||!terrain.bankFree(pos[3*i],pos[3*i+2]))continue;
  tint.setHex(0xb79e70).lerp(new T.Color(0x82954b),T.MathUtils.smoothstep(h,.12,.8));
  color.setXYZ(i,tint.r,tint.g,tint.b);
 }
 next.computeVertexNormals();next.computeBoundingSphere();
 const stage=town.stage;
 ground.geometry.copy(next);
 landscape.water.geometry.copy(water);
 stage.water.geometry.copy(local);
 stage.shadowCatcher.geometry.copy(local);
 terrain.bankElevation=sample;
 root.add(bank);
 return {active:true,changed,level,waterFaces:audit.waterFaces,points:audit.shorePoints-1,
  columns:audit.town.columns,error:audit.maxError,growth};
}
