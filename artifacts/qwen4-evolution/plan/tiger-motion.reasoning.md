Let me analyze the code and find real issues with evidence quotes.

Key observations:

1. **Foot sliding / no IK / no ground contact matching** — `_gait` uses pure rotation with `hipX = lerp(0.42, fwd, ...)` and `fold = sin(pi*s)`, no foot trajectory matching. Compare with `tigerCoralGait.js` `sampleTigerWalk` which has explicit stance derivative matching (`boundarySpeed`) to prevent sliding. The FelineLocomotionController's `_gait` has no stance-phase foot compensation — the stance leg rotates linearly from fwd→0.42 while the body moves at constant speed, so the foot slides. Also `_gaitCyc = (this._gaitCyc + (this._speedCur / 1.25) * ...)` — the 1.25 stride length constant is hardcoded and unrelated to actual swing amplitude (0.42+0.62 rad at hip). So foot sliding is guaranteed. Evidence: `hipX = THREE.MathUtils.lerp(0.42, fwd, Math.pow(s, 0.75));` or the `_gaitCyc` line. Dimension: motion.

2. **No vertical body bob coupled to gait phase / no weight shift** — root.position.y uses `Math.sin(t * 1.7) * 0.008` (time-based breathing) plus `Math.abs(wave)*0.02*sway` where wave is `sin(gait*2π)` — that's a single cycle per gait cycle, but a quadruped walk has 2 body-bob cycles per stride (diagonal couplets) and lateral roll. Also the vertical bob is derived from `Math.abs(wave)` where wave is the spine yaw wave — physically wrong coupling: spine yaw amplitude driving vertical bounce. Also no lateral (roll) sway of the body during walk (only snow skid adds roll). Evidence: `root.position.y = root.userData.baseY + Math.sin(t * 1.7) * 0.008 + Math.abs(wave) * 0.02 * sway * spineAmp;`. Dimension: motion/skeleton.

3. **Tail: only 5 bones, no lag/inertia from actual motion; tail tip forced constant `Tail5.rotation.x = 0.22`** — hard-coded overwrite each frame, so tail tip can never respond to state (e.g., during leap it's overwritten by `_leapPose`... actually leap runs after, so ok). But the bigger issue: tail sway uses `waveT = gait*2π` for WALK — tail swings exactly once per stride cycle in phase with spine, no secondary motion / no damping from turn rate. Also `tb.rotation.y` only — no vertical (x) undulation except Tail1 and Tail5. A tiger's tail during walking has a gentle counter-sway; during turns it should lag. Evidence: `tb.rotation.y = Math.sin(waveT - (i - 1) * 0.45) * (0.1 + i * 0.07) * tailSway;` and `boneMap.get("Tail5").rotation.x = 0.22;`. Dimension: motion.

4. **`_legsRelax` doesn't guard null bones** — `const b = boneMap.get(key); b.rotation.x += ...` — will throw if a bone missing (e.g., SALTATORIAL assembly without certain bones, or Ear). Actually LEGS bones should exist. But `_hop` also does `boneMap.get("FL1").rotation.x` without null check. Risk of crash. That's more robustness than motion. Could be a "skeleton" dimension issue: no null-guard, and `_hop`/`_gallop` assume bones exist. Hmm, better skeleton issue:

5. **Skeleton: no scapula/clavicle bone, no neck chain (single Neck bone), no ear/whisker bones for digitigrade tiger** — the skeleton only has Neck→Head, Jaw, and 3-bone legs (k1,k2,kF). Real cat has 7 cervical vertebrae; a single Neck bone rotating ±0.4 rad makes the head snap like a ball joint. Also no scapula means the forelimb is rigidly attached to the ribcage — during gallop the shoulder should protract/retract significantly (cats gain ~20% stride from scapular rotation). Evidence: `boneMap.get("Neck").rotation.y += (Math.sin(t * 0.9) * 0.4 - Neck.rotation.y) * Math.min(dt * 3, 1);` — single-bone neck with 0.4 rad yaw. Or in `_gallop`: `k1.rotation.x = hipX * 0.8;` no scapula. Dimension: skeleton.

6. **`_gallop` has no spinal flexion→extension phase offset correctness / no hindlimb-first sequencing** — Actually gallop phases: FL 0.0, FR 0.12, BL 0.55, BR 0.65. In a rotary gallop (transverse gallop), the sequence is: hindlimb pair protraction, then forelimb... Actually the standard transverse gallop sequence: LH contact → RH contact → forelimbs... The typical order for gallop is: left hind, right hind, right front, left front (for canter) or rotary: LH, RH, RF, LF. Here FL at 0.0 and FR at 0.12 come first, then BL 0.55, BR 0.65 — that's front-first which is wrong for gallop; also the flight phase should be between hind strike and forelimb strike. Hmm, this is arguable. Also `_gallop` sets `boneMap.get("Root").position.y += ...` but Root.position.y was already set earlier in update() — that's fine (additive). But `_gallop` doesn't reset `Mid.rotation.x` etc... it does set them.

Actually a clearer issue: **`_gallop` and `_hop` write `Root.position.y +=` but the base assignment happens in update() before, so ok. But `_gallop` never resets `kF.rotation.z` etc.** minor.

Better gallop issue: **no aerial/flight phase — the body never leaves the ground; the gallop's defining feature (two suspension phases) is missing; `Root.position.y += Math.max(0, Math.sin(tick)) * 0.06` is a tiny 6cm bounce, and the leg phases have all four legs in stance simultaneously for long stretches**. Also the gallop lacks the characteristic spine flexion timing: in gallop, the lumbar spine flexes (arches up) during the limb protraction/aerial phase and extends at contact. Here `Mid.rotation.x = Math.sin(tick)*0.17` is in phase with the vertical bounce `Math.max(0, Math.sin(tick))` — meaning the back arches exactly when the body is highest, which is roughly right actually... Hmm.

Let me instead pick: **gallop has no shoulder/scapula and the forelimb fold `fold = Math.sin(Math.PI*s)*1.15` with `k2.rotation.x = fold*0.9` — during the stance phase fold=0, meaning the limb is fully locked straight at contact and toe — no carpal/hock compliance, so the tiger lands on a rigid stick and the impact is invisible.** That's a real animation issue: no shock absorption on landing. In `_gallop` stance: `fold = 0;` — completely rigid. Evidence: `hipX = THREE.MathUtils.lerp(fwd, 0.78, s);\n        fold = 0;`. Good — dimension motion. Visible effect: landing looks like a stiff pole stabbing the ground, no weight compression.

7. **`_leapPose` is a static pose scaled by k with no trajectory/anticipation** — `set("FL1", -1.05)` etc. The leap is a linear blend into a frozen pose; no anticipation crouch, no stretch-shortening, no asymmetry between fore/hind (actually there is). Also `tb.rotation.y *= 1 - k;` — multiplicative decay of tail sway which fights with the tail loop that just wrote it. And critically `_leapPose` doesn't touch `Root.position.y` — the leap arc is handled elsewhere (ctx.air/arc in tiger.js but the controller ignores `air` and `arc` entirely!). Look: tiger.js passes `air: huntCtl?.air ?? 0` and `arc: huntCtl?.arc ?? 0` to `this.entity.tick(...)`, but FelineLocomotionController.update never reads `ctx.air` or `ctx.arc`. That's a dead parameter — the airborne body pitch (nose-up at launch, nose-down at landing) is never applied. Strong evidence: `air: huntCtl?.air ?? 0,         // 腾空弧度相位（0 起跳→1 弧顶→0 落地）` in tiger.js, and in the controller there's no `air` usage. Great issue: dimension motion. Visible: during pounce the tiger flies like a rigid plank, no body pitch, no forelimb reach timing.

8. **`_stalk` vs `crouch` conflict**: In update(), when state is STALK it returns early into `_stalk`, but tiger.js's hunt uses `crouch` with bioState... Let's check: `huntCtl?.bioState` — if bioState is "WALK" with crouch>0, then the crouch branch applies ROOT_SPLAY 1.6 rad ≈ 92° shoulder splay — that's anatomically impossible (a tiger's shoulder can't abduct 92°; the scapula isn't a ball joint; forelimb splay beyond ~30° dislocates). The comment even brags about it. That's a great "skeleton/anatomy" issue: `const ROOT_SPLAY = 1.6; // 根部外展上限(rad)，≈92°`. Real cats: forelimb protraction/abduction limited; elbow splay max ~20-30°. Visible: legs splay outward like a spider, tiger looks like a crab/insect. Also the code comment says "如蛛行" (spider walk) which contradicts the `_stalk` doc comment "而不是爬行动物式外展" (not reptile-style abduction) — internal contradiction between two code paths. Excellent evidence pair.

9. **`_legsRelax` null crash** — `const b = boneMap.get(key); b.rotation.x += (0 - b.rotation.x) * k;` no null check while every other place checks `if (b)`. Also `_hop` uses `boneMap.get("FL1").rotation.x` unguarded. Risk. Could be a skeleton issue (bone set heterogeneity: SALTATORIAL vs DIGITIGRADE assemblies have different bone sets, but `_hop` and `_gait` assume all exist).

10. **Breathing**: `Math.sin(t * 1.7) * 0.008` — 1.7 rad/s ≈ 0.27 Hz ≈ 16 breaths/min. For a 200-300kg tiger at rest, respiratory rate is ~10-20/min, so ok-ish. But breathing is only applied to Root.position.y (whole body bob), not to the ribcage/chest expansion. A tiger's breathing should show belly/chest expansion and shoulder rise, and the ribcage should scale... but we can't touch geometry. We can drive Chest/Mid rotation and the root. Also breathing frequency is constant regardless of state — after a gallop/pounce, the tiger should pant (higher rate, ~60-100/min, visible flank/abdomen heave and open mouth). Currently `Jaw.rotation.x += (0.03 + Math.sin(t*1.7)*0.015 ...)` — jaw micro-open at same 1.7 rate as breathing, but no panting post-exertion. That's a good "habit/motion" issue: no post-exertion recovery (EPOC) — after sprint/pounce the tiger should pant with elevated respiratory rate and reduced speed. Evidence: `root.position.y = root.userData.baseY + Math.sin(t * 1.7) * 0.008 + ...` or the Jaw line. Dimension: motion/habit.

11. **Head aim undo hack in tiger.js** — `_aimApplied` subtracts last frame's delta at frame start. This is fragile: if the controller's IDLE branch lerps Neck.rotation.y toward a target, and then we add aim, next frame we subtract the aim first — ok. But the subtraction happens before the controller runs, so the controller sees the clean baseline. Fine. But the issue: the aim is applied *after* the controller, so the head yaw is added on top of a value that the controller already lerped — the effective head yaw is clamped to ±0.9*0.7=0.63 plus controller's ±0.25. Minor. Actually a real issue: `const dy = huntPrey.pos.y - (gp.y + 1.0);` hardcodes head height 1.0m — for a stalking (crouched) tiger the head is much lower (~0.5m), so the pitch aim is wrong during crouch. And it doesn't account for the crouch lowering. Hmm, moderate.

12. **Gait phase integration ignores actual stride length**: `this._gaitCyc = (this._gaitCyc + (this._speedCur / 1.25) * (huntCtl?.cadence ?? 1) * dt) % 1;` — stride length fixed at 1.25m regardless of speed. Real cats adjust stride length AND frequency; at low speed they take more steps of shorter length (and the duty factor stays ~0.65 but the swing duration shrinks). Here, slowing down only slows the whole cycle, keeping the same 1.25m stride — so at 0.35× speed (approach) the tiger takes the same big stride slowly = "moonwalk"/slow-motion. Also `SWING = 0.35` fixed duty factor: real cats keep stance fraction ~0.6-0.7 at walk but at a slow walk the swing fraction actually grows... Actually for a walk, duty factor is high (>0.5, always ≥1 foot down); at slow speeds duty factor increases. Here it's constant. The key visible bug: **foot sliding** because stride length (1.25m) ≠ the distance the leg actually sweeps. Let's compute: hip swing from +0.42 to -0.62 rad = 1.04 rad total, times 0.65 (shoulder scale) = 0.676 rad for front. Upper leg length maybe 0.35m, forearm 0.3m... foot travel ≈ maybe 0.4m per half cycle → 0.8m per cycle vs 1.25m assumed. So feet slide ~0.45m per step. Definitely visible on snow (and there's a snow-skid feature that adds *more* fake sliding!). Great.

Also note `tigerCoralGait.js` has the correct math (`tigerStrideLength`, `boundarySpeed`) but it's in a different file for a different (lake/coral) tiger and isn't used by FelineLocomotionController. So the fix: port `sampleTigerWalk`'s stance-derivative matching into `_gait`, or derive stride from the actual leg sweep.

Let me now choose 6 issues covering motion + skeleton (required) plus others.

Issue list (6):

1. **tiger-motion-1 (motion)**: 足端无地面速度匹配 → 打滑。Evidence: `_gait` `hipX = THREE.MathUtils.lerp(0.42, fwd, Math.pow(s, 0.75));` plus the `_gaitCyc` 1.25 constant. I'll quote the `_gaitCyc` line from tiger.js since it's the clearest: `this._gaitCyc = (this._gaitCyc + (this._speedCur / 1.25) * (huntCtl?.cadence ?? 1) * dt) % 1;` — that's 96 chars. Good. Fix: derive stride from leg sweep, add stance-phase foot compensation (ankle/hock roll + hip counter-rotation) or port `sampleTigerWalk`. Visible: 雪地上爪印不再与身体位移错位，慢速接近时不再"太空步"。

2. **tiger-motion-2 (motion)**: 飞扑腾空相位参数 `air`/`arc` 传入但控制器完全未使用 → 空中姿态是刚性平板。Evidence from tiger.js: `air: huntCtl?.air ?? 0,         // 腾空弧度相位（0 起跳→1 弧顶→0 落地）`. Fix: in `_leapPose`/update, use ctx.air to drive Root pitch (nose up at launch → level at apex → forelimbs down at landing), add anticipation crouch before launch, and asymmetric fore/hind timing. Visible: 扑击时虎身有明确的抬头-展体-收肢-前爪下探的抛物线姿态。

3. **tiger-motion-3 (motion)**: 奔跃 `_gallop` 支撑期 `fold = 0` 完全刚性，无落地缓冲/无腾空期。Evidence: `hipX = THREE.MathUtils.lerp(fwd, 0.78, s);\n        fold = 0;` — need exact quote. In source:
```
        // 支撑期：蹬地后摆
        const s = (p - SWING) / (1 - SWING);
        hipX = THREE.MathUtils.lerp(fwd, 0.78, s);
        fold = 0;
```
Quote: `hipX = THREE.MathUtils.lerp(fwd, 0.78, s);\n        fold = 0;` — I'll write it as one line-ish: "hipX = THREE.MathUtils.lerp(fwd, 0.78, s);\n        fold = 0;" Hmm, quote must be verbatim substring. Multi-line with newline is fine as long as it's verbatim. Safer: quote just `const s = (p - SWING) / (1 - SWING);\n        hipX = THREE.MathUtils.lerp(fwd, 0.78, s);\n        fold = 0;` — that's ~110 chars. Let me count: "const s = (p - SWING) / (1 - SWING);" =36, newline+8 spaces=9 → 45, "hipX = THREE.MathUtils.lerp(fwd, 0.78, s);" = 42 → 87, newline+8 = 9 → 96, "fold = 0;" = 9 → 105. OK under 160.

Fix: add carpal/hock compliance curve on contact (fold = impact absorption envelope keyed to contact time), plus a real flight phase (all-feet-off window) with body pitch and fore/hind gather-extend. Visible: 奔跃时前肢落地有"软垫"压缩、躯干有真正的腾空伸展。

4. **tiger-skeleton-1 (skeleton)**: 单节 Neck 承担 0.4rad 扫视 + 无肩胛骨。Evidence: `Neck.rotation.y += (Math.sin(t * 0.9) * 0.4 - Neck.rotation.y) * Math.min(dt * 3, 1);` (~85 chars). Fix: add a 2-3 bone neck chain (Neck1/2/3) with distributed rotation + scapula bone (Scap_L/R) driven by forelimb phase in `_gallop`/`_gait`; or if skeleton can't change, distribute the yaw across Neck/Head/Chest with a curvature profile. Visible: 转头不再是"猫头鹰式"整体旋转，颈呈弧线；奔跃时肩胛前后滑动，步幅 visibly 增大。

Hmm — can we add bones? The assembler is elsewhere (not given). Safer approach: propose a fallback that works with existing bones (distributed rotation across Neck→Head→Chest with a falloff), and optionally add Scapula bones in the assembler. I'll frame it that way.

5. **tiger-skeleton-2 (skeleton)**: 匍匐 ROOT_SPLAY 1.6rad ≈92° 外展，解剖学不可能，且与 `_stalk` 注释自相矛盾。Evidence: `const ROOT_SPLAY = 1.6; // 根部外展上限(rad)，≈92°` — verbatim: `      const ROOT_SPLAY = 1.6; // 根部外展上限(rad)，≈92°`. Quote without leading spaces: `const ROOT_SPLAY = 1.6; // 根部外展上限(rad)，≈92°`. Good. Fix: clamp to ~0.35 rad (20°) for forelimb, 0.25 for hind; replace abduction with scapular protraction + elbow tuck (adduction) which is how real cats lower the body; keep the low stance from `_stalk`. Visible: 匍匐时四肢收在体下、肘尖朝内后，不再是"螃蟹/蜘蛛"式外八。

6. **tiger-motion-4 (motion/habit)**: 呼吸与耗氧解耦 — 无剧烈运动后的喘息恢复期；呼吸只作用于 Root 的 8mm 上下浮动，胸腹无扩张。Evidence: `root.position.y = root.userData.baseY + Math.sin(t * 1.7) * 0.008 + Math.abs(wave) * 0.02 * sway * spineAmp;` — that's ~110 chars. Good. Fix: add an `exertion` accumulator (0..1) driven by gallop/leap, decaying with τ≈8s; respiratory rate 0.27Hz→1.2Hz; drive Chest/Mid rotation.x + a flank heave via Root y with 2× amplitude; jaw opens with panting; also reduce speed cap during recovery. Visible: 扑空后虎会站在雪地上起伏喘息、下颌微张、几秒后才恢复巡游。

7. Maybe a 7th: **`_legsRelax` / `_hop` 无 null 保护 + 骨骼集异构** — skeleton dimension robustness. Evidence: `const b = boneMap.get(key);\n        b.rotation.x += (0 - b.rotation.x) * k;`. Fix: guard + capability check. Visible: 不再在 SALTATORIAL/缺骨装配下抛异常导致整帧动画冻结。Priority 2.

I'll include 7 issues? The requirement is 4-7. Let's do 6 strong ones + maybe the null-guard as 7th. I'll do 7 to cover robustness. Actually keep it tight: 6 issues, with the null-guard folded into... no, it's a distinct issue. Let me do 7. Hmm, token budget. I'll do 6: the 5 above + exertion/panting. And fold null-guard into the skeleton-2 issue? No — different. Let me do 7 but keep each concise.

Actually, let me reconsider: quality over quantity. 6 issues:
1. motion — foot sliding / stride mismatch
2. motion — leap air/arc unused (dead params)
3. motion — gallop rigid stance, no flight/compliance
4. skeleton — single-bone neck + no scapula
5. skeleton — 92° splay anatomically impossible (+ contradiction with _stalk)
6. motion/habit — exertion/panting + breathing only on root Y

Plus 7th: skeleton — `_legsRelax`/`_hop` unguarded bone access (crash risk with heterogeneous rigs). I'll include it as priority 2. That's 7. OK, fine — but each must be concise. Let me write 7 but tight.

Hmm, dimension field allowed values: "model|material|color|skeleton|motion|habit". So panting → "habit". Good, that covers habit too.

first_generation: tiger-motion-1 (foot sliding) — most visible, lowest risk, and it's the foundation for everything else (foot planting quality). Actually maybe tiger-skeleton-2 (92° splay) is more visually broken. But motion-1 affects every frame of every walk. I'll pick motion-1 and mention that its stride solver also gives the correct foot datum needed for the gallop compliance fix.

Let me write file paths: `frontend/js/bio/FelineLocomotionController.js`, `frontend/js/tiger.js`, `frontend/assets/swampTiger/tigerCoralGait.js`.

Now write the JSON. Keep quotes verbatim.

Double-check quotes:

- `this._gaitCyc = (this._gaitCyc + (this._speedCur / 1.25) * (huntCtl?.cadence ?? 1) * dt) % 1;` — from tiger.js: `    this._gaitCyc = (this._gaitCyc + (this._speedCur / 1.25) * (huntCtl?.cadence ?? 1) * dt) % 1;` ✓ (94 chars)

- `air: huntCtl?.air ?? 0,         // 腾空弧度相位（0 起跳→1 弧顶→0 落地）` ✓ verbatim from tiger.js.

- gallop: `const s = (p - SWING) / (1 - SWING);\n        hipX = THREE.MathUtils.lerp(fwd, 0.78, s);\n        fold = 0;` ✓

- `Neck.rotation.y += (Math.sin(t * 0.9) * 0.4 - Neck.rotation.y) * Math.min(dt * 3, 1);` ✓

- `const ROOT_SPLAY = 1.6; // 根部外展上限(rad)，≈92°` ✓

- `root.position.y = root.userData.baseY + Math.sin(t * 1.7) * 0.008 + Math.abs(wave) * 0.02 * sway * spineAmp;` ✓ (108 chars)

- `const b = boneMap.get(key);\n        b.rotation.x += (0 - b.rotation.x) * k;` ✓ from _legsRelax.

Also for issue 1 I could add a second quote reference in the approach mentioning `sampleTigerWalk` in tigerCoralGait.js.

Write it out.

For the summary: "骨骼驱动的状态机写得工整，但足端没有地面速度约束、扑击腾空参数是死参数、匍匐外展 92° 违反猫科解剖，整体是'会转骨头的机器人'而非'踩得住雪的虎'。"

Now the JSON.