// 积雪探针：①限高 8 层实测（连点到 5+ 层）②平台顶面顶点法线与颜色采样 ③俯拍实景
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
import fs from 'node:fs';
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
 await page.waitForTimeout(1000);
 // 开建造模式
 await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('开始建城'));b?.click();});
 await page.waitForTimeout(1500);
 // 湖心屏幕坐标
 const ctr=await page.evaluate(async()=>{
  const {morrisViewer}=await import('./src/world/morrisViewer.js');
  const T=await import('three');
  const stage=globalThis.__tmMorrisStage;
  const p=new T.Vector3(0,0,0);
  stage.mesh.updateWorldMatrix(true,false);
  stage.mesh.localToWorld(p).project(morrisViewer.camera);
  return{x:(p.x*.5+.5)*innerWidth,y:(-p.y*.5+.5)*innerHeight};
 });
 console.log('center',JSON.stringify(ctr));
 // 连点 8 次同一点（应加到 8 层封顶）
 for(let i=0;i<8;i++){await page.mouse.click(ctr.x,ctr.y);await page.waitForTimeout(350);}
 await page.waitForTimeout(800);
 // 读存档解码高度
 const tall=await page.evaluate(async()=>{
  const {decodeWorld}=(await import('./src/procgen/townscaper/persistence.js').catch(()=>({})))||{};
  let mod;
  try{mod=await import('./src/world/morrisTownscaperPersistence.js');}catch{try{mod=await import('./src/world/morrisPersistence.js');}catch{}}
  const key=Object.keys(localStorage).find(k=>/morris.*(save|castle)/i.test(k));
  return{key,hasDecode:!!decodeWorld};
 });
 console.log('save env',JSON.stringify(tall));
 // 直接测：用内部 API 读世界实体的最高柱
 const probe=await page.evaluate(async()=>{
  const stage=globalThis.__tmMorrisStage;
  const world=stage.worldMesh?.world||stage.world;
  if(!world)return{error:'no world ref'};
  let maxTop=0,count=0;
  for(const c of world.cells){const t=world.top(c);if(t){count++;maxTop=Math.max(maxTop,t);}}
  return{maxTop,builtCells:count};
 });
 console.log('world heights',JSON.stringify(probe));
 // 平台顶面法线采样：找世界网格中朝上的顶点法线分布（y 在 0.4-0.6 层的水平面）
 const normals=await page.evaluate(async()=>{
  const stage=globalThis.__tmMorrisStage;
  const geo=stage.mesh.geometry;
  const pos=geo.attributes.position,nor=geo.attributes.normal,col=geo.attributes.color;
  if(!nor)return{error:'no normal attr',attrs:Object.keys(geo.attributes)};
  const rows=[];
  for(let k=0;k<pos.count;k+=7){
   const ny=nor.getY(k),py=pos.getY(k);
   if(py>0.3&&py<0.7&&ny>0.5)rows.push({y:+py.toFixed(2),ny:+ny.toFixed(2),r:+col.getX(k).toFixed(2),g:+col.getY(k).toFixed(2),b:+col.getZ(k).toFixed(2)});
   if(rows.length>24)break;
  }
  // 侧面对照
  const side=[];
  for(let k=0;k<pos.count;k+=11){
   const ny=nor.getY(k),py=pos.getY(k);
   if(py>0.3&&py<0.7&&Math.abs(ny)<0.4){side.push({ny:+ny.toFixed(2),r:+col.getX(k).toFixed(2),g:+col.getY(k).toFixed(2),b:+col.getZ(k).toFixed(2)});}
   if(side.length>8)break;
  }
  return{capSamples:rows,sideSamples:side,vertCount:pos.count,hasNormal:!!nor};
 });
 console.log('normals',JSON.stringify(normals).slice(0,900));
 fs.mkdirSync('artifacts/morris-snow-probe',{recursive:true});
 // 俯视实拍：相机拉高正对塔
 await page.evaluate(async()=>{
  const {morrisViewer}=await import('./src/world/morrisViewer.js');
  const orbit=morrisViewer.orbitInput;
  if(orbit){orbit.state.pitch=1.35;orbit.state.distance=26;orbit.apply();}
 });
 await page.waitForTimeout(900);
 await page.screenshot({path:'artifacts/morris-snow-probe/top-down.png'});
 console.log('done');
}catch(e){console.error('FAIL',e.message);process.exitCode=1;}
finally{await browser.close();}
