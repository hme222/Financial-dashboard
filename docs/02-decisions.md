# Step 2: Decide

**These three decisions are proposals from Claude, made so the plan could be written. They are Hillary's to confirm or change. Changing one now costs a line in this file; changing it in Module 3 costs a rebuild.**

## 1. The single key number

**Proposed: net income for the selected month** (income minus expenses, from categorized transactions).

- The course's own guidance: net income for most businesses, gross margin for a margin-sensitive one.
- Not chosen: cash balance (needs opening balances the model does not hold), revenue alone (hides spending).
- Open question for Hillary: whose finances is this for? A freelancer and a nonprofit treasurer read "net income" differently.

## 2. Main view versus drill-down

**Proposed:**

- **Main view** answers "how did this month go, and can I trust it": the key number, income and expenses beside it, the change from last month, and two counts of unfinished work (uncategorized, unreconciled).
- **Drill-down** answers "why": every figure links to the list of transactions that produced it, filtered to the same month and account.
- Rule that follows: no figure appears on the main view unless the owner can click through to its rows.

## 3. What colour means

**Proposed: colour shows state, never decoration, and never carries meaning alone.**

| Colour | Meaning | Always paired with |
|---|---|---|
| Green | Checked and balanced (a reconciled statement whose difference is zero) | The word "Balanced" |
| Amber | Unfinished work (uncategorized or unreconciled rows) | A count and a label |
| Red | Needs attention (a reconciliation difference, a failed check) | A sentence saying what is wrong |
| Neutral | Everything else, including negative net income | A minus sign |

A loss is shown in neutral with a minus sign, not red: red is reserved for "something is wrong with the books", and a loss with correct books is not an error. Text and icons carry the meaning for anyone who cannot tell the colours apart.
