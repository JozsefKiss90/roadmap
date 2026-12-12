# 22: Threshold calibration and freeze before treatments

Ticket: T-MET-7
Type: analysis
Status: needs-triage
Blocked by: 21
Wave: W3 (draft)
Owning repo: roadmap
Spec: spec-methodology.md MET-STA-06, MET-STA-07
Requirements: MET-STA-06, MET-STA-07
Authorisation: implementation not authorised (2026-12-12)
Graph: [ticket-graph.md](../ticket-graph.md)

> Draft: refined after E0.

## Objective

Calibrate the provisional performance thresholds against E0's distribution and variability, then freeze them before E1a.

## Deliverables

- `TO/thresholds.json` (frozen, hash recorded) and `TO/thresholds-register.md` (every value: provisional → calibrated, with evidence and justification).
- A statement that the hard gates (correctness, security, contamination control, resource admission, protected files) are unchanged.

## Dependencies and blocking conditions

- 21 T-JQS-5 E0 difficulty calibration review (`21-e0-calibration-review.md`)
- Blocking condition: implementation authorisation from the owner (not given as of 2026-12-12).

## Allowed mutation scope

- `TO/thresholds.json`, `TO/thresholds-register.md`
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Weakening any hard gate.
- Editing thresholds after the first treatment run except through a recorded, justified revision.

## Acceptance tests

- The analysis engine refuses to produce a GATE without the frozen threshold hash.
- A diff of the hard-gate section is empty.

## Benchmark requirements

None (reads E0 records).

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

The register.

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring. Only before E1a runs.

## Definition of done

- Thresholds frozen and hashed before E1a.
- Register complete.

## Upstream reuse implications

The calibration method is generic (MET).
