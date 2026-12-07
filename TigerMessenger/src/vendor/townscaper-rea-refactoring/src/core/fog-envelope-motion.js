/** 雾的动层（先静后动）：只读 fog-envelope-still.js 的冻结布局，复制出可变雾片后逐帧推进。
 * REACode engine/fog.js update(dt)：雾片被共享风场推着走、绕开岛体。纯模拟；片子是加速播放，速度是本地取值。
 * 雾片永不进入实心 World 格：这一步被挡就沿风的左/右切向绕，再不行就原地等。
 */
export function createFogDrift(layout){
 const{radius,top,bottom,center}=layout;
 const wisps=layout.wisps.map(m=>({...m}));
 function step(dt,sample,occupied=()=>false,time=0,rate=1){
  if(!Number.isFinite(dt)||dt<0||typeof sample!=='function'||typeof occupied!=='function')throw new RangeError('Invalid fog step');
  if(!Number.isFinite(rate)||rate<0||rate>2)throw new RangeError('Invalid fog rate');
  for(const m of wisps){
   const v=sample(m.x,m.y,m.z),vx=(Array.isArray(v)?v[0]:v.x)*m.speed*rate*dt,vz=(Array.isArray(v)?v[2]:v.z)*m.speed*rate*dt;
   const tries=[[vx,vz],[-vz,vx],[vz,-vx]];
   for(let k=0;k<tries.length;k++){const [ax,az]=tries[k];if(!occupied(m.x+ax,m.y,m.z+az)){m.x+=ax;m.z+=az;if(k)m.detours++;break;}if(k===tries.length-1)m.blocked=(m.blocked??0)+1;}
   const dx=m.x-center[0],dz=m.z-center[1],d=Math.hypot(dx,dz);
   if(d>radius){const k=(radius-.5)/d;m.x=center[0]-dx*k;m.z=center[1]-dz*k;m.y=bottom+((time*.03+m.seed*100)%1)*(top-bottom);m.wraps++;
    if(occupied(m.x,m.y,m.z))m.y=top;}
  }
 }
 return{wisps,step,radius,top,bottom,center};
}
