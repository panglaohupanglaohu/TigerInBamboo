// Workshop-only. Every mesh here is disposable; the player World, edit history,
// pick proxies and persistence are deliberately not part of this adapter.
import { coastPalette } from '../world/apostlesCoast.js';
import { TERRAIN } from '../../../townscaper-web/REACodeRefactoring/src/core/palette.js';
import { auditTerraceShape } from './terrace-shape.js';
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

import { checkTerrace } from './terrace-check.js';
import { terraceFusion } from './terrace-fusion.js';

// Tint only upward-facing triangles on the reserved lane. The underlying
// surface remains the same bent mesh, including its original collision plane.
function finishTerrace(st,plan,geometry,palette) {
  const {position:p,normal:n,color:c}=geometry.attributes;
  const lanes=plan.streets.flat().map(i=>st.grid.cells[i]);
  const sand=new T.Color(palette?.road??'#efd6a0'), tint=new T.Color();
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i)+st.bendU(x,z);
    tint.fromBufferAttribute(c,i);
    if(n.getY(i)>.68) {
      let dist=1;
      for(const cell of lanes) {
        if(Math.abs(y-st.world.ground(cell)*st.L)>.29*st.L)continue;
        dist=Math.min(dist,(cell.cx-x)**2+(cell.cz-z)**2);
      }
      if(dist<.55)tint.lerp(sand,.86*(1-dist/.55));
    }
    const sun=Math.max(0,-.45*n.getX(i)+.76*n.getY(i)+.46*n.getZ(i));
    if (palette) {
      // Cooler ambient light in shadow, warm sun on upward-facing stone.
      tint.r*=.48+.61*sun;
      tint.g*=.56+.49*sun;
      tint.b*=.68+.29*sun;
    } else tint.multiplyScalar(.55+.48*sun);
    c.setXYZ(i,tint.r,tint.g,tint.b);
  }
}
function fusionCapes(add, compact, swaps, mode, reliefOnly, coast) {
  const sites=[], poses=[];
  for(const st of viewer.apostles?.states || []) {
    const plan=terraceFusion(st,compact,reliefOnly);
    if(!plan) continue;
    const palette=coast ? coastPalette(TERRAIN,plan.world.palette) : null;
    if(palette) plan.world.palette=palette.town;
    const mesh=new T.Mesh(st.bakePreview(plan.world,mode,palette),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name='astra-terrace-fusion';
    mesh.raycast=()=>{};
    mesh.userData.courierSolid=false;
    add(st.group,mesh,true,st.world);
    let audit, initialBlocked;
    for(let i=0;!reliefOnly && i<=4;i++){
      audit=checkTerrace(st,plan,mesh,add,i<4,palette);
      initialBlocked ??= audit.originalBlocked;
      if(!audit.retry)break;
      if(!plan.lots.length)throw Error('退让后没有安全建筑用地');
      mesh.geometry.dispose();
      mesh.geometry=st.bakePreview(plan.world,mode,palette);
    }
    if(!reliefOnly && (audit.originalBlocked || audit.blocked || audit.walls!==plan.lots.length))
      throw Error(st.id+' 原线受阻 '+audit.originalBlocked+' 点，现线受阻 '+audit.blocked+' 点，临街碰撞 '+audit.walls+'/'+plan.lots.length+'，已撤回');
    const geometry=mesh.geometry;
    const shapeAudit=auditTerraceShape(plan.world,geometry.userData.shape,mode);
    // Use the same final cage for foam and waves. Share only the live materials.
    for(const [source,shoreGeometry] of st.previewShore(plan.world,geometry)){
      const shore=new T.Mesh(shoreGeometry,source.material);
      shore.name='astra-'+source.name;
      shore.renderOrder=source.renderOrder;
      shore.frustumCulled=source.frustumCulled;
      shore.onBeforeRender=source.onBeforeRender;
      shore.raycast=()=>{};
      shore.userData.courierSolid=false;
      add(st.group,shore,false,st.world);
      swaps.push({source,visible:source.visible});
    }
    delete geometry.userData.posts;
    delete geometry.userData.shape;
    finishTerrace(st,plan,geometry,palette);
    swaps.push({source:st.veg.group,visible:st.veg.group.visible});
    const outline=new T.Mesh(geometry,new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      vertexShader:`attribute vec3 aOutline;
        void main() {
          vec4 q=projectionMatrix*modelViewMatrix*vec4(position,1.);
          vec2 dir=(normalMatrix*aOutline).xy;
          q.xy+=dir/max(length(dir),.001)*q.w*vec2(.00125,.0021);
          q.z+=.000003*q.w;
          gl_Position=q;
        }`,
      fragmentShader:`void main(){gl_FragColor=vec4(.13,.16,.19,1.);}`
    }));
    outline.name='astra-terrace-ink';
    outline.raycast=()=>{};
    outline.userData.courierSolid=false;
    outline.renderOrder=1;
    add(st.group,outline,true,st.world);
    swaps.push({source:st.rock,visible:st.rock.visible});
    const street=plan.streets[0], c=plan.center ?? st.grid.cells[street[Math.floor(street.length/2)]];
    const y=st.world.ground(c)*st.L-st.bendU(c.cx,c.cz);
    sites.push({...audit,...shapeAudit,coast,area:plan.area,initialBlocked,id:st.id,houses:plan.blocks.length,street:plan.streets.flat().length,lots:plan.lots.length});
    poses.push({anchor:st.group,target:[c.cx,y,c.cz],eye:[c.cx+10,y+15,c.cz+20]});
  }
  if(!sites.length) throw Error('没有符合保护和承托条件的连片台地');
  const best=sites.reduce((a,b,i)=>(b.area??b.lots)>(sites[a].area??sites[a].lots)?i:a,0);
  return {sites,pose:poses[best]};
}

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

export function previewQuarter(id, compact, plugin, stale, fusion=false, mode='hierarchical', retainedOrbit, reliefOnly=false, coast=false) {
  const swaps=[];
  const parts = [], versions = new Map(), materials = new Set();
  const previous = { orbitInput: viewer.orbitInput, applyTownCamera: viewer.applyTownCamera, planetCamera: viewer.planetCamera };
  const cameraData=viewer.camera.userData;
  const previousCoast=cameraData.apostlesCoast;
  function grade(on){
    if (!coast || !fusion || id!=='apostles') return;
    if(on) cameraData.apostlesCoast=true;
    else if(previousCoast===undefined) delete cameraData.apostlesCoast;
    else cameraData.apostlesCoast=previousCoast;
  }
  let timer, orbit;
  function add(parent, mesh, own, world) {
    if (own) materials.add(mesh.material);
    versions.set(world,world.version);
    parts.push({mesh,visible:mesh.visible});
    parent.add(mesh);
  }
  function dispose() {
    clearInterval(timer);
    grade(false);
    for(const s of swaps) s.source.visible=s.visible;
    if (orbit && viewer.orbitInput===orbit) {
      Object.assign(viewer,previous);
      previous.applyTownCamera?.();
    }
    for (const {mesh} of parts) { mesh.removeFromParent(); if(mesh.isInstancedMesh) mesh.dispose(); }
    for (const g of new Set(parts.map(p=>p.mesh.geometry))) g.dispose();
    for (const m of materials) m.dispose();
    parts.length = 0;
    materials.clear();
  }
  try {
    const { sites, pose } = id === 'apostles' ? (fusion ? fusionCapes(add,compact,swaps,mode,reliefOnly,coast) : capes(add,compact)) : harbour(add,compact,plugin);
    for(const s of swaps) s.source.visible=false;
    if (fusion && retainedOrbit) {
      viewer.orbitInput=retainedOrbit;
      viewer.applyTownCamera=retainedOrbit.apply;
      retainedOrbit.apply();
    } else frame(pose);
    orbit = viewer.orbitInput;
    grade(true);
    // The menu dispatches drag/zoom to orbitInput only when planetCamera is
    // truthy; an object/scene target would suppress the lake's overlay pass.
    if (id==='morris-lake') viewer.planetCamera={quarter:id};
    timer = setInterval(()=>{
      for (const [world,version] of versions) if (world.version!==version) { stale(); return; }
    },250);
    return { sites, dispose, fusionOrbit: fusion && id==='apostles' ? orbit : null, show(on) { grade(on); for(const s of swaps) s.source.visible=!on && s.visible; for (const {mesh,visible} of parts) mesh.visible = on && visible; } };
  } catch (e) { dispose(); throw e; }
}
