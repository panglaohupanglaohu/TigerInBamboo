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
 p.on('pageerror',e=>{console.log('ERROR',e.stack);errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('[dragonSample]'))console.log(m.text().slice(0,180))});
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&dragonPatrol=1&vikingAuto=0',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>globalThis.__tmDragonPatrol,null,{timeout:300000});
 for(const name of ['patrol','lake']){
  await p.waitForTimeout(1000);
  const state=await p.evaluate(()=>{
   const a=__tmDragonPatrol,r=a.surf.riders;
   return {label:a.label,n:r.length,unique:new Set(r.map(m=>m.position.toArray().join(','))).size,foam:a.surf.foam.count,visible:r.every(m=>m.visible),r:r[0].position.length(),march:!!globalThis.__tmDragonMarch}
  });
  console.log(state);
  await p.screenshot({path:'artifacts/dragon-march/'+name+'.png'});
  assert.equal(state.n,18);assert.equal(state.unique,18);assert.ok(state.visible&&!state.march);
  if(name==='lake')assert.equal(state.label,'白鲸湖');
  else await p.getByText('白鲸湖',{exact:true}).click();
 }
 if(await p.getByText('♫ 战鼓',{exact:true}).isVisible())await p.getByText('♫ 战鼓',{exact:true}).click();
 await p.getByText('暂停',{exact:true}).first().waitFor({timeout:10000});
 await p.getByText('返回 Esc',{exact:true}).click();
 await p.locator('#quest-war-viking').evaluate(b=>b.click());
 await p.waitForFunction(()=>globalThis.__tmVikingCampaign?.phase==='sail-citadel',null,{timeout:120000});
 for(let i=0;i<100;i++){
  const phase=await p.evaluate(()=>{const c=__tmVikingCampaign;for(let j=0;j<1200&&c.phase==='sail-citadel';j++)c.update(.05);return c.phase});
  if(phase==='citadel')break;
  await p.waitForTimeout(400);
 }
 console.log(await p.evaluate(()=>__tmVikingCampaign.phase));
 await p.waitForFunction(()=>globalThis.__tmVikingCitadel?.stage.battle.units.some(u=>u.tmDragon),null,{timeout:30000});
 const result=await p.evaluate(()=>{
  const c=__tmVikingCitadel;
  const units=c.stage.battle.units.filter(u=>u.tmDragon);
  for(let j=0;j<2500&&!c.log.some(x=>x.includes('龙纛下压'))&&!c.done;j++)c.update(.05);
  return {n:units.length,log:c.log.slice(-12),engaged:c.log.some(x=>x.includes('龙纛下压'))}
 });
 console.log(result);
 await p.screenshot({path:'artifacts/dragon-march/recall.png'});
 assert.equal(result.n,18);assert.ok(result.engaged);assert.deepEqual(errors,[]);
}finally{await browser.close()}
