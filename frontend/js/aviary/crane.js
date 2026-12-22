import * as T from '../../assets/vendor/three/three.module.js';
import {batch,joint} from './model.js';

export function crane(parent){
 const root=joint(parent),body=batch(root),wings=[];
 root.name='丹顶鹤';
 const snow='#f7f5ec',ink='#242531';
 body.oval(snow,0,0,0,.143,.158,.399,-.05);
 const neck=new T.CatmullRomCurve3([[0,.02,.21],[0,.035,.38],[0,.085,.61],[0,.092,.825]].map(v=>new T.Vector3(...v)));
 body.put(new T.TubeGeometry(neck,20,.048,12),ink);
 const nape=new T.CatmullRomCurve3(neck.points.map(p=>p.clone().add(new T.Vector3(0,.031,0))));
 body.put(new T.TubeGeometry(nape,20,.031,10),snow);
 const head=joint(root,0,.092,.82),face=batch(head);
 face.oval(ink,0,0,0,.06,.064,.094);
 face.oval('#ae3028',0,.05,.005,.044,.019,.056);
 face.line('#ac9366',[0,0,.062],[0,-.014,.245],.025,.001);
 for(const s of [-1,1]){
  face.oval('#dfac54',s*.058,.013,.024,.005,.011,.011);
  face.oval('#151419',s*.062,.013,.024,.003,.007,.007);
  body.line(ink,[s*.042,-.065,-.22],[s*.055,-.082,-.87],.015,.009);
  for(let i=-1;i<=1;i++)body.line(ink,[s*.055,-.082,-.87],[s*.055+i*.021,-.09,-.99],.007,.002);
  body.oval(snow,s*.055,0,-.31,.079,.052,.179,.08,s*-.19);
  const shoulder=joint(root,s*.085,.04,.1),arm=batch(shoulder);
  const wrist=joint(shoulder,s*.58,.035,.045),hand=batch(wrist);
  arm.oval(snow,s*.29,.01,-.025,.375,.069,.171,0,-s*.1);
  hand.oval(snow,s*.134,0,-.028,.237,.042,.126,0,s*.18);
  for(let i=0;i<12;i++){
   const x=i/11;
   arm.oval(i%2?ink:'#33343b',s*(.09+.48*x),-.01+.037*x,-.16+.055*x,.049,.018,.25-.078*x,.13,s*(.28-.23*x));
   hand.oval(snow,s*(.035+.27*x),-.014,-.142+.18*x,.043,.014,.19+.061*x,.08,-s*(.09+1.44*x));
  }
  arm.finish();hand.finish();wings.push({shoulder,wrist,s});
 }
 body.finish();face.finish();
 return {k:4,root,wings,head};
}
