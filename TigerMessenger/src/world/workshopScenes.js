import {parisWorkshop} from './parisWorkshop.js';
import {workshopWater} from './workshopWater.js';
import {railSamples,clearRail} from './workshopRail.js';
import * as T from 'three';
import {readPlan,plantMesh,seasons,parisRoutes} from '../vendor/apostle-cities.js';
import {OutlineLayers} from '../vendor/townscaper-rea-refactoring/src/world/outline.js';
import {sceneKey,sceneIds} from './workshopSceneStore.js';
import {createViewportOrbit} from '../scene-authoring/viewport-orbit.js';

// Available half-width and local datum in metres. Never resample a column,
// fill an empty cell, or add the previous hill height to a workshop vertex.
const sites={
 apostles:[39,160.45], 'morris-lake':[40,162], 'moon-lake':[14,160.85],
 citadel:[23,158],bookshop:[13,171.3],moss:[14,160.75],
 'old-port':[15,160.85],swamp:[17,136.65],gate:[11,166],crystal:[16,100.2]
};
const Y=new T.Vector3(0,1,0);
function shade(g,season,sun){
 const {aField,normal,position,color}=g.attributes;
 const ramp=(seasons[season]??seasons.summer).land.map(c=>new T.Color(c));
 const c=new T.Color(),tint=new T.Color(),n=new T.Vector3();
 for(let i=0;i<position.count;i++){
   const flag=aField.getZ(i);
   if(Math.abs(flag)<.5||flag>=1.5)continue;
   const dot=n.fromBufferAttribute(normal,i).dot(sun);
   if(flag<0)tint.copy(ramp[2]).lerp(ramp[3],T.MathUtils.smoothstep(dot,-.34,.96));
   else tint.copy(ramp[0]).lerp(ramp[1],T.MathUtils.smoothstep(dot,.12,1)).lerp(ramp[4],1-T.MathUtils.smoothstep(position.getY(i),.48,.91));
   c.fromBufferAttribute(color,i).lerp(tint,flag<0?.73:.79);
   color.setXYZ(i,c.r,c.g,c.b);
 }
}

export function buildWorkshopScene(id,plan,dir,owner,tracks=[],city){
 const {world:w,wm,index,grid}=readPlan(plan);
 const paris=id==='apostles'&&w.parisSite&&city?parisWorkshop(city,w.parisSite):null;
 let [limit,radius]=sites[id];
 if(paris){dir=paris.up;radius=paris.R;}
 w.terrainCollide=true;
 wm.rebuild();
 const g=wm.geometry;
 g.computeBoundingBox();
 const box=g.boundingBox;
 if(box.isEmpty()||!Number.isFinite(box.max.y))throw Error('场景几何无效');
 let extent=0;
 const pos=g.attributes.position;
 for(let i=0;i<pos.count;i++)extent=Math.max(extent,Math.hypot(pos.getX(i),pos.getZ(i)));
 // Keep the actual pier, crane and moored vessel. The yard ends at the
 // landward end of the 7.2 m deck. Positive workshop Z points out to sea.
 const port=id==='old-port'&&owner.getObjectByName('pier-deck');
 let forward,headroom;
 if(port){
   const origin=owner.localToWorld(new T.Vector3(-3.1,-.26,0));
   radius=origin.length();dir=origin.normalize();
   forward=new T.Vector3(1,0,0).transformDirection(owner.matrixWorld).projectOnPlane(dir).normalize();
   const nearby=tracks.filter(p=>dir.angleTo(p)*radius<limit+6);
   // The far edge of a flat yard rises above the spherical ocean.
   const safeRadius=Math.min(...nearby.map(p=>p.trackRadius))-2.3;
   headroom=Math.sqrt(Math.max(0,safeRadius**2-limit**2))-radius;
   // Bound even the tallest eight-click pine under both overhead lanes.
   if(headroom>0){
     limit=Math.min(limit,extent*headroom/(box.max.y+(w.plants?.some(Boolean)?4:0)));
     tracks=[];
   }
 }
 const {up,width,shift,clearance}=paris?{up:dir,width:extent*paris.scale,shift:0}:clearRail(dir,radius,limit,tracks,id);
 const scale=paris?.scale??Math.min(3,width/Math.max(1,extent));
 const root=new T.Group();root.name='workshop-original-'+id;
 root.userData.rail={shift,clearance,width,headroom};
 const frame=paris?.frame??(port?new T.Matrix4().makeBasis(up.clone().cross(forward).normalize(),up,forward):new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(Y,up)))
   .scale(new T.Vector3(scale,scale,scale)).setPosition(up.clone().multiplyScalar(radius));
 owner.updateWorldMatrix(true,false);
 root.matrixAutoUpdate=false;
 root.matrix.copy(owner.matrixWorld).invert().multiply(frame);
 const sun=new T.Vector3(-9,21,15).normalize().applyAxisAngle(Y,(Number(plan.sunAngle)||0)*Math.PI/180);
 shade(g,w.season,sun);
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.92,emissive:0x161817}));
 mesh.name='workshop-land-buildings';mesh.receiveShadow=true;
 root.add(mesh);
 plantMesh(mesh,w,wm.shape,.5);
 const routes=paris&&parisRoutes(w);
 if(paris){
   mesh.add(routes);
   mesh.traverse(o=>{if(o.isMesh)paris.bend(o);});
 }
 const outline=new OutlineLayers(g);
 outline.ink.frustumCulled=outline.rim.frustumCulled=true;
 root.add(outline.group);
 const sunlight=sun.clone().transformDirection(frame);
 outline.rim.onBeforeRender=outline.ink.onBeforeRender=(renderer,scene,camera)=>outline.update(renderer,camera,sunlight);
 // A continuous water plane beneath the original shoreline leaves the gaps
 // between buildings exactly as the builder drew them.
 if(!paris)root.add(workshopWater(extent,mesh));
 const triangles=new Map();
 for(const {cell,t} of w.terrainSurface?.tops??[]){
   if(!triangles.has(cell))triangles.set(cell,[]);
   triangles.get(cell).push(t);
 }
 w.terrainSurface=null;
 const inv=frame.clone().invert(),local=new T.Vector3();
 const dock=port&&owner.getObjectByName('pier-deck');
 const dockFrame=dock&&owner.matrixWorld.clone().invert();
 const deckUp=dock&&Y.clone().transformDirection(owner.matrixWorld);
 const deckPlane=dock&&owner.localToWorld(new T.Vector3(0,.51,0)).dot(deckUp);
 function support(p){
   const dot=p.dot(up);
   if(dot<=0)return null;
   if(paris)paris.local(p,local);
   else local.copy(p).multiplyScalar(radius/dot).applyMatrix4(inv);
   const {x,z}=local;
   if(x*x+z*z>(extent*1.08)**2)return null;
   if(dock){
     const hit=deckPlane/p.dot(deckUp);
     local.copy(p).multiplyScalar(hit).applyMatrix4(dockFrame);
     if(Math.abs(local.x)<=3.6&&Math.abs(local.z)<=2.1)return hit*p.length();
     if(Math.abs(local.x-4.5)<=1.1&&Math.abs(local.z+.4)<=.8)return hit*p.length()-.029;
   }
   if(paris){
     const a=x*w.parisSite.scale,b=-z*w.parisSite.scale;
     const deck=routes.deckHeight(a,b);
     if(deck!=null)return radius+2*deck;
   }
   const cell=index.cellAt(x,z);
   if(!cell||!w.top(cell))return port||paris?null:-Infinity;
   let h=Math.max(1,w.ground(cell))*.5;
   for(const [a,b,c] of triangles.get(cell.id)??[]){
     const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
     if(Math.abs(den)<1e-9)continue;
     const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den;
     const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;
     if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001){h=u*a[1]+v*b[1]+(1-u-v)*c[1];break;}
   }
   if(paris)return radius+2*h;
   return (radius+h*scale)*p.length()/dot;
 }
 const land=w.cells.filter(c=>w.top(c)&&!w.river[c.id]);
 const start=land.filter(c=>!w.topIsBuilt(c)).sort((a,b)=>Math.hypot(a.cx,a.cz)-Math.hypot(b.cx,b.cz))[0]??land[0];
 if(!start)throw Error('无可用落点');
 const landing=paris?paris.project(start.cx,0,start.cz):new T.Vector3(start.cx,0,start.cz).applyMatrix4(frame);
 landing.setLength(support(landing));
 const report={id,scale,land:land.length,plants:w.plants?.filter(Boolean).length??0,buildings:land.filter(c=>w.topIsBuilt(c)).length,
   relaxation:grid.relaxation,softTops:w.softTops,relaxedLand:w.relaxedLand};
 root.userData.workshop=report;
 return {id,root,mesh,frame,paris,landing,support,report,world:w,grid,view:plan.camera,up,owner};
}

export function installWorkshopScenes({tram,targets,morris,states,params,storage}){
 const loaded=new Map();
 if(params.has('originalScene')||params.get('legacyCity')==='1')return loaded;
 let tracks;
 for(const id of sceneIds)try{
   const raw=storage.getItem(sceneKey(id));if(!raw)continue;
   const t=targets.find(x=>x.id===id);
   let owner=t?.root,dir=t?.dir;
   if(id==='apostles'){
     owner=states?.paris?.root.parent;
     dir=states?.paris?.landing;
   }else if(id==='morris-lake'){
     owner=morris?.root;dir=owner?.getWorldPosition(new T.Vector3());
   }
   if(!owner||!dir)throw Error('原场景未就绪');
   const rec=buildWorkshopScene(id,JSON.parse(raw),dir,owner,tracks??=railSamples(tram),states?.paris);
   if(id==='apostles'){
     states.paris.root.visible=false;
     for(const st of states)if(st.city)st.group.visible=false;
   }else if(id==='morris-lake'){
     morris.townscaper.stage.visible=false;
     morris.townscaper.anchor.visible=false;
     rec.root.getObjectByName('workshop-water').visible=false;
   }else if(id!=='old-port'){
     // Keep the original scene root, its transforms and gameplay references.
     // Retire only visuals occupying the replacement footprint.
     const bounds=new T.Sphere(),center=rec.landing.clone().setLength(sites[id][1]);
     owner.updateWorldMatrix(true,true);
     owner.traverse(o=>{
       if(!o.isMesh||o===owner||!o.geometry)return;
       if(o.isInstancedMesh){if(!o.boundingSphere)o.computeBoundingSphere();bounds.copy(o.boundingSphere);}
       else{if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();bounds.copy(o.geometry.boundingSphere);}
       bounds.applyMatrix4(o.matrixWorld);
       if(bounds.center.distanceTo(center)<sites[id][0]+bounds.radius&&bounds.radius<sites[id][0]*1.6)o.visible=false;
     });
   }
   owner.add(rec.root);rec.root.updateWorldMatrix(true,true);
   loaded.set(id,rec);
 }catch(e){console.error('工坊场景载入失败',id,e);}
 return loaded;
}

export function showWorkshop(rec,camera,player,playerGroup,canvas){
 const {frame,landing,up,view}=rec;
 player.position.copy(landing);player.velocity.set(0,0,0);
 player.groundR=landing.length();player.onGround=true;player.checkpoint?.copy(landing);playerGroup.position.copy(landing);
 const {yaw=.32,pitch=.52,distance=40,target=[0,2,0]}=view??{};
 const aim=new T.Vector3().fromArray(target);
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
   .multiplyScalar(distance).add(aim).applyMatrix4(frame);
 aim.applyMatrix4(frame);
 if(rec.paris){
   const focus=rec.paris.project(target[0],target[1],target[2]);
   camera.position.sub(aim).add(focus);aim.copy(focus);
 }
 const fov=camera.fov;
 camera.up.copy(up);camera.fov=rec.paris?44:30;
 const orbit=createViewportOrbit({camera,target:aim,minDistance:2,maxDistance:rec.paris?1000:300});
 const button=document.createElement('button');
 button.textContent='返回玩家视角';button.style.cssText='position:fixed;top:16px;left:50%;z-index:900;padding:9px 16px;border:0;border-radius:12px;color:white;background:#155958;cursor:pointer';
 document.body.append(button);
 // The old pier sits directly below two elevated tracks. Isolate the
 // dock only for inspection, without touching visibility or physics.
 let restoreView=()=>{};
 if(rec.paris){
   const {city}=rec.paris;
   const menu=document.createElement('select');
   menu.setAttribute('aria-label','巴黎六区定位');
   menu.style.cssText=button.style.cssText;
   menu.style.left='calc(50% + 126px)';
   menu.add(new Option('巴黎六区 · 全景',''));
   for(const [id,name] of city.districts)menu.add(new Option(name,id));
   const overview=()=>{orbit.target.copy(city.point(0,0,2));orbit.state.distance=245;orbit.state.pitch=1.2;};
   if(distance>20)overview();
   menu.onchange=()=>{
     const district=city.districts.find(([id])=>id===menu.value);
     if(!district)return overview();
     const [,,a,b]=district,anchor=city.point(a,b);
     orbit.target.copy(anchor).setLength(rec.support(anchor)??city.R);
     orbit.state.distance=86;orbit.state.pitch=1.16;
   };
   document.body.append(menu);
   restoreView=()=>menu.remove();
 }
 if(rec.id==='old-port'){
   let scene=rec.owner;
   while(scene.parent)scene=scene.parent;
   const toggle=button.cloneNode();
   toggle.style.left='calc(50% + 128px)';
   document.body.append(toggle);
   const previous=camera.layers.mask,background=scene.background,changed=[];
   const select=o=>{if(!o.layers.isEnabled(29)){changed.push(o);o.layers.enable(29);}};
   rec.owner.traverse(select);
   scene.traverse(o=>{if(o.isLight)select(o);});
   const sea=new T.Color(0x66a9b0);
   function inspect(active){
     camera.layers.mask=active?1<<29:previous;
     scene.background=active?sea:background;
     toggle.textContent=active?'显示周边':'港湾净景';
   }
   toggle.onclick=()=>inspect(camera.layers.mask===previous);
   inspect(true);
   restoreView=()=>{inspect(false);changed.forEach(o=>o.layers.disable(29));toggle.remove();};
 }
 const events=new AbortController(),opts={capture:true,signal:events.signal};

 let drag,buttonId;
 canvas?.addEventListener('pointerdown',e=>{drag=e;buttonId=e.button;canvas.setPointerCapture(e.pointerId);e.stopPropagation();},opts);
 canvas?.addEventListener('pointermove',e=>{if(drag&&e.buttons){orbit.drag(e.clientX-drag.clientX,e.clientY-drag.clientY,buttonId);drag=e;e.stopPropagation();}},opts);
 canvas?.addEventListener('lostpointercapture',()=>drag=null,opts);
 canvas?.addEventListener('wheel',e=>{orbit.wheel(e.deltaY);e.preventDefault();e.stopPropagation();},{...opts,passive:false});
 const stop=()=>{restoreView();events.abort();camera.fov=fov;camera.updateProjectionMatrix();button.remove();window.removeEventListener('keydown',key);};
 const key=e=>{if(e.key==='Escape'||/^(Key[WASD]|Arrow)/.test(e.code))stop();};
 button.onclick=stop;window.addEventListener('keydown',key);

 return ()=>{
   if(!button.isConnected)return;
   orbit.apply();
   return rec.id==='apostles'?orbit.state.distance:0;
 };
}
