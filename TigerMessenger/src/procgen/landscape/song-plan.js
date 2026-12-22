// The grid is in local landing coordinates. Only deckPlots can authorize a connected edit.
import {solveWFC} from '../../vendor/townscaper-rea-refactoring/src/core/wfc.js';
import {deckPlots,neighbors,MAX_FLOORS} from './bays.js';

export const schemes={kiosk:'单亭',hall:'连廊',bend:'转角回廊',court:'围合庭院',tower:'多层楼阁',water:'临水水榭',town:'水街小镇'};
const key=(x,z)=>x+','+z;
const tile=(id,height,weight)=>({id,height,weight,edges:Array(4).fill(height)});
const tiles=[tile('pool',-1,3),tile('walk',0,2),tile('hall',1,8),tile('loft',2,3),
 tile('tower',3,1.6),tile('high',4,.65),tile('five',5,.2),tile('six',6,.1)];
const match=(a,b)=>a===-1||b===-1?Math.max(a,b)<=1:
 a>=3&&b>=3?false:Math.min(a,b)<=1||Math.abs(a-b)<=1;

// A brief specifies spatial requirements. The solver chooses the remaining
// occupied bays and heights; global checks rule out disconnected islands.
export function solveSong({scheme,seed=1,locks=[]},allowed){
 if(!Object.hasOwn(schemes,scheme)||!Number.isSafeInteger(seed))throw Error('布局或种子无效');
 const fixed=new Map();
 for(const [x,z,h] of locks){
  if(![x,z,h].every(Number.isSafeInteger)||h<0||h>MAX_FLOORS||!allowed(x,z))throw Error('锁定的开间不在可建区');
  fixed.set(key(x,z),[x,z,h]);
 }
 const byHeight=h=>tiles[h+1].id;
 const choices=[1,2,3,4], kind=schemes[scheme];
 const large=scheme==='town',court=scheme==='court'||large;
 const widths=large?[9,7,5]:court?[5,3]:scheme==='kiosk'?[1]:scheme==='hall'?[5,3]:[3];
 let conflict=false;
 for(const width of widths)for(const depth of large?[5,4,3]:court?[4,3]:scheme==='bend'?[3,2]:scheme==='tower'?[2,1]:[1]){
  const half=(width-1)/2;
  const coords=[];
  for(let z=0;z>-depth;z--)for(let x=-half;x<=half;x++){
   if(scheme==='bend'&&z&&x!==(seed%2?1:-1))continue;
   coords.push([x,z]);
  }
  if(coords.some(([x,z])=>!allowed(x,z)))continue;
  const ids=new Map(coords.map(([x,z],i)=>[key(x,z),i]));
  const cells=coords.map(([x,z],id)=>({id,n:4,edgeNeighbors:neighbors.map(([a,b])=>ids.get(key(x+a,z+b))??-1)}));
  for(let attempt=0;attempt<12;attempt++){
   const domains={},pins={};
   const anchor=large?Math.min(2,half-1)*(seed%2?1:-1):0;
   const centerZ=depth===3?-1:-1-((seed+attempt)>>>1)%(depth-2);
   const courtXs=large?[-Math.abs(anchor),Math.abs(anchor)]:[0];
   for(const [i,[x,z]] of coords.entries()){
    let hs=[1];
    if(court){
     const dx=Math.min(...courtXs.map(a=>Math.abs(x-a))),dz=Math.abs(z-centerZ);
     if(!dx&&!dz)hs=[-1]; // open water, never place a deck over the court
     else if(dx<=1&&dz<=1)hs=dx&&dz?[1,2]:[1];
     else hs=large?[-1,0,...choices]:[1,2];
     if(large&&x===0)hs=z===1-depth?[2,3,4]:[0];
     if(large&&Math.abs(x)===half&&z===0)hs=[1,2,3];
     if(!x&&!z&&!large)hs=[1];
    }
    if(scheme==='water')hs=x===0?[1]:x===(seed%2?1:-1)?[0]:[0,1];
    if(scheme==='tower')hs=!x&&!z?[2,3,4,5,6]:[0,1,2];
    if(scheme==='hall'&&Math.abs(x)===half)hs=[1,2];
    domains[i]=hs.map(byHeight);
    const lock=fixed.get(key(x,z));
    if(lock)pins[i]=byHeight(lock[2]);
   }
   const result=solveWFC({cells},{tiles,weighted:true,seed:seed+attempt*977,
    allowed:domains,pins,compatible:match,maxSteps:12000});
   if(!result.ok){conflict=true;continue;}
   const plots=coords.map(([x,z],i)=>[x,z,tiles.find(t=>t.id===result.tiles[i]).height]).filter(p=>p[2]>=0);
   if([...fixed.keys()].some(k=>!ids.has(k))){conflict=true;continue;}
   try{deckPlots(plots);}catch{conflict=true;continue;}
   return {plots,layout:{scheme,seed,locks,steps:result.steps,decisions:result.decisions,backtracks:result.backtracks}};
  }
 }
 throw Error(kind+(conflict?'与锁定开间或通路冲突，请解锁或换种子':'需要更大的连续可建区，已保留原方案'));
}
