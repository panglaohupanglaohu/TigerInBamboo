for(const name of ['lake','gallery']){
const result=await p.evaluate(name=>{
 const {messenger,scene,renderer,THREE:T}=__tm, town=messenger.morrisIsland.townscaper,stage=town.stage,g=scene.userData.lakeGallery;
 const camera=new T.PerspectiveCamera( forty(),1.6,.1,600);
 function forty(){return 40}
 const focus=name==='lake'?town.anchor.localToWorld(new T.Vector3(0,0,0)):g.frames[Math.floor(g.frames.length/2)].point;
 camera.up.copy(focus).normalize();
 if(name==='lake')camera.position.copy(town.anchor.localToWorld(new T.Vector3(6,16,23)));
 else camera.position.copy(focus).addScaledVector(camera.up,16).addScaledVector(g.frames[0].axis.clone().cross(camera.up).normalize(),32);
 camera.lookAt(focus);camera.updateMatrixWorld();renderer.render(scene,camera);stage.renderOverlay({renderer,camera});
 return [town.quays,g.frames.length,g.frames.filter(f=>Math.abs(g.support(f.point)-f.point.length())>.05).length,renderer.domElement.toDataURL()];
},name);
fs.writeFileSync(name+'.png',Buffer.from(result.pop().split(',')[1],'base64'));console.log(result);
}
