import * as THREE from '../vendor/three/three.module.js';
import { TIGER_CORAL_PALETTE } from './tigerCoralGait.js';
import {applyTigerTargetV1} from './tigerTargetV1.js';
// ===== tiger-model-2 回滚开关 =====
// V2_LIT_COAT=true：虎皮走 MeshLambertMaterial（吃方向光/环境光）+ fog:true（随竹溪雾衰减），
// 并在 onBeforeCompile 追加半球光与固定方向 wrap-diffuse，恢复 flat/toon 下的体积。
// 置 false 即逐字还原旧 MeshBasicMaterial(fog:false) 的“无光照贴纸”外观（shader 注入一并关闭）。
const V2_LIT_COAT=true;
// tiger-model-6 可见层回滚开关：false 即还原 n19/n21 旧单色 0xb68b3f 眼；true 时用琥珀径向渐变+高光贴图（瞳孔仍由独立 pupil 节点承担，贴图不画黑瞳避免双瞳）。
const V2_EYE_IRIS=true;
let _v2EyeIrisMap=null;
function getV2EyeIrisMap(){if(_v2EyeIrisMap)return _v2EyeIrisMap;const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');const g=ctx.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'#e0b45c');g.addColorStop(.55,'#c8923f');g.addColorStop(1,'#8a5a1e');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();ctx.arc(24,23,4.5,0,Math.PI*2);ctx.fill();_v2EyeIrisMap=new THREE.CanvasTexture(c);_v2EyeIrisMap.colorSpace=THREE.SRGBColorSpace;_v2EyeIrisMap.needsUpdate=true;return _v2EyeIrisMap;}
// 固定方向主光（与面部 plane 同侧：上前方），用于 wrap-diffuse 近似。
const V2_KEY_LIGHT='vec3(-.35,.65,.7)';
// 三档明暗：半球光（背亮腹暗）× wrap-diffuse。height=体轴高度，n=物体空间法线。
const V2_SHADE_GLSL=`float tigerShade(float height,vec3 n){
 float hemi=clamp(height*.5+.5,0.,1.);
 float wrap=max(dot(normalize(n),normalize(${V2_KEY_LIGHT})),0.);
 return mix(.76,1.05,hemi)*(wrap*.55+.45);
}`;
// 唯一材质构造点：回滚只改 V2_LIT_COAT 一行。basic:true 的件（虎眼）两态都保持 Basic。
const coatMaterialFactory=(params={})=>{
 const opts=Object.assign({},params);
 const forceBasic=opts.basic===true;
 delete opts.basic;
 if(V2_LIT_COAT&&!forceBasic)return new THREE.MeshLambertMaterial(Object.assign({fog:true},opts));
 return new THREE.MeshBasicMaterial(Object.assign({fog:false},opts));
};
// 取骨骼变形后的物体空间法线（行走时明暗随肌肉流动）；chunk 缺失时退回属性法线。
const skinnedNormalHook=(src,varying)=>src.includes('#include <defaultnormal_vertex>')
 ?src.replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\n'+varying+'=normalize(objectNormal);')
 :src.replace('#include <begin_vertex>','#include <begin_vertex>\n'+varying+'=normalize(normal);');
// An opt-in V2 coat on the existing articulated tiger. Original Blender data stays intact.
export function applySwampTigerV2(tiger){
 if(tiger.userData.swampTigerV2Ready)return;
 tiger.userData.swampTigerV2Ready=Promise.resolve(tiger.userData.tigerAnatomy?.ready).then(()=>{
  const materials=new Map(),textures=new Map();
  tiger.traverse(node=>{
   if(!node.isMesh||node.userData.isOutline)return;
   const recolor=source=>{
    if(materials.has(source))return materials.get(source);
    let result=source;
    if(/Tiger_V3_.*(Pattern|Striped)/.test(source.name)&&source.map?.image){
     let map=textures.get(source.map);
     if(!map){const img=source.map.image,canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,img.width,img.height);
      for(let i=0;i<pixels.data.length;i+=4){const mix=THREE.MathUtils.smoothstep(pixels.data[i],10,43);for(let c=0;c<3;c++)pixels.data[i+c]=Math.round([52,51,61][c]*(1-mix)+[205,143,72][c]*mix);}
      ctx.putImageData(pixels,0,0);map=new THREE.CanvasTexture(canvas);map.flipY=source.map.flipY;map.wrapS=source.map.wrapS;map.wrapT=source.map.wrapT;map.repeat.copy(source.map.repeat);map.offset.copy(source.map.offset);map.colorSpace=THREE.SRGBColorSpace;textures.set(source.map,map);
     }
     // tiger-model-2：保留 source 的 side/vertexColors/透明信息（旧 recolor 只留 side，顶点色被丢弃）
     const carry={side:source.side,vertexColors:!!source.vertexColors,transparent:!!source.transparent,opacity:typeof source.opacity==='number'?source.opacity:1,alphaTest:typeof source.alphaTest==='number'?source.alphaTest:0};
     result=coatMaterialFactory(Object.assign({map,color:0xffffff},carry));result.name='V2_'+source.name;
    }else if(source.name==='Tiger_V3_Deep_Ink'){result=coatMaterialFactory(Object.assign({color:TIGER_CORAL_PALETTE.stripe},carry));result.name='V2_Coral_Ink';}else if(source.name==='Tiger_V3_Ivory'){result=coatMaterialFactory(Object.assign({color:TIGER_CORAL_PALETTE.ivory},carry));result.name='V2_Ivory';}
    materials.set(source,result);return result;
   };
   node.material=Array.isArray(node.material)?node.material.map(recolor):recolor(node.material);
  });
  const byId=new Map();tiger.traverse(n=>{if(n.userData.blenderSourceNode)byId.set(n.userData.blenderSourceNode,n);});
  const head=byId.get('n8');if(head)head.scale.multiplyScalar(.93);
  for(const id of ['n2','n6']){
   const mesh=byId.get(id);if(!mesh?.geometry)continue;mesh.geometry=mesh.geometry.clone();const p=mesh.geometry.attributes.position,colors=[];
   for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),muscle=id==='n2'?1.05-.12*Math.exp(-Math.pow((z+.4)/.8,2)):1.08;p.setXYZ(i,x*muscle,id==='n6'?y*.88:y,z*(id==='n2'?1.1:1));const c=.66+.34*THREE.MathUtils.smoothstep(y,-1,1.2);colors.push(c,c,c);}
   p.needsUpdate=true;mesh.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();mesh.material=mesh.material.clone();mesh.material.vertexColors=true;
  }
  // Adult face: compact almond eyes, a lower forehead and paired whisker pads.
  const edit=(id,fn)=>{const m=byId.get(id);if(!m?.geometry)return;m.geometry=m.geometry.clone();const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++)fn(p,i);p.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingSphere();return m;};
  edit('n9',(p,i)=>{const y=p.getY(i);if(y>0){p.setY(i,y*.82);p.setX(i,p.getX(i)*.95);}});
  for(const [id,side]of [['n19',-1],['n21',1]]){
   const eye=edit(id,(p,i)=>{p.setX(i,side*.59+(p.getX(i)-side*.59)*.7);p.setY(i,.09+(p.getY(i)-.09)*.55);});if(eye)eye.material=(V2_EYE_IRIS&&eye.geometry?.attributes?.uv)?coatMaterialFactory({map:getV2EyeIrisMap(),color:0xffffff,basic:true}):coatMaterialFactory({color:0xb68b3f,basic:true});
   const brow=byId.get('add:Tiger_Heavy_Brow_'+id);if(brow){brow.geometry=brow.geometry.clone();brow.geometry.computeBoundingBox();const c=brow.geometry.boundingBox.getCenter(new THREE.Vector3());brow.geometry.translate(-c.x,-c.y,-c.z).scale(.8,.38,.65).translate(c.x,c.y-.035,c.z-.10);}
   const pupil=byId.get('add:Tiger_Round_Pupil_'+id);if(pupil){pupil.geometry=pupil.geometry.clone();pupil.geometry.computeBoundingBox();const c=pupil.geometry.boundingBox.getCenter(new THREE.Vector3());pupil.geometry.translate(-c.x,-c.y,-c.z).scale(.5,.55,1).translate(c.x,c.y,c.z);}
  }
  const bridge=byId.get('add:Tiger_Broad_Nasal_Bridge');if(bridge)bridge.material=coatMaterialFactory({color:TIGER_CORAL_PALETTE.coat});
  const muzzle=byId.get('n23');if(muzzle){muzzle.geometry=muzzle.geometry.clone();muzzle.geometry.scale(.9,.85,1);}
  if(head)for(const side of [-1,1]){const pad=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),coatMaterialFactory({color:TIGER_CORAL_PALETTE.ivory}));pad.scale.set(.29,.20,.22);pad.position.set(side*.24,-.37,1.18);pad.name='v2-tiger-whisker-pad';head.add(pad);}
  // Upper-leg mass, narrow wrists and bent hind hocks; retain all four animated pivots.
  for(const id of ['n53','n60','n67','n74']){
   edit(id,(p,i)=>{const y=p.getY(i),rear=id==='n67'||id==='n74',muscle=rear?.72+.52*THREE.MathUtils.smoothstep(y,-1.3,.5):.72+.4*THREE.MathUtils.smoothstep(y,-1.5,.4);p.setX(i,p.getX(i)*muscle);if(rear)p.setZ(i,p.getZ(i)-.20*Math.exp(-Math.pow((y+1.1)/.4,2))+.12*THREE.MathUtils.smoothstep(y,-.5,.5));else p.setZ(i,p.getZ(i)*muscle);});
  }
  for(const id of ['n55','n62','n69','n76']){
   const paw=edit(id,(p,i)=>{p.setX(i,p.getX(i)*.84);p.setZ(i,.22+(p.getZ(i)-.22)*.86);});if(!paw)continue;
   const p=paw.geometry.attributes.position,colors=[];for(let i=0;i<p.count;i++){const c=new THREE.Color(0xe4d9bd).lerp(new THREE.Color(0xc18a4b),THREE.MathUtils.smoothstep(p.getY(i),-2.09,-1.83));colors.push(c.r,c.g,c.b);}paw.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));paw.material=coatMaterialFactory({vertexColors:true});
  }
  // Pale throat and belly remain part of the skin, not separate white armour pieces.
  for(const id of ['n2','n6']){const mesh=byId.get(id);if(!mesh)continue;mesh.material.onBeforeCompile=shader=>{
   shader.vertexShader=skinnedNormalHook(shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerSkin;\nvarying vec3 vTigerSkinNormal;'),'vTigerSkinNormal').replace('#include <begin_vertex>','#include <begin_vertex>\nvTigerSkin=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerSkin;\nvarying vec3 vTigerSkinNormal;\n'+(V2_LIT_COAT?V2_SHADE_GLSL:'')).replace('#include <color_fragment>',`#include <color_fragment>
    ${V2_LIT_COAT?`// tiger-model-2：半球光+wrap-diffuse 先压出背亮腹暗，法线含蒙皮，行走时明暗流动
    float tigerCoatShade=tigerShade(vTigerSkin.y,vTigerSkinNormal);
    diffuseColor.rgb*=tigerCoatShade;`:''}
    float belly=1.-smoothstep(-.82,-.35,vTigerSkin.y);
    float throat=smoothstep(1.7,2.3,vTigerSkin.z)*(1.-smoothstep(-.3,.35,vTigerSkin.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.888,.807,.651)${V2_LIT_COAT?'*tigerCoatShade':''},max(belly,throat)*.9);`);
  };mesh.material.customProgramCacheKey=()=> 'swamp-tiger-belly-41';}
  for(const id of ['n47','n50']){const tip=byId.get(id);if(tip)tip.material=coatMaterialFactory({color:TIGER_CORAL_PALETTE.stripe});}
  // Muzzle relief: a defined chin, lip cleft and shaded whisker pads.
  const chin=byId.get('add:Tiger_Ivory_Chin');if(chin){chin.geometry=chin.geometry.clone();chin.geometry.computeBoundingBox();const c=chin.geometry.boundingBox.getCenter(new THREE.Vector3());chin.geometry.translate(-c.x,-c.y,-c.z).scale(.8,.55,.84).translate(c.x,c.y+.045,c.z);}
  if(head){
   const lipMat=new THREE.LineBasicMaterial({color:TIGER_CORAL_PALETTE.ink,fog:false});
   for(const pts of [[[0,-.36,1.4],[0,-.48,1.405]], [[-.34,-.47,1.34],[-.18,-.52,1.40],[0,-.48,1.405],[.18,-.52,1.40],[.34,-.47,1.34]]]){const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(...p))),lipMat);line.name='v2-tiger-lip';head.add(line);}
   head.traverse(n=>{if(!n.isMesh||n.name!=='v2-tiger-whisker-pad')return;const p=n.geometry.attributes.position,colors=[];for(let i=0;i<p.count;i++){const shade=.7+.3*THREE.MathUtils.smoothstep(p.getY(i),-1,.8);colors.push(shade,shade,shade);}n.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));n.material=n.material.clone();n.material.vertexColors=true;});
  }

  // Small, cupped tiger ears with pale inner fur instead of upright black discs.
  for(const id of ['n15','n17']){
   const ear=byId.get(id);if(!ear)continue;ear.geometry=ear.geometry.clone();ear.geometry.computeBoundingBox();const c=ear.geometry.boundingBox.getCenter(new THREE.Vector3());
   for(const n of [ear,byId.get('add:Tiger_Round_Ear_Inner_'+id)]){if(!n?.geometry)continue;n.geometry=n.geometry.clone();const p=n.geometry.attributes.position;for(let i=0;i<p.count;i++){p.setX(i,c.x+(p.getX(i)-c.x)*.87);p.setY(i,c.y+(p.getY(i)-c.y)*.72-.075);}p.needsUpdate=true;n.geometry.computeVertexNormals();n.geometry.computeBoundingSphere();}
   const inner=byId.get('add:Tiger_Round_Ear_Inner_'+id);if(inner){const p=inner.geometry.attributes.position,col=[];for(let i=0;i<p.count;i++){const shade=.5+.5*THREE.MathUtils.smoothstep(p.getY(i),c.y-.2,c.y+.12);const color=new THREE.Color(0xc0a88d).multiplyScalar(shade);col.push(color.r,color.g,color.b);}inner.geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));inner.material=coatMaterialFactory({vertexColors:true,side:THREE.DoubleSide});}
  }

  // Cheek ruff follows the jaw in overlapping fur lobes rather than a spherical face edge.
  if(head)for(const side of [-1,1]){
   const old=byId.get(side<0?'n11':'n13');if(old)old.visible=false;
   for(let j=0;j<4;j++){
    const g=new THREE.SphereGeometry(1,14,10),p=g.attributes.position,col=[];
    for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i),z=p.getZ(i);p.setXYZ(i,x*(.14+j*.014),y*(.28-j*.018),z*.18);const c=new THREE.Color(j===0?0xc48b4f:0xded9c5).multiplyScalar(.73+.27*THREE.MathUtils.smoothstep(y,-1,.7));col.push(c.r,c.g,c.b);}
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();const fur=new THREE.Mesh(g,coatMaterialFactory({vertexColors:true}));fur.name='v2-tiger-cheek-ruff';fur.position.set(side*(.80+j*.027),-.08-j*.13,.33+j*.055);fur.rotation.z=side*.35;head.add(fur);
   }
  }

  // Unequal tapered and forked flank stripes, drawn in the existing torso UVs.
  const skin=byId.get('n2')?.material.map;
  if(skin){
   const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle='#c67f3a';ctx.fillRect(0,0,1024,512);ctx.fillStyle='#202727';
   for(let j=-1;j<19;j++){
    const phase=j*1.731,base=j*59+8*Math.sin(j*4.1),height=512,width=8+6*(.5+.5*Math.sin(j*2.4));
    const center=v=>base+12*Math.sin(v*.009+phase)+7*Math.sin(v*.019+phase*.4);
    ctx.beginPath();for(let y=0;y<=height;y+=4){const taper=.28+.72*Math.pow(Math.abs(Math.sin(y/height*Math.PI+phase*.15)),.65);ctx.lineTo(center(y)-width*taper,y);}for(let y=height;y>=0;y-=4){const taper=.28+.72*Math.pow(Math.abs(Math.sin(y/height*Math.PI+phase*.15)),.65);ctx.lineTo(center(y)+width*taper,y);}ctx.closePath();ctx.fill();
    if(j%3!==0){const y=130+(j*71%250);ctx.beginPath();ctx.moveTo(center(y),y);ctx.bezierCurveTo(center(y)+25,y+18,center(y+90)+25,y+75,center(y+110)+20,y+110);ctx.bezierCurveTo(center(y+90)+18,y+72,center(y)+9,y+20,center(y)-3,y+12);ctx.closePath();ctx.fill();}
   }
   const map=new THREE.CanvasTexture(canvas);map.flipY=skin.flipY;map.wrapS=skin.wrapS;map.wrapT=skin.wrapT;map.repeat.copy(skin.repeat);map.offset.copy(skin.offset);map.colorSpace=THREE.SRGBColorSpace;for(const id of ['n2','n6']){const m=byId.get(id);if(m){m.material.map=map;m.material.needsUpdate=true;}}
  }

  // Restrained ink-and-flat-colour facial planes make cheekbones and nose readable.
  for(const id of ['n9','n23','n25','add:Tiger_Broad_Nasal_Bridge']){
   const m=byId.get(id);if(!m?.isMesh)continue;m.material=m.material.clone();m.material.onBeforeCompile=shader=>{
    shader.vertexShader=skinnedNormalHook(shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerFaceNormal;'),'vTigerFaceNormal');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerFaceNormal;').replace('#include <color_fragment>',`#include <color_fragment>
     float lightPlane=dot(normalize(vTigerFaceNormal),normalize(vec3(-.35,.65,.7)));
     ${V2_LIT_COAT?`// tiger-model-2：二值 step(.05) 换成三档 smoothstep，颧骨/鼻梁恢复暗部-中间调-高光
     float planeLit=smoothstep(-.10,.35,lightPlane);
     float planeRim=smoothstep(.35,.78,lightPlane);
     diffuseColor.rgb*=mix(mix(.84,.99,planeLit),1.07,planeRim);`:`diffuseColor.rgb*=.91+.09*step(.05,lightPlane);`}`);
   };m.material.customProgramCacheKey=()=> 'swamp-tiger-face-planes-47';
  }

  // A shared body-space wrap carries stripes continuously across chest and torso joins.
  for(const id of ['n2','n6']){const m=byId.get(id);if(!m)continue;const previous=m.material.onBeforeCompile;m.material.onBeforeCompile=shader=>{previous(shader);shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
   vec2 coatUv=vec2(vTigerSkin.z*.18+.5,atan(vTigerSkin.y,vTigerSkin.x)/6.2831853+.5);
   diffuseColor*=texture2D(map,coatUv);
   #endif`);};m.material.customProgramCacheKey=()=> 'swamp-tiger-continuous-coat-48';}

  // Four rounded toes and a compact heel replace the flat slipper-like paw mesh.
  for(const id of ['n55','n62','n69','n76']){
   const paw=byId.get(id);if(!paw)continue;const positions=[],normals=[],colors=[];
   const pieces=[{c:[0,-1.915,.04],r:[.29,.18,.31]},...[-.24,-.08,.08,.24].map((x,i)=>({c:[x,-1.935,.44-(i===0||i===3?.035:0)],r:[.095,.16,.22]}))];
   for(const part of pieces){const g=new THREE.SphereGeometry(1,16,10).toNonIndexed();g.scale(...part.r).translate(...part.c);const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));const c=new THREE.Color(0xe2d7bf).lerp(new THREE.Color(0xbf8748),THREE.MathUtils.smoothstep(p.getY(i),-2.075,-1.85));colors.push(c.r,c.g,c.b);}g.dispose();}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeBoundingSphere();paw.geometry=g;paw.material=coatMaterialFactory({vertexColors:true});
  }

  // Scapular rise and tucked abdomen replace the straight barrel silhouette.
  edit('n2',(p,i)=>{const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const waist=Math.exp(-Math.pow((z+.75)/.85,2));p.setX(i,x*(1-.10*waist));p.setY(i,y+.19*Math.exp(-Math.pow((z-1.1)/.65,2))*THREE.MathUtils.smoothstep(y,.1,1.1)+.20*waist*(1-THREE.MathUtils.smoothstep(y,-.9,-.2)));});
  for(const id of ['n53','n60'])edit(id,(p,i)=>{const y=p.getY(i),shoulder=Math.exp(-Math.pow((y-.35)/.43,2));p.setX(i,p.getX(i)*(1+.18*shoulder));p.setZ(i,p.getZ(i)*(1+.12*shoulder));});

  // Limb bands follow the leg's long axis; the former oversized U-shaped marks are removed.
  for(const id of ['n53','n60','n67','n74']){
   const m=byId.get(id);if(!m)continue;m.material=coatMaterialFactory({map:byId.get('n2').material.map});m.material.onBeforeCompile=shader=>{
    shader.vertexShader=skinnedNormalHook(shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerLeg; varying vec3 vTigerLegNormal;'),'vTigerLegNormal').replace('#include <begin_vertex>','#include <begin_vertex>\nvTigerLeg=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTigerLeg; varying vec3 vTigerLegNormal;\n'+(V2_LIT_COAT?V2_SHADE_GLSL:'')).replace('#include <map_fragment>',`#ifdef USE_MAP
     vec2 legUv=vec2(vTigerLeg.y*.14+.52,atan(vTigerLeg.z,vTigerLeg.x)/6.2831853+.5);
     diffuseColor*=texture2D(map,legUv);
     #endif
     ${V2_LIT_COAT?`// tiger-model-2：腿部三档 smoothstep + 半球/wrap，行走时肌肉起伏有明暗流动
     float legPlane=dot(normalize(vTigerLegNormal),normalize(vec3(-.3,.5,.8)));
     diffuseColor.rgb*=mix(mix(.86,1.,smoothstep(-.10,.35,legPlane)),1.06,smoothstep(.35,.80,legPlane));
     diffuseColor.rgb*=tigerShade(vTigerLeg.y*.35,vTigerLegNormal);`:`diffuseColor.rgb*=.91+.09*step(.05,dot(normalize(vTigerLegNormal),normalize(vec3(-.3,.5,.8))));`}`);
   };m.material.customProgramCacheKey=()=> 'swamp-tiger-limb-coat-51';
  }
  for(const id of ['n57','n64','n71','n78'])edit(id,(p,i)=>{p.setX(i,p.getX(i)*.72);p.setZ(i,.22+(p.getZ(i)-.22)*.72);});

  applyTigerTargetV1(tiger);
  tiger.userData.refreshTigerFootGeometry?.();
  tiger.userData.swampTigerV2Coat=true;
  // V3: whole skinned Blender tiger driven by this rig (?tiger=classic keeps the old look).
  if(new URLSearchParams(globalThis.location?.search||'').get('tiger')!=='classic'&&globalThis.document)import('./tigerSkinV3.js').then(m=>m.upgradeTigerToV3(tiger)).catch(e=>console.warn('[tiger-v3] fallback to classic',e));
 });
}
