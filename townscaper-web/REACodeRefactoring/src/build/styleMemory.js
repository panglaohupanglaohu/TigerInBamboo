import {harbours} from './harbourStyle.js';

export const storageKey='rea.architecture.styles.v1';
export const fields=['wall','roof','trim','slope','overhang','window','timber'];
const preset=(wall,roof,trim,slope,overhang,window,timber)=>({wall,roof,trim,slope,overhang,window,timber});
const types=[
 [/捷克城堡|山城古堡|卡尔施泰因|karlstejn/i,harbours.karlstejn.architecture],
 [/波西米亚|克鲁姆洛夫|bohemia/i,harbours.bohemia.architecture],
 [/威尼斯|venice|venezia/i,harbours.venice.architecture],
 [/阿伯丁|银城|aberdeen/i,harbours.aberdeen.architecture],
 [/爱丁堡|苏格兰|edinburgh/i,harbours.edinburgh.architecture],
 [/巴斯排屋|巴斯古城|^巴斯$|\bbath\b/i,harbours.bath.architecture],
 [/波尔图|葡萄牙|porto/i,harbours.porto.architecture],
 [/江南|徽派|水乡|白墙黛瓦|中式/,{...preset('#f5efda','#374c56','#623b31',.94,.14,'lattice',true),roofType:'jiangnan'}],
 [/北德|德国|木筋|都铎|半木|英式/,preset('#ecd6ae','#854131','#52332d',1.65,.06,'lattice',true)],
 [/地中海|希腊|爱琴海|圣托里尼/,preset('#fff5de','#467da9','#235482',.44,.045,'arch',false)],
 [/意大利|托斯卡纳|普罗旺斯/,preset('#e6af77','#bc5e3d','#3f655d',.77,.07,'arch',false)],
 [/北欧|丹麦|哥本哈根|荷兰/,preset('#e3aa54','#ae5036','#305362',1.5,.055,'tall',false)]
];
export function interpret(text,base){
 const match=types.find(([re])=>re.test(text));
 const s={...(match?.[1]||base)};
 let known=!!match;
 const rules=[
  [/白墙|粉墙/,{wall:'#f8f1e2'}],[/红砖|红墙/,{wall:'#b95c42'}],[/黄墙/,{wall:'#e5b455'}],
  [/青瓦|黛瓦|黑瓦|灰瓦/,{roof:'#384552'}],[/红瓦|红顶/,{roof:'#bc5036'}],[/蓝顶|蓝瓦/,{roof:'#296ca9'}],
  [/深檐|宽檐|大出檐/,{overhang:.12}],[/陡坡|尖顶/,{slope:1.75}],[/缓坡|低坡/,{slope:.52}],
  [/木构|木梁|木架/,{timber:true}],[/无木构|去掉木梁/,{timber:false}],
  [/拱窗|圆窗/,{window:'arch'}],[/格窗|格栅/,{window:'lattice'}],[/高窗|长窗/,{window:'tall'}]
 ];
 for(const [re,props] of rules)if(re.test(text)){Object.assign(s,props);known=true;}
 return known?s:null;
}
export const valid=s=>s&&['wall','roof','trim'].every(k=>/^#[0-9a-f]{6}$/i.test(s[k]))&&
 Number.isFinite(s.slope)&&s.slope>=.3&&s.slope<=2&&Number.isFinite(s.overhang)&&s.overhang>=.02&&s.overhang<=.14&&
 ['arch','lattice','tall','mixed'].includes(s.window)&&typeof s.timber==='boolean';
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
export const hex=values=>'#'+Array.from(values).slice(0,3).map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>hex(rgb(a).map((v,i)=>v*(1-t)+rgb(b)[i]*t));
export function paletteFor(name,s){
 if(!valid(s))throw Error('风格参数无效');
 const colors=Array.isArray(s.colors)&&s.colors.length===15&&s.colors.every(c=>/^#[0-9a-f]{6}$/i.test(c))?s.colors:harbours.nyhavn.colors.map((c,i)=>mix(s.wall,c,i===7?0:.12+(i%4)*.055));
 // Recognize water-town recipes saved before roof types were recorded.
 const architecture=!s.roofType&&s.window==='lattice'&&s.timber&&s.slope<=.75&&s.overhang>=.1?{...s,roofType:'jiangnan'}:s;
 return {name,colors,architecture,harbour:{...harbours.nyhavn.harbour,roof:s.roof,
   roofAlt:mix(s.roof,'#ffffff',.1),roofTrim:mix(s.roof,'#191510',.4),door:s.trim,
   frame:s.trim,band:mix(s.trim,s.wall,.3),paving:mix(s.wall,'#887f73',.58),pavingAlt:mix(s.wall,'#93887d',.55)}};
}
export function recall(){
 try{return JSON.parse(localStorage.getItem(storageKey)||'[]').filter(r=>r&&typeof r.name==='string'&&valid(r.s));}
 catch{return [];}
}
export function remember(name,s,reference){
 const items=recall();
 const id='style-'+Date.now()+'-'+items.length;
 localStorage.setItem(storageKey,JSON.stringify([...items,{name,s,id,features:reference}]));
 harbours[id]=paletteFor(name,s);
 return id;
}
for(const {name,s,id} of recall())if(/^style-\d+-\d+$/.test(id))harbours[id]=paletteFor(name,s);

// Colour histogram + dominant oblique edges in the upper part of the reference.
// Perspective, trees and gables can bias this estimate; expose it for correction.
export function sampleImage(data,w,h,base){
 const bins=[new Map(),new Map()],angles=new Float32Array(10);
 const light=i=>data[i]*.3+data[i+1]*.59+data[i+2]*.11;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const i=(y*w+x)*4;
   if(data[i+3]<180)continue;
   const r=data[i],g=data[i+1],b=data[i+2];
   if(y<h*.55){
     const gx=light(i+4)-light(i-4),gy=light(i+w*4)-light(i-w*4),a=Math.atan2(Math.abs(gx),Math.abs(gy))*180/Math.PI;
     if(a>=17&&a<=63&&Math.hypot(gx,gy)>55)angles[Math.floor((a-17)/5)]+=Math.hypot(gx,gy);
   }
   if(x<w*.12||x>w*.88||y<h*.1||y>h*.84)continue;
   const bin=bins[y<h*.43?0:1],key=(r>>5)*64+(g>>5)*8+(b>>5);
   const group=bin.get(key)||[0,0,0,0];
   group[0]+=r;group[1]+=g;group[2]+=b;group[3]++;bin.set(key,group);
 }
 const pick=bin=>[...bin.values()].sort((a,b)=>b[3]-a[3]).map(v=>hex(v.slice(0,3).map(n=>n/v[3])));
 const [upper,lower]=bins.map(pick);
 if(!upper.length||!lower.length)throw Error('未找到足够的不透明像素');
 const wall=lower[0],roof=upper.find(c=>c!==wall)||upper[0];
 const trim=[...upper.slice(0,6),...lower.slice(0,6)].sort((a,b)=>rgb(a).reduce((x,y)=>x+y)-rgb(b).reduce((x,y)=>x+y))[0];
 const peak=Math.max(...angles),angle=19.5+angles.indexOf(peak)*5;
 const slope=peak>1200?Math.round(Math.tan(angle*Math.PI/180)*100)/100:base.slope;
 return {...base,wall,roof,trim,slope};
}

// Nearest example in colour + slope space. Only user-approved examples train
// this lookup. Store seven numbers, never the image or its filename.
export function features(s){
 return [...rgb(s.wall),...rgb(s.roof)].map(v=>v/255).concat(s.slope/2);
}
export function nearestExample(sample,examples){
 let best=null,distance=.085;
 for(const row of [...examples].reverse()){
   if(!Array.isArray(row.features)||row.features.length!==7||!valid(row.s))continue;
   const d=Math.sqrt(sample.reduce((sum,x,i)=>sum+(x-row.features[i])**2,0)/7);
   if(d<distance){best=row;distance=d;}
 }
 return best;
}
