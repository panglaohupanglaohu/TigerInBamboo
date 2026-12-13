// 测试用假 Qwen4（仅验收后端流水线用）：模式由 prompt 内容决定。
// 若 prompt 含 "MOCK_BROKEN" 则第一次返回语法错误补丁、第二次返回正确补丁（检验自修复）；否则返回一个对 frontend/js/tiger.js 的合法补丁。
import {createServer} from 'http';
let n=0;
const ok=`PLAN: 测试补丁\n<<<PATCH frontend/js/tiger.js>>>\n<<<SEARCH>>>\nexport class Tiger {\n<<<REPLACE>>>\nexport class Tiger { // evo-mock-ok\n<<<END>>>\nDONE`;
const bad=`PLAN: 坏补丁\n<<<PATCH frontend/js/tiger.js>>>\n<<<SEARCH>>>\nexport class Tiger {\n<<<REPLACE>>>\nexport class Tiger {{{ // evo-mock-bad\n<<<END>>>\nDONE`;
const multi=`PLAN: 多组\n<<<PATCH frontend/js/tiger.js>>>\n<<<SEARCH>>>\nexport class Tiger {\n<<<REPLACE>>>\nexport class Tiger { // evo-multi-1\n<<<SEARCH>>>\nfunction shortestAngle(from, to) {\n<<<REPLACE>>>\nfunction shortestAngle(from, to) { // evo-multi-2\n<<<END>>>\nDONE`;
const split=`PLAN: 分段\n<<<PATCH frontend/js/tiger.js>>>\n<<<SEARCH>>>\nexport class Tiger {\n<<<REPLACE>>>\nexport class Tiger { // evo-split-1\n<<<END>>>\n<<<SEARCH>>>\nfunction shortestAngle(from, to) {\n<<<REPLACE>>>\nfunction shortestAngle(from, to) { // evo-split-2\n<<<END>>>\nDONE`;
createServer((req,res)=>{let b='';req.on('data',c=>b+=c);req.on('end',()=>{
  if(req.url.startsWith('/v1/models')){res.end(JSON.stringify({data:[{id:'mock'}]}));return;}
  const all=JSON.stringify(JSON.parse(b||'{}').messages||[]);n++;
  const broken=all.includes('MOCK_BROKEN')&&!all.includes('SyntaxError');
  const content=all.includes('MOCK_SPLIT')?split:all.includes('MOCK_MULTI')?multi:(broken?bad:ok);
  res.writeHead(200,{'Content-Type':'application/json'});
  res.end(JSON.stringify({id:'m'+n,object:'chat.completion',model:'mock',choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content,reasoning_content:'mock'}}],usage:{prompt_tokens:10,completion_tokens:10,total_tokens:20}}));
});}).listen(+process.argv[2]||8933,()=>console.log('mock qwen on',process.argv[2]||8933));
