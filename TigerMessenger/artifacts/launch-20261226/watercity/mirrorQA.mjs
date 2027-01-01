import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--disable-gpu-sandbox']});
try{
const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('error',e.message));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-450))});
await p.route('**/mirror-test.html',r=>r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/addons/"}}</script>'}));
await p.goto('http://localhost:8931/TigerMessenger/mirror-test.html');
const shots=await p.evaluate(async()=>{
 const T=await import('three'),{MorrisTownStage}=await import('./src/world/morrisTownStage.js');
 const base='./src/vendor/townscaper-rea-refactoring/src/core/';
 const {buildQuadGrid}=await import(base+'grid.js'),{decorateCells,buildCellIndex}=await import(base+'spatial.js'),{World}=await import(base+'world.js'),{PALETTES}=await import(base+'palette.js');
 const grid=decorateCells(buildQuadGrid({radius:8})),world=new World(grid);
 world.palette=PALETTES.town;world.finishes=new Map();world.finishAt=()=>null;
 const anchor=new T.Group(),stage=new MorrisTownStage({world,grid,index:buildCellIndex(grid),anchor,waterGeometry:new T.PlaneGeometry(50,50).rotateX(-Math.PI/2)});
 const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(800,540);
 const camera=new T.PerspectiveCamera(42,800/540,.1,100);
 camera.position.set(3,3,8);camera.lookAt(0,.4,0);camera.updateMatrixWorld();
 const shots=[];
 for(const color of ['#ce3721','#45da54',null]){
  if(color){
   world.palette={...PALETTES.town,colors:PALETTES.town.colors.map(()=>color)};
   for(const c of world.cells)if(Math.hypot(c.cx,c.cz)<1.24){
    world.fill(c,4,{rock:false});world.color[c.id]=0;
   }
   world.touch();stage.worldMesh.invalidate();stage.update(0);
  }else stage.setDebug('reflection',false);
  renderer.clear();stage.renderOverlay({renderer,camera});
  shots.push(renderer.domElement.toDataURL());
 }
 return shots;
});
shots.forEach((s,i)=>fs.writeFileSync('land/mirror'+i+'.png',Buffer.from(s.split(',')[1],'base64')))
}finally{await b.close()}
