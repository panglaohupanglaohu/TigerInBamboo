import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const V=(...a)=>new T.Vector3(...a);
const ink=0x142741,jade=0x536f75,sage=0x899883,peach=0xd0a297,gold=0xb8a67d;
const tau=Math.PI*2;

// One mirrored repeat, in local coordinates. +Z faces the viewer.
function strawberryBower(){
 const parts=[];
 function add(g,col){
  const attr=g.attributes.position,c=new T.Color(col),rgb=[];
  for(let i=0;i<attr.count;i++)rgb.push(c.r,c.g,c.b);
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.deleteAttribute('uv');parts.push(g);
 }
 function oval(c,p,x,y,z,roll=0,n=10){
  add(new T.SphereGeometry(1,n,Math.ceil(n*.65)).scale(x,y,z).rotateZ(roll).translate(...p),c);
 }
 function vine(c,r,...ps){
  const curve=new T.CatmullRomCurve3(ps.map(p=>V(...p)));
  add(new T.TubeGeometry(curve,ps.length*3,r,5),c);
  return curve;
 }
 // Lobes and petals have a central fold and a rolled outer edge.
 function blade(p,a,len,width,col,depth,petal=false){
  const vertices=[],faces=[],rib=[],steps=petal?6:16;
  for(let i=0;i<=steps;i++){
   const t=i/steps,lobe=petal?1:.79+.21*Math.cos(t*tau*4);
   const w=width*lobe*Math.pow(Math.sin(t*Math.PI),petal?.45:.76);
   for(let j=-1;j<=1;j++){
    const u=j*w+width*.3*Math.sin(t*tau),v=len*t;
    const pt=[p[0]+Math.cos(a)*u+Math.sin(a)*v,p[1]+Math.cos(a)*v-Math.sin(a)*u,p[2]+depth*t+.14*len*Math.sin(t*Math.PI)+Math.abs(j)*w*.38];
    vertices.push(...pt);if(!j&&i%4===0)rib.push(pt);
    const k=vertices.length/3-1;
    if(i&&j>-1)faces.push(k-4,k-3,k,k-4,k,k-1);
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(faces);g.computeVertexNormals();add(g,col);
  if(!petal)vine(0xa9b09b,.006,...rib);
 }
 function rose(p,r){
  for(let i=0;i<10;i++)blade(p,tau*i/10,r,r*.24,i%2?0xa6666a:peach,-r*.24,true);
  for(let i=0;i<7;i++)blade(p,tau*(i+.5)/7,r*.68,r*.21,i%2?0xe4c6a6:0xd7ab9a,r*.27,true);
  oval(0x5b5147,p,r*.31,r*.31,r*.29);
  for(let i=0;i<13;i++)oval(gold,[p[0]+r*.22*Math.sin(i*2.4),p[1]+r*.22*Math.cos(i*2.4),p[2]+r*.23],.019,.019,.016,0,6);
 }
 function berry(x,y,z){
  oval(0x9c3044,[x,y,z],.105,.14,.102,0,14);
  for(let i=0;i<24;i++){
   const t=i/12-.96,r=.105*Math.sqrt(1-t*t);
   oval(0xd48b85,[x+r*Math.cos(i*2.4),y+t*.14,z+r*Math.sin(i*2.4)],.009,.015,.009,0,5);
  }
  for(let i=-1;i<=1;i++)blade([x,y+.14,z],i*1.94,.12,.036,sage,.05,true);
 }
 vine(jade,.043,[0,-.09,0],[-.09,.79,.1],[.05,1.45,-.06],[0,2.25,0],[0,2.8,.06]);
 for(const s of [-1,1]){
  const perchZ=.25+s*.32,perchY=1.38+s*.075;
  // Dark recurved foliage supplies the indigo ground between the pale stems.
  for(let j=0;j<4;j++){
   const y=.58+j*.48;
   vine(ink,.022,[0,y,0],[s*.51,y+.09,-.46],[s*1.36,y+.08,-.42]);
   for(let i=0;i<5;i++){
    const p=[s*(.18+i*.27),y+.08,-.42];
    blade(p,s*(.85+.68*Math.sin(i+j)),.79,.305,i%2?0x182f4a:0x1d3551,-.15);
    blade(p,s*(1.55+.67*Math.cos(i*3+j)),.48,.108,i%2?0x7d999d:0x647f85,.06);
   }
  }
  const arch=vine(jade,.028,[0,.48,0],[s*.62,1.04,.04],[s*1.47,1.48,0],[s*1.68,2.1,-.14+s*.31],[s*1.32,2.68,-.19+s*.31],[s*.67,2.77,-.04+s*.19],[0,2.42,0]);
  for(let i=0;i<19;i++){
   const pt=arch.getPointAt((i+.4)/20);
   const a=i/19*4.35;
   blade(pt.toArray(),s*(a+(i%2?1.12:-.83)),.33+.18*Math.sin(i*3.9)**2,.122,[jade,sage,0x768f95,ink][i%4],-.15+.23*Math.sin(i*2.4));
  }
  vine(0x91605b,.032,[0,1.1,0],[s*.68,perchY,perchZ],[s*1.17,perchY,perchZ],[s*1.56,1.62,s*.085]);
  for(let i=0;i<8;i++)blade([0,.2+i*.147,.08],s*(.61+i%3*.55),.58+i%4*.17,.19,[ink,jade,sage,0x849ea1][i%4],.36*Math.cos(i*1.7));
  for(let i=0;i<3;i++){
   const x=s*(.146+i*.204),y=1.86+i*.236+s*.045,z=.13+i*.057+s*.24;
   vine(sage,.011,[0,2.46,0],[x*.9,2.51,z*.6],[x,y+.12,z]);berry(x,y,z);
  }
  vine(sage,.016,[s*1.32,2.68,-.19+s*.31],[s*1.25,2.66,-.04+s*.31]);
  rose([s*1.25,2.66,-.04+s*.31],.34);
  vine(sage,.018,[s*1.36,1.4,.02],[s*1.51,1.24,.16]);
  // Secondary runners curl forward over the low foliage.
  const runner=vine(jade,.023,[0,.06,0],[s*.54,.56,.62],[s*1.21,.86,.8],[s*1.75,1.1,.55],[s*1.85,1.36,.25],[s*1.65,1.44,.18],[s*1.51,1.24,.16]);
  for(let i=0;i<12;i++){
   const o=runner.getPointAt(.12+i*.069);
   blade(o.toArray(),s*(i%2?1.42:-.37)+i*.08,.31+.09*Math.cos(i),.097,i%3?0x647e88:sage,.12+.16*Math.sin(i));
  }
  rose([s*1.51,1.24,.16],.25);
  // Thrushes share the perch, with an ochre breast, pale throat and scalloped coverts.
  const P=(x,y,z=0)=>[s*(1.07+x),perchY+.35+y,perchZ+z];
  for(const dx of [-.09,.09]){
   vine(0x94603f,.012,P(dx,-.16),P(dx+.046,-.26),P(dx,-.34),P(dx-.07,-.35,.035));
  }
  for(let j=-2;j<=2;j++)oval(j%2?0x904949:0xab6650,P(.47,.035,j*.033),.36,.038,.033,s*.37);
  oval(0xd4b899,P(0,0),.415,.239,.218,-s*.12,24);
  oval(0xdfc6a4,P(-.253,.11),.187,.203,.184,0,18);
  oval(0xd3bc9e,P(-.3,.211),.178,.164,.166,0,20);
  for(const side of [-1,1]){
   oval(ink,P(-.347,.242,side*.155),.031,.032,.014);
   oval(0xffedd0,P(-.356,.251,side*.167),.009,.009,.004);
   for(let j=0;j<3;j++)for(let i=-4;i<=4;i++){
    const x=i*.065-.05+.015*(j%2),y=-.06-.055*j+.009*Math.sin(i*4+j);
    const t=1-(x/.415)**2-((y+.12*x)/.239)**2;
    if(t>0)oval(0x76443c,P(x,y,side*.218*Math.sqrt(t)),.013,.023,.012,s*x,6);
   }
   for(let j=0;j<3;j++)for(let i=0;i<5-j;i++){
    const x=.325-i*.083-j*.041,y=.034+j*.053+.12*x;
    oval(j===0?ink:jade,P(x,y,side*(.17+j*.012)),.165,.052,.04,s*.23);
    oval(j===1?0x94a59d:0x738f9e,P(x,y+.011,side*(.187+j*.012)),.14,.033,.031,s*.23);
   }
  }
  add(new T.ConeGeometry(.038,.19,7).rotateZ(s*1.61).translate(...P(-.528,.19)),0x664732);
 }
 vine(jade,.025,[-.09,.79,.1],[.07,1.03,.35],[0,1.23,.49]);
 rose([0,1.23,.49],.35);
 rose([0,2.78,.08],.4);
 const geometry=mergeGeometries(parts);
 for(const g of parts)g.dispose();
 return geometry;
}

export function plantStrawberryBower(group,points,heightAt,canPlant,pathDistance){
 const ranked=points.slice().sort(([x,z],[u,v])=>Math.hypot(x,z-55)-Math.hypot(u,v-55));
 for(const [x,z] of ranked){
  const y=heightAt(x,z);
  if(![-1.8,-.9,0,.9,1.8].every(dx=>[-.6,0,.6].every(dz=>canPlant(x+dx,z+dz)&&pathDistance(x+dx,z+dz)>2&&Math.abs(heightAt(x+dx,z+dz)-y)<.38)))continue;
  const mesh=new T.Mesh(strawberryBower(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85}));
  mesh.name='morris-strawberry-bower';mesh.receiveShadow=true;
  mesh.position.set(x,y,z);group.add(mesh);return mesh;
 }
}
