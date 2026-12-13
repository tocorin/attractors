## Commits
- schema: (fix|add|chg) - description (refs #|norefs)
- if the change relates to a task from .agents/TASKS.md, use (refs #t-<task number>) instead of norefs
- commit descriptions in English; UI texts are in Russian
- a bugfix within a task is a separate commit: fix - description (refs #t-<number>)

## Tasks
- recorded in .agents/TASKS.md, template: t-<number>-short description
- description on the next line; detailed description is optional
- done tasks are marked with strikethrough
- work on exactly one task at a time; if the user starts another task, remind them of the current one
- task lifecycle: implement -> npx tsc --noEmit && npx vite build -> visual check via dev server (localhost:3000/attractors/) -> strike through in .agents/TASKS.md -> commit with refs #t-<number>
- do not close a task without the user's confirmation unless they explicitly approved it
- no drive-by refactoring: if a task requires structural changes beyond its scope (new types, moving responsibilities, changing the architecture), propose them first and wait for approval, or suggest a separate refactoring task
- rejected or irrelevant proposals may be recorded in .agents/TASKS.md struck through with a "Неактуальна (won't fix)" note and a short reason

## Workflow files
- open tasks live in .agents/TASKS.md, completed tasks in .agents/DONE.md, postponed ideas in .agents/BACKLOG.md
- номера задач не переиспользуются: следующий свободный номер хранится в .agents/COUNTER.md, новую задачу заводить под ним и сразу обновлять счётчик
- postponed tasks are recorded in .agents/BACKLOG.md in the TASKS.md format; moving a task between TASKS.md and BACKLOG.md is a separate commit
- when more than 10 struck-through tasks accumulate in .agents/TASKS.md, move them to .agents/DONE.md (with descriptions, keeping task order); the move is always a separate commit
- after the move, task numbers are not reused; new tasks get the next free number

## Architecture
- monorepo on npm workspaces: the app lives in apps/attractors/, the generic engine in packages/commons (@taco/vis-commons, imported as a workspace dependency); commons knows nothing about concrete attractors
- attractor modules (apps/attractors/src/attractors/) own everything simulation-related: derivative, info (title, description, latex equations), parameter descriptors (key, label, default, step, min, description), integration settings (timeSpan, dt), initial conditions, origin and camera view; origin, view and scale are given in the system's raw coordinates, the engine applies the origin shift and the uniform scale (default 1) when building trajectories and scales the camera pose on setSystem
- apps/attractors/src/attractors/index.ts exposes the engine contract: `registry` (SystemMeta[] — name, label, info, parameters, view, origin, scale) and `simulate(systemName, params)` returning raw Trajectory[]
- engine entry point: packages/commons/src/index.ts — Canvas (props: store + simulate), Controls, InfoPanel, CollapsibleSection, createSettingsStore({ registry, defaultSystem }), rk4, types, styles (@taco/vis-commons/styles.css)
- Canvas is presentation only: it applies the origin shift and colors, delegates particle rendering to the active strategy, and disposes it on profile switch
- particle rendering lives in packages/commons/src/particles.ts behind the ParticleRenderer strategy (sprites, spheres, points)
- all settings live in the store created by createSettingsStore (packages/commons/src/store.ts); the store instance is created by the app and passed to components via props; Canvas subscribes for rebuilds and reads getState() inside the animation loop; setSystem applies the system's view to the camera pose
- adding a new attractor = module file (with info block) + registerX(modules) in attractors/index.ts + a label in the LABELS map there (the Controls select is rendered from the registry)
- procedural music engine lives in apps/attractors/src/music/ (UI: MusicPanel.tsx rendered from App.tsx; pure logic: prng.ts, theory.ts, generator.ts; Web Audio: synth.ts, scheduler.ts, offline.ts, wav.ts); it is self-contained in the app workspace and independent of the attractor engine

## Project notes
- dist/ is rebuilt with `npm run build` from the repo root (proxies to the app workspace); base is '/attractors/' (required for GitHub Pages — do not remove the prefix)
- pushing to main triggers .github/workflows/deploy.yaml, publishing dist/ to https://tocorin.github.io/attractors/
- docker-compose.yml serves dist/ via nginx on port 7080 at the root path (without the /attractors/ prefix)
- unit tests for pure logic run with `npm test` (Node 22 built-in test runner + `--experimental-strip-types`, no extra test dependencies)
