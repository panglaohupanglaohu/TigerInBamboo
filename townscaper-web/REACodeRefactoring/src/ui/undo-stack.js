// 第 61 批迁入（node 测试 + 浏览器冒烟）：原版 REACode src/undostack.js → R src/ui/undo-stack.js；量测常量与实现逐字保留，R 侧接线见 MODULE-REFACTOR-STATUS.md。
/**
 * undostack.js — 用 undo/redo 栈来做"更利落的建造录屏"。
 *
 * 原文（x.com/OskSta/status/1260586697538113537, 2020-05-13）：
 *
 *   "Making a trailer is a ton of work. But the good news is I can use the
 *    undo/redo stack for snappier and more directed building footage."
 *
 * 这句话在代码里到底意味着什么，是本文件要回答的：
 *
 *   "snappier"（更利落）= 录屏里不要看到每一次中间操作。做法不是加速播放，
 *   而是**直接跳到第 k 步的状态**再在那里停住拍。所以栈必须支持 seek(k)，
 *   而且代价要 O(|k-p|) 而不是 O(k)。
 *
 *   "more directed"（更有编排）= 同一个命令日志可以导出任意条路线：
 *   一路盖到底、盖两格退一格、只在最后 20 步取景……都只是从 log 里取不同的 k。
 *   录屏不再是"玩一遍录下来"，而是"对日志做时间轴剪辑"。
 *
 * 实现选择：**存反向操作，不存快照**。
 *   一条建造命令 = 一批"新增格 + 删除格"。它的逆就是两个数组对调，
 *   所以 undo 是一次集合操作，不需要把整座岛 copy 一份。
 *   快照只保留成每 K 步一个"关键帧"，用来把 seek 的代价压到 K/2 以内。
 *
 * 画面（512×512, 5.01s，24 帧）：相机一路拉远，建筑一块块出现，
 * 变化面积在 39000–55000 px/帧之间成簇爆发 —— 正是"跳步取景"的手感：
 * 不是平滑生长，而是**停一下、跳一块、再停一下**。
 */

export const KEY_EVERY = 32;

const k = (c) => c[0] + ',' + c[1] + ',' + c[2];

/** 一条命令：加一批格、删一批格。逆操作 = 数组对调。 */
export function makeCommand(label, add, del = []) {
  return { label, add: add.map((c) => c.slice()), del: del.map((c) => c.slice()) };
}

export function createStack(initial = new Set(), opts = {}) {
  const every = opts.keyEvery ?? KEY_EVERY;
  const cells = new Set(initial);      // 当前状态：格子字符串集合
  const log = [];                       // 命令日志
  let cursor = 0;                       // 已执行的命令数
  const keys = new Map([[0, [...cells].sort()]]);  // 关键帧
  let moves = 0;                        // 累积移动次数（seek 代价的度量）
  let keyRestores = 0;

  const hash = () => {
    let h = 2166136261;
    for (const s of [...cells].sort()) {
      for (let i = 0; i < s.length; i++) h = (h ^ s.charCodeAt(i)) * 16777619 >>> 0;
    }
    return h;
  };

  function applyCmd(cmd, forward) {
    const add = forward ? cmd.add : cmd.del;
    const del = forward ? cmd.del : cmd.add;
    for (const c of del) cells.delete(k(c));
    for (const c of add) cells.add(k(c));
  }

  function snapshot() {
    if (every > 0 && cursor % every === 0) keys.set(cursor, [...cells].sort());
  }

  /** 新操作：把 redo 尾巴切掉（标准语义），然后执行。 */
  function push(cmd) {
    if (cursor < log.length) log.length = cursor;
    log.push(cmd);
    applyCmd(cmd, true);
    cursor++;
    snapshot();
    return cursor;
  }

  function undo() {
    if (!cursor) return false;
    cursor--;
    applyCmd(log[cursor], false);
    moves++;
    return true;
  }

  function redo() {
    if (cursor >= log.length) return false;
    applyCmd(log[cursor], true);
    cursor++;
    moves++;
    return true;
  }

  /**
   * 直接跳到第 t 步。优先从最近的关键帧恢复，再走剩下的差。
   * 这就是"跳一块再拍"的实现：不是重放 t 步，而是恢复 + |t-K| 步。
   */
  function seek(t) {
    t = Math.max(0, Math.min(log.length, t));
    if (t === cursor) return 0;
    let best = 0;
    for (const kk of keys.keys()) if (kk <= t && kk > best) best = kk;
    const direct = Math.abs(t - cursor);
    const viaKey = best !== cursor && keys.has(best) ? 1 + (t - best) : Infinity;

    if (viaKey < direct) {
      cells.clear();
      for (const s of keys.get(best)) cells.add(s);
      keyRestores++;
      cursor = best;
      moves++;
    }
    while (cursor < t) redo();
    while (cursor > t) undo();
    return direct;
  }

  /**
   * 录屏时间轴：按 rate（步/秒）采样，但允许"跳"。
   * 返回 [{step, t}] —— 这些才是真正要截图的帧。
   */
  function plan(rate, jumpEvery = 3) {
    const out = [];
    for (let i = 0; i <= log.length; i += jumpEvery) out.push({ step: i, t: +(i / rate).toFixed(3) });
    if (out[out.length - 1].step !== log.length) {
      out.push({ step: log.length, t: +(log.length / rate).toFixed(3) });
    }
    return out;
  }

  return {
    cells, log, keys,
    get cursor() { return cursor; },
    get length() { return log.length; },
    get moves() { return moves; },
    get keyRestores() { return keyRestores; },
    hash, push, undo, redo, seek, plan,
    /** 从空白重放到第 t 步（正确性基准）。 */
    forwardHash(t) {
      const tmp = new Set();
      for (let i = 0; i < t; i++) {
        for (const c of log[i].del) tmp.delete(k(c));
        for (const c of log[i].add) tmp.add(k(c));
      }
      let h = 2166136261;
      for (const s of [...tmp].sort()) for (let i = 0; i < s.length; i++) h = (h ^ s.charCodeAt(i)) * 16777619 >>> 0;
      return h;
    },
  };
}

/** 造一段"人手"日志：一块块往上盖，偶尔拆一格。每步都查真实占用，保证日志干净。 */
export function scriptLog(n = 240) {
  const st = createStack();
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < n; i++) {
    const has = (c) => st.cells.has(c[0] + ',' + c[1] + ',' + c[2]);
    if (rnd() < 0.2 && st.cells.size > 6) {
      const all = [...st.cells];
      const victim = all[Math.floor(rnd() * all.length)].split(',').map(Number);
      st.push(makeCommand('del', [], [victim]));
    } else {
      const x = Math.floor(rnd() * 7), z = Math.floor(rnd() * 7);
      let y = 0;
      while (has([x, y, z])) y++;
      const quad = [[x, y, z], [x, y, z + 1], [x + 1, y, z], [x + 1, y, z + 1]];
      const add = quad.filter((c) => !has(c));
      if (!add.length) continue;
      st.push(makeCommand('place', add));
    }
  }
  return st;
}

/** 反测：seek 的等价性 + 代价。 */
export function verify(n = 240) {
  const st = scriptLog(n);
  const finalCells = st.cells.size;   // 先记下来：后面乱序 seek 会移动 cursor
  let mismatch = 0;
  const checks = [];
  // 乱序跳：每次都跳到一个随机步，检查哈希是否等于从头重放的结果
  let seed = 777;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < 400; i++) {
    const t = Math.floor(rnd() * (st.length + 1));
    st.seek(t);
    if (st.hash() !== st.forwardHash(t)) mismatch++;
    checks.push(t);
  }
  const movesAfterRandom = st.moves;

  // 同一串随机跳，但栈里没有关键帧：这是"顺序重放"的代价
  const bare = createStack(new Set(), { keyEvery: 0 });
  for (const cmd of st.log) bare.push(makeCommand(cmd.label, cmd.add, cmd.del));
  let b2 = 777;
  const rnd2 = () => (b2 = (b2 * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < 400; i++) bare.seek(Math.floor(rnd2() * (bare.length + 1)));
  const bareAvg = +(bare.moves / 400).toFixed(2);
  const restores = st.keyRestores;

  // 同样的路线，有关键帧 vs 无关键帧：seek 的代价差在这里
  const withKeys = createStack();
  const noKeys = createStack(new Set(), { keyEvery: 0 });
  for (let i = 0; i < n; i++) {
    const cmd = makeCommand('t', [[i, 0, 0]]);
    withKeys.push(cmd);
    noKeys.push(makeCommand('t', [[i, 0, 0]]));
  }
  // 从末尾跳到中段：有关键帧能从 96 恢复，没有就得一步步 undo
  const mid = Math.floor(n / 2);
  const m0 = withKeys.moves; withKeys.seek(mid); const backWithKeys = withKeys.moves - m0;
  const n0 = noKeys.moves; noKeys.seek(mid); const backNoKeys = noKeys.moves - n0;

  return {
    steps: st.length,
    cells: finalCells,
    keyframes: st.keys.size,
    checks: checks.length,
    mismatch,
    avgMoves: +(movesAfterRandom / checks.length).toFixed(2),
    avgMovesBare: bareAvg,
    keyRestores: restores,
    backWithKeys,
    backNoKeys,
    plan8: st.plan(8, 3).length,
  };
}
