# 05 · Bookkeeping QA plan

Written before the screens, as the course asks. Expected values are worked by hand
from `docs/sample-statement.csv` (January 2026, one checking account).

## The data

| Date | Description | Amount | Category I will give it |
|---|---|---|---|
| 2026-01-05 | Client invoice 1001 | +2,500.00 | 4000 Sales (income) |
| 2026-01-08 | Office rent | -1,200.00 | 5000 Rent (expense) |
| 2026-01-12 | Software subscription | -89.99 | 5100 Software (expense) |
| 2026-01-20 | Client invoice 1002 | +1,750.50 | 4000 Sales (income) |
| 2026-01-28 | Coffee with client, downtown | -18.75 | 5200 Meals (expense) |

## Hand-calculated expectations

- Income: 2,500.00 + 1,750.50 = **4,250.50**
- Expenses: 1,200.00 + 89.99 + 18.75 = **1,308.74**
- Net income: 4,250.50 - 1,308.74 = **2,941.76**
- Margin: 2,941.76 / 4,250.50 = **69.2%** (0.69209...)
- Bank statement net change (sum of all five rows): **2,941.76**

## Checks and where they run

| # | Check | Expected | Covered by |
|---|---|---|---|
| 1 | Import reads 5 rows, none dropped | "Imported 5 rows." | `csv.test.ts`, browser run |
| 2 | Money is whole cents, never floats | 89.99 stays 8999 | `money.test.ts` |
| 3 | Totals by category | Sales 4,250.50; Rent 1,200.00; Software 89.99; Meals 18.75 | `stats.test.ts`, `bookkeeping.test.ts` |
| 4 | Net, margin | 2,941.76 and 69.2% | `stats.test.ts`, browser run |
| 5 | Uncategorized rows are shown, not hidden | banner until all 5 are categorized | browser run |
| 6 | Closing-balance check, rent left unreconciled | "Does not balance": reconciled rows 4,141.76, which is 1,200.00 more than 2,941.76 | browser run |
| 7 | Closing-balance check, all reconciled | "Balanced" | browser run |
| 8 | Duplicate account code refused | "Not done. The code 4000 is already used…" | browser run |
| 9 | Account with transactions cannot be deleted | "Not done. This account has 2 transactions…" | browser run |
| 10 | Categorize with nothing ticked | "Not done. Tick at least one…" | browser run |
| 11 | Only income/expense accounts can categorize | asset account refused | `bookkeeping.test.ts` |
| 12 | Spend spike (1.5x the average of up to 3 earlier months) and margin floor (10%) flagged | flagged when crossed, silent otherwise | `stats.test.ts` |

## What this plan does not prove

- The browser run used a fake sign-in server and in-memory Postgres (PGlite), not
  real Supabase. Real sign-in, the restricted `findash_app` login and the hosted
  pooler still need your hand checks (see `04-schema-qa.md`).
- Bug found by the browser run, fixed: the "Mark reconciled" button ran as
  "Mark not reconciled" because both buttons shared one action and the button
  value never reached the server. They are now two separate actions.
