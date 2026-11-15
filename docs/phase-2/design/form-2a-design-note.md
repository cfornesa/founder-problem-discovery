# Your Kind of Change — Form 2a Design Note v1

Status: RULED 12 Nov 2026 (owner widget tap, 19:43 CST) — D1, D2 and D3 all ruled as recommended in §6. The build prompt is Prompt 56. One implementation pin was added at prompt-writing time and disclosed to the owner in the ruling reply: the run's steering facts persist with the week (one nullable `steering_facts` jsonb column on `weeks`), because his runs are scheduled — a line that exists only in the immediate run response would almost never be seen, and the displacement fact exists only at generation time. §4's "no table changes" sentence covered the surplus problems (they are still never stored); §7's "no new tables" holds.
Terms source: Phase 2 design pass §13.2 (Point F, Form 2a, ruled 12 Nov 2026) and Step 5 design §7, which stays the record of the ruled terms. This note replaces §7's mechanic only.
Placement: Form 2a was moved out of Build B by the owner's ruling of 12 Nov 2026 (§1 amendment in the Step 5 design). It builds after Build B (Parts 1–2) lands, because Build B's learning module is the kept-idea and tag source this mechanic reads.

## 1. The ruled terms (unchanged)

- Active only when all three hold: the settings switch ("Let my picks shape future sets") is on; the user holds at least 10 current decisions; a run is forming a set. Below any one of them, selection runs exactly as today.
- Weighting applies inside the profile share only. The graph never reduces the user-set open share.
- Weights come from the user's acts only — picks, own ideas, chips, ratings. An unchosen option is no signal.
- The strong-tag set: normalized mechanism and audience tags that appear on at least two kept ideas, where kept follows the learning-pass rule (a pick or own decision, or an idea on a problem rated 4–5 with no decision yet).
- The run report names the steering in plain words when it acts. When it does not act, nothing is shown.
- The Novel lane's ordering stays a separate, named path (the Form 2b no-close-off rule).

## 2. The flow fact that broke the first mechanic

A run works in this order: fetch the article pool → `selectWeek` chooses articles per lane (quotas from the profile share, the geography rule, article date order) → generation writes one problem per chosen article (contract, validation, repair; drops counted) → save.

Step 5 §7 ordered `selectWeek` candidates by "the candidate's option tags". At that point the candidates are articles. Option tags exist only after generation. The mechanic named a score at a point where the scored thing does not exist. Three shapes can still meet the terms; §3 weighs them, §4 designs the recommended one.

## 3. The three shapes

- **R1 — score the articles by matched terms.** Each article in the Interest/Project lanes already matches profile terms during lane assignment; score = how many of those terms sit in the strong-tag set. Cheap, no extra model spend. Weak: matched terms are profile vocabulary, strong tags are option vocabulary; the overlap may be zero for a real user, so the steering silently never acts — while the settings page promises that it does. The report line would overclaim. Rejected on the honesty test.
- **R2 — reorder after generation, inside the lanes.** Generate as today, then sort the saved problems inside each profile lane by option-tag score. Changes display order only; set membership is untouched. "Weigh more in the profile part of a set" means membership weight, not display weight. The report line would again overclaim. Rejected on the honesty test.
- **R3 — over-generate in the profile lanes, then fill by score.** Choose more articles than the quota in the Interest and Project lanes, generate for all of them, then fill each lane's quota from its generated problems by option-tag score. This is the only shape where proven tags change which problems enter the set. Its costs: extra model spend per active run, extra generation time, and a surplus of generated problems that must go somewhere (§4 answers: nowhere — they are not saved). Recommended.

## 4. The R3 mechanic, pinned

- **Activation read:** at run start, after the pool and privacy checks (the Prompt 43 counting position), read the switch and the current-decision count once. The count is the same count the settings page shows (all current decisions, `is_current = true`, no version scoping) — the switch's subtext makes its promise against that visible number, so the gate reads that number. (Decision point D1 below: confirm or change.)
- **Over-selection:** for the Interest and Project lanes only, `selectWeek` selects `quota + ceil(quota / 2)` articles per lane (minimum quota + 1), bounded by what the pool holds for that lane after the geography rule. The Novel lane selects exactly its quota, by its current path, unchanged and separately named. Lane quotas, the geography rule, the total count range, and the fallback path do not change; when the pool cannot over-fill a lane, that lane simply has less surplus, possibly none.
- **Generation:** unchanged, one problem per selected article, same contract, validation, and repair. Each generated problem keeps the lane of its article.
- **Fill:** inside each profile lane, order the lane's valid generated problems by cluster score descending, then article date descending (today's order as tie-break). The cluster score is the count of the problem's option tag instances (mechanism and audience tags across its three options, normalized) that sit in the strong-tag set. Take the quota from the top. The Novel lane takes its problems as generated, in article date order, exactly as today.
- **The surplus:** generated problems beyond the quota are NOT saved, not shown, and not counted as decisions or signal anywhere. The run result records how many were generated and dropped by the fill (`steeringSurplus`), so the cost of steering is visible in the run's own facts. No table changes: nothing is stored.
- **Steering facts and the line:** the run result gains `steering: { active, topTags }` — topTags = the strong tags with the highest kept-idea counts, at most three. The client shows the line from §7 only when the fill actually displaced at least one problem (a surplus existed and the top-quota cut removed a problem that date order would have kept): "This set leans toward <tags> — from your picks and high ratings." Active-but-no-displacement shows no line; the facts still record it.
- **Cost honesty:** an active run generates up to ~1.5× the problems in its profile lanes. The monthly money cap is unchanged and still guards the run through the existing accounting (spend is counted as spent, surplus included). If the owner wants a different guard for steering spend, that is a separate ruling (decision point D2).
- **AMENDMENT (owner ruling, 12 Nov 2026, ~19:51 CST — during the Prompt 56 build):** the paragraph above and D3's generation reading are SUPERSEDED. The runner's Step 0 read of the real code showed the pipeline already generates and bills a fixed candidate pool (16 candidates at the current 12-card target) on EVERY run, active or inactive, before selection. There is no inactive-runs-generate-less baseline for steering to exceed. The owner ruled (option 1 of the runner's question, on Muse's recommendation): generation stays unchanged; Form 2a is a SELECTION change only — the fill orders each profile lane's generated candidates by cluster score and takes the quota from the top; D3's factor is retired as a generation rule; F5 is rewritten to prove the D2 property as an identity (same candidate count billed on active and inactive runs over the same pool, and the accounting counts every generated candidate, selected or not). "Surplus" = profile-lane candidates the active fill did not select. The flow description in §2 is likewise corrected by this fact: generation of the candidate pool precedes the lane fill.

## 5. Proofs the build must carry (sketch)

- **Inactive identity:** switch off, and separately decisions < 10 — on a fixed fixture pool with the stub, the saved set is identical to the pre-build code's set on the same pool (same articles, same lanes, same order).
- **Active steering:** a fixture user at ≥ 10 decisions with a planted strong tag: the active run's profile lanes contain the strong-tag problems that date order alone would have cut, the displaced count is ≥ 1, the Novel lane's membership and order are byte-identical to the inactive run, and lane quotas / geography / total range hold.
- **Report facts:** the active run result carries `steering.active = true`, the correct top tags, and the true surplus count; a no-surplus active run carries active with zero displacement and shows no line.
- **Counting:** the Prompt 43 rules still hold (a pool-short run counts nothing; a saved run counts once, surplus spend included in the money accounting).

## 6. Decision points for the owner

- **D1 — the gate count.** Recommended: the settings-line count (all current decisions), because the promise is read against that number. The alternative (latest-version decisions only, matching the learning pass's period rule) is more internally pure and less legible to the user.
- **D2 — steering spend.** Recommended: no new guard; the existing monthly money cap covers it, and `steeringSurplus` makes the cost visible. Alternative: a per-run surplus cap in tokens or problems.
- **D3 — the over-selection factor.** Recommended: quota + half, minimum +1. A larger factor steers harder and costs more; a smaller one may rarely displace anything.

## 6a. Rulings (owner, 12 Nov 2026, 19:43 CST — all as recommended)

- **D1 RULED:** the gate count is the settings-line count — all current decisions (`is_current = true`, no version scoping), read by the same query the settings payload uses. The promise is kept by the number it was made against.
- **D2 RULED:** no new spend guard. The monthly money cap covers steering spend; the surplus is recorded (`steeringSurplus`) so the cost is visible. A per-run cap returns only on evidence from the surplus record.
- **D3 RULED:** over-selection is quota + ceil(quota / 2), minimum quota + 1, per profile lane. The factor changes only on evidence from the first active runs (no lean → raise; visible narrowing → lower).

## 7. What this note does not do

No Form 2b in any form. No change to the switch, its label, or its subtext. No change to the Novel lane that could close off a future user-chosen, per-area openness control. No new tables. No change to counting (Prompt 43) or the scheduler.
