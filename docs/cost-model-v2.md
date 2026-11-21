# Cost model v2 — the nightly drafting pool and the weekly resume pass (issue #105)

Status: DESIGN. Not built. Date: 20 November 2026.
Companion: cost-model v1 (`docs/cost-model-v1.md`, branch `claude/phase5-architecture-redesign`, head `79dccd0`). This file refers to v1. It does not edit v1. Every v1 figure used here keeps its v1 value.
Gates: issue #112 (nightly drafting run).
Serves: operator (owner).

**Status of the claim.** The fold of the journal feature set into My Own Making is a TEST CLAIM (decision log C-001, 20 Nov 2026). No figure in this file proves cross-use, retention, synergy payers, or the $15 price.

Every figure is marked **RECORDED** (with its source), **ESTIMATE** (with its basis), or **UNVERIFIED** (with the fallback used). No figure is hidden.

## 1. Rulings this model honours

| Ruling | Text in short | Source |
|---|---|---|
| C-009 | The nightly drafting run is its own pool, separate from the 30-run problem allowance. Every model call goes through `callForUser`. This file sets its values before any build. | `docs/combined/decision-log.md` (main) |
| C-012 | $15 per month is the modelled test price. Founding testers pay $12 for year one. No price is proven. | same |
| C-014 | BYOK per #83 to #88 governs. A key-connected user's calls all go to the key. No silent fallback. | same |
| C-022 | The first paid act is connecting a source or an assistant, or switching on the entry portfolio. The nightly count and cap values come from this file. | decision log on branch `claude/combined-testing-addendum`, head `a553ac2`. C-022 is not on main yet. |
| O3 | $1.00 monthly money cap per user. | v1 §6; `monthlyCostCap` in `src/server.js` |
| #77 | Per run: 5 calls and $0.03. | `perRunCallBudget`, `perRunMoneyBudget` in `src/server.js` |
| #87 | BYOK fair-use ceiling: 300 runs per user per month, one run in flight. | v1 §5A |

**O3 scope (owner ruling, 20 Nov 2026).** The $1.00 monthly money cap is ONE per-user cap across every platform-key pool: problem runs, profile reads, reviews, the nightly pool, and the resume pool. The pool caps in this file sit under it. They are not separate $1.00 caps.

## 2. Inputs

### 2.1 Provider prices (read live, #75 tie-in)

| Model | Input per million tokens | Output per million tokens | Source and date read | Status |
|---|---:|---:|---|---|
| Mistral Small 4 (`mistral-small-2603`) | $0.15 | $0.60 | `docs.mistral.ai/inference/pricing`, read 20 Nov 2026. The model card for Small 4 shows the same two numbers without input and output labels. | RECORDED |
| Mistral Large 4 | $0.70 (cached $0.07) | $2.10 | `docs.mistral.ai/inference/pricing` and the Large 4 model card, read 20 Nov 2026 | RECORDED |
| Claude Sonnet 5.5 | $2.00 | $10.00 | `platform.claude.com/docs/en/about-claude/pricing`, read 20 Nov 2026 | RECORDED. Sensitivity only. Not adopted. |
| Claude Haiku 5.5 | $0.10 | $0.50 | same page, read 20 Nov 2026 | RECORDED. Not used. |

Note: the exact API identifier for Mistral Large 4 is not printed in full on the page. Confirm it in the API reference before it goes in code.

### 2.2 Other inputs

| Input | Value | Source or basis | Status |
|---|---|---|---|
| Mistral Small price in code | $0.15 and $0.60 | `mistralInputUsdPerMillion`, `mistralOutputUsdPerMillion` in `src/server.js` on main. Equal to the live page, so v1 prices hold. | RECORDED |
| Problem run allowance | 30 per month | v1 §1; `monthlyRunAllowance` in `src/server.js` | RECORDED |
| Platform problem run cost | $0.0058 typical; $0.0111 maximum | v1 §3 | ESTIMATE (v1 basis) |
| 30 problem runs per month | $0.174 typical; $0.333 maximum | v1 §5 | ESTIMATE (v1 basis) |
| Profile reads | $0.014 per month | v1 §5 | ESTIMATE (v1 basis) |
| Production usage, 18 Nov | $0.286611 over 90 calls = $0.00318 per counted call | v1 §1, issue #31 comment 6986234066 | RECORDED |
| Proving Walk 1, Stage B | $0.0026 | `docs/proving-results-v1.md` on `claude/phase5-proving-protocol`, head `04cf61d`, issue #92 | RECORDED. One sample. It is not a rate. The run stopped on a guard defect fixed under #100 and PR #101. |
| Staged pipeline per-run estimate | $0.0058 typical; $0.0111 maximum | v1 §3 | ESTIMATE (v1 basis) |
| Price points | $15 test; $12 founding, year one | C-012 | RECORDED as ruled. Not proven. |
| BYOK infra per run | $0.001 | v1 §5A placeholder | ESTIMATE. Placeholder until the compute-unit read in v1 is done. |
| Payment fee | 2.9% + $0.30 per charge | v1 §1 | **UNVERIFIED.** Fallback: the v1 figure. No payment provider page was read. A live read is a #75 follow-up. |
| Fixed cost | $25 per month | `docs/03-business-plan.md` via v1 §1 | RECORDED as a plan estimate. **UNVERIFIED at 1,000 users.** Fallback: show variable margin, and show net of $25 only as a reference. A live read is a #75 follow-up. |
| Reviews (100 per month cap) | not priced | v1 §1 lists this as missing | UNVERIFIED. No figure. It is the unmeasured part of the O3 headroom in §3.4. |
| Nightly tokens per source-night | Draft call 8,200 in and 1,500 out; check call 3,000 in and 400 out | Basis: 1,200 system + 6,000 for one day of activity + 1,000 profile | ESTIMATE |
| Resume tokens per pass | Compose 9,500 in and 2,500 out; check 4,000 in and 500 out | Basis: up to 40 published entries × 150 + 2,000 profile + 1,500 system | ESTIMATE |
| Active nights per month | 20 of 31 typical; 31 worst | Assumption | ESTIMATE |
| Resume passes per month | 3 typical; 4.33 worst (weekly) | Assumption | ESTIMATE |
| Run shapes | Nightly run uses tier `restricted`. Weekly pass uses tier `resume`. Both call models only through `callForUser`. | `architecture-amendment.md` §3 on `claude/combined-testing-addendum`, head `a553ac2` | RECORDED |
| Model split | The amendment names no models. The resume pass model is set below as a configuration value. | Owner ruling, 20 Nov 2026 | RECORDED as ruled |

## 3. The nightly pool (platform key)

### 3.1 Cadence assumption
One run per connected source per night. A night with no new activity makes no model call. This model prices **one source** per user. How a run batches sources is a build detail for #112 under the same caps.

### 3.2 Cost of one run
Cost = (input tokens × 0.15 + output tokens × 0.60) ÷ 1,000,000, at Mistral Small 4 prices.

| Call | Input | Output | Cost |
|---|---:|---:|---:|
| Draft | 8,200 | 1,500 | $0.00123 + $0.00090 = $0.00213 |
| Evidence check | 3,000 | 400 | $0.00045 + $0.00024 = $0.00069 |
| **Typical run** (2 calls) | | | **$0.0028** |
| **Maximum run** (4 calls: one repair of each) | | | **$0.0056** |

All figures in this table are ESTIMATE (token basis in §2.2; prices RECORDED in §2.1).

Cost per user per month, one source: typical 20 × $0.0028 = **$0.056**. Worst 31 × $0.0056 = **$0.174** (ESTIMATE).

### 3.3 Pool values (RULED)

| Pool value | Value | Compared with |
|---|---|---|
| Monthly count cap | **31 runs** per user per month, a total across all sources. Sources share it. | Separate from the 30 problem runs. Nightly runs never spend the allowance. |
| Calls per run | **4** | #77 allows 5. #77 does not bind. |
| Money per run | **$0.015** | 2.7 × the $0.0056 maximum. #77 allows $0.03. #77 does not bind. |
| Monthly calls (derived) | 31 × 4 = **124** | Derived, as in v1. No typed constant. |
| Monthly money cap, pool | **$0.20** | 31 × $0.015 = $0.465, so the pool money cap binds before the per-run caps add up. The worst month in §3.2 is $0.174. |

**Binding constraint.** The $0.20 pool money cap binds first in normal use. The count cap binds only for a user who stays under the money cap on all 31 runs. A per-source count was not chosen, because it would make a user's allowance depend on how many sources they connected.

### 3.4 The O3 check (one shared $1.00 cap)

| Item, worst case | Cost |
|---|---:|
| 30 problem runs | $0.333 |
| Profile reads | $0.014 |
| Nightly pool cap | $0.200 |
| Resume pool cap (§4) | $0.080 |
| **Total** | **$0.627** |
| Headroom under $1.00 for reviews (unmeasured) | **$0.373** |

The pool caps bind before the $1.00 line in normal use. The $1.00 line is the platform's cost rail.

## 4. The weekly resume pass (platform key)

Model: **Mistral Large 4**, on the platform key. The model is a configuration value. A quality failure on real entries can re-open this ruling with evidence.

| Call | Input | Output | Cost |
|---|---:|---:|---:|
| Compose | 9,500 | 2,500 | $0.00665 + $0.00525 = $0.0119 |
| Check | 4,000 | 500 | $0.00280 + $0.00105 = $0.0039 |
| **One pass** (2 calls, no repair) | | | **$0.0158** |

All figures are ESTIMATE (token basis in §2.2; prices RECORDED in §2.1).

Cost per user per month: typical 3 passes = **$0.047**. Worst 4.33 passes = **$0.068** (ESTIMATE).

Resume pool values (RULED): **5 passes per month**; **2 calls per pass**; **$0.03 per pass** (the #77 value, 1.9 × the pass cost, so #77 is the binding line for a pass); **$0.08 per month** (5 × $0.0158 = $0.079).

Sensitivity: on Claude Sonnet 5.5 a pass costs about $0.057 (compose $0.044, check $0.013). That is over the $0.03 #77 budget and needs a second provider key. It is not adopted.

## 5. Margin per user per month

### 5.1 Platform-key cost per user (one source)

| Cost line | Typical | Worst |
|---|---:|---:|
| 30 problem runs | $0.174 | $0.333 |
| Profile reads | $0.014 | $0.014 |
| Nightly pool | $0.056 | $0.174 |
| Resume pass | $0.047 | $0.068 |
| **Total** | **$0.291** | **$0.589** |

All ESTIMATE. Payment fee (UNVERIFIED, v1 fallback): $0.735 at $15; $0.648 at $12.

### 5.2 Platform-key users: variable margin

Each figure is revenue − payment fee − model cost, from unrounded inputs. Users all on the platform key.

| | 1 user | 100 users | 1,000 users |
|---|---:|---:|---:|
| $15, typical | $13.97 | $1,397.40 | $13,974 |
| $15, worst | $13.68 | $1,367.60 | $13,676 |
| $12 founding, typical | $11.06 | $1,106.10 | $11,061 |
| $12 founding, worst | $10.76 | $1,076.30 | $10,763 |

Reference only: net of the $25 fixed cost (UNVERIFIED at 1,000 users; the $25 is a shared pool, not per user).

| | 1 user | 100 users | 1,000 users |
|---|---:|---:|---:|
| $15, typical, net of $25 | −$11.03 | $1,372.40 | $13,949 |
| $12, typical, net of $25 | −$13.94 | $1,081.10 | $11,036 |

### 5.3 BYOK users (own line)

The platform pays no model tokens for a BYOK user (O11, C-014). It pays infrastructure only, at the $0.001 per run placeholder (ESTIMATE): 30 problem runs $0.030, 31 nightly runs $0.031, 5 resume passes $0.005, total **$0.066**.

What the platform still pays for a BYOK user: hosting, the payment fee, and the GitHub activity fetch. The GitHub fetch is not a model call. No figure exists for it. It stays inside the $0.001 placeholder.

If the key fails, the nightly run and the resume pass skip with a named key error. There is no fallback to the platform key (C-014).

**Fair-use count (owner ruling, 20 Nov 2026).** Nightly and resume runs count toward the 300-run BYOK ceiling. One ceiling counts every run on the user's key. 31 nightly runs plus 5 resume passes use 36 of the 300.

| | 1 user | 100 users | 1,000 users |
|---|---:|---:|---:|
| $15, typical (66 runs) | $14.20 | $1,419.90 | $14,199 |
| $12 founding, typical (66 runs) | $11.29 | $1,128.60 | $11,286 |
| $15, at the 300-run ceiling | $13.97 | $1,396.50 | $13,965 |
| $12 founding, at the 300-run ceiling | $11.05 | $1,105.20 | $11,052 |

At the ceiling the infra cost is 300 × $0.001 = $0.30 (ESTIMATE).

### 5.4 Reading
Model cost is cents at either price, so the nightly pool does not change the margin in a way that matters. The pool caps exist to bound a single user's exposure, not to protect margin. This repeats the v1 finding. It does not prove retention, cross-use, or the $15 price (C-001).

## 6. What would change these numbers

- **Activity size.** A large repository raises the draft input. If the nightly input is 3 times the estimate, the worst month adds about $0.21 and would hit the $0.20 pool cap. The cap binds. Cost does not rise past it.
- **Sources per user.** This model prices one source. A user with three sources reaches the 31-run cap or the $0.20 cap first. Sources share the cap.
- **Resume model.** Sonnet 5.5 would add about $0.18 per user per month (worst case) and break the $0.03 #77 budget.
- **Active nights and passes.** Both are assumptions. Real counts come from stored run records.
- **Real token counts.** The nightly and resume token figures are ESTIMATES until the first stored stage rows exist.
- **Reviews.** Reviews are unpriced. They can use up to the $0.373 headroom in §3.4.
- **Payment fee and fixed cost.** Both are UNVERIFIED. No decision in this model turns on them: the pool caps bind on model cost, and the margin conclusion holds across any plausible range of the two lines. A live read of both is a #75 follow-up.
- **Provider prices.** Prices change. They were read on 20 Nov 2026 and must be read again before the build (#75).

## 7. Acceptance map (issue #105)

| Criterion | Where |
|---|---|
| Nightly pool count and cap values, separate from the 30-run allowance | §3.3 |
| Weekly resume pass cost per user | §4 |
| Margin at $15 and $12, nightly and weekly included, at 1, 100, and 1,000 users, BYOK separate | §5 |
| Every figure marked recorded, estimate, or unverified; provider prices read live and dated | §2 |
