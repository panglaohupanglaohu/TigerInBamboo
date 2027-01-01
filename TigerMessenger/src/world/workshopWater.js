import * as T from 'three';

// Render only the two vertex-colour batches in reflection. No second pass
// over the planet, tram, sky or interface. The original buffers stay shared.
export function workshopWater(extent,mesh){
 const proxy=new T.Scene(),mirror=new T.Group();
 mirror.scale.y=-1;proxy.add(mirror);
 const tint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 tint.onBeforeCompile=s=>{
   s.vertexShader='varying float above;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nabove=position.y;');
   s.fragmentShader='varying float above;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(above<0.)discard;');
 };
 for(const batch of [mesh,...mesh.children.filter(o=>o.name==='WFCPlantBuilder')])mirror.add(new T.Mesh(batch.geometry,tint));
 const image={value:null},seconds={value:0},strength={value:0};
 let target;
 const surface=new T.MeshBasicMaterial({color:0x66a9b0,transparent:true,depthWrite:false});
 surface.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{reflected:image,seconds,strength});
   s.vertexShader='varying vec2 lakeUV; varying vec4 lakeClip;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nlakeUV=uv*2.-1.;lakeClip=gl_Position;');
   s.fragmentShader='uniform sampler2D reflected;uniform float seconds,strength;varying vec2 lakeUV;varying vec4 lakeClip;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec2 coord=lakeClip.xy/lakeClip.w*.5+.5;
     float w=sin(lakeUV.y*241.+sin(lakeUV.x*47.)+seconds*1.3)+.55*sin(lakeUV.y*413.-lakeUV.x*22.-seconds);
     vec4 ghost=texture2D(reflected,coord+vec2(.0018,.003)*w);
     diffuseColor.rgb=mix(diffuseColor.rgb,ghost.rgb,ghost.a*strength);
     diffuseColor.rgb+=vec3(.007,.012,.011)*w;
     diffuseColor.a*=1.-smoothstep(.66,1.,length(lakeUV));
   `);
 };
 const lake=new T.Mesh(new T.CircleGeometry(extent*1.08,96),surface);
 lake.rotation.x=-Math.PI/2;lake.position.y=-.006;lake.name='workshop-water';
 const center=new T.Vector3(),clear=new T.Color();
 lake.onBeforeRender=(renderer,scene,camera)=>{
   seconds.value=performance.now()*.001;
   const distance=camera.position.distanceTo(center.setFromMatrixPosition(mesh.matrixWorld));
   strength.value=.36*(1-T.MathUtils.smoothstep(distance,90,143));
   if(!strength.value||renderer.xr.isPresenting)return;
   target??=new T.WebGLRenderTarget(512,320);
   const mask=camera.layers.mask;
   const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
   renderer.getClearColor(clear);
   proxy.matrixAutoUpdate=false;proxy.matrix.copy(mesh.matrixWorld);proxy.matrixWorldNeedsUpdate=true;
   try{
     camera.layers.enable(0);renderer.autoClear=true;renderer.setClearColor(0,0);renderer.setRenderTarget(target);
     renderer.render(proxy,camera);image.value=target.texture;
   }finally{
     camera.layers.mask=mask;renderer.setRenderTarget(old);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;
   }
 };
 surface.addEventListener('dispose',()=>{target?.dispose();tint.dispose();});
 return lake;
}
