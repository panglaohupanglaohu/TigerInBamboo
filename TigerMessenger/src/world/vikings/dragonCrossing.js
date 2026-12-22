import {Vector3 as V} from 'three';
import {officialOceanLevelAt,OFFICIAL_OCEAN_SEA_LEVEL} from '../waterV8/officialOcean.js';
import {wingSlot} from './dragonRoutes.js';

// Weld the six faces of a cube before projecting them onto the ocean.
// Connected components prevent a nearby but isolated bay becoming a waypoint.
export function buildSeaGraph(index,water,n=22){
 const r=index.radius,grid=new Map(),nodes=[];
 const dry=p=>Math.abs(officialOceanLevelAt(p)-OFFICIAL_OCEAN_SEA_LEVEL)>.01||index.obstacle(p);
 const wet=p=>{const s=water.surfaceLoose(p);return s&&Math.max(s.ground,s.seabed)<s.water-.15;};
 function node(x,y,z){
  const key=(x+50)*10000+(y+50)*100+z+50;
  if(grid.has(key))return grid.get(key);
  const p=new V(x,y,z).normalize();
  grid.set(key,null);
  if(dry(p))return null;
  const a=new V(0,1,0).cross(p);
  if(a.lengthSq()<.0001)a.set(1,0,0);
  a.normalize();
  for(let i=0;i<8;i++){
   if(dry(p.clone().addScaledVector(a,6/r).normalize()))return null;
   a.applyAxisAngle(p,Math.PI/4);
  }
  if(!wet(p))return null;
  const v={p,edges:[]};grid.set(key,v);nodes.push(v);return v;
 }
 for(let f=0;f<3;f++)for(const d of [-n,n]){
  const face=[];
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
   const v=f===0?node(d,i,j):f===1?node(i,d,j):node(i,j,d);
   const k=face.length,w=2*n+1;face.push(v);
   if(!v)continue;
   for(const u of [j>-n&&face[k-1],face[k-w],j>-n&&face[k-w-1],j<n&&face[k-w+1]]){
    if(!u||u===v)continue;
    const len=r*v.p.angleTo(u.p);
    v.edges.push({to:u,len});u.edges.push({to:v,len});
   }
  }
 }
 let sea=[];
 for(const v of nodes)if(!v.seen){
  const q=[v];v.seen=true;
  for(const u of q)for(const {to} of u.edges)if(!to.seen){to.seen=true;q.push(to);}
  if(q.length>sea.length)sea=q;
 }
 function trace(sites){
  const path=[],stops=[];
  for(const site of sites){
   let best=Infinity,goal;
   for(const v of sea){
    const score=v.p.distanceTo(site.dir)*r;
    if(score<best&&path.every(u=>u.p.distanceTo(v.p)*r>36)){goal=v;best=score;}
   }
   if(!goal)return null;
   if(path.length){
    const start=path.at(-1),open=new Set([start]),cost=new Map([[start,0]]),prev=new Map();
    const blocked=new Set(path.slice(0,-1));
    while(open.size){
     let u,min=Infinity;
     for(const v of open){
      const h=cost.get(v)+v.p.distanceTo(goal.p)*r;
      if(h<min){min=h;u=v;}
     }
     if(u===goal)break;
     open.delete(u);
     for(const {to,len} of u.edges){
      if(blocked.has(to))continue;
      const before=prev.get(u)??path.at(-2);
      const turn=before?1-u.p.clone().sub(before.p).normalize().dot(to.p.clone().sub(u.p).normalize()):0;
      if(turn>1.25)continue;
      const g=cost.get(u)+len+turn*28;
      if(g>=(cost.get(to)??Infinity))continue;
      cost.set(to,g);prev.set(to,u);open.add(to);
     }
    }
    if(!prev.has(goal))return null;
    const back=[];for(let v=goal;v!==start;v=prev.get(v))back.push(v);
    path.push(...back.reverse());
   }else path.push(goal);
   stops.push({id:site.id,label:site.label,p:goal.p,offset:Math.round(goal.p.angleTo(site.dir)*r)});
  }
  return {path:path.map(v=>v.p),stops};
 }
 return {trace,wet,dry,size:sea.length,r,index};
}

// All ranks sample the same arclength table, including across a regional boundary.
export function crossing(graph,sites){
 const trace=graph.trace(sites);
 if(!trace)return null;
 const {r,index}=graph;
 let pts=trace.path;
 for(let pass=0;pass<3;pass++){
  const smooth=[pts[0]];
  for(let i=1;i<pts.length;i++)for(const t of [.25,.75])smooth.push(pts[i-1].clone().lerp(pts[i],t).normalize());
  smooth.push(pts.at(-1));pts=smooth;
 }
 const length=[0];
 for(let i=1;i<pts.length;i++)length.push(length[i-1]+r*pts[i-1].angleTo(pts[i]));
 function centre(s){
  let lo=0,hi=pts.length-1;
  while(hi-lo>1){const m=(hi+lo)>>1;if(length[m]<s)lo=m;else hi=m;}
  return pts[lo].clone().lerp(pts[hi],(s-length[lo])/(length[hi]-length[lo])).normalize();
 }
 const run=Math.floor(length.at(-1)-26);
 if(run<30)return null;
 function point(x,z){
  const s=Math.max(0,Math.min(length.at(-1),z+25));
  const p=centre(s);
  if(!x)return p;
  const side=centre(s+7).sub(centre(s-7)).cross(p).normalize();
  return p.addScaledVector(side,x/r).normalize();
 }
 const stops=trace.stops.map(({p,...v})=>{
  let k=0;
  for(let j=1;j<pts.length;j++)if(pts[j].distanceToSquared(p)<pts[k].distanceToSquared(p))k=j;
  return {...v,at:Math.max(0,Math.min(run,Math.round(length[k]-25)))};
 });
 // Measure the swept width over the full length of the formation.
 // Limit the inner wing on tight bends, then anticipate narrowing gradually.
 const widths=new Float32Array(run*2+1).fill(19.04);
 for(let j=-50;j<=run*2+1;j++){
  const z=j/2;
  let width=0;
  const bend=point(0,z).sub(point(0,z-3)).angleTo(point(0,z+3).sub(point(0,z)));
  const limit=Math.max(2,Math.min(20,1.7/Math.max(.01,bend)));
  for(let x=0;x<=limit;x++){
   const left=point(-x,z),right=point(x,z);
   if(graph.dry(left)||graph.dry(right))break;
   width=x;
  }
  if(width<2)return null;
  for(let k=Math.max(0,j-1);k<=Math.min(run*2,j+50);k++)widths[k]=Math.min(widths[k],width);
 }
 for(let k=1;k<widths.length;k++)widths[k]=Math.min(widths[k],widths[k-1]+.16);
 for(let k=widths.length-2;k>=0;k--)widths[k]=Math.min(widths[k],widths[k+1]+.16);
 const wingAt=z=>{
  const n=Math.max(0,Math.min(run,z))*2,i=Math.floor(n);
  return widths[i]+(widths[Math.ceil(n)]-widths[i])*(n-i);
 };
 const slot=(i,z=0,back=0)=>wingSlot(i,wingAt(z),back);
 for(let j=0;j<=run*2;j++){
  const z=j/2;
  for(const back of [0,1])for(let i=0;i<18;i++){
   const [x,d]=slot(i,z,back),p=point(x,z+d);
   if(graph.dry(p)||j%12===0&&!graph.wet(p))return null;
  }
 }
 return Object.assign(point,{stops,run,compact:false,blocked:index.obstacle,slot,wingAt});
}

export function seaJourney(targets,index,water){
 const sites=['apostles','old-port','citadel','bookshop'].map(id=>targets.find(t=>t.id===id));
 if(sites.some(s=>!s?.dir))return null;
 for(const resolution of [22,26,30]){
  const course=crossing(buildSeaGraph(index,water,resolution),sites);
  if(course&&course.stops.every((s,i)=>!i||s.at>course.stops[i-1].at))return course;
 }
 return null;
}
