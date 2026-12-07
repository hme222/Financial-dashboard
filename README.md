# Financial dashboard

Course project for Noble Desktop's Financial Dashboard course. State: the app runs behind sign-in; accounts, CSV import, categorize, reconcile and the overview work against fake auth and in-memory Postgres (not yet against the hosted database); the Report page (chart, table, checked Claude commentary, Markdown export) and Ask your data are built and tested with a fake model, but have never been run with a real API key or against the hosted database. See `docs/06-pre-launch.md` for what is and is not verified.

The planning record is in `docs/`: research, decisions, plan, schema QA.

## Finish the setup (about 20 minutes)

The database is the Supabase project that career-hub's hosted hubs and Grove also use. This app is fenced off inside it: its own schema (`findash`) and its own database user (`findash_app`) that can reach nothing else.

Already done on 4 December 2026 (by Claude, in the Supabase SQL Editor): the `findash_app` user was created with no password and no login, the migration was applied, and the check found nothing the user can reach outside `findash`.

Left for you:

1. `npm install`, then `npm test` (28 tests, no database needed).
2. In the Supabase SQL Editor, run `supabase/setup/01_set_app_user_password.sql` after replacing the placeholder with a password from your password manager.
3. In the Table Editor, switch the schema to `findash` and look at the four tables.
4. Create `.env.local` from `.env.example`. `DATABASE_URL` uses `findash_app.<project-ref>` as the user, not `postgres`.
5. `npm run dev`, open http://localhost:3000. Signed out you should land on `/login`; signed in as the `OWNER_EMAIL` address you should see 0 / 0 / 0.
6. Work through the hand checks in `docs/04-schema-qa.md`.

Do not turn off sign-ups in this Supabase project; the other apps need them.

## Commands

`npm run dev` · `npm run build` · `npm test` · `npm run lint` · `npm run typecheck`

`npm test` needs no database: it applies the migration to an in-memory Postgres.
