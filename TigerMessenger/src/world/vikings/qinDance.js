import * as T from 'three';
import {createDragonSoldier} from './dragonSoldier.js?v=cav-r1';
import {compactByMaterial} from './dragonHorse.js?v=cav-r1';
import {dragonBannerTexture} from './dragonBanner.js';

export const arrays=['左圆右方','先偏后伍','鱼丽','鹅贯','箕张','翼舒','交错','屈伸','首尾回互','往来','疾徐','合阵'];
const TAU=Math.PI*2;
function place(index,k){
  const s=index<9?-1:1,j=index%9,row=Math.floor(j/3),col=j%3,a=TAU*j/9;
  switch(k){
    case 0:return s<0?[-5+3.65*Math.cos(a),3.65*Math.sin(a)]:[3+col*2.35,(row-1)*2.35];
    case 1:return j<4?[s*(3+2*(j%2)),3+2*Math.floor(j/2)]:[s*(1.5+1.62*(j-4)),-2-(j%2)*2];
    case 2:return [s*(1.3+col*2.9+row*.63),4-row*3.4-col*.85];
    case 3:return [s*(1.75+.7*Math.sin(j*.95)),6-j*1.52];
    case 4:return [s*(1.35+col*(2+row*.9)),4.8-row*4.2-col*.65];
    case 5:return [s*(1.2+j*1.1),5.9-j*1.43];
    case 6:return [s*(1.6+col*2.55)*(row===1?-1:1),(1-row)*3.4+s*.7];
    case 7:return [s*(1+col*1.8),(1-row)*2.4];
    case 8:return [8*Math.cos(a/2+(s>0?Math.PI:0)),5*Math.sin(a/2+(s>0?Math.PI:0))];
    case 9:return [s*(1.7+2.45*col),3.5-row*3.6+s*(col-1)];
    case 10:return [s*(1.5+row*3),3.4-col*3.4+1.4*Math.sin(j)];
    default:return [s*(1.4+col*2.65),3.6-row*3.4-col*.65];
  }
}
let dancer;
function template(){
 if(dancer)return dancer;
 const body=createDragonSoldier('standard'),rod=new T.Group();rod.name='ritual-ji';
 const silver=new T.MeshStandardMaterial({color:0xd8e7ea,metalness:.3,roughness:.44,side:T.DoubleSide});
 const shaft=new T.Mesh(new T.CylinderGeometry(.026,.026,2.46,8),new T.MeshStandardMaterial({color:0x802619}));
 shaft.position.y=.38;rod.add(shaft);
 const motif=new T.Shape();
 motif.moveTo(0,1.9);motif.lineTo(-.065,1.56);motif.lineTo(-.02,1.39);
 motif.quadraticCurveTo(.18,1.34,.245,1.61);motif.quadraticCurveTo(.3,1.22,0,1.18);motif.lineTo(.06,1.55);
 rod.add(new T.Mesh(new T.ShapeGeometry(motif),silver));
 rod.position.set(.38,1.13,.16);
 dancer=compactByMaterial(body);dancer.add(rod);
 return dancer;
}
export function qinDance(scene){
 const group=new T.Group();group.name='qin-ceremony';scene.add(group);
 const floor=new T.Mesh(new T.BoxGeometry(24,.44,17),new T.MeshStandardMaterial({color:0x724036}));
 floor.position.y=-.225;group.add(floor);
 const rim=new T.Mesh(new T.RingGeometry(6.84,6.94,80),new T.MeshBasicMaterial({color:0xd2ad70}));
 rim.rotation.x=-Math.PI/2;rim.position.y=.01;group.add(rim);
 const flag=new T.Mesh(new T.PlaneGeometry(4,2.45),new T.MeshBasicMaterial({map:dragonBannerTexture(),side:T.DoubleSide,alphaTest:.4}));
 flag.position.set(0,4,-7.6);group.add(flag);
 const pole=new T.Mesh(new T.CylinderGeometry(.07,.07,5.4),floor.material);pole.position.set(-2,2.7,-7.6);group.add(pole);
 const dancers=Array.from({length:18},()=>{const m=template().clone();group.add(m);return m;});
 function update(t){
   const k=Math.min(11,Math.floor(t/4)),beat=t*2,blend=T.MathUtils.smootherstep(t-k*4,0,2.35);
   const positions=dancers.map((_,i)=>{
     const a=place(i,Math.max(0,k-1)),b=place(i,k);
     return a.map((v,j)=>v+(b[j]-v)*blend);
   });
   // Separate crossing files during the exchange of wings.
   for(let pass=0;pass<5;pass++)for(let i=0;i<18;i++)for(let j=0;j<i;j++){
     const p=positions[i],q=positions[j],x=p[0]-q[0],z=p[1]-q[1]||.001,d=Math.hypot(x,z);
     if(d<1.2){const f=.5*(1.2/d-1);p[0]+=x*f;q[0]-=x*f;p[1]+=z*f;q[1]-=z*f;}
   }
   dancers.forEach((m,i)=>{
     const p=positions[i],phase=beat*Math.PI*(k===10?2:1)-i*.18;
     const accent=Math.max(0,Math.sin(phase));
     m.position.set(p[0],.11*accent,p[1]+.22*Math.cos(phase));
     m.rotation.y=(i<9?1:-1)*(.38+.3*Math.sin(phase/2))+(k===8?TAU*blend:0);
     m.rotation.x=.12*accent;
     m.getObjectByName('ritual-ji').rotation.set(-.3+accent*1.21,0,.24*Math.sin(phase));
   });
   return '第'+'一二三'[Math.floor(k/4)]+'折 · '+(k%4+1)+' / 4　'+arrays[k];
 }
 return {group,update,dispose(){group.removeFromParent();flag.material.map.dispose();for(const m of [floor,rim,flag,pole])m.geometry.dispose();for(const m of [floor,rim,flag])m.material.dispose();}};
}
