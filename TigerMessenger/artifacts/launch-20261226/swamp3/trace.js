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
fs.writeFileSync('trace.json',JSON.stringify(await p.evaluate(()=>[...trace,snap()])));
console.log(JSON.stringify(await p.evaluate(()=>snap())));
await p.screenshot({path:'walk.png'});
