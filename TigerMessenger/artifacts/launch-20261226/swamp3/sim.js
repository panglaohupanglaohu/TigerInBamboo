const result=await p.evaluate(()=>{
 const t=__tm,m=t.player,T=t.THREE;
 let z;t.scene.traverse(o=>{if(o.userData.tigerWalkSurfaces?.length)z=o});
 const steps=z.userData.tigerWalkSurfaces,origin=steps[0].localToWorld(new T.Vector3(0,.68,0)),dir=steps[1].getWorldPosition(new T.Vector3()).sub(origin);
 const q=m.position,v=m.velocity;
 q.copy(origin);v.set(0,0,0);m.groundR=q.length();m.onGround=true;
 const rows=[];
 for(let i=0;i<640;i++){
  t.stepPlayerPhysics(1/120,(m,dt)=>{
   const up=q.clone().normalize(),f=dir.clone().projectOnPlane(up).normalize();
   v.copy(f).multiplyScalar(i<60?0:3).addScaledVector(up,m.vr=(m.onGround?0:(m.vr||0))-15*dt);
  });
  if(i%10===0)rows.push(snap());
 }
 delete m.vr;return rows;
});fs.writeFileSync('sim.json',JSON.stringify(result));
