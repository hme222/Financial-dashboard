# Pre-launch checklist (2026-12-07)

"Done" means verified this session. "Not verified" means nobody has run it against the real hosted project.

## Verified with fake auth and in-memory Postgres only

- [x] 110 unit and integration tests pass (money, csv, stats, dashboard, reconcile, db, commentary, chart, ai, report, ask-data). `next build` succeeds in the cloud copy.
- [x] A browser run through sign-in, accounts, CSV import, categorize, reconcile and the overview, against a fake Supabase auth server and PGlite. The overview matched the hand-calculated figures in `05-bookkeeping-qa.md` (income 4,250.50; expenses 1,308.74; net 2,941.76; margin 69.2%).

## Needs the owner (Hillary)

- [ ] Set the `findash_app` password: `supabase/setup/01_set_app_user_password.sql` in the Supabase SQL Editor.
- [ ] Create `.env.local` from `.env.example` (`DATABASE_URL` and the two public Supabase values).
- [ ] Run `npm install` and `npm test` on the Mac.
- [ ] Do the hand checks in `docs/04-schema-qa.md` against the real database.
- [ ] Optional: set `ANTHROPIC_API_KEY` in `.env.local` to turn on commentary and Ask your data. Without it both pages say Claude is off. Never give it a `NEXT_PUBLIC_` prefix.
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

## Built this session, tested with a fake model only

- `/report`: six-month chart and table (a month with no rows shows "no data", never zero), stored commentary, Markdown download.
- Commentary: Claude's text is saved only if every number in it is the same kind of figure (dollar, percent or plain) as one the code produced; otherwise it is withheld and nothing is saved.
- `/ask`: Claude sees the question and the allowed options, never the rows; a spec with any field or value outside the fixed lists is refused; the code counts.

- [ ] **Not verified:** a real Claude reply. The prompt, the 600-token limit and the model id `claude-sonnet-5-5` (`src/lib/ai.ts`) have never been run against the API. If the first reply is withheld, that is the number check working, not necessarily a bug: read the message.
- [ ] **Not verified:** the new pages in a browser, and the Report/Ask pages against the hosted database.
- [ ] **Not verified:** that the typed number check is not too strict. It reads "$1,308.74" and "1,308.74 dollars" differently on purpose.

## Not built

- Deployment (needs your approval, per CLAUDE.md), production secrets, and the live-URL check.
- Saving a spec or chart from Ask your data. It is read, charted and discarded.
- A chart on the Overview page itself; the chart lives on `/report`.
