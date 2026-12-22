// Require a real departure before another fly-by. Manual cameras always win.
export function courierEncounter(){
 let armed=true,until=0,owner=null;
 return {
  get active(){return !!owner;},
  get until(){return until;},
  cancel(){owner=null;until=0;},
  update(now,source,position,allowed){
   const riders=source?.surf?.group.visible?source.surf.riders:[];
   const d=riders.reduce((min,r)=>Math.min(min,r.position.distanceTo(position)),Infinity);
   if(owner){
    if(!allowed||owner!==source||!riders.length||now>=until){this.cancel();return 'exit';}
    return null;
   }
   if(riders.length&&d>55)armed=true;
   if(d<=35&&armed){
    armed=false;
    if(allowed){owner=source;until=now+10000;return 'enter';}
   }
   return null;
  }
 };
}
