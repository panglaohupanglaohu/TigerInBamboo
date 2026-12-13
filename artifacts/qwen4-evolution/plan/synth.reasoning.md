I need to output a single JSON object, no markdown fences. Let me design comprehensively but keep thinking short.

Let me construct the JSON carefully covering all 8 assets: bamboo, environment, pheasant, plants-dialog, rabbit, tiger-habit, tiger-model, tiger-motion, tiger-skin. That's 9 actually. Let me count: bamboo, environment, pheasant, plants-dialog, rabbit, tiger-habit, tiger-model, tiger-motion, tiger-skin = 9 assets.

Roadmaps: each asset needs gen entries with issue ids from diagnosis. Use the first_generation guidance where given.

Let me write roadmaps:

bamboo: gen1 bamboo-4, gen2 bamboo-1, gen3 bamboo-2, gen4 bamboo-5, gen5 bamboo-3, gen6 bamboo-6, gen7 bamboo-7.

environment: gen1 environment-7, gen2 environment-5, gen3 environment-4, gen4 environment-3, gen5 environment-1, gen6 environment-6, gen7 environment-2.

pheasant: first_generation null → I decide. pheasant-3 (dead palette, single source) is cheap; but pheasant-5 (walk bob dead code + legs never referenced) is the most visible. Actually pheasant-5 is motion, high visible. Let's do gen1 pheasant-5, gen2 pheasant-3 (color source unify, prerequisite for pheasant-2), gen3 pheasant-6 (flight), gen4 pheasant-4 (wing/tail skeleton), gen5 pheasant-2 (material iridescence), gen6 pheasant-7 (flock habit), gen7 pheasant-1 (ageK).

Hmm but pheasant-3 is prerequisite for pheasant-2. Fine.

plants-dialog: gen1 plants-dialog-4, gen2 plants-dialog-1, gen3 plants-dialog-3, gen4 plants-dialog-6, gen5 plants-dialog-2, gen6 plants-dialog-5, gen7 plants-dialog-7.

rabbit: gen1 rabbit-2, gen2 rabbit-1, gen3 rabbit-6 (color dead constants, cheap), gen4 rabbit-4 (material fog), gen5 rabbit-3 (skeleton controller), gen6 rabbit-5 (ear geometry), gen7 rabbit-7 (habit).

tiger-habit: gen1 tiger-habit-2, gen2 tiger-habit-4, gen3 tiger-habit-1, gen4 tiger-habit-3, gen5 tiger-habit-6, gen6 tiger-habit-5, gen7 tiger-habit-7.

tiger-model: gen1 tiger-model-4, gen2 tiger-model-1, gen3 tiger-model-2, gen4 tiger-model-3, gen5 tiger-model-5, gen6 tiger-model-7, gen7 tiger-model-6.

tiger-motion: gen1 tiger-motion-1, gen2 tiger-skeleton-2, gen3 tiger-motion-2, gen4 tiger-motion-3, gen5 tiger-skeleton-1, gen6 tiger-motion-4, gen7 tiger-skeleton-3.

tiger-skin: first_generation null → gen1 tiger-skin-2 (material lighting, priority1), gen2 tiger-skin-6 (eyes), gen3 tiger-skin-5 (scap/hip), gen4 tiger-skin-7 (tail), gen5 tiger-skin-4 (palette), gen6 tiger-skin-3 (ink lines), gen7 tiger-skin-1 (normals).

Hmm, but tiger-skin-2 and tiger-model-2 overlap (both MeshBasicMaterial). Note that in why_first.

dimensions: 6 with fitness criteria.

mechanism: overlay storage /frontend/evo/<assetId>/<gen>/... Actually overlay per generation: /frontend/evo/<jobId>/overlay/<relative path>. Server middleware: for paths starting /frontend/evo/<gen>/, strip prefix and serve from overlay dir if exists else fallback to /frontend/. Also need a page /frontend/evo/<gen>/tiger.html that is a copy of original tiger.html (or served virtually) so relative paths resolve.

API list:
- GET /api/evolution/state
- POST /api/evolution/evolve (async job)
- GET /api/evolution/job?id=
- GET /api/evolution/generation?id=&gen= (diff)
- POST /api/evolution/promote
- POST /api/evolution/rollback
- POST /api/evolution/score (write)
- GET /api/evolution/lineage
- GET /api/evolution/diff
- POST /api/evolution/preview (create overlay gen)
- GET /api/evolution/ie/snapshot (bridge ingest)
- POST /api/evolution/feedback

Let me include ~12 endpoints.

evolution_page: nav — engine.html adds top-level tab nav (画境 / 演化 / 引擎) or a pill; since engine.html is single page, add a segmented nav in header with hash routing #/engine #/evolution, and Evolution section contains iframe#evoStageA (baseline /frontend/tiger.html) and iframe#evoStageB (/frontend/evo/<gen>/tiger.html) side by side, plus diff viewer, lineage tree, trigger button, scoring panel, IE linkage panel.

ie_bridge: ie_to_evolution list, evolution_to_ie list, bus design: BroadcastChannel("evolution-bus") + shared window.EvoBus singleton with state store; engine.html hosts both; IE snapshot → evolution fitness; evolution → IE {type:"gen", ...} shows notification, and IE can inject "focus asset" and "evidence".

scoring: by "AIDriveAI", items with weights summing to 1, pass_line 0.75 maybe. Items: 视觉可辨增益, 解剖/物理可信度, 代码质量与回滚安全, 性能开销, 与场景一致性(光/雾/时间), 习性叙事性, IE指标改善.

Let me write weights: 视觉可辨增益 0.22, 解剖与物理可信度 0.18, 习性与叙事 0.15, 场景一致性(光雾时) 0.12, 代码安全与可回滚 0.13, 性能预算 0.10, IE适应度指标改善 0.10 → sum = 1.00. pass_line 0.72.

Now write vision: one paragraph.

Let me be careful about JSON validity. Write it out.

Also files arrays per asset.

bamboo files: ["frontend/js/bamboo.js"]
environment: ["frontend/js/environment.js"]
pheasant: ["frontend/js/bird.js","frontend/js/bio/GoldenPheasant.js","frontend/js/bio/AvianBodyBuilder.js"]
plants-dialog: ["frontend/js/plants.js","frontend/js/dialog.js"]
rabbit: ["frontend/js/rabbit.js","frontend/js/rabbitInk.js","frontend/js/bio/BioEntityMesh.js","frontend/js/bio/SaltatorialLocomotionController.js"]
tiger-habit: ["frontend/js/tiger.js","frontend/js/agentMind.js"]
tiger-model: ["frontend/assets/swampTiger/moebiusTiger.js","frontend/assets/swampTiger/swampTigerV2.js","frontend/assets/swampTiger/tigerCoralGait.js"]
tiger-motion: ["frontend/js/bio/FelineLocomotionController.js","frontend/js/tiger.js"]
tiger-skin: ["frontend/assets/swampTiger/tigerSkinV3.js"]

Now write the JSON. Keep thinking short — done. Output only JSON.

I'll make acceptance criteria concrete and observable.

Let me draft the full JSON now.