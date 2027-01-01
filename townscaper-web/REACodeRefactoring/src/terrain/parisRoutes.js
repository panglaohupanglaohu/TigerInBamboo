import {terrainCollider} from './terrain-collide.js';
import * as T from 'three';
import chart from './parisChart.js';

// Draw the shared street axes in chart coordinates. Sample the top fans
// below the road so a road meets the same ground on both sides of a bridge.
export function parisRoutes(w){
 const {scale}=w.parisSite;
 const positions=[],colors=[];
 const collider=terrainCollider(w);
 const ground=(x,z)=>collider.heightAt(x,z)?.y;
 const decks=[];
 function strip(a,b,c,d,width,color,bridge=false){
   const length=Math.hypot(c-a,d-b),count=Math.ceil(length/.55);
   const dx=(d-b)*width/(2*length),dz=(a-c)*width/(2*length);
   const tint=new T.Color(color);
   const height=(u,v)=>ground(u/scale,-v/scale);
   const h0=height(a,b)??.5,h1=height(c,d)??.5;
   if(bridge)decks.push({a,b,c,d,width,length,h0,h1});
   const lanes=bridge?1:Math.ceil(width/.55);
   let prev;
   for(let i=0;i<=count;i++){
    const u=a+(c-a)*i/count,v=b+(d-b)*i/count;
    const h=ground(u/scale,-v/scale);
    if(h==null&&!bridge){prev=null;continue;}
    const row=Array.from({length:lanes+1},(_,j)=>{
     const k=2*j/lanes-1;
     const x=(u+dx*k)/scale,z=-(v+dz*k)/scale;
     return [x,bridge?h0+(h1-h0)*i/count+.027:(ground(x,z)??h)+.015,z];
    });
    if(prev)for(let j=0;j<lanes;j++)for(const p of [prev[j],row[j],row[j+1],prev[j],row[j+1],prev[j+1]]){
      positions.push(...p);colors.push(tint.r,tint.g,tint.b);
    }
    prev=row;
   }
 }
 // Keep the two original crossings of the spring through the palace quarter.
 for(const [x,z,r] of chart.spring.filter(([,z])=>z===-28||z===-18))
   strip(x-r-1.2,z,x+r+1.2,z,2,0xb49378,true);
 for(let i=1;i<chart.spring.length;i++){
   const [x,z,r]=chart.spring[i], [u,v]=chart.spring[i-1];
   strip(u,v,x,z,r*2,0x6daeb3);
 }
 for(const road of chart.roads)strip(...road,0xdac7a9);
 for(const x of chart.bridges){
   const z=chart.banks[x+98];
   function shore(sign){
     for(let i=8;i<=16;i+=.5)if(ground(x/scale,-(z+sign*i)/scale)!=null)return z+sign*i;
     return z+sign*10;
   }
   strip(x,shore(-1),x,shore(1),2.4,0xb49378,true);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 mesh.name='paris-routes';mesh.raycast=()=>{};
 mesh.deckHeight=(x,z)=>{
   for(const {a,b,c,d,width,length,h0,h1} of decks){
     const dx=x-a,dz=z-b,u=c-a,v=d-b,t=(dx*u+dz*v)/(length*length);
     if(t>=0&&t<=1&&Math.abs(dx*v-dz*u)<=length*width/2)return h0+(h1-h0)*t+.027;
   }
 };
 return mesh;
}
