import chart from './parisChart.js';

// Main's north axis is up × tangent. Three.js local +Z is tangent × up.
export const half=82;
export const districts=chart.districts.map(([,name,a,b])=>[name,a/half,-b/half]);
export const chartScale=w=>half/(.73*Math.max(...w.cells.map(c=>Math.hypot(c.cx,c.cz))));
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
