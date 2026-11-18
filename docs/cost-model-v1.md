# Cost model v1 — cost per saved set (Phase 5 design pass)

Status: DESIGN FOR OWNER RULING. Not built. Governing metric: **cost per saved set**.
Date: 18 November 2026. Pinned head `4d8e5f7c19cb043f6b50497fe19f3c78319378e3`.
Companion: `docs/architecture-redesign-v1.md` (forms, evidence, registry).
Every figure is either **recorded** (from a named record or code), or an **estimate** (basis stated). No estimate is hidden.

## 1. Sources for every price and rate

| Input | Value | Source | Status |
|---|---|---|---|
| Model | `mistral-small-2603` | `src/server.js:38` | recorded (code default) |
| Input price | $0.15 per million tokens | `src/server.js:35` | recorded in code only. **No project document records it.** Verify against the provider page (registry A3) |
| Output price | $0.60 per million tokens | `src/server.js:36` | same |
| Run limit | 30 per month | `src/server.js:221`; `docs/03-business-plan.md` §5 (D7, Free) | recorded |
| Pro run limit | 100 per month | `docs/03-business-plan.md` line 54 | recorded; conflicts with the starter (see §7) |
| Price | $15 launch; $12 founding testers, year one | starter; `docs/03-business-plan.md` lines 54, 88 | recorded as design |
| Fixed cash cost | about $25 per month at small scale | `docs/03-business-plan.md` line 88 | recorded as a plan estimate |
| Break-even | about 2 paid users at $15 | `docs/03-business-plan.md` line 96 | recorded |
| Production usage, 18 Nov | `run_count=37`, `run_calls=90`, `reserved_usd=0.116787`, `actual_usd=0.286611`, total $0.403398 | F2l read, issue #31, comment 6986234066 | recorded |
| Payment processor fee | 2.9% + $0.30 per charge | my general knowledge of standard card pricing | **estimate**. Not in any project document. Replace when the payment provider is chosen |
| Cost of review acts (100 per month cap) and website reviews | not computed | no per-review token record exists | **missing**. Read needed: sum `actual_usd` attributable to `review_acts` over a month |

Recorded observation: `actual_usd ÷ run_calls` = $0.286611 ÷ 90 = **$0.00318 per counted call**, averaged over generation calls (large) and g2 calls (small). The `reserved_usd` of $0.116787 is 29% of total spend. It is money counted as spent for calls whose reply failed (architecture doc, E9).

## 2. Token estimates and their basis

| Item | Estimate | Basis |
|---|---|---|
| Current system prompt | 1,700 tokens | 6,851 characters (measured, `server.js:1060`) ÷ 4 |
| 80-article list | 3,600 tokens | 80 titles at about 45 tokens each, including publisher, date, place (estimate) |
| Profile and tools in the user message | 1,000 tokens | typical profile of facts, tools, geography (estimate; cap is 15,000 characters) |
| Current generation reply | 9,600 to 12,000 tokens wanted; 10,000 paid at most | 16 cards × 600 to 750 tokens (estimate); reply cap 10,000 (`server.js:27`), so a reply above the cap is cut off |
| g2 call | 300 in, 10 out | 80-token cap; two or three source titles plus one statement (estimate) |
| Form 1 stage B prompt | 1,000 system + 3,600 articles + 900 profile = 5,500 in; 3,500 out | 14 cards × 250 tokens |
| Form 1 stage D prompt | 2,500 in; 3,300 out | 12 compact cards plus tool rows; 12 × (3 options × 70 + first move 60) |
| Form 1 stage E batch | 1,500 in; 400 out | 12 statements plus titles; 12 × 30 out |
| Form 2 slice | 3,600 in; 2,800 out | 1,700 system + 1,000 profile + 900 for 20 articles; 4 cards × 700 |

## 3. Cost per run by stage, Form 1 (recommended)

Cost = (input tokens × 0.15 + output tokens × 0.60) ÷ 1,000,000.

| Stage | Calls | Input | Output | Cost |
|---|---:|---:|---:|---:|
| A search | 0 AI (13 free RSS fetches) | — | — | $0 |
| B candidates | 1 | 5,500 | 3,500 | $0.00083 + $0.00210 = **$0.00293** |
| C scoring | 0 (code) | — | — | $0 |
| D options | 1 | 2,500 | 3,300 | $0.00038 + $0.00198 = **$0.00236** |
| E support (batched) | 1 | 1,500 | 400 | $0.00023 + $0.00024 = **$0.00047** |
| F select, save | 0 (code) | — | — | $0 |
| **Typical run** | **3** | | | **$0.0058** |
| **Maximum run** (one repair for B, one for D, plus E) | **5** | | | $0.00586 + $0.00472 + $0.00047 = **$0.0111** |

Call budget in the design: **5 calls and $0.03 per run** ($0.03 is 2.7 times the maximum; headroom for token variance).

### Other forms, same method
| Form | Typical calls | Typical cost | Max calls | Max cost |
|---|---:|---:|---:|---:|
| Form 1 staged | 3 | $0.0058 | 5 | $0.0111 |
| Form 2 (K=4 slices; slice $0.00222 each; judge $0.00047) | 5 | $0.0094 | 9 | $0.0180 |
| Form 3 current: 1 generation (6,300 in = $0.00095; output capped at 10,000 = $0.00600; total $0.0070) + 13 g2 at $0.00005 (= $0.0007) | 14 | $0.0076 (first attempt) | about 28 | $0.0152 (two attempts) |

The figure for Form 3 is lower than its observed spend per call because many calls fail and keep their worst-case reservation (E9).

## 4. Cost per saved set at three success rates

Definition: a **saved set** is a run that stores at least 8 valid cards (the ruled floor). Cost per saved set = (cost of all runs in the series) ÷ (saved sets).

| Success rate | Form 1 typical | Form 1 max | Form 2 typical | Form 3 typical | Form 3 max |
|---|---:|---:|---:|---:|---:|
| **Current: 0 of the series** | undefined | undefined | undefined | **undefined** | undefined |
| **Low: 25%** (one in four runs saves) | $0.023 | $0.044 | $0.038 | $0.030 | $0.061 |
| **Target: 70%** | **$0.0083** | $0.016 | $0.0134 | $0.011 | $0.022 |

What 0 saved sets does to the figure: dividing by zero gives no finite number. Recorded spend with no saved set is $0.403398 for November (all callers, test runs included). Every dollar of it bought no set. The honest statement is "unbounded so far", not "$0.40 per set".

The numbers are small in all rows. **The AI bill is not the profitability lever; the success rate and the limit design are.** At a 0% rate the product cannot be sold; at 70% the cost per saved set is under one cent for Form 1.

### Acceptance line for the first build (testable)
> Over 10 consecutive proving runs, at least 7 save a set of 8 or more valid cards, spread across at least three user shapes (Jakarta, Apia, and one other). Average cost per run is at most $0.02 and no single run exceeds $0.03. No run ends with an unnamed failure. No thrown call is stored as a verdict. Both a scheduled and a manual run follow the same code path.

Serves: the constrained user (Jakarta shape), the serial founder (Apia shape), the owner as Founder User. Measured from stored stage rows, not from a screenshot.

Evidence that a forms switch is justified: if this line is missed by at least 3 runs in two rounds, rule on Form 2 (architecture doc §4, 62% line).

## 5. Margin at $15 and $12, at the target rate

Assumptions: Form 1; a user who spends all 30 runs (worst case) or 5 runs (weekly scheduled, typical). Success rate 70%. Per-run cost counts failed runs too. Payment fee is the estimate in §1. Fixed cost $25 per month (business plan).

Variable AI cost per user per month (runs only):
- All 30 runs, typical cost: 30 × $0.0058 = **$0.174**.
- All 30 runs, maximum cost: 30 × $0.0111 = **$0.333**.
- Weekly scheduled (5 runs): 5 × $0.0058 = **$0.029**.
- Profile reads (8 per month cap, estimate: 3,750 in + 2,000 out = $0.00176 each): about **$0.014**.
- Reviews (up to 100): **not computed** (missing, see §1).

| Per user per month | $15 price | $12 founding tester |
|---|---:|---:|
| Revenue | $15.00 | $12.00 |
| Payment fee (estimate) | $0.74 | $0.65 |
| AI, 30 runs typical + profile | $0.19 | $0.19 |
| **Variable margin** | **$14.07** | **$11.16** |
| Variable margin % | 93.8% | 93.0% |
| AI, 30 runs maximum + profile | $0.35 | $0.35 |
| Variable margin, worst case | $13.91 | $11.00 |

Fixed cost and break-even (fixed $25):
| | $15 | $12 |
|---|---:|---:|
| Users to cover fixed cost | 25 ÷ 14.07 = 1.8, so **2** | 25 ÷ 11.16 = 2.2, so **3** |
| At the launch gate (3 paying testers, $12) | — | revenue $36.00 − fees $1.95 − AI $0.57 − fixed $25 = **+$8.48** (24%) |
| 10 users at $15 | revenue $150 − fees $7.35 − AI $1.90 − fixed $25 = **+$115.75** (77%) | |

Reading: the margin stays healthy at either price because AI cost is cents. Owner time is the real cost (`docs/03-business-plan.md` line 96). The monthly run allowance a user receives is **30 runs** (starter) and costs at most **$0.33** to serve under Form 1. At the business plan's Pro allowance of 100 runs the worst case is **$1.11** (100 × $0.0111), and the margin stays above 90% at $15 ($15 − $0.74 − $1.11 − $0.02 = $13.13). This holds only if the review pool cost is small. It is not measured.

## 6. Hard budgets and plain-words lines

| Limit | Value | Where enforced | User line |
|---|---|---|---|
| Calls per run | 5 | per-execution counter passed to `callForUser` | "This run used all its AI steps before it finished. We saved what it had. Try again later." (`RUN_CALL_BUDGET`) |
| Money per run | $0.03 | same counter; reservation checked before each call | same line, same code |
| Runs per user per month | 30 | `reserveMonthlyRun` | "You have used all 30 runs this month. They start again on the first of next month." (`RUN_ALLOWANCE_REACHED`) |
| Calls per user per month | derived: 30 × 5 = 150 | `callForUser`, its own check | "This month's AI steps are used up for your account. They start again on the first of next month." (`MONTH_CALL_LIMIT`) |
| Money per user per month | proposal $1.00 (owner input O3) | `callForUser`, its own check | "Your account reached its monthly AI spending limit. This is our limit, not a fault in your set. Write to us if you need more." (`MONTH_MONEY_CAP`) |

Why $1.00: the worst case of 30 maximal runs is $0.33, profile reads about $0.014, a 100-review month unknown. $1.00 is 6.7% of the $15 price. The code default today is $0.20, which is below one maximal 30-run month ($0.33). A user with the default and all 30 runs would hit the money cap first. (Production's effective value is unverified, registry X1.)

### Rule for raising any limit
A limit rises only with stored evidence. Raising `RUN_CALL_BUDGET` above 5 needs at least 10 recorded runs where a stage was cut by the budget, and a save rate above 62% (the Form 1 / Form 2 line) at the current budget. Raising the monthly money cap needs at least 3 users who reached `MONTH_MONEY_CAP` while saving sets at 70% or better. Raising the run allowance is a business-plan ruling. Higher limits raise spend; they do not raise the success rate, which is the evidence for the whole design.

## 7. Conflicts to settle

1. **Business plan D7 versus the starter.** D7: Free = 30 runs, Pro ($15) = 100 runs; a BYOK user pays their own AI cost. Starter: the $15 tier buys 30 runs and the platform pays AI cost. The tables above price 30 runs and show 100 as a sensitivity. Owner ruling O4.
2. **Cost cap default.** Code default $0.20 (`server.js:30`). The F2l note says a $5 value was not verified. Registry X1.
3. **Run counting.** `run_count` rises before generation (`server.js:1049`) so failed runs consume the allowance. Refund rule: owner ruling O2.

## 8. What would make this model wrong

- Real token counts differ from my estimates by more than 2 times. Closed by `prompt_tokens` and `completion_tokens` in stage rows (architecture doc §5). Even a 3 times miss leaves cost per saved set at $0.025 or less at the 70% target.
- The 70% target is not reached. Then the cost per saved set rises with 1 ÷ rate, and the 62% line decides the form.
- Review and profile call costs are larger than assumed. The review pool is the unmeasured cost line.
