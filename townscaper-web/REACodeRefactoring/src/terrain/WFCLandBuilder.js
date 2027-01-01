import {sharedRelax} from '../core/sharedRelax.js';
import {makeRng,valueNoise} from '../core/noise.js';
import {MAX_LEVEL} from '../core/world.js';

import {bindParis,chartScale,siteAt} from './parisSite.js';
export {districts} from './parisSite.js';
const profiles={
   lagoon:(x,z,a,d)=>Math.min(.91-d,Math.hypot(x*1.2,z+.05)-.41),
   citadel:(x,z,a,d)=>.91-Math.hypot(x*.89,z*1.27),
   bookshop:(x,z,a,d)=>.81-Math.hypot(x-.23*Math.sin(z*4),z*.84)-.17*x,
   moss:(x,z,a,d)=>Math.min(.84-d,Math.hypot(x+.16*Math.sin(6*z),z*.62)-.135),
   // Old Harbor: -Z is the castle approach, +Z follows the timber pier
   // towards the berth. The broad central cut keeps the ship lane open.
   port:(x,z)=>{
     const back=Math.min(.93-Math.abs(x+.04),z+.77-.12*x,-.06-z);
     const west=Math.min(x+1,-.58-x,z+.53,.74-z);
     const east=Math.min(.91-x,x-.51,z+.57,.44-z);
     const slip=Math.min(x+.52,-.37-x,.21-z,z+.24);
     const shoal=.32-Math.hypot(x+.73,z+.48);
     return Math.max(back,west,east,slip,shoal);
   },
   swamp:(x,z,a,d)=>.84-d+.19*Math.sin(a*5+.6)+.1*Math.cos(8*a),
   moon:(x,z,a,d)=>Math.min(.96-d,Math.hypot(x-.38,z-.21)-.73),
   gate:(x,z,a,d)=>.94-Math.max(Math.abs(x)*1.25,Math.abs(z))-.11*d,
   crystal:(x,z,a,d)=>.75+.18*Math.cos(a*6)-d
  };

export const landscapes={
 paris:['巴黎 · 六区原岸',11,0,1,4],
 lagoon:['莫西斯 · 环湖浅岸',5,0,1,9],
 citadel:['圣城 · 双峰鞍部',12,1,1,5],
 bookshop:['书店镇 · 坡岸半岛',7,1,2,8],
 moss:['苔庭 · 林间曲池',6,2,1,10],
 port:['旧港 · 修船厂与栈桥',5,0,1,8],
 swamp:['湖沼 · 分汊湿地',5,3,1,9],
 moon:['月湖 · 弦月岬',6,0,2,8],
 gate:['叹息之门 · 夹谷',12,1,1,4],
 crystal:['水晶城 · 星形山脊',10,2,1,6],
 apostles:['十二门徒 · 海蚀崖',11,1,1,4],
 valley:['山川 · 双河谷',10,2,1,7],
 beach:['沙滩 · 月牙湾',6,1,3,6],
 ridge:['群山 · 高原',12,0,1,3]
};
const clamp=(a,x,b)=>Math.max(a,Math.min(b,x));
const low=mask=>31-Math.clz32(mask&-mask);
const high=mask=>31-Math.clz32(mask);
const range=(a,b)=>(2<<b)-(1<<a);

// Each cell has a bit per possible elevation. A slope admits h-1..h+1;
// adjacent cliff provinces inherit the same rule relative to their own base.
function collapse(adj,target,step,land,dist,beach,rng){
 const domains=new Uint16Array(adj.length),queue=[],pending=new Uint8Array(adj.length);
 let removed=0,decisions=0;
 function restrict(i,next){
  if(!next)throw Error('地形约束冲突');
  if(next===domains[i])return;
  removed+=high(domains[i])-low(domains[i])-high(next)+low(next);
  domains[i]=next;
  if(!pending[i]){pending[i]=1;queue.push(i);}
 }
 function propagate(){
  while(queue.length){
   const i=queue.pop();pending[i]=0;
   for(const j of adj[i]){
    const delta=step[j]-step[i];
    const a=Math.max(0,low(domains[i])+delta-1),b=Math.min(MAX_LEVEL,high(domains[i])+delta+1);
    restrict(j,domains[j]&range(a,b));
   }
  }
 }
 const order=[];
 for(let i=0;i<adj.length;i++){
  domains[i]=!land[i]?1:dist[i]<=beach?2:range(1+step[i],MAX_LEVEL);
  if(dist[i]<=beach){queue.push(i);pending[i]=1;}
  else order.push(i);
 }
 propagate();
 // Randomized tie order is stable for a seed. Interval domains stay convex
 // under these difference constraints, including after fixing a singleton.
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(rng()*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
 }
 while(order.length){
  let k=-1,min=Infinity;
  for(let n=order.length-1;n>=0;n--){
   const m=domains[order[n]],width=high(m)-low(m);
   if(!width){order[n]=order.at(-1);order.pop();if(k===order.length)k=n;}
   else if(width<min){min=width;k=n;}
  }
  if(k<0)break;
  const i=order[k],m=domains[i];
  const h=clamp(low(m),Math.round(target[i]+(rng()-.5)*.25),high(m));
  restrict(i,1<<h);decisions++;propagate();
 }
 return {levels:domains.map(low),decisions,removed};
}

export function WFCLandBuilder(world,{seed=7,plan='apostles',height,rivers,beach,passes}={}){
 const [,peak,count,width,smooth]=landscapes[plan];
 height=clamp(4,height??peak,MAX_LEVEL);rivers=clamp(0,rivers??count,3);
 beach=clamp(1,beach??width,4);passes=clamp(0,passes??smooth,12);
 const rng=makeRng(seed),cells=world.cells,n=cells.length;
 const adj=cells.map(c=>Array.from(c.edgeNeighbors).filter(j=>j>=0));
 const radius=Math.max(...cells.map(c=>Math.hypot(c.cx,c.cz)))*.73;
 const paris=plan==="paris"?chartScale(world):0;
 const land=new Uint8Array(n),step=new Uint8Array(n),dist=new Int16Array(n).fill(-1);
 let field=new Float64Array(n);
 const queue=[],angle=rng()*6.28;
 const peaks=Array.from({length:plan==='ridge'?7:4},(_,k)=>{
  const a=angle+k*2.4,r=.15+rng()*.49;
  return [r*Math.cos(a),r*Math.sin(a),.19+rng()*.17];
 });
 for(const c of cells){
  const i=c.id,x=c.cx/radius,z=c.cz/radius;
  const noise=(f,s)=>valueNoise(x*f+11,z*f+19,seed+s)-.5;
  const a=Math.atan2(z,x),d=Math.hypot(x,z);
  if(paris){
    const site=siteAt(c.cx*paris,-c.cz*paris);
    if(site.water||c.edgeNeighbors.includes(-1)){queue.push(i);dist[i]=0;continue;}
    land[i]=1;
    field[i]=Math.max(1,site.height*height/11+(site.locked?0:noise(5,2)*.55));
    continue;
  }
  const coast=profiles[plan]?profiles[plan](x,z,a,d)+.13*noise(3,0)+.07*noise(7,1):.88+.31*noise(2,0)+.12*noise(6,1)-Math.hypot(x,z);
  const bay=plan==='beach'&&Math.hypot(x-.13,z-.81)<.53;
  if(coast<0||bay||c.edgeNeighbors.includes(-1)){queue.push(i);dist[i]=0;continue;}
  land[i]=1;
  let ridge=Math.max(...peaks.map(([u,v,r])=>Math.exp(-((x-u)**2+(z-v)**2)/(r*r))));
  if(plan==='port'){
    // A level shipyard apron with a single bank rising behind the stores.
    const bank=clamp(0,(-z-.28)/.36,1);
    field[i]=z>-.24?1.3:2+(height-2)*bank*(.72+.23*Math.cos(x*5)+.14*noise(3,3));
    continue;
  }
  if(plan==='citadel')ridge=Math.exp(-((Math.abs(x)-.32)**2+z*z)/.12);
  if(plan==='crystal')ridge=.5+.42*Math.cos(a*6)*Math.min(1,d*3);
  if(plan==='gate')ridge=Math.exp(-((Math.abs(x)-.37)**2)/.048);
  const valley=(plan==='valley'||plan==='gate')?Math.min(1,Math.abs(x+.13*Math.sin(5*z))*3):1;
  field[i]=2+valley*(height-2)*clamp(0,.16+.84*ridge+.34*noise(3,2),1);
  if(['apostles','ridge','gate','citadel','crystal'].includes(plan)){
   if(ridge+.18*noise(5,4)>.56)step[i]=Math.floor(height*.38);
  }
 }
 // Multi-source shoreline distance gives an acyclic drainage order.
 for(let k=0;k<queue.length;k++){
  const i=queue[k];
  for(const j of adj[i])if(dist[j]<0){dist[j]=dist[i]+1;queue.push(j);}
 }
 // Detached sea stacks occupy shallow water beyond the main headland.
 // A rock core with a one-level apron has a distinct cliff on every side.
 const stacks=[];
 if(plan==='apostles')for(let k=0;k<16&&stacks.length<4;k++){
  const a=angle+k*2.4,x=radius*1.035*Math.cos(a),z=radius*1.035*Math.sin(a);
  if(stacks.some(([u,v])=>Math.hypot(x-u,z-v)<radius*.39))continue;
  const ring=cells.filter(c=>Math.hypot(c.cx-x,c.cz-z)<radius*.165);
  if(!ring.length||ring.some(c=>land[c.id]||c.edgeNeighbors.some(j=>j<0||land[j])))continue;
  stacks.push([x,z,ring,Math.min(height,4+Math.floor(5*rng()))]);
 }
 const paths=[],mouths=[],flowTo=new Int32Array(n).fill(-1),wet=new Uint8Array(n);
 for(const i of queue){
  if(!land[i])continue;
  if(dist[i]<=beach+1)step[i]=0;
  field[i]=Math.min(height,field[i],Math.max(1,dist[i]-beach+1)+step[i]);
 }
 for(let k=0;k<rivers;k++){
  let start=-1,best=-Infinity;
  for(const i of queue){
   if(dist[i]<4||wet[i])continue;
   const spread=Math.min(radius,...paths.map(([j])=>Math.hypot(cells[j].cx-cells[i].cx,cells[j].cz-cells[i].cz)));
   const score=field[i]+dist[i]*.36+spread*1.6;
   if(score>best){best=score;start=i;}
  }
  if(start<0)break;
  const path=[];let i=start;
  while(land[i]&&!wet[i]){
   path.push(i);wet[i]=1;
   let next=-1,cost=Infinity;
   for(const j of adj[i])if(dist[j]<dist[i]){
    const v=field[j]+rng()*1.7+(wet[j]?3:0);
    if(v<cost){cost=v;next=j;}
   }
   flowTo[i]=next;i=next;
  }
  if(!land[i])mouths.push(i);
  paths.push(path);
 }
 for(const path of paths)for(const i of path){
  step[i]=0;
  field[i]=1+Math.floor((dist[i]-1)*.36);
  for(const j of adj[i])if(land[j]&&!wet[j]){
   step[j]=0;field[j]=Math.min(field[j],field[i]+1);
  }
 }
 // Jacobi relaxation on the already polygon-relaxed shared grid. Neither
 // sea, beaches nor channels move, and cliff lips never average across strata.
 for(let pass=0;pass<passes;pass++){
  const next=field.slice();
  for(const i of queue)if(dist[i]>beach&&!wet[i]){
   let sum=0,w=0;
   for(const j of adj[i])if(step[i]===step[j]){
    const weight=1/Math.hypot(cells[i].cx-cells[j].cx,cells[i].cz-cells[j].cz);
    sum+=weight*field[j];w+=weight;
   }
   if(w)next[i]=field[i]*.52+.48*sum/w;
  }
  field=next;
 }
 const {levels,decisions,removed}=collapse(adj,field,step,land,dist,beach,rng);
 // Lower only: propagate incision through banks so a channel cannot run
 // uphill or leave a one-cell vertical wall cutting through a soft slope.
 const work=[];
 for(const i of queue)if(land[i]){
  levels[i]=Math.min(levels[i],height);
  if(dist[i]<=beach)levels[i]=1;
  if(wet[i])levels[i]=Math.min(levels[i],field[i]);
  work.push(i);
 }
 for(let k=0;k<work.length;k++){
  const i=work[k];
  for(const j of adj[i]){
   const cap=levels[i]+(flowTo[i]===j?0:step[i]===step[j]?1:MAX_LEVEL);
   if(levels[j]>cap){levels[j]=cap;work.push(j);}
  }
 }
 // Off-centre ridges and an eroded shoulder, not a constant-height extrusion.
 for(const [x,z,ring,h] of stacks){
  const a=rng()*6.28,dx=Math.cos(a),dz=Math.sin(a);
  const profile=ring.map(c=>{
   const u=((c.cx-x)*dx+(c.cz-z)*dz)/radius;
   const v=((c.cz-z)*dx-(c.cx-x)*dz)/radius;
   return [c,Math.hypot((u-.018)/.148,(v+.012)/.116)+.11*(valueNoise(c.cx,c.cz,seed)-.5)];
  });
  const min=Math.min(...profile.map(t=>t[1]));
  for(const [c,r] of profile){
   land[c.id]=1;
   levels[c.id]=Math.max(1,Math.round(h*(1-Math.pow(r-min,1.32))));
  }
 }
 world.reset();
 if(paris)bindParis(world);
 world.plants=new Uint16Array(cells.length);
 world.softTops=true;world.relaxedLand=true;world.slopeMask=null;
 world.lakes=world.drainage=world.riverNetwork=world.features=world.thinLedges=null;
 for(const c of cells)if(land[c.id])world.fill(c,levels[c.id],{rock:true});
 world.river.set(wet);world.touch();
 world.riverFlow={flowTo,paths,mouths,version:world.version};
 return {plan,seed,passes,decisions,removed,peak:Math.max(...levels),rivers:paths.length,
  grass:levels.filter((h,i)=>h>1&&!wet[i]).length,sand:levels.filter((h,i)=>h===1&&!wet[i]).length,land:land.reduce((a,b)=>a+b,0)};
}

// A chart around an existing settlement. Locked parcels seed the distance
// field and constrain the first ring to pavement height. Negative values
// are open water or exclusion zones. Only the unbuilt fringe can collapse.
export function buildSettlementLand({cols,rows,mask,seed=73,reach=11}){
 const n=cols*rows,adj=[],dist=new Int16Array(n).fill(-1),queue=[];
 const target=new Float64Array(n),land=new Uint8Array(n),step=new Uint8Array(n);
 for(let i=0;i<n;i++){
  const x=i%cols,z=Math.floor(i/cols),a=adj[i]=[];
  if(x)a.push(i-1);if(x+1<cols)a.push(i+1);
  if(z)a.push(i-cols);if(z+1<rows)a.push(i+cols);
  if(mask[i]>0){dist[i]=0;queue.push(i);}
 }
 for(let k=0;k<queue.length;k++){
  const i=queue[k];
  if(dist[i]>=reach)continue;
  for(const j of adj[i])if(dist[j]<0&&!mask[j]){dist[j]=dist[i]+1;queue.push(j);}
 }
 for(const i of queue){
  const x=i%cols,z=Math.floor(i/cols),d=dist[i];
  const shore=reach*(.36+.67*valueNoise(x*.068,z*.068,seed));
  if(d>shore)continue;
  land[i]=1;
  const crest=valueNoise(x*.041,z*.041,seed+7);
  const ridge=clamp(0,(crest-.33)*2.45,1);
  target[i]=1+Math.min(d,shore-d)*(.045+ridge*ridge*1.38);
 }
 // Open sea and occupied land pin the two edges of the strip.
 const rim=Int16Array.from(dist,(d,i)=>!land[i]||d===0||adj[i].some(j=>!land[j])?0:1);
 const result=collapse(adj,target,step,land,rim,0,makeRng(seed));
 const heights=Float32Array.from(result.levels,(v,i)=>!v?-.78:rim[i]?v:dist[i]===0?1:.33);
 for(let pass=0;pass<5;pass++){
  const prev=heights.slice();
  for(const i of queue)if(rim[i]){
   const mean=adj[i].reduce((s,j)=>s+prev[j],0)/adj[i].length;
   heights[i]=.3*target[i]+.7*mean;
  }
 }
 return {heights,dist,decisions:result.decisions};
}

// Fit a regular settlement chart to its contours before square relaxation.
// Only the free shore moves. Keep the water channel and building apron fixed.
export function relaxSettlement({cols,rows,heights,mask,channels,dist}){
 const verts=Array.from(heights,(h,i)=>{
   let x=i%cols,z=Math.floor(i/cols);
   const pinned=!!mask[i]||dist[i]<2||channels[i]>.1||h<0||!x||!z||x===cols-1||z===rows-1;
   if(!pinned){
     const dx=heights[i+1]-heights[i-1],dz=heights[i+cols]-heights[i-cols];
     const bend=(heights[i+1]+heights[i-1]+heights[i+cols]+heights[i-cols])*.25-h;
     const shift=.21*Math.tanh(bend*3)/(1+Math.hypot(dx,dz));
     x+=dx*shift;z+=dz*shift;
   }
   return {x,z,pinned,id:i};
 });
 const cells=[];
 for(let i=0;i<verts.length-cols;i++){
   if(i%cols===cols-1)continue;
   const pts=[verts[i],verts[i+1],verts[i+cols+1],verts[i+cols]];
   if(!pts.every(p=>p.pinned))cells.push({pts,n:4});
 }
 const report=sharedRelax({verts,cells},{passes:5})(.65);
 return {verts,report};
}
