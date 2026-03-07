# MindMirror (心镜) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Clone `apps/timemark` to `apps/mindmirror` and ship a first usable 心镜体验：每日语音记录、原则/目标配置、AI 每日镜像报告、基于报告继续对话。

**Architecture:** Keep the existing voice + timeline flow from Timemark, then add MindMirror domain models and APIs around principles, nightly report generation, and report follow-up chat. Reuse current auth and recording infrastructure, and reshape UI copy/navigation for the new mental-reflection product.

**Tech Stack:** Next.js App Router, Hono API routes, Prisma + PostgreSQL, Better Auth, Tailwind CSS, Vercel AI-compatible generation utilities.

---

### Task 1: Workspace & App Bootstrap

**Files:**
- Create: `apps/mindmirror/**` (copy from `apps/timemark/**`)
- Modify: `pnpm-workspace.yaml`

**Step 1: Register new app package**
- Include `apps/mindmirror` in workspace package list.

**Step 2: Rename package identity**
- Update `apps/mindmirror/package.json` app name and scripts branding.

**Step 3: Update docs/env naming essentials**
- Keep runnable defaults and align app-level naming to `mindmirror`.

### Task 2: Data Model for Principles & Mirror Reports

**Files:**
- Modify: `apps/mindmirror/prisma/schema.prisma`
- Modify: `apps/mindmirror/src/types/index.ts`

**Step 1: Add principle/goal storage model**
- Add user-level profile model that stores selected preset and custom principles/goals.

**Step 2: Add daily mirror report model**
- Add report model with summary, mirror feedback, alignment details, time distribution, and suggestions.

**Step 3: Add report conversation model**
- Add lightweight chat model for follow-up interactions on top of daily report.

### Task 3: API Routes & AI Analysis Pipeline

**Files:**
- Create: `apps/mindmirror/src/server/lib/mirror-presets.ts`
- Create: `apps/mindmirror/src/server/lib/mirror-report.ts`
- Create: `apps/mindmirror/src/server/routes/mirror-profile.ts`
- Create: `apps/mindmirror/src/server/routes/mirror-reports.ts`
- Modify: `apps/mindmirror/src/server/app.ts`

**Step 1: Implement profile API**
- `GET/PUT /api/mirror-profile` for preset selection + custom principles/goals.

**Step 2: Implement report generation API**
- `GET/POST /api/mirror-reports` for fetch/generate daily report.

**Step 3: Implement nightly batch endpoint**
- `POST /api/mirror-reports/nightly` with secret protection for scheduled generation.

**Step 4: Implement report chat endpoint**
- `POST /api/mirror-reports/chat` to continue reflection conversation based on report context.

### Task 4: MindMirror UI Experience

**Files:**
- Modify: `apps/mindmirror/src/app/page.tsx`
- Modify: `apps/mindmirror/src/app/auth/login/page.tsx`
- Modify: `apps/mindmirror/src/components/brand/timemark-logo.tsx`
- Modify: `apps/mindmirror/src/components/thread/thread-sidebar.tsx`
- Modify: `apps/mindmirror/src/components/thread/thread-header.tsx`
- Modify: `apps/mindmirror/src/components/thread/thread-dock.tsx`
- Modify: `apps/mindmirror/src/app/(thread)/thread/settings/page.tsx`
- Modify: `apps/mindmirror/src/app/(thread)/thread/stats/page.tsx`

**Step 1: Rebrand pages and navigation**
- Rename copy to 心镜 domain and adjust IA around journal / mirror report / settings.

**Step 2: Build principles setup UI**
- Let users pick preset principles and add custom goals/rules.

**Step 3: Build daily mirror report UI**
- Display nightly AI summary, principle alignment, mirror feedback, and time usage distribution.

**Step 4: Build report follow-up chat UI**
- Add a lightweight chat panel to ask questions based on report output.

### Task 5: Validation

**Files:**
- Test: `apps/mindmirror/src/server/lib/__tests__/mirror-presets.test.ts` (new)
- Test: `apps/mindmirror/src/server/lib/__tests__/mirror-report.test.ts` (new)

**Step 1: Add targeted tests for new helpers**
- Validate preset normalization and time-distribution logic.

**Step 2: Run app type-check and tests**
- Run `pnpm --filter mindmirror type-check` and targeted `node --test` commands.

**Step 3: Run lint if needed**
- Run `pnpm --filter mindmirror lint` and fix only newly introduced issues.
