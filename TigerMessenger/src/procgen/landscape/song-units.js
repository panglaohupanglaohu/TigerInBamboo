import {solveWFC} from '../../vendor/townscaper-rea-refactoring/src/core/wfc.js';
import {neighbors} from './bays.js';
import {yingzao} from './yingzao.js';
import {hipRoof,ringPoint} from './song-roof.js';
import {timberMesh} from './portico-mesh.js';

// Six faces per occupied storey. A floor needs a bearing frame below it.
// Roof ends accept a taller neighbour's gable. Polygon hips need free eaves.
const types=[
 ['frame',0,1],['hall',4,1],['hip4',4,3],['hip6',6,4],['hip8',8,4]
];
const tiles=types.map(([id,n,weight])=>({
 id,weight,edges:[...Array(4).fill(n===0?'wall':n>4?'clear':'joint'), 'seat',n===0?'bearing':'sky']
}));
const match=(a,b)=>a==='seat'||b==='seat'?a==='bearing'||b==='bearing':
 a!=='clear'&&b!=='clear';
export function collapseUnits(plots,seed=17,{turn=false,narrow=false}={}){
 const nodes=[],ids=new Map(),allowed={};
 for(const [x,z,h] of plots)for(let y=1;y<=h;y++){
  ids.set([x,z,y].join(),nodes.length);nodes.push([x,z,y]);
 }
 if(!nodes.length)return [];
 const cells=nodes.map(([x,z,y],id)=>{
  const edges=[...neighbors.map(([a,b])=>[x+a,z+b,y]),[x,z,y-1],[x,z,y+1]].map(p=>ids.get(p.join())??-1);
  const [e,w,n,s,below,above]=edges;
  const wide=plots.some(([u,v])=>v===z&&Math.abs(u-x)===1);
  const cross=[e,w,n,s].filter(i=>i>=0).length;
  // Vertical compatibility forces lower storeys to become frames.
  allowed[id]=above>=0?['frame','hall']:e>=0||w>=0?['hall']:
   cross?['hip4']:below>=0?['hip4']:wide?['hip4','hip8']:['hip4','hip6','hip8'];
  // A hexagon has posts directly on its transverse axis. At a right-angle
  // landing the two perpendicular paths must both pass through a clear bay.
  if(narrow)allowed[id]=allowed[id].filter(type=>type!=='hip6'&&type!=='hip8');
  else if(turn)allowed[id]=allowed[id].filter(type=>type!=='hip6');
  return {id,n:6,edgeNeighbors:edges};
 });
 const result=solveWFC({cells},{tiles,allowed,weighted:true,seed,compatible:match,maxSteps:80000});
 if(!result.ok)throw Error('开间承托或屋面邻接冲突');
 return nodes.map(([x,z,y],i)=>({x,z,y,type:result.tiles[i],links:cells[i].edgeNeighbors.map(a=>a>=0)}));
}

// A radial adaptation of the existing cai-fen dimensions and folded rise.
// The post ring is inscribed in the bay and faces an opening towards the path.
export function polygonHall(T,n,method,ink,turn=false){
 if(![6,8].includes(n))throw Error('多角亭边数无效');
 const rule=yingzao(method??{grade:6,type:'hall'},1),g=new T.Group(),parts=[];
 const H=4,d=rule.douHeight,f=rule.unit,R=1.48;
 const at=(i,r,y)=>ringPoint(i,n,r,y,turn);
 const beam=(a,b,width,color,round=false)=>parts.push({a,b,width,color,round});
 for(let i=0;i<n;i++){
  const seat=H-2*d-20*f;
  beam(at(i,R,0),at(i,R,seat),rule.diameter,ink.column,true);
  beam(at(i,R,seat),at(i,R,seat+d),rule.douWidth,ink.accent);
  beam(at(i,R-.29,seat+d+5*f),at(i,R+.29,seat+d+5*f),10*f,ink.green);
  beam(at(i,R,seat+d+10*f),at(i,R,H-10*f),rule.douWidth*.72,ink.beam);
  beam(at(i,R,H-5*f),at(i+1,R,H-5*f),10*f,ink.beam);
  beam(at(i,R,seat-.12),at(i+1,R,seat-.12),.14,ink.column);
 }
 const roof=hipRoof(T,4.32,4.32,rule.rise*1.35,ink,n,R,turn);
 roof.position.y=H;g.name=n===6?'六角亭':'八角亭';
 g.userData.sides=n;
 return g.add(timberMesh(T,parts),roof);
}
