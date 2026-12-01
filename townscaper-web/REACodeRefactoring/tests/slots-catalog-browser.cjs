// 865200072685912064 · slots.html 槽位目录与原片对齐验收（r260）
// 原片 frame-0000 逐列逐行实测：标题 SLOTS + 8 列 × 8 行 = 64 格缩略图目录 + 底部 RESET / SOLVE。
// 旧页面按 10×8 = 80 格排布、文案也写 10×8，与原片不符；本用例锁死 8×8=64。
const{chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
  const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const p=await b.newPage({viewport:{width:1280,height:900}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.goto('http://localhost:8769/slots.html');
    await p.waitForFunction(()=>document.querySelector('h1')&&document.querySelector('h1').textContent.trim()==='SLOTS',null,{timeout:60000});
    await p.waitForTimeout(1500);
    const info=await p.locator('body').textContent();
    const geo=await p.evaluate(()=>{
      const c=document.querySelector('canvas');
      return {w:c.width,h:c.height};
    });
    const CW=74,CH=60,OX=20,OY=8;
    const blocks=await p.evaluate(({CW,CH,OX,OY})=>{
      const c=document.querySelector('canvas'),g=c.getContext('2d',{willReadFrequently:true});
      const d=g.getImageData(0,0,c.width,c.height).data,W=c.width;
      const hit=(x,y)=>{const i=(y*W+x)*4;return !(Math.abs(d[i]-58)<6&&Math.abs(d[i+1]-52)<6&&Math.abs(d[i+2]-70)<6);};
      let on=0,ghost=0;
      for(let r=0;r<8;r++)for(let col=0;col<8;col++){if(hit(OX+col*CW+CW/2|0,OY+r*CH+CH/2|0))on++;}
      for(let r=0;r<8;r++){if(hit(OX+8*CW+CW/2|0,OY+r*CH+CH/2|0))ghost++;}
      return {on,ghost};
    },{CW,CH,OX,OY});
    await p.screenshot({path:'artifacts/coverage/slots-catalog-r260.png'});
    assert.ok(!/10×8/.test(info),'页面文案不应再写 10×8');
    assert.ok(/8×8/.test(info),'页面文案应写明 8×8 = 64');
    assert.equal(blocks.on,64,`8×8=64 格都要画出槽位块，实测 ${blocks.on}`);
    assert.equal(blocks.ghost,0,'第 9 列不应再有槽位（旧 10 列布局残留）');
    assert.deepEqual(errors,[]);
    fs.writeFileSync('artifacts/coverage/slots-catalog-r260.json',JSON.stringify({cells:64,cols:8,rows:8,blocks:blocks.on,ghostNinthCol:blocks.ghost,canvas:geo,errors},null,2));
    console.log('PASS slots catalog 8×8=64',JSON.stringify({blocks:blocks.on,ghost:blocks.ghost}));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
