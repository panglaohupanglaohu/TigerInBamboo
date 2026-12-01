import {MAX_LEVEL} from '../core/world.js';
import {planRiverNetwork} from '../core/river-network.js';
import {collapseRiversFirst} from './river-collapse-c09.js';
/** Destructive terrain tool, deliberately rejects buildings/caves instead of
 * silently replacing them with solid columns. Default generation is unchanged.
 *
 * 第 58 批 terra（GAP「完整球面坍缩/BFS缓坡、湖水和洞穴联合重建仍缺」）：options.joint = true 时不再拒绝，
 * 改成联合重建 —— 1795831296952041691 / 1769691526924292506 "collapsing them depth-first … the rest is collapsed
 * breadth-first, making nice gentle slopes"：
 *   - 建筑体素一格不动：路由高度取整列最高实体（房子 = 障碍，河绕开），列里有建筑的格不挖不垫；
 *   - 洞穴：只在 [新床面..原地面] 全是连续岩石时才往下挖，洞顶至少留一格，洞腔体素不变；
 *   - 湖水（World.lakes 仍然 live 的湖）：湖格路由高度 = 水位（流量穿湖到溢出口），湖格不标河、不改床，
 *     湖岸格床面 ≥ 水位，湖重建后仍然 live；
 *   - method 'plan'（默认）：Priority-Flood 出口树汇水；'collapse'：river-collapse-c09 的 DFS 河道 + BFS 缓坡，
 *     上述格作为 fixed 钉住（球面 planetWorld 同样可跑）。
 */
export function rebuildRiverNetwork(world,options={}){
 if(options.joint)return jointRebuild(world,options);
 const threshold=options.threshold??8,depth=options.depth??1,key=JSON.stringify([threshold,depth]);
 if(world.riverNetwork?.version===world.version&&world.riverNetwork.key===key)return world.riverNetwork;
 const heights=world.cells.map(c=>world.ground(c));
 for(const c of world.cells){const h=heights[c.id],mask=h?(1<<h)-1:0;if(world.solid[c.id]!==world.rock[c.id]||world.rock[c.id]!==mask)throw new RangeError('river rebuild requires continuous terrain-only columns; buildings/caves preserved');}
 const result=planRiverNetwork(world.cells,heights,{threshold,depth});
 if(Array.from(result.bed).some(h=>!Number.isInteger(h)||h<0||h>MAX_LEVEL))throw new RangeError('river height outside World');
 let changed=0;for(const c of world.cells){const id=c.id,h=result.bed[id];if(h!==heights[id]){world.fill(c,h,{rock:true});changed++;}}
 // Replace stale reaches only after the whole proposal passes validation.
 world.river.set(result.river);world.touch();world.drainage=null;
 result.version=world.version;result.key=key;result.changed=changed;world.riverNetwork=result;return result;
}
const topSolid=(world,c)=>{const m=world.solid[c.id];return m?32-Math.clz32(m):0;};
const hasBuilt=(world,c)=>(world.solid[c.id]&~world.rock[c.id])!==0;
const hasCave=(world,c)=>{const g=world.ground(c);return g>0&&(world.rock[c.id]&((1<<g)-1))!==((1<<g)-1);};
/** 体素清单：建筑体素 / 洞腔（地面以下的空格）—— 联合重建前后必须逐个相同。 */
export function preservedVoxels(world){
 const built=[],gaps=[];
 for(const c of world.cells){const g=world.ground(c);for(let l=1;l<=MAX_LEVEL;l++){if(world.isBuilt(c,l))built.push(c.id*32+l);else if(l<g&&!world.isSolid(c,l))gaps.push(c.id*32+l);}}
 return{built,gaps};
}
function liveLakeState(world){
 const n=world.cells.length,W=world.lakes,level=new Int16Array(n).fill(-1),rim=new Int16Array(n).fill(-1);
 if(!W||W.level?.length!==n)return{level,rim,lakes:[]};
 const live=W.lakes.filter(l=>l.cells.every(id=>world.ground(world.cells[id])===W.beds[id]&&!world.isSolid(world.cells[id],W.beds[id]+1))&&l.rim.every(id=>world.ground(world.cells[id])>=l.level));
 for(const l of live){for(const id of l.cells)level[id]=l.level;for(const id of l.rim)rim[id]=Math.max(rim[id],l.level);}
 return{level,rim,lakes:live};
}
function jointRebuild(world,{threshold=8,depth=1,method='plan',collapse={}}={}){
 if(!['plan','collapse'].includes(method))throw new RangeError('method must be plan or collapse');
 const cells=world.cells,n=cells.length,before=preservedVoxels(world),ground=cells.map(c=>world.ground(c));
 const{level:lakeLevel,rim,lakes}=liveLakeState(world);
 const keep=Uint8Array.from(cells,c=>hasBuilt(world,c)?1:lakeLevel[c.id]>=0?3:hasCave(world,c)?2:0);
 let res,river=new Uint8Array(n),changed=0,blocked=0;
 if(method==='collapse'){
  const fixed=Int32Array.from(cells,c=>keep[c.id]||rim[c.id]>=0?ground[c.id]:-1);
  const snap=world.solid.slice(),rk=world.rock.slice();
  res=collapseRiversFirst(world,{...collapse,fixed});
  for(const c of cells)if(fixed[c.id]<0&&(world.solid[c.id]!==snap[c.id]||world.rock[c.id]!==rk[c.id]))changed++;
  river=res.river;res.method='collapse';res.fixedCells=fixed;
 }else{
  const route=cells.map(c=>lakeLevel[c.id]>=0?lakeLevel[c.id]:topSolid(world,c));
  res=planRiverNetwork(cells,route,{threshold,depth});
  // 自河口往上游（出口树 BFS）定床：上游床面不低于下游的实际床面，夹住后仍单调
  const kids=Array.from({length:n},()=>[]),order=[];
  for(let id=0;id<n;id++){const p=res.parent[id];if(p>=0)kids[p].push(id);else order.push(id);}
  for(let i=0;i<order.length;i++)for(const k of kids[order[i]])order.push(k);
  const fin=Int32Array.from(ground);
  for(const id of order){
   const c=cells[id],g=ground[id];
   if(keep[id]===1||keep[id]===3)continue;
   let b=res.river[id]?res.bed[id]:Math.max(g,res.filled[id]);
   if(rim[id]>=0)b=Math.max(b,rim[id]);
   const p=res.parent[id];if(res.river[id]&&p>=0&&res.river[p]&&lakeLevel[p]<0)b=Math.max(b,fin[p]);
   b=Math.min(MAX_LEVEL,b);
   if(b<g){let L=g;while(L>b&&world.isRock(c,L)&&world.isRock(c,L-1))L--;b=L;}// 洞顶至少留一格岩石
   if(b!==g){if(b<g)for(let l=b+1;l<=g;l++)world.setSolid(c,l,false);else for(let l=g+1;l<=b;l++)world.setSolid(c,l,true,{rock:true});changed++;}
   fin[id]=b;
   if(res.river[id]){if(b<=res.filled[id])river[id]=1;else blocked++;}
  }
  for(let id=0;id<n;id++)if(res.river[id]&&keep[id])blocked++;
  res.method='plan';
 }
 world.river.set(river);world.touch();world.drainage=null;
 const after=preservedVoxels(world),same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const live=liveLakeState(world).lakes.length;
 const out={...res,river,joint:true,changed,blocked,riverCells:river.reduce((a,b)=>a+b,0),keptBuilt:before.built.length,keptGaps:before.gaps.length,
  builtPreserved:same(before.built,after.built),cavesPreserved:same(before.gaps,after.gaps),lakesBefore:lakes.length,lakesLive:live,
  version:world.version,key:JSON.stringify(['joint',method,threshold,depth])};
 world.riverNetwork=out;return out;
}
