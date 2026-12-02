/** 911913981731885056: "Saving island snapshots to 64² textures and then
 * crisping them back up with some shader magic". Actual shared geometry can
 * be captured once; the exact original channel encoding/shader is unknown.
 * 978211952504852480: fwidth gives the alpha threshold a screen-pixel AA width.
 */
import * as THREE from 'three';

export function createIslandSnapshot(renderer, {size=64}={}) {
  if(!Number.isInteger(size)||size<8||size>256)throw new RangeError('snapshot size must be 8..256');
  const target=new THREE.WebGLRenderTarget(size,size,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:true});
  target.texture.generateMipmaps=false;
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,1000);
  let disposed=false;
  return {
    target, camera,
    capture(scene,{center=new THREE.Vector3(),half=8,height=40,hide=[]}={}) {
      if(disposed)throw new Error('snapshot disposed');
      if(![center.x,center.y,center.z,half,height].every(Number.isFinite)||half<=0||height<=0||half>1e5||height>900)throw new RangeError('invalid capture bounds');
      const state={target:renderer.getRenderTarget(),face:renderer.getActiveCubeFace(),mip:renderer.getActiveMipmapLevel(),viewport:renderer.getViewport(new THREE.Vector4()),scissor:renderer.getScissor(new THREE.Vector4()),scissorTest:renderer.getScissorTest(),clear:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),autoClear:renderer.autoClear,xr:renderer.xr.enabled,background:scene.background};
      const hidden=[...new Set(hide.filter(Boolean))].map(o=>[o,o.visible]);
      try {
        for(const [o]of hidden)o.visible=false;
        scene.background=null;renderer.xr.enabled=false;renderer.autoClear=true;
        camera.left=-half;camera.right=half;camera.top=half;camera.bottom=-half;
        camera.position.set(center.x,center.y+height,center.z);camera.up.set(0,0,-1);camera.lookAt(center.x,center.y,center.z);camera.updateProjectionMatrix();
        renderer.setRenderTarget(target);renderer.setViewport(0,0,size,size);renderer.setScissorTest(false);renderer.setClearColor(0,0);renderer.clear();renderer.render(scene,camera);
        const pixels=new Uint8Array(size*size*4);renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
        return {texture:target.texture,pixels,size};
      } finally {
        renderer.setRenderTarget(state.target,state.face,state.mip);renderer.setViewport(state.viewport);renderer.setScissor(state.scissor);renderer.setScissorTest(state.scissorTest);renderer.setClearColor(state.clear,state.alpha);renderer.autoClear=state.autoClear;renderer.xr.enabled=state.xr;scene.background=state.background;
        for(const [o,visible]of hidden)o.visible=visible;
      }
    },
    dispose(){if(!disposed){target.dispose();disposed=true;}}
  };
}

/** Linear-filtered capture holds RGB over transparent black (premultiplied).
 * Unpremultiply before straight-alpha blending to avoid a dark coastal fringe.
 * The threshold changes the silhouette: not a recovery of lost 64² detail.
 *
 * layers (r414): 911913981731885056 f0006–f0008 的「白体 → 细黑外缘 → 亮浅外缘 → 外部淡雾」
 * 三层结构。宽度按原始 alpha（未 crisp）分带，所以在 64² 上恒为一条贴边细线，放大后不会变粗。
 *
 * edgeWidth (r415): f0006 的黑边是**粗描边档**（约 3–4 px，不随放大变细），r414 的定宽带只能出细线。
 * 因为双线性放大的 alpha 每纹素正好走 1.0，`|raw-0.5|` 就等于「离边多少纹素」—— 用它在 alpha 空间
 * 取同心带即可把描边定成**整数纹素**宽：`edgeWidth` = 黑线半宽（纹素），r415 默认 0（旧档逐位不变）。
 */
export function snapshotMaterial(texture,{crisp=true,layers=false,edgeWidth=0,rimWidth=.34,haloWidth=.28}={}) {
  if(!Number.isFinite(edgeWidth)||edgeWidth<0||edgeWidth>.48)throw new RangeError('edgeWidth must be 0..0.48 (half-width in texels)');
  if(!Number.isFinite(rimWidth)||rimWidth<=0||!Number.isFinite(haloWidth)||haloWidth<=0)throw new RangeError('invalid rim/halo width');
  return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,
    uniforms:{map:{value:texture},crisp:{value:crisp?1:0},layers:{value:layers?1:0},edgeWidth:{value:edgeWidth},rimWidth:{value:rimWidth},haloWidth:{value:haloWidth}},
    vertexShader:'varying vec2 uvSnapshot;void main(){uvSnapshot=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform sampler2D map;uniform float crisp;uniform float layers;uniform float edgeWidth;uniform float rimWidth;uniform float haloWidth;varying vec2 uvSnapshot;
void main(){vec4 p=texture2D(map,uvSnapshot);float raw=p.a;float w=max(fwidth(raw)*.75,1./255.);
float a=mix(raw,smoothstep(.5-w,.5+w,raw),crisp);vec3 rgb=p.a>1e-5?p.rgb/p.a:vec3(0.);
if(layers>.5){
 float dark;float rim;float halo;
 if(edgeWidth>1e-4){
  float d=abs(raw-.5);float ew=edgeWidth;float rem=max(.5-ew,.001);
  float tot=max(rimWidth+haloWidth,.001);float k=min(1.,rem/tot);
  float rw=max(rimWidth*k,.004);float hw=max(haloWidth*k,.004);
  dark=1.-smoothstep(ew-.02,ew+.02,d);
  rim=smoothstep(ew-.02,ew+.02,d)*(1.-smoothstep(ew+rw-.02,ew+rw+.02,d));
  halo=smoothstep(ew+rw-.02,ew+rw+.02,d)*(1.-smoothstep(ew+rw+hw-.02,ew+rw+hw+.02,d));
 }else{
  dark=smoothstep(.40,.48,raw)*(1.-smoothstep(.56,.64,raw));
  rim=smoothstep(.14,.22,raw)*(1.-smoothstep(.34,.42,raw));
  halo=smoothstep(.02,.07,raw)*(1.-smoothstep(.11,.16,raw));
 }
 rgb=mix(vec3(.94,.94,.92),rgb,.22);
 rgb=mix(rgb,vec3(.06,.06,.07),clamp(dark*1.6,0.,1.));
 rgb=mix(rgb,vec3(.98,.99,1.),clamp(rim*1.4,0.,1.));
 rgb=mix(rgb,vec3(.80,.90,.88),clamp(halo,0.,1.));
 a=max(a,max(rim*.92,halo*.22));
 if(edgeWidth>1e-4)a=max(a,dark);
}
gl_FragColor=vec4(rgb,a);
#include <colorspace_fragment>
}`});
}

/** 911913981731885056 f0002 原尺寸（536×422）量到的**黑菱形底板**：
 *  五个贴片各自垫一块旋转 45° 的纯黑菱形，贴片本体只占底板的一部分 ——
 *  沿过中心的行剖面：底板宽 141 px、黑边（贴片外）每侧 16 px ⇒ 贴片 109 px、底板/贴片 = 1.29。
 *  `inset` = 贴片外黑边的宽度占**底板**边长的比例（16/141 = .113），所以底板边长 = 贴片边长/(1-2·inset)。
 *  这不是描边（r415 的 `edgeWidth` 是**贴图内**的着色带），而是独立的几何层：贴片整块盖在黑菱形上。
 */
export const SNAPSHOT_PLATE=Object.freeze({inset:.113,color:0x05070a});
export function snapshotPlateGeometry(size,{inset=SNAPSHOT_PLATE.inset}={}) {
  if(!Number.isFinite(size)||size<=0)throw new RangeError('plate size must be > 0');
  if(!Number.isFinite(inset)||inset<=0||inset>=.45)throw new RangeError('plate inset must be (0,.45)');
  const scale=1/(1-2*inset);
  return {size,inset,scale,side:size*scale,halfDiag:size*scale/Math.SQRT2};
}
export function createSnapshotPlate({size=1,inset=SNAPSHOT_PLATE.inset,color=SNAPSHOT_PLATE.color,opacity=1}={}) {
  const g=snapshotPlateGeometry(size,{inset});
  const geo=new THREE.PlaneGeometry(g.side,g.side,1,1).rotateZ(Math.PI/4);
  const mat=new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthTest:false,depthWrite:false});
  const mesh=new THREE.Mesh(geo,mat);mesh.renderOrder=-1;mesh.userData.plate=g;
  return mesh;
}

/** CPU twin of the `edgeWidth` concentric-band branch (same edges as the shader).
 * 与 r414 的 `snapshotLayerFields` 同一套口径：三个场互斥，黑线是以边为中心的同心环，
 * 半宽 = `edgeWidth` 纹素 ⇒ 全宽 = 2·edgeWidth 纹素（64² 贴图在 256² 显示上 1 纹素 = 4 px）。
 */
export function snapshotEdgeFields(alpha,size,{edgeWidth=.5,rimWidth=.34,haloWidth=.28}={}){
  if(!alpha||alpha.length!==size*size)throw new RangeError('invalid alpha plane');
  if(!(edgeWidth>0)||edgeWidth>=.5)throw new RangeError('edgeWidth must be (0,.5)');
  if(!(rimWidth>0)||!(haloWidth>0))throw new RangeError('invalid rim/halo width');
  const out={body:new Float32Array(size*size),dark:new Float32Array(size*size),rim:new Float32Array(size*size),halo:new Float32Array(size*size)};
  // alpha 只跨 1 纹素（0→1），所以 |raw-.5| ∈ [0,.5]：三条带必须挤在 0.5 以内，按剩余空间等比缩放
  const rem=Math.max(.5-edgeWidth,.001),k=Math.min(1,rem/(rimWidth+haloWidth));
  const rw=Math.max(rimWidth*k,.004),hw=Math.max(haloWidth*k,.004);
  const e0=edgeWidth,e1=edgeWidth+rw,e2=edgeWidth+rw+hw;
  for(let i=0;i<alpha.length;i++){
    const v=alpha[i],d=Math.abs(v-.5);
    out.body[i]=smooth(.5,.5,v);
    out.dark[i]=1-smooth(e0-.02,e0+.02,d);
    out.rim[i]=smooth(e0-.02,e0+.02,d)*(1-smooth(e1-.02,e1+.02,d));
    out.halo[i]=smooth(e1-.02,e1+.02,d)*(1-smooth(e2-.02,e2+.02,d));
  }
  return out;
}

/** 911913981731885056 f0000 的假彩色编码场：低 → 蓝、中 → 品红、高 → 红、最高（建筑体量）→ 橙。
 * 片中没有任何图例，通道语义不可反推，故这里只用**高度**一条通道，配色按画面顺序复刻，不主张原作含义。
 */
export function snapshotFalseColorMaterial({min=0,max=30}={}) {
  if(!Number.isFinite(min)||!Number.isFinite(max)||max<=min)throw new RangeError('invalid false-color range');
  return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{lo:{value:min},hi:{value:max}},
    vertexShader:'varying float vY;void main(){vY=(modelMatrix*vec4(position,1.0)).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform float lo;uniform float hi;varying float vY;
void main(){
 float t=clamp((vY-lo)/(hi-lo),0.,1.);
 vec3 c=mix(vec3(.10,.18,.82),vec3(.78,.06,.62),smoothstep(0.,.42,t));
 c=mix(c,vec3(.92,.13,.10),smoothstep(.36,.68,t));
 c=mix(c,vec3(1.,.55,.12),smoothstep(.62,.88,t));
 c=mix(c,vec3(1.,.84,.30),smoothstep(.85,1.,t));
 gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`});
}

/** 911913981731885056 f0008 的「整块贴片外的模糊光圈」—— r414 只做出贴边细带，因为单遍 fragment
 * 拿不到「贴片外」的邻域（64² 里阈值 0.5 之外全是硬 0/1，且贴图边界外没有数据）。
 * 这里按 r414 自己写的第二条路走：**先在 CPU 上对 alpha 场做一次可分离 box-blur（clamp 边界），
 * 再把模糊场单独贴成一张大一圈的发光层**。blur 是「先模糊后叠」，不是给描边加宽，所以光圈会真的
 * 溢出到实心轮廓外（截图上能量在轮廓外可量）。
 */
export function blurAlphaField(alpha,size,{radius=3,passes=2}={}){
  if(!alpha||alpha.length!==size*size)throw new RangeError('invalid alpha plane');
  if(!Number.isInteger(radius)||radius<1||radius>size/2)throw new RangeError('blur radius must be an integer in 1..size/2');
  if(!Number.isInteger(passes)||passes<1||passes>4)throw new RangeError('blur passes must be an integer in 1..4');
  let src=Float32Array.from(alpha);const dst=new Float32Array(size*size);
  for(let p=0;p<passes;p++){
    blurRow(src,dst,size,radius);blurCol(dst,src,size,radius);
  }
  return src;
}
function blurRow(src,dst,size,r){
  const inv=1/(2*r+1);
  for(let y=0;y<size;y++){
    const off=y*size;let sum=0;
    for(let k=-r;k<=r;k++)sum+=src[off+Math.min(size-1,Math.max(0,k))];
    for(let x=0;x<size;x++){
      dst[off+x]=sum*inv;
      sum+=src[off+Math.min(size-1,x+r+1)]-src[off+Math.max(0,x-r)];
    }
  }
}
function blurCol(src,dst,size,r){
  const inv=1/(2*r+1);
  for(let x=0;x<size;x++){
    let sum=0;
    for(let k=-r;k<=r;k++)sum+=src[Math.min(size-1,Math.max(0,k))*size+x];
    for(let y=0;y<size;y++){
      dst[y*size+x]=sum*inv;
      sum+=src[Math.min(size-1,y+r+1)*size+x]-src[Math.max(0,y-r)*size+x];
    }
  }
}

/** 911913981731885056 f0008 的「光圈边缘颗粒感」—— r415 的 box-blur 外晕是**光滑渐变**，
 * 片内那圈雾在 5 px 带上逐像素跳动：44 条剖面（f0008 原尺寸 536×422）外带亮度均值 156–169、
 * 逐像素残差 σ≈45、相邻像素平均 |Δ| **15.5**（同样的 5 px 平滑斜坡只该有 ≈7）⇒ 有真颗粒。
 * 这里在**模糊场**上叠一层确定性哈希噪声（只动贴片外的部分，实心轮廓内保持 1 不动），
 * 颗粒幅度按 `grain` 给（0 = r415 逐位不变），`cell` 是噪声格边长（片内是 1 px 级）。
 */
export function haloGrainField(field,size,{grain=.35,seed=911913,cell=1,mask=null,band=0,blotch=0}={}){
  if(!field||field.length!==size*size)throw new RangeError('invalid field plane');
  if(mask!==null&&(!mask||mask.length!==size*size))throw new RangeError('invalid solid mask');
  if(!Number.isFinite(grain)||grain<0||grain>1)throw new RangeError('grain must be 0..1');
  if(!Number.isInteger(cell)||cell<1||cell>8)throw new RangeError('grain cell must be an integer in 1..8');
  if(!Number.isInteger(seed)||seed<0)throw new RangeError('grain seed must be a non-negative integer');
  if(!Number.isInteger(band)||band<0||band>8)throw new RangeError('grain band must be an integer texel count in 0..8');
  if(!Number.isFinite(blotch)||blotch<0||blotch>1)throw new RangeError('grain blotch must be 0..1');
  const out=Float32Array.from(field);
  if(grain===0)return out;
  const h=(x,y)=>{let n=(x*374761393+y*668265263+seed*2246822519)>>>0;n=(n^(n>>>13))*1274126177>>>0;return((n^(n>>>16))>>>0)/4294967295;};
  // 实心轮廓从哪张场判：有 mask 用 mask，否则退回模糊场自己（边界那一圈会漏，正式调用一律传 alpha）
  const solid=i=>(mask?mask[i]>=.5:field[i]>=.5);
  // r418：片内颗粒只长在**贴片边缘的环带**里（f0008 原尺寸：5 px 雾带上逐像素跳，雾带更外侧
  // 立刻回到平滑渐变），所以先按「离实心轮廓几个纹素」做一次外扩 BFS，band 之外的像素一律不动。
  let dist=null;
  if(band>0){
    dist=new Int16Array(size*size).fill(-1);
    let frontier=[];
    for(let i=0;i<dist.length;i++)if(solid(i)){dist[i]=0;frontier.push(i);}
    for(let d=1;d<=band&&frontier.length;d++){
      const next=[];
      for(const i of frontier){
        const x=i%size,y=(i/size)|0;
        if(x>0&&dist[i-1]<0){dist[i-1]=d;next.push(i-1);}
        if(x<size-1&&dist[i+1]<0){dist[i+1]=d;next.push(i+1);}
        if(y>0&&dist[i-size]<0){dist[i-size]=d;next.push(i-size);}
        if(y<size-1&&dist[i+size]<0){dist[i+size]=d;next.push(i+size);}
      }
      frontier=next;
    }
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x;
    if(field[i]>=.5||solid(i))continue;
    if(dist&&(dist[i]<0||dist[i]>band))continue;
    let n=h(Math.floor(x/cell),Math.floor(y/cell));
    // blotch>0：片内是**离散圆点**（点与点之间是干净的雾），不是处处抖。按粗格再抽一次签：
    // 抽不中的格**保持平滑场不动**（不是抖成 0.5），抽中的格按第三张签取亮/暗满幅 ⇒
    // 点数变少、单点幅度不变，这才是「一粒一粒」而不是「整体磨砂」。
    if(blotch>0){
      const g=h(Math.floor(x/cell)+7919,Math.floor(y/cell)+104729);
      if(g>=blotch)continue;
      n=h(Math.floor(x/cell)+31,Math.floor(y/cell)+17)>=.5?1:0;
    }
    out[i]=Math.max(0,Math.min(1,field[i]*(1+grain*(2*n-1))));
  }
  return out;
}

/** r418 读数：环带遮罩到底动了哪一片。返回 {changed, inBand, outBand, dist, peak} ——
 * `changed` 是相对 `field` 真的变了的像素数，`outBand` 必须是 0（band 外不许动）。 */
export function haloGrainBandStats(field,grained,size,{band=0,mask=null,blotch=0}={}){
  if(!field||field.length!==size*size||!grained||grained.length!==size*size)throw new RangeError('invalid planes');
  const solid=i=>(mask?mask[i]>=.5:field[i]>=.5);
  let changed=0,inBand=0,outBand=0,peak=0;
  if(band>0){
    const dist=new Int16Array(size*size).fill(-1);let frontier=[];
    for(let i=0;i<dist.length;i++)if(solid(i)){dist[i]=0;frontier.push(i);}
    for(let d=1;d<=band&&frontier.length;d++){
      const next=[];
      for(const i of frontier){
        const x=i%size,y=(i/size)|0;
        if(x>0&&dist[i-1]<0){dist[i-1]=d;next.push(i-1);}
        if(x<size-1&&dist[i+1]<0){dist[i+1]=d;next.push(i+1);}
        if(y>0&&dist[i-size]<0){dist[i-size]=d;next.push(i-size);}
        if(y<size-1&&dist[i+size]<0){dist[i+size]=d;next.push(i+size);}
      }
      frontier=next;
    }
    for(let i=0;i<field.length;i++){
      const d=Math.abs(grained[i]-field[i]);
      if(d>1e-7){
        changed++;peak=Math.max(peak,d);
        if(dist[i]>0&&dist[i]<=band)inBand++;else outBand++;
      }
    }
  }else{
    for(let i=0;i<field.length;i++){const d=Math.abs(grained[i]-field[i]);if(d>1e-7){changed++;peak=Math.max(peak,d);}}
    inBand=changed;
  }
  return {changed,inBand,outBand,peak:+peak.toFixed(4),band,blotch};
}

/** 颗粒度读数（CPU 孪生）：先 3×3 均值把「结构」去掉，剩下的残差就是颗粒。
 * `lag1` = 相邻像素平均差（平滑渐变这一项应 ≈ 逐像素斜坡斜率），`energy` 只统计贴片外。
 */
export function haloGrainStats(field,grained,size,{solid=.5}={}){
  if(!field||field.length!==size*size||!grained||grained.length!==size*size)throw new RangeError('invalid planes');
  let n=0,sum=0,sum2=0,lag=0,energy=0;
  const at=(x,y)=>grained[Math.min(size-1,Math.max(0,y))*size+Math.min(size-1,Math.max(0,x))];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x;
    if(field[i]>=solid||grained[i]<=1e-4)continue;
    let m=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)m+=at(x+dx,y+dy);
    m/=9;
    const d=grained[i]-m;n++;sum+=d;sum2+=d*d;energy+=grained[i];
    if(x+1<size&&field[i+1]<solid)lag+=Math.abs(grained[i+1]-grained[i]);
  }
  const mean=n?sum/n:0;
  return {pixels:n,residualSigma:n?Math.sqrt(Math.max(0,sum2/n-mean*mean)):0,lag1:n?lag/n:0,energy};
}

/** 把一维场贴成一张白 RGB / 场当 alpha 的纹理，供发光层采样（不需要 2D canvas，node 侧也能建）。 */
export function snapshotFieldTexture(field,size){
  if(!field||field.length!==size*size)throw new RangeError('invalid field plane');
  const data=new Uint8Array(size*size*4);
  for(let i=0;i<field.length;i++){const v=Math.max(0,Math.min(1,field[i]));data[i*4]=data[i*4+1]=data[i*4+2]=255;data[i*4+3]=Math.round(v*255);}
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  return texture;
}

/** r419：片内那圈颗粒**不是亮的**——911913981731885056 f0006 原尺寸（568×448）看得很清楚：
 * 黑描边外侧 2–8 px 处散着一粒粒**近黑的小圆点**（直径 3–5 px、间距 8–12 px，独立不相连），
 * 压在雾上而不是加在雾上。加色层（r415/r418 的 glow）只能把雾变亮，降到 0 也只是「不发光」，
 * 永远画不出比底图更暗的点 ⇒ 需要一层**减色**（乘法混合：dst·src，点处 src<1 其余 =1）。
 * 这里只产出**场**（点处 `1-strength`、其余 1.0），band 外与实心内一律 1.0（乘法下等于不动）。
 */
export function haloDarkDotField(size,{dots=.28,seed=911913,dot=2,band=3,strength=.65,mask=null,field=null}={}){
  if(!Number.isInteger(size)||size<8)throw new RangeError('invalid size');
  if(!Number.isFinite(dots)||dots<=0||dots>1)throw new RangeError('dots must be 0..1');
  if(!Number.isInteger(dot)||dot<1||dot>6)throw new RangeError('dot must be an integer texel count in 1..6');
  if(!Number.isInteger(band)||band<1||band>10)throw new RangeError('band must be an integer texel count in 1..10');
  if(!Number.isFinite(strength)||strength<0||strength>1)throw new RangeError('strength must be 0..1');
  if(mask!==null&&(!mask||mask.length!==size*size))throw new RangeError('invalid solid mask');
  const out=new Float32Array(size*size).fill(1);
  if(strength===0)return out;
  const solid=i=>(mask?mask[i]>=.5:(field?field[i]>=.5:false));
  // 环带：离实心轮廓 1..band 个纹素（点要**离开轮廓**，落在描边外）
  const dist=new Int16Array(size*size).fill(-1);let frontier=[];
  for(let i=0;i<dist.length;i++)if(solid(i)){dist[i]=0;frontier.push(i);}
  for(let d=1;d<=band&&frontier.length;d++){
    const next=[];
    for(const i of frontier){
      const x=i%size,y=(i/size)|0;
      if(x>0&&dist[i-1]<0){dist[i-1]=d;next.push(i-1);}
      if(x<size-1&&dist[i+1]<0){dist[i+1]=d;next.push(i+1);}
      if(y>0&&dist[i-size]<0){dist[i-size]=d;next.push(i-size);}
      if(y<size-1&&dist[i+size]<0){dist[i+size]=d;next.push(i+size);}
    }
    frontier=next;
  }
  const h=(x,y)=>{let n=(x*374761393+y*668265263+seed*2246822519)>>>0;n=(n^(n>>>13))*1274126177>>>0;return((n^(n>>>16))>>>0)/4294967295;};
  // 点按 dot×dot 的格抽签（一格里整格压暗 ⇒ 是「一粒」不是逐像素噪声）
  let picked=0;
  for(let gy=0;gy*dot<size;gy++)for(let gx=0;gx*dot<size;gx++){
    if(h(gx+53,gy+97)>=dots)continue;
    // 只在格心**贴到环带**时才落点（否则点会长在雾里/离岛太远）
    const cx=gx*dot+(dot>>1),cy=gy*dot+(dot>>1),ci=cy*size+cx;
    if(dist[ci]<1||dist[ci]>band)continue;
    picked++;
    for(let y=gy*dot;y<Math.min(size,(gy+1)*dot);y++)for(let x=gx*dot;x<Math.min(size,(gx+1)*dot);x++){
      const i=y*size+x;
      if(dist[i]>=1&&dist[i]<=band)out[i]=1-strength;
    }
  }
  return out;
}

/** f0006 原帧实测（TigerMessenger 学习工坊补完，2026-12-02）：536×422 原帧阈值 lum<60 连通域，
 * 5 岛（2 岛被裁）11 粒独立暗点 = 下限（贴着描边的点会并入描边），岛宽≈110 px：
 * 点径≈5 px（岛宽 4.5% ⇒ 64² 下 2 纹素格）、点心离描边 5–12 px（均 8 px ⇒ band 3）、
 * 点内亮度 25 / 海面 140 ⇒ 乘数 .18 ⇒ strength .82；dots .025 ⇒ R14 实心块平均 3.0 粒/岛（60 种子）。 */
export const DARK_DOTS_F0006=Object.freeze({dots:.025,dot:2,band:3,strength:.82});

/** 减色层材质：乘法混合（dst·src）。场里 1.0 的地方乘 1 = 原样，点处乘 `1-strength` ⇒ 变暗。 */
export function snapshotDarkDotMaterial(texture,{strength=.65}={}){
  if(!Number.isFinite(strength)||strength<0||strength>1)throw new RangeError('strength must be 0..1');
  const m=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.MultiplyBlending,
    uniforms:{map:{value:texture}},
    vertexShader:'varying vec2 uvSnapshot;void main(){uvSnapshot=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform sampler2D map;varying vec2 uvSnapshot;
void main(){float k=texture2D(map,uvSnapshot).a;gl_FragColor=vec4(k,k,k,1.0);
#include <colorspace_fragment>
}`});
  m.userData.darkDot=true;
  return m;
}

/** 减色层读数：点有多少粒、点内平均乘数、点外是否严格不动（乘法下 1.0）。
 * `outsideChanged` 必须是 0 —— 这是「只有点在变暗」的可断言形式。 */
export function haloDarkDotStats(field,{strength=.65}={}){
  if(!field||!field.length)throw new RangeError('invalid field plane');
  let dots=0,inside=0,sum=0,outsideChanged=0,minV=1;
  for(let i=0;i<field.length;i++){
    const v=field[i];
    if(v<1-1e-6){inside++;sum+=v;if(v<minV)minV=v;}
    else if(Math.abs(v-1)>1e-6)outsideChanged++;
  }
  // 连成片的点按 4 邻接数粒
  const n=Math.round(Math.sqrt(field.length)),seen=new Uint8Array(field.length);
  for(let i=0;i<field.length;i++){
    if(seen[i]||field[i]>=1-1e-6)continue;
    dots++;const st=[i];seen[i]=1;
    while(st.length){
      const c=st.pop(),x=c%n,y=(c/n)|0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=n||ny>=n)continue;
        const j=ny*n+nx;if(seen[j]||field[j]>=1-1e-6)continue;seen[j]=1;st.push(j);
      }
    }
  }
  return {dots,dotPixels:inside,meanMul:inside?+(sum/inside).toFixed(3):1,minMul:+minV.toFixed(3),outsideChanged,strength};
}

/** 外发光层材质：加色混合，`gain` 用来对齐片内那圈淡雾的强度。贴片本体盖在它上面。 */
export function snapshotGlowMaterial(texture,{color='#cfe3ef',gain=1}={}){
  if(!Number.isFinite(gain)||gain<0||gain>8)throw new RangeError('gain must be 0..8');
  const c=new THREE.Color(color);
  return new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{map:{value:texture},glowColor:{value:new THREE.Vector3(c.r,c.g,c.b)},gain:{value:gain}},
    vertexShader:'varying vec2 uvSnapshot;void main(){uvSnapshot=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform sampler2D map;uniform vec3 glowColor;uniform float gain;varying vec2 uvSnapshot;
void main(){float g=texture2D(map,uvSnapshot).a*gain;if(g<=1e-4)discard;gl_FragColor=vec4(glowColor*g,g*.85);
#include <colorspace_fragment>
}`});
}

/** CPU twin of the glow layer: how much light lands **outside** the solid silhouette, and how far out.
 * `outside` 用「原始 alpha < 0.01 但模糊场 > lo」计数 —— 贴边带做不到这种读数（r414 的外晕全在轮廓内）。
 */
export function snapshotGlowStats(alpha,blurred,size,{lo=.02}={}){
  if(!alpha||alpha.length!==size*size||!blurred||blurred.length!==size*size)throw new RangeError('invalid planes');
  let outside=0,inside=0,maxG=0,sum=0;
  for(let i=0;i<alpha.length;i++){
    const g=blurred[i],solid=alpha[i]>=.5;
    if(solid){inside++;continue;}
    if(g>lo){outside++;sum+=g;if(g>maxG)maxG=g;}
  }
  return {outside,inside,solidRatio:inside/alpha.length,outsideEnergy:sum,outsideShare:outside/alpha.length,maxOutsideGain:maxG};
}


/** CPU twin of the `layers` shader branch (same smoothstep band edges).
 * 回来的是四张 size² 场：本体 / 黑线 / 亮边 / 外晕，供 node 侧门禁用，免得只靠截图判断。
 */
export function snapshotLayerFields(alpha,size,{dark=[.40,.48,.56,.64],rim=[.14,.22,.34,.42],halo=[.02,.07,.11,.16]}={}){
  if(!alpha||alpha.length!==size*size)throw new RangeError('invalid alpha plane');
  const band=(v,[e0,e1,e2,e3])=>smooth(e0,e1,v)*(1-smooth(e2,e3,v));
  const out={body:new Float32Array(size*size),dark:new Float32Array(size*size),rim:new Float32Array(size*size),halo:new Float32Array(size*size)};
  for(let i=0;i<alpha.length;i++){const v=alpha[i];out.body[i]=smooth(.5,.5,v);out.dark[i]=band(v,dark);out.rim[i]=band(v,rim);out.halo[i]=band(v,halo);}
  return out;
}
function smooth(e0,e1,x){if(e1===e0)return x>=e1?1:0;const t=Math.max(0,Math.min(1,(x-e0)/(e1-e0)));return t*t*(3-2*t);}

/** A render-target texture belongs to its WebGL context. For another renderer,
 * explicitly upload the owned CPU readback; never reuse its GPU-only handle.
 */
export function snapshotTexture({pixels,size}) {
  if(!Number.isInteger(size)||size<8||size>256||Object.prototype.toString.call(pixels)!=='[object Uint8Array]'||pixels.length!==size*size*4)throw new RangeError('invalid snapshot readback');
  const texture=new THREE.DataTexture(new Uint8Array(pixels),size,size,THREE.RGBAFormat);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  return texture;
}

/* ---- REACode snapshot64.js CPU twin + metrics (911913981731885056) --------------------------
 * Truth = the shared World's land silhouette rasterised at n²; storage = m² box-downsample (what a
 * 64² capture keeps); display = bilinear upsample, optionally "crisped" exactly like
 * snapshotMaterial (smoothstep around 0.5 with a width of 0.75·fwidth, floor 1/255).
 * Metrics from the lab: IoU, edgeEnergy (NOT a crispness measure: monotone remaps keep total
 * variation), peakGradient, bandPixels (0.15<v<0.85) and rmse against the truth. */
export function worldSilhouette(world,index,{size=256,center=[0,0],half=8}={}){
 if(!Number.isInteger(size)||size<8||!(half>0)||typeof index?.cellAt!=='function')throw new RangeError('Invalid silhouette request');
 const m=new Float32Array(size*size);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=center[0]-half+(i+.5)/size*2*half,z=center[1]-half+(j+.5)/size*2*half,c=index.cellAt(x,z);m[j*size+i]=c&&world.isLand(c)?1:0;}
 return m;
}
export function snapshotAlpha(pixels,size){if(pixels?.length!==size*size*4)throw new RangeError('Invalid readback');return Float32Array.from({length:size*size},(_,i)=>pixels[i*4+3]/255);}
export function downsampleMask(mask,n,m){if(n%m)throw new RangeError('n must be a multiple of m');const k=n/m,out=new Float32Array(m*m);for(let y=0;y<m;y++)for(let x=0;x<m;x++){let s=0;for(let j=0;j<k;j++)for(let i=0;i<k;i++)s+=mask[(y*k+j)*n+x*k+i];out[y*m+x]=s/(k*k);}return out;}
export function upsampleBilinear(small,m,n){const out=new Float32Array(n*n),k=m/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=(x+.5)*k-.5,fy=(y+.5)*k-.5,x0=Math.min(m-1,Math.max(0,Math.floor(fx))),y0=Math.min(m-1,Math.max(0,Math.floor(fy))),x1=Math.min(m-1,x0+1),y1=Math.min(m-1,y0+1),tx=Math.min(1,Math.max(0,fx-x0)),ty=Math.min(1,Math.max(0,fy-y0));out[y*n+x]=(small[y0*m+x0]*(1-tx)+small[y0*m+x1]*tx)*(1-ty)+(small[y1*m+x0]*(1-tx)+small[y1*m+x1]*tx)*ty;}return out;}
export function crispSnapshotCPU(small,m,n){
 const a=upsampleBilinear(small,m,n),out=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,dx=Math.abs(a[y*n+Math.min(n-1,x+1)]-a[i]),dy=Math.abs(a[Math.min(n-1,y+1)*n+x]-a[i]),w=Math.max((dx+dy)*.75,1/255),t=Math.max(0,Math.min(1,(a[i]-(.5-w))/(2*w)));out[i]=t*t*(3-2*t);}
 return out;
}
export const snapshotMetrics={
 iou(a,b){let i=0,u=0;for(let k=0;k<a.length;k++){const x=a[k]>=.5,y=b[k]>=.5;i+=x&&y;u+=x||y;}return u?i/u:0;},
 edgeEnergy(img,n){let s=0;for(let y=1;y<n;y++)for(let x=1;x<n;x++){const i=y*n+x;s+=Math.abs(img[i]-img[i-1])+Math.abs(img[i]-img[i-n]);}return s/(n*n);},
 peakGradient(img,n){let m=0;for(let y=1;y<n;y++)for(let x=1;x<n;x++){const i=y*n+x;m=Math.max(m,Math.abs(img[i]-img[i-1]),Math.abs(img[i]-img[i-n]));}return m;},
 bandPixels(img,lo=.15,hi=.85){let c=0;for(const v of img)if(v>lo&&v<hi)c++;return c;},
 rmse(img,truth){let s=0;for(let i=0;i<img.length;i++)s+=(img[i]-truth[i])**2;return Math.sqrt(s/img.length);},
};
