# Reasoning-function rubric (ticket 49)

Status: fixed on 2026-12-13, before the first pass. Amended once, also before the first pass: a check call is found in any command segment, because the listing of rejected operations showed that every shell command of these runs begins with `cd <folder> &&`. The first pass is `dry-run-diagnostics.py`, a deterministic classifier that reads the reasoning on the machine and prints counts only. A change to this file after the first pass is a new rubric version and needs a new first pass.

Version: 1.

## What is classified

- The unit is one assistant request: its stored reasoning, the tool calls it made and their results, and the result of the request before it.
- A request with more than 200 reasoning tokens is assessed.
- A request with 1 to 200 reasoning tokens is not assessed. Its tokens go to the row "below the assessment threshold".
- The six classes, the below-threshold row and nothing else sum to the run's identified reasoning (M07).
- Compaction summaries store no reasoning. Their generated tokens are reported apart as unclassifiable and are not estimated.
- The class describes what the request's reasoning did. It does not depend on whether the run was accepted.

## Terms

- **Call key.** The tool name and its whole input.
- **New call.** A completed call whose key has not appeared earlier in the run.
- **Repeat call.** A call whose key has appeared earlier in the run.
- **Changing call.** A completed `edit`, `write`, `patch`, `multiedit` or `apply_patch` call.
- **Check call.** A completed shell call with a command segment that starts with `node --test`, `npm test`, `npm run`, `npx tsc`, `npx vitest` or `npx tsx`. Segments are the parts of the command between `&&`, `||`, `;` and `|`.
- **Failed call.** A call whose status is not `completed`.
- **Applied compaction.** The prompt of this request is more than 20,000 tokens smaller than the prompt of the assistant request before it.
- **Near-duplicate.** The reasoning shares at least half of its five-word sequences with the reasoning of one earlier assessed request of the same run (Jaccard similarity of 0.5 or more, lower-cased words).

## Classes, in order: the first that applies is the class

1. **Repeated reasoning.** The reasoning is a near-duplicate of an earlier request's.
2. **Unsuccessful repair.** The request before it had a failed call, and this request has a failed call too.
3. **Productive diagnosis.** The request before it had a failed call or a check call, and this request has a changing call, a check call or a new call.
4. **Redundant exploration.** The request has at least one call, none is a changing call or a check call, and every call is a repeat call.
5. **Necessary planning.** The request has a changing call, a check call or a new call. Also the first request of the run and the first request after an applied compaction, when they have a call.
6. **Unclassifiable.** Every other request, including one that made no call.

## What the rules cannot tell

- **Whether the amount was needed.** A request with 16,000 reasoning tokens before one new read is necessary planning as a whole. The report gives the size of the requests in each class so the reader can see this.
- **Whether a repeat was forced.** A repeat call after an applied compaction is redundant for the run but may be the only way to get the content back. The report splits redundant exploration by whether a compaction was applied since the earlier identical call.
- **Quality.** The rules do not judge whether a plan was good or a diagnosis right.
- **Check calls are found by command name.** A command that runs a check under another name is not counted as one.

These limits are why a second pass by a reader of the text is required. Until it exists, the class counts are a structural first pass and no more.

## The second pass

- **Sample.** A seeded draw (seed 20261213) from the assessed requests, stratified by run and by reasoning-token tercile within the run, two requests from each stratum, or all of a stratum that has fewer. The seed and the request indices are in `review-sample.json`.
- **Blind.** The reviewer uses `review-kit.py`, which shows the request on the terminal and never shows the first-pass class.
- **Local.** The text stays on the machine. The kit writes request indices and classes only.
- **Reported.** Raw agreement, Cohen's kappa, token-weighted agreement, and for each disagreement the class that was kept and why.
