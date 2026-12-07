// P3b 实景擂台（⑦）：能力库登记的 67 个场景管线能力，逐个在系统工坊真页面（pipeline.html#scene → 莫西斯湖真游戏 iframe）
// 用 Playwright 做 apply → 截图 → revert → 截图，按像素判据裁决。替代 P3 里只在 node 算「目标数 / 层数 / 顶点数」的 record-registry-arena
// （那份与 ⑤ 单测判据相同，已降为 ⑤ 的补充证据，不再计 ⑦）。
// 运行：cd TigerMessenger && NODE_PATH=<playwright 所在 node_modules> node tests/registry-live-arena-browser.mjs [--base http://127.0.0.1:8799] [--only a,b] [--per 150] [--no-write]
//   输出 artifacts/registry-live-arena/run-*/report.json 与 <id>-{before,after,reverted}.jpg；
//   写 src/scene-authoring/catalog/arena/<id>.json（pass 只取本表判据）与 catalog/arena/registry-live.json。
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require('/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const AG='/Users/panglaohu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/';
const {PNG}=require(AG+'pngjs'),pixelmatch=(await import(AG+'pixelmatch/index.js')).default,sharp=require(AG+'sharp');
const here=path.dirname(fileURLToPath(import.meta.url)),tm=path.resolve(here,'..'),root=path.resolve(tm,'..');
const arg=(k,d)=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:d;};
const BASE=arg('--base','http://127.0.0.1:8799'),PER=Number(arg('--per',150))*1000,only=arg('--only','').split(',').filter(Boolean),WRITE=!process.argv.includes('--no-write');
const catalog=path.join(tm,'src/scene-authoring/catalog'),arenaDir=path.join(catalog,'arena');
const outRel='TigerMessenger/artifacts/registry-live-arena/run-'+Date.now(),out=path.join(root,outRel);fs.mkdirSync(out,{recursive:true});
const registry=JSON.parse(fs.readFileSync(path.join(catalog,'unit/registry-node-check.json'),'utf8'));
const kindOf=Object.fromEntries(registry.results.map(r=>[r.id,r.kind2])),sceneOf=Object.fromEntries(registry.results.map(r=>[r.id,r.scene]));
const ids=registry.results.map(r=>r.id).filter(id=>!only.length||only.includes(id));

// 判据（跑之前写死，不按能力调；跑不过的如实留在 L6）
const PIX=0.1;              // pixelmatch 单像素 YIQ 色差阈（默认值），超过记为「变了」
const APPLY_MIN=0.002;      // 改后 vs 改前：动画区之外的变化像素占比至少 0.2%（1600×1000 视口下的游戏区约 2800 像素）
const DILATE=2;             // 动画区 = 改前状态隔 2 秒连拍两张里变了的像素，再向外扩 2 像素
const REVERT_MAX=0.002;     // 放弃后 vs 游戏原样：动画区之外的变化像素占比不超过 0.2%（动画区用游戏原样隔 2 秒连拍两张算）
const CRITERIA={
  page:'TigerMessenger/pipeline.html#scene（系统工坊真页面）→ 莫西斯湖真游戏 iframe；体素代码能力走同一个改造 Worker + 验证 Worker + cap.preview',
  target:'先在莫西斯湖上执行；湖上没有作用对象（本步 no-target，或显示层计数全为 0）时，把实践目标场景（agent/practice-targets.js 登记的，否则 node 实算记下的 town / river / loop）挂进同一个真游戏页再执行，与系统工坊实践检验同一路由',
  settle:'生成取景后先等画面稳定：每 1.2 秒拍一张，直到相邻两张差 < 1% 或最多 8 张（镜头缓动 / 场景加载尾巴），再开始取证',
  experienceApi:'工坊把经验行 POST 到开发服务 /api/workshop/experience；静态服务（python http.server）不支持 POST 会报 501——本擂台用 Playwright 对该地址回 204（替代缺席的开发接口，不影响能力本身），其余请求一律不拦',
  camera:'生成时按能力的 focus 取景一次；之后「改前 / 改后 / 游戏原样 / 放弃后」都用不带 focus 的 cap.preview / cap.show 切换，镜头不动，取景高亮清掉',
  animation:`动画区：同一状态隔 2 秒连拍两张，pixelmatch(threshold=${PIX}) 判为变了的像素再外扩 ${DILATE} 像素（浪、云、鸟、单位、烟）；2 秒与两组对比的拍摄间隔相当`,
  apply:`改前（第二张）→ 改后：动画区之外变了的像素 ≥ ${APPLY_MIN*100}% 画面（能看出能力带来的变化，不靠动画凑数）`,
  revert:`cap.revert 后游戏体素编码与进入前逐字相同；且 游戏原样 → 放弃后：动画区（游戏原样连拍）之外变了的像素 ≤ ${REVERT_MAX*100}% 画面`,
  console:'本能力窗口内 console.error 与 pageerror 均为 0（含游戏 iframe）',
  run:'本步状态 applied 或 layer、无报错；验证 Worker 结论不是 fail',
  geometry:'几何类（build.* / terrain.river-joint-rebuild）还要：候选体素编码 ≠ 改前（体素真变）、验证 Worker 的体素检查（结构 / 可达 / 屋顶等）无 fail',
  noRelax:'阈值跑前写死、不按能力调整；不过的能力 ⑦ 记 pass:false，留在 L6',
};
// 收尾② 换视角（跑前写死，只换镜头、不换判据）：默认取景下显示层只占画面边角的 10 个能力。
//   planet = 系统工坊星球页签的默认镜头（camera.planet yaw .6 / pitch .35 / distance 720）——能力目标是「天空（全局）」的；
//   layers = 镜头对准该能力显示层物体的包围盒（cap.frameLayers → 场景自己的格子取景）——挂在岛上 / 岛旁的物件、生命、工具与界面层。
const PLANET_CAM={yaw:0.6,pitch:0.35,distance:720};
const VIEWS={
  'effects.planetatmo':{planet:PLANET_CAM},'effects.skyfilm':{planet:PLANET_CAM},
  'world.cube-sphere':{layers:true},'effects.backlit-rim':{layers:true},'life.birds-orbit':{layers:true},'life.butterflies-orbit':{layers:true},
  'effects.birds':{layers:true},'grid.graph-bands':{layers:true},'tools.qa-monkey':{layers:true},'ui.lang-capsule':{layers:true},
};
CRITERIA.view='收尾②：'+Object.keys(VIEWS).join('、')+' 换视角——天空类（planetatmo、skyfilm）用星球镜头 camera.planet {yaw:0.6,pitch:0.35,distance:720}（工坊星球页签默认），其余对准显示层物体包围盒取景（cap.frameLayers）；镜头在生成后、取证前设一次，改前 / 改后 / 游戏原样 / 放弃后共用；其余判据与阈值不变';
const report={criteria:CRITERIA,base:BASE,started:new Date().toISOString(),ids:ids.length,results:{},errors:[]};

function decode(buf){return PNG.sync.read(buf);}
function ratio(a,b){const A=decode(a),B=decode(b);if(A.width!==B.width||A.height!==B.height)return 1;return pixelmatch(A.data,B.data,null,A.width,A.height,{threshold:PIX})/(A.width*A.height);}
// 变了的像素掩码（pixelmatch diffMask：只画计数的差异像素）
function mask(a,b){const A=decode(a),B=decode(b),w=A.width,h=A.height,o=new Uint8Array(w*h*4);pixelmatch(A.data,B.data,o,w,h,{threshold:PIX,diffMask:true});const m=new Uint8Array(w*h);for(let i=0;i<w*h;i++)m[i]=o[i*4+3]>0?1:0;return {m,w,h};}
function dilate({m,w,h},r){const o=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m[y*w+x])for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<w&&Y<h)o[Y*w+X]=1;}return {m:o,w,h};}
// a→b 变了、且不在动画区 anim 里的像素占比
function outside(a,b,anim){const d=mask(a,b);let n=0;for(let i=0;i<d.m.length;i++)if(d.m[i]&&!anim.m[i])n++;return n/d.m.length;}
const frac=({m})=>{let n=0;for(const v of m)n+=v;return n/m.length;};
async function jpg(buf,name){await sharp(buf).jpeg({quality:72}).toFile(path.join(out,name));return outRel+'/'+name;}

const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--mute-audio','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
let ctx,page,errs=[];
async function open(){
  if(ctx)await ctx.close().catch(()=>{});
  ctx=await browser.newContext({viewport:{width:1600,height:1000}});page=await ctx.newPage();
  page.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,200)));
  page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,200));});
  await page.route('**/api/workshop/experience',r=>r.fulfill({status:204,body:''}));
  await page.goto(BASE+'/TigerMessenger/pipeline.html#scene');
  await page.waitForFunction(()=>window.__tmPracticeReady?.()&&window.__tmArena,{},{timeout:240000});
  await page.waitForTimeout(3000);
}
const shot=async()=>{await page.waitForTimeout(1200);return page.locator('#game').screenshot({type:'png',timeout:20000});};
async function one(id){
  const t0=Date.now(),r={id,kind:kindOf[id]};
  const prep=await page.evaluate(id=>window.__tmArena.prepare(id),id);
  if(!prep.ok)return {...r,pass:false,stage:'prepare',detail:prep.detail};
  errs=[];
  const ap=await page.evaluate(s=>window.__tmArena.apply(s),sceneOf[id]);Object.assign(r,{step:ap.step,verification:ap.verification,failed:ap.failed,layers:ap.layers,layerCounts:ap.layerCounts,voxelsChanged:ap.voxelsChanged,changedCells:ap.changedCells,target:ap.target,stepError:ap.error});
  if(VIEWS[id]){await page.evaluate(()=>window.__tmArena.show('after'));r.view=VIEWS[id].planet?'planet':'layers';r.camera=await page.evaluate(v=>window.__tmArena.camera(v),VIEWS[id]);await page.waitForTimeout(1500);}
  await page.evaluate(()=>window.__tmArena.show('base'));let b1=await shot();
  for(let k=0;k<8;k++){const nx=await shot();const d=ratio(b1,nx);b1=nx;if(d<0.01)break;}
  await page.waitForTimeout(2000);const b2=await page.locator('#game').screenshot({type:'png',timeout:20000});
  await page.evaluate(()=>window.__tmArena.show('after'));const af=await shot();
  await page.evaluate(()=>window.__tmArena.show('lake'));let l1=await shot();
  for(let k=0;k<8;k++){const nx=await shot();const d=ratio(l1,nx);l1=nx;if(d<0.01)break;}
  await page.waitForTimeout(2000);const lk=await page.locator('#game').screenshot({type:'png',timeout:20000});
  const rv=await page.evaluate(()=>window.__tmArena.revert());const re=await shot();
  const animB=dilate(mask(b1,b2),DILATE),animL=dilate(mask(l1,lk),DILATE);
  const apply=outside(b2,af,animB),revert=outside(lk,re,animL);
  r.pixels={animBefore:+frac(animB).toFixed(5),animLake:+frac(animL).toFixed(5),applyRaw:+ratio(b2,af).toFixed(5),apply:+apply.toFixed(5),revertRaw:+ratio(lk,re).toFixed(5),revert:+revert.toFixed(5),applyNeed:APPLY_MIN,revertMax:REVERT_MAX};
  r.revertData=rv.dataBack;r.consoleErrors=errs.slice(0,8);
  r.shots={before:await jpg(b2,id+'-before.jpg'),after:await jpg(af,id+'-after.jpg'),reverted:await jpg(re,id+'-reverted.jpg')};
  const why=[];
  if(!['applied','layer'].includes(r.step)||r.stepError)why.push('本步 '+r.step+(r.stepError?'：'+r.stepError:''));
  if(r.verification==='fail')why.push('验证 fail：'+(r.failed||[]).join('；'));
  if(apply<APPLY_MIN)why.push(`动画区外改后变化 ${(apply*100).toFixed(3)}% < ${APPLY_MIN*100}%`);
  if(!rv.dataBack||rv.previewing)why.push('放弃后体素编码没回到原样');
  if(revert>REVERT_MAX)why.push(`动画区外放弃后差 ${(revert*100).toFixed(3)}% > ${REVERT_MAX*100}%`);
  if(errs.length)why.push('console/pageerror '+errs.length+' 条');
  if(r.kind==='geometry'&&!r.voxelsChanged)why.push('几何能力但体素没变');
  r.pass=!why.length;r.detail=why.length?why.join('；'):`擂过：动画区外改后变化 ${(apply*100).toFixed(2)}%（动画区 ${(r.pixels.animBefore*100).toFixed(2)}%），放弃后差 ${(revert*100).toFixed(3)}%，体素回原样，console 0`;
  r.ms=Date.now()-t0;return r;
}
const timeout=(ms,id)=>new Promise(r=>setTimeout(()=>r({id,pass:false,stage:'timeout',detail:'超时：'+ms/1000+' 秒内没有跑完'}),ms));
function save(){
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,1));
  if(!WRITE)return;
  const livePath=path.join(arenaDir,'registry-live.json'),prev=fs.existsSync(livePath)?JSON.parse(fs.readFileSync(livePath,'utf8')).results:{};
  const results={...(only.length?prev:{}),...report.results},vals=Object.values(results);
  fs.writeFileSync(livePath,JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),runner:'TigerMessenger/tests/registry-live-arena-browser.mjs（Playwright 实景）',criteria:CRITERIA,
    counts:{total:vals.length,pass:vals.filter(x=>x.pass).length,fail:vals.filter(x=>!x.pass).length},results},null,1)+'\n');
  for(const x of Object.values(report.results)){
    fs.writeFileSync(path.join(arenaDir,x.id+'.json'),JSON.stringify({capability:x.id,schemaVersion:1,pass:!!x.pass,
      basis:'系统工坊真页面实景擂台：apply → 截图 → revert → 截图，按 registry-live.json 表头判据（像素变化 / 回位 / console 0 / 验证不 fail / 几何体素真变）。',
      see:'TigerMessenger/src/scene-authoring/catalog/arena/registry-live.json#'+x.id,runner:'TigerMessenger/tests/registry-live-arena-browser.mjs（Playwright 实景）',test:'TigerMessenger/tests/registry-live-arena-browser.mjs',
      arena:{fixture:(x.target?'莫西斯湖真游戏页 + 实践目标场景 '+x.target:'莫西斯湖真游戏页')+(x.view?'（视角：'+(x.view==='planet'?'星球镜头':'对准显示层取景')+'）':''),report:outRel+'/report.json'},
      result:{verdict:x.pass?'擂过':'未擂过',detail:x.detail,pixels:x.pixels,shots:x.shots}},null,1)+'\n');
  }
}
try{
  await open();
  for(const [i,id] of ids.entries()){
    let r;
    for(let attempt=0;attempt<2;attempt++){
      try{r=await Promise.race([one(id),timeout(PER,id)]);}catch(e){r={id,pass:false,stage:'crash',detail:'页面异常：'+e.message.slice(0,200)};}
      if(!['timeout','crash'].includes(r.stage))break;
      r.attempts=attempt+1;try{await open();}catch(e){report.errors.push('reopen: '+e.message);}
    }
    try{await page.evaluate(()=>window.__tmArena.revert()).catch(()=>{});}catch{}
    if(VIEWS[id]?.planet)try{await page.evaluate(()=>window.__tmArena.camera({reset:true}));await page.waitForTimeout(1500);}catch{}
    r.at=new Date().toISOString();report.results[id]=r;save();
    console.log(`${i+1}/${ids.length} ${r.pass?'✓':'✗'} ${id} ${r.ms??''}ms ${r.detail}`);
  }
}catch(e){report.failure=e.message;}
report.finished=new Date().toISOString();save();
const vals=Object.values(report.results);
console.log(JSON.stringify({total:vals.length,pass:vals.filter(r=>r.pass).length,fail:vals.filter(r=>!r.pass).map(r=>r.id),out:outRel},null,1));
await browser.close();process.exit(report.failure?1:0);
