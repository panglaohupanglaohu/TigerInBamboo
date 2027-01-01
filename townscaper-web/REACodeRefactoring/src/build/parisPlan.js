// Metres in the tangent chart of the railway. Save order is sector, row, bay.
export const parisPlans={
 'paris-louvre':[0,0,'巴黎 · 卢浮宫与杜乐丽花园'],
 'paris-star':[-36,6,'巴黎 · 星形广场'],
 'paris-quays':[0,0,'巴黎 · 塞纳河岸']
};
export const spokes=Array.from({length:12},(_,i)=>i*Math.PI/6);
export function parisParcels(mesh,id,scale){
 const {add,finish}=mesh(id+'-v1');
 const [cx,cz]=parisPlans[id];
 const put=(points,height)=>add(points.map(([x,z])=>[(x-cx)/scale,(cz-z)/scale]),height);
 if(id==='paris-star'){
   for(const [i,t] of spokes.entries()){
     const p=(r,k)=>{
       const s=r*Math.tan(Math.PI/12)-1.18,angle=t+Math.PI/12;
       return [cx+r*Math.cos(angle)-s*k*Math.sin(angle),cz+r*Math.sin(angle)+s*k*Math.cos(angle)];
     };
     const depth=[6,4,0,3,4,0,0,2,5,1,0,3][i];
     for(let j=0;j<depth;j++)for(let k=0;k<5;k++){
       const r=9.4+j,u=k*.4-1;
       const q=[p(r,u),p(r+1,u),p(r+1,u+.4),p(r,u+.4)];
       put(q,j===0||j===depth-1||k===0||k===4?4+((i+j)%3):1);
     }
   }
 }else if(id==='paris-louvre'){
   // Open west court. The central pyramid and reflecting pools are public space.
   for(let x=3;x<19;x++)for(let z=11;z<22;z++){
     if(x<16&&z>=13&&z<20)continue;
     const pavilion=(x<5||x>=16||x===10||x===11)&&(z<13||z>=20);
     put([[x,z],[x+1,z],[x+1,z+1],[x,z+1]],pavilion?6:x>=16&&z>=15&&z<=17?7:4);
   }
   // Quays and gardens have a separate save from the original riverfront.
   for(const [x,z,n,m] of [[-21,20,8,4],[-11,20,7,4],[15,-21,9,4],[26,-19,7,4]]){
     for(let i=0;i<n;i++)for(let j=0;j<m;j++){
       const h=i===0||j===0||i===n-1||j===m-1?3+Math.floor(i/3)%3:1;
       put([[x+i,z+j],[x+i+1,z+j],[x+i+1,z+j+1],[x+i,z+j+1]],h);
     }
   }
 }else{
   // Continuous street fronts around open or planted courtyards.
   function row(x,z,angle,n,m,seed){
     n=Math.round(n*1.31);m=Math.round(m*1.31);
     // Fit the eastern quay inside the protected shoreline without renumbering lots.
      const p=(i,j)=>{
        const u=x===41?i*.74:i;
        return [x+u*Math.cos(angle)-j*Math.sin(angle),z+u*Math.sin(angle)+j*Math.cos(angle)];
      };
     for(let i=0;i<n;i++)for(let j=0;j<m;j++){
       const wall=i===0||j===0||i===n-1||j===m-1;
       put([p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],wall&&!(j===0&&i===Math.floor(n/2)&&m>2)?4+(seed+Math.floor(i/3)+j%2)%3:1);
     }
   }
   for(const [i,block] of [
     [-9,-16,.08,7,4],[3,-15,0,8,3],[16,-14.7,.14,8,4],[29,-12,.32,8,4],
     [41,-7,.43,7,4],[-8,-26,.25,6,5],[2,-23,-.15,6,4],
     [-19,7,0,8,3],[-6,7,0,6,3],
     [22,12,.38,5,4],[22,21,0,4,4]
   ].entries())row(...block,i);
 }
 return finish();
}
