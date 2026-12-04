# Schema QA and reflection

## QA plan (written before the build)

Each line is a test in `src/lib/db/schema.test.ts` or `data-access.test.ts`, run against a real Postgres engine in memory with the migration applied.

| Check | Expected |
|---|---|
| Tables | Exactly accounts, reports, statements, transactions |
| Aggregates | No column named total, balance, sum, growth, margin, count, net, profit or average |
| Users table | None |
| Account type | Only asset, liability, income, expense, equity |
| Account code | Unique |
| Amount | Zero and negative refused |
| Transaction type | Only income or expense |
| Uncategorized | A transaction with no account is accepted |
| Reconciled | Defaults to false |
| Foreign key | A transaction cannot point at a missing account |
| Period | Must be a real month, YYYY-MM |
| Delete guard | An account with transactions cannot be deleted |
| Empty state | A fresh database has zero rows |
| Row-level security | On for all four tables, one policy each, naming only `findash_app` |
| Isolation | As `findash_app`: cannot read, write or drop a table outside `findash`; cannot create, alter or drop tables inside it |
| Check script | `99_check_app_user.sql` returns no rows, and does return a row when a leak is introduced |

## Still to check by hand (Hillary)

- [x] Migration applied to the shared project on 4 December 2026, by Claude in the SQL Editor, in five parts. Verified by query: four tables, four policies, row-level security on all four, eight indexes.
- [x] Reachability check run the same day: `findash_app` can reach no table outside `findash`.
- [ ] Run `01_set_app_user_password.sql` with your own password.
- [ ] Look at the four tables yourself in the Table Editor under the `findash` schema.
- [ ] Signed out, open `http://localhost:3000/` and confirm you land on `/login`.
- [ ] Sign in and confirm the home page shows 0 / 0 / 0.
- [ ] Insert one account and one transaction in the Table Editor, reload, confirm 1 / 1 / 0.
- [ ] Delete those two rows.

## Reflection (the lab asks for this; it has to be yours)

Claude wrote the plan in one pass and Hillary did not correct it in Plan Mode, so the lab's two reflection questions have no honest answer yet. To earn them:

1. Open this folder in Claude Code, enter Plan Mode, and give it only the three inputs at the top of `03-plan.md`. Do not show it the rest of this folder's docs.
2. Compare its plan with `03-plan.md`. What did it get wrong that you corrected? Did it try to add a stored aggregate such as a balance or total column?
3. Which of the three decisions in `02-decisions.md` did you change, and why?
