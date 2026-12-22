// Uniform linear scale shared by the surface models and the tactical rigs.
export const riderScale=2/3;
export const itinerary=['old-port','citadel','bookshop'];
export const objectives=['旧港湾 · 沿海侦巡','高山圣城 · 回援','书店镇 · 和解'];
export function routeMeter(host){
 const strip=document.createElement('div'),meter=document.createElement('progress'),text=document.createElement('span');
 strip.style.cssText='font:12px/1.7 system-ui;color:#d2e7e2;white-space:normal';
 meter.style.cssText='width:100%;height:5px;display:block;accent-color:#ffc350;margin:4px 0';
 const map=document.createElement('div'),canvas=document.createElement('canvas'),marker=document.createElement('span');
 map.title='本段路线 · 金点为领骑，棕色为障碍，绿带为检查过的队形范围';
 map.style.cssText='position:relative;margin:4px auto;width:min(330px,72vw)';
 canvas.width=480;canvas.height=96;canvas.style.cssText='width:100%;display:block;border-radius:5px';
 marker.style.cssText='position:absolute;top:50%;transform:translate(-50%,-50%);background:#ffb931;border:1px solid #fff;border-radius:50%;width:8px;height:8px';
 map.append(canvas,marker);
 let last;
 strip.append(text,map,meter);host.append(strip);
 return (course,distance,reverse=false)=>{
  if(last!==course){drawTrack(canvas,course);last=course;}
  marker.style.left=100*(distance+30)/(course.run+60)+'%';
  meter.max=course.run;
  meter.value=distance;
  const label=(reverse?'折返':'奔袭')+' · '+'人字阵'+'　'+Math.floor(reverse?course.run-distance:distance)+' / '+course.run+' 米';
  if(text.textContent!==label)text.textContent=label;
 };
}
// Local strip map, projected with the same surface sampler as the formation.
// Amber denotes occupied space, not a claim that unmarked water is navigable.
function drawTrack(canvas,course){
 const ctx=canvas.getContext('2d'),scale=canvas.width/(course.run+60);
 const mid=canvas.height/2;
 ctx.fillStyle='#174551';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#ad8051';
 for(let x=0;x<canvas.width;x+=4)for(let y=0;y<canvas.height;y+=4){
  if(course.blocked?.(course((y-mid)/scale,x/scale-30)))ctx.fillRect(x,y,4,4);
 }
 ctx.fillStyle='#7adfc42a';
 for(let x=0;x<canvas.width;x++){
  const z=Math.max(0,Math.min(course.run,x/scale-30));
  const half=Math.max(1,(course.wingAt?.(z)??20)*scale);
  ctx.fillRect(x,mid-half,1,half*2);
 }
 ctx.strokeStyle='#a5e6d6';ctx.setLineDash([6,4]);ctx.beginPath();
 ctx.moveTo(30*scale,mid);ctx.lineTo(canvas.width-30*scale,mid);ctx.stroke();
 const marks=course.stops?.map(stop=>(30+stop.at)*scale)??[30*scale,canvas.width-30*scale];
 for(const x of marks){
  ctx.fillStyle='#f7edc1';ctx.fillRect(x-2,mid-5,4,10);
 }
}
