const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs');
process.chdir(__dirname);
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
const page=await browser.newPage({viewport:{width:1440,height:480}});
for(const [name,frame,title] of [['snow','135-0','溪岸 · 4.5 秒'],['walk','165-1','涉水 · 5.5 秒'],['bank','210-2','上岸 · 7 秒']]){
await page.setContent(`<meta charset=utf-8><style>body{background:#172224;color:#ede7db;margin:0;display:flex;font:19px system-ui}section{width:50%;padding:14px;box-sizing:border-box}img{width:100%;display:block;margin-top:12px}span{float:right;color:#a7bdb7;font-size:16px}</style>`+['base','creek-r1'].map((id,i)=>`<section><span>${title}</span>${i?'第一轮候选 · Glimmer':'原版'}<img src="data:image/jpeg;base64,${fs.readFileSync(id+frame+'.jpg').toString('base64')}"></section>`).join(''));
await page.screenshot({path:name+'.png'})}
}finally{await browser.close()}})()
