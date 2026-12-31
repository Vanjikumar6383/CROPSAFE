# WildGuard Architecture & Worker Ownership (Monorepo)

## 1. Monorepo Structure
WildGuard is organized into three npm workspaces (`"workspaces": ["frontend", "backend", "database"]`) plus documentation and release packaging:
- `frontend/` (`@wildguard/frontend`): Next.js 15 App Router UI on `http://localhost:3000`, rewriting `/api/*` and `/uploads/*` to `BACKEND_URL` (`http://127.0.0.1:4000`) for same-origin cookies and SSE.
- `backend/` (`@wildguard/backend`): Express.js REST + SSE API server on `http://127.0.0.1:4000`.
- `database/` (`@wildguard/database`): PostgreSQL + PostGIS schema/migrations, Docker Compose (host port `5433`), and `database/db.ts` supporting external PostgreSQL+PostGIS OR automatic persistent embedded PostgreSQL (`@electric-sql/pglite` stored in `database/.pgdata/`) with SQL `ST_MakePoint`, `ST_SetSRID`, `ST_DWithin`, and `ST_Distance` functions.
- `docs/`: Project specifications (`docs/prompt.md`) and architecture/ownership documentation (`docs/ARCHITECTURE.md`).
- `git/`: Clean, push-safe Git repository staging area (`main` branch) containing only source code, docs, migrations, scripts, tests, and workspace manifests (excluding `node_modules/`, `.next/`, `.pgdata/`, `.env*`, and uploaded binaries).

## 2. Theme & Design System (Black-Dominant)
- Primary background: `#000000`
- Primary text / secondary dominant: `#FFFFFF`
- Card surface: `#0A0A0A` / `#111111`
- Secondary background: `#111111`
- Border: `#262626`
- Muted text: `#A3A3A3`
- Primary buttons: `#FFFFFF` background with `#000000` text
- Danger: `#DC2626` (high-risk / error only)
- Warning: `#D97706` (medium-risk / warning only)

## 3. Shared Types & REST API Contracts
- `backend/src/types/index.ts` and `frontend/src/types/index.ts` (keep synchronized).
- Privacy rules: Public report DTOs never expose `reporter_phone`, `reporter_email`, or other farmers' registered farm coordinates.

## 4. Disjoint Worker Ownership (Zero File Collisions)

### `architect` (Scaffold Owner)
- Root: `package.json`, `.gitignore`, `.env.example`
- `docs/`: `ARCHITECTURE.md`, `prompt.md`
- `git/`: Clean Git-initialized staging copy (`main`)
- `database/**` (`db.ts`, `seed.ts`, `seed-types.ts`, `package.json`, `tsconfig.json`, `docker-compose.yml`, `migrations/001_init.sql`)
- `backend/package.json`, `backend/tsconfig.json`, `backend/.env`, `backend/src/lib/db.ts`, `backend/src/types/index.ts`
- `frontend/package.json`, `frontend/tsconfig.json`, `frontend/next.config.ts`, `frontend/postcss.config.mjs`, `frontend/.env.local`, `frontend/src/types/index.ts`, `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`

### `backend` owns:
- `backend/src/server.ts` (Express app entrypoint on `PORT` 4000, CORS, cookie-parser, `/uploads` static serving, health check, route mounting)
- `backend/src/middleware/**` (auth, RBAC, error handling)
- `backend/src/routes/**` (Express routers porting all endpoints from `backend/src/legacy-next-api/api/**`, then deleting `backend/src/legacy-next-api/`)
- `backend/src/lib/**` (excluding `db.ts`: `auth.ts`, `geo.ts`, `risk.ts`, `notifications.ts`, `push.ts`, `rate-limit.ts`, `realtime.ts`, `validators/**`)
- `backend/uploads/**`

### `frontend-core` owns:
- `frontend/src/lib/client-api.ts`
- `frontend/src/components/ui/**`
- `frontend/src/components/layout/**`
- `frontend/src/components/maps/**` (Leaflet + CARTO/map API key `NEXT_PUBLIC_MAP_API_KEY` + Google Maps fallback)
- `frontend/public/sw.js`
- Pages 1–8 & 12–13:
  - `frontend/src/app/page.tsx`
  - `frontend/src/app/register/page.tsx`
  - `frontend/src/app/login/page.tsx`
  - `frontend/src/app/forgot-password/page.tsx`
  - `frontend/src/app/dashboard/page.tsx`
  - `frontend/src/app/report/page.tsx`
  - `frontend/src/app/alerts/page.tsx`
  - `frontend/src/app/map/page.tsx`
  - `frontend/src/app/profile/page.tsx`
  - `frontend/src/app/farms/page.tsx`

### `frontend-community` owns:
- `frontend/src/components/community/**`
- `frontend/src/components/notifications/**`
- `frontend/src/components/safety/**`
- `frontend/src/components/admin/**`
- Pages 9–11 & 14–17:
  - `frontend/src/app/community/page.tsx`
  - `frontend/src/app/notifications/page.tsx`
  - `frontend/src/app/safety/page.tsx`
  - `frontend/src/app/admin/page.tsx`
  - `frontend/src/app/admin/reports/page.tsx`
  - `frontend/src/app/admin/farmers/page.tsx`
  - `frontend/src/app/admin/settings/page.tsx`

### `verifier` owns:
- `tests/**`
- `scripts/**`
