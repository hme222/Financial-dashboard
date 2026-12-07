# Pre-launch checklist (2026-12-07)

"Done" means verified this session. "Not verified" means nobody has run it against the real hosted project.

## Verified with fake auth and in-memory Postgres only

- [x] 80 unit and integration tests pass (money, csv, stats, dashboard, reconcile, db, commentary).
- [x] A browser run through sign-in, accounts, CSV import, categorize, reconcile and the overview, against a fake Supabase auth server and PGlite. The overview matched the hand-calculated figures in `05-bookkeeping-qa.md` (income 4,250.50; expenses 1,308.74; net 2,941.76; margin 69.2%).

## Needs the owner (Hillary)

- [ ] Set the `findash_app` password: `supabase/setup/01_set_app_user_password.sql` in the Supabase SQL Editor.
- [ ] Create `.env.local` from `.env.example` (`DATABASE_URL` and the two public Supabase values).
- [ ] Run `npm install` and `npm test` on the Mac.
- [ ] Do the hand checks in `docs/04-schema-qa.md` against the real database.
- [ ] Set `OWNER_EMAIL`. With it unset, nobody can sign in (fails closed, by design).

## Persistence audit

| Data | Stored in | Source of truth |
|---|---|---|
| accounts, transactions, statements | `findash` schema in the shared Supabase project | stored facts |
| totals, net, margin, growth, counts | nowhere | derived on every load by `stats.ts` |
| `reconciled` | `transactions.reconciled` | stored, because it records a human decision |
| report commentary | `reports.commentary` | stored, because it costs money to regenerate; numbers beside it are recomputed |

- [ ] **Not verified:** that `findash_app` cannot read or write outside the `findash` schema. The migration says so; nobody has tried it against the hosted project.
- [ ] **Not verified:** that a signed-in user other than the owner is turned away. The shared project has other accounts; the gate is tested with a fake auth server only.

## Not built

- Charts and the report page.
- The model call that writes commentary. `src/lib/commentary.ts` builds the prompt from computed figures and checks the reply: every number in it must be one of the facts. It has no model client and has never been run against one.
- The copilot.
