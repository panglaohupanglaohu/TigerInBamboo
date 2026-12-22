import {riderSites,positionRiders} from './riderSpacing.js';
import {deploy} from './dragonRelief.js';
import * as T from 'three';
import {ReaBattleStage,SOLDIER_HEIGHT_M} from '../rea/reaBattleStage.js?v=smoke-r7';
import {cavalryFootprint,syncDragonRig,frameRiders} from './dragonRig.js?v=cav-r2';
import {seaJourney} from './dragonCrossing.js';
import {oceanIndex} from './dragonRoutes.js';
import {createSurf,followSurf} from './dragonSurf.js';
import {createWarshipWaterRoutes} from '../warshipWaterRoutes.js';
import {officialOceanLevelAt} from '../waterV8/officialOcean.js';
import {qinDance} from './qinDance.js';
import {qinScore,processionDrive,isMuted} from '../../audio/sfx.js';

import {itinerary as route,objectives,routeMeter} from './dragonJourney.js';
const V=T.Vector3;
const alive=u=>!u.dead&&!u.fall;
const dist=(a,b)=>Math.hypot(a.cx-b.cx,a.cz-b.cz);
function field(st,id){
 const w=st.world, nav=st.battle.navigation;
 if(id!=='citadel')st.riderAllowed=c=>st.trueY.get(c.id)*st.scale<=5;
 const land=w.cells.filter(c=>w.top(c)>0&&!w.topIsBuilt(c)&&st.trueY.has(c.id)&&!st.houseCells.has(c.id)&&(!st.riderAllowed||st.riderAllowed(c)));
 const room=c=>c.edgeNeighbors.filter(id=>st.trueY.has(id)&&Math.abs(st.trueY.get(id)-st.trueY.get(c.id))<.35).length;
 const score=c=>(st.roads.has(c.id)?3:0)+room(c)*2-Math.hypot(c.cx,c.cz)*.35;
 if(!st.roads.size||land.length<19)return null;
 const radius=cavalryFootprint(st).radius;
 const ordered=land.sort((a,b)=>score(b)-score(a));
 for(const a of ordered.slice(0,120)){
   if(!st.roads.has(a.id))continue;
   const sites=riderSites(st,18,a,null,radius);
   if(sites.length<18)continue;
   if(id!=='citadel'&&sites.some(c=>Math.abs(st.trueY.get(c.id)-st.trueY.get(a.id))*st.scale>1.5))continue;
   const probe={radius,x:a.cx,z:a.cz,navFloor:w.top(a)};
   const goals=land.filter(c=>dist(c,a)>1.9&&dist(c,a)<3.6&&Math.abs(st.trueY.get(c.id)-st.trueY.get(a.id))<(id==='citadel'?.95:1.5/st.scale));
   for(const b of goals.slice(0,24)){
     if(!nav.plan(probe,b,w.top(b)))continue;
     const finalSites=riderSites(st,18,a,b,radius);
     if(finalSites.length===18&&(id==='citadel'||finalSites.every(c=>Math.abs(st.trueY.get(c.id)-st.trueY.get(a.id))*st.scale<=1.5)))return [a,b];
   }
 }
 return null;
}
function encounter(scene,camera,target){
 const samples=target.id==='old-port'?[[2,18],[2,18,true],[3,20,true],[4,14,true]]:[[4,14],[4,10,true],[6,15,true],[2,18],[2,18,true]];
 for(const [scale,gridRadius,localScene] of samples){
  const st=new ReaBattleStage({scene,camera,dir:target.dir,site:localScene?scene:target.root,scale,gridRadius,unitHeightM:SOLDIER_HEIGHT_M,name:'march-'+target.id});
  try{
   st.world.bnHouses=[];
   st.start({emptyGarrison:true});
   const b=st.battle;b.hud.hidden=true;b.hud.style.display='none';b.nextWave=Infinity;
   const pair=field(st,target.id);
   if(!pair){console.info('[dragonSample]',target.id,scale,st.report.land);st.dispose();continue;}
   const [home,away]=pair;
   deploy(st,home,away);
   b.spawnShoreParty(Array(12).fill(away));
   return st;
  }catch(e){st.dispose();throw e;}
 }
 if(target.id==='old-port')return null;
 throw Error(target.label+' 没有相互可达的驻地');
}

export function createDragonMarch({scene,camera,targets,finish}){
 const water=createWarshipWaterRoutes(scene,160),ocean=oceanIndex(scene),surf=createSurf(scene);
 const box=document.createElement('section');
 box.id='dragon-expedition';
 box.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:245;max-width:94vw;color:#ffdf98;background:#19252af0;border:1px solid #aa8b50;border-radius:14px;padding:10px 18px;font:14px/1.7 system-ui;text-align:center';
 box.innerHTML='<b></b><div></div><button>观战</button> <button>♫ 秦王破阵乐</button> <button>重试本站</button> <button>退出远征</button>';
 const [view,sound,retry,exit]=box.querySelectorAll('button');
 for(const b of [view,sound,retry,exit])b.style.cssText='font:inherit;background:#374448;border:1px solid #8f7a50;border-radius:8px;color:inherit;padding:2px 10px;cursor:pointer';
 document.body.append(box);
 let run=0,dance,quiet=false,i=0,phase='',time=0,stage=null,point,site,foes=[],army=[],signed=false,score,closed=false;
 const log=[];
 const itinerary=document.createElement('nav');
 itinerary.style.cssText='font-size:12px;color:#c3dbdd;margin:4px 0';
 box.append(itinerary);
 const progress=routeMeter(box);

 const perform=document.createElement('button');
 perform.textContent='三折十二阵';perform.style.cssText=view.style.cssText;exit.before(perform);
 function endDance(){
   dance.dispose();dance=null;
   if(stage)stage.anchor.visible=!signed;
   surf.group.visible=phase==='surf'||phase==='bypass'||signed;
   perform.textContent='三折十二阵';
   box.children[1].textContent=danceMessage;
   music();
 }
 let lastBeat=0,danceTime=0,danceMessage='';
 perform.onclick=()=>{
   if(dance){endDance();return;}
   if(!point)return;
   danceMessage=box.children[1].textContent;
   dance=qinDance(scene);lastBeat=danceTime=0;
   const dir=point(0,run),forward=point(0,run+.5).sub(dir),side=dir.clone().cross(forward).normalize();
   dance.group.position.copy(dir).multiplyScalar(160+officialOceanLevelAt(dir)+.55);
   dance.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,dir,side.clone().cross(dir)));
   surf.group.visible=false;
   if(stage)stage.anchor.visible=false;
   perform.textContent='结束乐舞';
   globalThis.__tmSetBattleCam(true);
   music();if(score)score.currentTime=0;
 };
 function music(){
   score=qinScore(quiet?null:dance?'march':signed?'truce':'procession',!score);
   sound.textContent=score&&!score.paused?'♫ 秦王破阵乐 · 暂停':'♫ 播放秦王破阵乐';
 }
 sound.onclick=()=>{if(score&&!score.paused){quiet=true;score.pause();sound.textContent='♫ 播放秦王破阵乐';}else {quiet=false;music();}};
 view.onclick=()=>globalThis.__tmSetBattleCam(true);
 function clear(){stage?.dispose();stage=null;army=[];foes=[];}
 exit.onclick=()=>{if(closed)return;closed=true;dance?.dispose();clear();surf.dispose();box.remove();qinScore(null);finish(signed);};
 function set(p,msg){
   phase=p;time=0;retry.hidden=p!=='failed';
   box.querySelector('b').textContent='龙纛十八骑　'+(i+1)+' / '+route.length+'　'+(site?.label||route[i]);
   box.querySelector('div').textContent=msg;
 }
 function enter(){
   try{
    site=targets().find(t=>t.id===route[i]);
    if(!site?.root)throw Error('等待场景就绪 · '+route[i]);
    point??=seaJourney(targets(),ocean,water);
    if(!point){surf.group.visible=false;throw Error('海路不连通，请重试');}
    clear();progress(point,run);
    itinerary.textContent=objectives.map((s,j)=>i===j?'【'+s+'】':s.split(' · ')[0]).join(' → ');
    surf.group.visible=true;surf.update(0,point,run);
    set('surf',objectives[i]);
   }catch(e){set('failed',e.message);}
 }
 retry.onclick=enter;
 function tick(dt){
   if(closed)return;
   if(dance){
     danceTime=score&&!score.paused&&!isMuted()?score.currentTime:danceTime+dt;
     const title=(signed?'书店镇 · 和解协议已签订　':'')+'秦王破阵乐　'+dance.update(danceTime);
     if(box.children[1].textContent!==title)box.children[1].textContent=title;
     if(danceTime>=47.94||(lastBeat>46&&danceTime<1))endDance();
     lastBeat=danceTime;
     return;
   }
   if(phase==='failed')return;
   time+=dt;
   if(phase==='surf'){
     const drive=i===0?processionDrive(score&&!score.paused?score.currentTime:time):1;
     run+=dt*6*drive;
     const stop=point.stops[i+1].at;
     run=Math.min(stop,run);
     surf.update(dt,point,run,drive);progress(point,run);
     if(run<stop)return;
     if(site.id==='bookshop'){
       signed=true;log.push({id:site.id,treaty:true});
       set('treaty','书店镇和解协议已签订　双方停战 · 船队归港 · 商路重开');
       exit.textContent='返回世界';return;
     }
     stage=encounter(scene,camera,site);
     if(!stage){
       log.push({id:site.id,bypassed:true});
       set('bypass','旧港湾 · 无合适低地，沿海外绕');
       return;
     }
     surf.group.visible=false;
     army=stage.battle.units.filter(u=>u.tmDragon);foes=stage.battle.units.filter(u=>u.team===1);
     set('battle','列阵');
   }
   if(phase==='battle'){
     const riders=army.filter(alive),enemies=foes.filter(alive);
     if(time>25 && enemies.length>0 && enemies.length<=foes.length/4 && riders.length>=enemies.length*2){
       for(const u of enemies)u.surrendered=true;
       stage.running=false;
       log.push({id:site.id,riders:riders.length,defeated:foes.length-enemies.length,surrendered:enemies.length});
       set('won',site.label+' · 余部 '+enemies.length+' 人归降');
       return;
     }
     if(!riders.length||time>100){set('failed',riders.length?'未能肃清驻地 '+enemies.length+' 人':'骑队失利');return;}
     if(!enemies.length){
       log.push({id:site.id,riders:riders.length,defeated:foes.length});
       set('won',site.label+' · 驻地已平定');
       return;
     }
     if(!stage.nextFormation||time>=stage.nextFormation){
       positionRiders(stage,riders,enemies,time);
       stage.nextFormation=time+.6;
     }
     for(const u of enemies){
       const others=riders;
       const d=v=>Math.hypot(v.x-u.x,v.z-u.z);
       const nearby=others.slice().sort((a,b)=>d(a)-d(b));
       u.tmGoal=null;
       for(const other of nearby){
         const cell=stage.index.cellAt(other.x,other.z);
         if(cell&&stage.battle.navigation.plan(u,cell,other.navFloor)){u.tmGoal=cell;break;}
       }
     }
     stage.update(dt);
     for(const u of army)syncDragonRig(stage,u);
     const label='龙纛骑士 '+riders.length+'　维京人 '+enemies.length;
     if(box.children[1].textContent!==label)box.children[1].textContent=label;
   }
   if((phase==='won'||phase==='bypass')&&time>=2){
    i++;enter();
   }
 }
 const api={log,surf,get distance(){return run;},get course(){return point;},get stage(){return stage;},get phase(){return phase;},get site(){return route[i];},
  get done(){return closed;},get camInfo(){return {label:site?.label||'远征'};},
  update(dt){try{tick(Math.min(.05,dt));}catch(e){console.error(e);set('failed',e.message);}},
  cameraPose(cam,dt,ground,opts){
    if(dance){
      const g=dance.group;
      cam.position.set(23*Math.sin(opts.yaw)*opts.zoom,8+opts.pitch*9,23*Math.cos(opts.yaw)*opts.zoom).applyQuaternion(g.quaternion).add(g.position);
      cam.up.copy(g.position).normalize();cam.lookAt(g.position);cam.updateMatrixWorld(true);return true;
    }
    if(!stage&&!surf.group.visible)return false;
    if(surf.group.visible)return followSurf(surf,point,run,cam,dt,opts);
    const group=(opts.mode==='dragon'?army:opts.mode==='viking'?foes:[...army,...foes]).filter(alive);
    return frameRiders(stage,group.length?group:army,cam,dt,opts);
  }};
 music();enter();return api;
}
