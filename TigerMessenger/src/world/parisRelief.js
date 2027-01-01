// Work in chart metres. Locked paving and open water are never raised.
// Distance to the open sea excludes the railway and protected margins as outlets.
export function shapeFringe({cols,rows,heights:h,dist,mask,outlet}){
 const n=h.length,steps=[-1,1,-cols,cols],sea=new Int16Array(n).fill(-1);
 const channels=new Float32Array(n),queue=[],paths=[];
 for(let i=0;i<n;i++)if(h[i]<0&&mask[i]===0&&outlet(i)){
  queue.push(i);sea[i]=0;
 }
 for(let k=0;k<queue.length;k++){
  const i=queue[k];
  for(const s of steps){
   const j=i+s;
   if(mask[j]===0&&h[j]>0&&sea[j]<0&&dist[j]>=2){sea[j]=sea[i]+1;queue.push(j);}
  }
 }
 const distance=(i,j)=>Math.hypot(i%cols-j%cols,Math.floor(i/cols)-Math.floor(j/cols));
 // Choose separated springs. Every downhill run decreases distance to water.
 const sources=queue.filter(i=>sea[i]>=6&&h[i]>1.35)
  .sort((a,b)=>sea[b]+h[b]*.6-sea[a]-h[a]*.6);
 for(const start of sources){
  if(paths.length>=4)break;
  if(paths.some(p=>distance(start,p[0])<27))continue;
  let i=start,dir=0;
  const path=[i];
  const bend=Math.sin(start*71)>0?1:-1;
  while(sea[i]>0){
   let best=Infinity,next;
   // A short contour-following section before the next downhill run.
   const lateral=path.length%4===2 && dir && sea[i]>1;
   const side=dir===1?cols:dir===-1?-cols:dir===cols?-1:1;
   for(const s of steps){
    const j=i+s;
    if(lateral && s===side*bend && sea[j]===sea[i] && !path.includes(j)){
      next=j;break;
    }
    if(sea[j]!==sea[i]-1)continue;
    const score=h[j]+.35*Math.sin(j*1.53)+(s===dir?-.45:0);
    if(score<best){best=score;next=j;}
   }
   dir=next-i;i=next;path.push(i);
  }
  if(paths.some(p=>distance(p.at(-1),i)<14))continue;
  paths.push(path);
  for(let k=0;k<path.length;k++){
   const j=path[k],width=1.76+1.36*k/path.length;
   for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){
    const v=j+dz*cols+dx;
    if(mask[v]||dist[v]<2)continue;
    const t=Math.max(0,1-Math.hypot(dx,dz)/width);
    channels[v]=Math.max(channels[v],t*t*(3-2*t));
   }
  }
 }
 // Preserve a beach on low coasts. On higher ground bend the profile
 // through a rock ledge between the toe and the grassy shoulder.
 const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
 for(let i=0;i<n;i++)if(!mask[i]&&h[i]>0){
  const d=dist[i],u=i%cols,v=Math.floor(i/cols);
  const beach=smooth((sea[i]+.6*Math.sin(u*.27+v*.15))/3.6);
  const shelf=.5+.5*Math.sin(u*.094-v*.18);
  let level=h[i];
  if(sea[i]>0)level*=.25+.75*beach;
  const cliff=smooth((level-1.12)/1.65)*(.48+.52*shelf);
  level+=cliff*2.35;
  const t=smooth(d/3);
  h[i]=(.94+(level-.94)*t)*(1-channels[i])-.56*channels[i];
 }
 // Shared vertices relax along the contour more than across a cliff.
 for(let pass=0;pass<3;pass++){
  const prev=h.slice();
  for(let i=0;i<n;i++){
   if(mask[i]||prev[i]<=0||dist[i]<2||channels[i]>.6)continue;
   let sum=0,w=0;
   for(const s of steps){
    const q=prev[i+s],weight=1/(1+(q-prev[i])**2*.65);
    sum+=weight*q;w+=weight;
   }
   h[i]=prev[i]*.63+.37*sum/w;
  }
 }
 return {channels,paths};
}
