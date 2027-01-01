import {PALETTES} from '../src/core/palette.js';
import assert from 'node:assert/strict';
import {GRIDS,PARIS_GRIDS} from '../src/core/builderGrids.js';
import {decorateCells} from '../src/core/spatial.js';
import {World} from '../src/core/world.js';
import {sharedRelax} from '../src/core/sharedRelax.js';
import {WFCLandBuilder,districts} from '../src/terrain/WFCLandBuilder.js';
import {WFCPlantBuilder} from '../src/life/WFCPlantBuilder.js';
import {settleLand} from '../src/build/settleLand.js';
import {mixStyles,encodeWorkshop,decodeWorkshop} from '../src/build/workshopFinishes.js';
import chart from '../src/terrain/parisChart.js';
import {parisRoutes} from '../src/terrain/parisRoutes.js';
import {WorldMesh} from '../src/world/worldmesh.js';
import {terrainCollider} from '../src/terrain/terrain-collide.js';
const originalArea=chart.rows.reduce((sum,row,z)=>sum+Array.from(row).filter((h,x)=>h>0&&Math.abs(z-75-chart.banks[x])>=7.1).length,0);
for(const def of Object.values({...GRIDS,...PARIS_GRIDS})){
 const grid=decorateCells(def.build());sharedRelax(grid)(.82);
 const w=new World(grid);w.palette=PALETTES.town;mixStyles(w);
 WFCLandBuilder(w,{plan:'paris'});
 const land=w.cells.filter(c=>w.ground(c));
 const area=land.reduce((total,c)=>total+Math.abs(c.pts.reduce((a,p,i)=>{
   const q=c.pts[(i+1)%c.n];return a+p.x*q.z-p.z*q.x;
 },0))/2,0)*w.parisSite.scale**2;
 const free=land.filter(c=>!w.parisSite.cells[c.id].locked).length;
 assert.ok(Math.abs(area/originalArea-1)<.01);
 if(def===PARIS_GRIDS.parisQuad)assert.ok(free>=2100);
 console.log(def.name,{originalArea,area,land:land.length,free});
 WFCPlantBuilder(w,{seed:11});
 settleLand(w,'apostles',11,true);
 const copy=new World(grid);decodeWorkshop(encodeWorkshop(w,'terrain',{palette:true}),copy);
 const {scale,cells}=copy.parisSite;
 for(const c of copy.cells)if(cells[c.id].locked){
   assert.ok(!copy.topIsBuilt(c)&&!copy.plants[c.id]);
 }
 for(const [i,[id,,x,z]] of chart.districts.entries()){
   const [,a,b]=districts[i];
   assert.ok(Math.hypot(a*82-x,b*82+z)<1e-6);
   assert.ok(copy.cells.some(c=>copy.ground(c)&&Math.hypot(c.cx*scale-x,c.cz*scale+z)<4),id);
 }
 copy.terrainCollide=true;copy.softTops=copy.relaxedLand=true;
 const wm=new WorldMesh(copy,{levelHeight:.5});wm.rebuild();
 const roads=parisRoutes(copy),ground=terrainCollider(copy);
 for(const [x,z] of [...chart.bridges.map(x=>[x,chart.banks[x+98]]),...chart.spring.filter(([,b])=>b===-18||b===-28)]){
   assert.ok(roads.deckHeight(x,z)>0);
   if(!chart.bridges.includes(x))continue;
   for(const side of [-1,1]){
    let h;
    for(let d=8;d<=16;d+=.5){
     const b=z+d*side;h=ground.heightAt(x/scale,-b/scale);
     if(h){assert.ok(Math.abs(roads.deckHeight(x,b)-h.y-.027)<1e-5);break;}
    }
    assert.ok(h,'missing bank '+[x,z,side]);
   }
 }
 console.log(def.name,'six districts, seven bridges');
}
