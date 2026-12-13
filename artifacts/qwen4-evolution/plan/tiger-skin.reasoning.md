Let me analyze the source code carefully and find real issues with evidence quotes.

Key observations:

1. **model**: Nose geometry deformation is done by hard-coded vertex scaling in `buildTigerV3` — `const SX = 0.58, SY = 0.52, SZ = 0.65, DX = 0, DY = -0.05, DZ = 0.02;` — this is a brute-force bbox-center scale, which distorts non-uniformly and doesn't preserve volume; also the nose is a separate mesh not skinned? Actually nose is a separate mesh with partMaterial('nose') — MeshBasicMaterial, not skinned. If nose is a SkinnedMesh, replacing material with non-skin material... Actually `o.material = partMaterial(...)` — if the nose mesh is a SkinnedMesh, MeshBasicMaterial without skinning support would break skinning (three.js requires material with skinning defines; in newer three, skinning is automatic via material.onBeforeCompile? Actually in three r150+, skinning is handled by the shader based on object type, not material. In older versions you needed `material.skinning = true`. Hmm. Let's not over-claim.

Better model issues:
- Nose/ear reshaping done at runtime by mutating geometry vertices with magic numbers, no normals recomputation (`pos.needsUpdate = true; nose.geometry.computeBoundingSphere();` — no `computeVertexNormals()`), so lighting/normals stale → the nose shader uses `normalize(vNn).z` for the ink rim, which will be wrong after non-uniform scaling. That's a strong evidence: after scaling positions, normals are not recomputed → nose rim shading wrong. Also ear geometry: `ep.needsUpdate = true; ear.geometry.computeBoundingSphere();` no computeVertexNormals.

- Also the outline shell: `const shell = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, line) : new THREE.Mesh(o.geometry, line);` — shares geometry with the fill mesh; the outline displaces along normal in vertex shader, fine. But the outline is added to `o.parent` — `for (const [o, shell] of outlines) o.parent.add(shell);` — the shell is added as sibling, but its transform is identity relative to parent, while the original mesh may have its own local transform (position/rotation/scale from GLB). If the coat mesh has a non-identity local transform, the outline shell will be misaligned. That's a real bug: shell should copy `o.position/quaternion/scale` or be added as child. Good evidence.

- Also whiskers/eyes: `buildWhiskers` uses `surfaceZ` scanning all vertices with O(n) per whisker, 10 whiskers × 2 (core+ink share) — actually surfaceZ called once per spec (10 specs) — fine perf-wise but fragile: `if (Math.abs(px - x) < .03 && Math.abs(py - y) < .03)` — if no vertex found returns -Infinity and `continue` → whiskers silently missing. Also whiskers are attached to headBone with `g.applyMatrix4(toBone)` — but head bone may have non-uniform scale? headRest has scale (1.1,1.02,1.04) from OLD.head — that's the old head rest, not the new head bone. `toBone = headRest.clone().invert()` where headRest = rest.head = tigerLocal(bones.head, tigerInv0) — the new head bone's matrix in tiger-local space. If the new head bone has scale, inverting it and applying to geometry would produce weird scaling. Probably scale is 1.

- **material**: `MeshBasicMaterial` everywhere with `fog: false` — the tiger doesn't participate in scene fog and has no real lighting; only a fake `float l=dot(normalize(vViewN),normalize(vec3(-.35,.75,.55))); col*=.9+.1*smoothstep(-.2,.2,l);` — a single fixed light direction in view space, so shading doesn't respond to scene light/time of day. Also `fog:false` means the tiger pops out of the misty swamp — visible: tiger stays crisp while background fades. Strong material issue.

- Also `m.customProgramCacheKey = () => 'tiger-v3-ink-' + (isOutline ? 'line' : 'fill');` — the cache key doesn't include the material's uniforms/instance; since coat and line share the same key, and both are used... Actually coat and line differ by isOutline so keys differ. But `partMaterial` for ear/eye/nose have distinct keys. However the eye material's cache key is 'tiger-v3-eyeball' for both eyes but uniforms uSd differ — uniforms are per-material so that's fine (cache key only affects program sharing, uniforms are per material instance). OK.

But a real issue: `customProgramCacheKey` returning a constant string means if two different materials (e.g., two different coat instances) share the key, three.js will reuse the program — that's fine since the shader source is identical. Not a bug.

- **color**: The palette is entirely ink-wash: `INK = { paper: '#EFE7D6', ochre: '#C27A30', ...}` and the coat is `vec3 coat=mix(paper,uOchre,wash);` with wash 0.72–1.0 — so the tiger is basically a flat ochre wash with no real fur value structure; the "点睛" amber only in eyes. Real tiger: warm rufous with strong value contrast, dark dorsal, white ventral, and stripes are the highest contrast. Here `col=mix(col,inkC,inkM)` where inkM from `smoothstep(.34,.6,ink+(grain-.5)*.46)` — stripes are noisy. Also the whole thing is unlit MeshBasic so color never changes with scene lighting/time-of-day; the tiger looks like a flat sticker. Also `PAL.coat` and `PAL.ivory` uniforms are declared but... let's check: `uCoat: { value: new THREE.Color(PAL.coat) }`, `uIvory: { value: new THREE.Color(PAL.ivory) }` are assigned in uniforms but in the fragment shader `uCoat` and `uIvory` are declared as uniforms and... are they used? In the fragment shader common block: `uniform vec3 uCoat;uniform vec3 uInk;uniform vec3 uIvory;uniform vec3 uAmber;` — declared. Then in map_fragment: uses `uOchre`, `uPaper`, `uInk`, `uInkLight`, `uWash`, `uAmber`, `paper`. `uCoat` and `uIvory` are declared but never used → dead uniforms, and the imported `TIGER_CORAL_PALETTE` is effectively ignored for the coat color. That's a great "color" issue: the palette from the gait module is dead code; the tiger's color is hard-coded INK, so it can't be re-tinted by mood/time-of-day or match the coral palette. Evidence quote: `uCoat: { value: new THREE.Color(PAL.coat) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(PAL.ivory) }, uAmber: { value: new THREE.Color(INK.eye) },` — that's ≤160 chars? Let's count: roughly 150. Let me count precisely:

"uCoat: { value: new THREE.Color(PAL.coat) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(PAL.ivory) }," — that's about 137 chars. Good, cut before uAmber.

Actually better to quote the shader line where uCoat is unused... but the quote must exist. The declaration line: `uniform vec3 uSide;uniform sampler2D uFace;uniform float uK;uniform vec3 uCoat;uniform vec3 uInk;uniform vec3 uIvory;uniform vec3 uAmber;` — exists. Hmm, I'd rather quote the uniform assignment showing PAL is imported but unused. Let me use the assignment line truncated.

- **skeleton**: The new rig is driven purely by "aim" (setFromUnitVectors) per bone with no roll correction and no twist; `aimMatrix` uses `setFromUnitVectors(restDir, dir)` which produces the minimal rotation — for the leg chains this means the knee/elbow twist is arbitrary and the paw's "up" axis flips; also there's no shoulder-blade (scap) driving at all: `legs` array only uses a/b/c/paw (hum/rad/mc/fpaw) — `scap`, `hip`, `fem`... wait hind uses fem/tib/mt/hpaw. `scap` and `hip` bones are in the `names` list and `bones` map but never animated in `drive` → they stay at rest while humerus rotates → visible gap/deformation at the shoulder and hip (the scapula doesn't move with the leg, so the skin at the shoulder creases/pops). That's a strong skeleton issue. Evidence: `const legs = ['L', 'R'].flatMap(s => [\n    { s, fore: true, a: \`hum.${s}\`, b: \`rad.${s}\`, c: \`mc.${s}\`, paw: \`fpaw.${s}\` },` — quote: `{ s, fore: true, a: \`hum.${s}\`, b: \`rad.${s}\`, c: \`mc.${s}\`, paw: \`fpaw.${s}\` },` exists. And names includes 'scap','hip'. Good.

Also: no clavicle/scapula motion means during walk the shoulder area of the skin doesn't slide.

Another skeleton issue: `setBoneTigerLocal` calls `bone.updateMatrixWorld(true)` per bone → O(n²) matrix updates each frame; and `tiger.updateWorldMatrix(true,false)` plus `tiger.matrixWorld.clone().invert()` per frame — allocations. Perf, but that's more "motion/perf".

Also `bones.spine.quaternion.copy(restLocal.spine)...` — spine/chest only get a Z-axis flex; no fore-aft spinal flexion (X axis) which is the dominant motion in a trotting cat (sagittal undulation). Actually cats have limited spinal flexion but tigers... For a big cat walking, the spine does flex. Currently only roll (Z) flex of 0.05 rad. Hmm, `flex = walking ? 0.05 * Math.sin(phase * Math.PI * 2) : 0;` — that's tiny and only lateral. Also no vertical body bob (only from ground solve). Actually the body follows old rig so bob comes from old rig.

- **motion**: 
  - Tail: `b.quaternion.copy(tailRestQ[i]).multiply(_q.setFromEuler(new THREE.Euler(bend + lift, 0, sway)));` — allocates a new Euler and Quaternion per bone per frame (8 bones × 60fps = 480 allocs/s) — GC churn. Also the tail is a single-axis (Z sway) + X bend chain with no follow-through/overshoot damping — the tail is kinematically driven with no inertia, so it snaps instantly with the body; real tails lag. Evidence: `if (m === 'relaxed') sway += 0.10 * Math.sin(t * 1.6 - u * 2.2) * (0.3 + u);` — pure sine, no velocity/acceleration coupling → tail never reacts to turns or stops.
  - Ear flick: `state.earFlick[i] = Math.max(0, state.earFlick[i] - dt * 5);` and `0.5 * Math.sin(state.earFlick[i] * Math.PI * 3) * state.earFlick[i]` — a decaying sine, fine-ish. But ears are driven by a random timer independent of mood/stimulus; also `back = state.mood === 'irritated' ? 0.35 : ...` — instant snap, no easing → ears pop.
  - Mood switching: `const mood = ud._greeting ? 'ready' : ...` recomputed every frame and `if (mood !== state.mood) { state.mood = mood; state.moodT = 0; }` — no hysteresis/debounce: mood can flip every frame if the behaviour flags oscillate (e.g., `_walking` toggling), causing tail/ear to snap. Real: add a minimum dwell time.
  - Blink: there is NO blink at all — eyes are static spheres with a painted highlight; a tiger that never blinks looks dead/creepy (uncanny). That's a great motion issue. Evidence: in buildEyes, `col=mix(col,vec3(1.,.98,.92),smoothstep(.085,.045,length(d-hl)));` or the eye quaternion. Better: quote from buildEyes showing no eyelid: `const R = 0.054;   // 眼球半径（ref）` hmm. Or the eye mesh creation. Let me quote: `eye.quaternion.setFromEuler(new THREE.Euler(-0.05, sd * 0.10, 0, 'YXZ'));` and note there's no lid geometry / no per-frame update in drive (drive never touches eyes). Actually a stronger evidence for "no blink": in `drive`, eyes are never referenced. But quote must be from code. I can quote the eye shader's `if(q.z>0.){` ... hmm.

  Let me quote from buildEyes: `const geo = new THREE.SphereGeometry(1, 28, 20);` and mention no eyelid mesh, no blink. Or better, quote the head look code: `state.look += (state.lookTarget - state.look) * Math.min(1, dt * 2.2);` — the head turns but the eyes never converge/track; the gaze is baked (`d.x-=uSd*0.018;` fixed exoduction) so the tiger's eyes never actually look at anything — it stares into the distance while its head turns. That's a great motion issue: eyes fixed, no eye tracking / no saccades.

  Also: `if (!walking && state.still > 1.5 && !ud._drinking) { state.lookT -= dt; ... state.lookTarget = (Math.random() * 2 - 1) * 0.55; }` — random yaw only, no pitch, no target-based look-at (e.g., at the player/companion). Behaviorally, a companion animal should orient its head to salient stimuli.

- **habit** (optional dimension, listed in the enum): could add one about mood derivation.

Let me also consider the outline shell parent bug more: `for (const [o, shell] of outlines) o.parent.add(shell);` — the shell is added to the same parent as the coat mesh. If the coat mesh has a local transform (GLB nodes often do), the shell will be offset. Also the shell is added AFTER `tiger.add(root)`? No — `tiger.add(root)` happens after the loop... let's check order:

```
const coat = coatMaterial(...), line = ...;
const outlines = [];
root.traverse(o => { ... outlines.push([o, shell]); ... });
for (const [o, shell] of outlines) o.parent.add(shell);
tiger.add(root);
```
So shells are added to o.parent which is inside root (or root itself). Fine. But transform mismatch remains a risk. Also, the shell shares geometry with the fill — good for memory. But `shell.bind(o.skeleton, o.bindMatrix)` — ok.

Another: the outline shell uses `THREE.BackSide` and displaces along the normal — but for a skinned mesh the displacement happens in object space before skinning? Let's look: the replace is on `#include <skinning_vertex>` and appends after it, modifying `transformed` — in three.js, `skinning_vertex` comes after `begin_vertex`/`project_vertex`? Order in the vertex shader: `begin_vertex` → `morphtarget_vertex` → `skinning_vertex` → `project_vertex`. So `transformed` is modified after skinning, in object space post-skin. `objectNormal` at that point is the pre-skin normal (skinning_vertex also transforms objectNormal via skinMatrix... actually `skinning_vertex` chunk does `transformed = (modelMatrix * instanceMatrix * vec4(transformed,1)).xyz` in newer versions? Let me recall three r15x: 

```glsl
#ifdef USE_SKINNING
	vec boneMatX = getBoneMatrix( skinIndex.x );
	...
	transformed = skinMatrix * vec4( transformed, 1.0 );
#endif
transformed = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;  // hmm, this is in project_vertex? 
```
Actually in recent three, `project_vertex` does `mvPosition = modelViewMatrix * vec4( transformed, 1.0 );` and `skinning_vertex` ends with `transformed = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`? Let me recall precisely. three.js r150+ `skinning_vertex.glsl.js`:

```
#ifdef USE_SKINNING
	vec boneMatX = getBoneMatrix( skinIndex.x );
	vec boneMatY = getBoneMatrix( skinIndex.y );
	vec boneMatZ = getBoneMatrix( skinIndex.z );
	vec boneMatW = getBoneMatrix( skinIndex.w );
	#ifdef USE_SKINNING_WEIGHTS
	...
	#endif
	vec4 skinVertex = vec4( transformed, 1.0 );
	vec4 skinned = ...;
	transformed = mixedSkinnedVertex.xyz;
	//This goes down to component level
	#ifdef USE_SKINNING_NORMAL
	...
	vec3 objectNormal = ...
	#endif
#endif
```
Hmm, in newer versions there's `skinning_normal_vertex` chunk. Anyway, `transformed` after skinning is in local/object space (modelMatrix applied in project_vertex). So displacing along `objectNormal` (which is the *unskinned* normal, since the code uses `objectNormal` directly rather than the skinned normal) means on a heavily posed limb the outline pushes along the rest normal, not the posed normal → outline thickness varies / pokes through on bent joints. That's a legit technical issue: should use the skinned normal (`transformedNormal` / the `objectNormal` after skinning chunk). Actually the code computes `vViewN=normalize(normalMatrix*objectNormal);` — using the *rest* normal for the view-space normal used in shading (`fr=1.-abs(normalize(vViewN).z)` and the fake light `l`). So the fake lighting and the "form turn" wash don't respond to pose at all — when the leg bends, the shading stays as if in rest pose → the limb looks flat/unshaded and the ink "积色" appears in wrong places. That's a strong material/motion issue with clear evidence: `vViewN=normalize(normalMatrix*objectNormal);` inside `#ifdef USE_SKINNING`.

Wait — careful: in the vertex shader, at the point of `#include <skinning_vertex>`, is `objectNormal` already skinned? In three.js the normal skinning happens in `defaultnormal_vertex` chunk which comes BEFORE `begin_vertex`? Order in meshphysical vertex: 
```
#include <uv_vertex>
#include <color_vertex>
#include <morphinstance_vertex>
#include <morphcolor_vertex>
#include <batching_vertex>
#if defined ( USE_ENVMAP || defined( USE_SKINNING )) || defined ( USE_SKINNING_NORMAL )
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
#endif
...
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinning_vertex>
#include <displacementmap_vertex>
#include <project_vertex>
```
So `skinnormal_vertex` modifies `objectNormal` BEFORE `skinning_vertex`. So `objectNormal` at the skinning_vertex point IS the skinned normal. Hmm! So `vViewN=normalize(normalMatrix*objectNormal)` is actually the skinned normal in object space → correct. OK, so that's not a bug. Good thing I checked. But note: `normalMatrix` is the normal matrix of modelView? `normalMatrix` = normal matrix of modelMatrix (mat3 of modelViewMatrix inverse transpose) — in three, `normalMatrix` is derived from `modelViewMatrix`. So `normalMatrix * objectNormal` gives view-space normal. Fine.

But wait — the outline displacement uses `objectNormal` which is skinned → good.

Hmm, but there's a subtlety: `#include <skinnormal_vertex>` only runs `#if defined(USE_SKINNING_NORMAL)` in newer versions... whatever. Let's not use that as an issue.

Let me instead focus on solid, defensible issues:

**Issue 1 (model)**: Runtime vertex surgery on nose/ear with magic numbers and no normal recompute.
Evidence: `const SX = 0.58, SY = 0.52, SZ = 0.65, DX = 0, DY = -0.05, DZ = 0.02;` — exists verbatim. 
Why wrong: non-uniform scale about bbox center without `computeVertexNormals()` → normals stale; the nose shader relies on `normalize(vNn).z` for the ink rim and `fwd` term, so the rim/nostril shading is computed from pre-deform normals → the nose reads as a flat pink blob with a wrong rim. Also the deformation is baked in world-ish local space with hard-coded offsets that break if the GLB is re-exported. Also the ear loop mutates geometry but the ear material uses `vRestN.z>0.` to decide front/back — stale normals → the white ear-spot on the back can appear on the front.
Goal: do the reshape in a data-driven way (or better, fix in Blender / bake into the GLB), and recompute normals + tangents.
Change: in `buildTigerV3`, after the position loop, call `nose.geometry.computeVertexNormals()` (and same for ears), or move the reshape into a `reshapePart(geo, fn)` helper that also recomputes normals and stores the result; better: pre-bake in Blender and delete the runtime hack.
Visible: nose rim/nostrils read correctly, ear front/back pattern lands on the right side, no shading seam.
Priority 2.

**Issue 2 (material)**: `MeshBasicMaterial` + `fog:false` + one hardcoded view-space light → the tiger is a flat decal that ignores scene lighting, fog, and time of day.
Evidence: `const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: isOutline ? THREE.BackSide : THREE.FrontSide });` — exists (≤160). 
Why wrong: In a 竹虎溪涧 ink-wash scene with atmospheric depth, an unlit, unfogged subject breaks aerial perspective; the fake light `col*=.9+.1*smoothstep(-.2,.2,l)` with fixed `vec3(-.35,.75,.55)` never matches the scene sun → the tiger looks pasted on, especially at dawn/dusk or under canopy shadow.
Goal: keep the ink-wash look but make it respond to the scene: use a lit material (MeshLambert/Phong or a custom `MeshStandardMaterial`-free approach) or at minimum sample the scene's sun direction & fog.
Change: switch `coatMaterial` to `THREE.MeshLambertMaterial` (or keep Basic but add `fog:true` and inject `#include <fog_fragment>`), pass a shared uniform `uSunDir` updated each frame from the scene's directional light, and modulate `col` by a wrapped-diffuse term; keep the outline unfogged-but-faded.
Visible: tiger darkens under canopy / at dusk, fades into mist at distance, matches the rest of the scene.
Priority 1 or 2.

**Issue 3 (color)**: `PAL.coat`/`PAL.ivory` uniforms declared but never used → the imported coral palette is dead; the coat is a single flat ochre wash with no value structure and no way to re-tint (mood/time/season).
Evidence: `uCoat: { value: new THREE.Color(PAL.coat) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(PAL.ivory) },` — need to verify exact text. Source line:
```
      uCoat: { value: new THREE.Color(PAL.coat) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(PAL.ivory) }, uAmber: { value: new THREE.Color(INK.eye) },
```
Quote first 3 → "uCoat: { value: new THREE.Color(PAL.coat) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(PAL.ivory) }," = let's count: 
"uCoat: { value: new THREE.Color(PAL.coat) }, " = 44
"uInk: { value: new THREE.Color(INK.ink) }, " = 42 → 86
"uIvory: { value: new THREE.Color(PAL.ivory) }," = 45 → 131. Good.

Why wrong: dead uniforms; also the whole body is `mix(paper,uOchre,wash)` with wash∈[0.72,1.0] → nearly uniform ochre; real tiger fur has a strong dorsoventral value gradient and the stripes are the darkest value. Currently the darkest value is the ink line, and the body value range is compressed → the tiger reads as a flat orange-brown cutout, and there's no hook for time-of-day tinting.
Goal: make the palette live and add value structure: drive `uCoat` from PAL and blend it with the paper wash by a `uTint`/`uTimeOfDay` uniform; add a 3-stop body gradient (dorsal deep / flank mid / ventral light) computed from `p.y` and `n.y`.
Change: in `coatMaterial` fragment, replace `vec3 coat=mix(paper,uOchre,wash);` with a gradient using `uCoat` and `uOchreDeep` keyed on `smoothstep` of `p.y`/`n.y`, and add `uTint`/`uExposure` uniforms updated in `drive`.
Visible: the tiger gains a rounded, volumetric body read (dark back, light belly) and can shift hue at dusk.
Priority 2.

**Issue 4 (skeleton)**: `scap` and `hip` bones are bound but never animated → shoulder/hip skin doesn't move with the leg.
Evidence: `{ s, fore: true, a: \`hum.${s}\`, b: \`rad.${s}\`, c: \`mc.${s}\`, paw: \`fpaw.${s}\` },` — exists. And names list includes 'scap','hip'. Let me double check the names line: `...['L', 'R'].flatMap(s => ['scap', 'hum', 'rad', 'mc', 'fpaw', 'hip', 'fem', 'tib', 'mt', 'hpaw'].map(b => \`${b}.${s}\`)),` yes.
Why wrong: In a real feline walk the scapula rotates ~10-15° and protracts/retracts with the forelimb, and the hip/pelvis rotates with the hindlimb; leaving them at rest while the humerus swings means the shoulder region of the skin either stretches or creases — the classic "rubber shoulder". Also the pelvis bone is only given the rigid body delta, so the hindlimb attachment never shears.
Goal: drive scap/hip from the same IK solution (shoulder protraction coupled to the paw's fore-aft position), plus a small pelvic rotation.
Change: in `drive`, after computing `E` for each leg, compute the shoulder anchor `Ss = P(rest[scap])` transformed by bodyA, and set `bones['scap.'+s]` with a rotation of `-0.35 * (target.z - pawRest.z)/stride` about the local Z/X; similarly `hip`. Or run a 3-bone IK (scap→hum→rad) with the scapula as the first link.
Visible: the shoulder blade visibly slides under the fur during a step; no candy-wrapper pinching at the shoulder; the silhouette of a walking tiger reads much more feline.
Priority 1.

**Issue 5 (motion)**: No blink, no eye tracking — the eyes are painted-on spheres with a fixed exoduction offset; the head turns but the gaze never moves.
Evidence: `d.x-=uSd*0.018;` exists inside the eye shader. Or `eye.quaternion.setFromEuler(new THREE.Euler(-0.05, sd * 0.10, 0, 'YXZ'));`. I'll quote the latter plus mention. Actually the strongest: quote `d.x-=uSd*0.018;` with comment `// 眼球外转注视：虹膜中心略向颞侧偏移`. The full line in source: `            d.x-=uSd*0.018;` preceded by comment line `// 眼球外转注视：虹膜中心略向颞侧偏移`. I'll quote `d.x-=uSd*0.018;` — short and verbatim. Maybe better to quote something more descriptive. Let me use: `eye.quaternion.setFromEuler(new THREE.Euler(-0.05, sd * 0.10, 0, 'YXZ'));` (72 chars) — shows the eye orientation is a one-time constant set at build time, never touched in `drive`.
Why wrong: Cats blink ~12-20 times/min; a stare without blinks or saccades triggers the uncanny valley. Also the gaze is baked into the shader (`d.x-=uSd*0.018`), so the tiger can never actually look at the player or a bird — the head turns via `state.look` but the eyes stay locked.
Goal: add lids + gaze.
Change: (a) add a `uBlink` uniform to the eye material and a lid mesh (or shader-based lid: darken/scale the iris and draw a coat-colored arc from the top); simplest: add `uBlink` that scales `q.y` domain and mixes to `uCoat`-colored lid; drive it in `drive` with a Poisson-ish timer (3-7 s interval, 90 ms close, 60 ms open) and a forced double-blink on mood change. (b) add `uGaze` (vec2) uniform updated in `drive` from a look-at target (player position / `state.lookTarget`), clamped to ±0.18 rad, with saccade easing (fast 60 ms move, micro-drift).
Visible: the tiger blinks, and its eyes actually follow you / snap to a target — huge "it's alive" payoff.
Priority 1.

**Issue 6 (motion)**: Tail is a pure sine with no inertia/follow-through and per-frame allocations.
Evidence: `if (m === 'relaxed') sway += 0.10 * Math.sin(t * 1.6 - u * 2.2) * (0.3 + u);` — exists. Or `b.quaternion.copy(tailRestQ[i]).multiply(_q.setFromEuler(new THREE.Euler(bend + lift, 0, sway)));` — shows allocation. I'll use the sine one for the "no dynamics" argument and mention the Euler allocation in the approach.
Why wrong: A tail is a passive dynamic structure: it lags the body, overshoots on direction change, and keeps swinging after a stop. A phase-shifted sine keyed to global time `t` means the tail is perfectly in sync with the walk cycle and instantly stops/restarts when the tiger stops — it reads as a wobbly antenna, not a tail. Also `new THREE.Euler(...)` per bone per frame = 480 allocations/s.
Goal: spring-damper chain (verlet or critically-damped spring per joint) driven by the parent's angular velocity, with mood changing stiffness/frequency.
Change: add `tailVel[8]`, `tailPos[8]`; in `drive`, compute target sway from mood + body yaw rate (`(yawNow - yawPrev)/dt`), integrate `vel += (target - pos)*k*dt - vel*c*dt`, propagate a traveling wave down the chain with a per-joint delay; reuse a module-level `_e` Euler.
Visible: when the tiger turns or stops, the tail keeps swinging and settles; while walking it lags a beat behind the hips.
Priority 2.

**Issue 7 (motion/habit)**: Mood has no hysteresis and is recomputed every frame from boolean flags → snapping.
Evidence: `if (mood !== state.mood) { state.mood = mood; state.moodT = 0; }` — exists. And the mood expression line. 
Why wrong: `_walking`/`_companion`/`_greeting` can toggle frame-to-frame (e.g., at a waypoint), so the tail/ear/pose snap between moods with no transition; `state.moodT = 0` also resets the "irritated after 6 s still" timer. Real animals transition over ~0.5-1 s.
Goal: debounce + cross-fade.
Change: add `moodPrev`, `moodBlend`, require the new mood to persist ≥0.8 s before committing (`moodCandidate/moodCandT`), and lerp the tail/ear parameters between `moodPrev` and `mood` over 0.6 s instead of the if/else chain.
Visible: no more instant tail teleport when the tiger starts/stops walking; ear flatten eases in.
Priority 3.

Maybe also an issue about `hideOld(true)` being called every frame in update — trivial. Or the O(n) `surfaceZ` scan. Or the outline shell parent transform. Let me consider swapping issue 7 for the outline shell one since it's a concrete rendering bug... But I need to cover dimensions: model(1), material(2), color(3), skeleton(4), motion(5,6). That's 6 issues covering all 5 required dimensions. I could add a 7th: the outline shell transform bug (model/material). Let me include it as issue 7 with dimension "model" — actually it's more material/render. Let me make it "material" priority 2? Hmm, I already have material #2. Multiple issues per dimension is allowed.

Actually, let me reconsider: is the shell transform bug real? `for (const [o, shell] of outlines) o.parent.add(shell);` — the shell has identity local transform. If `o` (the coat SkinnedMesh) has a non-identity local transform in the GLB (very common: node with translation/scale), then the shell renders at a different place → a doubled/offset ink outline. This is a real latent bug. But I can't verify the GLB. I'll phrase it as a robustness fix: copy the transform. Risk: low. Evidence quote: `for (const [o, shell] of outlines) o.parent.add(shell);` — exists. Good, and it's short.

Hmm, but is it more valuable than the mood hysteresis? I think the outline one is a concrete correctness issue with a visible payoff (misaligned ink line). But the mood one is more "animation craft". I have 7 slots max. Let me do 7: include both, drop... I have model(1), material(2), color(3), skeleton(4), motion(5 eyes), motion(6 tail), and then choose between mood-hysteresis and outline-transform. Let me include the outline transform as #7 under "material" since it's a rendering correctness issue, and mention mood hysteresis inside... no, better keep separate concerns. 

Actually, let me reconsider the eye issue vs. a "habit" dimension. The enum includes "habit" but the required dimensions are model, material, color, skeleton, motion. I'll do 7 issues: 1 model, 2 material, 3 color, 4 skeleton, 5 motion(eyes/blink), 6 motion(tail), 7 motion(mood hysteresis) — and fold the outline transform into... hmm. Let me make #7 the outline shell (material) and put mood hysteresis as part of... 

I'll go with 7: 
1. model — runtime vertex surgery without normal recompute
2. material — MeshBasicMaterial + fog:false + fixed fake light
3. material — outline shell loses the mesh's local transform (render correctness)
4. color — dead PAL uniforms + flat value range
5. skeleton — scap/hip never driven
6. motion — no blink / no gaze
7. motion — tail pure sine, no follow-through (+ allocations)

That covers all 5 required dims, 7 issues. Mood hysteresis can be mentioned in first_generation or folded into #7's approach. Actually I could mention mood hysteresis in the tail issue's approach (cross-fade). Fine.

Hmm, but maybe the outline shell one is weaker/riskier to claim. Let me double-check the code: 

```js
if (kind === 'coat') {
      o.material = coat;
      const shell = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, line) : new THREE.Mesh(o.geometry, line);
      if (o.isSkinnedMesh) shell.bind(o.skeleton, o.bindMatrix);
      shell.frustumCulled = false; shell.name = 'tiger-v3-ink-outline'; shell.userData.isOutline = true;
      outlines.push([o, shell]);
```
then `for (const [o, shell] of outlines) o.parent.add(shell);`

Yes — shell never copies `o.position/quaternion/scale/matrix`. If the coat mesh node has any local transform, the outline is offset. Also note: if `o` is a SkinnedMesh, `shell.bind(o.skeleton, o.bindMatrix)` — bindMatrix is the mesh's bind matrix; but the shell's own matrixWorld differs from o's → skinning result differs. Real bug risk. Also there's a second issue: the shell is added to `o.parent` but `o` might be re-parented... no.

Also worth noting: the outline shell is added but never registered for `hideOld`/detach cleanup — `revertTigerV3` does `api.root.removeFromParent()` which removes the whole root including shells (they're children of nodes inside root). OK fine.

Another thought on the outline: `OUTLINE_W = 0.03` in *object* units post-skin, but the mesh is scaled by `TIGER_V3_K`? The displacement `transformed+=normalize(objectNormal)*uOutline*press;` happens in object space before modelMatrix, and the GLB root may be scaled... `root` scale isn't set explicitly; `TIGER_V3_K` is used to convert ref units. If the geometry is in ref units and the root has scale K... Actually `vRestP=position` and then `vec3 p=vRestP/uK` implies geometry positions are in K-scaled units. So the outline width 0.03 is in geometry units = K*ref units → 0.03/1.36 = 0.022 ref units. And `press` ranges 0.35–1.8. So line width varies 0.01–0.054 geometry units. On a tiger ~4 units long that's thin. Also, screen-space consistency: a fixed object-space width means the line gets thinner with distance (perspective) — for an ink-wash look you'd want a width that doesn't collapse at distance and doesn't blow up up close. That's a good "material" point too but I'll fold it into the outline issue: make the outline width screen-space compensated (`uOutline * clamp(dist, ...)`) and copy the transform.

Hmm, combining two things in one issue is okay if coherent: "墨线外壳：变换丢失 + 线宽不随距离补偿". Both are about the outline shell. Good.

Let me now verify each quote exists verbatim.

1. `const SX = 0.58, SY = 0.52, SZ = 0.65, DX = 0, DY = -0.05, DZ = 0.02;` — from source: `        const SX = 0.58, SY = 0.52, SZ = 0.65, DX = 0, DY = -0.05, DZ = 0.02;` ✓ (I'll quote without leading spaces.)

2. `const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: isOutline ? THREE.BackSide : THREE.FrontSide });` — count: that's about 122 chars. ✓

3. `for (const [o, shell] of outlines) o.parent.add(shell);` ✓

4. `uCoat: { value: new THREE.Color(PAL.coat) }, uInk: { value: new THREE.Color(INK.ink) }, uIvory: { value: new THREE.Color(PAL.ivory) },` ✓ (131 chars)

5. `{ s, fore: true, a: \`hum.${s}\`, b: \`rad.${s}\`, c: \`mc.${s}\`, paw: \`fpaw.${s}\` },` ✓ — in JSON I need to escape backticks? No, backticks are fine in JSON. But `${s}` is fine too.

6. `eye.quaternion.setFromEuler(new THREE.Euler(-0.05, sd * 0.10, 0, 'YXZ'));` ✓

7. `if (m === 'relaxed') sway += 0.10 * Math.sin(t * 1.6 - u * 2.2) * (0.3 + u);` ✓

Also for the "no normals recompute" claim, I should double check: after the nose loop, code does `pos.needsUpdate = true; nose.geometry.computeBoundingSphere();` — no computeVertexNormals. ✓ Same for ears: `ep.needsUpdate = true; ear.geometry.computeBoundingSphere();` ✓. And the ear shader uses `if(vRestN.z>0.)` — vRestN = normal attribute → stale. ✓ Strong.

Also the nose shader: `float fwd=smoothstep(.15,.6,normalize(vNn).z);` and `col=mix(col,uInk,(1.-smoothstep(.3,.75,normalize(vNn).z))*.55);` — uses stale normals. ✓

Now, function names for evidence:
1. `buildTigerV3` (the nose reshape block is inside buildTigerV3). ✓
2. `coatMaterial` ✓
3. `buildTigerV3` ✓
4. `coatMaterial` ✓
5. `buildTigerV3` (legs array) — the `legs` const is inside buildTigerV3. ✓ But the driving is in `drive`. I'll set function to "buildTigerV3 → drive" or just "drive". The quote is from buildTigerV3. Use function: "buildTigerV3 (legs 表) / drive".  Maybe keep it simple: "buildTigerV3".
6. `buildEyes` ✓
7. `drive` (the tail loop is inside drive) ✓

File paths: `frontend/assets/swampTiger/tigerSkinV3.js` for all.

Now write the JSON. Keep it in Chinese, technical, concrete.

Let me write detailed change approaches.

Issue 1 approach: 
- 新增 `reshapeGeometry(geo, fn)` 工具：遍历 position 应用 fn，然后 `geo.computeVertexNormals()`（耳/鼻都是低模，代价可忽略），并把结果缓存到 `geo.userData.baked=true` 防止重复烘焙（`upgradeTigerToV3` 可能被多次调用）。
- 把 SX/SY/SZ 等魔数提到模块顶部的 `NOSE_SHAPE`/`EAR_SHAPE` 常量表，并加注释单位（ref units）。
- 更彻底：在 Blender 里把鼻/耳修好再导出，运行时删除这段；用 `?tiger=v3raw` 开关做 A/B。
- 耳的 `vRestN.z>0.` 判前背改成用烘焙后的法线 + `abs()` 阈值加 smoothstep 过渡，避免硬边。

Visible: 鼻镜的墨缘/鼻孔位置正确、不再像贴上去的粉色块；耳背白斑确实长在背面，翻转头部时不会闪。

Issue 2 approach:
- `coatMaterial` 改用 `THREE.MeshLambertMaterial`（保留 `onBeforeCompile` 注入），或保留 Basic 但：
  - `fog: true`，并在 fragment 末尾保留 `#include <fog_fragment>`（Basic 默认有 fog chunk，只要 fog:true 就会生效）；
  - 新增共享 uniform `uSunDir`（vec3，view space）与 `uSunCol`，每帧在 `drive` 里从场景 `DirectionalLight` 取 `light.position` 变换到 view space 写入；
  - 把 `float l=dot(normalize(vViewN),normalize(vec3(-.35,.75,.55))); col*=.9+.1*...` 换成 wrapped diffuse：`float ndl=dot(vViewN,uSunDir)*.5+.5; col*=mix(.78,1.12,smoothstep(.25,.85,ndl));` 保持水墨的低对比但方向正确。
  - 阴影端：接收 `shadowMap` 代价高，退而求其次用 `uAmbientOcclusion` 按 `p.y`/腿间做假 AO。
- 回滚：`?tiger=nofog` 或保留旧材质分支。

Visible: 黄昏/林荫下虎身整体压暗偏冷，走进雾里会自然淡出，不再像贴纸。

Issue 3 approach:
- `shell.position.copy(o.position); shell.quaternion.copy(o.quaternion); shell.scale.copy(o.scale);` 或直接 `shell.applyMatrix4` / 把 shell 作为 `o` 的子节点并 `shell.matrixAutoUpdate=false; shell.matrix.copy(o.matrix)`。更稳：`o.add(shell); shell.position.set(0,0,0)...` 但 skinned mesh 子节点会继承变换两次——所以用 sibling + 复制变换最安全。
- 线宽屏幕补偿：在 vertex 里 `float d=-(modelViewMatrix*vec4(transformed,1.)).z; transformed+=normalize(objectNormal)*uOutline*press*clamp(d*0.06,0.6,2.2);` 让远处线不细成锯齿、近处不糊。
- 另外 `shell.renderOrder = o.renderOrder - 1` 避免与填充面 z-fighting；`shell.material.depthWrite=true`。

Visible: 全身墨线均匀贴合轮廓，转身/贴近看时线宽稳定，不再出现某块身体双线或错位的黑边。

Issue 4 approach:
- 删掉未使用的 `uCoat/uIvory` 或真正用起来：`vec3 base=mix(uCoat,uOchre,.55);` 让 `TIGER_CORAL_PALETTE` 成为唯一色源。
- 加三段明度：`float dor=smoothstep(.1,.9,n.y)*smoothstep(1.4,2.6,p.y);` `coat=mix(coat,uOchreDeep,dor*.35);` 腹侧 `coat=mix(coat,paper,smoothstep(-.2,-.8,n.y)*.5);`
- 加 `uTint`/`uExposure` uniform，在 `drive` 里按场景时间（runtime 里的 dayPhase）插值：黄昏 `uTint=#E8A05A`，夜间 `#6E7FA8`，强度 0.85–1.05。
- 条纹对比：把 `inkM` 的 `smoothstep(.34,.6,...)` 收紧到 `(.30,.52)` 并让 `inkC` 在脊背更焦（`mix(uInk, vec3(0.06), dor)`）。

Visible: 虎背明显更重、腹胁更亮，体积感出来；条纹更焦更断，符合"墨分五色"；黄昏时整只虎偏暖。

Issue 5 approach:
- 在 `drive` 的腿部循环里，除了 hum/rad/mc/fpaw，再解 `scap`：
  - 计算前肢落点的相对前后 `pz=(target.z-L.pawRest.z)/stride`；
  - `scapRot = -0.30*pz`（绕局部 Z 或 X，取决于骨骼朝向，用 `aimMatrix` 把 scap 的 +Y 指向 `shoulderAnchor + protract`）；
  - 具体：`const sc=P(rest['scap.'+s]); setBoneTigerLocal(bones['scap.'+s], inv, aimMatrix(bodyA.clone().multiply(rest['scap.'+s]), sc, sc.clone().add(new THREE.Vector3(0,-0.1,-0.35*pz)).applyMatrix4(bodyA)));`
  - 髋同理：`hip` 用 `+0.22*pz` 反向，并让 `pelvis` 在 trot 相位上加 ±0.06 rad 的 Y 轴旋转（猫科行走的骨盆旋转）。
- 顺带把 `solveTwoBone` 升级为带肩胛的三段链，或至少在 IK 之前把肩点 S 沿体轴前后挪 `0.06*pz`，让上臂根部不脱开。
- 风险：scap 骨骼轴朝向未知 → 先用 `aimMatrix`（它用 restDir 自适应），并加 `?tiger=noscap` 回滚。

Visible: 走/跑时肩胛骨明显前后滑动，肩部皮肤不再被拉成糖果纸褶皱；后躯随骨盆轻微摆胯，步态更像真猫科。

Issue 6 approach:
- 眼材质加 `uBlink`(0..1)、`uGaze`(vec2) uniform。
- 眨眼：`drive` 里维护 `blinkT`，间隔 `2.5+Math.random()*4.5` s，闭合 0.09 s、张开 0.07 s（用 `smoothstep` 非对称）；mood 切换或听到声音时强制一次。shader 里：`float lid=smoothstep(0.55-mix(0.,1.15,uBlink), 0.75-mix(0.,1.15,uBlink), q.y); col=mix(col, uLidCol, lid);` 并让瞳孔随眨眼轻微压缩。
- 注视：`uGaze` 由 `drive` 计算——目标取 `tiger.userData.lookAt`（玩家/鸟），无目标时用 `state.lookTarget` 加一个缓慢的 saccade 噪声；`d += uGaze;` 替换固定的 `d.x-=uSd*0.018;`（保留外转为常量偏置 + 动态 gaze）。限制 `length(uGaze)<0.22`，用 `exp` 缓动做 60 ms 快速扫视 + 微 tremor。
- 头眼协调：头转到目标 70% 后眼补剩下的 30%（真实猫的 head-eye coordination）。

Visible: 虎会眨眼、会盯着你看，你走近时它的瞳孔/视线跟过来——"活物感"提升最大的一条。

Issue 7 approach:
- 模块级复用 `_e = new THREE.Euler()`、`_q2`，去掉每帧 `new THREE.Euler/new THREE.Quaternion/new THREE.Vector3`（drive 里 leg 循环每帧 new 了 pole、cPos.clone 等，约 40+ 次/帧）。
- 尾链改成弹簧-阻尼：`tailSway[8]`, `tailVel[8]`；目标 `tgt = moodAmp*sin(...)` 之外再叠加 `bodyYawRate*-0.9*(0.2+u)` 与 `bodyPitchAccel`；积分 `vel += (tgt-pos)*k*dt - vel*c*dt; pos += vel*dt;` k/c 按 mood：relaxed k=45,c=7；irritated k=180,c=9；ready k=220,c=12。
- 行波延迟：`pos[i]` 用 `pos[i-1]` 的滞后值（`hist[i]` 环形缓冲，延迟 1-2 帧）→ 波动从根传到梢。
- mood 切换加 0.6 s 交叉淡入（`moodPrev/moodBlend`），避免尾/耳瞬移。

Visible: 急停/转弯时尾巴继续甩两下才停；行走时尾梢比臀部慢半拍；情绪切换时尾巴是"渐变成抽打"而不是瞬间跳变。

first_generation: 建议先做 tiger-skin-6（眨眼+注视）——理由：改动局部（只碰 buildEyes 的 shader uniform + drive 里 20 行），零风险回滚（不加 uniform 就退回原样），但它是"活物感"收益最大的一条；而且它不依赖骨骼/材质重构，能独立验证。

Hmm, but priority 1 items are 2 (material/fog), 5 (scap), 6 (eyes). The instruction says "建议第一代先进化哪一条 issue id 及理由". I'll pick tiger-skin-6 for max visible payoff per risk. Or pick 5 (scap) since it's a structural fix. I'll go with 6 and mention 5 as second.

Let me assign priorities: 
1. model nose/ear normals — priority 2
2. material unlit/fog — priority 1
3. material outline shell — priority 2
4. color flat/dead palette — priority 2
5. skeleton scap/hip — priority 1
6. motion eyes blink/gaze — priority 1
7. motion tail dynamics — priority 2

Risk fields: mention rollback flags.

Now write the JSON. Keep summary one sentence.

Name: "斑阑·虎 V3 蒙皮外皮".

Let me make sure quotes are ≤160 chars and verbatim.

Quote 5: `{ s, fore: true, a: \`hum.${s}\`, b: \`rad.${s}\`, c: \`mc.${s}\`, paw: \`fpaw.${s}\` },` — in the source it's:
```
    { s, fore: true, a: `hum.${s}`, b: `rad.${s}`, c: `mc.${s}`, paw: `fpaw.${s}` },
```
✓

Quote 6: `eye.quaternion.setFromEuler(new THREE.Euler(-0.05, sd * 0.10, 0, 'YXZ'));` ✓

Quote 7: `if (m === 'relaxed') sway += 0.10 * Math.sin(t * 1.6 - u * 2.2) * (0.3 + u);` ✓

Quote 2: `const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: isOutline ? THREE.BackSide : THREE.FrontSide });` — count ~123 ✓

Quote 3: `for (const [o, shell] of outlines) o.parent.add(shell);` ✓

Quote 4: 131 chars ✓

Quote 1: `const SX = 0.58, SY = 0.52, SZ = 0.6

I have thought about this long enough; time to give my answer.
