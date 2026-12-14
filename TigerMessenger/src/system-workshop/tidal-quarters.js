// Astra · street-first assembly. Metres in the site's tangent plane, independent of Three.js.
// REACode/town.js groups adjacent cells; use the refactor's site mask and door sockets
// but reserve a single public spine BEFORE filling parcels. No edits to the source World.
import { latticeFromField, DIRS, PREFAB_LIBRARY, rotatePrefab } from '../../../townscaper-web/REACodeRefactoring/src/build/prefab-socket.js';
import { Town } from '../../../townscaper-web/REACodeRefactoring/src/core/town-graph.js';
import { World } from '../vendor/townscaper-rea-refactoring/src/core/world.js';

const cottage = PREFAB_LIBRARY.find(t => t.id === 'cottage');
const fronts = DIRS.map((_,facing) => rotatePrefab(cottage,(facing-cottage.door[1]+4)%4));

// Try multiple grid orientations. The input mask handles site-specific exclusions.
// Sampling includes all four corners of the nominal 3.2 m plinth.
export function planQuarter({ sample, angle = 0, radius = 28, limit = 8 }) {
  let best = null;
  const n = (2 * Math.ceil(radius / 4) + 1) * 5, step = .8, half = (n - 1) / 2;
  for (const a of [angle, angle + .43, angle - .43]) {
    const cos = Math.cos(a), sin = Math.sin(a);
    const project = (u, v) => [cos * u - sin * v, sin * u + cos * v];
    const h = [], cls = [];
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const p = sample(...project((x - half) * step, (z - half) * step));
      h.push(p?.y ?? null);
      cls.push(p?.blocked ? 1 : 0);
    }
    const { W, reason, hMin, hMax } = latticeFromField({ n, h, cls, step }, { cellSize: 4, band: 2, maxSlope: 35 });
    const lots = new Map();
    for (let i = 0; i < reason.length; i++) {
      if (reason[i] || hMax[i] - hMin[i] > 1.18) continue;
      const [x, z] = project(4 * (i % W - (W - 1) / 2), 4 * (Math.floor(i / W) - (W - 1) / 2));
      lots.set(i, { i, x, z, floor: hMax[i] + .14, base: hMin[i] - .2 });
    }
    const neighbours = p => DIRS.map(([dx, dz]) => lots.get(p.i + dz * W + dx))
      .filter(q => q && Math.abs(p.floor - q.floor) < 1.12);
    // Flood from every possible entrance. Each shortest path is a candidate street;
    // every accepted cottage door must face one of its cells.
    for (const start of lots.values()) {
      const visited = new Set([start.i]), queue = [[start]];
      for (const street of queue) {
        if (street.length < 7) for (const q of neighbours(street.at(-1))) {
          if (!visited.has(q.i)) { visited.add(q.i); queue.push([...street, q]); }
        }
        if (street.length < 2) continue;
        const occupied = new Set(street.map(p => p.i)), houses = [];
        for (const road of street) for (const p of neighbours(road)) {
          if (occupied.has(p.i) || houses.length >= limit) continue;
          const facing = DIRS.findIndex(([dx, dz]) => p.i + dz * W + dx === road.i);
          const prefab = fronts[facing];
          houses.push({ ...p, road: road.i, yaw: a + (prefab.door[1] - 1) * Math.PI / 2 });
          occupied.add(p.i);
        }
        if (!houses.length) continue;
        const score = houses.length * 5 + Math.min(street.length, 5) + start.floor / 5
          - street.length * .55 - Math.hypot(start.x, start.z) * .04;
        if (!best || score > best.score) best = { street, houses, angle: a, score };
      }
    }
  }
  if (!best) return null;
  // Break the ridge line with pocket gardens, reserving at least one end for
  // a navigational landmark. All three uses share the same support checks.
  best.gardens = best.houses.filter((p,i)=>i%4===2 && best.houses.length>=5);
  best.houses = best.houses.filter(p=>!best.gardens.includes(p));
  return best;
}

// Distance in edge hops from saved buildings, protected sites or the shore.
// Distance bands are also used to reject partial candidates near narrow inlets.
export function openWater(world, allowed) {
  const dist = new Int32Array(world.cells.length).fill(-1), queue = [];
  for (const c of world.cells) if (!allowed[c.id] || world.top(c) || c.edgeNeighbors.includes(-1)) {
    dist[c.id] = 0; queue.push(c.id);
  }
  for (const i of queue) for (const j of world.cells[i].edgeNeighbors) if (j >= 0 && dist[j] === -1) {
    dist[j] = dist[i]+1; queue.push(j);
  }
  return dist;
}

// Two curving quays enclosing an open basin. A one-storey ring and a cross-street
// are reserved first; buildings then grow in stepped terraces towards the rear.
export function planHarbour(original, allowed, compact = false) {
  const dist = openWater(original,allowed);
  const score = c => Math.min(29,dist[c.id]) - Math.hypot(c.cx,c.cz)*.15;
  const center = original.cells.reduce((a,b)=>score(a)>score(b)?a:b);
  if (dist[center.id]<13) throw Error('空水面不足，已避开现有建筑和保护区');
  const scale = Math.min(compact ? .76 : 1, dist[center.id]/24);
  const world = new World(original.grid);
  world.palette = original.palette;
  const entries = [];
  for (const c of world.cells) {
    if (dist[c.id]<4) continue;
    const x = (c.cx-center.cx)/scale, z = (c.cz-center.cz)/scale;
    const u = x+.55*Math.sin(z*.86), v = z+.46*Math.cos(x*.91);
    const r = Math.hypot(u/8.4,v/6.1);
    const bay = Math.hypot((u-.9)/3.7,(v-3.5)/4.25);
    const pier = (Math.abs(x+3.78)<.44 && z<7.2 || Math.abs(x-5.34)<.47 && z<5.6) && z>1;
    if (!pier && (r>1 || bay<1 || (z>2 && x>-.6 && x<5))) continue;
    const street = pier || r>.86 || bay<1.22 || Math.abs(u+1.4)<.68 || Math.abs(v+2.72)<.64;
    const tier = Math.floor((u+8)/1.53), row = Math.floor((v+6)/1.65);
    let h = street ? 1 : 3 + (tier*2+row*7)%3 + (v<-.8?1:0);
    if (Math.hypot(u+3.6,v+2)<1.9) h=6;
    if (Math.hypot(u+3.6,v+2)<.88) h=11;
    if (Math.hypot(u-4.9,v+.56)<.78) h=8;
    if (Math.hypot(u+4.46,v-2.58)<.74) h=7;
    world.fill(c,h);
    entries.push(c);
  }
  // Keep only the connected landing. Reopen landlocked street fragments by
  // running a shortest path to the main quay (edge adjacency, never corners).
  const neighbours = c => c.edgeNeighbors.map(i=>world.cells[i]).filter(q=>q && world.top(q));
  const root = entries.find(c=>world.top(c)===1);
  if (!root) throw Error('未找到连通码头');
  const seen = new Set([root]);
  for (const c of seen) for (const q of neighbours(c)) seen.add(q);
  for (const c of entries) if (!seen.has(c)) world.fill(c,0);
  const paths = new Set([root]);
  for (const c of paths) for (const q of neighbours(c)) if (world.top(q)===1) paths.add(q);
  while (true) {
    const queue = [...paths], parent = new Map(queue.map(c=>[c,null]));
    let target;
    for (const p of queue) {
      if (world.top(p)===1 && !paths.has(p)) { target=p; break; }
      for (const q of neighbours(p)) if (!parent.has(q)) { parent.set(q,p); queue.push(q); }
    }
    if (!target) break;
    for (let c=target; c; c=parent.get(c)) { world.fill(c,1); paths.add(c); }
    for (const c of paths) for (const q of neighbours(c)) if (world.top(q)===1) paths.add(q);
  }
  const town = new Town(original.grid,{world});
  const houses = town.regions().regions.filter(r=>!r.isWalkway);
  if (houses.length<5 || paths.size<12) throw Error('此处不足以形成临水街区');
  const palette = [7,9,1,7,12,10,3,0,7];
  houses.forEach(({cells,h},i)=>{
    for (const c of cells) world.color[c.id] = h>=7 ? 7 : cells.length>14 ? [9,3,12,10][i%4] : palette[i%palette.length];
  });
  world.touch();
  return {world,center:[center.cx,center.cz],houses:houses.length,street:paths.size,scale};
}
