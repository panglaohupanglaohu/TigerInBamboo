// 第 58 批 c3 测试小工具：两份实现逐值比较（数组 / TypedArray / 对象 / Map 递归；函数与 skip 里的键跳过）。
import assert from 'node:assert/strict';
export function deepSame(a, b, path = '$', skip = new Set()) {
  if (typeof a === 'function' && typeof b === 'function') return;
  if (a === b || (Number.isNaN(a) && Number.isNaN(b))) return;
  if (ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) {
    assert.equal(a?.length, b?.length, path + '.length');
    for (let i = 0; i < a.length; i++) if (!(a[i] === b[i] || (Number.isNaN(a[i]) && Number.isNaN(b[i])))) assert.fail(`${path}[${i}] ${a[i]} !== ${b[i]}`);
    return;
  }
  if (a instanceof Map) { assert.ok(b instanceof Map, path); assert.equal(a.size, b.size, path); for (const [k, v] of a) deepSame(v, b.get(k), `${path}<${k}>`, skip); return; }
  if (a && b && typeof a === 'object') {
    if (Array.isArray(a)) { assert.ok(Array.isArray(b), path); assert.equal(a.length, b.length, path + '.length'); a.forEach((v, i) => deepSame(v, b[i], `${path}[${i}]`, skip)); return; }
    const ka = Object.keys(a).filter((k) => !skip.has(k)), kb = Object.keys(b).filter((k) => !skip.has(k));
    assert.deepEqual(ka.sort(), kb.sort(), path + ' keys');
    for (const k of ka) deepSame(a[k], b[k], `${path}.${k}`, skip);
    return;
  }
  assert.equal(a, b, path);
}
