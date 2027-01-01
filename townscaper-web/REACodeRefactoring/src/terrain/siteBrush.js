import {MAX_LEVEL} from '../core/world.js';
import {makeRng} from '../core/noise.js';
import {plantable} from '../life/WFCPlantBuilder.js';
import {riverFlowChains} from '../world/save.js';

function open(w,c){
 return !w.parisSite?.cells[c.id].locked&&w.top(c)===w.ground(c)&&!w.splicedHouses?.has(c.id)&&
   !w.footprintSplicesC09?.cells?.has(c.id)&&!w.decks?.has(c.id+':'+w.top(c));
}

// Graph distance follows the shared parcel edges, including mixed grids.
export function footprint(w,centre,radius){
 const rings=new Map([[centre,0]]);
 for(const [c,d] of rings)if(d<radius)for(const i of c.edgeNeighbors){
   const n=w.cells[i];
   if(n&&!rings.has(n))rings.set(n,d+1);
 }
 return rings;
}

function plant(w,c,mode,seed,erase,grow){
 if(erase){
   if(!w.plants?.[c.id])return false;
   w.plants[c.id]=0;return true;
 }
 if(!plantable(w,c))return false;
 const old=w.plants?.[c.id]??0;
 const rng=makeRng(seed+7919*c.id);
 const kind=mode==='mixed'?[1,2,3,4][Math.floor(4*rng())]:{pine:1,shrub:2,fir:3,pair:4}[mode];
 if(!kind)return false;
 const code=kind+8*Math.floor(rng()*32);
 if(old&&(mode==='mixed'||(old&7)===kind)){
   if(!grow||(old>>8)>=7)return false;
   w.plants[c.id]=old+256;
   return true;
 }
 w.plants??=new Uint16Array(w.cells.length);
 w.plants[c.id]=code;
 return true;
}

export function brushAt(w,centre,brush,stroke){
 const {mode,radius,seed,erase,plants}=brush;
 if(!centre||stroke.last===centre.id)return false;
 stroke.last=centre.id;
 if(!plants&&!open(w,centre))return false;
 const original=i=>32-Math.clz32(stroke.snap.rock[i]);
 const base=original(centre.id);
 if(!plants&&mode==='river'){
   if(!base)return false;
   stroke.bed=Math.min(stroke.bed??MAX_LEVEL,Math.max(1,base-1));
 }
 let changed=false;
 for(const [c,d] of footprint(w,centre,radius)){
   const i=c.id;
   // Use the strongest overlapping ring against the original terrain.
   // Dragging a broad brush must not stack multiple lifts on one cell.
   stroke.rings??=new Map();
   if(stroke.edits.has(i)&&(plants||stroke.rings.get(i)<=d))continue;
   if(plants){
     if(d&&!erase&&mode!=='shrub'&&makeRng(seed+i*19)()*100>=brush.density)continue;
     if(!plant(w,c,mode,seed,erase,!d))continue;
   }else{
     if(!open(w,c))continue;
     const h=w.ground(c);
     let next=h,river=0;
     if(mode==='remove'){
       // Drain a painted channel before cutting into its bed.
       if(!w.river[i])next=Math.max(0,h-1);
       if(w.plants?.[i]&&next<1)continue;
     }else if(mode==='river'){
       if(!h)continue;
       river=1;
       // A dragged channel never climbs above the preceding river bed.

       next=Math.min(stroke.bed,h);
     }else if(mode==='beach')next=1;
     else if(mode==='grass')next=Math.max(2,original(i));
     else if(mode==='cliff')next=Math.min(MAX_LEVEL,base+3);
     else if(mode==='smooth'){
       const adj=Array.from(c.edgeNeighbors).filter(j=>j>=0);
       if(!adj.length)continue;
       next=Math.round((original(i)+adj.reduce((sum,j)=>sum+original(j),0)/adj.length)/2);
       if(!h||w.river[i])continue;
       next=Math.max(1,next);
     }else{
       const delta=Math.max(1,Math.min(3,radius+1-d));
       next=mode==='lower'?Math.max(0,original(i)-delta):Math.min(MAX_LEVEL,original(i)+delta);
     }
     if(next===h&&river===w.river[i])continue;
     w.fill(c,next,{rock:true});w.river[i]=river;
     if(w.plants&&(next===0||river))w.plants[i]=0;
   }
   stroke.rings.set(i,d);stroke.edits.add(i);changed=true;
 }
 if(changed){
   w.touch();
   if(plants&&stroke.flow)w.riverFlow={...stroke.flow,version:w.version};
   if(!plants){w.softTops=true;w.relaxedLand=true;}
 }
 return changed;
}

// Reconnect water towards the lowest reachable outlet. A breadth-first
// wave from the coast prevents loops even on a perfectly flat river bed.
export function drain(w){
 const flowTo=new Int32Array(w.cells.length).fill(-1),queue=[];
 for(const c of w.cells)if(w.river[c.id]){
   const sea=c.edgeNeighbors.find(i=>i>=0&&!w.ground(w.cells[i]));
   if(sea!==undefined){flowTo[c.id]=sea;queue.push(c);}
 }
 for(const c of queue)for(const i of c.edgeNeighbors){
   if(i<0||!w.river[i]||flowTo[i]>=0||w.ground(w.cells[i])<w.ground(c))continue;
   flowTo[i]=c.id;queue.push(w.cells[i]);
 }
 w.riverFlow={...riverFlowChains(w,flowTo),flowTo,version:w.version};
}
