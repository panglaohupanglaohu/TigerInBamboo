// Keep only the newest PNG screenshots under shots/ (all subfolders), delete the rest.
// Usage: node tools/prune_shots.cjs [keep=10] [--dry]
// shots/user holds the user's own screenshots and is never touched.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'shots');
const keep = Number(process.argv[2]) || 10, dry = process.argv.includes('--dry');
const pngs = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (p !== path.join(ROOT, 'user')) walk(p); }
    else if (/\.png$/i.test(e.name)) pngs.push({ p, t: fs.statSync(p).mtimeMs, size: fs.statSync(p).size });
  }
})(ROOT);
pngs.sort((a, b) => b.t - a.t);
const drop = pngs.slice(keep);
if (!dry) for (const f of drop) fs.unlinkSync(f.p);
console.log(`${dry ? 'would delete' : 'deleted'} ${drop.length} PNG (${(drop.reduce((n, f) => n + f.size, 0) / 1e6).toFixed(0)} MB), kept ${Math.min(keep, pngs.length)}:`);
for (const f of pngs.slice(0, keep)) console.log('  ' + path.relative(ROOT, f.p));
