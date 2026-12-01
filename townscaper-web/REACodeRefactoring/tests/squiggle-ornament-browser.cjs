// 1105131621391495176 "Squiggly distance fields, now with animation!" — GPU 侧验收。
// squiggle-ornament.mjs 只验了 CPU 镜像（squiggleShadeSdf），着色器里的 squiggleWobble 从未渲染过。
// 本支直接读渲染目标像素：相位推进时边在爬、墨量不变；amp=0 作负对照必须零差；
// 四折镜像对称；border/center 两条 cutoff 各管各的区域；动画期间不重烘焙。
const{chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']}),p=await b.newPage({viewport:{width:1440,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});try{
 await p.goto('http://localhost:8769/ornament.html?squiggle=1&still=1');await p.waitForFunction(()=>window.ornamentReview);
 const report=await p.evaluate(async()=>{
  const T=await import('three'),r=ornamentReview,{squiggle:sq,renderer,scene,camera}=r;
  const W=640,H=320,ext=sq.baked.extent,scale=Math.min(W/(2*ext.w),H/(2*ext.h));
  const mesh=scene.children.find(o=>o.isMesh);if(!mesh)throw Error('no ornament mesh');
  const px=o=>{mesh.material=sq.material;sq.set({width:W,height:H,border:.018,center:.036,reveal:1,amp:.005,phase:0,sweep:-1,...o});
   renderer.setRenderTarget(t);renderer.setClearColor(0,0);renderer.render(scene,camera);
   const a=new Uint8Array(W*H*4);renderer.readRenderTargetPixels(t,0,0,W,H,a);return a;};
  const t=new T.WebGLRenderTarget(W,H);
  // 牌面 alpha .96、墨带 alpha 1，只看 alpha 分不出墨；墨按亮度算（ink .022 vs plate .94）。
  const lum=(a,i)=>.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
  const ink=a=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i+3]>200&&lum(a,i)<120)n++;return n;};
  const platePx=a=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i+3]>200&&lum(a,i)>225)n++;return n;};
  const moved=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])>2||Math.abs(a[i+1]-b[i+1])>2||Math.abs(a[i+2]-b[i+2])>2)n++;return n;};
  const inPlaque=(x,y)=>{const wx=((x+.5)/W-.5)*W/scale,wy=((y+.5)/H-.5)*H/scale;return Math.abs(wx)<=.28&&Math.abs(wy)<=.07;};
  const changedSplit=(a,c)=>{let inP=0,outP=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,dl=Math.abs(a[i]-c[i])>2||Math.abs(a[i+1]-c[i+1])>2||Math.abs(a[i+2]-c[i+2])>2;if(!dl)continue;if(inPlaque(x,y))inP++;else outP++;}return{inP,outP};};
  // 四角（都在 extent 之内、但在纹饰外圈之外）必须透出画布，不许刷成实心底板
  const cornerAlpha=a=>{let max=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const wx=((x+.5)/W-.5)*W/scale,wy=((y+.5)/H-.5)*H/scale;if(Math.abs(wx)>.45&&Math.abs(wy)>.20)max=Math.max(max,a[(y*W+x)*4+3]);}return max;};

  const v0=sq.texture.version,uuid=sq.texture.uuid,rgba=sq.baked.rgba,segs=sq.baked.segs.length;
  // 1 相位推进：边在爬，墨量不变
  const p0=px({phase:0}),p17=px({phase:1.7}),p35=px({phase:3.5});
  const i0=ink(p0),i17=ink(p17),crawl=moved(p0,p17),crawl2=moved(p17,p35);
  if(!(crawl>800&&crawl2>800))throw Error('相位推进时边没爬 '+JSON.stringify({crawl,crawl2}));
  if(Math.abs(i0-i17)/i0>.08||Math.abs(i0-ink(p35))/i0>.08)throw Error('相位改了墨量 '+JSON.stringify({i0,i17,i35:ink(p35)}));
  // 1b 只有中央牌面是实底，四角必须透出画布（f0050/f0257 里纹饰外圈是透的）
  const plate=platePx(p0),corner=cornerAlpha(p0);
  if(plate<1000)throw Error('中央牌面没画出来 '+plate);
  if(corner!==0)throw Error('四角被刷成实心底板 alpha='+corner);
  // 2 负对照：amp=0 时相位必须零差
  const s0=px({phase:0,amp:0}),s17=px({phase:1.7,amp:0});
  if(moved(s0,s17)!==0)throw Error('amp=0 仍在动 '+moved(s0,s17));
  if(moved(p0,s0)<=0)throw Error('amp 参数没进着色器');
  // 3 四折镜像（左右/上下）
  let mirrorMax=0,bad=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4+3,d=Math.max(Math.abs(p0[i]-p0[(y*W+W-1-x)*4+3]),Math.abs(p0[i]-p0[((H-1-y)*W+x)*4+3]));mirrorMax=Math.max(mirrorMax,d);if(d>2)bad++;}
  if(bad>W*H*.005)throw Error('镜像不对称 '+bad+' 像素，最大差 '+mirrorMax);
  // 4 两条 cutoff 各管各的区域
  const bHi=px({border:.10}),cHi=px({center:.12});
  const sb=changedSplit(p0,bHi),sc=changedSplit(p0,cHi);
  if(sb.inP>W*H*.005)throw Error('border 改了中央 '+JSON.stringify(sb));
  if(sc.outP>W*H*.005)throw Error('center 改了边区 '+JSON.stringify(sc));
  if(sb.outP<200||sc.inP<200)throw Error('cutoff 没生效 '+JSON.stringify({sb,sc}));
  // 5 reveal=0 必须全透明
  const blank=px({reveal:0});if(ink(blank)!==0)throw Error('reveal=0 仍有墨 '+ink(blank));
  // 6 动画期间不重烘焙（场与贴图对象身份不变）
  if(sq.texture.version!==v0||sq.texture.uuid!==uuid||sq.baked.rgba!==rgba)throw Error('动画期间重烘焙了场');
  renderer.setRenderTarget(null);t.dispose();
  r.draw({width:640,height:320,border:.018,center:.036,reveal:1});
  return{W,H,segs,crawl,crawl2,i0,i17,platePx:plate,cornerAlpha:corner,mirrorMax,mirrorBad:bad,borderOut:sb.outP,borderIn:sb.inP,centerIn:sc.inP,centerOut:sc.outP,noRebake:true};});
 await p.evaluate(()=>ornamentReview.setPhase(0,-1));await p.locator('#panel').screenshot({path:'artifacts/coverage/squiggle-ornament-phase0.png'});
 await p.evaluate(()=>ornamentReview.setPhase(1.7,-1));await p.locator('#panel').screenshot({path:'artifacts/coverage/squiggle-ornament-phase17.png'});
 // 7 页面自播：取消 still 后相位真的在走
 await p.evaluate(()=>{ornamentReview.squiggle;ornamentReview.setPhase(0,-1)});
 await p.goto('http://localhost:8769/ornament.html?squiggle=1');await p.waitForFunction(()=>window.ornamentReview);
 const a1=await p.evaluate(()=>ornamentReview.squiggle.uniforms.phase.value);await p.waitForTimeout(300);
 const a2=await p.evaluate(()=>ornamentReview.squiggle.uniforms.phase.value);
 assert.notEqual(a1,a2,'播放时相位不走');report.playbackPhase=[a1,a2];
 assert.equal(errors.length,0,errors.join('\n'));report.errors=[];
 fs.writeFileSync('artifacts/coverage/squiggle-ornament-browser.json',JSON.stringify(report,null,2));
 console.log('PASS squiggle ornament GPU: wobble only moves the edge, amp=0 negative control, 4-fold mirror, regional cutoffs',report);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
