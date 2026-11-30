#!/usr/bin/env node
/**
 * pixprobe.mjs — 从抽出来的帧 PNG 里量数字（不靠眼睛估）。重构自 REACode/tools/pixprobe.mjs。
 *
 *   node tools/pixprobe.mjs foam   <png...>
 *   node tools/pixprobe.mjs badge  <png...>
 *   node tools/pixprobe.mjs area   <png...>
 *   node tools/pixprobe.mjs color  <png...>
 *   node tools/pixprobe.mjs crop x y w h scale out.png <png>
 *
 * 与原版差异：原版启动写死路径的 Chrome + playwright 并依赖 /tmp/vidcap/probe.html 宿主页解码；
 * 这里用 node 自带 zlib 解/编 PNG（8 位、非隔行；灰/灰α/RGB/RGBA/调色板），算法在 src/tools/pixprobe-core.js。
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { probeImage, cropImage, PIXPROBE_MODES } from '../src/tools/pixprobe-core.js';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decodePNG(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('不是 PNG');
  let p = 8, W = 0, H = 0, depth = 0, type = 0, interlace = 0, palette = null, trns = null; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), tag = buf.toString('latin1', p + 4, p + 8), body = buf.subarray(p + 8, p + 8 + len);
    if (tag === 'IHDR') { W = body.readUInt32BE(0); H = body.readUInt32BE(4); depth = body[8]; type = body[9]; interlace = body[12]; }
    else if (tag === 'PLTE') palette = body;
    else if (tag === 'tRNS') trns = body;
    else if (tag === 'IDAT') idat.push(body);
    else if (tag === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8 || interlace) throw new Error(`只支持 8 位非隔行 PNG（depth=${depth} interlace=${interlace}）`);
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!ch) throw new Error('未知颜色类型 ' + type);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = W * ch, px = new Uint8Array(stride * H);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride, up = row - stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[row + x - ch] : 0, b = y ? px[up + x] : 0, c = x >= ch && y ? px[up + x - ch] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[row + x] = v & 255;
    }
  }
  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const s = i * ch, t = i * 4;
    if (type === 6) { out[t] = px[s]; out[t + 1] = px[s + 1]; out[t + 2] = px[s + 2]; out[t + 3] = px[s + 3]; }
    else if (type === 2) { out[t] = px[s]; out[t + 1] = px[s + 1]; out[t + 2] = px[s + 2]; out[t + 3] = 255; }
    else if (type === 0) { out[t] = out[t + 1] = out[t + 2] = px[s]; out[t + 3] = 255; }
    else if (type === 4) { out[t] = out[t + 1] = out[t + 2] = px[s]; out[t + 3] = px[s + 1]; }
    else { const k = px[s]; out[t] = palette[k * 3]; out[t + 1] = palette[k * 3 + 1]; out[t + 2] = palette[k * 3 + 2]; out[t + 3] = trns && k < trns.length ? trns[k] : 255; }
  }
  return { data: out, width: W, height: H };
}

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(tag, body) {
  const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
  const tb = Buffer.concat([Buffer.from(tag, 'latin1'), body]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(tb));
  return Buffer.concat([len, tb, crc]);
}
export function encodePNG({ data, width: W, height: H }) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) Buffer.from(data.buffer, data.byteOffset + y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mode = process.argv[2];
  const files = process.argv.slice(3);
  const cropArgs = mode === 'crop' ? files.splice(0, 6) : null;
  if (!PIXPROBE_MODES.includes(mode) || !files.length) {
    console.error('usage: node tools/pixprobe.mjs <foam|badge|area|color> <png...> | crop x y w h scale out.png <png>');
    process.exit(1);
  }
  for (const f of files) {
    const img = decodePNG(fs.readFileSync(f));
    if (mode === 'crop') {
      const [cx, cy, cw, ch, sc] = cropArgs.slice(0, 5).map(Number);
      fs.writeFileSync(cropArgs[5], encodePNG(cropImage(img, cx, cy, cw, ch, sc)));
      console.log('crop ->', cropArgs[5]);
      continue;
    }
    console.log(JSON.stringify({ file: f.split('/').pop(), ...probeImage(mode, img) }));
  }
}
