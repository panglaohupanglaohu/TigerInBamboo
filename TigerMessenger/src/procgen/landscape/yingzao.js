// NCL-16388_1, PDF pp.146-148. Historical cun and material fen are distinct.
export const caiWidths = Object.freeze([9,8.25,7.5,7.2,6.6,6,5.25,4.5]);
export const roofTypes = {hall:'厅堂',palace:'殿阁楼台'};
export const yingzaoCapabilities = [
  ['cai','八等材与足材','146–148',[]],
  ['dou','栌斗与柱头铺作','149–151、159–161、756、784',['cai']],
  ['spacing','补间铺作','162、164',['dou']],
  ['column','柱径取材','175–176',['cai']],
  ['roof','四架椽举折','185–187、896',[]]
].map(([key,name,pages,requires])=>({
  id:'yingzao.'+key,name,pages,domain:'building',line:'building',
  requires:requires.map(k=>'yingzao.'+k),modules:['src/procgen/landscape/yingzao.js']
}));

// One game cun = 0.03 local units. The site transform scales the whole pavilion.
export function yingzao({grade,type},count=3){
  if(!Number.isInteger(grade)||grade<1||grade>8||!Object.hasOwn(roofTypes,type))
    throw Error('请选择一至八等材及屋型');
  if(!Number.isSafeInteger(count)||count<1)throw Error('开间数无效');
  const breadth=caiWidths[grade-1],fen=breadth/15,unit=fen*.03;
  const palace=type==='palace';
  // Choose the lower end for a palace, the stated hall diameter otherwise.
  const diameter=(palace?2*15+2*6:2*15+6)*unit;
  const infill=[];
  for(let i=0;i<count;i++){
    const n=i===(count-1)/2?2:1;
    for(let j=1;j<=n;j++)infill.push(3*(i-count/2)+3*j/(n+1));
  }
  // Four rafter spans: first fold is a tenth of the total rise below the chord.
  const span=4,rise=palace?span/3:span/4*1.08;
  const mid=rise/2-rise/10;
  const lift=z=>Math.abs(z)<=1?rise-(rise-mid)*Math.abs(z):mid*(2-Math.abs(z));
  return {grade,type,breadth,thickness:fen*10,fen,full:fen*21,unit,diameter,infill,
    span,rise,mid,lift,douWidth:32*unit,douHeight:20*unit};
}

// A reduced straight eave assembly. The open seats and shoulders are real solids,
// not markings on the face of a cube. No claim of a complete historical joint.
export function lintelHeight(rule){
  return 3.675-33*rule.unit-15*rule.unit;
}
export function songFrame(parts,xs,zs,rule){
  const {unit:f,diameter,infill}=rule;
  const seat=3.675-33*f,lintel=lintelHeight(rule);
  function box(kind,x,y,z,w,h,d,color='#815442'){
    parts.push({kind,a:[x,y-h/2,z],b:[x,y+h/2,z],width:w,depth:d,color});
  }
  const stations=[...xs,...infill].sort((a,b)=>a-b);
  for(const z of zs){
    for(const x of xs){
      parts.push({kind:'column',a:[x,0,z],b:[x,lintel,z],width:diameter,round:true});
    }
    const span=xs.at(-1)-xs[0];
    box('beam',0,lintel+7.5*f,z,span+32*f,15*f,diameter);
    box('beam',0,3.75,z,span+62*f,.15,10*f);
    for(const [i,x] of stations.entries()){
      // The fixed game grid can be too narrow for high grades. Keep the two
      // end blocks seated while trimming arms at a shared bay boundary.
      const spacing=Math.min(x-(stations[i-1]??-Infinity),(stations[i+1]??Infinity)-x);
      const arm=Math.min(62,spacing/f);
      const block=(u,v,w,a,b,c,color)=>box('bracket',x+u*f,seat+v*f,z+w*f,a*f,b*f,c*f,color);
      // Square ludou: 8 + 4 + 8 fen; leave a cross slot ten fen wide.
      block(0,4,0,24,8,24);
      block(0,10,0,32,4,32,'#DAA520');
      for(const s of [-1,1])for(const t of [-1,1])block(10.5*s,16,10.5*t,11,8,11);
      block(0,19.5,0,arm,15,10,'#2E8B57');
      // Split the transverse arm at the centre so the two arms do not overlap.
      for(const s of [-1,1]){
        block(0,19.5,20.5*s,10,15,31);
        const u=(arm/2-8)*s;
        block(u,29,0,12,4,10);
        block(u,32,0,16,2,14,'#DAA520');
        for(const t of [-1,1])block(u,35,t*6,16,4,2);
      }
    }
  }
  for(const x of xs)box('beam',x,3.75,0,10*f,.15,4-10*f);
}
