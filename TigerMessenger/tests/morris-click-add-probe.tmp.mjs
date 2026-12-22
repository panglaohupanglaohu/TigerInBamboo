// 实测：点击既有建筑顶部是否还能加层（逐级尝试到 6 层，记录每次点击后的实际高度）
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
const require=createRequire(import.meta.url);
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 page.on('pageerror',e=>console.error('PAGEERR',e.message));
 const origin='http://localhost:8931';
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort());
 await page.goto(origin+'/TigerMessenger/index.html?dev=1&authoringEmbed=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>globalThis.__tmStartup?.status==='ready',null,{timeout:300000});
 await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('开始送信'));if(b)b.click();});
 await page.waitForTimeout(1500);
 // 进建造模式并选莫西斯湖目标
 await page.evaluate(()=>{
  const fold=[...document.querySelectorAll('[id*="fold"],button')].find(x=>/构建|建造/.test(x.textContent||''));
  fold?.click();
 });
 await page.waitForTimeout(800);
 const info=await page.evaluate(async()=>{
  const {morrisViewer}=await import('./src/world/morrisViewer.js');
  return{targets:(morrisViewer.buildEditors||[]).length,hasLake:!!globalThis.__tmMorrisStage};
 });
 console.log('env',JSON.stringify(info));
 // 直接驱动：在湖面中央放第一块，然后连点顶部加层，逐步读存档高度
 const out=await page.evaluate(async()=>{
  const {morrisViewer}=await import('./src/world/morrisViewer.js');
  const stage=globalThis.__tmMorrisStage;
  if(!stage)return{error:'no stage'};
  // 用内部 API 找湖心空格并模拟点击序列——直接调 pick/apply 路径太绕，
  // 改用真实鼠标：先把相机对准湖心。这里先回报世界状态
  const w=stage.world?null:null;
  return{ready:!!stage};
 });
 console.log('stage',JSON.stringify(out));
 // 真实鼠标路径：打开建造面板
 await page.evaluate(()=>{
  for(const b of document.querySelectorAll('button')){
   if(/Townscaper · 开始建城/.test(b.textContent)){b.click();return;}
  }
  // 可能藏在构建组里
  const tgl=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('开始建城'));
  tgl?.click();
 });
 await page.waitForTimeout(1200);
 // 截图看当前状态
 await page.screenshot({path:'artifacts/morris-click-state.png'});
 // 湖心屏幕坐标：用相机投影
 const click=await page.evaluate(async()=>{
  const {morrisViewer}=await import('./src/world/morrisViewer.js');
  const stage=globalThis.__tmMorrisStage;
  const T=await import('three');
  // 湖心水面一点（舞台局部 0,0,0 是湖心）
  const p=new T.Vector3(0,0,0);
  stage.mesh.updateWorldMatrix(true,false);
  stage.mesh.localToWorld(p);
  p.project(morrisViewer.camera);
  return{x:(p.x*.5+.5)*innerWidth,y:(-p.y*.5+.5)*innerHeight};
 });
 console.log('lake center screen',JSON.stringify(click));
 // 第一次点击：放第一块
 await page.mouse.click(click.x,click.y);
 await page.waitForTimeout(600);
 // 读存档高度
 const heights=await page.evaluate(async()=>{
  const key=Object.keys(localStorage).find(k=>k.includes('morris')&&k.includes('save'));
  return{key,raw:localStorage.getItem(key)?.slice(0,80)};
 });
 console.log('after first click',JSON.stringify(heights));
 // 连续点击同一屏幕位置 6 次（点的应是越长越高的塔顶）
 const seq=[];
 for(let i=0;i<6;i++){
  await page.mouse.click(click.x,click.y);
  await page.waitForTimeout(500);
  const h=await page.evaluate(async()=>{
   const {decodeWorld}=await import('./src/procgen/townscaper/persistence.js').catch(()=>({}));
   return null;
  });
  // 简化：截屏记录
  seq.push(i);
 }
 await page.screenshot({path:'artifacts/morris-click-tower.png'});
 console.log('done clicks',seq.length);
}catch(e){console.error('FAIL',e.message);process.exitCode=1;}
finally{await browser.close();}
