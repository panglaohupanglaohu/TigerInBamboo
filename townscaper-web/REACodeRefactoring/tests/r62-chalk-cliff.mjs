// r62 cliffrock 接进共享地形：Bad North 主题新增「白崖」chalk（崖面/亮唇/底线/草顶/海 = cliff-rock CLIFF 实测色），
// 经 applyBadNorthTheme 改共享 TERRAIN 调色板（崖四档 + lip），存档主题 id 8 走 metaVer 1 的 4 位字段，旧存档逐位不变。
import assert from 'node:assert/strict';
import { World } from '../src/core/world.js';
import { PALETTES } from '../src/core/palette.js';
import { encodeWorld, decodeWorld } from '../src/world/save.js';
import { BN_PAL } from '../src/badnorth/theme.js';
import { CLIFF } from '../src/terrain/cliff-rock.js';
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const P = BN_PAL.chalk;
assert.ok(P, 'chalk theme registered');
assert.deepEqual(P.cliff[0], hex(CLIFF.face)); assert.deepEqual(P.cliff[1], hex(CLIFF.faceDeep)); assert.deepEqual(P.cliff[3], hex(CLIFF.base));
assert.equal(P.lip, hex(CLIFF.lip)); assert.equal(P.grass[0], hex(CLIFF.grass)); assert.equal(P.sea[1], hex(CLIFF.water));
const L = (h) => { const n = parseInt(h.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
assert.ok(L(P.cliff[0]) - L(P.grass[0]) > 40, 'cliff face brighter than grass (≈47)');
assert.ok(L(P.lip) > L(P.cliff[0]) && L(P.cliff[3]) < L(P.cliff[2]), 'lip brightest, base darkest');
for (const [k, v] of Object.entries(BN_PAL)) if (k !== 'chalk') assert.equal(v.lip, undefined, k + ' keeps lip = sand');

const make = () => { const w = new World({ radius: 1, cells: Array.from({ length: 8 }, (_, id) => ({ id, edgeNeighbors: [] })) }); w.palette = PALETTES.town; return w; };
const st = (bnTheme) => ({ state: { timeOfDay: 'day', bnTheme, weather: null } });
const a = make(); a.solid[2] = 3;
const chalk = encodeWorld(a, 'badnorth', st('chalk')), winter = encodeWorld(a, 'badnorth', st('winter'));
const b = make(); decodeWorld(chalk, b);
assert.equal(b.saveMeta.state.bnTheme, 'chalk'); assert.equal(encodeWorld(b, 'badnorth'), chalk, 'chalk roundtrip bitwise');
const c = make(); decodeWorld(winter, c); assert.equal(c.saveMeta.state.bnTheme, 'winter');
assert.equal(chalk.length, winter.length, 'one extra bit at most');
// 伪造：metaVer 1 却写旧主题（非规范）必须拒收
const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const pack = (parts) => parts.map(([v, n]) => v.toString(2).padStart(n, '0')).join('').match(/.{1,6}/g).map((x) => alphabet[parseInt(x.padEnd(6, '0'), 2)]).join('');
const vox = [[5, 3], [0, 2], [1, 6], [0, 1], [7, 5], [0, 1]];
const forged = (mv, th) => pack([...vox, [0, 1], [0, 1], [1, 1], [mv, 3], [0, 1], [1, 1], [0, 2], [th, mv ? 4 : 3], [0, 5], [0, 1]]);
const d = make(); decodeWorld(forged(1, 8), d); assert.equal(d.saveMeta.state.bnTheme, 'chalk');
assert.throws(() => decodeWorld(forged(1, 1), make()), /非规范/);
assert.throws(() => decodeWorld(forged(1, 9), make()), /越界/);
assert.throws(() => decodeWorld(forged(2, 1), make()), /版本/);
console.log('PASS r62-chalk-cliff: theme chalk = CLIFF, save metaVer 1 roundtrip, forged rejected');
