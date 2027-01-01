import {WFCBuildingBuilder} from './WFCBuildingBuilder.js';
import {harbours} from './harbourStyle.js';

// Upper ward behind the river, two market courts on the lower bank.
export function bohemianTown(world,seed,scale=1){
 const river=x=>.3+.77*Math.sin(x*.58+seed*.022);
 const {columns}=WFCBuildingBuilder({recipe:'bohemia',seed,grid:world.grid,
   pitch:.71*scale,plots:[[-3.6*scale,4*scale],[3.6*scale,4*scale]],allowed:c=>c.cz/scale>river(c.cx/scale)+.56});
 for(const {cell,level,gate,color} of columns){
   world.fill(cell,gate?3:level);
   if(gate)world.setSolid(cell,2,false);
   world.color[cell.id]=color;
 }
 const towers=[[-4.15,-4.55,9],[-4.1,-1.94,7],[3.8,-4.65,8],[3.85,-2.1,7],[.6,-4.5,10]];
 const peaks=new Map();
 for(const [x,z,h] of towers){
   const dist=c=>(c.cx-x*scale)**2+(c.cz-z*scale)**2;
   peaks.set(world.cells.reduce((a,b)=>dist(a)<dist(b)?a:b).id,h);
 }
 for(const c of world.cells){
   const x=c.cx/scale,z=c.cz/scale,v=z-river(x);
   if(Math.abs(x)<.61&&v<1.55&&z>-3.55){
     const step=z< -1.48?3:z<-.65?2:1;
     world.fill(c,step-1,{rock:true});
     world.setSolid(c,step,true);
     if(step>1)world.decks?.set(c.id+':'+step,'street');
     if(z< -1.6&&z> -2.43){
       world.setSolid(c,5,true);
       world.color[c.id]=0;
       world.finishes?.set(c.id+':5',{id:'karlstejn',palette:harbours.karlstejn,color:0});
       world.decks?.set(c.id+':5','terrace');
     }
     continue;
   }
   if(v>-.56||Math.hypot(x/7.3,(z+2.7)/4.7)>1)continue;
   const q=Math.max(Math.abs(x)/4.35,Math.abs(z+3.4)/1.76);
   const rise=q<1.08?3:Math.max(1,3-Math.floor((q-1)*3.6));
   world.fill(c,rise,{rock:true});
   const gate=z>-2.45&&Math.abs(x)<.61;
   const keep=x<-.7&&x>-2.8&&z<-3.75&&z>-5.4;
   const hall=x>1.2&&x<3.6&&z<-3.56&&z>-5.25;
   const rampart=q>.76&&q<1.09;
   const h=peaks.get(c.id)??(keep?9:hall?7:rampart?5:0);
   if(!h)continue;
   const color=keep?7:hall?1:peaks.has(c.id)?4:0;
   world.color[c.id]=color;
   for(let lv=rise+1;lv<=h;lv++){
     if(gate&&lv===rise+1)continue;
     world.setSolid(c,lv,true);
     world.finishes?.set(c.id+':'+lv,{id:'karlstejn',palette:harbours.karlstejn,color});
   }
   if(h===5)world.decks?.set(c.id+':'+h,'terrace');
 }
}
