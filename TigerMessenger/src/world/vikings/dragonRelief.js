import {createDragonRig,syncDragonRig,cavalryFootprint} from './dragonRig.js?v=cav-r2';
import {crownSquad} from './dragonBanner.js';
import {riderSites,distributeRiders,positionRiders} from './riderSpacing.js';

export function deploy(st,home,away){
   const b=st.battle;
   const fp=cavalryFootprint(st);
   for(const kind of ['pike','foot','bow']){
    const sq=b.spawnSquad({cell:home,size:6,pike:kind==='pike',archer:kind==='bow',tier:3,flagScale:kind==='pike'?1.8:1});
    sq.flag.userData.marker.visible=false;
    if(kind==='pike')crownSquad(sq);
    else { sq.flag.visible=false;sq.flag.userData.cloth.visible=false; }
    for(const u of sq.members){
     Object.assign(u,{tmDragon:true,tmViking:true,tmSpeed:1.5,tmRole:kind,max:9,hp:9,radius:fp.radius,tmRig:createDragonRig(st,kind)});
    }
   }
   distributeRiders(st,b.units.filter(u=>u.tmDragon),home,away);
   return b.units.filter(u=>u.tmDragon);
}

// Attach only to a running battle. Never create enemy waves to attract the patrol.
export function reinforce(st){
 if(!st?.running||!st.battle.running)return null;
 const b=st.battle;
 const foes=b.units.filter(u=>u.team===1&&!u.dead&&!u.onBoat&&!u.fall&&!u.left);
 let army=b.units.filter(u=>u.tmDragon);
 if(!army.length&&foes.length){
  if(performance.now()<st.nextDeployment)return null;
  st.nextDeployment=performance.now()+1000;
  const tried=new Set(),radius=cavalryFootprint(st).radius;
  for(const v of foes){
   const away=st.index.cellAt(v.x,v.z);
   if(!away||tried.has(away.id))continue;
   tried.add(away.id);
   const distance=c=>Math.hypot(c.cx-v.x,c.cz-v.z);
   const cells=st.world.cells.filter(c=>st.trueY.has(c.id)&&!st.world.topIsBuilt(c)&&distance(c)>1.4&&distance(c)<7);
   cells.sort((a,b)=>Math.abs(distance(a)-4)-Math.abs(distance(b)-4));
   const home=cells.find(c=>b.navigation.plan({...v,radius},c,st.world.top(c))&&riderSites(st,18,c,away,radius).length===18);
   if(home){army=deploy(st,home,away);break;}
  }
 }
 if(!army.length)return null;
 const now=performance.now();
 if(!st.nextFormation||now>=st.nextFormation){
  positionRiders(st,army,foes);
  st.nextFormation=now+600;
 }
 for(const u of army)syncDragonRig(st,u);
 return army.filter(u=>!u.dead&&!u.fall);
}
