import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', {
  paths:[process.cwd(), join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]
}));
const origin = 'http://localhost:8931';
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage();
  await page.route('**/visual-test',r=>r.fulfill({contentType:'text/html',body:
    '<script type="importmap">{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/jsm/"}}</script>'}));
  await page.goto(origin+'/TigerMessenger/visual-test');
  const result=await page.evaluate(async()=>{
    const T=await import('three');
    const root='./src/vendor/townscaper-rea-refactoring/src/';
    await import(root+'badnorth/battle.js');
    const {dragonFlightGeometry,flightTrail,drawDragonFlight}=await import(root+'badnorth/dragon-flight.js');
    const {buildMountainPathway,pathwayCells}=await import('./src/world/rea/mountainPathway.js');
    const chart={toWorld:(x,y,z,out)=>out.set(x,y+160,z)};
    const route=[[0,1,0],[3,2,0],[3,3,3],[3,4,6]];
    const road=buildMountainPathway({chart,n:21,step:3,half:30},{pathway:{route}},{ground:()=>1});
    const protectedCells=pathwayCells({n:21,step:3,half:30},route);
    const width=road.group.children.filter(o=>/tread|landing/.test(o.name)).map(o=>o.geometry.parameters.depth);
    const stage=new T.Group(), mesh=new T.Mesh(dragonFlightGeometry()),trail=new T.Line(flightTrail());
    stage.rotation.set(1.2,-.45,.72);
    stage.position.set(12,27,-23);
    stage.add(mesh,trail);
    const sample=t=>({x:t*2,y:4*t*(1-t),z:-t,look:[t*2+2,4*t*(1-t)+4-8*t,-t-1]});
    let minDot=1,maxGap=0;
    for(const t of [0,.2,.5,.8,1]){
      drawDragonFlight(mesh,trail,t,sample);
      const p=trail.geometry.attributes.position;
      const tip=new T.Vector3().fromBufferAttribute(p,p.count-1);
      maxGap=Math.max(maxGap,tip.distanceTo(mesh.position));
      const expected=new T.Vector3(2,4-8*t,-1).normalize().applyQuaternion(stage.quaternion);
      minDot=Math.min(minDot,mesh.getWorldDirection(new T.Vector3()).dot(expected));
    }
    mesh.geometry.computeBoundingBox();
    const mid=trail.geometry.attributes.position.getY(12);
    const {defaultBallisticTable,projectileState}=await import(root+'core/ballistic-table.js');
    const animation=defaultBallisticTable.lookup(2,0);
    const frame=t=>projectileState([0,0,0],[2,0,0],animation,t);
    drawDragonFlight(mesh,trail,animation.time,frame);
    const track=trail.geometry.attributes.position;
    const rise=track.getY(12)-(track.getY(0)+track.getY(24))/2;
    const descent=mesh.getWorldDirection(new T.Vector3()).dot(new T.Vector3(0,1,0).applyQuaternion(stage.quaternion));
    road.dispose();
    return {rise,descent,edge:protectedCells.has(9*21+10),width,minDot,maxGap,mid,tipZ:mesh.geometry.boundingBox.max.z};
  });
  assert.ok(result.rise>0 && result.descent<0 && result.edge);
  assert.ok(result.width.length>=5 && result.width.every(w=>w===5.4));
  assert.ok(result.minDot>.99999 && result.maxGap<1e-6 && result.mid===1 && Math.abs(result.tipZ)<1e-6);
  console.log(result);
} finally {await browser.close();}
