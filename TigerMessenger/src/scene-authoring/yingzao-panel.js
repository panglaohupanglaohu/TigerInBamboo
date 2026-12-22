import {caiWidths,roofTypes,yingzao,yingzaoCapabilities} from '../procgen/landscape/yingzao.js';

const grades='一二三四五六七八';
const number=n=>Number(n.toFixed(4));

export function methodInputs(change,optional=false){
 const type=document.createElement('select'),grade=document.createElement('select');
 type.setAttribute('aria-label','营造法式屋型');
 grade.setAttribute('aria-label','材等');
 if(optional)type.add(new Option('原有亭廊',''));
 for(const [id,label] of Object.entries(roofTypes))type.add(new Option('法式 · '+label,id));
 caiWidths.forEach((_,i)=>grade.add(new Option(grades[i]+'等材',String(i+1))));
 const read=()=>type.value?{type:type.value,grade:Number(grade.value)}:null;
 function set(method){
  type.value=method?.type??'';
  grade.value=String(method?.grade??6);
  grade.hidden=!method;
 }
 type.onchange=grade.onchange=()=>{const method=read();set(method);change(method);};
 set(optional?null:{type:'hall',grade:6});
 return {type,grade,read,set};
}

// Local construction capabilities; do not count as REA Worker operations.
export function yingzaoPanel(open){
 const panel=document.createElement('details');
 panel.dataset.yingzao='';
 panel.style.cssText='margin:12px 0;padding:10px 14px;border:1px solid #a68a5f77;border-left:4px solid #9c5436;border-radius:6px';
 const title=document.createElement('summary');
 title.textContent='《营造法式》大木作 · 试算材等、铺作与举折';
 title.style.cssText='cursor:pointer;font-weight:700';
 const row=document.createElement('div'),out=document.createElement('output');
 row.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0';
 out.style.cssText='display:block;white-space:pre-line;line-height:1.8;margin:8px 0';
 const {type,grade,read}=methodInputs(draw);
 const count=document.createElement('select');
 count.setAttribute('aria-label','试算开间');
 for(const n of [1,3,5,7,9,11,13])count.add(new Option(`${n} 开间`,String(n)));
 count.value='3';count.onchange=draw;
 const diagram=document.createElementNS('http://www.w3.org/2000/svg','svg');
 diagram.setAttribute('viewBox','0 0 460 154');
 diagram.style.cssText='width:100%;max-width:540px;display:block;background:#f6efda;border-radius:5px';
 diagram.setAttribute('role','img');diagram.setAttribute('aria-label','四架椽举折剖面与补间铺作位置');
 function draw(){
  const n=Number(count.value),r=yingzao(read(),n);
  const x=i=>230+390*i/(3*n);
  const shape=(name,attrs)=>{
   const e=document.createElementNS(diagram.namespaceURI,name);
   for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
   diagram.append(e);
  };
  diagram.replaceChildren();
  const points=[-2.8,-2,-1,0,1,2,2.8].map(z=>[230+z*60,90-r.lift(z)*56]);
  shape('polyline',{points:[points[1],points[3],points[5]].join(' '),stroke:'#aa7951',fill:'none','stroke-dasharray':'4 3'});
  shape('polyline',{points:points.join(' '),stroke:'#225b56',fill:'none','stroke-width':4});
  for(const [cx,cy] of points.slice(1,-1))shape('circle',{cx,cy:cy+4,r:4,fill:'#983f2b'});
  shape('path',{d:'M35 133 H425',stroke:'#896747','stroke-width':2});
  for(let j=0;j<=n;j++)shape('rect',{x:x((j-n/2)*3)-r.diameter*9,y:122,width:r.diameter*18,height:24,fill:'#983f2b'});
  for(const u of r.infill)shape('circle',{cx:x(u),cy:133,r:4,fill:'#225b56'});
  out.textContent=`材广 ${r.breadth} 寸 × 厚 ${number(r.thickness)} 寸 · 足材广 ${number(r.full)} 寸 · 每材分 ${number(r.fen)} 寸\n`+
   `柱径 ${number(r.diameter/.03)} 寸 · 方栌斗 ${number(r.douWidth/.03)} 寸见方，高 ${number(r.douHeight/.03)} 寸\n`+
   `单面柱头 ${n+1} 朵（朱） · 补间 ${r.infill.length} 朵（青）\n`+
   `剖面示意：进深 ${r.span}，举高 ${number(r.rise)}，首折下移 ${number(r.rise/10)}（场景单位）`;
 }
 row.append(type,grade,count);
 if(open){
  const tryIt=document.createElement('button');
  tryIt.type='button';tryIt.textContent='用此法式试搭';
  tryIt.onclick=()=>open(read(),tryIt);
  row.append(tryIt);
 }
 const note=document.createElement('small');
 note.textContent='试算不改木台。实景按实际连建间数重算，空台先点建一间。柱径、铺作与举折按游戏尺度简化，非古建复原。';
 const sources=document.createElement('details');
 const summary=document.createElement('summary');
 summary.textContent='查阅出处 · NCL-16388_1 扫描页';
 sources.append(summary);
 for(const cap of yingzaoCapabilities){
  const p=document.createElement('div');
  p.dataset.capability=cap.id;p.textContent=`${cap.name} · 第 ${cap.pages} 页`;
  sources.append(p);
 }
 panel.append(title,row,diagram,out,note,sources);draw();
 return panel;
}
