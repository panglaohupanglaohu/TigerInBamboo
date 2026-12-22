import {createRequire} from 'node:module';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:1600,height:960}});
 p.on('console',m=>{if(m.type()==='error') console.log(m.text().slice(0,300))});
 await p.route('**/visual-test',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><script type="importmap">{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/jsm/"}}</script>'}));
 await p.goto('http://localhost:8931/TigerMessenger/visual-test');
 await p.evaluate(async()=>{
 const T=await import('three'),{createSurf}=await import('./src/world/vikings/dragonSurf.js');
 const {officialOceanLevelAt}=await import('./src/world/waterV8/officialOcean.js');
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,5/3,.1,450);
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1600,960);document.body.append(renderer.domElement);
 const sun=new T.DirectionalLight(0xffe1a5,3.1);sun.position.set(18,32,24);
 scene.add(sun,new T.HemisphereLight(0xffefd9,0x91bed8,1.85));
 const rim=new T.DirectionalLight(0xff9c55,3.9);rim.position.set(-15,14,-20);scene.add(rim);
 const surf=createSurf(scene),point=(x,z)=>new T.Vector3(x,160,z).normalize();
 const radius=160+officialOceanLevelAt(point(0,0));
 const sea=new T.Mesh(new T.SphereGeometry(radius,512,256),new T.ShaderMaterial({
 vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 p;void main(){vec3 n=normalize(p);float w=sin(p.z*6.+sin(p.x*1.3)+sin(p.z*3.))+sin(p.x*2.+p.z*14.)*.35;float f=pow(1.-max(0.,dot(n,normalize(cameraPosition-p))),3.);vec3 col=mix(vec3(.10,.42,.49),vec3(.86,.81,.66),f)+.028*w+smoothstep(1.1,1.34,w)*.18;gl_FragColor=vec4(col,1.);}`}));
 scene.add(sea);
 const sky=new T.Mesh(new T.SphereGeometry(310,64,32),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;void main(){float h=smoothstep(-.28,.45,normalize(d).y);gl_FragColor=vec4(mix(vec3(1.,.78,.53),vec3(.23,.49,.67),h),1.);}'}));scene.add(sky);
 for(let i=0;i<106;i++)surf.update(1/60,point,(i-105)*.13);
 if(surf.foam.count<100||surf.riders.length!==18)throw Error('surf');
 window.procession=async()=>{
   surf.group.visible=false;
   const {createDragonCavalry}=await import('./src/world/vikings/dragonSoldier.js?v=cav-r1');
   scene.remove(sea,sky);
   scene.background=new T.Color('#a5a49d');
   const floor=new T.Mesh(new T.PlaneGeometry(1500,1500),new T.MeshBasicMaterial({color:0xaaa9a3}));
   floor.rotation.x=-Math.PI/2;floor.position.y=radius;scene.add(floor);
   const poses=[[-5.2,-.55,-.87],[-1.94,.5,-.55],[1.62,.5,-.39],[5.08,-.35,-.78]];
   poses.forEach(([x,z,a],i)=>{
     const r=createDragonCavalry(['standard','foot','standard','bow'][i]);
     r.position.set(x,radius,z);r.scale.setScalar(1.36);r.rotation.y=a;scene.add(r);
     const sh=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({color:0x382f29,transparent:true,opacity:.20}));
     sh.rotation.x=-Math.PI/2;sh.position.y=.016;sh.scale.set(.86,1.83,1);r.add(sh);
   });
   window.pose(0,4.65,18,0,2.42,0,29);
 };
 window.pose=(x,y,z,a,b,c,fov)=>{cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(x,radius+y,z);sky.position.copy(cam.position);cam.lookAt(a,radius+b,c);renderer.render(scene,cam)};
 });
 const out='artifacts/dragon-march';mkdirSync(out,{recursive:true});
 for(const [name,args] of Object.entries({breakers:[-5,1.5,8,0,2,-1,38],charge:[1,6,16,0,2,-5,35],formation:[0,25,21,0,1,-10,40],banner:[6.6,6,6,1.85,5.8,-.6,35],surf:[8,2.35,6,0,1.56,-1,32],armor:[-2.8,4.1,4,0,3.05,0,35],portrait:[-1.2,4.2,2.7,0,3.5,0,34],scroll:[40,8,-3,0,2,-11,44],horse:[9,3,1,0,2,0,35],lead:[-4,2,12,0,3.6,-1,41]})){
 await p.evaluate(a=>window.pose(...a),args);await p.screenshot({path:out+'/'+name+'.png'});}
 await p.evaluate(()=>window.procession());
 await p.screenshot({path:out+'/riders.png'});
}finally{await browser.close()}
