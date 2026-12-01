/**
 * 第 62 批 · combatfx「动作美术」自创版：一套原创的骨骼关键帧动作片段（纯数据）。
 *
 * 学的是 1022573208590057472「basic meat and potato melee combat」等帖子讲的思路（出手前蓄力、命中那一下最狠、
 * 之后过冲再收回；受击后仰踉跄；小兵僵直摇晃），动作本身全部在这里重新设计，没有用到任何原作素材。
 * 设计时按传统动画的几条原则手调：预备（anticipation）→ 出手（快，ease-out）→ 过冲（back）→ 回落（settle）；
 * 左右手反向摆、身体在落脚时下沉；循环片段首尾相等。
 *
 * 骨架（单位局部，朝 +z，左手 +x，身高 .12 的圆柱身体 + .035 球头，与 battle.js 同尺寸）：
 *   躯干绕骨盆 (0,.03,0) 转：lean 前倾 / twist 扭转 / roll 侧倾，crouch 下沉
 *   头绕颈 (0,.12,0) 转：nod 点头 / turn 转头 / tilt 歪头
 *   左右臂挂在肩 (±.043,.102,0)：swing 前摆（π = 举过头顶）/ spread 外展（负 = 收向身前）
 *   左右脚在髋下 (±.02,0)：fz 前后 / fy 抬起（走跑由 keyframe-rig 的零打滑步态给，片段里是叠加量）
 *   wPitch 剑相对手的俯仰，draw 弓弦拉开量 0…1
 * 关键帧：k ∈ [0,1]（循环片段按相位，动作片段按各自时钟归一化）；ease 是「从上一键到本键」的缓动；
 * 某键没写的通道沿用前一键的值（第一键没写 = 0）。
 */
export const CHANNELS = Object.freeze(['lean', 'twist', 'roll', 'crouch', 'nod', 'turn', 'tilt',
  'lSwing', 'lSpread', 'rSwing', 'rSpread', 'lFz', 'lFy', 'rFz', 'rFy', 'wPitch', 'draw']);

/** 全身片段：脚不走步态（死亡 / 僵直 / 被打飞 / 溺水 / 攀爬）。其余是上身动作，下身照常走跑。 */
export const FULL_BODY = Object.freeze(new Set(['death', 'dead', 'stun', 'fall', 'drown', 'climb']));

const clip = (o) => Object.freeze({ ...o, keys: Object.freeze(o.keys.map((k) => Object.freeze(k))) });

export const ANIM_CLIPS = Object.freeze({
  // 待机：2.4 s 一次呼吸——胸口起伏（crouch 负 = 微抬）、手臂随呼吸外展一点、头慢慢点一下
  idle: clip({ loop: true, period: 2.4, keys: [
    { k: 0, crouch: 0, lSwing: .05, rSwing: .05, lSpread: .1, rSpread: .1, nod: 0 },
    { k: .45, crouch: -.0018, lSpread: .16, rSpread: .16, nod: -.05, lSwing: .08, rSwing: .02 },
    { k: 1, crouch: 0, lSpread: .1, rSpread: .1, nod: 0, lSwing: .05, rSwing: .05 }] }),
  // 走：k = 步态相位（右脚 k=0 落在最前）；左手与右脚同向；落脚（0 / .5）身体最低
  walk: clip({ loop: true, keys: [
    { k: 0, crouch: .004, lSwing: .42, rSwing: -.3, lSpread: .12, rSpread: .12, lean: .05, roll: .02, nod: .03 },
    { k: .25, crouch: -.002, lSwing: .06, rSwing: .06, roll: 0, nod: 0 },
    { k: .5, crouch: .004, lSwing: -.3, rSwing: .42, roll: -.02, nod: .03 },
    { k: .75, crouch: -.002, lSwing: .06, rSwing: .06, roll: 0, nod: 0 },
    { k: 1, crouch: .004, lSwing: .42, rSwing: -.3, roll: .02, nod: .03 }] }),
  // 跑：前倾更大、手臂摆幅更大并屈向身前、腾空段身体最高
  run: clip({ loop: true, keys: [
    { k: 0, crouch: .007, lSwing: .95, rSwing: -.55, lSpread: -.05, rSpread: -.05, lean: .18, roll: .035, nod: .08 },
    { k: .25, crouch: -.006, lSwing: .2, rSwing: .2, roll: 0, nod: .02 },
    { k: .5, crouch: .007, lSwing: -.55, rSwing: .95, roll: -.035, nod: .08 },
    { k: .75, crouch: -.006, lSwing: .2, rSwing: .2, roll: 0, nod: .02 },
    { k: 1, crouch: .007, lSwing: .95, rSwing: -.55, roll: .035, nod: .08 }] }),
  // 劈：k 与 melee-sweep 同一时钟，contact 必须落在 k = .5（判定扫掠正对出手方向的那一刻）
  slash: clip({ keys: [
    { k: 0, name: 'windup', lean: -.1, crouch: .004, rSwing: 2.6, rSpread: .5, lSwing: .55, lSpread: .2, nod: -.08, wPitch: .5, lFz: 0, rFz: -.006 },
    { k: .36, name: 'cock', ease: 'in', lean: -.15, crouch: .007, rSwing: 2.95, rSpread: .62, nod: -.12, wPitch: .65 },
    { k: .5, name: 'contact', ease: 'out', lean: .22, crouch: .012, rSwing: 1.35, rSpread: -.25, lSwing: .25, nod: .1, wPitch: 0, lFz: .022 },
    { k: .7, name: 'follow', ease: 'back', lean: .27, crouch: .013, rSwing: .5, rSpread: -.72, nod: .14, wPitch: -.25 },
    { k: 1, name: 'settle', lean: .07, crouch: .004, rSwing: .72, rSpread: -.3, lSwing: .45, nod: .02, wPitch: .1, lFz: .008, rFz: 0 }] }),
  // 蓄势（近战交手中、冷却快到时提前举刀）：取 slash 的 windup→cock 段，由驱动按冷却进度采样，不单独存键
  // 突刺：k = 矛伸出量（与 spear-thrust 碰撞长度同比例）；双手前送，前脚弓步
  thrust: clip({ keys: [
    { k: 0, name: 'chamber', lean: -.08, crouch: .003, lSwing: .85, rSwing: .7, lSpread: -.2, rSpread: .1, rFz: -.012, nod: -.04 },
    { k: .55, name: 'drive', ease: 'in', lean: .12, crouch: .01, lSwing: 1.25, rSwing: 1.2, lSpread: -.32, rSpread: -.1 },
    { k: 1, name: 'extend', ease: 'out', lean: .25, crouch: .013, lSwing: 1.5, rSwing: 1.48, lSpread: -.36, lFz: .028, rFz: -.016, nod: .06 }] }),
  // 举盾：左臂把盾顶到身前、上身后缩下沉；hold 段轻微颤一下（顶住冲击）
  block: clip({ duration: .35, keys: [
    { k: 0, name: 'rest', lean: 0, lSwing: .1, lSpread: .12, crouch: 0 },
    { k: .22, name: 'raise', ease: 'out', lean: -.13, crouch: .007, lSwing: 1.35, lSpread: -.38, rSwing: .35, nod: -.06, lFz: .012 },
    { k: .42, name: 'brace', lean: -.17, crouch: .009, lSwing: 1.28, nod: -.1 },
    { k: .72, name: 'hold', lean: -.11, crouch: .007, lSwing: 1.33 },
    { k: 1, name: 'lower', lean: 0, crouch: 0, lSwing: .1, lSpread: .12, rSwing: .05, nod: 0, lFz: 0 }] }),
  // 受击：一下后仰 + 侧扭、手臂被甩开、后脚退半步，再晃回来
  hit: clip({ duration: .3, keys: [
    { k: 0, name: 'impact', lean: 0, roll: 0 },
    { k: .18, name: 'recoil', ease: 'out', lean: -.4, roll: .2, crouch: .01, lSpread: .7, rSpread: .75, lSwing: .5, rSwing: .7, nod: -.32, tilt: .18, rFz: -.018 },
    { k: .5, name: 'stagger', lean: -.12, roll: -.06, crouch: .006, lSpread: .3, rSpread: .3, nod: -.08, tilt: -.05 },
    { k: 1, name: 'recover', lean: 0, roll: 0, crouch: 0, lSpread: .12, rSpread: .12, lSwing: .05, rSwing: .05, nod: 0, tilt: 0, rFz: 0 }] }),
  // 倒地：腿一软（下沉）→ 手往上一甩 → 砸地 → 四肢摊开；末键 = 尸体姿（dead）
  death: clip({ duration: .45, keys: [
    { k: 0, name: 'buckle', crouch: 0, lSwing: .1, rSwing: .1, lSpread: .12, rSpread: .12, nod: 0 },
    { k: .3, name: 'buckle', ease: 'in', crouch: .02, lSwing: .9, rSwing: 1.1, lSpread: .5, rSpread: .4, nod: .25 },
    { k: .78, name: 'impact', ease: 'in', crouch: .01, lSwing: 2.2, rSwing: 2.0, lSpread: 1.1, rSpread: 1.2, nod: -.35, lFy: .01, rFy: .006 },
    { k: 1, name: 'rest', ease: 'back', crouch: 0, lSwing: 1.9, rSwing: 1.75, lSpread: 1.0, rSpread: 1.05, nod: -.2, lFy: 0, rFy: 0, lFz: .01, rFz: -.008 }] }),
  // 僵直：手垂着随身体晃、头一点一点（.45 s 循环，与旧渲染 28 rad/s 的身体晃动叠加）
  stun: clip({ loop: true, period: .45, keys: [
    { k: 0, lean: -.12, crouch: .008, lSpread: .28, rSpread: .18, lSwing: -.1, rSwing: .1, nod: .25, tilt: .2, lFz: .006, rFz: -.004 },
    { k: .5, lSpread: .18, rSpread: .3, lSwing: .1, rSwing: -.1, nod: .1, tilt: -.2, lFz: -.004, rFz: .006 },
    { k: 1, lSpread: .28, rSpread: .18, lSwing: -.1, rSwing: .1, nod: .25, tilt: .2, lFz: .006, rFz: -.004 }] }),
  // 被打飞：在空中抡手乱抓、蹬腿（.3 s 循环）
  fall: clip({ loop: true, period: .3, keys: [
    { k: 0, lSwing: 2.6, rSwing: -.4, lSpread: .9, rSpread: .7, lFy: .02, rFy: 0, nod: -.3 },
    { k: .5, lSwing: -.4, rSwing: 2.6, lSpread: .7, rSpread: .9, lFy: 0, rFy: .02 },
    { k: 1, lSwing: 2.6, rSwing: -.4, lSpread: .9, rSpread: .7, lFy: .02, rFy: 0 }] }),
  // 溺水：双手举过头顶交替拍水
  drown: clip({ loop: true, period: .6, keys: [
    { k: 0, lSwing: 2.9, rSwing: 2.5, lSpread: .45, rSpread: .3, nod: -.4 },
    { k: .5, lSwing: 2.5, rSwing: 2.9, lSpread: .3, rSpread: .45, nod: -.25 },
    { k: 1, lSwing: 2.9, rSwing: 2.5, lSpread: .45, rSpread: .3, nod: -.4 }] }),
  // 爬梯：双手交替上够、脚交替蹬（.5 s 循环，与 ladder-climb-pose 的四拍同频）
  climb: clip({ loop: true, period: .5, keys: [
    { k: 0, lSwing: 2.75, rSwing: 2.2, lSpread: .05, rSpread: .05, lFy: .022, rFy: 0, lFz: .01, rFz: 0, lean: .08, nod: -.25 },
    { k: .5, lSwing: 2.2, rSwing: 2.75, lFy: 0, rFy: .022, lFz: 0, rFz: .01 },
    { k: 1, lSwing: 2.75, rSwing: 2.2, lFy: .022, rFy: 0, lFz: .01, rFz: 0 }] }),
  // 弓：拉弓（aim，按冷却进度采样）→ 放箭（shoot，事件那一帧起 .35 s：弦一松、手往后弹、弓臂略回落）
  aim: clip({ keys: [
    { k: 0, name: 'nock', lSwing: .6, lSpread: .2, rSwing: .55, rSpread: -.1, draw: 0, lean: 0, twist: 0, turn: 0 },
    { k: .4, name: 'raise', ease: 'out', lSwing: 1.5, lSpread: .05, rSwing: 1.45, rSpread: -.3, draw: .15, twist: -.35, turn: .3 },
    { k: 1, name: 'full', ease: 'in', lSwing: 1.55, rSwing: 1.25, rSpread: -.05, draw: 1, twist: -.5, turn: .45, lean: -.05 }] }),
  shoot: clip({ duration: .35, keys: [
    { k: 0, name: 'loose', lSwing: 1.55, lSpread: .05, rSwing: 1.25, rSpread: -.05, draw: 1, twist: -.5, turn: .45, lean: -.05 },
    { k: .15, name: 'snap', ease: 'out', rSwing: .95, rSpread: .45, draw: 0, lSwing: 1.42, lean: -.09 },
    { k: 1, name: 'lower', lSwing: .6, lSpread: .2, rSwing: .4, rSpread: .1, draw: 0, twist: 0, turn: 0, lean: 0 }] }),
});

/** 片段末键 = 尸体姿：倒地播完后 battle 接管的躺尸也按这一组摆四肢（交接无跳变）。 */
export const DEAD_POSE = Object.freeze(Object.fromEntries(CHANNELS.map((c) => [c, ANIM_CLIPS.death.keys.reduce((v, k) => k[c] ?? v, 0)])));
