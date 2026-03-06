# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Essential Commands

All commands must be run from the `apps/timemark` directory:

```bash
# Development (auto-generates Prisma client, runs on port 3001)
pnpm dev

# Database operations (all use dotenv-cli wrapper)
pnpm db:generate    # Generate Prisma client to src/generated/client
pnpm db:push        # Push schema changes (development)
pnpm db:migrate     # Create migration (production)
pnpm db:studio      # Open Prisma Studio

# Build and type checking
pnpm build          # Generates Prisma client then builds
pnpm type-check     # Generates Prisma client then runs tsc

# Code quality
pnpm lint           # Run Biome linting
pnpm lint:fix       # Auto-fix linting issues
pnpm format         # Format code with Biome
```

## Architecture Overview

### Complete Isolation Philosophy

This app follows the "Shared Nothing" architecture (see `docs/MONOREPO_BEST_PRACTICES.md`):
- **Independent database schema**: Uses PostgreSQL schema `time_tracker` exclusively
- **Independent user system**: Has its own User and Session tables, NOT shared with main app
- **Independent authentication**: Own Better Auth instance with phone-only login
- **Can be extracted**: Designed to be moved to a separate repo if needed

### Database Architecture (Prisma 7)

**Schema Location**: `prisma/schema.prisma`
- Uses single schema: `["time_tracker"]`
- All models must have `@@schema("time_tracker")` directive
- Prisma client generated to custom location: `src/generated/client/`

**Prisma 7 Adapter Pattern** (`src/lib/db.ts`):
```typescript
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
export const db = new PrismaClient({ adapter });
```

**Key Models**:
- `User`: Independent user table (phone number auth)
- `Session`: Better Auth sessions
- `TimeBlock`: Voice-recorded time entries with AI parsing（含 `title` 简短标题字段）
- `DailyReport`: AI-generated daily summaries
- `VoiceTranscript`: Raw transcript + parsed JSON archive

### API Architecture (Hono)

**Entry Point**: `src/server/app.ts` → mounted at `src/app/api/[[...route]]/route.ts`

**Structure**:
```
/api/voice          → Voice transcription (DashScope ASR) + time parsing
/api/time-blocks    → CRUD for time entries
/api/reports        → Daily report generation (DeepSeek)
/api/auth/*         → Better Auth routes (separate Next.js route)
```

**Authentication Middleware**: `src/server/middleware/auth.ts`
- Validates Better Auth session
- Injects `userId` into Hono context
- All API routes except /voice/transcribe require auth

### Authentication (Better Auth)

**Config**: `src/lib/auth.ts`
- **Phone number only**: Email/password disabled
- **Development**: Prints OTP to console
- **Production**: Requires SMS service integration (TODO in code)
- **Session**: 7 days, cookie-cached for 5 minutes

**Client**: `src/lib/auth-client.ts` (Better Auth React client)

### AI Integration

**Speech-to-Text**: `src/server/lib/speech.ts`
- Uses DashScope ASR API (`DASHSCOPE_*`) for transcription
- Stores uploaded audio to COS/S3-compatible storage and returns `audioUrl`

**Time Parsing**: `src/server/lib/time-parser.ts`
- Uses DeepSeek via `@community/lib-server/ai/generateObject`
- Parses natural language into structured time blocks（支持 `title`）
- Model configured via `OPENAI_MODEL` env var

### Routes (Current)

- `/` → landing page（未登录用户默认入口）
- `/auth/login` → phone OTP login page（Thread visual style）
- `/thread` → main timeline experience (requires auth)
- `/thread/stats` → insights page (requires auth)
- `/thread/settings` → settings page (requires auth)

> Legacy routes such as `/app`, `/statistics`, `/settings`, `/history`, `/reports/*` were removed.

### Monorepo Dependencies

**Workspace Packages** (must be transpiled in next.config.ts):
- `@community/config`: Feature flags and settings
- `@community/lib-client`: Client-side utilities
- `@community/lib-server`: AI utilities, ASR (used for time parsing)
- `@community/lib-shared`: Shared types and utilities
- `@community/ui`: Shared React components

## Important Patterns

### Environment Variables

**Required** (see `.env.example`):
- `DATABASE_URL`: PostgreSQL connection (shared with main app, different schema)
- `BETTER_AUTH_SECRET`: Auth encryption key
- `BETTER_AUTH_URL`: Must match deployment URL (http://localhost:3001 in dev)
- `OPENAI_API_KEY`: For Whisper and DeepSeek
- `OPENAI_BASE_URL`: API endpoint (supports custom endpoints)
- `OPENAI_MODEL`: Model name (default: deepseek-v3.1)
- `NEXT_PUBLIC_SITE_URL`: Public site URL for CORS

### Database Schema Initialization

**First-time setup**:
```bash
# Create the schema in PostgreSQL
psql $DATABASE_URL -c "CREATE SCHEMA IF NOT EXISTS time_tracker;"

# Generate and push
pnpm db:generate
pnpm db:push
```

### Type Safety

- Hono app exports `AppType` for type-safe client usage
- Prisma generates types to `src/generated/client/`
- All API routes use Zod for validation

## Common Development Tasks

### Adding a New API Route

1. Create route file in `src/server/routes/your-route.ts`
2. Register in `src/server/app.ts`: `.route("/your-route", yourRouter)`
3. Apply auth middleware if needed: `.use(authMiddleware)`

### Adding a New Database Model

1. Edit `prisma/schema.prisma`
2. Add `@@schema("time_tracker")` to the model
3. Run `pnpm db:generate && pnpm db:push`
4. Import from `@/generated/client` (not `@prisma/client`)

### Modifying AI Prompts

- **Time parsing**: Edit system prompt in `src/server/lib/time-parser.ts`
- **Daily reports**: Edit prompt in `src/server/routes/reports.ts`
- Both use `generateObject` from `@community/lib-server/ai`

## Troubleshooting

### Prisma Client Not Found

Run `pnpm db:generate` - the client is in a custom location (`src/generated/client`)

### Authentication Issues

- Check `BETTER_AUTH_URL` / `NEXT_PUBLIC_SITE_URL` match the current access origin
- In dev, OTP codes print to console
- Sessions stored in `time_tracker.Session` table

### Login `Failed to fetch`

- Most common cause is origin mismatch (e.g. opening app via LAN IP but client points to `localhost`)
- Ensure browser access origin and auth base URL are aligned
- If testing on phone, use the same LAN URL consistently for both page access and API calls

### Database Connection Issues

- Verify `time_tracker` schema exists in PostgreSQL
- Check DATABASE_URL has correct credentials
- Ensure Prisma adapter is properly configured in `src/lib/db.ts`

### Port Conflicts

This app runs on port 3001 (main app uses 3000). Change in `package.json` dev script if needed.
