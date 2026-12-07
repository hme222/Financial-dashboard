@AGENTS.md

# Financial dashboard

Single-owner bookkeeping dashboard, built module by module from Noble Desktop's Financial Dashboard course. Built so far: auth gate, schema, accounts, CSV import, categorize, reconcile, the overview (all figures from `src/lib/stats.ts`), the commentary grounding layer (`src/lib/commentary.ts`; typed number check: dollar, percent and plain numbers are matched separately), the Report page (`/report`: six-month chart and table, stored commentary, Markdown download at `/report/export`), the Claude call (`src/lib/ai.ts`, plain `fetch`, key server-side), and Ask your data (`/ask`: Claude picks a chart spec from fixed lists without seeing the rows, `src/lib/ask-data.ts` counts). Not built: anything run against the hosted database or a real API key. See `docs/06-pre-launch.md`.

## The rule that must not break

**Code computes every figure. A model only explains figures the code produced.** No model call may add, total, compare or estimate numbers. If the data is missing, the app says it is missing.

## Stack and commands

- Next.js 16 (App Router, TypeScript, Tailwind 4), Supabase Auth, Postgres through `pg`. Tests: Vitest with PGlite (in-memory Postgres).
- `npm run dev`, `npm run build`, `npm test`, `npm run lint`, `npm run typecheck`. Run test, lint and typecheck before calling a change done.
- Next.js 16 differs from older versions (the request gate is `src/proxy.ts`, not `middleware.ts`; cache components are on, so request-time reads sit inside `<Suspense>`). Read `node_modules/next/dist/docs/` before using an API from memory.

## Auth model

- One owner. No users table, no sign-up page.
- **The Supabase project is shared** with career-hub's hosted hubs and Grove, so other people have accounts in it. Only the address in `OWNER_EMAIL` is the owner; with it unset, nobody can sign in. Never weaken this check.
- Because the database is shared: the four tables live in the `findash` schema, and the app connects as `findash_app`, a database user that can read and write rows in that schema and nothing else. Never connect this app as `postgres`, and never grant `findash_app` anything outside `findash`.
- `src/proxy.ts` redirects every signed-out request to `/login`; the rule itself is the pure function in `src/lib/auth/gate.ts`.
- Every page that shows data also calls `requireOwner()` from `src/lib/auth/supabase.ts`.
- It fails closed: missing configuration or an unreachable auth server counts as signed out.

## Data model

Store facts, derive everything else. **Never add a total, balance, growth, margin or count column.**

| Table (in `findash`) | Columns |
|---|---|
| `accounts` | `id`, `name`, `type` (asset, liability, income, expense, equity), `code` (unique), `created_at` |
| `transactions` | `id`, `date`, `description`, `amount` (numeric, always positive), `account_id` (nullable = uncategorized), `type` (income, expense), `reconciled` (default false), `statement_id` (nullable), `created_at` |
| `statements` | `id`, `name`, `period` (YYYY-MM), `source`, `uploaded_at` |
| `reports` | `id`, `period` (YYYY-MM), `commentary`, `summary`, `created_at` |

- An account's `type` is logic: it decides which side of a total a row lands on.
- `reconciled` is stored because it records a human decision. Report prose is stored because it costs money to regenerate; the numbers it describes are recomputed.
- Schema changes are new files in `supabase/migrations/`, never edits to an applied one. A new table needs its own grant and policy for `findash_app`; Hillary applies migrations in the SQL Editor (the app's user cannot).

## Conventions

- All SQL lives in `src/lib/db/`, one file per entity, through `db()` in `connection.ts`. Pages and components never query the database.
- Every query names the schema: `findash.accounts`, never bare `accounts`.
- Parameterized queries only. Count and sum in SQL, not by fetching rows.
- Money is a decimal string from the database (`"1250.00"`). Do not do arithmetic on it with floats.
- Unfinished work (uncategorized, unreconciled) is shown wherever a total is shown.
- Colour shows state and is always paired with words; see `docs/02-decisions.md`.
- Write the QA cases, with expected values checked by hand, before building a feature.

## Secrets

- `.env.local` holds `DATABASE_URL` (secret) and the two public Supabase values. It is never committed; `.env.example` lists the names.
- Never give a secret the `NEXT_PUBLIC_` prefix. Never print or commit a value.

## Ask first

Deploying, applying a migration to the hosted database, or deleting data.
