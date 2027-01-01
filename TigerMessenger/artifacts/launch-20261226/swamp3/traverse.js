const report=await p.evaluate(()=>{
 const t=__tm,T=t.THREE,m=t.player;let z;
 t.scene.traverse(o=>{if(o.userData.tigerWalkSurfaces?.length)z=o});
 const route=z.userData.gregSpatialPlan.route.map(pt=>z.localToWorld(new T.Vector3(...pt)));
 const q=m.position,v=m.velocity,rows=[];
 const target=new T.Vector3(),up=new T.Vector3();
 const ctrl=(m,dt)=>{
  up.copy(q).normalize();const vr=v.dot(up)-18*dt;
  v.copy(target).sub(q).projectOnPlane(up).normalize().multiplyScalar(2.5).addScaledVector(up,vr);
 };
 const run=path=>{
 q.copy(path[0]);v.set(0,0,0);m.groundR=q.length();m.onGround=true;
 let i=1,stall=0;const initial=t.swampEdgeGuard.report.blockedSteps;
 for(let j=0;j<5000&&i<path.length;j++){
  target.copy(path[i]);t.stepPlayerPhysics(1/120,ctrl);
  if(j%12===0)rows.push([i,...q.toArray(),m.onGround,q.length()-t.playerSupportRadius(q)]);
  if(q.distanceTo(target)<.22){stall=0;i++;}else if(++stall>=150)break;
 }
 return {i,of:path.length,blocks:t.swampEdgeGuard.report.blockedSteps-initial,end:snap(),next:path[i]?.toArray()};
 };
 const down=run(route),back=run(route.slice().reverse());
 return {down,back,rows};
});fs.writeFileSync('traversal.json',JSON.stringify(report));
