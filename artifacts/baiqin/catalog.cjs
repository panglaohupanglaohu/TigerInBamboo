const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});try{
const p=await b.newPage({viewport:{width:1160,height:700}});
await p.route('**/*',r=>r.request().method()==='GET'&&r.request().url().startsWith('http://localhost:8931/')?r.continue():r.abort());
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,300))});
p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:8931/baiqin.html?creek');
await p.selectOption('select','whiteeye');
await p.screenshot({path:'register.png'});
await p.click('#go');
await p.waitForFunction(()=>window.__dbg?.birds,null,{timeout:12000});
console.log(await p.evaluate(()=>{const {birds,director}=__dbg;
if(birds.views[director.birdIndex].id!=='BQ013'||new Set(birds.flock.map(b=>b.id)).size!==93)throw Error('bad catalog');
return birds.flock.length}));
for(let i=0;i<7;i++){
 if(i)await p.keyboard.press('ArrowRight');
 await p.waitForFunction(()=>__dbg.director._blend===1);
 await p.evaluate(()=>{const {director:d,camera:c}=__dbg;for(let i=0;i<40;i++)d.update(.04)});
 await p.waitForTimeout(150);
 if(!i)await p.addStyleTag({content:'.ie-hud,.hud,.agent-panel,.collapsible{visibility:hidden}'});
 await p.screenshot({path:'more'+i+'.png'});
}
console.log(await p.evaluate(()=>{
 const {birds,director}=__dbg;
 const b=birds.flock[0];
 for(let i=0;i<55;i++)birds.update(1/30,b.home);
 if(b.travel!==1)throw Error("no flight");
 for(let i=0;i<210;i++)birds.update(1/30);
 if(b.travel!==0 || b.root.position.distanceTo(b.home)>.0001)throw Error("bad landing");
 document.querySelector('[data-preset=follow]').click();
 return [director.preset,document.querySelector('#ie-hud').className,"return ok"];
}));
}finally{await b.close()}})()
