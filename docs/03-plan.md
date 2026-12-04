# Step 3: Plan

Written by Claude in one pass before any code, then followed. Hillary did not review it in Plan Mode; see the reflection in `04-schema-qa.md`. Module 1 scope only: an app that runs, a login gate, the schema, a data-access layer, and proof that a page can read the database through that layer.

## Inputs given to the plan

- **Product:** a single-owner financial dashboard. The owner imports transactions, categorizes and reconciles them, and sees where the money went.
- **Data model:** accounts, transactions, statements, reports (fields in `CLAUDE.md`).
- **The rule that must not break:** code computes every figure. A model may explain a figure the code produced; it never produces or adjusts one. Missing data is reported as missing.

## Steps

1. Scaffold Next.js (App Router, TypeScript, Tailwind). Confirm it runs before adding anything.
2. Login gate with Supabase Auth: a proxy that redirects every signed-out request to `/login`, plus a second check in each page. No sign-up page. Test the signed-out redirect.
3. Schema as one migration file. Read it before applying. Verify the four tables in the Supabase dashboard.
4. Data-access layer in `src/lib/db/`: one connection module, one file per entity, parameterized queries only. No page runs SQL.
5. Prove the path page → layer → database with the home page's three counts.
6. Commit.

## Where this plan departs from a common default

These are the places a scaffold often goes the other way, and so the first things to look for when you review a plan of your own.

| Common default | This plan | Reason |
|---|---|---|
| Write `CLAUDE.md` after the data-access layer (the Guided Build's order) | Write it before scaffolding | The lesson's slide 9 and its video put it before accepting the plan. |
| A `users` table with an `owner_id` on every row | No users table | Single owner. Supabase Auth holds the one account. |
| Read and write through the Supabase browser client | A server-side Postgres connection behind the data-access layer | The course asks for parameterized SQL in one layer; it also keeps the database password off the browser. |
| A `balance` column on accounts | Not added | Stored aggregates go stale when a transaction is edited. Balances are computed. |
| Amount signed (negative for expenses) | Amount always positive, direction in `type` | Matches the course's model and removes a whole class of double-negation bugs. |
| Row-level security left off | On for every table, with no policies | The public auth key ships to the browser; with security on and no policy it can read nothing. |
| A seed script that inserts sample rows on start | No seed in the app | The pre-launch checklist requires a clean empty state. Tests create their own rows. |
| A throwaway test page, deleted afterwards | The home page shows three counts | Same proof, and nothing to remember to delete. |

## Not in this module

Accounts and transactions screens, CSV import, reconciliation, any computed figure, any chart, any model call.

## Change after the plan: a shared Supabase project (4 December)

Hillary chose to use the Supabase project that already serves career-hub's hosted hubs and Grove, rather than a new one. Two things follow:

- Other people have accounts in that auth project, so `OWNER_EMAIL` went from optional to required. A signed-in user who is not that address is treated as signed out.
- The lab's "turn off sign-ups" step does not apply; the other apps need them.

- The four tables moved out of `public` into their own schema, `findash`.
- The app no longer uses the main database password. It connects as `findash_app`, which can read and write rows in `findash` and nothing else. Tests run the whole data-access layer as that user and confirm it cannot read, write or drop another app's table.
- No free Supabase project slot was available, which is why the lab shares a project at all.
