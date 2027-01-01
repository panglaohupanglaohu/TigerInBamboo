// Work in angular distance. This protects the entire freight envelope, including
// piers and roofs, even where the rail and the plan are at different heights.
export function railSamples(tram){
 const tracks=[];
 for(const curve of Object.values(tram?.curves??{})){
  const count=Math.ceil(curve.getLength()/.75);
  for(let i=0;i<count;i++){
   const point=curve.getPointAt(i/count);
   point.trackRadius=point.length();
   tracks.push(point.normalize());
  }
 }
 return tracks;
}
export function clearRail(dir,radius,width,tracks,id){
 const origin=dir.clone().normalize(),reach=id==='apostles'?54:width*.82;
 const nearby=tracks.filter(p=>p.angleTo(origin)*radius<reach+width*1.6+10);
 if(!nearby.length)return {up:origin,width};
 const closest=nearby.reduce((a,b)=>origin.dot(a)>origin.dot(b)?a:b);
 const away=origin.clone().sub(closest).projectOnPlane(origin);
 if(away.lengthSq()<1e-10)away.crossVectors(origin,nearby[0]);
 away.normalize();
 // 2.05 m from centre to each rail lane, 1.65 m half car plus
 // sampling tolerance, deck and room for the parapets on each outside edge.
 let best;
 for(let shift=0;shift<=reach;shift+=1){
  for(let i=0;i<(shift?32:1);i++){
   const up=away.clone().applyAxisAngle(origin,i*Math.PI/16).multiplyScalar(Math.sin(shift/radius)).addScaledVector(origin,Math.cos(shift/radius));
   let dot=-1;
   for(const p of nearby)dot=Math.max(dot,p.dot(up));
   const clearance=radius*Math.acos(Math.min(1,dot));
   const available=Math.min(width,(clearance-5)/1.1);
   if(!best||available>best.width)best={up,width:available,clearance,shift};
   if(available>=width)return best;
  }
 }
 if(!(best.width>0))throw Error('铁路净空不足');
 return best;
}
