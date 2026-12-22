// Resource dependencies are independent of learning chronology. A resource
// has one active producer. Style alternatives are resolved before planning.
export function resourceGraph(nodes){
 const byId=new Map(),producer=new Map();
 for(const n of nodes){
  if(!n.id||byId.has(n.id)||!n.writes?.length)throw Error('缺少输出或重复节点 '+n.id);
  byId.set(n.id,n);
  for(const key of n.writes){
   if(producer.has(key))throw Error('重复生产资源 '+key);
   producer.set(key,n);
  }
 }
 const order=[],active=new Set(),done=new Set();
 function visit(n){
  if(done.has(n))return;
  if(active.has(n))throw Error('资源依赖成环 '+n.id);
  active.add(n);
  for(const k of n.reads)if(producer.has(k))visit(producer.get(k));
  active.delete(n);done.add(n);order.push(n);
 }
 nodes.forEach(visit);
 function plan(target,available=[]){
  const needed=new Set(),known=new Set(available),missing=new Set();
  function requireNode(n){
   if(!n)throw Error('未知目标 '+target);
   if(needed.has(n))return;
   needed.add(n);
   for(const key of n.reads)if(!known.has(key)){
    if(producer.has(key))requireNode(producer.get(key));else missing.add(key);
   }
  }
  requireNode(byId.get(target));
  return {steps:order.filter(n=>needed.has(n)).map(n=>n.id),missing:[...missing]};
 }
 function impact(changes){
  const dirty=new Set(changes),rebuild=[],keep=[];
  for(const n of order){
   if(n.reads.some(k=>dirty.has(k))){
    rebuild.push(n.id);n.writes.forEach(k=>dirty.add(k));
   }else keep.push(n.id);
  }
  return {rebuild,keep};
 }
 return {order,plan,impact};
}
