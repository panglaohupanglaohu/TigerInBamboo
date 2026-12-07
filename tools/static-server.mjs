// Minimal static file server for the TigerInBamboo workspace.
// Usage: node tools/static-server.mjs [port]   (serves the repo root)
import {createServer} from 'http';
import {createReadStream,statSync} from 'fs';
import {extname,join,normalize} from 'path';

const ROOT=normalize(join(new URL('.',import.meta.url).pathname,'..'));
const PORT=+(process.argv[2]||8931);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.wasm':'application/wasm','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.mp4':'video/mp4','.m4v':'video/mp4','.webm':'video/webm','.mov':'video/quicktime','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.map':'application/json'};

createServer((req,res)=>{
 try{
  let p=decodeURIComponent(new URL(req.url,'http://x').pathname);
  p=normalize(join(ROOT,p));
  if(!p.startsWith(ROOT)){res.writeHead(403);res.end();return;}
  let st;try{st=statSync(p);}catch{res.writeHead(404);res.end('404 '+p);return;}
  if(st.isDirectory()){p=join(p,'index.html');try{st=statSync(p);}catch{res.writeHead(404);res.end();return;}}
  const size=st.size,head=req.method==='HEAD';
  const base={'Content-Type':MIME[extname(p).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-cache'};
  const range=req.headers.range;
  if(range){
   // Single range only: bytes=a-b, bytes=a-, bytes=-n
   const m=/^bytes=(\d*)-(\d*)$/.exec(range.split(',')[0].trim());
   let start,end;
   if(m&&(m[1]||m[2])){
    if(m[1]===''){const n=+m[2];start=Math.max(0,size-n);end=size-1;if(n===0)start=size;}
    else{start=+m[1];end=m[2]===''?size-1:Math.min(+m[2],size-1);}
   }
   if(start===undefined||start>end||start>=size){res.writeHead(416,{...base,'Content-Range':`bytes */${size}`});res.end();return;}
   res.writeHead(206,{...base,'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});
   if(head){res.end();return;}
   createReadStream(p,{start,end}).pipe(res);return;
  }
  res.writeHead(200,{...base,'Content-Length':size});
  if(head){res.end();return;}
  createReadStream(p).pipe(res);
 }catch(e){res.writeHead(500);res.end(String(e));}
}).listen(PORT,()=>console.log(`static-server: http://localhost:${PORT}/ root=${ROOT}`));
