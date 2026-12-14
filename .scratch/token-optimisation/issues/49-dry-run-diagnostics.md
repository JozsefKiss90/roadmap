# 49: Dry-run diagnostic investigation (ticket 19 review)

Ticket: T-TOK-DIAG
Type: analysis
Status: ready-for-human
Blocked by: 19
Wave: W2c (corrective increment)
Owning repo: roadmap
Spec: sequence-revision-1.md §4; dry-run-diagnostics.md
Requirements: MET-PRO-11, MET-RUN-08, JQS-ACC-02, TOK-EVD-03, TOK-SEC-04, OCO-56, MET-PRO-16
Experiments: PF (dry run), read only
Authorisation: authorised by the owner's review of 2026-12-13, CPU only (`sequence-revision-1.md` §9). No model run, no GPU use
Graph: [ticket-graph.md](../ticket-graph.md)

> Corrective increment: completes the first-pass diagnostics from the dry run's existing raw evidence. No new run.

## Objective

Finish the diagnosis of the dry run, so that E0-S and the E8r and E8o arms rest on established facts and not on hypotheses.

## Deliverables

- **Reasoning function.** A rubric with six classes, committed before the first pass: necessary planning, productive diagnosis, repeated reasoning, redundant exploration, unsuccessful repair, unclassifiable. Requests with more than 200 reasoning tokens are assessed. Reasoning in requests at or under that threshold is its own row, "below the assessment threshold", and is not classified. The rows, with the unclassifiable row and the below-threshold row, sum to M07 for each run.
- The report gives, per run and in total: reasoning tokens by class; decode time by class; unclassifiable reasoning; reasoning below the assessment threshold.
- **Independent review.** A second pass over a sample, by a reviewer who does not see the first pass. The report states: the sampling procedure (a seeded draw, stratified by run and by reasoning-token tercile, with the seed and the request indices recorded); the agreement between the two passes (raw and Cohen's kappa); the token-weighted agreement; and how each disagreement was resolved.
- **Who reads the text.** Raw reasoning, prompts and session content stay on the machine. A cloud-based assessment of raw session content needs separate, explicit authorisation from the owner (TOK-SEC-04). Without it, the first pass is a deterministic local classifier that reads the text on the machine and emits counts only, and the second pass is the owner's, or a local reviewer's, with the review kit this ticket provides.
- Reasoning is not classified as wasteful merely because the task failed: the rubric judges each request's function, not the run's outcome.
- **Missing attribution.** The 67,662 summary tokens have no stored reasoning. The report states that share as unclassifiable and does not estimate it.
- **Compaction on OpenCode 2.4.5, verified on the pinned version** (the stub endpoint, `TO/profiles/E0/probes/stub_openai.py`, CPU only; current-version documentation is not proof): which settings 2.4.5 accepts; when a summary is requested, completed, applied and never applied; what the database records in each case; staleness at application; what is retained and discarded; repeated exploration after a compaction; queueing and retries. The 300 s retry stays a hypothesis until it is reproduced. A feasibility verdict for each of E8b.1–E8b.5 (OCO-56).
- **Context growth.** The first-pass attribution checked (tool output, kept reasoning, other output), with repeat reads split into before and after an applied compaction.
- **Rejected operations (OD-4).** Each allow-list rejection classified as one of: unnecessary; contradictory repository or task instructions; required for a legitimate verification; agent misunderstanding; invalid benchmark environment. Where contradictory instructions invalidate a fixture, a proposed explicit, versioned correction that applies to every comparison arm alike. No security boundary is weakened, and CFG-E0 is unchanged.
- **A validity verdict for each of H01, H08, N02 and N07:** valid, or invalid with the defect named. Evidence: the evaluator at base and at reference (JQS-ACC-01); the size of the reference change against the envelope; and the classification of the rejections.
- Candidate values for E8r and E8o (ticket 55), with the evidence for each.
- `dry-run-diagnostics.md` in its final form.

## Dependencies and blocking conditions

- 19 T-TOK-DRY Screening-suite dry run with a passing PF (W2 exit gate) (`19-screening-dry-run.md`)
- The owner decided (2026-12-13): raw session content stays local; a cloud-based assessment needs separate explicit authorisation. The independent second pass therefore waits for the owner or a local reviewer.

## Allowed mutation scope

- `.scratch/token-optimisation/dry-run-diagnostics.md` and `dry-run-diagnostics.py`
- `.scratch/token-optimisation/diagnostics/` (the rubric and the class counts)
- Reads copies of the dry run's raw evidence. Writes nothing under `TO/runs/` or `TO/experiments/`.
- Commits on a roadmap feature branch (never `main`, never pushed). No `graphify-out/` in any commit.

## Non-goals

- Changing a task, an evaluator, CFG-E0 or the dry-run evidence.
- Calling reasoning wasteful without the rubric's evidence.
- Any model run, and any GPU use.

## Acceptance tests

- The script reproduces every number in the report.
- For each run, the class rows, the unclassifiable row and the below-threshold row sum to M07.
- The sampling procedure is reproducible from its seed.
- Every statement about OpenCode 2.4.5 names the probe that showed it, or is marked not verified.
- Every rejected operation has a class.
- No prompt, reasoning or tool text is in any committed file (`npm run evidence:scan` and a manual check of `diagnostics/`).
- Each of the four tasks has a verdict.

## Benchmark requirements

None (reads the dry-run records).

## Resource constraints

CPU only. The llama services are neither used nor restarted and the GPU is not touched. No network beyond loopback. RAM within the AI admission policy (≥ 25 GiB free). No package installs: a new dependency needs TOK-SEC-05 admission and owner approval first.

## Evidence destination

`.scratch/token-optimisation/dry-run-diagnostics.md` and `diagnostics/`: counts, durations and class totals only (TOK-EVD-03).

## Rollback

`git revert` the ticket's commits. The change is additive, so nothing outside the allowed scope needs restoring.

## Definition of done

- The report is final and reproducible.
- The four verdicts are recorded. The tasks stay in JQS-S unless a verdict is invalid.
- OD-3 and OD-4 have evidence-based answers for the owner.
- The independent second pass is done, or is recorded as waiting for the owner's reviewer, with the review kit ready.

## Upstream reuse implications

The rubric is generic and can move to agentkit with the methodology.

## Comments

- 2026-12-13, owner review of sequence revision 1 (`sequence-revision-1.md` §9): authorised, CPU only. Amended as the review's §2 asks: reasoning below the assessment threshold has its own row, so the rows sum to M07; the report gives tokens and decode time by class, the sampling procedure, the agreement and the token-weighted agreement, and how disagreements were resolved. Raw session content stays local, and a cloud-based assessment needs separate explicit authorisation. OD-3 and OD-4 add the 2.4.5 compaction verification and the classification of the rejected operations.

- 2026-12-13, done except the second pass (`dry-run-diagnostics.md`, final; `diagnostics/`):
  - **Reasoning.** Rubric version 1 was committed before the first pass (`24472ae`, amended in `eeae9cf`, also before it). The first pass is the script's local classifier. The rows sum to M07 in every run. Necessary planning 71.3 %, unclassifiable 13.5 %, redundant exploration 6.5 %, productive diagnosis 3.9 %, below the threshold 3.5 %, unsuccessful repair 1.3 %, repeated reasoning none. The 67,662 summary tokens are unclassifiable and not estimated.
  - **Second pass: waiting for the owner or a local reviewer.** The sample (24 of 77 assessed requests, seed 20261213) and the kit (`diagnostics/review-kit.py`) are ready. Agreement is not reported until it exists. The class counts are a structural first pass until then.
  - **Compaction on 2.4.5: verified on the stub** (`diagnostics/compaction-probes/`, 39 probes, eight re-run by the reporting session). The 300 s pattern is a header timeout with a retry. Not verified: how the real server treats queued and abandoned requests. E8b.1 and E8b.5 are supported by configuration, E8b.2 is the same setting as E8b.1, E8b.3 and E8b.4 are work-arounds only.
  - **Rejected operations (OD-4).** All 19 have a class: contradictory task instructions 10 (8 observed, 2 inferred), unnecessary 6, agent misunderstanding 3, required for a legitimate verification 0, invalid benchmark environment 0. No security boundary needs to change. CFG-E0 is unchanged.
  - **Verdicts.** H01, H08 and N02 valid. **N07 invalid under CFG-E0 as written:** AC3 needs a commit and the allow-list has neither `git add` nor `git commit`. The dry run's N07 change passes AC1 and AC2 on a re-run of the evaluator. A versioned correction (N07 version 2) is proposed in the report for the owner to decide. Nothing is applied.
  - **Candidates for ticket 55.** E8r 4,096 and 2,048. E8o 8,192 and 4,096, with the finding that E8o cannot be lowered alone: a summary takes the entry's output limit and fails the session when it reaches it.
  - **Departures.** `opencode --version` ran three times with the normal home. An early listing printed five words of command arguments; the script now prints program names only. N07's evaluator was re-run on a copy outside the sandbox.
  - Ready for the owner: the second pass, and the decision on N07 version 2.

- 2026-12-13, **correction after the evaluator work (ticket 56).** The rejected-operations finding was wrong in one point, and `dry-run-diagnostics.md` §5 and the script are corrected.
  - The report said the dependencies were in each workspace, and so classed N02's `npm install` and N07's `which` as unnecessary. The check looked at the workspace after the evaluator had installed them.
  - Evidence: no file under `node_modules` in any base snapshot, and the dependency folder's oldest entry is 0 to 1 s after each run's end.
  - Corrected classes of the 19 rejections: contradictory task instructions 10, unnecessary 4, agent misunderstanding 3, invalid benchmark environment 2 (N02's `npm install`, observed; N07's `which`, inferred).
  - N07's `npx tsc` call of 70.2 s compiled nothing: it failed fetching a compiler.
  - This is an instrument defect against JQS-08, not a task defect and not a reason to change CFG-E0. The correction is a preparation step in the runner configuration, the same in every arm, with a canary: now a blocking condition of ticket 54.
  - The same correction removed a wrong sentence about the evaluator's duration ("under one second"). `eval.json` was written 33.0, 463.2, 5.2 and 4.1 s after the four runs ended, so each evaluation took at most that long.
  - The first-pass reasoning classes and the review sample are unchanged (the two files rewrite identically).

- 2026-12-14, practical sprint 1 (practical feasibility only, not qualification; `TO/practical/RESULTS.md`): the corrections this diagnosis led to were applied as CFG-P0 and **retained provisionally in JLCP1**: dependencies prepared before the agent (`deps` indexer, `npm ci --offline`), N07 version 2 (cause in `prototype/CAUSE.md`; fixtures `6112f86`, EXDEV fix `489a837`), and the AI GPU lock in the runner. N07 under P0: accepted 3 of 3 (rejected under E0 in the dry run). Rollback: run CFG-E0's runner, or drop the `deps` indexer from the profile's `runner.json`.
