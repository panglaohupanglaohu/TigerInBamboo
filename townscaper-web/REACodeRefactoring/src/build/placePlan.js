import {restorePlan} from './gamePlan.js';
import {parcelGrid} from './parcelGrid.js';
import {World} from '../core/world.js';
import {buildCellIndex} from '../core/spatial.js';
import {packCity,unpackCity} from './citySave.js';
import {harbours} from './harbourStyle.js';
import {PALETTES} from '../core/palette.js';

export function parcelPlan(world,style){
 return {v:2,layout:world.grid.kind,style,palette:world.palette,code:packCity('draft',world)};
}
export function readPlan(plan){
 if(plan.v!==2)return restorePlan(plan);
 const grid=parcelGrid(plan.layout),world=new World(grid);
 world.palette=plan.palette??harbours[plan.style]??PALETTES.town;
 unpackCity('draft',world,plan.code);
 return {world,index:buildCellIndex(grid)};
}
function extent(cells){
 const xs=cells.map(c=>c.cx),zs=cells.map(c=>c.cz);
 const a=Math.min(...xs),b=Math.max(...xs),d=Math.min(...zs),e=Math.max(...zs);
 return {x:(a+b)/2,z:(d+e)/2,w:b-a+1,h:e-d+1};
}
// Sample inside existing lots only. Never extend a district into an empty
// right-of-way. Keep the district topology and its stable cell identifiers.
export function placePlan(state,plan,{preserveBuildings=false}={}){
 const {world:w,maxLevelAt}=state,{world:src,index}=readPlan(plan);
 const lots=w.cells.filter(c=>w.top(c)&&maxLevelAt(c)>0);
 const used=src.cells.filter(c=>src.top(c));
 if(!used.length||!lots.length)throw Error('方案或城区没有可用地块');
 const a=extent(used),b=extent(lots),scale=Math.max(a.w/b.w,a.h/b.h);
 const styles=new Map(),stamp=Date.now();
 const samples=new Map(),original=w.cells.map(c=>w.ground(c)),heights=original.slice();
 // Like the layered edge smoothing in 1670725072540106755, keep the
 // unselected street, river and protected plots as fixed boundary data.
 for(const c of lots){
   if(preserveBuildings&&(w.plants?.[c.id]||w.top(c)>Math.max(1,w.ground(c))||w.decks?.has(c.id+':1')||w.finishes?.has(c.id+':1')||w.splicedHouses?.has(c.id)))continue;
   const s=index.cellAt(a.x+(c.cx-b.x)*scale,a.z+(c.cz-b.z)*scale);
   if(!s||!src.top(s)||src.river[s.id]||w.river[c.id])continue;
   const g=src.ground(s),floors=src.top(s)>g?src.top(s)-g:w.top(c)-heights[c.id];
   if(floors+1>maxLevelAt(c)&&g)continue;
   samples.set(c.id,s);
   if(g)heights[c.id]=Math.min(g,maxLevelAt(c)-floors);
 }
 // Fixed cliffs may already exceed one level. Constrain both sides
 // of each imported slope without worsening any existing discontinuity.
 const floor=original.slice();
 for(const [id,s] of samples)if(src.ground(s))floor[id]=0;
 for(let pass=0;pass<12;pass++){
   let moved=false;
   for(const [id,s] of samples){
     if(!src.ground(s))continue;
     for(const n of w.cells[id].edgeNeighbors){
       const step=Math.max(1,Math.abs(original[id]-(original[n]??0)));
       const cap=(heights[n]??0)+step,min=(floor[n]??0)-step;
       if(heights[id]>cap){heights[id]=cap;moved=true;}
       if(floor[id]<min){floor[id]=min;moved=true;}
     }
   }
   if(!moved)break;
 }
 let changed=0,skipped=0,houses=0,plants=0;
 for(const c of lots){
   const s=samples.get(c.id);
   if(!s){skipped++;continue;}
   const sourceBase=src.ground(s),id=c.id;
   const building=src.top(s)>sourceBase;
   // Bare terrain lifts existing houses. A building-only stamp follows the
   // existing slope. Keep all unsupported levels, arches and terrace offsets.
   const from=building?src:w,old=building?s:c,offset=from.ground(old);
   const rise=Math.max(floor[id],heights[id]),top=rise+from.top(old)-offset;
   if(top>maxLevelAt(c)){skipped++;continue;}
   // Waterfront layouts encode an open paving slab as a single non-rock
   // level. A planted plot replaces only that slab, never a house or deck.
   const garden=!building&&src.plants?.[s.id]&&rise>0&&rise+2<=maxLevelAt(c)&&
     offset===0&&from.top(old)===1&&!from.decks?.has(id+':1')&&(w.grid.kind==='mixed-v1'||c.lot===1);
   const solid=garden?0:(from.solid[old.id]>>offset)<<rise;
   const finishes=[],decks=[];
   for(let h=offset+1;!garden&&h<=from.top(old);h++){
     const key=old.id+':'+h,k=id+':'+(rise+h-offset);
     let f=from.finishes?.get(key);
     if(building&&from.isBuilt(old,h)){
       const palette=f?.palette??src.palette??PALETTES.town;
       if(!styles.has(palette))styles.set(palette,'style-'+stamp+'-'+styles.size);
       f={palette,id:styles.get(palette),color:f?.color??Math.max(0,src.color[old.id])};
     }
     if(f)finishes.push([k,f]);
     if(from.decks?.has(key))decks.push([k,from.decks.get(key)]);
   }
   for(let h=1;h<=12;h++){w.finishes.delete(id+':'+h);w.decks.delete(id+':'+h);}
   for(const [k,f] of finishes)w.finishes.set(k,f);
   for(const [k,d] of decks)w.decks.set(k,d);
   w.rock[id]=(1<<rise)-1;w.solid[id]=w.rock[id]|solid;
   if(src.plants){
     w.plants??=new Uint16Array(w.cells.length);
     w.plants[id]=(garden||(!building&&top===rise&&rise>0&&rise+2<=maxLevelAt(c)))?src.plants[s.id]:0;
   }else if(building&&w.plants)w.plants[id]=0;
   if(building)w.color[id]=src.color[old.id];
   if(building&&src.top(s)>Math.max(1,sourceBase))houses++;
   if(w.plants?.[id])plants++;
   changed++;
 }
 if(!changed)throw Error('没有匹配的地块，请换一个城区');
 w.touch();
 return preserveBuildings?{changed,skipped,houses,plants}:{changed,skipped};
}
