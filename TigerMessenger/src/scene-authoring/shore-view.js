import {addBankMesh} from '../procgen/landscape/bank-mesh.js';
import * as T from '../../vendor/three.module.js';

// Render a fixed camera on the actual welded lake and the connected water cut.
// Keep only a bitmap in the workshop so repeated trials release their GPU state.
export function shoreView({level,pos,ix,water,faces}, {plants,line}){
 const fig=document.createElement('figure'),canvas=document.createElement('canvas');
 fig.style.margin='12px 0';
 const W=1440,H=640;
 canvas.width=W;canvas.height=H;
 canvas.style.cssText='display:block;width:100%;border-radius:10px';
 canvas.setAttribute('aria-label','莫西斯湖 · 岸边林地与水中倒影');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,W/H,.1,300);
 const renderer=new T.WebGLRenderer({antialias:true});
 const mirror=new T.WebGLRenderTarget(W,H);
 renderer.setSize(W,H);
 try{
  const sky=new T.Color(0xffe9c6);
  scene.background=sky;
  scene.fog=new T.FogExp2(sky,.021);
  const land=new T.Group();scene.add(land);
  scene.add(new T.HemisphereLight(0xfff5df,0xc7c3be,1.65));
  const sun=new T.DirectionalLight(0xffdea4,2.1);
  sun.position.set(-24,19,13);scene.add(sun);
  const geometry=(coords,index)=>{
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
   g.setIndex(Array.from(index));g.computeVertexNormals();return g;
  };
  const ground=geometry(pos,ix),colors=[];
  for(let i=0;i<pos.length;i+=3){
   const h=pos[i+1]-level;
   const slope=1-Math.abs(ground.attributes.normal.getY(i/3));
   const c=new T.Color(0xb79e70);
   c.lerp(new T.Color(0x9caa58),T.MathUtils.smoothstep(h,.12,.8));
   c.lerp(new T.Color(0x837663),Math.min(1,slope*2));
   colors.push(c.r,c.g,c.b);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  land.add(new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
  addBankMesh(T,land,{plants,line},level);
  const dome=new T.Mesh(new T.SphereGeometry(210,40,24),new T.ShaderMaterial({
   side:T.BackSide,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 p;void main(){
    float h=abs(normalize(p).y);
    gl_FragColor=vec4(mix(vec3(1.,.82,.54),vec3(.19,.57,.71),smoothstep(0.,.32,h)),1.);
    #include <colorspace_fragment>
   }`}));
  scene.add(dome);
  camera.position.set(-14,6.1,54);camera.lookAt(10,4.55,64);
  land.scale.y=-1;land.position.y=2*level;
  renderer.setRenderTarget(mirror);renderer.render(scene,camera);
  land.scale.y=1;land.position.y=0;renderer.setRenderTarget(null);
  scene.add(new T.Mesh(geometry(water,faces),new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{reflection:{value:mirror.texture}},
   vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`uniform sampler2D reflection;varying vec3 p;
    void main(){
     vec2 uv=gl_FragCoord.xy/vec2(1440.,640.);
     float d=distance(cameraPosition,p);
     float w=sin(43.*p.x+sin(p.z*4.)*2.)*.42+sin(19.*p.x+1.8*p.z)*.35+sin(p.x*8.+sin(p.z))*.23;
     vec3 refl=texture2D(reflection,uv+vec2(.003,.013)*w).rgb;
     vec3 lake=mix(vec3(.038,.26,.29),vec3(.32,.62,.57),smoothstep(6.,27.,d));
     gl_FragColor=vec4(mix(lake,refl,.28+.46*smoothstep(6.,26.,d))+w*.021+smoothstep(.83,.99,w)*.36,1.);
     #include <colorspace_fragment>
    }`
  })));
  renderer.render(scene,camera);
  canvas.getContext('2d').drawImage(renderer.domElement,0,0);
 }finally{
  scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose();});
  mirror.dispose();renderer.dispose();renderer.forceContextLoss();
 }
 const caption=document.createElement('figcaption');
 caption.textContent='莫西斯湖　·　水位 '+level.toFixed(2)+' m　｜　实景地形切片，植被与倒影为试算效果';
 fig.append(canvas,caption);
 return fig;
}
