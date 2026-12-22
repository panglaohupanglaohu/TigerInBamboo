// Astra · Native REA cells, no generated island or height-field projection.
import { plateauRuns } from '../../../townscaper-web/REACodeRefactoring/src/core/terrace-profile.js';
import { buildSurfaceIndex } from '../world/rea/apostles-surface-checks.js?v=apt-r1';

function copyRock(source) {
  const world=new source.constructor(source.grid);
  world.restore(source.snapshot());
  world.palette=source.palette;
  // Keep actual terraces on these high-relief stacks. Soft fans interpolate
  // across adjacent levels and turn limestone walls into grass spikes.
  world.softTops=false;
  world.shrubDrapeColor=source.shrubDrapeColor;
  return world;
}

export function terraceFusion(st, compact, reliefOnly=false) {
  const {world:source, grid, rock, maxLevelAt, L, bendU} = st;
  if (st.restored || st.spire || source.cells.some(c=>source.solid[c.id]!==source.rock[c.id])) return null;
  if (reliefOnly) {
    const land=source.cells.filter(c=>source.ground(c)>0);
    if (!land.length) return null;
    const center=land.reduce((a,b)=>Math.hypot(a.cx,a.cz)<Math.hypot(b.cx,b.cz)?a:b);
    return {world:copyRock(source),streets:[],lots:[],blocks:[],center,area:land.length};
  }
  const surface = buildSurfaceIndex({position:rock.geometry.attributes.position.array,index:rock.geometry.index?.array});
  const level = c => {
    const h = source.ground(c);
    if (h<2 || source.river[c.id] || source.rock[c.id] !== (1<<h)-1 || maxLevelAt(c)<h+2) return 0;
    // Probe the real, bent surface. A cellar, hollow or second sheet is not a lot.
    for (const p of [{x:c.cx,z:c.cz},...c.pts]) {
      const x = .75*p.x+.25*c.cx, z = .75*p.z+.25*c.cz;
      const ys = surface.heightsAt(x,z);
      if (!ys.length || ys.at(-1)-ys[0]>1e-5 || Math.abs(ys[0]+bendU(x,z)-h*L)>.24*L) return 0;
    }
    return h;
  };
  const {runs}=plateauRuns(source,{height:level});
  const world=copyRock(source);
  const streets=[], lots=[], blocks=[];
  for (const run of runs) {
    if (run.count<9 || streets.length>=(compact?1:3)) break;
    const ids=new Set(run.cells);
    const near=i=>grid.cells[i].edgeNeighbors.filter(j=>ids.has(j));
    function sweep(start) {
      const queue=[start], parent=new Map([[start,null]]);
      for(const i of queue) for(const j of near(i)) if(!parent.has(j)) {
        parent.set(j,i);queue.push(j);
      }
      const path=[];
      for(let i=queue.at(-1);i!==null;i=parent.get(i)) path.push(i);
      return path;
    }
    const path=sweep(sweep(run.cells[0])[0]);
    const length=Math.min(path.length,compact?7:15);
    const start=Math.floor((path.length-length)/2);
    const street=path.slice(start,start+length), reserved=new Set(path);
    const front=new Map();
    for(const i of street) for(const j of near(i)) if(!reserved.has(j)) front.set(j,i);
    const batch=[];
    const budget=Math.min(Math.floor(run.count*.38),compact?5:16);
    for(const id of front.keys()) {
      if(batch.length>=budget || reserved.has(id)) continue;
      const pair=near(id).find(j=>front.has(j)&&!reserved.has(j));
      if(pair===undefined || batch.length+2>budget) continue;
      const group=[id,pair];
      const third=near(pair).find(j=>j!==id && front.has(j)&&!reserved.has(j));
      if(third!==undefined && batch.length+3<=budget) group.push(third);
      const high=group.length===3 && blocks.length%7===2 && group.every(j=>maxLevelAt(grid.cells[j])>=run.level+3);
      const color=[3,7,9,1,12,7,2][(blocks.length+run.level)%7];
      for(const j of group) {
        const c=grid.cells[j];
        for(let k=1;k<=(high?2:1);k++) world.setSolid(c,run.level+k,true);
        world.color[j]=color; reserved.add(j);batch.push(j);
      }
      blocks.push(group);
      // Leave a break between neighbouring roofs facing the street.
      for(const j of group) for(const k of near(j)) reserved.add(k);
    }
    if(!batch.length) continue;
    if(batch.some(j=>!street.includes(front.get(j))) || street.some((j,i)=>world.topIsBuilt(grid.cells[j]) || (i && !near(j).includes(street[i-1]))))
      throw Error('街道或临街地块断开');
    lots.push(...batch);streets.push(street);
  }
  if(!lots.length)return null;
  world.touch();
  return {world,streets,lots,blocks};
}
