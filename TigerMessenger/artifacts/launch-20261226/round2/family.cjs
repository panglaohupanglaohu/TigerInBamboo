const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});
  try {
    const p=await browser.newPage({viewport:{width:1420,height:800}});
    const errors=[];p.on('pageerror',e=>console.log(e.message));await p.route('**/*',r=>r.request().method()==='GET' ? r.continue():r.abort());
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text())) errors.push(m.text())});
    await p.goto((process.env.CREEK_URL||'http://localhost:8931/')+'tiger.html?portrait=family',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__dbg?.cub?.entity.userData.tigerV3 && __dbg.tiger.entity.userData.tigerV3,null,{timeout:45000});
    await p.evaluate(()=>__dbg.engine.command({type:'jump',hour:11}));
    await p.addStyleTag({content:'body > *:not(canvas){visibility:hidden}'});
    await p.waitForFunction(()=>__dbg.director._blend===1);
    for(let i=0;i<2;i++){
      await p.waitForTimeout(900);
      const counts=await p.evaluate(()=>[__dbg.tiger,__dbg.cub].map((t,k)=>{
        const f=t.entity.getObjectByName(k?'cub-fur':'mother-fur');
        return f.visible && f.skeleton===f.parent.skeleton && f.geometry.attributes.position.count/3;
      }));
      console.log(counts);console.log(await p.evaluate(()=>[__dbg.tiger,__dbg.cub].map(t=>({rig:Object.keys(t.entity.userData.tigerV3.bones),ph:t.entity.userData.targetGait?.footPhases,snow:t.entity.userData.creekSnow}))))
      assert(counts.every(n=>n>10000));
    }
    await p.screenshot({path:'family-before.png'});
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})();
