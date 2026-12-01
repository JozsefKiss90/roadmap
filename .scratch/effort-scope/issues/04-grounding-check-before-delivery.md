# 04: Grounding check before delivery

**What to build:** No scope page reaches the partner unless everything on it traces to the effort's files. The helper command gains `check`, which compares an Archify candidate with the scope packet and prints findings; the skill runs it before Archify `finalize`, and a fault stops delivery. See "Trust and grounding" and the helper's grounding rules in the [scope pages spec](../spec.md).

This ticket covers the rules that need only the packet. The rules for graph edges come with the ticket scope page.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `check` takes a candidate and a scope packet, prints findings as JSON, and exits non-zero when any finding is a fault
- [ ] A primary element with no source is a fault
- [ ] A source whose path or line range is not in the packet is a fault
- [ ] A ticket's status, type or blockers stated on the candidate and differing from the packet is a fault
- [ ] On a frontier map, an added blocking edge and a dropped blocking edge are each a fault
- [ ] A packet read at a different commit from the current one is a warning, not a fault
- [ ] Tests pair a sample packet with a passing candidate and with one candidate per rule that breaks only that rule
- [ ] The skill runs `check`, then `finalize`, in that order; either failing stops delivery and the skill repairs and reruns within Archify's repair limit
- [ ] A warning from `check` is displayed on the delivered page
- [ ] The frontier map from ticket 02 passes `check` unchanged, or is corrected until it does
