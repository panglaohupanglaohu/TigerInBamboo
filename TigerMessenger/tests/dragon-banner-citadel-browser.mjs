// 龙纛破阵 · 圣城浏览器验收（2026-11-28）：龙纛队是否能沿导航前压、击杀维京人、结算龙纛胜。
//   ?vikingMuster=1 集结 → 快进（vikingSpeed）到 sail-citadel → citadel（?citadelDragonNow=1 开局即出龙纛）。
// 无头 swiftshader 帧率低：战役钟用 api.update 手动快进（同 viking-apostles-browser.mjs 的做法）。
// 断言：路线可达（不是直线兜底）、龙纛士兵确实移动、无页面错误；战果（龙纛胜 / 时限 / 全灭）如实记录，不预设结果。
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=path.resolve('TigerMessenger/artifacts/dragon-banner-citadel-e2e/run-'+Date.now());fs.mkdirSync(out,{recursive:true});
const report={out,steps:{},errors:[]};
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio']});
const page=await (await browser.newContext({viewport:{width:1600,height:1000}})).newPage();
page.on('pageerror',e=>report.errors.push('pageerror: '+e.message));
page.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))report.errors.push('console: '+m.text().slice(0,300));});
const url='http://localhost:8931/TigerMessenger/?autostart=1&vikingMuster=1&vikingSpeed=250&citadelDragonNow=1&battleFocus=0';
const tick=(n=120)=>page.evaluate(k=>{try{for(let i=0;i<k;i++)globalThis.__tmVikingCampaign?.update(0.1);}catch(e){return 'tick-err: '+e.message;}return null;},n);
const phase=()=>page.evaluate(()=>globalThis.__tmVikingCampaign?.phase||null);
const citadelStats=()=>page.evaluate(()=>globalThis.__tmVikingCitadel?.stats?.()||null);
const dragonState=()=>page.evaluate(()=>{const c=globalThis.__tmVikingCitadel;if(!c)return null;const us=c.stage.battle.units.filter(u=>u.tmDragon);const alive=us.filter(u=>!u.dead);const cx=alive.reduce((s,u)=>s+u.x,0)/Math.max(1,alive.length),cz=alive.reduce((s,u)=>s+u.z,0)/Math.max(1,alive.length);return{total:us.length,alive:alive.length,cx,cz,withPlan:alive.filter(u=>u.tmGoal).length};});
try{
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!globalThis.__tmVikingCampaign,{},{timeout:300000});
 report.steps.campaign=await page.evaluate(()=>globalThis.__tmVikingCampaign.battleSite);
 // 快进到圣城之战（登船 / 航行 / 苔庭 / 圣城段都在 update 里按 sim 时间推进）
 const t0=Date.now();let last='';
 while(Date.now()-t0<25*60*1000){const p=await phase();if(p!==last){report.steps['phase@'+Math.round((Date.now()-t0)/1000)+'s']=p;last=p;}if(p==='citadel'||p==='done')break;await tick(60);await page.waitForTimeout(300);}
 assert.equal(await phase(),'citadel','应进入圣城之战');
 await page.waitForFunction(()=>!!globalThis.__tmVikingCitadel?.stage,{},{timeout:60000});
 const start=await dragonState();report.steps.dragonStart=start;
 assert.ok(start&&start.total>=36,'龙纛队 36 人已编成');
 // 前压：快进 60 秒战斗钟，每 10 秒记一次战果与位置
 const track=[];
 for(let i=0;i<12;i++){await tick(100);const s=await citadelStats(),d=await dragonState();track.push({t:s?.t,morale:s?.morale,kills:s?.dragonKills,result:s?.result,dragon:s?.dragon,cx:+d?.cx?.toFixed(2),cz:+d?.cz?.toFixed(2),alive:d?.alive,noPlan:s?.noPlan});if(s?.done)break;}
 report.steps.track=track;
 const logs=(await citadelStats())?.log||[];report.steps.logTail=logs.slice(-12);
 assert.ok(logs.some(l=>/龙纛路线：(导航)?可达 [1-9]/.test(l)),'导航路线可达（非原地待命）');
 const moved=Math.hypot((track.at(-1)?.cx??0)-(start.cx),(track.at(-1)?.cz??0)-(start.cz));report.steps.movedCells=+moved.toFixed(2);
 assert.ok(moved>1.5,'龙纛队确实沿导航前压（重心位移 > 1.5 格）');
 // 继续快进直到战斗结束（胜 / 时限 / 全灭），最多 15 分钟 sim
 for(let i=0;i<240;i++){const s=await citadelStats();if(s?.done)break;await tick(120);}
 const fin=await citadelStats();report.steps.final={result:fin?.result,morale:fin?.morale,dragonKills:fin?.dragonKills,done:fin?.done,vikAlive:fin?.vikAlive,defAlive:fin?.defAlive,landedTotal:fin?.landedTotal,noPlan:fin?.noPlan,log:fin?.log?.slice(-8)};
 await page.screenshot({path:path.join(out,'dragon-citadel.png')});
}catch(e){report.errors.push('ASSERT/FLOW: '+e.message.slice(0,400));}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2).slice(0,6000));
await browser.close();
