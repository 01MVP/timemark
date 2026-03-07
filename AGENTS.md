# Repository Guidelines

## Project Structure & Module Organization
- Monorepo uses `pnpm` workspaces + Turborepo.
- Main apps live in `apps/`:
  - `apps/timemark` (primary app, Next.js + Hono + Prisma, port `3001`)
  - `apps/mindmirror` (sibling app, same stack, port `3002`)
- Shared packages live in `packages/`:
  - `packages/lib-server` (AI, SMS, logging server utilities)
  - `packages/ui` (shared React UI components)
- Product and planning docs are in `docs/` and `apps/*/docs/`.
- Keep feature code close to its app (`src/components`, `src/server/routes`, `src/hooks`), and avoid cross-app imports outside workspace packages.

## Build, Test, and Development Commands
- From repo root:
  - `pnpm dev` — starts `timemark` dev server through Turbo.
  - `pnpm build` — builds `timemark` (also runs Prisma generate via task deps).
  - `pnpm lint` / `pnpm type-check` — lint and type-check `timemark`.
  - `pnpm db:generate|db:push|db:migrate|db:studio` — database workflows for `timemark`.
- For app-specific work, run commands in app folders (example: `cd apps/mindmirror && pnpm dev`).

## Coding Style & Naming Conventions
- TypeScript-first; keep `strict`-safe code and explicit types at public boundaries.
- Formatting/linting uses Biome (`biome.json`) and `.editorconfig`.
- Indentation: tabs, size 4; line endings: LF.
- Naming:
  - Components/files: kebab-case (example: `thread-timeline.tsx`)
  - Hooks: `use-*.ts` (example: `use-time-blocks.ts`)
  - Tests: `*.test.ts` under `__tests__/`.

## Testing Guidelines
- Current tests use Node’s built-in test runner (`node:test`) with `assert`.
- Run targeted tests directly, e.g.:
  - `node --test apps/timemark/src/app/(thread)/thread/stats/__tests__/page-helpers.test.ts`
- Add focused unit tests next to affected modules (`__tests__`) when changing parsing, reporting, or stats logic.

## Commit & Pull Request Guidelines
- Follow concise, imperative commit subjects; optional conventional prefixes are used (example: `chore: initialize timemark...`).
- Keep commits scoped (one feature/fix per commit) and include related schema/env updates.
- PRs should include:
  - clear summary and risk notes,
  - linked issue/task,
  - screenshots/video for UI changes,
  - confirmation that `pnpm build` passes locally (CI validates PRs against `main`).

## Security & Configuration Tips
- Never commit secrets; use `.env.local` in each app.
- For Prisma changes, update `prisma/schema.prisma`, then run `pnpm db:generate` and the appropriate migration/push command.
