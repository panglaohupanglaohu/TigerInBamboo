import {shoreRing} from './shore-ring.js';
import {auditShoreColumns} from './shore-columns.js';
import {indexSurface} from './surface-index.js';
import {connectedWater} from './connected-water.js';
import {cutWater} from './cut-water.js';
import {shoreline} from './shoreline.js';
import {heightAt} from './locate.js';
import {createAddressMap} from './address.js';

export function auditPolarShore({pos,ix,level,rings,segments,scales,town}, includePoints=false,onSurface){
  if(!Number.isInteger(rings)||rings<1||!Number.isInteger(segments)||segments<3)throw Error('环/段数非法');
  if(!Number.isFinite(level))throw Error('水位非有限值');
  const stride=segments+1,total=(rings+1)*stride;
  if(pos.length!==total*3)throw Error('顶点长度不匹配');
  for(let i=0;i<pos.length;i++)if(!Number.isFinite(pos[i]))throw Error('坐标含非有限值');
  if(ix.length%3!==0)throw Error('索引长度非三角面倍数');
  for(let i=0;i<ix.length;i++)if(!Number.isInteger(ix[i])||ix[i]<0||ix[i]>=total)throw Error('索引越界');
  const vx=[],vz=[],h=[],faces=[];
  const ids=new Array(total);
  for(let i=0;i<total;i++){
    const j=i<stride?0:i%stride===segments?i-segments:i;
    if(i!==j){
      for(let k=0;k<3;k++)if(Math.abs(pos[i*3+k]-pos[j*3+k])>=1e-5)throw Error('焊接缝隙过大');
      ids[i]=ids[j];continue;
    }
    ids[i]=vx.length;vx.push(pos[3*i]);vz.push(pos[3*i+2]);h.push(pos[3*i+1]);
  }
  for(let i=0;i<ix.length;i+=3){
    const v0=ids[ix[i]],v1=ids[ix[i+1]],v2=ids[ix[i+2]];
    if(v0===v1||v1===v2||v0===v2)continue;
    const ax=vx[v1]-vx[v0],az=vz[v1]-vz[v0],bx=vx[v2]-vx[v0],bz=vz[v2]-vz[v0];
    if(ax*bz-az*bx<=0)throw Error('三角面朝向异常');
    faces.push({id:faces.length,v0,v1,v2});
  }
  const grid=indexSurface({vx,vz,faces,res:2});
  const {wet,overflow}=connectedWater(grid,h,level,0);
  if(overflow)throw Error('水面溢出边界');
  const wetCount=wet.reduce((a,b)=>a+b,0);
  if(wetCount===0)throw Error('无湿润区域');
  const {positions,indices}=cutWater(grid,h,level,wet);
  if(indices.length===0)throw Error('无水方面');
  const {closed,loops}=shoreline(positions,indices);
  if(!closed)throw Error('岸线未闭合');
  if(loops.length!==1)throw Error('岸线环数异常');
  const map=createAddressMap(grid,h,scales);
  let maxError=0;
  for(const p of loops[0]){
    const a=map.at(p.x,p.z);
    if(!a)throw Error('岸点地址为空');
    const refs=[map.fromFace(a.face),map.fromPlot(a.plot),map.fromVoxel(a.voxel),map.fromHex(a.hex)];
    for(const r of refs){
      if(!r||!Number.isFinite(r.x)||!Number.isFinite(r.y)||!Number.isFinite(r.z))throw Error('逆算地址无效');
      const ex=Math.abs(r.x-p.x),ey=Math.abs(r.y-level),ez=Math.abs(r.z-p.z);
      maxError=Math.max(maxError,ex,ey,ez);
      if(ex>=1e-6||ey>=1e-6||ez>=1e-6)throw Error('逆算坐标偏差超限');
    }
  }
  onSurface?.(grid,h,level,{positions,indices});
  const s=map.at(loops[0][0].x,loops[0][0].z);
  return{...(includePoints?{points:loops[0]}:{}),level,sourceFaces:ix.length/3,waterFaces:indices.length/3,shorePoints:loops[0].length,loops:loops.length,maxError,sample:s,
    town:town ? {...auditShoreColumns(loops[0],town),ring:shoreRing(loops[0],town,3)} : null};
}
