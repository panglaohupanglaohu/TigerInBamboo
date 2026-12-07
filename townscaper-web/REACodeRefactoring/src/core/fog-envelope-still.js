/** 雾的静层（先静后动）：局部有限圆盘雾的边界包络（GLSL 与 JS 同式）+ 雾片的初始布点。
 * 布点按种子确定、与时间无关；交给动层的布局（每片雾 + 圆盘参数）全部冻结。动层见 fog-envelope-motion.js。
 */
/** Local finite-disc fog fades at both boundaries; no physical volumetric claim. */
export const fogEnvelopeGLSL = `
float fogEnvelope(float r, float inner, float outer) {
  float width=max(outer-inner,0.001);
  return smoothstep(inner,outer,r)*(1.0-smoothstep(outer-width*0.2,outer,r));
}`;
export function fogEnvelope(r,inner,outer){
 if(![r,inner,outer].every(Number.isFinite)||inner<0||outer<=inner)throw new RangeError('Fog radii');
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 return smooth(inner,outer,r)*(1-smooth(outer-Math.max(outer-inner,.001)*.2,outer,r));
}

/** 906207980802252801 "new fog ... For background effects, subtlety is key."
 * REACode engine/fog.js createFogLayer 的布点：几片扁平雾片贴着水面，散在 [inner, radius] 的圆环里。
 * 返回冻结布局 { wisps, radius, top, bottom, center }；每片 { x,y,z,w,h,speed,seed,detours,wraps }。
 */
export function placeFogWisps({count=12,radius=26,inner=5,bottom=.15,top=1.35,size=13,seed=5,center=[0,0]}={}){
 if(!Number.isInteger(count)||count<1||count>256||![radius,inner,bottom,top,size,seed,...center].every(Number.isFinite)||inner<0||radius<=inner||top<=bottom||size<=0)throw new RangeError('Invalid fog wisps');
 let s=(seed*1664525+1013904223)|0;const rnd=()=>((s=(s*1664525+1013904223)|0)&0x7fffffff)/0x7fffffff;
 const wisps=Array.from({length:count},()=>{const a=rnd()*Math.PI*2,r=inner+rnd()*(radius-inner),sc=size*(.6+rnd()*.8);
  return Object.freeze({x:center[0]+Math.cos(a)*r,y:bottom+rnd()*(top-bottom),z:center[1]+Math.sin(a)*r,w:sc,h:sc*(.28+rnd()*.18),speed:.5+rnd()*.7,seed:rnd(),detours:0,wraps:0});});
 return Object.freeze({wisps:Object.freeze(wisps),radius,top,bottom,center:Object.freeze([...center])});
}

/** Read-only census of a wisp set (no simulation change). */
export function wispStats({wisps}){
 if(!Array.isArray(wisps)||!wisps.length)throw new RangeError('fog wisps');
 const ys=wisps.map(m=>m.y),ws=wisps.map(m=>m.w),hs=wisps.map(m=>m.h);
 const sum=(a)=>a.reduce((s,v)=>s+v,0);
 return{count:wisps.length,minY:Math.min(...ys),maxY:Math.max(...ys),meanY:sum(ys)/ys.length,
  meanSize:sum(ws)/ws.length,meanHeight:sum(hs)/hs.length,aspect:sum(hs)/sum(ws),
  detours:sum(wisps.map(m=>m.detours||0)),blocked:sum(wisps.map(m=>m.blocked||0)),wraps:sum(wisps.map(m=>m.wraps||0))};
}
