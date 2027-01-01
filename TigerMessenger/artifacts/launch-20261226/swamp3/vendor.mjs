export async function resolve(name,ctx,next){
 if(name==='three'||name.startsWith('three/addons/'))return {url:new URL('../../../vendor/'+(name==='three'?'three.module.js':name.replace('three/addons/','jsm/')),import.meta.url).href,shortCircuit:true};
 return next(name,ctx);
}
