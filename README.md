# Financial dashboard

Course project for Noble Desktop's Financial Dashboard course. Module 1 state: the app runs, every route is behind sign-in, the schema exists as a migration, and the home page reads three counts through the data-access layer.

The planning record is in `docs/`: research, decisions, plan, schema QA.

## Finish the setup (about 20 minutes)

The database is the Supabase project that career-hub's hosted hubs and Grove also use. This app is fenced off inside it: its own schema (`findash`) and its own database user (`findash_app`) that can reach nothing else.

1. `npm install`, then `npm test` (28 tests, no database needed).
2. In the Supabase SQL Editor, run `supabase/setup/00_create_app_user.sql` after replacing the password placeholder with one from your password manager.
3. Read `supabase/migrations/0001_init.sql`, then run it. In the Table Editor, switch the schema to `findash` and check the four tables.
4. Run `supabase/setup/99_check_app_user.sql`. It must return no rows.
5. Create `.env.local` from `.env.example`. `DATABASE_URL` uses `findash_app.<project-ref>` as the user, not `postgres`.
6. `npm run dev`, open http://localhost:3000. Signed out you should land on `/login`; signed in as the `OWNER_EMAIL` address you should see 0 / 0 / 0.
7. Work through the hand checks in `docs/04-schema-qa.md`.

Do not turn off sign-ups in this Supabase project; the other apps need them.

## Commands

`npm run dev` · `npm run build` · `npm test` · `npm run lint` · `npm run typecheck`

`npm test` needs no database: it applies the migration to an in-memory Postgres.
