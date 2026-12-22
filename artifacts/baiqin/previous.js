import * as T from "../assets/vendor/three/three.module.js";
import { mergeGeometries } from "../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";
import { groundHeight, streamQuery, supportHeight } from "./environment.js";

// 《梅竹聚禽图》上中下三层与地面。Glimmer 配色底稿见 artifacts/song-birds。
const names = ["黑头蜡嘴雀","山斑鸠","楔尾伯劳","鹌鹑","丹顶鹤"];
const palettes = [
 ["#817058","#ead6af","#1e2025","#282830","#25242b","#f8bd49","#ad8267","#fff5dd"],
 ["#95694c","#dfbfa9","#999394","#794d39","#504844","#39333a","#cf7967","#382c27"],
 ["#a45536","#f5e6ca","#98999d","#343339","#27242a","#292832","#756b6b","#efe6cf"],
 ["#805c39","#e0be91","#96683f","#755137","#63472f","#594536","#c48b56","#f5daa7"],
 ["#fdfbf5","#fffdf6","#171821","#faf9f4","#19191e","#b7a57b","#292b30","#191920"]
];
const V = T.Vector3, up = new V(0,1,0);
const ink = new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group(); parent.add(g); g.position.set(x,y,z); return g;
}
// Bake each rigid part into a single vertex-coloured mesh.
function paint(parent) {
  const shapes=[];
  function add(geo,color,p,q) {
    geo.applyQuaternion(q); geo.translate(p.x,p.y,p.z);
    const rgb=new T.Color(color).multiplyScalar(1.42), a=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<a.length;i+=3) rgb.toArray(a,i);
    geo.setAttribute("color",new T.BufferAttribute(a,3)); shapes.push(geo);
  }
  function oval(c,x,y,z,w,h,d,pitch=0,turn=0) {
    add(new T.SphereGeometry(1,14,10).scale(w,h,d),c,new V(x,y,z),
      new T.Quaternion().setFromEuler(new T.Euler(pitch,turn,0)));
  }
  function rod(c,a,b,r,t=r) {
    const start=new V(...a), delta=new V(...b).sub(start);
    add(new T.CylinderGeometry(t,r,delta.length(),8),c,start.addScaledVector(delta,.5),
      new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
  }
  function finish() {
    const mesh=new T.Mesh(mergeGeometries(shapes),ink);
    mesh.castShadow=true;parent.add(mesh);
    for(const g of shapes) g.dispose();
  }
  return {oval,rod,finish};
}

function bird(parent,k) {
  const root=group(parent), crane=k===4, quail=k===3;
  root.name=names[k];root.scale.setScalar([.101,.154,.121,.115,.42][k]);
  const [back,belly,cap,wing,tail,bill,leg,mark]=palettes[k];
  const body=paint(root), head=group(root,0,crane?.68:1.09,crane?2.18:.54);
  const face=paint(head), wings=[];
  const y=crane?.68:.65;
  body.oval(back,0,y,0,.39,.405,.72,-.19);
  body.oval(belly,0,y-.096,.14,.364,.341,.62,-.22);
  if(crane) {
    body.rod(cap,[0,y,.42],[0,y,2.2],.185,.1);
    body.rod(back,[0,y+.1,.44],[0,y+.07,2.24],.102,.063);
    face.oval("#d72d25",0,.156,0,.112,.05,.147);
  }
  const r=crane?.18:.328;
  face.oval(cap,0,0,0,r,r,r*1.08);
  if(k===2 || quail) face.oval(belly,0,-.145,.043,.307,.214,.32);
  face.rod(bill,[0,-.02,r*.77],[0,-.06,r+(crane?.39:k===2?.255:.18)],k===0?.159:r*.28,.009);
  if(k===2) face.rod(bill,[0,-.06,.57],[0,-.12,.56],.022,.004);
  for(const s of [-1,1]) {
    if(k===2 || quail) face.oval(quail?mark:"#191822",s*.299,quail?.089:0,0,.038,.068,.255);
    if(k===1) for(let i=0;i<4;i++)
      face.oval(i%2?"#d7e0ec":"#232536",s*.272,-.11+i*.045,-.156,.04,.026,.106,.3);
    face.oval(k===1?"#e9904e":"#b6884b",s*r*.894,.024,r*.416,r*.115,r*.197,r*.19);
    face.oval("#111017",s*r*.946,.027,r*.424,r*.116,r*.16,r*.16);
    face.oval("#fffced",s*r*1.036,.046,r*.477,.011,.012,.012);
    if(crane) {
      body.rod(leg,[.12*s,.55,-.22],[.104*s,.42,-2.16],.043,.021);
      for(const d of [-1,1])body.rod(leg,[.104*s,.42,-2.16],[.104*s+.045*d,.41,-2.33],.018,.002);
    }
    else {
      const x=s*.137;
      body.rod(leg,[x,.47,0],[x,.04,0],.024);
      for(const d of [-1,1]) {
        body.rod(leg,[x,.04,0],[x+.028*d,.009,.126*d],.021,.012);
        body.rod(leg,[x+.028*d,.009,.126*d],[x+.034*d,quail?0:-.053,.14*d],.013,.005);
      }
    }
    const pivot=group(root,s*.26,y+.12,.19);
    const feathers=paint(pivot);
    for(let i=0;i<9;i++) {
      const f=i/8;
      feathers.oval(crane&&i>4?mark:wing,s*(.71-f*.35),0,.12-f*.59,.63-f*.135,.048,.118,0,s*(.15+.63*f));
    }
    feathers.finish(); wings.push(pivot);
    if(!crane){
      body.oval(wing,s*.289,.709,-.142,.147,.26,.611,-.17);
      for(let i=0;i<5;i++) {
        body.oval(mark,s*.403,.615+.057*i,-.34+.037*i,.024,.026,.218,-.18);
        if(k===1 || quail) body.oval(back,s*.415,.624+.058*i,-.29+.037*i,.021,.021,.166,-.18);
      }
    }
  }
  for(let i=-2;i<=2;i++){
    const length=[.49,.62,1.04,.16,.47][k]*(1-.11*Math.abs(i));
    body.oval(tail,i*.062,.56,-.454-length*.54,.085,.058,length*.63,-.09,i*.055);
  }
  body.finish();face.finish();
  return {root,head,wings,k};
}

function bough(parent,x,y,z,s) {
  const {rod,oval,finish}=paint(parent);
  const branch=(a,b,w,t)=>{rod("#503932",a,b,w,t);oval("#503932",...a,w,w,w);
    if(w>.018)rod("#efefed",[a[0],a[1]+w*.8,a[2]],[b[0],b[1]+t*.8,b[2]],w*.49,t*.43)};
  const h=groundHeight(x,z);
  const foot=[x,h-.09,z], fork=[x-.17*s,h+.66,z+.05], top=[x+.08*s,y,z];
  branch(foot,fork,.068,.041);branch(fork,top,.045,.024);
  const tip=[x+1.23*s,y,z];
  const mid=[x+.62*s,y+.07,z-.025];
  branch(top,[x+.46*s,y,z],.025,.018);
  branch([x+.46*s,y,z],mid,.019,.017);
  branch(mid,[x+.81*s,y,z],.017,.015);
  branch([x+.81*s,y,z],tip,.016,.011);
  branch(tip,[x+1.53*s,y+.16,z-.07],.011,.004);
  branch(fork,[x-.32*s,h+.91,z-.15],.022,.011);
  branch([x-.32*s,h+.91,z-.15],[x-.52*s,h+1.25,z-.29],.011,.002);
  for(let i=0;i<4;i++){
    const a=i===1||i===2?mid:[x+s*(i?1.18:.08),y,z];
    const b=[a[0]+s*[.1,-.12,.07,.19][i],y+[.22,.29,.19,.13][i],z-.11];
    branch(a,b,.012,.005);
    branch(b,[b[0]+s*.14,b[1]+.08,b[2]+.03],.007,.002);
    for(let j=0;j<5;j++){
      const angle=j*1.257;
      oval("#e995a3",b[0]+.026*Math.cos(angle),b[1]+.026*Math.sin(angle),b[2]+.015,.021,.021,.009);
    }
    oval("#ffcf72",b[0],b[1],b[2]+.025,.014,.014,.009);
    for(let j=1;j<3;j++)oval(j===1?"#b63245":"#d57872",b[0]+s*j*.04,b[1]+j*.024,b[2],.018,.023,.02);
  }
  finish();
}

export class SongBirds {
  constructor(scene,grove) {
    const habitat=group(scene);
    habitat.name="雪溪聚禽";
    this.time=0;
    this.flock=[];
    this.views=[];
    for(let k=0;k<3;k++){
      const z=[-5,4,10][k];
      let x=0;
      for(let a=-1;a>=-16;a-=.25){
        const q=streamQuery(a,z);
        if(q.d-q.halfW<1.85 || supportHeight(a,z)>groundHeight(a,z)+.04)continue;
        if(grove.bamboos.some(b=>Math.abs(b.x-a-.72)<1.06&&Math.abs(b.z-z-.5)<1.3))continue;
        x=a;break;
      }
      if(!x)continue;
      const y=groundHeight(x,z)+[2.22,1.58,1.14][k];
      bough(habitat,x,y,z,1);
      bough(habitat,x-3,y+.36,z-2,-1);
      for(let i=0;i<2;i++){
        const b=bird(habitat,k), dx=.39+i*.554;
        b.home=new V(x+dx,y+(i?.014:.019),z);
        b.away=new V(x-3-dx,b.home.y+.36,z-2);
        b.root.position.copy(b.home);
        b.angle=i?-.93:1.02;b.phase=k*3+i*1.9;b.travel=0;
        this.flock.push(b);
      }
      this.views[k]=new V(x+.67,y+.088,z);
    }
    const p=this.views[1] || this.views.find(Boolean);
    if(p){
      const b=bird(habitat,3);
      b.home=new V(p.x-.46,0,p.z+.45);
      this.flock.push(b);
    }
    for(let i=0;i<2;i++){
      const b=bird(habitat,4);
      b.phase=i;this.flock.push(b);
    }
    this.update(0);
  }
  update(dt,tiger,cub) {
    this.time+=dt;
    const time=this.time;
    for(const b of this.flock){
      const {root,head,wings,k,home}=b, pos=root.position;
      const t=time+(b.phase||0);
      let flight=0;
      if(k===4){
        const a=time*.135+b.phase*.092;
        pos.set(21*Math.sin(a),14+b.phase*.68+Math.sin(t*.75)*.38,18*Math.cos(a)+b.phase*1.6);
        root.rotation.y=Math.atan2(21*Math.cos(a),-18*Math.sin(a));
        flight=1;
      }else{
        const danger=[tiger,cub].some(p=>p && Math.hypot(home.x-p.x,home.z-p.z)<(k===3?3.8:2.65));
        if(danger)b.until=time+5;
        if(k===3){
          const target=b.until>time?1:0;
          b.escape=T.MathUtils.damp(b.escape||0,target,2.5,dt);
          const u=t*.88;
          pos.x=home.x+.34*Math.sin(u)-b.escape*1.2;
          pos.z=home.z+.25*Math.cos(u);
          pos.y=groundHeight(pos.x,pos.z)+.004*Math.abs(Math.sin(11*t));
          root.rotation.y=Math.atan2(.34*Math.cos(u)-4*(target-b.escape),-.25*Math.sin(u));
          head.rotation.x=.15+Math.pow(Math.max(0,Math.sin(4*t)),5)*1.05;
        }else{
          const flee=b.until>time;
          b.travel=T.MathUtils.clamp(b.travel+(flee?dt:-dt)/1.32,0,1);
          const u=b.travel;
          pos.lerpVectors(home,b.away,u);pos.y+=Math.sin(Math.PI*u)*1.52;
          if(u>0&&u<1){
            flight=Math.min(1,u*10,(1-u)*10);
            root.rotation.y=Math.atan2(b.away.x-home.x,-2)+(flee?0:Math.PI);
          }else root.rotation.y=b.angle;
          head.rotation.x=.08*Math.sin(t*2.3);
        }
        head.rotation.y=.52*Math.sin(1.7*t+.9*Math.sin(t*3.1));
      }
      for(let j=0;j<2;j++){
        const w=wings[j];w.visible=flight>0;
        w.scale.x=Math.max(.01,flight)*(k===4?1.74:1);
        w.rotation.z=(j?1:-1)*Math.sin(t*(k===4?4.1:28))*(k===4?.47:.86);
      }
    }
  }
  frame(index,eye,look) {
    const b=this.flock.find(o=>o.k===index);
    if(!b)return false;
    if(index===4){
      look.copy(b.root.position);look.y+=.5;look.x+=Math.sin(b.root.rotation.y)*.85;look.z+=Math.cos(b.root.rotation.y)*.85;
      eye.set(look.x+Math.cos(b.root.rotation.y)*5,look.y+1.85,look.z-Math.sin(b.root.rotation.y)*5);
    }else{
      if(index===3)look.copy(b.root.position).y+=.087;
      else look.copy(this.views[index]).addScaledVector(b.root.position,1).sub(b.home);
      eye.copy(look).add(new V(.12,index===3?.12:.135,index===3?.63:1.026));
    }
    return true;
  }
}
