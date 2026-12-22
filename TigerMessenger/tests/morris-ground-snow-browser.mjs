import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {homedir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:720,height:480}});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,500))});
 await page.route('**/ground-test',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><script type="importmap">{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/jsm/"}}</script>'}));
 await page.goto('http://localhost:8931/TigerMessenger/ground-test');
 const samples=await page.evaluate(async()=>{
  const base='./src/vendor/townscaper-rea-refactoring/src/core/';
  const [T,{MorrisTownStage},{buildQuadGrid},{World},{buildCellIndex},{PALETTES}]=await Promise.all(['three','./src/world/morrisTownStage.js',...['grid','world','spatial','palette'].map(n=>base+n+'.js')].map(p=>import(p)));
  const grid=buildQuadGrid({radius:6,hexSize:1}),world=new World(grid);
  world.palette=PALETTES.town;world.deepPlinth=2.5;
  for(const c of grid.cells)if(Math.hypot(c.cx,c.cz)<3.3&&c.id%6) {world.fill(c,c.id%4===0?3:1);world.color[c.id]=Math.floor(c.id/4)%5};
  const stage=new MorrisTownStage({world,grid,index:buildCellIndex(grid),anchor:new T.Group(),waterGeometry:new T.PlaneGeometry(40,40).rotateX(-Math.PI/2)});
  stage.worldMesh.rebuild();
  stage.mesh.geometry=stage.reflection.geometry=stage.worldMesh.geometry;
  const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true}),camera=new T.PerspectiveCamera(45,1.5,.1,100);
  document.body.append(renderer.domElement);renderer.setSize(720,480);camera.position.set(6,5,6);camera.lookAt(0,0,0);
  renderer.toneMapping=T.ACESFilmicToneMapping;const gl=renderer.getContext();
  return [false,true].map(enabled=>{
   stage.reflection.visible=enabled;renderer.render(stage.scene,camera);
   const data=new Uint8Array(720*480*4);
   gl.readPixels(0,0,720,480,gl.RGBA,gl.UNSIGNED_BYTE,data);
   let white=0;
   for(let i=0;i<data.length;i+=4)if(Math.min(data[i],data[i+1],data[i+2])>200)white++;
   return white;
  });
 });
 console.log(samples);
 await page.screenshot({path:'artifacts/morris-ground/after.png'});
 assert.ok(samples[0]>20000&&samples[1]>=samples[0]*.99);
}finally{await browser.close()}
