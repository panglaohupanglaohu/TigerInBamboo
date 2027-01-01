import {makeRng,valueNoise} from '../core/noise.js';

// Low bits select an assembly, upper bits keep its individual silhouette.
export const plantNames=['空地','松树配石','圆灌木','开花桃树','松石与灌木'];
export function plantable(w,c){
 const g=w.ground(c);
 return !w.parisSite?.cells[c.id].locked&&g>0&&g===w.top(c)&&!w.river[c.id]&&!w.splicedHouses?.has(c.id)&&
   !w.footprintSplicesC09?.cells?.has(c.id)&&!w.decks?.has(c.id+':'+g);
}
export function WFCPlantBuilder(w,{seed=11,density=45,mode='mixed'}={}){
 const rng=makeRng(seed),cells=w.cells,plants=new Uint16Array(cells.length);
 const domains=new Map(),counts=plantNames.map(()=>0);
 const types={mixed:[1,2,3,4],pine:[1,4],shrub:[2],fir:[3]}[mode];
 if(!types)throw Error('未知植被类型');
 for(const c of cells){
   // Reserved transport plots are forced empty and still count as open ground.
   if(w.parisSite?.cells[c.id].locked&&w.ground(c)>0&&w.ground(c)===w.top(c)&&!w.river[c.id]){
     counts[0]++;continue;
   }
   if(!plantable(w,c))continue;
   const steep=c.edgeNeighbors.some(i=>i<0||Math.abs(w.ground(cells[i])-w.ground(c))>1);
   domains.set(c.id,[0,...types.filter(t=>!steep||t===2)]);
 }
 if(!domains.size)throw Error('请先生成草坪或沙滩');
 // Minimum remaining choices. Grass is always legal. Each tree decision
 // removes incompatible neighbours before the next weighted choice.
 while(domains.size){
   let id,options,ties=0;
   for(const [i,a] of domains){
     if(!options||a.length<options.length){id=i;options=a;ties=1;}
     else if(a.length===options.length&&rng()<1/++ties)id=i;
   }
   const c=cells[id],neighbours=c.edgeNeighbors;
   const forest=valueNoise(c.cx*.27,c.cz*.27,seed);
   const grove=neighbours.some(i=>(plants[i]&7)===3);
   const weights=[0,1,1.6,(grove?8:3)*forest*forest,1.7];
   const clustered=mode==='fir'||mode==='mixed';
   const chance=(w.ground(c)===1&&mode==="mixed"?.28:1)*density/100*(clustered ? .32+1.15*forest+(grove ? .33:0) : 1);
   let t=0;
   if(options.length>1&&rng()<chance){
     let roll=rng()*options.reduce((sum,k)=>sum+weights[k],0);
     t=options.slice(1).find(k=>(roll-=weights[k])<=0)??options.at(-1);
   }
   counts[t]++;domains.delete(id);
   if(!t)continue;
   plants[id]=t+8*Math.floor(rng()*32);
   for(const i of neighbours){
     if(!domains.has(i))continue;
     domains.set(i,domains.get(i).filter(k=>!k||t===2||k===2||(t===3&&k===3)));
   }
 }
 const flow=w.riverFlow?.version===w.version?w.riverFlow:null;
 w.plants=plants;w.touch();
 if(flow)flow.version=w.version;
 return counts;
}
