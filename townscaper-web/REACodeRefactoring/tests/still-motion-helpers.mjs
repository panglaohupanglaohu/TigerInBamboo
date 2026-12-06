// 「先静后动」拆分的逐位对照工具：把几何体 / 普通对象摘要成 sha256，金样在拆分前的 HEAD 上生成（tools/still-motion-golden.mjs）。
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const GOLDEN = fileURLToPath(new URL('./fixtures/still-motion-golden.json', import.meta.url));
export const readGolden = () => (existsSync(GOLDEN) ? JSON.parse(readFileSync(GOLDEN, 'utf8')) : {});

const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 24);

/** BufferGeometry → { attr: {name: 'itemSize:count:hash'}, index, sphere } —— 同一着色器下逐位相同的缓冲 ⇒ 逐像素相同。 */
export function geometryDigest(g) {
  if (!g) return null;
  const attr = {};
  for (const [name, a] of Object.entries(g.attributes).sort(([x], [y]) => (x < y ? -1 : 1))) attr[name] = `${a.itemSize}:${a.count}:${a.array.constructor.name}:${sha(bytes(a.array))}`;
  const idx = g.index ? `${g.index.count}:${g.index.array.constructor.name}:${sha(bytes(g.index.array))}` : null;
  const s = g.boundingSphere;
  return { attr, index: idx, sphere: s ? sha(Buffer.from(new Float64Array([s.center.x, s.center.y, s.center.z, s.radius]).buffer)) : null };
}

/** 任意可 JSON 化的数据（含 TypedArray）→ 摘要。 */
export function valueDigest(v) {
  return sha(Buffer.from(JSON.stringify(v, (_, x) => (ArrayBuffer.isView(x) ? { t: x.constructor.name, h: sha(bytes(x)) } : typeof x === 'number' && !Number.isFinite(x) ? String(x) : x))));
}

/** 只摘要数据，不碰 Three 对象（几何体只取缓冲摘要，不含 uuid）：静层「构建动层前后不被改动」用。 */
export function deepDigest(o) {
  const seen = new WeakSet();
  const walk = (x) => {
    if (x === null || typeof x !== 'object') return typeof x === 'number' && !Number.isFinite(x) ? String(x) : x;
    if (x.isBufferGeometry) return geometryDigest(x);
    if (ArrayBuffer.isView(x)) return { t: x.constructor.name, h: sha(bytes(x)) };
    if (seen.has(x)) return '[ref]';
    seen.add(x);
    if (Array.isArray(x)) return x.map(walk);
    return Object.fromEntries(Object.keys(x).map((k) => [k, walk(x[k])]));
  };
  return valueDigest(walk(o));
}
