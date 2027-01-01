import * as THREE from 'three';

// Bake local falloff once per edit. Night intensity remains a uniform.
// One additive point batch for the paper halos, no light per eave.
export function lanternLight(parent,material,night,game=false){
 const prev=material.onBeforeCompile;
 const cacheKey=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>cacheKey+'-lantern'+game;
 material.onBeforeCompile=function(shader,...args){
   prev.call(this,shader,...args);
   shader.uniforms.uLanternNight=night;
   const vars='uniform float uLanternNight; varying float vLantern;\n';
   shader.vertexShader=vars+'attribute float aLantern;\n'+(game?'attribute float aGlow; varying float vWindow;\n':'')+shader.vertexShader.replace('void main() {','void main() { vLantern=aLantern;'+(game?'vWindow=aGlow;':''));
   shader.fragmentShader=vars+(game?'varying float vWindow;\n':'')+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLanternNight*(vec3(1.,.335,.079)*max(vLantern,0.)+vec3(1.,.045,.006)*max(-vLantern,0.)'+(game?'+vec3(1.,.64,.23)*vWindow*1.45':'')+');');
 };
 const mat=new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
   uniforms:{night,screen:{value:1}},
   vertexShader:`uniform float screen;
   void main(){
     vec4 v=modelViewMatrix*vec4(position,1.);
     gl_PointSize=clamp(.33*screen*projectionMatrix[1][1]*length(modelMatrix[0].xyz)/max(.15,-v.z),1.,192.);
     gl_Position=projectionMatrix*v;
   }`,
   fragmentShader:`uniform float night;
   void main(){
     float r=length(gl_PointCoord-.5)*2.;
     float a=max(0.,exp(-r*r*4.5)-.012);
     gl_FragColor=vec4(1.,.53,.17,night*a*.56*smoothstep(.12,.25,r));
   }`
 });
 const halo=new THREE.Points(new THREE.BufferGeometry(),mat);
 halo.name='jiangnan-lanterns';halo.renderOrder=4;
 const size=new THREE.Vector2();
 halo.onBeforeRender=r=>{mat.uniforms.screen.value=r.getDrawingBufferSize(size).y;};
 parent.add(halo);
 return (g,lights=[])=>{
   const pts=[],bins=new Map(),R=.54;
   for(const p of lights){
     pts.push(p.x,p.y,p.z);
     const x=Math.floor(p.x/R),z=Math.floor(p.z/R);
     for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
       const key=i*65536+j;
       if(!bins.has(key))bins.set(key,[]);
       bins.get(key).push(p);
     }
   }
   halo.geometry.dispose();
   halo.geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
   halo.visible=lights.length>0;
   const pos=g.attributes.position,values=new Float32Array(pos.count);
   if(lights.length)for(let i=0;i<values.length;i++){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
     const bucket=bins.get(Math.floor(x/R)*65536+Math.floor(z/R));
     if(!bucket)continue;
     for(const p of bucket){
       const d=((x-p.x)**2+(y-p.y)**2+(z-p.z)**2)/(R*R);
       if(d<.029&&g.attributes.aGlow.getX(i)>0){values[i]=-.86;break;}
       if(d<1)values[i]=Math.max(values[i],.68*(1-Math.sqrt(d))**2);
     }
   }
   g.setAttribute('aLantern',new THREE.BufferAttribute(values,1));
 };
}
