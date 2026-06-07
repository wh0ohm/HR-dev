# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

All commands are run from the monorepo root unless otherwise noted.

```bash
# Recommended: start everything (Docker + backend + frontend) in one shot
./dev.sh

# Or start all workspaces via bun
bun run dev

# Start individually
cd apps/backend && bun run dev        # Elysia API on :3000, watch mode
cd apps/frontend && bun run dev       # Vite dev server on :5200

# Type-check
bun run typecheck                     # across all workspaces
cd apps/backend && bun run typecheck
cd apps/frontend && bun run typecheck

# Lint (frontend only)
cd apps/frontend && bun run lint

# Database
cd apps/backend && bun run db:push    # push schema to Postgres (no migrations)
cd apps/backend && bun run db:studio  # open Drizzle Studio
cd apps/backend && bun run db:seed    # seed with test data

# Reset dev data
./reset-dev.sh           # soft: clears submissions/tasks/onboardings/offboardings/notifications; keeps users, cycles, templates, audit logs
./reset-dev.sh --full    # full: also clears KPI cycles and audit logs; keeps users, departments, templates, service owners
./reset-dev.sh --nuke    # nuke: wipes everything and re-seeds from scratch
```

**Note:** `reset-dev.sh` uses `read -p` and requires an interactive TTY. When running from Claude Code, replicate nuke manually:
```bash
docker exec -i hr_postgres psql -U hr_user -d hr_db -q -c "TRUNCATE role_permissions, features, roles RESTART IDENTITY CASCADE;"
# (cascades to all dependent tables automatically)
cd apps/backend && bun run db:seed
```

**Note:** `drizzle-kit push` also requires a TTY when it detects column renames (it prompts rename vs drop+add). Apply renames directly: `docker exec hr_postgres psql -U hr_user -d hr_db -c "ALTER TABLE ... RENAME COLUMN ..."`

**Infrastructure:** Postgres runs on port **5433** (non-standard, container name `hr_postgres`) and Redis on **6379** via Docker (`docker-compose.yml`). `dev.sh` starts them automatically if not already healthy.

## Architecture

This is a **Bun monorepo** (`bun workspaces`) with:
- `apps/backend` — Elysia (Bun-native HTTP framework) API
- `apps/frontend` — React 19 + Vite SPA
- `packages/types` — shared TypeScript types (currently minimal)

### Backend (`apps/backend`)

**Runtime:** Bun. **Framework:** Elysia. **ORM:** Drizzle ORM on Postgres. **Queue:** BullMQ over Redis. **Email:** Resend via BullMQ worker.

**Request flow:**
1. `src/index.ts` — mounts CORS, JWT/cookie plugins, WebSocket endpoint, all route groups (`authRoutes`, `kpiRoutes`, `hrRoutes`, `employeeRoutes`, `notificationRoutes`, `adminRoutes`, `rbacRoutes`), global error handler
2. `src/middleware/auth.ts` — `authMiddleware` plugin derives `authUser` from the `auth_token` httpOnly cookie; two authorization helpers: `assertRole()` throws 403 if role name not in allowlist; `assertFeature()` throws 403 if the user's role lacks the given feature key (async DB check); `hasFeature()` is the non-throwing variant
3. Route files in `src/routes/` each call `.use(authMiddleware)` and use `assertRole()` or `assertFeature()` inline

**Auth:** Microsoft OAuth 2.0 only in production. `GET /auth/microsoft` → Microsoft → `GET /auth/microsoft/callback` → sets httpOnly `auth_token` JWT cookie → redirects to `APP_URL/auth/callback`. Dev bypass: `POST /auth/dev-login` (disabled in production). JWT TTL is 60 min.

**RBAC model:** Roles are stored in the `roles` table (not an enum). The `features` table is a developer-managed catalog seeded at deploy time — HR can assign features to roles via the UI but cannot add/remove feature definitions. `role_permissions` is the many-to-many join. The 4 system roles (`admin`, `hr`, `manager`, `user`) have `is_system = true` and cannot be deleted or renamed. Use `assertRole(authUser, 'admin', 'hr')` for coarse role guards; use `assertFeature(authUser, 'kpi.manage_cycle')` for fine-grained feature guards.

Feature keys follow two namespaces:
- Functional keys (`kpi.*`, `onboarding.*`, `offboarding.*`, `user.*`, `role.*`, `audit_log.*`, `analytics.*`, `service_owner.*`) — guard API routes via `assertFeature()`
- Navigation keys (`nav.*`) — one per sidebar item (15 total: `nav.dashboard`, `nav.kpi`, `nav.history`, `nav.my_team`, `nav.secondary_grading`, `nav.employees`, `nav.submissions`, `nav.onboarding`, `nav.offboarding`, `nav.grading`, `nav.core_kpi`, `nav.cycles`, `nav.services`, `nav.roles`, `nav.audit`) — control sidebar visibility client-side only; never checked server-side

**KPI grading flow** (routes in `src/routes/hr.ts` and `src/routes/kpi.ts`):
1. Manager approves submission → status: `submitted` → `approved`
2. HR grades main/secondary tasks: `PATCH /hr/grade/:id` — sets `actual_grade` per task; explicit `inArray(['main','secondary'])` filter prevents touching core tasks
3. HR grades core tasks (step 1): `PATCH /hr/core-grade/:id` (HR/admin only) — sets `hr_grade` per core task; if a secondary grader is assigned, notifies them; if no secondary grader, sets `actual_grade = hr_grade` directly
4. Secondary grader grades core tasks (step 2): `PATCH /hr/secondary-grade2/:id` — requires HR to have graded first; sets `grader2_grade`; computes `actual_grade = scoreToGrade((hr_grade_val + grader2_grade_val) / 2)` per task
5. `tryFinalizeSubmission()` helper is called after every grading action — transitions to `graded` only when all tasks have `actual_grade`; computes final grade as Main×70% + Secondary×20% + Core×10%

Secondary grader is stored in `kpi_submissions.secondary_grader_assigned_to`. HR assigns via `PATCH /hr/grade/:id/secondary-grader`. Submissions assigned to the current user are fetched via `GET /hr/secondary-grading`.

**Onboarding → user creation:** When `PATCH /hr/onboarding/:id/approve` is called, the handler automatically creates a `users` row from the onboarding record's data (name, email, role, department, reportTo, position, startDate) and stores the new user's id in `onboardings.created_user_id`. If a user with that email already exists, it links to them instead of creating a duplicate.

**BullMQ queues** (`src/lib/queue.ts`): Queues share one Redis connection — `hr-emails` (processed by `src/workers/email.ts` via Resend; skips silently when `RESEND_API_KEY` is empty), `hr-offboarding` (processed by `src/workers/offboarding.ts`; transitions offboarding status `approved` → `completed`), and `hr-kpi-cycle` (processed by `src/workers/kpi-cycle.ts`).

**Notifications:** `src/lib/notify.ts` inserts a DB row and immediately pushes to the user's WebSocket topic (`user:<id>`) via `wsPublish`. The WS endpoint in `index.ts` subscribes authenticated connections to `user:<id>` and `role:<roleName>` topics.

**Path alias:** `@/` maps to `src/` in both backend tsconfig and frontend (via Vite alias).

**Environment** (`src/lib/env.ts`):
- `DATABASE_URL` — Postgres connection string (project uses port 5433)
- `REDIS_URL` — defaults to `redis://localhost:6379`
- `JWT_SECRET` — required
- `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID`
- `APP_URL` — frontend origin (default `http://localhost:5200`)
- `API_URL` — backend origin (default `http://localhost:3000`)
- `RESEND_API_KEY` — if empty, email jobs log and skip
- `FROM_EMAIL`, `COMPANY_DOMAIN`

### Frontend (`apps/frontend`)

**Stack:** React 19, React Router v7, TanStack Query v5, Zustand, React Hook Form + Zod, Tailwind CSS v4, Axios.

**API client** (`src/lib/api.ts`): Axios instance with `baseURL: '/api'` and `withCredentials: true`. Vite proxies `/api` → `http://localhost:3000` and `/ws` → `ws://localhost:3000`. A 401 response interceptor redirects to `/login` unless already on a public path.

**Auth state** (`src/stores/authStore.ts`): Zustand store. On app mount `App.tsx` calls `GET /api/auth/me`; success → `setUser`, failure → `clearUser`. `isLoading: true` initially prevents rendering routes before auth is resolved. Helper exports:
- `useHasFeature(key)` — hook that returns `true` if the current user has that feature key
- `homePath(roleName)` — returns `/hr/dashboard` for hr/admin, `/dashboard` for others

**TanStack Query cache:** `qc.clear()` is called on sign-out (in `Sidebar.tsx`) to prevent one user's cached data from appearing to the next user on the same browser session.

**Sidebar nav** (`src/components/layout/Sidebar.tsx`): Items are defined in a single `ALL_NAV` array. Every item has a `featureKey: 'nav.*'` — no item is always visible. Items are filtered by `user.features` from `/auth/me`. The dashboard entry resolves its `to` path at render time via `homePath()`. To add a new nav item: (1) add a `nav.*` feature to the seed and assign it to roles, (2) add the entry to `ALL_NAV`, (3) add it to `MENU_HIERARCHY` in `src/pages/admin/RolesPage.tsx` (with any functional sub-permissions nested under it).

**Route protection** (`src/components/ProtectedRoute.tsx`): Wraps `<Outlet />`. No `allowedRoles` prop = any authenticated user. With `allowedRoles` = redirects to `/unauthorized` if `user.roleName` not in the list.

**Route access groups** (from `App.tsx`):
- Any authenticated user: `/dashboard`, `/kpi`, `/history`, `/secondary-grading`, `/manager/team`, `/employees/:id`
- `hr | admin | manager`: `/employees`, `/hr/offboarding`
- `hr | admin`: `/hr/dashboard`, `/hr/onboarding/**`, `/hr/offboarding/new`, `/hr/grading`, `/hr/core-kpi`, `/admin/submissions`, `/admin/cycles`, `/admin/reports`, `/admin/services`, `/admin/roles`
- `admin` only: `/admin/audit`

**Role names** (matched against `roles.name` in DB, same strings used everywhere): `admin | hr | manager | user`

**Real-time** (`src/stores/notificationStore.ts`): On auth, connects a `WebSocket` to `/ws`. Incoming `{ type: 'notification', payload }` messages push into the store. Disconnects on logout. Auto-reconnects after 5 s if the socket closes while notifications exist.

### Database

Schema-first with Drizzle (`drizzle-kit push`, no migration files). Key tables: `users`, `departments`, `roles`, `features`, `role_permissions`, `kpi_cycles`, `kpi_submissions`, `kpi_tasks`, `core_kpi_templates`, `onboardings`, `offboardings`, `email_dispositions`, `service_owners`, `notifications`, `audit_logs`.

All routes write to `audit_logs` via `writeAuditLog()` for significant mutations. The `audit_logs` table is append-only — never update or delete rows.

Full schema reference (column-level detail, DDL, enums, and RBAC seed SQL): `docs/database.md`.
