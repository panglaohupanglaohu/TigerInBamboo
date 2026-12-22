// An optional guided walk. Only spawn sets a position. The same controller,
// gravity, terrain and capsule as keyboard play handle every following step.
import {updatePlayerControl} from '../player/controller.js?v=gait-v2';

export function startTerraceWalk(route,player,rig){
 const start=route.points[0];
 player.position.copy(start);
 player.checkpoint?.copy(start);
 player.velocity.set(0,0,0);
 player.onGround=true;
 player.groundR=start.length();
 player.forward.copy(route.points[1]).sub(start).normalize();
 player.facing.copy(player.forward);
 rig?.snapToPlayer?.();
 const state={index:1,elapsed:0,finished:false,stalled:false};
 let best=Infinity,delay=0;
 function control(p,dt){
  const up=p.position.clone().normalize();
  const d=route.points[state.index].clone().sub(p.position).projectOnPlane(up);
  const dist=d.length();
  state.elapsed+=dt;
  if(dist<best-.04){best=dist;delay=0;}
  delay+=dt;
  if(dist<.24){
   if(state.index===route.points.length-1){state.finished=true;return;}
   state.index++;best=Infinity;delay=0;
  }
  if(delay>2){state.stalled=true;return;}
  const speed=Math.min(2.35,dist*5);
  updatePlayerControl({player:p,dt,gameStarted:true,keys:{KeyW:true},camera:{getWorldDirection:v=>v.copy(d).normalize()}});
  const radial=up.dot(p.velocity);
  p.velocity.projectOnPlane(up).clampLength(0,speed).addScaledVector(up,radial);
 }
 return {state,control};
}
