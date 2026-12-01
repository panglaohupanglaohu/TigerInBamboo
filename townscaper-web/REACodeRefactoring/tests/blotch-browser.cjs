const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']}),reports=[],errors=[];
try{for(const kind of ['mixed','quad']){const p=await browser.newPage({viewport:{width:1200,height:900}});p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await p.goto('http://localhost:8769/index.html?scene=terrain&on=blotch'+'&grid='+kind);await p.waitForFunction(()=>window.rea?.view?.worldMesh?.geometry.attributes.aField?.count>0,null,{polling:100});
if(await p.evaluate(()=>rea.gridKind)!==kind)throw Error('wrong grid');
const report=await p.evaluate(async()=>{const {world,view}=rea,THREE=await import('three'),renderer=view.renderer,version=world.version,geo=view.worldMesh.geometry,oldTarget=renderer.getRenderTarget(),oldOn=view.blotchOn.value,oldLevel=view.blotchLevel.value;
// Use the ACTUAL View material, identical green upward planes and only vary
// the geometric surface tag. Color/normal heuristics alone cannot pass this.
const scene=new THREE.Scene();scene.add(new THREE.AmbientLight(0xffffff,2));const camera=new THREE.OrthographicCamera(-3,3,1,-1,.1,20);camera.position.set(0,4,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);
const tags=[0,1,-1],gs=[];for(let j=0;j<3;j++){const g=new THREE.PlaneGeometry(2,2,1,1);g.rotateX(-Math.PI/2);g.translate((j-1)*2,1,0);const n=g.attributes.position.count;// r315：夹具必须补齐主材质读的全部顶点属性。原先只给 color/aField/aGI/aGlow/aVox/aBorn，
// 缺 aEdge / aBand / aMountainTone 时这三块平面只有**第一块**进帧（实测三分区面积 16384/0/0），
// changes[1] 因此恒 0 → 任何实现下都报 surface isolation failed。补齐后三分区全进帧（16384/16384/16384）。
for(const [name,size,values]of [['color',3,[.35,.6,.25]],['aField',3,[0,0,tags[j]]],['aGI',3,[1,1,1]],['aGlow',1,[0]],['aVox',1,[0]],['aBorn',1,[-100]],['aEdge',1,[1]],['aBand',1,[1]],['aMountainTone',1,[1]]]){g.setAttribute(name,new THREE.Float32BufferAttribute(Array.from({length:n},()=>values).flat(),size))}gs.push(g);scene.add(new THREE.Mesh(g,view.material))}
const rt=new THREE.WebGLRenderTarget(384,128);const draw=on=>{view.blotchOn.value=on;renderer.setRenderTarget(rt);renderer.render(scene,camera);const a=new Uint8Array(384*128*4);renderer.readRenderTargetPixels(rt,0,0,384,128,a);return a};let changes=[0,0,0];try{const off=draw(0),on=draw(1);for(let y=0;y<128;y++)for(let x=0;x<384;x++){const i=(y*384+x)*4;if(off[i]!==on[i]||off[i+1]!==on[i+1]||off[i+2]!==on[i+2])changes[Math.floor(x/128)]++}
// r314：本支行内原有的 `levelHeight phase drift` 断言已**撤除**，理由见 artifacts/coverage/blotch-tone-r314.md：
//   `level = floor(w.y/uBlotchLevel + .01)`（blotch-pattern.js:18），板高 = uBlotchLevel。默认 0.5 时抬 1 单位跨 2 块板、
//   即使把板高设成 1 也是"正好跨到下一块板"（level 换噪声域做去相关，本来就该变色）→ 旧断言在任何实现下都过不了。
//   本轮实测还发现：这个夹具里把平面整体抬 0.8（同一块板内）也会差到 53/255 —— 那是主材质里其它按世界高度变化的项
//   （surfaceShadow / cloudShadow 等）在动，不是 blotchTone；也就是说这套夹具**无法把色斑档位从其它着色项里隔出来**。
//   档位形态改用 tests/blotch-tone-gpu-browser.cjs（直编 BLOTCH_GLSL，不掺主材质）与 tests/blotch-tone.mjs（Node 移植）。
if(changes[0]||changes[2]||changes[1]<100)throw Error('surface isolation failed '+changes);if(world.version!==version||geo!==view.worldMesh.geometry)throw Error('World drift');}finally{renderer.setRenderTarget(oldTarget);view.blotchOn.value=oldOn;view.blotchLevel.value=oldLevel;rt.dispose();for(const g of gs)g.dispose()}
let cap=0,other=0;const a=geo.attributes.aField.array;for(let i=2;i<a.length;i+=3){if(a[i]===1)cap++;else other++}return {actualGrid:rea.gridKind,changes,scaledError:null,cap,other,version,levelHeight: view.blotchLevel.value}});await p.screenshot({path:`artifacts/coverage/blotch-${kind}.png`,fullPage:true});reports.push({kind,...report});await p.close()}
if(errors.length)throw Error(errors.join('\n'));fs.writeFileSync('artifacts/coverage/blotch-browser.json',JSON.stringify({reports,errors},null,2));console.log('PASS actual View material: green roof/wall unchanged, ground blotches active',reports)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
