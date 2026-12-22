// Start time, duration, attack pitch, inflection, release pitch, relative level.
const phrases={
 hwamei:[[0,.23,1620,2350,1930,1],[.27,.115,2150,2640,2270,.63],[.41,.19,1910,1530,1760,.83],[.72,.27,1810,2490,2360,.89],[1.04,.09,2740,2410,2080,.54],[1.16,.11,2490,2250,1890,.48]],
 dove:[[0,.25,415,492,455,.65],[.32,.56,452,509,421,1],[.99,.31,420,439,381,.58]],
 blue:[[0,.16,1390,1610,973,.74],[.23,.21,1320,1570,925,.61]],
 sparrow:[[0,.097,3270,4550,2890,.48],[.19,.088,3080,4210,2870,.37]],
 whiteeye:[[0,.18,2690,3540,3300,.56],[.24,.16,3110,3870,3470,.45]]
};
export function phrase(ctx,out,type,start,level,pan,pitch=1){
 const stereo=ctx.createStereoPanner();
 stereo.pan.value=pan;stereo.connect(out);
 const notes=phrases[type],low=type==='dove';
 for(const [delay,d,a,b,c,g] of notes){
  const t=start+delay,env=ctx.createGain(),osc=ctx.createOscillator();
  osc.type=type==='blue'?'triangle':'sine';
  const f=osc.frequency;
  f.setValueAtTime(a*pitch,t);
  f.exponentialRampToValueAtTime(b*pitch,t+d*.39);
  f.exponentialRampToValueAtTime(c*pitch,t+d);
  const amp=level*g*(low?1.65:1);
  env.gain.setValueAtTime(0,t);
  env.gain.linearRampToValueAtTime(amp,t+d*.18);
  env.gain.exponentialRampToValueAtTime(amp*.68,t+d*.58);
  env.gain.exponentialRampToValueAtTime(.00001,t+d);
  osc.connect(env).connect(stereo);osc.start(t);osc.stop(t+d);
  if(low||type==='hwamei'){
   const overtone=ctx.createOscillator(),mix=ctx.createGain();
   mix.gain.value=low?.19:.066;
   overtone.frequency.setValueAtTime(a*pitch*2,t);
   overtone.frequency.exponentialRampToValueAtTime(b*pitch*2,t+d*.39);
   overtone.frequency.exponentialRampToValueAtTime(c*pitch*2,t+d);
   overtone.connect(mix).connect(env);overtone.start(t);overtone.stop(t+d);
  }
 }
 return notes.at(-1)[0]+notes.at(-1)[1];
}
export class Chorus{
 next=0;count=0;
 update({sfx,bgm,flock},camera){
  const ctx=sfx?.ctx;
  if(!camera||ctx?.state!=='running')return;
  if(!this.bus){this.bus=ctx.createGain();this.bus.connect(sfx.master)}
  const silent=bgm?.audio?.muted||document.hidden;
  this.bus.gain.value=silent?0:1;
  if(silent||ctx.currentTime<this.next)return;
  const species=['hwamei','whiteeye','dove','sparrow','blue','hwamei','sparrow'];
  const type=species[this.count%species.length];
  const available=flock.filter(b=>b.type===type&&!b.travel);
  if(!available.length){this.count++;this.next=ctx.currentTime+.3;return}
  const b=available.sort((a,b)=>a.root.position.distanceToSquared(camera.position)-b.root.position.distanceToSquared(camera.position))[this.count%Math.min(3,available.length)];
  const v=b.root.position.clone().applyMatrix4(camera.matrixWorldInverse);
  const level=.108/(1+v.length()*.038);
  const d=phrase(ctx,this.bus,type,ctx.currentTime+.02,level,.74*v.normalize().x,.95+.1*Math.random());
  this.last=b.id;this.count++;this.next=ctx.currentTime+d+.9+Math.random()*2.2;
 }
}
