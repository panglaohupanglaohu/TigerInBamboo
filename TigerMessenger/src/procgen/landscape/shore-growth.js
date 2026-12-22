import {growEdges} from './succession.js';
import {collapse} from './collapse.js';
import {runoff} from './runoff.js';


// Sample the same welded surface as the water cut. Flux is a relative
// proxy under uniform rainfall, not measured soil moisture.
export function shoreSamples(grid,h,level,town){
 const {flux}=runoff(grid,h);
 // Bank plants occupy mesh vertices, independently of lake-only construction rights.
 const sites=[];
 for(let i=0;i<h.length;i++){
  const x=grid.vx[i],z=grid.vz[i],y=h[i];
  if(y<=level||grid.boundary[i]||!grid.neighbors[i].length)continue;
  const c=town.index.cellAt(x/town.scale,z/town.scale);
  if(!c||town.world.solid[c.id]||!town.bankFree?.(x,z))continue;
  let slope=0;
  for(const j of grid.neighbors[i]){
   if(h[j]<level)continue;
   slope=Math.max(slope,Math.abs(h[j]-y)/Math.max(.001,Math.hypot(grid.vx[j]-x,grid.vz[j]-z)));
  }
  sites.push({i,x,z,y,slope,flux:flux[i],plot:c.id,edges:Array.from(grid.neighbors[i])});
 }
 return sites;
}

export function bankGrowth(ring,samples,rounds){
 const plots=new Set(ring.polygons.filter(p=>!p.occupied).map(p=>p.id));
 const sites=samples.filter(s=>plots.has(s.plot));
 if(!sites.length)throw Error('岸带内没有避开道路和保护区的陆地采样点');
 const ids=new Map(sites.map((s,i)=>[s.i,i]));
 const neighbors=sites.map(s=>s.edges.map(j=>ids.get(j)).filter(Number.isInteger));
 const eligible=sites.map(s=>Number(s.slope<=.55&&Number.isFinite(s.flux)));
 const seed=sites.map((s,i)=>Number(eligible[i]&&((Math.imul(s.i,2654435761)>>>0)%19<Math.min(12,4+s.flux))));
 const alive=growEdges(neighbors,seed,eligible,rounds);
 ring.plants=sites.map(({x,y,z,flux,i})=>({x,y,z,flux,i}));
 return {neighbors,eligible,seed,alive};
}

export function constrain(ring,{neighbors,eligible,seed,alive}){
 // Reserve a shrub/grass interval between trunks and keep trunks off locked edges.
 const domains=eligible.map((v,i)=>!v?['locked']:alive[i]?['tree','shrub']:['grass']);
 const all=['locked','grass','tree','shrub'];
 const result=collapse({neighbors,domains,allowed:{locked:['locked','grass','shrub'],grass:all,tree:['grass','shrub'],shrub:all},seed:17});
 if(!result.ok)throw Error('岸带邻接冲突 '+result.reason);
 const stats={eligible:0,seeds:0,tree:0,shrub:0,grass:0,locked:0};
 ring.plants.forEach((p,i)=>{
  p.cover=result.values[i];stats[p.cover]++;stats.eligible+=eligible[i];stats.seeds+=seed[i];
 });
 ring.growth=stats;
 return stats;
}
