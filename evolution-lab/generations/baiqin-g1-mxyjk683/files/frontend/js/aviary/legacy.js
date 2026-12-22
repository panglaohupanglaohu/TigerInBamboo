import * as T from "../../assets/vendor/three/three.module.js";
import { mergeGeometries } from "../../assets/vendor/three/jsm/utils/BufferGeometryUtils.js";
import { groundHeight, streamQuery, supportHeight } from "../environment.js";

// 《梅竹聚禽图》上中下三层与地面。Glimmer 配色底稿见 artifacts/song-birds。
const names = ["黑头蜡嘴雀","山斑鸠","楔尾伯劳","鹌鹑","丹顶鹤"];
const palettes = [
 ["#817058","#ead6af","#1e2025","#282830","#25242b","#f8bd49","#ad8267","#fff5dd"],
 ["#95694c","#dfbfa9","#999394","#794d39","#504844","#39333a","#cf7967","#382c27"],
 ["#a45536","#f5e6ca","#98999d","#343339","#27242a","#292832","#756b6b","#efe6cf"],
 ["#805c39","#e0be91","#96683f","#755137","#63472f","#594536","#c48b56","#f5daa7"],
 ["#fdfbf5","#fffdf6","#171821","#faf9f4","#19191e","#b7a57b","#292b30","#191920"]
];
const CRANE_GONGBI = true;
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

export function bird(parent,k) {
  const root=group(parent), crane=k===4, quail=k===3;
  root.name=names[k];root.scale.setScalar([.101,.154,.121,.115,.42][k]);
  const [back,belly,cap,wing,tail,bill,leg,mark]=palettes[k];
  const body=paint(root), head=group(root,0,crane?.68:1.09,crane?2.18:.54);
  const face=paint(head), wings=[];
  const y=crane?.68:.65;
  body.oval(back,0,y,0,.39,.405,.72,-.19);
  body.oval(belly,0,y-.096,.14,.364,.341,.62,-.22);
  if(crane && CRANE_GONGBI) {
    body.rod(cap,[0,y-.03,.42],[0,y+.06,1.12],.155,.105);
    body.rod(back,[0,y+.06,1.12],[0,y+.15,1.78],.105,.072);
    body.rod(back,[0,y+.15,1.78],[0,y+.12,2.2],.072,.052);
    body.rod(cap,[.075*s0(y),y-.02,.55],[.075*s0(y),y+.04,1.05],.045,.03);
    face.oval("#d72d25",0,.165,0,.132,.042,.16);
  } else if(crane) {
    body.rod(cap,[0,y,.42],[0,y,2.2],.185,.1);
    body.rod(back,[0,y+.1,.44],[0,y+.07,2.24],.102,.063);
    face.oval("#d72d25",0,.156,0,.112,.05,.147);
  }
  const r=crane?.18:.328;
  face.oval(cap,0,0,0,r,r,r*1.08);
  if(k===2 || quail) face.oval(belly,0,-.145,.043,.307,.214,.32);
  face.rod(bill,[0,-.02,r*.77],[0,-.06,r+(crane&&CRANE_GONGBI?.54:crane?.39:k===2?.255:.18)],crane&&CRANE_GONGBI?.032:k===0?.159:r*.28,.007);
  if(k===2) face.rod(bill,[0,-.06,.57],[0,-.12,.56],.022,.004);
  for(const s of [-1,1]) {
    if(k===2 || quail) face.oval(quail?mark:"#191822",s*.299,quail?.089:0,0,.038,.068,.255);
    if(k===1) for(let i=0;i<4;i++)
      face.oval(i%2?"#d7e0ec":"#232536",s*.272,-.11+i*.045,-.156,.04,.026,.106,.3);
    face.oval(k===1?"#e9904e":"#b6884b",s*r*.894,.024,r*.416,r*.115,r*.197,r*.19);
    face.oval("#111017",s*r*.946,.027,r*.424,r*.116,r*.16,r*.16);
    face.oval("#fffced",s*r*1.036,.046,r*.477,.011,.012,.012);
    if(crane && CRANE_GONGBI) {
      body.rod(leg,[.12*s,.55,-.22],[.104*s,.44,-1.55],.036,.024);
      body.rod(mark,[.104*s,.44,-1.55],[.1*s,.42,-2.62],.024,.016);
      for(const d of [-1,1])body.rod(mark,[.1*s,.42,-2.62],[.1*s+.05*d,.41,-2.8],.016,.002);
    } else if(crane) {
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
    if(crane && CRANE_GONGBI) {
      const shoulder=paint(pivot);
      for(let i=0;i<4;i++) {
        const f=i/8;
        shoulder.oval(wing,s*(.71-f*.35),0,.12-f*.59,.63-f*.135,.048,.118,0,s*(.15+.63*f));
      }
      shoulder.finish();
      const elbow=group(pivot,s*.42,0,-.28);
      const elbowPaint=paint(elbow);
      for(let i=4;i<7;i++) {
        const f=i/8;
        elbowPaint.oval(mark,s*(.71-f*.35),0,.12-f*.59,.6-f*.13,.046,.115,0,s*(.15+.63*f));
      }
      elbowPaint.finish();
      const wrist=group(elbow,s*.3,0,-.22);
      const wristPaint=paint(wrist);
      for(let i=7;i<9;i++) {
        const f=i/8;
        wristPaint.oval(mark,s*(.71-f*.35),0,.12-f*.59,.58-f*.13,.044,.11,0,s*(.15+.63*f));
      }
      wristPaint.finish();
      pivot.userData.elbow=elbow; pivot.userData.wrist=wrist;
    } else {
      const feathers=paint(pivot);
      for(let i=0;i<9;i++) {
        const f=i/8;
        feathers.oval(crane&&i>4?mark:wing,s*(.71-f*.35),0,.12-f*.59,.63-f*.135,.048,.118,0,s*(.15+.63*f));
      }
      feathers.finish();
    }
    wings.push(pivot);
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

