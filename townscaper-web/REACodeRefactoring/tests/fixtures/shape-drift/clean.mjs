// 反例：形状用对了，一条都不该报
export function ok(list) {
  const used = new Set(); used.add(1); if (used.has(1)) return used.size;
  const byId = new Map(); byId.set(2, 3); const v = byId.get(2);
  const arr = []; arr.push(v); arr.length; arr.includes(3);
  const plain = []; plain[0] = 1;
  const buf = new Uint8Array(4); buf[0] = 1; buf.reduce((a, b) => a + b, 0);
  return [v, arr.length, plain[0], buf.length];
}
