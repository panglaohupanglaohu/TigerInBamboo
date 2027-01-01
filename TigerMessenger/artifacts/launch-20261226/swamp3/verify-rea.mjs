import {readFileSync} from 'node:fs';
const src=readFileSync('../../../../townscaper-web/REACode/src/barycentric.js','utf8');
const load=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const orig=await load(src),variant=await load(src.replace('const p1 = scale(sub(', 'const p1 = scale(add('));
console.log(orig.selfCheck());
function check(coords){
 const [a,b,c,p]=coords.map(([x,y,z=0])=>({x,y,z}));
 console.log(coords);
 for(const mod of [orig,variant]){
  const prep=mod.prepTriangle(a,b,c),w=mod.barycentric(prep,p);
  console.log(mod===orig?'original':'variant',prep.degenerate,w,mod.insideTriangle(w));
 }
}
check([[0,0],[1,0],[2,0],[0,5]]);
check([[0,0],[1,0],[0,1],[.25,.25,5]]);
check([[0,0],[1,0],[1,1],[1,1]]);
const A=[-3.6,.02,2.2],B=[3.9,.02,1.15],C=[.55,.02,-3.3];
for(const p of [A,B,C])check([A,B,C,p]);
const [a,b,c]=[A,B,C].map(([x,y,z])=>({x,y,z}));
const prep=orig.prepTriangle(a,b,c);
for(const eps of [0,1e-12]){
 let misses=0;
 for(const [l,r] of [[a,b],[b,c],[c,a]])for(let i=1;i<100;i++){
 const p=Object.fromEntries(['x','y','z'].map(k=>[k,l[k]+i/100*(r[k]-l[k])]));
 if(!orig.insideTriangle(orig.barycentric(prep,p),eps))misses++;
 }
 console.log({eps,edgeSamples:297,misses});
}
check([[0,0],[1,0],[2,0],[1,1]]);
check([[0,0],[1,0],[0,1],[.25,.25,10]]);
check([[0,0],[1,0],[1,1],[1,0]]);
check([[0,0,0],[1,0,0],[0,0,1],[.25,0,2]]);
