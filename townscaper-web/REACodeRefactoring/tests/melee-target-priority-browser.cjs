// 第 313 轮：近战/矛兵「最近的敌人」必须同时可近战（battle.js:1026-1044 的 mFoe）。
// r312 实测到的真缺陷：站上层（或隔墙）的敌人在 xz 上更近时抢走瞄准，canMelee 判 false → 整段攻击被跳过，
// 单位僵住走位、最后转身去打侧翼，0.27 处可打的敌人 0 掉血。本测钉四件事：
//   ① 更近但不可近战的敌人不再挡刀（矛兵 reach .44 / 近战 reach .28 两条口径各一遍）；
//   ② 朝向指向真正被打的那个（**开手那一帧**取朝向 —— 命中会沿矛轴把目标顶开，几帧后它可能出了 reach，
//      那时单位已开始走位，朝向会转向小队目标，拿末帧比朝向测的就不是瞄准）；
//   ③ 反向对照：同一个敌人放回本层必须被打中（证明「不挨打」是楼层判据，不是矛根本没刺到）；
//   ④ 只够得着不可近战的敌人时不许空挥（不产生 thrust），语义退回走位。
const{chromium}=require('playwright'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 const p=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],reports=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
  for(const grid of ['quad','mixed']){
   await p.goto('http://localhost:8769/index.html?scene=badnorth&grid='+grid);
   await p.waitForFunction(()=>window.rea?.battle?.running);
   const rep=await p.evaluate(()=>{
    const b=rea.battle,w=b.world,L=b.L;
    const c=w.cells.find(c=>w.top(c)>=1&&w.top(c)===w.ground(c)&&c.edgeNeighbors.every(id=>id>=0&&w.top(w.cells[id])===w.top(c)));
    if(!c)throw Error('no flat fixture');
    const pike=b.units.find(x=>x.squad?.pike), sword=b.units.find(x=>x.squad&&!x.squad.pike&&!x.squad.archer);
    if(!pike)throw Error('no pike unit');
    b.paused=true;b.nextWave=Infinity;
    const base=w.top(c)*L;
    const reset=(u,dx,dz,dy=0,df=0)=>{u.x=c.cx+dx;u.z=c.cz+dz;u.y=base+dy;u.navFloor=w.top(c)+df;u.cd=0;u.thrust=null;u.spearRecovery=null;u.stunRemaining=0;u.fall=null;u.hp=5;u.max=5;};
    // 敌人用同一套字段造出来（squad:null → 走位分支不会去读小队目标）
    const enemy=(u,dx,dz,dy=0,df=0)=>({...u,squad:null,team:1,x:c.cx+dx,z:c.cz+dz,y:base+dy,navFloor:w.top(c)+df,hp:5,max:5,cd:100,stunRemaining:0,thrust:null,spearRecovery:null,fall:null,onBoat:null});
    // open()：只推一帧 —— 开手那一帧的朝向/是否起手都在这里读；then(n)：再推 n 帧让命中落地。
    const open=()=>{b.paused=false;b.update(.05);b.paused=true;};
    const then=(n)=>{b.paused=false;for(let i=0;i<n;i++)b.update(.05);b.paused=true;};
    const out={};

    // ---- ① 矛兵：上层敌人在 xz 上更近（.20 < .34），但层差 2L 不可近战 ----
    reset(pike,0,0);
    // 上层敌人放在**另一个方位**（+z）而不是同一条线上：这样「朝向」才分得清瞄准的是谁（同线时两个方位角相等，测不出）。
    const above=enemy(pike,0,.20,L*2,2),front=enemy(pike,.34,0);
    b.units=[pike,above,front];
    // 期望方位取**推进前**的位置：开手那一帧的 u.face 就是按那一刻的 xz 算的；推完一帧后单位会被邻居挤开
    // 千分之几格，拿末位置反算会把「对的朝向」判成错（本轮实测差 0.03 rad）。
    out.pikeFacingExpected=Math.atan2(front.x-pike.x,front.z-pike.z);
    out.pikeFacingAbove=Math.atan2(above.x-pike.x,above.z-pike.z);
    open();
    out.pikeOpened=!!pike.thrust;
    out.pikeFacing=pike.face;
    if(!pike.thrust)throw Error('pike did not open a thrust: '+JSON.stringify({cd:pike.cd,cmFront:b.navigation.canMelee(pike,front),cmAbove:b.navigation.canMelee(pike,above)}));
    if(Math.abs(out.pikeFacing-out.pikeFacingExpected)>0.02)throw Error('facing not at the meleeable target '+out.pikeFacing+' vs '+out.pikeFacingExpected+' above '+out.pikeFacingAbove);
    if(Math.abs(out.pikeFacing-out.pikeFacingAbove)<0.5)throw Error('facing still on the unreachable enemy '+out.pikeFacing+' vs '+out.pikeFacingAbove);
    then(6);
    out.pikeFrontHp=front.hp;out.pikeAboveHp=above.hp;
    if(front.hp!==4)throw Error('reachable front not hit: '+JSON.stringify({front:front.hp,above:above.hp}));
    if(above.hp!==5)throw Error('unreachable above got hit '+above.hp);

    // ---- ③ 反向对照：同一个敌人放回本层（y 与 navFloor 同时降）→ 必须被打中 ----
    reset(pike,0,0);above.x=c.cx+.30;above.z=c.cz;above.y=base;above.navFloor=w.top(c);above.hp=5;above.fall=null;
    b.units=[pike,above];
    open();then(6);
    out.sameFloorHp=above.hp;
    if(above.hp!==4)throw Error('same-floor control not hit '+above.hp);

    // ---- ④ 只够得着不可近战的敌人 → 不许空挥 ----
    reset(pike,0,0);
    const lone=enemy(pike,.20,0,L*2,2);
    b.units=[pike,lone];
    const x0=pike.x,z0=pike.z;
    open();then(6);
    out.loneHp=lone.hp;out.loneThrust=!!pike.thrust;out.loneMoved=+Math.hypot(pike.x-x0,pike.z-z0).toFixed(4);
    if(pike.thrust)throw Error('thrust fired at an unreachable-only target');
    if(lone.hp!==5)throw Error('unreachable-only target got hit');
    if(!(out.loneMoved>0.01))throw Error('unit froze instead of walking when nothing is meleeable (moved '+out.loneMoved+')');

    // ---- ①b 近战（非矛）口径：reach .28，上层敌人在 .10、可打的在 .20 ----
    if(sword){
      reset(sword,0,0);
      const sAbove=enemy(sword,0,.10,L*2,2),sFront=enemy(sword,.20,0);
      b.units=[sword,sAbove,sFront];
      out.swordFacingExpected=Math.atan2(sFront.x-sword.x,sFront.z-sword.z);
      out.swordFacingAbove=Math.atan2(sAbove.x-sword.x,sAbove.z-sword.z);
      open();
      out.swordFacing=sword.face;
      if(Math.abs(out.swordFacing-out.swordFacingExpected)>0.02)throw Error('sword did not face the meleeable target '+out.swordFacing+' vs '+out.swordFacingExpected);
      if(Math.abs(out.swordFacing-out.swordFacingAbove)<0.5)throw Error('sword faced the unreachable enemy '+out.swordFacing+' vs '+out.swordFacingAbove);
      then(6);
      out.swordFrontHp=sFront.hp;out.swordAboveHp=sAbove.hp;
      if(sFront.hp!==4)throw Error('sword reachable target not hit '+JSON.stringify({front:sFront.hp,above:sAbove.hp}));
      if(sAbove.hp!==5)throw Error('sword hit unreachable target '+sAbove.hp);
    }else out.sword='no non-pike melee unit in scene';

    // 收尾：把镜头钉到这个格子上，截图给人看（本层挨打的前排 hp 4；上层敌人保持满血）
    reset(pike,0,0);front.hp=4;above.hp=5;b.units=[pike,above,front];
    rea.view.target.set(c.cx,base+.1,c.cz);rea.view.distance=2.4;rea.view.pitch=1.25;rea.view.updateCamera();
    out.cell={cx:+c.cx.toFixed(3),cz:+c.cz.toFixed(3),top:w.top(c)};
    return out;
   });
   reports.push({grid,...rep});
   await p.screenshot({path:'artifacts/coverage/melee-target-priority-'+grid+'.png'});
  }
 }finally{await browser.close()}
 fs.writeFileSync('artifacts/coverage/melee-target-priority-browser.json',JSON.stringify({reports,errors},null,2));
 if(errors.length)throw Error(errors.join('\n'));
 console.log('PASS melee target priority',JSON.stringify(reports,null,1));
})().catch(e=>{console.error(e);process.exit(1)});
