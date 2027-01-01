import chart from './parisChart.js';

// Main's north axis is up × tangent. Three.js local +Z is tangent × up.
export const half=82;
export const districts=chart.districts.map(([,name,a,b])=>[name,a/half,-b/half]);
export const chartScale=w=>half/(.73*Math.max(...w.cells.map(c=>Math.hypot(c.cx,c.cz))));
// Bilinear coverage of the original one-unit land mask. Keep the rail
// channel open even where the original map includes a bridge deck.
function coverage(a,b){
 const i=Math.floor(a)+98,j=Math.floor(b)+75;
 const u=a-Math.floor(a),v=b-Math.floor(b);
 const sample=(x,z)=>chart.rows[z]?.[x]>0?1:0;
 const row=z=>sample(i,z)*(1-u)+sample(i+1,z)*u;
 const bank=(chart.banks[i]??0)*(1-u)+(chart.banks[i+1]??0)*u;
 return Math.min(row(j)*(1-v)+row(j+1)*v-.5,Math.abs(b-bank)-7.1);
}
export function fitShore(world,curve,pinned,X,Z,base,maxShift){
 const {cells,scale}=world.parisSite;
 for(const id of curve){
   if(pinned[id])continue;
   const ids=world.grid.vertexCells.get(id);
   if(!ids||ids.some(i=>cells[i].water!==!world.ground(world.cells[i])))continue;
   const land=ids.filter(i=>!cells[i].water);
   if(!land.length||land.length===ids.length)continue;
   const k=base+id,x=X[k],z=Z[k];
   let dx=0,dz=0;
   for(const i of ids){
     const c=world.cells[i],sign=cells[i].water?-1:1;
     dx+=sign*(c.cx-x);dz+=sign*(c.cz-z);
   }
   const length=Math.hypot(dx,dz);
   if(length<1e-6)continue;
   dx/=length;dz/=length;
   const at=t=>coverage((x+dx*t)*scale,-(z+dz*t)*scale);
   let lo=-maxShift,hi=maxShift;
   if(at(lo)>0||at(hi)<0)continue;
   for(let n=0;n<9;n++){
     const mid=(lo+hi)/2;
     if(at(mid)>0)hi=mid;else lo=mid;
   }
   X[k]+=dx*(lo+hi)/2;Z[k]+=dz*(lo+hi)/2;
 }
}
export function siteAt(a,b){
 const x=Math.round(a)+98,z=Math.round(b)+75;
 const bank=chart.banks[x]??0;
 const channel=Math.abs(b-bank)<7.1;
 const rail=chart.rail.some(([u,v])=>Math.abs(a-u)<6&&(a-u)**2+(b-v)**2<36);
 const approach=chart.bridges.some(u=>Math.abs(u-a)<3.6&&Math.abs(b-bank)<11);
 const spring=chart.spring.some(([x,z,r])=>Math.abs(b-z)<1&&Math.abs(a-x)<r+2);
 const road=chart.roads.some(([u,v,s,t,w])=>{
   const dx=s-u,dz=t-v;
   const f=Math.min(1,Math.max(0,((a-u)*dx+(b-v)*dz)/(dx*dx+dz*dz)));
   return (a-u-f*dx)**2+(b-v-f*dz)**2<(w/2+1.6)**2;
 });
 const height=(chart.rows[z]?.[x]??0)/10;
 return {height,water:channel||!height,locked:spring||rail||channel||approach||road};
}
export function bindParis(w){
 const scale=chartScale(w);
 w.parisSite={scale,cells:w.cells.map(c=>siteAt(c.cx*scale,-c.cz*scale))};
}
