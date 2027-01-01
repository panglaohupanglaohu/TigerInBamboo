import {loadDistrict,clearBuildings,legacyCity} from './workshopLots.js';
import {P} from '../core/params.js';
import {sunElevationForPhase,nightFactor} from './sunRig.js';
import * as THREE from 'three';
import {plantMesh,lanternLight,district,districts,unpackCity,packCity} from '../vendor/apostle-cities.js';

export function useCity(id){
 return Object.hasOwn(districts,id)&&new URLSearchParams(globalThis.location?.search).get('apostlesCities')!=='0';
}
export function seatCity({id,parent,parentInv,frame,water,Y,Rw,blockedAt,decodeWorld,key,rockMat,hoverMat,buildingScale=1,vertical=1,town=district(id)}){
 const {grid,world,wm,style}=town;
 const S=town.S*buildingScale;
 const L=town.L*vertical;
 let elevation=()=>0;
 const bendU=(x,z)=>S*(x*x+z*z)/(2*Rw)-elevation(x,z)/S;
 const cap=new Map();
 function maxLevelAt(c){
   if(!cap.has(c.id)){
     let h=12;
     while(h&&blockedAt(c.cx*S,c.cz*S,h*L*S))h--;
     cap.set(c.id,h);
   }
   return cap.get(c.id);
 }
 let dropped=0;
 function clip(){
   for(const c of world.cells){
     if(!world.top(c))continue;
     const limit=maxLevelAt(c);
     if(world.top(c)>limit){
       dropped++;
       for(let l=limit+1;l<=12;l++)world.setSolid(c,l,false);
     }
   }
 }
 function generate(){town.generate();if(useCity(id)&&!legacyCity)clearBuildings(world);clip();}
 let restored=false;
 try{
   if(key&&useCity(id))restored=loadDistrict(localStorage,id,world);
 }catch{generate();}
 clip();
 const group=new THREE.Group();group.name='apostle-reacode-'+id;
 parentInv.clone().multiply(frame).multiply(new THREE.Matrix4().makeScale(S,S,S)).decompose(group.position,group.quaternion,group.scale);
 const hover=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(Math.max(6,...grid.cells.map(c=>c.n))*3),3)),hoverMat);
 hover.visible=false;hover.frustumCulled=false;
 const rock=new THREE.Mesh(wm.geometry,rockMat);
 // Existing ground, minimap and travel callers look up this historic scene key.
 rock.name='g30-far-mountain';rock.castShadow=rock.receiveShadow=true;
 group.add(rock,hover);
 const dusk={value:0};
 let lightEaves;
 rock.onBeforeRender=()=>{dusk.value=nightFactor(P.sunRigManual?P.sunElevation:sunElevationForPhase(P.timeOfDay));};
 const center=new THREE.Vector3();
 const st={...town,S,L,id,setTerrain(fn){elevation=fn;wm.invalidate();refresh();},group,rock,center,hover,restored,bendU,Rw,maxLevelAt,clip,generate,refresh,lodNear:[],lodMid:[],editing:false,city:true};
 function refresh(){
   clip();if(wm.rebuild()===false)return;
   const g=wm.geometry,p=g.attributes.position;
   for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)*2*L-bendU(p.getX(i),p.getZ(i)));
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
   rock.geometry=g;
   plantMesh(rock,world,wm.shape,L,bendU);
   st.updateLand?.();
   const lamps=wm.build.roofStats.lanterns??[];
   if(lamps.length&&!lightEaves){
     rock.material=rockMat.clone();
     lightEaves=lanternLight(group,rock.material,dusk,true);
   }
   lightEaves?.(g,lamps.map(({x,y,z})=>({x,y:y*2*L-bendU(x,z),z})));
   center.copy(g.boundingSphere.center).applyMatrix4(frame.clone().scale(new THREE.Vector3(S,S,S)));
   st.r=g.boundingSphere.radius*S;
   rock.userData.seaStack={height:g.boundingBox.max.y*S,radius:st.r,detailId:'apostle-'+id,seaAnchor:water.toArray(),worldUp:Y.toArray(),placement:'wfc-city',waterSupport:'rendered-ocean-triangle'};
 }
 rock.userData.apostleMass=id;rock.userData.cityStyle=style;
 rock.userData.reacode={world,grid,index:town.index,levelHeight:L,scale:S};
 rock.userData.coastalSurface={revision:'cities-v1:'+id,method:'wfc-city'};
 refresh();parent.add(group);group.updateWorldMatrix(true,true);
 const land=world.cells.filter(c=>world.top(c)).length;
 st.pack=town.pack??(()=>packCity(id,world));
 st.reload=raw=>{
   if(raw)unpackCity(id,world,raw);else generate();
   wm.invalidate();refresh();
 };
 st.summary={id,style,land,dropped,scale:S,cells:grid.cells.length,height:rock.userData.seaStack.height,triangles:wm.stats.triangles,restoredEdit:restored};
 return st;
}

// Index only the district underfoot. A radial ray from just above the
// courier keeps the floor under a gate distinct from the parapet above.
const ray=new THREE.Raycaster(),direction=new THREE.Vector3(),local=new THREE.Vector3(),hits=[];
export function cityGround(states,position){
 if(!states?.length)return null;
 const r=position.length();
 direction.copy(position).normalize();
 for(const st of states){
   if(!st.city||!st.rock.visible||!st.group.visible)continue;
   const dot=direction.dot(st.center);
   if(dot<=0||st.center.lengthSq()-dot*dot>(st.r+1)**2)continue;
   const start=r+.65;
   ray.ray.origin.copy(direction).multiplyScalar(start);
   ray.ray.direction.copy(direction).negate();
   ray.far=start-st.Rw+2;
   hits.length=0;st.rock.raycast(ray,hits);
   let best=-Infinity;
   for(const h of hits){
     if(h.face.normal.y<=.5)continue;
     // The garden trees and courtyard ornaments share the paving mesh.
     // Their upper faces must not lift the courier off the foundation.
     if(st.style==='karlsruhe'||st.style==='paris'||st.grid.kind==='mixed-v1'){
       st.rock.worldToLocal(local.copy(h.point));
       const c=st.index.cellAt(local.x,local.z);
       if(c&&(st.grid.kind==='mixed-v1'||st.style==='paris'||['park','court','lawn'].includes(c.lot))&&st.world.top(c)===1&&
          local.y+st.bendU(local.x,local.z)>st.L+.055)continue;
     }
     best=Math.max(best,h.point.length());
   }
   if(Number.isFinite(best))return best;
 }
 return states.paris?.support(position)??null;
}
