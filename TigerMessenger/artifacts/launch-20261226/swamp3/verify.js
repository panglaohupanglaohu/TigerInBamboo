await p.evaluate(()=>{
 const t=__tm,v=t.player.position;
 window.snap=()=>{
 const {player:m}=t,q=m.position,c=t.sampleSwampGroundChain(q);
 return {p:q.toArray(),r:q.length(),ground:m.groundR,on:m.onGround,s:t.playerSupportRadius(q),c,guard:t.swampEdgeGuard?.report?.blocked,mesh:t.courierMeshCollision?.report?.stepUps,ride:!!m.riding};
 };
 window.trace=[snap()];
 window.record=()=>{trace.push(snap());if(trace.length<100)requestAnimationFrame(record)};
 requestAnimationFrame(record);
});
console.log(JSON.stringify(await p.evaluate(()=>snap())));
await p.keyboard.down('w');await p.waitForTimeout(2200);await p.keyboard.up('w');
await p.waitForTimeout(1800);
fs.writeFileSync('after-trace.json',JSON.stringify(await p.evaluate(()=>[...trace,snap()])));
console.log(JSON.stringify(await p.evaluate(()=>snap())));
await p.screenshot({path:'after-walk.png'});
fs.writeFileSync('after-bank.json',JSON.stringify(await p.evaluate(()=>{
 const t=__tm,T=t.THREE;let z;t.scene.traverse(o=>{if(o.userData.tigerWalkSurfaces?.length)z=o});
 const seq=z.userData.gregSpatialPlan.route;
 const rows=seq.map((pt,i)=>{
  const w=z.localToWorld(new T.Vector3(...pt)),c=t.sampleSwampGroundChain(w);
  return {i,p:w.toArray(),r:w.length(),s:t.playerSupportRadius(w),c};
 });
 return {rows,steps:z.userData.tigerWalkSurfaces.map(o=>[o.name,o.position.toArray()]),entry:z.userData.gregSpatialPlan.entryLink};
})));
const cases=JSON.parse(fs.readFileSync('trace.json')).map(x=>x.p);
cases.push([-98.89681999931693,-63.2208640086436,-80.27303318983013]);
fs.writeFileSync('replay.json',JSON.stringify(await p.evaluate(cases=>cases.map(x=>{
 const t=__tm,q=new t.THREE.Vector3(...x);return {r:q.length(),s:t.playerSupportRadius(q),c:t.sampleSwampGroundChain(q)}
}),cases)));
