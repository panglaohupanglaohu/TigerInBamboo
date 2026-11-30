// 第 58 批 c2 组测试公用：import 只读原版 REACode 模块做逐值对照、深比较（忽略计时字段）。
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const here = dirname(fileURLToPath(import.meta.url));
export const ORIG = join(here, '..', '..', 'REACode', 'src');

/** import 原版 REACode/src/<name>.js（只读）。 */
export const orig = (name) => import(pathToFileURL(join(ORIG, name + '.js')).href);

let pass = 0;
const TIMING = new Set(['ms', 'totalMs', 'tookMs']);

/** 去掉计时字段与函数，留下可比较的纯数据。 */
export function strip(v, seen = new Map()) {
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
  if (seen.has(v)) return seen.get(v);
  if (ArrayBuffer.isView(v)) return Array.from(v);
  if (v instanceof Map) { const o = []; seen.set(v, o); for (const [k, x] of v) o.push([strip(k, seen), strip(x, seen)]); return o; }
  if (v instanceof Set) return [...v].map((x) => strip(x, seen));
  if (Array.isArray(v)) { const o = []; seen.set(v, o); for (const x of v) o.push(strip(x, seen)); return o; }
  const o = {}; seen.set(v, o);
  for (const k of Object.keys(v)) { if (TIMING.has(k) || typeof v[k] === 'function') continue; o[k] = strip(v[k], seen); }
  return o;
}

/** R 实现与原版结果逐值相等（计时字段除外）。 */
export function sameAsOriginal(r, o, msg) { assert.deepStrictEqual(strip(r), strip(o), msg); pass++; }

export function ok(cond, msg) { assert.ok(cond, msg); pass++; }
export function eq(a, b, msg) { assert.deepStrictEqual(a, b, msg); pass++; }
export function done(name) { console.log(`${name}: ${pass} 条断言全部通过`); }
