import {collapseUnits,polygonHall} from './song-units.js';
import {hipRoof,songDetails} from './song-roof.js';
import {yingzao} from './yingzao.js';
import {bayFrame,bayStoreys,FLOOR_HEIGHT} from './bays.js';
import {portico} from './portico.js';
import {porticoMesh,timberMesh} from './portico-mesh.js';

export const finishes = {
  auto:'随层设色', ink:'黛瓦木柱', jade:'碧瓦朱柱', gold:'黄瓦丹楹'
};
const paints = {
  ink:{tile:0x515c5d,rib:0x384344,edge:0x162a2e,ridge:0x455355,column:0x754c40,beam:0x693326,accent:0xa58a60,green:0x60766c},
  jade:{tile:0x31857b,rib:0x24635f,edge:0x153f42,ridge:0x52a298,column:0xbc4331,beam:0x83382b,accent:0xdeb365,green:0x3e827f},
  gold:{tile:0xe7a33f,rib:0xb87829,edge:0x764128,ridge:0xffcd64,column:0xc03a27,beam:0x8d3027,accent:0xf0c374,green:0x247779}
};

function paint(parts,ink) {
  if(ink===paints.ink)return;
  for(const p of parts){
    if(p.kind==='bracket')p.color=p.color==='#A58A60'?ink.accent:p.color==='#60766C'?ink.green:ink.column;
    else p.color=ink[p.kind]??ink.beam;
  }
}

// The crossbeams end at 3.825 m. The next post sits on the upper face of the slab.
function gallery(T,run,ink,leftFree,rightFree) {
  const {half,axes}=bayFrame(run.count),boxes=[];
  const box=(x,y,z,w,h,d,color,angle=0)=>boxes.push({x,y,z,w,h,d,color,angle});
  const depth=FLOOR_HEIGHT-3.825;
  box(0,-depth/2,0,half*2+.32,depth,4.46,0xb5835c);
  for(const side of [-1,1]){
    const z=side*2.2;
    // Projecting tiled waist eave, fascia, and the two rails of the upper gallery.
    box(0,-.19,side*2.56,half*2+.32,.095,.92,ink.tile,side*.26);
    box(0,-.325,side*2.948,half*2+.32,.12,.1,ink.edge);
    box(0,-.41,side*2.948,half*2+.32,.05,.09,ink.accent);
    for(let j=0;j<=run.count*8;j++)
      box(-half+j*.375,-.13,side*2.56,.045,.045,.94,ink.rib,side*.26);
    for(const y of [.16,.87])box(0,y,z,half*2+.2,.09,.1,ink.column);
    for(let j=0;j<=run.count*8;j++){
      const x=-half+j*.375,post=j%4===0;
      box(x,.47,z,post?.115:.048,post?1:.7,.08,ink.column);
      if(post)box(x,1,z,.14,.08,.14,ink.accent);
    }
    const x=side*half;
    if(side<0?leftFree:rightFree){
      for(const y of [.16,.87])box(x,y,0,.1,.09,4.4,ink.column);
      for(let j=-5;j<=5;j++)box(x,.5,j*.36,.08,.7,.055,ink.column);
    }else{
      // A lower ridge abuts this gable instead of running through the upper room.
      box(x,1.58,0,.12,3.16,4,0xf1dfba);
      for(const y of [.9,2.65])box(x,y,0,.16,.11,4,ink.beam);
      for(let j=-4;j<=4;j++)box(x,1.78,j*.39,.15,1.7,.055,ink.column);
    }
  }
  for(const x of axes)for(const side of [-1,1])
    box(x,.085,side*2,.34,.17,.34,ink.beam);
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length);
  const m=new T.Matrix4(),scale=new T.Vector3(),color=new T.Color();
  boxes.forEach(({x,y,z,w,h,d,color:c,angle},i)=>{
    mesh.setMatrixAt(i,m.makeRotationX(angle).scale(scale.set(w,h,d)).setPosition(x,y,z));
    mesh.setColorAt(i,color.set(c));
  });
  mesh.name='gallery';
  return mesh;
}

export function buildPavilion(T,group,plots,finish,{upperRed=false,upperGold=false,method=null,layout=null,trail=null}={}) {
  if(!Object.hasOwn(finishes,finish))throw Error('未知亭廊配色');
  const units=layout?.scheme==='grow'?collapseUnits(plots,layout.seed,trail??{}):[];
  const rows=new Map();
  for(const [x,z,h] of plots){
    if(!rows.has(z))rows.set(z,new Map());
    rows.get(z).set(x,h);
  }
  let parts=0,sections=0;
  for(const [z,row] of rows){
    const start=Math.min(...row.keys()),end=Math.max(...row.keys());
    const heights=Array.from({length:end-start+1},(_,i)=>row.get(i+start)??0);
    const info=buildRow(T,group,heights,finish,(start+1)*3,z*6,upperRed,upperGold,method,layout,units,trail);
    parts+=info.parts;sections+=info.sections;
  }
  if(layout)parts+=songDetails(T,group,plots,layout.scheme,paints[finish==='auto'?'ink':finish],trail);
  const heights=[-1,0,1].map(x=>rows.get(0).get(x)??0);
  const mask=heights.reduce((m,h,i)=>h?m|(1<<i):m,0);
  return {parts,sections,units,plots,heights,mask,finish,upperRed,upperGold,method,...(layout?{layout}:{})};
}

function buildRow(T,group,heights,finish,offset,z,upperRed,upperGold,method,layout,units,trail) {
  const storeys=bayStoreys(heights);
  let parts=0,sections=0;
  const isFrame=p=>['column','beam','bracket'].includes(p.kind);
  for(const {level,frames,roofs} of storeys){
    const base=paints[finish==='auto'?'ink':finish];
    const roof=upperGold&&level>=3?paints.gold:
      finish==='auto'&&level%2===0?paints.jade:base;
    const ink=roof===base&&!(upperRed&&level>=2)?base:{
      ...base,tile:roof.tile,rib:roof.rib,edge:roof.edge,ridge:roof.ridge,
      column:upperRed&&level>=2?paints.jade.column:base.column
    };
    function place(section,run){
      const x=run.center+offset;
      section.position.set(x,(level-1)*FLOOR_HEIGHT,z);
      section.userData.span=[x-run.count*1.5+.001,x+run.count*1.5-.001];
      section.userData.level=level;
      group.add(section);
    }
    for(const run of frames){
      const unit=units.find(u=>u.y===level&&u.x*3===run.center+offset&&u.z*6===z);
      if(run.count===1&&['hip6','hip8'].includes(unit?.type)){
        const poly=polygonHall(T,Number(unit.type.slice(3)),method,ink,trail?.turn);
        poly.traverse(o=>{if(o.isMesh)parts+=o.count??1;});
        place(poly,run);continue;
      }
      const plan=portico('east',run.count,{method});
      const capped=heights.slice(run.first,run.last+1).every(h=>h===level);
      const pointed=layout&&capped&&run.count===1;
      if(!capped||pointed)plan.parts=plan.parts.filter(isFrame);
      paint(plan.parts,ink);
      const section=capped&&!pointed?porticoMesh(T,plan,'east',ink):new T.Group().add(timberMesh(T,plan.parts));
      if(pointed){
        const top=hipRoof(T,4.8,5.6,method?yingzao(method,1).rise*1.35:1.65,ink);
        top.position.y=4;section.add(top);
      }
      if(level>1){
        const floor=gallery(T,run,ink,!(heights[run.first-1]>=level-1),!(heights[run.last+1]>=level-1));
        section.add(floor);
        parts+=floor.count;
      }
      parts+=plan.parts.length;
      place(section,run);
    }
    sections+=roofs.length;
    for(const run of roofs){
      const left=heights[run.first-1]>level,right=heights[run.last+1]>level;
      if(!left&&!right)continue; // Already capped with the full frame.
      const plan=portico('east',run.count,{left:left?0:1,right:right?0:1,method});
      plan.parts=plan.parts.filter(p=>!isFrame(p));
      paint(plan.parts,ink);
      place(porticoMesh(T,plan,'east',ink),run);
      parts+=plan.parts.length;
    }
  }
  return {parts,sections};
}
