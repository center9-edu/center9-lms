# Center9Edu LMS

Learning management system for the Center9Edu technology education center.
The landing page lives in the separate `center9-website` repository.

| Component           | Package             | Technology                                        |
| ------------------- | ------------------- | ------------------------------------------------- |
| `apps/web`          | `@center9/web`      | React 19 SPA: Vite, TanStack Router + Query, Tailwind CSS 4 |
| `apps/api`          | `@center9/api`      | NestJS 12 (REST, ESM)                             |
| `packages/database` | `@center9/database` | Prisma 7 + PostgreSQL (driver adapter)            |
| `infra/docker`      | –                   | PostgreSQL 18 for local development               |

Architecture and conventions: [docs/architecture/README.md](docs/architecture/README.md).

## Requirements

- **Node.js 24 LTS** (`>=24.11`, see `.nvmrc`)
- **pnpm 11.10.0** (pinned in `packageManager`, enabled through Corepack)
- Docker Desktop (or Docker Engine + Compose v2)

```bash
nvm use            # or install Node 24 however you prefer
corepack enable    # use the exact pnpm version declared in package.json
```

## Run locally from scratch

```bash
git clone <repo-url> center9-lms && cd center9-lms

# 1. Environment variables (local only; .env is gitignored)
cp .env.example .env

# 2. Install dependencies – also runs prisma generate and builds @center9/database
pnpm install

# 3. Start PostgreSQL (waits until healthy)
pnpm db:up

# 4. Apply migrations
pnpm db:migrate:deploy

# 5. Run API + web
pnpm dev
```

Check that it works:

- Web: <http://localhost:3000> – redirects to `/dang-nhap`. After logging in as an admin (see below), the dashboard shows “API và database sẵn sàng”
- API liveness: `curl localhost:3001/health` → `{"status":"ok"}`
- API readiness (checks the database): `curl localhost:3001/health/ready` → `{"status":"ok","database":"up"}`
  (returns `503` with `{"status":"error","database":"down"}` when the database is unreachable)

Stop the database: `pnpm db:down` (data stays in the `center9-lms_postgres-data` Docker volume).

### First admin account

There is no sign-up: accounts are created by admins. Create the first `SUPER_ADMIN` once per database:

```bash
pnpm build
pnpm --filter @center9/api create-super-admin <username> "<full name>"
```

It prints a temporary password once. Log in at <http://localhost:3000/dang-nhap> and set a new password. The account
administration page is not rebuilt in the new web yet; create other accounts through `POST /users`. The script refuses to run if a `SUPER_ADMIN` already exists.

For local testing, `pnpm db:seed` instead creates fake accounts for every role (`admin`, `ql.mai`, `nv.ha`, `gv.lan`,
`gv.nam`, `hs.minh`, `hs.an`, `ph.hung`), all with the password `qwer1234`, plus fake profiles (`HS0001`–`HS0002`,
`GV0001`–`GV0002`) and two guardians. It only runs against a local `DATABASE_URL`
with no accounts yet, so reset first: `pnpm --filter @center9/database exec prisma migrate reset --force && pnpm db:seed`.

### What the web shows (React SPA, rebuilt 2026-12)

The Next.js web was replaced by a Vite + React SPA built from `docs/mock_design`. Every screen shows real API data;
there is no fake data. Log in with a seeded account at <http://localhost:3000/dang-nhap>.

- `hs.minh`, `hs.an` (students) and `ph.hung` (parent of `hs.minh`), `/`: classes with sessions held and attendance,
  this week's sessions, and "Học tiếp" to the newest open lesson. A parent sees each child separately.
- Lesson page `/lop-hoc/<code>/bai/<lessonId>`: the lesson's PDFs read in the page, previous/next open lesson, and the
  class outline with the day each locked lesson opens. Lesson files must already be uploaded, through the API for now.
- `gv.lan` (main teacher) and `gv.nam` (assistant), `/`: classes, students, today's sessions, the sessions still
  waiting for attendance, and this week's schedule. Each session opens `/buoi-hoc/<id>` to mark attendance
  (from 15 minutes before it starts) and record a substitute.
- `admin`, `ql.mai` and `nv.ha` (sales), `/hoc-vien`: every student with their courses, status and sessions held;
  search, filter and pages. Admins and sales see a placeholder on `/`.
- `/luyen-tap` (public, no login): Python practice; `center9-website` links here. See below for Judge0.
- `/ui` (development only): the design-system catalogue.

Not rebuilt yet, so only the API offers them for now: account administration, student/teacher/guardian profiles,
curriculum authoring and lesson-file uploads, and class management and scheduling. Grading (mock 3b) and the CRM (mocks 1a/1b) wait for their own specs.

### Coding practice (`/luyen-tap`)

Add `JUDGE0_URL=http://127.0.0.1:2358` to `.env`, run `pnpm judge0:fake` next to `pnpm dev`, then open <http://localhost:3000/luyen-tap>.
The practice pages do not query the database. Read [`infra/judge0/README.md`](infra/judge0/README.md) first: the fake has no sandbox, and a real Judge0 must be verified before any public release.

## Scripts (run from the repository root)

| Command                  | Description                                                           |
| ------------------------ | --------------------------------------------------------------------- |
| `pnpm dev`               | Run the API (watch, port 3001) and web (port 3000) in parallel        |
| `pnpm build`             | Build every package in dependency order                               |
| `pnpm lint`              | ESLint for the whole repository (one config at the root)              |
| `pnpm typecheck`         | `tsc --noEmit` for each package                                       |
| `pnpm test`              | Vitest for the API, `node:test` for the web helpers in `src/lib`      |
| `pnpm db:up` / `db:down` | Start / stop local PostgreSQL                                         |
| `pnpm db:generate`       | Regenerate Prisma Client and build `@center9/database` after a schema change |
| `pnpm db:migrate:dev`    | Create a new migration from `schema.prisma` changes (local only)      |
| `pnpm db:migrate:deploy` | Apply committed migrations (for CI, staging, production)              |
| `pnpm db:migrate:status` | Show migration status                                                 |
| `pnpm db:seed`           | Create fake test accounts in the local database (local only)          |
| `pnpm judge0:fake`       | Local stand-in for Judge0. **No sandbox: never deploy or expose it**  |
| `pnpm --filter @center9/api create-super-admin <username> "<full name>"` | Create the first `SUPER_ADMIN` (after `pnpm build`) |

## Changing the database

1. Edit `packages/database/prisma/schema.prisma`.
2. `pnpm db:migrate:dev --name <change_name>` – creates the SQL file in `prisma/migrations/` and applies it to the local database.
3. Review the generated SQL file and commit it together with the schema change.
4. Other environments only run `pnpm db:migrate:deploy`.

Do not use `prisma db push` for any shared environment, and do not manually apply legacy SQL files to a database.
CI checks that migrations apply to a fresh database and that `schema.prisma` has not drifted from the migrations.

## Environment variables

| Variable            | Used by                  | Notes                                                           |
| ------------------- | ------------------------ | --------------------------------------------------------------- |
| `DATABASE_URL`      | Prisma CLI, API          | Required by the API                                             |
| `PORT`              | API                      | Defaults to `3001`                                              |
| `JUDGE0_URL`        | API                      | Without it, code runs return `503`. See `infra/judge0/README.md` |
| `JUDGE0_AUTHN_TOKEN`, `JUDGE0_AUTHZ_TOKEN` | API | Required for a real Judge0 instance; the local fake ignores them |
| `UPLOAD_DIR`        | API                      | Folder for lesson files; relative paths start from `apps/api`. Uploads fail with `500` when unset. Back it up with the database |

Local PostgreSQL settings are fixed in `infra/docker/compose.yaml` (port `5433`), not read from `.env`. The default `DATABASE_URL` in `.env.example` matches them.

Local development reads `.env` from the repository root (the API through `node --env-file-if-exists`, Prisma through `prisma.config.ts`).
On a server, set real environment variables and do not create a `.env` file.
The web reads one optional build-time variable, `VITE_TRIAL_SIGNUP_URL` (the "Đăng ký học thử" link on `/luyen-tap`, hidden when unset; public, never a secret): `pnpm --filter @center9/web build` produces static files in `apps/web/dist/`, served on the same domain as the API, with `/api/*` proxied to it (path prefix stripped) and other paths falling back to `index.html`.

## CI

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`:
install (frozen lockfile) → lint → typecheck → test → build → `prisma migrate deploy` on a fresh PostgreSQL → schema/migration drift check.
