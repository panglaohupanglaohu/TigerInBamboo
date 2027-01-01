export {parisRoutes} from '../terrain/parisRoutes.js';
export {seasons} from '../life/seasons.js';
export {plantMesh} from '../life/plantMesh.js';
import {parisPlans} from './parisPlan.js';
export {parisPlans,spokes} from './parisPlan.js';
export {lanternLight} from './lanternLight.js';
import {World} from '../core/world.js';
import {buildCellIndex} from '../core/spatial.js';
import {WorldMesh} from '../world/worldmesh.js';
import {installTerraces} from './terraces.js';
import {harbours} from './harbourStyle.js';
import {parcelGrid,gridKind} from './parcelGrid.js';
import {applyRecipe} from './applyRecipe.js';

// Shared mixed grid, measured in metres. Only the bespoke polar layouts
// have their own coordinate systems. Never scale a city by its occupied bounds.
const mixed=1.36,storey=1.16;
export const districts={
 ...Object.fromEntries(Object.keys(parisPlans).map(id=>[id,["paris",mixed]])),
 'back-left':['carcassonne',1.21], 'back-right':['karlsruhe',.96],
 'front-left':['bohemia',mixed,{scale:1.46}],
 'front-right':['edinburgh',mixed,{radius:7,pitch:.97,scale:1.9}],
 'bay-1':['jiangnan',mixed,{pitch:.56,scale:.64,plots:[[-2.9,-2.4],[2.95,-2.95],[-2.9,3],[2.95,2.43]]}],
 'bay-2':['north',mixed,{plots:[[0,0]],pitch:1.05}]
};
export function district(id){
 const [style,S,plan]=districts[id],recipe=style==='paris'?id:style==='jiangnan'?'venice':style==='north'?'morris':style;
 const grid=parcelGrid(gridKind(recipe)),world=new World(grid),index=buildCellIndex(grid);
 installTerraces(world);
 world.pinCityLots=true;world.relaxedLand=true;world.softTops=true;
 world.palette=harbours[style];world.recipe=recipe;
 world.finishes=new Map();
 world.finishAt=(cell,level)=>world.finishes.get(cell.id+':'+level);
 // Choose lot IDs in the authored plan, then bend their shared edges.
 function generate(){
   if(!grid.adjust)return populate();
   const amount=grid.relaxation.strength;
   grid.adjust(0);
   try{return populate();}finally{grid.adjust(amount);}
 }
 function populate(){
   world.finishes.clear();world.decks.clear();
   if(style==='paris'){
     world.reset();
     for(const c of world.cells){
       world.fill(c,c.lot);
       world.color[c.id]=(Math.floor(c.id/4)*7)%15;
     }
     return;
   }
   applyRecipe(world,recipe,11,plan);
   if(style==='north'||style==='jiangnan'){
     // Keep bridges open while adding a storey to brick warehouses.
     for(const c of world.cells){
       const h=world.top(c);
       if(style==='jiangnan'&&h>3)world.fill(c,3);
       if(style==='north'&&h>=3)world.setSolid(c,Math.min(7,h+1),true);
     }
     if(style==='jiangnan'){
       const towers=[];
       for(const c of world.cells.filter(c=>c.n>=4&&world.top(c)===3&&world.isBuilt(c,2)).sort((a,b)=>b.n-a.n)){
         if(towers.some(t=>Math.hypot(t.cx-c.cx,t.cz-c.cz)<3.8))continue;
         world.fill(c,towers.length===0?5:4);
         towers.push(c);
         if(towers.length===4)break;
       }
     }
   }
 }
 generate();
 const L=storey/S;
 const wm=new WorldMesh(world,{levelHeight:.5});
 return {style,world,grid,index,S,L,wm,generate,name:parisPlans[id]?.[2]??world.palette.name};
}
export {packCity,unpackCity,cityKey} from './citySave.js';
export {WorldMesh as CityWorldMesh,installTerraces};
export {buildSettlementLand} from '../terrain/WFCLandBuilder.js';
export {sharedRelax} from '../core/sharedRelax.js';
export {relaxSettlement} from '../terrain/WFCLandBuilder.js';
export {restorePlan} from './gamePlan.js';
export {editColumn} from './editColumn.js';
export {wallEdge,editTarget} from '../world/editFace.js';
export {harbours,mountStyles} from './harbourStyle.js';
export {placePlan,readPlan} from './placePlan.js';
