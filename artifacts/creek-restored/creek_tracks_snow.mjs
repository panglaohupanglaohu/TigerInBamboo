// 真实溪涧模型。在独立页面中控制路段与天气，不改存档。
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader','--mute-audio']});
try {
  const page = await browser.newPage({viewport:{width:800,height:450}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.CREEK_URL || 'http://127.0.0.1:8931/tiger.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__dbg?.cub?.entity.userData.tigerV3 && window.__dbg.tiger.entity.userData.tigerV3,null,{timeout:60000});
  const data = await page.evaluate(()=>{
    const {grove,tiger,cub}=window.__dbg;
    // 复现扑空喘息尚未结束时重新捕获，沿空旷雪地献获。
    const prey = window.__dbg.engine.flock.huntable()[0];
    tiger.group.position.set(-12,-1,3);
    tiger._pauseLeft = 10;
    tiger.huntArmed = true;
    tiger.pheasants = [prey];
    tiger._huntCd = 0;
    tiger._hunt = {stage:"carry",prey,t:0,caught:true};
    tiger._rockClimb = null;
    const rabbit = window.__dbg.rabbit;
    rabbit.group.position.set(-12,-1,16);
    const paws = ["fpaw.R","fpaw.L","hpaw.R","hpaw.L"].map(k=>tiger.entity.userData.tigerV3.bones[k]);
    const samples = paws.map(()=>[]);
    for(let i=0;i<150;i++){
      tiger.update(1/60,i/60,grove,rabbit);
      if(i<10)continue;
      paws.forEach((bone,j)=>samples[j].push(tiger.entity.worldToLocal(
        bone.getWorldPosition(tiger.group.position.clone())).z));
    }
    const carry = {state:tiger.state, pause:tiger._pauseLeft, travel:tiger.group.position.z-3,
      range:samples.map(row=>(Math.max(...row)-Math.min(...row))*tiger.group.scale.z)};
    tiger._hunt = null;
    const tracks=[tiger,cub].map(t=>{
      const g=t.group;
      g.position.set(-12,0,3);
      g.rotation.set(0,0,0);
      t._mediumAt=()=>'dry';
      t.entity.userData.creekSnow=1;
      const step=i=>{
        g.position.y=-1; g.position.z=3+i*.0125;
        t.entity.tick({time:10+i*.0125,dt:.0125,gait:0,moving:1,exertion:0});
        t._updatePrints(1);
      };
      // 先走两米，让传送帧和初始朝向退出测量。
      for(let i=-160;i<=0;i++)step(i);
      while(t._prints.length)t._retirePrint(0);
      for(let i=1;i<=260;i++)step(i);
      const count=t._prints.length;
      for(let i=0;i<30;i++)step(260);
      return {count,stopped:t._prints.length,stride:t.entity.userData.targetGait.strideLength};
    });
    function weather(temperature,snowfall,seconds){
      Object.assign(grove.config.weather,{temperature,snowfall});
      for(let i=0;i<seconds*20;i++)grove.update(.05,tiger.group.position);
      const visible=k=>grove.bamboos.reduce((v,b)=>v+b[k].filter(m=>m.visible).length,0);
      return {mean:grove.snowMean,thin:visible('segSnows'),thick:visible('segSnowThicks'),...grove._snowClimate()};
    }
    return {carry,tracks,snow:weather(-6,2,12),cool:weather(1,0,1),warm:weather(5,0,1),rain:weather(5,2,15),again:weather(-3,2,10)};
  });
  console.log(data);
  assert.deepEqual(errors,[]);
  const {carry,tracks,snow,cool,warm,rain,again}=data;
  assert.equal(carry.state,"献获");
  assert.ok(Math.abs(carry.pause-7.5)<.001 && carry.travel>1);
  assert.ok(carry.range.every(distance=>distance>.4));
  for(const t of tracks) {
    assert.equal(t.count,t.stopped);
    assert.ok(t.count>=4 && t.count<=Math.ceil(2*3.25/t.stride)+3);
  }
  assert.ok(tracks[0].stride>tracks[1].stride && tracks[1].count>tracks[0].count);
  assert.ok(snow.mean>.3 && snow.thick && snow.thin);
  assert.ok(cool.melt<warm.melt && warm.melt<rain.melt);
  assert.equal(rain.mean+rain.thin+rain.thick+rain.fall,0);
  assert.ok(again.mean>.25 && again.thick && again.thin);
} finally {
  await browser.close();
}
