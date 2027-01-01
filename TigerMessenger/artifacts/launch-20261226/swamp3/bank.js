fs.writeFileSync('bank.json',JSON.stringify(await p.evaluate(()=>{
 const t=__tm,T=t.THREE;let z;t.scene.traverse(o=>{if(o.userData.tigerWalkSurfaces?.length)z=o});
 const seq=z.userData.gregSpatialPlan.route;
 const rows=seq.map((pt,i)=>{
  const w=z.localToWorld(new T.Vector3(...pt)),c=t.sampleSwampGroundChain(w);
  return {i,p:w.toArray(),r:w.length(),s:t.playerSupportRadius(w),c};
 });
 return {rows,steps:z.userData.tigerWalkSurfaces.map(o=>[o.name,o.position.toArray()]),entry:z.userData.gregSpatialPlan.entryLink};
})));
