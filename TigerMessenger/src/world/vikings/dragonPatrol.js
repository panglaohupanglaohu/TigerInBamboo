import {seaJourney} from './dragonCrossing.js';
import {frameRiders} from './dragonRig.js?v=cav-r2';
import {routeMeter} from './dragonJourney.js';
import {oceanIndex,corridorIndex,findCourse} from './dragonRoutes.js';
import {Vector3 as V} from 'three';
import {createSurf,followSurf} from './dragonSurf.js';
import {createWarshipWaterRoutes} from '../warshipWaterRoutes.js';
import {qinScore,processionDrive} from '../../audio/sfx.js';

// Independent of the battle clock. Each leg has its own water surface.
export function createPatrol(scene,targets,lake){
 const water=createWarshipWaterRoutes(scene,160);
 const ocean=oceanIndex(scene);
 let basin;
 const passage=seaJourney(targets(),ocean,water);
 let saved;
 const surf=createSurf(scene);
 let reverse=false,turn=0,field,army,recall=false,score,started=false,point,distance,label,playing=false;
 const bar=document.createElement('div');
 bar.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:244;padding:7px;background:#162634df;border-radius:12px;color:#ffdf98;font:14px system-ui;white-space:nowrap';
 bar.innerHTML='<span></span> <button>下一站</button> <button>♫ 战鼓</button> <button>返回 Esc</button>';
 document.body.append(bar);
 const [next,sound,exit]=bar.querySelectorAll('button');
 for(const b of [next,sound,exit])b.style.cssText='font:inherit;color:inherit;background:#334752;border:1px solid #ac9261;border-radius:7px;padding:4px;cursor:pointer';
 const progress=routeMeter(bar);
 function switchCourse(leg,state={}){
   point=leg;distance=state.distance??0;reverse=state.reverse??false;turn=0;
   surf.reset();surf.update(0,point,distance,0,reverse?Math.PI:0);
   progress(point,distance,reverse);
   next.textContent=point.radius?'返回海路':'白鲸湖';
   updateLabel();
 }
 function updateLabel(){
   const stops=point?.stops;
   const dest=stops&&(reverse?[...stops].reverse().find(s=>s.at<distance):stops.find(s=>s.at>distance));
   label=point?.radius?'白鲸湖':recall?'回援高山圣城':dest?'驶向'+dest.label+'外海':'十二门徒外海';
   bar.firstChild.textContent='龙纛十八骑 · '+label+' ';
 }
 next.onclick=()=>{
   if(point?.radius){switchCourse(passage,saved);return;}
   if(!lake||lake.rFlat<30||!lake.group.visible)return;
   if(basin?.radius!==lake.surfaceR)basin=corridorIndex(scene,lake.surfaceR);
   const leg=findCourse(lake.centerDir,new V(0,1,0),basin,null,lake);
   if(!leg){bar.firstChild.textContent='湖面无安全通道 ';return;}
   saved={distance,reverse};switchCourse(leg);
 };
 exit.onclick=()=>globalThis.__tmSetBattleCam(false);
 sound.onclick=()=>{
   playing=!playing;
   if(playing){
    score=qinScore('procession',!started);
    if(score)score.onplaying=()=>{started=true;sound.textContent='暂停';};
   }else qinScore(null);
   sound.textContent=playing&&score&&!score.paused?'暂停':'♫ 战鼓';
 };
 if(passage){
  // Open on the first reach where both wings can spread for several strides.
  let start=0;
  for(let z=0;z<=passage.run-14;z++){
   if(passage.wingAt(z)>12&&passage.wingAt(z+14)>12){start=z;break;}
   if(passage.wingAt(z)>passage.wingAt(start))start=z;
  }
  switchCourse(passage,{distance:start});
 }
 else {label="海路不通";bar.firstChild.textContent=label;surf.group.visible=false;next.disabled=true;}
 return {surf,get course(){return point;},get distance(){return distance;},get label(){return label;},get camInfo(){return {label:field?'龙纛驰援':label,n:army?.length??surf.riders.length};},
  update(dt,watch){
   bar.hidden=!watch;
   if(watch&&!score&&!started)sound.click();
   if(playing&&score?.paused){playing=false;sound.textContent='♫ 战鼓';}
   if(!watch&&playing)sound.click();
   const campaign=globalThis.__tmVikingCampaign;
   const returning=campaign?.phase==='sail-citadel';
   if(returning!==recall){
    recall=returning;
    if(recall&&point?.radius&&passage)switchCourse(passage,saved);
    if(recall&&point?.stops){
     const back=distance>point.stops[2].at;
     if(back!==reverse){reverse=back;turn=1;}
    }
   }
   const active=campaign?.stage||globalThis.__tmBattleStage;
   army=active?.running?active.battle.units.filter(u=>u.tmDragon&&!u.dead&&!u.fall):null;
   if(army?.length){
    field=active;
    surf.group.visible=false;
    next.hidden=true;
    bar.firstChild.textContent='龙纛驰援 · '+(active.sceneId||campaign?.battleSite||'前线')+'　'+army.length+' 骑';
    return;
   }
   if(field){field=null;next.hidden=false;surf.group.visible=true;}
   if(!point)return;
   const drive=playing&&score?processionDrive(score.currentTime):1;
   if(turn>0)turn=Math.max(0,turn-dt/4);
   else {
    distance+=(reverse?-1:1)*dt*6*drive;
    if(distance>=point.run&&!reverse||distance<=0&&reverse){
      distance=reverse?0:point.run;reverse=!reverse;turn=1;
    }
   }
   updateLabel();progress(point,distance,reverse);
   surf.update(dt,point,distance,turn?0:drive,Math.PI*(reverse?1-turn:turn));
  },
  cameraPose(cam,dt,ground,opts){
   if(field&&army?.length)return frameRiders(field,army,cam,dt,opts);
   if(!point)return false;
   return followSurf(surf,point,distance,cam,dt,opts);
  },
  dispose(){if(playing)qinScore(null);surf.dispose();bar.remove();}
 };
}
