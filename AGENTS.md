# Hard Flip working agreement

These instructions apply throughout this project. The lead owns the final result. Sub-agents handle their assignments and report back without spawning more agents.

## Every task

1. Read the original request and later clarifications. Turn them into short, testable acceptance criteria. Include the requested style, references, target views, player experience and constraints when relevant. Read the affected files and capture a baseline before changing them. Preserve unrelated work, including edits happening concurrently.
2. **Always delegate.** Start at least one worker or explorer immediately. Split independent work across sub-agents in parallel while the lead handles integration or another useful part. Even for a small question, delegate a focused evidence check. Give each agent the brief, its deliverable, owned paths, dependencies and verification steps. Give each file, build, export or remote job one owner. Queue dependent work when slots are full.
3. Always use a separate **independent_reviewer** and **visual_reviewer**. Start specialist reviews in parallel where relevant. Review the integrated candidate before delivery, including proposed answers for advice-only tasks. Only the visual reviewer can mark visual review N/A, with a reason, when the task has no visual impact.
4. Run the review loop below. Authors cannot sign off on their own work. Keep the final update concise. Include what changed, verification results, reviewer verdicts, links to relevant evidence and any unresolved limits.

## Roles and model selection

Use the project profiles in `.codex/agents/`. The lead chooses assignments. Use built-in workers for implementation and explorers for investigation.

| Role | Assignment |
| --- | --- |
| `technical_artist` | Create or refine 3D assets, rigs, textures and scene dressing. |
| `independent_reviewer` | Check every requirement, correctness, regressions and test coverage. Use GPT-6.2 Astra at xhigh effort by default. |
| `visual_reviewer` | Compare the actual result to the original brief and references. Use GPT-6.1 Terra for visual inspection. |
| `rig_reviewer` | Required for character, rig, mesh, animation, pose solver or board-contact changes. |
| `gameplay_reviewer` | Required for changes affecting play, parks, camera, controls, runtime assets, rendering, performance or packaging. |

**Use a different model for independent review from the lead and all authors.** Reserve the review model before assigning workers. If GPT-6.2 Astra is an author or lead, choose an unused available model suited to complex review, preferring GPT-6.3 Astra at xhigh effort. Check available models and actual assignments. A different reasoning effort alone does not qualify.

Check the spawn tool for named roles. If it only accepts a task name, the name alone does not load the profile. Use this fallback for missing roles or a conflicting pinned model.

1. Read `.codex/agents/<role>.toml`. Spawn a generic agent with the profile's model and reasoning effort explicitly selected, applying the different-model rule above. Use `fork_turns="none"` where supported for model overrides.
2. Pass the original brief and clarifications, evidence paths, assignment and the profile's instructions, or direct the agent to read that exact file and this agreement. A fresh agent needs the full brief to judge the result.
3. If delegation, a distinct review model or a required capability is unavailable, continue all feasible checks, disclose the gap and mark that review unverified. Never claim an independent pass from self-review.

## Review and revision

- Give reviewers the original request, references, acceptance criteria, current files or draft, baseline and reproducible evidence. Reviewers inspect the work directly and return findings without changing it.
- Return **PASS**, **REVISE** or **UNVERIFIED** for each applicable requirement. Cite a file and line, command result, screenshot region or frame. For defects state the impact, recommended change and how to verify it. Separate required fixes from optional polish. Missing evidence cannot pass.
- The lead reconciles findings against the request. Send each required fix to its owner. Resolve disagreements using a reproduction or comparison and record why any suggestion was declined. Fix root causes, rerun affected checks, refresh captures and return the integrated revision to the independent reviewer and affected specialists. Recheck earlier passes invalidated by later changes.
- Repeat until all required checks pass. If blocked, try another feasible approach, finish independent work and report the specific remaining blocker. Do not silently lower the standard, weaken tests or substitute a polished preview for the delivered result.

## Visual acceptance

Use the requested direction as the standard. An existing stylized rider does not satisfy a request for realism simply because it matches the roster. Agree on observable checks from the brief before production. Inspect fresh output at intended viewing size and close up. Existing `review/` galleries are useful baselines only.

For game changes, confirm that the intended assets loaded without fallback or browser warnings. Capture matched before/after views when a baseline exists. Show normal gameplay quality at speed alongside detailed stills, since photo mode raises rendering quality. For movement inspect real-time and slow-motion playback or consecutive frames through transitions. Label evidence with build, rider or park, camera, pose or time and quality setting.

### Realistic characters

- **Identity and anatomy** — Compare front, profile, three-quarter and rear views with the reference. Check silhouette, proportions, facial structure, eye alignment, hands, fingers, footwear and distinctive details. Reject fused or missing features, mannequin expressions and implausible joints.
- **Surfaces** — Inspect face and clothing close-ups under neutral and actual park lighting. Skin, hair, fabric, rubber and metal should respond distinctly. Check natural folds, thickness, texture scale, seams, hair edges and highlights. Reject painted-on depth, waxy skin and texture stretching.
- **Movement** — Inspect chase and side views during riding, pushing, deep crouch, takeoff, flip, grab, landing and recovery. Check weight transfer, balance, joint volume, cloth clearance, foot planting, deck separation and timed recontact. Reject visible clipping, collapse, sliding, snapping and accidental hovering. Check every affected rider.

### Environments and interface

- **Place and scale** — Check wide, rider-height and close views against the location brief. Verify rider-relative dimensions, distinctive landmarks, believable material wear, grounded props, coherent lighting, contact shadows, reflections and horizon continuity.
- **In motion** — Ride through each affected location. Check parallax, sightlines, obstacle readability, approach and landing space, collision alignment and camera clearance. Reject distracting repetition, seams, flicker, pop-in and floating objects. Check shared rendering changes in Pacific Park daylight, Skyline sunset and Neon Yard wet night, including reduced quality.
- **Interface** — For menus, HUD and touch controls check the requested hierarchy and style, readable contrast, alignment, focus and interaction states, safe margins and unobstructed gameplay on desktop and small touch screens.

## Asset workflow

Read `ART.md` for provenance and `README.md` for play and build instructions. Use **Blender**, **Atlas Cloud** and **Tripo** whenever they improve the result. Atlas Cloud can supply consistent reference art and Tripo can produce textured base meshes directly or through Atlas Cloud. Use suitable rigging tools and refine topology, UVs, materials, armatures and weights in Blender. Inspect and correct generated geometry before acceptance.

- Use configured credentials and authorized inputs within available spending permissions. Check existing assets and jobs before submitting. Keep secrets out of files, logs and builds. Record sources, usage rights, generation settings and reproducible export steps in `ART.md`. Keep the game fully local and playable offline.
- Preserve references, source GLBs and editable Blender files in `art/riders/`. Export skinned runtime GLBs to `src/models/`. Check bone names, rest transforms, axes, scale, weights, materials, textures and vertex colors against `scripts/riders/rig.py`, `src/riderModel.js`, `src/skater.js` and current tests.
- The regeneration script overwrites editable and runtime files. Preserve manual edits first. To regenerate Kai only, run `blender -b --factory-startup --python-exit-code 1 -P scripts/riders/rig.py -- 0`. Use index 1 for Nova or 2 for Axel. Omitting the index rebuilds all three.

## Verification

- Run focused checks early. Use `node tests/rider-meshes.mjs` and `node tests/motion.mjs` for riders and `node tests/parks.mjs` for terrain and clearance. Mesh tests alone cannot establish visual quality.
- For game or runtime asset changes, run `npm run build` before `npm test` so the standalone checks use current assets. The build regenerates `dist/` and `Hard-Flip.html`. Run `npm run test:photo` or `npm run test:timed` when those flows are affected. Verify the standalone game offline.
- For performance-sensitive changes compare frame times, load cost and adaptive quality against the same route, viewport and device before and after. Investigate regressions even when automatic quality reduction hides them.
- For instructions or configuration alone, validate the changed files, role references and discovery without rebuilding the game.
