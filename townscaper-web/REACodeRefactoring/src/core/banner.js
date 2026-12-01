/** 958410200146497537: a catalogue of coloured banners, white emblems and
 * several cut tails. This is a local procedural vocabulary, not copied art.
 * UV v=0 is the bottom edge, matching DataTexture + the Bezier cloth UVs.
 */
export const BANNER_TAILS=['straight','swallow','fork','triple','point','step'];
export const BANNER_EMBLEMS=['none','sun','tree','tower','mountain','clover','skull','sword','trident'];
export function bannerContains(u,v,{tail='fork',notch=.45}={}) {
  if(!BANNER_TAILS.includes(tail)||!Number.isFinite(notch)||notch<.1||notch>.65)throw new RangeError('invalid banner tail');
  if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1)return false;
  if(tail==='swallow')return u<=1-notch*(1-Math.abs(v*2-1));
  if(tail==='fork'||tail==='triple') {
    if(u<=1-notch)return true;
    const t=(u-(1-notch))/notch,centres=tail==='fork'?[0,1]:[0,.5,1],half=(tail==='fork'?.22:.16)*(1-t);
    return centres.some(c=>Math.abs(v-c)<=half);
  }
  if(tail==='point')return u<=.78+.22*(1-Math.abs(v*2-1));
  if(tail==='step')return u<=.93||Math.min(4,Math.floor(v*5))%2===0;
  return true;
}
/** r418 / 926834721392340992 f0760（420² 源帧，12× 最近邻裁切）：三面团旗的**自由端是硬边直切**——
 *  薄荷旗右缘一条竖直白边从头到尾不断、下缘一条水平边直到底，没有燕尾/双叉的开口；
 *  红旗（f0760 右侧）同样。故给 `bannerTailProfile()` 一个可断言的读数：**
 *  `bottomShare` = 最后一行的实心占比、`endShare` = 最后一列的实心占比。
 *  直切尾两者都 ≈1；燕尾/叉尾的 `bottomShare` 只有两个尖角，会掉到 0.2 以下。
 */
export function bannerTailProfile(rgba,width,height){
  if(!rgba||rgba.length!==width*height*4)throw new RangeError('invalid banner rgba');
  const solid=(x,y)=>rgba[((y*width+x)*4)+3]>=128;
  let bottom=0,end=0;
  for(let x=0;x<width;x++)if(solid(x,height-1))bottom++;
  for(let y=0;y<height;y++)if(solid(width-1,y))end++;
  let opaque=0;for(let i=3;i<rgba.length;i+=4)if(rgba[i]>=128)opaque++;
  return {bottomShare:+(bottom/width).toFixed(4),endShare:+(end/height).toFixed(4),opaque,width,height};
}

function inkAt(u,v,aspect,emblem) {
  const x=(u-.28)*aspect,y=v-.5,circle=(cx,cy,r)=>Math.hypot(x-cx,y-cy)<=r;
  // 827216768783495168: local white role marks; original ornate shields remain separate.
  if(emblem==='sword')return (Math.abs(x)<.025&&y>-.22&&y<.23)||(Math.abs(x)<.09&&Math.abs(y+.10)<.025)||(y>.2&&y<.29&&Math.abs(x)<(.29-y)*.3);
  if(emblem==='trident')return (Math.abs(x)<.024&&y>-.26&&y<.22)||(Math.abs(y+.02)<.024&&Math.abs(x)<.14)||(Math.abs(Math.abs(x)-.12)<.024&&y>-.02&&y<.22);
  if(emblem==='skull'){const outer=circle(0,.06,.15)||(Math.abs(x)<.10&&y>-.18&&y<-.04);const eyes=circle(-.06,.08,.035)||circle(.06,.08,.035),nose=Math.abs(x)<.018&&y>-.015&&y<.025;return outer&&!eyes&&!nose;}
  if(emblem==='sun')return circle(0,0,.14)||Array.from({length:8},(_,i)=>i*Math.PI/4).some(a=>circle(Math.cos(a)*.205,Math.sin(a)*.205,.025));
  if(emblem==='tree')return(Math.abs(x)<.025&&y>-.24&&y<.12)||circle(-.1,.08,.10)||circle(0,.16,.115)||circle(.1,.08,.10);
  if(emblem==='tower'){const body=Math.abs(x)<.09&&y>-.24&&y<.20,top=y>.16&&y<.28&&[-.07,0,.07].some(c=>Math.abs(x-c)<.025),hole=Math.abs(x)<.022&&y>-.05&&y<.06;return(body||top)&&!hole;}
  if(emblem==='mountain')return y>-.23&&y<.25&&Math.abs(x)<(.25-y)*.6;
  if(emblem==='clover')return circle(0,.12,.1)||circle(-.1,-.06,.1)||circle(.1,-.06,.1);
  return false;
}
/* r416：958410200146497537 原尺寸 f0000/f0012 上量到的两种「旗面细节」——
 *   · 四角圈方标记：矩形旗身四角各一个小白标记，左上/右下是**圆环**、右上/左下是**实心方块**
 *     （8×8 px 于 289 px 宽的旗面 ≈ 2.8%；离缘 ≈ 一个标记宽）；
 *   · 描边只有 1–2 px 深色线（f0000 沿 x=60 的列剖面：y139 单行 (20,104,104) 即过渡到背景），
 *     早先记的「右下错位宽投影」在放大后不成立 —— 那是联系表缩放时描边与底色混色的错觉。
 * `edgeInk` 因此给成**像素宽**的描边档（默认 1 = 旧口径逐位不变），`cornerMarks` 默认关（旧档逐位不变）。
 */
export const BANNER_CORNER_MARKS=Object.freeze({inset:.18,size:.072,ringInner:.60});
/* r417 / 926834721392340992：三面团旗的**布底**各不相同，不是「一个底色 + 一枚徽记」就完事。
 * 10× 放大 f0760 的薄荷旗（52×45 px 裁切）上读到：布高约 22 px，**四周一圈白边**约 1.5 px（≈布高 6–7%），
 * 白边内侧才是一排白色纹样（中央圆形徽记 + 左右各一个小圆点）；橙旗是**靠杆一侧发亮**的竖向渐变；
 * 红旗只有纯色底 + 右上白方块（= r416 的 cornerMarks）。故这里给四种布底：
 *   plain（默认，旧档逐位不变）/ frame（白边）/ hoist（靠杆一侧亮带）/ dots（白边 + 两枚小圆点）。
 * 只改底色，不碰 `edgeInk` 与徽记，也不改旗尾形状。
 */
export const BANNER_PATTERNS=['plain','frame','hoist','dots'];
export function bakeBanner({width=128,height=64,color=[80,170,160],tail='fork',emblem='tree',notch=.45,edgeInk=1,cornerMarks=false,marks=BANNER_CORNER_MARKS,pattern='plain',frameRatio=.06,hoistWidth=.18}={}) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<32||height<16||width>512||height>256||!Array.isArray(color)||color.length!==3||color.some(c=>!Number.isInteger(c)||c<0||c>255)||!BANNER_EMBLEMS.includes(emblem))throw new RangeError('invalid banner image');
  if(!Number.isInteger(edgeInk)||edgeInk<1||edgeInk>4)throw new RangeError('edgeInk must be 1..4 px');
  if(!BANNER_PATTERNS.includes(pattern))throw new RangeError('invalid banner pattern');
  if(!Number.isFinite(frameRatio)||frameRatio<=0||frameRatio>=.25||!Number.isFinite(hoistWidth)||hoistWidth<=0||hoistWidth>=.5)throw new RangeError('invalid banner pattern metrics');
  if(!marks||!Number.isFinite(marks.inset)||marks.inset<=0||marks.inset>=.4||!Number.isFinite(marks.size)||marks.size<=.01||marks.size>=.2||!Number.isFinite(marks.ringInner)||marks.ringInner<=0||marks.ringInner>=.95)throw new RangeError('invalid corner marks');
  bannerContains(.5,.5,{tail,notch});
  const rgba=new Uint8Array(width*height*4),du=1/width,dv=1/height;let opaque=0,white=0,outline=0;
  const inside=(u,v)=>bannerContains(u,v,{tail,notch});
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const u=(x+.5)/width,v=(y+.5)/height,id=(y*width+x)*4;
    if(!inside(u,v))continue;
    let edge=false;
    for(let d=1;d<=edgeInk&&!edge;d++)edge=![[d*du,0],[-d*du,0],[0,d*dv],[0,-d*dv]].every(([a,b])=>inside(u+a,v+b));
    const ink=inkAt(u,v,width/height,emblem);
    rgba.set(edge?[30,40,48,255]:ink?[255,255,255,255]:[...color,255],id);opaque++;if(edge)outline++;else if(ink)white++;
  }
  // 布底纹样（r417）：只涂「非边墨、非徽记」的布面像素，故先按同一套 inside/inkAt 复判一遍
  let patternPx=0;
  if(pattern!=='plain'){
    const frameW=Math.max(1,Math.round(height*frameRatio));
    const bodyU=(tail==='straight'||tail==='step')?1:(1-notch);
    const dotU=[bodyU*.24,bodyU*.76],dotR=.085,aspect=width/height;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const u=(x+.5)/width,v=(y+.5)/height,i=(y*width+x)*4;
      if(!inside(u,v)||inkAt(u,v,aspect,emblem))continue;
      let edge=false;
      for(let d=1;d<=edgeInk&&!edge;d++)edge=![[d*du,0],[-d*du,0],[0,d*dv],[0,-d*dv]].every(([a,b])=>inside(u+a,v+b));
      if(edge)continue;
      let t=0;
      if(pattern==='hoist'){ t=u<hoistWidth?.5*(1-u/hoistWidth):0; }
      else {
        // frame / dots：贴边 frameW 个像素宽的白边（从 edgeInk+1 起算）
        let near=false;
        for(let d=edgeInk+1;d<=edgeInk+frameW&&!near;d++)near=![[d*du,0],[-d*du,0],[0,d*dv],[0,-d*dv]].every(([a,b])=>inside(u+a,v+b));
        if(near)t=.9;
        if(pattern==='dots'&&!near){
          for(const cu of dotU){ if(Math.hypot((u-cu)*aspect,v-.5)<=dotR){t=.95;break;} }
        }
      }
      if(t>0){rgba.set([Math.round(color[0]+(255-color[0])*t),Math.round(color[1]+(255-color[1])*t),Math.round(color[2]+(255-color[2])*t),255],i);patternPx++;}
    }
  }
  let markPx=0;
  if(cornerMarks){
    // 标记落在**矩形旗身**的四角：燕尾/尖尾的旗身在 u<=1-notch，直尾/阶梯尾到 u=1
    const bodyU=(tail==='straight'||tail==='step')?1:(1-notch),bw=bodyU*width;
    const s=Math.max(3,Math.round(height*marks.size)),insetY=Math.round(height*marks.inset),insetX=Math.max(s,Math.round(s*1.1));
    const cs=[[insetX,insetY,'ring'],[bw-insetX,insetY,'block'],[insetX,height-1-insetY,'block'],[bw-insetX,height-1-insetY,'ring']];
    for(const [cx,cy,kind] of cs)for(let oy=0;oy<s;oy++)for(let ox=0;ox<s;ox++){
      const x=Math.round(cx-s/2)+ox,y=Math.round(cy-s/2)+oy;if(x<0||y<0||x>=width||y>=height)continue;
      const px=(x+.5)/width,py=(y+.5)/height;
      const dx=(x+.5-cx)/(s/2),dy=(y+.5-cy)/(s/2),r=Math.hypot(dx,dy);
      if(kind==='ring'){if(r>1||r<marks.ringInner)continue;}else if(Math.abs(dx)>1||Math.abs(dy)>1)continue;
      if(!inside(px,py))continue;
      rgba.set([255,255,255,255],(y*width+x)*4);markPx++;
    }
  }
  return{width,height,rgba,opaque,white,outline,marks:markPx,tail,emblem,notch,edgeInk,cornerMarks:!!cornerMarks,pattern,patternPx};
}

/* 第 53 批（G5）：827216768783495168（原文 And another one；三队各举一面浅蓝底大旗，白徽记 骷髅/剑/三叉戟）。
 * REACode/src/squadbanner.js 的两件「共用一份」：
 *   · 三格徽记图集：徽记只画一次，旗面/盾面都按格号取（旗面墨量 = 图集那一格的墨量）；
 *   · 军色 → 角色色：一队一个色相，身体/盾/头盔/旗底按同一套明度/饱和度偏移派生（队内色差恒 0）。
 *   · 旗面公告板偏航夹在 ±40°（投影宽最少 cos40°）。
 * 金饰盾纹、竖旗横杆与 Battle 里的实际替换尚未做（Battle 仍是 Bezier 飘带旗 + 单色盾）。 */
export const SQUAD_EMBLEMS=Object.freeze(['skull','sword','trident']);
export function bakeEmblemAtlas({cell=48,emblems=SQUAD_EMBLEMS}={}){
 if(!Number.isInteger(cell)||cell<16||cell>256)throw new RangeError('invalid atlas cell');
 const width=cell*emblems.length,height=cell,rgba=new Uint8Array(width*height*4),ink=new Array(emblems.length).fill(0);
 emblems.forEach((e,k)=>{if(!BANNER_EMBLEMS.includes(e))throw new RangeError('unknown emblem');
  for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){const u=.28+((x+.5)/cell-.5),v=(y+.5)/cell;if(inkAt(u,v,1,e)){const i=(y*width+k*cell+x)*4;rgba.set([255,255,255,255],i);ink[k]++;}}});
 return{width,height,cell,rgba,emblems:[...emblems],ink:ink.map(n=>n/(cell*cell)),uv:(k)=>({u0:k/emblems.length,u1:(k+1)/emblems.length,v0:0,v1:1})};
}
export const SQUAD_ROLES=Object.freeze({body:{dl:-.16,s:.34},shield:{dl:.04,s:.52},helmet:{dl:.30,s:.16},field:{dl:.26,s:.46}});
export function hslToRgb(h,s,l){const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));};return[f(0),f(8),f(4)];}
export function squadRolePalette(hue){if(!Number.isFinite(hue))throw new RangeError('invalid hue');const h=((hue%360)+360)%360;return Object.fromEntries(Object.entries(SQUAD_ROLES).map(([k,r])=>[k,hslToRgb(h,r.s,.5+r.dl)]));}
export function bannerBillboardYaw(yawDeg,clampDeg=40){if(!Number.isFinite(yawDeg))throw new RangeError('invalid yaw');const y=Math.max(-clampDeg,Math.min(clampDeg,yawDeg));return{yaw:y,clamped:y!==yawDeg,widthRatio:Math.cos(y*Math.PI/180)};}
