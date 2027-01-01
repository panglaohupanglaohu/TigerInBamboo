import {GRIDS,PARIS_GRIDS} from '../core/builderGrids.js';
import {PURE_GRIDS} from '../core/grid-kinds-c08.js';
import {sprinkleGems} from '../core/grid-gems-c06.js';
import {sharedRelax} from '../core/sharedRelax.js';
import {decorateCells,buildCellIndex} from '../core/spatial.js';
import {World} from '../core/world.js';
import {WorldMesh} from '../world/worldmesh.js';
import {encodeWorkshop as encodeWorld,decodeWorkshop as decodeWorld} from './workshopFinishes.js';

export function restorePlan(plan){
 const kind=({...GRIDS,...PARIS_GRIDS,...PURE_GRIDS})[plan.gridKind];
 if(plan.v!==1||!kind?.build||!Number.isFinite(plan.strength)||plan.strength<0||plan.strength>1)throw Error('不支持此方案');
 const base=kind.build();
 const grid=decorateCells(plan.gems?sprinkleGems(base,{count:Math.min(12,plan.gems),seed:plan.seed}):base);
 sharedRelax(grid)(plan.strength);
 const world=new World(grid),index=buildCellIndex(grid);
 function generate(){
   const scene=decodeWorld(plan.code,world);
   if(plan.style?.harbour)world.palette={...plan.style,colors:world.palette.colors};
   world.season=world.saveMeta?.state?.season??'summer';
   world.softTops=plan.softTops??(scene==='terrain');
   world.relaxedLand=plan.relaxedLand??(scene==='terrain');
   world.decks=new Map(plan.decks);
   world.deckAt=(c,h)=>c&&world.decks.get(c.id+':'+h);
   return scene;
 }
 const scene=generate(),wm=new WorldMesh(world,{levelHeight:.5});
 const pack=()=>({...plan,code:encodeWorld(world,scene,{palette:true,state:world.saveMeta?.state}),decks:Array.from(world.decks)});
 return {world,index,grid,wm,generate,pack,S:1.5,L:.5,style:'builder',name:scene==='terrain'?'我的地形':'我的建筑'};
}
