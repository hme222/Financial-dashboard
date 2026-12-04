# Financial dashboard

Course project for Noble Desktop's Financial Dashboard course. Module 1 state: the app runs, every route is behind sign-in, the schema exists as a migration, and the home page reads three counts through the data-access layer.

The planning record is in `docs/`: research, decisions, plan, schema QA.

## Finish the setup (about 15 minutes)

1. `npm install`
2. Create a Supabase project. In Authentication, turn off new sign-ups and add yourself as the one user.
3. `cp .env.example .env.local` and fill in the three values. Add `OWNER_EMAIL` if you like.
4. Read `supabase/migrations/0001_init.sql`, then run it in the Supabase SQL Editor. Check the four tables in the Table Editor.
5. `npm run dev`, open http://localhost:3000. Signed out you should land on `/login`; signed in you should see 0 / 0 / 0.
6. Work through the hand checks in `docs/04-schema-qa.md`.

## Commands

`npm run dev` · `npm run build` · `npm test` · `npm run lint` · `npm run typecheck`

`npm test` needs no database: it applies the migration to an in-memory Postgres.
