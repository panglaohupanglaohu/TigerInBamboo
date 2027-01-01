import {installLivingBank} from './morrisLivingBank.js';
import {registerSceneObjects} from '../scene-authoring/scene-objects.js';
import {styleMat} from '../style/materials.js';
import {createMorrisLakeTerrain,installMorrisLake} from './morrisLake.js?v=apostles-r8';
import * as T from 'three';
import {createMorrisPreservation} from './morrisPreservedRegions.js';
import {quatYToDir} from './sphereMath.js';
import {chooseMorrisIslandSite} from './morrisIslandSite.js?v=three-view-r9';
import {createMorrisHorse,animateMorrisHorse} from './morrisHorse.js?v=morris-direct-v13';
import {installMorrisBotany} from './morrisBotany.js?v=tapestry-r1-20261030';
import {createMorrisWildlife} from './morrisWildlife.js?v=wildlife-lod-r10';
import {createMorrisFlora,addPlaneTreeUnderstory} from './morrisFlora.js?v=tapestry-r1-20261030';
import {morrisViewer} from './morrisViewer.js';
// 2026-12-20 用户指出「下雪之后地面不是雪的颜色」：地形（草甸/山坡/步道）从没接雪天系统，
// 只有 Townscaper 体素屋顶上雪。这里把地表面材质接进同一个雪量 uniform（与 morrisTownStage 共享，
// 面板开关/?morrisSnow 同步驱动两者）。积雪判据与体素一致：朝上程度 + 风场起伏 + 颗粒噪声。
if(!globalThis.__tmMorrisSnowUniform){const q=new URLSearchParams(globalThis.location?.search||'').get('morrisSnow');const v=q===null?NaN:Number(q);globalThis.__tmMorrisSnowUniform={value:Number.isFinite(v)?Math.max(0,Math.min(1,v)):.85};}
export const morrisSnowUniform=globalThis.__tmMorrisSnowUniform;
export function injectMorrisTerrainSnow(mat){
 const prev=mat.onBeforeCompile;
 mat.onBeforeCompile=(shader,renderer)=>{
  prev?.(shader,renderer);
  shader.uniforms.uMorrisSnow=morrisSnowUniform;
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nvarying float vMorrisUp;\nvarying vec3 vMorrisP;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvMorrisUp=abs(normalize(objectNormal).y);   // 岛网格三角形绕序反向（法线指向行星内部），DoubleSide 渲染掩盖了它；abs 两面都朝上，底面不可见无副作用\nvMorrisP=transformed;');
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>','#include <common>\nuniform float uMorrisSnow;\nvarying float vMorrisUp;\nvarying vec3 vMorrisP;\nfloat tmSnowHashT(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}')
   .replace('#include <color_fragment>','#include <color_fragment>\nif(uMorrisSnow>0.001){float sn=clamp(uMorrisSnow,0.0,1.0);float wob=sin(vMorrisP.x*0.9+vMorrisP.z*0.7)*0.5+sin(vMorrisP.x*3.1-vMorrisP.z*2.3)*0.25;float grain=tmSnowHashT(floor(vMorrisP.xz*4.0))-0.5;float cover=smoothstep(0.55-0.25*sn,0.85-0.30*sn,vMorrisUp+wob*0.08+grain*0.05)*smoothstep(0.0,0.2,sn);vec3 snowCol=mix(vec3(0.82,0.87,0.94),vec3(0.96,0.97,0.99),smoothstep(0.5,1.0,vMorrisUp));diffuseColor.rgb=mix(diffuseColor.rgb,snowCol,cover);}');
 };
 mat.customProgramCacheKey=()=>'morris-terrain-snow-v1';
}
// Animals show only within this distance of the camera (world units).
const ANIMAL_VIEW_RANGE=70;const _animalPos=new T.Vector3();
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function createMorrisIsland({scene,R=160,obstacles=[],curves=[],near=null,route=null,birdAudio=null,anchor=null,awayFrom=null,sourceSample=null,protectedSites=[],preservedRegions=[]}={}){
 const planarAreaRatio=14*2/3,linearScale=Math.sqrt(planarAreaRatio),radius=22*linearScale;
 const site=chooseMorrisIslandSite({obstacles,curves,R,near,footprintRadius:radius,route,anchor,awayFrom}),root=new T.Group();root.position.copy(site.direction).multiplyScalar(R);root.quaternion.copy(quatYToDir(site.direction));root.name='morris-brocade-flower-island';
 if(route){const up=site.direction.clone(),front=route.departure.clone().normalize();front.addScaledVector(up,-front.dot(up)).normalize();const right=new T.Vector3().crossVectors(up,front).normalize();root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front));}
 scene?.add(root);
 let seed=74291;const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
 const edge=a=>radius*(1+.055*Math.sin(a*3+.7)+.028*Math.cos(a*7));
 const terrain=createMorrisLakeTerrain(R,edge),rawElevation=terrain.elevation;
 const preservation=createMorrisPreservation(root,preservedRegions);terrain.preservation=preservation;terrain.isProtected=preservation.containsLocal;
 root.updateWorldMatrix(true,false);const inverse=root.matrixWorld.clone().invert();
 const keepouts=protectedSites.map(s=>{const q=s.position.clone().applyMatrix4(inverse);return{x:q.x,z:q.z,r:s.radius??2,h:(s.floorRadius??s.position.length())-R};}).filter(s=>Math.hypot(s.x,s.z)<radius+10);
 const railKeepouts=curves.filter(c=>c?.getSpacedPoints).flatMap(c=>c.getSpacedPoints(1200)).map(p=>{const q=p.clone().applyMatrix4(inverse);return{x:q.x,z:q.z,r:4.5,h:p.length()-R-.12};}).filter(s=>Math.hypot(s.x,s.z)<radius+8);
 const oldGroundCache=new Map();
 const originalGround=(x,z,h)=>{if(!sourceSample)return null;const key=x.toFixed(3)+','+z.toFixed(3);if(oldGroundCache.has(key))return oldGroundCache.get(key);const y=Math.sqrt(Math.max(1,(R+(h??.6))**2-x*x-z*z))-R;const r=sourceSample(root.localToWorld(new T.Vector3(x,y,z)));oldGroundCache.set(key,r);return r;};
 // Flat lake, curved outer bank. Blend onto the domain over the full
 // width of the garden instead of dropping the entire rim in its last row.
 const radialHeight=(x,z)=>{
   if(terrain.isProtected(x,z))return null;
   const bank=terrain.bankElevation?.(x,z);if(bank!=null)return bank;
   const u=Math.hypot(x,z)/edge(Math.atan2(z,x));
   if(u>1+1e-6)return null;
   let h=rawElevation(x,z);
   if(terrain.inLake(x,z))return h;
   if(u>.76){
     const r=originalGround(x,z,h);
     const join=Number.isFinite(r)?r-R:-.75;
     const high=h??Math.hypot(x,R+3.8,z)-R;
     h=T.MathUtils.lerp(high,join,T.MathUtils.smoothstep(u,.76,1));
   }
   if(h==null)return null;
   for(const list of [keepouts,railKeepouts])for(const s of list){
     const d=Math.hypot(x-s.x,z-s.z);
     if(d<s.r+2)h=T.MathUtils.lerp(Math.min(h,s.h),h,T.MathUtils.smoothstep(d,s.r,s.r+2));
   }
   return h;
 };
 const heightAt=(x,z,h=radialHeight(x,z))=>Math.sqrt(Math.max(1,(R+(h??-.75))**2-x*x-z*z))-R;
 terrain.elevation=radialHeight;terrain.height=heightAt;
 const p=[],colors=[],ix=[],rings=128,segments=320,c1=new T.Color(0x3f5f34),c2=new T.Color(0x8d8b74),col=new T.Color();
 for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2,r=edge(a)*j/rings,x=Math.cos(a)*r,z=Math.sin(a)*r,y=heightAt(x,z);p.push(x,y,z);const join=j/rings>.82&&Number.isFinite(originalGround(x,z,radialHeight(x,z)));col.copy(c1).lerp(new T.Color(0x56704a),T.MathUtils.smoothstep(radialHeight(x,z)??0,9,24)).lerp(c2,join?0:T.MathUtils.smoothstep(j/rings,.92,.985));colors.push(col.r,col.g,col.b);}
 for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;ix.push(a,b,a+1,b,b+1,a+1);}
 const keepTriangle=(a,b,c)=>[a,b,c].every(k=>!terrain.isProtected(p[k*3],p[k*3+2]));const safeIndices=[];for(let k=0;k<ix.length;k+=3)if(keepTriangle(ix[k],ix[k+1],ix[k+2]))safeIndices.push(ix[k],ix[k+1],ix[k+2]);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(safeIndices);geo.computeVertexNormals();const slopeNormal=geo.attributes.normal,slopePos=geo.attributes.position,slopeColors=geo.attributes.color,stone=new T.Color(0xa9a28c),shadeStone=new T.Color(0x857f6c),surfaceColor=new T.Color();for(let k=0;k<slopePos.count;k++){const pos=new T.Vector3().fromBufferAttribute(slopePos,k),normal=new T.Vector3().fromBufferAttribute(slopeNormal,k),up=pos.clone().add(new T.Vector3(0,R,0)).normalize(),weight=Math.max(T.MathUtils.smoothstep(1-Math.abs(normal.dot(up)),.30,.62),T.MathUtils.smoothstep(pos.clone().add(new T.Vector3(0,R,0)).length()-R,22,30)*.25);surfaceColor.fromBufferAttribute(slopeColors,k);const rockColor=shadeStone.clone().lerp(stone,.62+.16*Math.sin(pos.y*2+pos.x*.12+pos.z*.1));surfaceColor.lerp(rockColor,weight*.96);slopeColors.setXYZ(k,surfaceColor.r,surfaceColor.g,surfaceColor.b);}geo.computeBoundingSphere();const groundMat=styleMat('morris.island.ground','MeshStandardMaterial',{vertexColors:true,roughness:1,side:T.DoubleSide});injectMorrisTerrainSnow(groundMat);const ground=new T.Mesh(geo,groundMat);ground.name='morris-island-real-spherical-ground';ground.receiveShadow=true;root.add(ground);
 terrain.shoreSource=()=>({pos:ground.geometry.attributes.position.array,ix:ground.geometry.index.array,level:terrain.waterY,rings,segments});
 // The sandy S-walk is deliberately open; blooms grow in interlaced bands around it.
 const routePlan=terrain.route,pathDistance=(x,z)=>routePlan.nearest(x,z).distance,pathX=z=>routePlan.points.reduce((p,q)=>Math.abs(q.z-z)<Math.abs(p.z-z)?q:p).x;
 for(const p of routePlan.points)p.h=radialHeight(p.x,p.z)??p.h;
 terrain.galleryRoad=routePlan.points;
 const canPlant=(x,z)=>!terrain.isProtected(x,z)&&terrain.onBank(x,z,1.0)&&Math.hypot((x-30)/7,(z-12)/6)>1.12&&!terrain.bridgeSightline(x,z)&&!railKeepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+1)&&!keepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+1)&&(radialHeight(x,z)??99)<45&&Math.abs((radialHeight(x+.6,z)??99)-(radialHeight(x-.6,z)??99))<1.0&&Math.abs((radialHeight(x,z+.6)??99)-(radialHeight(x,z-.6)??99))<1.0&&Math.hypot(x+14,z-5)>12&&!terrain.stream.some(p=>Math.hypot(x-p.x,z-p.z)<3.2);
 const pathP=[],pathI=[],pathC=[],roadCenters=[],across=[-1.6,-.8,0,.8,1.6],sand=new T.Color(0xe2cd98),worn=new T.Color(0xc9b27e),roadColor=new T.Color();
 for(const [rows,isBranch] of [[routePlan.points,false],[routePlan.branch||[],true]]){const base=pathP.length/3;for(let j=0;j<rows.length;j++){const p=rows[j],a=rows[Math.max(0,j-1)],b=rows[Math.min(rows.length-1,j+1)],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1,nx=-dz/d,nz=dx/d;for(const side of across){const x=p.x+side*nx,z=p.z+side*nz;pathP.push(x,heightAt(x,z)+.065-.018*(side/1.6)**2,z);const wear=Math.abs(side)>1.5?.22+.08*Math.sin(p.s*.7):.04+.025*Math.sin(p.s*1.7+side*3);roadColor.copy(sand).lerp(worn,wear);pathC.push(roadColor.r,roadColor.g,roadColor.b);}if(!isBranch)roadCenters.push(new T.Vector3(p.x,heightAt(p.x,p.z)+.065,p.z));if(j<rows.length-1&&(isBranch||!routePlan.isBridge((p.s+rows[j+1].s)/2)))for(let k=0;k<4;k++){if(terrain.isProtected(p.x,p.z))continue;const n=base+j*5+k;pathI.push(n,n+5,n+1,n+1,n+5,n+6);}}}
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pathP,3));pg.setAttribute('color',new T.Float32BufferAttribute(pathC,3));pg.setIndex(pathI);pg.computeVertexNormals();const walkMat=styleMat('morris.island.walk','MeshStandardMaterial',{vertexColors:true,roughness:1,side:T.DoubleSide});injectMorrisTerrainSnow(walkMat);const walk=new T.Mesh(pg,walkMat);walk.name='morris-real-switchback-mountain-approach';walk.receiveShadow=true;root.add(walk);
 const gravelPoints=[];for(let j=0;j<routePlan.points.length;j+=9){const p=routePlan.points[j];if(routePlan.isBridge(p.s)||p.s>routePlan.length-8)continue;const q=routePlan.at(p.s+.2);for(const side of[-1,1]){const len=Math.hypot(q.x-p.x,q.z-p.z)||1,x=p.x-(q.z-p.z)/len*side*1.88,z=p.z+(q.x-p.x)/len*side*1.88;if(radialHeight(x,z)!=null)gravelPoints.push([x,z,j]);}}
 const gravel=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),styleMat('morris.island.gravel','MeshStandardMaterial',{color:0xc9bea0,roughness:1}),gravelPoints.length),gd=new T.Object3D();gravel.name='morris-path-scattered-low-shoulder-gravel';gravelPoints.forEach(([x,z,j],k)=>{gd.position.set(x,heightAt(x,z)+.025,z);gd.rotation.set(j,.5*j,j*.2);gd.scale.set(.06+.025*Math.sin(j)**2,.035,.08);gd.updateMatrix();gravel.setMatrixAt(k,gd.matrix);});gravel.computeBoundingSphere();gravel.receiveShadow=true;root.add(gravel);
 let actualMaxGrade=0;for(let j=1;j<roadCenters.length;j++){if(routePlan.isBridge(routePlan.points[j].s))continue;const a=roadCenters[j-1].clone().add(new T.Vector3(0,R,0)),b=roadCenters[j].clone().add(new T.Vector3(0,R,0)),dr=b.length()-a.length(),dist=a.distanceTo(b),tangent=Math.sqrt(Math.max(1e-8,dist*dist-dr*dr));actualMaxGrade=Math.max(actualMaxGrade,Math.abs(dr)/tangent);}
 routePlan.report.actualRoadMaxRadialGrade=actualMaxGrade;routePlan.report.surface='real graded ground shoulders plus raycast-supported winding road mesh';
 const landscape=installMorrisLake({root,terrain,heightAt,R,edge,pathX,canFace:(x,z)=>!railKeepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+5)&&!keepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+5)&&Math.hypot(x+14,z-5)>11&&Math.hypot(x-30,z-12)>8&&pathDistance(x,z)>2.6,canDress:(x,z)=>!railKeepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+5)&&!keepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+5)&&Math.hypot(x+14,z-5)>14&&pathDistance(x,z)>5});
 landscape.supports.push(walk);
 terrain.roadSurface=walk.geometry.attributes.position;
 let livingBank={active:false,reason:'legacy'};
 // 2026-12-19 湖面缩小+山环改造：living bank 的平缓砾石岸与山地岸线直接冲突，停用；
 // 山体坡度本身即湖岸，与原「砾石唇」审美让位于高山峡谷湖泊。
 livingBank={active:false,reason:'mountain-reshape'};
 terrain.bankFree=(x,z)=>terrain.onBank(x,z,.4)&&!terrain.isProtected(x,z)&&
  !railKeepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+1)&&
  !keepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+1)&&pathDistance(x,z)>routePlan.shoulder;
 if(new URLSearchParams(globalThis.location?.search).get('morrisBank')==='on'){
  try{livingBank=installLivingBank({root,ground,landscape,terrain,edge,R});}
  catch(error){livingBank={active:false,reason:error.message};console.warn('莫西斯湖保留原岸线',error);}
 }
 // Verdure carpet tolerates steeper banks than trees/bouquets: the tapestry target is flowered edge to edge.
 const canCarpet=(x,z)=>!terrain.isProtected(x,z)&&terrain.onBank(x,z,.5)&&Math.hypot((x-30)/7,(z-12)/6)>1.12&&!terrain.bridgeSightline(x,z)&&!railKeepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+1)&&!keepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+1)&&(radialHeight(x,z)??99)<45&&Math.abs((radialHeight(x+.6,z)??99)-(radialHeight(x-.6,z)??99))<2.0&&Math.abs((radialHeight(x,z+.6)??99)-(radialHeight(x,z-.6)??99))<2.0&&Math.hypot(x+14,z-5)>11&&!terrain.stream.some(p=>Math.hypot(x-p.x,z-p.z)<2.4);
 const flora=createMorrisFlora({group:root,heightAt,pathDistance,random,linearScale:radius*1.09/19,canPlant:canCarpet}),horses=[];
 const horseSpots=[[0,0,edge(Math.PI/2)*.88,0]];for(const[i,x0,z0,yaw]of[[1,-38,8,1.1],[2,40,-6,-2.2]]){for(const[dx,dz]of[[0,0],[4,0],[-4,0],[0,4],[0,-4],[6,6],[-6,-6]]){const x=x0+dx,z=z0+dz;if(canPlant(x,z)&&pathDistance(x,z)>4){horseSpots.push([i,x,z,yaw]);break;}}}
 for(const[i,x,z,yaw]of horseSpots){const horse=createMorrisHorse({coat:[0xe7dec4,0x94633f,0x46372e][i],cloth:[0x1b4f63,0x1b5261,0x8c2a30][i],seed:i});horse.scale.multiplyScalar(.45);horse.position.set(x,heightAt(x,z),z);horse.rotation.y=yaw;root.add(horse);
  // Seat each hoof on the actual authored slope, without tilting the whole horse.
  horse.updateMatrix();
  for(const leg of horse.userData.horse.legs){const foot=new T.Vector3(0,-1.59,.1).add(leg.position).applyMatrix4(horse.matrix);leg.position.y+=(heightAt(foot.x,foot.z)-foot.y)/horse.scale.y;}
  horses.push(horse);}
 const canTree=(x,z)=>terrain.onBank(x,z,2)&&Math.hypot((x-30)/7,(z-12)/6)>1.65&&!terrain.bridgeSightline(x,z)&&radialHeight(x,z)!=null&&pathDistance(x,z)>4&&!railKeepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+3)&&!keepouts.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+3)&&Math.hypot(x+14,z-5)>14&&!terrain.stream.some(p=>Math.hypot(x-p.x,z-p.z)<3.5);
 const bankRoot=new T.Group();root.add(bankRoot);bankRoot.add=function(object){if(object.isGroup){let a=Math.atan2(object.position.z,object.position.x),r=edge(a)*.83;
 // 2026-12-19 山环改造：.83 在山体扇区是陡坡。除保护区外，坡度过陡或高程过高的
 // 角度同样顺延——树木留在低缓草甸，岩壁留给山石。
 const steep=(x,z)=>{const h=heightAt(x,z);return h>7.5||Math.abs(heightAt(x+1.2,z)-h)>1.4||Math.abs(heightAt(x,z+1.2)-h)>1.4;};
 for(let attempt=0;attempt<64;attempt++){const x=Math.cos(a)*r,z=Math.sin(a)*r;if(!terrain.isProtected(x,z)&&!steep(x,z))break;a+=.1;r=edge(a)*.83;}
 object.position.set(Math.cos(a)*r,heightAt(Math.cos(a)*r,Math.sin(a)*r),Math.sin(a)*r);object.scale.multiplyScalar(.55);}T.Group.prototype.add.call(this,object);return this;};
 const botany=installMorrisBotany({root:bankRoot,heightAt:()=>3.8,pathDistance:()=>99,canPlant:()=>true,canTree:()=>true,outerMeadow:true});
 const unregisterObjects=registerSceneObjects([...botany.trees,...botany.cypresses,...botany.hollyhocks].map(object=>({id:object.userData.authoringId,name:object.userData.authoringName,kind:object.userData.authoringKind,object})));
 const understory=addPlaneTreeUnderstory({group:root,trees:botany.trees,heightAt,random});
 const wildlife=createMorrisWildlife({root,heightAt,trees:botany.trees,safeSite:(x,z)=>canPlant(x,z)&&pathDistance(x,z)>3,playBird:(kind,position)=>birdAudio?.play(kind,position)??false});
 for(const rabbit of wildlife.rabbits){const a=Math.atan2(rabbit.z,rabbit.x),r=edge(a)*.975;rabbit.x=Math.cos(a)*r;rabbit.z=Math.sin(a)*r;}
 const ray=new T.Raycaster(),worldUp=new T.Vector3();
 const report={livingBank,revision:'morris-townscaper-lake-20261031',lakeAreaRatio:.8*2/3,oldCastleRemoved:true,townscaperCastle:landscape.townscaper.seededCastle,castlePatrol:landscape.castlePatrol.status(),seagulls:landscape.townscaper.birds?.stats??null,style:'Arts and Crafts / William Morris inspired original geometry',site:site.report,flowers:flora.flowerCount,bouquetClumps:flora.bouquetClumps,floraRevision:flora.revision,curledLeafClumps:flora.acanthusClumps,horses:horses.length,animalScaleRatio:.45,animalRelativeToV2:.6,plantScaleRatio:.85,treeHeightPolicy:'mounted courier envelope below half high-tree height',terrainLayout:"lake shrunk to 2/3 area at lower water level; high mountain sector over one third of the rim, widened meadow garden elsewhere",planarAreaRatio,areaReductionRatio:2/3,expandedAreaRatio:4/3,linearScale,radius,diameter:radius*2,pathWidth:3.2,protectedExistingSites:keepouts.length,protectedRailSamples:railKeepouts.length,originalShoreJoin:!!sourceSample,...landscape.report,...botany.report,rabbits:8,robins:4,cuckoos:3,oldSceneMoved:false,navigationTraversalVerified:false};
 const api={root,ground,terrain,preservation,townscaper:landscape.townscaper,survey:site.survey,horses,botany,wildlife,landscape,route:routePlan,walk,near,report,heightAt,radialHeight,previewListening:false,requestBird:null,audioStatus:()=>birdAudio?.status()??null,
  sampleGroundRadius(position){root.updateWorldMatrix(true,false);const local=root.worldToLocal(position.clone());if(Math.hypot(local.x,local.z)>radius*1.085||local.y< Math.sqrt(Math.max(1,(R-4)**2-(radius*1.085)**2))-R-4||local.y>70)return null;const h=radialHeight(local.x,local.z);if(h===null)return null;
  // Analytic surface first: the ground mesh is built from the same heightAt, so the 122k-triangle raycast per hoof is unnecessary.
  const surfY=Math.sqrt(Math.max(1,(R+h)**2-local.x*local.x-local.z*local.z))-R;const surfLen=root.localToWorld(new T.Vector3(local.x,surfY,local.z)).length();
  // Only authored supports (rock shoulders, bridge, castle base) can sit above that surface.
  worldUp.copy(position).normalize();ray.set(worldUp.clone().multiplyScalar(R+50),worldUp.clone().negate());ray.far=95;const hit=ray.intersectObjects(landscape.supports,false)[0];return hit&&hit.point.length()>surfLen?hit.point.length():surfLen;},
  update(dt,time){report.seagulls=landscape.townscaper.birds?.stats??null;horses.forEach(h=>animateMorrisHorse(h,time));wildlife.update(dt,time);landscape.update(time);const viewer=morrisViewer.camera;if(viewer){const r2=ANIMAL_VIEW_RANGE*ANIMAL_VIEW_RANGE,show=o=>{if(!o)return;o.getWorldPosition(_animalPos);o.visible=_animalPos.distanceToSquared(viewer.position)<r2;};horses.forEach((h,i)=>{if(i===0)return show(h);if(!h)return;h.getWorldPosition(_animalPos);h.visible=_animalPos.distanceToSquared(viewer.position)<2500;});wildlife.rabbits.forEach(r=>show(r.root));wildlife.birds.forEach(b=>show(b.root));}if(api.requestBird){wildlife.call(api.requestBird);api.requestBird=null;}},
  dispose(){unregisterObjects();landscape.townscaper.dispose();root.removeFromParent();const gs=new Set(),ms=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>ms.add(m));});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());}
 };
 root.userData.morrisIsland=report;return api;
}
