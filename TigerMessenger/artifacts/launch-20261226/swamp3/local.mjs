import {readFile} from 'node:fs/promises';
const web=globalThis.fetch;
globalThis.fetch=async(input,...args)=>{
 const u=new URL(input.url||input);
 if(u.protocol!=='file:'||!u.pathname.endsWith('/tiger-v3.glb'))return web(input,...args);
 const data=await readFile(u);
 return new Response(data,{headers:{'Content-Type':'model/gltf-binary','Content-Length':String(data.length)}});
};
globalThis.ProgressEvent??=class extends Event{constructor(type,init){super(type);Object.assign(this,init)}};
