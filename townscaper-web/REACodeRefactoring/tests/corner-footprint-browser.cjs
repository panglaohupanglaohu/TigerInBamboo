const{chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true}),
       p=await b.newPage({viewport:{width:1200,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto('http://localhost:8769/corner-cuts.html');
  await p.waitForFunction(()=>window.cornerCutReview);
  const before=await p.evaluate(()=>JSON.stringify(cornerCutReview.grid));
  // 同一量具读一个状态：非透明像素数 + 首格边数 + 面积比
  const read=async(cut,all)=>{
   await p.locator('#cut').fill(String(cut));await p.locator('#cut').dispatchEvent('input');
   if(all)await p.check('#all');else await p.uncheck('#all');
   return p.evaluate(()=>{const c=document.querySelector('canvas').getContext('2d'),a=c.getImageData(0,0,900,650).data;
    let px=0;for(let i=3;i<a.length;i+=4)if(a[i]>0)px++;
    const f=window.cornerCutReview.footprints[0];return{px,pts:f.points.length,area:f.areaRatio}});
  };
  const half=await read(0.5,false);assert.equal(half.pts,6,'cut .5 on one corner → 6 边');
  const four=await read(0.5,true);
  assert.equal(four.pts,4,'切四角 → 4 边');
  assert.equal(four.area,.5,'切四角面积比 .5');
  assert.equal(await p.evaluate(()=>JSON.stringify(cornerCutReview.grid)),before,'源共享方格不许被改');
  // 口径 255：画布上有像素不是切角证据 —— 必须量「不做切角」掉多少
  const uncutA=await read(0,true),uncutB=await read(0,true);
  const cutA=await read(0.5,true),cutB=await read(0.5,true);
  assert.equal(uncutA.area,1,'cut=0 必须回到完整方格');
  const noiseUncut=uncutA.px-uncutB.px,noiseCut=cutA.px-cutB.px;
  assert.equal(noiseUncut,0,'同态两次必须逐像素相同（无切角档）');
  assert.equal(noiseCut,0,'同态两次必须逐像素相同（切满档）');
  const drop=uncutA.px-cutA.px;
  assert.ok(uncutA.px>200000,`无切角档必须画满整片（实测 ${uncutA.px}）`);
  assert.ok(drop>100000,`切掉四角必须真的少墨（实测 ${drop} px，本仓 131608）`);
  assert.ok(cutA.px>10000,'切角后仍须有绘制（防「两层都空也算掉」）');
  await p.uncheck('#all');await p.screenshot({path:'artifacts/coverage/corner-cuts.png'});
  assert.deepEqual(errors,[]);
  fs.writeFileSync('artifacts/coverage/corner-cuts-browser.json',JSON.stringify({cells:49,twoCorners:half.pts,fourAtHalf:four.pts,areaAtFourHalf:four.area,sourcePreserved:true,pixels:cutA.px,uncutPixels:uncutA.px,drop,noiseUncut,noiseCut,errors},null,2));
  console.log('PASS corner footprint Canvas/UI px',cutA.px,'uncut',uncutA.px,'drop',drop,'noise',noiseUncut,noiseCut);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
