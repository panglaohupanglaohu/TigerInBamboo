// Positions and cell-centres are in stage units. Keep clearance in metres.
const distance=(a,b)=>Math.hypot((a.x??a.cx)-(b.x??b.cx),(a.z??a.cz)-(b.z??b.cz));
const free=(st,c)=>st.trueY.has(c.id)&&(!st.riderAllowed||st.riderAllowed(c))&&st.world.top(c)>0&&!st.world.topIsBuilt(c)&&!st.houseCells?.has(c.id);
const road=(st,c)=>st.roads?.has(c.id);
const living=u=>!u.dead&&!u.fall&&!u.onBoat;

export function riderSites(stage,count,home,avoid,radius,compact=true){
 const {world,battle,scale}=stage;
 const cost=c=>distance(c,home)+(road(stage,c)?0:2.5);
 const cells=world.cells.filter(c=>free(stage,c)&&(!avoid||distance(c,avoid)>1.2))
    .sort((a,b)=>cost(a)-cost(b));
 const ready=[];
 const probe={x:home.cx,z:home.cz,navFloor:world.top(home),radius};
 // One reverse reachability tree, not a tree per candidate.
 const nav=battle.navigation;
 const reachable=nav.plan(probe,home,probe.navFloor)?.tree;
 for(const c of cells){
  if(ready.length>=count)break;
  if(compact&&(distance(c,home)>6||Math.abs(stage.trueY.get(c.id)-stage.trueY.get(home.id))>.8))continue;
  if(!Number.isFinite(reachable?.distance[nav.graph.at(c,world.top(c))]))continue;
  if(ready.some(p=>distance(c,p)*scale<2.6))continue;
  ready.push(c);
 }
 return ready;
}

export function distributeRiders(stage,units,home,avoid){
 const {world,scale}=stage;
 let ready=riderSites(stage,units.length,home,avoid,units[0].radius);
 if(ready.length<units.length)ready=riderSites(stage,units.length,home,avoid,units[0].radius,false);
 for(const [i,u] of units.entries()){
  u.tmRoads=stage.roads;
  u.tmCanMove=(x,z)=>{
   const c=stage.index.cellAt(x,z);
   if(!c||!free(stage,c))return false;
   for(const v of units){
    if(v===u||!living(v))continue;
    const d=Math.hypot(x-v.x,z-v.z);
    if(d*scale<2.25&&d<distance(u,v))return false;
   }
   return true;
  };
  const c=ready[i];
  if(!c)continue;
  const floor=world.top(c);
  Object.assign(u,{x:c.cx,z:c.cz,y:floor*stage.L,navFloor:floor,tmGoal:c,tmSlot:{x:0,z:0}});
 }
 return ready.length;
}

// Reserve separate reachable positions around the fight. Keep a stable place
// on a street while the enemy is in range, including on a higher terrace.
export function positionRiders(st,army,foes,time=0){
 const riders=army.filter(living),nav=st.battle.navigation;
 if(!riders.length||!foes.length)return;
 const reserved=[];
 const land=st.world.cells.filter(c=>free(st,c));
 for(const u of riders){
  const enemy=foes.reduce((a,b)=>distance(u,a)<distance(u,b)?a:b);
  const here=st.index.cellAt(u.x,u.z);
  const approach=time>6&&u.tmRole!=='bow'&&riders.indexOf(u)<4;
  const available=c=>reserved.every(p=>distance(c,p)*st.scale>=2.4);
  const score=c=>distance(u,c)+Math.abs(distance(c,enemy)-2.8)*.45+(road(st,c)?0:5);
  let goal=!approach&&here&&free(st,here)&&road(st,here)&&distance(here,enemy)<4&&available(here)?here:null;
  if(approach){
   const dest=st.index.cellAt(enemy.x,enemy.z);
   if(dest&&free(st,dest)&&available(dest)&&nav.plan(u,dest,enemy.navFloor))goal=dest;
  }
  if(!goal){
   const candidates=land.filter(c=>distance(c,enemy)<4.1&&distance(c,enemy)>.85&&available(c))
     .sort((a,b)=>score(a)-score(b));
   goal=candidates.slice(0,24).find(c=>nav.plan(u,c,st.world.top(c)));
  }
  if(!goal&&here&&distance(u,enemy)>4.1){
   const dest=st.index.cellAt(enemy.x,enemy.z);
   const next=dest&&nav.plan(u,dest,enemy.navFloor)?.next.cell;
   if(next&&free(st,next)&&available(next))goal=next;
  }
  u.tmGoal=goal||here;
  if(u.tmGoal)reserved.push(u.tmGoal);
  u.tmSlot={x:0,z:0};
  u.tmFaceHold=Math.atan2(enemy.x-u.x,enemy.z-u.z);
 }
}
