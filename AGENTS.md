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
- postponed tasks are recorded in .agents/BACKLOG.md in the TASKS.md format; moving a task between TASKS.md and BACKLOG.md is a separate commit
- when more than 10 struck-through tasks accumulate in .agents/TASKS.md, move them to .agents/DONE.md (with descriptions, keeping task order); the move is always a separate commit
- after the move, task numbers are not reused; new tasks get the next free number

## Architecture
- attractor modules (src/attractors/) own everything: derivative, info (title, description, latex equations), parameter descriptors (key, label, default, step, min, description), integration settings (timeSpan, dt), initial conditions, origin and camera view
- Canvas is presentation only: no knowledge of concrete attractors, their parameters, or particle internals
- particle rendering lives in src/particles.ts behind the ParticleRenderer strategy (sprites, spheres, points); Canvas delegates particle updates to the active renderer and disposes it on profile switch
- collapsible panel sections use CollapsibleSection (src/CollapsibleSection.tsx)
- Controls renders parameter inputs dynamically from the descriptors of the current system
- all settings live in the zustand store (src/store.ts); Canvas reads via useSettingsStore (subscribe for rebuilds, getState() inside the animation loop)
- adding a new attractor = module file (with info block) + registerX(modules) in attractors/index.ts + an <option> in the Controls select

## Project notes
- dist/ is rebuilt with vite build; base is '/attractors/' (required for GitHub Pages — do not remove the prefix)
- pushing to main triggers .github/workflows/deploy.yaml, publishing dist/ to https://tocorin.github.io/attractors/
- docker-compose.yml serves dist/ via nginx on port 7080 at the root path (without the /attractors/ prefix)
