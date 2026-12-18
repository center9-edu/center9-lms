# Center9Edu LMS architecture

A modular monolith in one pnpm workspace: one NestJS API, one React single-page frontend, and one shared database package.

```text
Browser ── loads static apps/web (Vite build)
   │
   └──same-origin /api──▶ reverse proxy ──▶ apps/api (NestJS) ──Prisma──▶ PostgreSQL
                                                │
                                                └── imports @center9/database
```

## Boundaries

- **Only `apps/api` may import `@center9/database`.** `apps/web` gets its data through the REST API.
  ESLint blocks `@center9/database` and `@prisma/*` in `apps/web`.
- **Never return Prisma models directly from the API.** Each endpoint defines its own response type (DTO) and maps from the model,
  so that a schema change (adding a sensitive column such as `passwordHash`) cannot accidentally leak to clients.
- New business modules (classes, assignments, …) are NestJS modules in `apps/api/src/<module>/`.
  Extract a separate package only when two or more places need to share the code.

## Technical decisions

| Decision | Reason |
| --- | --- |
| Node.js 24 LTS, pnpm 11.10.0 | Node 24 is Active LTS and has built-in `--env-file` and `process.loadEnvFile`. pnpm is pinned through `packageManager` so the whole team and CI use the same version. |
| No Turborepo | There are only 3 packages, and `pnpm -r` already runs in dependency order. Consider adding it when build or CI becomes slow and caching is needed. |
| ESM everywhere (`"type": "module"`) | NestJS 12 and its official template are ESM, and the Prisma 7 `prisma-client` generator emits ESM. Internal imports use the `.js` extension. |
| TypeScript 6.0 | typescript-eslint and the NestJS CLI do not support TypeScript 7 yet. |
| Prisma 7 + `@prisma/adapter-pg` | Prisma 7 requires a driver adapter, and the connection config lives in `prisma.config.ts`. A 5s pool timeout keeps requests and health checks from hanging when the database is down. |
| `@center9/database` builds to `dist/` | The API runs compiled `dist` with no dependency on a TS runtime. `postinstall` generates and builds automatically, so everything runs right after `pnpm install`. |
| Prisma Client is not committed | It is generated from `schema.prisma` on install, which avoids large diffs and version mismatches. |
| Health: `/health` and `/health/ready` | Liveness does not touch the database, so an orchestrator does not restart the API when the database is flaky. Readiness runs `SELECT 1`. Responses contain status only; error details go only to the logs. |
| Vitest for the API | The NestJS 12 default; fast, with built-in ESM support. |
| One ESLint config at the root | One `pnpm lint` command for the whole repository; `apps/web` gets the shared TypeScript rules plus the ban on database imports. |
| PostgreSQL 18, bound to `127.0.0.1` | The latest stable release; the database port is not exposed to the LAN. |
| Server-side sessions for login | A random token, with only its SHA-256 hash stored in `auth_sessions`, so sessions can be revoked immediately. See [Authentication and authorization](#authentication-and-authorization). |
| Roles are an enum, permissions live in code | `SUPER_ADMIN`, `CENTER_ADMIN`, `SALES`, `TEACHER`, `STUDENT`, `PARENT`. There are no `roles`/`permissions` tables because permissions do not need to change at runtime yet. An assistant is a `TEACHER` with `class_teachers.role_in_class = ASSISTANT`. |
| Lessons are divided into parts | `lessons.part_count` sets the number of parts in the curriculum. `class_session_lessons` links sessions and lessons many-to-many, and each row records a `part_number`. |
| One enrollment row per student and class | `DROPPED` means the student really left and cannot return to the class. `REMOVED` means taken off the class (for example by mistake); restoring reuses the same row, so attendance is kept. |
| Judge0 runs student code | Self-hosted on a dedicated VM, reachable only from `apps/api`. Local development uses an unsandboxed fake, and the real instance has not been verified yet; see [`infra/judge0/README.md`](../../infra/judge0/README.md). |
| Public `/luyen-tap` demo lives in the LMS | An exception to "marketing lives in `center9-website`": the landing page links here so the demo can grow into the LMS. It stays public (`@Public()`) so the landing page can link to it without an account, and it is limited by IP and by concurrent runs in memory, which is only correct for one API instance. |
| Practice problems live in code | `apps/api/src/coding-practice/problems.ts`, with no tables or stored results, so the demo keeps no student data. Add the planned code grading tables when teachers need to author problems or results must be saved. |
| `apps/web` is a React SPA, not Next.js (2026-12-18) | Every page is behind login, so SSR and SEO buy nothing, and the API already owns sessions and data. A static Vite build needs no Node server for the web. TanStack Router (typed routes, `beforeLoad` guards, filters in the URL) and TanStack Query (cache, loading/error, invalidation after writes) were chosen over hand-written fetching; TanStack Start (SSR) and Form/Table were not needed. Routes are code-based in `src/router.tsx`; switch to file routes when the list grows. |
| Design system from `docs/mock_design` | Tailwind CSS v4 tokens in `apps/web/src/index.css` (colors, type scale, Plus Jakarta Sans self-hosted through `@fontsource-variable`, never Google Fonts) and small components in `src/ui/` on native elements; no component library. Three colors were darkened so white or tinted text passes WCAG AA: button hover `#1D4ED8`, danger `#DC2626`, and dark status text on the light tints. `/ui` shows the catalogue in development only. |
| Signed-in pages share one layout route | The pathless `app` route's `beforeLoad` loads the session (`/auth/me`, cached by TanStack Query) and renders the shell with a role-filtered menu. Role-restricted routes also check roles in `beforeLoad`, because hiding a menu item is not access control; the API checks every call anyway. Login and password change stay outside the shell. |
| No fake data in the web | The demo data and its screens were removed with the Next.js web. Screens show only what the API provides; mock elements without data (grading, revenue, certificates, video, CRM) are left out until their feature exists. |
| Learner progress is sessions held over sessions planned | Agreed 2026-12-18: there is no lesson-completion tracking, so the dashboards count non-cancelled sessions that have ended over non-cancelled sessions. |
| A teacher's own schedule: `GET /teaching/sessions?from&to` | `TEACHER` only (main or assistant), only classes they teach even if they are also an admin, at most 31 Vietnam days. Each session carries `opensAt`, `studentCount` (active) and `markedCount`, so the dashboard finds sessions waiting for attendance in one request. It plans each class in turn (which settles ended sessions, as every schedule read does). |
| `GET /students` lists each student's classes | Agreed 2026-12-18 for the admins' and sales' student list: code, course, class and enrollment status, and sessions held/planned counted from the rows (listing writes nothing). The web derives the status: studying (any `ACTIVE`), completed (only `COMPLETED`), left (only `DROPPED`/`REMOVED`), unassigned (none); a mix of completed and left reads as completed. |
| Profiles: students, teachers, guardians | `students/`, `teachers/` and `guardians/` modules. Admins and sales manage student profiles and guardians; only admins manage teacher profiles (agreed 2026-11-17). A profile belongs to an existing account with the matching role; accounts are still created by admins only. `PUT` replaces a whole profile and the first save creates it. |
| Profile codes `HS0001`, `GV0001` are generated | `apps/api/src/profile-code.ts`: the highest existing number plus one, compared as numbers, with a retry when two first saves pick the same code (P2002). No Postgres sequence, so no migration; switch to one if profiles get bulk-created. |
| Guardians do not need an account | A guardian can be contact-only (name plus a phone or email). Linking a `PARENT` account goes by username, because sales cannot list accounts. Relationships are a fixed list (`FATHER`, `MOTHER`, `GRANDFATHER`, `GRANDMOTHER`, `OTHER`), stored as text. |
| One primary contact per student | Linking locks the student's `student_profiles` row (`SELECT … FOR UPDATE`) and clears the flag on the other links in the same transaction. A partial unique index would also work but needs a hand-written migration. |
| Curriculum: one chapter tree per course | `courses/` module. A course's curriculum barely changes and every class of the course follows the same one, so there are no versions (decided 2026-11-26, migration `drop_course_versions`): `chapters` and `classes` point at `courses`, and a change reaches every class at once, running ones included. Admins and every teacher author any course; sales read (agreed 2026-11-17, kept 2026-11-26). Students and parents see it only through their classes (see below). The slug comes from the title and can change at any time; old links then stop working. Archiving a course freezes its curriculum. Every course has one subject, `SCRATCH`, `PYTHON`, `WEB` or `ROBOTICS` (shown as "Nhóm"; the column is not called `group`, an SQL keyword), and one level, `BASIC`, `INTERMEDIATE` or `ADVANCED` (shown as Cơ bản, Trung cấp, Nâng cao). Both were agreed 2026-11-26 and are stored as text checked by the API, like guardian relationships. The course list groups by subject, filters and searches on the server, ignoring accents. |
| Curriculum writes lock the course | Every write to a chapter, lesson or file calls `lockCourse` (`curriculum.service.ts`): `SELECT … FOR UPDATE` on the `courses` row, then 409 if the course is archived. Two writes to one tree run one after the other, and archiving waits for a write already under way. Reordering moves every position above the current maximum first, because Postgres checks the unique `(parent, position)` row by row. |
| Edits that would break class progress are refused | Since an edit reaches running classes, `part_count` cannot drop below a `part_number` that class sessions already link, and a lesson linked to a session (or with files) cannot be deleted: 409. The checks run under the course lock; the `ON DELETE RESTRICT` foreign keys stay as the last guard, since sessions do not take that lock. |
| Lesson files on the server's disk | `lesson-files/` module, `UPLOAD_DIR/<random UUID>`; the uploaded name is only for display and downloads. PDF and DOCX up to 20 MB, 10 per lesson; the extension, the browser's type and the first bytes must agree. Only correct for one API instance; move to object storage before running several. Back up `UPLOAD_DIR` with the database. |
| Classes, teachers and enrollments | `classes/` module (decided 2026-11-26). Admins create and run classes (codes `LH0001`… from `profile-code.ts`, like `HS`/`GV`) and assign teachers; at most one main teacher, so assigning a new one turns the old one into an assistant. Admins and sales enroll students; teachers read only the classes they teach (404 otherwise). A class moves forward only: `DRAFT → OPEN → IN_PROGRESS → COMPLETED`, or to `CANCELLED` until it is completed; nothing leaves `COMPLETED` or `CANCELLED`, and neither can change. Every write to a class's teachers, students or sessions locks the class row first (`lockOpenClass`), so a seat count holds until the insert. The API returns `nextStatuses` for classes and enrollments, so the web never repeats the transition rules. |
| Sessions follow the curriculum; taught ones are kept | A class's sessions are made from a weekly schedule (ISO weekdays: 1 = Monday "Thứ 2" … 7 = Sunday, times in Vietnam), one per curriculum part; the pattern is kept on `classes` (`schedule_weekdays`, `schedule_*_time`). A session is marked taught by itself once it has ended (decided 2026-11-26): every read of a class's schedule first runs `settleSessions` (`session-plan.ts`), which, under the class row lock, sets ended sessions to `COMPLETED`, records the part each taught in `class_session_lessons` and its teacher in `taught_by` (the main teacher unless a substitute was set). No job or queue: a transaction opens only when something is due. History then never changes; the parts not taught yet go, in curriculum order, to the coming sessions (`planSessions`, `schedule.ts`), so a curriculum edit reaches every class's future sessions at once, and the curriculum guards (no deleting a taught lesson, no part count below a taught part) finally apply. Sessions that have ended cannot be moved or given off, and no session can be added or moved to a time already over (it would be settled at once); a schedule may still start up to 30 days back, to take on a running class. A curriculum write first settles the ended sessions of the course's classes, under the course lock, so an edit never changes what one of them taught. A class completed early cancels its sessions not started yet (with any marks taken early). A session settled with nothing to teach (after the last part) stays empty even if lessons are added later. |
| A day off moves the schedule back | `POST /class-sessions/:id/day-off` (admins, and the class's own teachers: `teachesOrRuns`) cancels a session that has not ended and adds one on the next class day of the weekly pattern after the latest session, so the course keeps all its sessions; a class without a pattern gets one a week after its last session. Marks already taken in that session (attendance opens 15 minutes early) are removed, as they are when a session is moved. It replaced the plain cancel. |
| Attendance | `class-sessions/:id/attendance` (decided 2026-11-26). Staff read it (teachers only for their classes); only the class's own teachers (main or assistant) mark it, from 15 minutes before the start, and can correct it later until the class is completed or cancelled. Admins only read. The sheet lists active students who had enrolled by the session's end, and anyone already marked in it. A save upserts the listed marks under the class row lock and can record a substitute (`taught_by`, any active teacher). `attendance.marked_by` keeps who marked last; the audit holds no personal data. |
| Learners see their classes through separate endpoints | `GET /learner/classes[/:code]`, only for `STUDENT` and `PARENT`, with their own DTO: the staff DTO carries capacity and classmates, so it is never shaped per role. A student sees a class they are `ACTIVE` or `COMPLETED` in; a parent, their children's (through `guardians.user_id`); never a `DRAFT` or `CANCELLED` class. The response names only the learner or the parent's own children. A lesson opens from 00:00 Vietnam time on the day of the session teaching its first part (UTC+7 arithmetic, not locale formatting); locked lessons show their title and the day they open (kept 2026-11-26). Learners also see their own (or their children's) attendance per session and their attendance rate (present or late, over the sessions marked), never a classmate's and never the teacher's notes. Learners open only PDFs of open lessons (`GET /lesson-files/:id` asks `LearnerClassesService.canOpenLesson`); Word files are teachers' material. Anything outside their scope is the same 404 as an unknown id. A user with a staff role is treated as staff. Reviewed for security on 2026-11-26. |
| Lesson files are read straight from the API | The browser opens `/api/lesson-files/:id` same-origin with the session cookie. Downloads send our own `Content-Type` with `nosniff`; PDF is `inline`, DOCX an `attachment`. No `CSP: sandbox`, because browsers' PDF viewers do not run in one ("Mở tab mới" still uses them). The upload screen is not rebuilt yet. |
| PDFs show in the page through PDF.js | `react-pdf` over `pdfjs-dist`, both pinned to exact versions that must move together (the worker must match react-pdf's `pdfjs-dist`); the worker is bundled and served from our origin, never a CDN. Chosen over the iframe because Android Chrome shows nothing in one and iOS Safari shows only the first page (2026-12-04). The viewer fetches a file only when it nears the screen and draws only pages near the visible area, at most 2x pixel ratio: each drawn page is a canvas of several MB, and a lesson may have 10 files of 20 MB. |

## Authentication and authorization

```text
Browser ──same-origin /api, cookie c9_session (httpOnly)──▶ reverse proxy ──▶ apps/api AuthGuard ──▶ auth_sessions
```

| Decision | Reason |
| --- | --- |
| The API owns the session cookie (2026-12-18) | `POST /auth/login` sets `c9_session` (httpOnly, `SameSite=Lax`, `Secure` in production, 30 days) and returns only the user, never the token; `/auth/logout` clears it. JavaScript never sees the token. The guard reads the cookie first and still accepts `Authorization: Bearer` for tools and tests. |
| CSRF: a custom header on every write | Every non-GET/HEAD/OPTIONS request, public ones included (login), must carry `X-Requested-With: fetch`, or it gets 403 before the session is looked up. A cross-site form cannot set it, and the API sends no CORS headers, so a cross-site script cannot either. This holds only while web and API share one origin. |
| Same origin, no CORS | `apps/web` calls `/api/...`; Vite proxies it in development and a reverse proxy on the same domain must do so in production. The API is not meant to be exposed on another origin. |
| Default deny | A global `AuthGuard` (`APP_GUARD`) requires a session on every endpoint unless it is marked `@Public()`. `@Roles(...)` restricts by role. `auth.module.spec.ts` fails if the guard is unwired. |
| Session lifetime | Ends after 7 idle days, extended at most once a day while used, and never more than 30 days after login. Roles and account status are read on every request, so changes apply at once. |
| Passwords hashed with `node:crypto` scrypt | No new dependency. N=2^15, r=8, p=3 (an OWASP option, ~32 MiB, ~180 ms). Parameters are stored in each hash, so they can be raised later. |
| Accounts are created by admins | No sign-up. New accounts and password resets get a temporary password shown once; until it is changed, only `/auth/me`, `/auth/logout` and `/auth/password` (`@AllowPendingPasswordChange()`) work. The first `SUPER_ADMIN` comes from the `create-super-admin` script. |
| Login throttling in memory | 5 failed logins per username and IP, and 50 per IP, block for 15 minutes; checked before scrypt runs. Like the `/luyen-tap` limits, this is only correct for one API instance. |
| No user enumeration | Unknown usernames are checked against a dummy hash and get the same 401 as a wrong password. A locked account is only reported after the right password. |

Rules for account administration (`/users`, `apps/api/src/users/`):

- `SUPER_ADMIN` and `CENTER_ADMIN` manage accounts. Only a `SUPER_ADMIN` grants `SUPER_ADMIN`/`CENTER_ADMIN` or changes an account that holds one.
- Nobody changes their own account through `/users`; they use `/auth/password`.
- At least one active `SUPER_ADMIN` must remain. Changes run in serializable transactions so two admins cannot demote each other at once; the loser gets `409`.
- Password resets and locks revoke the user's sessions. Every change is written to `audit_logs` with role and status values only.

## Coding practice flow

```text
center9-website ──link──▶ apps/web /luyen-tap ──same-origin /api──▶ apps/api ──HTTP──▶ Judge0
```

- **Rate limiting** (coding practice and login): the API uses `req.ip` with `trust proxy` set to `loopback`, so it trusts `X-Forwarded-For` only from a reverse proxy on the same host. That proxy must overwrite (not append to) `X-Forwarded-For`, or clients could forge their IP. The old `X-Client-Ip` header from the Next.js server is no longer read anywhere: a browser could set it to dodge the limit.
- **Public pages:** `/luyen-tap` routes sit outside the signed-in layout and never call `/auth/me`; CodeMirror loads only on a problem page. Progress stays in the browser's `localStorage`.
- **Privacy:** submitted code can contain personal information. The API does not log or store it, and deletes each submission from Judge0 after grading.
- **Hidden tests:** responses contain only their verdict, never their input or output.

## Migrations

- See [`database.md`](database.md) for the table structure and hand-written constraints.
- Migrations live in `packages/database/prisma/migrations/`, are created with `prisma migrate dev`, and are applied with `prisma migrate deploy`.
- Do not use `prisma db push` for shared environments.
- Legacy SQL schemas (if any) are not applied directly; port them gradually into Prisma models and reviewed migrations.
- Prisma cannot express `CHECK` constraints and partial unique indexes, so they are written by hand in the migration file, at the end under `Hand-written`. Prisma ignores these constraints when comparing schemas, so CI does not notice if one is missing.

## Rules the API must enforce

The database does not guarantee the following rules:

- **Enrollment status changes:** `REMOVED` to `ACTIVE` is allowed and must clear `left_at`. `DROPPED` to `ACTIVE` is only for admin corrections, with a reason. Every change is recorded in `audit_logs`. *Today (2026-11-26) the API treats `DROPPED` and `COMPLETED` as final; the admin correction is not built yet.*
- **Session and lesson links:** the lesson must belong to the class's course, and `part_number <= part_count`. The curriculum side is enforced (see above); the class side must check it when sessions are planned.
- **Progress:** a lesson is complete when every part is linked to a `COMPLETED` session; compute this with a query, not a stored column.
- **Capacity:** count only `ACTIVE`, and check inside a transaction that locks the class row. Enforced by `EnrollmentsService` (see above).
- **DTOs:** never return `password_hash` or `token_hash`; do not return `student_profiles.notes` to students or parents. Today only admins and sales can read student profiles at all; keep `notes` out of any endpoint added for students or parents.
- **`audit_logs.metadata`:** must not contain personal data.
