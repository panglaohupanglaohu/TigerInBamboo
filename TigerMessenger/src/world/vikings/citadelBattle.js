import {distributeRiders,positionRiders} from './riderSpacing.js';
// 维京远征 · 高山圣城之战 + 龙纛反击（2026-11-09，规划 §4.3 / §5，P4–P5）。
// 舞台：ReaBattleStage（REA Battle 原样）罩住新城、前港和旧城；scale 8 → 一格约 8 m、一层 4 m、人约 1.4 m。
// 维京人：大船在锚地，REA 长船分波登陆；每波从两船舱内扣人（同苔庭）。
// 与霸天合作（REA 只有两队，霸天不进单位表）：霸天每发炮弹（batianFleet.snapshot().fireLog 的 point）落点 1.2 格内的守军掉 2 血，
//   掉光即阵亡；开打时若霸天空闲，请它出征圣城（fleet.start('citadel')）。
// 旧城源源不断补兵：每 20 s 在旧城格（citadel-target-old-city 所在）用 battle.spawnSquad 出一队 8 人守军（REA 的 #spawn / #flag，vendor 只加了这个公开入口），
//   同屏守军 ≤ 120；REA 小队会按自己的流场去迎击。
// 龙纛（《绍宋》尧山之战：龙纛前移、班直金甲护纛结阵稳进、敌阵一垮全线溃退）：
//   开战 60 s 或新城失守 1 栋 → 旧城门出龙纛队：矛 / 盾刀 / 弓三队 × 12 人，全员 unit-tier 3 金盔金盾 + 深红漆片胸甲（u.bodyColor，矛 / 盾刀 / 弓各一档），
//   矛队旗放大 ×2.5、明黄朱红盘龙纹 = 龙纛；三队目标格沿旧城 → 登陆滩逐段前移（前排站稳再进）。
//   望纛而进：纛 3 格内的守军眩晕时间减半；溃退：上岸维京人阵亡过半或龙纛推到滩头 → 维京人回船，两船起锚离开。
import * as THREE from 'three';
import { ReaBattleStage, SOLDIER_HEIGHT_M } from '../rea/reaBattleStage.js?v=smoke-r7';
import { romanizeMossDefenders } from './mossDefenders.js';
import { createVikingWarshipBoat } from './vikingWarshipBoat.js';
import { createDragonRig, syncDragonRig, cavalryFootprint } from './dragonRig.js?v=cav-r2';
import { sfxDragonHorn, sfxWarDrumBeat } from '../../audio/worldSfx.js';
import { qinScore,setCitadelWarBgm } from '../../audio/sfx.js';
import { repairReach } from '../../vendor/townscaper-rea-refactoring/src/terrain/walk-reach.js';
import { createShipPilot, VOYAGE_TIMING } from './vikingVoyage.js';
import { formSquad, blockSlots, assignSlots, claimCells, fitToCell, cavalrySlots, assignCavalry, cavalryShape, turnToward } from './squadFormation.js?v=cav-r1';

const playBgm = () => setCitadelWarBgm(true), stopBgm = () => setCitadelWarBgm(false);   // 战斗 BGM 独占音乐（用户指定曲目，见 audio/sfx.js）

const GOLD = '#d9b44a';   // 金盔 / 金盾（tier 3 外观）
const LACQUER = { pike: '#8a2a20', foot: '#7a221a', bow: '#5e1a14' };   // 深红漆片胸甲：矛 / 盾刀 / 弓三阵各一档，压暗于罗马红守军 #9e2f2a
import { crownSquad } from './dragonBanner.js';

export function createCitadelBattle({ scene, camera, dir, oldCity, fleet, takeFromShips, giveToShips, pool, landingDir = null, portDir = null, seconds = 360, motherShips = [] }) {
  const stage = new ReaBattleStage({ scene, dir, camera, name: 'viking-citadel-battle', scale: 8, gridRadius: 14, unitHeightM: SOLDIER_HEIGHT_M, boatFactory: createVikingWarshipBoat }).start();   // 人 1.2 m（与罗马纸士兵一致，原 1.7 m）
  const b = stage.battle, inv = stage.anchor.matrixWorld.clone().invert(), local = (w) => stage.worldToStage(w, new THREE.Vector3());   // 贴球舞台坐标
  // 长船从停在旧城码头的李白号 / Duke 号出发
  if (motherShips.length) stage.view.boatOrigins = () => motherShips.map((sh) => local((sh.posWorld || sh.root.getWorldPosition(new THREE.Vector3())).clone()));
  // 登陆点：旧港口（old-port）。REA 按离它最近的可泊滩安排长船靠岸
  if (portDir) {
    const R = stage.anchor.getWorldPosition(new THREE.Vector3()).length();
    const portLocal = local(portDir.clone().normalize().multiplyScalar(R));
    stage.view.landingFocus = () => portLocal;
  }
  stage.view.hideDamageNumbers = true;   // 满屏 +4/+10 飘字太乱
  const roman = romanizeMossDefenders(stage, scene.getObjectByName('saihoji-phalanx-battle'));   // 圣城红衣驻军原地接管成 REA 守军
  const seen = new WeakSet(), landing = [];
  let hud = null, morale = 100, lastNoPlan = 0, hudT = 0, result = null;
  const dragonKilled = new Set();
  const log0 = [`守军：${roman.report.join(' · ')}`];
  let boatSeq = 0, formT = 0, bgmOn = false, t = 0, nextReinforce = 20, fireIndex = fleet?.snapshot?.()?.fireLog?.length || 0, dragon = null, routed = false, done = false, landedTotal = 0, log = [...log0];
  const cellNear = (x, z, minLevel = 1) => { let best = null, bd = 1e9; for (const c of stage.grid.cells) { if (stage.world.top(c) < minLevel) continue; const d = Math.hypot(c.cx - x, c.cz - z); if (d < bd) { bd = d; best = c; } } return best; };
  const oldCellAt = () => { if (!oldCity) return null; const p = local(new THREE.Box3().setFromObject(oldCity).getCenter(new THREE.Vector3())); return cellNear(p.x, p.z, 2); };
  const oldCell = oldCellAt() || cellNear(0,0);
  let chargeMusic=false;
  // 只在走得上城堡的滩头登陆（REA 默认会选到四周封死的孤滩，维京人上岸后原地发呆）
  const reachCache = new Map();
  if (oldCell) stage.view.landingOk = (c) => { let r = reachCache.get(c.id); if (r === undefined) { r = !!b.navigation.plan({ x: c.cx, z: c.cz, navFloor: stage.world.top(c) }, oldCell, stage.world.top(oldCell)); reachCache.set(c.id, r); } return r; };
  // 请霸天出征圣城：霸天要开局后（gameStarted）且空闲才接令；没接上就每 5 s 再请一次，接上记一笔
  let askAt = -1e9, batianJoined = false;
  const askBatian = () => { if (!fleet || batianJoined) return; const sn = fleet.snapshot?.(); if (sn?.target === 'citadel' && sn.phase !== 'idle') { batianJoined = true; log.push(`霸天舰队到场（${sn.phase}）`); return; } if (t - askAt < 5) return; askAt = t; try { if (fleet.start?.('citadel')) log.push('霸天接令出征圣城'); } catch {} };

  function batianStrikes() {
    const fl = fleet?.snapshot?.()?.fireLog; if (!fl) return;
    for (; fireIndex < fl.length; fireIndex++) {
      const p = fl[fireIndex]?.point; if (!p) continue;
      const q = local(new THREE.Vector3().fromArray(p));
      for (const u of b.units) if (!u.dead && u.team === 0 && Math.hypot(u.x - q.x, u.z - q.z) < 1.2) { u.hp -= 2; if (u.hp <= 0) { u.dead = true; u.corpseRot = Math.random() * 6.28; } }
    }
  }
  // 推进线按 REA 导航的可达性选点：只取与旧城同一连通块的陆地格，朝滩头贪心前进。
  // 直线插值会落在断开的格子上 → nav.plan 返回 null → 龙纛原地不动（卡住的根因）。
  function dragonSteps(probe, beach) {
    const nav = b.navigation, W = stage.world, top = (c) => W.top(c), d = (p, q) => Math.hypot(p.cx - q.cx, p.cz - q.cz);
    // 目标：登陆滩（有登陆点时）→ 船的预定滩头（boat.land，船一出就有，不用等上岸）→
    // 兜底才是"离旧城最远可达格"，但排除比旧城更高的格——前沿是朝海下压，不是上山顶（用户实测：兜底曾把龙纛带上山顶）
    const berthCells = (b.boats || []).map((bt) => bt.land).filter((c) => c && top(c) >= 1);
    const order = beach ? [beach, ...berthCells.filter((c) => c !== beach)]
      : berthCells.length ? berthCells.slice(0, 8)
      : landCells.filter((c) => c !== oldCell && top(c) <= top(oldCell)).sort((p, q) => d(q, oldCell) - d(p, oldCell)).slice(0, 60);
    let plan = null, goal = null;
    for (const c of order) { const p = nav.plan(probe, c, top(c)); if (p) { plan = p; goal = c; break; } }
    if (!plan) { log.push('龙纛路线：没有导航可达的目标，原地待命'); return [oldCell]; }
    // 沿导航搜索树取出格子序列（与维京人寻路同一棵树）
    const cells = [];
    for (let id = plan.from.id, k = 0; id >= 0 && k < nav.graph.nodes.length; k++) {
      const node = nav.graph.nodes[id];
      if (node.cell && cells.at(-1) !== node.cell) cells.push(node.cell);
      const next = plan.tree.next[id];
      if (next < 0) break;
      id = next;
    }
    log.push(`龙纛路线：导航可达 ${cells.length} 格（${cells.length > 1 ? '沿导航' : '无可达路线，原地待命'}）`);
    if (cells.length < 2) return [oldCell];
    const n = Math.min(5, cells.length), steps = [];
    for (let k = 1; k <= n; k++) { const c = cells[Math.round(k * cells.length / n) - 1]; if (c && c !== steps.at(-1)) steps.push(c); }
    return steps;
  }


  function advanceDragon(why) {
    dragon.k++; dragon.hold = 0; dragon.mark = null;
    const c = dragon.steps[dragon.k];
    log.push(`龙纛推进到第 ${dragon.k + 1} 段（${why === 'stall' ? '卡住，跳段' : '站稳'}）`);
    sfxWarDrumBeat(stage.toWorld(c.cx, 0.5, c.cz));
  }
  function spawnDragon() {
    if (!oldCell) return;
    // 2026-12-08 用户：龙纛下压改为 18 骑（原 3 队 × 12 步兵）——槊骑 6（含纛手）/ 刀盾骑 6 / 弓骑 6，全员骑披锦战马
    const common = { cell: oldCell, tier: 3 };
    const pike = b.spawnSquad({ ...common, size: 6, pike: true, flagScale: 1.8, flagStyle: 2, bodyColor: LACQUER.pike });   // ×1.8：杆高约 8.6 m，纛与人同框（×2.5 时 12 m，纛悬在队伍上方脱节）
    const foot = b.spawnSquad({ ...common, size: 6, bodyColor: LACQUER.foot, flagStyle: 0 });
    const bow = b.spawnSquad({ ...common, size: 6, bodyColor: LACQUER.bow, archer: true, flagStyle: 1 });
    if (!pike) return;
    crownSquad(pike);
    pike.members[0].bodyScale = 1.25;   // 纛手
    // 旗杆顶的白色菱形标记（REA 选队标记）悬在骑兵头顶像飞掷物——龙纛三队不画
    for (const sq of [pike, foot, bow]) if (sq) sq.flag.userData.marker.visible = false;
    // 推进线：旧城 → 最近的登陆滩，分 5 段
    const beach = landing.length ? landing[0] : null;
    // REA walk-reach：旧城 → 滩头沿忽略高度的 BFS 路线把每条崖边低侧加台 / 高侧削台，
    // 舞台世界（不可见导航层）修出单步可跨的下山道；单位仍由 visualOffset 贴真实山面。
    const focus = stage.view.landingFocus?.(), targetCell = beach || (focus ? cellNear(focus.x, focus.z, 1) : null);
    if (targetCell && oldCell) {
      const rr = repairReach(stage.world, oldCell, targetCell, { maxStep: 1 });
      log.push(`龙纛下山道：${rr.ok ? `补 ${rr.raised.length} 级` : `修不通（${rr.reason || '仍不可达'}）`}，可达面 ${Math.round((rr.after?.share || 0) * 100)}%`);
      if (rr.raised.length) stage.worldMesh?.rebuild?.();
    }
    const steps = dragonSteps(pike.members[0], beach || targetCell);
    dragon = { squads: [pike, foot, bow], steps, k: 0, hold: 0, fp: cavalryFootprint(stage), shape: 'chevron', formT: 9 };
    // 骑兵：人少（18 骑顶原 36 人）→ 每骑 3 倍血；马速 ×1.5；分离半径按马身宽；逐骑记兵种（阵位按兵种入位）
    for (const [sq, role] of [[pike, 'pike'], [foot, 'foot'], [bow, 'bow']]) { sq.tmCavalry = true; for (const u of sq.members) { u.tmRole = role; u.max = u.hp = (u.max || 3) * 3; u.tmSpeed = 1.5; u.radius = Math.max(u.radius ?? 0.055, dragon.fp.radius); } }
    pike.members[0].tmRole = 'banner';
    distributeRiders(stage,dragon.squads.flatMap(s=>s.members),oldCell,beach);
    // 龙纛士兵与维京人同一套寻路（u.tmViking → u.tmGoal），每个单位逐人设目标
    for (const sq of dragon.squads) for (const u of sq.members) { u.tmViking = true; u.tmDragon = true; }
    // 龙纛队形象：每个 REA 单位挂一个唐式甲士模型（dragonRig.js）
    for (const [sq, kind] of [[pike, 'pike'], [foot, 'foot'], [bow, 'bow']]) for (const u of sq.members) u.tmRig = createDragonRig(stage, kind);
    const at0 = stage.toWorld(oldCell.cx, 0.5, oldCell.cz);
    sfxDragonHorn(at0);   // 出阵号角
    hud = document.createElement('div');
    hud.id = 'dragon-morale-hud';
    hud.style.cssText = 'position:fixed;left:14px;top:172px;z-index:5;background:rgba(255,255,255,.9);color:#1d2f36;border-radius:10px;padding:6px 12px;font:13px/1.5 -apple-system,system-ui,"PingFang SC",sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.15);pointer-events:none';
    document.body.appendChild(hud);
    log.push('龙纛出旧城');
  }
  // ---- 阵型：按建筑与山势排兵 ----
  const top = (c) => stage.world.top(c);
  // 龙纛三队认领格子：目标没变就沿用上次结果（避免每帧重算导致队伍在相邻格间来回换）
  let claimKey = '', claimed = null;
  function claimDragonCells(wants) {
    const key = wants.map((c) => c?.id ?? '-').join(',');
    if (key === claimKey && claimed) return claimed;
    const lead = (sq) => sq.members.find((u) => !u.dead && !u.fall) || sq.members[0];
    claimed = claimCells(wants, stage.grid.cells, { face: dragon.squads[0].tmFace ?? 0, reach: (cc, i) => top(cc) >= 1 && !!b.navigation.plan(lead(dragon.squads[i]), cc, top(cc)) });
    claimKey = key; return claimed;
  }
  // 骑兵布阵：18 骑按一个整体排阵（不再一队一格——一匹马就有一格长）。阵心 = anchor 格心，
  // 每骑的阵位落在哪个格就认领哪个格当导航目标（u.tmGoal），格内余量走 u.tmSlot；阵位落在海里 / 崖下 / 走不到的，收回阵心格。
  function formCavalry(anchor, face, shape) {
    const riders = dragon.squads.flatMap((sq) => sq.members).filter((u) => !u.dead && !u.fall && !u.onBoat);
    if (!riders.length || !anchor) return;
    const f = turnToward(dragon.face, face, 0.7); dragon.face = f; dragon.shape = shape;
    const plan = cavalrySlots(riders.length, f, shape, dragon.fp), slots = assignCavalry(riders, plan, { x: anchor.cx, z: anchor.cz });
    const floor = top(anchor), occupied=new Set();
    const usable = (cell,u) => stage.trueY.has(cell.id) && !stage.houseCells.has(cell.id)
      && !stage.world.topIsBuilt(cell) && top(cell)>=1 && Math.abs(top(cell)-floor)<=2
      && !!b.navigation.plan(u,cell,top(cell));
    let pulled = 0;
    riders.forEach((u, i) => {
      const s = slots[i], px = anchor.cx + s.x, pz = anchor.cz + s.z, cell = stage.view.index.cellAt(px, pz);
      if (cell && !occupied.has(cell.id) && usable(cell, u)) { occupied.add(cell.id); u.tmGoal = cell; u.tmSlot = { x: (px - cell.cx)*.55, z: (pz - cell.cz)*.55 }; }
      else {
        const near=stage.grid.cells.filter(c=>!occupied.has(c.id)&&stage.trueY.has(c.id)&&!stage.world.topIsBuilt(c)&&Math.hypot(c.cx-anchor.cx,c.cz-anchor.cz)<5)
          .sort((a,b)=>Math.hypot(a.cx-px,a.cz-pz)-Math.hypot(b.cx-px,b.cz-pz));
        const free=near.find(c=>usable(c,u));
        u.tmGoal=free||stage.view.index.cellAt(u.x,u.z);
        if(u.tmGoal)occupied.add(u.tmGoal.id);
        u.tmSlot={x:0,z:0};pulled++;
      }
      u.tmFaceHold = s.hold;
    });
    dragon.pulled = pulled;
  }
  // 在目标格附近挑「高处、靠己方一侧、导航可达」的格子占位：山势高的格子有视野也难被冲
  function pickGround(unit, target, from) {
    const cands = stage.grid.cells.filter((c) => top(c) >= 1 && Math.hypot(c.cx - target.cx, c.cz - target.cz) < 2.4)
      .map((c) => ({ c, s: top(c) * 1.5 - Math.hypot(c.cx - from.x, c.cz - from.z) * 0.35 - Math.hypot(c.cx - target.cx, c.cz - target.cz) * 0.25 }))
      .sort((p, q) => q.s - p.s).slice(0, 6);
    for (const { c } of cands) if (b.navigation.plan(unit, c, top(c))) return c;
    return target;
  }
  function formUp() {
    const vikLand = b.units.filter((u) => !u.dead && u.team === 1 && !u.onBoat && !u.fall);
    const lc = (arr) => ({ x: arr.reduce((s, u) => s + u.x, 0) / arr.length, z: arr.reduce((s, u) => s + u.z, 0) / arr.length });
    // 守军 / 龙纛：每队按兵种排阵，朝最近的来敌列队（矛在前、盾刀次之、弓在后）
    for (const sq of b.squads) {
      if (sq.tmCavalry) continue;   // 龙纛骑兵整体布阵（formCavalry），不走一队一格的步兵方阵
      const m = sq.members.filter((u) => !u.dead && !u.fall); if (!m.length) continue;
      const c = lc(m);
      let face = null;
      if (vikLand.length) { const e = vikLand.reduce((best, v) => (!best || Math.hypot(v.x - c.x, v.z - c.z) < Math.hypot(best.x - c.x, best.z - c.z) ? v : best), null); face = Math.atan2(e.x - c.x, e.z - c.z); }
      else if (landing.length) { const l = landing.reduce((best, g) => (!best || Math.hypot(g.cx - c.x, g.cz - c.z) < Math.hypot(best.cx - c.x, best.cz - c.z) ? g : best), null); face = Math.atan2(l.cx - c.x, l.cz - c.z); }
      if (face == null) continue;
      // 一队一格、格内紧凑方阵（squadFormation.js，学自 815236105079398400 等布阵视频）；阵位相对目标格心，就近分配、朝向缓转
      const goal = m[0].tmGoal || sq.goal, center = goal ? { x: goal.cx, z: goal.cz } : c;
      const f = formSquad(m, { face, center, cell: goal?.pts ? goal : null, radius: m[0].radius ?? 0.055, foes: vikLand, kind: sq.archer ? 'bow' : 'foot', prevFace: sq.tmFace, seed: sq.id + 1 });
      sq.tmFace = f.face; sq.tmShape = f.shape;
      m.forEach((u, i) => { u.tmSlot = f.slots[i]; });
    }
    // 维京人：同一条船的人为一队，整队奔同一座小屋（离队伍最近且走得到的），到门口列盾墙；一座攻下再换下一座
    const groups = new Map();
    for (const u of vikLand) if (u.tmBoat) { if (!groups.has(u.tmBoat)) groups.set(u.tmBoat, []); groups.get(u.tmBoat).push(u); }
    for (const m of groups.values()) {
      const c = lc(m);
      // 2026-11-25 用户：维京人要从港口向山顶城堡攻击——只挑比队伍更靠近城堡（旧城广场）的小屋，一路沿坡向上推；前面没屋了就直取城堡
      const toCastle = (x, z) => (oldCell ? Math.hypot(oldCell.cx - x, oldCell.cz - z) : 0), here = toCastle(c.x, c.z);
      const doors = (b.houses || []).filter((h) => !h.lost && h.door && (!oldCell || toCastle(h.door.cx, h.door.cz) < here - 0.3)).sort((p, q) => (Math.hypot(p.door.cx - c.x, p.door.cz - c.z) + toCastle(p.door.cx, p.door.cz)) - (Math.hypot(q.door.cx - c.x, q.door.cz - c.z) + toCastle(q.door.cx, q.door.cz)));
      let tgt = null;
      for (const h of doors.slice(0, 5)) if (b.navigation.plan(m[0], h.door, top(h.door))) { tgt = h.door; break; }
      if (!tgt && oldCell && b.navigation.plan(m[0], oldCell, top(oldCell))) tgt = oldCell;
      if (!tgt) {   // 上坡路不通：退回最近的可达小屋，别原地发呆
        const near = (b.houses || []).filter((h) => !h.lost && h.door).sort((p, q) => Math.hypot(p.door.cx - c.x, p.door.cz - c.z) - Math.hypot(q.door.cx - c.x, q.door.cz - c.z));
        for (const h of near.slice(0, 5)) if (b.navigation.plan(m[0], h.door, top(h.door))) { tgt = h.door; break; }
      }
      if (!tgt) { for (const u of m) { delete u.tmGoal; delete u.tmSlot; } continue; }
      const face = Math.atan2(tgt.cx - c.x, tgt.cz - c.z);
      const slots = assignSlots(m, fitToCell(blockSlots(m.length, face, { spacing: Math.max(0.11, (m[0].radius ?? 0.055) * 2), seed: m.length }), tgt, 0.03), { x: tgt.cx, z: tgt.cz });
      m.forEach((u, i) => { u.tmGoal = tgt; u.tmSlot = slots[i]; });
    }
  }
  const centroid = (sq) => { const a = sq.members.filter((u) => !u.dead); if (!a.length) return null; return { x: a.reduce((s, u) => s + u.x, 0) / a.length, z: a.reduce((s, u) => s + u.z, 0) / a.length }; };

  // ---- 驱离阶段（2026-11-28 用户）：维京人溃退上岸船后不算完——龙纛率黄金甲士乘罗马战船出海，
  //   把停在旧港的李白号 / Duke 号两艘母船驱离高山圣城（否则两船永远泊在圣城）。
  //   母船逃路 = 来路倒放（书店镇→十二门徒→圣城航线本身就是已知水路）；无航线的船直线外海兜底。
  let pursuit = null;
  const shipWorld = (s) => s.posWorld || s.root.getWorldPosition(new THREE.Vector3());
  const distFromCitadel = (s) => { const w = shipWorld(s).clone(); return w.clone().normalize().angleTo(dir) * w.length(); };
  function startPursuit() {
    if (pursuit || !motherShips?.length) return;
    const focus = stage.view.landingFocus?.();
    const beach = landing[0] || (focus ? cellNear(focus.x, focus.z, 1) : null) || dragon?.steps?.at(-1);
    if (!beach) return;
    // 罗马战船（warshipV6，与维京登陆艇同一工厂）：泊在滩格外海一侧，船头朝海
    const mesh = stage.view.boatFactory(b);
    mesh.scale.setScalar(b.boatScale);
    const ol = oldCell ? Math.hypot(beach.cx - oldCell.cx, beach.cz - oldCell.cz) || 1 : 1;
    const ox = oldCell ? (beach.cx - oldCell.cx) / ol : 1, oz = oldCell ? (beach.cz - oldCell.cz) / ol : 0;
    mesh.position.set(beach.cx + ox * 0.9, 0, beach.cz + oz * 0.9);
    mesh.rotation.y = Math.atan2(-oz, ox);   // 船头 +x → 朝海
    b.group.add(mesh);
    const pilots = motherShips.map((s) => {
      let pts = s.plan?.points?.length > 1 ? [...s.plan.points].reverse() : null;   // 沿来路回家
      if (!pts) {
        const sDir = shipWorld(s).clone().normalize(), away = sDir.clone().addScaledVector(dir, -sDir.dot(dir)).normalize();
        pts = [sDir.clone(), shipWorld(s).clone().addScaledVector(away, 420).normalize()];   // 直线外海 420 m
      }
      return { ship: s, pilot: createShipPilot(s, pts, { speed: VOYAGE_TIMING.dashSpeedMps }) };
    });
    // 登舰的兵：龙纛三队；没有龙纛（维京人被守军全灭等非龙纛胜）就近拉守军上船
    const escorts = dragon ? dragon.squads.flatMap((sq) => sq.members).filter((u) => !u.dead && !u.fall)
      : b.units.filter((u) => !u.dead && u.team === 0 && !u.fall).slice(0, 36);
    pursuit = { phase: 'board', boat: { mesh }, beach, pilots, escorts, seat: 0, t0: t };
    log.push('龙纛至滩头：黄金甲士登罗马战船');
  }

  let camSt = null;
  const api = {
    stage, log, get done() { return done; }, get routed() { return routed; },
    update(dt) {
      if (done) return; t += dt;
      formT += dt; if (formT > 1.2) { formT = 0; formUp(); }
      if (!done) playBgm();   // 整场战斗（含登陆前）循环播放
      stage.update(dt);
      for (const boat of b.boats) if (!seen.has(boat)) { seen.add(boat); boatSeq++; for (const u of boat.crew) u.tmBoat = boatSeq; takeFromShips(boat.crew.length); landedTotal += boat.crew.length; landing.push(boat.land); }
      if (pool() <= 0) b.nextWave = 1e9;
      askBatian(); batianStrikes();
      // 旧城补兵
      const defAlive = b.units.filter((u) => !u.dead && u.team === 0).length;
      if (t >= nextReinforce && !routed) { nextReinforce = t + 20; if (oldCell && defAlive < 120) { b.spawnSquad({ cell: oldCell, size: 8, archer: Math.random() < 0.3 }); log.push(`旧城补兵 @${Math.round(t)}s`); } }
      // 龙纛出场
      if (!dragon && oldCell && b.running) spawnDragon();   // 到城即列阵，登陆后下压。
      if (dragon) for (const sq of dragon.squads) for (const u of sq.members) syncDragonRig(stage, u);
      if (dragon && !routed) {
        const vikOnLand = b.units.filter((u) => !u.dead && u.team === 1 && !u.onBoat && !u.fall);
        // 岸上还没有维京人：龙纛留在旧城广场列阵待命；维京人一登陆才下压（新城、旧城、滩头都一样，哪里有敌就压向哪里）
        if (!vikOnLand.length) {
          dragon.engaged = false; dragon.k = 0; dragon.hold = 0; dragon.mark = null;
          dragon.anchor = oldCell;
        } else if (!dragon.engaged) {
          dragon.engaged = true;
          const beach = landing.length ? landing[0] : null;
          dragon.steps = dragonSteps(dragon.squads[0].members[0], beach);   // beach 为空时内部落到船预定滩头；开局 算的兜底路线在这里纠正
          if(!chargeMusic){chargeMusic=true;qinScore('march',true);}
          log.push('龙纛下压：维京人登陆，黄金甲兵出阵');
        }
        const [pike, foot, bow] = dragon.squads, c = centroid(pike), goal = dragon.steps[dragon.k];
        // 三阶纵深前压：先锋在 steps[k]，中军 k-1，后阵 k-2（不足时钉在旧城一侧）
        const phase = (i) => dragon.steps[Math.max(0, Math.min(dragon.steps.length - 1, dragon.k - i))];
        const wants = [phase(0), phase(1), phase(2)];
        // 接战：岸上有活着的维京人时，先锋朝最近的维京人推进（目标取其所在的可达格）
        if (c && vikOnLand.length) {
          const near = vikOnLand.reduce((best, v) => (!best || Math.hypot(v.x - c.x, v.z - c.z) < Math.hypot(best.x - c.x, best.z - c.z) ? v : best), null);
          if (!dragon.gT || t - dragon.gT > 1.2) { dragon.gT = t; const raw = stage.view.index.cellAt(near.x, near.z); dragon.ground = raw && pickGround(pike.members[0], raw, c); }
          const cell = dragon.ground;
          if (cell && b.navigation.plan(pike.members[0], cell, stage.world.top(cell))) { wants[0] = cell; wants[1] = cell; }
        }
        // 一队一格：矛队占前，盾刀、弓队在其身后相邻格各自成阵，不再三队叠在同一格（旧版 24 人挤成一团）
        if (dragon.engaged) dragon.anchor = wants[0];
        // 骑兵阵型：每 0.6 s（或阵心换格时）重排。待命横队朝登陆滩；行军二路纵队；敌近锋矢冲锋；被围圆阵护纛
        dragon.formT += dt;
        if (dragon.anchor && (dragon.formT > 0.6 || dragon.anchor !== dragon.lastAnchor)) {
          dragon.formT = 0; dragon.lastAnchor = dragon.anchor;
          const all = dragon.squads.flatMap((sq) => sq.members).filter((u) => !u.dead && !u.fall), cc = all.length ? { x: all.reduce((q, u) => q + u.x, 0) / all.length, z: all.reduce((q, u) => q + u.z, 0) / all.length } : c;
          const foe = cc && vikOnLand.length ? vikOnLand.reduce((best, v) => (!best || Math.hypot(v.x - cc.x, v.z - cc.z) < Math.hypot(best.x - cc.x, best.z - cc.z) ? v : best), null) : null;
          const lz = landing[0] || dragon.steps.at(-1);
          const moving = cc && Math.hypot(dragon.anchor.cx - cc.x, dragon.anchor.cz - cc.z) > dragon.fp.dep * 1.5;
          const face = foe && Math.hypot(foe.x - cc.x, foe.z - cc.z) < 3.2 ? Math.atan2(foe.x - cc.x, foe.z - cc.z) : moving ? Math.atan2(dragon.anchor.cx - cc.x, dragon.anchor.cz - cc.z) : lz && cc ? Math.atan2(lz.cx - cc.x, lz.cz - cc.z) : (dragon.face ?? 0);
          let shape = cc ? cavalryShape(cc, vikOnLand, { engaged: dragon.engaged, charge: 2.4, lat: dragon.fp.lat }) : 'line';
          if (shape !== 'ring') shape = 'chevron';
          if (shape !== dragon.shape) log.push(`龙纛骑阵：${{ chevron: '人字阵', ring: '圆阵护纛' }[shape]}`);
          if(vikOnLand.length&&foe&&cc&&Math.hypot(foe.x-cc.x,foe.z-cc.z)<5)
            positionRiders(stage,all,vikOnLand);
          else formCavalry(dragon.anchor, face, shape);
        }
        const atGoal = !dragon.engaged || (c && goal && Math.hypot(c.x - goal.cx, c.z - goal.cz) < 1.6);
        if (!dragon.engaged) dragon.hold = 0;
        else if (atGoal) { dragon.hold += dt; if (dragon.hold > 2.5 && dragon.k < dragon.steps.length - 1) advanceDragon('arrive'); }
        else dragon.hold = 0;
        // 卡住检测：先锋 4 秒内没挪动 0.6 格、也没到目标 → 跳到下一段
        if (c && dragon.engaged && !atGoal) {
          if (!dragon.mark || Math.hypot(c.x - dragon.mark.x, c.z - dragon.mark.z) > 0.6) dragon.mark = { x: c.x, z: c.z, t };
          else if (t - dragon.mark.t > 4 && dragon.k < dragon.steps.length - 1) advanceDragon('stall');
        }
        // 望纛而进：纛 4.5 格内守军 tmAura（伤害 ×1.25，vendor #hit 结算）；纛 3 格内眩晕加速消退
        for (const u of b.units) {
          if (u.dead || u.team !== 0) { delete u.tmAura; continue; }
          const dd = c ? Math.hypot(u.x - c.x, u.z - c.z) : 99;
          u.tmAura = dd < 4.5;
          if (dd < 3 && u.stunRemaining > 0) u.stunRemaining -= dt;
        }
        // 每 2 秒统计一次「没有可达路线」的龙纛士兵（卡住诊断）
        dragon.checkT = (dragon.checkT ?? 0) + dt;
        if (dragon.checkT > 2) { dragon.checkT = 0; lastNoPlan = b.units.filter((u) => !u.dead && u.tmViking && u.tmGoal && !b.navigation.plan(u, u.tmGoal, stage.world.top(u.tmGoal))).length; }
      }
      // 溃退
      const vik = b.units.filter((u) => !u.dead && u.team === 1);
      const vikDead = b.units.filter((u) => u.dead && u.team === 1).length;
      const atBeach = dragon && dragon.steps.length >= 2 && dragon.k >= dragon.steps.length - 1 && dragon.hold > 2;   // 路线至少两段才算「到滩头」（单格路线不算）
      // 龙纛的战果：统计被龙纛士兵击杀的维京人；士气 = 维京阵亡 + 龙纛推进程度
      for (const u of b.units) if (u.dead && u.team === 1 && u.killer?.tmDragon) dragonKilled.add(u.uid);
      const advance = dragon ? dragon.k / Math.max(1, dragon.steps.length - 1) : 0;
      morale = Math.max(0, Math.round(100 - 70 * (landedTotal ? vikDead / landedTotal : 0) - 30 * advance));
      if (hud && (hudT += dt) > 0.5) {
        hudT = 0;
        const state = morale >= 60 ? '稳' : morale >= 30 ? '动摇' : '溃散边缘';
        hud.textContent = `龙纛十八骑（${{ chevron: '人字阵', ring: '圆阵护纛' }[dragon?.shape] || '列阵'}）· 维京士气 ${morale}（${state}）· 龙纛击杀 ${dragonKilled.size} · 落水 ${b.drownStats.drowned} · 无可达路线 ${lastNoPlan}${pursuit ? ` · ${{ board: '登舰中', chase: '驱离敌船中', over: '凯旋' }[pursuit.phase]}` : ''}`;
      }
      // 龙纛胜：推到滩头 / 龙纛击杀过半 / 士气崩溃。时限到或全灭以外的结束不计为龙纛胜。
      // 龙纛胜：龙纛击杀过半 / 岸上维京人被龙纛全部消灭（需先有龙纛击杀）。只认龙纛自己的击杀，守军的击杀与士气不计入。龙纛在打时不因时限撤退，时限放宽为两倍作兜底。
      const onLand = vik.filter((u) => !u.onBoat).length;
      const dragonWin = !!dragon && (dragonKilled.size >= Math.max(1, landedTotal * 0.5) || (dragonKilled.size > 0 && onLand === 0));
      const timeUp = t > seconds * (dragon ? 4 : 1);   // 龙纛在场时打到分出胜负，时限只是 4 倍的安全上限
      if (!routed && landedTotal > 0 && (dragonWin || (vik.length === 0 && pool() <= 0) || timeUp)) {
        routed = true; b.nextWave = 1e9;
        result = dragonWin ? 'dragon' : vik.length === 0 ? 'all-dead' : 'time';
        log.push(result === 'dragon' ? `龙纛破阵：击杀 ${dragonKilled.size} 人，维京人溃退回船` : result === 'all-dead' ? '维京人全部阵亡' : '时限到：维京人未被破阵（未算龙纛胜）');
      }
      if (routed) {
        for (const u of vik) {
          if (u.onBoat) continue;
          const g = landing.reduce((best, c) => (!best || Math.hypot(c.cx - u.x, c.cz - u.z) < Math.hypot(best.cx - u.x, best.cz - u.z) ? c : best), null); if (!g) continue;
          const dx = g.cx - u.x, dz = g.cz - u.z, d = Math.hypot(dx, dz);
          if (d < 0.5) { u.dead = true; u.left = true; giveToShips(1); continue; }
          const step = Math.min(d, 1.1 * dt); u.x += dx / d * step; u.z += dz / d * step; u.face = Math.atan2(dx, dz);
        }
        b.units = b.units.filter((u) => !u.left);
        // 驱离阶段：黄金甲士登罗马战船 → 战船追击，母船起锚逃离；敌船走远了才算打完
        if (!pursuit) startPursuit();
        if (pursuit) {
          const P = pursuit;
          if (P.phase === 'board') {
            for (const u of P.escorts) {
              if (u.dead || u.onBoat) continue;
              u.tmViking = true; u.tmGoal = P.beach;
              if (Math.hypot(u.x - P.beach.cx, u.z - P.beach.cz) < 0.7) { u.onBoat = P.boat; u.seat = P.seat++; u.tmGoal = null; }
            }
            if (!P.escorts.some((u) => !u.dead && !u.onBoat) || t - P.t0 > 25) {
              for (const u of P.escorts) if (!u.dead && !u.onBoat) { u.onBoat = P.boat; u.seat = P.seat++; u.tmGoal = null; }   // 卡住的直接收上船
              P.phase = 'chase'; P.t0 = t;
              log.push('黄金甲士登舰完毕，龙纛出海直取敌船');
              log.push('李白号 / Duke 号起锚逃离圣城');
            }
          } else if (P.phase === 'chase') {
            for (const pl of P.pilots) pl.pilot.update(dt);
            // 战船朝最近的敌船追（舞台贴球坐标）；敌船起锚后按来路倒放驶离
            let tgt = null, td = 1e9;
            for (const s of motherShips) { const p = local(shipWorld(s).clone()); const d = Math.hypot(p.x - P.boat.mesh.position.x, p.z - P.boat.mesh.position.z); if (d < td) { td = d; tgt = p; } }
            if (tgt && td > 0.05) { const m = P.boat.mesh.position, v = Math.min(td, 1.5 * dt); m.x += (tgt.x - m.x) / td * v; m.z += (tgt.z - m.z) / td * v; P.boat.mesh.rotation.y = Math.atan2(-(tgt.z - m.z), tgt.x - m.x); }
            const fled = P.pilots.every((pl) => pl.pilot.done) || motherShips.every((s) => distFromCitadel(s) > 320);
            if (fled || t - P.t0 > 150) { P.phase = 'over'; done = true; stopBgm(); log.push('敌船已驱离高山圣城，龙纛凯旋'); }
          }
        }
        if (!vik.some((u) => !u.left && !u.dead) && t > 2 && (!pursuit || pursuit.phase === 'over')) { done = true; stopBgm(); log.push(pursuit ? '维京人全部回船，敌船已驱离' : '维京人全部回船'); }
      }
    },
    // 观战焦点（舞台坐标，r = 关注范围，单位格≈8 m）：前线 = 龙纛先锋与最近维京人的中点；维京 / 龙纛 = 各自重心；全景 = 滩头与旧城中点
    focus(mode = 'front') {
      if (!oldCell) return null;
      if(!landing[0])return {x:oldCell.cx,z:oldCell.cz,y:stage.trueY.get(oldCell.id)??0,r:3,label:'龙纛回援 · 旧城列阵',n:dragon?18:0};
      const live = (u) => !u.dead && !u.fall && !u.onBoat;
      const vik = b.units.filter((u) => live(u) && u.team === 1);
      const drg = dragon ? dragon.squads.flatMap((sq) => sq.members).filter(live) : [];
      const vo = (u) => (u.y || 0) + (stage.view.visualOffset ? stage.view.visualOffset(u.x, u.z) : 0);
      const mean = (us) => { let x = 0, z = 0, y = 0; for (const u of us) { x += u.x; z += u.z; y += vo(u); } return { x: x / us.length, z: z / us.length, y: y / us.length }; };
      const group = (us, label) => { const c = mean(us); return { x: c.x, y: c.y, z: c.z, r: Math.min(6, Math.max(0.6, ...us.map((u) => Math.hypot(u.x - c.x, u.z - c.z)))), label, n: us.length }; };
      const at = (c, label, r = 1) => ({ x: c.cx, z: c.cz, r, label, n: 0 });
      if (mode === 'viking') return vik.length ? group(vik, '维京登陆') : at(landing[0], '登陆滩头');
      if (mode === 'dragon') return drg.length ? group(drg, '龙纛甲士') : at(oldCell, '旧城广场');
      if (mode === 'overview') return { x: (landing[0].cx + oldCell.cx) / 2, z: (landing[0].cz + oldCell.cz) / 2, r: Math.hypot(landing[0].cx - oldCell.cx, landing[0].cz - oldCell.cz) / 2 + 1, label: '全景', n: vik.length + drg.length };
      if (pursuit?.phase === 'chase' && pursuit.boat?.mesh) { const m = pursuit.boat.mesh.position; return { x: m.x, z: m.z, r: 3, label: '战船追击', n: 0 }; }
      if (vik.length && drg.length) {
        const c = mean(dragon.squads[0].members.filter(live).length ? dragon.squads[0].members.filter(live) : drg);
        const n = vik.reduce((best, v) => (Math.hypot(v.x - c.x, v.z - c.z) < Math.hypot(best.x - c.x, best.z - c.z) ? v : best));
        const d = Math.hypot(n.x - c.x, n.z - c.z);
        if (d < 4) return { x: (c.x + n.x) / 2, y: (c.y + vo(n)) / 2, z: (c.z + n.z) / 2, r: Math.min(4, d / 2 + 0.6), label: '交战前线', n: vik.length + drg.length };
        // 还没接上手：看进攻方（维京登陆的那一团），离最近的维京人为中心，免得镜头落在两军之间的空地 / 水面
        const near = vik.filter((v) => Math.hypot(v.x - n.x, v.z - n.z) < 3);
        return { ...group(near.length ? near : [n], '维京登陆'), label: '维京登陆 · 龙纛未接战' };
      }
      if (vik.length) return group(vik, '维京登陆');
      if (drg.length) return group(drg, '龙纛列阵');
      return at(landing[0], '登陆滩头');
    },
    // 观战镜头（可操控的环绕镜头）：围着焦点转；view = {mode, yaw, pitch, zoom}，玩家用右键拖动 / 滚轮 / Tab 改
    // 镜头 up 取焦点处的球面法线，地平线始终水平；离焦点 16–90 m，按关注范围自动拉远，并抬到地面以上
    cameraPose(camera, dt, groundR, view = {}) {
      const f = api.focus(view.mode || 'front');
      if (!f) return false;
      const k = camSt ? 1 - Math.exp(-dt * 2.4) : 1;
      if (!camSt) camSt = { x: f.x, z: f.z, r: f.r };
      if (!view.sight) camSt.liftGoal = 0;
      camSt.x += (f.x - camSt.x) * k; camSt.z += (f.z - camSt.z) * k; camSt.r += (f.r - camSt.r) * k;
      camSt.label = f.label; camSt.n = f.n;
      // 有士兵的焦点直接取士兵脚下的舞台高度（u.y + visualOffset，与模型摆放一致）；空地焦点从上空往下打取可见地面
      const hasY = Number.isFinite(f.y);
      camSt.y = !hasY ? null : camSt.y == null ? f.y : camSt.y + (f.y - camSt.y) * k;
      const base = stage.toWorld(camSt.x, hasY ? camSt.y : 0, camSt.z, new THREE.Vector3());
      const up = base.clone().normalize();
      const gR = (v) => { const r = groundR ? groundR(v) : NaN; return Number.isFinite(r) ? r : v.length(); };
      // 焦点地面：支撑半径不含旧城街面 / 台地，目标点会埋进街面下、视线一出发就被“挡住”；每 0.25 s 从上空往下打一次取真实可见地面
      camSt.gT = (camSt.gT ?? 1) + dt;
      if (!hasY && view.ground && camSt.gT > 0.25) { camSt.gT = 0; camSt.gTop = view.ground(base); }
      const gy = hasY ? base.length() : Math.max(gR(base), Number.isFinite(camSt.gTop) && Math.abs(camSt.gTop - gR(base)) < 40 ? camSt.gTop : -Infinity);
      camSt.gy = camSt.gy == null ? gy : camSt.gy + (gy - camSt.gy) * (1 - Math.exp(-dt * 4));
      const tgt = up.clone().multiplyScalar(camSt.gy + 1.2);
      const shore = landing[0] || dragon?.steps.at(-1) || oldCell;
      const sea = stage.toWorld(shore.cx, 0, shore.cz, new THREE.Vector3()).sub(stage.toWorld(oldCell.cx, 0, oldCell.cz, new THREE.Vector3()));
      sea.addScaledVector(up, -sea.dot(up));
      if (sea.lengthSq() < 1e-6) sea.set(1, 0, 0).addScaledVector(up, -up.x);
      sea.normalize().applyAxisAngle(up, view.yaw || 0);
      const dist = Math.min(90, Math.max(16, 16 + camSt.r * 8 * 1.1)) * (view.zoom || 1);
      const eyeAt = (pt, d = dist) => tgt.clone().addScaledVector(sea, Math.cos(pt) * d).addScaledVector(up, Math.sin(pt) * d);
      // 屋顶 / 城墙挡住视线时往上抬（每 0.25 s 测一次，最多抬到 80°），视线通了再慢慢回落
      const base0 = view.pitch ?? 0.6;
      camSt.lift ??= 0; camSt.liftGoal ??= 0; camSt.pull ??= 1; camSt.sightT = (camSt.sightT ?? 1) + dt;
      if (view.sight && camSt.sightT > 0.35) {
        camSt.sightT = 0;
        const own = null;
        let goal = null, pull = 1;
        for (let add = 0; base0 + add <= 1.4 + 1e-6; add += 0.16) if (view.sight(tgt, eyeAt(base0 + add), own) == null) { goal = add; break; }
        if (goal == null) { goal = Math.max(0, 1.4 - base0); const h = view.sight(tgt, eyeAt(base0 + goal), own); if (h != null) pull = Math.max(0.25, (h - 1.5) / dist); }
        camSt.liftGoal = goal; camSt.pull = pull;
      }
      camSt.lift += (camSt.liftGoal - camSt.lift) * (1 - Math.exp(-dt * (camSt.liftGoal > camSt.lift ? 6 : 1.5)));
      const pitch = base0 + camSt.lift;
      const eye = eyeAt(pitch, dist * camSt.pull);
      { const g = gR(eye) + 2.5; if (eye.length() < g) eye.setLength(g); }
      if (![eye.x, eye.y, eye.z, tgt.x, tgt.y, tgt.z].every(Number.isFinite)) return false;
      camSt.tgt = tgt; camSt.eye = eye;
      camera.position.copy(eye); camera.up.copy(up); camera.lookAt(tgt);
      return true;
    },
    get camInfo() { return camSt ? { label: camSt.label, n: camSt.n, lift: +(camSt.lift ?? 0).toFixed(2), pull: +(camSt.pull ?? 1).toFixed(2), tgt: camSt.tgt, eye: camSt.eye } : null; },
    get _debug() { return { stage, b, landing, oldCell, dragon }; },
    // 看台：第一处登陆滩（世界坐标方向）+ 旧城广场方向，供主程序把玩家安放在滩头、面朝山顶城堡
    vantage() { if (!oldCell) return null;
      if(!landing[0])return {x:oldCell.cx,z:oldCell.cz,y:stage.trueY.get(oldCell.id)??0,r:3,label:'龙纛回援 · 旧城列阵',n:dragon?18:0}; const w = (c) => stage.toWorld(c.cx, 0, c.cz, new THREE.Vector3()).normalize(); return { at: w(landing[0]), look: w(oldCell) }; },
    stats() { const pf = stage.view.landingFocus?.(); const landToPortM = pf && landing.length ? Math.round(Math.min(...landing.map((c) => Math.hypot(c.cx - pf.x, c.cz - pf.z))) * 8) : null; const alive = (team) => b.units.filter((u) => !u.dead && u.team === team).length; return { landToPortM, batian: batianJoined ? 'joined' : (fleet?.snapshot?.()?.phase || 'none'), batianShots: fireIndex, t: Math.round(t), wave: b.wave, landedTotal, vikAlive: alive(1), defAlive: alive(0), squads: b.squads.length, drown: { ...b.drownStats }, vikDead: b.units.filter((u) => u.dead && u.team === 1).length, vikOnBoat: b.units.filter((u) => !u.dead && u.team === 1 && u.onBoat).length, dragon: dragon ? { step: dragon.k, of: dragon.steps.length } : null, routed, done, result, morale, dragonKills: dragonKilled.size, noPlan: lastNoPlan, pursuit: pursuit ? { phase: pursuit.phase, aboard: pursuit.escorts.filter((u) => u.onBoat).length, shipsGone: pursuit.pilots.filter((p) => p.pilot.done).length } : null, log }; },
    dispose() { if(chargeMusic)qinScore(null);stopBgm(); hud?.remove(); roman.restore(); for (const sq of dragon?.squads ?? []) for (const u of sq.members) u.tmRig?.removeFromParent(); stage.dispose(); },
  };
  return api;
}
