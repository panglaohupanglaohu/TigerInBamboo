export const MAX_FLOORS = 6;
export const FLOOR_HEIGHT = 4.05;

export function bayHeights(value) {
  if (Number.isInteger(value) && value >= 0 && value <= 7)
    return [0,1,2].map(i => (value >> i) & 1);
  if (!Array.isArray(value) || value.length !== 3 ||
      ![...value].every(h => Number.isInteger(h) && h >= 0 && h <= MAX_FLOORS))
    throw Error('开间层数无效');
  return [...value];
}

export const neighbors=[[1,0],[-1,0],[0,-1],[0,1]];

export function deckPlots(value) {
  if(!Array.isArray(value?.[0]))return bayHeights(value).map((h,i)=>[i-1,0,h]);
  const keys=new Set();
  for(const plot of value){
    if(!Array.isArray(plot)||plot.length!==3||!plot.every(Number.isSafeInteger))throw Error('木台数据无效');
    const [x,z,h]=plot,key=`${x},${z}`;
    if(keys.has(key)||h<0||h>MAX_FLOORS||(!x&&z>0))throw Error('开间重叠、超高或占用栈桥');
    keys.add(key);
  }
  if(!keys.has('0,0'))throw Error('保留桥头木台作为入口');
  const queue=[[0,0]];
  keys.delete('0,0');
  for(const [x,z] of queue)for(const [dx,dz] of neighbors){
    if(keys.delete(`${x+dx},${z+dz}`))queue.push([x+dx,z+dz]);
  }
  if(keys.size)throw Error('请先拆除外侧木台，保持与栈桥相连');
  return value.map(p=>[...p]);
}

// A storey shares one frame across all occupied bays, but only exposed tops get a ridge.
export function bayStoreys(heights) {
  const storeys = [];
  for (let level = 1; level <= Math.max(...heights); level++) {
    storeys.push({level,frames:runs(heights.map(h=>h>=level)),roofs:runs(heights.map(h=>h===level))});
  }
  return storeys;
}

export function bayRuns(mask) {
  return runs(bayHeights(mask));
}

function runs(occupied) {
  const runs = [];
  let i = 0;
  while (i < occupied.length) {
    if (occupied[i]) {
      const first = i;
      while (i < occupied.length && occupied[i]) i++;
      const last = i - 1;
      runs.push({ first, last, center: (first + last - 2) * 1.5, count: last - first + 1 });
    } else {
      i++;
    }
  }
  return runs;
}

export function bayFrame(count) {
  if (!Number.isInteger(count) || count < 1)
    throw new Error('count must be a positive integer');
  const half = count * 1.5;
  const axes = Array.from({ length: count + 1 }, (_, i) => -half + i * 3);
  const intervals = Math.ceil(16 * count / 3);
  const roofSteps = count * 6 + 6;
  return { half, axes, intervals, roofSteps };
}
