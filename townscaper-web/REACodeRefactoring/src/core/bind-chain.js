/**
 * bind-chain.js — 一个 bool 资产 → 四个组件节点 → UI 位置：**脏传播**的值链（重构自 REACode/src/bindchain.js）。
 *
 * 来源 1724449858369568780（2023-11-14）：
 *   "Ok, here's a small example. The button toggles a ScriptableObject bool. The FloatSelectNode component
 *    listens to that ScriptableObject, and then a series of node-like components end up moving a piece of UI"
 * 画面里的 Inspector 是全部数值来源：
 *   Float Select Node        On False = 226.9   On True = -33.8   Output = 226.9
 *   Float Lerp Towards Node  Target = 226.9     Speed = 20        Output = 210.8688
 *   Vector2 Compose Node     In 0 = -5          In 1 = 210.86
 *   Vector2 Event Node       UnityEvent(Vector2) → RectTransform.anchoredPosition（物件名 "Moving"）
 * 反推：行程 260.7、到位 13.035s；那一帧已走 0.8016s → toggle ≈1.5154s；屏幕跨度 256px → 画布缩放 0.982。
 *
 * 与本仓 src/core/node-graph-runtime.js 的分工：
 *   · node-graph-runtime —— 通用"端口 + 连边 + 拓扑序全量求值"运行时（可序列化、节点编辑器用）。
 *     第 58 批起它的 buildToggleChain 缺省 onFalse 已更正为原作的 +226.9（此前误为 −226.9），两边缺省一致。
 *   · 本文件 —— 原模块的**拉取 + 脏传播**口径：bool 一翻只有下游被标脏、链外节点一次都不跑，
 *     并逐节点计数 evals 以验证；crossCheckRuntime() 用同参数跑一遍 node-graph-runtime，证明两者落位一致。
 * 为什么定速（MoveTowards）而非指数逼近：指数逼近永远到不了位、到位时间随帧率变，13.035s 无从谈起；
 *   所以步进写成 sign·min(speed·dt, 剩余)，最后一步精确落位。
 */
import { buildToggleChain } from './node-graph-runtime.js';

/** Inspector 里读出来的参数 */
export const MEASURED = Object.freeze({
  onFalse: 226.9,
  onTrue: -33.8,
  speed: 20,
  lerpOutputAtFrame: 210.8688,   // f020 里 Lerp 节点的 Output
  frameT: 2.317,                 // f020 的时间戳（s）
  composeIn0: -5,
  screenTopCy: 277,              // "Moving" 静止顶位的屏幕质心 y
  screenBotCy: 533,
});

/** 派生：行程 / 耗时 / 那一帧已走的秒数 / toggle 时刻 / 画布缩放 */
export const DERIVED = Object.freeze((() => {
  const span = MEASURED.onFalse - MEASURED.onTrue;
  const travel = span / MEASURED.speed;
  const behind = MEASURED.onFalse - MEASURED.lerpOutputAtFrame;
  const elapsed = behind / MEASURED.speed;
  const screenSpan = MEASURED.screenBotCy - MEASURED.screenTopCy;
  return { span, travel, elapsed, toggleAt: MEASURED.frameT - elapsed, canvasScale: screenSpan / span };
})());

/* ── 节点基类：脏标记 + 版本号 ─────────────────────────────────────────── */
export class ChainNode {
  constructor(name) {
    this.name = name;
    this.dirty = true;
    this.version = 0;
    this.downstream = [];
    this.evals = 0;         // 被真正重算的次数（验证脏传播）
  }
  linkTo(n) { this.downstream.push(n); return n; }

  /** 把自己和下游标脏，返回**新**标脏的节点数；已脏就停，避免多路径重复计数。 */
  invalidate() {
    if (this.dirty) return 0;
    this.dirty = true;
    let n = 1;
    for (const d of this.downstream) n += d.invalidate();
    return n;
  }

  evaluate() { return this.out; }

  /** 从自己开始按 BFS 把脏节点算掉，返回算了几个 */
  flush() {
    let n = 0;
    const queue = [this];
    const seen = new Set();
    while (queue.length) {
      const cur = queue.shift();
      if (seen.has(cur)) continue;
      seen.add(cur);
      if (cur.dirty) {
        cur.evaluate();
        cur.evals++; cur.dirty = false; cur.version++;
        n++;
      }
      for (const d of cur.downstream) if (d.dirty) queue.push(d);
    }
    return n;
  }
}

/** FloatSelectNode：bool 在两个常量之间选（OnFalse 226.9 / OnTrue −33.8） */
export class FloatSelectNode extends ChainNode {
  constructor({ onFalse, onTrue, condition = false }) {
    super('FloatSelect');
    this.onFalse = onFalse;
    this.onTrue = onTrue;
    this.condition = condition;
    this.out = condition ? onTrue : onFalse;
  }
  /** 写 bool：自己 + 下游挂脏，自己同一帧立刻出新值（Toggle 是同帧生效的）。返回标脏数。 */
  setCondition(v) {
    if (this.condition === v) return 0;
    this.condition = v;
    const wasDirty = this.dirty;
    this.dirty = true;
    let n = 1;
    if (!wasDirty) for (const d of this.downstream) n += d.invalidate();
    this.evaluate();
    this.dirty = false; this.version++; this.evals++;
    return n;
  }
  evaluate() { this.out = this.condition ? this.onTrue : this.onFalse; return this.out; }
}

/** FloatLerpTowardsNode：定速直线逼近（= Mathf.MoveTowards），最后一步精确吸附。 */
export class FloatLerpTowardsNode extends ChainNode {
  constructor({ target = 0, speed = 20, value = 0 } = {}) {
    super('LerpTowards');
    this.target = target;
    this.speed = speed;
    this.out = value;
    this.dirty = false;
    this.steps = 0;
  }
  evaluate() { return this.out; }
  setTarget(t) {
    if (this.target === t) return 0;
    this.target = t;
    this.dirty = true;
    return 1 + this.downstream.reduce((a, d) => a + d.invalidate(), 0);
  }
  /** 拉一次时间：返回是否还有位移（Event 只在有位移时才发） */
  step(dt) {
    const d = this.target - this.out;
    if (d === 0) return false;
    const move = Math.min(Math.abs(d), this.speed * dt);
    this.out += Math.sign(d) * move;
    this.steps++;
    if (Math.abs(this.target - this.out) < 1e-9) this.out = this.target;
    return true;
  }
}

/** Vector2ComposeNode：两个标量拼成 (X, Y)（In0 = −5 是固定横位） */
export class Vector2ComposeNode extends ChainNode {
  constructor({ in0 = 0 } = {}) { super('Vector2Compose'); this.in0 = in0; this.in1 = 0; this.out = [in0, 0]; }
  evaluate() { this.out = [this.in0, this.in1]; return this.out; }
}

/** Vector2EventNode：值变了才发（UnityEvent 不会每帧都发） */
export class Vector2EventNode extends ChainNode {
  constructor(fn) { super('Vector2Event'); this.fn = fn; this.last = null; this.fires = 0; }
  evaluate() {
    const v = this.in;
    if (!v) return null;
    if (!this.last || this.last[0] !== v[0] || this.last[1] !== v[1]) {
      this.last = [v[0], v[1]];
      this.fires++;
      this.fn && this.fn(v);
    }
    return v;
  }
}

/**
 * 接成链：Select → Lerp → Compose → Event。tick(dt) 是一帧：Lerp 走一步，真的动了才刷 Compose→Event。
 * onEvent 可选：Event 每次发值时回调（等价 RectTransform.anchoredPosition 被写）。
 */
export function buildChain({ onFalse = MEASURED.onFalse, onTrue = MEASURED.onTrue, speed = MEASURED.speed, composeX = MEASURED.composeIn0, onEvent = null } = {}) {
  const compose = new Vector2ComposeNode({ in0: composeX });
  const event = new Vector2EventNode(onEvent);
  const select = new FloatSelectNode({ onFalse, onTrue });
  const lerp = new FloatLerpTowardsNode({ target: onFalse, speed, value: onFalse });

  select.linkTo(lerp);
  lerp.linkTo(compose);
  compose.linkTo(event);

  let evalsOnToggle = 0;
  const state = {
    select, lerp, compose, event,
    /** 翻转 bool（模拟 ScriptableObject 被写），返回被标脏的节点数 */
    toggle(v) {
      const marked = select.setCondition(v);
      lerp.setTarget(select.out);
      compose.in1 = lerp.out;
      compose.dirty = true; event.dirty = true;
      evalsOnToggle = marked + 3;
      return marked;
    },
    /** 一帧：只有真的动了才往下游发；两趟刷（Compose 先出值，Event 才读得到新输入） */
    tick(dt) {
      const moved = lerp.step(dt);
      if (!moved) return false;
      compose.in1 = lerp.out;
      compose.dirty = true;
      compose.flush();
      event.in = compose.out;
      event.dirty = true;
      event.flush();
      return true;
    },
    get lerpSteps() { return lerp.steps; },
    get pos() { return compose.out; },
    get settled() { return lerp.out === lerp.target; },
  };
  Object.defineProperty(state, 'evalsOnToggle', { get: () => evalsOnToggle });
  return state;
}

/** 对照：指数逼近 lerp(a,b,k·dt)——永远到不了位，到位时间随帧率变。 */
export function buildExponential({ onFalse = MEASURED.onFalse, onTrue = MEASURED.onTrue, k = 10 } = {}) {
  let v = onFalse, target = onFalse;
  return {
    get value() { return v; },
    toggle(toTrue) { target = toTrue ? onTrue : onFalse; },
    tick(dt) { v += (target - v) * Math.min(1, k * dt); return v; },
    /** 到"落位差 < tol"用了多久 */
    settleTime(fps = 60, tol = 0.5) {
      let t = 0, cur = onFalse;
      const tg = onTrue;
      while (Math.abs(cur - tg) > tol && t < 60) {
        const dt = 1 / fps;
        cur += (tg - cur) * Math.min(1, k * dt);
        t += dt;
      }
      return t;
    },
  };
}

/** 定速链的到位耗时（给定 fps 都应 ≈ span/speed） */
export function settleTimeAt(fps, { onFalse = MEASURED.onFalse, onTrue = MEASURED.onTrue, speed = MEASURED.speed } = {}) {
  const chain = buildChain({ onFalse, onTrue, speed });
  chain.toggle(true);
  let t = 0;
  const dt = 1 / fps;
  const span = Math.abs(onFalse - onTrue);
  while (Math.abs(chain.lerp.out - onTrue) > 1e-9 && t < span / speed + 2) {
    chain.tick(dt); t += dt;
  }
  return t;
}

/** 从 toggle 起 t 秒后的 Lerp 输出（解析）：用来还原 f020 的 210.8688。 */
export function lerpValueAt(t, { from = MEASURED.onFalse, to = MEASURED.onTrue, speed = MEASURED.speed } = {}) {
  const d = to - from, s = speed * Math.max(0, t);
  if (s >= Math.abs(d)) return to;   // 与 FloatLerpTowardsNode 一致：到位精确吸附，不留浮点尾差
  return from + Math.sign(d) * s;
}

/** Lerp 值 → 屏幕 y（画布缩放 0.982，顶位 277 / 底位 533）。 */
export function screenY(value, { onFalse = MEASURED.onFalse, onTrue = MEASURED.onTrue } = {}) {
  const f = (onFalse - value) / (onFalse - onTrue);
  return MEASURED.screenTopCy + f * (MEASURED.screenBotCy - MEASURED.screenTopCy);
}

/**
 * 交叉验证：同参数在 node-graph-runtime（全量拓扑求值）上跑，同步推进，返回两条链每帧最大差值与各自到位时间。
 */
export function crossCheckRuntime({ fps = 60, onFalse = MEASURED.onFalse, onTrue = MEASURED.onTrue, speed = MEASURED.speed, x = MEASURED.composeIn0 } = {}) {
  const a = buildChain({ onFalse, onTrue, speed, composeX: x });
  const b = buildToggleChain({ onFalse, onTrue, speed, x, initial: onFalse });
  a.toggle(true); b.set(true);
  const dt = 1 / fps, limit = Math.abs(onFalse - onTrue) / speed + 1;
  let t = 0, maxDiff = 0, settleA = null, settleB = null;
  while (t < limit) {
    a.tick(dt); b.graph.tick(dt); t += dt;
    const pb = b.position;
    const yb = Array.isArray(pb) ? pb[1] : pb.y;
    maxDiff = Math.max(maxDiff, Math.abs(a.pos[1] - yb));
    if (settleA === null && a.settled) settleA = t;
    if (settleB === null && b.settled) settleB = t;
  }
  return { maxDiff, settleA, settleB };
}
