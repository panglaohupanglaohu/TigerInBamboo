// Workshop-only. Every mesh here is disposable; the player World, edit history,
// pick proxies and persistence are deliberately not part of this adapter.
import * as T from 'three';
import { morrisViewer as viewer } from '../world/morrisViewer.js';
import { createViewportOrbit } from '../scene-authoring/viewport-orbit.js';
import { pointInQuad } from '../vendor/townscaper-rea-refactoring/src/core/spatial.js';
import { WorldMesh } from '../vendor/townscaper-rea-refactoring/src/world/worldmesh.js';
import { buildShore } from '../vendor/townscaper-rea-refactoring/src/water/shore.js';
import { plateauRuns } from '../../../townscaper-web/REACodeRefactoring/src/core/terrace-profile.js';
import { planQuarter, planHarbour } from './tidal-quarters.js';
import { buildSurfaceIndex } from '../world/rea/apostles-surface-checks.js?v=apt-r1';
import { quarterMesh, groundShade } from './quarter-mesh.js';

function capes(add, compact) {
  const states = viewer.apostles?.states || [];
  const sites = [], poses = [];
  for (const st of states) {
    if (st.spire || st.restored) continue;
    const { world, S, rock, group, index } = st;
    const runs = plateauRuns(world, { height: c => world.isRock(c,world.top(c)) && !world.river[c.id] ? world.top(c) : 0 });
    const land = new Set(runs.runs.filter(r=>r.count>=6).flatMap(r=>r.cells));
    const surface = buildSurfaceIndex({ position: rock.geometry.attributes.position.array, index: rock.geometry.index?.array });
    const plan = planQuarter({
      limit: compact ? 4 : st.id === 'back-left' ? 10 : 6,
      sample(x,z) {
        x /= S; z /= S;
        const c = index.at(x,z).find(q => pointInQuad(q.pts,x,z));
        if (!c || !land.has(c.id)) return null;
        const y = surface.heightsAt(x,z).at(-1) * S;
        if (!Number.isFinite(y)) return null;
        return { y, blocked: st.maxLevelAt(c) < world.top(c)+(!sites.length ? 5 : 3) };
      }
    });
    if (!plan) continue;
    const mesh = quarterMesh(plan,{ beacon: !sites.length, seed: sites.length });
    mesh.scale.setScalar(1/S);
    add(group,mesh,true,world);
    add(group,groundShade(rock.geometry,S,plan),true,world);
    sites.push({ id: st.id, houses: plan.houses.length, street: plan.street.length });
    poses.push({ anchor: group, target: [-2/S,10/S,1/S], eye: [24/S,58/S,58/S] });
  }
  if (!sites.length) throw Error('没有可用的未编辑台地，已保留岩体与存档');
  return { sites, pose: poses[0] };
}

function portDetails(world, original, allowed, center, scale, geometry) {
  const surface = buildSurfaceIndex({position:geometry.attributes.position.array,index:geometry.index?.array});
  const sites = world.cells.map(c=>({ x:c.cx, z:c.cz, h:world.top(c), c }));
  const top = sites.filter(p=>p.h===11);
  const nearest = (items,x,z) => items.reduce((a,b)=>
    !a || Math.hypot(x-b.x,z-b.z)<Math.hypot(x-a.x,z-a.z) ? b : a,null);
  let tower;
  if (top.length>=3) {
    const p = nearest(top,center[0]-3*scale,center[1]-1.5*scale);
    const floor = surface.heightsAt(p.x,p.z).at(-1);
    if (Number.isFinite(floor)) tower = {...p,floor};
  }
  const quay = sites.filter(p=>p.h===1 && p.c.edgeNeighbors.some(j=>j>=0&&!world.solid[j]));
  const posts = [], boats = [];
  for (let i=0;i<14;i++) {
    const a = Math.PI*i/7;
    const p = nearest(quay,center[0]+8*scale*Math.cos(a),center[1]+6*scale*Math.sin(a));
    if (!p || posts.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<1.8)) continue;
    const floor = surface.heightsAt(p.x,p.z).at(-1);
    if (Number.isFinite(floor)) posts.push({...p,floor});
  }
  for (const [u,v,yaw,colour] of [[-.9,3.4,.45,'#ed5841'],[2.1,4.2,.9,'#e69c34'],[.5,6,.2,'#4f9592']]) {
    const x = center[0]+u*scale, z = center[1]+v*scale;
    if (sites.some(p=>Math.hypot(p.x-x,p.z-z)<1.28 && (p.h || !allowed[p.c.id] || original.top(p.c)))) continue;
    if (!boats.some(p=>Math.hypot(p.x-x,p.z-z)<2)) boats.push({x,z,yaw,colour,floor:0});
  }
  return { tower, posts, boats };
}

function harbour(add, compact, plugin) {
  const stage = globalThis.__tmMorrisStage;
  if (!stage) throw Error('湖上建筑群尚未就绪');
  const { allowed, previewing } = plugin.capabilities.handle('cap.state');
  if (previewing) throw Error('请先处理原来的体素候选');
  const { world, center, houses, street, scale } = planHarbour(stage.world, allowed, compact);
  const wm = new WorldMesh(world,{ levelHeight: stage.levelHeight });
  wm.rebuild();
  const shore = buildShore(world,stage.grid,stage.index,{posts:wm.posts,shape:wm.shape});
  for (const [source,geometry] of [[stage.mesh,wm.geometry],[stage.reflection,wm.geometry],[stage.skirt,shore.skirt],[stage.waves,shore.waves]]) {
    const part = source.clone(false);
    part.geometry = geometry;
    part.name = 'astra-harbour-' + source.name;
    add(stage.scene,part,false,stage.world);
  }
  shore.shoreLine.dispose();
  shore.seaLine.dispose();
  const details = portDetails(world,stage.world,allowed,center,scale,wm.geometry);
  add(stage.scene,quarterMesh(details,{harbour:true}),true,stage.world);
  const [x,z] = center;
  const zoom = Math.max(.8,scale);
  return { sites:[{id:'morris-lake',houses,street}],pose:{anchor:stage.anchor,target:[x,1.56,z],eye:[x+12*zoom,17*zoom,z+25*zoom]} };
}

function frame({anchor, target, eye}) {
  const camera = viewer.camera;
  anchor.updateWorldMatrix(true,false);
  const aim = anchor.localToWorld(new T.Vector3(...target));
  camera.position.copy(anchor.localToWorld(new T.Vector3(...eye)));
  camera.up.set(0,1,0).transformDirection(anchor.matrixWorld);
  camera.lookAt(aim);
  camera.fov = 33;
  const orbit = createViewportOrbit({camera,target:aim,minDistance:6,maxDistance:600});
  viewer.orbitInput = orbit;
  viewer.applyTownCamera = orbit.apply;
  orbit.apply();
}

export function previewQuarter(id, compact, plugin, stale) {
  const parts = [], versions = new Map(), materials = new Set();
  const previous = { orbitInput: viewer.orbitInput, applyTownCamera: viewer.applyTownCamera, planetCamera: viewer.planetCamera };
  let timer, orbit;
  function add(parent, mesh, own, world) {
    if (own) materials.add(mesh.material);
    versions.set(world,world.version);
    parts.push({mesh,visible:mesh.visible});
    parent.add(mesh);
  }
  function dispose() {
    clearInterval(timer);
    if (orbit && viewer.orbitInput===orbit) {
      Object.assign(viewer,previous);
      previous.applyTownCamera?.();
    }
    for (const {mesh} of parts) mesh.removeFromParent();
    for (const g of new Set(parts.map(p=>p.mesh.geometry))) g.dispose();
    for (const m of materials) m.dispose();
    parts.length = 0;
    materials.clear();
  }
  try {
    const { sites, pose } = id === 'apostles' ? capes(add,compact) : harbour(add,compact,plugin);
    frame(pose);
    orbit = viewer.orbitInput;
    // The menu dispatches drag/zoom to orbitInput only when planetCamera is
    // truthy; an object/scene target would suppress the lake's overlay pass.
    if (id==='morris-lake') viewer.planetCamera={quarter:id};
    timer = setInterval(()=>{
      for (const [world,version] of versions) if (world.version!==version) { stale(); return; }
    },250);
    return { sites, dispose, show(on) { for (const {mesh,visible} of parts) mesh.visible = on && visible; } };
  } catch (e) { dispose(); throw e; }
}
