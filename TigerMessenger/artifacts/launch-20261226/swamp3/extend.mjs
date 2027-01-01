
test('prefer the bank underfoot over a lower stair, without lifting a walker through the bridge',()=>{
  for(const gap of [.6, 2.1, 5.17]){
    const zone=new T.Group();zone.position.y=140;
    const stair=new T.Mesh(new T.BoxGeometry(5,.2,5)),bridge=stair.clone();
    bridge.position.y=gap;zone.add(stair,bridge);
    zone.userData.tigerWalkSurfaces=[stair];
    zone.userData.gregSpatialPlan={walkMeshes:[bridge]};
    zone.updateMatrixWorld(true);
    const feet=new T.Vector3(0,140.1+gap,0);
    assert.ok(Math.abs(sampleSwampStairGround(zone,feet)-140.1)<1e-5);
    assert.ok(Math.abs(sampleSwampWalkGround(zone,feet)-feet.y)<1e-5);
    feet.y=140.1;
    assert.ok(Math.abs(sampleSwampWalkGround(zone,feet)-feet.y)<1e-5);
    bridge.position.x=10;
    feet.y+=gap;
    assert.ok(Math.abs(sampleSwampWalkGround(zone,feet)-140.1)<1e-5);
  }
});
