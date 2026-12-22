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
 await p.goto('http://localhost:8931/TigerMessenger/?autostart=1&dragonMarch=1',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>globalThis.__tmDragonMarch,null,{timeout:260000});
 const state=()=>p.evaluate(()=>{const a=__tmDragonMarch;return [a.site,a.phase,document.querySelector('#dragon-expedition div')?.textContent,a.log.length]});
 console.log(await state(),await p.evaluate(()=>__tmSceneTargets().map(s=>s.id)));
 const shot=name=>p.screenshot({path:'artifacts/dragon-march/'+name+'.png'});
 await p.evaluate(()=>{for(let i=0;i<30;i++)__tmDragonMarch.update(.05)});
 await shot('game');
 await p.getByText('三折十二阵',{exact:true}).click();
 await p.waitForTimeout(800);
 await shot('dance');
 await p.getByText('结束乐舞',{exact:true}).click();
 for(let j=0;j<36;j++){
  const info=await p.evaluate(()=>{
   const a=__tmDragonMarch,phase=a.phase;
   if(phase==='surf'){
    const point=a.course;
    if(!a.surf.group.visible||a.surf.riders.length!==18)throw Error('missing formation');
    console.log('[dragonSample] approach',a.site,point.run);
   }
   for(let i=0;i<2100&&a.phase===phase;i++)a.update(.05);
   const st=a.stage, riders=st?.battle.units.filter(u=>u.tmDragon)||[];
   const shots=['pike','foot','bow'].map(k=>riders.filter(u=>u.tmRole===k&&u.tmShots).length);
   const gap=riders.length?Math.min(...riders.flatMap((u,i)=>riders.slice(i+1).map(v=>Math.hypot(v.x-u.x,v.z-u.z)*st.scale))):null;
   return [a.phase,a.site,st?.report?.land,st?.roads.size,shots,gap];
  });
  console.log(j,info,await state());
  if(info[1]==='old-port'&&info[0]!=='surf'){
   const height=await p.evaluate(()=>{const st=__tmDragonMarch.stage;return st?Math.max(...st.battle.units.filter(u=>u.tmDragon).map(u=>st.trueY.get(st.index.cellAt(u.x,u.z).id)*st.scale)):null});
   console.log('port height',height);
   assert.ok(height===null||height<=5);
   if(info[0]==='battle'||height===null)await shot('field-port');
  }
  assert.ok(!['apostles','moss','swamp','gate','moon-lake','crystal'].includes(info[1]));
  if(info[0]==='battle'&&['swamp','citadel','moss'].includes(info[1]))await shot('field-'+info[1]);
  if(info[0]==='treaty'||info[0]==='failed')break;
 }
 await shot('end');
 console.log(await p.evaluate(()=>__tmDragonMarch.log));
 assert.equal((await state())[1],'treaty');
 assert.deepEqual(await p.evaluate(()=>__tmDragonMarch.log.map(e=>e.id)),['old-port','citadel','bookshop']);
 await p.locator('#dragon-expedition').getByText('返回世界').click();
 await p.waitForFunction(()=>!globalThis.__tmDragonMarch);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
