import {makeRandom} from '../environment.js';

// Each bird retains one exclusive perch. Only swap reservations while both
// owners are back on the slab, so a growing tree can move the seats safely.
export class TerraceFlights {
 constructor(flock,scroll){
  this.random=makeRandom(31871);
  this.birds=flock.filter(b=>b.onStone);
  this.pine=new Set([...scroll.pine.userData.seats,...scroll.pine.userData.refuge]);
  const stone=scroll.stone;
  // The raised crown changes with the terrace. Measure it after rotation.
  if(stone?.geometry.userData.baiqinTerrace){
   const pos=stone.geometry.attributes.position;
   stone.updateWorldMatrix(true,false);
   const point=stone.position.clone();
   let peak=-Infinity;
   for(let i=0;i<pos.count;i++)peak=Math.max(peak,point.fromBufferAttribute(pos,i).applyMatrix4(stone.matrixWorld).y);
   this.clearance=peak+.55;
  }
  this.next=1.3;
  this.wave=0;
 }
 update(time){
  if(time<this.next||!Number.isFinite(this.clearance))return;
  const rand=this.random;
  const active=this.birds.filter(b=>b.travel>0||b.until>time).length;
  const free=this.birds.filter(b=>!b.travel&&!(b.until>time)&&!(time<b.rest));
  const high=free.filter(b=>b.away.y>this.clearance-.22);
  const size=Math.min(15-active,high.length,2+Math.floor(rand()*5));
  const leader=free[Math.floor(rand()*free.length)];
  if(!leader||size<=0){this.next=time+1;return}
  free.sort((a,b)=>a.home.distanceToSquared(leader.home)-b.home.distanceToSquared(leader.home));
  const pine=!!(this.wave++%2);
  for(let i=0;i<size;i++){
   const b=free[i];
   const donor=free.slice(i).find(q=>q.away.y>this.clearance-.22&&this.pine.has(q.away)===pine)
    ??free.slice(i).find(q=>q.away.y>this.clearance-.22);
   if(!donor)break;
   [b.away,donor.away]=[donor.away,b.away];
   b.launch=time+i*(.19+rand()*.17);
   b.until=b.launch+5+rand()*8;
   b.rest=b.until+7+rand()*11;
   b.bend=(rand()-.5)*1.6;
  }
  this.next=time+(this.wave%4===0?10:2.7+rand()*2.4);
 }
}
