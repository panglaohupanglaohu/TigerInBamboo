// 865200072685912064 · slots.html 单槽「同列原地放大」+ RESET 右侧细白条/暗按钮（r262）
// 片内实测（frame-0018 / frame-0061）：点开一个槽不是切页，而是该槽在同一列被拉成约 6 行高、1.25 格宽的大图，
// 盖住同列上下邻格，8×8 网格本身不重排。底部按钮行 = RESET / SOLVE / 细白竖条 / 暗色空按钮。
const{chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const CW=74,CH=60,OX=20,OY=8;
const cellXY=(col,row)=>({x:OX+col*CW+CW/2,y:OY+row*CH+CH/2});
(async()=>{
  const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const p=await b.newPage({viewport:{width:1280,height:1000}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.goto('http://localhost:8769/slots.html');
    await p.waitForFunction(()=>window.__slots&&document.querySelector('h1')?.textContent.trim()==='SLOTS',null,{timeout:60000});
    await p.waitForTimeout(800);
    const box=await p.locator('#c').boundingBox();
    const pick=(l,i)=>({x:box.x+l.x,y:box.y+l.y});

    // ① 默认无放大
    assert.equal(await p.evaluate(()=>window.__slots.expanded),null,'初始不应有放大格');

    // ② 悬停即放大：几何 + 同列不重排
    const hoverCell=[3,4];
    const l=cellXY(...hoverCell);
    // 悬停前先采一个「列缝」像素：放大格会盖住列间缝隙，这比看整体颜色更能证明是原地放大而不是重排
    const probe=async(x,y)=>p.evaluate(({x,y})=>{const c=document.querySelector('canvas'),g=c.getContext('2d',{willReadFrequently:true});const d=g.getImageData(x,y,1,1).data;return [d[0],d[1],d[2]];},{x,y});
    const gutter={x:OX+4*CW-2,y:OY+6*CH+CH/2};
    const before=await probe(gutter.x,gutter.y);
    assert.deepEqual(before,[58,52,70],`列缝在悬停前应是底色，实测 ${before}`);
    await p.mouse.move(pick(l).x,pick(l).y);
    await p.waitForTimeout(220);
    const exp=await p.evaluate(()=>window.__slots.expanded);
    assert.ok(exp,'悬停应产生放大格');
    assert.equal(exp.col,3,'放大格应留在悬停列');
    assert.equal(exp.row,4,'放大格应记录悬停行');
    assert.equal(exp.h,CH*6,'放大高度应为 6 行（片内约 6 行高）');
    assert.equal(exp.w,Math.round(CW*1.25),'放大宽度应为 1.25 格');
    assert.equal(exp.candidates>0,true,'放大格应给出候选数');
    assert.ok(exp.y>=OY&&exp.y+exp.h<=OY+8*CH,'放大格应夹在网格内');

    // 网格不重排：其它列的格中心仍是槽位块（非底色）
    const elsewhere=await p.evaluate(({CW,CH,OX,OY})=>{
      const c=document.querySelector('canvas'),g=c.getContext('2d',{willReadFrequently:true});
      const d=g.getImageData(0,0,c.width,c.height).data,W=c.width;
      const hit=(x,y)=>{const i=(y*W+x)*4;return !(Math.abs(d[i]-58)<6&&Math.abs(d[i+1]-52)<6&&Math.abs(d[i+2]-70)<6);};
      let on=0;for(let r=0;r<8;r++)for(let col=0;col<8;col++){if(col===3)continue;if(hit(OX+col*CW+CW/2|0,OY+r*CH+CH/2|0))on++;}
      return on;
    },{CW,CH,OX,OY});
    assert.equal(elsewhere,56,'悬停放大不得挤动其余 7 列 × 8 行 = 56 格');

    // ③ 像素真变了：放大格把同列邻格与列缝一起盖住
    const after=await probe(gutter.x,gutter.y);
    assert.notDeepEqual(after,before,`放大格应盖住列缝，实测仍是底色 ${after}`);
    const border=await probe(exp.x+1,exp.y+2);
    assert.ok(border[0]>200&&border[1]>200&&border[2]>200,`放大格应有亮边框，实测 ${border}`);

    await p.screenshot({path:'artifacts/coverage/slots-expand-hover-r262.png'});

    // ④ 点击钉住后移开鼠标仍放大
    await p.mouse.click(pick(l).x,pick(l).y);
    await p.waitForTimeout(150);
    await p.mouse.move(box.x+8,box.y+box.height-8);
    await p.waitForTimeout(200);
    const pinned=await p.evaluate(()=>window.__slots.expanded);
    assert.ok(pinned,'点击钉住后移开鼠标仍应保持放大');
    assert.equal(pinned.col,3,'钉住的放大格应仍是点击列');
    await p.screenshot({path:'artifacts/coverage/slots-expand-pinned-r262.png'});

    // ⑤ RESET 右侧：细白竖条 + 暗色空按钮
    const ui=await p.evaluate(()=>{
      const g=document.querySelector('#ghost'),c=document.querySelector('#caret');
      const gs=getComputedStyle(g),cs=getComputedStyle(c);
      return {exists:!!g,disabled:g.disabled,text:g.textContent.trim(),bg:gs.backgroundColor,w:Math.round(g.getBoundingClientRect().width),
        caret:!!c,caretBg:cs.backgroundColor,caretW:Math.round(c.getBoundingClientRect().width),
        order:[...document.querySelectorAll('div > button, div > #caret')].map(e=>e.id)};
    });
    assert.equal(ui.exists,true,'应有 RESET 右侧的暗色空按钮');
    assert.equal(ui.disabled,true,'该按钮应为禁用态（片内是暗色空按钮，行为不可证）');
    assert.equal(ui.text,'','该按钮不应有文案');
    assert.equal(ui.bg,'rgb(74, 67, 87)',`暗按钮底色应暗于正常按钮，实测 ${ui.bg}`);
    assert.equal(ui.caret,true,'RESET/SOLVE 与暗按钮之间应有细白竖条');
    assert.equal(ui.caretBg,'rgb(255, 255, 255)',`细条应为白色，实测 ${ui.caretBg}`);
    assert.deepEqual(ui.order.slice(0,4),['reset','solve','caret','ghost'],'底部顺序应为 RESET → SOLVE → 细白条 → 暗按钮');

    assert.deepEqual(errors,[]);
    const out={hoverCell,expanded:exp,elsewhere,gutterBefore:before,gutterAfter:after,border,ui,errors};
    fs.writeFileSync('artifacts/coverage/slots-expand-r262.json',JSON.stringify(out,null,2));
    console.log("PASS slots expand",JSON.stringify({w:exp.w,h:exp.h,col:exp.col,row:exp.row,cand:exp.candidates,elsewhere,gutterAfter:after,ghost:ui.bg,caretW:ui.caretW}));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
