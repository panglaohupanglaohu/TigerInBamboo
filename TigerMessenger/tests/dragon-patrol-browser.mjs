import {createRequire} from 'node:module';
import {homedir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 p.on('pageerror',e=>{console.log('ERROR',e.message);errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('[dragonSample]'))console.log(m.text().slice(0,180))});
 // Override only the encounter probe, leaving the courier and saves untouched.
 await p.route('**/src/main.js*',async route=>{
  const response=await route.fetch();
  const body=(await response.text()).replace('director,player.position,allowPass','director,globalThis.testProbe ?? player.position,allowPass').replace("if(pass==='enter'){","if(pass)window[pass+'Follow']=performance.now();if(pass==='enter'){");
  await route.fulfill({response,body});
 });
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&dragonPatrol=1&vikingAuto=0',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>globalThis.__tmDragonPatrol,null,{timeout:300000});
 for(const name of ['patrol','lake']){
  await p.waitForTimeout(1000);
  const state=await p.evaluate(async()=>{
   const a=__tmDragonPatrol,r=a.surf.riders;
   const {slot}=await import('./src/world/vikings/dragonSurf.js');
   const {corridorIndex,oceanIndex}=await import('./src/world/vikings/dragonRoutes.js');
   const point=a.course,scene=a.surf.group.parent;
   const index=point.radius?corridorIndex(scene,point.radius):oceanIndex(scene);
   const hits={};let blocked=0;
   for(let i=0;i<18;i++){
    for(const back of [0,1])for(let z=0;z<=point.run;z+=.5){const [x,lag]=point.slot(i,z,back);const hit=index.obstacle(point(x,z+lag));if(hit){blocked++;hits[hit]=(hits[hit]||0)+1;}}
   }
   return {hits,length:point.run,scale:r[0].scale.x,blocked,label:a.label,n:r.length,unique:new Set(r.map(m=>m.position.toArray().join(','))).size,foam:a.surf.foam.count,visible:r.every(m=>m.visible),r:r[0].position.length(),march:!!globalThis.__tmDragonMarch}
  });
  console.log(state);
  await p.screenshot({path:'artifacts/dragon-march/'+name+'.png'});
  assert.equal(state.blocked,0);assert.equal(state.n,18);assert.equal(state.unique,18);assert.ok(state.visible&&!state.march);
  assert.equal(state.scale,1.36*(2/3));
  const visible=await p.evaluate(()=>{
   const a=__tmDragonPatrol,c=a.course;
   for(let i=0;i<Math.ceil(2*c.run/.3)+168;i++){
    const prev=a.surf.riders.map(r=>r.position.clone());
    a.update(.05,false);
    if(!a.surf.group.visible||a.course!==c||a.surf.riders.some((r,j)=>!r.visible||r.position.distanceTo(prev[j])>.7))return false;
   }
   return true;
  });
  assert.ok(visible);
  if(name==='lake')assert.equal(state.label,'白鲸湖');
  else await p.getByText('白鲸湖',{exact:true}).click();
 }
 if(await p.getByText('♫ 战鼓',{exact:true}).isVisible())await p.getByText('♫ 战鼓',{exact:true}).click();
 await p.getByText('暂停',{exact:true}).first().waitFor({timeout:10000});
 await p.getByText('返回 Esc',{exact:true}).click();
 await p.evaluate(()=>{window.testProbe=__tmDragonPatrol.surf.riders[0].position.clone().setLength(300)});
 await p.waitForTimeout(700);
 await p.evaluate(()=>{window.testProbe=__tmDragonPatrol.surf.riders[4].position});
 await p.waitForFunction(()=>window.__tmBattleCam&&__tmBattleView.mode==='overview',null,{timeout:6000});

 await p.screenshot({path:'artifacts/dragon-march/courier.png'});
 await p.waitForFunction(()=>!window.__tmBattleCam,null,{timeout:15000});
 const elapsed=await p.evaluate(()=>window.exitFollow-window.enterFollow);
 console.log('overview duration ms',elapsed);
 assert.ok(elapsed>=9999&&elapsed<12000);
 await p.waitForTimeout(1000);
 assert.equal(await p.evaluate(()=>__tmBattleCam),false);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
