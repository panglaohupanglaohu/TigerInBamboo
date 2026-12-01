// 龙纛路线诊断（2026-11-28）：圣城战开局时，旧城陆地在 REA 地形与导航图里的连通块有多大、断在哪里。
// 只跑到 citadel 相位即停，不做战斗结算。输出 artifacts/dragon-route-diag/diag-*.json。
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=path.resolve('TigerMessenger/artifacts/dragon-route-diag');fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio']});
const page=await (await browser.newContext({viewport:{width:1280,height:800}})).newPage();
const errs=[];page.on('pageerror',e=>errs.push(e.message));
const url='http://localhost:8931/TigerMessenger/?autostart=1&vikingMuster=1&vikingSpeed=250&citadelDragonNow=1&battleFocus=0';
const tick=(n)=>page.evaluate(k=>{for(let i=0;i<k;i++)globalThis.__tmVikingCampaign?.update(0.1);},n);
const phase=()=>page.evaluate(()=>globalThis.__tmVikingCampaign?.phase||null);
await page.goto(url,{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>!!globalThis.__tmVikingCampaign,{},{timeout:300000});
const t0=Date.now();
while(Date.now()-t0<25*60*1000){if((await phase())==='citadel')break;await tick(60);await page.waitForTimeout(300);}
await page.waitForFunction(()=>!!globalThis.__tmVikingCitadel?.stage&&globalThis.__tmVikingCitadel.stage.battle.units.some(u=>u.tmDragon),{},{timeout:60000});
const diag=await page.evaluate(()=>{
  const st=globalThis.__tmVikingCitadel.stage, W=st.world, cells=W.cells, nav=st.battle.navigation;
  const top=c=>W.top(c);
  const du=st.battle.units.find(u=>u.tmDragon);
  const start=st.view.index.cellAt(du.x,du.z);
  const land=cells.filter(c=>top(c)>=1);
  // 几何连通：相邻且高差 ≤1 层
  const bfs=(s,ok)=>{const seen=new Set([s.id]),q=[s];while(q.length){const c=q.shift();for(let i=0;i<c.n;i++){const nb=W.neighbor?W.neighbor(c,i):cells[c.edgeNeighbors[i]];if(!nb||seen.has(nb.id)||!ok(c,nb))continue;seen.add(nb.id);q.push(nb);}}return seen;};
  const geo=bfs(start,(a,b)=>top(b)>=1&&Math.abs(top(a)-top(b))<=1);
  // 导航可达：从龙纛探针出发，nav.plan 能到达的陆地格
  const navOk=land.filter(c=>!!nav.plan(du,c,top(c))).map(c=>c.id);
  // 陆地格高度分布与 start 高度
  const hist={};for(const c of land){hist[top(c)]=(hist[top(c)]||0)+1;}
  // 与 start 相邻但高差 >1 的陆地格（崖）
  const cliffs=[];for(let i=0;i<start.n;i++){const nb=cells[start.edgeNeighbors[i]];if(nb&&top(nb)>=1&&Math.abs(top(nb)-top(start))>1)cliffs.push({id:nb.id,top:top(nb)});}
  const bridgeMeshes=[];st.anchor.traverse(o=>{if(o.isMesh&&/bridge|walk|viaduct/i.test(o.name||o.parent?.name||''))bridgeMeshes.push((o.name||'')+'<'+(o.parent?.name||''));});
  return {startTop:top(start),startCell:{cx:+start.cx.toFixed(2),cz:+start.cz.toFixed(2)},landCells:land.length,geoComponent:geo.size,navReachable:navOk.length,navSample:navOk.slice(0,8),topHistogram:hist,cliffNeighbors:cliffs,bridgeMeshCount:bridgeMeshes.length,bridgeMeshSample:[...new Set(bridgeMeshes)].slice(0,12),dragonUnits:st.battle.units.filter(u=>u.tmDragon).length};
});
diag.errors=errs.slice(0,5);
fs.writeFileSync(path.join(out,'diag-'+Date.now()+'.json'),JSON.stringify(diag,null,2));
console.log(JSON.stringify(diag,null,2).slice(0,5000));
await browser.close();
