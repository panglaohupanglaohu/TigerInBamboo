import {districts} from '../terrain/WFCLandBuilder.js';
import {WFCBuildingBuilder,recipes} from './WFCBuildingBuilder.js';
import {MAX_LEVEL} from '../core/world.js';

// Resolve lots on the existing terrain. Reserve the river banks and ridgelines.
export function settleLand(w,recipe,seed,allowQuays=false,shipyard=false){
 const flow=w.riverFlow?.version===w.version?w.riverFlow:null;
 const allowed=c=>{
   if(w.parisSite?.cells[c.id].locked)return false;
   const g=w.ground(c);
   if(allowQuays&&!g&&w.top(c)===1&&!w.river[c.id]&&!w.decks?.has(c.id+':1'))return true;
   return g>=2&&g<=MAX_LEVEL-2&&w.top(c)===g&&!w.river[c.id]&&
     !w.splicedHouses?.has(c.id)&&c.edgeNeighbors.every(i=>i>=0&&!w.river[i]&&Math.abs(w.ground(w.cells[i])-g)<=1);
 };
 const land=w.cells.filter(allowed);
 const plots=[];
 const radius=.73*Math.max(...w.cells.map(c=>Math.hypot(c.cx,c.cz)));
 const yards=[[-.62,-.33],[.04,-.39],[.61,-.36]].map(([x,z])=>[x*radius,z*radius]);
 for(const [x,z] of shipyard?yards:recipe==='apostles'?districts.map(([,x,z])=>[radius*x,radius*z]):recipe==='morris'?[[-5,0],[5,0]]:[[0,0]]){
   const cost=c=>Math.hypot(c.cx-x,c.cz-z)+(w.plants?.[c.id]?1:0);
   const site=land.filter(c=>plots.every(([a,b])=>Math.hypot(c.cx-a,c.cz-b)>4)).sort((a,b)=>cost(a)-cost(b))[0];
   if(site)plots.push([site.cx,site.cz]);
 }
 const solve=centres=>WFCBuildingBuilder({recipe,seed,plots:centres,grid:w.grid,allowed}).columns.filter(c=>c.level>1||c.gate);
 let columns=plots.length?solve(plots):[];
 // A quay ring can miss the remaining lots even when its centre is vacant.
 if(!shipyard&&recipe==='morris'&&land.length&&columns.length<6){
   const pitch=recipes.morris.pitch, used=new Set(columns.map(p=>p.cell.id));
   for(const site of land){
     if(used.has(site.id))continue;
     // Align the north tower (q=0, r=-2) with an actual vacant lot.
     const extra=solve([[site.cx,site.cz+3*pitch]]);
     for(const col of extra)if(!used.has(col.cell.id)){columns.push(col);used.add(col.cell.id);}
     if(columns.length>=6)break;
   }
 }
 let count=0;
 for(const {cell:c,level,gate,color} of columns){

   const g=w.ground(c),height=Math.min(MAX_LEVEL-g,shipyard?2:gate?3:level);
   for(let i=1;i<=height;i++)if(shipyard||!gate||i!==2||height===2)w.setSolid(c,g+i,true);
   w.color[c.id]=color;
   if(w.plants)w.plants[c.id]=0;
   count++;
 }
 if(!count)throw Error('没有可用缓坡，试试其他建筑布局或更平缓的地形');
 if(flow)flow.version=w.version;
 return count;
}
