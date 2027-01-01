import {chromium} from '../../../../tools/shot/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>console.log(e.message));p.on('dialog',d=>d.accept());
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});
 const ids=['apostles'];
 const hash=({grid,world:w})=>{
 let n=7;const push=v=>n=Math.imul(n^Math.round(v*100000),16777619);
 for(const p of grid.verts){push(p.x);push(p.z);}
 for(const a of [w.solid,w.rock,w.plants,w.river,w.color])for(const v of a??[])push(v);
 return n;
 };
 const checks={};
 for(const id of ids){
 await p.goto('http://localhost:8766/index.html?gameScene='+id);
 await p.waitForFunction(()=>window.rea);
 if(id==='apostles'||id==='bookshop'){
 await p.click('[aria-controls=plant-builder]');await p.click('#plant-build');
 await p.click('[aria-controls=wfc-home]');await p.click('[data-plan=apostles]');
 if(id==='apostles'){
  await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/six-editor.png'});
  console.log('districts',await p.evaluate(async()=>{
    const {districts}=await import('/src/terrain/WFCLandBuilder.js');
    const w=rea.world,r=.73*Math.max(...w.cells.map(c=>Math.hypot(c.cx,c.cz)));
    return districts.map(([,x,z])=>w.cells.filter(c=>w.topIsBuilt(c)&&Math.hypot(c.cx-x*r,c.cz-z*r)<3.9).length);
  }));
 }
 }
 await p.click('[aria-controls=scene-save]');
 for(let i=0;i<6;i++){
   await p.selectOption('select[aria-label=巴黎六区定位]',String(i));
   await p.waitForTimeout(250);
   await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/editor-d'+i+'.png'});
 }
 await p.selectOption('select[aria-label=巴黎六区定位]','');
 await p.click('#publish-plan');
 await p.waitForSelector('#publish-plan:enabled');
 const status=await p.textContent('#publish-scene [role=status]');console.log(id,status);
 assert.match(status,/整景已保存/);
 checks[id]=await p.evaluate(fn=>eval('('+fn+')')(rea),String(hash));
 }
 await p.goto('http://localhost:8931/TigerMessenger/?bundle=1&autostart=1&timeOfDay=0.5&workshopView=apostles',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__tm?.workshopScenes&&window.__tmWorkshopLanding,null,{timeout:300000});
 const result=await p.evaluate(fn=>Object.fromEntries([...__tm.workshopScenes].map(([id,s])=>[id,[eval('('+fn+')')(s),s.support(s.landing),s.root.parent===s.owner,s.mesh.geometry.attributes.position.count,s.root.userData.rail]])),String(hash));
 console.log(result);
 for(const [id,values] of Object.entries(result)){
  const rail=values[4];if(rail.clearance)assert.ok(rail.clearance>=rail.width*1.08+4.99,id);
 }
 await p.waitForTimeout(1000);
 await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/six-main.png'});
 console.log(await p.evaluate(async()=>{
 const s=__tm.workshopScenes.get('apostles'),m=await import('/TigerMessenger/src/world/parisHills.js');
 if(!s.paris)throw Error('missing projection');
 return s.world.parisSite.scale;
 }));
 for(let i=0;i<6;i++){
  console.log(await p.evaluate(i=>{
   const s=__tm.workshopScenes.get('apostles'),{city,project}=s.paris;
   const [id,name,a,b]=city.districts[i],k=s.world.parisSite.scale;
   const anchor=project(a/k,0,-b/k),h=s.support(anchor);
   if(!h||anchor.distanceTo(city.point(a,b))>1e-6)throw Error(id);
   return {id,h,error:anchor.distanceTo(city.point(a,b))};
  },i));
  await p.selectOption('select[aria-label=巴黎六区定位]',{index:i+1});
  await p.waitForTimeout(600);
  await p.screenshot({path:'TigerMessenger/artifacts/launch-20261226/day31/main-d'+i+'.png'});
 }
 await p.keyboard.press('Escape');
 await p.waitForTimeout(600);
 assert.equal(await p.locator('select[aria-label=巴黎六区定位]').count(),0);
 console.log('player fog',await p.evaluate(()=>__tm.scene.fog?.density));
 for(const id of ids){assert.equal(result[id][0],checks[id],id);assert.ok(result[id][1]>0&&result[id][2]);}
}finally{await browser.close()}
