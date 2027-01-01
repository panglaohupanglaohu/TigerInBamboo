fs.writeFileSync('inspect.json',JSON.stringify(await p.evaluate(()=>{
const t=__tm,T=t.THREE,mesh=t.courierMeshCollision;
let z;t.scene.traverse(o=>{if(o.userData.tigerWalkSurfaces?.length)z=o});
window.hits=xyz=>{
 const q=new T.Vector3(...xyz),up=q.clone().normalize(),ray=new T.Raycaster(q.clone().addScaledVector(up,2),up.clone().negate(),0,12);
 return {r:q.length(),chain:t.sampleSwampGroundChain(q),s:t.playerSupportRadius(q),hits:ray.intersectObject(t.scene,true).slice(0,24).map(h=>[h.object.name,h.object.parent?.name,h.point.length(),h.object.visible])}
};
return {state:snap(),steps:z.userData.tigerWalkSurfaces.map(o=>[o.name,o.getWorldPosition(new T.Vector3()).toArray()]),guard:t.swampEdgeGuard.report,mesh:mesh.report,here:hits(t.player.position.toArray()),old:hits([-98.89681999931693,-63.2208640086436,-80.27303318983013])};
}),null,2))
