import {WFCLandBuilder} from '../terrain/WFCLandBuilder.js';
import {fortress} from './carcassonne.js';
import {karlsruhe} from './karlsruhe.js';
import {bohemianTown} from './bohemianTown.js';
import {WFCBuildingBuilder} from './WFCBuildingBuilder.js';
import {seedMorrisQuays} from './morrisQuays.js';

export function applyRecipe(world,recipe,seed,plan={}){
 const grid=world.grid;
 world.reset();
 if(recipe==='carcassonne'){fortress(world,seed);return seed;}
 if(recipe==='karlsruhe'){karlsruhe(world,seed);return seed;}
 if(recipe==='bohemia'){bohemianTown(world,seed,plan.scale);return seed;}
 const lagoon=recipe==='venice',ridge=recipe==='edinburgh';
 const plots=plan.plots??(ridge?[[0,0]]:lagoon?[[-4.5,-3.8],[4.6,-4.6],[-4.5,4.7],[4.6,3.8]]:recipe==='apostles'?[[-6,1],[0,-3],[6,1]]:recipe==='oldCity'?[[0,0]]:[[-5.5,0],[5.5,0]]);
 if(recipe==='morris'&&seed===11&&!plan.plots){
   const result=seedMorrisQuays(world,c=>Math.hypot(c.cx,c.cz)<15);
   if(!result.count)throw Error('当前网格容不下连通双院，请切换到四边形编辑网格');
   seed=result.seed;
 }else{
   const apostles=recipe==='apostles';
   if(apostles)WFCLandBuilder(world,{plan:'apostles',seed,height:7,rivers:1,beach:1,passes:7});
   const {columns}=WFCBuildingBuilder({recipe,seed,plots,grid,radius:plan.radius,pitch:plan.pitch,allowed:cell=>{
     let {cx:x,cz:z}=cell;
     if(apostles){
       return world.ground(cell)>=2&&!world.river[cell.id]&&cell.edgeNeighbors.every(i=>i>=0&&!world.river[i]&&world.ground(world.cells[i])>0);
     }
     if(!lagoon)return true;
     x/=plan.scale??1;z/=plan.scale??1;
     const phase=(seed-11)*.041;
     const canal=x-1.36*Math.sin(z*.53+phase);
     const branch=z+.62*Math.sin(x*.65-phase);
     return Math.abs(canal)>1.02&&Math.abs(branch)>.68;
   }});
   const campanili=new Map();
   for(const {cell,level,gate,color} of columns){
     if(ridge){
       const {cx:x,cz:z}=cell;
       const lane=z-.31*Math.sin(.8*x);
       const drop=Math.floor(Math.max(0,Math.abs(lane)-1.7)/1.24);
       const rise=Math.max(1,4-Math.floor((x/(plan.scale??1)+6)/4.3)-drop);
       world.fill(cell,rise,{rock:true});
       const close=Math.abs(Math.sin((x+.17*lane)*1.26+seed*.09))<.30;
       const road=Math.abs(lane)<.71||close&&Math.abs(lane)<3.5||(plan.radius>4&&(Math.abs(Math.abs(lane)-4.6)<.5||close));
       if(road){
         world.fill(cell,rise-1,{rock:true});
         world.setSolid(cell,rise,true);
         if(rise>1)world.decks?.set(cell.id+':'+rise,'street');
         continue;
       }
       if(level===1||gate)continue;
       const floors=level+(Math.abs(lane)<2.1?1:0);
       for(let h=1;h<=floors;h++)world.setSolid(cell,rise+h,true);
       world.color[cell.id]=color;
       continue;
     }
     const base=apostles?world.ground(cell):recipe==='oldCity'?Math.max(0,Math.floor((5-cell.cz)/2.6)):0;
     world.fill(cell,base,{rock:true});
     if(base&&level===1&&!gate)continue;
     let height=level;
     if(lagoon){
       const x=cell.cx/(plan.scale??1),z=cell.cz/(plan.scale??1),phase=(seed-11)*.041;
       const bank=Math.abs(x-1.36*Math.sin(z*.53+phase));
       const side=Math.abs(z+.62*Math.sin(x*.65-phase));
       if(level===4){
         height=x*z>0?4:3;
         if(height===4&&!campanili.has(Math.sign(x)))campanili.set(Math.sign(x),cell);
       }
       if(level===3&&Math.sin(x*1.3+z*.76+phase)>.76)height=2;
       if(level===1&&!gate&&(bank<1.68||side<1.03)&&Math.sin(z*1.4+x*.85)>.05)height=2;
     }
     for(let i=1;i<=(gate?3:height);i++)if(!gate||i!==2)world.setSolid(cell,base+i,true);
     world.color[cell.id]=color;
   }
   if(apostles){
     // Each settlement gets a lookout at its highest occupied plot.
     for(const [x,z] of plots){
       const high=columns.filter(({cell:c,level})=>level>1&&Math.hypot(c.cx-x,c.cz-z)<3)
        .sort((a,b)=>world.ground(b.cell)-world.ground(a.cell)||b.level-a.level)[0]?.cell;
       if(high)for(let h=world.top(high)+1;h<=world.ground(high)+5;h++)world.setSolid(high,h,true);
     }
     world.riverFlow.version=world.version;
   }
   for(const [side,c] of campanili){
     for(let h=5;h<=(side<0?7:6);h++)world.setSolid(c,h,true);
   }
 }
 return seed;
}
