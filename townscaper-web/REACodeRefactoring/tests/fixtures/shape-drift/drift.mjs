// 人工构造的四种形状漂移：每一行都应该被抓到
export function a(list) {
  const used = [];                       // array
  used.add(1);                           // ← array.add
  return used;
}
export function b() {
  const seen = new Set();                // set
  return seen[3];                        // ← set[x]
}
export function c() {
  const byId = new Map();                // map
  return byId[7];                        // ← map[x]
}
export function d() {
  const plain = { ok: true };            // object
  return plain.has('x');                 // ← object.has
}
