const{chromium}=require('playwright'),fs=require('fs');
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']}),p=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],reports=[];p.on('pageerror',e=>errors.push(e.message));try{for(const grid of ['quad','mixed']){await p.goto('http://localhost:8769/index.html?scene=badnorth&grid='+grid);await p.waitForFunction(()=>window.rea?.battle?.running);reports.push({grid,...await p.evaluate(()=>{
 const b=rea.battle,w=b.world,u=b.units.find(u=>u.squad?.pike),c=w.cells.find(c=>w.top(c)>=1&&w.top(c)===w.ground(c)&&c.edgeNeighbors.every(id=>id>=0&&w.top(w.cells[id])===w.top(c)));
 if(!c)throw Error('no flat fixture');b.paused=true;b.nextWave=Infinity;u.x=c.cx;u.z=c.cz;u.y=w.top(c)*b.L;u.navFloor=w.top(c);u.cd=0;
 // r312：上层敌人必须 y 与 navFloor 一起抬 —— 只抬 y 的「同层悬浮人」会被逐帧 ground-ease 拉回本层（footHeight 读 navFloor），
// 于是 3 帧后 dy 就掉进 0.6L 判据里被命中，测的其实是「夹具漂回来了」而不是楼层判据。df=层数偏移。
const enemy=(dx,dz,dy=0,df=0)=>({...u,squad:null,team:1,x:u.x+dx,z:u.z+dz,y:u.y+dy,navFloor:u.navFloor+df,hp:5,max:5,cd:100,stunRemaining:10});const a=enemy(.27,0),far=enemy(.39,0),side=enemy(.2,.3),above=enemy(.3,0,b.L*2,2);b.units=[u,a,far,side,above];
 b.paused=false;b.update(.05);if(!u.thrust||a.hp!==5)throw Error('not a timed thrust');
 b.paused=true;b.update(0);if(u.thrust.age!==0)throw Error('pause advanced thrust');b.paused=false;for(let i=0;i<6;i++)b.update(.05);b.paused=true;
 if(a.hp!==4||far.hp!==4||side.hp!==5||above.hp!==5)throw Error('wrong spear targets '+[a.hp,far.hp,side.hp,above.hp]);
 a.x=u.x+.27;a.z=u.z;a.y=u.y;a.fall=null;far.x=u.x+.39;far.z=u.z;far.y=u.y;far.fall=null;u.cd=0;
 // r312：第二次攻击只放本层两人。上层单位在 xz 上比前排更近时会被「最近敌人」选中（battle.js:1028 只按 xz 距离），
 // 而 canMelee 因层差为 false → 矛兵僵住不动、改去追侧翼，测的就不是「再刺一次能命中」。抢瞄准本身记为真缺陷（证据「新发现」），本轮不改行为。
 b.units=[u,a,far];b.paused=false;b.update(.05);for(let i=0;i<6;i++)b.update(.05);b.paused=true;if(a.hp!==3)throw Error('next attack failed '+JSON.stringify({hp:a.hp,fall:a.fall,thrust:u.thrust,stun:u.stunRemaining}));
 // A nonlethal hit during an active thrust must cancel the attack.
 u.cd=0;b.paused=false;b.update(.05);b.paused=true;u.stunRemaining=.7;b.update(0);if(u.thrust)throw Error('stun did not cancel thrust');
 // 反向对照：把同一个敌人放回本层（y 与 navFloor 同时降回）→ 必须被打中。证明上面「above 不挨打」是楼层判据在起作用，
 // 不是矛根本没刺到人（否则「不挨打」这条断言对任何坏实现都成立）。
 b.units=[u,above];const otherFloorHealth=above.hp;above.x=u.x+.3;above.z=u.z;above.y=u.y;above.navFloor=u.navFloor;above.hp=5;above.fall=null;u.stunRemaining=0;u.fall=null;u.thrust=null;u.spearRecovery=null;u.cd=0;b.paused=false;b.update(.05);for(let i=0;i<6;i++)b.update(.05);b.paused=true;if(above.hp!==4)throw Error('same-floor target not hit '+JSON.stringify({hp:above.hp,thrust:!!u.thrust,stun:u.stunRemaining}));
 rea.view.target.set(u.x,u.y+.1,u.z);rea.view.distance=2.2;rea.view.pitch=1.2;rea.view.updateCamera();return{frontHealth:a.hp,sideHealth:side.hp,otherFloorHealth,sameFloorHit:true,oneHitPerThrust:true,newThrustCanHit:true,pausePreserved:true,stunCancels:true};
 })});await p.screenshot({path:'artifacts/coverage/spear-'+grid+'.png'})}}finally{await browser.close()}fs.writeFileSync('artifacts/coverage/spear-browser.json',JSON.stringify({reports,errors},null,2));if(errors.length)throw Error(errors.join('\n'));console.log('PASS actual Battle spear',reports)})().catch(e=>{console.error(e);process.exit(1)});
