# Step 1: Research

*Drafted by Claude on 4 December 2026 from the vendors' own help pages. Hillary: spend five minutes in one real product (Wave has a free plan) and correct anything here that does not match what you see.*

Question asked: what do comparable bookkeeping tools put on the first screen?

## What the products show

| Product | First screen | Source |
|---|---|---|
| QuickBooks Online | A profit and loss widget (net profit over time with income and expenses), bank and card balances, an expenses widget, shortcuts for common tasks, and a "needs attention" list. The owner can add, remove and resize widgets. | [Customize your Home page](https://quickbooks.intuit.com/learn-support/en-us/help-article/product-setup/customize-home-page-quickbooks-online/L0ryPsyjD_US_en_US) |
| QuickBooks Online Advanced | Prebuilt dashboards (profitability, cash flow, receivables, payables, revenue, balance sheet) with AI-written summaries. | [Create and manage dashboards](https://quickbooks.intuit.com/learn-support/en-ca/help-article/multi-entity/create-manage-dashboards/L7C4Ftrzx_CA_en_CA) |
| Wave | Overdue invoices and bills, cash flow and profit and loss charts, an expense breakdown, and payables and owing. | [Overview of your business Dashboard](https://support.waveapps.com/hc/en-us/articles/48497863638548-Overview-of-your-business-Dashboard-new-Dashboard-experience) |

## The menu, pruned

The course says to treat research as a menu and prune hard. Each item is judged against the three jobs: trust the numbers, see what changed and why, ask questions.

| Idea | Verdict | Why |
|---|---|---|
| Net profit for the period, with income and expenses | **Keep** | Every product leads with it. It is the "what changed" number. |
| Expense breakdown by category | **Keep** (Module 3) | Answers "where did the money go". |
| Unfinished work shown on the first screen (uncategorized, unreconciled) | **Keep** | The products call it "needs attention". It is how the owner knows whether to trust the totals. |
| Written summary of the period | **Keep** (Module 4) | Only as commentary on figures the code computed. |
| Bank and card balances | **Drop for now** | Needs a balance per account, which the data model derives from transactions; no opening balances yet. |
| Customizable widgets | **Drop** | One owner, one layout. It is a feature for products with many kinds of user. |
| Invoices, bills, receivables, payables | **Drop** | Not in the data model. This is a dashboard over transactions, not an invoicing tool. |
| Cash flow forecast | **Drop** | A forecast is a guess; the rule here is that missing data is said to be missing. |
| Task shortcuts and app carousel | **Drop** | Navigation, not insight. |

## What surprised me

Both products put "what needs your attention" next to the headline numbers rather than on a separate page. That supports the course's point that unfinished bookkeeping should be visible wherever a total is shown.
